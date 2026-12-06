<div class="space-y-3">
    @forelse ($services as $service)
    <a href="{{ route('services.show', $service) }}" wire:navigate class="block cm-mini-row group">
        <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
                <div class="w-9 h-9 rounded-xl bg-[#161b24] border border-[#232936] flex items-center justify-center text-sky-300 shrink-0">
                    <x-ri-instance-line class="size-4" />
                </div>
                <div class="min-w-0">
                    <div class="text-sm font-bold text-white group-hover:text-sky-300 transition truncate">{{ $service->label }}</div>
                    <div class="text-xs text-slate-400 mt-0.5 truncate">
                        {{ $service->product->category->name ?? '' }}
                        @if(in_array($service->plan->type, ['recurring']))
                            &bull; {{ __('services.every_period', ['period' => $service->plan->billing_period > 1 ? $service->plan->billing_period : '', 'unit' => trans_choice(__('services.billing_cycles.' . $service->plan->billing_unit), $service->plan->billing_period)]) }}
                        @endif
                    </div>
                </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
                @if($service->upgradable)
                    <span class="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-400/10 border border-sky-400/25 text-[10.5px] font-semibold text-sky-300">
                        Upgrade
                    </span>
                @endif
                <span class="w-7 h-7 rounded-full flex items-center justify-center
                    @if ($service->status == 'active') bg-emerald-500/15 text-emerald-400 border border-emerald-500/30
                    @elseif($service->status == 'suspended') bg-rose-500/15 text-rose-400 border border-rose-500/30
                    @else bg-amber-500/15 text-amber-400 border border-amber-500/30
                    @endif">
                    @if ($service->status == 'active')
                        <x-ri-checkbox-circle-fill class="size-4" />
                    @elseif($service->status == 'suspended')
                        <x-ri-forbid-fill class="size-4" />
                    @else
                        <x-ri-error-warning-fill class="size-4" />
                    @endif
                </span>
            </div>
        </div>
        @if($service->expires_at)
        <div class="text-[11px] text-slate-500 mt-2 pl-12">
            {{ __('services.renews_on') }}: {{ $service->expires_at->format('M d, Y') }}
        </div>
        @endif
    </a>
    @empty
    <div class="text-xs text-slate-500 py-3 text-center">{{ __('services.no_services') }}</div>
    @endforelse
</div>
