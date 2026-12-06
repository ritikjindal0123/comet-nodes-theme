@php
    try {
        $footerCats = \App\Models\Category::whereNull('parent_id')
            ->where(function ($query) {
                $query->whereHas('children')->orWhereHas('products', function ($q) {
                    $q->where('hidden', false);
                });
            })
            ->orderBy('sort')
            ->take(4)
            ->get();
    } catch (\Throwable $e) {
        $footerCats = collect();
    }
@endphp
<footer class="w-full mt-20 border-t border-[#1e222b] bg-[#0a0c10]/90 backdrop-blur-md">
    <div class="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div class="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-[#1e222b]">
            <div class="md:col-span-2 flex flex-col gap-4">
                <a href="{{ route('home') }}" wire:navigate class="flex items-center gap-2.5 w-fit">
                    @if(!empty(config('settings.logo')) || !empty(config('settings.logo_dark')))
                        <x-logo class="h-8 w-auto" />
                    @else
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                            <polygon points="3,6 17,12 9,19" fill="#38bdf8"/>
                            <circle cx="15.5" cy="12" r="4" fill="#e0f2fe"/>
                        </svg>
                    @endif
                    @if(theme('logo_display', 'logo-and-name') != 'logo-only')
                        <span class="cm-brand-wordmark text-base">{{ config('app.name') }}</span>
                    @endif
                </a>
                <p class="text-sm text-slate-400 max-w-md leading-relaxed">
                    {{ theme('hero_subtitle', 'Premium, high-performance cloud & game hosting solutions engineered for ultra-low latency and continuous reliability.') }}
                </p>
                <div class="flex items-center gap-2.5 pt-1">
                    @if(theme('discord_url'))
                    <a href="{{ theme('discord_url') }}" target="_blank" rel="noopener noreferrer" class="cm-footer-icon-btn" title="Discord">
                        <x-ri-discord-fill class="size-4" />
                    </a>
                    @endif
                    @if(theme('panel_url'))
                    <a href="{{ theme('panel_url') }}" target="_blank" rel="noopener noreferrer" class="cm-footer-icon-btn" title="Control Panel">
                        <x-ri-terminal-box-fill class="size-4" />
                    </a>
                    @endif
                </div>
            </div>

            <div class="flex flex-col gap-2.5">
                <span class="text-xs font-bold uppercase tracking-widest text-white mb-1">{{ __('services.services') }}</span>
                @foreach($footerCats as $fCat)
                    <a href="{{ route('category.show', ['category' => $fCat->slug]) }}" wire:navigate class="text-sm text-slate-400 hover:text-sky-300 transition w-fit">
                        {{ $fCat->name }}
                    </a>
                @endforeach
            </div>

            <div class="flex flex-col gap-2.5">
                <span class="text-xs font-bold uppercase tracking-widest text-white mb-1">Client Area</span>
                <a href="{{ auth()->check() ? route('dashboard') : route('login') }}" wire:navigate class="text-sm text-slate-400 hover:text-sky-300 transition w-fit">
                    {{ auth()->check() ? __('navigation.dashboard') : __('navigation.login') }}
                </a>
                <a href="{{ route('services') }}" wire:navigate class="text-sm text-slate-400 hover:text-sky-300 transition w-fit">
                    {{ __('navigation.services') }}
                </a>
                <a href="{{ route('invoices') }}" wire:navigate class="text-sm text-slate-400 hover:text-sky-300 transition w-fit">
                    {{ __('navigation.invoices') }}
                </a>
                @if(!config('settings.tickets_disabled', false))
                <a href="{{ route('tickets') }}" wire:navigate class="text-sm text-slate-400 hover:text-sky-300 transition w-fit">
                    {{ __('navigation.tickets') }}
                </a>
                @endif
            </div>
        </div>

        <div class="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <div>{{ __('general.copyright', ['year' => date('Y'), 'app_name' => config('app.name')]) }}</div>
            <a href="https://paymenter.org" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#111318] border border-[#1e222b] text-slate-400 hover:text-white transition">
                <span>{{ __('general.powered_by') }}</span>
                <span class="font-bold text-slate-200">Paymenter</span>
            </a>
        </div>
    </div>
</footer>
