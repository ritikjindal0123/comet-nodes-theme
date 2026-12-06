@php
    $hasClientLogo = !empty(config('settings.logo')) || !empty(config('settings.logo_dark'));
@endphp
<nav class="cm-nav-wrap fixed top-0 left-0 right-0 z-40 px-3 sm:px-6 pt-3 pointer-events-none">
    <div
        x-data="{
            slideOverOpen: false,
            hasAside: !!document.getElementById('main-aside')
        }"
        x-init="$watch('slideOverOpen', value => { document.documentElement.style.overflow = value ? 'hidden' : '' })"
        class="cm-nav-pill pointer-events-auto mx-auto transition-all duration-200"
        :class="hasAside ? 'cm-nav-with-aside lg:ml-64' : 'max-w-[1380px]'"
    >
        <div class="flex flex-row items-center justify-between h-14 px-4 sm:px-5">
            <div class="flex flex-row items-center gap-3 min-w-0">
                @if(request()->routeIs('dashboard', 'services*', 'invoices*', 'tickets*', 'account*', 'client.account*'))
                <button
                    @click="slideOverOpen = !slideOverOpen"
                    class="w-9 h-9 flex lg:hidden items-center justify-center rounded-xl border border-[#1e222b] bg-[#141821] text-slate-200 hover:border-sky-400/50 transition shrink-0"
                    aria-label="Menu"
                >
                    <x-ri-menu-2-fill class="size-4" />
                </button>
                @endif

                <a href="{{ route('home') }}" class="flex flex-row items-center gap-2.5 min-w-0" wire:navigate>
                    @if($hasClientLogo)
                        <x-logo class="h-7 w-auto shrink-0" />
                    @else
                        <span class="cm-brand-glyph shrink-0" aria-hidden="true">
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                                <polygon points="3,6 17,12 9,19" fill="#38bdf8"/>
                                <circle cx="15.5" cy="12" r="4" fill="#e0f2fe"/>
                            </svg>
                        </span>
                    @endif
                    @if(theme('logo_display', 'logo-and-name') != 'logo-only')
                        <span class="cm-brand-wordmark truncate">{{ config('app.name') }}</span>
                    @endif
                </a>

                <div class="hidden lg:flex flex-row items-center gap-1 ml-5">
                    @foreach (\App\Classes\Navigation::getLinks() as $nav)
                        @if (isset($nav['children']) && count($nav['children']) > 0)
                            <div class="relative">
                                <x-dropdown>
                                    <x-slot:trigger>
                                        <span class="cm-top-link {{ !empty($nav['active']) ? 'active' : '' }}">
                                            <span>{{ $nav['name'] }}</span>
                                            <x-ri-arrow-down-s-line class="size-3.5 opacity-60" />
                                        </span>
                                    </x-slot:trigger>
                                    <x-slot:content>
                                        <div class="cm-dd-panel">
                                            @foreach ($nav['children'] as $child)
                                                <x-navigation.link
                                                    :href="$child['url']"
                                                    :spa="isset($child['spa']) ? $child['spa'] : true"
                                                    class="cm-dd-item {{ !empty($child['active']) ? 'text-sky-300 font-semibold' : '' }}">
                                                    {{ $child['name'] }}
                                                </x-navigation.link>
                                            @endforeach
                                        </div>
                                    </x-slot:content>
                                </x-dropdown>
                            </div>
                        @else
                            <x-navigation.link
                                :href="$nav['url']"
                                :spa="isset($nav['spa']) ? $nav['spa'] : true"
                                class="cm-top-link {{ !empty($nav['active']) ? 'active' : '' }}">
                                {{ $nav['name'] }}
                            </x-navigation.link>
                        @endif
                    @endforeach
                </div>
            </div>

            <div class="flex flex-row items-center gap-1.5 sm:gap-2 shrink-0">
                <livewire:components.cart />

                <div class="hidden md:flex items-center gap-1">
                    <livewire:components.locale-switch />
                </div>

                @if(auth()->check())
                    <livewire:components.notifications />
                    <div class="relative">
                        <x-dropdown :showArrow="false">
                            <x-slot:trigger>
                                <button type="button" class="cm-avatar-btn" aria-label="Account menu">
                                    <img src="{{ auth()->user()->avatar }}" class="size-8 rounded-full object-cover border border-sky-400/30" alt="{{ auth()->user()->name }}" />
                                </button>
                            </x-slot:trigger>
                            <x-slot:content>
                                <div class="cm-dd-panel min-w-[210px]">
                                    <div class="px-3 py-2.5 border-b border-[#1e222b] mb-1">
                                        <div class="text-sm font-semibold text-white truncate">{{ auth()->user()->name }}</div>
                                        <div class="text-xs text-slate-400 truncate">{{ auth()->user()->email }}</div>
                                    </div>
                                    @foreach (\App\Classes\Navigation::getAccountDropdownLinks() as $nav)
                                        <x-navigation.link :href="$nav['url']" :spa="isset($nav['spa']) ? $nav['spa'] : true" class="cm-dd-item">
                                            {{ $nav['name'] }}
                                        </x-navigation.link>
                                    @endforeach
                                    <div class="border-t border-[#1e222b] mt-1 pt-1">
                                        <livewire:auth.logout />
                                    </div>
                                </div>
                            </x-slot:content>
                        </x-dropdown>
                    </div>
                @else
                    <div class="hidden lg:flex flex-row items-center gap-2 ml-1">
                        <a href="{{ route('login') }}" wire:navigate class="cm-btn-ghost text-xs px-3.5 py-2">
                            {{ __('navigation.login') }}
                        </a>
                        @if(!config('settings.registration_disabled', false))
                        <a href="{{ route('register') }}" wire:navigate class="cm-btn-cyan text-xs px-4 py-2">
                            {{ __('navigation.register') }}
                        </a>
                        @endif
                    </div>
                @endif

                @if(!request()->routeIs('dashboard', 'services*', 'invoices*', 'tickets*', 'client.account*'))
                <button
                    @click="slideOverOpen = !slideOverOpen"
                    class="relative w-9 h-9 flex lg:hidden items-center justify-center rounded-xl border border-[#1e222b] bg-[#141821] text-slate-200 hover:border-sky-400/50 transition"
                    aria-label="Toggle Menu">
                    <span x-show="!slideOverOpen"><x-ri-menu-fill class="size-4" /></span>
                    <span x-show="slideOverOpen" x-cloak><x-ri-close-fill class="size-4" /></span>
                </button>
                @endif
            </div>
        </div>

        <template x-teleport="body">
            <div
                x-show="slideOverOpen"
                @keydown.window.escape="slideOverOpen=false"
                x-cloak
                class="fixed inset-0 z-[120] lg:hidden"
                aria-modal="true"
                tabindex="-1"
            >
                <div
                    x-show="slideOverOpen"
                    x-transition.opacity.duration.200ms
                    @click="slideOverOpen = false"
                    class="absolute inset-0 bg-black/75 backdrop-blur-sm"
                ></div>

                <div
                    x-show="slideOverOpen"
                    x-transition:enter="transition ease-out duration-250"
                    x-transition:enter-start="-translate-x-full opacity-80"
                    x-transition:enter-end="translate-x-0 opacity-100"
                    x-transition:leave="transition ease-in duration-200"
                    x-transition:leave-start="translate-x-0 opacity-100"
                    x-transition:leave-end="-translate-x-full opacity-80"
                    class="relative w-[84%] max-w-[310px] h-full bg-[#0c0e12] border-r border-[#1e222b] rounded-r-3xl shadow-2xl flex flex-col justify-between p-4 overflow-y-auto"
                >
                    <div class="flex flex-col gap-3 min-h-0">
                        <div class="flex items-center justify-between px-2 pb-3 border-b border-[#1e222b]">
                            <a href="{{ route('home') }}" wire:navigate class="flex items-center gap-2.5">
                                @if($hasClientLogo)
                                    <x-logo class="h-7 w-auto" />
                                @else
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                        <polygon points="3,6 17,12 9,19" fill="#38bdf8"/>
                                        <circle cx="15.5" cy="12" r="4" fill="#e0f2fe"/>
                                    </svg>
                                @endif
                                <span class="cm-brand-wordmark text-sm">{{ strtoupper(config('app.name')) }}</span>
                            </a>
                            <button @click="slideOverOpen = false" class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-[#171b24]" aria-label="Close">
                                <x-ri-close-line class="size-5" />
                            </button>
                        </div>

                        <div class="flex-1 overflow-y-auto" @click="if($event.target.closest('a')) slideOverOpen=false">
                            <x-navigation.sidebar-links />
                        </div>
                    </div>

                    <div class="pt-3 mt-3 border-t border-[#1e222b]">
                        <div class="mb-3 px-1">
                            <livewire:components.locale-switch />
                        </div>
                        @if(auth()->check())
                            @php($accountUrl = \Illuminate\Support\Facades\Route::has('client.account') ? route('client.account') : route('account'))
                            <div class="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-[#111318] border border-[#1e222b]">
                                <a href="{{ $accountUrl }}" wire:navigate class="flex items-center gap-2.5 min-w-0">
                                    <img src="{{ auth()->user()->avatar }}" class="size-9 rounded-full border border-sky-400/30 shrink-0" alt="avatar" />
                                    <div class="min-w-0">
                                        <div class="text-xs font-bold text-white truncate">{{ auth()->user()->name }}</div>
                                        <div class="text-[11px] text-slate-400 truncate">{{ auth()->user()->email }}</div>
                                    </div>
                                </a>
                                <a href="{{ $accountUrl }}" wire:navigate class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white">
                                    <x-ri-settings-3-line class="size-4" />
                                </a>
                            </div>
                        @else
                            <div class="flex flex-col gap-2">
                                @if(!config('settings.registration_disabled', false))
                                <a href="{{ route('register') }}" wire:navigate class="cm-btn-cyan w-full py-2.5 text-center text-sm justify-center">
                                    <span>{{ __('navigation.register') }}</span>
                                    <x-ri-arrow-right-s-line class="size-4" />
                                </a>
                                @endif
                                <a href="{{ route('login') }}" wire:navigate class="cm-btn-ghost w-full py-2.5 text-center text-sm justify-center">
                                    {{ __('navigation.login') }}
                                </a>
                            </div>
                        @endif
                    </div>
                </div>
            </div>
        </template>
    </div>
</nav>
