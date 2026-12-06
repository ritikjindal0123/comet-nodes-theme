<div class="flex flex-col gap-2">
    @switch($config->type)
        @case('select')
            <div class="flex flex-col gap-1.5">
                <label for="{{ $name }}" class="cm-field-label">
                    {{ __($config->label ?? $config->name) }}
                    @if(!empty($config->required))<span class="text-sky-300">*</span>@endif
                </label>
                <div class="relative">
                    <select id="{{ $name }}" name="{{ $name }}" wire:model.live="{{ $name }}"
                        class="cm-field-select w-full">
                        @if(!empty($config->placeholder))
                            <option value="">{{ $config->placeholder }}</option>
                        @endif
                        {{ $slot }}
                    </select>
                </div>
            </div>
        @break

        @case('slider')
            @php
                $sliderChildren = $config->children ?? collect();
                $sliderCount = $sliderChildren->count();
                $midIdx = $sliderCount > 2 ? (int) floor(($sliderCount - 1) / 2) : -1;
            @endphp
            <div x-data="{
                options: @js($sliderChildren->values()->map(fn($child) => [
                    'option' => $child->name,
                    'value' => $child->id,
                    'price' => ($showPriceTag && $child->price(billing_period: $plan->billing_period, billing_unit: $plan->billing_unit)->available)
                        ? (string) $child->price(billing_period: $plan->billing_period, billing_unit: $plan->billing_unit)
                        : ''
                ])),
                showPriceTag: @js($showPriceTag),
                selectedOption: 0,
                backendOption: $wire.entangle('{{ $name }}').live,
                progressOption: '0%',

                init() {
                    const initialValue = this.$wire.get('{{ $name }}');
                    const foundIndex = this.options.findIndex(opt => opt.value == initialValue);
                    if (foundIndex !== -1) {
                        this.selectedOption = foundIndex;
                    }
                    this.updateSliderVisuals();
                    $watch('selectedOption', Alpine.debounce(() => {
                        if (this.options[this.selectedOption]) {
                            this.backendOption = this.options[this.selectedOption].value;
                        }
                    }, 220));
                },

                updateSliderVisuals() {
                    const denom = Math.max(1, this.options.length - 1);
                    this.progressOption = `${(this.selectedOption / denom) * 100}%`;
                },

                setOptionValue(index) {
                    this.selectedOption = parseInt(index, 10) || 0;
                    this.updateSliderVisuals();
                }
            }" class="cm-slider-box" wire:ignore>
                <div class="flex items-center justify-between gap-3 mb-3">
                    <label for="{{ $name }}" class="text-sm font-semibold text-white">
                        {{ __($config->label ?? $config->name) }}
                    </label>
                    <div class="cm-slider-pill">
                        <span x-text="options[selectedOption] ? options[selectedOption].option : ''"></span>
                        <template x-if="showPriceTag && options[selectedOption] && options[selectedOption].price">
                            <span class="text-sky-300 font-bold ml-1.5" x-text="'· ' + options[selectedOption].price"></span>
                        </template>
                    </div>
                </div>

                <div class="relative py-1">
                    <input
                        class="cm-range-input w-full"
                        type="range"
                        min="0"
                        :max="Math.max(0, options.length - 1)"
                        x-model="selectedOption"
                        @input="setOptionValue(selectedOption)"
                        :style="`--cm-progress: ${progressOption};`"
                        aria-label="{{ $config->label ?? $config->name }}"
                        name="{{ $name }}"
                        id="{{ $name }}"
                    />
                </div>

                @if($sliderCount > 0)
                <div class="flex items-center justify-between gap-2 mt-2 text-xs text-slate-400">
                    @if($sliderCount <= 4)
                        @foreach($sliderChildren->values() as $child)
                            <button type="button" @click="setOptionValue({{ $loop->index }})"
                                :class="selectedOption == {{ $loop->index }} ? 'text-sky-300 font-semibold' : 'text-slate-500 hover:text-slate-300'"
                                class="transition text-center">
                                {{ $child->name }}
                            </button>
                        @endforeach
                    @else
                        <button type="button" @click="setOptionValue(0)"
                            :class="selectedOption == 0 ? 'text-sky-300 font-semibold' : 'text-slate-500 hover:text-slate-300'"
                            class="transition">
                            {{ $sliderChildren->values()[0]->name }}
                        </button>
                        @if($midIdx > 0)
                        <button type="button" @click="setOptionValue({{ $midIdx }})"
                            :class="selectedOption == {{ $midIdx }} ? 'text-sky-300 font-semibold' : 'text-slate-500 hover:text-slate-300'"
                            class="transition">
                            {{ $sliderChildren->values()[$midIdx]->name }}
                        </button>
                        @endif
                        <button type="button" @click="setOptionValue({{ $sliderCount - 1 }})"
                            :class="selectedOption == {{ $sliderCount - 1 }} ? 'text-sky-300 font-semibold' : 'text-slate-500 hover:text-slate-300'"
                            class="transition">
                            {{ $sliderChildren->values()[$sliderCount - 1]->name }}
                        </button>
                    @endif
                </div>
                @endif
            </div>
        @break

        @case('text')
        @case('number')
            <div class="flex flex-col gap-1.5">
                <label for="{{ $name }}" class="cm-field-label">
                    {{ __($config->label ?? $config->name) }}
                    @if(!empty($config->required))<span class="text-sky-300">*</span>@endif
                </label>
                <input
                    type="{{ $config->type }}"
                    id="{{ $name }}"
                    name="{{ $name }}"
                    wire:model.live="{{ $name }}"
                    placeholder="{{ $config->placeholder ?? ('Enter ' . strtolower($config->label ?? $config->name)) }}"
                    class="cm-field-input w-full"
                    @if(!empty($config->required)) required @endif
                />
            </div>
        @break

        @case('checkbox')
            @php
                $addonChild = isset($config->children) ? $config->children->first() : null;
                $addonPrice = ($addonChild && !empty($showPriceTag) && isset($plan) && $addonChild->price(billing_period: $plan->billing_period, billing_unit: $plan->billing_unit)->available)
                    ? (string) $addonChild->price(billing_period: $plan->billing_period, billing_unit: $plan->billing_unit)
                    : '';
                $isChecked = (bool) data_get($this, $name, false);
            @endphp
            <label class="cm-addon-card {{ $isChecked ? 'is-active' : '' }}">
                <input type="checkbox" name="{{ $name }}" wire:model.live="{{ $name }}" class="sr-only" />
                <div class="min-w-0 flex-1 pr-3">
                    <div class="text-sm font-semibold text-white">
                        {{ __($config->label ?? $config->name) }}
                    </div>
                    @if($addonPrice !== '')
                        <div class="text-xs text-slate-400 mt-0.5">{{ $addonPrice }}</div>
                    @elseif(!empty($config->description))
                        <div class="text-xs text-slate-400 mt-0.5">{{ $config->description }}</div>
                    @endif
                </div>
                <span class="cm-addon-toggle {{ $isChecked ? 'is-active' : '' }}">
                    @if($isChecked)
                        <span>✓ Added</span>
                    @else
                        <span>+ Add</span>
                    @endif
                </span>
            </label>
        @break

        @case('radio')
            <div class="flex flex-col gap-2">
                <span class="cm-field-label">
                    {{ __($config->label ?? $config->name) }}
                    @if(!empty($config->required))<span class="text-sky-300">*</span>@endif
                </span>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {{ $slot }}
                </div>
            </div>
        @break
    @endswitch

    @if(!empty($config->description) && $config->type !== 'checkbox')
        @if(!empty($config->link))
            <a href="{{ $config->link }}" target="_blank" rel="noopener noreferrer" class="text-xs text-sky-300 hover:underline inline-flex items-center gap-1 w-fit">
                <span>{{ $config->description }}</span>
                <x-ri-external-link-line class="size-3" />
            </a>
        @else
            <p class="text-xs text-slate-400 leading-relaxed">{{ $config->description }}</p>
        @endif
    @endif

    @error($name)
        <p class="text-xs text-rose-400 font-medium">{{ $message }}</p>
    @enderror
</div>
