<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" @if(in_array(app()->getLocale(), config('app.rtl_locales'))) dir="rtl" @endif class="dark">

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>
        {{ config('app.name', 'Paymenter') }}
        @isset($title)
        - {{ $title }}
        @endisset
    </title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Space+Grotesk:wght@600;700&display=swap" rel="stylesheet">
    @livewireStyles
    @vite(['themes/default/js/app.js', 'themes/default/css/app.css'], 'default')
    @include('layouts.colors')
    <link rel="stylesheet" href="/themes/comet/css/comet-paymenter.css?v=1.1.0">

    @if (config('settings.favicon'))
    <link rel="icon" href="{{ Storage::url(config('settings.favicon')) }}">
    @endif
    @isset($title)
    <meta content="{{ config('app.name', 'Paymenter') . ' - ' . $title }}" property="og:title">
    <meta content="{{ config('app.name', 'Paymenter') . ' - ' . $title }}" name="title">
    @endisset
    @isset($description)
    <meta content="{{ $description }}" property="og:description">
    <meta content="{{ $description }}" name="description">
    @endisset
    @isset($image)
    <meta content="{{ $image }}" property="og:image">
    <meta content="{{ $image }}" name="image">
    @endisset

    <meta name="theme-color" content="#090a0d">
    {!! hook('head') !!}
</head>

<body class="cm-pay-body w-full bg-background text-base min-h-screen flex flex-col antialiased dark"
    x-cloak
    x-data="{
        theme: $persist('dark').as('theme_mode'),
        systemDark: true,
        init() {
            document.documentElement.classList.toggle('dark', this.isDark);
            this.$watch('isDark', val => document.documentElement.classList.toggle('dark', val));
        },
        get isDark() {
            return this.theme === 'dark' || (this.theme === 'system' && this.systemDark);
        }
    }"
    :class="{'dark': isDark}"
>
    @if(theme('enable_loader', true))
    <div id="cm-pay-loader" aria-hidden="true">
        <div class="cm-loader-core">
            <svg viewBox="0 0 64 64" width="52" height="52" fill="none">
                <polygon points="8,16 44,32 22,50" fill="#38bdf8"/>
                <circle cx="40" cy="32" r="10" fill="#e0f2fe"/>
            </svg>
        </div>
    </div>
    @endif

    <canvas id="cm-pay-space" aria-hidden="true"></canvas>

    {!! hook('body') !!}
    <x-navigation :sidebar="$sidebar ?? false" />

    <div class="w-full flex flex-grow relative z-10">
        @if (isset($sidebar) && $sidebar)
        <x-navigation.sidebar :title="$title ?? ''" />
        @endif
        <div class="{{ (isset($sidebar) && $sidebar) ? 'lg:ml-64 rtl:ml-0 rtl:lg:mr-64' : '' }} flex flex-col flex-grow min-w-0">
            <main class="cm-pay-main {{ (isset($sidebar) && $sidebar) ? 'cm-has-aside pt-20' : 'pt-24' }} grow">
                {{ $slot }}
            </main>
            <x-notification />
            <x-confirmation />
            <div class="flex">
                <x-navigation.footer />
            </div>
        </div>
        <x-impersonating />
    </div>

    @livewireScriptConfig
    <script src="/themes/comet/js/comet-paymenter.js?v=1.1.0" defer></script>
    {!! hook('footer') !!}
</body>

</html>
