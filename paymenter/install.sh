#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Comet Nodes Theme — Paymenter v1 Installer
# Usage: sudo bash install.sh [/var/www/paymenter]
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PAY_DIR="${1:-/var/www/paymenter}"
THEME_DST="${PAY_DIR}/themes/comet"
PUB_DST="${PAY_DIR}/public/themes/comet"

if [[ ! -f "${PAY_DIR}/artisan" || ! -d "${PAY_DIR}/themes/default" ]]; then
    echo "[ERROR] Valid Paymenter v1 installation not found at: ${PAY_DIR}"
    echo "Usage: sudo bash install.sh /var/www/paymenter"
    exit 1
fi

PHP_BIN="php"
if command -v php8.3 >/dev/null 2>&1; then
    PHP_BIN="php8.3"
elif command -v php8.2 >/dev/null 2>&1; then
    PHP_BIN="php8.2"
fi

echo "==> Installing Comet Nodes Paymenter Theme into ${PAY_DIR} ..."

mkdir -p "${THEME_DST}/views" "${PUB_DST}/css" "${PUB_DST}/js"

# Inherit any non-overridden helper Blade components, auth flows, payment modals & captchas from default theme
cp -rn "${PAY_DIR}/themes/default/views/"* "${THEME_DST}/views/" 2>/dev/null || true

# Copy prebuilt Vite manifest from default theme so any extension calling @vite(..., 'comet') resolves cleanly
if [[ -d "${PAY_DIR}/public/default" ]]; then
    mkdir -p "${PAY_DIR}/public/comet"
    cp -rf "${PAY_DIR}/public/default/"* "${PAY_DIR}/public/comet/"
fi

# Overlay Comet Nodes theme config, custom Blade views & public Obsidian CSS/JS assets
cp -f "${SCRIPT_DIR}/themes/comet/theme.php" "${THEME_DST}/theme.php"
cp -rf "${SCRIPT_DIR}/themes/comet/views/"* "${THEME_DST}/views/"
cp -rf "${SCRIPT_DIR}/public/themes/comet/"* "${PUB_DST}/"

# Install Admin Custom Build Pricing page (per-category RAM/CPU/Disk pricing editor)
if [[ -f "${SCRIPT_DIR}/admin/Pages/CustomBuildPricing.php" ]]; then
    mkdir -p "${PAY_DIR}/app/Admin/Pages" "${PAY_DIR}/resources/views/admin/pages"
    cp -f "${SCRIPT_DIR}/admin/Pages/CustomBuildPricing.php" "${PAY_DIR}/app/Admin/Pages/CustomBuildPricing.php"
    cp -f "${SCRIPT_DIR}/admin/views/custom-build-pricing.blade.php" "${PAY_DIR}/resources/views/admin/pages/custom-build-pricing.blade.php"
    "${PHP_BIN}" -l "${PAY_DIR}/app/Admin/Pages/CustomBuildPricing.php" >/dev/null
fi

if [[ -f "${PAY_DIR}/themes/default/vite.config.js" && ! -f "${THEME_DST}/vite.config.js" ]]; then
    cp "${PAY_DIR}/themes/default/vite.config.js" "${THEME_DST}/vite.config.js"
fi

# Detect web user
WEB_USER="www-data"
if id "nginx" &>/dev/null && ! id "www-data" &>/dev/null; then
    WEB_USER="nginx"
elif id "apache" &>/dev/null && ! id "www-data" &>/dev/null; then
    WEB_USER="apache"
fi

chown -R "${WEB_USER}:${WEB_USER}" "${THEME_DST}" "${PUB_DST}" "${PAY_DIR}/public/comet" "${PAY_DIR}/app/Admin/Pages/CustomBuildPricing.php" "${PAY_DIR}/resources/views/admin/pages/custom-build-pricing.blade.php" 2>/dev/null || true
chmod -R 755 "${THEME_DST}" "${PUB_DST}" "${PAY_DIR}/public/comet" 2>/dev/null || true

echo "==> Activating 'comet' theme in Paymenter settings ..."
(cd "${PAY_DIR}" && "${PHP_BIN}" artisan tinker --execute="\App\Models\Setting::updateOrCreate(['key' => 'theme', 'settingable_id' => null, 'settingable_type' => null], ['value' => 'comet', 'type' => 'string', 'encrypted' => false]);") >/dev/null 2>&1 || true

echo "==> Clearing Paymenter caches ..."
rm -f "${PAY_DIR}/storage/framework/views/"*.php || true
(cd "${PAY_DIR}" && "${PHP_BIN}" artisan view:clear && "${PHP_BIN}" artisan config:clear && "${PHP_BIN}" artisan cache:clear)
chown -R "${WEB_USER}:${WEB_USER}" "${PAY_DIR}/storage/framework" "${PAY_DIR}/storage/logs" || true

echo ""
echo "[DONE] Comet Nodes Paymenter Theme installed and activated!"
echo "Customize brand text, Discord/Panel links & hero options in Admin -> Settings -> Theme (Comet Nodes)."
