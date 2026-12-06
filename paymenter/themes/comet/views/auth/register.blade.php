<div class="min-h-[70vh] flex items-center justify-center px-4 py-10">
    <form method="POST"
        class="cm-card w-full max-w-[540px] p-6 sm:p-9 flex flex-col gap-4"
        wire:submit.prevent="submit" id="register">
        <div class="flex flex-col items-center text-center mb-2">
            @if(!empty(config('settings.logo')) || !empty(config('settings.logo_dark')))
                <x-logo class="h-10 mb-3" />
            @else
                <svg width="34" height="34" viewBox="0 0 24 24" fill="none" class="mb-3">
                    <polygon points="3,6 17,12 9,19" fill="#38bdf8"/>
                    <circle cx="15.5" cy="12" r="4" fill="#e0f2fe"/>
                </svg>
            @endif
            <h1 class="text-2xl font-bold text-white">{{ __('auth.sign_up_title') }}</h1>
            <p class="text-xs text-slate-400 mt-1">Create your {{ config('app.name') }} client account</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <x-form.input name="first_name" type="text" :label="__('general.input.first_name')"
                :placeholder="__('general.input.first_name_placeholder')" wire:model="first_name" required />
            <x-form.input name="last_name" type="text" :label="__('general.input.last_name')"
                :placeholder="__('general.input.last_name_placeholder')" wire:model="last_name" required />
            <x-form.input name="email" type="email" :label="__('general.input.email')"
                :placeholder="__('general.input.email_placeholder')" required wire:model="email" divClass="sm:col-span-2" />
            <x-form.input name="password" type="password" :label="__('general.input.password')"
                :placeholder="__('general.input.password_placeholder')" wire:model="password" required />
            <x-form.input name="password_confirm" type="password" :label="__('general.input.password_confirmation')"
                :placeholder="__('general.input.password_confirmation_placeholder')" wire:model="password_confirmation" required />

            <x-form.properties :custom_properties="$custom_properties" :properties="$properties" />
        </div>

        @if(config('settings.tos'))
        <div>
            <x-form.checkbox wire:model="tos" name="tos" required>
                {{ __('product.tos') }}
                <a href="{{ config('settings.tos') }}" target="_blank" class="text-sky-300 hover:underline">{{ __('product.tos_link') }}</a>
            </x-form.checkbox>
        </div>
        @endif

        <x-captcha :form="'register'" />

        <x-button.primary class="w-full py-3" type="submit">{{ __('auth.sign_up') }}</x-button.primary>

        <div class="text-center pt-3 border-t border-[#1e222b] text-xs text-slate-400">
            {{ __('auth.already_have_account') }}
            <a class="text-sky-300 font-semibold hover:underline ml-1" href="{{ route('login') }}" wire:navigate>
                {{ __('auth.sign_in') }}
            </a>
        </div>
    </form>
</div>
