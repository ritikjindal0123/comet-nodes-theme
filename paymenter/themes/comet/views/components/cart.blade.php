@if($cartCount > 0)
<a href="{{ route('cart') }}" wire:navigate class="relative w-9 h-9 flex items-center justify-center rounded-xl border border-[#1e222b] bg-[#141821] text-slate-200 hover:border-sky-400/50 transition" aria-label="Cart">
    <x-ri-shopping-bag-4-fill class="size-4" />
    <span class="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 inline-flex items-center justify-center text-[10px] font-bold text-[#06111c] bg-[#7dd3fc] rounded-full ring-2 ring-[#0c0e12]">
        {{ $cartCount }}
    </span>
</a>
@endif
