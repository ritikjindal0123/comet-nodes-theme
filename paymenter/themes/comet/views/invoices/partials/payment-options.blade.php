@php
    $credit = Auth::user()->credits()
        ->where('currency_code', $invoice->currency_code)
        ->where('amount', '>', 0)
        ->first();
    $itemHasCredit = $invoice->items()->where('reference_type', App\Models\Credit::class)->exists();
    $gatewayList = collect($this->gateways ?? []);
    $savedList = collect($this->savedPaymentMethods ?? []);
    $singleGateway = (!$credit || $itemHasCredit) && $savedList->count() === 0 && $gatewayList->count() === 1
        ? $gatewayList->first()
        : null;
@endphp

<div class="space-y-5"
    @if($singleGateway && !$selectedMethod)
        x-data x-init="$wire.set('selectedMethod', 'gateway-{{ $singleGateway->id }}')"
    @endif
>
    @if($credit && !$itemHasCredit)
    <div class="space-y-2.5">
        <h3 class="text-xs font-bold uppercase tracking-widest text-slate-400">{{ __('invoices.pay_with_credits') }}</h3>
        <div wire:click="$set('selectedMethod', 'credit')"
            wire:loading.class="opacity-50 pointer-events-none" wire:target="selectedMethod,processPayment"
            class="cm-cycle-card {{ $selectedMethod === 'credit' ? 'is-active' : '' }}">
            <div class="flex items-center gap-3.5 min-w-0">
                <div class="cm-sec-ico shrink-0 text-sky-300">
                    <x-ri-copper-coin-line class="size-5" />
                </div>
                <div class="min-w-0">
                    <p class="text-sm font-bold text-white">{{ __('invoices.account_credits') }}</p>
                    <p class="text-xs text-slate-400 mt-0.5">{{ __('invoices.available_credits', ['amount' => $credit->formattedAmount]) }}</p>
                </div>
            </div>
            <span class="cm-cycle-check {{ $selectedMethod === 'credit' ? 'is-active' : '' }}">
                @if($selectedMethod === 'credit')<x-ri-check-line class="size-3.5" />@endif
            </span>
        </div>
    </div>
    @endif

    @if($savedList->count() > 0)
    <div class="space-y-2.5">
        <h3 class="text-xs font-bold uppercase tracking-widest text-slate-400">{{ __('account.saved_payment_methods') }}</h3>
        <div class="space-y-2.5">
            @foreach($savedList as $method)
            <div wire:click="$set('selectedMethod', '{{ $method->ulid }}')"
                wire:loading.class="opacity-50 pointer-events-none" wire:target="selectedMethod,processPayment"
                class="cm-cycle-card {{ $selectedMethod === $method->ulid ? 'is-active' : '' }}">
                <div class="flex items-center gap-3.5 min-w-0">
                    <div class="cm-sec-ico shrink-0 text-sky-300">
                        <x-ri-bank-card-line class="size-5" />
                    </div>
                    <div class="min-w-0">
                        <div class="text-sm font-bold text-white truncate">{{ $method->name }}</div>
                        @if($method->expiry)
                            <div class="text-xs text-slate-400">{{ __('account.expires', ['date' => \Carbon\Carbon::parse($method->expiry)->format('m/Y')]) }}</div>
                        @endif
                    </div>
                </div>
                <span class="cm-cycle-check {{ $selectedMethod === $method->ulid ? 'is-active' : '' }}">
                    @if($selectedMethod === $method->ulid)<x-ri-check-line class="size-3.5" />@endif
                </span>
            </div>
            @endforeach

            <a href="{{ route('account.payment-methods') }}" wire:navigate class="inline-block pt-1">
                <x-button.secondary class="text-xs px-3.5 py-2">
                    <x-ri-add-line class="size-4" />
                    <span>{{ __('account.add_payment_method') }}</span>
                </x-button.secondary>
            </a>
        </div>
    </div>
    @endif

    @if($gatewayList->count() > 0)
    <div class="space-y-2.5" x-data="{ showOneTime: {{ $savedList->count() === 0 ? 'true' : 'false' }} }">
        @if($savedList->count() > 0)
        <button type="button" @click="showOneTime = !showOneTime"
            class="flex items-center justify-between w-full px-4 py-3 text-left rounded-xl bg-[#0d1017] border border-[#1e222b] text-slate-200 hover:border-sky-400/40 transition">
            <span class="text-xs font-bold uppercase tracking-wider">{{ __('invoices.pay_with_one_time_method') }}</span>
            <x-ri-arrow-down-s-line class="size-4 text-slate-400 transition-transform duration-200" x-bind:class="{ 'rotate-180': showOneTime }" />
        </button>
        @else
        <h3 class="text-xs font-bold uppercase tracking-widest text-slate-400">Payment Method</h3>
        @endif

        <div class="space-y-2.5" x-show="showOneTime" x-transition>
            @foreach($gatewayList as $method)
            <div wire:click="$set('selectedMethod', 'gateway-{{ $method->id }}')"
                wire:loading.class="opacity-50 pointer-events-none" wire:target="selectedMethod,processPayment"
                class="cm-cycle-card {{ $selectedMethod === 'gateway-' . $method->id ? 'is-active' : '' }}">
                <div class="flex items-center gap-3.5 min-w-0">
                    <div class="w-10 h-10 rounded-xl bg-[#141923] border border-[#232a38] overflow-hidden flex items-center justify-center shrink-0">
                        @if($method->meta?->icon)
                            <img src="{{ $method->meta->icon }}" alt="{{ $method->name }}" class="w-8 h-8 object-contain" />
                        @else
                            <x-ri-secure-payment-line class="size-5 text-sky-300" />
                        @endif
                    </div>
                    <div class="min-w-0">
                        <p class="text-sm font-bold text-white truncate">{{ $method->name }}</p>
                        <p class="text-xs text-slate-400 mt-0.5">{{ __('invoices.one_time_payment') }}</p>
                    </div>
                </div>
                <span class="cm-cycle-check {{ $selectedMethod === 'gateway-' . $method->id ? 'is-active' : '' }}">
                    @if($selectedMethod === 'gateway-' . $method->id)<x-ri-check-line class="size-3.5" />@endif
                </span>
            </div>
            @endforeach
        </div>
    </div>
    @endif

    @if($selectedMethod && $selectedMethod !== 'credit' && !str_starts_with($selectedMethod, 'gateway-') && $this->recurringServices()->exists())
    <div class="pt-1">
        <x-form.toggle :label="__('invoices.use_for_recurring')" wire:model.live="setAsDefault" />
    </div>
    @endif

    <div class="pt-2">
        <button type="button" class="cm-btn-hero-primary w-full rounded-full py-3.5 text-sm font-bold justify-center disabled:opacity-50 disabled:pointer-events-none"
            wire:click="processPayment" wire:loading.attr="disabled" @if(!$selectedMethod) disabled @endif>
            <span wire:loading wire:target="processPayment">
                <x-ri-loader-5-fill class="size-4 animate-spin" />
            </span>
            <span wire:loading.remove wire:target="processPayment">
                @if($selectedMethod === 'credit' && $credit && $credit->amount >= $invoice->formattedRemaining->total)
                    {{ __('invoices.apply_credits_and_pay') }}
                @elseif($selectedMethod === 'credit' && $credit)
                    {{ __('invoices.apply_credits_and_continue', ['amount' => $credit->formattedAmount]) }}
                @else
                    {{ __('invoices.pay_now', ['amount' => $invoice->formattedRemaining]) }}
                @endif
            </span>
        </button>
    </div>
</div>
