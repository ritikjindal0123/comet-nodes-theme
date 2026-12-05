#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Comet Nodes Theme — Clean Uninstaller
# Usage: sudo bash uninstall.sh [/var/www/pterodactyl]
# ==============================================================================

PTERO_DIR="${1:-/var/www/pterodactyl}"
BACKUP_DIR="${PTERO_DIR}/.comet-theme-backup"

if [[ ! -d "${BACKUP_DIR}" ]]; then
    echo "[ERROR] No backup directory found at ${BACKUP_DIR}."
    exit 1
fi

echo "==> Restoring original Pterodactyl templates & routes ..."
for rel in \
    "routes/admin.php" \
    "routes/api-client.php" \
    "routes/base.php" \
    "resources/views/templates/wrapper.blade.php" \
    "resources/views/templates/auth/core.blade.php" \
    "resources/views/layouts/admin.blade.php"
do
    if [[ -f "${BACKUP_DIR}/${rel}" ]]; then
        cp -a "${BACKUP_DIR}/${rel}" "${PTERO_DIR}/${rel}"
    fi
done

echo "==> Removing Comet Nodes theme files ..."
rm -rf \
    "${PTERO_DIR}/public/themes/comet" \
    "${PTERO_DIR}/app/Services/CometMinecraftHelper.php" \
    "${PTERO_DIR}/app/Http/Controllers/Admin/CometThemeController.php" \
    "${PTERO_DIR}/app/Http/Controllers/Auth/CometOAuthController.php" \
    "${PTERO_DIR}/app/Http/Controllers/Api/Client/Servers/CometMinecraftController.php" \
    "${PTERO_DIR}/routes/comet-admin.php" \
    "${PTERO_DIR}/routes/comet-client.php" \
    "${PTERO_DIR}/routes/comet-oauth.php" \
    "${PTERO_DIR}/resources/views/admin/comet" \
    "${PTERO_DIR}/resources/views/partials/comet-head.blade.php" \
    "${PTERO_DIR}/resources/views/partials/comet-body.blade.php" \
    "${PTERO_DIR}/resources/views/layouts/comet-admin-nav.blade.php" \
    "${BACKUP_DIR}"

(cd "${PTERO_DIR}" && php artisan view:clear && php artisan route:clear && php artisan config:clear && php artisan cache:clear)

echo "[DONE] Comet Nodes Theme uninstalled and original files restored."
