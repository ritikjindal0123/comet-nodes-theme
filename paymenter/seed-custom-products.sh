#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Comet Nodes — Seed Custom Build Products (With Sliders & Addons) in Every Category
# Usage: sudo bash seed-custom-products.sh [/var/www/paymenter]
# ==============================================================================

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

echo "==> Seeding Custom Build products & interactive sliders across categories ..."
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

// Optionally pull real Pterodactyl Locations & Eggs so customer choices map 1:1
\$pteroLocations = [];
\$pteroEggsByNest = [];
if (\$pteroServer) {
    try {
        \$cfg = \$pteroServer->settings()->get()->pluck('value', 'key')->toArray();
        if (!empty(\$cfg['host']) && !empty(\$cfg['api_key'])) {
            \$base = rtrim(\$cfg['host'], '/');
            \$hdrs = ['Authorization' => 'Bearer ' . \$cfg['api_key'], 'Accept' => 'application/json'];
            \$locRes = Http::timeout(6)->withHeaders(\$hdrs)->get(\$base . '/api/application/locations');
            if (\$locRes->successful()) {
                foreach (\$locRes->json('data', []) as \$loc) {
                    \$pteroLocations[] = [
                        'id' => (string) (\$loc['attributes']['id'] ?? ''),
                        'name' => (string) (\$loc['attributes']['long'] ?: (\$loc['attributes']['short'] ?? 'Primary Node')),
                    ];
                }
            }
            \$nestRes = Http::timeout(6)->withHeaders(\$hdrs)->get(\$base . '/api/application/nests');
            if (\$nestRes->successful()) {
                foreach (\$nestRes->json('data', []) as \$nest) {
                    \$nid = \$nest['attributes']['id'] ?? null;
                    \$nname = strtolower((string) (\$nest['attributes']['name'] ?? ''));
                    if (!\$nid) continue;
                    \$eggRes = Http::timeout(6)->withHeaders(\$hdrs)->get(\$base . '/api/application/nests/' . \$nid . '/eggs');
                    if (\$eggRes->successful()) {
                        foreach (\$eggRes->json('data', []) as \$egg) {
                            \$pteroEggsByNest[] = [
                                'nest_id' => (string) \$nid,
                                'nest_name' => \$nname,
                                'id' => (string) (\$egg['attributes']['id'] ?? ''),
                                'name' => (string) (\$egg['attributes']['name'] ?? ''),
                            ];
                        }
                    }
                }
            }
        }
    } catch (\Throwable \$e) {
    }
}

\$makePlans = function (\$priceable, \$monthlyInr, \$quarterlyInr) {
    \$planM = \$priceable->plans()->updateOrCreate(
        ['billing_period' => 1, 'billing_unit' => 'month'],
        ['name' => 'Monthly', 'type' => 'recurring', 'sort' => 1]
    );
    \$planM->prices()->updateOrCreate(
        ['currency_code' => 'INR'],
        ['price' => \$monthlyInr, 'setup_fee' => 0]
    );

    \$planQ = \$priceable->plans()->updateOrCreate(
        ['billing_period' => 3, 'billing_unit' => 'month'],
        ['name' => 'Quarterly (3 Mo)', 'type' => 'recurring', 'sort' => 2]
    );
    \$planQ->prices()->updateOrCreate(
        ['currency_code' => 'INR'],
        ['price' => \$quarterlyInr, 'setup_fee' => 0]
    );
};

// Filter discovered Pterodactyl eggs by category keywords when available
\$mcEggs = array_values(array_filter(\$pteroEggsByNest, fn(\$e) => str_contains(\$e['nest_name'], 'minecraft') || str_contains(strtolower(\$e['name']), 'paper') || str_contains(strtolower(\$e['name']), 'vanilla') || str_contains(strtolower(\$e['name']), 'purpur') || str_contains(strtolower(\$e['name']), 'fabric')));
\$botEggs = array_values(array_filter(\$pteroEggsByNest, fn(\$e) => str_contains(\$e['nest_name'], 'bot') || str_contains(\$e['nest_name'], 'discord') || str_contains(strtolower(\$e['name']), 'node') || str_contains(strtolower(\$e['name']), 'python')));
\$dbEggs = array_values(array_filter(\$pteroEggsByNest, fn(\$e) => str_contains(\$e['nest_name'], 'data') || str_contains(strtolower(\$e['name']), 'maria') || str_contains(strtolower(\$e['name']), 'mysql') || str_contains(strtolower(\$e['name']), 'postgres') || str_contains(strtolower(\$e['name']), 'redis')));

\$toOpts = function (\$discovered, \$fallback) {
    if (count(\$discovered) > 0) {
        return array_map(fn(\$e) => ['name' => \$e['name'], 'env' => \$e['id'], 'm' => 0, 'q' => 0], \$discovered);
    }
    return \$fallback;
};

\$productsSpec = [
    [
        'cat_slug' => 'minecraft-hosting',
        'slug' => 'custom-build-minecraft-java',
        'name' => 'Custom Build Minecraft Java',
        'description' => '<p><strong>Custom Build Minecraft Java (NVMe Tier)</strong></p><ul><li>High-Frequency Ryzen &amp; EPYC Compute Cores</li><li>Enterprise Gen4 NVMe SSD Storage &amp; Low-Latency Routing</li><li>One-click Paper / Purpur / Fabric / Vanilla Installer</li><li>Customize RAM, vCPU, Storage &amp; Software in real time below</li></ul>',
        'base_m' => 60,
        'base_q' => 170,
        'software_label' => 'Server Type',
        'software_opts' => \$toOpts(\$mcEggs, [
            ['name' => 'Paper (Recommended)', 'env' => '1', 'm' => 0, 'q' => 0],
            ['name' => 'Vanilla', 'env' => '2', 'm' => 0, 'q' => 0],
            ['name' => 'Purpur', 'env' => '3', 'm' => 0, 'q' => 0],
            ['name' => 'Fabric', 'env' => '4', 'm' => 0, 'q' => 0],
        ]),
    ],
    [
        'cat_slug' => 'discord-bots',
        'slug' => 'custom-build-discord-bot',
        'name' => 'Custom Build Discord Bot',
        'description' => '<p><strong>Custom Build 24/7 Bot Hosting</strong></p><ul><li>Always-online Node.js, Python &amp; Java containers</li><li>Instant Web Console, File Manager &amp; Git Auto-Pull</li><li>Customize RAM, CPU &amp; NVMe Storage with real-time sliders</li></ul>',
        'base_m' => 39,
        'base_q' => 110,
        'software_label' => 'Bot Runtime',
        'software_opts' => \$toOpts(\$botEggs, [
            ['name' => 'Node.js (Discord.js)', 'env' => '15', 'm' => 0, 'q' => 0],
            ['name' => 'Python (discord.py / Pycord)', 'env' => '16', 'm' => 0, 'q' => 0],
        ]),
    ],
    [
        'cat_slug' => 'database-hosting',
        'slug' => 'custom-build-database-host',
        'name' => 'Custom Build Database Instance',
        'description' => '<p><strong>Custom Build Managed Database</strong></p><ul><li>Dedicated MySQL, MariaDB, PostgreSQL &amp; Redis Engine</li><li>Private Low-Latency Network + Automated Snapshots</li><li>Scale RAM, CPU &amp; Storage dynamically below</li></ul>',
        'base_m' => 49,
        'base_q' => 139,
        'software_label' => 'Database Engine',
        'software_opts' => \$toOpts(\$dbEggs, [
            ['name' => 'MariaDB / MySQL', 'env' => '17', 'm' => 0, 'q' => 0],
            ['name' => 'PostgreSQL', 'env' => '18', 'm' => 0, 'q' => 0],
            ['name' => 'Redis Cache', 'env' => '19', 'm' => 0, 'q' => 0],
        ]),
    ],
];

\$productIds = [];

foreach (\$productsSpec as \$spec) {
    \$cat = Category::where('slug', \$spec['cat_slug'])->first();
    if (!\$cat) continue;

    \$product = Product::updateOrCreate(
        ['slug' => \$spec['slug']],
        [
            'name' => \$spec['name'],
            'description' => \$spec['description'],
            'category_id' => \$cat->id,
            'allow_quantity' => 'separated',
            'hidden' => false,
            'server_id' => \$pteroServerId,
        ]
    );
    \$makePlans(\$product, \$spec['base_m'], \$spec['base_q']);
    \$productIds[] = \$product->id;

    // Customer-selectable Server Software / Egg dropdown
    \$softOpt = ConfigOption::updateOrCreate(
        ['name' => \$spec['software_label'] . ' (' . \$cat->name . ')', 'parent_id' => null],
        [
            'description' => 'Choose your preferred ' . strtolower(\$spec['software_label']),
            'env_variable' => 'egg_id',
            'type' => 'select',
            'sort' => 4,
            'hidden' => false,
            'upgradable' => false,
        ]
    );
    \$softOpt->products()->syncWithoutDetaching([\$product->id]);
    foreach (\$spec['software_opts'] as \$sIdx => \$so) {
        \$c = \$softOpt->children()->updateOrCreate(
            ['name' => \$so['name']],
            ['env_variable' => \$so['env'], 'type' => 'select', 'sort' => \$sIdx + 1, 'hidden' => false]
        );
        \$makePlans(\$c, \$so['m'], \$so['q']);
    }
}

if (count(\$productIds) === 0) {
    throw new \RuntimeException('No categories found! Run seed-categories.sh first.');
}

// Location options (auto-synced from Pterodactyl or fallback)
\$locChildren = count(\$pteroLocations) > 0
    ? array_map(fn(\$l) => ['name' => \$l['name'], 'env' => \$l['id'], 'm' => 0, 'q' => 0], \$pteroLocations)
    : [['name' => 'India (Default Node)', 'env' => '1', 'm' => 0, 'q' => 0]];

\$sharedConfigs = [
    [
        'name' => 'Memory (RAM)',
        'env_variable' => 'memory',
        'type' => 'slider',
        'sort' => 1,
        'upgradable' => true,
        'description' => 'Adjust dedicated DDR4/DDR5 RAM allocation',
        'children' => [
            ['name' => '2 GB', 'env' => '2048', 'm' => 0, 'q' => 0],
            ['name' => '4 GB', 'env' => '4096', 'm' => 50, 'q' => 140],
            ['name' => '8 GB', 'env' => '8192', 'm' => 140, 'q' => 390],
            ['name' => '16 GB', 'env' => '16384', 'm' => 300, 'q' => 840],
            ['name' => '32 GB', 'env' => '32768', 'm' => 620, 'q' => 1740],
        ],
    ],
    [
        'name' => 'CPU Performance',
        'env_variable' => 'cpu',
        'type' => 'slider',
        'sort' => 2,
        'upgradable' => true,
        'description' => 'Select dedicated vCPU thread allocation',
        'children' => [
            ['name' => '100%', 'env' => '100', 'm' => 0, 'q' => 0],
            ['name' => '200%', 'env' => '200', 'm' => 40, 'q' => 110],
            ['name' => '400%', 'env' => '400', 'm' => 110, 'q' => 300],
            ['name' => '600%', 'env' => '600', 'm' => 190, 'q' => 520],
        ],
    ],
    [
        'name' => 'SSD Disk Space',
        'env_variable' => 'disk',
        'type' => 'slider',
        'sort' => 3,
        'upgradable' => true,
        'description' => 'Enterprise NVMe SSD storage capacity',
        'children' => [
            ['name' => '10 GB', 'env' => '10240', 'm' => 0, 'q' => 0],
            ['name' => '25 GB', 'env' => '25600', 'm' => 35, 'q' => 95],
            ['name' => '50 GB', 'env' => '51200', 'm' => 80, 'q' => 220],
            ['name' => '100 GB', 'env' => '102400', 'm' => 160, 'q' => 440],
        ],
    ],
    [
        'name' => 'Server Location',
        'env_variable' => 'location',
        'type' => 'select',
        'sort' => 5,
        'upgradable' => false,
        'description' => 'Choose your preferred deployment node location',
        'children' => \$locChildren,
    ],
    [
        'name' => 'Server Name',
        'env_variable' => 'servername',
        'type' => 'text',
        'sort' => 6,
        'upgradable' => false,
        'description' => 'Display name for your server on the control panel',
        'children' => [],
    ],
    [
        'name' => 'Automated Cloud Backup',
        'env_variable' => 'backups',
        'type' => 'checkbox',
        'sort' => 7,
        'upgradable' => false,
        'description' => 'Includes 3 automated off-site backup slots',
        'children' => [
            ['name' => 'Enable Cloud Backups (3 Slots)', 'env' => '3', 'm' => 50, 'q' => 140],
        ],
    ],
];

foreach (\$sharedConfigs as \$cfg) {
    \$opt = ConfigOption::updateOrCreate(
        ['name' => \$cfg['name'], 'parent_id' => null],
        [
            'description' => \$cfg['description'],
            'env_variable' => \$cfg['env_variable'],
            'type' => \$cfg['type'],
            'sort' => \$cfg['sort'],
            'hidden' => false,
            'upgradable' => \$cfg['upgradable'],
        ]
    );
    \$opt->products()->syncWithoutDetaching(\$productIds);
    foreach (\$cfg['children'] as \$cIdx => \$ch) {
        \$c = \$opt->children()->updateOrCreate(
            ['name' => \$ch['name']],
            ['env_variable' => \$ch['env'], 'type' => \$cfg['type'], 'sort' => \$cIdx + 1, 'hidden' => false]
        );
        \$makePlans(\$c, \$ch['m'], \$ch['q']);
    }
}

echo 'SEEDED_CUSTOM_PRODUCTS_OK (synced ' . count(\$pteroEggsByNest) . ' Pterodactyl eggs, ' . count(\$pteroLocations) . ' locations)';
")

(cd "${PAY_DIR}" && "${PHP_BIN}" artisan cache:clear && "${PHP_BIN}" artisan view:clear)

echo ""
echo "[DONE] Custom Build products with RAM/CPU/Disk sliders, Software selector, Location & Backups addon ready!"
echo "Open Admin -> Products -> Server tab on each Custom Build product once to select default Nest/Node settings."
