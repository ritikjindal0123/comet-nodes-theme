@php
    $user = Auth::user();
    $activeServicesCount = $user->services()->where('status', 'active')->count();
    $dueInvoicesCount = $user->invoices()->where('status', 'pending')->count();
    $totalSpentFormatted = '0.00';
    try {
        $paidInvoices = $user->invoices()->where('status', 'paid')->with(['items', 'currency'])->get();
        $cur = $paidInvoices->first()?->currency ?? \App\Models\Currency::first();
        $sumTotal = $paidInvoices->sum(fn ($inv) => (float) ($inv->formattedItemsTotal->total ?? 0));
        if ($cur) {
            $totalSpentFormatted = (new \App\Classes\Price(['price' => $sumTotal, 'currency' => $cur]))->format();
        }
    } catch (\Throwable $ignored) {
    }
    $firstName = trim((string) ($user->first_name ?: explode(' ', (string) $user->name)[0]));
@endphp

<div class="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
    {{-- Welcome Hero Card (Matches Screenshot 22 + Comet Cyan Glow) --}}
    <section class="cm-dash-hero">
        <div class="cm-dash-glow" aria-hidden="true"></div>
        <div class="relative z-10">
            <div class="cm-pill-eyebrow mb-4">
                <span class="cm-dot-pulse"></span>
                <span>DASHBOARD</span>
            </div>

            <h1 class="text-2xl sm:text-4xl font-bold text-white tracking-tight">
                Welcome back, {{ $firstName }}
            </h1>
            <p class="text-xs sm:text-sm text-slate-400 mt-1.5 max-w-xl">
                {{ __('dashboard.dashboard_description') }}
            </p>

            <div class="flex flex-wrap items-center gap-6 sm:gap-10 mt-6 pt-5 border-t border-[#1e222b]">
                <div>
                    <div class="text-[10px] font-bold uppercase tracking-widest text-slate-500">ACTIVE</div>
                    <div class="flex items-center gap-2 mt-1">
                        <span class="cm-dot-pulse"></span>
                        <span class="text-xl sm:text-2xl font-extrabold text-white">{{ $activeServicesCount }}</span>
                    </div>
                </div>
                <div>
                    <div class="text-[10px] font-bold uppercase tracking-widest text-slate-500">DUE</div>
                    <div class="text-xl sm:text-2xl font-extrabold {{ $dueInvoicesCount > 0 ? 'text-amber-400' : 'text-white' }} mt-1">
                        {{ $dueInvoicesCount }}
                    </div>
                </div>
                <div>
                    <div class="text-[10px] font-bold uppercase tracking-widest text-slate-500">TOTAL SPENT</div>
                    <div class="text-xl sm:text-2xl font-extrabold text-sky-300 mt-1">
                        {{ $totalSpentFormatted }}
                    </div>
                </div>
            </div>
        </div>
    </section>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {{-- Active Services Box --}}
        <section class="cm-card p-5 sm:p-6">
            <div class="flex items-center justify-between gap-3 mb-5">
                <div class="flex items-center gap-3">
                    <div class="cm-sec-ico">
                        <x-ri-server-line class="size-5 text-sky-300" />
                    </div>
                    <h2 class="text-lg font-bold text-white">{{ __('dashboard.active_services') }}</h2>
                </div>
                <a href="{{ route('services') }}" wire:navigate class="cm-viewall-pill">
                    <span>{{ __('dashboard.view_all') }}</span>
                    <x-ri-arrow-right-line class="size-3.5" />
                </a>
            </div>

            <div class="space-y-3">
                <livewire:services.widget status="active" />
            </div>
        </section>

        <div class="flex flex-col gap-6">
            {{-- Open Tickets Box --}}
            @if(!config('settings.tickets_disabled', false))
            <section class="cm-card p-5 sm:p-6">
                <div class="flex items-center justify-between gap-3 mb-4">
                    <div class="flex items-center gap-3">
                        <div class="cm-sec-ico">
                            <x-ri-customer-service-2-line class="size-5 text-sky-300" />
                        </div>
                        <div class="flex items-center gap-2">
                            <h2 class="text-lg font-bold text-white">{{ __('dashboard.open_tickets') }}</h2>
                            <a href="{{ route('tickets.create') }}" wire:navigate class="w-6 h-6 rounded-lg bg-[#161b24] border border-[#232936] hover:border-sky-400/50 text-sky-300 flex items-center justify-center transition" title="{{ __('ticket.create_ticket') }}">
                                <x-ri-add-line class="size-4" />
                            </a>
                        </div>
                    </div>
                    <a href="{{ route('tickets') }}" wire:navigate class="cm-viewall-pill">
                        <span>{{ __('dashboard.view_all') }}</span>
                        <x-ri-arrow-right-line class="size-3.5" />
                    </a>
                </div>

                <div class="space-y-3">
                    <livewire:tickets.widget />
                </div>
            </section>
            @endif

            {{-- Unpaid Invoices Box --}}
            <section class="cm-card p-5 sm:p-6">
                <div class="flex items-center justify-between gap-3 mb-4">
                    <div class="flex items-center gap-3">
                        <div class="cm-sec-ico">
                            <x-ri-bill-line class="size-5 text-sky-300" />
                        </div>
                        <h2 class="text-lg font-bold text-white">{{ __('dashboard.unpaid_invoices') }}</h2>
                    </div>
                    <a href="{{ route('invoices') }}" wire:navigate class="cm-viewall-pill">
                        <span>{{ __('dashboard.view_all') }}</span>
                        <x-ri-arrow-right-line class="size-3.5" />
                    </a>
                </div>

                <div class="space-y-3">
                    <livewire:invoices.widget :limit="3" />
                </div>
            </section>

            {!! hook('pages.dashboard') !!}
        </div>
    </div>
</div>
