<?php

namespace Pterodactyl\Services;

use Illuminate\Support\Str;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Pterodactyl\Models\Server;
use Pterodactyl\Models\Allocation;
use Pterodactyl\Contracts\Repository\SettingsRepositoryInterface;

class CometSubdomainService
{
    public const KEY_ENABLED = 'settings::comet:subdomain_enabled';
    public const KEY_DEFAULT_LIMIT = 'settings::comet:subdomain_default_limit';
    public const KEY_CF_TOKEN = 'settings::comet:subdomain_cf_token';
    public const KEY_CF_EMAIL = 'settings::comet:subdomain_cf_email';
    public const KEY_DOMAINS = 'settings::comet:subdomain_domains';
    public const KEY_NODE_TARGETS = 'settings::comet:subdomain_node_targets';
    public const KEY_SERVER_LIMITS = 'settings::comet:subdomain_server_limits';
    public const KEY_RECORDS = 'settings::comet:subdomain_records';

    private const RESERVED_LABELS = [
        '@', 'www', 'mail', 'smtp', 'imap', 'pop', 'webmail', 'ftp', 'sftp',
        'ns', 'ns1', 'ns2', 'ns3', 'ns4', 'dns', 'panel', 'admin', 'api',
        'node', 'nodes', 'wings', 'localhost', 'cpanel', 'whm', 'autodiscover',
    ];

    public function __construct(
        private SettingsRepositoryInterface $settings,
        private CometMinecraftHelper $mc
    ) {
    }

    public function isEnabled(): bool
    {
        return $this->settings->get(self::KEY_ENABLED, '1') === '1';
    }

    public function getDefaultLimit(): int
    {
        $val = (int) $this->settings->get(self::KEY_DEFAULT_LIMIT, '1');
        return max(0, min(50, $val));
    }

    public function getServerLimit(Server $server): int
    {
        if (!$this->isEnabled()) {
            return 0;
        }
        $overrides = $this->decodeJsonSetting(self::KEY_SERVER_LIMITS);
        foreach ([$server->uuidShort, $server->uuid, (string) $server->id] as $key) {
            if (array_key_exists($key, $overrides) && is_numeric($overrides[$key])) {
                return max(0, min(50, (int) $overrides[$key]));
            }
        }
        return $this->getDefaultLimit();
    }

    public function getDomains(): array
    {
        $raw = $this->decodeJsonSetting(self::KEY_DOMAINS);
        $clean = [];
        foreach ($raw as $row) {
            if (!is_array($row)) {
                continue;
            }
            $domain = Str::lower(trim((string) ($row['domain'] ?? '')));
            $domain = preg_replace('/[^a-z0-9.-]/', '', $domain);
            $domain = trim($domain, '.');
            if ($domain === '' || !str_contains($domain, '.')) {
                continue;
            }
            $clean[] = [
                'domain' => $domain,
                'zone_id' => trim((string) ($row['zone_id'] ?? '')),
                'srv_mode' => ($row['srv_mode'] ?? 'auto') === 'none' ? 'none' : 'auto',
            ];
        }
        return $clean;
    }

    public function isConfigured(): bool
    {
        return $this->isEnabled()
            && $this->getDecryptedToken() !== ''
            && count($this->getDomains()) > 0;
    }

    public function getAdminConfig(): array
    {
        return [
            'enabled' => $this->isEnabled(),
            'default_limit' => $this->getDefaultLimit(),
            'has_token' => $this->getDecryptedToken() !== '',
            'cf_email' => (string) $this->settings->get(self::KEY_CF_EMAIL, ''),
            'domains' => $this->getDomains(),
            'node_targets' => $this->decodeJsonSetting(self::KEY_NODE_TARGETS),
            'server_limits' => $this->decodeJsonSetting(self::KEY_SERVER_LIMITS),
            'total_records' => count($this->getAllRecords()),
        ];
    }

    public function getAllRecords(): array
    {
        $list = $this->decodeJsonSetting(self::KEY_RECORDS);
        return array_values(array_filter($list, fn ($r) => is_array($r) && !empty($r['fqdn'])));
    }

    public function getServerRecords(Server $server): array
    {
        return array_values(array_filter(
            $this->getAllRecords(),
            fn ($r) => ($r['server_uuid'] ?? '') === $server->uuid || ($r['server_identifier'] ?? '') === $server->uuidShort
        ));
    }

    public function getPrimaryFqdn(Server $server): ?string
    {
        $records = $this->getServerRecords($server);
        if (empty($records)) {
            return null;
        }
        $server->loadMissing(['allocation']);
        $defId = (int) ($server->allocation_id ?? 0);
        foreach ($records as $r) {
            if ($defId > 0 && (int) ($r['allocation_id'] ?? 0) === $defId) {
                return (string) $r['fqdn'];
            }
        }
        return (string) $records[0]['fqdn'];
    }

    public function validateLabel(string $label): ?string
    {
        $clean = Str::lower(trim($label));
        if ($clean === '') {
            return 'Subdomain prefix cannot be empty.';
        }
        if (strlen($clean) < 2 || strlen($clean) > 32) {
            return 'Subdomain must be between 2 and 32 characters.';
        }
        if (!preg_match('/^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/', $clean) || str_contains($clean, '--')) {
            return 'Only lowercase letters, numbers, and single hyphens are allowed.';
        }
        if (in_array($clean, self::RESERVED_LABELS, true)) {
            return "'{$clean}' is a reserved system prefix. Please choose another name.";
        }
        return null;
    }

    /**
     * Check availability both locally and on Cloudflare DNS.
     */
    public function checkAvailability(string $label, string $domainName): array
    {
        $cleanLabel = Str::lower(trim($label));
        if ($err = $this->validateLabel($cleanLabel)) {
            return ['available' => false, 'reason' => $err];
        }

        $domainRow = $this->findDomainConfig($domainName);
        if (!$domainRow) {
            return ['available' => false, 'reason' => 'Selected root domain is not enabled.'];
        }

        $fqdn = $cleanLabel . '.' . $domainRow['domain'];
        foreach ($this->getAllRecords() as $rec) {
            if (Str::lower((string) ($rec['fqdn'] ?? '')) === $fqdn) {
                return ['available' => false, 'reason' => "{$fqdn} is already claimed by a server."];
            }
        }

        if ($this->getDecryptedToken() === '') {
            return ['available' => false, 'reason' => 'Cloudflare API token is not configured by the administrator yet.'];
        }

        try {
            $zoneId = $this->resolveZoneId($domainRow);
            $existing = $this->cfRequest('GET', "/zones/{$zoneId}/dns_records", ['name' => $fqdn]);
            if (!empty($existing['result'])) {
                return ['available' => false, 'reason' => "{$fqdn} already exists in Cloudflare DNS."];
            }
            $srvExisting = $this->cfRequest('GET', "/zones/{$zoneId}/dns_records", [
                'type' => 'SRV',
                'name' => '_minecraft._tcp.' . $fqdn,
            ]);
            if (!empty($srvExisting['result'])) {
                return ['available' => false, 'reason' => "An SRV record for {$fqdn} already exists in Cloudflare DNS."];
            }
        } catch (\Throwable $e) {
            return ['available' => false, 'reason' => $e->getMessage()];
        }

        return ['available' => true, 'fqdn' => $fqdn];
    }

    /**
     * Provision A/CNAME (+ optional Minecraft SRV) DNS records on Cloudflare for a server allocation.
     */
    public function createSubdomain(Server $server, string $label, string $domainName, ?int $allocationId = null): array
    {
        if (!$this->isConfigured()) {
            throw new \RuntimeException('Subdomain Manager is not configured yet. Ask an admin to set Cloudflare credentials and root domains.');
        }

        $limit = $this->getServerLimit($server);
        if ($limit <= 0) {
            throw new \RuntimeException('Subdomains are disabled for this server (limit = 0).');
        }

        $existingServerRecords = $this->getServerRecords($server);
        if (count($existingServerRecords) >= $limit) {
            throw new \RuntimeException("Subdomain limit reached ({$limit}/{$limit}). Delete an existing subdomain first.");
        }

        $cleanLabel = Str::lower(trim($label));
        if ($err = $this->validateLabel($cleanLabel)) {
            throw new \InvalidArgumentException($err);
        }

        $domainRow = $this->findDomainConfig($domainName);
        if (!$domainRow) {
            throw new \InvalidArgumentException('Invalid or disabled root domain.');
        }

        $server->loadMissing(['allocations', 'allocation', 'node', 'egg', 'nest']);
        $alloc = $this->pickAllocation($server, $allocationId);
        if (!$alloc) {
            throw new \RuntimeException('No valid network port allocation found on this server.');
        }

        $targetHost = $this->resolveAllocationTarget($server, $alloc);
        $needsSrv = $this->shouldCreateMinecraftSrv($server, $domainRow);
        $isIpv4 = $this->isPublicIpv4($targetHost);
        if ($needsSrv && !$isIpv4) {
            $resolvedTarget = @gethostbyname($targetHost);
            if ($resolvedTarget !== $targetHost && $this->isPublicIpv4($resolvedTarget) && !$this->isCloudflareProxyIp($resolvedTarget)) {
                $targetHost = $resolvedTarget;
                $isIpv4 = true;
            }
        }
        $fqdn = $cleanLabel . '.' . $domainRow['domain'];

        foreach ($this->getAllRecords() as $rec) {
            if (Str::lower((string) ($rec['fqdn'] ?? '')) === $fqdn) {
                throw new \RuntimeException("{$fqdn} is already in use.");
            }
        }

        $zoneId = $this->resolveZoneId($domainRow);

        // Guard against pre-existing Cloudflare DNS entries (panel domain, webmail, custom records, etc.)
        $dupCheck = $this->cfRequest('GET', "/zones/{$zoneId}/dns_records", ['name' => $fqdn]);
        if (!empty($dupCheck['result'])) {
            throw new \RuntimeException("{$fqdn} already exists on Cloudflare DNS.");
        }

        $hostType = $isIpv4 ? 'A' : 'CNAME';
        $hostRes = $this->cfRequest('POST', "/zones/{$zoneId}/dns_records", [], [
            'type' => $hostType,
            'name' => $fqdn,
            'content' => $targetHost,
            'ttl' => 1,
            'proxied' => false,
        ]);
        $hostRecordId = (string) ($hostRes['result']['id'] ?? '');
        if ($hostRecordId === '') {
            throw new \RuntimeException('Cloudflare created the host record without returning a record ID.');
        }

        $srvRecordId = '';
        $srvService = '_minecraft';
        $srvProto = '_tcp';

        if ($needsSrv) {
            try {
                $srvRes = $this->cfRequest('POST', "/zones/{$zoneId}/dns_records", [], [
                    'type' => 'SRV',
                    'name' => "{$srvService}.{$srvProto}.{$fqdn}",
                    'ttl' => 1,
                    'data' => [
                        'service' => $srvService,
                        'proto' => $srvProto,
                        'name' => $fqdn,
                        'priority' => 0,
                        'weight' => 5,
                        'port' => (int) $alloc->port,
                        'target' => $fqdn,
                    ],
                ]);
                $srvRecordId = (string) ($srvRes['result']['id'] ?? '');
            } catch (\Throwable $srvErr) {
                // Roll back host record cleanly so no orphan record stays in Cloudflare
                try {
                    $this->cfRequest('DELETE', "/zones/{$zoneId}/dns_records/{$hostRecordId}");
                } catch (\Throwable $ignored) {
                }
                throw new \RuntimeException('Failed to create Minecraft SRV record: ' . $srvErr->getMessage());
            }
        }

        $entry = [
            'id' => 'sub_' . Str::lower(Str::random(12)),
            'server_uuid' => $server->uuid,
            'server_identifier' => $server->uuidShort,
            'allocation_id' => (int) $alloc->id,
            'label' => $cleanLabel,
            'domain' => $domainRow['domain'],
            'fqdn' => $fqdn,
            'target_host' => $targetHost,
            'target_port' => (int) $alloc->port,
            'record_type' => $needsSrv ? ($hostType . '+SRV') : $hostType,
            'cf_zone_id' => $zoneId,
            'cf_host_record_id' => $hostRecordId,
            'cf_srv_record_id' => $srvRecordId,
            'srv_service' => $needsSrv ? $srvService : null,
            'srv_protocol' => $needsSrv ? $srvProto : null,
            'connect_address' => $needsSrv ? $fqdn : ($fqdn . ':' . (int) $alloc->port),
            'created_at' => time(),
        ];

        $all = $this->getAllRecords();
        $all[] = $entry;
        $this->saveAllRecords($all);

        return $entry;
    }

    /**
     * Delete both Cloudflare SRV and Host records and remove entry from panel registry.
     */
    public function deleteSubdomain(Server $server, string $recordId): void
    {
        $all = $this->getAllRecords();
        $found = null;
        $remaining = [];

        foreach ($all as $rec) {
            $belongs = ($rec['server_uuid'] ?? '') === $server->uuid || ($rec['server_identifier'] ?? '') === $server->uuidShort;
            if ($belongs && ($rec['id'] ?? '') === $recordId) {
                $found = $rec;
            } else {
                $remaining[] = $rec;
            }
        }

        if (!$found) {
            throw new \RuntimeException('Subdomain record not found on this server.');
        }

        $zoneId = (string) ($found['cf_zone_id'] ?? '');
        if ($zoneId !== '' && $this->getDecryptedToken() !== '') {
            foreach (['cf_srv_record_id', 'cf_host_record_id'] as $idField) {
                $cfId = (string) ($found[$idField] ?? '');
                if ($cfId === '') {
                    continue;
                }
                try {
                    $this->cfRequest('DELETE', "/zones/{$zoneId}/dns_records/{$cfId}", [], null, true);
                } catch (\Throwable $e) {
                    throw new \RuntimeException('Cloudflare delete error: ' . $e->getMessage());
                }
            }
        }

        $this->saveAllRecords($remaining);
    }

    /**
     * Test Cloudflare credentials (optional unsaved token/email) and list active zones.
     */
    public function verifyCloudflareSetup(?string $overrideToken = null, ?string $overrideEmail = null): array
    {
        $tok = trim((string) ($overrideToken ?? ''));
        $eml = $overrideEmail !== null ? trim($overrideEmail) : null;
        if ($tok === '' && $this->getDecryptedToken() === '') {
            throw new \RuntimeException('Cloudflare API token is empty.');
        }
        $zonesRes = $this->cfRequest(
            'GET',
            '/zones',
            ['per_page' => 50, 'status' => 'active'],
            null,
            false,
            $tok !== '' ? $tok : null,
            $eml
        );
        $zones = [];
        foreach (($zonesRes['result'] ?? []) as $z) {
            if (!empty($z['name']) && !empty($z['id'])) {
                $zones[Str::lower((string) $z['name'])] = (string) $z['id'];
            }
        }
        return $zones;
    }

    private function pickAllocation(Server $server, ?int $allocationId): ?Allocation
    {
        if ($allocationId) {
            $match = $server->allocations->firstWhere('id', $allocationId);
            if ($match) {
                return $match;
            }
        }
        return $server->allocation ?: $server->allocations->first();
    }

    private function isPublicIpv4(string $ip): bool
    {
        return $ip !== '0.0.0.0'
            && filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4 | FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) !== false;
    }

    private function isCloudflareProxyIp(string $ip): bool
    {
        $long = ip2long($ip);
        if ($long === false) {
            return false;
        }
        $cfCidrs = [
            ['104.16.0.0', '104.31.255.255'],
            ['172.64.0.0', '172.71.255.255'],
            ['162.158.0.0', '162.159.255.255'],
            ['188.114.96.0', '188.114.111.255'],
            ['198.41.128.0', '198.41.255.255'],
        ];
        foreach ($cfCidrs as [$start, $end]) {
            if ($long >= ip2long($start) && $long <= ip2long($end)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Resolve a public IPv4 or external hostname for DNS A/CNAME targeting (handling private NAT/EC2 IPs).
     */
    private function resolveAllocationTarget(Server $server, Allocation $alloc): string
    {
        $nodeTargets = $this->decodeJsonSetting(self::KEY_NODE_TARGETS);
        $node = $server->node;
        foreach (array_filter([(string) ($server->node_id ?? ''), $node ? $node->name : '', $node ? $node->fqdn : '']) as $k) {
            $override = trim((string) ($nodeTargets[$k] ?? ''));
            if ($override !== '') {
                return $override;
            }
        }

        $rawIp = trim((string) ($alloc->ip ?? ''));
        if ($this->isPublicIpv4($rawIp)) {
            return $rawIp;
        }

        $alias = trim((string) ($alloc->ip_alias ?? ''));
        if ($alias !== '' && $alias !== '0.0.0.0') {
            if ($this->isPublicIpv4($alias)) {
                return $alias;
            }
            if (str_contains($alias, '.')) {
                $resolved = @gethostbyname($alias);
                if ($resolved !== $alias && $this->isPublicIpv4($resolved) && !$this->isCloudflareProxyIp($resolved)) {
                    return $resolved;
                }
                return $alias;
            }
        }

        $nodeFqdn = trim((string) ($node ? $node->fqdn : ''));
        if ($nodeFqdn !== '') {
            if ($this->isPublicIpv4($nodeFqdn)) {
                return $nodeFqdn;
            }
            $resolved = @gethostbyname($nodeFqdn);
            if ($resolved !== $nodeFqdn && $this->isPublicIpv4($resolved) && !$this->isCloudflareProxyIp($resolved)) {
                return $resolved;
            }
        }

        // Single-VPS NAT fallback (e.g. EC2 172.31.x.x where node FQDN is Cloudflare-proxied or unresolvable)
        try {
            $panelIp = Cache::remember('comet_subdomain_panel_pub_ip', 1800, function () {
                $r = Http::timeout(4)->get('https://api.ipify.org');
                $cand = trim((string) $r->body());
                return $this->isPublicIpv4($cand) ? $cand : '';
            });
            if (is_string($panelIp) && $this->isPublicIpv4($panelIp)) {
                return $panelIp;
            }
        } catch (\Throwable $ignored) {
        }

        if ($nodeFqdn !== '') {
            return $nodeFqdn;
        }

        throw new \RuntimeException('Node allocation IP is private/local (' . $rawIp . '). Set a Public Target IP under Admin -> Comet Theme -> Subdomain Manager.');
    }

    private function shouldCreateMinecraftSrv(Server $server, array $domainRow): bool
    {
        if (($domainRow['srv_mode'] ?? 'auto') === 'none') {
            return false;
        }
        if (!$this->mc->isMinecraftServer($server)) {
            return false;
        }
        $plat = $this->mc->detectEggPlatform($server);
        return ($plat['platform'] ?? '') !== 'bedrock';
    }

    private function findDomainConfig(string $domainName): ?array
    {
        $needle = Str::lower(trim($domainName));
        foreach ($this->getDomains() as $row) {
            if ($row['domain'] === $needle) {
                return $row;
            }
        }
        return null;
    }

    private function resolveZoneId(array $domainRow): string
    {
        if (!empty($domainRow['zone_id'])) {
            return $domainRow['zone_id'];
        }
        $res = $this->cfRequest('GET', '/zones', ['name' => $domainRow['domain'], 'per_page' => 5]);
        $zoneId = (string) ($res['result'][0]['id'] ?? '');
        if ($zoneId === '') {
            throw new \RuntimeException("Could not find Cloudflare Zone ID for '{$domainRow['domain']}'. Verify your API token permissions and root domain.");
        }

        // Cache discovered zone_id back into saved domain settings
        $allDomains = $this->getDomains();
        foreach ($allDomains as &$d) {
            if ($d['domain'] === $domainRow['domain']) {
                $d['zone_id'] = $zoneId;
            }
        }
        unset($d);
        try {
            $this->settings->set(self::KEY_DOMAINS, json_encode($allDomains));
        } catch (\Throwable $ignored) {
        }

        return $zoneId;
    }

    private function cfRequest(
        string $method,
        string $path,
        array $query = [],
        ?array $body = null,
        bool $allowNotFound = false,
        ?string $overrideToken = null,
        ?string $overrideEmail = null
    ): array {
        $token = ($overrideToken !== null && trim($overrideToken) !== '') ? trim($overrideToken) : $this->getDecryptedToken();
        $email = $overrideEmail !== null ? trim($overrideEmail) : trim((string) $this->settings->get(self::KEY_CF_EMAIL, ''));
        if ($token === '') {
            throw new \RuntimeException('Cloudflare credentials are not configured.');
        }

        $headers = ['Accept' => 'application/json'];
        if ($email !== '') {
            $headers['X-Auth-Email'] = $email;
            $headers['X-Auth-Key'] = $token;
        } else {
            $headers['Authorization'] = 'Bearer ' . $token;
        }

        $url = 'https://api.cloudflare.com/client/v4' . $path;
        if (!empty($query)) {
            $url .= '?' . http_build_query($query);
        }

        $client = Http::timeout(12)->withHeaders($headers);
        $res = match (strtoupper($method)) {
            'GET' => $client->get($url),
            'POST' => $client->post($url, $body ?? []),
            'DELETE' => $client->delete($url),
            default => throw new \InvalidArgumentException("Unsupported HTTP method: {$method}"),
        };

        if ($allowNotFound && $res->status() === 404) {
            return ['success' => true, 'result' => null];
        }

        $json = $res->json() ?: [];
        if (!$res->successful() || empty($json['success'])) {
            $err = $json['errors'][0] ?? [];
            $msg = $err['error_chain'][0]['message'] ?? $err['message'] ?? ('Cloudflare API HTTP ' . $res->status());
            if ($allowNotFound && Str::contains(Str::lower((string) $msg), ['record does not exist', 'not found'])) {
                return ['success' => true, 'result' => null];
            }
            throw new \RuntimeException($msg);
        }

        return $json;
    }

    private function getDecryptedToken(): string
    {
        $enc = trim((string) $this->settings->get(self::KEY_CF_TOKEN, ''));
        if ($enc === '') {
            return '';
        }
        try {
            return trim((string) Crypt::decryptString($enc));
        } catch (\Throwable $e) {
            return '';
        }
    }

    private function decodeJsonSetting(string $key): array
    {
        $raw = (string) $this->settings->get($key, '[]');
        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : [];
    }

    private function saveAllRecords(array $records): void
    {
        $this->settings->set(self::KEY_RECORDS, json_encode(array_values($records)));
    }
}
