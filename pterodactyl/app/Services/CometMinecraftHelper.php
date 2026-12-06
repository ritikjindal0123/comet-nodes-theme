<?php

namespace Pterodactyl\Services;

use Illuminate\Support\Str;
use Illuminate\Support\Facades\Cache;
use Pterodactyl\Models\Server;
use Pterodactyl\Repositories\Wings\DaemonFileRepository;
use Pterodactyl\Contracts\Repository\SettingsRepositoryInterface;

class CometMinecraftHelper
{
    private ?array $overrideCache = null;

    /**
     * Load persisted per-server engine overrides (keyed by server UUID).
     */
    private function loadPlatformOverrides(): array
    {
        if ($this->overrideCache !== null) {
            return $this->overrideCache;
        }
        try {
            $raw = app(SettingsRepositoryInterface::class)->get('settings::comet:server_platforms', '{}');
            $decoded = json_decode((string) $raw, true);
            $this->overrideCache = is_array($decoded) ? $decoded : [];
        } catch (\Throwable $ignored) {
            $this->overrideCache = [];
        }
        return $this->overrideCache;
    }

    /**
     * Return valid saved software override for a server (auto-invalidates if admin changes egg_id).
     */
    public function getServerPlatformOverride(Server $server): ?array
    {
        $map = $this->loadPlatformOverrides();
        $entry = $map[$server->uuid] ?? null;
        if (!is_array($entry) || empty($entry['software'])) {
            return null;
        }
        if (isset($entry['egg_id']) && (int) $entry['egg_id'] !== (int) $server->egg_id) {
            return null;
        }
        return $entry;
    }

    /**
     * Persist detected or user-installed Minecraft engine software & version for a server.
     */
    public function setServerPlatformOverride(Server $server, string $software, ?string $version = null): void
    {
        $sw = Str::lower(trim($software));
        if ($sw === '') {
            return;
        }
        $map = $this->loadPlatformOverrides();
        $map[$server->uuid] = [
            'software' => $sw,
            'version' => $version ?: ($map[$server->uuid]['version'] ?? null),
            'egg_id' => (int) $server->egg_id,
            'updated_at' => time(),
        ];
        $this->overrideCache = $map;
        try {
            app(SettingsRepositoryInterface::class)->set('settings::comet:server_platforms', json_encode($map));
        } catch (\Throwable $ignored) {
        }
    }

    /**
     * Normalized platform metadata & Modrinth loader compatibility map.
     */
    public function platformProfile(string $platform): array
    {
        $p = Str::lower(trim($platform));
        $profiles = [
            'velocity' => ['display_name' => 'Velocity', 'family' => 'proxy', 'plugin_loaders' => ['velocity'], 'mod_loaders' => []],
            'waterfall' => ['display_name' => 'Waterfall', 'family' => 'proxy', 'plugin_loaders' => ['bungeecord', 'waterfall'], 'mod_loaders' => []],
            'bungeecord' => ['display_name' => 'BungeeCord', 'family' => 'proxy', 'plugin_loaders' => ['bungeecord', 'waterfall'], 'mod_loaders' => []],
            'neoforge' => ['display_name' => 'NeoForge', 'family' => 'mods', 'plugin_loaders' => [], 'mod_loaders' => ['neoforge']],
            'forge' => ['display_name' => 'Forge', 'family' => 'mods', 'plugin_loaders' => [], 'mod_loaders' => ['forge']],
            'arclight' => ['display_name' => 'Arclight', 'family' => 'hybrid', 'plugin_loaders' => ['paper', 'spigot', 'bukkit'], 'mod_loaders' => ['forge']],
            'mohist' => ['display_name' => 'Mohist', 'family' => 'hybrid', 'plugin_loaders' => ['paper', 'spigot', 'bukkit'], 'mod_loaders' => ['forge']],
            'quilt' => ['display_name' => 'Quilt', 'family' => 'mods', 'plugin_loaders' => [], 'mod_loaders' => ['quilt', 'fabric']],
            'fabric' => ['display_name' => 'Fabric', 'family' => 'mods', 'plugin_loaders' => [], 'mod_loaders' => ['fabric']],
            'folia' => ['display_name' => 'Folia', 'family' => 'plugins', 'plugin_loaders' => ['folia', 'paper'], 'mod_loaders' => []],
            'purpur' => ['display_name' => 'Purpur', 'family' => 'plugins', 'plugin_loaders' => ['purpur', 'paper', 'spigot', 'bukkit'], 'mod_loaders' => []],
            'pufferfish' => ['display_name' => 'Pufferfish', 'family' => 'plugins', 'plugin_loaders' => ['paper', 'spigot', 'bukkit'], 'mod_loaders' => []],
            'spigot' => ['display_name' => 'Spigot', 'family' => 'plugins', 'plugin_loaders' => ['spigot', 'bukkit', 'paper'], 'mod_loaders' => []],
            'bedrock' => ['display_name' => 'Bedrock', 'family' => 'bedrock', 'plugin_loaders' => [], 'mod_loaders' => []],
            'vanilla' => ['display_name' => 'Vanilla', 'family' => 'vanilla', 'plugin_loaders' => [], 'mod_loaders' => []],
            'paper' => ['display_name' => 'Paper', 'family' => 'plugins', 'plugin_loaders' => ['paper', 'purpur', 'spigot', 'bukkit', 'folia'], 'mod_loaders' => []],
        ];

        $cfg = $profiles[$p] ?? $profiles['paper'];
        $resolved = isset($profiles[$p]) ? $p : 'paper';

        return [
            'platform' => $resolved,
            'display_name' => $cfg['display_name'],
            'family' => $cfg['family'],
            'supports_plugins' => count($cfg['plugin_loaders']) > 0,
            'supports_mods' => count($cfg['mod_loaders']) > 0,
            'supports_addons' => ($cfg['family'] !== 'proxy' && $cfg['family'] !== 'bedrock'),
            'plugin_loaders' => $cfg['plugin_loaders'],
            'mod_loaders' => $cfg['mod_loaders'],
        ];
    }

    /**
     * Return user-visible engine/egg name (reflecting software switched via Versions installer).
     */
    public function effectiveEggName(Server $server): string
    {
        $override = $this->getServerPlatformOverride($server);
        if ($override) {
            $prof = $this->platformProfile((string) $override['software']);
            if (!empty($override['version']) && $prof['platform'] === 'vanilla') {
                return 'Vanilla Minecraft';
            }
            return $prof['display_name'];
        }
        return $server->egg ? (string) $server->egg->name : 'Server';
    }

    /**
     * Inspect root files on Wings when no override exists yet (detects Paper/Purpur/Folia/Fabric/Velocity switched earlier).
     */
    public function syncPlatformFromFiles(DaemonFileRepository $fileRepo, Server $server): void
    {
        if ($this->getServerPlatformOverride($server) !== null) {
            return;
        }
        $probeKey = 'comet_plat_probe:' . $server->uuid;
        if (Cache::get($probeKey)) {
            return;
        }
        Cache::put($probeKey, 1, 45);

        try {
            $repo = $fileRepo->setServer($server);
            $entries = $repo->getDirectory('/');
            if (!is_array($entries)) {
                return;
            }
            $names = [];
            foreach ($entries as $e) {
                if (!empty($e['name'])) {
                    $names[Str::lower((string) $e['name'])] = $e;
                }
            }

            $detected = null;
            $version = null;

            if (isset($names['version_history.json'])) {
                try {
                    $vh = json_decode($repo->getContent('/version_history.json'), true);
                    $cur = Str::lower((string) ($vh['currentVersion'] ?? ''));
                    if (Str::contains($cur, 'folia')) {
                        $detected = 'folia';
                    } elseif (Str::contains($cur, 'purpur')) {
                        $detected = 'purpur';
                    } elseif (Str::contains($cur, 'pufferfish')) {
                        $detected = 'pufferfish';
                    } elseif (Str::contains($cur, 'paper')) {
                        $detected = 'paper';
                    }
                    if (preg_match('/(\d+\.\d+(?:\.\d+)?)/', (string) ($vh['currentVersion'] ?? ''), $vm)) {
                        $version = $vm[1];
                    }
                } catch (\Throwable $ignored) {
                }
            }

            if (!$detected) {
                if (isset($names['velocity.toml'])) {
                    $detected = 'velocity';
                } elseif (isset($names['waterfall.yml'])) {
                    $detected = 'waterfall';
                } elseif (isset($names['purpur.yml'])) {
                    $detected = 'purpur';
                } elseif (isset($names['folia.yml'])) {
                    $detected = 'folia';
                } elseif (isset($names['paper.yml']) || isset($names['paper-global.yml'])) {
                    $detected = 'paper';
                } elseif (isset($names['config']) && empty($names['config']['file'])) {
                    try {
                        $cfgEntries = $repo->getDirectory('/config');
                        if (is_array($cfgEntries)) {
                            foreach ($cfgEntries as $ce) {
                                $cn = Str::lower((string) ($ce['name'] ?? ''));
                                if ($cn === 'paper-global.yml' || $cn === 'paper-world-defaults.yml') {
                                    $detected = 'paper';
                                    break;
                                }
                            }
                        }
                    } catch (\Throwable $ignored) {
                    }
                }
            }

            if (!$detected) {
                if (isset($names['.fabric'])) {
                    $detected = 'fabric';
                } elseif (isset($names['spigot.yml']) || isset($names['bukkit.yml']) || isset($names['plugins'])) {
                    $detected = 'paper';
                }
            }

            if ($detected) {
                $this->setServerPlatformOverride($server, $detected, $version);
            }
        } catch (\Throwable $ignored) {
        }
    }
    /**
     * Strictly determine whether the given server runs a Minecraft Egg.
     * Discord bots, Node.js, Python, Voice, Databases, etc. return false.
     */
    public function isMinecraftServer(Server $server): bool
    {
        $server->loadMissing(['egg', 'nest']);

        $egg = $server->egg;
        $nest = $server->nest;

        if (!$egg) {
            return false;
        }

        // Reject known non-Minecraft bots / languages / runtimes immediately
        $nonMcNeedles = ['discord', 'bot', 'nodejs', 'node.js', 'python', 'ts3', 'teamspeak', 'mumble', 'postgres', 'redis', 'mongodb', 'mariadb', 'mysql', 'rust', 'terraria', 'csgo', 'cs2', 'valheim', 'palworld', 'ark'];
        $eggName = Str::lower((string) $egg->name);
        $nestName = Str::lower((string) ($nest ? $nest->name : ''));

        foreach ($nonMcNeedles as $bad) {
            if (Str::contains($eggName, $bad) || Str::contains($nestName, $bad)) {
                return false;
            }
        }

        // Check Egg features, tags, name, Nest name, and Docker images for Minecraft markers
        $mcMarkers = [
            'minecraft', 'paper', 'purpur', 'spigot', 'bukkit', 'craftbukkit',
            'forge', 'neoforge', 'fabric', 'quilt', 'folia', 'pufferfish',
            'bungeecord', 'waterfall', 'velocity', 'vanilla minecraft', 'mohist',
            'arclight', 'tuinity', 'yatopia', 'sponge', 'bedrock', 'pocketmine', 'nukkit',
        ];

        if (is_array($egg->features)) {
            foreach ($egg->features as $feat) {
                if (Str::contains(Str::lower((string) $feat), ['eula', 'java_version', 'minecraft'])) {
                    return true;
                }
            }
        }

        $haystack = $eggName . ' ' . $nestName . ' ' . Str::lower((string) $server->startup);
        if (is_array($egg->docker_images)) {
            $haystack .= ' ' . Str::lower(implode(' ', array_values($egg->docker_images)));
        }

        foreach ($mcMarkers as $marker) {
            if (Str::contains($haystack, $marker)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Classify any server Egg into minecraft | python | nodejs | generic for theme UI & banners.
     */
    public function detectEggType(Server $server): string
    {
        if ($this->isMinecraftServer($server)) {
            return 'minecraft';
        }

        $server->loadMissing(['egg', 'nest']);
        $haystack = Str::lower(
            ($server->egg ? $server->egg->name : '') . ' ' .
            ($server->nest ? $server->nest->name : '') . ' ' .
            ($server->startup ?? '')
        );
        if ($server->egg && is_array($server->egg->docker_images)) {
            $haystack .= ' ' . Str::lower(implode(' ', array_values($server->egg->docker_images)));
        }

        if (Str::contains($haystack, ['python', 'pycord', 'nextcord', 'pip', 'django', 'flask', 'fastapi'])) {
            return 'python';
        }

        if (Str::contains($haystack, ['node', 'nodejs', 'node.js', 'npm', 'discord.js', 'discord', 'typescript', 'bun', 'deno'])) {
            return 'nodejs';
        }

        return 'generic';
    }

    /**
     * Detect exact Minecraft server engine/egg platform and compatible Modrinth loaders.
     */
    public function detectEggPlatform(Server $server): array
    {
        $override = $this->getServerPlatformOverride($server);
        if ($override) {
            return $this->platformProfile((string) $override['software']);
        }

        $server->loadMissing(['egg', 'nest', 'variables']);
        $jarVar = $server->variables->firstWhere('env_variable', 'SERVER_JARFILE');
        $jarName = Str::lower((string) (($jarVar ? $jarVar->server_value : null) ?: ''));

        $haystack = Str::lower(
            ($server->egg ? $server->egg->name : '') . ' ' .
            ($server->nest ? $server->nest->name : '') . ' ' .
            ($server->startup ?? '') . ' ' .
            $jarName
        );
        if ($server->egg && is_array($server->egg->docker_images)) {
            $haystack .= ' ' . Str::lower(implode(' ', array_values($server->egg->docker_images)));
        }

        $platform = 'paper';
        if (Str::contains($haystack, ['velocity'])) {
            $platform = 'velocity';
        } elseif (Str::contains($haystack, ['waterfall', 'bungeecord', 'bungee'])) {
            $platform = Str::contains($haystack, 'waterfall') ? 'waterfall' : 'bungeecord';
        } elseif (Str::contains($haystack, ['neoforge'])) {
            $platform = 'neoforge';
        } elseif (Str::contains($haystack, ['forge', 'mohist', 'arclight'])) {
            $platform = Str::contains($haystack, 'arclight') ? 'arclight' : (Str::contains($haystack, 'mohist') ? 'mohist' : 'forge');
        } elseif (Str::contains($haystack, ['quilt'])) {
            $platform = 'quilt';
        } elseif (Str::contains($haystack, ['fabric'])) {
            $platform = 'fabric';
        } elseif (Str::contains($haystack, ['folia'])) {
            $platform = 'folia';
        } elseif (Str::contains($haystack, ['purpur'])) {
            $platform = 'purpur';
        } elseif (Str::contains($haystack, ['pufferfish'])) {
            $platform = 'pufferfish';
        } elseif (Str::contains($haystack, ['spigot', 'bukkit', 'craftbukkit'])) {
            $platform = 'spigot';
        } elseif (Str::contains($haystack, ['bedrock', 'pocketmine', 'nukkit'])) {
            $platform = 'bedrock';
        } elseif (Str::contains($haystack, ['vanilla']) && !Str::contains($haystack, ['paper', 'purpur', 'spigot', 'fabric', 'forge'])) {
            $platform = 'vanilla';
        }

        return $this->platformProfile($platform);
    }

    /**
     * Parse raw server.properties into associative key => value array.
     */
    public function parseProperties(string $raw): array
    {
        $props = [];
        $lines = preg_split("/\r\n|\n|\r/", $raw) ?: [];
        foreach ($lines as $line) {
            $trimmed = trim($line);
            if ($trimmed === '' || str_starts_with($trimmed, '#') || !str_contains($trimmed, '=')) {
                continue;
            }
            [$k, $v] = explode('=', $trimmed, 2);
            $props[trim($k)] = trim($v);
        }

        return $props;
    }

    /**
     * Safely update existing server.properties keys without stripping comments.
     */
    public function updateProperties(string $raw, array $updates): string
    {
        $lines = preg_split("/\r\n|\n|\r/", $raw) ?: [];
        $remaining = $updates;
        $out = [];

        foreach ($lines as $line) {
            $trimmed = trim($line);
            if ($trimmed !== '' && !str_starts_with($trimmed, '#') && str_contains($trimmed, '=')) {
                [$k] = explode('=', $trimmed, 2);
                $key = trim($k);
                if (array_key_exists($key, $remaining)) {
                    $out[] = $key . '=' . $remaining[$key];
                    unset($remaining[$key]);
                    continue;
                }
            }
            $out[] = $line;
        }

        foreach ($remaining as $k => $v) {
            $out[] = $k . '=' . $v;
        }

        return implode("\n", $out) . "\n";
    }

    /**
     * Safely read JSON array file (whitelist.json, ops.json, banned-players.json, etc.).
     */
    public function readJsonList(DaemonFileRepository $fileRepo, Server $server, string $path): array
    {
        try {
            $raw = $fileRepo->setServer($server)->getContent($path);
            $decoded = json_decode($raw, true);

            return is_array($decoded) ? $decoded : [];
        } catch (\Throwable $e) {
            return [];
        }
    }

    /**
     * Safely read server.properties or return empty array if missing.
     */
    public function readProperties(DaemonFileRepository $fileRepo, Server $server): array
    {
        try {
            $raw = $fileRepo->setServer($server)->getContent('/server.properties');

            return $this->parseProperties($raw);
        } catch (\Throwable $e) {
            return [];
        }
    }

    /**
     * Inspect server root folders via Wings to identify Minecraft worlds cleanly.
     */
    public function listWorlds(DaemonFileRepository $fileRepo, Server $server, array $props): array
    {
        $defaultWorld = $props['level-name'] ?? 'world';
        $difficulty = ucfirst(strtolower((string) ($props['difficulty'] ?? 'normal')));
        $pvp = (($props['pvp'] ?? 'true') === 'true');
        $cmdBlocks = (($props['enable-command-block'] ?? 'false') === 'true');
        $seed = $props['level-seed'] ?? 'Auto';

        $worlds = [];
        try {
            $entries = $fileRepo->setServer($server)->getDirectory('/');
            if (!is_array($entries)) {
                return [];
            }

            foreach ($entries as $entry) {
                $isDir = empty($entry['file']) && (($entry['directory'] ?? false) || Str::startsWith((string) ($entry['mode'] ?? ''), 'd'));
                $name = (string) ($entry['name'] ?? '');
                if (!$isDir || $name === '' || in_array($name, ['logs', 'plugins', 'mods', 'packs', 'resource_packs', 'behavior_packs', 'cache', 'config', 'libraries', 'versions', 'bundler', '.cache'], true)) {
                    continue;
                }

                // Check if folder contains level.dat or comet-world.json marker
                $hasLevelDat = false;
                $hasMarker = false;
                try {
                    $sub = $fileRepo->setServer($server)->getDirectory('/' . $name);
                    if (is_array($sub)) {
                        foreach ($sub as $sf) {
                            $fn = (string) ($sf['name'] ?? '');
                            if ($fn === 'level.dat') {
                                $hasLevelDat = true;
                            } elseif ($fn === '.comet-world.json') {
                                $hasMarker = true;
                            }
                        }
                    }
                } catch (\Throwable $ignored) {
                }

                if (!$hasLevelDat && !$hasMarker && !in_array($name, [$defaultWorld, $defaultWorld . '_nether', $defaultWorld . '_the_end'], true)) {
                    continue;
                }

                $env = 'Overworld';
                if (Str::endsWith($name, '_nether') || Str::contains(Str::lower($name), 'nether')) {
                    $env = 'Nether';
                } elseif (Str::endsWith($name, '_the_end') || Str::contains(Str::lower($name), '_end')) {
                    $env = 'The End';
                }

                $worlds[] = [
                    'name' => $name,
                    'env' => $env,
                    'seed' => $seed !== '' ? $seed : 'Random',
                    'level_type' => $props['level-type'] ?? 'minecraft:normal',
                    'modified' => $entry['modified_at'] ?? null,
                    'difficulty' => $difficulty,
                    'pvp' => $pvp,
                    'cmd_blocks' => $cmdBlocks,
                    'generated' => $hasLevelDat,
                    'is_default' => ($name === $defaultWorld),
                ];
            }
        } catch (\Throwable $e) {
            return [];
        }

        return $worlds;
    }

    /**
     * Inspect /plugins directory via Wings and return installed plugins (.jar / .jar.disabled).
     */
    public function listInstalledPlugins(DaemonFileRepository $fileRepo, Server $server): array
    {
        try {
            $entries = $fileRepo->setServer($server)->getDirectory('/plugins');
            if (!is_array($entries)) {
                return [];
            }

            $plugins = [];
            foreach ($entries as $entry) {
                $name = (string) ($entry['name'] ?? '');
                $isFile = !empty($entry['file']);
                if (!$isFile) {
                    continue;
                }

                $enabled = Str::endsWith(Str::lower($name), '.jar');
                $disabled = Str::endsWith(Str::lower($name), '.jar.disabled');
                if (!$enabled && !$disabled) {
                    continue;
                }

                $base = preg_replace('/\.jar(\.disabled)?$/i', '', $name);
                $version = 'Unknown';
                $displayName = $base;
                if (preg_match('/^(.+?)[- _]v?(\d+\.\d+[\w.-]*)$/i', $base, $m)) {
                    $displayName = $m[1];
                    $version = $m[2];
                }

                $plugins[] = [
                    'file' => $name,
                    'name' => $displayName,
                    'version' => $version,
                    'size' => (int) ($entry['size'] ?? 0),
                    'modified' => $entry['modified_at'] ?? null,
                    'enabled' => $enabled,
                ];
            }

            usort($plugins, fn ($a, $b) => strcasecmp($a['name'], $b['name']));

            return $plugins;
        } catch (\Throwable $e) {
            return [];
        }
    }

    /**
     * Perform a fast Server List Ping (SLP 1.7+) to fetch live online/max players & player sample.
     */
    public function queryMinecraftPing(string $host, int $port): array
    {
        $result = [
            'online' => false,
            'players_online' => 0,
            'players_max' => 0,
            'sample' => [],
            'version' => null,
        ];

        $fp = @fsockopen($host, $port, $errno, $errstr, 0.8);
        if (!$fp) {
            return $result;
        }

        try {
            stream_set_timeout($fp, 1);

            // Build SLP Handshake packet (Protocol -1 / 767 + host + port + nextState=1)
            $hostLen = chr(strlen($host));
            $data = "\x00\x04" . $hostLen . $host . pack('n', $port) . "\x01";
            $handshake = $this->packVarInt(strlen($data)) . $data;

            fwrite($fp, $handshake);
            fwrite($fp, "\x01\x00"); // Status request packet

            $packetLen = $this->readVarInt($fp);
            if ($packetLen <= 0) {
                fclose($fp);
                return $result;
            }

            $packetId = $this->readVarInt($fp);
            $jsonLen = $this->readVarInt($fp);
            if ($packetId !== 0 || $jsonLen <= 0 || $jsonLen > 65536) {
                fclose($fp);
                return $result;
            }

            $json = '';
            while (strlen($json) < $jsonLen) {
                $chunk = fread($fp, $jsonLen - strlen($json));
                if ($chunk === false || $chunk === '') {
                    break;
                }
                $json .= $chunk;
            }

            fclose($fp);

            $decoded = json_decode($json, true);
            if (!is_array($decoded)) {
                return $result;
            }

            $result['online'] = true;
            $result['players_online'] = (int) ($decoded['players']['online'] ?? 0);
            $result['players_max'] = (int) ($decoded['players']['max'] ?? 0);
            $result['version'] = $decoded['version']['name'] ?? null;

            $samples = $decoded['players']['sample'] ?? [];
            if (is_array($samples)) {
                foreach ($samples as $sp) {
                    if (!empty($sp['name'])) {
                        $result['sample'][] = [
                            'name' => (string) $sp['name'],
                            'uuid' => (string) ($sp['id'] ?? ''),
                        ];
                    }
                }
            }

            return $result;
        } catch (\Throwable $e) {
            if (is_resource($fp)) {
                fclose($fp);
            }

            return $result;
        }
    }

    private function packVarInt(int $val): string
    {
        $out = '';
        while (true) {
            if (($val & ~0x7F) === 0) {
                $out .= chr($val);
                return $out;
            }
            $out .= chr(($val & 0x7F) | 0x80);
            $val >>= 7;
        }
    }

    private function readVarInt($fp): int
    {
        $numRead = 0;
        $result = 0;
        do {
            $byte = fread($fp, 1);
            if ($byte === false || $byte === '') {
                return -1;
            }
            $val = ord($byte);
            $result |= ($val & 0x7F) << (7 * $numRead);
            $numRead++;
            if ($numRead > 5) {
                return -1;
            }
        } while (($val & 0x80) !== 0);

        return $result;
    }
}
