<?php

namespace Pterodactyl\Services;

use Illuminate\Support\Str;
use Pterodactyl\Models\Server;
use Pterodactyl\Repositories\Wings\DaemonFileRepository;

class CometMinecraftHelper
{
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
        $family = 'plugins';
        $pluginLoaders = ['paper', 'purpur', 'spigot', 'bukkit', 'folia'];
        $modLoaders = [];

        if (Str::contains($haystack, ['velocity'])) {
            $platform = 'velocity';
            $family = 'proxy';
            $pluginLoaders = ['velocity'];
        } elseif (Str::contains($haystack, ['waterfall', 'bungeecord', 'bungee'])) {
            $platform = Str::contains($haystack, 'waterfall') ? 'waterfall' : 'bungeecord';
            $family = 'proxy';
            $pluginLoaders = ['bungeecord', 'waterfall'];
        } elseif (Str::contains($haystack, ['neoforge'])) {
            $platform = 'neoforge';
            $family = 'mods';
            $pluginLoaders = [];
            $modLoaders = ['neoforge'];
        } elseif (Str::contains($haystack, ['forge', 'mohist', 'arclight'])) {
            $isHybrid = Str::contains($haystack, ['mohist', 'arclight']);
            $platform = $isHybrid ? (Str::contains($haystack, 'arclight') ? 'arclight' : 'mohist') : 'forge';
            $family = $isHybrid ? 'hybrid' : 'mods';
            $pluginLoaders = $isHybrid ? ['paper', 'spigot', 'bukkit'] : [];
            $modLoaders = ['forge'];
        } elseif (Str::contains($haystack, ['quilt'])) {
            $platform = 'quilt';
            $family = 'mods';
            $pluginLoaders = [];
            $modLoaders = ['quilt', 'fabric'];
        } elseif (Str::contains($haystack, ['fabric'])) {
            $platform = 'fabric';
            $family = 'mods';
            $pluginLoaders = [];
            $modLoaders = ['fabric'];
        } elseif (Str::contains($haystack, ['folia'])) {
            $platform = 'folia';
            $family = 'plugins';
            $pluginLoaders = ['folia', 'paper'];
        } elseif (Str::contains($haystack, ['purpur'])) {
            $platform = 'purpur';
            $family = 'plugins';
            $pluginLoaders = ['purpur', 'paper', 'spigot', 'bukkit'];
        } elseif (Str::contains($haystack, ['pufferfish'])) {
            $platform = 'pufferfish';
            $family = 'plugins';
            $pluginLoaders = ['paper', 'spigot', 'bukkit'];
        } elseif (Str::contains($haystack, ['spigot', 'bukkit', 'craftbukkit'])) {
            $platform = 'spigot';
            $family = 'plugins';
            $pluginLoaders = ['spigot', 'bukkit', 'paper'];
        } elseif (Str::contains($haystack, ['bedrock', 'pocketmine', 'nukkit'])) {
            $platform = 'bedrock';
            $family = 'bedrock';
            $pluginLoaders = [];
        } elseif (Str::contains($haystack, ['vanilla']) && !Str::contains($haystack, ['paper', 'purpur', 'spigot', 'fabric', 'forge'])) {
            $platform = 'vanilla';
            $family = 'vanilla';
            $pluginLoaders = [];
        }

        return [
            'platform' => $platform,
            'family' => $family,
            'supports_plugins' => count($pluginLoaders) > 0,
            'supports_mods' => count($modLoaders) > 0,
            'supports_addons' => ($family !== 'proxy' && $family !== 'bedrock'),
            'plugin_loaders' => $pluginLoaders,
            'mod_loaders' => $modLoaders,
        ];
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
