<div class="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
    @if (Cart::items()->count() === 0)
        <div class="max-w-xl mx-auto">
            <div class="cm-pill-eyebrow mb-3">
                <span class="cm-dot-pulse"></span>
                <span>SHOPPING CART</span>
            </div>
            <h1 class="text-2xl sm:text-3xl font-bold text-white tracking-tight mb-6">Your Cart</h1>

            <div class="cm-card p-10 text-center flex flex-col items-center">
                <div class="w-16 h-16 rounded-2xl bg-[#161b24] border border-[#232936] flex items-center justify-center text-slate-400 mb-5">
                    <x-ri-shopping-cart-2-line class="size-7" />
                </div>
                <h2 class="text-xl font-bold text-white">{{ __('product.empty_cart') }}</h2>
                <p class="text-xs sm:text-sm text-slate-400 max-w-sm mt-2 leading-relaxed">
                    Looks like you haven't added anything to your cart yet. Discover our high-performance hosting solutions.
                </p>
                <a href="{{ route('home') }}" wire:navigate class="cm-btn-cyan mt-6 px-6 py-2.5 text-sm font-bold inline-flex">
                    <span>Explore Plans</span>
                    <x-ri-arrow-right-line class="size-4" />
                </a>
            </div>
        </div>
    @else
        <div class="mb-6">
            <div class="cm-pill-eyebrow mb-2">
                <span class="cm-dot-pulse"></span>
                <span>SHOPPING CART</span>
            </div>
            <h1 class="text-2xl sm:text-3xl font-bold text-white tracking-tight">Your Cart</h1>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div class="lg:col-span-2 flex flex-col gap-4">
                @foreach (Cart::items() as $item)
                <div class="cm-card p-5 flex flex-col sm:flex-row justify-between gap-4">
                    <div class="space-y-1.5">
                        <h2 class="text-lg font-bold text-white">{{ $item->product->name }}</h2>
                        <div class="text-xs text-slate-400 space-y-0.5">
                            @foreach ($item->config_options as $option)
                                <div>{{ $option['option_name'] }}: <strong class="text-slate-200">{{ $option['value_name'] }}</strong></div>
                            @endforeach
                        </div>
                    </div>

                    <div class="flex flex-col sm:items-end justify-between gap-3 shrink-0">
                        <div class="text-lg font-extrabold text-sky-300">
                            {{ $item->price->format($item->price->total * $item->quantity) }}
                            @if ($item->quantity > 1)
                                <span class="text-xs font-normal text-slate-400">({{ __('product.each', ['price' => $item->price]) }})</span>
                            @endif
                        </div>

                        <div class="flex flex-wrap items-center gap-2">
                            @if ($item->product->allow_quantity == 'combined')
                            <div class="inline-flex items-center gap-1.5 mr-1">
                                <button type="button" wire:click="updateQuantity({{ $item->id }}, {{ $item->quantity - 1 }})" class="w-8 h-8 rounded-lg bg-[#161b24] border border-[#232936] text-white font-bold hover:border-sky-400/50">-</button>
                                <span class="w-8 text-center text-sm font-bold text-white">{{ $item->quantity }}</span>
                                <button type="button" wire:click="updateQuantity({{ $item->id }}, {{ $item->quantity + 1 }})" class="w-8 h-8 rounded-lg bg-[#161b24] border border-[#232936] text-white font-bold hover:border-sky-400/50">+</button>
                            </div>
                            @endif
                            @if ($item->product->plans->count() > 1 || $item->product->configOptions->isNotEmpty() || !empty($item->checkout_config))
                            <a href="{{ route('products.checkout', [$item->product->category, $item->product, 'edit' => $item->id]) }}" wire:navigate class="cm-btn-ghost text-xs px-3 py-2">
                                {{ __('product.edit') }}
                            </a>
                            @endif
                            <button type="button" wire:click="removeProduct({{ $item->id }})" class="cm-btn-danger text-xs px-3 py-2">
                                <x-loading target="removeProduct({{ $item->id }})" />
                                <span wire:loading.remove wire:target="removeProduct({{ $item->id }})">{{ __('product.remove') }}</span>
                            </button>
                        </div>
                    </div>
                </div>
                @endforeach
            </div>

            <div class="cm-card p-6 flex flex-col gap-3 sticky top-24">
                <h2 class="text-lg font-bold text-white pb-2 border-b border-[#1e222b]">
                    {{ __('product.order_summary') }}
                </h2>

                @if(!$coupon)
                <div class="flex items-end gap-2">
                    <x-form.input wire:model="coupon" name="coupon" :label="__('product.coupon')" />
                    <button type="button" wire:click="applyCoupon" wire:loading.attr="disabled" class="cm-btn-ghost text-xs px-3.5 py-2.5 shrink-0">
                        <x-loading target="applyCoupon" />
                        <span wire:loading.remove wire:target="applyCoupon">{{ __('product.apply') }}</span>
                    </button>
                </div>
                @else
                <div class="flex justify-between items-center p-2.5 rounded-xl bg-sky-400/10 border border-sky-400/30 text-sm">
                    <span class="font-bold text-sky-300">{{ $coupon->code }}</span>
                    <button type="button" wire:click="removeCoupon" class="text-xs text-rose-300 hover:underline">{{ __('product.remove') }}</button>
                </div>
                @endif

                <div class="flex justify-between text-sm text-slate-300 pt-2">
                    <span>{{ __('invoices.subtotal') }}</span>
                    <span class="font-semibold text-white">{{ $total->format($total->subtotal) }}</span>
                </div>
                @if ($total->tax > 0)
                <div class="flex justify-between text-sm text-slate-300">
                    <span>{{ \App\Classes\Settings::tax()->name }} ({{ \App\Classes\Settings::tax()->rate }}%)</span>
                    <span class="font-semibold text-white">{{ $total->format($total->tax) }}</span>
                </div>
                @endif
                <div class="flex justify-between items-center text-base font-bold text-white pt-2 border-t border-[#1e222b]">
                    <span>{{ __('invoices.total') }}</span>
                    <span class="text-xl text-sky-300">{{ $total->format($total->total) }}</span>
                </div>

                @if(config('settings.tos'))
                <div class="pt-1">
                    <x-form.checkbox wire:model="tos" name="tos">
                        {{ __('product.tos') }}
                        <a href="{{ config('settings.tos') }}" target="_blank" class="text-sky-300 hover:underline">{{ __('product.tos_link') }}</a>
                    </x-form.checkbox>
                </div>
                @endif

                <div class="pt-2">
                    <x-button.primary wire:click="checkout" wire:loading.attr="disabled" class="py-3">
                        <x-loading target="checkout" />
                        <div wire:loading.remove wire:target="checkout" class="inline-flex items-center gap-2">
                            <span>{{ __('product.checkout') }}</span>
                            <x-ri-arrow-right-line class="size-4" />
                        </div>
                    </x-button.primary>
                </div>
            </div>
        </div>
    @endif
</div>
