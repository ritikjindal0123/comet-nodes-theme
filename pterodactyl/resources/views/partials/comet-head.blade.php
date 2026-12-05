@php
    $cometSettings = app(\Pterodactyl\Http\Controllers\Admin\CometThemeController::class)->getConfigArray();
    $cometFavicon = !empty($cometSettings['favicon_url'])
        ? $cometSettings['favicon_url']
        : "data:image/svg+xml," . rawurlencode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#080b11"/><polygon points="5,8 22,16 12,25" fill="#38bdf8"/><circle cx="20" cy="16" r="5" fill="#e0f2fe"/></svg>');
@endphp

<link rel="icon" type="image/png" href="{{ $cometFavicon }}" />
<link rel="shortcut icon" href="{{ $cometFavicon }}" />
<link rel="stylesheet" href="/themes/comet/css/comet-master.css?v=1.0.0" />

<script>
    window.CometThemeConfig = @json($cometSettings);
    window.CometUser = @json(Auth::check() ? [
        'username' => Auth::user()->username,
        'email' => Auth::user()->email,
        'name' => trim(Auth::user()->name_first . ' ' . Auth::user()->name_last),
        'root_admin' => (bool) Auth::user()->root_admin,
    ] : null);
</script>
