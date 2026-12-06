@php
    $toHslChannels = function ($val, $fallback) {
        $s = trim((string) $val);
        if (preg_match('/^hsla?\((.+)\)$/i', $s, $m)) {
            return trim(str_replace(',', ' ', $m[1]));
        }
        return $fallback;
    };
@endphp
<style>
    :root {
        --color-primary: {{ $toHslChannels(theme('dark-primary', 'hsl(199, 95%, 74%)'), '199 95% 74%') }};
        --color-secondary: {{ $toHslChannels(theme('dark-secondary', 'hsl(199, 89%, 58%)'), '199 89% 58%') }};
        --color-neutral: {{ $toHslChannels(theme('dark-neutral', 'hsl(222, 18%, 14%)'), '222 18% 14%') }};
        --color-base: {{ $toHslChannels(theme('dark-base', 'hsl(210, 40%, 98%)'), '210 40% 98%') }};
        --color-muted: {{ $toHslChannels(theme('dark-muted', 'hsl(215, 20%, 60%)'), '215 20% 60%') }};
        --color-inverted: {{ $toHslChannels(theme('dark-inverted', 'hsl(204, 65%, 7%)'), '204 65% 7%') }};

        --color-success: 158 64% 52%;
        --color-error: 350 89% 65%;
        --color-warning: 38 92% 58%;
        --color-inactive: 215 16% 52%;
        --color-info: 199 89% 58%;

        --color-background: {{ $toHslChannels(theme('dark-background', 'hsl(225, 18%, 4%)'), '225 18% 4%') }};
        --color-background-secondary: {{ $toHslChannels(theme('dark-background-secondary', 'hsl(223, 17%, 8%)'), '223 17% 8%') }};

        --cm-bg: #090a0d;
        --cm-surface: #111318;
        --cm-surface-2: #151820;
        --cm-sidebar: #0c0e12;
        --cm-border: #1e222b;
        --cm-border-hover: #2c3444;
        --cm-cyan: #7dd3fc;
        --cm-cyan-deep: #38bdf8;
        --cm-text: #f8fafc;
        --cm-secondary: #94a3b8;
        --cm-muted: #64748b;
    }

    html:not(.dark) {
        --color-primary: {{ $toHslChannels(theme('primary', 'hsl(199, 93%, 60%)'), '199 93% 60%') }};
        --color-secondary: {{ $toHslChannels(theme('secondary', 'hsl(199, 95%, 74%)'), '199 95% 74%') }};
        --color-neutral: {{ $toHslChannels(theme('neutral', 'hsl(220, 18%, 85%)'), '220 18% 85%') }};
        --color-base: {{ $toHslChannels(theme('base', 'hsl(222, 47%, 11%)'), '222 47% 11%') }};
        --color-muted: {{ $toHslChannels(theme('muted', 'hsl(215, 16%, 47%)'), '215 16% 47%') }};
        --color-inverted: {{ $toHslChannels(theme('inverted', 'hsl(0, 0%, 100%)'), '0 0% 100%') }};
        --color-background: {{ $toHslChannels(theme('background', 'hsl(210, 40%, 98%)'), '210 40% 98%') }};
        --color-background-secondary: {{ $toHslChannels(theme('background-secondary', 'hsl(0, 0%, 100%)'), '0 0% 100%') }};
    }

    .dark {
        --color-primary: {{ $toHslChannels(theme('dark-primary', 'hsl(199, 95%, 74%)'), '199 95% 74%') }};
        --color-secondary: {{ $toHslChannels(theme('dark-secondary', 'hsl(199, 89%, 58%)'), '199 89% 58%') }};
        --color-neutral: {{ $toHslChannels(theme('dark-neutral', 'hsl(222, 18%, 14%)'), '222 18% 14%') }};
        --color-base: {{ $toHslChannels(theme('dark-base', 'hsl(210, 40%, 98%)'), '210 40% 98%') }};
        --color-muted: {{ $toHslChannels(theme('dark-muted', 'hsl(215, 20%, 60%)'), '215 20% 60%') }};
        --color-inverted: {{ $toHslChannels(theme('dark-inverted', 'hsl(204, 65%, 7%)'), '204 65% 7%') }};
        --color-background: {{ $toHslChannels(theme('dark-background', 'hsl(225, 18%, 4%)'), '225 18% 4%') }};
        --color-background-secondary: {{ $toHslChannels(theme('dark-background-secondary', 'hsl(223, 17%, 8%)'), '223 17% 8%') }};
    }
</style>
