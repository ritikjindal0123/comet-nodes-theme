<div class="flex flex-col gap-1.5">
    @foreach (\App\Classes\Navigation::getLinks() as $nav)
        @if (!empty($nav['children']))
            <div x-data="{ activeAccordion: {{ !empty($nav['active']) ? 'true' : 'false' }} }" class="w-full lg:hidden">
                <button @click="activeAccordion = !activeAccordion"
                    class="cm-side-btn {{ !empty($nav['active']) ? 'text-white' : '' }}">
                    <span class="flex items-center gap-2.5">
                        @isset($nav['icon'])
                            <x-dynamic-component :component="$nav['icon']" class="size-4 shrink-0" />
                        @endisset
                        <span>{{ $nav['name'] }}</span>
                    </span>
                    <x-ri-arrow-down-s-line x-bind:class="{ 'rotate-180': activeAccordion }" class="size-4 opacity-60 transition-transform duration-200" />
                </button>
                <div x-show="activeAccordion" x-collapse x-cloak class="pl-7 pr-2 py-1 flex flex-col gap-1">
                    @foreach ($nav['children'] as $child)
                        <a href="{{ $child['url'] }}" @if($child['spa'] ?? true) wire:navigate @endif
                           class="cm-side-sub {{ !empty($child['active']) ? 'active' : '' }}">
                            {{ $child['name'] }}
                        </a>
                    @endforeach
                </div>
            </div>
        @else
            <a href="{{ $nav['url'] }}" @if($nav['spa'] ?? true) wire:navigate @endif
               class="cm-side-btn lg:hidden {{ !empty($nav['active']) ? 'cm-side-active' : '' }}">
                <span class="flex items-center gap-2.5">
                    @isset($nav['icon'])
                        <x-dynamic-component :component="$nav['icon']" class="size-4 shrink-0" />
                    @endisset
                    <span>{{ $nav['name'] }}</span>
                </span>
            </a>
        @endif
    @endforeach

    @if(auth()->check())
        <div class="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 px-3 pt-2 pb-1">
            Client Area
        </div>
        @foreach (\App\Classes\Navigation::getDashboardLinks() as $nav)
            @if (!empty($nav['children']))
                <div x-data="{ activeAccordion: {{ !empty($nav['active']) ? 'true' : 'false' }} }" class="w-full">
                    <button @click="activeAccordion = !activeAccordion"
                        class="cm-side-btn {{ !empty($nav['active']) ? 'text-sky-300' : '' }}">
                        <span class="flex items-center gap-2.5">
                            @isset($nav['icon'])
                                <x-dynamic-component :component="$nav['icon']" class="size-4 shrink-0" />
                            @endisset
                            <span>{{ $nav['name'] }}</span>
                        </span>
                        <x-ri-arrow-down-s-line x-bind:class="{ 'rotate-180': activeAccordion }" class="size-4 opacity-60 transition-transform duration-200" />
                    </button>
                    <div x-show="activeAccordion" x-collapse x-cloak class="pl-7 pr-2 py-1 flex flex-col gap-1">
                        @foreach ($nav['children'] as $child)
                            @if ($child['condition'] ?? true)
                            <a href="{{ $child['url'] }}" @if($child['spa'] ?? true) wire:navigate @endif
                               class="cm-side-sub {{ !empty($child['active']) ? 'active' : '' }}">
                                {{ $child['name'] }}
                            </a>
                            @endif
                        @endforeach
                    </div>
                </div>
            @else
                <a href="{{ $nav['url'] }}" @if($nav['spa'] ?? true) wire:navigate @endif
                   class="cm-side-btn {{ !empty($nav['active']) ? 'cm-side-active' : '' }}">
                    <span class="flex items-center gap-2.5">
                        @isset($nav['icon'])
                            <x-dynamic-component :component="$nav['icon']" class="size-4 shrink-0" />
                        @endisset
                        <span>{{ $nav['name'] }}</span>
                    </span>
                </a>
            @endif
            @isset($nav['separator'])
                <div class="h-px bg-[#1e222b] my-1.5 mx-2"></div>
            @endisset
        @endforeach

        @if(theme('panel_url'))
            <div class="h-px bg-[#1e222b] my-1.5 mx-2"></div>
            <a href="{{ theme('panel_url') }}" target="_blank" rel="noopener noreferrer" class="cm-side-btn">
                <span class="flex items-center gap-2.5">
                    <x-ri-terminal-box-line class="size-4 shrink-0 text-sky-400" />
                    <span>Game Panel</span>
                </span>
                <x-ri-external-link-line class="size-3.5 opacity-50" />
            </a>
        @endif
    @endif
</div>
