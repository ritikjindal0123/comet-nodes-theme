<button
    {{ $attributes->merge(['class' => 'cm-btn-cyan inline-flex items-center gap-2 justify-center text-sm font-semibold py-2.5 px-4 rounded-xl w-full transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50']) }}>
    @if (isset($type) && $type === 'submit')
        <div role="status" wire:loading {{ $attributes->only('wire:target') }}>
            <x-ri-loader-5-fill aria-hidden="true" class="size-5 animate-spin" />
            <span class="sr-only">{{ __('common.loading') }}</span>
        </div>
        <div wire:loading.remove {{ $attributes->only('wire:target') }} class="inline-flex items-center gap-2 justify-center">
            {{ $slot }}
        </div>
    @else
        {{ $slot }}
    @endif
</button>
