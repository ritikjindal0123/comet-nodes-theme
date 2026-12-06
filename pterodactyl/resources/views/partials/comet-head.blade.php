@php
    $cometSettings = app(\Pterodactyl\Http\Controllers\Admin\CometThemeController::class)->getConfigArray();
    $cometFavicon = !empty($cometSettings['favicon_url'])
        ? $cometSettings['favicon_url']
        : "data:image/svg+xml," . rawurlencode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#080b11"/><polygon points="5,8 22,16 12,25" fill="#38bdf8"/><circle cx="20" cy="16" r="5" fill="#e0f2fe"/></svg>');
    $favLower = strtolower(parse_url($cometFavicon, PHP_URL_PATH) ?: $cometFavicon);
    $cometFavMime = 'image/png';
    if (str_starts_with($cometFavicon, 'data:image/svg') || str_ends_with($favLower, '.svg')) {
        $cometFavMime = 'image/svg+xml';
    } elseif (str_ends_with($favLower, '.ico')) {
        $cometFavMime = 'image/x-icon';
    } elseif (str_ends_with($favLower, '.webp')) {
        $cometFavMime = 'image/webp';
    }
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

<link rel="icon" type="{{ $cometFavMime }}" sizes="any" href="{{ $cometFavicon }}" data-comet-fav="1" />
<link rel="shortcut icon" type="{{ $cometFavMime }}" href="{{ $cometFavicon }}" data-comet-fav="1" />
<link rel="apple-touch-icon" href="{{ $cometFavicon }}" data-comet-fav="1" />
<link rel="stylesheet" href="/themes/comet/css/comet-master.css?v=4.1.0" />

<script>
    (function () {
        var fav = {!! json_encode($cometFavicon, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT) !!};
        var mime = {!! json_encode($cometFavMime, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT) !!};
        if (fav && document.head) {
            document.head.querySelectorAll('link[rel*="icon"], link[rel="manifest"]').forEach(function (lnk) {
                if (!lnk.getAttribute('data-comet-fav')) lnk.remove();
            });
            ['icon', 'shortcut icon', 'apple-touch-icon'].forEach(function (relVal) {
                var exists = document.head.querySelector('link[rel="' + relVal + '"][data-comet-fav="1"]');
                if (!exists) {
                    var l = document.createElement('link');
                    l.rel = relVal;
                    if (relVal !== 'apple-touch-icon') l.type = mime;
                    l.href = fav;
                    l.setAttribute('data-comet-fav', '1');
                    document.head.appendChild(l);
                }
            });
        }
    })();
    window.CometThemeConfig = {!! json_encode($cometSettings, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT) !!};
    window.CometUser = {!! json_encode($cometUserData, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT) !!};
</script>
