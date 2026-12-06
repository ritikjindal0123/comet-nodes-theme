<div class="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
    <div class="mb-4">
        <a href="{{ route('category.show', ['category' => $category->slug]) }}" wire:navigate class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-sky-300 transition">
            <x-ri-arrow-left-line class="size-4" />
            <span>Back to {{ $category->name }}</span>
        </a>
    </div>

    <div class="cm-card p-6 sm:p-8 grid grid-cols-1 @if($product->image) lg:grid-cols-2 gap-8 @endif">
        @if ($product->image)
        <div class="rounded-2xl bg-[#0a0c10] border border-[#1e222b] overflow-hidden flex items-center justify-center p-4">
            <img src="{{ Storage::url($product->image) }}" alt="{{ $product->name }}" class="w-full max-h-80 object-contain rounded-xl" />
        </div>
        @endif

        <div class="flex flex-col">
            <div class="flex flex-wrap items-center gap-2 mb-3">
                @if ($product->stock === 0)
                    <span class="cm-badge cm-badge-red">{{ __('product.out_of_stock', ['product' => $product->name]) }}</span>
                @elseif($product->stock > 0)
                    <span class="cm-badge cm-badge-green">{{ __('product.in_stock') }} ({{ $product->stock }})</span>
                @else
                    <span class="cm-badge cm-badge-cyan">Instant Activation</span>
                @endif
            </div>

            <h1 class="text-2xl sm:text-3xl font-bold text-white tracking-tight">{{ $product->name }}</h1>
            <div class="text-2xl font-extrabold text-sky-300 mt-2">
                {{ $product->price()->formatted->price }}
            </div>

            @if($product->description)
            <article class="my-5 prose dark:prose-invert max-w-none text-slate-300 text-sm">
                {!! $product->description !!}
            </article>
            @endif

            @if ($product->stock !== 0 && $product->price()->available)
            <div class="mt-auto pt-4 flex flex-wrap gap-3">
                <a href="{{ route('products.checkout', ['category' => $category, 'product' => $product->slug]) }}" wire:navigate class="flex-1 min-w-[200px]">
                    <x-button.primary class="py-3">
                        <x-ri-shopping-bag-4-fill class="size-4" />
                        <span>{{ __('product.add_to_cart') }}</span>
                    </x-button.primary>
                </a>
            </div>
            @endif
        </div>
    </div>
</div>
