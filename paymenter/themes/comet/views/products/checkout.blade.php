<div class="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div class="lg:col-span-2 flex flex-col gap-5">
            <div class="cm-card p-6">
                <div class="flex items-start gap-4">
                    @if ($product->image)
                        <img src="{{ Storage::url($product->image) }}" alt="{{ $product->name }}" class="w-20 h-20 rounded-xl object-cover border border-[#1e222b] shrink-0" />
                    @endif
                    <div class="min-w-0 flex-1">
                        <div class="cm-pill-eyebrow mb-2">
                            <span class="cm-dot-pulse"></span>
                            <span>CONFIGURE SERVER</span>
                        </div>
                        <h1 class="text-2xl sm:text-3xl font-bold text-white tracking-tight">{{ $product->name }}</h1>
                        @if($product->description)
                        <div class="max-h-28 overflow-y-auto mt-2 prose dark:prose-invert prose-sm text-slate-400">
                            {!! $product->description !!}
                        </div>
                        @endif
                    </div>
                </div>
            </div>

            <div class="cm-card p-6 flex flex-col gap-5">
                @if ($product->availablePlans()->count() > 1)
                    <x-form.select wire:model.live="plan_id" name="plan_id" :label="__('general.select_plan')">
                        @foreach ($product->availablePlans() as $availablePlan)
                            <option value="{{ $availablePlan->id }}">
                                {{ $availablePlan->name }} - {{ $availablePlan->price()->formatted->price }}
                                @if ($availablePlan->price()->has_setup_fee)
                                    + {{ $availablePlan->price()->formatted->setup_fee }} {{ __('product.setup_fee') }}
                                @endif
                            </option>
                        @endforeach
                    </x-form.select>
                @endif

                @foreach ($product->configOptions as $configOption)
                    @php
                        $showPriceTag = $configOption->children->filter(fn ($value) => !$value->price(billing_period: $plan->billing_period, billing_unit: $plan->billing_unit)->is_free)->count() > 0;
                    @endphp
                    <x-form.configoption :config="$configOption" :name="'configOptions.' . $configOption->id" :showPriceTag="$showPriceTag" :plan="$plan">
                        @if ($configOption->type == 'select')
                            @foreach ($configOption->children as $configOptionValue)
                                <option value="{{ $configOptionValue->id }}">
                                    {{ $configOptionValue->name }}
                                    {{ ($showPriceTag && $configOptionValue->price(billing_period: $plan->billing_period, billing_unit: $plan->billing_unit)->available) ? ' - ' . $configOptionValue->price(billing_period: $plan->billing_period, billing_unit: $plan->billing_unit) : '' }}
                                </option>
                            @endforeach
                        @elseif($configOption->type == 'radio')
                            @foreach ($configOption->children as $configOptionValue)
                                <div class="flex items-center gap-2.5 py-1">
                                    <input type="radio" id="{{ $configOptionValue->id }}" name="{{ $configOption->id }}"
                                        wire:model.live="configOptions.{{ $configOption->id }}"
                                        value="{{ $configOptionValue->id }}" />
                                    <label for="{{ $configOptionValue->id }}" class="text-sm text-slate-200 cursor-pointer">
                                        {{ $configOptionValue->name }}
                                        {{ ($showPriceTag && $configOptionValue->price(billing_period: $plan->billing_period, billing_unit: $plan->billing_unit)->available) ? ' - ' . $configOptionValue->price(billing_period: $plan->billing_period, billing_unit: $plan->billing_unit) : '' }}
                                    </label>
                                </div>
                            @endforeach
                        @endif
                    </x-form.configoption>
                @endforeach

                @foreach ($this->getCheckoutConfig() as $configOption)
                    @php $configOption = (object) $configOption; @endphp
                    <x-form.configoption :config="$configOption" :name="'checkoutConfig.' . $configOption->name">
                        @if ($configOption->type == 'select')
                            @foreach ($configOption->options as $configOptionValue => $configOptionValueName)
                                <option value="{{ $configOptionValue }}">{{ $configOptionValueName }}</option>
                            @endforeach
                        @elseif($configOption->type == 'radio')
                            @foreach ($configOption->options as $configOptionValue => $configOptionValueName)
                                <div class="flex items-center gap-2.5 py-1">
                                    <input type="radio" id="{{ $configOptionValue }}" name="{{ $configOption->name }}"
                                        wire:model.live="checkoutConfig.{{ $configOption->name }}"
                                        value="{{ $configOptionValue }}" />
                                    <label for="{{ $configOptionValue }}" class="text-sm text-slate-200 cursor-pointer">{{ $configOptionValueName }}</label>
                                </div>
                            @endforeach
                        @endif
                    </x-form.configoption>
                @endforeach
            </div>
        </div>

        <div class="cm-card p-6 flex flex-col gap-3 sticky top-24">
            <h2 class="text-lg font-bold text-white pb-2 border-b border-[#1e222b]">
                {{ __('product.order_summary') }}
            </h2>

            @if ($total->total_tax > 0)
            <div class="flex justify-between text-sm text-slate-300">
                <span>{{ __('invoices.subtotal') }}</span>
                <span class="font-semibold text-white">{{ $total->format($total->subtotal) }}</span>
            </div>
            <div class="flex justify-between text-sm text-slate-300">
                <span>{{ \App\Classes\Settings::tax()->name }} ({{ \App\Classes\Settings::tax()->rate }}%)</span>
                <span class="font-semibold text-white">{{ $total->formatted->total_tax }}</span>
            </div>
            @endif

            <div class="flex justify-between items-center text-base font-bold text-white pt-1">
                <span>{{ __('product.total_today') }}</span>
                <span class="text-xl text-sky-300">{{ $total }}</span>
            </div>

            @if ($total->setup_fee > 0 && $plan->type == 'recurring')
            <div class="flex justify-between text-xs text-slate-400">
                <span>{{ __('product.then_after_x', ['time' => $plan->billing_period . ' ' . trans_choice(__('services.billing_cycles.' . $plan->billing_unit), $plan->billing_period)]) }}</span>
                <span class="font-semibold text-slate-200">{{ $total->format($total->price) }}</span>
            </div>
            @endif

            @if (($product->stock > 0 || !$product->stock) && $product->price()->available)
            <div class="pt-3">
                <x-button.primary wire:click="checkout" wire:loading.attr="disabled" class="py-3">
                    <x-loading target="checkout" />
                    <div wire:loading.remove wire:target="checkout" class="inline-flex items-center gap-2">
                        <span>{{ __('product.checkout') }}</span>
                        <x-ri-arrow-right-line class="size-4" />
                    </div>
                </x-button.primary>
            </div>
            @endif
        </div>
    </div>
</div>
