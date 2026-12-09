@php
    $plans = $product->availablePlans();
    $primaryOptions = $product->configOptions->filter(fn ($opt) => $opt->type !== 'checkbox');
    $addonOptions = $product->configOptions->filter(fn ($opt) => $opt->type === 'checkbox');
    $extConfigs = $this->getCheckoutConfig();
@endphp

<div class="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
    <div class="mb-4">
        <a href="{{ route('category.show', ['category' => $category->slug]) }}" wire:navigate
           class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-sky-300 transition">
            <x-ri-arrow-left-line class="size-4" />
            <span>Back to {{ $category->name }}</span>
        </a>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div class="lg:col-span-2 flex flex-col gap-5">
            {{-- Card 1: Product Header --}}
            <div class="cm-card p-6">
                <div class="flex items-center gap-4">
                    @if ($product->image)
                        <img src="{{ Storage::url($product->image) }}" alt="{{ $product->name }}"
                             class="w-16 h-16 rounded-2xl object-cover border border-[#1e222b] shrink-0" />
                    @endif
                    <div class="min-w-0 flex-1">
                        <div class="cm-pill-eyebrow mb-2.5">
                            <span class="cm-dot-pulse"></span>
                            <span>{{ strtoupper($category->name) }}</span>
                        </div>
                        <h1 class="text-2xl sm:text-3xl font-bold text-white tracking-tight leading-snug">
                            {{ $product->name }}
                        </h1>
                    </div>
                </div>
            </div>

            {{-- Card 2: Specifications --}}
            @if(trim((string) $product->description) !== '')
            <div class="cm-card p-6">
                <h2 class="text-lg sm:text-xl font-bold text-white mb-3.5">Specifications</h2>
                <article class="prose dark:prose-invert prose-sm max-w-none text-slate-300 leading-relaxed">
                    {!! $product->description !!}
                </article>
            </div>
            @endif

            {{-- Card 3: Configuration (Billing Cycle, Sliders, Selectors, Optional Addons) --}}
            <div class="cm-card p-6 space-y-6">
                <div class="flex items-center gap-3 pb-3 border-b border-[#1e222b]">
                    <div class="cm-sec-ico shrink-0">
                        <x-ri-settings-3-line class="size-5 text-sky-300" />
                    </div>
                    <div>
                        <h2 class="text-lg sm:text-xl font-bold text-white leading-none">Configuration</h2>
                        <p class="text-xs text-slate-400 mt-1">Customize your billing cycle, resources, and deployment options.</p>
                    </div>
                </div>

                {{-- Billing Cycle Cards --}}
                @if ($plans->count() > 0)
                <div class="space-y-2.5">
                    <div class="cm-field-label">Billing Cycle</div>
                    <div class="flex flex-col gap-2.5">
                        @foreach ($plans as $availablePlan)
                            @php
                                $isSelectedPlan = ((int) $plan_id === (int) $availablePlan->id);
                                $planPrice = $availablePlan->price();
                                $cycleCaption = $availablePlan->type === 'recurring'
                                    ? ('Renews every ' . $availablePlan->billing_period . ' ' . trans_choice(__('services.billing_cycles.' . $availablePlan->billing_unit), $availablePlan->billing_period))
                                    : ($availablePlan->type === 'free' ? 'Free tier' : 'One-time payment');
                            @endphp
                            <button type="button"
                                wire:click="$set('plan_id', {{ $availablePlan->id }})"
                                class="cm-cycle-card {{ $isSelectedPlan ? 'is-active' : '' }}">
                                <div class="text-left min-w-0 pr-3">
                                    <div class="text-sm font-bold text-white">{{ $availablePlan->name }}</div>
                                    <div class="text-xs text-slate-400 mt-0.5">{{ $cycleCaption }}</div>
                                </div>
                                <div class="flex items-center gap-3 shrink-0">
                                    <div class="text-right">
                                        <div class="text-sm font-bold {{ $isSelectedPlan ? 'text-sky-300' : 'text-slate-200' }}">
                                            {{ $planPrice->formatted->price }}
                                        </div>
                                        @if ($planPrice->has_setup_fee)
                                            <div class="text-[11px] text-slate-400">+ {{ $planPrice->formatted->setup_fee }} setup</div>
                                        @endif
                                    </div>
                                    <span class="cm-cycle-check {{ $isSelectedPlan ? 'is-active' : '' }}" aria-hidden="true">
                                        @if($isSelectedPlan)
                                            <x-ri-check-line class="size-3.5" />
                                        @endif
                                    </span>
                                </div>
                            </button>
                        @endforeach
                    </div>
                </div>
                @endif

                {{-- Primary Configurable Options (Sliders, Dropdowns, Radios, Text) --}}
                @foreach ($primaryOptions as $configOption)
                    @php
                        $showPriceTag = $configOption->children->filter(function ($value) use ($plan) {
                            $p = $value->price(billing_period: $plan->billing_period, billing_unit: $plan->billing_unit);
                            return !$p->is_free && ((float) $p->price > 0 || (float) $p->setup_fee > 0);
                        })->count() > 0;
                    @endphp
                    <div wire:key="cfg-opt-{{ $configOption->id }}-{{ $plan->id }}">
                        <x-form.configoption :config="$configOption" :name="'configOptions.' . $configOption->id" :showPriceTag="$showPriceTag" :plan="$plan">
                            @if ($configOption->type == 'select')
                                @foreach ($configOption->children as $configOptionValue)
                                    @php
                                        $valPrice = $configOptionValue->price(billing_period: $plan->billing_period, billing_unit: $plan->billing_unit);
                                        $hasExtraPrice = $showPriceTag && $valPrice->available && !$valPrice->is_free && (float) $valPrice->price > 0;
                                    @endphp
                                    <option value="{{ $configOptionValue->id }}">
                                        {{ $configOptionValue->name }}{{ $hasExtraPrice ? ' (+' . $valPrice . ')' : '' }}
                                    </option>
                                @endforeach
                            @elseif($configOption->type == 'radio')
                                @foreach ($configOption->children as $configOptionValue)
                                    @php
                                        $isRadioActive = ((string) ($configOptions[$configOption->id] ?? '') === (string) $configOptionValue->id);
                                        $valPrice = $configOptionValue->price(billing_period: $plan->billing_period, billing_unit: $plan->billing_unit);
                                        $hasExtraPrice = $showPriceTag && $valPrice->available && !$valPrice->is_free && (float) $valPrice->price > 0;
                                    @endphp
                                    <label class="cm-radio-card {{ $isRadioActive ? 'is-active' : '' }}">
                                        <input type="radio" id="opt_{{ $configOptionValue->id }}" name="config_{{ $configOption->id }}"
                                            wire:model.live="configOptions.{{ $configOption->id }}"
                                            value="{{ $configOptionValue->id }}" class="sr-only" />
                                        <span class="text-sm font-semibold text-white">{{ $configOptionValue->name }}</span>
                                        @if($hasExtraPrice)
                                            <span class="text-xs font-semibold text-sky-300 ml-auto">+{{ $valPrice }}</span>
                                        @endif
                                    </label>
                                @endforeach
                            @endif
                        </x-form.configoption>
                    </div>
                @endforeach

                {{-- Server / Extension Checkout Fields --}}
                @foreach ($extConfigs as $configOption)
                    @php $configOption = (object) $configOption; @endphp
                    <div wire:key="ext-cfg-{{ $configOption->name }}-{{ $plan->id }}">
                        <x-form.configoption :config="$configOption" :name="'checkoutConfig.' . $configOption->name">
                            @if ($configOption->type == 'select')
                                @foreach ($configOption->options as $configOptionValue => $configOptionValueName)
                                    <option value="{{ $configOptionValue }}">{{ $configOptionValueName }}</option>
                                @endforeach
                            @elseif($configOption->type == 'radio')
                                @foreach ($configOption->options as $configOptionValue => $configOptionValueName)
                                    @php $isExtRadio = ((string) ($checkoutConfig[$configOption->name] ?? '') === (string) $configOptionValue); @endphp
                                    <label class="cm-radio-card {{ $isExtRadio ? 'is-active' : '' }}">
                                        <input type="radio" id="ext_{{ $configOptionValue }}" name="ext_{{ $configOption->name }}"
                                            wire:model.live="checkoutConfig.{{ $configOption->name }}"
                                            value="{{ $configOptionValue }}" class="sr-only" />
                                        <span class="text-sm font-semibold text-white">{{ $configOptionValueName }}</span>
                                    </label>
                                @endforeach
                            @endif
                        </x-form.configoption>
                    </div>
                @endforeach

                {{-- Fixed Region Display (Read-Only per Category) --}}
                @php
                    $isMcCat = str_contains(strtolower($category->slug . ' ' . $category->name), 'minecraft');
                    $fixedRegionLabel = $isMcCat ? 'India (IN)' : 'United States (US)';
                    $fixedRegionSub = $isMcCat ? 'Low-Latency Indian Node · Fixed Region' : 'High-Availability US Node · Fixed Region';
                @endphp
                <div class="flex flex-col gap-1.5">
                    <span class="cm-field-label">Server Location</span>
                    <div class="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#0a0c10] border border-[#1e222b]">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <span class="cm-dot-pulse"></span>
                            <div>
                                <div class="text-sm font-semibold text-white">{{ $fixedRegionLabel }}</div>
                                <div class="text-[11px] text-slate-400">{{ $fixedRegionSub }}</div>
                            </div>
                        </div>
                        <span class="cm-badge cm-badge-cyan text-[10px] uppercase tracking-wider shrink-0">Fixed</span>
                    </div>
                </div>

                {{-- Optional Server Addons --}}
                @if ($addonOptions->count() > 0)
                <div class="pt-4 border-t border-[#1e222b] space-y-3">
                    <div class="text-[11px] font-bold uppercase tracking-widest text-sky-300">
                        Optional Server Addons
                    </div>
                    <div class="space-y-2.5">
                        @foreach ($addonOptions as $configOption)
                            @php
                                $showPriceTag = $configOption->children->filter(function ($value) use ($plan) {
                                    $p = $value->price(billing_period: $plan->billing_period, billing_unit: $plan->billing_unit);
                                    return !$p->is_free && ((float) $p->price > 0 || (float) $p->setup_fee > 0);
                                })->count() > 0;
                            @endphp
                            <div wire:key="addon-opt-{{ $configOption->id }}-{{ $plan->id }}">
                                <x-form.configoption :config="$configOption" :name="'configOptions.' . $configOption->id" :showPriceTag="$showPriceTag" :plan="$plan" />
                            </div>
                        @endforeach
                    </div>
                </div>
                @endif
            </div>
        </div>

        {{-- Card 4: Order Summary --}}
        <div class="cm-card p-6 flex flex-col gap-4 sticky top-24">
            <div class="flex items-center gap-3 pb-3 border-b border-[#1e222b]">
                <div class="cm-sec-ico shrink-0">
                    <x-ri-shopping-cart-2-line class="size-5 text-sky-300" />
                </div>
                <h2 class="text-lg font-bold text-white">{{ __('product.order_summary') }}</h2>
            </div>

            <div class="space-y-2.5 text-sm">
                <div class="flex justify-between gap-3 text-slate-400">
                    <span>{{ __('invoices.subtotal') }}</span>
                    <span class="font-semibold text-white">{{ $total->format($total->subtotal) }}</span>
                </div>

                @if ($total->total_tax > 0)
                <div class="flex justify-between gap-3 text-slate-400">
                    <span>{{ \App\Classes\Settings::tax()->name }} ({{ \App\Classes\Settings::tax()->rate }}%)</span>
                    <span class="font-semibold text-white">{{ $total->formatted->total_tax }}</span>
                </div>
                @endif

                @if ($total->setup_fee > 0)
                <div class="flex justify-between gap-3 text-slate-400">
                    <span>{{ __('product.setup_fee') }}</span>
                    <span class="font-semibold text-white">{{ $total->formatted->setup_fee }}</span>
                </div>
                @endif
            </div>

            <div class="pt-3 border-t border-[#1e222b] flex items-end justify-between gap-3">
                <div>
                    <div class="text-sm font-bold text-white">{{ __('product.total_today') }}</div>
                    @if ($total->setup_fee > 0 && $plan->type == 'recurring')
                        <div class="text-[11px] text-slate-400 mt-0.5">
                            {{ __('product.then_after_x', ['time' => $plan->billing_period . ' ' . trans_choice(__('services.billing_cycles.' . $plan->billing_unit), $plan->billing_period)]) }}:
                            {{ $total->format($total->price) }}
                        </div>
                    @else
                        <div class="text-[11px] text-slate-400 mt-0.5">{{ $plan->name }} billing</div>
                    @endif
                </div>
                <div class="text-2xl font-extrabold text-sky-300 tracking-tight">{{ $total }}</div>
            </div>

            @if ($errors->any())
            <div class="rounded-xl bg-rose-500/15 border border-rose-500/35 px-3.5 py-2.5 text-xs text-rose-300">
                {{ $errors->first() }}
            </div>
            @endif

            @if (($product->stock > 0 || !$product->stock) && $product->price()->available)
            <div class="pt-1">
                <button type="button" wire:click="checkout" wire:loading.attr="disabled"
                    class="cm-btn-hero-primary w-full rounded-full py-3.5 text-sm font-bold justify-center">
                    <span wire:loading wire:target="checkout">
                        <x-ri-loader-5-fill class="size-4 animate-spin" />
                    </span>
                    <span wire:loading.remove wire:target="checkout" class="inline-flex items-center gap-2">
                        <span>{{ __('product.checkout') }}</span>
                        <x-ri-arrow-right-line class="size-4" />
                    </span>
                </button>
                <div class="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 mt-3">
                    <x-ri-lock-line class="size-3.5" />
                    <span>Secure SSL encrypted checkout</span>
                </div>
            </div>
            @endif
        </div>
    </div>
</div>
