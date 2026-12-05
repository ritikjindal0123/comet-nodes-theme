(function () {
    'use strict';

    if (window.location.pathname.startsWith('/admin')) return;

    var cfg = window.CometThemeConfig || {
        brand_text: 'COMET NODES',
        logo_mode: 'default_glyph',
        logo_url: '',
        favicon_url: '',
        loader_enabled: true,
        accent_color: '#38bdf8',
        egg_banners: {},
        oauth: { google: false, discord: false, auto_register: true }
    };

    var user = window.CometUser || null;
    var csrfMeta = document.querySelector('meta[name="csrf-token"]');
    var csrfToken = csrfMeta ? csrfMeta.getAttribute('content') : '';

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    function api(url, opts) {
        var o = Object.assign({ credentials: 'same-origin', headers: {} }, opts || {});
        o.headers = Object.assign({
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-CSRF-TOKEN': csrfToken
        }, o.headers);
        return fetch(url, o).then(function (r) {
            if (r.status === 204) return { ok: true };
            return r.json().catch(function () { return {}; }).then(function (body) {
                if (!r.ok) throw new Error(body.error || (body.errors && body.errors[0] && body.errors[0].detail) || ('HTTP ' + r.status));
                return body;
            });
        });
    }

    function fmtBytes(bytes) {
        var b = Number(bytes) || 0;
        if (b <= 0) return '0 B';
        if (b >= 1073741824) return (b / 1073741824).toFixed(2) + ' GiB';
        if (b >= 1048576) return (b / 1048576).toFixed(1) + ' MiB';
        if (b >= 1024) return (b / 1024).toFixed(1) + ' KiB';
        return b + ' B';
    }

    function fmtUptime(msOrSec) {
        var sec = Number(msOrSec) || 0;
        if (sec > 100000000) sec = Math.floor(sec / 1000);
        if (sec <= 0) return '0s';
        var h = Math.floor(sec / 3600);
        var m = Math.floor((sec % 3600) / 60);
        var s = Math.floor(sec % 60);
        return (h > 0 ? String(h).padStart(2, '0') + 'h ' : '') +
            String(m).padStart(2, '0') + 'm ' + String(s).padStart(2, '0') + 's';
    }

    // 1. 1-Second Comet Loader
    var loaderEl = document.getElementById('ptero-comet-loader');
    if (loaderEl) {
        setTimeout(function () { loaderEl.classList.add('is-hidden'); }, 1000);
    }

    // 2. Animated Ambient Starfield & Comet Canvas
    var canvas = document.getElementById('cn-space-bg');
    if (canvas && canvas.getContext) {
        var ctx = canvas.getContext('2d');
        var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        var cw = 0, ch = 0, dpr = 1, stars = [], comets = [], tick = 0;

        function resizeCanvas() {
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            cw = window.innerWidth; ch = window.innerHeight;
            canvas.width = cw * dpr; canvas.height = ch * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        function initStars() {
            stars = [];
            var n = Math.min(85, Math.floor((cw * ch) / 13500));
            for (var i = 0; i < n; i++) {
                stars.push({
                    x: Math.random() * cw, y: Math.random() * ch,
                    r: Math.random() * 1.15 + 0.35, a: Math.random() * 0.5 + 0.14,
                    spd: Math.random() * 0.015 + 0.005, ph: Math.random() * Math.PI * 2,
                    vx: Math.random() * 0.04 + 0.01, vy: Math.random() * 0.04 + 0.01
                });
            }
        }

        function spawnComet() {
            var top = Math.random() > 0.38;
            comets.push({
                x: top ? Math.random() * cw * 0.8 : -70,
                y: top ? -50 : Math.random() * ch * 0.6,
                vx: Math.random() * 2.3 + 2.6, vy: (Math.random() * 2.3 + 2.6) * 0.9,
                len: Math.random() * 90 + 80, alpha: 0, maxAlpha: Math.random() * 0.32 + 0.36,
                life: 0, maxLife: Math.random() * 120 + 120
            });
        }

        function drawSpace() {
            ctx.clearRect(0, 0, cw, ch);
            for (var i = 0; i < stars.length; i++) {
                var s = stars[i];
                if (!reduced) {
                    s.x += s.vx; s.y += s.vy; s.ph += s.spd;
                    if (s.x > cw + 4) s.x = -4;
                    if (s.y > ch + 4) s.y = -4;
                }
                var a = s.a * (0.65 + 0.35 * Math.sin(s.ph));
                ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(210, 235, 255, ' + a.toFixed(3) + ')';
                ctx.fill();
            }
            if (!reduced) {
                tick++;
                if (tick % 130 === 0 && comets.length < 3) spawnComet();
                for (var c = comets.length - 1; c >= 0; c--) {
                    var cm = comets[c];
                    cm.x += cm.vx; cm.y += cm.vy; cm.life++;
                    var p = cm.life / cm.maxLife;
                    cm.alpha = p < 0.18 ? (p / 0.18) * cm.maxAlpha : (p > 0.72 ? ((1 - p) / 0.28) * cm.maxAlpha : cm.maxAlpha);
                    var mag = Math.hypot(cm.vx, cm.vy);
                    var tx = cm.x - (cm.vx / mag) * cm.len, ty = cm.y - (cm.vy / mag) * cm.len;
                    var grad = ctx.createLinearGradient(tx, ty, cm.x, cm.y);
                    grad.addColorStop(0, 'rgba(37,99,235,0)');
                    grad.addColorStop(0.55, 'rgba(56,189,248,' + (cm.alpha * 0.25).toFixed(3) + ')');
                    grad.addColorStop(1, 'rgba(186,230,253,' + (cm.alpha * 0.75).toFixed(3) + ')');
                    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(cm.x, cm.y);
                    ctx.strokeStyle = grad; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();
                    if (cm.life >= cm.maxLife || cm.x > cw + 120 || cm.y > ch + 120) comets.splice(c, 1);
                }
                requestAnimationFrame(drawSpace);
            }
        }

        resizeCanvas(); initStars();
        if (!reduced) setTimeout(spawnComet, 700);
        drawSpace();
        window.addEventListener('resize', function () { resizeCanvas(); initStars(); if (reduced) drawSpace(); });
    }

    // 3. Brand Lockup & Inbuilt Egg Banners (MC, JS, PY, Generic)
    function buildLockupHtml() {
        var logoPart = '';
        if (cfg.logo_mode === 'custom_image' && cfg.logo_url) {
            logoPart = '<img class="cn-brand-logo-img" src="' + esc(cfg.logo_url) + '" alt="' + esc(cfg.brand_text) + '" />' +
                '<span class="cn-brand-lockup-div"></span>';
        } else if (cfg.logo_mode !== 'text_only') {
            logoPart = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none">' +
                '<polygon points="3,6 16,12 9,19" fill="' + esc(cfg.accent_color || '#38bdf8') + '"/>' +
                '<circle cx="15" cy="12" r="4" fill="#e0f2fe"/></svg>' +
                '<span class="cn-brand-lockup-div"></span>';
        }
        return '<span class="cn-brand-lockup">' + logoPart + '<span>' + esc(cfg.brand_text || 'COMET NODES') + '</span></span>';
    }

    var INBUILT_BANNERS = {
        mc: 'data:image/svg+xml;utf8,' + encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 320" preserveAspectRatio="xMidYMid slice">' +
            '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="#174069"/><stop offset="60%" stop-color="#2c6392"/><stop offset="100%" stop-color="#0f253d"/>' +
            '</linearGradient></defs>' +
            '<rect width="800" height="320" fill="url(#sky)"/>' +
            '<path d="M0 245 L110 190 L210 230 L340 165 L490 220 L630 175 L800 235 L800 320 L0 320 Z" fill="#1e3c54" opacity="0.72"/>' +
            '<path d="M0 270 L160 220 L310 265 L470 215 L650 260 L800 225 L800 320 L0 320 Z" fill="#122739" opacity="0.88"/>' +
            '<g transform="translate(495,36)">' +
            '<polygon points="105,0 210,48 105,96 0,48" fill="#59b842"/>' +
            '<polygon points="0,48 105,96 105,204 0,156" fill="#7c5438"/>' +
            '<polygon points="105,96 210,48 210,156 105,204" fill="#5a3b26"/>' +
            '<polygon points="0,48 105,96 105,116 0,68" fill="#469933"/>' +
            '<polygon points="105,96 210,48 210,68 105,116" fill="#377828"/>' +
            '</g></svg>'
        ),
        js: 'data:image/svg+xml;utf8,' + encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 320" preserveAspectRatio="xMidYMid slice">' +
            '<rect width="800" height="320" fill="#0d121a"/>' +
            '<polygon points="0,0 210,60 120,210 0,180" fill="#131a25" opacity="0.8"/>' +
            '<polygon points="210,60 440,0 380,170 120,210" fill="#17202e" opacity="0.65"/>' +
            '<polygon points="440,0 680,80 540,240 380,170" fill="#121822" opacity="0.85"/>' +
            '<polygon points="680,80 800,0 800,260 540,240" fill="#172130" opacity="0.72"/>' +
            '<g opacity="0.26" transform="translate(430,92)">' +
            '<polygon points="160,10 215,42 215,104 160,136 105,104 105,42" fill="none" stroke="#38bdf8" stroke-width="10"/>' +
            '<text x="160" y="88" text-anchor="middle" fill="#38bdf8" font-family="sans-serif" font-weight="800" font-size="42">JS</text>' +
            '<circle cx="48" cy="72" r="38" fill="none" stroke="#64748b" stroke-width="10"/>' +
            '</g></svg>'
        ),
        py: 'data:image/svg+xml;utf8,' + encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 320" preserveAspectRatio="xMidYMid slice">' +
            '<defs>' +
            '<linearGradient id="pyBg" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="#070b14"/><stop offset="55%" stop-color="#0b1322"/><stop offset="100%" stop-color="#101d34"/>' +
            '</linearGradient>' +
            '<radialGradient id="pyBlueGlow" cx="72%" cy="38%" r="48%">' +
            '<stop offset="0%" stop-color="#38bdf8" stop-opacity="0.28"/><stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>' +
            '</radialGradient>' +
            '<radialGradient id="pyGoldGlow" cx="80%" cy="72%" r="42%">' +
            '<stop offset="0%" stop-color="#fbbf24" stop-opacity="0.18"/><stop offset="100%" stop-color="#fbbf24" stop-opacity="0"/>' +
            '</radialGradient>' +
            '<linearGradient id="pySnakeBlue" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="#60a5fa"/><stop offset="50%" stop-color="#3776ab"/><stop offset="100%" stop-color="#1d4ed8"/>' +
            '</linearGradient>' +
            '<linearGradient id="pySnakeGold" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="#fde047"/><stop offset="60%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#d97706"/>' +
            '</linearGradient>' +
            '</defs>' +
            '<rect width="800" height="320" fill="url(#pyBg)"/>' +
            '<rect width="800" height="320" fill="url(#pyBlueGlow)"/>' +
            '<rect width="800" height="320" fill="url(#pyGoldGlow)"/>' +
            '<polygon points="0,0 260,0 140,320 0,320" fill="#090f1b" opacity="0.65"/>' +
            '<polygon points="480,0 800,0 800,240 610,160" fill="#13223b" opacity="0.38"/>' +
            '<g stroke="#38bdf8" stroke-opacity="0.09" stroke-width="1.2" fill="none">' +
            '<path d="M410 56 H505 L525 76 H610"/><path d="M445 258 H535 L558 235 H695"/>' +
            '<circle cx="410" cy="56" r="3" fill="#38bdf8" fill-opacity="0.18"/><circle cx="695" cy="235" r="3" fill="#fbbf24" fill-opacity="0.22"/>' +
            '</g>' +
            '<text x="415" y="176" fill="#38bdf8" fill-opacity="0.08" font-family="monospace" font-weight="800" font-size="38">&gt;&gt;&gt;</text>' +
            '<g transform="translate(595, 160)">' +
            '<circle cx="0" cy="0" r="108" fill="none" stroke="#38bdf8" stroke-opacity="0.14" stroke-width="1.5" stroke-dasharray="14 8"/>' +
            '<circle cx="0" cy="0" r="88" fill="rgba(10,16,28,0.45)" stroke="#fbbf24" stroke-opacity="0.14" stroke-width="1.2"/>' +
            '</g>' +
            '<g transform="translate(507, 72) scale(1.76)">' +
            '<path d="M50 8 C35 8 29 13 29 22 L29 31 L50 31 L50 35 L22 35 C13 35 8 41 8 52 C8 63 13 69 22 69 L24 69 L24 58 C24 50 30 47 39 47 L61 47 C67 47 71 43 71 36 L71 22 C71 13 65 8 50 8 Z" fill="url(#pySnakeBlue)" stroke="rgba(186,230,253,0.35)" stroke-width="1"/>' +
            '<circle cx="38.5" cy="19.5" r="3.6" fill="#09101d"/>' +
            '<path d="M50 92 C65 92 71 87 71 78 L71 69 L50 69 L50 65 L78 65 C87 65 92 59 92 48 C92 37 87 31 78 31 L76 31 L76 42 C76 50 70 53 61 53 L39 53 C33 53 29 57 29 64 L29 78 C29 87 35 92 50 92 Z" fill="url(#pySnakeGold)" stroke="rgba(254,240,138,0.3)" stroke-width="1"/>' +
            '<circle cx="61.5" cy="80.5" r="3.6" fill="#09101d"/>' +
            '</g></svg>'
        ),
        generic: 'data:image/svg+xml;utf8,' + encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 320" preserveAspectRatio="xMidYMid slice">' +
            '<defs><radialGradient id="genG" cx="76%" cy="35%" r="58%"><stop offset="0%" stop-color="#38bdf8" stop-opacity="0.18"/><stop offset="100%" stop-color="#090d16"/></radialGradient></defs>' +
            '<rect width="800" height="320" fill="#090d16"/><rect width="800" height="320" fill="url(#genG)"/>' +
            '<polygon points="0,0 240,0 130,320 0,320" fill="#0c121e" opacity="0.72"/>' +
            '<polygon points="500,0 800,0 800,260 610,190" fill="#111a2b" opacity="0.45"/>' +
            '</svg>'
        )
    };

    function getEggBadgeSvg(eggType) {
        if (eggType === 'minecraft') {
            return '<svg viewBox="0 0 32 32" fill="none">' +
                '<polygon points="16,3 29,9 16,15 3,9" fill="#59b842"/>' +
                '<polygon points="3,9 16,15 16,29 3,23" fill="#7c5438"/>' +
                '<polygon points="16,15 29,9 29,23 16,29" fill="#5a3b26"/>' +
                '<polygon points="3,9 16,15 16,18 3,12" fill="#469933"/>' +
                '<polygon points="16,15 29,9 29,12 16,18" fill="#377828"/></svg>';
        }
        if (eggType === 'python') {
            return '<svg viewBox="0 0 100 100" fill="none">' +
                '<path d="M50 8 C35 8 29 13 29 22 L29 31 L50 31 L50 35 L22 35 C13 35 8 41 8 52 C8 63 13 69 22 69 L24 69 L24 58 C24 50 30 47 39 47 L61 47 C67 47 71 43 71 36 L71 22 C71 13 65 8 50 8 Z" fill="#38bdf8"/>' +
                '<circle cx="38.5" cy="19.5" r="4" fill="#09101d"/>' +
                '<path d="M50 92 C65 92 71 87 71 78 L71 69 L50 69 L50 65 L78 65 C87 65 92 59 92 48 C92 37 87 31 78 31 L76 31 L76 42 C76 50 70 53 61 53 L39 53 C33 53 29 57 29 64 L29 78 C29 87 35 92 50 92 Z" fill="#fbbf24"/>' +
                '<circle cx="61.5" cy="80.5" r="4" fill="#09101d"/></svg>';
        }
        if (eggType === 'nodejs') {
            return '<svg viewBox="0 0 28 28" fill="none">' +
                '<polygon points="14,2 25,8 25,20 14,26 3,20 3,8" fill="rgba(52,211,153,0.12)" stroke="#4ade80" stroke-width="2"/>' +
                '<text x="14" y="17.5" text-anchor="middle" fill="#4ade80" font-family="sans-serif" font-weight="800" font-size="10">JS</text></svg>';
        }
        return '<svg viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
            '<rect x="3" y="4" width="18" height="16" rx="3"/><polyline points="8 9 11 12 8 15"/><line x1="13" y1="15" x2="16" y2="15"/></svg>';
    }

    function resolveBannerForEgg(eggType, eggName, srvName) {
        var customBanners = cfg.egg_banners || {};
        var matchText = ((eggName || '') + ' ' + (srvName || '') + ' ' + (eggType || '')).toLowerCase();
        var customUrl = '';
        Object.keys(customBanners).forEach(function (k) {
            if (!customUrl && k && matchText.indexOf(k.toLowerCase()) !== -1) customUrl = customBanners[k];
        });
        if (customUrl) return customUrl;
        if (eggType === 'minecraft') return INBUILT_BANNERS.mc;
        if (eggType === 'python') return INBUILT_BANNERS.py;
        if (eggType === 'nodejs') return INBUILT_BANNERS.js;
        if (/\b(mc|minecraft|paper|purpur|spigot|bukkit|forge|fabric|velocity|waterfall|bedrock)\b/i.test(matchText)) return INBUILT_BANNERS.mc;
        if (/\b(py|python|pycord|nextcord|django|flask|fastapi)\b/i.test(matchText)) return INBUILT_BANNERS.py;
        if (/\b(js|node|nodejs|node\.js|discord|bot|ts|typescript)\b/i.test(matchText)) return INBUILT_BANNERS.js;
        return INBUILT_BANNERS.generic;
    }

    // 4. WebView-Safe Modal
    var modalBackdrop = null;
    function ensureModal() {
        if (modalBackdrop) return modalBackdrop;
        modalBackdrop = document.createElement('div');
        modalBackdrop.className = 'cn-modal-backdrop';
        modalBackdrop.innerHTML =
            '<div class="cn-modal-card">' +
                '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;padding-bottom:10px;border-bottom:1px solid var(--cn-border);">' +
                    '<div id="cn-live-modal-title" style="font-size:15.5px;font-weight:700;"></div>' +
                    '<button type="button" id="cn-live-modal-close" style="background:none;border:none;color:var(--cn-muted);font-size:20px;cursor:pointer;">&times;</button>' +
                '</div>' +
                '<div id="cn-live-modal-body" style="display:flex;flex-direction:column;gap:12px;"></div>' +
            '</div>';
        document.body.appendChild(modalBackdrop);
        modalBackdrop.addEventListener('click', function (e) { if (e.target === modalBackdrop) closeModal(); });
        modalBackdrop.querySelector('#cn-live-modal-close').onclick = closeModal;
        return modalBackdrop;
    }

    function openModal(title, html, onMount) {
        var m = ensureModal();
        m.querySelector('#cn-live-modal-title').textContent = title;
        var b = m.querySelector('#cn-live-modal-body');
        b.innerHTML = html;
        m.scrollTop = 0;
        m.classList.add('open');
        if (onMount) onMount(b);
    }

    function closeModal() {
        if (modalBackdrop) modalBackdrop.classList.remove('open');
    }

    // 5. Static White Outline Icons for Drawer
    var ICONS = {
        console: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><polyline points="7.5 9.5 11 12.2 7.5 15"/><line x1="12.5" y1="15" x2="16.5" y2="15"/></svg>',
        files: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.5C3 6.4 3.9 5.5 5 5.5H9.2L11 7.5H19C20.1 7.5 21 8.4 21 9.5V17.5C21 18.6 20.1 19.5 19 19.5H5C3.9 19.5 3 18.6 3 17.5V7.5Z"/></svg>',
        databases: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5V18.5C4.5 20 7.9 21.2 12 21.2C16.1 21.2 19.5 20 19.5 18.5V5.5"/><path d="M4.5 12C4.5 13.5 7.9 14.7 12 14.7C16.1 14.7 19.5 13.5 19.5 12"/></svg>',
        schedules: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><polyline points="12 7.5 12 12 15.2 13.8"/></svg>',
        users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="3.5"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a3.5 3.5 0 0 1 0 6.75"/></svg>',
        backups: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
        players: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
        worlds: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="3" y1="12" x2="21" y2="12"/><path d="M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18z"/></svg>',
        plugins: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19.4 13.5H20a1.5 1.5 0 0 0 0-3h-.6a1 1 0 0 1-1-1V7a2 2 0 0 0-2-2h-2.5a1 1 0 0 1-1-1v-.6a1.5 1.5 0 0 0-3 0V4a1 1 0 0 1-1 1H6a2 2 0 0 0-2 2v2.5a1 1 0 0 1-1 1h-.6a1.5 1.5 0 0 0 0 3H3a1 1 0 0 1 1 1V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3.5a1 1 0 0 1 1-1z"/></svg>',
        network: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M10.7 7.1 6.3 16.9M13.3 7.1l4.4 9.8M7.5 19h9"/></svg>',
        startup: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
        settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
        activity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',
        servers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><circle cx="7" cy="6.5" r="1" fill="currentColor"/><circle cx="7" cy="17.5" r="1" fill="currentColor"/></svg>'
    };

    // 6. Topbar Shell + Drawer + Route State
    var currentServerUuid = null;
    var currentIsMinecraft = false;
    var activeMcTab = null; // null | 'players' | 'worlds' | 'plugins'
    var currentServerMeta = null;
    var currentServerRes = null;
    var serverResTimer = null;
    var dashResTimer = null;

    function parseServerRoute() {
        var m = window.location.pathname.match(/^\/server\/([a-zA-Z0-9_-]+)(?:\/([a-zA-Z0-9_-]+))?/);
        return m ? { id: m[1], sub: m[2] || 'console' } : null;
    }

    function navigateSpa(targetPath) {
        activeMcTab = null;
        document.body.classList.remove('cn-mc-active');
        var mcHost = document.getElementById('cn-mc-drawer-panel');
        if (mcHost) mcHost.remove();

        if (window.location.pathname === targetPath) {
            checkRouteChange();
            return;
        }
        var links = document.querySelectorAll('#app a[href]');
        for (var i = 0; i < links.length; i++) {
            try {
                var u = new URL(links[i].href, window.location.origin);
                if (u.pathname === targetPath) {
                    links[i].click();
                    setTimeout(checkRouteChange, 100);
                    return;
                }
            } catch (e) {}
        }
        window.location.href = targetPath;
    }

    function ensureTopbar() {
        if (!user) return null;
        var bar = document.getElementById('cn-live-topbar');
        if (!bar) {
            bar = document.createElement('header');
            bar.id = 'cn-live-topbar';
            bar.className = 'cn-live-topbar';
            document.body.insertBefore(bar, document.body.firstChild);
        }
        var srvRoute = parseServerRoute();
        var skin = encodeURIComponent(user.username || 'MHF_Steve');
        var leftHtml = srvRoute
            ? '<div style="display:flex;align-items:center;gap:10px;">' +
                '<button type="button" class="cn-icon-btn" id="cn-mobile-menu-btn" aria-label="Menu">' +
                    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>' +
                '</button>' +
                '<a href="/" id="cn-back-servers-mini" class="cn-icon-btn" title="All Servers">' + ICONS.servers.replace('<svg ', '<svg width="16" height="16" ') + '</a>' +
              '</div>'
            : '<a href="/" class="cn-brand-lockup">' + buildLockupHtml().replace('<span class="cn-brand-lockup">', '').replace(/<\/span>$/, '') + '</a>';

        var ipChipHtml = (srvRoute && currentServerMeta && currentServerMeta.ip)
            ? '<span class="cn-nav-ip-chip">' + esc(currentServerMeta.ip) + '</span>'
            : '';

        var adminBtnHtml = (!srvRoute && user.root_admin)
            ? '<a href="/admin" class="cn-icon-btn" title="Admin Panel">' +
                '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>' +
              '</a>'
            : '';

        bar.innerHTML = leftHtml +
            '<div class="cn-topbar-right">' +
                ipChipHtml +
                adminBtnHtml +
                '<button type="button" class="cn-mc-head-btn" id="cn-head-profile-btn" title="' + esc(user.username) + '">' +
                    '<img src="https://mc-heads.net/avatar/' + skin + '/64" alt="' + esc(user.username) + '" onerror="this.src=\'https://mc-heads.net/avatar/MHF_Steve/64\'" />' +
                '</button>' +
                '<div class="cn-profile-menu" id="cn-profile-menu">' +
                    '<div class="cn-pm-head">' +
                        '<div class="cn-pm-name">' + esc(user.name || user.username) + '</div>' +
                        '<div class="cn-pm-email">' + esc(user.email || '') + '</div>' +
                    '</div>' +
                    '<a class="cn-pm-item" href="/">All Servers</a>' +
                    '<a class="cn-pm-item" href="/account">Account Settings</a>' +
                    (user.root_admin ? '<a class="cn-pm-item" href="/admin">Admin Area</a><a class="cn-pm-item" href="/admin/comet">Comet Theme Settings</a>' : '') +
                    '<button type="button" class="cn-pm-item danger" id="cn-logout-btn">Sign Out</button>' +
                '</div>' +
            '</div>';

        var headBtn = bar.querySelector('#cn-head-profile-btn');
        var profMenu = bar.querySelector('#cn-profile-menu');
        if (headBtn && profMenu) {
            headBtn.onclick = function (e) {
                e.stopPropagation();
                profMenu.classList.toggle('open');
            };
        }
        var backBtn = bar.querySelector('#cn-back-servers-mini');
        if (backBtn) {
            backBtn.onclick = function (e) {
                e.preventDefault();
                navigateSpa('/');
            };
        }
        var menuBtn = bar.querySelector('#cn-mobile-menu-btn');
        if (menuBtn) {
            menuBtn.onclick = function () { toggleDrawer(true); };
        }
        var logoutBtn = bar.querySelector('#cn-logout-btn');
        if (logoutBtn) {
            logoutBtn.onclick = function () {
                api('/auth/logout', { method: 'POST', body: '{}' }).finally(function () {
                    window.location.href = '/auth/login';
                });
            };
        }
        return bar;
    }

    document.addEventListener('click', function () {
        var pm = document.getElementById('cn-profile-menu');
        if (pm) pm.classList.remove('open');
        document.querySelectorAll('.cn-more-menu.open').forEach(function (m) { m.classList.remove('open'); });
    });

    function toggleDrawer(open) {
        var dr = document.getElementById('cn-server-drawer');
        var bd = document.getElementById('cn-drawer-backdrop');
        if (dr) dr.classList.toggle('open', !!open);
        if (bd) bd.classList.toggle('open', !!open);
    }

    function ensureDrawer(srvId) {
        var bd = document.getElementById('cn-drawer-backdrop');
        if (!bd) {
            bd = document.createElement('div');
            bd.id = 'cn-drawer-backdrop';
            bd.className = 'cn-drawer-backdrop';
            bd.onclick = function () { toggleDrawer(false); };
            document.body.appendChild(bd);
        }
        var dr = document.getElementById('cn-server-drawer');
        if (!dr) {
            dr = document.createElement('aside');
            dr.id = 'cn-server-drawer';
            dr.className = 'cn-server-drawer';
            document.body.appendChild(dr);
        }

        var srvRoute = parseServerRoute();
        var activeSub = activeMcTab ? activeMcTab : (srvRoute ? srvRoute.sub : 'console');

        function navBtn(key, label, iconSvg, isMc, pathSuffix) {
            var isAct = activeSub === key;
            return '<button type="button" class="cn-side-btn' + (isAct ? ' active' : '') + '" data-cn-nav="' + esc(key) + '" data-mc="' + (isMc ? '1' : '0') + '" data-path="' + esc(pathSuffix) + '">' +
                iconSvg + '<span>' + esc(label) + '</span></button>';
        }

        var mcGroup = currentIsMinecraft
            ? '<div class="cn-drawer-group-lbl">Minecraft</div>' +
              navBtn('players', 'Players', ICONS.players, true, 'players') +
              navBtn('worlds', 'Worlds', ICONS.worlds, true, 'worlds') +
              navBtn('plugins', 'Plugins', ICONS.plugins, true, 'plugins')
            : '';

        dr.innerHTML =
            '<div class="cn-drawer-header">' +
                buildLockupHtml() +
                '<button type="button" class="cn-icon-btn" id="cn-drawer-close-btn" style="width:32px;height:32px;">&times;</button>' +
            '</div>' +
            '<div class="cn-drawer-group-lbl">Manage</div>' +
            navBtn('console', 'Console', ICONS.console, false, '') +
            navBtn('files', 'Files', ICONS.files, false, '/files') +
            navBtn('databases', 'Databases', ICONS.databases, false, '/databases') +
            navBtn('schedules', 'Schedules', ICONS.schedules, false, '/schedules') +
            navBtn('users', 'Users', ICONS.users, false, '/users') +
            navBtn('backups', 'Backups', ICONS.backups, false, '/backups') +
            mcGroup +
            '<div class="cn-drawer-group-lbl">Configuration</div>' +
            navBtn('network', 'Network', ICONS.network, false, '/network') +
            navBtn('startup', 'Startup', ICONS.startup, false, '/startup') +
            navBtn('settings', 'Settings', ICONS.settings, false, '/settings') +
            navBtn('activity', 'Activity', ICONS.activity, false, '/activity') +
            '<div class="cn-drawer-group-lbl">Panel</div>' +
            '<a href="/" class="cn-side-btn">' + ICONS.servers + '<span>All Servers</span></a>' +
            '<a href="/account" class="cn-side-btn">' + ICONS.users + '<span>Account</span></a>' +
            (user && user.root_admin ? '<a href="/admin" class="cn-side-btn">' + ICONS.settings + '<span>Admin Panel</span></a>' : '');

        var closeBtn = dr.querySelector('#cn-drawer-close-btn');
        if (closeBtn) closeBtn.onclick = function () { toggleDrawer(false); };

        dr.querySelectorAll('[data-cn-nav]').forEach(function (btn) {
            btn.onclick = function () {
                var key = btn.getAttribute('data-cn-nav');
                var isMc = btn.getAttribute('data-mc') === '1';
                var suffix = btn.getAttribute('data-path');
                toggleDrawer(false);
                if (isMc) {
                    activeMcTab = key;
                    document.body.classList.add('cn-mc-active');
                    ensureDrawer(srvId);
                    openMcModule(srvId, key);
                } else {
                    navigateSpa('/server/' + srvId + suffix);
                }
            };
        });
    }

    // 7. 1:1 SERVER LIST PAGE (/)
    var dashSearch = '';
    var dashFilter = 'all';
    var dashShowOthers = false;
    var dashServers = [];
    var dashResCache = {};
    var dashEggsCache = {};

    function loadDashboardData() {
        if (window.location.pathname !== '/' || !user) return;
        var clientUrl = dashShowOthers && user.root_admin ? '/api/client?type=admin' : '/api/client';
        Promise.all([
            api(clientUrl),
            api('/api/client/comet/eggs').catch(function () { return { servers: {} }; })
        ]).then(function (pair) {
            if (window.location.pathname !== '/') return;
            var list = (pair[0] && pair[0].data) || [];
            dashEggsCache = (pair[1] && pair[1].servers) || {};
            dashServers = list.map(function (item) {
                var a = item.attributes || {};
                var allocs = (a.relationships && a.relationships.allocations && a.relationships.allocations.data) || [];
                var defAlloc = allocs.find(function (x) { return x.attributes && x.attributes.is_default; }) || allocs[0];
                var ip = defAlloc && defAlloc.attributes ? ((defAlloc.attributes.ip_alias || defAlloc.attributes.ip) + ':' + defAlloc.attributes.port) : (a.node || 'node');
                var eggMeta = dashEggsCache[a.identifier] || {};
                return {
                    id: a.identifier,
                    uuid: a.uuid,
                    name: a.name || a.identifier,
                    ip: ip,
                    node: a.node || '',
                    eggType: eggMeta.egg_type || 'generic',
                    eggName: eggMeta.egg_name || 'Server',
                    isMc: !!eggMeta.is_minecraft,
                    limits: a.limits || {}
                };
            });
            renderDashboardCards();
            dashServers.forEach(function (srv) {
                api('/api/client/servers/' + srv.id + '/resources').then(function (res) {
                    if (res && res.attributes) {
                        dashResCache[srv.id] = res.attributes;
                        if (window.location.pathname === '/') renderDashboardCards();
                    }
                }).catch(function () {});
            });
        }).catch(function () {});
    }

    function mountDashboardShell() {
        if (window.location.pathname !== '/' || !user) return;
        document.body.classList.add('cn-route-dashboard');
        var host = document.getElementById('cn-live-dashboard');
        if (!host) {
            host = document.createElement('section');
            host.id = 'cn-live-dashboard';
            host.className = 'cn-live-dashboard';
            host.innerHTML =
                '<div class="cn-dash-header">' +
                    '<div><h1 class="cn-dash-title">Servers</h1><p class="cn-dash-sub">Manage instances, monitor live resources, and launch consoles.</p></div>' +
                    (user.root_admin
                        ? '<button type="button" class="cn-admin-toggle" id="cn-toggle-others">' +
                            '<span id="cn-toggle-others-dot" style="width:8px;height:8px;border-radius:50%;background:#475569;"></span>' +
                            '<span id="cn-toggle-others-lbl">Showing your servers</span></button>'
                        : '') +
                '</div>' +
                '<div class="cn-dash-toolbar">' +
                    '<div class="cn-search-wrap">' +
                        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
                        '<input type="text" class="cn-search-input" id="cn-dash-search" placeholder="Search servers by name, IP, or egg..." />' +
                    '</div>' +
                    '<div class="cn-filter-group">' +
                        '<button type="button" class="cn-filter-pill active" data-df="all">All</button>' +
                        '<button type="button" class="cn-filter-pill" data-df="online">Online</button>' +
                        '<button type="button" class="cn-filter-pill" data-df="offline">Offline</button>' +
                    '</div>' +
                '</div>' +
                '<div class="cn-server-grid" id="cn-server-grid">' +
                    '<div class="cn-mc-card"><div class="cn-mc-sub">Loading your servers...</div></div>' +
                '</div>';

            var topbar = ensureTopbar();
            document.body.insertBefore(host, topbar ? topbar.nextSibling : document.body.firstChild);

            host.querySelector('#cn-dash-search').oninput = function (e) {
                dashSearch = e.target.value || '';
                renderDashboardCards();
            };
            host.querySelectorAll('[data-df]').forEach(function (btn) {
                btn.onclick = function () {
                    dashFilter = btn.getAttribute('data-df');
                    host.querySelectorAll('[data-df]').forEach(function (b) { b.classList.toggle('active', b === btn); });
                    renderDashboardCards();
                };
            });
            var adminBtn = host.querySelector('#cn-toggle-others');
            if (adminBtn) {
                adminBtn.onclick = function () {
                    dashShowOthers = !dashShowOthers;
                    host.querySelector('#cn-toggle-others-lbl').textContent = dashShowOthers ? "Showing all servers" : "Showing your servers";
                    host.querySelector('#cn-toggle-others-dot').style.background = dashShowOthers ? '#38bdf8' : '#475569';
                    loadDashboardData();
                };
            }
            loadDashboardData();
            if (dashResTimer) clearInterval(dashResTimer);
            dashResTimer = setInterval(loadDashboardData, 6000);
        }
    }

    function renderDashboardCards() {
        var grid = document.getElementById('cn-server-grid');
        if (!grid) return;
        var q = dashSearch.trim().toLowerCase();

        var filtered = dashServers.filter(function (s) {
            var res = dashResCache[s.id] || {};
            var st = (res.current_state || 'offline').toLowerCase();
            var isOn = st === 'running';
            if (dashFilter === 'online' && !isOn) return false;
            if (dashFilter === 'offline' && isOn) return false;
            if (!q) return true;
            return s.name.toLowerCase().indexOf(q) !== -1 ||
                s.ip.toLowerCase().indexOf(q) !== -1 ||
                s.eggName.toLowerCase().indexOf(q) !== -1 ||
                s.id.toLowerCase().indexOf(q) !== -1;
        });

        if (!filtered.length) {
            grid.innerHTML = '<div class="cn-mc-card"><div class="cn-mc-sub">No servers match your current filter.</div></div>';
            return;
        }

        grid.innerHTML = filtered.map(function (srv) {
            var res = dashResCache[srv.id] || {};
            var rawSt = (res.current_state || 'offline').toLowerCase();
            var stClass = rawSt === 'running' ? 'status-online' : ((rawSt === 'starting' || rawSt === 'stopping') ? 'status-starting' : 'status-offline');
            var stText = rawSt === 'running' ? 'Online' : (rawSt === 'starting' ? 'Starting' : (rawSt === 'stopping' ? 'Stopping' : 'Offline'));
            var rs = res.resources || {};
            var cpuVal = rs.cpu_absolute != null ? Number(rs.cpu_absolute).toFixed(1) + '%' : '0.0%';
            var ramVal = fmtBytes(rs.memory_bytes || 0);
            var diskVal = fmtBytes(rs.disk_bytes || 0);
            var bannerUrl = resolveBannerForEgg(srv.eggType, srv.eggName, srv.name);
            var badgeSvg = getEggBadgeSvg(srv.eggType);
            var isOffline = rawSt !== 'running';

            return '<article class="cn-srv-card ' + stClass + '" data-srv-id="' + esc(srv.id) + '">' +
                '<span class="cn-srv-status-bar"></span>' +
                '<div class="cn-srv-bg" style="background-image:url(\'' + bannerUrl.replace(/'/g, "\\'") + '\');"></div>' +
                '<div class="cn-srv-scrim"></div>' +
                '<div class="cn-srv-inner">' +
                    '<div class="cn-srv-head">' +
                        '<div class="cn-srv-id">' +
                            '<div class="cn-egg-badge">' + badgeSvg + '</div>' +
                            '<div style="min-width:0;">' +
                                '<div class="cn-srv-title">' + esc(srv.name) + ' <span class="cn-srv-hash">#' + esc(srv.id) + '</span></div>' +
                                '<div class="cn-srv-sub"><span>' + esc(srv.eggName) + '</span><span><span class="cn-state-dot"></span>' + stText + '</span></div>' +
                            '</div>' +
                        '</div>' +
                        '<div class="cn-more-wrap">' +
                            '<button type="button" class="cn-more-btn" aria-label="Actions">' +
                                '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>' +
                            '</button>' +
                            '<div class="cn-more-menu">' +
                                (isOffline
                                    ? '<button type="button" class="cn-more-item start" data-pwr="start">Start Server</button>'
                                    : '<button type="button" class="cn-more-item" data-pwr="restart">Restart</button>' +
                                      '<button type="button" class="cn-more-item danger" data-pwr="stop">Stop Server</button>') +
                                '<button type="button" class="cn-more-item" data-act="open">Open Console</button>' +
                                '<button type="button" class="cn-more-item" data-act="copy" data-ip="' + esc(srv.ip) + '">Copy Address</button>' +
                            '</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="cn-srv-foot">' +
                        '<div class="cn-stats-row">' +
                            '<span class="cn-stat-chip">CPU ' + esc(cpuVal) + '</span>' +
                            '<span class="cn-stat-chip">RAM ' + esc(ramVal) + '</span>' +
                            '<span class="cn-stat-chip">DISK ' + esc(diskVal) + '</span>' +
                        '</div>' +
                        '<span class="cn-ip-chip">' + esc(srv.ip) + '</span>' +
                    '</div>' +
                '</div>' +
            '</article>';
        }).join('');

        grid.querySelectorAll('.cn-srv-card').forEach(function (card) {
            var id = card.getAttribute('data-srv-id');
            var moreBtn = card.querySelector('.cn-more-btn');
            var menu = card.querySelector('.cn-more-menu');
            moreBtn.onclick = function (e) {
                e.stopPropagation();
                var wasOpen = menu.classList.contains('open');
                document.querySelectorAll('.cn-more-menu.open').forEach(function (m) { m.classList.remove('open'); });
                if (!wasOpen) menu.classList.add('open');
            };
            card.querySelectorAll('[data-pwr]').forEach(function (pBtn) {
                pBtn.onclick = function (e) {
                    e.stopPropagation();
                    menu.classList.remove('open');
                    api('/api/client/servers/' + id + '/power', { method: 'POST', body: JSON.stringify({ signal: pBtn.getAttribute('data-pwr') }) })
                        .then(function () { setTimeout(loadDashboardData, 700); });
                };
            });
            var copyBtn = card.querySelector('[data-act="copy"]');
            if (copyBtn) {
                copyBtn.onclick = function (e) {
                    e.stopPropagation();
                    menu.classList.remove('open');
                    if (navigator.clipboard) navigator.clipboard.writeText(copyBtn.getAttribute('data-ip')).catch(function () {});
                };
            }
            card.onclick = function () {
                window.location.href = '/server/' + id;
            };
        });
    }

    // 8. 1:1 SERVER HERO CARD, METRICS & STOCK CLUTTER HIDER
    function hideStockServerClutter() {
        var srvRoute = parseServerRoute();
        if (!srvRoute || srvRoute.sub !== 'console') return;
        // Hide stock bright Start/Restart/Stop power buttons group
        document.querySelectorAll('#app button').forEach(function (b) {
            var txt = (b.textContent || '').trim().toLowerCase();
            if ((txt === 'start' || txt === 'restart' || txt === 'stop') && b.parentElement && b.parentElement.querySelectorAll('button').length >= 2) {
                var par = b.parentElement;
                if (!par.querySelector('[class*="Terminal"], [class*="xterm"]')) {
                    par.style.display = 'none';
                }
            }
        });
        // Hide duplicate stock stat blocks (Address, Uptime, CPU Load, Memory, Disk) without touching Console terminal
        document.querySelectorAll('#app div').forEach(function (el) {
            if (el.dataset.cnChecked) return;
            if (el.querySelector('[class*="Terminal"], [class*="xterm"], [class*="Console__Container"], input[placeholder*="command"]')) return;
            var ch = el.children;
            if (ch.length >= 1 && ch.length <= 4) {
                var p = (el.textContent || '').trim();
                if (/^(Address|Uptime|CPU Load|Memory|Disk|Outbound|Inbound)/i.test(p) && p.length < 70) {
                    el.dataset.cnChecked = '1';
                    var cardBox = el.closest('[class*="GreyRowBox"], [class*="StatBlock"], div.rounded');
                    if (cardBox && !cardBox.querySelector('[class*="Terminal"], [class*="xterm"]')) {
                        cardBox.style.display = 'none';
                    }
                }
            }
        });
    }

    function renderServerHeroAndMetrics() {
        var srvRoute = parseServerRoute();
        if (!srvRoute || !user) return;

        var stage = document.getElementById('cn-server-stage');
        if (!stage) {
            stage = document.createElement('div');
            stage.id = 'cn-server-stage';
            stage.className = 'cn-server-stage';
            var topbar = ensureTopbar();
            document.body.insertBefore(stage, topbar ? topbar.nextSibling : document.body.firstChild);
        }

        var meta = currentServerMeta || {
            name: 'Server ' + srvRoute.id,
            ip: '',
            eggType: 'generic',
            eggName: 'Server',
            limits: {}
        };
        var res = currentServerRes || {};
        var rawSt = (res.current_state || 'offline').toLowerCase();
        var stClass = rawSt === 'running' ? '' : ((rawSt === 'starting' || rawSt === 'stopping') ? 'starting' : 'offline');
        var stText = rawSt === 'running' ? 'Online' : (rawSt === 'starting' ? 'Starting' : (rawSt === 'stopping' ? 'Stopping' : 'Offline'));
        var rs = res.resources || {};
        var heroUrl = resolveBannerForEgg(meta.eggType, meta.eggName, meta.name);
        var isConsoleOverview = (srvRoute.sub === 'console' && !activeMcTab);

        var cpuPct = rs.cpu_absolute != null ? Number(rs.cpu_absolute).toFixed(1) : '0.0';
        var cpuLimit = meta.limits && meta.limits.cpu ? meta.limits.cpu + '%' : 'Unlimited';
        var ramBytes = rs.memory_bytes || 0;
        var ramLimitBytes = meta.limits && meta.limits.memory ? meta.limits.memory * 1048576 : 0;
        var ramBar = ramLimitBytes > 0 ? Math.min(100, (ramBytes / ramLimitBytes) * 100) : Math.min(100, Number(cpuPct));
        var diskBytes = rs.disk_bytes || 0;
        var diskLimitBytes = meta.limits && meta.limits.disk ? meta.limits.disk * 1048576 : 0;
        var diskBar = diskLimitBytes > 0 ? Math.min(100, (diskBytes / diskLimitBytes) * 100) : 12;

        stage.innerHTML =
            '<section class="cn-hero-card">' +
                '<div class="cn-hero-art" style="background-image:url(\'' + heroUrl.replace(/'/g, "\\'") + '\');"></div>' +
                '<div class="cn-hero-scrim"></div>' +
                '<div class="cn-hero-inner">' +
                    '<div class="cn-hero-top">' +
                        '<div class="cn-hero-id">' +
                            '<div class="cn-egg-badge">' + getEggBadgeSvg(meta.eggType) + '</div>' +
                            '<div style="min-width:0;flex:1;">' +
                                '<div class="cn-hero-title-row">' +
                                    '<h1 class="cn-hero-title">' + esc(meta.name) + '</h1>' +
                                    '<span class="cn-hero-uptime">Uptime: <strong>' + esc(rawSt === 'running' ? fmtUptime(rs.uptime || 0) : '0s') + '</strong></span>' +
                                '</div>' +
                                '<div class="cn-hero-pills">' +
                                    '<span class="cn-status-pill ' + stClass + '"><span class="cn-state-dot" style="background:currentColor;"></span>' + stText + '</span>' +
                                    (meta.ip ? '<button type="button" class="cn-hero-ip-btn" id="cn-hero-copy-ip"><span>' + esc(meta.ip) + '</span><span style="color:#94a3b8;font-family:sans-serif;font-size:11px;" id="cn-hero-copy-lbl">Copy</span></button>' : '') +
                                '</div>' +
                            '</div>' +
                        '</div>' +
                        '<div class="cn-power-row">' +
                            '<button type="button" class="cn-pwr-btn start" data-hero-pwr="start" ' + (rawSt === 'running' ? 'disabled' : '') + '>&#9654; Start</button>' +
                            '<button type="button" class="cn-pwr-btn" data-hero-pwr="restart">&#8635; Restart</button>' +
                            '<button type="button" class="cn-pwr-btn stop" data-hero-pwr="stop" ' + (rawSt === 'offline' ? 'disabled' : '') + '>&#9632; Stop</button>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
            '</section>' +
            (isConsoleOverview
                ? '<div class="cn-metrics-row">' +
                    '<div class="cn-metric-card"><div class="cn-metric-top"><span>CPU Usage</span><span>Limit: ' + esc(cpuLimit) + '</span></div><div class="cn-metric-val">' + esc(cpuPct) + '%</div><div class="cn-metric-bar"><div class="cn-metric-fill" style="width:' + Math.min(100, Number(cpuPct)) + '%;"></div></div></div>' +
                    '<div class="cn-metric-card"><div class="cn-metric-top"><span>Memory</span><span>' + esc(ramLimitBytes ? fmtBytes(ramLimitBytes) : 'Unlimited') + '</span></div><div class="cn-metric-val">' + esc(fmtBytes(ramBytes)) + '</div><div class="cn-metric-bar"><div class="cn-metric-fill" style="width:' + ramBar.toFixed(1) + '%;"></div></div></div>' +
                    '<div class="cn-metric-card"><div class="cn-metric-top"><span>Disk Space</span><span>' + esc(diskLimitBytes ? fmtBytes(diskLimitBytes) : 'Unlimited') + '</span></div><div class="cn-metric-val">' + esc(fmtBytes(diskBytes)) + '</div><div class="cn-metric-bar"><div class="cn-metric-fill" style="width:' + diskBar.toFixed(1) + '%;"></div></div></div>' +
                  '</div>'
                : '');

        var copyBtn = stage.querySelector('#cn-hero-copy-ip');
        if (copyBtn) {
            copyBtn.onclick = function () {
                if (navigator.clipboard) navigator.clipboard.writeText(meta.ip).catch(function () {});
                var lbl = stage.querySelector('#cn-hero-copy-lbl');
                if (lbl) { lbl.textContent = 'Copied!'; setTimeout(function () { lbl.textContent = 'Copy'; }, 1200); }
            };
        }
        stage.querySelectorAll('[data-hero-pwr]').forEach(function (b) {
            b.onclick = function () {
                var sig = b.getAttribute('data-hero-pwr');
                b.disabled = true;
                api('/api/client/servers/' + srvRoute.id + '/power', { method: 'POST', body: JSON.stringify({ signal: sig }) })
                    .then(function () { setTimeout(fetchServerLiveState, 700); })
                    .catch(function () { b.disabled = false; });
            };
        });
    }

    function fetchServerLiveState() {
        var srvRoute = parseServerRoute();
        if (!srvRoute) return;
        api('/api/client/servers/' + srvRoute.id + '/resources').then(function (r) {
            if (parseServerRoute() && parseServerRoute().id === srvRoute.id && r && r.attributes) {
                currentServerRes = r.attributes;
                renderServerHeroAndMetrics();
            }
        }).catch(function () {});
    }

    // 9. MINECRAFT-ONLY MODULES (Players, Worlds, Modrinth Plugins)
    function openMcModule(uuid, tab) {
        var container = document.getElementById('cn-mc-drawer-panel');
        if (!container) {
            container = document.createElement('div');
            container.id = 'cn-mc-drawer-panel';
            container.className = 'cn-mc-drawer-panel';
            var stage = document.getElementById('cn-server-stage');
            document.body.insertBefore(container, stage ? stage.nextSibling : null);
        }
        container.innerHTML = '<div class="cn-mc-card"><div class="cn-mc-sub">Loading Minecraft ' + esc(tab) + '...</div></div>';

        if (tab === 'players') renderPlayersModule(uuid, container);
        else if (tab === 'worlds') renderWorldsModule(uuid, container);
        else if (tab === 'plugins') renderPluginsModule(uuid, container);
    }

    function renderPlayersModule(uuid, container) {
        var subTab = 'online';
        var query = '';
        var data = null;

        function postAction(payload, onDone) {
            api('/api/client/servers/' + uuid + '/comet/players/action', { method: 'POST', body: JSON.stringify(payload) })
                .then(function () { loadData(onDone); })
                .catch(function (err) { alert(err.message); });
        }

        function loadData(cb) {
            api('/api/client/servers/' + uuid + '/comet/players').then(function (res) {
                data = res; render(); if (cb) cb();
            }).catch(function (err) {
                container.innerHTML = '<div class="cn-mc-card"><div class="cn-mc-title">Players Error</div><div class="cn-mc-sub">' + esc(err.message) + '</div></div>';
            });
        }

        function render() {
            if (!data) return;
            var q = query.toLowerCase();
            var counts = {
                online: (data.online || []).length,
                whitelist: (data.whitelist || []).length,
                ops: (data.ops || []).length,
                banned: (data.banned || []).length,
                banned_ips: (data.banned_ips || []).length
            };

            var toolbar =
                '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px;">' +
                    '<input type="text" id="cn-mc-psearch" value="' + esc(query) + '" placeholder="Search player, UUID, or IP..." style="flex:1;min-width:200px;padding:9px 12px;border-radius:9px;background:#080c14;border:1px solid #1a2233;color:#f8fafc;" />' +
                    '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
                        '<button type="button" class="cn-btn" id="cn-mc-wl-toggle">Whitelist: <strong style="color:' + (data.whitelist_enabled ? '#34d399' : '#7dd3fc') + '">' + (data.whitelist_enabled ? 'ON' : 'OFF') + '</strong></button>' +
                        '<button type="button" class="cn-btn light" id="cn-mc-padd">Add Entry</button>' +
                    '</div>' +
                '</div>' +
                '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;">' +
                    ['online', 'whitelist', 'ops', 'banned', 'banned_ips'].map(function (k) {
                        var labels = { online: 'Online', whitelist: 'Whitelist', ops: 'Operators', banned: 'Banned', banned_ips: 'Banned IPs' };
                        return '<button type="button" class="cn-mc-nav-pill' + (subTab === k ? ' active' : '') + '" data-st="' + k + '">' + labels[k] + ' (' + counts[k] + ')</button>';
                    }).join('') +
                '</div>';

            var cardsHtml = '';
            if (subTab === 'online') {
                var list = (data.online || []).filter(function (p) { return !q || (p.name || '').toLowerCase().indexOf(q) !== -1; });
                cardsHtml = list.length ? list.map(function (p) {
                    var skin = encodeURIComponent(p.name || 'MHF_Steve');
                    return '<div class="cn-mc-card">' +
                        '<div class="cn-mc-card-top"><div class="cn-mc-id">' +
                            '<div class="cn-mc-avatar"><img src="https://mc-heads.net/avatar/' + skin + '/64" alt="' + esc(p.name) + '" onerror="this.src=\'https://mc-heads.net/avatar/MHF_Steve/64\'" /></div>' +
                            '<div class="cn-mc-meta"><div class="cn-mc-title">' + esc(p.name) + (p.is_op ? ' <span class="cn-badge cyan">OP</span>' : '') + '</div><div class="cn-mc-sub">' + esc(p.id || 'Online') + '</div></div>' +
                        '</div></div>' +
                        '<div class="cn-gm-row">' + ['survival', 'creative', 'adventure', 'spectator'].map(function (gm) {
                            return '<button type="button" class="cn-gm-pill" data-pa="gamemode" data-pname="' + esc(p.name) + '" data-gm="' + gm + '">' + gm.charAt(0).toUpperCase() + gm.slice(1) + '</button>';
                        }).join('') + '</div>' +
                        '<div class="cn-mc-foot">' +
                            '<button type="button" class="cn-btn" data-pa="' + (p.is_op ? 'deop' : 'op') + '" data-pname="' + esc(p.name) + '">' + (p.is_op ? 'De-OP' : 'Make OP') + '</button>' +
                            '<button type="button" class="cn-btn" data-pa="kick" data-pname="' + esc(p.name) + '">Kick</button>' +
                            '<button type="button" class="cn-btn danger" data-pa="ban" data-pname="' + esc(p.name) + '">Ban</button>' +
                        '</div></div>';
                }).join('') : '<div class="cn-mc-card"><div class="cn-mc-sub">No online players reported by SLP query (' + esc(data.online_count || 0) + '/' + esc(data.max_players || 20) + '). Note: Paper/Spigot limits anonymous sample list to 12 players unless query is enabled.</div></div>';
            } else {
                var arr = data[subTab] || [];
                cardsHtml = arr.length ? arr.map(function (row) {
                    var targetName = row.name || row.ip || 'Unknown';
                    var actKey = subTab === 'whitelist' ? 'whitelist_remove' : (subTab === 'ops' ? 'deop' : (subTab === 'banned' ? 'unban' : 'unban_ip'));
                    return '<div class="cn-mc-card"><div class="cn-mc-card-top">' +
                        '<div class="cn-mc-meta"><div class="cn-mc-title">' + esc(targetName) + '</div><div class="cn-mc-sub">' + esc(row.reason || row.uuid || (row.level ? 'OP Level ' + row.level : 'Saved entry')) + '</div></div>' +
                        '<button type="button" class="cn-btn danger" data-pa="' + actKey + '" data-pname="' + esc(targetName) + '">Remove</button>' +
                    '</div></div>';
                }).join('') : '<div class="cn-mc-card"><div class="cn-mc-sub">No entries found in ' + esc(subTab) + '.</div></div>';
            }

            container.innerHTML = toolbar + '<div class="cn-mc-card-grid">' + cardsHtml + '</div>';
            container.querySelector('#cn-mc-psearch').oninput = function (e) { query = e.target.value; render(); };
            container.querySelector('#cn-mc-wl-toggle').onclick = function () { postAction({ action: 'whitelist_toggle', enabled: !data.whitelist_enabled }); };
            container.querySelector('#cn-mc-padd').onclick = function () {
                openModal('Add Player / IP Entry',
                    '<input id="cn-m-pname" placeholder="Username or IP..." style="padding:9px 12px;border-radius:9px;background:#080c14;border:1px solid #1a2233;color:#f8fafc;" />' +
                    '<select id="cn-m-ptype" style="padding:9px 12px;border-radius:9px;background:#080c14;border:1px solid #1a2233;color:#f8fafc;"><option value="whitelist_add">Whitelist Player</option><option value="op">Make Operator (OP)</option><option value="ban">Ban Player</option><option value="ban_ip">Ban IP Address</option></select>' +
                    '<button type="button" class="cn-btn light" id="cn-m-psubmit">Execute Command</button>',
                    function (b) {
                        b.querySelector('#cn-m-psubmit').onclick = function () {
                            var nm = b.querySelector('#cn-m-pname').value.trim();
                            if (!nm) return;
                            postAction({ action: b.querySelector('#cn-m-ptype').value, player: nm }, closeModal);
                        };
                    }
                );
            };
            container.querySelectorAll('[data-st]').forEach(function (b) { b.onclick = function () { subTab = b.getAttribute('data-st'); render(); }; });
            container.querySelectorAll('[data-pa]').forEach(function (b) {
                b.onclick = function () {
                    postAction({ action: b.getAttribute('data-pa'), player: b.getAttribute('data-pname'), value: b.getAttribute('data-gm') || '' });
                };
            });
        }
        loadData();
    }

    function renderWorldsModule(uuid, container) {
        api('/api/client/servers/' + uuid + '/comet/worlds').then(function (data) {
            var worlds = data.worlds || [];
            if (!worlds.length) {
                container.innerHTML = '<div class="cn-mc-card"><div class="cn-mc-sub">No Minecraft worlds containing level.dat found yet. Start the server once to generate worlds.</div></div>';
                return;
            }
            container.innerHTML = '<div class="cn-mc-card-grid">' + worlds.map(function (w) {
                var seedInput = w.seed ? 'Seed: ' + w.seed : 'Random Seed';
                return '<div class="cn-mc-card">' +
                    '<div class="cn-mc-card-top"><div class="cn-mc-meta">' +
                        '<div class="cn-mc-title">' + esc(w.name) + (w.active ? ' <span class="cn-badge cyan">Active</span>' : '') + ' <span class="cn-badge">' + esc(w.dimension) + '</span></div>' +
                        '<div class="cn-mc-sub">' + esc(seedInput) + ' &bull; Difficulty: ' + esc(w.difficulty) + '</div>' +
                    '</div></div>' +
                    '<div class="cn-mc-foot">' +
                        '<button type="button" class="cn-btn" data-wcfg="' + esc(w.name) + '">Rules &amp; Configure</button>' +
                        '<button type="button" class="cn-btn" data-wbkp="' + esc(w.name) + '">Backup .tar.gz</button>' +
                        '<button type="button" class="cn-btn danger" data-wdel="' + esc(w.name) + '">Delete</button>' +
                    '</div></div>';
            }).join('') + '</div>';

            container.querySelectorAll('[data-wcfg]').forEach(function (b) {
                b.onclick = function () {
                    var wName = b.getAttribute('data-wcfg');
                    openModal('Configure World — ' + wName,
                        '<label style="font-size:12px;color:var(--cn-secondary);">Difficulty</label>' +
                        '<select id="cn-w-diff" style="padding:9px;border-radius:8px;background:#080c14;border:1px solid #1a2233;color:#fff;"><option value="peaceful">Peaceful</option><option value="easy">Easy</option><option value="normal" selected>Normal</option><option value="hard">Hard</option></select>' +
                        '<label><input type="checkbox" id="cn-w-pvp" checked /> Allow PvP</label>' +
                        '<label><input type="checkbox" id="cn-w-cb" /> Enable Command Blocks</label>' +
                        '<label><input type="checkbox" id="cn-w-ki" /> Keep Inventory (gamerule)</label>' +
                        '<label><input type="checkbox" id="cn-w-def" /> Set as default level-name</label>' +
                        '<button type="button" class="cn-btn light" id="cn-w-save">Apply to server.properties</button>',
                        function (mb) {
                            mb.querySelector('#cn-w-save').onclick = function () {
                                api('/api/client/servers/' + uuid + '/comet/worlds/configure', {
                                    method: 'POST',
                                    body: JSON.stringify({
                                        world: wName,
                                        difficulty: mb.querySelector('#cn-w-diff').value,
                                        pvp: mb.querySelector('#cn-w-pvp').checked,
                                        command_blocks: mb.querySelector('#cn-w-cb').checked,
                                        keep_inventory: mb.querySelector('#cn-w-ki').checked,
                                        set_default: mb.querySelector('#cn-w-def').checked
                                    })
                                }).then(function () { closeModal(); renderWorldsModule(uuid, container); });
                            };
                        }
                    );
                };
            });
            container.querySelectorAll('[data-wbkp]').forEach(function (b) {
                b.onclick = function () {
                    b.disabled = true; b.textContent = 'Compressing...';
                    api('/api/client/servers/' + uuid + '/comet/worlds/backup', {
                        method: 'POST', body: JSON.stringify({ world: b.getAttribute('data-wbkp') })
                    }).then(function () { b.textContent = 'Saved .tar.gz!'; }).catch(function () { b.textContent = 'Backup Failed'; b.disabled = false; });
                };
            });
            container.querySelectorAll('[data-wdel]').forEach(function (b) {
                b.onclick = function () {
                    var nm = b.getAttribute('data-wdel');
                    if (!confirm('Delete world "' + nm + '" permanently?')) return;
                    api('/api/client/servers/' + uuid + '/comet/worlds/delete', {
                        method: 'POST', body: JSON.stringify({ world: nm })
                    }).then(function () { renderWorldsModule(uuid, container); });
                };
            });
        }).catch(function (err) {
            container.innerHTML = '<div class="cn-mc-card"><div class="cn-mc-sub">' + esc(err.message) + '</div></div>';
        });
    }

    function renderPluginsModule(uuid, container) {
        var mode = 'installed';
        var query = '';

        function renderInstalled() {
            api('/api/client/servers/' + uuid + '/comet/plugins/installed').then(function (data) {
                var list = data.plugins || [];
                var head =
                    '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px;">' +
                        '<div style="font-size:15px;font-weight:700;">Installed Plugins (' + list.length + ')</div>' +
                        '<div style="display:flex;gap:6px;">' +
                            '<button type="button" class="cn-mc-nav-pill active" data-plm="installed">Installed</button>' +
                            '<button type="button" class="cn-mc-nav-pill" data-plm="browse">Modrinth Browser</button>' +
                        '</div>' +
                    '</div>';
                var rows = list.length ? list.map(function (pl) {
                    return '<div class="cn-mc-card">' +
                        '<div class="cn-mc-card-top"><div class="cn-mc-meta">' +
                            '<div class="cn-mc-title">' + esc(pl.name) + ' <span class="cn-badge ' + (pl.enabled ? 'green' : 'amber') + '">' + (pl.enabled ? 'Enabled' : 'Disabled') + '</span></div>' +
                            '<div class="cn-mc-sub">' + esc(pl.file) + ' &bull; ' + Math.round((pl.size || 0) / 1024) + ' KB</div>' +
                        '</div></div>' +
                        '<div class="cn-mc-foot">' +
                            '<button type="button" class="cn-btn" data-ptog="' + esc(pl.file) + '" data-pen="' + (pl.enabled ? '0' : '1') + '">' + (pl.enabled ? 'Disable' : 'Enable') + '</button>' +
                            '<button type="button" class="cn-btn danger" data-pdel="' + esc(pl.file) + '">Uninstall</button>' +
                        '</div></div>';
                }).join('') : '<div class="cn-mc-card"><div class="cn-mc-sub">No plugin .jar files in /plugins yet. Switch to Modrinth Browser to install one!</div></div>';

                container.innerHTML = head + '<div class="cn-mc-card-grid">' + rows + '</div>';
                container.querySelector('[data-plm="browse"]').onclick = function () { mode = 'browse'; renderBrowser(); };
                container.querySelectorAll('[data-ptog]').forEach(function (b) {
                    b.onclick = function () {
                        api('/api/client/servers/' + uuid + '/comet/plugins/toggle', {
                            method: 'POST', body: JSON.stringify({ file: b.getAttribute('data-ptog'), enabled: b.getAttribute('data-pen') === '1' })
                        }).then(renderInstalled);
                    };
                });
                container.querySelectorAll('[data-pdel]').forEach(function (b) {
                    b.onclick = function () {
                        var fl = b.getAttribute('data-pdel');
                        if (!confirm('Remove ' + fl + '?')) return;
                        api('/api/client/servers/' + uuid + '/comet/plugins/delete', {
                            method: 'POST', body: JSON.stringify({ file: fl })
                        }).then(renderInstalled);
                    };
                });
            });
        }

        function renderBrowser() {
            container.innerHTML =
                '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px;">' +
                    '<div style="display:flex;gap:8px;align-items:center;flex:1;min-width:220px;">' +
                        '<input type="text" id="cn-modrinth-q" value="' + esc(query) + '" placeholder="Search Modrinth plugins (e.g. EssentialsX, LuckPerms, spark)..." style="flex:1;padding:9px 12px;border-radius:9px;background:#080c14;border:1px solid #1a2233;color:#f8fafc;" />' +
                        '<button type="button" class="cn-btn light" id="cn-modrinth-go">Search</button>' +
                    '</div>' +
                    '<div style="display:flex;gap:6px;">' +
                        '<button type="button" class="cn-mc-nav-pill" data-plm="installed">Installed</button>' +
                        '<button type="button" class="cn-mc-nav-pill active" data-plm="browse">Modrinth Browser</button>' +
                    '</div>' +
                '</div>' +
                '<div id="cn-modrinth-results"><div class="cn-mc-card"><div class="cn-mc-sub">Fetching live plugins from Modrinth...</div></div></div>';

            container.querySelector('[data-plm="installed"]').onclick = function () { mode = 'installed'; renderInstalled(); };
            container.querySelector('#cn-modrinth-go').onclick = function () {
                query = container.querySelector('#cn-modrinth-q').value;
                renderBrowser();
            };

            api('/api/client/servers/' + uuid + '/comet/plugins/browse?q=' + encodeURIComponent(query)).then(function (data) {
                var hits = data.plugins || [];
                var resEl = container.querySelector('#cn-modrinth-results');
                if (!resEl) return;
                resEl.className = 'cn-mc-card-grid';
                resEl.innerHTML = hits.map(function (h) {
                    return '<div class="cn-mc-card">' +
                        '<div class="cn-mc-card-top"><div class="cn-mc-id">' +
                            (h.icon_url ? '<div class="cn-mc-avatar"><img src="' + esc(h.icon_url) + '" alt="" /></div>' : '') +
                            '<div class="cn-mc-meta"><div class="cn-mc-title">' + esc(h.name) + ' <span class="cn-badge cyan">Modrinth</span></div>' +
                            '<div class="cn-mc-sub">' + esc(h.author) + ' &bull; ' + (h.downloads || 0).toLocaleString() + ' downloads</div></div>' +
                        '</div></div>' +
                        '<div style="font-size:12.5px;color:var(--cn-secondary);line-height:1.45;">' + esc(h.description) + '</div>' +
                        '<div class="cn-mc-foot">' +
                            '<span class="cn-mc-sub">' + esc((h.categories || []).slice(0, 3).join(', ')) + '</span>' +
                            '<button type="button" class="cn-btn light act-inst" data-pid="' + esc(h.id) + '">Install Jar</button>' +
                        '</div></div>';
                }).join('');

                resEl.querySelectorAll('.act-inst').forEach(function (b) {
                    b.onclick = function () {
                        b.disabled = true; b.textContent = 'Downloading...';
                        api('/api/client/servers/' + uuid + '/comet/plugins/install', {
                            method: 'POST', body: JSON.stringify({ project_id: b.getAttribute('data-pid') })
                        }).then(function () { b.textContent = 'Installed'; }).catch(function () { b.textContent = 'Error'; b.disabled = false; });
                    };
                });
            });
        }

        if (mode === 'installed') renderInstalled(); else renderBrowser();
    }

    // 10. GOOGLE & DISCORD OAUTH2 (AUTH + /ACCOUNT)
    var GOOGLE_OAUTH_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">' +
        '<path fill="#EA4335" d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"/>' +
        '<path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"/>' +
        '<path fill="#FBBC05" d="M5.3 14.8c-.2-.8-.4-1.6-.4-2.5s.1-1.7.4-2.5L1.6 7C.6 9 0 11.2 0 13.5s.6 4.5 1.6 6.5l3.7-2.8z"/>' +
        '<path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.8C3.5 21.4 7.4 24 12 24z"/></svg>';

    var DISCORD_OAUTH_SVG = '<svg width="17" height="17" viewBox="0 0 24 24" fill="#5865F2" aria-hidden="true">' +
        '<path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3a13.8 13.8 0 0 0-.6 1.3 18.4 18.4 0 0 0-5.6 0A13.8 13.8 0 0 0 8.6 3a19.7 19.7 0 0 0-4.9 1.4C.6 9-.2 13.5.2 18a19.9 19.9 0 0 0 6 3 14.5 14.5 0 0 0 1.3-2.1 12.8 12.8 0 0 1-2-.9l.5-.4a14.2 14.2 0 0 0 12 0l.5.4a12.8 12.8 0 0 1-2 .9A14.5 14.5 0 0 0 17.8 21a19.9 19.9 0 0 0 6-3c.5-5.2-.8-9.7-3.5-13.6zM8.1 15.3c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4c1.2 0 2.1 1.1 2.1 2.4s-.9 2.4-2.1 2.4zm7.8 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4c1.2 0 2.1 1.1 2.1 2.4s-.9 2.4-2.1 2.4z"/></svg>';

    function consumeOAuthBanner() {
        try {
            var q = new URLSearchParams(window.location.search);
            var err = q.get('comet_oauth_error');
            var linked = q.get('comet_oauth_linked');
            if (!err && !linked) return null;
            q.delete('comet_oauth_error');
            q.delete('comet_oauth_linked');
            history.replaceState(null, '', window.location.pathname + (q.toString() ? '?' + q.toString() : '') + window.location.hash);
            return err ? { type: 'error', text: err } : { type: 'success', text: linked.charAt(0).toUpperCase() + linked.slice(1) + ' account linked successfully.' };
        } catch (e) {
            return null;
        }
    }

    var pendingOAuthNotice = consumeOAuthBanner();

    function enhanceAuthPage() {
        if (!window.location.pathname.startsWith('/auth')) return;
        var form = document.querySelector('#app form');
        if (!form || !form.parentNode) return;

        if (!document.getElementById('cn-auth-brand-top')) {
            var brandTop = document.createElement('div');
            brandTop.id = 'cn-auth-brand-top';
            brandTop.className = 'cn-auth-brand-top';
            brandTop.innerHTML = buildLockupHtml();
            form.parentNode.insertBefore(brandTop, form);
        }

        if (!window.location.pathname.startsWith('/auth/login')) return;
        var oauthCfg = cfg.oauth || {};
        var hasGoogle = !!oauthCfg.google;
        var hasDiscord = !!oauthCfg.discord;
        if ((!hasGoogle && !hasDiscord && !pendingOAuthNotice) || document.getElementById('cn-oauth-auth-box')) return;

        var box = document.createElement('div');
        box.id = 'cn-oauth-auth-box';
        var html = pendingOAuthNotice ? '<div class="cn-oauth-alert ' + pendingOAuthNotice.type + '">' + esc(pendingOAuthNotice.text) + '</div>' : '';
        if (hasGoogle || hasDiscord) {
            html += '<div class="cn-oauth-divider"><span>or continue with</span></div>' +
                '<div class="cn-oauth-grid' + (hasGoogle && hasDiscord ? '' : ' single') + '">' +
                (hasGoogle ? '<a class="cn-oauth-btn" href="/comet-oauth/google/redirect">' + GOOGLE_OAUTH_SVG + '<span>Google</span></a>' : '') +
                (hasDiscord ? '<a class="cn-oauth-btn" href="/comet-oauth/discord/redirect">' + DISCORD_OAUTH_SVG + '<span>Discord</span></a>' : '') +
                '</div>';
        }
        box.innerHTML = html;
        form.parentNode.appendChild(box);
    }

    var loadingAccountOAuth = false;
    function enhanceAccountPage() {
        if (window.location.pathname !== '/account') return;
        var oauthCfg = cfg.oauth || {};
        if ((!oauthCfg.google && !oauthCfg.discord && !pendingOAuthNotice) || document.getElementById('cn-account-oauth-card') || loadingAccountOAuth) return;

        var host = document.querySelector('#app [class*="PageContentBlock"]') || document.querySelector('#app main') || document.getElementById('app');
        if (!host) return;

        loadingAccountOAuth = true;
        api('/comet-oauth/account').then(function (res) {
            loadingAccountOAuth = false;
            if (window.location.pathname !== '/account' || document.getElementById('cn-account-oauth-card')) return;
            var providers = ((res && res.providers) || []).filter(function (p) { return p.enabled; });
            if (!providers.length && !pendingOAuthNotice) return;

            var card = document.createElement('section');
            card.id = 'cn-account-oauth-card';
            card.className = 'cn-acc-oauth-card';

            function renderCard(list) {
                var noticeHtml = pendingOAuthNotice ? '<div class="cn-oauth-alert ' + pendingOAuthNotice.type + '" style="margin-bottom:12px;">' + esc(pendingOAuthNotice.text) + '</div>' : '';
                var rowsHtml = list.map(function (p) {
                    var icon = p.key === 'google' ? GOOGLE_OAUTH_SVG : DISCORD_OAUTH_SVG;
                    var actionBtn = p.linked
                        ? '<button type="button" class="cn-mc-nav-pill cn-unlink-oauth" data-provider="' + esc(p.key) + '">Disconnect</button>'
                        : '<a class="cn-mc-nav-pill active" href="/comet-oauth/' + esc(p.key) + '/redirect" style="text-decoration:none;">Connect</a>';
                    return '<div class="cn-acc-oauth-row"><div class="cn-acc-oauth-left">' +
                        '<div class="cn-oauth-logo-tile ' + esc(p.key) + '">' + icon + '</div>' +
                        '<div><div style="font-size:13.5px;font-weight:700;">' + esc(p.name) + '</div>' +
                        '<div style="font-size:12px;color:var(--cn-muted);">' + (p.linked ? 'Linked as <strong style="color:#7dd3fc;">' + esc(p.handle || p.name) + '</strong>' : 'Not linked') + '</div></div>' +
                    '</div>' + actionBtn + '</div>';
                }).join('');

                card.innerHTML = '<div style="margin-bottom:12px;"><div style="font-size:15px;font-weight:700;">Connected Accounts</div><div style="font-size:12px;color:var(--cn-muted);">Sign in faster using your linked Google or Discord identity.</div></div>' +
                    noticeHtml + '<div style="display:flex;flex-direction:column;gap:10px;">' + rowsHtml + '</div>';

                card.querySelectorAll('.cn-unlink-oauth').forEach(function (btn) {
                    btn.onclick = function () {
                        var prov = btn.getAttribute('data-provider');
                        btn.disabled = true; btn.textContent = 'Disconnecting...';
                        api('/comet-oauth/' + prov + '/unlink', { method: 'POST', body: '{}' }).then(function () {
                            list = list.map(function (item) { return item.key === prov ? Object.assign({}, item, { linked: false, handle: null }) : item; });
                            renderCard(list);
                        });
                    };
                });
            }

            renderCard(providers);
            host.appendChild(card);
        }).catch(function () { loadingAccountOAuth = false; });
    }

    // 11. MAIN ROUTE COORDINATOR
    function cleanupRouteShells(nextPath) {
        var isDash = nextPath === '/';
        var isSrv = /^\/server\/[a-zA-Z0-9_-]+/.test(nextPath);
        document.body.classList.toggle('cn-panel-active', !!user);
        document.body.classList.toggle('cn-route-dashboard', isDash && !!user);
        document.body.classList.toggle('cn-route-server', isSrv && !!user);

        if (!isDash) {
            var dash = document.getElementById('cn-live-dashboard');
            if (dash) dash.remove();
            if (dashResTimer) { clearInterval(dashResTimer); dashResTimer = null; }
        }
        if (!isSrv) {
            currentServerUuid = null;
            currentIsMinecraft = false;
            currentServerMeta = null;
            currentServerRes = null;
            activeMcTab = null;
            document.body.classList.remove('cn-mc-active');
            if (serverResTimer) { clearInterval(serverResTimer); serverResTimer = null; }
            ['cn-server-stage', 'cn-mc-drawer-panel', 'cn-server-drawer', 'cn-drawer-backdrop'].forEach(function (id) {
                var el = document.getElementById(id);
                if (el) el.remove();
            });
        }
    }

    function checkRouteChange() {
        var nextPath = window.location.pathname;
        cleanupRouteShells(nextPath);
        ensureTopbar();
        enhanceAuthPage();
        enhanceAccountPage();

        if (nextPath === '/') {
            mountDashboardShell();
            return;
        }

        var srvRoute = parseServerRoute();
        if (!srvRoute || !user) return;

        hideStockServerClutter();
        if (srvRoute.id !== currentServerUuid) {
            currentServerUuid = srvRoute.id;
            currentIsMinecraft = false;
            currentServerMeta = null;
            currentServerRes = null;
            activeMcTab = null;
            document.body.classList.remove('cn-mc-active');

            Promise.all([
                api('/api/client/servers/' + srvRoute.id).catch(function () { return null; }),
                api('/api/client/servers/' + srvRoute.id + '/comet/status').catch(function () { return null; })
            ]).then(function (pair) {
                if (!parseServerRoute() || parseServerRoute().id !== srvRoute.id) return;
                var sAttr = pair[0] && pair[0].attributes ? pair[0].attributes : {};
                var cStat = pair[1] || {};
                var allocs = (sAttr.relationships && sAttr.relationships.allocations && sAttr.relationships.allocations.data) || [];
                var defAlloc = allocs.find(function (x) { return x.attributes && x.attributes.is_default; }) || allocs[0];
                var ip = defAlloc && defAlloc.attributes ? ((defAlloc.attributes.ip_alias || defAlloc.attributes.ip) + ':' + defAlloc.attributes.port) : '';

                currentIsMinecraft = !!cStat.is_minecraft;
                currentServerMeta = {
                    name: sAttr.name || ('Server ' + srvRoute.id),
                    ip: ip,
                    eggType: cStat.egg_type || 'generic',
                    eggName: cStat.egg_name || 'Server',
                    limits: sAttr.limits || {}
                };
                ensureTopbar();
                ensureDrawer(srvRoute.id);
                renderServerHeroAndMetrics();
                fetchServerLiveState();
                if (serverResTimer) clearInterval(serverResTimer);
                serverResTimer = setInterval(fetchServerLiveState, 3500);
            });
        } else {
            ensureDrawer(srvRoute.id);
            renderServerHeroAndMetrics();
        }
    }

    var mutationDebounce = null;
    var observer = new MutationObserver(function () {
        if (mutationDebounce) return;
        mutationDebounce = setTimeout(function () {
            mutationDebounce = null;
            enhanceAuthPage();
            enhanceAccountPage();
            hideStockServerClutter();
        }, 120);
    });

    if (document.body) {
        observer.observe(document.body, { childList: true, subtree: true });
    }

    ['pushState', 'replaceState'].forEach(function (fn) {
        var orig = history[fn];
        history[fn] = function () {
            orig.apply(history, arguments);
            setTimeout(checkRouteChange, 90);
        };
    });
    window.addEventListener('popstate', function () { setTimeout(checkRouteChange, 90); });
    window.addEventListener('DOMContentLoaded', checkRouteChange);
    setTimeout(checkRouteChange, 150);
})();
