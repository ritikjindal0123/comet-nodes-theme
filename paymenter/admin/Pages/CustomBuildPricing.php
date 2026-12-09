<?php

namespace App\Admin\Pages;

use App\Models\ConfigOption;
use App\Models\Plan;
use App\Models\Product;
use App\Models\User;
use Filament\Actions\Action;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Concerns\InteractsWithForms;
use Filament\Forms\Contracts\HasForms;
use Filament\Notifications\Notification;
use Filament\Pages\Page;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Components\Grid;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Tabs;
use Filament\Schemas\Components\Tabs\Tab;
use Filament\Schemas\Schema;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Gate;

class CustomBuildPricing extends Page implements HasForms
{
    use InteractsWithForms;

    protected static string|\UnitEnum|null $navigationGroup = 'Configuration';

    protected static ?string $title = 'Custom Build Pricing';

    protected static ?string $navigationLabel = 'Custom Build Pricing';

    protected static string|\BackedEnum|null $navigationIcon = 'ri-price-tag-3-line';

    protected static string|\BackedEnum|null $activeNavigationIcon = 'ri-price-tag-3-fill';

    protected static ?int $navigationSort = 20;

    protected string $view = 'admin.pages.custom-build-pricing';

    public ?array $data = [];

    protected array $categoryDefs = [
        'minecraft' => [
            'label' => 'Minecraft Hosting',
            'slug' => 'custom-build-minecraft-java',
        ],
        'discord' => [
            'label' => 'Discord Bots',
            'slug' => 'custom-build-discord-bot',
        ],
        'database' => [
            'label' => 'Database Hosting',
            'slug' => 'custom-build-database-host',
        ],
    ];

    public function mount(): void
    {
        $state = [];

        foreach ($this->categoryDefs as $catKey => $def) {
            $product = Product::where('slug', $def['slug'])->with(['plans.prices', 'configOptions.children.plans.prices'])->first();
            if (!$product) {
                continue;
            }

            foreach ($product->plans as $plan) {
                $inr = $plan->prices->where('currency_code', 'INR')->first();
                $state["plan_{$plan->id}"] = $inr ? (float) $inr->price : 0;
            }

            // Default quick rate calculator helpers (monthly per unit)
            $state["rate_{$catKey}_ram"] = match ($catKey) {
                'minecraft' => 25,
                'discord' => 25,
                'database' => 25,
            };
            $state["rate_{$catKey}_cpu"] = match ($catKey) {
                'minecraft' => 38,
                'discord' => 35,
                'database' => 35,
            };
            $state["rate_{$catKey}_disk"] = match ($catKey) {
                'minecraft' => 18,
                'discord' => 16,
                'database' => 16,
            };
            $state["rate_{$catKey}_qdisc"] = 8;

            foreach ($product->configOptions as $opt) {
                if (!in_array($opt->env_variable, ['memory', 'cpu', 'disk', 'backups', 'additional_allocations', 'databases'], true)) {
                    continue;
                }
                foreach ($opt->children as $child) {
                    foreach ($child->plans as $plan) {
                        $inr = $plan->prices->where('currency_code', 'INR')->first();
                        $state["plan_{$plan->id}"] = $inr ? (float) $inr->price : 0;
                    }
                }
            }
        }

        $this->form->fill($state);
    }

    public function form(Schema $schema): Schema
    {
        $tabs = [];

        foreach ($this->categoryDefs as $catKey => $def) {
            $product = Product::where('slug', $def['slug'])
                ->with(['plans.prices', 'configOptions.children.plans.prices'])
                ->first();

            if (!$product) {
                $tabs[] = Tab::make($def['label'])->schema([
                    Section::make($def['label'] . ' not seeded yet')
                        ->description("Run paymenter/seed-custom-products.sh or create product slug '{$def['slug']}'.")
                        ->schema([]),
                ]);
                continue;
            }

            $baseInputs = [];
            foreach ($product->plans as $plan) {
                $baseInputs[] = TextInput::make("plan_{$plan->id}")
                    ->label("Base Plan — {$plan->name} (₹)")
                    ->numeric()
                    ->minValue(0)
                    ->prefix('₹')
                    ->required();
            }

            $rateSection = Section::make('Quick Rate Calculator (' . $def['label'] . ')')
                ->description('Optionally calculate all RAM / CPU / Disk slider prices from per-unit INR rates (lowest step stays ₹0 base; extra steps scale automatically).')
                ->schema([
                    Grid::make(4)->schema([
                        TextInput::make("rate_{$catKey}_ram")->label('Per 1 GB RAM (₹/mo)')->numeric()->minValue(0)->prefix('₹'),
                        TextInput::make("rate_{$catKey}_cpu")->label('Per 100% CPU (₹/mo)')->numeric()->minValue(0)->prefix('₹'),
                        TextInput::make("rate_{$catKey}_disk")->label('Per 10 GB Disk (₹/mo)')->numeric()->minValue(0)->prefix('₹'),
                        TextInput::make("rate_{$catKey}_qdisc")->label('Quarterly Discount (%)')->numeric()->minValue(0)->maxValue(80)->suffix('%'),
                    ]),
                    Actions::make([
                        Action::make("apply_{$catKey}_rates")
                            ->label("Apply Rates to {$def['label']} Sliders")
                            ->color('gray')
                            ->action(fn () => $this->applyRatesForCategory($catKey)),
                    ]),
                ]);

            $sections = [
                Section::make('Base Product Pricing')
                    ->description('Charged alongside selected RAM, CPU & Disk increments.')
                    ->schema([Grid::make(2)->schema($baseInputs)]),
                $rateSection,
            ];

            foreach ($product->configOptions->sortBy('sort') as $opt) {
                if (!in_array($opt->env_variable, ['memory', 'cpu', 'disk', 'backups', 'additional_allocations', 'databases'], true)) {
                    continue;
                }

                $rows = [];
                foreach ($opt->children->sortBy('sort') as $child) {
                    $stepInputs = [];
                    foreach ($child->plans->sortBy('sort') as $plan) {
                        $stepInputs[] = TextInput::make("plan_{$plan->id}")
                            ->label("{$child->name} — {$plan->name}")
                            ->numeric()
                            ->minValue(0)
                            ->prefix('₹')
                            ->required();
                    }
                    if (count($stepInputs) > 0) {
                        $rows[] = Grid::make(max(1, count($stepInputs)))->schema($stepInputs);
                    }
                }

                $sections[] = Section::make($opt->name)
                    ->description('Set monthly / quarterly incremental price in INR for each option step.')
                    ->schema($rows);
            }

            $tabs[] = Tab::make($def['label'])->schema($sections);
        }

        return $schema
            ->components([
                Form::make([
                    Tabs::make('CustomBuildTabs')
                        ->tabs($tabs)
                        ->persistTabInQueryString(),
                ])
                    ->livewireSubmitHandler('save')
                    ->footer([
                        Actions::make([
                            Action::make('save')
                                ->label('Save All Custom Build Prices')
                                ->submit('save')
                                ->keyBindings(['mod+s']),
                        ]),
                    ]),
            ])
            ->statePath('data');
    }

    public function applyRatesForCategory(string $catKey): void
    {
        if (!isset($this->categoryDefs[$catKey])) {
            return;
        }

        $product = Product::where('slug', $this->categoryDefs[$catKey]['slug'])
            ->with(['configOptions.children.plans'])
            ->first();

        if (!$product) {
            return;
        }

        $state = $this->form->getState();
        $ramRate = (float) ($state["rate_{$catKey}_ram"] ?? 25);
        $cpuRate = (float) ($state["rate_{$catKey}_cpu"] ?? 35);
        $diskRate = (float) ($state["rate_{$catKey}_disk"] ?? 18);
        $qDisc = max(0, min(80, (float) ($state["rate_{$catKey}_qdisc"] ?? 8))) / 100.0;

        foreach ($product->configOptions as $opt) {
            if (!in_array($opt->env_variable, ['memory', 'cpu', 'disk'], true)) {
                continue;
            }
            $children = $opt->children->sortBy('sort')->values();
            if ($children->isEmpty()) {
                continue;
            }

            $baseUnits = $this->parseUnits($opt->env_variable, (string) $children->first()->env_variable);

            foreach ($children as $idx => $child) {
                $units = $this->parseUnits($opt->env_variable, (string) $child->env_variable);
                $deltaUnits = max(0.0, $units - $baseUnits);

                $monthly = match ($opt->env_variable) {
                    'memory' => round($deltaUnits * $ramRate),
                    'cpu' => round($deltaUnits * $cpuRate),
                    'disk' => round($deltaUnits * $diskRate),
                    default => 0,
                };
                if ($idx === 0) {
                    $monthly = 0;
                }
                $quarterly = $monthly > 0 ? round($monthly * 3 * (1 - $qDisc)) : 0;

                foreach ($child->plans as $plan) {
                    if ($plan->billing_unit === 'month' && (int) $plan->billing_period === 1) {
                        $state["plan_{$plan->id}"] = $monthly;
                    } elseif ($plan->billing_unit === 'month' && (int) $plan->billing_period === 3) {
                        $state["plan_{$plan->id}"] = $quarterly;
                    }
                }
            }
        }

        $this->form->fill($state);

        Notification::make()
            ->title("Calculated {$this->categoryDefs[$catKey]['label']} slider prices! Click 'Save All Custom Build Prices' to apply.")
            ->info()
            ->send();
    }

    private function parseUnits(string $envVar, string $rawVal): float
    {
        $n = (float) preg_replace('/[^0-9.]/', '', $rawVal);

        return match ($envVar) {
            'memory' => $n / 1024.0,   // MiB -> GB
            'cpu' => $n / 100.0,       // % -> 100% cores
            'disk' => $n / 10240.0,    // MiB -> 10 GB blocks
            default => $n,
        };
    }

    public function save(): void
    {
        Gate::authorize('has-permission', 'admin.settings.update');

        $state = $this->form->getState();

        foreach ($state as $key => $val) {
            if (!str_starts_with($key, 'plan_')) {
                continue;
            }
            $planId = (int) substr($key, 5);
            if ($planId <= 0) {
                continue;
            }
            $plan = Plan::find($planId);
            if (!$plan) {
                continue;
            }
            $plan->prices()->updateOrCreate(
                ['currency_code' => 'INR'],
                ['price' => max(0, (float) $val), 'setup_fee' => 0]
            );
        }

        Cache::flush();

        Notification::make()
            ->title('Custom Build prices saved successfully!')
            ->success()
            ->send();
    }

    public static function canAccess(): bool
    {
        /** @var User|null $user */
        $user = auth()->user();

        return $user && ($user->hasPermission('admin.settings.view') || $user->role_id !== null);
    }
}
