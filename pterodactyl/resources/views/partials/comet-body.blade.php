@php
    $cometCfg = app(\Pterodactyl\Http\Controllers\Admin\CometThemeController::class)->getConfigArray();
@endphp

@if($cometCfg['loader_enabled'])
<div id="ptero-comet-loader" aria-label="Loading {{ $cometCfg['brand_text'] }}" role="status">
    <div class="streak-layer" aria-hidden="true">
        <span class="streak streak-1"></span>
        <span class="streak streak-2"></span>
        <span class="streak streak-3"></span>
        <span class="streak streak-4"></span>
    </div>
    <div class="comet-stage">
        <div class="ambient-glow" aria-hidden="true"></div>
        <svg class="comet-svg" viewBox="0 0 280 280" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <defs>
                <linearGradient id="cometDustTailGrad" x1="12" y1="140" x2="202" y2="140" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#1d4ed8" stop-opacity="0" />
                    <stop offset="35%" stop-color="#2563eb" stop-opacity="0.22" />
                    <stop offset="72%" stop-color="#38bdf8" stop-opacity="0.58" />
                    <stop offset="100%" stop-color="#e0f2fe" stop-opacity="0.92" />
                </linearGradient>
                <linearGradient id="cometIonTailGrad" x1="36" y1="140" x2="204" y2="140" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#0ea5e9" stop-opacity="0" />
                    <stop offset="48%" stop-color="#38bdf8" stop-opacity="0.55" />
                    <stop offset="84%" stop-color="#bae6fd" stop-opacity="0.9" />
                    <stop offset="100%" stop-color="#ffffff" stop-opacity="1" />
                </linearGradient>
                <radialGradient id="cometComaGrad" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(190 140) scale(34)">
                    <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95" />
                    <stop offset="35%" stop-color="#7dd3fc" stop-opacity="0.6" />
                    <stop offset="70%" stop-color="#0284c7" stop-opacity="0.22" />
                    <stop offset="100%" stop-color="#0284c7" stop-opacity="0" />
                </radialGradient>
                <linearGradient id="cometNucleusGrad" x1="166" y1="124" x2="212" y2="152" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#0c4a6e" />
                    <stop offset="42%" stop-color="#38bdf8" />
                    <stop offset="78%" stop-color="#bae6fd" />
                    <stop offset="100%" stop-color="#ffffff" />
                </linearGradient>
            </defs>
            <g transform="rotate(45 140 140)">
                <path class="dust-tail" d="M 10 137 Q 88 112 184 114 Q 206 125 206 140 Q 206 155 184 166 Q 88 168 10 143 Z" fill="url(#cometDustTailGrad)" />
                <path class="ion-tail" d="M 26 140 Q 104 127 188 125 Q 204 132 204 140 Q 204 148 188 155 Q 104 153 26 140 Z" fill="url(#cometIonTailGrad)" />
                <path class="ion-tail" d="M 78 140 Q 142 134 196 134 Q 204 140 196 146 Q 142 146 78 140 Z" fill="#ffffff" opacity="0.88" />
                <circle class="stardust dust-1" cx="156" cy="122" r="2.1" fill="#e0f2fe" />
                <circle class="stardust dust-2" cx="148" cy="157" r="1.8" fill="#7dd3fc" />
                <circle class="stardust dust-3" cx="164" cy="134" r="1.4" fill="#ffffff" />
                <circle class="stardust dust-4" cx="136" cy="128" r="2.0" fill="#38bdf8" />
                <circle class="stardust dust-5" cx="158" cy="148" r="1.5" fill="#bae6fd" />
                <circle class="stardust dust-6" cx="128" cy="143" r="1.7" fill="#7dd3fc" />
                <circle class="stardust dust-7" cx="144" cy="116" r="1.3" fill="#ffffff" />
                <circle class="coma-halo" cx="190" cy="140" r="34" fill="url(#cometComaGrad)" />
                <g class="comet-head">
                    <path d="M 168 133 L 177 124 L 193 125 L 208 134 L 215 140 L 208 146 L 193 155 L 177 156 L 168 147 Z"
                        fill="url(#cometNucleusGrad)" stroke="#e0f2fe" stroke-opacity="0.7" stroke-width="1" stroke-linejoin="round" />
                    <polygon points="177,124 193,125 196,138 178,137" fill="#7dd3fc" opacity="0.45" />
                    <polygon points="177,156 193,155 196,142 178,143" fill="#0369a1" opacity="0.55" />
                    <polygon points="196,138 208,134 215,140 208,146 196,142" fill="#ffffff" opacity="0.72" />
                    <ellipse cx="195" cy="140" rx="7" ry="4.5" fill="#ffffff" opacity="0.92" />
                    <path class="bow-shock" d="M 204 124 Q 224 140 204 156" fill="none" stroke="#e0f2fe" stroke-linecap="round" />
                </g>
            </g>
        </svg>
    </div>
</div>
@endif

<canvas id="cn-space-bg" aria-hidden="true"></canvas>
<script src="/themes/comet/js/comet-panel.js?v=3.0.1" defer></script>
