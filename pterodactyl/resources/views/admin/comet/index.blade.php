@extends('layouts.admin')

@section('title')
    Comet Theme &amp; Branding
@endsection

@section('content-header')
    <h1>Comet Theme Branding<small>Customize your panel logo, favicon, brand text, and egg banners.</small></h1>
    <ol class="breadcrumb">
        <li><a href="{{ route('admin.index') }}">Admin</a></li>
        <li class="active">Comet Theme</li>
    </ol>
@endsection

@section('content')
<div class="row">
    <div class="col-md-8">
        @if(session('success'))
            <div class="alert alert-success">{{ session('success') }}</div>
        @endif
        @if($errors->any())
            <div class="alert alert-danger">
                @foreach($errors->all() as $err)
                    <div>{{ $err }}</div>
                @endforeach
            </div>
        @endif

        <form action="{{ route('admin.comet.update') }}" method="POST" enctype="multipart/form-data">
            @csrf
            <div class="box box-primary">
                <div class="box-header with-border">
                    <h3 class="box-title">Logo, Brand Text &amp; Favicon</h3>
                </div>
                <div class="box-body">
                    <div class="form-group">
                        <label for="brand_text">Panel Brand Text</label>
                        <input type="text" id="brand_text" name="brand_text" class="form-control"
                               value="{{ old('brand_text', $comet['brand_text']) }}" required maxlength="48" />
                        <p class="text-muted small">Shown across Auth, Server List navbar, Menu Drawer, and Account page (e.g. <code>COMET NODES</code>).</p>
                    </div>

                    <div class="form-group">
                        <label for="logo_mode">Logo Display Mode</label>
                        <select id="logo_mode" name="logo_mode" class="form-control">
                            <option value="default_glyph" {{ $comet['logo_mode'] === 'default_glyph' ? 'selected' : '' }}>Default 2D Comet Glyph + Brand Text</option>
                            <option value="custom_image" {{ $comet['logo_mode'] === 'custom_image' ? 'selected' : '' }}>Custom Uploaded Logo Image + Brand Text</option>
                            <option value="text_only" {{ $comet['logo_mode'] === 'text_only' ? 'selected' : '' }}>Brand Text Only</option>
                        </select>
                    </div>

                    <div class="row">
                        <div class="col-sm-6">
                            <div class="form-group">
                                <label for="logo_file">Upload Custom Logo (PNG, SVG, WebP)</label>
                                <input type="file" id="logo_file" name="logo_file" class="form-control" accept=".png,.jpg,.jpeg,.svg,.webp" />
                            </div>
                        </div>
                        <div class="col-sm-6">
                            <div class="form-group">
                                <label for="logo_url">Or Logo Image URL</label>
                                <input type="text" id="logo_url" name="logo_url" class="form-control"
                                       value="{{ old('logo_url', $comet['logo_url']) }}" placeholder="/themes/comet/uploads/logo.png" />
                            </div>
                        </div>
                    </div>

                    <div class="row">
                        <div class="col-sm-6">
                            <div class="form-group">
                                <label for="favicon_file">Upload Browser Favicon (ICO, PNG, SVG)</label>
                                <input type="file" id="favicon_file" name="favicon_file" class="form-control" accept=".ico,.png,.svg,.webp" />
                            </div>
                        </div>
                        <div class="col-sm-6">
                            <div class="form-group">
                                <label for="favicon_url">Or Favicon URL</label>
                                <input type="text" id="favicon_url" name="favicon_url" class="form-control"
                                       value="{{ old('favicon_url', $comet['favicon_url']) }}" placeholder="/themes/comet/uploads/favicon.png" />
                            </div>
                        </div>
                    </div>

                    <div class="row">
                        <div class="col-sm-6">
                            <div class="form-group">
                                <label for="accent_color">Accent Glow Color</label>
                                <input type="color" id="accent_color" name="accent_color" class="form-control" style="height:36px;padding:3px;"
                                       value="{{ old('accent_color', $comet['accent_color']) }}" />
                            </div>
                        </div>
                        <div class="col-sm-6">
                            <div class="form-group" style="padding-top:26px;">
                                <label>
                                    <input type="checkbox" name="loader_enabled" value="1" {{ $comet['loader_enabled'] ? 'checked' : '' }} />
                                    Enable 1-Second Comet Loading Screen
                                </label>
                            </div>
                        </div>
                    </div>

                    <div class="form-group">
                        <label for="egg_banners">Custom Egg Banners JSON Map</label>
                        <textarea id="egg_banners" name="egg_banners" class="form-control" rows="4" style="font-family:monospace;">{{ old('egg_banners', json_encode($comet['egg_banners'], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES)) }}</textarea>
                        <p class="text-muted small">Built-in vector banners automatically apply to <code>mc</code> (Minecraft/Paper), <code>js</code> (Node.js), and <code>py</code> (Python) eggs. Add entries here to override any keyword/egg with a custom image URL (e.g. <code>{"paper": "/images/mc.jpg", "py": "/images/py.png"}</code>).</p>
                    </div>
                </div>
            </div>

            <div class="box box-info">
                <div class="box-header with-border">
                    <h3 class="box-title">Google &amp; Discord OAuth Login</h3>
                </div>
                <div class="box-body">
                    <div class="form-group">
                        <label>
                            <input type="checkbox" name="oauth_auto_register" value="1" {{ $oauthAdmin['auto_register'] ? 'checked' : '' }} />
                            Auto-register new panel users when signing in with Google or Discord
                        </label>
                        <p class="text-muted small">If unchecked, only users whose verified email matches an existing account (or who previously linked from <code>/account</code>) can sign in via OAuth.</p>
                    </div>

                    <div class="form-group">
                        <label>
                            <input type="checkbox" name="oauth_self_register" value="1" {{ ($oauthAdmin['self_register'] ?? true) ? 'checked' : '' }} />
                            Enable Email Create Account tab (with 6-digit OTP verification) on Login page
                        </label>
                    </div>

                    <hr />

                    <div class="form-group">
                        <label>
                            <input type="checkbox" name="oauth_google_enabled" value="1" {{ $oauthAdmin['google_enabled'] ? 'checked' : '' }} />
                            Enable Continue with Google
                        </label>
                    </div>
                    <div class="row">
                        <div class="col-sm-6">
                            <div class="form-group">
                                <label for="oauth_google_client_id">Google Client ID</label>
                                <input type="text" id="oauth_google_client_id" name="oauth_google_client_id" class="form-control"
                                       value="{{ old('oauth_google_client_id', $oauthAdmin['google_client_id']) }}" placeholder="1234567890-xxx.apps.googleusercontent.com" />
                            </div>
                        </div>
                        <div class="col-sm-6">
                            <div class="form-group">
                                <label for="oauth_google_client_secret">Google Client Secret</label>
                                <input type="password" id="oauth_google_client_secret" name="oauth_google_client_secret" class="form-control"
                                       placeholder="{{ $oauthAdmin['google_has_secret'] ? 'Saved (leave blank to keep existing)' : 'Paste Google Client Secret' }}" autocomplete="new-password" />
                            </div>
                        </div>
                    </div>
                    <p class="text-muted small">Google Cloud Authorized Redirect URI: <code>{{ url('/comet-oauth/google/callback') }}</code></p>

                    <hr />

                    <div class="form-group">
                        <label>
                            <input type="checkbox" name="oauth_discord_enabled" value="1" {{ $oauthAdmin['discord_enabled'] ? 'checked' : '' }} />
                            Enable Continue with Discord
                        </label>
                    </div>
                    <div class="row">
                        <div class="col-sm-6">
                            <div class="form-group">
                                <label for="oauth_discord_client_id">Discord Client ID</label>
                                <input type="text" id="oauth_discord_client_id" name="oauth_discord_client_id" class="form-control"
                                       value="{{ old('oauth_discord_client_id', $oauthAdmin['discord_client_id']) }}" placeholder="123456789012345678" />
                            </div>
                        </div>
                        <div class="col-sm-6">
                            <div class="form-group">
                                <label for="oauth_discord_client_secret">Discord Client Secret</label>
                                <input type="password" id="oauth_discord_client_secret" name="oauth_discord_client_secret" class="form-control"
                                       placeholder="{{ $oauthAdmin['discord_has_secret'] ? 'Saved (leave blank to keep existing)' : 'Paste Discord Client Secret' }}" autocomplete="new-password" />
                            </div>
                        </div>
                    </div>
                    <p class="text-muted small">Discord Developer Portal Redirect URI: <code>{{ url('/comet-oauth/discord/callback') }}</code></p>
                </div>
            </div>

            <div class="box box-warning">
                <div class="box-header with-border">
                    <h3 class="box-title">Node SFTP Alias Overrides</h3>
                </div>
                <div class="box-body">
                    <p class="text-muted small">Set a custom SFTP hostname/IP and port per node (for example when using Cloudflare proxy or dedicated SFTP domains). Leave blank to show the node's default SFTP address.</p>
                    @forelse($nodes as $nd)
                        @php
                            $row = $sftpAliases[(string) $nd->id] ?? $sftpAliases[$nd->name] ?? $sftpAliases[$nd->fqdn] ?? ['host' => '', 'port' => ''];
                        @endphp
                        <div class="row" style="margin-bottom:10px;padding-bottom:10px;border-bottom:1px solid #f4f4f4;">
                            <div class="col-sm-4">
                                <strong>{{ $nd->name }}</strong>
                                <div class="text-muted small"><code>{{ $nd->fqdn }}</code></div>
                            </div>
                            <div class="col-sm-5">
                                <input type="text" name="sftp_aliases[{{ $nd->id }}][host]" class="form-control"
                                       value="{{ old('sftp_aliases.' . $nd->id . '.host', $row['host'] ?? '') }}"
                                       placeholder="Custom SFTP IP/Domain (e.g. sftp.cometnodes.in)" />
                            </div>
                            <div class="col-sm-3">
                                <input type="text" name="sftp_aliases[{{ $nd->id }}][port]" class="form-control"
                                       value="{{ old('sftp_aliases.' . $nd->id . '.port', $row['port'] ?? '') }}"
                                       placeholder="Port (2022)" />
                            </div>
                        </div>
                    @empty
                        <p class="text-muted">No Pterodactyl nodes found yet.</p>
                    @endforelse
                </div>
            </div>

            <div class="box box-success">
                <div class="box-header with-border">
                    <h3 class="box-title">Subdomain Manager (Cloudflare Multi-Domain)</h3>
                    <span class="label label-info pull-right">{{ $subdomainAdmin['total_records'] ?? 0 }} Active</span>
                </div>
                <div class="box-body">
                    <div class="row">
                        <div class="col-sm-6">
                            <div class="form-group" style="padding-top:6px;">
                                <label>
                                    <input type="checkbox" name="subdomain_enabled" value="1" {{ ($subdomainAdmin['enabled'] ?? true) ? 'checked' : '' }} />
                                    Enable Subdomain Manager for all servers
                                </label>
                                <p class="text-muted small">Every server automatically gets the default limit below without setting anything at server creation time.</p>
                            </div>
                        </div>
                        <div class="col-sm-6">
                            <div class="form-group">
                                <label for="subdomain_default_limit">Default Subdomains per Server</label>
                                <input type="number" id="subdomain_default_limit" name="subdomain_default_limit" class="form-control" min="0" max="50"
                                       value="{{ old('subdomain_default_limit', $subdomainAdmin['default_limit'] ?? 1) }}" />
                                <p class="text-muted small">Default: <code>1</code> (applies automatically to every server).</p>
                            </div>
                        </div>
                    </div>

                    <div class="row">
                        <div class="col-sm-7">
                            <div class="form-group">
                                <label for="subdomain_cf_token">Cloudflare API Token (Recommended: Zone:DNS:Edit + Zone:Read)</label>
                                <input type="password" id="subdomain_cf_token" name="subdomain_cf_token" class="form-control" autocomplete="new-password"
                                       placeholder="{{ !empty($subdomainAdmin['has_token']) ? 'Saved (leave blank to keep existing)' : 'Paste Cloudflare API Token (or Global API Key)' }}" />
                            </div>
                        </div>
                        <div class="col-sm-5">
                            <div class="form-group">
                                <label for="subdomain_cf_email">Cloudflare Email (Global Key only, optional)</label>
                                <input type="email" id="subdomain_cf_email" name="subdomain_cf_email" class="form-control"
                                       value="{{ old('subdomain_cf_email', $subdomainAdmin['cf_email'] ?? '') }}"
                                       placeholder="Leave blank if using API Token" />
                            </div>
                        </div>
                    </div>

                    <hr />

                    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;flex-wrap:wrap;gap:8px;">
                        <label style="margin:0;">Root Domains (Multi-Domain Support)</label>
                        <div>
                            <button type="button" class="btn btn-xs btn-default" id="cn-cf-test-btn">Test Saved Cloudflare Token</button>
                            <button type="button" class="btn btn-xs btn-primary" id="cn-add-dom-btn">+ Add Domain</button>
                        </div>
                    </div>
                    <div id="cn-cf-test-msg" class="small text-muted" style="margin-bottom:8px;"></div>

                    <div id="cn-subdomain-domains-list">
                        @php
                            $domRows = !empty($subdomainAdmin['domains']) ? $subdomainAdmin['domains'] : [['domain' => '', 'zone_id' => '', 'srv_mode' => 'auto']];
                        @endphp
                        @foreach($domRows as $idx => $dRow)
                            <div class="row cn-dom-row" style="margin-bottom:8px;">
                                <div class="col-sm-5">
                                    <input type="text" name="subdomain_domains[{{ $idx }}][domain]" class="form-control"
                                           value="{{ $dRow['domain'] ?? '' }}" placeholder="Root domain (e.g. cometnodes.in)" />
                                </div>
                                <div class="col-sm-4">
                                    <input type="text" name="subdomain_domains[{{ $idx }}][zone_id]" class="form-control"
                                           value="{{ $dRow['zone_id'] ?? '' }}" placeholder="Zone ID (optional - auto)" />
                                </div>
                                <div class="col-sm-2">
                                    <select name="subdomain_domains[{{ $idx }}][srv_mode]" class="form-control">
                                        <option value="auto" {{ ($dRow['srv_mode'] ?? 'auto') === 'auto' ? 'selected' : '' }}>Auto SRV</option>
                                        <option value="none" {{ ($dRow['srv_mode'] ?? '') === 'none' ? 'selected' : '' }}>A Only</option>
                                    </select>
                                </div>
                                <div class="col-sm-1">
                                    <button type="button" class="btn btn-danger btn-sm cn-del-dom-btn" title="Remove">&times;</button>
                                </div>
                            </div>
                        @endforeach
                    </div>

                    <hr />

                    <label>Node Public Target IP/Host Overrides (Recommended if node IPs are private/NAT e.g. 172.31.x.x)</label>
                    @forelse($nodes as $nd)
                        @php
                            $tVal = ($subdomainAdmin['node_targets'] ?? [])[(string) $nd->id]
                                ?? ($subdomainAdmin['node_targets'] ?? [])[$nd->name]
                                ?? ($subdomainAdmin['node_targets'] ?? [])[$nd->fqdn]
                                ?? '';
                        @endphp
                        <div class="row" style="margin-bottom:8px;">
                            <div class="col-sm-4">
                                <strong>{{ $nd->name }}</strong> <code class="small">{{ $nd->fqdn }}</code>
                            </div>
                            <div class="col-sm-8">
                                <input type="text" name="subdomain_node_targets[{{ $nd->id }}]" class="form-control"
                                       value="{{ $tVal }}" placeholder="Public IPv4 or Node Hostname (leave blank to auto-detect from allocation/FQDN)" />
                            </div>
                        </div>
                    @empty
                    @endforelse

                    <div class="form-group" style="margin-top:12px;">
                        <label for="subdomain_server_limits_raw">Optional Per-Server Limit Overrides (<code>server_identifier=limit</code>, one per line)</label>
                        @php
                            $limitLines = [];
                            foreach (($subdomainAdmin['server_limits'] ?? []) as $sk => $sv) {
                                $limitLines[] = $sk . '=' . $sv;
                            }
                        @endphp
                        <textarea id="subdomain_server_limits_raw" name="subdomain_server_limits_raw" class="form-control" rows="2" style="font-family:monospace;" placeholder="e31136e4=3&#10;8b63ac90=0">{{ old('subdomain_server_limits_raw', implode("\n", $limitLines)) }}</textarea>
                    </div>
                </div>
                <div class="box-footer">
                    <button type="submit" class="btn btn-primary pull-right">Save All Settings</button>
                </div>
            </div>
        </form>

        <script>
            (function () {
                var list = document.getElementById('cn-subdomain-domains-list');
                var addBtn = document.getElementById('cn-add-dom-btn');
                var testBtn = document.getElementById('cn-cf-test-btn');
                var msgEl = document.getElementById('cn-cf-test-msg');
                if (addBtn && list) {
                    addBtn.onclick = function () {
                        var idx = list.querySelectorAll('.cn-dom-row').length;
                        var div = document.createElement('div');
                        div.className = 'row cn-dom-row';
                        div.style.marginBottom = '8px';
                        div.innerHTML =
                            '<div class="col-sm-5"><input type="text" name="subdomain_domains[' + idx + '][domain]" class="form-control" placeholder="Root domain (e.g. play.example.com)" /></div>' +
                            '<div class="col-sm-4"><input type="text" name="subdomain_domains[' + idx + '][zone_id]" class="form-control" placeholder="Zone ID (optional - auto)" /></div>' +
                            '<div class="col-sm-2"><select name="subdomain_domains[' + idx + '][srv_mode]" class="form-control"><option value="auto" selected>Auto SRV</option><option value="none">A Only</option></select></div>' +
                            '<div class="col-sm-1"><button type="button" class="btn btn-danger btn-sm cn-del-dom-btn">&times;</button></div>';
                        list.appendChild(div);
                    };
                    list.addEventListener('click', function (e) {
                        if (e.target && e.target.classList.contains('cn-del-dom-btn')) {
                            var row = e.target.closest('.cn-dom-row');
                            if (row && list.querySelectorAll('.cn-dom-row').length > 1) row.remove();
                        }
                    });
                }
                if (testBtn && msgEl) {
                    testBtn.onclick = function () {
                        var tokInp = document.getElementById('subdomain_cf_token');
                        var emlInp = document.getElementById('subdomain_cf_email');
                        msgEl.textContent = 'Testing Cloudflare API credentials...';
                        fetch('{{ route('admin.comet.cf.test') }}', {
                            method: 'POST',
                            headers: {
                                'X-CSRF-TOKEN': '{{ csrf_token() }}',
                                'Content-Type': 'application/json',
                                'Accept': 'application/json'
                            },
                            body: JSON.stringify({
                                cf_token: tokInp ? tokInp.value.trim() : '',
                                cf_email: emlInp ? emlInp.value.trim() : ''
                            })
                        }).then(function (r) { return r.json(); }).then(function (d) {
                            if (d && d.ok) {
                                var zones = d.zones || {};
                                var names = Object.keys(zones);
                                if (!names.length) {
                                    msgEl.innerHTML = '<span style="color:#f39c12;font-weight:600;">Connected, but 0 active zones found on this Cloudflare account/token.</span>';
                                    return;
                                }
                                msgEl.innerHTML = '<span style="color:#00a65a;font-weight:600;">Connected!</span> Click a domain to auto-fill: ' +
                                    names.map(function (dom) {
                                        return '<button type="button" class="btn btn-xs btn-info cn-pick-zone" data-dom="' + dom + '" data-zid="' + zones[dom] + '" style="margin:2px 4px 2px 0;">+ ' + dom + '</button>';
                                    }).join('');
                                msgEl.querySelectorAll('.cn-pick-zone').forEach(function (zb) {
                                    zb.onclick = function () {
                                        var dName = zb.getAttribute('data-dom');
                                        var zId = zb.getAttribute('data-zid');
                                        var rows = list.querySelectorAll('.cn-dom-row');
                                        var emptyRow = null;
                                        rows.forEach(function (r) {
                                            var di = r.querySelector('input[name*="[domain]"]');
                                            if (di && !di.value.trim() && !emptyRow) emptyRow = r;
                                        });
                                        if (!emptyRow && addBtn) {
                                            addBtn.click();
                                            rows = list.querySelectorAll('.cn-dom-row');
                                            emptyRow = rows[rows.length - 1];
                                        }
                                        if (emptyRow) {
                                            emptyRow.querySelector('input[name*="[domain]"]').value = dName;
                                            emptyRow.querySelector('input[name*="[zone_id]"]').value = zId;
                                        }
                                    };
                                });
                            } else {
                                msgEl.innerHTML = '<span style="color:#dd4b39;">' + ((d && d.error) || 'Connection failed') + '</span>';
                            }
                        }).catch(function () {
                            msgEl.innerHTML = '<span style="color:#dd4b39;">Request failed. Check panel logs/network.</span>';
                        });
                    };
                }
            })();
        </script>

        <form action="{{ route('admin.comet.reset') }}" method="POST" style="margin-top:8px;">
            @csrf
            <button type="submit" class="btn btn-default btn-sm">Reset to Comet Defaults</button>
        </form>
    </div>

    <div class="col-md-4">
        <div class="box box-info">
            <div class="box-header with-border">
                <h3 class="box-title">Live Lockup Preview</h3>
            </div>
            <div class="box-body" style="background:#080b11;border-radius:6px;padding:24px;color:#f8fafc;">
                <div style="display:flex;align-items:center;gap:10px;font-weight:800;font-size:16px;letter-spacing:0.08em;">
                    @if($comet['logo_mode'] === 'custom_image' && !empty($comet['logo_url']))
                        <img src="{{ $comet['logo_url'] }}" alt="Logo" style="height:24px;width:auto;border-radius:4px;" />
                    @elseif($comet['logo_mode'] !== 'text_only')
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                            <polygon points="3,6 16,12 9,19" fill="{{ $comet['accent_color'] }}"/>
                            <circle cx="15" cy="12" r="4" fill="#e0f2fe"/>
                        </svg>
                    @endif
                    @if($comet['logo_mode'] !== 'text_only')
                        <span style="width:1px;height:16px;background:#273247;display:inline-block;"></span>
                    @endif
                    <span>{{ $comet['brand_text'] }}</span>
                </div>

                <hr style="border-color:#1a2233;margin:18px 0;" />

                <div style="font-size:12px;color:#94a3b8;display:flex;align-items:center;gap:8px;">
                    <span>Current Favicon:</span>
                    @if(!empty($comet['favicon_url']))
                        <img src="{{ $comet['favicon_url'] }}" alt="Favicon" style="width:18px;height:18px;border-radius:3px;" />
                        <code style="background:#131a28;color:#7dd3fc;border:none;">{{ $comet['favicon_url'] }}</code>
                    @else
                        <span>Default SVG Comet Icon</span>
                    @endif
                </div>
            </div>
        </div>
    </div>
</div>
@endsection
