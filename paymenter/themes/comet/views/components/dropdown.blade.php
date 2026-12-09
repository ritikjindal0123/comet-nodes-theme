@props([
    'width' => null,
    'content' => null,
    'trigger' => null,
    'showArrow' => true,
])
<div class="relative" x-data="{
    open: false,
    alignRight: false,
    checkPosition() {
        this.$nextTick(() => {
            if (!this.$refs.dropdown) return;
            const rect = this.$refs.dropdown.getBoundingClientRect();
            const triggerRect = this.$el.getBoundingClientRect();
            this.alignRight = (triggerRect.left + rect.width > window.innerWidth - 12) || (triggerRect.right > window.innerWidth * 0.55);
        });
    }
}" x-init="$watch('open', v => { if (v) checkPosition(); })">

    <button
        type="button"
        class="flex flex-row items-center gap-1 text-sm font-semibold whitespace-nowrap text-slate-200 hover:text-white transition"
        x-on:click="open = !open">
        {{ $trigger }}
        @if($showArrow)
        <x-ri-arrow-down-s-line x-bind:class="{ 'rotate-180': open }"
            class="md:block hidden size-4 text-slate-400 transition-transform duration-200" />
        @endif
    </button>

    <div x-ref="dropdown"
        class="cm-dropdown-box absolute mt-2.5 {{ $width ?? 'w-56' }} z-50"
        :class="alignRight ? 'right-0' : 'left-0'"
        x-show="open"
        x-transition:enter="transition ease-out duration-150"
        x-transition:enter-start="opacity-0 scale-95"
        x-transition:enter-end="opacity-100 scale-100"
        x-transition:leave="transition ease-in duration-100"
        x-transition:leave-start="opacity-100 scale-100"
        x-transition:leave-end="opacity-0 scale-95"
        x-on:click.outside="open = false"
        x-cloak>
        {{ $content }}
    </div>
</div>
