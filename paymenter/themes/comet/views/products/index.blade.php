<div class="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
    {{-- Category Header --}}
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div class="flex items-start gap-3.5">
            @if ($category->image)
                <img src="{{ Storage::url($category->image) }}" alt="{{ $category->name }}" class="w-12 h-12 rounded-xl object-cover border border-[#1e222b] shrink-0" />
            @else
                <div class="w-12 h-12 rounded-xl bg-[#141821] border border-[#1e222b] flex items-center justify-center text-sky-300 shrink-0">
                    <x-ri-server-line class="size-6" />
                </div>
            @endif
            <div>
                <h1 class="text-2xl sm:text-3xl font-bold text-white tracking-tight">{{ $category->name }}</h1>
                @if(theme('show_category_description', true) && $category->description)
                    <div class="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl prose dark:prose-invert prose-p:my-0">
                        {!! $category->description !!}
                    </div>
                @endif
            </div>
        </div>
    </div>

    {{-- Horizontal Category Filter Pills --}}
    <div class="flex flex-wrap items-center gap-2 mb-8">
        @foreach ($categories as $ccategory)
            <a href="{{ route('category.show', ['category' => $ccategory->slug]) }}" wire:navigate
               class="cm-cat-pill {{ $category->id == $ccategory->id ? 'active' : '' }}">
                {{ $ccategory->name }}
            </a>
        @endforeach
    </div>

    {{-- Child Categories Grid (e.g. Budget Tier / Standard Tier) --}}
    @if (count($childCategories) >= 1)
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-8">
        @foreach ($childCategories as $childCategory)
        <a href="{{ route('category.show', ['category' => $childCategory->slug]) }}" wire:navigate class="cm-cat-card group">
            <div class="cm-cat-art">
                @if ($childCategory->image)
                    <img src="{{ Storage::url($childCategory->image) }}" alt="{{ $childCategory->name }}" class="w-full h-full object-cover object-center group-hover:scale-105 transition duration-500" />
                @else
                    <div class="cm-cat-fallback"></div>
                @endif
                <div class="cm-cat-scrim"></div>
            </div>
            <div class="cm-cat-body">
                <div class="min-w-0 pr-2">
                    <h2 class="text-lg font-bold text-white group-hover:text-sky-300 transition truncate">{{ $childCategory->name }}</h2>
                    @if(theme('show_category_description', true) && $childCategory->description)
                        <p class="text-xs text-slate-400 mt-1 line-clamp-2">{{ Str::limit(strip_tags($childCategory->description), 90) }}</p>
                    @endif
                </div>
                <span class="cm-sq-arrow shrink-0"><x-ri-arrow-right-line class="size-5" /></span>
            </div>
        </a>
        @endforeach
    </div>
    @endif

    {{-- Products Plans Grid (Matches Reference Tier Plan Cards with Starting Price + Square Arrow) --}}
    @if (count($products) > 0)
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        @foreach ($products as $product)
        @php
            $outOfStock = ($product->stock === 0);
            $canCheckout = (!$outOfStock && $product->price()->available);
            $primaryUrl = ($canCheckout && theme('direct_checkout', true))
                ? route('products.checkout', ['category' => $product->category, 'product' => $product->slug])
                : route('products.show', ['category' => $product->category, 'product' => $product->slug]);
        @endphp
        <div class="cm-plan-card group {{ $outOfStock ? 'opacity-80' : '' }}">
            <a href="{{ $primaryUrl }}" wire:navigate class="cm-plan-banner block relative overflow-hidden">
                @if ($product->image)
                    <img src="{{ Storage::url($product->image) }}" alt="{{ $product->name }}" class="w-full h-full object-cover object-center group-hover:scale-105 transition duration-500" />
                @else
                    <div class="cm-plan-fallback">
                        <svg viewBox="0 0 400 200" class="w-full h-full opacity-50" fill="none">
                            <defs>
                                <radialGradient id="pg{{ $loop->index }}" cx="82%" cy="35%" r="65%">
                                    <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.34"/>
                                    <stop offset="100%" stop-color="#111318" stop-opacity="0"/>
                                </radialGradient>
                            </defs>
                            <rect width="400" height="200" fill="url(#pg{{ $loop->index }})"/>
                            <path d="M295 45 L345 72 L345 128 L295 155 L245 128 L245 72 Z" stroke="#38bdf8" stroke-opacity="0.28" stroke-width="1.6" fill="#0d1320" fill-opacity="0.5"/>
                        </svg>
                    </div>
                @endif
                <div class="cm-plan-scrim"></div>

                <div class="relative z-10 h-full flex flex-col justify-end p-5">
                    @php
                        $isPopularPlan = str_contains($product->name, '★') || stripos((string) $product->description, 'popular') !== false;
                        $isCustomPlan = stripos($product->name, 'custom') !== false;
                        $cleanPlanName = trim(str_replace('★', '', $product->name));
                    @endphp
                    <div class="flex items-center gap-2 flex-wrap">
                        <h2 class="text-xl font-bold text-white leading-snug">{{ $cleanPlanName }}</h2>
                        @if($isPopularPlan)
                            <span class="cm-badge cm-badge-amber text-[10px] uppercase tracking-wider">★ Popular</span>
                        @elseif($isCustomPlan)
                            <span class="cm-badge cm-badge-cyan text-[10px] uppercase tracking-wider">Custom</span>
                        @endif
                    </div>

                    <div class="flex items-end justify-between gap-3 mt-2.5">
                        <div>
                            <div class="text-[10px] font-bold uppercase tracking-widest text-slate-400">STARTING AT</div>
                            <div class="text-2xl font-extrabold text-white tracking-tight mt-0.5">
                                {{ $product->price()->formatted->price }}
                            </div>
                        </div>

                        @if($outOfStock)
                            <span class="px-3 py-1.5 rounded-xl bg-rose-950/80 border border-rose-500/40 text-rose-300 text-xs font-bold">
                                {{ __('product.out_of_stock', ['product' => '']) ?: 'Out of stock' }}
                            </span>
                        @else
                            <span class="cm-sq-arrow shrink-0">
                                <x-ri-arrow-right-line class="size-5" />
                            </span>
                        @endif
                    </div>
                </div>
            </a>

            <div class="p-4 border-t border-[#1e222b] bg-[#111318] flex items-center justify-between gap-3 mt-auto">
                <p class="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                    {{ $product->description ? Str::limit(trim(strip_tags($product->description)), 105) : 'Instant deployment • Enterprise NVMe SSD • DDoS protected' }}
                </p>
                @if ($canCheckout)
                <a href="{{ route('products.checkout', ['category' => $category, 'product' => $product->slug]) }}" wire:navigate
                   class="w-9 h-9 rounded-xl bg-[#161b24] border border-[#232936] hover:border-sky-400/50 text-slate-200 hover:text-sky-300 flex items-center justify-center shrink-0 transition"
                   title="{{ __('product.add_to_cart') }}">
                    <x-ri-shopping-bag-4-fill class="size-4" />
                </a>
                @endif
            </div>
        </div>
        @endforeach
    </div>
    @elseif(count($childCategories) === 0)
    <div class="cm-card p-8 text-center text-slate-400 text-sm">
        No plans available in this category yet.
    </div>
    @endif
</div>
