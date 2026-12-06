#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Comet Nodes — Paymenter v1 Category & Banner Seeder
# Usage: sudo bash seed-categories.sh [/var/www/paymenter]
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PAY_DIR="${1:-/var/www/paymenter}"

if [[ ! -f "${PAY_DIR}/artisan" ]]; then
    echo "[ERROR] Paymenter installation not found at: ${PAY_DIR}"
    exit 1
fi

PHP_BIN="php"
if command -v php8.3 >/dev/null 2>&1; then
    PHP_BIN="php8.3"
elif command -v php8.2 >/dev/null 2>&1; then
    PHP_BIN="php8.2"
fi

echo "==> Copying Comet category banners to ${PAY_DIR}/storage/app/public/categories ..."
mkdir -p "${PAY_DIR}/storage/app/public/categories"
cp -f "${SCRIPT_DIR}/banners/"*.jpg "${PAY_DIR}/storage/app/public/categories/"

if [[ ! -L "${PAY_DIR}/public/storage" ]]; then
    (cd "${PAY_DIR}" && "${PHP_BIN}" artisan storage:link) || true
fi

WEB_USER="www-data"
if id "nginx" &>/dev/null && ! id "www-data" &>/dev/null; then
    WEB_USER="nginx"
elif id "apache" &>/dev/null && ! id "www-data" &>/dev/null; then
    WEB_USER="apache"
fi

chown -R "${WEB_USER}:${WEB_USER}" "${PAY_DIR}/storage/app/public/categories" 2>/dev/null || true
chmod -R 755 "${PAY_DIR}/storage/app/public/categories" 2>/dev/null || true

echo "==> Creating / updating Minecraft, Discord Bots & Database Hosting categories ..."
(cd "${PAY_DIR}" && "${PHP_BIN}" artisan tinker --execute="
\$cats = [
    [
        'slug' => 'minecraft-hosting',
        'name' => 'Minecraft Hosting',
        'description' => '<p>High-frequency Ryzen &amp; EPYC Minecraft Java &amp; Bedrock hosting with NVMe Gen4 SSDs, automated backups, one-click Paper/Purpur/Fabric installer, and always-on DDoS protection.</p>',
        'image' => 'categories/minecraft-hosting.jpg',
        'parent_id' => null,
        'full_slug' => 'minecraft-hosting',
        'sort' => 1,
    ],
    [
        'slug' => 'discord-bots',
        'name' => 'Discord Bots',
        'description' => '<p>24/7 ultra-low latency Node.js, Python &amp; Java Discord bot hosting with instant container restarts, Git deploy support, isolated NVMe storage, and zero downtime.</p>',
        'image' => 'categories/discord-bots.jpg',
        'parent_id' => null,
        'full_slug' => 'discord-bots',
        'sort' => 2,
    ],
    [
        'slug' => 'database-hosting',
        'name' => 'Database Hosting',
        'description' => '<p>Managed MySQL, MariaDB, PostgreSQL &amp; Redis instances backed by enterprise NVMe arrays, automated snapshots, private local peering, and full TLS security.</p>',
        'image' => 'categories/database-hosting.jpg',
        'parent_id' => null,
        'full_slug' => 'database-hosting',
        'sort' => 3,
    ],
];
foreach (\$cats as \$c) {
    \App\Models\Category::updateOrCreate(['slug' => \$c['slug']], \$c);
}
echo 'SEEDED_CATEGORIES_OK';
")

(cd "${PAY_DIR}" && "${PHP_BIN}" artisan cache:clear && "${PHP_BIN}" artisan view:clear)

echo ""
echo "[DONE] 3 Categories (Minecraft Hosting, Discord Bots, Database Hosting) with banners are ready!"
echo "Note: Paymenter storefront hides empty categories on Home until you add at least 1 active Product inside each category."
