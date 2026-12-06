<div class="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
    @if($invoice = $service->invoices()->where('status', 'pending')->first())
    <div class="rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 px-4 py-3 flex items-center justify-between flex-wrap gap-3">
        <div class="text-sm font-medium">{{ __('services.outstanding_invoice') }}</div>
        <a href="{{ route('invoices.show', $invoice) }}" wire:navigate class="cm-btn-cyan text-xs px-4 py-1.5 w-auto">
            {{ __('services.view_and_pay') }} &rarr;
        </a>
    </div>
    @endif

    <div class="cm-card p-6">
        <div class="flex items-center justify-between flex-wrap gap-3 pb-4 border-b border-[#1e222b]">
            <div>
                <h1 class="text-2xl font-bold text-white">{{ $service->label }}</h1>
                <p class="text-xs text-slate-400 mt-0.5">{{ $service->product->name ?? '' }}</p>
            </div>
            @if($service->cancellation && $service->status == 'active')
                <span class="cm-badge cm-badge-amber">{{ __('services.statuses.cancellation_pending') }}</span>
            @else
                <span class="cm-badge @if ($service->status == 'active') cm-badge-green @elseif($service->status == 'cancelled' || $service->status == 'suspended') cm-badge-red @else cm-badge-amber @endif">
                    {{ __('services.statuses.' . $service->status) }}
                </span>
            @endif
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 pt-5">
            <div class="space-y-3">
                <h4 class="text-xs font-bold uppercase tracking-wider text-slate-400">{{ __('services.product_details') }}</h4>
                <div class="rounded-xl bg-[#0a0c10] border border-[#1e222b] p-4 space-y-2.5 text-sm">
                    @include('services.partials.label')
                    <div class="flex justify-between gap-3">
                        <span class="text-slate-400">{{ __('services.price') }}</span>
                        <span class="font-semibold text-white">{{ $service->formattedPrice }}</span>
                    </div>
                    @if($service->plan->type == 'recurring')
                    <div class="flex justify-between gap-3">
                        <span class="text-slate-400">{{ __('services.billing_cycle') }}</span>
                        <span class="font-semibold text-white">{{ __('services.every_period', [
                            'period' => $service->plan->billing_period > 1 ? $service->plan->billing_period : '',
                            'unit' => trans_choice(__('services.billing_cycles.' . $service->plan->billing_unit), $service->plan->billing_period)
                        ]) }}</span>
                    </div>
                    @if($service->expires_at)
                    <div class="flex justify-between gap-3">
                        <span class="text-slate-400">{{ __('services.renews_on') }}</span>
                        <span class="font-semibold text-white">{{ $service->expires_at->format('M d, Y') }}</span>
                    </div>
                    @endif
                    @endif
                    @include('services.partials.billing-agreement')
                    @foreach ($fields as $field)
                    <div class="flex justify-between gap-3">
                        <span class="text-slate-400">{{ $field['label'] }}</span>
                        <span class="font-mono text-xs text-slate-200">{{ $field['text'] }}</span>
                    </div>
                    @endforeach
                </div>
            </div>

            @if($service->cancellable || $service->upgradable || count($buttons) > 0)
            <div class="space-y-3">
                <h4 class="text-xs font-bold uppercase tracking-wider text-slate-400">{{ __('services.actions') }}</h4>
                <div class="flex flex-wrap gap-2.5">
                    @if($service->upgradable)
                    <a href="{{ route('services.upgrade', $service->id) }}" wire:navigate class="cm-btn-cyan text-xs px-4 py-2.5">
                        {{ __('services.upgrade') }}
                    </a>
                    @endif
                    @if($service->upgrade()->where('status', 'pending')->exists())
                    <button type="button" class="cm-btn-cyan text-xs px-4 py-2.5"
                        @click="Alpine.store('notifications').addNotification([{message: '{{ __('services.upgrade_pending') }}', type: 'error'}])">
                        {{ __('services.upgrade') }}
                    </button>
                    @endif
                    @foreach ($buttons as $button)
                        @if (isset($button['function']))
                            <button type="button" wire:click="goto('{{ $button['function'] }}')" class="cm-btn-cyan text-xs px-4 py-2.5">
                                {{ $button['label'] }}
                            </button>
                        @else
                            <a href="{{ $button['url'] }}"
                               @if(!empty($button['target'])) target="{{ $button['target'] }}" @endif
                               @if(($button['target'] ?? null) === '_blank') rel="noopener noreferrer" @endif
                               class="cm-btn-cyan text-xs px-4 py-2.5">
                                {{ $button['label'] }}
                            </a>
                        @endif
                    @endforeach
                    @if($service->cancellable)
                    <button type="button" wire:click="$set('showCancel', true)" class="cm-btn-danger text-xs px-4 py-2.5">
                        <span wire:loading.remove wire:target="$set('showCancel', true)">{{ __('services.cancel') }}</span>
                        <x-loading target="$set('showCancel', true)" />
                    </button>
                    @endif
                </div>

                @if($showCancel)
                <x-modal open="true" title="{{ __('services.cancellation', ['service' => $service->product->name]) }}" width="max-w-3xl">
                    <livewire:services.cancel :service="$service" />
                    <x-slot name="closeTrigger">
                        <button wire:click="$set('showCancel', false)" @click="open = false" class="text-slate-300 hover:text-white">
                            <x-ri-close-fill class="size-6" />
                        </button>
                    </x-slot>
                </x-modal>
                @endif
            </div>
            @endif
        </div>
    </div>

    @if (count($views) > 0)
    <div class="cm-card p-5">
        @if (count($views) > 1)
        <div class="flex flex-wrap gap-2 mb-4 pb-3 border-b border-[#1e222b]">
            @foreach ($views as $view)
            <button wire:click="changeView('{{ $view['name'] }}')"
                class="px-3.5 py-1.5 rounded-lg text-xs font-semibold transition {{ $view['name'] == $currentView ? 'bg-[#7dd3fc] text-[#06111c]' : 'bg-[#161b24] text-slate-300 hover:text-white' }}">
                {{ $view['label'] }}
            </button>
            @endforeach
        </div>
        @endif
        <div class="text-sm text-slate-200">
            {!! $extensionView !!}
        </div>
        <x-loading target="changeView" class="mt-2" />
    </div>
    @endif
</div>
