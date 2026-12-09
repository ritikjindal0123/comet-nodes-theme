#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Comet Nodes — Seed Custom Build Products (With Separate Per-Category Pricing)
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

echo "==> Seeding Custom Build products with separate Minecraft / Discord Bot / Database pricing ..."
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
        'tag' => 'Minecraft',
        'cat_slug' => 'minecraft-hosting',
        'slug' => 'custom-build-minecraft-java',
        'name' => 'Custom Build Minecraft Java',
        'image' => 'categories/minecraft-hosting.jpg',
        'description' => '<p><strong>Custom Build Minecraft Java (NVMe Tier)</strong></p><ul><li>High-Frequency Ryzen &amp; EPYC Compute Cores</li><li>Enterprise Gen4 NVMe SSD Storage &amp; Low-Latency Routing</li><li>One-click Paper / Purpur / Fabric / Vanilla Installer</li><li>Customize RAM, vCPU, Storage &amp; Software in real time below</li></ul>',
        'base_m' => 44,
        'base_q' => 125,
        'software_label' => 'Server Type',
        'software_opts' => \$toOpts(\$mcEggs, [
            ['name' => 'Paper (Recommended)', 'env' => '1', 'm' => 0, 'q' => 0],
            ['name' => 'Vanilla', 'env' => '2', 'm' => 0, 'q' => 0],
            ['name' => 'Purpur', 'env' => '3', 'm' => 0, 'q' => 0],
            ['name' => 'Fabric', 'env' => '4', 'm' => 0, 'q' => 0],
        ]),
        'ram' => [
            ['name' => '2 GB', 'env' => '2048', 'm' => 0, 'q' => 0],
            ['name' => '4 GB', 'env' => '4096', 'm' => 35, 'q' => 98],
            ['name' => '8 GB', 'env' => '8192', 'm' => 95, 'q' => 265],
            ['name' => '16 GB', 'env' => '16384', 'm' => 220, 'q' => 615],
            ['name' => '32 GB', 'env' => '32768', 'm' => 540, 'q' => 1510],
        ],
        'cpu' => [
            ['name' => '100%', 'env' => '100', 'm' => 0, 'q' => 0],
            ['name' => '200%', 'env' => '200', 'm' => 30, 'q' => 84],
            ['name' => '400%', 'env' => '400', 'm' => 80, 'q' => 224],
            ['name' => '600%', 'env' => '600', 'm' => 160, 'q' => 448],
        ],
        'disk' => [
            ['name' => '10 GB', 'env' => '10240', 'm' => 0, 'q' => 0],
            ['name' => '25 GB', 'env' => '25600', 'm' => 20, 'q' => 56],
            ['name' => '50 GB', 'env' => '51200', 'm' => 55, 'q' => 154],
            ['name' => '100 GB', 'env' => '102400', 'm' => 100, 'q' => 280],
        ],
        'backup_m' => 50,
        'backup_q' => 140,
    ],
    [
        'tag' => 'Discord Bots',
        'cat_slug' => 'discord-bots',
        'slug' => 'custom-build-discord-bot',
        'name' => 'Custom Build Discord Bot',
        'image' => 'categories/discord-bots.jpg',
        'description' => '<p><strong>Custom Build 24/7 Bot Hosting</strong></p><ul><li>Always-online Node.js, Python &amp; Java containers</li><li>Instant Web Console, File Manager &amp; Git Auto-Pull</li><li>Customize RAM, CPU &amp; NVMe Storage with real-time sliders</li></ul>',
        'base_m' => 25,
        'base_q' => 70,
        'software_label' => 'Bot Runtime',
        'software_opts' => \$toOpts(\$botEggs, [
            ['name' => 'Node.js (Discord.js)', 'env' => '15', 'm' => 0, 'q' => 0],
            ['name' => 'Python (discord.py / Pycord)', 'env' => '16', 'm' => 0, 'q' => 0],
        ]),
        'ram' => [
            ['name' => '512 MB', 'env' => '512', 'm' => 0, 'q' => 0],
            ['name' => '1 GB', 'env' => '1024', 'm' => 14, 'q' => 39],
            ['name' => '2 GB', 'env' => '2048', 'm' => 34, 'q' => 95],
            ['name' => '4 GB', 'env' => '4096', 'm' => 79, 'q' => 220],
            ['name' => '8 GB', 'env' => '8192', 'm' => 149, 'q' => 415],
        ],
        'cpu' => [
            ['name' => '50%', 'env' => '50', 'm' => 0, 'q' => 0],
            ['name' => '100%', 'env' => '100', 'm' => 10, 'q' => 28],
            ['name' => '200%', 'env' => '200', 'm' => 20, 'q' => 56],
            ['name' => '400%', 'env' => '400', 'm' => 45, 'q' => 126],
        ],
        'disk' => [
            ['name' => '5 GB', 'env' => '5120', 'm' => 0, 'q' => 0],
            ['name' => '10 GB', 'env' => '10240', 'm' => 8, 'q' => 22],
            ['name' => '25 GB', 'env' => '25600', 'm' => 25, 'q' => 70],
            ['name' => '50 GB', 'env' => '51200', 'm' => 50, 'q' => 140],
        ],
        'backup_m' => 30,
        'backup_q' => 80,
    ],
    [
        'tag' => 'Database',
        'cat_slug' => 'database-hosting',
        'slug' => 'custom-build-database-host',
        'name' => 'Custom Build Database Instance',
        'image' => 'categories/database-hosting.jpg',
        'description' => '<p><strong>Custom Build Managed Database</strong></p><ul><li>Dedicated MySQL, MariaDB, PostgreSQL &amp; Redis Engine</li><li>Private Low-Latency Network + Automated Snapshots</li><li>Scale RAM, CPU &amp; Storage dynamically below</li></ul>',
        'base_m' => 39,
        'base_q' => 109,
        'software_label' => 'Database Engine',
        'software_opts' => \$toOpts(\$dbEggs, [
            ['name' => 'MariaDB / MySQL', 'env' => '17', 'm' => 0, 'q' => 0],
            ['name' => 'PostgreSQL', 'env' => '18', 'm' => 0, 'q' => 0],
            ['name' => 'Redis Cache', 'env' => '19', 'm' => 0, 'q' => 0],
        ]),
        'ram' => [
            ['name' => '1 GB', 'env' => '1024', 'm' => 0, 'q' => 0],
            ['name' => '2 GB', 'env' => '2048', 'm' => 25, 'q' => 70],
            ['name' => '4 GB', 'env' => '4096', 'm' => 75, 'q' => 210],
            ['name' => '8 GB', 'env' => '8192', 'm' => 170, 'q' => 475],
            ['name' => '16 GB', 'env' => '16384', 'm' => 390, 'q' => 1090],
        ],
        'cpu' => [
            ['name' => '100%', 'env' => '100', 'm' => 0, 'q' => 0],
            ['name' => '200%', 'env' => '200', 'm' => 20, 'q' => 56],
            ['name' => '400%', 'env' => '400', 'm' => 55, 'q' => 154],
            ['name' => '600%', 'env' => '600', 'm' => 110, 'q' => 308],
        ],
        'disk' => [
            ['name' => '10 GB', 'env' => '10240', 'm' => 0, 'q' => 0],
            ['name' => '25 GB', 'env' => '25600', 'm' => 25, 'q' => 70],
            ['name' => '50 GB', 'env' => '51200', 'm' => 65, 'q' => 182],
            ['name' => '100 GB', 'env' => '102400', 'm' => 100, 'q' => 280],
        ],
        'backup_m' => 45,
        'backup_q' => 125,
    ],
];

// Detach old shared config options if migrating from v1 seeder
\$oldSharedNames = ['Memory (RAM)', 'CPU Performance', 'SSD Disk Space', 'Automated Cloud Backup'];
foreach (ConfigOption::whereNull('parent_id')->whereIn('name', \$oldSharedNames)->get() as \$oldOpt) {
    \$oldOpt->products()->detach();
    foreach (\$oldOpt->children as \$ch) {
        \$ch->plans()->delete();
        \$ch->delete();
    }
    \$oldOpt->delete();
}

\$locChildren = count(\$pteroLocations) > 0
    ? array_map(fn(\$l) => ['name' => \$l['name'], 'env' => \$l['id'], 'm' => 0, 'q' => 0], \$pteroLocations)
    : [['name' => 'India (Default Node)', 'env' => '1', 'm' => 0, 'q' => 0]];

\$productIds = [];

foreach (\$productsSpec as \$spec) {
    \$cat = Category::where('slug', \$spec['cat_slug'])->first();
    if (!\$cat) continue;

    \$product = Product::updateOrCreate(
        ['slug' => \$spec['slug']],
        [
            'name' => \$spec['name'],
            'description' => \$spec['description'],
            'image' => \$spec['image'],
            'category_id' => \$cat->id,
            'allow_quantity' => 'separated',
            'hidden' => false,
            'server_id' => \$pteroServerId,
        ]
    );
    \$makePlans(\$product, \$spec['base_m'], \$spec['base_q']);
    \$productIds[] = \$product->id;

    // Dedicated RAM, CPU, Disk, Software & Backup per product/category
    \$perProductConfigs = [
        [
            'name' => 'Memory (RAM) — ' . \$spec['tag'],
            'env_variable' => 'memory',
            'type' => 'slider',
            'sort' => 1,
            'upgradable' => true,
            'description' => 'Adjust dedicated RAM allocation',
            'children' => \$spec['ram'],
        ],
        [
            'name' => 'CPU Performance — ' . \$spec['tag'],
            'env_variable' => 'cpu',
            'type' => 'slider',
            'sort' => 2,
            'upgradable' => true,
            'description' => 'Select dedicated vCPU thread allocation',
            'children' => \$spec['cpu'],
        ],
        [
            'name' => 'SSD Disk Space — ' . \$spec['tag'],
            'env_variable' => 'disk',
            'type' => 'slider',
            'sort' => 3,
            'upgradable' => true,
            'description' => 'Enterprise NVMe SSD storage capacity',
            'children' => \$spec['disk'],
        ],
        [
            'name' => \$spec['software_label'] . ' (' . \$cat->name . ')',
            'env_variable' => 'egg_id',
            'type' => 'select',
            'sort' => 4,
            'upgradable' => false,
            'description' => 'Choose your preferred ' . strtolower(\$spec['software_label']),
            'children' => \$spec['software_opts'],
        ],
        [
            'name' => 'Cloud Backup Slots — ' . \$spec['tag'],
            'env_variable' => 'backups',
            'type' => 'checkbox',
            'sort' => 8,
            'upgradable' => false,
            'description' => 'Unlocks 10 backup slots in your Game Panel (supports scheduled auto-backups)',
            'children' => [
                ['name' => 'Enable 10 Backup Slots', 'env' => '10', 'm' => \$spec['backup_m'], 'q' => \$spec['backup_q']],
            ],
        ],
    ];

    foreach (\$perProductConfigs as \$cfg) {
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
        \$opt->products()->syncWithoutDetaching([\$product->id]);
        foreach (\$cfg['children'] as \$cIdx => \$ch) {
            \$c = \$opt->children()->updateOrCreate(
                ['name' => \$ch['name']],
                ['env_variable' => \$ch['env'], 'type' => \$cfg['type'], 'sort' => \$cIdx + 1, 'hidden' => false]
            );
            \$makePlans(\$c, \$ch['m'], \$ch['q']);
        }
    }
}

if (count(\$productIds) === 0) {
    throw new \RuntimeException('No categories found! Run seed-categories.sh first.');
}

// Detach old changeable Server Location option (region is now fixed IN for Minecraft, US for Bots/DB)
foreach (ConfigOption::whereNull('parent_id')->where('name', 'Server Location')->get() as \$oldLocOpt) {
    \$oldLocOpt->products()->detach();
    foreach (\$oldLocOpt->children as \$ch) {
        \$ch->plans()->delete();
        \$ch->delete();
    }
    \$oldLocOpt->delete();
}

// Shared Server Name & Additional Ports fields
foreach ([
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
        'name' => 'Additional Server Ports',
        'env_variable' => 'additional_allocations',
        'type' => 'select',
        'sort' => 7,
        'upgradable' => true,
        'description' => 'Add extra dedicated ports (for Geyser/Bedrock, Votifier, Voicechat, APIs)',
        'children' => [
            ['name' => '0 Extra Ports (Default)', 'env' => '0', 'm' => 0, 'q' => 0],
            ['name' => '+1 Extra Port', 'env' => '1', 'm' => 45, 'q' => 125],
            ['name' => '+2 Extra Ports', 'env' => '2', 'm' => 85, 'q' => 235],
            ['name' => '+3 Extra Ports', 'env' => '3', 'm' => 120, 'q' => 330],
            ['name' => '+5 Extra Ports', 'env' => '5', 'm' => 185, 'q' => 510],
        ],
    ],
] as \$sharedMeta) {
    \$opt = ConfigOption::updateOrCreate(
        ['name' => \$sharedMeta['name'], 'parent_id' => null],
        [
            'description' => \$sharedMeta['description'],
            'env_variable' => \$sharedMeta['env_variable'],
            'type' => \$sharedMeta['type'],
            'sort' => \$sharedMeta['sort'],
            'hidden' => false,
            'upgradable' => \$sharedMeta['upgradable'] ?? false,
        ]
    );
    \$opt->products()->syncWithoutDetaching(\$productIds);
    foreach (\$sharedMeta['children'] as \$cIdx => \$ch) {
        \$c = \$opt->children()->updateOrCreate(
            ['name' => \$ch['name']],
            ['env_variable' => \$ch['env'], 'type' => \$sharedMeta['type'], 'sort' => \$cIdx + 1, 'hidden' => false]
        );
        if (\$c->plans()->count() === 0) {
            \$makePlans(\$c, \$ch['m'] ?? 0, \$ch['q'] ?? 0);
        }
    }
}

echo 'SEEDED_SEPARATE_CUSTOM_BUILDS_OK';
")

(cd "${PAY_DIR}" && "${PHP_BIN}" artisan cache:clear && "${PHP_BIN}" artisan view:clear)

echo ""
echo "[DONE] Separate Custom Build pricing per category (Minecraft, Discord Bots, Database) ready!"
echo "Manage individual RAM/CPU/Disk prices anytime in Admin -> Configuration -> Custom Build Pricing."
