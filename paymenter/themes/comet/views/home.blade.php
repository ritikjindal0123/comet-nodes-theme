<div class="pb-8">
    {{-- Atmospheric Storefront Hero --}}
    <section class="cm-hero-section relative overflow-hidden">
        <div class="cm-hero-orb" aria-hidden="true"></div>
        <div class="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12 sm:pt-12 sm:pb-16 relative z-10 text-center">
            <div class="cm-pill-eyebrow mx-auto mb-5">
                <span class="cm-dot-pulse"></span>
                <span>{{ theme('hero_badge', 'NEXT-GEN CLOUD INFRASTRUCTURE') }}</span>
            </div>

            <h1 class="cm-hero-h1 mx-auto max-w-3xl">
                <span>{{ theme('hero_title', 'Power Your Project.') }}</span><br>
                <span class="cm-hero-accent">{{ theme('hero_highlight', "We'll Handle the Infrastructure.") }}</span>
            </h1>

            <p class="text-sm sm:text-base text-slate-400 max-w-2xl mx-auto mt-4 leading-relaxed">
                {{ theme('hero_subtitle', 'Everything you need to launch, manage, and scale your game servers, bots, and databases—powered by enterprise NVMe infrastructure.') }}
            </p>

            <div class="flex flex-col sm:flex-row items-center justify-center gap-3 mt-8 max-w-md mx-auto">
                <a href="#cm-services-grid" class="cm-btn-hero-primary w-full sm:w-auto px-7 py-3.5 text-sm font-bold">
                    <span>Explore Plans</span>
                    <x-ri-arrow-right-line class="size-4" />
                </a>
                @if(auth()->check())
                    <a href="{{ route('dashboard') }}" wire:navigate class="cm-btn-ghost w-full sm:w-auto px-7 py-3.5 text-sm font-semibold">
                        <span>Client Dashboard</span>
                    </a>
                @else
                    <a href="{{ route('login') }}" wire:navigate class="cm-btn-ghost w-full sm:w-auto px-7 py-3.5 text-sm font-semibold">
                        <span>Client Portal</span>
                    </a>
                @endif
            </div>
        </div>
    </section>

    {{-- Optional Admin Markdown Announcement --}}
    @if(trim((string) theme('home_page_text', '')) !== '')
    <section class="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 mb-10">
        <div class="cm-card p-6 sm:p-8">
            <article class="prose dark:prose-invert max-w-full">
                {!! Str::markdown(theme('home_page_text'), [
                    'allow_unsafe_links' => false,
                    'renderer' => ['soft_break' => "<br>"]
                ]) !!}
            </article>
        </div>
    </section>
    @endif

    {{-- Categories Showcase (Matches Reference Storefront Cards + Square Arrow CTA) --}}
    <section id="cm-services-grid" class="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 mt-4">
        <div class="text-center mb-8">
            <div class="cm-pill-eyebrow mx-auto mb-3">
                <span class="cm-dot-pulse"></span>
                <span>OUR SERVICES</span>
            </div>
            <h2 class="text-2xl sm:text-4xl font-bold text-white tracking-tight">Choose Your Platform.</h2>
            <p class="text-sm text-slate-400 max-w-xl mx-auto mt-2">
                Enterprise-grade infrastructure engineered to scale seamlessly with your community and workloads.
            </p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            @foreach ($categories as $category)
            <a href="{{ route('category.show', ['category' => $category->slug]) }}" wire:navigate class="cm-cat-card group">
                <div class="cm-cat-art">
                    @if ($category->image)
                        <img src="{{ Storage::url($category->image) }}" alt="{{ $category->name }}" class="w-full h-full object-cover object-center group-hover:scale-105 transition duration-500" />
                    @else
                        <div class="cm-cat-fallback">
                            <svg viewBox="0 0 400 220" class="w-full h-full opacity-55" fill="none">
                                <defs>
                                    <radialGradient id="cg{{ $loop->index }}" cx="75%" cy="35%" r="60%">
                                        <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.34"/>
                                        <stop offset="100%" stop-color="#0d111a" stop-opacity="0"/>
                                    </radialGradient>
                                </defs>
                                <rect width="400" height="220" fill="url(#cg{{ $loop->index }})"/>
                                <g stroke="#38bdf8" stroke-opacity="0.22" stroke-width="1.2">
                                    <rect x="235" y="34" width="120" height="38" rx="8"/>
                                    <rect x="235" y="84" width="120" height="38" rx="8"/>
                                    <rect x="235" y="134" width="120" height="38" rx="8"/>
                                </g>
                                <circle cx="256" cy="53" r="4" fill="#34d399"/>
                                <circle cx="256" cy="103" r="4" fill="#38bdf8"/>
                                <circle cx="256" cy="153" r="4" fill="#7dd3fc"/>
                            </svg>
                        </div>
                    @endif
                    <div class="cm-cat-scrim"></div>
                </div>

                <div class="cm-cat-body">
                    <div class="min-w-0 pr-2">
                        <h3 class="text-lg sm:text-xl font-bold text-white group-hover:text-sky-300 transition truncate">
                            {{ $category->name }}
                        </h3>
                        @if(theme('show_category_description', true) && $category->description)
                        <p class="text-xs sm:text-sm text-slate-400 mt-1 line-clamp-2">
                            {{ Str::limit(strip_tags($category->description), 90) }}
                        </p>
                        @endif
                    </div>
                    <span class="cm-sq-arrow shrink-0" aria-hidden="true">
                        <x-ri-arrow-right-line class="size-5" />
                    </span>
                </div>
            </a>
            @endforeach
        </div>
    </section>

    {{-- Infrastructure Bento Grid --}}
    @if(theme('show_infra_section', true))
    <section class="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 mt-16 sm:mt-20">
        <div class="text-center mb-9">
            <div class="cm-pill-eyebrow mx-auto mb-3">
                <span class="cm-dot-pulse"></span>
                <span>INFRASTRUCTURE</span>
            </div>
            <h2 class="text-2xl sm:text-4xl font-bold text-white tracking-tight">Built For Performance.</h2>
            <p class="text-sm text-slate-400 max-w-xl mx-auto mt-2">
                Next-gen cloud architecture engineered for speed, stability, and scale.
            </p>
        </div>

        @php
            $infraCards = [
                ['badge' => '10 Gbps Edge', 'title' => 'Sub-15ms Latency', 'desc' => 'Tier-1 routing paths and direct peering for fast, stutter-free gameplay worldwide.', 'icon' => 'ri-global-line'],
                ['badge' => '< 60s Boot', 'title' => 'Instant Auto-Deploy', 'desc' => 'Automated provisioning allocates RAM, NVMe, and network ports within seconds of checkout.', 'icon' => 'ri-flashlight-line'],
                ['badge' => 'Guaranteed', 'title' => '99.9% Uptime SLA', 'desc' => 'Redundant power feeds and automated node monitoring keep your services online 24/7.', 'icon' => 'ri-shield-check-line'],
                ['badge' => 'PCIe 4.0', 'title' => 'Enterprise Hardware', 'desc' => 'High-frequency compute cores paired with ultra-fast NVMe Gen4 storage for peak I/O.', 'icon' => 'ri-cpu-line'],
                ['badge' => 'Layer 7 Shield', 'title' => 'Anti-DDoS Protection', 'desc' => 'Always-on traffic filtering mitigates volumetric and protocol attacks without lag spikes.', 'icon' => 'ri-shield-keyhole-line'],
                ['badge' => '< 15m Avg', 'title' => '24/7 Human Support', 'desc' => 'Knowledgeable infrastructure engineers ready to assist via tickets and Discord.', 'icon' => 'ri-customer-service-2-line'],
            ];
        @endphp

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            @foreach($infraCards as $card)
            <div class="cm-infra-card">
                <div class="flex items-center justify-between gap-3 mb-4">
                    <div class="cm-infra-ico">
                        <x-dynamic-component :component="$card['icon']" class="size-5 text-sky-300" />
                    </div>
                    <span class="cm-edge-pill">
                        <span class="cm-dot-pulse"></span>
                        <span>{{ $card['badge'] }}</span>
                    </span>
                </div>
                <h3 class="text-base sm:text-lg font-bold text-white">{{ $card['title'] }}</h3>
                <p class="text-xs sm:text-sm text-slate-400 mt-1.5 leading-relaxed">{{ $card['desc'] }}</p>
            </div>
            @endforeach
        </div>
    </section>
    @endif

    {{-- Supported Technologies Ring Grid --}}
    @if(theme('show_tech_section', true))
    <section class="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 mt-16">
        <div class="text-center mb-8">
            <div class="cm-pill-eyebrow mx-auto mb-3">
                <span class="cm-dot-pulse"></span>
                <span>SUPPORTED PLATFORMS</span>
            </div>
            <h2 class="text-2xl sm:text-3xl font-bold text-white tracking-tight">Supported Technologies</h2>
            <p class="text-sm text-slate-400 max-w-lg mx-auto mt-2">
                Deploy your favorite game engines, runtime bots, and databases in one click.
            </p>
        </div>

        @php
            $techItems = [
                ['label' => 'Minecraft', 'sub' => 'Paper / Purpur / Fabric', 'color' => '#34d399'],
                ['label' => 'Node.js', 'sub' => 'Bots & Web Apps', 'color' => '#4ade80'],
                ['label' => 'Python', 'sub' => 'AI & Automation', 'color' => '#38bdf8'],
                ['label' => 'PostgreSQL', 'sub' => 'Managed SQL', 'color' => '#60a5fa'],
                ['label' => 'Redis', 'sub' => 'In-Memory Cache', 'color' => '#f87171'],
                ['label' => 'Docker', 'sub' => 'Isolated Containers', 'color' => '#7dd3fc'],
                ['label' => 'Rust', 'sub' => 'High-Perf Binaries', 'color' => '#fb923c'],
                ['label' => 'Go', 'sub' => 'Concurrent Services', 'color' => '#22d3ee'],
            ];
        @endphp

        <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            @foreach($techItems as $tech)
            <div class="cm-tech-tile">
                <span class="cm-tech-halo" style="border-color: {{ $tech['color'] }}38;">
                    <span class="cm-tech-dot" style="background: {{ $tech['color'] }}; box-shadow: 0 0 12px {{ $tech['color'] }}77;"></span>
                </span>
                <span class="text-xs font-bold text-white mt-2.5">{{ $tech['label'] }}</span>
                <span class="text-[10.5px] text-slate-500 mt-0.5">{{ $tech['sub'] }}</span>
            </div>
            @endforeach
        </div>
    </section>
    @endif

    {!! hook('pages.home') !!}
</div>
