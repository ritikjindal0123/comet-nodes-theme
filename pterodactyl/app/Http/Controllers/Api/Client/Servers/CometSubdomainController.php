<?php

namespace Pterodactyl\Http\Controllers\Api\Client\Servers;

use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Pterodactyl\Models\Server;
use Pterodactyl\Services\CometMinecraftHelper;
use Pterodactyl\Services\CometSubdomainService;
use Pterodactyl\Http\Controllers\Api\Client\ClientApiController;
use Symfony\Component\HttpKernel\Exception\HttpException;

class CometSubdomainController extends ClientApiController
{
    public function __construct(
        private CometSubdomainService $subdomains,
        private CometMinecraftHelper $mc
    ) {
        parent::__construct();
    }

    private function authorizeManage(Request $request, Server $server): void
    {
        $u = $request->user();
        if (!$u) {
            throw new HttpException(401, 'Authentication required.');
        }
        if ((int) $server->owner_id === (int) $u->id || (bool) $u->root_admin) {
            return;
        }
        if (!$u->can('allocation.create', $server) && !$u->can('allocation.update', $server)) {
            throw new HttpException(403, 'Missing allocation permission to manage subdomains.');
        }
    }

    /**
     * GET /api/client/servers/{server}/comet/subdomains
     */
    public function index(Request $request, Server $server): JsonResponse
    {
        $server->loadMissing(['allocations', 'allocation', 'egg', 'nest']);
        $limit = $this->subdomains->getServerLimit($server);
        $records = $this->subdomains->getServerRecords($server);
        $isMc = $this->mc->isMinecraftServer($server);
        $plat = $isMc ? $this->mc->detectEggPlatform($server) : null;

        $allocs = $server->allocations->map(function ($a) use ($server) {
            $host = $a->ip_alias ?: $a->ip;
            return [
                'id' => (int) $a->id,
                'ip' => $a->ip,
                'ip_alias' => $a->ip_alias,
                'port' => (int) $a->port,
                'label' => "{$host}:{$a->port}",
                'is_default' => (int) $a->id === (int) $server->allocation_id,
            ];
        })->values()->all();

        $domains = array_map(fn ($d) => [
            'domain' => $d['domain'],
            'srv_mode' => $d['srv_mode'],
        ], $this->subdomains->getDomains());

        return new JsonResponse([
            'enabled' => $this->subdomains->isEnabled(),
            'configured' => $this->subdomains->isConfigured(),
            'limit' => $limit,
            'used' => count($records),
            'is_minecraft' => $isMc,
            'uses_srv' => $isMc && (($plat['platform'] ?? '') !== 'bedrock'),
            'domains' => $domains,
            'allocations' => $allocs,
            'records' => $records,
            'primary_subdomain' => $this->subdomains->getPrimaryFqdn($server),
        ]);
    }

    /**
     * GET /api/client/servers/{server}/comet/subdomains/check?label=...&domain=...
     */
    public function check(Request $request, Server $server): JsonResponse
    {
        $label = (string) $request->query('label', '');
        $domain = (string) $request->query('domain', '');

        return new JsonResponse($this->subdomains->checkAvailability($label, $domain));
    }

    /**
     * POST /api/client/servers/{server}/comet/subdomains
     */
    public function store(Request $request, Server $server): JsonResponse
    {
        $this->authorizeManage($request, $server);

        $data = $request->validate([
            'label' => 'required|string|min:2|max:32',
            'domain' => 'required|string|max:120',
            'allocation_id' => 'nullable|integer',
        ]);

        try {
            $entry = $this->subdomains->createSubdomain(
                $server,
                $data['label'],
                $data['domain'],
                isset($data['allocation_id']) ? (int) $data['allocation_id'] : null
            );

            return new JsonResponse([
                'ok' => true,
                'record' => $entry,
                'primary_subdomain' => $this->subdomains->getPrimaryFqdn($server),
            ], 201);
        } catch (\InvalidArgumentException $e) {
            return new JsonResponse(['error' => $e->getMessage()], 422);
        } catch (\Throwable $e) {
            return new JsonResponse(['error' => $e->getMessage()], 422);
        }
    }

    /**
     * DELETE /api/client/servers/{server}/comet/subdomains/{recordId}
     */
    public function destroy(Request $request, Server $server, string $recordId): JsonResponse
    {
        $this->authorizeManage($request, $server);

        try {
            $this->subdomains->deleteSubdomain($server, $recordId);

            return new JsonResponse([
                'ok' => true,
                'primary_subdomain' => $this->subdomains->getPrimaryFqdn($server),
            ]);
        } catch (\Throwable $e) {
            return new JsonResponse(['error' => $e->getMessage()], 422);
        }
    }
}
