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
                <div class="box-footer">
                    <button type="submit" class="btn btn-primary pull-right">Save All Settings</button>
                </div>
            </div>
        </form>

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
