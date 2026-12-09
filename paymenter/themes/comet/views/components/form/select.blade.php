@props([
    'name',
    'label' => null,
    'options' => [],
    'selected' => null,
    'multiple' => false,
    'required' => false,
    'divClass' => null,
    'hideRequiredIndicator' => false,
    'placeholder' => null,
])

<fieldset class="flex flex-col w-full {{ $divClass ?? '' }}">
    @if ($label)
    <label for="{{ $id ?? $name }}" class="cm-field-label mb-1.5">
        {{ $label }}
        @if ($required && !$hideRequiredIndicator)
        <span class="text-sky-300">*</span>
        @endif
    </label>
    @endif

    @if ($multiple)
        <select id="{{ $id ?? $name }}" multiple {{ $attributes->except(['options', 'id', 'name', 'multiple'])->merge(['class' => 'cm-field-select w-full']) }} name="{{ $name }}[]">
            @if (count($options) == 0 && $slot)
                {{ $slot }}
            @else
                @foreach ($options as $key => $option)
                    <option value="{{ gettype($options) == 'array' ? $option : $key }}" {{ ($selected && in_array($key, (array) $selected)) ? 'selected' : '' }}>
                        {{ $option }}
                    </option>
                @endforeach
            @endif
        </select>
        <p class="text-xs text-slate-400 mt-1">{{ __('common.select_multiple_tip') }}</p>
    @else
        <div class="cm-select-wrap relative"
             x-data="{
                 open: false,
                 items: [],
                 currentValue: '',
                 currentLabel: '',
                 refreshFromNative() {
                     const sel = this.$refs.nativeSelect;
                     if (!sel) return;
                     this.items = Array.from(sel.options).map(o => ({
                         value: o.value,
                         label: o.text.trim(),
                         disabled: o.disabled
                     }));
                     this.currentValue = sel.value;
                     const found = this.items.find(i => String(i.value) === String(this.currentValue));
                     this.currentLabel = found ? found.label : (this.items[0] ? this.items[0].label : @js($placeholder ?? 'Select option'));
                 },
                 init() {
                     this.refreshFromNative();
                     const obs = new MutationObserver(() => this.$nextTick(() => this.refreshFromNative()));
                     obs.observe(this.$refs.nativeSelect, { childList: true, subtree: true, attributes: true });
                     this.$refs.nativeSelect.addEventListener('change', () => this.refreshFromNative());
                 },
                 choose(val) {
                     this.currentValue = val;
                     this.$refs.nativeSelect.value = val;
                     this.$refs.nativeSelect.dispatchEvent(new Event('input', { bubbles: true }));
                     this.$refs.nativeSelect.dispatchEvent(new Event('change', { bubbles: true }));
                     this.refreshFromNative();
                     this.open = false;
                 }
             }"
             x-on:keydown.escape.window="open = false"
             x-on:click.outside="open = false">

            <select x-ref="nativeSelect" id="{{ $id ?? $name }}" {{ $attributes->except(['options', 'id', 'name', 'multiple', 'class', 'placeholder']) }} name="{{ $name }}" class="sr-only" tabindex="-1" aria-hidden="true">
                @if (count($options) == 0 && $slot)
                    {{ $slot }}
                @else
                    @foreach ($options as $key => $option)
                        <option value="{{ gettype($options) == 'array' ? $option : $key }}" {{ ($selected == $option) ? 'selected' : '' }}>
                            {{ $option }}
                        </option>
                    @endforeach
                @endif
            </select>

            <button type="button"
                @click="open = !open"
                :class="open ? 'is-open' : ''"
                class="cm-select-trigger w-full">
                <span class="truncate text-left" x-text="currentLabel"></span>
                <x-ri-arrow-down-s-line class="size-4 text-slate-400 shrink-0 transition-transform duration-200" ::class="open ? 'rotate-180 text-sky-300' : ''" />
            </button>

            <div x-show="open"
                 x-transition:enter="transition ease-out duration-150"
                 x-transition:enter-start="opacity-0 scale-95"
                 x-transition:enter-end="opacity-100 scale-100"
                 x-transition:leave="transition ease-in duration-100"
                 x-transition:leave-start="opacity-100 scale-100"
                 x-transition:leave-end="opacity-0 scale-95"
                 x-cloak
                 class="cm-select-menu">
                <template x-for="item in items" :key="item.value + '::' + item.label">
                    <button type="button"
                        @click="!item.disabled && choose(item.value)"
                        :disabled="item.disabled"
                        :class="String(currentValue) === String(item.value) ? 'is-active' : ''"
                        class="cm-select-opt">
                        <span class="truncate" x-text="item.label"></span>
                        <template x-if="String(currentValue) === String(item.value)">
                            <x-ri-check-line class="size-4 text-sky-300 shrink-0" />
                        </template>
                    </button>
                </template>
            </div>
        </div>
    @endif

    @error($name)
    <p class="text-rose-400 text-xs mt-1">{{ $message }}</p>
    @enderror
</fieldset>
