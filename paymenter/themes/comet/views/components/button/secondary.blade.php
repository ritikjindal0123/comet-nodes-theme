<button
    {{ $attributes->merge(['class' => 'cm-btn-ghost inline-flex items-center gap-2 justify-center text-sm font-semibold py-2.5 px-4 rounded-xl w-full transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50']) }}>
    @if (isset($type) && $type === 'submit')
        <div role="status" wire:loading>
            <x-ri-loader-5-fill aria-hidden="true" class="size-5 animate-spin" />
            <span class="sr-only">{{ __('common.loading') }}</span>
        </div>
        <div wire:loading.remove class="inline-flex items-center gap-2 justify-center">
            {{ $slot }}
        </div>
    @else
        {{ $slot }}
    @endif
</button>
