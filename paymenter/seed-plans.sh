#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Comet Nodes — Seed Full Cosmic Tier Catalog (Minecraft, Discord Bots, Database)
# VisiHost-matched INR pricing with generous storage/CPU share tweaks + Extra Port addon
# Usage: sudo bash seed-plans.sh [/var/www/paymenter]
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

# Ensure custom build & shared options (eggs, extra ports, backups) exist first
if [[ -f "${SCRIPT_DIR}/seed-custom-products.sh" ]]; then
    bash "${SCRIPT_DIR}/seed-custom-products.sh" "${PAY_DIR}" >/dev/null
fi

# Copy all banner artwork into storage/app/public/categories & storage/app/public/products
mkdir -p "${PAY_DIR}/storage/app/public/categories" "${PAY_DIR}/storage/app/public/products"
cp -f "${SCRIPT_DIR}/banners/"*.jpg "${PAY_DIR}/storage/app/public/categories/"
cp -f "${SCRIPT_DIR}/banners/"*.jpg "${PAY_DIR}/storage/app/public/products/"
chown -R www-data:www-data "${PAY_DIR}/storage/app/public/categories" "${PAY_DIR}/storage/app/public/products" 2>/dev/null || true
chmod -R 755 "${PAY_DIR}/storage/app/public/categories" "${PAY_DIR}/storage/app/public/products" 2>/dev/null || true

echo "==> Seeding 19 Cosmic Hosting Plans across Minecraft, Discord Bots & Database ..."
(cd "${PAY_DIR}" && "${PHP_BIN}" artisan tinker --execute="
use App\Models\Category;
use App\Models\Product;
use App\Models\ConfigOption;
use App\Models\Server;
use Illuminate\Support\Facades\Http;

\$pteroServer = Server::where('extension', 'Pterodactyl')
    ->orWhere('name', 'like', '%Pterodactyl%')
    ->first() ?? Server::first();
\$pteroServerId = \$pteroServer?->id;

// Discover default Pterodactyl nest, egg & region-specific location IDs (IN for Minecraft, US for Bots/DB)
\$defaultLocIds = [];
\$inLocIds = [];
\$usLocIds = [];
\$mcNest = '1'; \$mcEgg = '1';
\$botNest = '1'; \$botEgg = '15';
\$dbNest = '1'; \$dbEgg = '17';

if (\$pteroServer) {
    try {
        \$cfg = \$pteroServer->settings()->get()->pluck('value', 'key')->toArray();
        if (!empty(\$cfg['host']) && !empty(\$cfg['api_key'])) {
            \$base = rtrim(\$cfg['host'], '/');
            \$hdrs = ['Authorization' => 'Bearer ' . \$cfg['api_key'], 'Accept' => 'application/json'];
            \$locRes = Http::timeout(6)->withHeaders(\$hdrs)->get(\$base . '/api/application/locations');
            if (\$locRes->successful()) {
                foreach (\$locRes->json('data', []) as \$loc) {
                    \$lid = (string) (\$loc['attributes']['id'] ?? '');
                    \$short = strtolower((string) (\$loc['attributes']['short'] ?? ''));
                    \$long = strtolower((string) (\$loc['attributes']['long'] ?? ''));
                    if (!\$lid) continue;
                    \$defaultLocIds[] = \$lid;
                    if (\$short === 'in' || str_contains(\$long, 'india') || str_contains(\$long, 'noida') || str_contains(\$long, 'mumbai')) {
                        \$inLocIds[] = \$lid;
                    }
                    if (\$short === 'us' || str_contains(\$long, 'united states') || str_contains(\$long, 'usa')) {
                        \$usLocIds[] = \$lid;
                    }
                }
            }
            \$nestRes = Http::timeout(6)->withHeaders(\$hdrs)->get(\$base . '/api/application/nests');
            if (\$nestRes->successful()) {
                foreach (\$nestRes->json('data', []) as \$nest) {
                    \$nid = (string) (\$nest['attributes']['id'] ?? '');
                    \$nname = strtolower((string) (\$nest['attributes']['name'] ?? ''));
                    if (!\$nid) continue;
                    \$eggRes = Http::timeout(6)->withHeaders(\$hdrs)->get(\$base . '/api/application/nests/' . \$nid . '/eggs');
                    if (\$eggRes->successful()) {
                        \$firstEgg = (string) (\$eggRes->json('data.0.attributes.id') ?? '');
                        if (str_contains(\$nname, 'minecraft') && \$firstEgg) { \$mcNest = \$nid; \$mcEgg = \$firstEgg; }
                        if ((str_contains(\$nname, 'bot') || str_contains(\$nname, 'discord') || str_contains(\$nname, 'node')) && \$firstEgg) { \$botNest = \$nid; \$botEgg = \$firstEgg; }
                        if ((str_contains(\$nname, 'data') || str_contains(\$nname, 'sql')) && \$firstEgg) { \$dbNest = \$nid; \$dbEgg = \$firstEgg; }
                    }
                }
            }
        }
    } catch (\Throwable \$e) {
    }
}
if (empty(\$defaultLocIds)) { \$defaultLocIds = ['1']; }
if (empty(\$inLocIds)) { \$inLocIds = [\$defaultLocIds[0]]; }
if (empty(\$usLocIds)) { \$usLocIds = [\$defaultLocIds[1] ?? \$defaultLocIds[0]]; }

\$sharedOptIds = ConfigOption::whereNull('parent_id')
    ->whereIn('name', ['Server Name', 'Additional Server Ports'])
    ->pluck('id')->toArray();

\$plansCatalog = [
    // ======================= MINECRAFT HOSTING =======================
    // Punchy, easy-to-remember tiers: Volt -> Ember -> Apex -> Vortex -> Kronos -> Omega
    [
        'cat' => 'minecraft-hosting', 'slug' => 'volt-mc', 'name' => 'Volt Minecraft',
        'm' => 44, 'q' => 125, 'mem' => 2048, 'cpu' => 50, 'disk' => 6144, 'db' => 1, 'bak' => 1,
        'nest' => \$mcNest, 'egg' => \$mcEgg, 'tag' => 'Minecraft', 'soft' => 'Server Type (Minecraft Hosting)',
        'desc' => '<p><strong>AMD EPYC &amp; Ryzen Performance · Starter Tier</strong></p><ul><li>2 GB DDR4/DDR5 RAM</li><li>50% Dedicated vCPU</li><li>6 GB NVMe Gen4 SSD (+50% more storage)</li><li>1 Database &amp; 1 Automated Backup · Low-Latency India Routing</li></ul><p>Ideal for lightweight Survival SMPs with 2–6 friends.</p>',
    ],
    [
        'cat' => 'minecraft-hosting', 'slug' => 'ember-mc', 'name' => 'Ember Minecraft',
        'm' => 94, 'q' => 265, 'mem' => 4096, 'cpu' => 100, 'disk' => 12288, 'db' => 2, 'bak' => 2,
        'nest' => \$mcNest, 'egg' => \$mcEgg, 'tag' => 'Minecraft', 'soft' => 'Server Type (Minecraft Hosting)',
        'desc' => '<p><strong>AMD EPYC &amp; Ryzen Performance · Community Tier</strong></p><ul><li>4 GB DDR4/DDR5 RAM</li><li>100% Dedicated vCPU Core</li><li>12 GB NVMe Gen4 SSD</li><li>2 Databases &amp; 2 Automated Backups · Steady 20.0 TPS</li></ul><p>Great for Paper / Purpur SMPs running 15–25 plugins.</p>',
    ],
    [
        'cat' => 'minecraft-hosting', 'slug' => 'apex-mc', 'name' => 'Apex Minecraft',
        'm' => 184, 'q' => 515, 'mem' => 8192, 'cpu' => 200, 'disk' => 24576, 'db' => 3, 'bak' => 3,
        'nest' => \$mcNest, 'egg' => \$mcEgg, 'tag' => 'Minecraft', 'soft' => 'Server Type (Minecraft Hosting)',
        'desc' => '<p><strong>AMD EPYC &amp; Ryzen Performance · Growth Tier</strong></p><ul><li>8 GB DDR4/DDR5 RAM</li><li>200% vCPU (2 Cores)</li><li>24 GB NVMe Gen4 SSD</li><li>3 Databases &amp; 3 Backups · DDoS Protected</li></ul><p>Built for modded SMPs, large worlds, and active playerbases.</p>',
    ],
    [
        'cat' => 'minecraft-hosting', 'slug' => 'vortex-mc', 'name' => 'Vortex Minecraft ★',
        'm' => 364, 'q' => 1020, 'mem' => 16384, 'cpu' => 400, 'disk' => 46080, 'db' => 5, 'bak' => 5,
        'nest' => \$mcNest, 'egg' => \$mcEgg, 'tag' => 'Minecraft', 'soft' => 'Server Type (Minecraft Hosting)',
        'desc' => '<p><strong>Popular Choice · Heavy Modpack &amp; Network Ready</strong></p><ul><li>16 GB DDR4/DDR5 RAM</li><li>400% vCPU (4 High-Clock Cores)</li><li>45 GB NVMe Gen4 SSD</li><li>5 Databases &amp; 5 Cloud Backups · Web SFTP &amp; One-Click Installer</li></ul><p>Handles heavy modpacks and bustling public servers effortlessly.</p>',
    ],
    [
        'cat' => 'minecraft-hosting', 'slug' => 'kronos-mc', 'name' => 'Kronos Minecraft',
        'm' => 564, 'q' => 1580, 'mem' => 24576, 'cpu' => 500, 'disk' => 76800, 'db' => 8, 'bak' => 6,
        'nest' => \$mcNest, 'egg' => \$mcEgg, 'tag' => 'Minecraft', 'soft' => 'Server Type (Minecraft Hosting)',
        'desc' => '<p><strong>High-Capacity Multi-World &amp; Towny Tier</strong></p><ul><li>24 GB DDR4/DDR5 RAM</li><li>500% vCPU (5 Cores)</li><li>75 GB NVMe Gen4 SSD</li><li>8 Databases &amp; 6 Automated Backups</li></ul><p>Engineered for Towny, Factions, Lifesteal, and Bungee/Velocity networks.</p>',
    ],
    [
        'cat' => 'minecraft-hosting', 'slug' => 'omega-mc', 'name' => 'Omega Minecraft',
        'm' => 844, 'q' => 2360, 'mem' => 32768, 'cpu' => 600, 'disk' => 112640, 'db' => 10, 'bak' => 8,
        'nest' => \$mcNest, 'egg' => \$mcEgg, 'tag' => 'Minecraft', 'soft' => 'Server Type (Minecraft Hosting)',
        'desc' => '<p><strong>Flagship Dedicated-Grade Minecraft Node</strong></p><ul><li>32 GB DDR4/DDR5 RAM</li><li>600% vCPU (6 Cores)</li><li>110 GB NVMe Gen4 SSD</li><li>10 Databases &amp; 8 Automated Backups</li></ul><p>Maximum headroom for massive multiplayer networks and extreme modpacks.</p>',
    ],

    // ======================= DISCORD BOTS =======================
    [
        'cat' => 'discord-bots', 'slug' => 'pico-bot', 'name' => 'Pico Bot',
        'm' => 12, 'q' => 34, 'mem' => 256, 'cpu' => 25, 'disk' => 1024, 'db' => 0, 'bak' => 1,
        'nest' => \$botNest, 'egg' => \$botEgg, 'tag' => 'Discord Bots', 'soft' => 'Bot Runtime (Discord Bots)',
        'desc' => '<p><strong>24/7 Micro Bot Hosting</strong></p><ul><li>256 MB RAM</li><li>25% vCPU</li><li>1 GB NVMe SSD</li><li>Always-on Node.js / Python Container · Auto-Restart</li></ul><p>Perfect for private utility bots and lightweight Discord communities.</p>',
    ],
    [
        'cat' => 'discord-bots', 'slug' => 'volt-bot', 'name' => 'Volt Bot',
        'm' => 25, 'q' => 70, 'mem' => 512, 'cpu' => 50, 'disk' => 2560, 'db' => 1, 'bak' => 1,
        'nest' => \$botNest, 'egg' => \$botEgg, 'tag' => 'Discord Bots', 'soft' => 'Bot Runtime (Discord Bots)',
        'desc' => '<p><strong>Personal &amp; Small Community Bot Tier</strong></p><ul><li>512 MB RAM</li><li>50% vCPU</li><li>2.5 GB NVMe SSD</li><li>1 Database &amp; 1 Backup · Git Pull Support</li></ul><p>Smooth 24/7 uptime for ticket, moderation, and custom command bots.</p>',
    ],
    [
        'cat' => 'discord-bots', 'slug' => 'ember-bot', 'name' => 'Ember Bot ★',
        'm' => 49, 'q' => 138, 'mem' => 1024, 'cpu' => 100, 'disk' => 5120, 'db' => 1, 'bak' => 2,
        'nest' => \$botNest, 'egg' => \$botEgg, 'tag' => 'Discord Bots', 'soft' => 'Bot Runtime (Discord Bots)',
        'desc' => '<p><strong>Popular Choice · Growing Multi-Guild Bot Tier</strong></p><ul><li>1 GB RAM</li><li>100% Dedicated vCPU</li><li>5 GB NVMe SSD</li><li>1 Database &amp; 2 Backups · Web Terminal &amp; SFTP</li></ul><p>Reliable performance for moderation, music, and economy Discord bots.</p>',
    ],
    [
        'cat' => 'discord-bots', 'slug' => 'apex-bot', 'name' => 'Apex Bot',
        'm' => 79, 'q' => 220, 'mem' => 2048, 'cpu' => 200, 'disk' => 10240, 'db' => 2, 'bak' => 2,
        'nest' => \$botNest, 'egg' => \$botEgg, 'tag' => 'Discord Bots', 'soft' => 'Bot Runtime (Discord Bots)',
        'desc' => '<p><strong>Balanced Multi-Feature Bot Tier</strong></p><ul><li>2 GB RAM</li><li>200% vCPU</li><li>10 GB NVMe SSD</li><li>2 Databases &amp; 2 Backups</li></ul><p>Handles dashboard webhooks, caching, and multi-server bot workloads.</p>',
    ],
    [
        'cat' => 'discord-bots', 'slug' => 'vortex-bot', 'name' => 'Vortex Bot',
        'm' => 149, 'q' => 415, 'mem' => 4096, 'cpu' => 325, 'disk' => 18432, 'db' => 3, 'bak' => 3,
        'nest' => \$botNest, 'egg' => \$botEgg, 'tag' => 'Discord Bots', 'soft' => 'Bot Runtime (Discord Bots)',
        'desc' => '<p><strong>High-Concurrency Community Bot Tier</strong></p><ul><li>4 GB RAM</li><li>325% vCPU</li><li>18 GB NVMe SSD</li><li>3 Databases &amp; 3 Backups</li></ul><p>Built for active verified bots, sharded processes, and API integrations.</p>',
    ],
    [
        'cat' => 'discord-bots', 'slug' => 'kronos-bot', 'name' => 'Kronos Bot',
        'm' => 229, 'q' => 640, 'mem' => 8192, 'cpu' => 500, 'disk' => 30720, 'db' => 4, 'bak' => 4,
        'nest' => \$botNest, 'egg' => \$botEgg, 'tag' => 'Discord Bots', 'soft' => 'Bot Runtime (Discord Bots)',
        'desc' => '<p><strong>Large Bot &amp; Sharded Cluster Tier</strong></p><ul><li>8 GB RAM</li><li>500% vCPU</li><li>30 GB NVMe SSD</li><li>4 Databases &amp; 4 Backups</li></ul><p>Sustained throughput for thousands of Discord guilds and voice streams.</p>',
    ],
    [
        'cat' => 'discord-bots', 'slug' => 'omega-bot', 'name' => 'Omega Bot',
        'm' => 379, 'q' => 1060, 'mem' => 16384, 'cpu' => 750, 'disk' => 46080, 'db' => 5, 'bak' => 5,
        'nest' => \$botNest, 'egg' => \$botEgg, 'tag' => 'Discord Bots', 'soft' => 'Bot Runtime (Discord Bots)',
        'desc' => '<p><strong>Enterprise Verified Bot Cluster</strong></p><ul><li>16 GB RAM</li><li>750% vCPU</li><li>45 GB NVMe SSD</li><li>5 Databases &amp; 5 Backups</li></ul><p>Flagship bot infrastructure for massive multi-shard deployments.</p>',
    ],

    // ======================= DATABASE HOSTING =======================
    [
        'cat' => 'database-hosting', 'slug' => 'volt-db', 'name' => 'Volt DB',
        'm' => 20, 'q' => 56, 'mem' => 512, 'cpu' => 30, 'disk' => 1536, 'db' => 1, 'bak' => 1,
        'nest' => \$dbNest, 'egg' => \$dbEgg, 'tag' => 'Database', 'soft' => 'Database Engine (Database Hosting)',
        'desc' => '<p><strong>Starter Managed Database</strong></p><ul><li>512 MB RAM</li><li>30% vCPU</li><li>1.5 GB NVMe SSD Storage</li><li>MySQL, MariaDB, PostgreSQL or Redis · TLS &amp; Remote Access</li></ul><p>Perfect for personal apps, Discord bots, and small Minecraft plugins.</p>',
    ],
    [
        'cat' => 'database-hosting', 'slug' => 'ember-db', 'name' => 'Ember DB',
        'm' => 39, 'q' => 109, 'mem' => 1024, 'cpu' => 50, 'disk' => 3072, 'db' => 2, 'bak' => 1,
        'nest' => \$dbNest, 'egg' => \$dbEgg, 'tag' => 'Database', 'soft' => 'Database Engine (Database Hosting)',
        'desc' => '<p><strong>Production App Database</strong></p><ul><li>1 GB RAM</li><li>50% vCPU</li><li>3 GB NVMe SSD Storage</li><li>2 Databases &amp; Automated Backups</li></ul><p>Ideal for production web backends, LuckPerms networks, and SaaS MVPs.</p>',
    ],
    [
        'cat' => 'database-hosting', 'slug' => 'apex-db', 'name' => 'Apex DB ★',
        'm' => 79, 'q' => 220, 'mem' => 2048, 'cpu' => 85, 'disk' => 6144, 'db' => 3, 'bak' => 2,
        'nest' => \$dbNest, 'egg' => \$dbEgg, 'tag' => 'Database', 'soft' => 'Database Engine (Database Hosting)',
        'desc' => '<p><strong>Popular Choice · Growing Workloads</strong></p><ul><li>2 GB RAM</li><li>85% vCPU</li><li>6 GB NVMe SSD Storage</li><li>Low-Latency Local Peering &amp; Daily Backups</li></ul><p>Fast query execution for multi-server Minecraft networks and busy APIs.</p>',
    ],
    [
        'cat' => 'database-hosting', 'slug' => 'vortex-db', 'name' => 'Vortex DB',
        'm' => 160, 'q' => 448, 'mem' => 4096, 'cpu' => 125, 'disk' => 12288, 'db' => 5, 'bak' => 3,
        'nest' => \$dbNest, 'egg' => \$dbEgg, 'tag' => 'Database', 'soft' => 'Database Engine (Database Hosting)',
        'desc' => '<p><strong>Business-Critical Database Tier</strong></p><ul><li>4 GB RAM</li><li>125% vCPU</li><li>12 GB NVMe SSD Storage</li><li>5 Databases &amp; 3 Snapshots</li></ul><p>High IOPS NVMe arrays built for analytics, heavy caching, and high concurrency.</p>',
    ],
    [
        'cat' => 'database-hosting', 'slug' => 'kronos-db', 'name' => 'Kronos DB',
        'm' => 319, 'q' => 890, 'mem' => 8192, 'cpu' => 175, 'disk' => 24576, 'db' => 8, 'bak' => 4,
        'nest' => \$dbNest, 'egg' => \$dbEgg, 'tag' => 'Database', 'soft' => 'Database Engine (Database Hosting)',
        'desc' => '<p><strong>High-Throughput Database Node</strong></p><ul><li>8 GB RAM</li><li>175% vCPU</li><li>24 GB NVMe SSD Storage</li><li>8 Databases &amp; 4 Automated Backups</li></ul><p>Optimized memory buffering for large datasets and low-latency reads.</p>',
    ],
    [
        'cat' => 'database-hosting', 'slug' => 'omega-db', 'name' => 'Omega DB',
        'm' => 639, 'q' => 1785, 'mem' => 16384, 'cpu' => 250, 'disk' => 49152, 'db' => 12, 'bak' => 6,
        'nest' => \$dbNest, 'egg' => \$dbEgg, 'tag' => 'Database', 'soft' => 'Database Engine (Database Hosting)',
        'desc' => '<p><strong>Enterprise Managed Database</strong></p><ul><li>16 GB RAM</li><li>250% vCPU</li><li>48 GB NVMe SSD Storage</li><li>12 Databases &amp; 6 Automated Backups</li></ul><p>Maximum reliability and speed for large-scale production infrastructure.</p>',
    ],
];

foreach (\$plansCatalog as \$p) {
    \$cat = Category::where('slug', \$p['cat'])->first();
    if (!\$cat) continue;

    \$tierSlug = explode('-', \$p['slug'])[0];
    \$bannerImg = match (\$tierSlug) {
        'pico', 'volt' => 'products/tier-volt.jpg',
        'ember' => 'products/tier-ember.jpg',
        'apex' => 'products/tier-apex.jpg',
        'vortex' => 'products/tier-vortex.jpg',
        'kronos' => 'products/tier-kronos.jpg',
        'omega' => 'products/tier-omega.jpg',
        default => 'products/tier-volt.jpg',
    };

    \$product = Product::updateOrCreate(
        ['slug' => \$p['slug']],
        [
            'name' => \$p['name'],
            'description' => \$p['desc'],
            'image' => \$bannerImg,
            'category_id' => \$cat->id,
            'allow_quantity' => 'separated',
            'hidden' => false,
            'server_id' => \$pteroServerId,
        ]
    );

    // Monthly & Quarterly INR Plans
    \$planM = \$product->plans()->updateOrCreate(
        ['billing_period' => 1, 'billing_unit' => 'month'],
        ['name' => 'Monthly', 'type' => 'recurring', 'sort' => 1]
    );
    \$planM->prices()->updateOrCreate(['currency_code' => 'INR'], ['price' => \$p['m'], 'setup_fee' => 0]);

    \$planQ = \$product->plans()->updateOrCreate(
        ['billing_period' => 3, 'billing_unit' => 'month'],
        ['name' => 'Quarterly (3 Mo)', 'type' => 'recurring', 'sort' => 2]
    );
    \$planQ->prices()->updateOrCreate(['currency_code' => 'INR'], ['price' => \$p['q'], 'setup_fee' => 0]);

    // Pre-populate Pterodactyl Server extension settings
    \$pteroSettings = [
        ['key' => 'memory', 'value' => (string) \$p['mem'], 'type' => 'integer'],
        ['key' => 'swap', 'value' => '0', 'type' => 'integer'],
        ['key' => 'disk', 'value' => (string) \$p['disk'], 'type' => 'integer'],
        ['key' => 'io', 'value' => '500', 'type' => 'integer'],
        ['key' => 'cpu', 'value' => (string) \$p['cpu'], 'type' => 'integer'],
        ['key' => 'databases', 'value' => (string) \$p['db'], 'type' => 'integer'],
        ['key' => 'backups', 'value' => (string) \$p['bak'], 'type' => 'integer'],
        ['key' => 'additional_allocations', 'value' => '0', 'type' => 'integer'],
        ['key' => 'nest_id', 'value' => \$p['nest'], 'type' => 'string'],
        ['key' => 'egg_id', 'value' => \$p['egg'], 'type' => 'string'],
        ['key' => 'location_ids', 'value' => (\$p['cat'] === 'minecraft-hosting' ? \$inLocIds : \$usLocIds), 'type' => 'array'],
        ['key' => 'start_on_completion', 'value' => true, 'type' => 'boolean'],
        ['key' => 'oom_killer', 'value' => false, 'type' => 'boolean'],
        ['key' => 'skip_scripts', 'value' => false, 'type' => 'boolean'],
    ];
    foreach (\$pteroSettings as \$st) {
        \$product->settings()->updateOrCreate(
            ['key' => \$st['key']],
            ['value' => \$st['value'], 'type' => \$st['type'], 'encrypted' => false]
        );
    }

    // Attach Egg selector + Backup addon + Shared Location / Server Name / Additional Ports
    \$catSpecificIds = ConfigOption::whereNull('parent_id')
        ->whereIn('name', [\$p['soft'], 'Cloud Backup Slots — ' . \$p['tag'], 'Automated Cloud Backup — ' . \$p['tag']])
        ->pluck('id')->toArray();

    foreach (ConfigOption::whereIn('id', array_unique(array_merge(\$catSpecificIds, \$sharedOptIds)))->get() as \$attachOpt) {
        \$attachOpt->products()->syncWithoutDetaching([\$product->id]);
    }
}

// Ensure Custom Build products also have default Pterodactyl fallback settings & region lock
foreach ([
    'custom-build-minecraft-java' => ['nest' => \$mcNest, 'egg' => \$mcEgg, 'mem' => 2048, 'cpu' => 100, 'disk' => 10240, 'db' => 2, 'bak' => 1, 'locs' => \$inLocIds],
    'custom-build-discord-bot' => ['nest' => \$botNest, 'egg' => \$botEgg, 'mem' => 512, 'cpu' => 50, 'disk' => 5120, 'db' => 1, 'bak' => 1, 'locs' => \$usLocIds],
    'custom-build-database-host' => ['nest' => \$dbNest, 'egg' => \$dbEgg, 'mem' => 1024, 'cpu' => 100, 'disk' => 10240, 'db' => 2, 'bak' => 1, 'locs' => \$usLocIds],
] as \$cbSlug => \$cb) {
    \$cbProd = Product::where('slug', \$cbSlug)->first();
    if (!\$cbProd) continue;
    foreach ([
        ['key' => 'memory', 'value' => (string) \$cb['mem'], 'type' => 'integer'],
        ['key' => 'swap', 'value' => '0', 'type' => 'integer'],
        ['key' => 'disk', 'value' => (string) \$cb['disk'], 'type' => 'integer'],
        ['key' => 'io', 'value' => '500', 'type' => 'integer'],
        ['key' => 'cpu', 'value' => (string) \$cb['cpu'], 'type' => 'integer'],
        ['key' => 'databases', 'value' => (string) \$cb['db'], 'type' => 'integer'],
        ['key' => 'backups', 'value' => (string) \$cb['bak'], 'type' => 'integer'],
        ['key' => 'additional_allocations', 'value' => '0', 'type' => 'integer'],
        ['key' => 'nest_id', 'value' => \$cb['nest'], 'type' => 'string'],
        ['key' => 'egg_id', 'value' => \$cb['egg'], 'type' => 'string'],
        ['key' => 'location_ids', 'value' => \$cb['locs'], 'type' => 'array'],
        ['key' => 'start_on_completion', 'value' => true, 'type' => 'boolean'],
        ['key' => 'oom_killer', 'value' => false, 'type' => 'boolean'],
        ['key' => 'skip_scripts', 'value' => false, 'type' => 'boolean'],
    ] as \$st) {
        \$cbProd->settings()->updateOrCreate(
            ['key' => \$st['key']],
            ['value' => \$st['value'], 'type' => \$st['type'], 'encrypted' => false]
        );
    }
}

echo 'SEEDED_19_PLANS_OK';
")

(cd "${PAY_DIR}" && "${PHP_BIN}" artisan cache:clear && "${PHP_BIN}" artisan view:clear)

echo ""
echo "[DONE] 19 Cosmic Tier Plans + Custom Builds + Extra Server Port & Backup addons ready!"
