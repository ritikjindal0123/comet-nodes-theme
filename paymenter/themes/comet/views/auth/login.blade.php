<div class="min-h-[70vh] flex items-center justify-center px-4 py-10">
    <form method="POST"
        class="cm-card w-full max-w-[440px] p-6 sm:p-9 flex flex-col gap-3.5"
        wire:submit="submit" id="login">
        <div class="flex flex-col items-center text-center mb-3">
            @if(!empty(config('settings.logo')) || !empty(config('settings.logo_dark')))
                <x-logo class="h-10 mb-3" />
            @else
                <svg width="34" height="34" viewBox="0 0 24 24" fill="none" class="mb-3">
                    <polygon points="3,6 17,12 9,19" fill="#38bdf8"/>
                    <circle cx="15.5" cy="12" r="4" fill="#e0f2fe"/>
                </svg>
            @endif
            <h1 class="text-2xl font-bold text-white">{{ __('auth.sign_in_title') }}</h1>
            <p class="text-xs text-slate-400 mt-1">{{ config('app.name') }} Billing Portal</p>
        </div>

        <x-form.input name="email" type="email" :label="__('general.input.email')"
            :placeholder="__('general.input.email_placeholder')" wire:model="email" hideRequiredIndicator required autocomplete="email webauthn" />
        <x-form.input name="password" type="password" :label="__('general.input.password')"
            :placeholder="__('general.input.password_placeholder')" required hideRequiredIndicator wire:model="password" autocomplete="current-password" />

        <div class="flex flex-row items-center pt-1">
            <x-form.checkbox name="remember" :label="__('auth.remember_me')" wire:model="remember" />
            <a class="text-xs text-sky-300 hover:underline ml-auto" href="{{ route('password.request') }}">
                {{ __('auth.forgot_password') }}
            </a>
        </div>

        <x-captcha :form="'login'" />

        <x-button.primary class="w-full py-3 mt-1" type="submit">{{ __('auth.sign_in') }}</x-button.primary>

        {!! hook('auth.login') !!}

        @php $hasOauth = config('settings.oauth_github') || config('settings.oauth_google') || config('settings.oauth_discord'); @endphp
        <div x-data="passkeyLogin" x-cloak @if (!$hasOauth) x-show="supported" @endif class="flex flex-col items-center mt-2">
            <div class="my-4 flex items-center w-full gap-3">
                <span aria-hidden="true" class="h-px grow bg-[#1e222b]"></span>
                <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {{ __('auth.or_sign_in_with') }}
                </span>
                <span aria-hidden="true" class="h-px grow bg-[#1e222b]"></span>
            </div>
            <div class="flex flex-row flex-wrap justify-center gap-2.5 w-full">
                <button type="button" x-show="supported" x-on:click="signIn" x-bind:disabled="loading"
                    class="cm-btn-ghost px-4 py-2 text-xs">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="size-4 mr-1.5" aria-hidden="true"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8"/><path d="m18 5 3 3"/><path d="m15 8 2 2"/></svg>
                    <span x-show="!loading">{{ __('auth.sign_in_with_passkey') }}</span>
                    <span x-show="loading">{{ __('auth.passkey_signing_in') }}</span>
                </button>
                @foreach (['github', 'google', 'discord'] as $provider)
                @if (config('settings.oauth_' . $provider))
                <a href="{{ route('oauth.redirect', $provider) }}" class="cm-btn-ghost px-4 py-2 text-xs">
                    <img src="/assets/images/{{ $provider }}-dark.svg" alt="{{ $provider }}" class="size-4 mr-1.5" />
                    {{ __(ucfirst($provider)) }}
                </a>
                @endif
                @endforeach
            </div>
            <p x-show="error" x-text="error" role="alert" class="mt-2 text-xs text-rose-400"></p>
        </div>

        @if(!config('settings.registration_disabled', false))
        <div class="text-center pt-4 mt-2 border-t border-[#1e222b] text-xs text-slate-400">
            {{ __('auth.dont_have_account') }}
            <a class="text-sky-300 font-semibold hover:underline ml-1" href="{{ route('register') }}" wire:navigate>
                {{ __('auth.sign_up') }}
            </a>
        </div>
        @endif
    </form>
</div>
