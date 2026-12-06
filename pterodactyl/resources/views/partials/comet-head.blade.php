@php
    $cometSettings = app(\Pterodactyl\Http\Controllers\Admin\CometThemeController::class)->getConfigArray();
    $cometFavicon = !empty($cometSettings['favicon_url'])
        ? $cometSettings['favicon_url']
        : "data:image/svg+xml," . rawurlencode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#080b11"/><polygon points="5,8 22,16 12,25" fill="#38bdf8"/><circle cx="20" cy="16" r="5" fill="#e0f2fe"/></svg>');
    $cometAuthUser = \Illuminate\Support\Facades\Auth::user();
    $cometUserData = $cometAuthUser ? [
        'username' => $cometAuthUser->username,
        'email' => $cometAuthUser->email,
        'name' => trim($cometAuthUser->name_first . ' ' . $cometAuthUser->name_last),
        'root_admin' => (bool) $cometAuthUser->root_admin,
        'two_factor' => (bool) $cometAuthUser->use_totp,
        'created_at' => $cometAuthUser->created_at ? $cometAuthUser->created_at->format('M Y') : null,
    ] : null;
@endphp

<link rel="icon" type="image/png" href="{{ $cometFavicon }}" />
<link rel="shortcut icon" href="{{ $cometFavicon }}" />
<link rel="stylesheet" href="/themes/comet/css/comet-master.css?v=3.6.0" />

<script>
    window.CometThemeConfig = {!! json_encode($cometSettings, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT) !!};
    window.CometUser = {!! json_encode($cometUserData, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT) !!};
</script>
