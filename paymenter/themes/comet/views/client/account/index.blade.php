<div class="max-w-[760px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
    <h1 class="text-2xl sm:text-3xl font-bold text-white tracking-tight mb-6">{{ __('navigation.account') }}</h1>

    <div class="cm-card p-6 sm:p-8 space-y-4">
        <div class="flex flex-col gap-4">
            <x-form.input name="first_name" type="text" :label="__('general.input.first_name')"
                :placeholder="__('general.input.first_name_placeholder')" wire:model="first_name" required dirty />
            <x-form.input name="last_name" type="text" :label="__('general.input.last_name')"
                :placeholder="__('general.input.last_name_placeholder')" wire:model="last_name" required dirty />
            <x-form.input name="email" type="email" :label="__('general.input.email')"
                :placeholder="__('general.input.email_placeholder')" required wire:model="email" dirty />

            <x-form.properties :custom_properties="$custom_properties" :properties="$properties" dirty />
        </div>

        <div class="pt-3">
            <x-button.primary wire:click="submit" class="w-full py-3 rounded-full">
                {{ __('general.update') }}
            </x-button.primary>
        </div>
    </div>
</div>
