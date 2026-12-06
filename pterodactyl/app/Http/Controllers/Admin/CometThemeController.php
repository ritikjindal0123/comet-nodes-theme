<?php

namespace Pterodactyl\Http\Controllers\Admin;

use Illuminate\View\View;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Crypt;
use Pterodactyl\Models\Node;
use Pterodactyl\Http\Controllers\Controller;
use Pterodactyl\Services\CometSubdomainService;
use Pterodactyl\Contracts\Repository\SettingsRepositoryInterface;

class CometThemeController extends Controller
{
    public const DEFAULTS = [
        'comet:brand_text' => 'COMET NODES',
        'comet:logo_mode' => 'default_glyph', // default_glyph | custom_image | text_only
        'comet:logo_url' => '',
        'comet:favicon_url' => '',
        'comet:loader_enabled' => '1',
        'comet:accent_color' => '#38bdf8',
        'comet:egg_banners' => '{}',
        'comet:sftp_aliases' => '{}',
        'comet:oauth_auto_register' => '1',
        'comet:oauth_self_register' => '1',
        'comet:oauth_google_enabled' => '0',
        'comet:oauth_google_client_id' => '',
        'comet:oauth_discord_enabled' => '0',
        'comet:oauth_discord_client_id' => '',
    ];

    public function __construct(
        private SettingsRepositoryInterface $settings,
        private CometSubdomainService $subdomains
    ) {
    }

    public function index(): View
    {
        $nodes = Node::query()->select(['id', 'name', 'fqdn'])->orderBy('id')->get();
        $rawAliases = json_decode((string) $this->settings->get('settings::comet:sftp_aliases', '{}'), true) ?: [];

        return view('admin.comet.index', [
            'comet' => $this->getConfigArray(),
            'oauthAdmin' => $this->getAdminOAuthArray(),
            'subdomainAdmin' => $this->subdomains->getAdminConfig(),
            'nodes' => $nodes,
            'sftpAliases' => $rawAliases,
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'brand_text' => 'required|string|max:48',
            'logo_mode' => 'required|string|in:default_glyph,custom_image,text_only',
            'logo_url' => 'nullable|string|max:500',
            'favicon_url' => 'nullable|string|max:500',
            'loader_enabled' => 'nullable|boolean',
            'accent_color' => ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'egg_banners' => 'nullable|string|max:12000',
            'sftp_aliases' => 'nullable|array',
            'sftp_aliases.*.host' => 'nullable|string|max:191',
            'sftp_aliases.*.port' => 'nullable|string|max:10',
            'logo_file' => 'nullable|file|mimes:png,jpg,jpeg,svg,webp|max:2048',
            'favicon_file' => 'nullable|file|mimes:ico,png,svg,webp|max:1024',
            'oauth_auto_register' => 'nullable|boolean',
            'oauth_self_register' => 'nullable|boolean',
            'oauth_google_enabled' => 'nullable|boolean',
            'oauth_google_client_id' => 'nullable|string|max:255',
            'oauth_google_client_secret' => 'nullable|string|max:255',
            'oauth_discord_enabled' => 'nullable|boolean',
            'oauth_discord_client_id' => 'nullable|string|max:255',
            'oauth_discord_client_secret' => 'nullable|string|max:255',
            'subdomain_enabled' => 'nullable|boolean',
            'subdomain_default_limit' => 'nullable|integer|min:0|max:50',
            'subdomain_cf_token' => 'nullable|string|max:500',
            'subdomain_cf_email' => 'nullable|string|max:191',
            'subdomain_domains' => 'nullable|array',
            'subdomain_domains.*.domain' => 'nullable|string|max:120',
            'subdomain_domains.*.zone_id' => 'nullable|string|max:64',
            'subdomain_domains.*.srv_mode' => 'nullable|string|in:auto,none',
            'subdomain_node_targets' => 'nullable|array',
            'subdomain_server_limits_raw' => 'nullable|string|max:8000',
        ]);

        $uploadDir = public_path('themes/comet/uploads');
        if (!File::isDirectory($uploadDir)) {
            File::makeDirectory($uploadDir, 0755, true);
        }
        @chmod($uploadDir, 0755);

        $logoUrl = trim((string) ($validated['logo_url'] ?? ''));
        if ($request->hasFile('logo_file')) {
            $file = $request->file('logo_file');
            $ext = strtolower($file->getClientOriginalExtension() ?: 'png');
            $filename = 'brand-logo-' . time() . '.' . $ext;
            $file->move($uploadDir, $filename);
            @chmod($uploadDir . '/' . $filename, 0644);
            $logoUrl = '/themes/comet/uploads/' . $filename;
        }

        $faviconUrl = trim((string) ($validated['favicon_url'] ?? ''));
        if ($request->hasFile('favicon_file')) {
            $file = $request->file('favicon_file');
            $ext = strtolower($file->getClientOriginalExtension() ?: 'png');
            $filename = 'favicon-' . time() . '.' . $ext;
            $file->move($uploadDir, $filename);
            @chmod($uploadDir . '/' . $filename, 0644);
            $faviconUrl = '/themes/comet/uploads/' . $filename;
        }

        $bannersJson = trim((string) ($validated['egg_banners'] ?? '{}'));
        if ($bannersJson === '' || json_decode($bannersJson, true) === null) {
            $bannersJson = '{}';
        }

        $this->settings->set('settings::comet:brand_text', $validated['brand_text']);
        $this->settings->set('settings::comet:logo_mode', $logoUrl !== '' && $request->hasFile('logo_file') ? 'custom_image' : $validated['logo_mode']);
        $this->settings->set('settings::comet:logo_url', $logoUrl);
        $this->settings->set('settings::comet:favicon_url', $faviconUrl);
        $this->settings->set('settings::comet:loader_enabled', $request->boolean('loader_enabled') ? '1' : '0');
        $this->settings->set('settings::comet:accent_color', $validated['accent_color'] ?? '#38bdf8');
        $this->settings->set('settings::comet:egg_banners', $bannersJson);

        // Save Node SFTP Alias overrides (keyed cleanly by node ID + name/FQDN lookup)
        $cleanAliases = [];
        $submittedAliases = $request->input('sftp_aliases', []);
        if (is_array($submittedAliases)) {
            $nodesById = Node::query()->select(['id', 'name', 'fqdn'])->get()->keyBy('id');
            foreach ($submittedAliases as $nid => $cfgRow) {
                if (!is_array($cfgRow)) {
                    continue;
                }
                $h = trim((string) ($cfgRow['host'] ?? ''));
                $h = preg_replace('#^sftp://#i', '', $h);
                $p = preg_replace('/[^0-9]/', '', (string) ($cfgRow['port'] ?? ''));
                if ($h !== '' || $p !== '') {
                    $entry = ['host' => $h, 'port' => $p];
                    $cleanAliases[(string) $nid] = $entry;
                    if (isset($nodesById[(int) $nid])) {
                        $nd = $nodesById[(int) $nid];
                        $cleanAliases[$nd->name] = $entry;
                        $cleanAliases[$nd->fqdn] = $entry;
                    }
                }
            }
        }
        $this->settings->set('settings::comet:sftp_aliases', json_encode($cleanAliases));

        // Save OAuth2 settings (secrets encrypted at rest; blank keeps existing secret)
        $this->settings->set('settings::comet:oauth_auto_register', $request->boolean('oauth_auto_register') ? '1' : '0');
        $this->settings->set('settings::comet:oauth_self_register', $request->boolean('oauth_self_register') ? '1' : '0');

        foreach (['google', 'discord'] as $provider) {
            $this->settings->set(
                "settings::comet:oauth_{$provider}_enabled",
                $request->boolean("oauth_{$provider}_enabled") ? '1' : '0'
            );
            $this->settings->set(
                "settings::comet:oauth_{$provider}_client_id",
                trim((string) ($validated["oauth_{$provider}_client_id"] ?? ''))
            );

            $rawSecret = trim((string) ($validated["oauth_{$provider}_client_secret"] ?? ''));
            if ($rawSecret !== '') {
                $this->settings->set(
                    "settings::comet:oauth_{$provider}_client_secret",
                    Crypt::encryptString($rawSecret)
                );
            }
        }

        // Save Subdomain Manager (Cloudflare multi-domain) settings
        $this->settings->set(CometSubdomainService::KEY_ENABLED, $request->boolean('subdomain_enabled') ? '1' : '0');
        $this->settings->set(CometSubdomainService::KEY_DEFAULT_LIMIT, (string) max(0, min(50, (int) ($validated['subdomain_default_limit'] ?? 1))));
        $this->settings->set(CometSubdomainService::KEY_CF_EMAIL, trim((string) ($validated['subdomain_cf_email'] ?? '')));

        $cfToken = trim((string) ($validated['subdomain_cf_token'] ?? ''));
        if ($cfToken !== '') {
            $this->settings->set(CometSubdomainService::KEY_CF_TOKEN, Crypt::encryptString($cfToken));
        }

        $cleanDomains = [];
        foreach (($request->input('subdomain_domains', []) ?: []) as $dRow) {
            if (!is_array($dRow)) {
                continue;
            }
            $dom = strtolower(trim((string) ($dRow['domain'] ?? '')));
            $dom = trim((string) preg_replace('/[^a-z0-9.-]/', '', $dom), '.');
            if ($dom === '' || !str_contains($dom, '.')) {
                continue;
            }
            $cleanDomains[] = [
                'domain' => $dom,
                'zone_id' => trim((string) ($dRow['zone_id'] ?? '')),
                'srv_mode' => ($dRow['srv_mode'] ?? 'auto') === 'none' ? 'none' : 'auto',
            ];
        }
        $this->settings->set(CometSubdomainService::KEY_DOMAINS, json_encode($cleanDomains));

        $cleanNodeTargets = [];
        $submittedTargets = $request->input('subdomain_node_targets', []);
        if (is_array($submittedTargets)) {
            $nodesById = Node::query()->select(['id', 'name', 'fqdn'])->get()->keyBy('id');
            foreach ($submittedTargets as $nid => $targetVal) {
                $t = trim((string) $targetVal);
                if ($t !== '') {
                    $cleanNodeTargets[(string) $nid] = $t;
                    if (isset($nodesById[(int) $nid])) {
                        $nd = $nodesById[(int) $nid];
                        $cleanNodeTargets[$nd->name] = $t;
                        $cleanNodeTargets[$nd->fqdn] = $t;
                    }
                }
            }
        }
        $this->settings->set(CometSubdomainService::KEY_NODE_TARGETS, json_encode($cleanNodeTargets));

        $serverLimits = [];
        $rawLimits = (string) ($validated['subdomain_server_limits_raw'] ?? '');
        foreach (preg_split("/\r\n|\n|\r/", $rawLimits) ?: [] as $line) {
            $line = trim($line);
            if ($line === '' || !str_contains($line, '=')) {
                continue;
            }
            [$sk, $sv] = explode('=', $line, 2);
            $sk = trim($sk);
            $sv = trim($sv);
            if ($sk !== '' && is_numeric($sv)) {
                $serverLimits[$sk] = max(0, min(50, (int) $sv));
            }
        }
        $this->settings->set(CometSubdomainService::KEY_SERVER_LIMITS, json_encode($serverLimits));

        return redirect()->route('admin.comet')->with('success', 'Comet Nodes branding, favicon, OAuth & Subdomain settings updated across the panel.');
    }

    public function testCloudflare(Request $request): JsonResponse
    {
        try {
            $tok = $request->input('cf_token');
            $eml = $request->input('cf_email');
            $zones = $this->subdomains->verifyCloudflareSetup(
                is_string($tok) ? $tok : null,
                is_string($eml) && trim((string) $tok) !== '' ? $eml : null
            );
            return new JsonResponse(['ok' => true, 'zones' => $zones]);
        } catch (\Throwable $e) {
            return new JsonResponse(['ok' => false, 'error' => $e->getMessage()], 422);
        }
    }

    public function reset(): RedirectResponse
    {
        foreach (self::DEFAULTS as $k => $v) {
            $this->settings->set('settings::' . $k, $v);
        }
        $this->settings->set('settings::comet:oauth_google_client_secret', '');
        $this->settings->set('settings::comet:oauth_discord_client_secret', '');

        return redirect()->route('admin.comet')->with('success', 'Comet theme settings reset to defaults.');
    }

    public function getConfigArray(): array
    {
        $googleReady = $this->settings->get('settings::comet:oauth_google_enabled', '0') === '1'
            && trim((string) $this->settings->get('settings::comet:oauth_google_client_id', '')) !== ''
            && trim((string) $this->settings->get('settings::comet:oauth_google_client_secret', '')) !== '';

        $discordReady = $this->settings->get('settings::comet:oauth_discord_enabled', '0') === '1'
            && trim((string) $this->settings->get('settings::comet:oauth_discord_client_id', '')) !== ''
            && trim((string) $this->settings->get('settings::comet:oauth_discord_client_secret', '')) !== '';

        return [
            'brand_text' => (string) $this->settings->get('settings::comet:brand_text', self::DEFAULTS['comet:brand_text']),
            'logo_mode' => (string) $this->settings->get('settings::comet:logo_mode', self::DEFAULTS['comet:logo_mode']),
            'logo_url' => (string) $this->settings->get('settings::comet:logo_url', ''),
            'favicon_url' => (string) $this->settings->get('settings::comet:favicon_url', ''),
            'loader_enabled' => $this->settings->get('settings::comet:loader_enabled', '1') === '1',
            'accent_color' => (string) $this->settings->get('settings::comet:accent_color', '#38bdf8'),
            'egg_banners' => json_decode((string) $this->settings->get('settings::comet:egg_banners', '{}'), true) ?: [],
            'sftp_aliases' => json_decode((string) $this->settings->get('settings::comet:sftp_aliases', '{}'), true) ?: [],
            'oauth' => [
                'google' => $googleReady,
                'discord' => $discordReady,
                'auto_register' => $this->settings->get('settings::comet:oauth_auto_register', '1') === '1',
                'self_register' => $this->settings->get('settings::comet:oauth_self_register', '1') === '1',
            ],
        ];
    }

    public function getAdminOAuthArray(): array
    {
        return [
            'auto_register' => $this->settings->get('settings::comet:oauth_auto_register', '1') === '1',
            'self_register' => $this->settings->get('settings::comet:oauth_self_register', '1') === '1',
            'google_enabled' => $this->settings->get('settings::comet:oauth_google_enabled', '0') === '1',
            'google_client_id' => (string) $this->settings->get('settings::comet:oauth_google_client_id', ''),
            'google_has_secret' => trim((string) $this->settings->get('settings::comet:oauth_google_client_secret', '')) !== '',
            'discord_enabled' => $this->settings->get('settings::comet:oauth_discord_enabled', '0') === '1',
            'discord_client_id' => (string) $this->settings->get('settings::comet:oauth_discord_client_id', ''),
            'discord_has_secret' => trim((string) $this->settings->get('settings::comet:oauth_discord_client_secret', '')) !== '',
        ];
    }
}
