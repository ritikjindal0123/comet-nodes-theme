<div class="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
            <h1 class="text-2xl sm:text-3xl font-bold text-white tracking-tight">{{ __('services.services') }}</h1>
            <p class="text-xs sm:text-sm text-slate-400 mt-1">Manage your servers, web hosting, and active infrastructure instances.</p>
        </div>
        <a href="{{ route('home') }}" wire:navigate class="cm-btn-cyan px-5 py-2.5 text-sm font-bold shrink-0 w-full sm:w-auto justify-center">
            <x-ri-add-line class="size-4" />
            <span>Deploy New</span>
        </a>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        @forelse ($services as $service)
        <a href="{{ route('services.show', $service) }}" wire:navigate class="cm-service-card group">
            <div class="flex items-center justify-between gap-2 mb-3">
                <div class="flex items-center gap-2 text-xs text-slate-400">
                    @if($service->upgradable)
                        <span class="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-sky-300">
                            <x-ri-speed-up-line class="size-3.5" />
                            <span>Upgrade</span>
                        </span>
                    @endif
                </div>
                <span class="text-[11px] font-bold uppercase tracking-wider
                    @if($service->status == 'active') text-emerald-400
                    @elseif($service->status == 'suspended' || $service->status == 'cancelled') text-rose-400
                    @else text-amber-400
                    @endif">
                    {{ strtoupper(__('services.statuses.' . $service->status)) }}
                </span>
            </div>

            <div class="text-lg sm:text-xl font-bold text-white group-hover:text-sky-300 transition truncate">
                {{ $service->label }}
            </div>
            <div class="text-xs text-slate-400 mt-1">
                {{ $service->product->name ?? 'Server Instance' }}
            </div>

            <div class="flex items-center justify-between gap-3 mt-5 pt-3 border-t border-[#1e222b] text-xs">
                <div class="flex items-center gap-1.5 text-slate-400">
                    <x-ri-timer-line class="size-4 text-slate-500 shrink-0" />
                    @if($service->expires_at && $service->expires_at > now())
                        <span>{{ __('services.renews_in') }} <strong class="text-slate-200">{{ $service->expires_at->longAbsoluteDiffForHumans() }}</strong></span>
                    @elseif($service->plan->type !== 'recurring')
                        <span>No expiry</span>
                    @else
                        <span>{{ __('services.every_period', ['period' => $service->plan->billing_period > 1 ? $service->plan->billing_period : '', 'unit' => trans_choice(__('services.billing_cycles.' . $service->plan->billing_unit), $service->plan->billing_period)]) }}</span>
                    @endif
                </div>
                <span class="font-semibold text-sky-300 inline-flex items-center gap-1 shrink-0">
                    <span>{{ $service->upgradable ? 'Manage & Upgrade' : 'Manage' }}</span>
                    <x-ri-arrow-right-line class="size-3.5" />
                </span>
            </div>
        </a>
        @empty
        <div class="cm-card p-8 text-center md:col-span-2">
            <p class="text-sm text-slate-400 mb-4">{{ __('services.no_services') }}</p>
            <a href="{{ route('home') }}" wire:navigate class="cm-btn-cyan inline-flex px-5 py-2.5 text-sm font-bold">Explore Plans &rarr;</a>
        </div>
        @endforelse
    </div>

    <div>
        {{ $services->links() }}
    </div>
</div>
