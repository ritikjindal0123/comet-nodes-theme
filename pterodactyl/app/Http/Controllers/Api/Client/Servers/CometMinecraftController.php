<?php

namespace Pterodactyl\Http\Controllers\Api\Client\Servers;

use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Http;
use Pterodactyl\Models\Server;
use Pterodactyl\Services\CometMinecraftHelper;
use Pterodactyl\Services\CometSubdomainService;
use Pterodactyl\Repositories\Wings\DaemonFileRepository;
use Pterodactyl\Repositories\Wings\DaemonCommandRepository;
use Pterodactyl\Http\Controllers\Api\Client\ClientApiController;
use Symfony\Component\HttpKernel\Exception\HttpException;

class CometMinecraftController extends ClientApiController
{
    public function __construct(
        private CometMinecraftHelper $mc,
        private DaemonFileRepository $fileRepository,
        private DaemonCommandRepository $commandRepository,
        private CometSubdomainService $subdomains
    ) {
        parent::__construct();
    }

    protected function ensureMinecraft(Server $server): void
    {
        if (!$this->mc->isMinecraftServer($server)) {
            throw new HttpException(403, 'This server does not run a Minecraft egg.');
        }
    }

    /**
     * Resolve effective server platform (checking saved override or server root files).
     */
    protected function resolvePlatform(Server $server): array
    {
        $this->mc->syncPlatformFromFiles($this->fileRepository, $server);
        return $this->mc->detectEggPlatform($server);
    }

    /**
     * GET /api/client/comet/eggs
     * Batch egg & Minecraft detection metadata for Server List cards.
     */
    public function eggs(Request $request): JsonResponse
    {
        if ((bool) $request->user()->root_admin && $request->query('type') === 'admin') {
            $servers = Server::query()->with(['egg', 'nest', 'variables'])->get();
        } else {
            $servers = $request->user()->accessibleServers()->with(['egg', 'nest', 'variables'])->get();
        }
        $out = [];
        foreach ($servers as $srv) {
            $isMc = $this->mc->isMinecraftServer($srv);
            $out[$srv->uuidShort] = [
                'uuid' => $srv->uuid,
                'identifier' => $srv->uuidShort,
                'is_minecraft' => $isMc,
                'egg_type' => $this->mc->detectEggType($srv),
                'egg_name' => $isMc ? $this->mc->effectiveEggName($srv) : ($srv->egg ? $srv->egg->name : 'Server'),
                'nest_name' => $srv->nest ? $srv->nest->name : '',
                'mc_platform' => $isMc ? $this->mc->detectEggPlatform($srv) : null,
            ];
        }

        return new JsonResponse(['servers' => $out]);
    }

    /**
     * GET /api/client/servers/{server}/comet/status
     * Frontend calls this to know if Minecraft Players / Worlds / Plugins should appear.
     */
    public function status(Request $request, Server $server): JsonResponse
    {
        $server->loadMissing(['egg', 'nest', 'variables']);

        $isMc = $this->mc->isMinecraftServer($server);
        $eggType = $this->mc->detectEggType($server);
        $mcPlatform = $isMc ? $this->resolvePlatform($server) : null;

        return new JsonResponse([
            'is_minecraft' => $isMc,
            'egg_type' => $eggType,
            'egg_name' => $isMc ? $this->mc->effectiveEggName($server) : ($server->egg ? $server->egg->name : null),
            'nest_name' => $server->nest ? $server->nest->name : null,
            'mc_platform' => $mcPlatform,
            'primary_subdomain' => $this->subdomains->getPrimaryFqdn($server),
        ]);
    }

    /**
     * GET /api/client/servers/{server}/comet/players
     */
    public function players(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);

        $fileRepo = $this->fileRepository->setServer($server);
        $props = $this->mc->readProperties($fileRepo, $server);
        $whitelist = $this->mc->readJsonList($fileRepo, $server, '/whitelist.json');
        $ops = $this->mc->readJsonList($fileRepo, $server, '/ops.json');
        $banned = $this->mc->readJsonList($fileRepo, $server, '/banned-players.json');
        $bannedIps = $this->mc->readJsonList($fileRepo, $server, '/banned-ips.json');
        $usercache = $this->mc->readJsonList($fileRepo, $server, '/usercache.json');

        $server->loadMissing(['allocation', 'node']);
        $ping = ['online' => false, 'players_online' => 0, 'players_max' => (int) ($props['max-players'] ?? 20), 'sample' => []];
        if ($server->allocation && $server->node) {
            $host = $server->allocation->ip === '0.0.0.0' ? $server->node->fqdn : $server->allocation->ip;
            $ping = $this->mc->queryMinecraftPing($host, (int) $server->allocation->port);
        }

        // Map last-seen timestamps from /<world>/playerdata/<uuid>.dat
        $defaultWorld = preg_replace('/[^a-zA-Z0-9._-]/', '', (string) ($props['level-name'] ?? 'world')) ?: 'world';
        $lastSeenByUuid = [];
        try {
            $pdata = $fileRepo->getDirectory('/' . $defaultWorld . '/playerdata');
            if (is_array($pdata)) {
                foreach ($pdata as $entry) {
                    $fn = (string) ($entry['name'] ?? '');
                    if (!empty($entry['file']) && str_ends_with(strtolower($fn), '.dat')) {
                        $uNorm = strtolower(str_replace(['-', '.dat'], '', $fn));
                        $lastSeenByUuid[$uNorm] = $entry['modified_at'] ?? null;
                    }
                }
            }
        } catch (\Throwable $ignored) {
        }

        $opNames = [];
        foreach ($ops as $row) {
            if (!empty($row['name'])) {
                $opNames[strtolower((string) $row['name'])] = $row;
            }
        }
        $wlNames = [];
        foreach ($whitelist as $row) {
            if (!empty($row['name'])) {
                $wlNames[strtolower((string) $row['name'])] = $row;
            }
        }
        $banNames = [];
        foreach ($banned as $row) {
            if (!empty($row['name'])) {
                $banNames[strtolower((string) $row['name'])] = $row;
            }
        }

        $onlineSet = [];
        $onlinePlayers = [];
        foreach ($ping['sample'] as $sp) {
            $nm = (string) ($sp['name'] ?? '');
            if ($nm === '') {
                continue;
            }
            $lk = strtolower($nm);
            $onlineSet[$lk] = true;
            $rawUuid = (string) ($sp['uuid'] ?? '');
            $uNorm = strtolower(str_replace('-', '', $rawUuid));
            $onlinePlayers[] = [
                'name' => $nm,
                'uuid' => $rawUuid,
                'online' => true,
                'is_op' => isset($opNames[$lk]),
                'is_whitelisted' => isset($wlNames[$lk]),
                'is_banned' => isset($banNames[$lk]),
                'last_seen' => $lastSeenByUuid[$uNorm] ?? null,
            ];
        }

        $seenKnown = [];
        $offlinePlayers = [];
        $registerOffline = function ($name, $uuid = '', $fallbackTs = null) use (&$seenKnown, &$offlinePlayers, $onlineSet, $opNames, $wlNames, $banNames, $lastSeenByUuid) {
            $nm = trim((string) $name);
            if ($nm === '') {
                return;
            }
            $lk = strtolower($nm);
            if (isset($onlineSet[$lk]) || isset($seenKnown[$lk])) {
                return;
            }
            $seenKnown[$lk] = true;
            $uNorm = strtolower(str_replace('-', '', (string) $uuid));
            $offlinePlayers[] = [
                'name' => $nm,
                'uuid' => (string) $uuid,
                'online' => false,
                'is_op' => isset($opNames[$lk]),
                'is_whitelisted' => isset($wlNames[$lk]),
                'is_banned' => isset($banNames[$lk]),
                'last_seen' => ($uNorm !== '' && isset($lastSeenByUuid[$uNorm])) ? $lastSeenByUuid[$uNorm] : $fallbackTs,
            ];
        };

        foreach ($usercache as $uc) {
            $registerOffline($uc['name'] ?? '', $uc['uuid'] ?? '', null);
        }
        foreach ($ops as $row) {
            $registerOffline($row['name'] ?? '', $row['uuid'] ?? '');
        }
        foreach ($whitelist as $row) {
            $registerOffline($row['name'] ?? '', $row['uuid'] ?? '');
        }
        foreach ($banned as $row) {
            $registerOffline($row['name'] ?? '', $row['uuid'] ?? '', $row['created'] ?? null);
        }

        usort($offlinePlayers, function ($a, $b) {
            $ta = $a['last_seen'] ? strtotime((string) $a['last_seen']) : 0;
            $tb = $b['last_seen'] ? strtotime((string) $b['last_seen']) : 0;
            if ($ta !== $tb) {
                return $tb <=> $ta;
            }
            return strcasecmp($a['name'], $b['name']);
        });

        return new JsonResponse([
            'server_online' => (bool) $ping['online'],
            'whitelist_enabled' => (($props['white-list'] ?? 'false') === 'true'),
            'online_count' => $ping['players_online'],
            'max_players' => $ping['players_max'] ?: (int) ($props['max-players'] ?? 20),
            'online_players' => $onlinePlayers,
            'offline_players' => $offlinePlayers,
            'whitelist' => $whitelist,
            'ops' => $ops,
            'banned' => $banned,
            'banned_ips' => $bannedIps,
        ]);
    }

    /**
     * POST /api/client/servers/{server}/comet/players/action
     */
    public function playerAction(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);

        if (!$request->user()->can('control.console', $server)) {
            throw new HttpException(403, 'Missing control.console permission.');
        }

        $data = $request->validate([
            'action' => 'required|string|in:gamemode,op,deop,tp,heal,kick,ban,pardon,ban-ip,pardon-ip,whitelist-toggle,whitelist-add,whitelist-remove',
            'player' => 'nullable|string|max:64',
            'value' => 'nullable|string|max:128',
        ]);

        $action = $data['action'];
        $player = preg_replace('/[^a-zA-Z0-9_.*:-]/', '', (string) ($data['player'] ?? ''));
        $value = trim((string) ($data['value'] ?? ''));

        $command = match ($action) {
            'gamemode' => 'gamemode ' . strtolower($value) . ' ' . $player,
            'op' => 'op ' . $player,
            'deop' => 'deop ' . $player,
            'tp' => 'tp ' . $player . ' ' . ($value !== '' ? $value : '0 64 0'),
            'heal' => 'effect give ' . $player . ' minecraft:instant_health 1 10',
            'kick' => 'kick ' . $player . ($value !== '' ? ' ' . $value : ''),
            'ban' => 'ban ' . $player . ($value !== '' ? ' ' . $value : ''),
            'pardon' => 'pardon ' . $player,
            'ban-ip' => 'ban-ip ' . $player . ($value !== '' ? ' ' . $value : ''),
            'pardon-ip' => 'pardon-ip ' . $player,
            'whitelist-toggle' => $value === 'on' ? 'whitelist on' : 'whitelist off',
            'whitelist-add' => 'whitelist add ' . $player,
            'whitelist-remove' => 'whitelist remove ' . $player,
        };

        try {
            $this->commandRepository->setServer($server)->send($command);
            if ($action === 'heal') {
                $this->commandRepository->setServer($server)->send('effect give ' . $player . ' minecraft:saturation 1 10');
            }
        } catch (\Throwable $e) {
            return new JsonResponse(['error' => 'Failed to dispatch command to daemon (is the server running?): ' . $e->getMessage()], 422);
        }

        if ($action === 'whitelist-toggle') {
            try {
                $raw = $this->fileRepository->setServer($server)->getContent('/server.properties');
                $updated = $this->mc->updateProperties($raw, ['white-list' => $value === 'on' ? 'true' : 'false']);
                $this->fileRepository->setServer($server)->putContent('/server.properties', $updated);
            } catch (\Throwable $ignored) {
            }
        }

        return new JsonResponse(['ok' => true, 'dispatched' => $command]);
    }

    /**
     * GET /api/client/servers/{server}/comet/worlds
     */
    public function worlds(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);

        if (!$request->user()->can('file.read', $server)) {
            throw new HttpException(403, 'Missing file.read permission.');
        }

        $props = $this->mc->readProperties($this->fileRepository, $server);
        $worlds = $this->mc->listWorlds($this->fileRepository, $server, $props);

        return new JsonResponse([
            'worlds' => $worlds,
            'default_world' => $props['level-name'] ?? 'world',
        ]);
    }

    /**
     * POST /api/client/servers/{server}/comet/worlds/create
     */
    public function createWorld(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);
        if (!$request->user()->can('file.create', $server)) {
            throw new HttpException(403, 'Missing file.create permission.');
        }

        $data = $request->validate([
            'name' => 'required|string|max:64',
            'seed' => 'nullable|string|max:120',
            'level_type' => 'nullable|string|in:minecraft:normal,minecraft:flat,minecraft:large_biomes,minecraft:amplified,default,flat,largeBiomes,amplified',
            'activate' => 'nullable|boolean',
        ]);

        $name = preg_replace('/[^a-zA-Z0-9._-]/', '_', trim($data['name']));
        $reserved = ['logs', 'plugins', 'mods', 'packs', 'resource_packs', 'behavior_packs', 'cache', 'config', 'libraries', 'versions', 'bundler', '.cache'];
        if ($name === '' || str_starts_with($name, '.') || in_array(strtolower($name), $reserved, true)) {
            return new JsonResponse(['error' => 'Invalid world folder name. Avoid system folder names like plugins, mods, or logs.'], 422);
        }

        $fileRepo = $this->fileRepository->setServer($server);
        try {
            $fileRepo->createDirectory($name, '/');
        } catch (\Throwable $ignored) {
        }
        try {
            $fileRepo->createDirectory('datapacks', '/' . $name);
        } catch (\Throwable $ignored) {
        }

        $meta = [
            'name' => $name,
            'seed' => trim((string) ($data['seed'] ?? '')),
            'level_type' => $data['level_type'] ?? 'minecraft:normal',
            'created_at' => now()->toIso8601String(),
        ];
        try {
            $fileRepo->putContent('/' . $name . '/.comet-world.json', json_encode($meta, JSON_PRETTY_PRINT));
        } catch (\Throwable $ignored) {
        }

        if (!empty($data['activate'])) {
            try {
                $raw = '';
                try {
                    $raw = $fileRepo->getContent('/server.properties');
                } catch (\Throwable $ignored) {
                }
                $updates = ['level-name' => $name];
                if ($meta['seed'] !== '') {
                    $updates['level-seed'] = $meta['seed'];
                }
                if (!empty($meta['level_type'])) {
                    $updates['level-type'] = $meta['level_type'];
                }
                $fileRepo->putContent('/server.properties', $this->mc->updateProperties($raw, $updates));
            } catch (\Throwable $e) {
                return new JsonResponse(['error' => 'World folder created, but failed to update server.properties: ' . $e->getMessage()], 500);
            }
        }

        return new JsonResponse(['ok' => true, 'world' => $name, 'activated' => !empty($data['activate'])]);
    }

    /**
     * POST /api/client/servers/{server}/comet/worlds/activate
     */
    public function activateWorld(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);
        if (!$request->user()->can('file.update', $server)) {
            throw new HttpException(403, 'Missing file.update permission.');
        }

        $data = $request->validate([
            'world' => 'required|string|max:120',
            'seed' => 'nullable|string|max:120',
        ]);
        $world = preg_replace('/[^a-zA-Z0-9._-]/', '', basename($data['world']));
        if ($world === '') {
            return new JsonResponse(['error' => 'Invalid world name.'], 422);
        }

        $fileRepo = $this->fileRepository->setServer($server);
        $raw = '';
        try {
            $raw = $fileRepo->getContent('/server.properties');
        } catch (\Throwable $ignored) {
        }
        $updates = ['level-name' => $world];
        if (!empty($data['seed'])) {
            $updates['level-seed'] = trim((string) $data['seed']);
        }
        $fileRepo->putContent('/server.properties', $this->mc->updateProperties($raw, $updates));

        return new JsonResponse(['ok' => true, 'active_world' => $world]);
    }

    /**
     * POST /api/client/servers/{server}/comet/worlds/configure
     */
    public function configureWorld(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);

        if (!$request->user()->can('file.update', $server)) {
            throw new HttpException(403, 'Missing file.update permission.');
        }

        $data = $request->validate([
            'difficulty' => 'required|string|in:peaceful,easy,normal,hard,Peaceful,Easy,Normal,Hard',
            'pvp' => 'required|boolean',
            'enable_command_block' => 'required|boolean',
            'keep_inventory' => 'required|boolean',
            'mob_spawning' => 'nullable|boolean',
            'daylight_cycle' => 'nullable|boolean',
            'default_world' => 'nullable|string|max:120',
        ]);

        $diff = strtolower($data['difficulty']);
        $updates = [
            'difficulty' => $diff,
            'pvp' => $data['pvp'] ? 'true' : 'false',
            'enable-command-block' => $data['enable_command_block'] ? 'true' : 'false',
        ];
        if (array_key_exists('mob_spawning', $data) && $data['mob_spawning'] !== null) {
            $updates['spawn-monsters'] = $data['mob_spawning'] ? 'true' : 'false';
        }
        if (!empty($data['default_world'])) {
            $updates['level-name'] = preg_replace('/[^a-zA-Z0-9._-]/', '', $data['default_world']);
        }

        try {
            $raw = $this->fileRepository->setServer($server)->getContent('/server.properties');
            $updated = $this->mc->updateProperties($raw, $updates);
            $this->fileRepository->setServer($server)->putContent('/server.properties', $updated);
        } catch (\Throwable $e) {
            return new JsonResponse(['error' => 'Could not update server.properties: ' . $e->getMessage()], 500);
        }

        // Apply live if console is reachable
        try {
            $this->commandRepository->setServer($server)->send('difficulty ' . $diff);
            $this->commandRepository->setServer($server)->send('gamerule keepInventory ' . ($data['keep_inventory'] ? 'true' : 'false'));
            if (array_key_exists('mob_spawning', $data) && $data['mob_spawning'] !== null) {
                $this->commandRepository->setServer($server)->send('gamerule doMobSpawning ' . ($data['mob_spawning'] ? 'true' : 'false'));
            }
            if (array_key_exists('daylight_cycle', $data) && $data['daylight_cycle'] !== null) {
                $this->commandRepository->setServer($server)->send('gamerule doDaylightCycle ' . ($data['daylight_cycle'] ? 'true' : 'false'));
            }
        } catch (\Throwable $ignored) {
        }

        return new JsonResponse(['ok' => true]);
    }

    /**
     * POST /api/client/servers/{server}/comet/worlds/backup
     */
    public function backupWorld(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);

        if (!$request->user()->can('file.archive', $server)) {
            throw new HttpException(403, 'Missing file.archive permission.');
        }

        $data = $request->validate([
            'world' => 'required|string|max:120',
        ]);
        $world = basename($data['world']);

        $archive = $this->fileRepository->setServer($server)->compressFiles('/', [$world]);

        return new JsonResponse(['ok' => true, 'archive' => $archive['name'] ?? ($world . '.tar.gz')]);
    }

    /**
     * POST /api/client/servers/{server}/comet/worlds/delete
     */
    public function deleteWorld(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);

        if (!$request->user()->can('file.delete', $server)) {
            throw new HttpException(403, 'Missing file.delete permission.');
        }

        $data = $request->validate(['world' => 'required|string|max:120']);
        $world = basename($data['world']);

        $props = $this->mc->readProperties($this->fileRepository, $server);
        if (($props['level-name'] ?? 'world') === $world) {
            return new JsonResponse(['error' => 'Cannot delete the active default world. Set another world as default first.'], 422);
        }

        $this->fileRepository->setServer($server)->deleteFiles('/', [$world]);

        return new JsonResponse(['ok' => true]);
    }

    /**
     * GET /api/client/servers/{server}/comet/plugins/installed
     */
    public function installedPlugins(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);

        if (!$request->user()->can('file.read', $server)) {
            throw new HttpException(403, 'Missing file.read permission.');
        }

        return new JsonResponse([
            'plugins' => $this->mc->listInstalledPlugins($this->fileRepository, $server),
        ]);
    }

    /**
     * POST /api/client/servers/{server}/comet/plugins/toggle
     */
    public function togglePlugin(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);

        if (!$request->user()->can('file.update', $server)) {
            throw new HttpException(403, 'Missing file.update permission.');
        }

        $data = $request->validate(['file' => 'required|string|max:200']);
        $file = basename($data['file']);

        if (str_ends_with(strtolower($file), '.jar.disabled')) {
            $next = preg_replace('/\.disabled$/i', '', $file);
        } elseif (str_ends_with(strtolower($file), '.jar')) {
            $next = $file . '.disabled';
        } else {
            return new JsonResponse(['error' => 'Invalid plugin jar name.'], 422);
        }

        $this->fileRepository->setServer($server)->renameFiles('/plugins', [
            ['from' => $file, 'to' => $next],
        ]);

        return new JsonResponse(['ok' => true, 'file' => $next]);
    }

    /**
     * POST /api/client/servers/{server}/comet/plugins/delete
     */
    public function deletePlugin(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);

        if (!$request->user()->can('file.delete', $server)) {
            throw new HttpException(403, 'Missing file.delete permission.');
        }

        $data = $request->validate(['file' => 'required|string|max:200']);
        $file = basename($data['file']);

        $this->fileRepository->setServer($server)->deleteFiles('/plugins', [$file]);

        return new JsonResponse(['ok' => true]);
    }

    /**
     * GET /api/client/servers/{server}/comet/plugins/browse
     * Live real-time Modrinth API v2 plugin search.
     */
    public function browsePlugins(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);

        $plat = $this->resolvePlatform($server);
        if (empty($plat['supports_plugins']) || empty($plat['plugin_loaders'])) {
            return new JsonResponse([
                'plugins' => [],
                'platform' => $plat,
                'incompatible_reason' => 'This server runs ' . ucfirst($plat['platform']) . ' (' . $plat['family'] . '), which does not support Bukkit/Spigot/Paper or Proxy plugins.',
            ]);
        }

        $query = trim((string) $request->query('q', ''));
        $category = trim((string) $request->query('category', ''));

        $facets = [['project_type:plugin'], ['server_side:required', 'server_side:optional']];
        $loaderOr = array_map(fn ($l) => 'categories:' . strtolower($l), $plat['plugin_loaders']);
        $facets[] = $loaderOr;
        if ($category !== '' && strtolower($category) !== 'all') {
            $facets[] = ['categories:' . strtolower($category)];
        }

        $res = Http::timeout(10)
            ->withHeaders(['User-Agent' => 'CometNodes-Pterodactyl-Theme/1.0 (https://modrinth.com)'])
            ->get('https://api.modrinth.com/v2/search', [
                'query' => $query,
                'facets' => json_encode($facets),
                'index' => $query === '' ? 'downloads' : 'relevance',
                'limit' => 24,
            ]);

        if (!$res->successful()) {
            return new JsonResponse(['error' => 'Modrinth API returned HTTP ' . $res->status()], 502);
        }

        $hits = $res->json('hits', []);
        $items = array_map(fn ($h) => [
            'id' => $h['project_id'] ?? $h['slug'],
            'slug' => $h['slug'] ?? '',
            'name' => $h['title'] ?? '',
            'description' => $h['description'] ?? '',
            'author' => $h['author'] ?? 'Modrinth',
            'downloads' => (int) ($h['downloads'] ?? 0),
            'icon_url' => $h['icon_url'] ?? null,
            'categories' => $h['categories'] ?? [],
            'versions' => array_slice($h['versions'] ?? [], -4),
            'latest_version' => $h['latest_version'] ?? null,
        ], $hits);

        return new JsonResponse(['plugins' => $items, 'platform' => $plat]);
    }

    /**
     * POST /api/client/servers/{server}/comet/plugins/install
     * Fetches the real jar download URL from Modrinth /v2/project/{id}/version and pulls directly to /plugins via Wings!
     */
    public function installPlugin(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);

        if (!$request->user()->can('file.create', $server)) {
            throw new HttpException(403, 'Missing file.create permission.');
        }

        $plat = $this->resolvePlatform($server);
        if (empty($plat['supports_plugins']) || empty($plat['plugin_loaders'])) {
            return new JsonResponse([
                'error' => 'This server egg (' . ucfirst($plat['platform']) . ') does not support plugins.',
            ], 422);
        }

        $data = $request->validate([
            'project_id' => 'required|string|max:64',
            'loader' => 'nullable|string|max:32',
        ]);

        $projectId = preg_replace('/[^a-zA-Z0-9_-]/', '', $data['project_id']);
        $res = Http::timeout(12)
            ->withHeaders(['User-Agent' => 'CometNodes-Pterodactyl-Theme/1.0'])
            ->get("https://api.modrinth.com/v2/project/{$projectId}/version");

        if (!$res->successful()) {
            return new JsonResponse(['error' => 'Failed to resolve Modrinth versions for project.'], 502);
        }

        $versions = $res->json();
        if (!is_array($versions) || count($versions) === 0) {
            return new JsonResponse(['error' => 'No downloadable versions found for this plugin.'], 404);
        }

        $allowedLoaders = array_map('strtolower', $plat['plugin_loaders']);
        $chosenFile = null;
        foreach ($versions as $ver) {
            $loaders = array_map('strtolower', $ver['loaders'] ?? []);
            if (count($loaders) > 0 && !array_intersect($loaders, $allowedLoaders)) {
                continue;
            }
            foreach ($ver['files'] ?? [] as $f) {
                if (!empty($f['url']) && str_ends_with(strtolower($f['filename'] ?? ''), '.jar')) {
                    $chosenFile = $f;
                    break 2;
                }
            }
        }

        if (!$chosenFile) {
            return new JsonResponse([
                'error' => 'No release of this plugin is compatible with your server egg (' . implode(', ', $allowedLoaders) . ').',
            ], 422);
        }

        try {
            $this->fileRepository->setServer($server)->createDirectory('plugins', '/');
        } catch (\Throwable $ignored) {
        }

        $filename = basename($chosenFile['filename'] ?? ($projectId . '.jar'));
        $this->fileRepository->setServer($server)->pull($chosenFile['url'], '/plugins', [
            'filename' => $filename,
            'file_name' => $filename,
            'use_header' => true,
            'foreground' => true,
        ]);

        return new JsonResponse([
            'ok' => true,
            'file' => $filename,
            'url' => $chosenFile['url'],
        ]);
    }

    /**
     * Resolve Wings target directory & Modrinth project type for mods / modpacks / addons.
     */
    private function resolveItemMeta(string $type): array
    {
        return match ($type) {
            'mods' => ['dir' => '/mods', 'project_type' => 'mod', 'exts' => ['.jar', '.jar.disabled']],
            'modpacks' => ['dir' => '/mods', 'project_type' => 'modpack', 'exts' => ['.jar', '.mrpack', '.zip']],
            'addons' => ['dir' => '/packs', 'project_type' => 'datapack', 'exts' => ['.zip', '.mcpack', '.mcaddon', '.jar']],
            default => ['dir' => '/plugins', 'project_type' => 'plugin', 'exts' => ['.jar', '.jar.disabled']],
        };
    }

    /**
     * Scan a single Wings directory cleanly for files matching extensions.
     */
    private function scanAddonDirectory(Server $server, string $dir, array $exts, string $label): array
    {
        $items = [];
        try {
            $entries = $this->fileRepository->setServer($server)->getDirectory($dir);
            if (!is_array($entries)) {
                return [];
            }
            foreach ($entries as $entry) {
                $name = (string) ($entry['name'] ?? '');
                if (empty($entry['file']) || $name === '') {
                    continue;
                }
                $lower = strtolower($name);
                $matched = false;
                foreach ($exts as $ext) {
                    if (str_ends_with($lower, $ext)) {
                        $matched = true;
                        break;
                    }
                }
                if (!$matched) {
                    continue;
                }
                $enabled = !str_ends_with($lower, '.disabled');
                $display = preg_replace('/\.(jar|zip|mcpack|mcaddon)(\.disabled)?$/i', '', $name);
                $items[] = [
                    'file' => $name,
                    'dir' => $dir,
                    'name' => $display,
                    'kind' => $label,
                    'size' => (int) ($entry['size'] ?? 0),
                    'modified' => $entry['modified_at'] ?? null,
                    'enabled' => $enabled,
                ];
            }
        } catch (\Throwable $ignored) {
        }

        return $items;
    }

    /**
     * GET /api/client/servers/{server}/comet/items/installed?type=mods|modpacks|addons
     */
    public function installedItems(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);
        if (!$request->user()->can('file.read', $server)) {
            throw new HttpException(403, 'Missing file.read permission.');
        }

        $type = $request->query('type', 'mods');
        if (!in_array($type, ['plugins', 'mods', 'modpacks', 'addons'], true)) {
            $type = 'mods';
        }

        $props = $this->mc->readProperties($this->fileRepository, $server);
        $defaultWorld = preg_replace('/[^a-zA-Z0-9._-]/', '', (string) ($props['level-name'] ?? 'world')) ?: 'world';

        $items = [];
        if ($type === 'addons') {
            $items = array_merge(
                $this->scanAddonDirectory($server, '/' . $defaultWorld . '/datapacks', ['.zip', '.zip.disabled'], 'Datapack'),
                $this->scanAddonDirectory($server, '/plugins/Geyser-Spigot/packs', ['.mcpack', '.mcaddon', '.zip', '.zip.disabled'], 'Geyser Pack'),
                $this->scanAddonDirectory($server, '/resource_packs', ['.mcpack', '.mcaddon', '.zip'], 'Resource Pack'),
                $this->scanAddonDirectory($server, '/behavior_packs', ['.mcpack', '.mcaddon', '.zip'], 'Behavior Pack'),
                $this->scanAddonDirectory($server, '/packs', ['.mcpack', '.mcaddon', '.zip', '.jar'], 'Pack')
            );
        } else {
            $meta = $this->resolveItemMeta($type);
            $items = $this->scanAddonDirectory($server, $meta['dir'], ['.jar', '.jar.disabled', '.zip', '.mrpack'], ucfirst(rtrim($type, 's')));
        }

        usort($items, fn ($a, $b) => strcasecmp($a['name'], $b['name']));

        return new JsonResponse(['type' => $type, 'items' => $items]);
    }

    /**
     * POST /api/client/servers/{server}/comet/items/toggle
     */
    public function toggleItem(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);
        if (!$request->user()->can('file.update', $server)) {
            throw new HttpException(403, 'Missing file.update permission.');
        }

        $data = $request->validate([
            'file' => 'required|string|max:200',
            'dir' => 'required|string|max:160',
        ]);

        $dir = '/' . trim((string) $data['dir'], '/');
        if (str_contains($dir, '..')) {
            return new JsonResponse(['error' => 'Invalid directory path.'], 422);
        }

        $file = basename($data['file']);
        $lower = strtolower($file);
        $next = str_ends_with($lower, '.disabled') ? preg_replace('/\.disabled$/i', '', $file) : ($file . '.disabled');

        $this->fileRepository->setServer($server)->renameFiles($dir, [['from' => $file, 'to' => $next]]);

        return new JsonResponse(['ok' => true, 'file' => $next]);
    }

    /**
     * POST /api/client/servers/{server}/comet/items/delete
     */
    public function deleteItem(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);
        if (!$request->user()->can('file.delete', $server)) {
            throw new HttpException(403, 'Missing file.delete permission.');
        }

        $data = $request->validate([
            'file' => 'required|string|max:200',
            'dir' => 'required|string|max:160',
        ]);

        $dir = '/' . trim((string) $data['dir'], '/');
        if (str_contains($dir, '..')) {
            return new JsonResponse(['error' => 'Invalid directory path.'], 422);
        }

        $this->fileRepository->setServer($server)->deleteFiles($dir, [basename($data['file'])]);

        return new JsonResponse(['ok' => true]);
    }

    /**
     * GET /api/client/servers/{server}/comet/items/browse?type=mods|modpacks|addons&q=&loader=&subkind=
     */
    public function browseItems(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);

        $plat = $this->resolvePlatform($server);
        $type = $request->query('type', 'mods');
        $query = trim((string) $request->query('q', ''));
        $loader = strtolower(trim((string) $request->query('loader', '')));
        $subkind = strtolower(trim((string) $request->query('subkind', 'datapack')));

        $facets = [];
        if ($type === 'mods' || $type === 'modpacks') {
            if (empty($plat['supports_mods']) || empty($plat['mod_loaders'])) {
                return new JsonResponse([
                    'items' => [],
                    'platform' => $plat,
                    'incompatible_reason' => 'This server runs ' . ucfirst($plat['platform']) . ' (' . $plat['family'] . '), which does not load Fabric/Forge/NeoForge/Quilt ' . $type . '.',
                ]);
            }
            $facets[] = ['project_type:' . ($type === 'modpacks' ? 'modpack' : 'mod')];
            $facets[] = ['server_side:required', 'server_side:optional'];
            $allowedMods = array_map('strtolower', $plat['mod_loaders']);
            if ($loader !== '' && in_array($loader, $allowedMods, true)) {
                $facets[] = ['categories:' . $loader];
            } else {
                $facets[] = array_map(fn ($l) => 'categories:' . $l, $allowedMods);
            }
        } elseif ($type === 'addons') {
            if (empty($plat['supports_addons'])) {
                $why = ($plat['family'] === 'proxy')
                    ? 'Proxy eggs (Velocity / Waterfall / BungeeCord) do not run worlds, datapacks, or resource packs.'
                    : 'Modrinth Java Datapacks & Resource Packs are for Java Edition; upload Bedrock .mcpack/.mcaddon files via File Manager.';
                return new JsonResponse([
                    'items' => [],
                    'platform' => $plat,
                    'incompatible_reason' => $why,
                ]);
            }
            $pt = $subkind === 'resourcepack' ? 'resourcepack' : 'datapack';
            $facets[] = ['project_type:' . $pt];
        } else {
            if (empty($plat['supports_plugins']) || empty($plat['plugin_loaders'])) {
                return new JsonResponse([
                    'items' => [],
                    'platform' => $plat,
                    'incompatible_reason' => 'This server runs ' . ucfirst($plat['platform']) . ', which does not support plugins.',
                ]);
            }
            $facets[] = ['project_type:plugin'];
            $facets[] = ['server_side:required', 'server_side:optional'];
            $facets[] = array_map(fn ($l) => 'categories:' . strtolower($l), $plat['plugin_loaders']);
        }

        $res = Http::timeout(10)
            ->withHeaders(['User-Agent' => 'CometNodes-Pterodactyl-Theme/1.0 (https://modrinth.com)'])
            ->get('https://api.modrinth.com/v2/search', [
                'query' => $query,
                'facets' => json_encode($facets),
                'index' => $query === '' ? 'downloads' : 'relevance',
                'limit' => 24,
            ]);

        if (!$res->successful()) {
            return new JsonResponse(['error' => 'Modrinth API returned HTTP ' . $res->status()], 502);
        }

        $hits = $res->json('hits', []);
        $items = array_map(fn ($h) => [
            'id' => $h['project_id'] ?? $h['slug'],
            'slug' => $h['slug'] ?? '',
            'name' => $h['title'] ?? '',
            'description' => $h['description'] ?? '',
            'author' => $h['author'] ?? 'Modrinth',
            'downloads' => (int) ($h['downloads'] ?? 0),
            'icon_url' => $h['icon_url'] ?? null,
            'categories' => $h['categories'] ?? [],
            'versions' => array_slice($h['versions'] ?? [], -4),
        ], $hits);

        return new JsonResponse(['items' => $items, 'platform' => $plat]);
    }

    /**
     * POST /api/client/servers/{server}/comet/items/install
     */
    public function installItem(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);
        if (!$request->user()->can('file.create', $server)) {
            throw new HttpException(403, 'Missing file.create permission.');
        }

        $data = $request->validate([
            'project_id' => 'required|string|max:64',
            'type' => 'required|string|in:mods,modpacks,addons,plugins',
            'loader' => 'nullable|string|max:32',
            'subkind' => 'nullable|string|max:32',
        ]);

        $plat = $this->resolvePlatform($server);
        $projectId = preg_replace('/[^a-zA-Z0-9_-]/', '', $data['project_id']);
        $type = $data['type'];
        $loaderPref = strtolower(trim((string) ($data['loader'] ?? '')));

        $allowedLoaders = [];
        if ($type === 'mods' || $type === 'modpacks') {
            if (empty($plat['supports_mods']) || empty($plat['mod_loaders'])) {
                return new JsonResponse(['error' => 'Your server egg (' . ucfirst($plat['platform']) . ') does not support ' . $type . '.'], 422);
            }
            $allowedLoaders = ($loaderPref !== '' && in_array($loaderPref, $plat['mod_loaders'], true))
                ? [$loaderPref]
                : $plat['mod_loaders'];
        } elseif ($type === 'plugins') {
            if (empty($plat['supports_plugins']) || empty($plat['plugin_loaders'])) {
                return new JsonResponse(['error' => 'Your server egg (' . ucfirst($plat['platform']) . ') does not support plugins.'], 422);
            }
            $allowedLoaders = $plat['plugin_loaders'];
        } elseif ($type === 'addons') {
            if (empty($plat['supports_addons'])) {
                return new JsonResponse(['error' => 'Your server egg (' . ucfirst($plat['platform']) . ') does not support Java Datapacks / Resource Packs.'], 422);
            }
        }

        $res = Http::timeout(12)
            ->withHeaders(['User-Agent' => 'CometNodes-Pterodactyl-Theme/1.0'])
            ->get("https://api.modrinth.com/v2/project/{$projectId}/version");

        if (!$res->successful() || !is_array($res->json()) || count($res->json()) === 0) {
            return new JsonResponse(['error' => 'No downloadable release found on Modrinth.'], 404);
        }

        $versions = $res->json();
        $chosenFile = null;

        foreach ($versions as $ver) {
            $loaders = array_map('strtolower', $ver['loaders'] ?? []);
            if (count($allowedLoaders) > 0 && count($loaders) > 0 && !array_intersect($loaders, $allowedLoaders)) {
                continue;
            }
            foreach ($ver['files'] ?? [] as $f) {
                if (!empty($f['url'])) {
                    $chosenFile = $f;
                    break 2;
                }
            }
        }

        if (!$chosenFile) {
            $msg = count($allowedLoaders) > 0
                ? ('No release compatible with your server egg (' . implode(', ', $allowedLoaders) . ').')
                : 'No downloadable file artifact in this release.';
            return new JsonResponse(['error' => $msg], 422);
        }

        $filename = basename($chosenFile['filename'] ?? ($projectId . '.jar'));

        // Handle .mrpack modpack archives by reading modrinth.index.json and pulling server mods to /mods
        if ($type === 'modpacks' && str_ends_with(strtolower($filename), '.mrpack') && class_exists(\ZipArchive::class)) {
            $tmp = tempnam(sys_get_temp_dir(), 'cometpack_');
            $dl = Http::timeout(30)->sink($tmp)->get($chosenFile['url']);
            if ($dl->successful()) {
                $zip = new \ZipArchive();
                if ($zip->open($tmp) === true) {
                    $rawIdx = $zip->getFromName('modrinth.index.json');
                    $zip->close();
                    @unlink($tmp);
                    $idx = json_decode((string) $rawIdx, true);
                    if (is_array($idx) && !empty($idx['files'])) {
                        try {
                            $this->fileRepository->setServer($server)->createDirectory('mods', '/');
                        } catch (\Throwable $ignored) {
                        }
                        $pulledCount = 0;
                        foreach (array_slice($idx['files'], 0, 85) as $mf) {
                            if (($mf['env']['server'] ?? 'required') === 'unsupported') {
                                continue;
                            }
                            $url = $mf['downloads'][0] ?? null;
                            if (!$url) {
                                continue;
                            }
                            $relPath = ltrim((string) ($mf['path'] ?? ''), '/');
                            $destDir = str_starts_with($relPath, 'mods/') ? '/mods' : '/';
                            $this->fileRepository->setServer($server)->pull($url, $destDir, [
                                'filename' => basename($relPath ?: 'mod.jar'),
                                'use_header' => false,
                                'foreground' => false,
                            ]);
                            $pulledCount++;
                        }
                        return new JsonResponse([
                            'ok' => true,
                            'file' => $filename,
                            'queued_mods' => $pulledCount,
                            'message' => "Queued {$pulledCount} server mods from {$filename} into /mods.",
                        ]);
                    }
                }
            }
            @unlink($tmp);
        }

        // Standard direct pull for mods, addons, plugins, or zip modpacks
        $targetDir = '/mods';
        if ($type === 'plugins') {
            $targetDir = '/plugins';
        } elseif ($type === 'modpacks') {
            $targetDir = '/';
        } elseif ($type === 'addons') {
            $props = $this->mc->readProperties($this->fileRepository, $server);
            $defWorld = preg_replace('/[^a-zA-Z0-9._-]/', '', (string) ($props['level-name'] ?? 'world')) ?: 'world';
            $targetDir = ($data['subkind'] ?? 'datapack') === 'resourcepack' ? '/packs' : ('/' . $defWorld . '/datapacks');
        }

        $parts = array_values(array_filter(explode('/', trim($targetDir, '/'))));
        $walk = '/';
        foreach ($parts as $seg) {
            try {
                $this->fileRepository->setServer($server)->createDirectory($seg, $walk);
            } catch (\Throwable $ignored) {
            }
            $walk = rtrim($walk, '/') . '/' . $seg;
        }

        $this->fileRepository->setServer($server)->pull($chosenFile['url'], $targetDir, [
            'filename' => $filename,
            'file_name' => $filename,
            'use_header' => true,
            'foreground' => true,
        ]);

        return new JsonResponse(['ok' => true, 'file' => $filename, 'dir' => $targetDir]);
    }

    private function resolveTargetJarName(Server $server): string
    {
        $server->loadMissing(['variables', 'egg']);
        foreach ($server->variables as $v) {
            if (strtoupper((string) ($v->env_variable ?? '')) === 'SERVER_JARFILE') {
                $val = trim((string) ($v->server_value ?? $v->variable_value ?? $v->default_value ?? ''));
                if ($val !== '') {
                    return basename($val);
                }
            }
        }
        if (preg_match('/-jar\s+([^\s;|&"\']+)/i', (string) ($server->startup ?? ''), $m)) {
            $cand = basename($m[1]);
            if (!str_contains($cand, '{{') && str_ends_with(strtolower($cand), '.jar')) {
                return $cand;
            }
        }
        return 'server.jar';
    }

    /**
     * GET /api/client/servers/{server}/comet/versions?software=paper
     */
    public function versions(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);

        $software = strtolower(trim((string) $request->query('software', 'paper')));
        $currentJar = $this->resolveTargetJarName($server);
        $plat = $this->resolvePlatform($server);

        $jarInfo = null;
        try {
            $rootEntries = $this->fileRepository->setServer($server)->getDirectory('/');
            if (is_array($rootEntries)) {
                foreach ($rootEntries as $e) {
                    if (($e['name'] ?? '') === $currentJar && !empty($e['file'])) {
                        $jarInfo = ['size' => (int) ($e['size'] ?? 0), 'modified' => $e['modified_at'] ?? null];
                        break;
                    }
                }
            }
        } catch (\Throwable $ignored) {
        }

        $versions = [];
        $hdrs = ['User-Agent' => 'CometNodes-Pterodactyl-Theme/1.0'];
        try {
            if (in_array($software, ['paper', 'folia', 'velocity', 'waterfall'], true)) {
                $res = Http::timeout(10)->withHeaders($hdrs)->get("https://fill.papermc.io/v3/projects/{$software}");
                if (!$res->successful()) {
                    return new JsonResponse(['error' => ucfirst($software) . ' Fill v3 API returned HTTP ' . $res->status()], 502);
                }
                $verGroups = $res->json('versions', []);
                $stable = [];
                $pre = [];
                if (is_array($verGroups)) {
                    foreach ($verGroups as $grpList) {
                        if (!is_array($grpList)) {
                            continue;
                        }
                        foreach ($grpList as $v) {
                            $vs = (string) $v;
                            if (str_contains($vs, '-rc') || str_contains($vs, '-pre') || str_contains($vs, '-SNAPSHOT')) {
                                $pre[] = $vs;
                            } else {
                                $stable[] = $vs;
                            }
                        }
                    }
                }
                $ordered = array_merge($stable, $pre);
                $labelName = ucfirst($software);
                foreach (array_slice($ordered, 0, 56) as $v) {
                    $isPre = str_contains($v, '-rc') || str_contains($v, '-pre') || str_contains($v, '-SNAPSHOT');
                    $versions[] = ['version' => $v, 'label' => $labelName . ' ' . $v, 'channel' => $isPre ? 'beta' : 'release'];
                }
            } elseif ($software === 'purpur') {
                $res = Http::timeout(10)->withHeaders($hdrs)->get('https://api.purpurmc.org/v2/purpur');
                if (!$res->successful()) {
                    return new JsonResponse(['error' => 'Purpur API returned HTTP ' . $res->status()], 502);
                }
                $list = array_reverse($res->json('versions', []));
                foreach (array_slice($list, 0, 56) as $v) {
                    $versions[] = ['version' => (string) $v, 'label' => 'Purpur ' . $v, 'channel' => 'release'];
                }
            } elseif ($software === 'fabric') {
                $res = Http::timeout(10)->withHeaders($hdrs)->get('https://meta.fabricmc.net/v2/versions/game');
                if (!$res->successful()) {
                    return new JsonResponse(['error' => 'Fabric Meta API returned HTTP ' . $res->status()], 502);
                }
                $list = array_values(array_filter($res->json() ?: [], fn ($x) => !empty($x['stable'])));
                foreach (array_slice($list, 0, 56) as $x) {
                    $versions[] = ['version' => (string) $x['version'], 'label' => 'Fabric ' . $x['version'], 'channel' => 'stable'];
                }
            } else {
                $res = Http::timeout(10)->withHeaders($hdrs)->get('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');
                if (!$res->successful()) {
                    return new JsonResponse(['error' => 'Mojang version manifest returned HTTP ' . $res->status()], 502);
                }
                $list = array_values(array_filter($res->json('versions', []), fn ($x) => ($x['type'] ?? '') === 'release'));
                foreach (array_slice($list, 0, 56) as $x) {
                    $versions[] = ['version' => (string) $x['id'], 'label' => 'Vanilla ' . $x['id'], 'channel' => 'release', 'meta_url' => $x['url'] ?? ''];
                }
            }
        } catch (\Throwable $e) {
            return new JsonResponse(['error' => 'Failed to fetch Minecraft versions: ' . $e->getMessage()], 502);
        }

        return new JsonResponse([
            'software' => $software,
            'current_jar' => $currentJar,
            'current_jar_info' => $jarInfo,
            'egg_name' => $this->mc->effectiveEggName($server),
            'platform' => $plat,
            'versions' => $versions,
        ]);
    }

    /**
     * POST /api/client/servers/{server}/comet/versions/install
     */
    public function installVersion(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);
        if (!$request->user()->can('file.create', $server)) {
            throw new HttpException(403, 'Missing file.create permission.');
        }

        $data = $request->validate([
            'software' => 'required|string|in:paper,purpur,folia,velocity,waterfall,fabric,vanilla',
            'version' => 'required|string|max:48',
            'meta_url' => 'nullable|string|max:400',
        ]);

        $software = $data['software'];
        $version = $data['version'];
        $jarUrl = null;
        $hdrs = ['User-Agent' => 'CometNodes-Pterodactyl-Theme/1.0'];

        if (in_array($software, ['paper', 'folia', 'velocity', 'waterfall'], true)) {
            $bRes = Http::timeout(10)->withHeaders($hdrs)->get("https://fill.papermc.io/v3/projects/{$software}/versions/{$version}/builds");
            if (!$bRes->successful()) {
                return new JsonResponse(['error' => 'Failed to fetch ' . ucfirst($software) . ' builds (HTTP ' . $bRes->status() . ').'], 502);
            }
            $builds = $bRes->json();
            if (!is_array($builds) || empty($builds)) {
                return new JsonResponse(['error' => 'No builds available for ' . $version], 404);
            }
            $chosen = null;
            foreach ($builds as $b) {
                if (strtoupper((string) ($b['channel'] ?? '')) === 'STABLE' && !empty($b['downloads'])) {
                    $chosen = $b;
                    break;
                }
            }
            if (!$chosen) {
                $chosen = $builds[0];
            }
            $downloads = $chosen['downloads'] ?? [];
            $dl = $downloads['server:default'] ?? (is_array($downloads) ? reset($downloads) : null);
            $jarUrl = is_array($dl) ? ($dl['url'] ?? null) : null;
        } elseif ($software === 'purpur') {
            $jarUrl = "https://api.purpurmc.org/v2/purpur/{$version}/latest/download";
        } elseif ($software === 'fabric') {
            $lRes = Http::timeout(10)->withHeaders($hdrs)->get('https://meta.fabricmc.net/v2/versions/loader');
            $iRes = Http::timeout(10)->withHeaders($hdrs)->get('https://meta.fabricmc.net/v2/versions/installer');
            $loaders = $lRes->json() ?: [];
            $installers = $iRes->json() ?: [];
            $loaderVer = null;
            foreach ($loaders as $l) {
                if (!empty($l['stable']) && !empty($l['version'])) {
                    $loaderVer = $l['version'];
                    break;
                }
            }
            $loaderVer = $loaderVer ?: ($loaders[0]['version'] ?? null);
            $instVer = null;
            foreach ($installers as $ins) {
                if (!empty($ins['stable']) && !empty($ins['version'])) {
                    $instVer = $ins['version'];
                    break;
                }
            }
            $instVer = $instVer ?: ($installers[0]['version'] ?? null);
            if (!$loaderVer || !$instVer) {
                return new JsonResponse(['error' => 'Unable to resolve Fabric loader version.'], 502);
            }
            $jarUrl = "https://meta.fabricmc.net/v2/versions/loader/{$version}/{$loaderVer}/{$instVer}/server/jar";
        } else {
            $metaUrl = $data['meta_url'] ?? '';
            if ($metaUrl === '' || !str_starts_with($metaUrl, 'https://piston-meta.mojang.com/')) {
                $manifest = Http::timeout(10)->get('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json')->json('versions', []);
                foreach ($manifest as $item) {
                    if (($item['id'] ?? '') === $version) {
                        $metaUrl = (string) ($item['url'] ?? '');
                        break;
                    }
                }
            }
            if ($metaUrl !== '') {
                $vJson = Http::timeout(10)->get($metaUrl)->json();
                $jarUrl = $vJson['downloads']['server']['url'] ?? null;
            }
        }

        if (!$jarUrl) {
            return new JsonResponse(['error' => 'Could not resolve server JAR download URL.'], 422);
        }

        $targetJar = $this->resolveTargetJarName($server);
        $fileRepo = $this->fileRepository->setServer($server);

        // Pull into isolated temporary directory so Wings filename/file_name quirks or existing-file locks never keep the stale JAR
        $tmpDir = '.comet_ver_tmp';
        try {
            $fileRepo->deleteFiles('/', [$tmpDir]);
        } catch (\Throwable $ignored) {
        }
        try {
            $fileRepo->createDirectory($tmpDir, '/');
        } catch (\Throwable $ignored) {
        }

        $fileRepo->pull($jarUrl, '/' . $tmpDir, [
            'filename' => $targetJar,
            'file_name' => $targetJar,
            'use_header' => false,
            'foreground' => true,
        ]);

        // Locate downloaded JAR inside /.comet_ver_tmp (handles upstream filenames too)
        $arrived = null;
        for ($try = 0; $try < 3; $try++) {
            try {
                $entries = $fileRepo->getDirectory('/' . $tmpDir);
                if (is_array($entries)) {
                    foreach ($entries as $e) {
                        if (!empty($e['file']) && (int) ($e['size'] ?? 0) > 50000) {
                            $arrived = $e;
                            break 2;
                        }
                    }
                }
            } catch (\Throwable $ignored) {
            }
            if ($try < 2) {
                usleep(350000);
            }
        }

        if (!$arrived || empty($arrived['name'])) {
            try {
                $fileRepo->deleteFiles('/', [$tmpDir]);
            } catch (\Throwable $ignored) {
            }
            return new JsonResponse([
                'error' => 'Download to Wings did not produce a valid server JAR (>50 KB). Check server disk space or upstream availability.',
            ], 502);
        }

        $arrivedName = (string) $arrived['name'];
        $bytes = (int) ($arrived['size'] ?? 0);

        // Remove stale target JAR + legacy patched cache if present, then atomically rename new JAR into place
        try {
            $fileRepo->deleteFiles('/', [$targetJar]);
        } catch (\Throwable $ignored) {
        }

        $fileRepo->renameFiles('/', [
            ['from' => $tmpDir . '/' . $arrivedName, 'to' => $targetJar],
        ]);

        try {
            $fileRepo->deleteFiles('/', [$tmpDir]);
        } catch (\Throwable $ignored) {
        }

        // Sync Pterodactyl server variables like MINECRAFT_VERSION / MC_VERSION / VANILLA_VERSION if egg defines them
        try {
            $verEnvNames = ['MINECRAFT_VERSION', 'MC_VERSION', 'VANILLA_VERSION', 'PAPER_VERSION', 'VERSION'];
            $matchingIds = [];
            foreach ($server->variables as $v) {
                if (in_array(strtoupper((string) ($v->env_variable ?? '')), $verEnvNames, true)) {
                    $matchingIds[] = $v->id;
                }
            }
            if (!empty($matchingIds)) {
                \Illuminate\Support\Facades\DB::table('server_variables')
                    ->where('server_id', $server->id)
                    ->whereIn('variable_id', $matchingIds)
                    ->update(['variable_value' => $version]);
            }
        } catch (\Throwable $ignored) {
        }

        // Persist installed engine software/version so Server List, Status, Plugins, Mods & Versions reflect the new engine
        $this->mc->setServerPlatformOverride($server, $software, $version);

        return new JsonResponse([
            'ok' => true,
            'file' => $targetJar,
            'bytes' => $bytes,
            'software' => $software,
            'version' => $version,
            'egg_name' => $this->mc->effectiveEggName($server),
            'mc_platform' => $this->mc->detectEggPlatform($server),
            'restart_required' => true,
        ]);
    }

    /**
     * GET /api/client/servers/{server}/comet/properties
     */
    public function getProperties(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);
        if (!$request->user()->can('file.read', $server)) {
            throw new HttpException(403, 'Missing file.read permission.');
        }

        return new JsonResponse([
            'properties' => $this->mc->readProperties($this->fileRepository, $server),
        ]);
    }

    /**
     * POST /api/client/servers/{server}/comet/properties
     */
    public function saveProperties(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);
        if (!$request->user()->can('file.update', $server)) {
            throw new HttpException(403, 'Missing file.update permission.');
        }

        $data = $request->validate([
            'updates' => 'required|array',
        ]);

        $allowedKeys = [
            'motd', 'max-players', 'gamemode', 'difficulty', 'pvp', 'online-mode',
            'white-list', 'enforce-whitelist', 'allow-nether', 'enable-command-block',
            'allow-flight', 'view-distance', 'simulation-distance', 'spawn-protection', 'level-seed',
        ];

        $clean = [];
        foreach ($data['updates'] as $k => $v) {
            if (in_array($k, $allowedKeys, true)) {
                $clean[$k] = trim((string) $v);
            }
        }

        $raw = '';
        try {
            $raw = $this->fileRepository->setServer($server)->getContent('/server.properties');
        } catch (\Throwable $ignored) {
        }

        $updated = $this->mc->updateProperties($raw, $clean);
        $this->fileRepository->setServer($server)->putContent('/server.properties', $updated);

        return new JsonResponse(['ok' => true, 'properties' => $this->mc->parseProperties($updated)]);
    }

    /**
     * GET /api/client/servers/{server}/comet/icon
     * Returns base64 PNG data URI for /server-icon.png if it exists.
     */
    public function getIcon(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);
        if (!$request->user()->can('file.read', $server)) {
            throw new HttpException(403, 'Missing file.read permission.');
        }

        try {
            $raw = $this->fileRepository->setServer($server)->getContent('/server-icon.png');
            if ($raw !== '' && str_starts_with($raw, "\x89PNG")) {
                return new JsonResponse([
                    'has_icon' => true,
                    'data_url' => 'data:image/png;base64,' . base64_encode($raw),
                ]);
            }
        } catch (\Throwable $ignored) {
        }

        return new JsonResponse(['has_icon' => false, 'data_url' => null]);
    }

    /**
     * POST /api/client/servers/{server}/comet/icon
     * Writes uploaded 64x64 PNG bytes directly to /server-icon.png.
     */
    public function saveIcon(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);
        if (!$request->user()->can('file.create', $server) && !$request->user()->can('file.update', $server)) {
            throw new HttpException(403, 'Missing file write permission.');
        }

        $data = $request->validate([
            'icon_base64' => 'required|string|max:700000',
        ]);

        $raw = (string) $data['icon_base64'];
        if (str_contains($raw, ',')) {
            $raw = explode(',', $raw, 2)[1];
        }
        $bin = base64_decode($raw, true);
        if ($bin === false || strlen($bin) < 24 || !str_starts_with($bin, "\x89PNG\r\n\x1a\n")) {
            return new JsonResponse(['error' => 'Invalid PNG payload. Icon must be encoded as PNG.'], 422);
        }

        $this->fileRepository->setServer($server)->putContent('/server-icon.png', $bin);

        return new JsonResponse([
            'ok' => true,
            'has_icon' => true,
            'data_url' => 'data:image/png;base64,' . base64_encode($bin),
        ]);
    }

    /**
     * DELETE /api/client/servers/{server}/comet/icon
     */
    public function deleteIcon(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);
        if (!$request->user()->can('file.delete', $server)) {
            throw new HttpException(403, 'Missing file.delete permission.');
        }

        try {
            $this->fileRepository->setServer($server)->deleteFiles('/', ['server-icon.png']);
        } catch (\Throwable $ignored) {
        }

        return new JsonResponse(['ok' => true, 'has_icon' => false, 'data_url' => null]);
    }
}
