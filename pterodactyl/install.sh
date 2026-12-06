#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Comet Nodes Theme — Production Installer for Pterodactyl Panel v1.11+
# Usage: sudo bash install.sh [/var/www/pterodactyl]
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PTERO_DIR="${1:-/var/www/pterodactyl}"
BACKUP_DIR="${PTERO_DIR}/.comet-theme-backup"

if [[ ! -f "${PTERO_DIR}/artisan" || ! -f "${PTERO_DIR}/routes/api-client.php" ]]; then
    echo "[ERROR] Valid Pterodactyl v1 panel not found at: ${PTERO_DIR}"
    echo "Usage: sudo bash install.sh /var/www/pterodactyl"
    exit 1
fi

echo "==> Installing Comet Nodes Theme into ${PTERO_DIR} ..."
mkdir -p "${BACKUP_DIR}"

backup_once() {
    local rel="$1"
    local src="${PTERO_DIR}/${rel}"
    local dst="${BACKUP_DIR}/${rel}"
    if [[ -f "${src}" && ! -f "${dst}" ]]; then
        mkdir -p "$(dirname "${dst}")"
        cp -a "${src}" "${dst}"
    fi
}

for target in \
    "routes/admin.php" \
    "routes/api-client.php" \
    "routes/base.php" \
    "resources/views/templates/wrapper.blade.php" \
    "resources/views/templates/auth/core.blade.php" \
    "resources/views/layouts/admin.blade.php"
do
    backup_once "${target}"
done

echo "==> Copying backend services, controllers, routes, views, and public assets ..."
mkdir -p "${PTERO_DIR}/app/Services" \
         "${PTERO_DIR}/app/Http/Controllers/Admin" \
         "${PTERO_DIR}/app/Http/Controllers/Auth" \
         "${PTERO_DIR}/app/Http/Controllers/Api/Client/Servers" \
         "${PTERO_DIR}/resources/views/admin/comet" \
         "${PTERO_DIR}/resources/views/partials" \
         "${PTERO_DIR}/resources/views/layouts" \
         "${PTERO_DIR}/public/themes/comet/css" \
         "${PTERO_DIR}/public/themes/comet/js" \
         "${PTERO_DIR}/public/themes/comet/assets/eggs" \
         "${PTERO_DIR}/public/themes/comet/uploads"

cp "${SCRIPT_DIR}/app/Services/CometMinecraftHelper.php" "${PTERO_DIR}/app/Services/"
cp "${SCRIPT_DIR}/app/Http/Controllers/Admin/CometThemeController.php" "${PTERO_DIR}/app/Http/Controllers/Admin/"
cp "${SCRIPT_DIR}/app/Http/Controllers/Auth/CometOAuthController.php" "${PTERO_DIR}/app/Http/Controllers/Auth/"
cp "${SCRIPT_DIR}/app/Http/Controllers/Api/Client/Servers/CometMinecraftController.php" "${PTERO_DIR}/app/Http/Controllers/Api/Client/Servers/"
cp "${SCRIPT_DIR}/routes/comet-admin.php" "${PTERO_DIR}/routes/"
cp "${SCRIPT_DIR}/routes/comet-client.php" "${PTERO_DIR}/routes/"
cp "${SCRIPT_DIR}/routes/comet-oauth.php" "${PTERO_DIR}/routes/"
cp "${SCRIPT_DIR}/resources/views/admin/comet/index.blade.php" "${PTERO_DIR}/resources/views/admin/comet/"
cp "${SCRIPT_DIR}/resources/views/partials/comet-head.blade.php" "${PTERO_DIR}/resources/views/partials/"
cp "${SCRIPT_DIR}/resources/views/partials/comet-body.blade.php" "${PTERO_DIR}/resources/views/partials/"
cp "${SCRIPT_DIR}/resources/views/layouts/comet-admin-nav.blade.php" "${PTERO_DIR}/resources/views/layouts/"
cp "${SCRIPT_DIR}/public/themes/comet/css/comet-master.css" "${PTERO_DIR}/public/themes/comet/css/"
cp "${SCRIPT_DIR}/public/themes/comet/js/comet-panel.js" "${PTERO_DIR}/public/themes/comet/js/"
cp "${SCRIPT_DIR}/public/themes/comet/assets/eggs/"* "${PTERO_DIR}/public/themes/comet/assets/eggs/"

echo "==> Patching routes & Blade layouts idempotently ..."
python3 - "${PTERO_DIR}" << 'PYEOF'
import os, re, sys

ptero = sys.argv[1]

# 1. Register routes/comet-admin.php in routes/admin.php
admin_rt = os.path.join(ptero, "routes/admin.php")
with open(admin_rt, "r") as f:
    src = f.read()
if "comet-admin.php" not in src:
    src = src.rstrip() + "\n\n// Comet Nodes Theme Branding Routes\nrequire __DIR__ . '/comet-admin.php';\n"
    with open(admin_rt, "w") as f:
        f.write(src)

# 2. Register routes/comet-client.php inside /servers/{server} group in routes/api-client.php
client_rt = os.path.join(ptero, "routes/api-client.php")
with open(client_rt, "r") as f:
    src = f.read()
changed = False
if "/comet/eggs" not in src:
    egg_route = "\nRoute::get('/comet/eggs', [\\Pterodactyl\\Http\\Controllers\\Api\\Client\\Servers\\CometMinecraftController::class, 'eggs']);\n"
    m0 = re.search(r"Route::group\(\['prefix'\s*=>\s*'/servers/\{server\}'", src)
    if m0:
        src = src[:m0.start()] + egg_route + "\n" + src[m0.start():]
    else:
        src += egg_route
    changed = True
if "comet-client.php" not in src:
    pattern = r"(Route::group\(\['prefix'\s*=>\s*'/servers/\{server\}'[^\]]*\]\s*,\s*function\s*\(\)\s*\{)"
    m = re.search(pattern, src)
    if m:
        idx = m.end()
        src = src[:idx] + "\n    require __DIR__ . '/comet-client.php';\n" + src[idx:]
    else:
        src += "\nRoute::group(['prefix' => '/servers/{server}', 'middleware' => [\\Pterodactyl\\Http\\Middleware\\Api\\Client\\Server\\AuthenticateServerAccess::class]], function () {\n    require __DIR__ . '/comet-client.php';\n});\n"
    changed = True
if changed:
    with open(client_rt, "w") as f:
        f.write(src)

# 2b. Register routes/comet-oauth.php in routes/base.php BEFORE React SPA fallback
base_rt = os.path.join(ptero, "routes/base.php")
if os.path.exists(base_rt):
    with open(base_rt, "r") as f:
        src = f.read()
    if "comet-oauth.php" not in src:
        m = re.search(r"^\s*Route::", src, re.MULTILINE)
        snippet = "// Comet Nodes Google & Discord OAuth Routes\nrequire __DIR__ . '/comet-oauth.php';\n\n"
        if m:
            src = src[:m.start()] + snippet + src[m.start():]
        else:
            src = src.rstrip() + "\n\n" + snippet
        with open(base_rt, "w") as f:
            f.write(src)

# 3. Strip legacy Pterodactyl /favicons/* links and inject head + body partials into wrapper.blade.php and auth/core.blade.php
for tpl in ["resources/views/templates/wrapper.blade.php", "resources/views/templates/auth/core.blade.php"]:
    fp = os.path.join(ptero, tpl)
    if not os.path.exists(fp):
        continue
    with open(fp, "r") as f:
        html = f.read()
    # Remove stock Pterodactyl favicon & manifest tags so custom favicon always wins on first paint
    html = re.sub(r'[ \t]*<link[^>]+/favicons/[^>]*>\r?\n?', '', html, flags=re.IGNORECASE)
    if "partials.comet-head" not in html:
        html = html.replace("</head>", "    @include('partials.comet-head')\n    </head>", 1)
    if "partials.comet-body" not in html:
        html = re.sub(r"(<body[^>]*>)", r"\1\n        @include('partials.comet-body')", html, count=1)
    with open(fp, "w") as f:
        f.write(html)

# 4. Inject dynamic favicon + sidebar link into layouts/admin.blade.php
admin_tpl = os.path.join(ptero, "resources/views/layouts/admin.blade.php")
if os.path.exists(admin_tpl):
    with open(admin_tpl, "r") as f:
        ah = f.read()
    ah = re.sub(r'[ \t]*<link[^>]+/favicons/[^>]*>\r?\n?', '', ah, flags=re.IGNORECASE)
    if "admin.comet" not in ah and "layouts.comet-admin-nav" not in ah:
        if "@include('layouts.comet-admin-nav')" not in ah:
            ah = re.sub(r"(<ul class=\"sidebar-menu\"[^>]*>)", r"\1\n                @include('layouts.comet-admin-nav')", ah, count=1)
    if "partials.comet-head" in ah or "__cometFav" in ah:
        # Refresh existing admin favicon block in-place while stripping legacy /favicons/* tags
        ah = re.sub(r'@php \$__cometFav[\s\S]*?@endif', """@php $__cometFav = app(\\Pterodactyl\\Http\\Controllers\\Admin\\CometThemeController::class)->getConfigArray()['favicon_url'] ?? ''; @endphp
        @if(!empty($__cometFav))
            <link rel="icon" sizes="any" href="{{ $__cometFav }}" data-comet-fav="1" />
            <link rel="shortcut icon" href="{{ $__cometFav }}" data-comet-fav="1" />
            <link rel="apple-touch-icon" href="{{ $__cometFav }}" data-comet-fav="1" />
        @endif""", ah, count=1)
    else:
        fav_snippet = """@php $__cometFav = app(\\Pterodactyl\\Http\\Controllers\\Admin\\CometThemeController::class)->getConfigArray()['favicon_url'] ?? ''; @endphp
        @if(!empty($__cometFav))
            <link rel="icon" sizes="any" href="{{ $__cometFav }}" data-comet-fav="1" />
            <link rel="shortcut icon" href="{{ $__cometFav }}" data-comet-fav="1" />
            <link rel="apple-touch-icon" href="{{ $__cometFav }}" data-comet-fav="1" />
        @endif"""
        ah = ah.replace("</head>", fav_snippet + "\n    </head>", 1)
    with open(admin_tpl, "w") as f:
        f.write(ah)
PYEOF

# Fix permissions
WEB_USER="www-data"
if id "nginx" &>/dev/null && ! id "www-data" &>/dev/null; then
    WEB_USER="nginx"
elif id "apache" &>/dev/null && ! id "www-data" &>/dev/null; then
    WEB_USER="apache"
fi

chown -R "${WEB_USER}:${WEB_USER}" \
    "${PTERO_DIR}/public/themes/comet" \
    "${PTERO_DIR}/app/Services/CometMinecraftHelper.php" \
    "${PTERO_DIR}/app/Http/Controllers/Admin/CometThemeController.php" \
    "${PTERO_DIR}/app/Http/Controllers/Auth/CometOAuthController.php" \
    "${PTERO_DIR}/app/Http/Controllers/Api/Client/Servers/CometMinecraftController.php" \
    "${PTERO_DIR}/routes/comet-admin.php" \
    "${PTERO_DIR}/routes/comet-client.php" \
    "${PTERO_DIR}/routes/comet-oauth.php" \
    "${PTERO_DIR}/resources/views/admin/comet" \
    "${PTERO_DIR}/resources/views/partials" \
    "${PTERO_DIR}/resources/views/layouts/comet-admin-nav.blade.php" || true

chmod -R 775 "${PTERO_DIR}/public/themes/comet/uploads" || true

echo "==> Clearing Laravel caches ..."
rm -f "${PTERO_DIR}/storage/framework/views/"*.php || true
(cd "${PTERO_DIR}" && php artisan view:clear && php artisan route:clear && php artisan config:clear && php artisan cache:clear)
chown -R "${WEB_USER}:${WEB_USER}" "${PTERO_DIR}/storage/framework" "${PTERO_DIR}/storage/logs" || true

echo ""
echo "[DONE] Comet Nodes Theme installed successfully!"
echo " -> Admin Branding Settings: https://<your-panel>/admin/comet"
echo " -> Non-Minecraft servers automatically hide Players / Worlds / Plugins."
