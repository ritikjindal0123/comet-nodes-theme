@props(['href', 'spa' => true])
<a href="{{ $href }}" {{ $attributes->merge(['class' => 'transition-colors ' . ($href === request()->url() ? 'text-sky-300 font-semibold' : '')]) }} @if($spa) wire:navigate @endif>
    {{ $slot }}
</a>
