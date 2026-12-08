#!/usr/bin/env bash
set -euo pipefail

PAY_DIR="${1:-/var/www/paymenter}"

if [[ ! -f "${PAY_DIR}/artisan" ]]; then
    echo "[ERROR] Paymenter not found at ${PAY_DIR}"
    exit 1
fi

PHP_BIN="php"
if command -v php8.3 >/dev/null 2>&1; then
    PHP_BIN="php8.3"
elif command -v php8.2 >/dev/null 2>&1; then
    PHP_BIN="php8.2"
fi

echo "==> Reverting Paymenter theme back to 'default' ..."
(cd "${PAY_DIR}" && "${PHP_BIN}" artisan tinker --execute="\App\Models\Setting::updateOrCreate(['key' => 'theme', 'settingable_id' => null, 'settingable_type' => null], ['value' => 'default', 'type' => 'string', 'encrypted' => false]);") >/dev/null 2>&1 || true
rm -rf "${PAY_DIR}/themes/comet" "${PAY_DIR}/public/themes/comet" "${PAY_DIR}/public/comet"
rm -f "${PAY_DIR}/app/Admin/Pages/CustomBuildPricing.php" "${PAY_DIR}/resources/views/admin/pages/custom-build-pricing.blade.php"
rm -f "${PAY_DIR}/storage/framework/views/"*.php || true
(cd "${PAY_DIR}" && "${PHP_BIN}" artisan view:clear && "${PHP_BIN}" artisan cache:clear)

echo "[DONE] Reverted Paymenter back to default theme."
