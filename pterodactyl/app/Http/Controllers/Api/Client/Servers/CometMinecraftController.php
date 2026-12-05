<?php

namespace Pterodactyl\Http\Controllers\Api\Client\Servers;

use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Http;
use Pterodactyl\Models\Server;
use Pterodactyl\Services\CometMinecraftHelper;
use Pterodactyl\Repositories\Wings\DaemonFileRepository;
use Pterodactyl\Repositories\Wings\DaemonCommandRepository;
use Pterodactyl\Http\Controllers\Api\Client\ClientApiController;
use Symfony\Component\HttpKernel\Exception\HttpException;

class CometMinecraftController extends ClientApiController
{
    public function __construct(
        private CometMinecraftHelper $mc,
        private DaemonFileRepository $fileRepository,
        private DaemonCommandRepository $commandRepository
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
     * GET /api/client/comet/eggs
     * Batch egg & Minecraft detection metadata for Server List cards.
     */
    public function eggs(Request $request): JsonResponse
    {
        $servers = $request->user()->accessibleServers()->with(['egg', 'nest'])->get();
        $out = [];
        foreach ($servers as $srv) {
            $isMc = $this->mc->isMinecraftServer($srv);
            $out[$srv->uuidShort] = [
                'uuid' => $srv->uuid,
                'identifier' => $srv->uuidShort,
                'is_minecraft' => $isMc,
                'egg_type' => $this->mc->detectEggType($srv),
                'egg_name' => $srv->egg ? $srv->egg->name : 'Server',
                'nest_name' => $srv->nest ? $srv->nest->name : '',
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
        $server->loadMissing(['egg', 'nest']);

        $isMc = $this->mc->isMinecraftServer($server);
        $eggType = $this->mc->detectEggType($server);

        return new JsonResponse([
            'is_minecraft' => $isMc,
            'egg_type' => $eggType,
            'egg_name' => $server->egg ? $server->egg->name : null,
            'nest_name' => $server->nest ? $server->nest->name : null,
        ]);
    }

    /**
     * GET /api/client/servers/{server}/comet/players
     */
    public function players(Request $request, Server $server): JsonResponse
    {
        $this->ensureMinecraft($server);

        $props = $this->mc->readProperties($this->fileRepository, $server);
        $whitelist = $this->mc->readJsonList($this->fileRepository, $server, '/whitelist.json');
        $ops = $this->mc->readJsonList($this->fileRepository, $server, '/ops.json');
        $banned = $this->mc->readJsonList($this->fileRepository, $server, '/banned-players.json');
        $bannedIps = $this->mc->readJsonList($this->fileRepository, $server, '/banned-ips.json');

        $server->loadMissing(['allocation', 'node']);
        $ping = ['online' => false, 'players_online' => 0, 'players_max' => (int) ($props['max-players'] ?? 20), 'sample' => []];
        if ($server->allocation && $server->node) {
            $host = $server->allocation->ip === '0.0.0.0' ? $server->node->fqdn : $server->allocation->ip;
            $ping = $this->mc->queryMinecraftPing($host, (int) $server->allocation->port);
        }

        return new JsonResponse([
            'whitelist_enabled' => (($props['white-list'] ?? 'false') === 'true'),
            'online_count' => $ping['players_online'],
            'max_players' => $ping['players_max'] ?: (int) ($props['max-players'] ?? 20),
            'online_players' => $ping['sample'],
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
            'default_world' => 'nullable|string|max:120',
        ]);

        $diff = strtolower($data['difficulty']);
        $updates = [
            'difficulty' => $diff,
            'pvp' => $data['pvp'] ? 'true' : 'false',
            'enable-command-block' => $data['enable_command_block'] ? 'true' : 'false',
        ];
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

        $query = trim((string) $request->query('q', ''));
        $category = trim((string) $request->query('category', ''));

        $facets = [['project_type:plugin'], ['server_side:required', 'server_side:optional']];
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

        return new JsonResponse(['plugins' => $items]);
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

        $chosenFile = null;
        foreach ($versions as $ver) {
            $loaders = array_map('strtolower', $ver['loaders'] ?? []);
            if (array_intersect($loaders, ['paper', 'purpur', 'spigot', 'bukkit', 'folia', 'velocity', 'waterfall', 'bungeecord']) || count($loaders) === 0) {
                foreach ($ver['files'] ?? [] as $f) {
                    if (!empty($f['url']) && str_ends_with(strtolower($f['filename'] ?? ''), '.jar')) {
                        $chosenFile = $f;
                        break 2;
                    }
                }
            }
        }

        if (!$chosenFile) {
            foreach ($versions[0]['files'] ?? [] as $f) {
                if (!empty($f['url'])) {
                    $chosenFile = $f;
                    break;
                }
            }
        }

        if (!$chosenFile) {
            return new JsonResponse(['error' => 'No .jar artifact available for this plugin release.'], 422);
        }

        try {
            $this->fileRepository->setServer($server)->createDirectory('plugins', '/');
        } catch (\Throwable $ignored) {
        }

        $filename = basename($chosenFile['filename'] ?? ($projectId . '.jar'));
        $this->fileRepository->setServer($server)->pull($chosenFile['url'], '/plugins', [
            'filename' => $filename,
            'use_header' => true,
            'foreground' => true,
        ]);

        return new JsonResponse([
            'ok' => true,
            'file' => $filename,
            'url' => $chosenFile['url'],
        ]);
    }
}
