<aside id="main-aside" class="cm-aside w-64 h-screen hidden lg:flex flex-col justify-between border-e border-[#1e222b] bg-[#0c0e12] fixed top-0 left-0 rtl:right-0 z-30 pt-4 pb-4 px-3">
    <div class="flex flex-col gap-4 min-h-0 flex-1">
        <a href="{{ route('home') }}" wire:navigate class="flex items-center gap-2.5 px-3 py-2">
            @if(!empty(config('settings.logo')) || !empty(config('settings.logo_dark')))
                <x-logo class="h-7 w-auto" />
            @else
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <polygon points="3,6 17,12 9,19" fill="#38bdf8"/>
                    <circle cx="15.5" cy="12" r="4" fill="#e0f2fe"/>
                </svg>
            @endif
            @if(theme('logo_display', 'logo-and-name') != 'logo-only')
                <span class="cm-brand-wordmark text-sm">{{ strtoupper(config('app.name')) }}</span>
            @endif
        </a>

        <div class="flex-1 overflow-y-auto pr-0.5">
            <x-navigation.sidebar-links />
        </div>
    </div>

    @if(auth()->check())
    @php($accountUrl = \Illuminate\Support\Facades\Route::has('client.account') ? route('client.account') : route('account'))
    <div class="pt-3 border-t border-[#1e222b]">
        <a href="{{ $accountUrl }}" wire:navigate class="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-[#111318] border border-[#1e222b] hover:border-sky-400/35 transition">
            <div class="flex items-center gap-2.5 min-w-0">
                <img src="{{ auth()->user()->avatar }}" class="size-9 rounded-full border border-sky-400/30 shrink-0" alt="{{ auth()->user()->name }}" />
                <div class="min-w-0">
                    <div class="text-xs font-semibold text-white truncate">{{ auth()->user()->name }}</div>
                    <div class="text-[11px] text-slate-400 truncate">{{ auth()->user()->email }}</div>
                </div>
            </div>
            <x-ri-settings-3-line class="size-4 text-slate-400 shrink-0" />
        </a>
    </div>
    @endif
</aside>
