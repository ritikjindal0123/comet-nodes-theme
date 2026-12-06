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
        sftp_aliases: {},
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
                if (!r.ok) {
                    var msg = body.error || (body.errors && body.errors[0] && body.errors[0].detail) || body.message || ('HTTP ' + r.status);
                    throw new Error(msg);
                }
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

    function fmtUptime(ms) {
        var sec = Math.floor(Math.max(0, Number(ms) || 0) / 1000);
        if (sec <= 0) return '0s';
        var d = Math.floor(sec / 86400);
        var h = Math.floor((sec % 86400) / 3600);
        var m = Math.floor((sec % 3600) / 60);
        var s = Math.floor(sec % 60);
        return (d > 0 ? d + 'd ' : '') +
            (h > 0 || d > 0 ? String(h).padStart(2, '0') + 'h ' : '') +
            String(m).padStart(2, '0') + 'm ' + String(s).padStart(2, '0') + 's';
    }

    // 1. 1-Second Comet Loader
    var loaderEl = document.getElementById('ptero-comet-loader');
    if (loaderEl) {
        setTimeout(function () { loaderEl.classList.add('is-hidden'); }, 1000);
    }

    // 2. Animated Ambient Starfield Canvas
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

    // 3. Brand Lockup + Inbuilt Banners + Icons
    function buildLockupInner() {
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
        return logoPart + '<span>' + esc(cfg.brand_text || 'COMET NODES') + '</span>';
    }

    function buildLockupHtml() {
        return '<span class="cn-brand-lockup">' + buildLockupInner() + '</span>';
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
            '<defs>' +
            '<linearGradient id="genBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0b101b"/><stop offset="100%" stop-color="#131c2e"/></linearGradient>' +
            '<radialGradient id="genG" cx="76%" cy="38%" r="54%"><stop offset="0%" stop-color="#38bdf8" stop-opacity="0.34"/><stop offset="100%" stop-color="#0b101b" stop-opacity="0"/></radialGradient>' +
            '</defs>' +
            '<rect width="800" height="320" fill="url(#genBg)"/><rect width="800" height="320" fill="url(#genG)"/>' +
            '<polygon points="0,0 240,0 130,320 0,320" fill="#0d1422" opacity="0.68"/>' +
            '<polygon points="500,0 800,0 800,260 610,190" fill="#17243b" opacity="0.55"/>' +
            '<g transform="translate(530,86)" opacity="0.28" stroke="#38bdf8" stroke-width="6" fill="none">' +
            '<rect x="0" y="0" width="160" height="128" rx="18"/>' +
            '<polyline points="34,42 62,64 34,86"/><line x1="78" y1="86" x2="124" y2="86"/>' +
            '</g></svg>'
        )
    };

    function resolveEffectiveEggType(eggType, eggName, srvName) {
        if (eggType && eggType !== 'generic') return eggType;
        var txt = ((eggName || '') + ' ' + (srvName || '')).toLowerCase();
        if (/\b(mc|minecraft|paper|purpur|spigot|bukkit|forge|neoforge|fabric|quilt|folia|velocity|waterfall|bungeecord|bedrock|pocketmine)\b/.test(txt)) return 'minecraft';
        if (/\b(py|python|pycord|nextcord|django|flask|fastapi)\b/.test(txt)) return 'python';
        if (/\b(js|node|nodejs|node\.js|discord|bot|ts|typescript)\b/.test(txt)) return 'nodejs';
        return 'generic';
    }

    function getEggBrandLogoHtml(txt) {
        var s = String(txt || '').toLowerCase();
        var map = [
            { rx: /\bpurpur\b/, src: '/themes/comet/assets/eggs/purpur.svg?v=3.5.0', alt: 'Purpur' },
            { rx: /\bfolia\b/, src: '/themes/comet/assets/eggs/folia.svg?v=3.5.0', alt: 'Folia' },
            { rx: /\bvelocity\b/, src: '/themes/comet/assets/eggs/velocity.svg?v=3.5.0', alt: 'Velocity' },
            { rx: /\bwaterfall\b/, src: '/themes/comet/assets/eggs/waterfall.svg?v=3.5.0', alt: 'Waterfall' },
            { rx: /\bfabric\b/, src: '/themes/comet/assets/eggs/fabric.png?v=3.5.0', alt: 'Fabric' },
            { rx: /\bpaper\b/, src: '/themes/comet/assets/eggs/paper.svg?v=3.5.0', alt: 'Paper' }
        ];
        for (var i = 0; i < map.length; i++) {
            if (map[i].rx.test(s)) {
                return '<img src="' + map[i].src + '" alt="' + map[i].alt + '" style="width:24px;height:24px;object-fit:contain;border-radius:0;image-rendering:auto;" />';
            }
        }
        return '';
    }

    function getEggBadgeSvg(eggType, eggName, srvName) {
        var brandImg = getEggBrandLogoHtml((eggName || '') + ' ' + (srvName || ''));
        if (brandImg) return brandImg;
        var eff = resolveEffectiveEggType(eggType, eggName, srvName);
        if (eff === 'minecraft') {
            return '<svg viewBox="0 0 32 32" fill="none">' +
                '<polygon points="16,3 29,9 16,15 3,9" fill="#59b842"/>' +
                '<polygon points="3,9 16,15 16,29 3,23" fill="#7c5438"/>' +
                '<polygon points="16,15 29,9 29,23 16,29" fill="#5a3b26"/>' +
                '<polygon points="3,9 16,15 16,18 3,12" fill="#469933"/>' +
                '<polygon points="16,15 29,9 29,12 16,18" fill="#377828"/></svg>';
        }
        if (eff === 'python') {
            return '<svg viewBox="0 0 100 100" fill="none">' +
                '<path d="M50 8 C35 8 29 13 29 22 L29 31 L50 31 L50 35 L22 35 C13 35 8 41 8 52 C8 63 13 69 22 69 L24 69 L24 58 C24 50 30 47 39 47 L61 47 C67 47 71 43 71 36 L71 22 C71 13 65 8 50 8 Z" fill="#38bdf8"/>' +
                '<circle cx="38.5" cy="19.5" r="4" fill="#09101d"/>' +
                '<path d="M50 92 C65 92 71 87 71 78 L71 69 L50 69 L50 65 L78 65 C87 65 92 59 92 48 C92 37 87 31 78 31 L76 31 L76 42 C76 50 70 53 61 53 L39 53 C33 53 29 57 29 64 L29 78 C29 87 35 92 50 92 Z" fill="#fbbf24"/>' +
                '<circle cx="61.5" cy="80.5" r="4" fill="#09101d"/></svg>';
        }
        if (eff === 'nodejs') {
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

    // 4B. Sleek Animated Toast Stack, Confirm Modal, Custom Toggle Switches & Custom Dropdowns
    var toastStack = null;
    function toast(msg, type) {
        if (!toastStack) {
            toastStack = document.createElement('div');
            toastStack.id = 'cn-toast-stack';
            toastStack.className = 'cn-toast-stack';
            document.body.appendChild(toastStack);
        }
        var el = document.createElement('div');
        el.className = 'cn-toast ' + (type || 'info');
        el.innerHTML = '<span class="cn-toast-dot"></span><span style="flex:1;line-height:1.4;">' + esc(msg) + '</span>';
        toastStack.appendChild(el);
        setTimeout(function () {
            el.style.opacity = '0';
            el.style.transform = 'translateY(8px)';
            el.style.transition = 'opacity 0.18s ease, transform 0.18s ease';
            setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 200);
        }, 3600);
    }

    function openConfirm(title, message, okLabel, onOk, isDanger) {
        openModal(title,
            '<div style="font-size:13.5px;color:var(--cn-secondary);line-height:1.5;">' + esc(message) + '</div>' +
            '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;">' +
                '<button type="button" class="cn-btn" id="cn-conf-cancel">Cancel</button>' +
                '<button type="button" class="cn-btn ' + (isDanger ? 'danger' : 'light') + '" id="cn-conf-ok">' + esc(okLabel || 'Confirm') + '</button>' +
            '</div>',
            function (mb) {
                mb.querySelector('#cn-conf-cancel').onclick = closeModal;
                mb.querySelector('#cn-conf-ok').onclick = function () { closeModal(); if (onOk) onOk(); };
            }
        );
    }

    function toggleSwitchHtml(id, label, checked, extraAttrs) {
        return '<label class="cn-toggle-row">' +
            '<span class="cn-toggle-label">' + esc(label) + '</span>' +
            '<input type="checkbox" class="cn-toggle-inp"' + (id ? ' id="' + esc(id) + '"' : '') + (checked ? ' checked' : '') + (extraAttrs ? ' ' + extraAttrs : '') + ' />' +
            '<span class="cn-toggle-track"><span class="cn-toggle-thumb"></span></span>' +
        '</label>';
    }

    function checkBoxHtml(extraClass, checked, extraAttrs) {
        return '<label style="position:relative;display:inline-flex;align-items:center;cursor:pointer;margin:0;">' +
            '<input type="checkbox" class="cn-toggle-inp ' + esc(extraClass || '') + '"' + (checked ? ' checked' : '') + (extraAttrs ? ' ' + extraAttrs : '') + ' />' +
            '<span class="cn-check-box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span>' +
        '</label>';
    }

    function buildCustomSelectHtml(id, options, selectedVal, styleStr) {
        var cur = options.find(function (o) { return String(o.value) === String(selectedVal); }) || options[0] || { value: '', label: 'Select' };
        var optsHtml = options.map(function (o) {
            var act = String(o.value) === String(cur.value);
            return '<button type="button" class="cn-cselect-opt' + (act ? ' active' : '') + '" data-cs-val="' + esc(o.value) + '">' +
                '<span>' + esc(o.label) + '</span>' +
                (act ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>' : '') +
            '</button>';
        }).join('');

        return '<div class="cn-cselect" id="' + esc(id) + '" data-val="' + esc(cur.value) + '"' + (styleStr ? ' style="' + esc(styleStr) + '"' : '') + '>' +
            '<button type="button" class="cn-cselect-btn"><span class="cn-cselect-lbl">' + esc(cur.label) + '</span>' +
                '<svg class="cn-cselect-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>' +
            '</button>' +
            '<div class="cn-cselect-menu">' + optsHtml + '</div>' +
        '</div>';
    }

    function bindCustomSelects(root, onSelectChange) {
        root.querySelectorAll('.cn-cselect').forEach(function (wrap) {
            var btn = wrap.querySelector('.cn-cselect-btn');
            if (!btn) return;
            btn.onclick = function (e) {
                e.stopPropagation();
                var wasOpen = wrap.classList.contains('open');
                document.querySelectorAll('.cn-cselect.open').forEach(function (w) { w.classList.remove('open'); });
                if (!wasOpen) wrap.classList.add('open');
            };
            wrap.querySelectorAll('.cn-cselect-opt').forEach(function (opt) {
                opt.onclick = function (e) {
                    e.stopPropagation();
                    var val = opt.getAttribute('data-cs-val');
                    var lbl = opt.textContent;
                    wrap.setAttribute('data-val', val);
                    var lblEl = wrap.querySelector('.cn-cselect-lbl');
                    if (lblEl) lblEl.textContent = lbl;
                    wrap.querySelectorAll('.cn-cselect-opt').forEach(function (o) { o.classList.toggle('active', o === opt); });
                    wrap.classList.remove('open');
                    if (onSelectChange) onSelectChange(wrap.id, val);
                };
            });
        });
    }

    // 5. Redesigned Precision 1.65px Stroke Icons (Clean Carbon Aesthetic)
    var ICONS = {
        overview: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="8" height="9" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="14" width="8" height="7" rx="2"/></svg>',
        console: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><polyline points="7.5 9.5 11 12.2 7.5 15"/><line x1="12.5" y1="15" x2="16.5" y2="15"/></svg>',
        files: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4.2l2 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/></svg>',
        sftp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="4"/><path d="M10.85 12.15 20 3"/><path d="M16 7l3 3"/><path d="M18.5 4.5 21 7"/></svg>',
        properties: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="2" y1="14" x2="6" y2="14"/><line x1="10" y1="8" x2="14" y2="8"/><line x1="18" y1="16" x2="22" y2="16"/></svg>',
        databases: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5.5" rx="7.5" ry="2.6"/><path d="M4.5 5.5v13c0 1.4 3.4 2.6 7.5 2.6s7.5-1.2 7.5-2.6v-13"/><path d="M4.5 12c0 1.4 3.4 2.6 7.5 2.6s7.5-1.2 7.5-2.6"/></svg>',
        schedules: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><polyline points="12 7.5 12 12 15.2 13.8"/></svg>',
        users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9.5 12.2 11.3 14l3.5-3.8"/></svg>',
        backups: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="4.5" rx="1.2"/><path d="M5 8.5v10a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 18.5v-10"/><line x1="10" y1="12.5" x2="14" y2="12.5"/></svg>',
        players: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M17 20v-2a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 5 18v2"/><circle cx="11" cy="7.5" r="3.2"/><path d="M21 20v-1.8a3.2 3.2 0 0 0-2.5-3.1"/><path d="M16.2 4.6a3.2 3.2 0 0 1 0 5.8"/></svg>',
        versions: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4 7.5 12 12l8-4.5L12 3z"/><path d="M4 12.5 12 17l8-4.5"/><path d="M4 17 12 21.5 20 17"/></svg>',
        plugins: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M19 13h1a1.5 1.5 0 0 0 0-3h-1a1 1 0 0 1-1-1V7a1.5 1.5 0 0 0-1.5-1.5h-2a1 1 0 0 1-1-1v-1a1.5 1.5 0 0 0-3 0v1a1 1 0 0 1-1 1H6.5A1.5 1.5 0 0 0 5 7v2a1 1 0 0 1-1 1H3a1.5 1.5 0 0 0 0 3h1a1 1 0 0 1 1 1v3a1.5 1.5 0 0 0 1.5 1.5h10A1.5 1.5 0 0 0 18 17v-3a1 1 0 0 1 1-1z"/></svg>',
        mods: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 4.8L19 9.7l-4.8 1.9L12 16.5l-1.9-4.9L5.2 9.7l4.9-1.9L12 3z"/><path d="M19 16l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2z"/></svg>',
        modpacks: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.8 4.5 7v10l7.5 4.2 7.5-4.2V7L12 2.8z"/><path d="M4.5 7 12 11.2 19.5 7"/><path d="M12 11.2v10"/></svg>',
        worlds: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M3.8 12h16.4"/><path d="M12 3.5a12 12 0 0 1 0 17 12 12 0 0 1 0-17z"/></svg>',
        addons: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="9" width="16" height="11" rx="2"/><path d="M7 9V6.5A1.5 1.5 0 0 1 8.5 5h7A1.5 1.5 0 0 1 17 6.5V9"/><line x1="9" y1="14" x2="15" y2="14"/></svg>',
        network: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="6" rx="1.5"/><rect x="4" y="14" width="16" height="6" rx="1.5"/><circle cx="8" cy="7" r="0.8" fill="currentColor"/><circle cx="8" cy="17" r="0.8" fill="currentColor"/></svg>',
        subdomains: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 3.4 9 14 14 0 0 1-3.4 9 14 14 0 0 1-3.4-9A14 14 0 0 1 12 3z"/></svg>',
        startup: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
        settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
        activity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg>',
        servers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><circle cx="7" cy="6.5" r="1" fill="currentColor"/><circle cx="7" cy="17.5" r="1" fill="currentColor"/></svg>',
        cpu: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="1" y1="9" x2="4" y2="9"/></svg>',
        ram: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65"><rect x="3" y="7" width="18" height="10" rx="2"/><path d="M7 17v2m5-2v2m5-2v2"/></svg>',
        disk: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="14" x2="21" y2="14"/><circle cx="7" cy="17" r="1" fill="currentColor"/></svg>'
    };

    var EYE_OPEN_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
    var EYE_OFF_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

    var GOOGLE_OAUTH_SVG = '<svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">' +
        '<path fill="#EA4335" d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"/>' +
        '<path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"/>' +
        '<path fill="#FBBC05" d="M5.3 14.8c-.2-.8-.4-1.6-.4-2.5s.1-1.7.4-2.5L1.6 7C.6 9 0 11.2 0 13.5s.6 4.5 1.6 6.5l3.7-2.8z"/>' +
        '<path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.8C3.5 21.4 7.4 24 12 24z"/></svg>';

    var DISCORD_OAUTH_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="#5865F2" aria-hidden="true">' +
        '<path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3a13.8 13.8 0 0 0-.6 1.3 18.4 18.4 0 0 0-5.6 0A13.8 13.8 0 0 0 8.6 3a19.7 19.7 0 0 0-4.9 1.4C.6 9-.2 13.5.2 18a19.9 19.9 0 0 0 6 3 14.5 14.5 0 0 0 1.3-2.1 12.8 12.8 0 0 1-2-.9l.5-.4a14.2 14.2 0 0 0 12 0l.5.4a12.8 12.8 0 0 1-2 .9A14.5 14.5 0 0 0 17.8 21a19.9 19.9 0 0 0 6-3c.5-5.2-.8-9.7-3.5-13.6zM8.1 15.3c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4c1.2 0 2.1 1.1 2.1 2.4s-.9 2.4-2.1 2.4zm7.8 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4c1.2 0 2.1 1.1 2.1 2.4s-.9 2.4-2.1 2.4z"/></svg>';

    // 6. Topbar & Drawer & React Stock Bar Hider
    var currentServerUuid = null;
    var currentIsMinecraft = false;
    var activeMcTab = null;
    var currentServerMeta = null;
    var currentServerRes = null;
    var serverResTimer = null;
    var dashResTimer = null;
    var telemetrySamples = [];

    var MC_FEATURE_KEYS = ['players', 'versions', 'plugins', 'mods', 'modpacks', 'worlds', 'addons', 'properties'];

    function parseServerRoute() {
        var m = window.location.pathname.match(/^\/server\/([a-zA-Z0-9_-]+)(?:\/([a-zA-Z0-9_-]+))?/);
        return m ? { id: m[1], sub: m[2] || 'console' } : null;
    }

    function parseMcRootRoute() {
        var m = window.location.pathname.match(/^\/([a-zA-Z0-9_-]+)\/?$/);
        if (!m) return null;
        var k = m[1].toLowerCase();
        return MC_FEATURE_KEYS.indexOf(k) !== -1 ? k : null;
    }

    function getServerStageRoute() {
        var s = parseServerRoute();
        if (s) return s;
        var mc = parseMcRootRoute();
        if (mc && currentServerUuid) return { id: currentServerUuid, sub: mc };
        return null;
    }

    function navigateMcFeature(key, srvId) {
        if (srvId) {
            try { localStorage.setItem('cn_last_mc_srv', srvId); } catch (e) {}
        }
        var target = '/' + key;
        if (window.location.pathname === target) {
            checkRouteChange();
            return;
        }
        try {
            window.history.pushState(null, '', target);
        } catch (e) {
            window.location.href = target;
            return;
        }
        checkRouteChange();
    }

    function forceHidePterodactylNativeNav() {
        if (!user) return;
        // 1. Hide top NavigationBar structurally (works even when Webpack hashes class names)
        var anchor = document.querySelector('#app #logo') || document.querySelector('#app a[href="/account"]');
        if (anchor) {
            var cur = anchor;
            while (cur && cur.parentElement && cur.parentElement.id !== 'app') {
                var p = cur.parentElement;
                var rect = cur.getBoundingClientRect ? cur.getBoundingClientRect() : null;
                if (rect && rect.height >= 36 && rect.height <= 110 && rect.width >= window.innerWidth * 0.7 && !cur.querySelector('.xterm, form')) {
                    cur.setAttribute('data-cn-hidden-nav', '1');
                    break;
                }
                cur = p;
            }
        }
        // 2. Keep SubNavigation clickable offscreen so SPA links work cleanly without ugly scrollbars
        document.querySelectorAll('#app [class*="SubNavigation"], #app nav, #app div').forEach(function (el) {
            if (el.getAttribute('data-cn-hidden-subnav')) return;
            var srvLinks = el.querySelectorAll('a[href^="/server/"]');
            if (srvLinks.length >= 3 && !el.querySelector('.xterm, form, input')) {
                var r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
                if (r && r.height > 0 && r.height <= 90) {
                    el.setAttribute('data-cn-hidden-subnav', '1');
                }
            }
        });
        // 3. Kill Pterodactyl's cyan ProgressBar line globally on every page/route
        document.querySelectorAll('#app [class*="ProgressBar"], #app [class*="BarFill"], #app div').forEach(function (el) {
            if (el.getAttribute('data-cn-hidden-nav')) return;
            var cls = String(el.className || '');
            if (/ProgressBar|BarFill/i.test(cls)) {
                el.setAttribute('data-cn-hidden-nav', '1');
                return;
            }
            var r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
            if (r && r.height > 0 && r.height <= 6 && r.width >= 30 && !el.children.length) {
                var bg = parseRgb(window.getComputedStyle(el).backgroundColor);
                if (bg && bg.b > 170 && bg.r < 140) {
                    el.setAttribute('data-cn-hidden-nav', '1');
                }
            }
        });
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
        if (/^\/server\/[a-zA-Z0-9_-]+\/subdomains\/?$/.test(targetPath)) {
            try {
                window.history.pushState(null, '', targetPath);
                checkRouteChange();
                return;
            } catch (e) {}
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
        var mcRoot = parseMcRootRoute();
        var hasDrawer = !!(srvRoute || mcRoot);
        var skin = encodeURIComponent(user.username || 'MHF_Steve');
        // Server Dashboard & Standalone MC feature routes use left sidebar drawer; Server List & Account show [Comet] | COMET NODES
        var leftHtml = hasDrawer
            ? '<button type="button" class="cn-nav-icon-btn" id="cn-mobile-menu-btn" aria-label="Menu">' +
                '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>' +
              '</button>'
            : '<a href="/" class="cn-brand-lockup">' + buildLockupInner() + '</a>';

        var ipChipHtml = (hasDrawer && currentServerMeta && currentServerMeta.ip)
            ? '<span class="cn-nav-ip-chip">' + esc(currentServerMeta.ip) + '</span>'
            : '';

        var adminBtnHtml = (!hasDrawer && user.root_admin)
            ? '<a href="/admin" class="cn-nav-icon-btn" title="Admin Panel">' +
                '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>' +
              '</a>'
            : '';

        bar.innerHTML = '<div class="cn-navbar-inner">' +
            leftHtml +
            '<div class="cn-topbar-right">' +
                ipChipHtml +
                adminBtnHtml +
                '<button type="button" class="cn-mc-profile-btn" id="cn-head-profile-btn">' +
                    '<span class="cn-mc-head-box"><img src="https://mc-heads.net/avatar/' + skin + '/64" alt="' + esc(user.username) + '" onerror="this.src=\'https://mc-heads.net/avatar/MHF_Steve/64\'" /></span>' +
                    '<span class="cn-profile-name">' + esc(user.username || 'Account') + '</span>' +
                '</button>' +
                '<div class="cn-profile-menu" id="cn-profile-menu">' +
                    '<div class="cn-pm-head"><div class="cn-pm-name">' + esc(user.name || user.username) + '</div><div class="cn-pm-email">' + esc(user.email || '') + '</div></div>' +
                    '<a class="cn-pm-item" href="/">All Servers</a>' +
                    '<a class="cn-pm-item" href="/account">Account Settings</a>' +
                    (user.root_admin ? '<div class="cn-pm-sep"></div><a class="cn-pm-item admin" href="/admin">Admin Area</a><a class="cn-pm-item admin" href="/admin/comet">Comet Branding &amp; OAuth</a>' : '') +
                    '<div class="cn-pm-sep"></div><button type="button" class="cn-pm-item danger" id="cn-logout-btn">Sign Out</button>' +
                '</div>' +
            '</div>' +
        '</div>';

        var headBtn = bar.querySelector('#cn-head-profile-btn');
        var profMenu = bar.querySelector('#cn-profile-menu');
        if (headBtn && profMenu) {
            headBtn.onclick = function (e) { e.stopPropagation(); profMenu.classList.toggle('open'); };
        }
        var menuBtn = bar.querySelector('#cn-mobile-menu-btn');
        if (menuBtn) menuBtn.onclick = function () { toggleDrawer(true); };

        var logoutBtn = bar.querySelector('#cn-logout-btn');
        if (logoutBtn) {
            logoutBtn.onclick = function () {
                api('/auth/logout', { method: 'POST', body: '{}' }).finally(function () { window.location.href = '/auth/login'; });
            };
        }
        return bar;
    }

    document.addEventListener('click', function () {
        var pm = document.getElementById('cn-profile-menu');
        if (pm) pm.classList.remove('open');
        document.querySelectorAll('.cn-more-menu.open, .cn-cselect.open, .cn-fm-menu.open').forEach(function (m) { m.classList.remove('open'); });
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
        var mcRoot = parseMcRootRoute();
        var activeSub = activeMcTab ? activeMcTab : (mcRoot || (srvRoute ? srvRoute.sub : 'console'));

        function navBtn(key, label, iconSvg, isMc, pathSuffix) {
            var isAct = activeSub === key;
            return '<button type="button" class="cn-side-btn' + (isAct ? ' active' : '') + '" data-cn-nav="' + esc(key) + '" data-mc="' + (isMc ? '1' : '0') + '" data-path="' + esc(pathSuffix) + '">' +
                iconSvg + '<span>' + esc(label) + '</span></button>';
        }

        var chevSvg = '<svg class="cn-side-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="6 9 12 15 18 9"/></svg>';

        var mcGroup = currentIsMinecraft
            ? '<div class="cn-drawer-group-lbl">Addons</div>' +
              navBtn('players', 'Players', ICONS.players, true, 'players') +
              navBtn('versions', 'Versions', ICONS.versions, true, 'versions') +
              navBtn('plugins', 'Plugins', ICONS.plugins, true, 'plugins') +
              navBtn('mods', 'Mods', ICONS.mods, true, 'mods') +
              navBtn('modpacks', 'Modpacks', ICONS.modpacks, true, 'modpacks') +
              navBtn('worlds', 'Worlds', ICONS.worlds, true, 'worlds') +
              navBtn('addons', 'Addons', ICONS.addons, true, 'addons')
            : '';

        var filesExpanded = activeSub === 'files' || activeSub === 'properties';
        var settingsExpanded = activeSub === 'settings' || activeSub === 'startup';

        dr.innerHTML =
            '<div class="cn-drawer-header">' +
                buildLockupHtml() +
                '<button type="button" class="cn-nav-icon-btn" id="cn-drawer-close-btn" style="width:30px;height:30px;">&times;</button>' +
            '</div>' +
            '<a href="/" class="cn-sidebar-back-btn">' +
                '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="15 18 9 12 15 6"/></svg>' +
                '<span>All Servers</span>' +
            '</a>' +
            '<div class="cn-drawer-group-lbl">General</div>' +
            navBtn('console', 'Overview', ICONS.overview, false, '') +
            '<div class="cn-side-row' + (filesExpanded ? ' expanded has-active' : '') + '" id="cn-row-files">' +
                '<button type="button" class="cn-side-btn" data-cn-expand="cn-row-files">' +
                    ICONS.files + '<span>Files</span>' + chevSvg +
                '</button>' +
                '<div class="cn-side-sub-list">' +
                    '<button type="button" class="cn-side-sub-btn' + (activeSub === 'files' ? ' active' : '') + '" data-cn-nav="files" data-mc="0" data-path="/files">' + ICONS.files + '<span>File Manager</span></button>' +
                    '<button type="button" class="cn-side-sub-btn" data-cn-nav="settings" data-mc="0" data-path="/settings">' + ICONS.sftp + '<span>SFTP</span></button>' +
                    (currentIsMinecraft ? '<button type="button" class="cn-side-sub-btn' + (activeSub === 'properties' ? ' active' : '') + '" data-cn-nav="properties" data-mc="1" data-path="properties">' + ICONS.properties + '<span>Properties</span></button>' : '') +
                '</div>' +
            '</div>' +
            '<div class="cn-side-row' + (settingsExpanded ? ' expanded has-active' : '') + '" id="cn-row-settings">' +
                '<button type="button" class="cn-side-btn" data-cn-expand="cn-row-settings">' +
                    ICONS.settings + '<span>Settings</span>' + chevSvg +
                '</button>' +
                '<div class="cn-side-sub-list">' +
                    '<button type="button" class="cn-side-sub-btn' + (activeSub === 'settings' ? ' active' : '') + '" data-cn-nav="settings" data-mc="0" data-path="/settings">' + ICONS.settings + '<span>General &amp; Info</span></button>' +
                    '<button type="button" class="cn-side-sub-btn' + (activeSub === 'startup' ? ' active' : '') + '" data-cn-nav="startup" data-mc="0" data-path="/startup">' + ICONS.startup + '<span>Startup</span></button>' +
                '</div>' +
            '</div>' +
            mcGroup +
            '<div class="cn-drawer-group-lbl">Management</div>' +
            navBtn('backups', 'Backups', ICONS.backups, false, '/backups') +
            navBtn('network', 'Network', ICONS.network, false, '/network') +
            navBtn('subdomains', 'Subdomains', ICONS.subdomains, false, '/subdomains') +
            navBtn('databases', 'Databases', ICONS.databases, false, '/databases') +
            '<div class="cn-drawer-group-lbl">Configuration</div>' +
            navBtn('schedules', 'Schedules', ICONS.schedules, false, '/schedules') +
            navBtn('users', 'Users', ICONS.users, false, '/users') +
            navBtn('activity', 'Activity', ICONS.activity, false, '/activity');

        var closeBtn = dr.querySelector('#cn-drawer-close-btn');
        if (closeBtn) closeBtn.onclick = function () { toggleDrawer(false); };

        dr.querySelectorAll('[data-cn-expand]').forEach(function (expBtn) {
            expBtn.onclick = function (e) {
                e.stopPropagation();
                var r = document.getElementById(expBtn.getAttribute('data-cn-expand'));
                if (r) r.classList.toggle('expanded');
            };
        });

        dr.querySelectorAll('[data-cn-nav]').forEach(function (btn) {
            btn.onclick = function () {
                var key = btn.getAttribute('data-cn-nav');
                var isMc = btn.getAttribute('data-mc') === '1';
                var suffix = btn.getAttribute('data-path');
                toggleDrawer(false);
                if (isMc) {
                    navigateMcFeature(key, srvId);
                } else {
                    navigateSpa('/server/' + srvId + suffix);
                }
            };
        });
    }

    // 7. 1:1 SERVER LIST VIEW (dashboard-preview.html)
    var dashSearch = '';
    var dashFilter = 'all';
    var dashShowOthers = false;
    var dashServers = [];
    var dashResCache = {};
    var dashEggsCache = {};
    var dashIconsCache = {};

    function loadDashboardData() {
        if (window.location.pathname !== '/' || !user) return;
        var adminSuffix = dashShowOthers && user.root_admin ? '?type=admin' : '';
        var clientUrl = '/api/client' + adminSuffix;
        Promise.all([
            api(clientUrl),
            api('/api/client/comet/eggs' + adminSuffix).catch(function () { return { servers: {} }; })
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
                    isMc: !!eggMeta.is_minecraft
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
                if ((srv.isMc || resolveEffectiveEggType(srv.eggType, srv.eggName, srv.name) === 'minecraft') && dashIconsCache[srv.id] === undefined) {
                    dashIconsCache[srv.id] = '';
                    api('/api/client/servers/' + srv.id + '/comet/icon').then(function (ir) {
                        if (ir && ir.has_icon && ir.data_url) {
                            dashIconsCache[srv.id] = ir.data_url;
                            if (window.location.pathname === '/') renderDashboardCards();
                        }
                    }).catch(function () {});
                }
            });
        }).catch(function () {});
    }

    function mountDashboardShell() {
        if (window.location.pathname !== '/' || !user) return;
        var host = document.getElementById('cn-live-dashboard');
        if (!host) {
            host = document.createElement('section');
            host.id = 'cn-live-dashboard';
            host.className = 'cn-live-dashboard';
            host.innerHTML =
                '<div class="cn-dash-header">' +
                    '<div><h1 class="cn-dash-title">Servers</h1><p class="cn-dash-sub">Select an instance to launch the live console or manage resources.</p></div>' +
                    (user.root_admin
                        ? '<button type="button" class="cn-switch-btn" id="cn-toggle-others">' +
                            '<span class="cn-switch-track"><span class="cn-switch-thumb"></span></span>' +
                            '<span id="cn-toggle-others-lbl">Showing your servers</span></button>'
                        : '') +
                '</div>' +
                '<div class="cn-dash-toolbar">' +
                    '<div class="cn-dash-left-tools">' +
                        '<div class="cn-search-wrap">' +
                            '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
                            '<input type="text" class="cn-search-input" id="cn-dash-search" placeholder="Search servers by name, IP, or egg..." />' +
                        '</div>' +
                        '<div class="cn-filter-chips">' +
                            '<button type="button" class="cn-filter-chip active" data-df="all">All</button>' +
                            '<button type="button" class="cn-filter-chip" data-df="online">Online</button>' +
                            '<button type="button" class="cn-filter-chip" data-df="offline">Offline</button>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
                '<div class="cn-server-grid" id="cn-server-grid">' +
                    '<div class="cn-mc-card"><div class="cn-mc-sub">Loading your servers...</div></div>' +
                '</div>';

            var topbar = ensureTopbar();
            document.body.insertBefore(host, topbar ? topbar.nextSibling : document.body.firstChild);

            host.querySelector('#cn-dash-search').oninput = function (e) { dashSearch = e.target.value || ''; renderDashboardCards(); };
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
                    adminBtn.classList.toggle('on', dashShowOthers);
                    host.querySelector('#cn-toggle-others-lbl').textContent = dashShowOthers ? "Showing others server" : "Showing your servers";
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
        if (!grid || grid.querySelector('.cn-more-menu.open')) return;
        var q = dashSearch.trim().toLowerCase();

        var filtered = dashServers.filter(function (s) {
            var res = dashResCache[s.id] || {};
            var st = (res.current_state || 'offline').toLowerCase();
            var isOn = st === 'running';
            if (dashFilter === 'online' && !isOn) return false;
            if (dashFilter === 'offline' && isOn) return false;
            if (!q) return true;
            return s.name.toLowerCase().indexOf(q) !== -1 || s.ip.toLowerCase().indexOf(q) !== -1 ||
                s.eggName.toLowerCase().indexOf(q) !== -1 || s.id.toLowerCase().indexOf(q) !== -1;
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
            var customIco = dashIconsCache[srv.id];
            var badgeHtml = customIco ? ('<img src="' + esc(customIco) + '" alt="" />') : getEggBadgeSvg(srv.eggType, srv.eggName, srv.name);
            var isOffline = rawSt !== 'running';

            return '<article class="cn-srv-card ' + stClass + '" data-srv-id="' + esc(srv.id) + '">' +
                '<span class="cn-srv-status-bar"></span>' +
                '<div class="cn-card-bg-layer">' +
                    '<div class="cn-card-bg-art" style="background-image:url(\'' + bannerUrl.replace(/'/g, "\\'") + '\');"></div>' +
                    '<div class="cn-card-bg-scrim"></div>' +
                '</div>' +
                '<div class="cn-srv-inner">' +
                    '<div class="cn-srv-head">' +
                        '<div class="cn-srv-id">' +
                            '<div class="cn-egg-badge">' + badgeHtml + '</div>' +
                            '<div style="min-width:0;flex:1;">' +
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
                            '<span class="cn-stat-chip">' + ICONS.cpu + esc(cpuVal) + '</span>' +
                            '<span class="cn-stat-chip">' + ICONS.ram + esc(ramVal) + '</span>' +
                            '<span class="cn-stat-chip">' + ICONS.disk + esc(diskVal) + '</span>' +
                        '</div>' +
                        '<span class="cn-ip-mini">' + esc(srv.ip) + '</span>' +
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
                    e.stopPropagation(); menu.classList.remove('open');
                    api('/api/client/servers/' + id + '/power', { method: 'POST', body: JSON.stringify({ signal: pBtn.getAttribute('data-pwr') }) })
                        .then(function () { setTimeout(loadDashboardData, 700); });
                };
            });
            var copyBtn = card.querySelector('[data-act="copy"]');
            if (copyBtn) {
                copyBtn.onclick = function (e) {
                    e.stopPropagation(); menu.classList.remove('open');
                    if (navigator.clipboard) navigator.clipboard.writeText(copyBtn.getAttribute('data-ip')).catch(function () {});
                };
            }
            card.onclick = function () { window.location.href = '/server/' + id; };
        });
    }

    // 8. 1:1 SERVER HERO CARD, METRICS, LIVE WEBSOCKET CONSOLE & STACKED TELEMETRY CHARTS
    var activeWs = null;
    var activeWsSrv = null;
    var consoleLogs = [];
    var consoleHistory = [];
    var consoleHistIdx = -1;

    function stripAnsi(s) {
        return String(s || '').replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '').replace(/\r/g, '');
    }

    function appendConsoleLine(raw, forcedClass) {
        var clean = stripAnsi(raw);
        if (!clean.trim()) return;
        var cls = forcedClass || '';
        if (!cls) {
            if (/\[(WARN|WARNING)\]/i.test(clean)) cls = 'warn';
            else if (/\[(ERROR|FATAL|SEVERE)\]|exception|traceback|failed/i.test(clean)) cls = 'err';
            else if (/Done \(|Listening on|marked as running|online|Ready/i.test(clean)) cls = 'ok';
            else if (/container@pterodactyl~/i.test(clean)) cls = 'muted';
        }
        consoleLogs.push({ text: clean, cls: cls });
        if (consoleLogs.length > 350) consoleLogs.shift();

        var box = document.getElementById('cn-ws-log');
        if (box) {
            var line = document.createElement('div');
            line.className = 'cn-log-line' + (cls ? ' ' + cls : '');
            line.textContent = clean;
            box.appendChild(line);
            while (box.children.length > 350) box.removeChild(box.firstChild);
            box.scrollTop = box.scrollHeight;
        }
    }

    function closeServerWebSocket() {
        activeWsSrv = null;
        if (activeWs) {
            try { activeWs.close(); } catch (e) {}
            activeWs = null;
        }
    }

    function connectServerWebSocket(srvId) {
        if (activeWsSrv === srvId && activeWs && activeWs.readyState <= 1) return;
        closeServerWebSocket();
        activeWsSrv = srvId;

        api('/api/client/servers/' + srvId + '/websocket').then(function (r) {
            if (activeWsSrv !== srvId || !r || !r.data || !r.data.socket) return;
            var ws = new WebSocket(r.data.socket);
            activeWs = ws;

            ws.onopen = function () {
                ws.send(JSON.stringify({ event: 'auth', args: [r.data.token] }));
            };

            ws.onmessage = function (ev) {
                var pkt = null;
                try { pkt = JSON.parse(ev.data); } catch (e) { return; }
                if (!pkt || !pkt.event) return;

                if (pkt.event === 'auth success') {
                    ws.send(JSON.stringify({ event: 'send logs', args: [null] }));
                } else if (pkt.event === 'console output' || pkt.event === 'install output') {
                    (pkt.args || []).forEach(function (line) { appendConsoleLine(line); });
                } else if (pkt.event === 'daemon message') {
                    (pkt.args || []).forEach(function (line) { appendConsoleLine(line, 'muted'); });
                } else if (pkt.event === 'daemon error') {
                    (pkt.args || []).forEach(function (line) { appendConsoleLine(line, 'err'); });
                } else if (pkt.event === 'status' && pkt.args && pkt.args[0]) {
                    if (!currentServerRes) currentServerRes = { resources: {} };
                    currentServerRes.current_state = pkt.args[0];
                    if (pkt.args[0] !== 'running') {
                        uptimeBaseMs = 0;
                        uptimeAnchorTs = 0;
                    }
                    updateServerHeroAndTelemetry();
                } else if (pkt.event === 'stats' && pkt.args && pkt.args[0]) {
                    try {
                        var st = JSON.parse(pkt.args[0]);
                        if (!currentServerRes) currentServerRes = {};
                        currentServerRes.current_state = st.state || currentServerRes.current_state || 'offline';
                        currentServerRes.resources = {
                            cpu_absolute: st.cpu_absolute || 0,
                            memory_bytes: st.memory_bytes || 0,
                            disk_bytes: st.disk_bytes || 0,
                            network_rx_bytes: (st.network && st.network.rx_bytes) || 0,
                            network_tx_bytes: (st.network && st.network.tx_bytes) || 0,
                            uptime: st.uptime || 0
                        };
                        pushTelemetryPoint(currentServerRes.resources, true);
                        updateServerHeroAndTelemetry();
                    } catch (e) {}
                } else if (pkt.event === 'token expiring' || pkt.event === 'token expired') {
                    api('/api/client/servers/' + srvId + '/websocket').then(function (nr) {
                        if (activeWs === ws && ws.readyState === 1 && nr && nr.data) {
                            ws.send(JSON.stringify({ event: 'auth', args: [nr.data.token] }));
                        }
                    }).catch(function () {});
                }
            };

            ws.onclose = function () {
                if (activeWs === ws) {
                    activeWs = null;
                    if (activeWsSrv === srvId && getServerStageRoute() && getServerStageRoute().id === srvId) {
                        setTimeout(function () { connectServerWebSocket(srvId); }, 2500);
                    }
                }
            };
        }).catch(function (err) {
            appendConsoleLine('[Comet Console] Waiting for Wings websocket (' + (err.message || 'connecting') + ')...', 'muted');
        });
    }

    function hideStockServerClutter() {
        var srvRoute = parseServerRoute();
        if (!srvRoute || activeMcTab || srvRoute.sub === 'console') return;
        skinSubpageElements();
    }

    function parseRgb(str) {
        var m = String(str || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (!m) return null;
        return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] !== undefined ? Number(m[4]) : 1 };
    }

    function setReactInputValue(inp, val) {
        try {
            var setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
            setter.call(inp, val);
        } catch (e) {
            inp.value = val;
        }
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        inp.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function computeRelativeMovePath(fromDir, toDir, fileName) {
        var norm = function (p) {
            return String(p || '/').replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
        };
        var fParts = norm(fromDir);
        var tParts = norm(toDir);
        var i = 0;
        while (i < fParts.length && i < tParts.length && fParts[i] === tParts[i]) i++;
        var ups = fParts.length - i;
        var rel = [];
        for (var u = 0; u < ups; u++) rel.push('..');
        for (var j = i; j < tParts.length; j++) rel.push(tParts[j]);
        rel.push(fileName);
        return rel.length === 1 ? ('./' + rel[0]) : rel.join('/');
    }

    function injectMoveFolderHelper(modalRoot) {
        var srvRoute = parseServerRoute();
        if (!srvRoute || srvRoute.sub !== 'files') return;
        var inp = modalRoot.querySelector('input[name="name"]');
        if (!inp || modalRoot.querySelector('#cn-move-helper')) return;

        var modalTxt = (modalRoot.textContent || '').toLowerCase();
        var isMove = modalTxt.indexOf('move') !== -1 || modalTxt.indexOf('new path') !== -1 || (inp.value && inp.value.indexOf('/') !== -1);
        if (!isMove) return;

        var rawHash = (window.location.hash || '').replace(/^#/, '');
        var curDir = '/' + rawHash.replace(/^\/+|\/+$/g, '');
        if (curDir === '') curDir = '/';
        var baseName = (inp.value || '').split('/').pop() || 'file';

        var helper = document.createElement('div');
        helper.id = 'cn-move-helper';
        helper.className = 'cn-move-helper';

        function applyDest(destDir) {
            var rel = computeRelativeMovePath(curDir, destDir, baseName);
            setReactInputValue(inp, rel);
            helper.querySelectorAll('.cn-move-chip[data-dest]').forEach(function (c) {
                c.classList.toggle('active', c.getAttribute('data-dest') === destDir);
            });
        }

        function renderDirChips(browseDir, folders) {
            var parentParts = curDir.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
            var parentDir = parentParts.length > 0 ? ('/' + parentParts.slice(0, -1).join('/')) : '/';

            var quickHtml = '';
            if (curDir !== '/') {
                quickHtml += '<button type="button" class="cn-move-chip" data-dest="' + esc(parentDir) + '">&uarr; .. (Parent Folder)</button>';
                quickHtml += '<button type="button" class="cn-move-chip" data-dest="/">/ (Root Folder)</button>';
            }

            var browseUpParts = browseDir.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
            var browseUp = browseUpParts.length > 0 ? ('/' + browseUpParts.slice(0, -1).join('/')) : '/';

            var subHtml = '';
            if (browseDir !== '/') {
                subHtml += '<button type="button" class="cn-move-chip" data-open="' + esc(browseUp) + '">.. Open Parent</button>';
            }
            (folders || []).forEach(function (f) {
                var full = (browseDir === '/' ? '' : browseDir) + '/' + f;
                subHtml += '<button type="button" class="cn-move-chip" data-dest="' + esc(full) + '">/' + esc(f) + '</button>';
            });

            helper.innerHTML =
                '<div class="cn-move-title">Quick Move Destination (Current: ' + esc(curDir) + ')</div>' +
                (quickHtml ? '<div class="cn-move-chips">' + quickHtml + '</div>' : '') +
                '<div class="cn-move-title" style="color:var(--cn-secondary);margin-top:2px;">Browse Folder: ' + esc(browseDir) + '</div>' +
                '<div class="cn-move-chips">' + (subHtml || '<span style="font-size:11.5px;color:var(--cn-muted);">No subfolders here</span>') + '</div>';

            helper.querySelectorAll('[data-dest]').forEach(function (btn) {
                btn.onclick = function () { applyDest(btn.getAttribute('data-dest')); };
            });
            helper.querySelectorAll('[data-open]').forEach(function (btn) {
                btn.onclick = function () { loadFolders(btn.getAttribute('data-open')); };
            });
        }

        function loadFolders(dir) {
            renderDirChips(dir, []);
            api('/api/client/servers/' + srvRoute.id + '/files/list?directory=' + encodeURIComponent(dir)).then(function (r) {
                var list = (r && r.data) || [];
                var dirs = list.filter(function (x) { return x.attributes && !x.attributes.is_file; })
                    .map(function (x) { return x.attributes.name; })
                    .slice(0, 14);
                renderDirChips(dir, dirs);
            }).catch(function () {});
        }

        var parentNode = inp.parentNode;
        if (parentNode && parentNode.parentNode) {
            parentNode.parentNode.insertBefore(helper, parentNode.nextSibling);
            loadFolders(curDir !== '/' ? ('/' + curDir.replace(/^\/+|\/+$/g, '').split('/').slice(0, -1).join('/')) : '/');
        }
    }

    function skinSubpageElements() {
        var srvRoute = parseServerRoute();
        var isFiles = srvRoute && srvRoute.sub === 'files';
        var roots = [document.getElementById('app'), document.getElementById('modal-portal')].filter(Boolean);

        roots.forEach(function (appRoot) {
            appRoot.querySelectorAll('button, a[role="button"]').forEach(function (btn) {
                if (btn.dataset.cnSkinBtn) return;
                var cs = window.getComputedStyle(btn);
                var bg = parseRgb(cs.backgroundColor);
                if (!bg || bg.a < 0.2) return;
                if (btn.closest('[role="menu"], [class*="DropdownMenu"]')) {
                    btn.dataset.cnSkinBtn = '1';
                    btn.style.setProperty('background', 'transparent', 'important');
                    btn.style.setProperty('color', '#e5e7eb', 'important');
                    return;
                }
                btn.dataset.cnSkinBtn = '1';
                btn.style.setProperty('border-radius', '9px', 'important');
                btn.style.setProperty('font-weight', '600', 'important');
                var label = (btn.textContent || '').trim();
                var isSecondaryFileBtn = isFiles && /^(Create Directory|New File|Trash|Move|Archive)$/i.test(label);
                if (isSecondaryFileBtn) {
                    btn.style.setProperty('background', '#14171e', 'important');
                    btn.style.setProperty('border', '1px solid #222630', 'important');
                    btn.style.setProperty('color', '#f3f4f6', 'important');
                } else if (bg.b > bg.r + 35 && bg.b > 120) {
                    btn.style.setProperty('background', '#38bdf8', 'important');
                    btn.style.setProperty('color', '#06111c', 'important');
                    btn.style.setProperty('border', '1px solid #38bdf8', 'important');
                    btn.style.setProperty('font-weight', '700', 'important');
                } else if (bg.r > bg.g + 45 && bg.r > 120) {
                    btn.style.setProperty('background', 'rgba(48, 16, 26, 0.72)', 'important');
                    btn.style.setProperty('border', '1px solid rgba(244, 63, 94, 0.36)', 'important');
                    btn.style.setProperty('color', '#fda4af', 'important');
                } else if (bg.r >= 35 && bg.r <= 125 && bg.g >= 35 && bg.g <= 125 && bg.b >= 40 && bg.b <= 145) {
                    btn.style.setProperty('background', '#14171e', 'important');
                    btn.style.setProperty('border', '1px solid #222630', 'important');
                    btn.style.setProperty('color', '#f3f4f6', 'important');
                }
            });

            appRoot.querySelectorAll('div, section, form').forEach(function (box) {
                if (box.dataset.cnSkinBox || box.closest('[data-cn-hidden-nav], [data-cn-hidden-subnav]')) return;
                var cs = window.getComputedStyle(box);
                var bg = parseRgb(cs.backgroundColor);
                if (!bg || bg.a < 0.4) return;
                if (bg.r > 215 && bg.g > 215 && bg.b > 215) {
                    box.dataset.cnSkinBox = '1';
                    box.style.setProperty('background-color', '#14171e', 'important');
                    box.style.setProperty('border', '1px solid #262b36', 'important');
                    box.style.setProperty('color', '#f3f4f6', 'important');
                    box.style.setProperty('border-radius', '12px', 'important');
                } else if (bg.r >= 28 && bg.r <= 95 && bg.g >= 30 && bg.g <= 105 && bg.b >= 36 && bg.b <= 125) {
                    box.dataset.cnSkinBox = '1';
                    box.style.setProperty('background-color', '#111318', 'important');
                    box.style.setProperty('border-color', '#1e222b', 'important');
                }
            });
        });

        var portal = document.getElementById('modal-portal');
        if (portal) injectMoveFolderHelper(portal);
    }

    var lastNetBytes = null;
    var lastNetTs = 0;
    var uptimeBaseMs = 0;
    var uptimeAnchorTs = 0;

    function getComputedUptimeMs() {
        if (!currentServerRes || currentServerRes.current_state !== 'running') return 0;
        if (uptimeAnchorTs > 0) return Math.max(0, uptimeBaseMs + (Date.now() - uptimeAnchorTs));
        return Math.max(0, Number(currentServerRes.resources && currentServerRes.resources.uptime) || 0);
    }

    function syncUptimeClock(reportedMs, isWs) {
        var st = currentServerRes && currentServerRes.current_state;
        if (st !== 'running') {
            uptimeBaseMs = 0;
            uptimeAnchorTs = 0;
            return;
        }
        var ms = Number(reportedMs);
        if (!isFinite(ms) || ms < 0) return;
        // Pterodactyl REST /resources caches uptime in Redis for ~20s; ignore stale REST ticks once anchored
        if (!isWs && uptimeAnchorTs > 0) return;
        if (uptimeAnchorTs === 0) {
            uptimeBaseMs = ms;
            uptimeAnchorTs = Date.now();
            return;
        }
        var cur = getComputedUptimeMs();
        // Only re-anchor if server restarted (big drop) or clock drifted significantly (>4s)
        if (ms < cur - 8000 || Math.abs(ms - cur) > 4000) {
            uptimeBaseMs = ms;
            uptimeAnchorTs = Date.now();
        }
    }

    function pushTelemetryPoint(rs, isWs) {
        var now = Date.now();
        var totNet = Number(rs.network_rx_bytes || 0) + Number(rs.network_tx_bytes || 0);
        var netKbps = 0;
        if (lastNetBytes !== null && lastNetTs > 0 && now > lastNetTs) {
            var dt = (now - lastNetTs) / 1000;
            netKbps = Math.max(0, (totNet - lastNetBytes) / 1024 / dt);
        }
        lastNetBytes = totNet;
        lastNetTs = now;
        if (rs.uptime != null) syncUptimeClock(rs.uptime, !!isWs);

        telemetrySamples.push({
            cpu: Number(rs.cpu_absolute || 0),
            ramMb: Number(rs.memory_bytes || 0) / 1048576,
            netKbps: netKbps
        });
        if (telemetrySamples.length > 28) telemetrySamples.shift();
    }

    function buildAreaSvg(points, mode, color, idPrefix) {
        var pts = points.slice();
        while (pts.length < 2) pts.unshift(pts.length ? pts[0] : 0);
        var w = 400, h = 92, padTop = 8, padBot = 6;
        var minV = Math.min.apply(null, pts);
        var maxV = Math.max.apply(null, pts);
        var yMin = 0, yMax = 10;

        if (mode === 'ram') {
            var span = Math.max(8, (maxV - minV) * 1.8);
            yMin = Math.max(0, minV - span * 0.35);
            yMax = Math.max(yMin + 8, maxV + span * 0.35);
        } else if (mode === 'cpu') {
            yMin = 0;
            yMax = Math.max(4, maxV * 1.35);
        } else {
            yMin = 0;
            yMax = Math.max(2, maxV * 1.35);
        }
        var range = Math.max(0.001, yMax - yMin);

        var coords = pts.map(function (v, idx) {
            var x = (idx / (pts.length - 1)) * w;
            var ratio = Math.max(0, Math.min(1, (v - yMin) / range));
            var y = h - padBot - ratio * (h - padTop - padBot);
            return [x, y];
        });

        var linePath = 'M ' + coords[0][0].toFixed(1) + ' ' + coords[0][1].toFixed(1);
        for (var i = 1; i < coords.length; i++) {
            var prev = coords[i - 1], cur = coords[i];
            var midX = ((prev[0] + cur[0]) / 2).toFixed(1);
            var midY = ((prev[1] + cur[1]) / 2).toFixed(1);
            linePath += ' Q ' + prev[0].toFixed(1) + ' ' + prev[1].toFixed(1) + ', ' + midX + ' ' + midY;
        }
        var last = coords[coords.length - 1];
        linePath += ' L ' + last[0].toFixed(1) + ' ' + last[1].toFixed(1);
        var areaPath = linePath + ' L ' + w + ' ' + h + ' L 0 ' + h + ' Z';

        return '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" style="width:100%;height:92px;display:block;overflow:visible;">' +
            '<defs><linearGradient id="' + idPrefix + 'Grad" x1="0" y1="0" x2="0" y2="1">' +
                '<stop offset="0%" stop-color="' + color + '" stop-opacity="0.34"/><stop offset="100%" stop-color="' + color + '" stop-opacity="0.01"/>' +
            '</linearGradient></defs>' +
            '<line x1="0" y1="23" x2="' + w + '" y2="23" stroke="rgba(255,255,255,0.045)" stroke-dasharray="4 4"/>' +
            '<line x1="0" y1="46" x2="' + w + '" y2="46" stroke="rgba(255,255,255,0.045)" stroke-dasharray="4 4"/>' +
            '<line x1="0" y1="69" x2="' + w + '" y2="69" stroke="rgba(255,255,255,0.045)" stroke-dasharray="4 4"/>' +
            '<path d="' + areaPath + '" fill="url(#' + idPrefix + 'Grad)"/>' +
            '<path d="' + linePath + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
            '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="3.2" fill="' + color + '"/>' +
        '</svg>';
    }

    function renderServerHeroAndTelemetry() {
        var srvRoute = getServerStageRoute();
        if (!srvRoute || !user) return;

        var topbar = document.getElementById('cn-live-topbar');
        var stage = document.getElementById('cn-server-stage');
        if (!stage) {
            stage = document.createElement('div');
            stage.id = 'cn-server-stage';
            stage.className = 'cn-server-stage';
            stage.innerHTML = '<div id="cn-hero-slot"></div><div id="cn-metrics-slot"></div><div id="cn-console-slot"></div><div id="cn-charts-slot"></div>';
            var appEl = document.getElementById('app');
            document.body.insertBefore(stage, (topbar && topbar.nextSibling) || appEl || null);
        } else if (topbar && stage.previousElementSibling !== topbar) {
            document.body.insertBefore(stage, topbar.nextSibling);
        }

        var isConsoleOverview = (!parseMcRootRoute() && srvRoute.sub === 'console' && !activeMcTab);
        var conSlot = stage.querySelector('#cn-console-slot');
        if (isConsoleOverview && !conSlot.querySelector('.cn-console-card')) {
            conSlot.innerHTML =
                '<div class="cn-console-card" id="cn-live-console-card">' +
                    '<div class="cn-console-head">' +
                        '<span class="cn-console-head-title">Console</span>' +
                        '<div class="cn-console-head-actions">' +
                            '<button type="button" class="cn-console-icon-btn" id="cn-btn-clear-con" title="Clear output">' +
                                '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/></svg>' +
                            '</button>' +
                            '<button type="button" class="cn-console-icon-btn" id="cn-btn-expand-con" title="Fullscreen">' +
                                '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>' +
                            '</button>' +
                        '</div>' +
                    '</div>' +
                    '<div class="cn-console-log" id="cn-ws-log"></div>' +
                    '<div class="cn-console-cmd-wrap">' +
                        '<form class="cn-console-input-pill" id="cn-ws-form">' +
                            '<span class="cn-cmd-prompt">&gt;</span>' +
                            '<input type="text" id="cn-ws-input" class="cn-console-input" placeholder="Type a command..." autocomplete="off" />' +
                            '<button type="submit" class="cn-cmd-send-btn">Send</button>' +
                        '</form>' +
                    '</div>' +
                '</div>';

            var logEl = conSlot.querySelector('#cn-ws-log');
            consoleLogs.forEach(function (entry) {
                var d = document.createElement('div');
                d.className = 'cn-log-line' + (entry.cls ? ' ' + entry.cls : '');
                d.textContent = entry.text;
                logEl.appendChild(d);
            });
            logEl.scrollTop = logEl.scrollHeight;

            conSlot.querySelector('#cn-btn-clear-con').onclick = function () {
                consoleLogs = [];
                logEl.innerHTML = '';
            };
            conSlot.querySelector('#cn-btn-expand-con').onclick = function () {
                conSlot.querySelector('#cn-live-console-card').classList.toggle('expanded');
            };
            var cmdInput = conSlot.querySelector('#cn-ws-input');
            conSlot.querySelector('#cn-ws-form').onsubmit = function (e) {
                e.preventDefault();
                var cmd = (cmdInput.value || '').trim();
                if (!cmd) return;
                consoleHistory.unshift(cmd);
                if (consoleHistory.length > 50) consoleHistory.pop();
                consoleHistIdx = -1;
                cmdInput.value = '';
                appendConsoleLine('> ' + cmd, 'cmd');
                if (activeWs && activeWs.readyState === 1) {
                    activeWs.send(JSON.stringify({ event: 'send command', args: [cmd] }));
                } else {
                    api('/api/client/servers/' + srvRoute.id + '/command', { method: 'POST', body: JSON.stringify({ command: cmd }) })
                        .catch(function (err) { appendConsoleLine('[Error] ' + err.message, 'err'); });
                }
            };
            cmdInput.onkeydown = function (e) {
                if (e.key === 'ArrowUp' && consoleHistory.length) {
                    e.preventDefault();
                    consoleHistIdx = Math.min(consoleHistory.length - 1, consoleHistIdx + 1);
                    cmdInput.value = consoleHistory[consoleHistIdx];
                } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    consoleHistIdx = Math.max(-1, consoleHistIdx - 1);
                    cmdInput.value = consoleHistIdx >= 0 ? consoleHistory[consoleHistIdx] : '';
                }
            };
            connectServerWebSocket(srvRoute.id);
        } else if (!isConsoleOverview) {
            conSlot.innerHTML = '';
        }

        updateServerHeroAndTelemetry();
    }

    function updateServerHeroAndTelemetry() {
        var srvRoute = getServerStageRoute();
        var stage = document.getElementById('cn-server-stage');
        if (!srvRoute || !stage || !user) return;

        var meta = currentServerMeta || { name: 'Server ' + srvRoute.id, ip: '', eggType: 'generic', eggName: 'Server', limits: {} };
        var res = currentServerRes || {};
        var rawSt = (res.current_state || 'offline').toLowerCase();
        var stClass = rawSt === 'running' ? '' : ((rawSt === 'starting' || rawSt === 'stopping') ? 'starting' : 'offline');
        var stText = rawSt === 'running' ? 'Online' : (rawSt === 'starting' ? 'Starting' : (rawSt === 'stopping' ? 'Stopping' : 'Offline'));
        var rs = res.resources || {};
        var heroUrl = resolveBannerForEgg(meta.eggType, meta.eggName, meta.name);
        var isConsoleOverview = (!parseMcRootRoute() && srvRoute.sub === 'console' && !activeMcTab);

        var cpuPct = rs.cpu_absolute != null ? Number(rs.cpu_absolute).toFixed(1) : '0.0';
        var cpuLimitNum = meta.limits && meta.limits.cpu ? Number(meta.limits.cpu) : 100;
        var cpuLimitTxt = meta.limits && meta.limits.cpu ? (meta.limits.cpu + '%') : '∞';
        var ramBytes = rs.memory_bytes || 0;
        var ramLimitBytes = meta.limits && meta.limits.memory ? meta.limits.memory * 1048576 : 0;
        var diskBytes = rs.disk_bytes || 0;
        var diskLimitBytes = meta.limits && meta.limits.disk ? meta.limits.disk * 1048576 : 0;

        var heroSlot = stage.querySelector('#cn-hero-slot');
        var heroBadgeHtml = meta.iconDataUrl ? ('<img src="' + esc(meta.iconDataUrl) + '" alt="" />') : getEggBadgeSvg(meta.eggType, meta.eggName, meta.name);
        var heroSig = srvRoute.id + '|' + (isConsoleOverview ? 'full' : 'compact') + '|' + rawSt + '|' + meta.name + '|' + meta.ip + '|' + (meta.primarySubdomain || '') + '|' + (meta.iconDataUrl ? meta.iconDataUrl.slice(-16) : '0');
        if (heroSlot.getAttribute('data-hero-sig') !== heroSig) {
            heroSlot.setAttribute('data-hero-sig', heroSig);
            if (!isConsoleOverview) {
                heroSlot.innerHTML =
                    '<div class="cn-compact-strip">' +
                        '<div class="cn-compact-left">' +
                            '<div class="cn-compact-ico">' + heroBadgeHtml + '</div>' +
                            '<span class="cn-compact-name">' + esc(meta.name) + '</span>' +
                            '<span class="cn-status-pill ' + stClass + '"><span class="cn-state-dot" style="background:currentColor;"></span>' + stText + '</span>' +
                        '</div>' +
                        '<div class="cn-compact-actions">' +
                            (rawSt === 'offline'
                                ? '<button type="button" class="cn-compact-btn start" data-hero-pwr="start">&#9654; Start</button>'
                                : (rawSt === 'stopping'
                                    ? '<button type="button" class="cn-compact-btn" data-hero-pwr="restart">&#8635; Restart</button>' +
                                      '<button type="button" class="cn-compact-btn kill" data-hero-pwr="kill">&#9724; Kill</button>'
                                    : '<button type="button" class="cn-compact-btn" data-hero-pwr="restart">&#8635; Restart</button>' +
                                      '<button type="button" class="cn-compact-btn stop" data-hero-pwr="stop">&#9632; Stop</button>')) +
                        '</div>' +
                    '</div>';
            } else {
                heroSlot.innerHTML =
                    '<section class="cn-hero-card">' +
                        '<div class="cn-hero-art" style="background-image:url(\'' + heroUrl.replace(/'/g, "\\'") + '\');"></div>' +
                        '<div class="cn-hero-scrim"></div>' +
                        '<div class="cn-hero-inner">' +
                            '<div class="cn-hero-id">' +
                                '<div class="cn-hero-egg-badge">' + heroBadgeHtml + '</div>' +
                                '<div style="min-width:0;flex:1;">' +
                                    '<div class="cn-hero-name-line">' +
                                        '<h1 class="cn-hero-title">' + esc(meta.name) + '</h1>' +
                                        '<span class="cn-hero-uptime">Uptime: <strong id="cn-hero-uptime-val">' + esc(rawSt === 'running' ? fmtUptime(getComputedUptimeMs()) : '0s') + '</strong></span>' +
                                    '</div>' +
                                    '<div class="cn-hero-pills">' +
                                        '<span class="cn-status-pill ' + stClass + '"><span class="cn-state-dot" style="background:currentColor;"></span>' + stText + '</span>' +
                                        (meta.ip ? '<button type="button" class="cn-hero-ip-pill" id="cn-hero-copy-ip"><span style="width:6px;height:6px;border-radius:50%;background:#34d399;"></span><span>' + esc(meta.ip) + '</span><span style="color:#94a3b8;font-family:sans-serif;font-size:11.5px;" id="cn-hero-copy-lbl">Copy</span></button>' : '') +
                                        (meta.primarySubdomain ? '<button type="button" class="cn-hero-ip-pill" id="cn-hero-copy-sub" style="border-color:rgba(125,211,252,0.34);"><span style="width:6px;height:6px;border-radius:50%;background:#38bdf8;"></span><span>' + esc(meta.primarySubdomain) + '</span><span style="color:#7dd3fc;font-family:sans-serif;font-size:11.5px;" id="cn-hero-sub-lbl">Copy</span></button>' : '') +
                                    '</div>' +
                                '</div>' +
                            '</div>' +
                            '<div class="cn-power-group">' +
                                '<button type="button" class="cn-pwr-btn start-pill" data-hero-pwr="start" ' + (rawSt === 'running' ? 'disabled' : '') + '>&#9654; Start</button>' +
                                '<button type="button" class="cn-pwr-btn" data-hero-pwr="restart">&#8635; Restart</button>' +
                                (rawSt === 'stopping'
                                    ? '<button type="button" class="cn-pwr-btn stop-pill" data-hero-pwr="kill">&#9724; Kill</button>'
                                    : '<button type="button" class="cn-pwr-btn stop-pill" data-hero-pwr="stop" ' + (rawSt === 'offline' ? 'disabled' : '') + '>&#9632; Stop</button>') +
                            '</div>' +
                        '</div>' +
                    '</section>';
            }

            var copyBtn = heroSlot.querySelector('#cn-hero-copy-ip');
            if (copyBtn) {
                copyBtn.onclick = function () {
                    if (navigator.clipboard) navigator.clipboard.writeText(meta.ip).catch(function () {});
                    var lbl = heroSlot.querySelector('#cn-hero-copy-lbl');
                    if (lbl) { lbl.textContent = 'Copied'; setTimeout(function () { lbl.textContent = 'Copy'; }, 1200); }
                };
            }
            var copySubBtn = heroSlot.querySelector('#cn-hero-copy-sub');
            if (copySubBtn && meta.primarySubdomain) {
                copySubBtn.onclick = function () {
                    if (navigator.clipboard) navigator.clipboard.writeText(meta.primarySubdomain).catch(function () {});
                    var slbl = heroSlot.querySelector('#cn-hero-sub-lbl');
                    if (slbl) { slbl.textContent = 'Copied'; setTimeout(function () { slbl.textContent = 'Copy'; }, 1200); }
                };
            }
            heroSlot.querySelectorAll('[data-hero-pwr]').forEach(function (b) {
                b.onclick = function () {
                    var sig = b.getAttribute('data-hero-pwr');
                    b.disabled = true;
                    if (activeWs && activeWs.readyState === 1) {
                        activeWs.send(JSON.stringify({ event: 'set state', args: [sig] }));
                    } else {
                        api('/api/client/servers/' + srvRoute.id + '/power', { method: 'POST', body: JSON.stringify({ signal: sig }) })
                            .then(function () { setTimeout(fetchServerLiveState, 700); })
                            .catch(function () { b.disabled = false; });
                    }
                };
            });
        } else if (isConsoleOverview) {
            var upNode = heroSlot.querySelector('#cn-hero-uptime-val');
            if (upNode) upNode.textContent = rawSt === 'running' ? fmtUptime(getComputedUptimeMs()) : '0s';
        }

        var metSlot = stage.querySelector('#cn-metrics-slot');
        var chSlot = stage.querySelector('#cn-charts-slot');
        if (isConsoleOverview) {
            if (!metSlot.querySelector('.cn-metrics-grid')) {
                metSlot.innerHTML =
                    '<div class="cn-metrics-grid">' +
                        '<div class="cn-metric-card"><div class="cn-metric-icon-box">' + ICONS.cpu + '</div><div><div class="cn-metric-label">CPU Usage:</div><div class="cn-metric-val-row"><span class="cn-metric-val" id="cn-met-cpu"></span><span class="cn-metric-cap" id="cn-met-cpu-cap"></span></div></div></div>' +
                        '<div class="cn-metric-card"><div class="cn-metric-icon-box">' + ICONS.ram + '</div><div><div class="cn-metric-label">Memory Usage:</div><div class="cn-metric-val-row"><span class="cn-metric-val" id="cn-met-ram"></span><span class="cn-metric-cap" id="cn-met-ram-cap"></span></div></div></div>' +
                        '<div class="cn-metric-card"><div class="cn-metric-icon-box">' + ICONS.disk + '</div><div><div class="cn-metric-label">Disk Usage:</div><div class="cn-metric-val-row"><span class="cn-metric-val" id="cn-met-disk"></span><span class="cn-metric-cap" id="cn-met-disk-cap"></span></div></div></div>' +
                    '</div>';
            }
            var mCpu = metSlot.querySelector('#cn-met-cpu');
            var mCpuCap = metSlot.querySelector('#cn-met-cpu-cap');
            var mRam = metSlot.querySelector('#cn-met-ram');
            var mRamCap = metSlot.querySelector('#cn-met-ram-cap');
            var mDisk = metSlot.querySelector('#cn-met-disk');
            var mDiskCap = metSlot.querySelector('#cn-met-disk-cap');
            if (mCpu) mCpu.textContent = cpuPct + '%';
            if (mCpuCap) mCpuCap.textContent = '/ ' + cpuLimitTxt;
            if (mRam) mRam.textContent = fmtBytes(ramBytes);
            if (mRamCap) mRamCap.textContent = '/ ' + (ramLimitBytes ? fmtBytes(ramLimitBytes) : '∞');
            if (mDisk) mDisk.textContent = fmtBytes(diskBytes);
            if (mDiskCap) mDiskCap.textContent = '/ ' + (diskLimitBytes ? fmtBytes(diskLimitBytes) : '∞');

            var cpuArr = telemetrySamples.map(function (x) { return x.cpu; });
            var ramArr = telemetrySamples.map(function (x) { return x.ramMb; });
            var netArr = telemetrySamples.map(function (x) { return x.netKbps; });
            var rxNow = fmtBytes(rs.network_rx_bytes || 0);
            var txNow = fmtBytes(rs.network_tx_bytes || 0);

            chSlot.innerHTML =
                '<div class="cn-charts-stage" style="margin:0 0 64px;padding:0;">' +
                    '<div class="cn-chart-card"><div class="cn-chart-head"><span class="cn-chart-title">CPU Load</span><span class="cn-chart-readout">' + esc(cpuPct) + '%</span></div>' + buildAreaSvg(cpuArr, 'cpu', '#38bdf8', 'cnCpu') + '</div>' +
                    '<div class="cn-chart-card"><div class="cn-chart-head"><span class="cn-chart-title">Memory</span><span class="cn-chart-readout">' + esc(fmtBytes(ramBytes)) + ' <span class="cap">/ ' + esc(ramLimitBytes ? fmtBytes(ramLimitBytes) : '∞') + '</span></span></div>' + buildAreaSvg(ramArr, 'ram', '#34d399', 'cnRam') + '</div>' +
                    '<div class="cn-chart-card"><div class="cn-chart-head"><span class="cn-chart-title">Network</span><span class="cn-chart-readout">&darr; ' + esc(rxNow) + ' &nbsp; &uarr; ' + esc(txNow) + '</span></div>' + buildAreaSvg(netArr, 'net', '#a78bfa', 'cnNet') + '</div>' +
                '</div>';
        } else {
            metSlot.innerHTML = '';
            chSlot.innerHTML = '';
        }
    }

    function fetchServerLiveState() {
        var srvRoute = getServerStageRoute();
        if (!srvRoute) return;
        // Avoid overwriting real-time 1s WebSocket telemetry with Redis-cached (20s stale) REST stats
        if (activeWs && activeWs.readyState === 1 && currentServerRes) return;
        api('/api/client/servers/' + srvRoute.id + '/resources').then(function (r) {
            if (getServerStageRoute() && getServerStageRoute().id === srvRoute.id && r && r.attributes) {
                currentServerRes = r.attributes;
                if (r.attributes.resources) pushTelemetryPoint(r.attributes.resources, false);
                updateServerHeroAndTelemetry();
            }
        }).catch(function () {});
    }

    // 9. MINECRAFT-ONLY MODULES (Players, Versions, Plugins, Mods, Modpacks, Worlds, Addons, Properties)
    function mountMcFeatureInto(uuid, tab, container) {
        if (!container) return;
        container.innerHTML = '<div class="cn-mc-card"><div class="cn-mc-sub">Loading ' + esc(tab) + '...</div></div>';
        if (tab === 'players') renderPlayersModule(uuid, container);
        else if (tab === 'worlds') renderWorldsModule(uuid, container);
        else if (tab === 'versions') renderVersionsModule(uuid, container);
        else if (tab === 'properties') renderPropertiesModule(uuid, container);
        else if (tab === 'plugins') renderModrinthSuiteModule(uuid, container, 'plugins', { title: 'Plugins', sublabel: 'Spigot / Paper / Velocity', hasLoaders: false });
        else if (tab === 'mods') renderModrinthSuiteModule(uuid, container, 'mods', { title: 'Mods', sublabel: 'Fabric / Forge / NeoForge', hasLoaders: true });
        else if (tab === 'modpacks') renderModrinthSuiteModule(uuid, container, 'modpacks', { title: 'Modpacks', sublabel: 'Modrinth Server Packs', hasLoaders: true });
        else if (tab === 'addons') renderModrinthSuiteModule(uuid, container, 'addons', { title: 'Addons & Packs', sublabel: 'Datapacks & Resource Packs', hasSubkind: true });
    }

    function openMcModule(uuid, tab) {
        document.body.classList.remove('cn-subpage-native');
        var oldSub = document.getElementById('cn-subpage-slot');
        if (oldSub) oldSub.remove();
        activeSubpageKey = '';
        renderServerHeroAndTelemetry();

        var stage = document.getElementById('cn-server-stage');
        var container = document.getElementById('cn-mc-drawer-panel');
        if (!container) {
            container = document.createElement('div');
            container.id = 'cn-mc-drawer-panel';
            container.className = 'cn-mc-drawer-panel';
            document.body.insertBefore(container, stage ? stage.nextSibling : null);
        } else if (stage && container.previousElementSibling !== stage) {
            document.body.insertBefore(container, stage.nextSibling);
        }
        mountMcFeatureInto(uuid, tab, container);
    }

    function renderPlayersModule(uuid, container) {
        var subTab = 'all';
        var query = '';
        var data = null;

        function postAction(payload, onDone) {
            api('/api/client/servers/' + uuid + '/comet/players/action', { method: 'POST', body: JSON.stringify(payload) })
                .then(function () { toast('Command executed.', 'success'); loadData(onDone); })
                .catch(function (err) { toast(err.message, 'error'); });
        }

        function loadData(cb) {
            api('/api/client/servers/' + uuid + '/comet/players').then(function (res) {
                data = res; render(); if (cb) cb();
            }).catch(function (err) {
                container.innerHTML = '<div class="cn-mc-card"><div class="cn-mc-title">Players Error</div><div class="cn-mc-sub">' + esc(err.message) + '</div></div>';
            });
        }

        function buildPlayerCard(p) {
            var isOnline = !!p.online;
            var skin = encodeURIComponent(p.name || 'MHF_Steve');
            var lastSeenTxt = p.last_seen ? ('Last seen ' + new Date(p.last_seen).toLocaleDateString()) : (isOnline ? 'Connected now' : 'Offline player');
            var pUuid = p.uuid || p.id || '';

            return '<div class="cn-sub-card">' +
                '<div class="cn-sub-card-head">' +
                    '<div class="cn-mc-id">' +
                        '<div class="cn-mc-avatar" style="position:relative;">' +
                            '<img src="https://mc-heads.net/avatar/' + skin + '/64" alt="' + esc(p.name) + '" onerror="this.src=\'https://mc-heads.net/avatar/MHF_Steve/64\'" />' +
                        '</div>' +
                        '<div class="cn-mc-meta">' +
                            '<div class="cn-mc-title">' + esc(p.name) + '</div>' +
                            '<div class="cn-mc-sub">' + esc(lastSeenTxt) + '</div>' +
                        '</div>' +
                    '</div>' +
                    '<div style="display:flex;gap:5px;flex-wrap:wrap;">' +
                        '<span class="cn-badge ' + (isOnline ? 'green' : '') + '">' + (isOnline ? 'Online' : 'Offline') + '</span>' +
                        (p.is_op ? '<span class="cn-badge cyan">OP</span>' : '') +
                        (p.is_whitelisted ? '<span class="cn-badge">WL</span>' : '') +
                        (p.is_banned ? '<span class="cn-badge red">Banned</span>' : '') +
                    '</div>' +
                '</div>' +
                (pUuid ? '<div class="cn-kv-grid"><div class="cn-kv-item" style="flex-direction:row;align-items:center;justify-content:space-between;gap:8px;">' +
                    '<div style="min-width:0;"><div class="cn-kv-k">Player UUID</div><div class="cn-kv-v">' + esc(pUuid) + '</div></div>' +
                    '<button type="button" class="cn-copy-mini-btn" data-copy-txt="' + esc(pUuid) + '">Copy</button>' +
                '</div></div>' : '') +
                (isOnline ? '<div class="cn-gm-row">' + ['survival', 'creative', 'adventure', 'spectator'].map(function (gm) {
                    return '<button type="button" class="cn-gm-pill" data-pa="gamemode" data-pname="' + esc(p.name) + '" data-gm="' + gm + '">' + gm.charAt(0).toUpperCase() + gm.slice(1) + '</button>';
                }).join('') + '</div>' : '') +
                '<div class="cn-mc-foot">' +
                    '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
                        (isOnline ? '<button type="button" class="cn-btn" data-pa="heal" data-pname="' + esc(p.name) + '">Heal</button>' : '') +
                        '<button type="button" class="cn-btn" data-pa="' + (p.is_op ? 'deop' : 'op') + '" data-pname="' + esc(p.name) + '">' + (p.is_op ? 'De-OP' : 'Make OP') + '</button>' +
                        '<button type="button" class="cn-btn" data-pa="' + (p.is_whitelisted ? 'whitelist-remove' : 'whitelist-add') + '" data-pname="' + esc(p.name) + '">' + (p.is_whitelisted ? 'Un-WL' : 'Whitelist') + '</button>' +
                    '</div>' +
                    '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
                        (isOnline ? '<button type="button" class="cn-btn" data-pa="kick" data-pname="' + esc(p.name) + '">Kick</button>' : '') +
                        '<button type="button" class="cn-btn ' + (p.is_banned ? 'light' : 'danger') + '" data-pa="' + (p.is_banned ? 'pardon' : 'ban') + '" data-pname="' + esc(p.name) + '">' + (p.is_banned ? 'Unban' : 'Ban') + '</button>' +
                    '</div>' +
                '</div>' +
            '</div>';
        }

        function renderCardsOnly() {
            var gridEl = container.querySelector('#cn-mc-pgrid');
            if (!gridEl || !data) return;
            var q = query.trim().toLowerCase();
            var onlineArr = data.online_players || [];
            var offlineArr = data.offline_players || [];
            var cardsHtml = '';

            if (subTab === 'all' || subTab === 'online' || subTab === 'offline') {
                var pool = subTab === 'online' ? onlineArr : (subTab === 'offline' ? offlineArr : onlineArr.concat(offlineArr));
                var list = pool.filter(function (p) {
                    if (!q) return true;
                    return String(p.name || '').toLowerCase().indexOf(q) !== -1 || String(p.uuid || '').toLowerCase().indexOf(q) !== -1;
                });
                cardsHtml = list.length ? list.map(buildPlayerCard).join('') : '<div class="cn-sub-card"><div class="cn-mc-sub">' +
                    (subTab === 'online'
                        ? ('No online players right now (' + esc(data.online_count || 0) + '/' + esc(data.max_players || 20) + '). ' + (offlineArr.length ? 'Check the Offline tab for ' + offlineArr.length + ' known player(s).' : ''))
                        : 'No players matched "' + esc(query) + '".') +
                    '</div></div>';
            } else {
                var arr = (data[subTab] || []).filter(function (row) {
                    if (!q) return true;
                    return String(row.name || row.ip || '').toLowerCase().indexOf(q) !== -1 || String(row.uuid || '').toLowerCase().indexOf(q) !== -1;
                });
                cardsHtml = arr.length ? arr.map(function (row) {
                    var targetName = row.name || row.ip || 'Unknown';
                    var actKey = subTab === 'whitelist' ? 'whitelist-remove' : (subTab === 'ops' ? 'deop' : (subTab === 'banned' ? 'pardon' : 'pardon-ip'));
                    var showAvatar = subTab !== 'banned_ips';
                    return '<div class="cn-sub-card"><div class="cn-sub-card-head">' +
                        '<div class="cn-mc-id">' +
                            (showAvatar ? '<div class="cn-mc-avatar"><img src="https://mc-heads.net/avatar/' + encodeURIComponent(targetName) + '/64" alt="" onerror="this.src=\'https://mc-heads.net/avatar/MHF_Steve/64\'" /></div>' : '<div class="cn-ver-ico">' + ICONS.network + '</div>') +
                            '<div class="cn-mc-meta"><div class="cn-mc-title">' + esc(targetName) + '</div>' +
                            '<div class="cn-mc-sub">' + esc(row.reason || row.uuid || (row.level ? 'OP Level ' + row.level : 'Saved entry')) + '</div></div>' +
                        '</div>' +
                        '<button type="button" class="cn-btn danger" data-pa="' + actKey + '" data-pname="' + esc(targetName) + '">Remove</button>' +
                    '</div></div>';
                }).join('') : '<div class="cn-sub-card"><div class="cn-mc-sub">No entries found in ' + esc(subTab.replace('_', ' ')) + '.</div></div>';
            }

            gridEl.innerHTML = cardsHtml;
            bindCopyMini(gridEl);
            gridEl.querySelectorAll('[data-pa]').forEach(function (b) {
                b.onclick = function () { postAction({ action: b.getAttribute('data-pa'), player: b.getAttribute('data-pname'), value: b.getAttribute('data-gm') || '' }); };
            });
        }

        function render() {
            if (!data) return;
            var onlineArr = data.online_players || [];
            var offlineArr = data.offline_players || [];
            var maxP = Number(data.max_players || 20);
            var onC = Number(data.online_count || onlineArr.length);
            var pct = maxP > 0 ? Math.min(100, Math.round((onC / maxP) * 100)) : 0;

            var counts = {
                all: onlineArr.length + offlineArr.length,
                online: onlineArr.length,
                offline: offlineArr.length,
                whitelist: (data.whitelist || []).length,
                ops: (data.ops || []).length,
                banned: (data.banned || []).length,
                banned_ips: (data.banned_ips || []).length
            };
            var tabs = [
                { k: 'all', l: 'All Players' },
                { k: 'online', l: 'Online' },
                { k: 'offline', l: 'Offline' },
                { k: 'whitelist', l: 'Whitelist' },
                { k: 'ops', l: 'Operators' },
                { k: 'banned', l: 'Banned' },
                { k: 'banned_ips', l: 'Banned IPs' }
            ];

            container.innerHTML =
                '<div class="cn-sub-summary">' +
                    '<div><div class="cn-sub-card-title">Players &amp; Moderation ' +
                        '<span class="cn-badge ' + (data.server_online ? 'green' : '') + '">' + (data.server_online ? 'SLP Online' : 'SLP Offline') + '</span></div>' +
                    '<div class="cn-mc-sub">' + onC + ' online now &bull; ' + offlineArr.length + ' offline known player(s)</div></div>' +
                    '<div class="cn-prog-wrap"><div class="cn-prog-meta"><span>Player Slots</span><span>' + onC + ' / ' + maxP + '</span></div><div class="cn-prog-bar"><div class="cn-prog-fill" style="width:' + pct + '%;"></div></div></div>' +
                    '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
                        '<button type="button" class="cn-btn" id="cn-mc-wl-toggle">Whitelist: <strong style="color:' + (data.whitelist_enabled ? '#34d399' : '#7dd3fc') + '">' + (data.whitelist_enabled ? 'ON' : 'OFF') + '</strong></button>' +
                        '<button type="button" class="cn-btn" id="cn-mc-prefresh">Refresh</button>' +
                        '<button type="button" class="cn-btn light" id="cn-mc-padd">+ Add Entry</button>' +
                    '</div>' +
                '</div>' +
                '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:12px;">' +
                    '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
                        tabs.map(function (t) {
                            return '<button type="button" class="cn-mc-nav-pill' + (subTab === t.k ? ' active' : '') + '" data-st="' + t.k + '">' + t.l + ' (' + counts[t.k] + ')</button>';
                        }).join('') +
                    '</div>' +
                    '<input type="text" id="cn-mc-psearch" value="' + esc(query) + '" placeholder="Search player name or UUID..." class="cn-field-input" style="max-width:250px;" />' +
                '</div>' +
                '<div class="cn-mc-card-grid" id="cn-mc-pgrid"></div>';

            renderCardsOnly();

            container.querySelector('#cn-mc-psearch').oninput = function (e) { query = e.target.value; renderCardsOnly(); };
            container.querySelector('#cn-mc-prefresh').onclick = function () { loadData(); };
            container.querySelector('#cn-mc-wl-toggle').onclick = function () { postAction({ action: 'whitelist-toggle', value: data.whitelist_enabled ? 'off' : 'on' }); };
            container.querySelector('#cn-mc-padd').onclick = function () {
                openModal('Add Player / IP Entry',
                    '<input id="cn-m-pname" placeholder="Username or IP..." class="cn-field-input" />' +
                    buildCustomSelectHtml('cn-m-ptype', [
                        { value: 'whitelist-add', label: 'Whitelist Player' },
                        { value: 'op', label: 'Make Operator (OP)' },
                        { value: 'ban', label: 'Ban Player' },
                        { value: 'ban-ip', label: 'Ban IP Address' }
                    ], 'whitelist-add') +
                    '<button type="button" class="cn-btn light" id="cn-m-psubmit">Execute Command</button>',
                    function (b) {
                        bindCustomSelects(b);
                        b.querySelector('#cn-m-psubmit').onclick = function () {
                            var nm = b.querySelector('#cn-m-pname').value.trim();
                            var act = b.querySelector('#cn-m-ptype').getAttribute('data-val');
                            if (nm) postAction({ action: act, player: nm }, closeModal);
                        };
                    }
                );
            };
            container.querySelectorAll('[data-st]').forEach(function (b) { b.onclick = function () { subTab = b.getAttribute('data-st'); render(); }; });
        }
        loadData();
    }

    function renderWorldsModule(uuid, container) {
        api('/api/client/servers/' + uuid + '/comet/worlds').then(function (data) {
            var worlds = data.worlds || [];
            var defWorld = data.default_world || 'world';

            function worldEnvIcon(env) {
                if (env === 'Nether') {
                    return '<svg viewBox="0 0 24 24" fill="none" stroke="#f87171" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>';
                }
                if (env === 'The End') {
                    return '<svg viewBox="0 0 24 24" fill="none" stroke="#c084fc" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
                }
                return '<svg viewBox="0 0 32 32" fill="none"><polygon points="16,4 28,10 16,16 4,10" fill="#59b842"/><polygon points="4,10 16,16 16,28 4,22" fill="#7c5438"/><polygon points="16,16 28,10 28,22 16,28" fill="#5a3b26"/></svg>';
            }

            var cardsHtml = worlds.length ? worlds.map(function (w) {
                var canActivate = !w.is_default && w.env === 'Overworld';
                var modTxt = w.modified ? new Date(w.modified).toLocaleDateString() : 'New';
                return '<div class="cn-sub-card">' +
                    '<div class="cn-sub-card-head">' +
                        '<div style="display:flex;align-items:center;gap:10px;min-width:0;">' +
                            '<div class="cn-ver-ico">' + worldEnvIcon(w.env) + '</div>' +
                            '<div style="min-width:0;">' +
                                '<div class="cn-sub-card-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(w.name) + '</div>' +
                                '<div class="cn-mc-sub">' + esc(w.env || 'Overworld') + ' &bull; Updated ' + esc(modTxt) + '</div>' +
                            '</div>' +
                        '</div>' +
                        '<div style="display:flex;gap:5px;flex-wrap:wrap;">' +
                            (w.is_default ? '<span class="cn-badge cyan">Active</span>' : '<span class="cn-badge">Standby</span>') +
                            (w.generated === false ? '<span class="cn-badge amber">Pending Start</span>' : '<span class="cn-badge green">Ready</span>') +
                        '</div>' +
                    '</div>' +
                    '<div class="cn-kv-grid">' +
                        '<div class="cn-kv-item"><span class="cn-kv-k">Seed</span><span class="cn-kv-v">' + esc(w.seed || 'Random') + '</span></div>' +
                        '<div class="cn-kv-item"><span class="cn-kv-k">Difficulty</span><span class="cn-kv-v">' + esc(w.difficulty || 'Normal') + '</span></div>' +
                        '<div class="cn-kv-item"><span class="cn-kv-k">PvP</span><span class="cn-kv-v">' + (w.pvp ? 'Allowed' : 'Disabled') + '</span></div>' +
                        '<div class="cn-kv-item"><span class="cn-kv-k">Command Blocks</span><span class="cn-kv-v">' + (w.cmd_blocks ? 'Enabled' : 'Disabled') + '</span></div>' +
                    '</div>' +
                    '<div class="cn-mc-foot">' +
                        '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
                            (canActivate ? '<button type="button" class="cn-btn light" data-wact="' + esc(w.name) + '">Set Active</button>' : '') +
                            '<button type="button" class="cn-btn" data-wcfg="' + esc(w.name) + '" data-wdiff="' + esc(String(w.difficulty || 'normal').toLowerCase()) + '" data-wpvp="' + (w.pvp ? '1' : '0') + '" data-wcb="' + (w.cmd_blocks ? '1' : '0') + '" data-wdef="' + (w.is_default ? '1' : '0') + '">Rules</button>' +
                            '<button type="button" class="cn-btn" data-wfiles="' + esc(w.name) + '">Open Files</button>' +
                            '<button type="button" class="cn-btn" data-wbkp="' + esc(w.name) + '">Backup</button>' +
                        '</div>' +
                        (!w.is_default ? '<button type="button" class="cn-btn danger" data-wdel="' + esc(w.name) + '">Delete</button>' : '') +
                    '</div></div>';
            }).join('') : '<div class="cn-sub-card"><div class="cn-mc-sub">No Minecraft worlds found yet. Create a new world or start your server once to generate <code>world</code>.</div></div>';

            container.innerHTML =
                '<div class="cn-sub-summary">' +
                    '<div><div class="cn-sub-card-title">Minecraft Worlds</div>' +
                    '<div class="cn-mc-sub">Active World: <strong style="color:#7dd3fc;">' + esc(defWorld) + '</strong> &bull; ' + worlds.length + ' folder(s) detected</div></div>' +
                    '<button type="button" class="cn-btn light" id="cn-w-new">+ Create World</button>' +
                '</div>' +
                '<div class="cn-mc-card-grid">' + cardsHtml + '</div>';

            container.querySelector('#cn-w-new').onclick = function () {
                openModal('Create New Minecraft World',
                    '<div><label class="cn-field-lbl">World Folder Name</label>' +
                    '<input id="cn-wc-name" class="cn-field-input" placeholder="e.g. survival_s2" required /></div>' +
                    '<div><label class="cn-field-lbl">World Seed (Optional)</label>' +
                    '<input id="cn-wc-seed" class="cn-field-input" placeholder="Leave blank for random seed" /></div>' +
                    '<div><label class="cn-field-lbl">World Generator Type</label>' +
                    buildCustomSelectHtml('cn-wc-type', [
                        { value: 'minecraft:normal', label: 'Default (Normal Terrain)' },
                        { value: 'minecraft:flat', label: 'Superflat' },
                        { value: 'minecraft:large_biomes', label: 'Large Biomes' },
                        { value: 'minecraft:amplified', label: 'Amplified' }
                    ], 'minecraft:normal') + '</div>' +
                    toggleSwitchHtml('cn-wc-act', 'Set as active world (updates level-name in server.properties)', true) +
                    '<div class="cn-mc-sub">Restart the server after creating &amp; activating to generate terrain.</div>' +
                    '<button type="button" class="cn-btn light" id="cn-wc-go">Create World</button>',
                    function (mb) {
                        bindCustomSelects(mb);
                        mb.querySelector('#cn-wc-go').onclick = function () {
                            var nm = mb.querySelector('#cn-wc-name').value.trim();
                            if (!nm) return toast('Enter a world name.', 'error');
                            var btn = mb.querySelector('#cn-wc-go');
                            btn.disabled = true; btn.textContent = 'Creating...';
                            api('/api/client/servers/' + uuid + '/comet/worlds/create', {
                                method: 'POST',
                                body: JSON.stringify({
                                    name: nm,
                                    seed: mb.querySelector('#cn-wc-seed').value.trim(),
                                    level_type: mb.querySelector('#cn-wc-type').getAttribute('data-val'),
                                    activate: mb.querySelector('#cn-wc-act').checked
                                })
                            }).then(function (res) {
                                closeModal();
                                toast('World "' + res.world + '" created' + (res.activated ? ' & set active!' : '!'), 'success');
                                renderWorldsModule(uuid, container);
                            }).catch(function (e) { btn.disabled = false; btn.textContent = 'Create World'; toast(e.message, 'error'); });
                        };
                    }
                );
            };

            container.querySelectorAll('[data-wact]').forEach(function (b) {
                b.onclick = function () {
                    var nm = b.getAttribute('data-wact');
                    openConfirm('Activate World — ' + nm,
                        'Switch server.properties level-name to "' + nm + '"? Restart your server to load "' + nm + '".',
                        'Set Active World',
                        function () {
                            api('/api/client/servers/' + uuid + '/comet/worlds/activate', {
                                method: 'POST',
                                body: JSON.stringify({ world: nm })
                            }).then(function () {
                                toast('"' + nm + '" is now the active world! Restart server to apply.', 'success');
                                renderWorldsModule(uuid, container);
                            }).catch(function (e) { toast(e.message, 'error'); });
                        }, false);
                };
            });

            container.querySelectorAll('[data-wfiles]').forEach(function (b) {
                b.onclick = function () {
                    var nm = b.getAttribute('data-wfiles');
                    activeMcTab = null;
                    document.body.classList.remove('cn-mc-active');
                    navigateSpa('/server/' + uuid + '/files#/' + encodeURIComponent(nm));
                };
            });

            container.querySelectorAll('[data-wcfg]').forEach(function (b) {
                b.onclick = function () {
                    var wName = b.getAttribute('data-wcfg');
                    var dDiff = b.getAttribute('data-wdiff') || 'normal';
                    var dPvp = b.getAttribute('data-wpvp') !== '0';
                    var dCb = b.getAttribute('data-wcb') === '1';
                    var dDef = b.getAttribute('data-wdef') === '1';
                    openModal('Rules & Configure — ' + wName,
                        '<div><label class="cn-field-lbl">Difficulty</label>' +
                        buildCustomSelectHtml('cn-w-diff', [
                            { value: 'peaceful', label: 'Peaceful' },
                            { value: 'easy', label: 'Easy' },
                            { value: 'normal', label: 'Normal' },
                            { value: 'hard', label: 'Hard' }
                        ], dDiff) + '</div>' +
                        toggleSwitchHtml('cn-w-pvp', 'Allow PvP Combat', dPvp) +
                        toggleSwitchHtml('cn-w-cb', 'Enable Command Blocks', dCb) +
                        toggleSwitchHtml('cn-w-ki', 'Keep Inventory (gamerule)', false) +
                        toggleSwitchHtml('cn-w-mob', 'Allow Mob Spawning (gamerule)', true) +
                        toggleSwitchHtml('cn-w-day', 'Daylight Cycle (gamerule)', true) +
                        toggleSwitchHtml('cn-w-def', 'Set as active level-name', dDef) +
                        '<button type="button" class="cn-btn light" id="cn-w-save">Apply Rules</button>',
                        function (mb) {
                            bindCustomSelects(mb);
                            mb.querySelector('#cn-w-save').onclick = function () {
                                api('/api/client/servers/' + uuid + '/comet/worlds/configure', {
                                    method: 'POST',
                                    body: JSON.stringify({
                                        difficulty: mb.querySelector('#cn-w-diff').getAttribute('data-val'),
                                        pvp: mb.querySelector('#cn-w-pvp').checked,
                                        enable_command_block: mb.querySelector('#cn-w-cb').checked,
                                        keep_inventory: mb.querySelector('#cn-w-ki').checked,
                                        mob_spawning: mb.querySelector('#cn-w-mob').checked,
                                        daylight_cycle: mb.querySelector('#cn-w-day').checked,
                                        default_world: mb.querySelector('#cn-w-def').checked ? wName : ''
                                    })
                                }).then(function () { toast('World rules updated.', 'success'); closeModal(); renderWorldsModule(uuid, container); })
                                  .catch(function (e) { toast(e.message, 'error'); });
                            };
                        }
                    );
                };
            });
            container.querySelectorAll('[data-wbkp]').forEach(function (b) {
                b.onclick = function () {
                    b.disabled = true; b.textContent = 'Compressing...';
                    api('/api/client/servers/' + uuid + '/comet/worlds/backup', { method: 'POST', body: JSON.stringify({ world: b.getAttribute('data-wbkp') }) })
                        .then(function (r) { b.textContent = 'Saved'; toast('Created ' + ((r && r.archive) || 'backup.tar.gz') + ' in /', 'success'); })
                        .catch(function (e) { b.textContent = 'Error'; b.disabled = false; toast(e.message, 'error'); });
                };
            });
            container.querySelectorAll('[data-wdel]').forEach(function (b) {
                b.onclick = function () {
                    var nm = b.getAttribute('data-wdel');
                    openConfirm('Delete World', 'Delete world "' + nm + '" permanently? This cannot be undone.', 'Delete World', function () {
                        api('/api/client/servers/' + uuid + '/comet/worlds/delete', { method: 'POST', body: JSON.stringify({ world: nm }) })
                            .then(function () { toast('World deleted.', 'success'); renderWorldsModule(uuid, container); })
                            .catch(function (e) { toast(e.message, 'error'); });
                    }, true);
                };
            });
        }).catch(function (err) { container.innerHTML = '<div class="cn-mc-card"><div class="cn-mc-sub">' + esc(err.message) + '</div></div>'; });
    }

    function buildMcIconCardHtml() {
        var ico = (currentServerMeta && currentServerMeta.iconDataUrl)
            ? ('<img src="' + esc(currentServerMeta.iconDataUrl) + '" alt="server-icon.png" />')
            : getEggBadgeSvg('minecraft');
        var hasIco = !!(currentServerMeta && currentServerMeta.iconDataUrl);
        return '<div class="cn-sub-card" id="cn-mc-icon-card">' +
            '<div class="cn-sub-card-head">' +
                '<div><div class="cn-sub-card-title">Minecraft Server Logo</div>' +
                '<div class="cn-mc-sub">Auto-resized to 64&times;64 PNG (<code>/server-icon.png</code>) shown in Minecraft multiplayer</div></div>' +
                (hasIco ? '<span class="cn-badge green">Custom Icon Active</span>' : '<span class="cn-badge">Default Icon</span>') +
            '</div>' +
            '<div class="cn-mc-icon-row">' +
                '<div class="cn-mc-icon-preview" id="cn-mc-icon-prev">' + ico + '</div>' +
                '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
                    '<button type="button" class="cn-btn light" id="cn-mc-icon-pick">Upload Logo</button>' +
                    '<input type="file" id="cn-mc-icon-inp" accept="image/png,image/jpeg,image/webp,image/gif" style="display:none;" />' +
                    (hasIco ? '<button type="button" class="cn-btn danger" id="cn-mc-icon-del">Remove Icon</button>' : '') +
                '</div>' +
            '</div>' +
        '</div>';
    }

    function bindMcIconCard(srvId, rootEl, onChanged) {
        var pickBtn = rootEl.querySelector('#cn-mc-icon-pick');
        var inp = rootEl.querySelector('#cn-mc-icon-inp');
        var delBtn = rootEl.querySelector('#cn-mc-icon-del');
        if (!pickBtn || !inp) return;

        pickBtn.onclick = function () { inp.click(); };
        inp.onchange = function () {
            var file = inp.files && inp.files[0];
            if (!file) return;
            pickBtn.disabled = true; pickBtn.textContent = 'Resizing...';
            var reader = new FileReader();
            reader.onload = function () {
                var img = new Image();
                img.onload = function () {
                    var canvas = document.createElement('canvas');
                    canvas.width = 64;
                    canvas.height = 64;
                    var ctx = canvas.getContext('2d');
                    var sz = Math.min(img.width, img.height);
                    var sx = Math.floor((img.width - sz) / 2);
                    var sy = Math.floor((img.height - sz) / 2);
                    ctx.drawImage(img, sx, sy, sz, sz, 0, 0, 64, 64);
                    var dataUrl = canvas.toDataURL('image/png');
                    pickBtn.textContent = 'Uploading...';
                    api('/api/client/servers/' + srvId + '/comet/icon', {
                        method: 'POST',
                        body: JSON.stringify({ icon_base64: dataUrl })
                    }).then(function (r) {
                        var finalUrl = (r && r.data_url) || dataUrl;
                        if (currentServerMeta) currentServerMeta.iconDataUrl = finalUrl;
                        updateServerHeroAndTelemetry();
                        toast('Server logo (/server-icon.png) updated!', 'success');
                        if (onChanged) onChanged();
                    }).catch(function (e) {
                        toast(e.message || 'Upload failed', 'error');
                        pickBtn.disabled = false; pickBtn.textContent = 'Upload Logo';
                    });
                };
                img.onerror = function () {
                    toast('Could not decode selected image.', 'error');
                    pickBtn.disabled = false; pickBtn.textContent = 'Upload Logo';
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        };
        if (delBtn) {
            delBtn.onclick = function () {
                openConfirm('Remove Server Logo', 'Delete /server-icon.png from server root?', 'Remove Icon', function () {
                    api('/api/client/servers/' + srvId + '/comet/icon', { method: 'DELETE' })
                        .then(function () {
                            if (currentServerMeta) currentServerMeta.iconDataUrl = null;
                            updateServerHeroAndTelemetry();
                            toast('Server logo removed.', 'success');
                            if (onChanged) onChanged();
                        }).catch(function (e) { toast(e.message, 'error'); });
                }, true);
            };
        }
    }

    var MC_SOFTWARE_CATALOG = [
        {
            id: 'paper', name: 'Paper', category: 'Plugins', badge: 'green',
            desc: 'High-performance Spigot fork with full Bukkit/Paper plugin support.',
            icon: '<img src="/themes/comet/assets/eggs/paper.svg?v=3.5.0" alt="Paper" />'
        },
        {
            id: 'purpur', name: 'Purpur', category: 'Plugins', badge: 'purple',
            desc: 'Drop-in Paper fork packed with gameplay tweaks & optimization.',
            icon: '<img src="/themes/comet/assets/eggs/purpur.svg?v=3.5.0" alt="Purpur" />'
        },
        {
            id: 'folia', name: 'Folia', category: 'Plugins', badge: 'cyan',
            desc: 'Regionized multithreaded Paper server for massive player counts.',
            icon: '<img src="/themes/comet/assets/eggs/folia.svg?v=3.5.0" alt="Folia" />'
        },
        {
            id: 'fabric', name: 'Fabric', category: 'Mods', badge: 'amber',
            desc: 'Lightweight modular modding toolchain with fast MC release support.',
            icon: '<img src="/themes/comet/assets/eggs/fabric.png?v=3.5.0" alt="Fabric" />'
        },
        {
            id: 'vanilla', name: 'Vanilla', category: 'Vanilla', badge: '',
            desc: 'Official unmodified Mojang dedicated server JAR.',
            icon: '<svg viewBox="0 0 32 32" fill="none"><polygon points="16,3 29,9 16,15 3,9" fill="#59b842"/><polygon points="3,9 16,15 16,29 3,23" fill="#7c5438"/><polygon points="16,15 29,9 29,23 16,29" fill="#5a3b26"/><polygon points="3,9 16,15 16,18 3,12" fill="#469933"/><polygon points="16,15 29,9 29,12 16,18" fill="#377828"/></svg>'
        },
        {
            id: 'velocity', name: 'Velocity', category: 'Proxy', badge: 'cyan',
            desc: 'Modern high-throughput PaperMC proxy network forwarding server.',
            icon: '<img src="/themes/comet/assets/eggs/velocity.svg?v=3.5.0" alt="Velocity" />'
        },
        {
            id: 'waterfall', name: 'Waterfall', category: 'Proxy', badge: '',
            desc: 'Legacy BungeeCord-compatible proxy fork for older networks.',
            icon: '<img src="/themes/comet/assets/eggs/waterfall.svg?v=3.5.0" alt="Waterfall" />'
        }
    ];

    function renderModrinthSuiteModule(uuid, container, itemType, opts) {
        var mode = 'browse';
        var query = '';
        var mcPlat = (currentServerMeta && currentServerMeta.mcPlatform) || null;
        var eggModLoaders = (mcPlat && mcPlat.mod_loaders && mcPlat.mod_loaders.length) ? mcPlat.mod_loaders : ['fabric', 'forge', 'neoforge', 'quilt'];
        var loader = opts.hasLoaders ? eggModLoaders[0] : '';
        var subkind = opts.hasSubkind ? 'datapack' : '';

        function buildCompatPill() {
            if (!mcPlat || !mcPlat.platform) return '';
            if (itemType === 'plugins') {
                return mcPlat.supports_plugins
                    ? '<span class="cn-badge cyan">Egg Match: ' + esc(mcPlat.platform.toUpperCase()) + ' (' + esc((mcPlat.plugin_loaders || []).join(', ')) + ')</span>'
                    : '<span class="cn-badge red">Egg: ' + esc(mcPlat.platform.toUpperCase()) + ' (Not a plugin egg)</span>';
            }
            if (itemType === 'mods' || itemType === 'modpacks') {
                return mcPlat.supports_mods
                    ? '<span class="cn-badge cyan">Egg Match: ' + esc(eggModLoaders.map(function (x) { return x.charAt(0).toUpperCase() + x.slice(1); }).join(' / ')) + '</span>'
                    : '<span class="cn-badge red">Egg: ' + esc(mcPlat.platform.toUpperCase()) + ' (Mods unsupported)</span>';
            }
            if (itemType === 'addons') {
                return mcPlat.supports_addons !== false
                    ? '<span class="cn-badge cyan">Egg Match: ' + esc(mcPlat.platform.toUpperCase()) + ' (Datapacks &amp; Resource Packs)</span>'
                    : '<span class="cn-badge red">Egg: ' + esc(mcPlat.platform.toUpperCase()) + ' (Java Addons unsupported)</span>';
            }
            return '';
        }

        function renderInstalled() {
            var endpoint = itemType === 'plugins'
                ? ('/api/client/servers/' + uuid + '/comet/plugins/installed')
                : ('/api/client/servers/' + uuid + '/comet/items/installed?type=' + encodeURIComponent(itemType));

            api(endpoint).then(function (data) {
                var list = (itemType === 'plugins' ? data.plugins : data.items) || [];
                var head = '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px;">' +
                    '<div><div style="font-size:15px;font-weight:700;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">Installed ' + esc(opts.title) + ' (' + list.length + ') ' + buildCompatPill() + '</div>' +
                    '<div class="cn-mc-sub">' + esc(opts.sublabel) + '</div></div>' +
                    '<div style="display:flex;gap:6px;">' +
                        '<button type="button" class="cn-mc-nav-pill" data-plm="browse">Browse Modrinth</button>' +
                        '<button type="button" class="cn-mc-nav-pill active" data-plm="installed">Installed (' + list.length + ')</button>' +
                    '</div></div>';

                var rows = list.length ? list.map(function (pl) {
                    var itemDir = pl.dir || (itemType === 'plugins' ? '/plugins' : '/mods');
                    return '<div class="cn-mc-card"><div class="cn-mc-card-top"><div class="cn-mc-meta">' +
                        '<div class="cn-mc-title">' + esc(pl.name) +
                            ' <span class="cn-badge ' + (pl.enabled ? 'green' : 'amber') + '">' + (pl.enabled ? 'Enabled' : 'Disabled') + '</span>' +
                            (pl.kind ? ' <span class="cn-badge">' + esc(pl.kind) + '</span>' : '') +
                        '</div>' +
                        '<div class="cn-mc-sub">' + esc(itemDir + '/' + pl.file) + ' &bull; ' + Math.round((pl.size || 0) / 1024) + ' KB</div></div></div>' +
                        '<div class="cn-mc-foot">' +
                            '<button type="button" class="cn-btn" data-itog="' + esc(pl.file) + '" data-idir="' + esc(itemDir) + '">' + (pl.enabled ? 'Disable' : 'Enable') + '</button>' +
                            '<button type="button" class="cn-btn danger" data-idel="' + esc(pl.file) + '" data-idir="' + esc(itemDir) + '">Remove</button>' +
                        '</div></div>';
                }).join('') : '<div class="cn-mc-card"><div class="cn-mc-sub">No ' + esc(opts.title.toLowerCase()) + ' installed yet. Switch to Browse Modrinth to install directly.</div></div>';

                container.innerHTML = head + '<div class="cn-mc-card-grid">' + rows + '</div>';
                container.querySelector('[data-plm="browse"]').onclick = function () { mode = 'browse'; renderBrowser(); };

                container.querySelectorAll('[data-itog]').forEach(function (b) {
                    b.onclick = function () {
                        var url = itemType === 'plugins'
                            ? '/api/client/servers/' + uuid + '/comet/plugins/toggle'
                            : '/api/client/servers/' + uuid + '/comet/items/toggle';
                        api(url, { method: 'POST', body: JSON.stringify({ file: b.getAttribute('data-itog'), dir: b.getAttribute('data-idir') }) })
                            .then(function () { toast('Updated status.', 'success'); renderInstalled(); })
                            .catch(function (e) { toast(e.message, 'error'); });
                    };
                });
                container.querySelectorAll('[data-idel]').forEach(function (b) {
                    b.onclick = function () {
                        var fl = b.getAttribute('data-idel');
                        var dir = b.getAttribute('data-idir');
                        openConfirm('Remove Item', 'Remove "' + fl + '" permanently?', 'Remove', function () {
                            var url = itemType === 'plugins'
                                ? '/api/client/servers/' + uuid + '/comet/plugins/delete'
                                : '/api/client/servers/' + uuid + '/comet/items/delete';
                            api(url, { method: 'POST', body: JSON.stringify({ file: fl, dir: dir }) })
                                .then(function () { toast('Removed ' + fl, 'success'); renderInstalled(); })
                                .catch(function (e) { toast(e.message, 'error'); });
                        }, true);
                    };
                });
            }).catch(function (err) {
                container.innerHTML = '<div class="cn-mc-card"><div class="cn-mc-sub">' + esc(err.message) + '</div></div>';
            });
        }

        function renderBrowser() {
            var filterSelect = '';
            if (opts.hasLoaders) {
                var loaderOpts = eggModLoaders.map(function (ld) {
                    var lblMap = { fabric: 'Fabric', forge: 'Forge', neoforge: 'NeoForge', quilt: 'Quilt' };
                    return { value: ld, label: lblMap[ld] || ld };
                });
                filterSelect = buildCustomSelectHtml('cn-modrinth-loader', loaderOpts, loader, 'width:auto;min-width:130px;');
            } else if (opts.hasSubkind) {
                filterSelect = buildCustomSelectHtml('cn-modrinth-subkind', [
                    { value: 'datapack', label: 'Datapacks' },
                    { value: 'resourcepack', label: 'Resource Packs' }
                ], subkind, 'width:auto;min-width:155px;');
            }

            container.innerHTML =
                '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:10px;">' +
                    '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
                        '<strong style="font-size:15px;">' + esc(opts.title) + '</strong><span id="cn-modrinth-compat-wrap">' + buildCompatPill() + '</span>' +
                    '</div>' +
                    '<div style="display:flex;gap:6px;">' +
                        '<button type="button" class="cn-mc-nav-pill active" data-plm="browse">Browse Modrinth</button>' +
                        '<button type="button" class="cn-mc-nav-pill" data-plm="installed">Installed</button>' +
                    '</div>' +
                '</div>' +
                '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:14px;">' +
                    filterSelect +
                    '<input type="text" id="cn-modrinth-q" value="' + esc(query) + '" placeholder="Search compatible Modrinth ' + esc(opts.title.toLowerCase()) + '..." class="cn-field-input" style="flex:1;min-width:200px;" />' +
                    '<button type="button" class="cn-btn light" id="cn-modrinth-go">Search</button>' +
                '</div>' +
                '<div id="cn-modrinth-results"><div class="cn-mc-card"><div class="cn-mc-sub">Fetching egg-compatible ' + esc(opts.title.toLowerCase()) + ' from Modrinth...</div></div></div>';

            container.querySelector('[data-plm="installed"]').onclick = function () { mode = 'installed'; renderInstalled(); };
            container.querySelector('#cn-modrinth-go').onclick = function () {
                query = container.querySelector('#cn-modrinth-q').value;
                renderBrowser();
            };
            container.querySelector('#cn-modrinth-q').onkeydown = function (e) {
                if (e.key === 'Enter') { query = e.target.value; renderBrowser(); }
            };
            bindCustomSelects(container, function (sid, val) {
                if (sid === 'cn-modrinth-loader') { loader = val; renderBrowser(); }
                if (sid === 'cn-modrinth-subkind') { subkind = val; renderBrowser(); }
            });

            var browseUrl = itemType === 'plugins'
                ? '/api/client/servers/' + uuid + '/comet/plugins/browse?q=' + encodeURIComponent(query)
                : '/api/client/servers/' + uuid + '/comet/items/browse?type=' + encodeURIComponent(itemType) + '&q=' + encodeURIComponent(query) + '&loader=' + encodeURIComponent(loader) + '&subkind=' + encodeURIComponent(subkind);

            api(browseUrl).then(function (data) {
                if (data && data.platform) {
                    mcPlat = data.platform;
                    if (currentServerMeta && currentServerUuid === uuid) currentServerMeta.mcPlatform = data.platform;
                    var cWrap = container.querySelector('#cn-modrinth-compat-wrap');
                    if (cWrap) cWrap.innerHTML = buildCompatPill();
                }
                var hits = (itemType === 'plugins' ? data.plugins : data.items) || [];
                var resEl = container.querySelector('#cn-modrinth-results');
                if (!resEl) return;
                if (data.incompatible_reason) {
                    resEl.className = '';
                    resEl.innerHTML = '<div class="cn-mc-card"><div class="cn-mc-title" style="color:#fda4af;">Incompatible Server Egg</div>' +
                        '<div class="cn-mc-sub">' + esc(data.incompatible_reason) + '</div></div>';
                    return;
                }
                resEl.className = 'cn-mc-card-grid';
                resEl.innerHTML = hits.length ? hits.map(function (h) {
                    return '<div class="cn-mc-card"><div class="cn-mc-card-top"><div class="cn-mc-id">' +
                        (h.icon_url ? '<div class="cn-mc-avatar"><img src="' + esc(h.icon_url) + '" alt="" /></div>' : '') +
                        '<div class="cn-mc-meta"><div class="cn-mc-title">' + esc(h.name) + ' <span class="cn-badge cyan">Compatible</span></div><div class="cn-mc-sub">' + esc(h.author) + ' &bull; ' + (h.downloads || 0).toLocaleString() + ' downloads</div></div></div></div>' +
                        '<div style="font-size:12.5px;color:var(--cn-secondary);line-height:1.45;">' + esc(h.description) + '</div>' +
                        '<div class="cn-mc-foot"><span class="cn-mc-sub">' + esc((h.categories || []).slice(0, 3).join(', ')) + '</span><button type="button" class="cn-btn light act-inst" data-pid="' + esc(h.id) + '">' + (itemType === 'modpacks' ? 'Install Pack' : 'Install') + '</button></div></div>';
                }).join('') : '<div class="cn-mc-card"><div class="cn-mc-sub">No compatible Modrinth results matched your filter.</div></div>';

                resEl.querySelectorAll('.act-inst').forEach(function (b) {
                    b.onclick = function () {
                        b.disabled = true; b.textContent = 'Installing...';
                        var instUrl = itemType === 'plugins'
                            ? '/api/client/servers/' + uuid + '/comet/plugins/install'
                            : '/api/client/servers/' + uuid + '/comet/items/install';
                        api(instUrl, {
                            method: 'POST',
                            body: JSON.stringify({ project_id: b.getAttribute('data-pid'), type: itemType, loader: loader, subkind: subkind })
                        }).then(function (r) {
                            b.textContent = (r && r.queued_mods) ? ('Queued ' + r.queued_mods + ' mods') : 'Installed';
                            toast(b.textContent + '!', 'success');
                        }).catch(function (e) {
                            b.textContent = 'Retry'; b.disabled = false; toast(e.message || 'Install failed', 'error');
                        });
                    };
                });
            }).catch(function (err) {
                var resEl = container.querySelector('#cn-modrinth-results');
                if (resEl) resEl.innerHTML = '<div class="cn-mc-card"><div class="cn-mc-sub">' + esc(err.message) + '</div></div>';
            });
        }

        if (mode === 'installed') renderInstalled(); else renderBrowser();
    }

    function renderVersionsModule(uuid, container) {
        var viewMode = 'eggs';
        var selectedSw = (currentServerMeta && currentServerMeta.mcPlatform && currentServerMeta.mcPlatform.platform) || 'paper';
        if (!MC_SOFTWARE_CATALOG.some(function (x) { return x.id === selectedSw; })) selectedSw = 'paper';
        var verQuery = '';

        function renderEggsGrid() {
            var platName = (currentServerMeta && currentServerMeta.mcPlatform && currentServerMeta.mcPlatform.platform) || '';
            var eggTitle = (currentServerMeta && currentServerMeta.eggName) || 'Minecraft';

            container.innerHTML =
                '<div class="cn-sub-summary">' +
                    '<div><div class="cn-sub-card-title">Select Server Software / Egg</div>' +
                    '<div class="cn-mc-sub">Active Egg: <strong>' + esc(eggTitle) + '</strong> &bull; Choose an engine below to view &amp; install versions</div></div>' +
                    '<span class="cn-badge cyan">' + MC_SOFTWARE_CATALOG.length + ' Engines</span>' +
                '</div>' +
                '<div class="cn-sw-grid">' +
                    MC_SOFTWARE_CATALOG.map(function (sw) {
                        var isCur = sw.id === platName;
                        return '<button type="button" class="cn-sw-card' + (isCur ? ' detected' : '') + '" data-pick-sw="' + sw.id + '">' +
                            '<div class="cn-sw-top">' +
                                '<div class="cn-sw-ico">' + sw.icon + '</div>' +
                                '<div style="display:flex;gap:6px;align-items:center;">' +
                                    (isCur ? '<span class="cn-badge green">Current</span>' : '') +
                                    '<span class="cn-badge ' + sw.badge + '">' + esc(sw.category) + '</span>' +
                                '</div>' +
                            '</div>' +
                            '<div><div class="cn-mc-title" style="font-size:15px;">' + esc(sw.name) + '</div>' +
                            '<div class="cn-mc-sub" style="margin-top:4px;line-height:1.45;">' + esc(sw.desc) + '</div></div>' +
                            '<div class="cn-mc-foot" style="padding-top:8px;width:100%;"><span class="cn-mc-sub">View builds &amp; JARs</span><span style="color:#7dd3fc;font-weight:700;font-size:12px;">Open &rarr;</span></div>' +
                        '</button>';
                    }).join('') +
                '</div>';

            container.querySelectorAll('[data-pick-sw]').forEach(function (card) {
                card.onclick = function () {
                    selectedSw = card.getAttribute('data-pick-sw');
                    verQuery = '';
                    viewMode = 'versions';
                    renderVersionsList();
                };
            });
        }

        function renderVersionsList() {
            var swObj = MC_SOFTWARE_CATALOG.find(function (x) { return x.id === selectedSw; }) || MC_SOFTWARE_CATALOG[0];
            container.innerHTML = '<div class="cn-mc-card"><div class="cn-mc-sub">Fetching ' + esc(swObj.name) + ' versions...</div></div>';
            api('/api/client/servers/' + uuid + '/comet/versions?software=' + encodeURIComponent(swObj.id)).then(function (data) {
                var list = data.versions || [];

                var jarSizeNote = (data.current_jar_info && data.current_jar_info.size)
                    ? (' (' + fmtBytes(data.current_jar_info.size) + ')')
                    : '';
                container.innerHTML =
                    '<div class="cn-sub-summary">' +
                        '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">' +
                            '<button type="button" class="cn-btn" id="cn-ver-back">&larr; Eggs</button>' +
                            '<div class="cn-ver-ico">' + swObj.icon + '</div>' +
                            '<div><div class="cn-sub-card-title">' + esc(swObj.name) + ' Versions <span class="cn-badge ' + swObj.badge + '">' + esc(swObj.category) + '</span></div>' +
                            '<div class="cn-mc-sub">Target JAR: <code>/' + esc(data.current_jar || 'server.jar') + '</code>' + esc(jarSizeNote) + ' &bull; <span id="cn-ver-count">' + list.length + '</span> builds</div></div>' +
                        '</div>' +
                        '<input type="text" id="cn-ver-search" class="cn-field-input" style="max-width:220px;" value="' + esc(verQuery) + '" placeholder="Filter version (e.g. 1.21)..." />' +
                    '</div>' +
                    '<div class="cn-mc-card-grid" id="cn-ver-cards"></div>';

                function drawList() {
                    var cardsEl = container.querySelector('#cn-ver-cards');
                    var cntEl = container.querySelector('#cn-ver-count');
                    if (!cardsEl) return;
                    var q = verQuery.trim().toLowerCase();
                    var filtered = list.filter(function (v) { return !q || v.label.toLowerCase().indexOf(q) !== -1 || v.version.toLowerCase().indexOf(q) !== -1; });
                    if (cntEl) cntEl.textContent = filtered.length;

                    cardsEl.innerHTML = filtered.length ? filtered.map(function (v) {
                        return '<div class="cn-ver-card">' +
                            '<div class="cn-ver-left">' +
                                '<div class="cn-ver-ico">' + swObj.icon + '</div>' +
                                '<div class="cn-mc-meta"><div class="cn-mc-title">' + esc(v.label) + ' <span class="cn-badge cyan">' + esc(v.channel || 'release') + '</span></div>' +
                                '<div class="cn-mc-sub">Installs to /' + esc(data.current_jar || 'server.jar') + '</div></div>' +
                            '</div>' +
                            '<button type="button" class="cn-btn light act-ver" data-ver="' + esc(v.version) + '" data-meta="' + esc(v.meta_url || '') + '">Install</button>' +
                        '</div>';
                    }).join('') : '<div class="cn-mc-card"><div class="cn-mc-sub">No versions matched "' + esc(verQuery) + '".</div></div>';

                    cardsEl.querySelectorAll('.act-ver').forEach(function (b) {
                        b.onclick = function () {
                            var ver = b.getAttribute('data-ver');
                            var metaUrl = b.getAttribute('data-meta') || '';
                            openConfirm('Install ' + swObj.name + ' ' + ver,
                                'Download and overwrite /' + (data.current_jar || 'server.jar') + ' with ' + swObj.name + ' ' + ver + '?',
                                'Install JAR',
                                function () {
                                    b.disabled = true; b.textContent = 'Downloading...';
                                    api('/api/client/servers/' + uuid + '/comet/versions/install', {
                                        method: 'POST',
                                        body: JSON.stringify({ software: swObj.id, version: ver, meta_url: metaUrl })
                                    }).then(function (r) {
                                        b.textContent = 'Installed';
                                        if (currentServerMeta && currentServerUuid === uuid) {
                                            currentServerMeta.eggName = (r && r.egg_name) ? r.egg_name : swObj.name;
                                            if (r && r.mc_platform) currentServerMeta.mcPlatform = r.mc_platform;
                                            updateServerHeroAndTelemetry();
                                            ensureDrawer(uuid);
                                        }
                                        var szTxt = (r && r.bytes) ? (' (' + fmtBytes(r.bytes) + ')') : '';
                                        toast('Installed ' + swObj.name + ' ' + ver + ' -> /' + ((r && r.file) || 'server.jar') + szTxt, 'success');
                                        setTimeout(function () {
                                            openConfirm('Restart Server Now?',
                                                swObj.name + ' ' + ver + ' has replaced /' + ((r && r.file) || 'server.jar') + szTxt + '. A running server continues using the old JAR until restarted.',
                                                'Restart Server',
                                                function () {
                                                    api('/api/client/servers/' + uuid + '/power', { method: 'POST', body: JSON.stringify({ signal: 'restart' }) })
                                                        .then(function () { toast('Server restart signal sent!', 'success'); })
                                                        .catch(function (pe) { toast(pe.message, 'error'); });
                                                }, false);
                                        }, 250);
                                    }).catch(function (e) {
                                        b.textContent = 'Install'; b.disabled = false; toast(e.message, 'error');
                                    });
                                }, false);
                        };
                    });
                }
                container.querySelector('#cn-ver-back').onclick = function () { viewMode = 'eggs'; renderEggsGrid(); };
                container.querySelector('#cn-ver-search').oninput = function (e) { verQuery = e.target.value; drawList(); };
                drawList();
            }).catch(function (err) {
                container.innerHTML = '<div class="cn-mc-card"><div class="cn-mc-sub">' + esc(err.message) + '</div>' +
                    '<div style="margin-top:10px;"><button type="button" class="cn-btn" id="cn-ver-back-err">&larr; Back to Server Software</button></div></div>';
                container.querySelector('#cn-ver-back-err').onclick = function () { viewMode = 'eggs'; renderEggsGrid(); };
            });
        }

        if (viewMode === 'eggs') renderEggsGrid(); else renderVersionsList();
    }

    function renderPropertiesModule(uuid, container) {
        api('/api/client/servers/' + uuid + '/comet/properties').then(function (data) {
            var p = data.properties || {};
            function boolChk(key, label) {
                var val = (p[key] || 'false') === 'true';
                return '<label class="cn-toggle-row">' +
                    '<span class="cn-toggle-label">' + esc(label) + '</span>' +
                    '<input type="checkbox" class="cn-toggle-inp cn-prop-chk" data-pk="' + esc(key) + '"' + (val ? ' checked' : '') + ' />' +
                    '<span class="cn-toggle-track"><span class="cn-toggle-thumb"></span></span></label>';
            }
            container.innerHTML =
                '<div style="display:flex;flex-direction:column;gap:14px;max-width:860px;">' +
                    buildMcIconCardHtml() +
                    '<div class="cn-mc-card">' +
                        '<div class="cn-mc-card-top"><div><div class="cn-mc-title">server.properties Editor</div><div class="cn-mc-sub">Direct read &amp; write to /server.properties via Wings</div></div>' +
                        '<button type="button" class="cn-btn light" id="cn-prop-save">Save Properties</button></div>' +
                        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;">' +
                            '<div><label class="cn-field-lbl">Server MOTD</label><input class="cn-field-input cn-prop-val" data-pk="motd" value="' + esc(p['motd'] || 'A Minecraft Server') + '" /></div>' +
                            '<div><label class="cn-field-lbl">Max Players</label><input class="cn-field-input cn-prop-val" type="number" data-pk="max-players" value="' + esc(p['max-players'] || '20') + '" /></div>' +
                            '<div><label class="cn-field-lbl">Gamemode</label>' +
                                buildCustomSelectHtml('cn-prop-gm', [
                                    { value: 'survival', label: 'Survival' },
                                    { value: 'creative', label: 'Creative' },
                                    { value: 'adventure', label: 'Adventure' },
                                    { value: 'spectator', label: 'Spectator' }
                                ], p['gamemode'] || 'survival') + '</div>' +
                            '<div><label class="cn-field-lbl">Difficulty</label>' +
                                buildCustomSelectHtml('cn-prop-df', [
                                    { value: 'peaceful', label: 'Peaceful' },
                                    { value: 'easy', label: 'Easy' },
                                    { value: 'normal', label: 'Normal' },
                                    { value: 'hard', label: 'Hard' }
                                ], p['difficulty'] || 'normal') + '</div>' +
                            '<div><label class="cn-field-lbl">View Distance</label><input class="cn-field-input cn-prop-val" type="number" data-pk="view-distance" value="' + esc(p['view-distance'] || '10') + '" /></div>' +
                            '<div><label class="cn-field-lbl">Spawn Protection</label><input class="cn-field-input cn-prop-val" type="number" data-pk="spawn-protection" value="' + esc(p['spawn-protection'] || '16') + '" /></div>' +
                        '</div>' +
                        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;">' +
                            boolChk('pvp', 'Allow PvP Combat') +
                            boolChk('online-mode', 'Online Mode (Mojang Auth)') +
                            boolChk('white-list', 'Enforce Whitelist') +
                            boolChk('enable-command-block', 'Command Blocks') +
                            boolChk('allow-nether', 'Allow Nether') +
                            boolChk('allow-flight', 'Allow Flight') +
                        '</div>' +
                    '</div>' +
                '</div>';

            bindMcIconCard(uuid, container, function () { renderPropertiesModule(uuid, container); });
            bindCustomSelects(container);
            var saveBtn = container.querySelector('#cn-prop-save');
            saveBtn.onclick = function () {
                var updates = {};
                container.querySelectorAll('.cn-prop-val').forEach(function (el) { updates[el.getAttribute('data-pk')] = el.value; });
                updates['gamemode'] = container.querySelector('#cn-prop-gm').getAttribute('data-val');
                updates['difficulty'] = container.querySelector('#cn-prop-df').getAttribute('data-val');
                container.querySelectorAll('.cn-prop-chk').forEach(function (el) { updates[el.getAttribute('data-pk')] = el.checked ? 'true' : 'false'; });
                saveBtn.disabled = true; saveBtn.textContent = 'Saving...';
                api('/api/client/servers/' + uuid + '/comet/properties', { method: 'POST', body: JSON.stringify({ updates: updates }) })
                    .then(function () { saveBtn.textContent = 'Saved!'; toast('server.properties saved.', 'success'); setTimeout(function () { saveBtn.disabled = false; saveBtn.textContent = 'Save Properties'; }, 1400); })
                    .catch(function (e) { saveBtn.disabled = false; saveBtn.textContent = 'Save Properties'; toast(e.message, 'error'); });
            };
        }).catch(function (err) {
            container.innerHTML = '<div class="cn-mc-card"><div class="cn-mc-sub">' + esc(err.message) + '</div></div>';
        });
    }

    // 10. 100% ACCOUNT SETTINGS PAGE (account-preview.html)
    function consumeOAuthBanner() {
        try {
            var q = new URLSearchParams(window.location.search);
            var err = q.get('comet_oauth_error');
            var linked = q.get('comet_oauth_linked');
            if (!err && !linked) return null;
            q.delete('comet_oauth_error'); q.delete('comet_oauth_linked');
            history.replaceState(null, '', window.location.pathname + (q.toString() ? '?' + q.toString() : '') + window.location.hash);
            return err ? { type: 'error', text: err } : { type: 'success', text: linked.charAt(0).toUpperCase() + linked.slice(1) + ' account linked successfully.' };
        } catch (e) { return null; }
    }
    var pendingOAuthNotice = consumeOAuthBanner();

    var accTab = 'profile';
    var accCache = { oauth: [], apiKeys: [], sshKeys: [], activity: [], twoFactor: !!(user && user.two_factor), createdSecret: null };

    function bindPasswordEyes(root) {
        root.querySelectorAll('.cn-pw-eye').forEach(function (btn) {
            btn.onclick = function () {
                var inp = root.querySelector('#' + btn.getAttribute('data-target'));
                if (!inp) return;
                inp.type = inp.type === 'password' ? 'text' : 'password';
                btn.innerHTML = inp.type === 'password' ? EYE_OPEN_SVG : EYE_OFF_SVG;
            };
        });
    }

    function mountAccountShell() {
        if (!window.location.pathname.startsWith('/account') || !user) return;
        var host = document.getElementById('cn-live-account');
        if (host) return;
        host = document.createElement('main');
        host.id = 'cn-live-account';
        host.className = 'cn-live-account';
        var topbar = ensureTopbar();
        document.body.insertBefore(host, topbar ? topbar.nextSibling : document.body.firstChild);

        Promise.all([
            api('/comet-oauth/account').catch(function () { return { providers: [], user: user }; }),
            api('/api/client/account/api-keys').catch(function () { return { data: [] }; }),
            api('/api/client/account/ssh-keys').catch(function () { return { data: [] }; }),
            api('/api/client/account/activity').catch(function () { return { data: [] }; })
        ]).then(function (all) {
            if (!document.getElementById('cn-live-account')) return;
            accCache.oauth = (all[0] && all[0].providers) || [];
            if (all[0] && all[0].user) accCache.twoFactor = !!all[0].user.two_factor;
            accCache.apiKeys = ((all[1] && all[1].data) || []).map(function (x) { return x.attributes; });
            accCache.sshKeys = ((all[2] && all[2].data) || []).map(function (x) { return x.attributes; });
            accCache.activity = ((all[3] && all[3].data) || []).map(function (x) { return x.attributes; });
            renderAccountShell();
        });
        renderAccountShell();
    }

    function renderAccountShell() {
        var host = document.getElementById('cn-live-account');
        if (!host || !user) return;
        var skin = encodeURIComponent(user.username || 'MHF_Steve');
        var linkedCount = accCache.oauth.filter(function (p) { return p.linked; }).length;

        var heroHtml =
            '<section class="acc-hero-card">' +
                '<div class="acc-hero-accent"></div><div class="acc-hero-bg"></div>' +
                '<div class="acc-hero-grid">' +
                    '<div class="acc-user-block">' +
                        '<div class="acc-avatar-frame"><img src="https://mc-heads.net/avatar/' + skin + '/128" alt="' + esc(user.username) + '" onerror="this.src=\'https://mc-heads.net/avatar/MHF_Steve/128\'" /></div>' +
                        '<div style="min-width:0;flex:1;">' +
                            '<div class="acc-display-name">' + esc(user.name || user.username) +
                                ' <span class="cn-badge cyan">' + (user.root_admin ? 'Admin' : 'Member') + '</span>' +
                                ' <span class="cn-badge ' + (accCache.twoFactor ? 'green' : 'red') + '">' + (accCache.twoFactor ? '2FA Active' : '2FA Off') + '</span>' +
                            '</div>' +
                            '<div class="acc-email-sub">@' + esc(user.username || '') + ' &bull; ' + esc(user.email || '') + '</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="acc-quick-stats">' +
                        '<div class="acc-stat-pill"><span class="acc-stat-k">API Keys</span><span class="acc-stat-v">' + accCache.apiKeys.length + '</span></div>' +
                        '<div class="acc-stat-pill"><span class="acc-stat-k">SSH Keys</span><span class="acc-stat-v">' + accCache.sshKeys.length + '</span></div>' +
                        '<div class="acc-stat-pill"><span class="acc-stat-k">OAuth Links</span><span class="acc-stat-v">' + linkedCount + '</span></div>' +
                    '</div>' +
                '</div>' +
            '</section>' +
            '<div class="acc-tabs">' +
                '<button type="button" class="acc-tab-btn' + (accTab === 'profile' ? ' active' : '') + '" data-at="profile">' +
                    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg><span>Profile &amp; Auth</span></button>' +
                '<button type="button" class="acc-tab-btn' + (accTab === 'api' ? ' active' : '') + '" data-at="api">' +
                    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg><span>API Credentials</span></button>' +
                '<button type="button" class="acc-tab-btn' + (accTab === 'ssh' ? ' active' : '') + '" data-at="ssh">' +
                    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg><span>SSH Keys</span></button>' +
                '<button type="button" class="acc-tab-btn' + (accTab === 'security' ? ' active' : '') + '" data-at="security">' +
                    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg><span>Security &amp; 2FA</span></button>' +
                '<button type="button" class="acc-tab-btn' + (accTab === 'activity' ? ' active' : '') + '" data-at="activity">' +
                    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg><span>Activity</span></button>' +
            '</div>';

        var noticeHtml = pendingOAuthNotice ? '<div class="cn-oauth-alert ' + pendingOAuthNotice.type + '" style="margin-bottom:14px;">' + esc(pendingOAuthNotice.text) + '</div>' : '';
        var bodyHtml = '';

        if (accTab === 'profile') {
            var enabledOAuth = accCache.oauth.filter(function (p) { return p.enabled; });
            var oauthCards = enabledOAuth.length ? enabledOAuth.map(function (p) {
                var tile = '<div class="oauth-logo-tile ' + esc(p.key) + '">' + (p.key === 'google' ? GOOGLE_OAUTH_SVG : DISCORD_OAUTH_SVG) + '</div>';
                var btn = p.linked
                    ? '<button type="button" class="cn-btn danger cn-acc-unlink" data-p="' + esc(p.key) + '">Disconnect</button>'
                    : '<a href="/comet-oauth/' + esc(p.key) + '/redirect" class="cn-btn light" style="text-decoration:none;">Connect</a>';
                return '<div class="oauth-conn-card"><div style="display:flex;align-items:center;gap:12px;">' + tile +
                    '<div><div style="font-size:13.5px;font-weight:700;">' + esc(p.name) + '</div><div style="font-size:12px;color:var(--cn-muted);">' + (p.linked ? 'Linked as <strong style="color:#7dd3fc;">' + esc(p.handle) + '</strong>' : 'Not connected') + '</div></div></div>' + btn + '</div>';
            }).join('') : '<div style="font-size:12.5px;color:var(--cn-muted);">No OAuth providers enabled by administrator yet (/admin/comet).</div>';

            bodyHtml = '<div class="cn-grid-2">' +
                '<div class="cn-box-card">' +
                    '<div class="cn-box-head"><div><div class="cn-box-title">Update Email Address</div><div class="cn-box-sub">Change the primary email linked to your panel account.</div></div></div>' +
                    '<div><label class="cn-field-lbl">New Email</label><input class="cn-field-input" id="cn-acc-email" type="email" value="' + esc(user.email || '') + '" /></div>' +
                    '<div><label class="cn-field-lbl">Current Password</label><div class="cn-pw-wrap"><input class="cn-field-input" id="cn-acc-epw" type="password" placeholder="Enter current password" /><button type="button" class="cn-pw-eye" data-target="cn-acc-epw">' + EYE_OPEN_SVG + '</button></div></div>' +
                    '<div id="cn-acc-email-msg" style="font-size:12px;"></div>' +
                    '<button type="button" class="cn-btn light" id="cn-acc-email-save">Update Email</button>' +
                '</div>' +
                '<div class="cn-box-card">' +
                    '<div class="cn-box-head"><div><div class="cn-box-title">Update Password</div><div class="cn-box-sub">Must be at least 8 characters long.</div></div></div>' +
                    '<div><label class="cn-field-lbl">Current Password</label><div class="cn-pw-wrap"><input class="cn-field-input" id="cn-acc-cpw" type="password" /><button type="button" class="cn-pw-eye" data-target="cn-acc-cpw">' + EYE_OPEN_SVG + '</button></div></div>' +
                    '<div><label class="cn-field-lbl">New Password</label><div class="cn-pw-wrap"><input class="cn-field-input" id="cn-acc-npw" type="password" /><button type="button" class="cn-pw-eye" data-target="cn-acc-npw">' + EYE_OPEN_SVG + '</button></div></div>' +
                    '<div><label class="cn-field-lbl">Confirm New Password</label><div class="cn-pw-wrap"><input class="cn-field-input" id="cn-acc-npwc" type="password" /><button type="button" class="cn-pw-eye" data-target="cn-acc-npwc">' + EYE_OPEN_SVG + '</button></div></div>' +
                    '<div id="cn-acc-pw-msg" style="font-size:12px;"></div>' +
                    '<button type="button" class="cn-btn light" id="cn-acc-pw-save">Change Password</button>' +
                '</div>' +
            '</div>' +
            '<div class="cn-box-card" style="margin-top:16px;"><div class="cn-box-head"><div><div class="cn-box-title">Connected Accounts</div><div class="cn-box-sub">Link Google or Discord for one-click passwordless login.</div></div></div><div class="cn-grid-2">' + oauthCards + '</div></div>';
        } else if (accTab === 'api') {
            var secretHtml = accCache.createdSecret ? '<div class="cn-oauth-alert success" style="margin-bottom:14px;">New API Token (copy now, shown once): <strong style="font-family:monospace;">' + esc(accCache.createdSecret) + '</strong></div>' : '';
            var keyCards = accCache.apiKeys.length ? accCache.apiKeys.map(function (k) {
                return '<div class="cn-cred-card"><span class="cn-cred-strip"></span><div class="cn-mc-card-top"><div><div class="cn-mc-title">' + esc(k.description) + '</div><div class="cn-mc-sub">' + esc(k.identifier) + '...</div></div><button type="button" class="cn-btn danger cn-del-api" data-id="' + esc(k.identifier) + '">Revoke</button></div><div class="cn-mc-sub">Last used: ' + esc(k.last_used_at || 'Never') + '</div></div>';
            }).join('') : '<div class="cn-mc-card"><div class="cn-mc-sub">No API credentials created yet.</div></div>';
            bodyHtml = secretHtml + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;"><div><div style="font-size:17px;font-weight:700;">API Credentials</div><div class="cn-mc-sub">Authenticate scripts and integrations against the Client API.</div></div><button type="button" class="cn-btn light" id="cn-new-api-btn">Create API Key</button></div><div class="cn-mc-card-grid">' + keyCards + '</div>';
        } else if (accTab === 'ssh') {
            var sshCards = accCache.sshKeys.length ? accCache.sshKeys.map(function (k) {
                return '<div class="cn-cred-card"><div class="cn-mc-card-top"><div><div class="cn-mc-title">' + esc(k.name) + '</div><div class="cn-mc-sub">' + esc(k.fingerprint) + '</div></div><button type="button" class="cn-btn danger cn-del-ssh" data-fp="' + esc(k.fingerprint) + '">Delete</button></div></div>';
            }).join('') : '<div class="cn-mc-card"><div class="cn-mc-sub">No SSH public keys added yet.</div></div>';
            bodyHtml = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;"><div><div style="font-size:17px;font-weight:700;">SSH Keys</div><div class="cn-mc-sub">Authenticate SFTP connections securely without password.</div></div><button type="button" class="cn-btn light" id="cn-new-ssh-btn">Add SSH Key</button></div><div class="cn-mc-card-grid">' + sshCards + '</div>';
        } else if (accTab === 'security') {
            bodyHtml = '<div class="cn-box-card"><div class="cn-box-head"><div><div class="cn-box-title">Two-Factor Authentication (2FA)</div><div class="cn-box-sub">Add authenticator-app TOTP protection to your account.</div></div><span class="cn-badge ' + (accCache.twoFactor ? 'green' : 'red') + '">' + (accCache.twoFactor ? 'Enabled' : 'Disabled') + '</span></div>' +
                (accCache.twoFactor
                    ? '<button type="button" class="cn-btn danger" id="cn-dis-2fa">Disable Two-Factor Auth</button>'
                    : '<button type="button" class="cn-btn light" id="cn-en-2fa">Enable Two-Factor Auth</button>') + '</div>';
        } else if (accTab === 'activity') {
            var actRows = accCache.activity.length ? accCache.activity.map(function (a) {
                return '<div class="cn-mc-card"><div class="cn-mc-card-top"><div><div class="cn-mc-title">' + esc(a.event) + '</div><div class="cn-mc-sub">' + esc(a.ip || '') + ' &bull; ' + esc(a.timestamp || '') + '</div></div></div></div>';
            }).join('') : '<div class="cn-mc-card"><div class="cn-mc-sub">No recent account activity logs.</div></div>';
            bodyHtml = '<div class="cn-mc-card-grid">' + actRows + '</div>';
        }

        host.innerHTML = heroHtml + noticeHtml + bodyHtml;
        bindPasswordEyes(host);

        host.querySelectorAll('[data-at]').forEach(function (b) {
            b.onclick = function () { accTab = b.getAttribute('data-at'); renderAccountShell(); };
        });

        host.querySelectorAll('.cn-acc-unlink').forEach(function (b) {
            b.onclick = function () {
                var p = b.getAttribute('data-p');
                api('/comet-oauth/' + p + '/unlink', { method: 'POST', body: '{}' }).then(function () {
                    accCache.oauth = accCache.oauth.map(function (x) { return x.key === p ? Object.assign({}, x, { linked: false, handle: null }) : x; });
                    renderAccountShell();
                });
            };
        });

        var emBtn = host.querySelector('#cn-acc-email-save');
        if (emBtn) {
            emBtn.onclick = function () {
                var msg = host.querySelector('#cn-acc-email-msg');
                api('/api/client/account/email', { method: 'PUT', body: JSON.stringify({ email: host.querySelector('#cn-acc-email').value, password: host.querySelector('#cn-acc-epw').value }) })
                    .then(function () { user.email = host.querySelector('#cn-acc-email').value; msg.innerHTML = '<span style="color:#6ee7b7;">Email updated!</span>'; })
                    .catch(function (e) { msg.innerHTML = '<span style="color:#fda4af;">' + esc(e.message) + '</span>'; });
            };
        }

        var pwBtn = host.querySelector('#cn-acc-pw-save');
        if (pwBtn) {
            pwBtn.onclick = function () {
                var msg = host.querySelector('#cn-acc-pw-msg');
                api('/api/client/account/password', { method: 'PUT', body: JSON.stringify({ current_password: host.querySelector('#cn-acc-cpw').value, password: host.querySelector('#cn-acc-npw').value, password_confirmation: host.querySelector('#cn-acc-npwc').value }) })
                    .then(function () { msg.innerHTML = '<span style="color:#6ee7b7;">Password changed successfully!</span>'; })
                    .catch(function (e) { msg.innerHTML = '<span style="color:#fda4af;">' + esc(e.message) + '</span>'; });
            };
        }

        var newApi = host.querySelector('#cn-new-api-btn');
        if (newApi) {
            newApi.onclick = function () {
                openModal('Create Client API Key',
                    '<input id="cn-ak-desc" placeholder="Description (e.g. Billing Panel)" class="cn-field-input" />' +
                    '<input id="cn-ak-ips" placeholder="Allowed IPs (optional, comma-separated)" class="cn-field-input" />' +
                    '<button type="button" class="cn-btn light" id="cn-ak-go">Generate Key</button>',
                    function (mb) {
                        mb.querySelector('#cn-ak-go').onclick = function () {
                            var ipsRaw = mb.querySelector('#cn-ak-ips').value.trim();
                            api('/api/client/account/api-keys', { method: 'POST', body: JSON.stringify({ description: mb.querySelector('#cn-ak-desc').value || 'Comet Key', allowed_ips: ipsRaw ? ipsRaw.split(',').map(function (s) { return s.trim(); }) : [] }) })
                                .then(function (r) {
                                    accCache.createdSecret = r.meta && r.meta.secret_token ? r.meta.secret_token : null;
                                    if (r.attributes) accCache.apiKeys.unshift(r.attributes);
                                    closeModal(); renderAccountShell();
                                });
                        };
                    }
                );
            };
        }

        host.querySelectorAll('.cn-del-api').forEach(function (b) {
            b.onclick = function () {
                var id = b.getAttribute('data-id');
                api('/api/client/account/api-keys/' + id, { method: 'DELETE' }).then(function () {
                    accCache.apiKeys = accCache.apiKeys.filter(function (k) { return k.identifier !== id; });
                    renderAccountShell();
                });
            };
        });

        var newSsh = host.querySelector('#cn-new-ssh-btn');
        if (newSsh) {
            newSsh.onclick = function () {
                openModal('Add SSH Key',
                    '<input id="cn-ssh-nm" placeholder="Key Name" class="cn-field-input" />' +
                    '<textarea id="cn-ssh-pub" rows="4" placeholder="ssh-ed25519 AAAAC3..." class="cn-field-textarea"></textarea>' +
                    '<button type="button" class="cn-btn light" id="cn-ssh-go">Save SSH Key</button>',
                    function (mb) {
                        mb.querySelector('#cn-ssh-go').onclick = function () {
                            api('/api/client/account/ssh-keys', { method: 'POST', body: JSON.stringify({ name: mb.querySelector('#cn-ssh-nm').value, public_key: mb.querySelector('#cn-ssh-pub').value }) })
                                .then(function (r) { if (r.attributes) accCache.sshKeys.unshift(r.attributes); closeModal(); renderAccountShell(); });
                        };
                    }
                );
            };
        }

        host.querySelectorAll('.cn-del-ssh').forEach(function (b) {
            b.onclick = function () {
                var fp = b.getAttribute('data-fp');
                api('/api/client/account/ssh-keys/remove', { method: 'POST', body: JSON.stringify({ fingerprint: fp }) }).then(function () {
                    accCache.sshKeys = accCache.sshKeys.filter(function (k) { return k.fingerprint !== fp; });
                    renderAccountShell();
                });
            };
        });

        var en2fa = host.querySelector('#cn-en-2fa');
        if (en2fa) {
            en2fa.onclick = function () {
                api('/api/client/account/two-factor').then(function (r) {
                    var info = r.data || {};
                    openModal('Enable Two-Factor Authentication',
                        '<div style="font-size:12.5px;color:var(--cn-secondary);">Add this secret key into Google Authenticator / Authy:</div>' +
                        '<div style="padding:10px;border-radius:8px;background:#070a11;border:1px solid #1a2233;font-family:monospace;color:#7dd3fc;word-break:break-all;">' + esc(info.secret || info.image_url_data || '') + '</div>' +
                        '<input id="cn-2fa-code" placeholder="6-digit code" class="cn-field-input" />' +
                        '<input id="cn-2fa-pw" type="password" placeholder="Account Password" class="cn-field-input" />' +
                        '<button type="button" class="cn-btn light" id="cn-2fa-go">Verify &amp; Enable</button>',
                        function (mb) {
                            mb.querySelector('#cn-2fa-go').onclick = function () {
                                api('/api/client/account/two-factor', { method: 'POST', body: JSON.stringify({ code: mb.querySelector('#cn-2fa-code').value, password: mb.querySelector('#cn-2fa-pw').value }) })
                                    .then(function () { accCache.twoFactor = true; closeModal(); toast('Two-Factor Auth enabled!', 'success'); renderAccountShell(); })
                                    .catch(function (e) { toast(e.message, 'error'); });
                            };
                        }
                    );
                });
            };
        }

        var dis2fa = host.querySelector('#cn-dis-2fa');
        if (dis2fa) {
            dis2fa.onclick = function () {
                openModal('Disable 2FA',
                    '<input id="cn-2fa-dpw" type="password" placeholder="Enter your password" class="cn-field-input" />' +
                    '<button type="button" class="cn-btn danger" id="cn-2fa-dgo">Disable Two-Factor</button>',
                    function (mb) {
                        mb.querySelector('#cn-2fa-dgo').onclick = function () {
                            api('/api/client/account/two-factor/disable', { method: 'POST', body: JSON.stringify({ password: mb.querySelector('#cn-2fa-dpw').value }) })
                                .then(function () { accCache.twoFactor = false; closeModal(); toast('Two-Factor Auth disabled.', 'info'); renderAccountShell(); })
                                .catch(function (e) { toast(e.message, 'error'); });
                        };
                    }
                );
            };
        }
    }

    // 11. 1:1 AUTH SHELL (AUTH-PREVIEW.HTML + REAL LOGIN / 3-STEP SIGNUP / 2FA / FORGOT / OAUTH)
    var authViewMode = 'signin'; // signin | signup1 | signup2 | signup3 | forgot | totp
    var pendingConfirmationToken = '';
    var signupEmail = '';
    var signupPassword = '';
    var signupCode = '';
    var signupCooldown = 0;
    var signupCooldownTimer = null;
    var recaptchaWidgetId = null;

    var SHIELD_CHECK_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>';

    function buildOAuthStackHtml(oauthCfg, dividerText) {
        var gReady = !!(oauthCfg && oauthCfg.google);
        var dReady = !!(oauthCfg && oauthCfg.discord);
        return '<div class="cn-oauth-grid">' +
            '<a class="cn-oauth-btn" data-provider="google" data-ready="' + (gReady ? '1' : '0') + '" href="' + (gReady ? '/comet-oauth/google/redirect' : '#google-oauth') + '">' +
                GOOGLE_OAUTH_SVG + '<span>Google</span></a>' +
            '<a class="cn-oauth-btn" data-provider="discord" data-ready="' + (dReady ? '1' : '0') + '" href="' + (dReady ? '/comet-oauth/discord/redirect' : '#discord-oauth') + '">' +
                DISCORD_OAUTH_SVG + '<span>Discord</span></a>' +
            '</div><div class="cn-oauth-divider"><span>' + esc(dividerText) + '</span></div>';
    }

    function buildStepProgressHtml(step, labelText) {
        return '<div class="cn-step-meta"><span>Step ' + step + ' of 3</span><span>' + esc(labelText) + '</span></div>' +
            '<div class="cn-step-bar">' +
                '<span class="cn-step-seg ' + (step === 1 ? 'active' : 'done') + '"></span>' +
                '<span class="cn-step-seg ' + (step === 2 ? 'active' : (step > 2 ? 'done' : '')) + '"></span>' +
                '<span class="cn-step-seg ' + (step === 3 ? 'active' : '') + '"></span>' +
            '</div>';
    }

    function mountAuthShell() {
        if (!window.location.pathname.startsWith('/auth')) return;
        document.body.classList.add('cn-auth-custom');
        if (document.getElementById('cn-auth-shell')) return;

        var siteCfg = window.SiteConfiguration || {};
        var recaptchaEnabled = !!(siteCfg.recaptcha && siteCfg.recaptcha.enabled && siteCfg.recaptcha.siteKey);

        var shell = document.createElement('main');
        shell.id = 'cn-auth-shell';
        shell.className = 'cn-auth-shell';
        document.body.insertBefore(shell, document.body.firstChild);

        var resetToken = '';
        var resetEmailPrefill = '';
        var rstMatch = window.location.pathname.match(/^\/auth\/password\/reset\/([^\/]+)/);
        if (rstMatch && rstMatch[1]) {
            resetToken = decodeURIComponent(rstMatch[1]);
            try { resetEmailPrefill = new URLSearchParams(window.location.search).get('email') || ''; } catch (e) {}
            authViewMode = 'reset';
        } else if (window.location.pathname.indexOf('/password') !== -1) {
            authViewMode = 'forgot';
        }

        function stopCooldown() {
            if (signupCooldownTimer) {
                clearInterval(signupCooldownTimer);
                signupCooldownTimer = null;
            }
        }

        function startCooldown(sec) {
            stopCooldown();
            signupCooldown = sec;
            signupCooldownTimer = setInterval(function () {
                signupCooldown = Math.max(0, signupCooldown - 1);
                var rBtn = shell.querySelector('#cn-su-resend');
                if (rBtn) {
                    rBtn.disabled = signupCooldown > 0;
                    rBtn.textContent = signupCooldown > 0 ? ('Resend code (' + signupCooldown + 's)') : 'Resend verification code';
                }
                if (signupCooldown <= 0) stopCooldown();
            }, 1000);
        }

        function renderAuthCard(alertObj) {
            recaptchaWidgetId = null;
            var oauthCfg = cfg.oauth || {};
            var selfRegEnabled = oauthCfg.self_register !== false;
            var activeAlert = alertObj || pendingOAuthNotice;
            pendingOAuthNotice = null;
            var alertHtml = activeAlert
                ? '<div class="cn-oauth-alert ' + esc(activeAlert.type) + '" style="margin-bottom:14px;">' + esc(activeAlert.text) + '</div>'
                : '';

            var isSignupMode = authViewMode.indexOf('signup') === 0;
            var modeTabsHtml = (selfRegEnabled && (authViewMode === 'signin' || isSignupMode))
                ? '<div class="cn-auth-mode-tabs">' +
                    '<button type="button" class="cn-auth-mode-tab' + (authViewMode === 'signin' ? ' active' : '') + '" data-auth-tab="signin">Sign In</button>' +
                    '<button type="button" class="cn-auth-mode-tab' + (isSignupMode ? ' active' : '') + '" data-auth-tab="signup">Create Account</button>' +
                  '</div>'
                : '';

            var heading = 'Welcome back';
            var sub = 'Sign in to manage your nodes and servers.';
            if (authViewMode === 'signup1') {
                heading = 'Create your account';
                sub = 'Register with Google, Discord, or verify your email address.';
            } else if (authViewMode === 'signup2') {
                heading = 'Verify your email';
                sub = 'Enter the 6-digit verification code sent to ' + esc(signupEmail || 'your email') + '.';
            } else if (authViewMode === 'signup3') {
                heading = 'Complete your profile';
                sub = 'Choose how you want to appear on the panel.';
            } else if (authViewMode === 'forgot') {
                heading = 'Reset your password';
                sub = 'Enter your email address to receive reset instructions.';
            } else if (authViewMode === 'reset') {
                heading = 'Set new password';
                sub = 'Choose a strong password for your panel account.';
            } else if (authViewMode === 'totp') {
                heading = 'Two-Factor Checkpoint';
                sub = 'Enter the 6-digit code from your authenticator app.';
            }

            var needsCaptcha = recaptchaEnabled && (authViewMode === 'signin' || authViewMode === 'signup1' || authViewMode === 'forgot');
            var captchaHtml = needsCaptcha
                ? '<div class="cn-captcha-frame">' +
                    '<div class="cn-captcha-label">' + SHIELD_CHECK_SVG + '<span>Security Verification</span></div>' +
                    '<div class="cn-captcha-widget-box" id="cn-recaptcha-slot"></div>' +
                  '</div>'
                : '';

            var innerForm = '';
            if (authViewMode === 'signin') {
                innerForm = buildOAuthStackHtml(oauthCfg, 'or sign in with email') +
                    '<form id="cn-auth-signin-form" style="display:flex;flex-direction:column;gap:14px;">' +
                        '<div><label class="cn-field-lbl" for="cn-si-user">Username or Email</label>' +
                        '<input class="cn-field-input" id="cn-si-user" type="text" autocomplete="username" placeholder="username or email" required /></div>' +
                        '<div><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">' +
                            '<label class="cn-field-lbl" for="cn-si-pw" style="margin:0;">Password</label>' +
                            '<button type="button" id="cn-btn-forgot" style="background:none;border:none;color:#7dd3fc;font-size:12px;cursor:pointer;padding:0;">Forgot password?</button>' +
                        '</div><div class="cn-pw-wrap">' +
                            '<input class="cn-field-input" id="cn-si-pw" type="password" autocomplete="current-password" placeholder="••••••••" required />' +
                            '<button type="button" class="cn-pw-eye" data-target="cn-si-pw">' + EYE_OPEN_SVG + '</button>' +
                        '</div></div>' +
                        captchaHtml +
                        '<button type="submit" class="cn-auth-btn-primary" id="cn-si-submit">Sign In</button>' +
                    '</form>';
            } else if (authViewMode === 'signup1') {
                innerForm = buildStepProgressHtml(1, 'Account Credentials') +
                    buildOAuthStackHtml(oauthCfg, 'or create with email') +
                    '<form id="cn-auth-su1-form" style="display:flex;flex-direction:column;gap:14px;">' +
                        '<div><label class="cn-field-lbl" for="cn-su-email">Email Address</label>' +
                        '<input class="cn-field-input" id="cn-su-email" type="email" autocomplete="email" value="' + esc(signupEmail) + '" placeholder="you@domain.com" required /></div>' +
                        '<div><label class="cn-field-lbl" for="cn-su-pw">Create Password</label>' +
                        '<div class="cn-pw-wrap">' +
                            '<input class="cn-field-input" id="cn-su-pw" type="password" minlength="8" autocomplete="new-password" placeholder="Minimum 8 characters" required />' +
                            '<button type="button" class="cn-pw-eye" data-target="cn-su-pw">' + EYE_OPEN_SVG + '</button>' +
                        '</div></div>' +
                        captchaHtml +
                        '<button type="submit" class="cn-auth-btn-primary" id="cn-su1-submit">Send Verification Code</button>' +
                    '</form>';
            } else if (authViewMode === 'signup2') {
                innerForm = buildStepProgressHtml(2, 'Email Verification') +
                    '<form id="cn-auth-su2-form" style="display:flex;flex-direction:column;gap:14px;">' +
                        '<div><label class="cn-field-lbl" for="cn-su-code">6-Digit Verification Code</label>' +
                        '<input class="cn-field-input cn-otp-input" id="cn-su-code" type="text" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" placeholder="000000" required /></div>' +
                        '<button type="submit" class="cn-auth-btn-primary" id="cn-su2-submit">Verify &amp; Continue</button>' +
                        '<button type="button" class="cn-auth-btn-ghost" id="cn-su-resend"' + (signupCooldown > 0 ? ' disabled' : '') + '>' +
                            (signupCooldown > 0 ? ('Resend code (' + signupCooldown + 's)') : 'Resend verification code') +
                        '</button>' +
                        '<button type="button" id="cn-su-edit-email" style="background:none;border:none;color:#94a3b8;font-size:12.5px;cursor:pointer;">&larr; Change email address</button>' +
                    '</form>';
            } else if (authViewMode === 'signup3') {
                innerForm = buildStepProgressHtml(3, 'Profile Setup') +
                    '<form id="cn-auth-su3-form" style="display:flex;flex-direction:column;gap:14px;">' +
                        '<div class="cn-auth-row2">' +
                            '<div><label class="cn-field-lbl" for="cn-su-fname">First Name</label>' +
                            '<input class="cn-field-input" id="cn-su-fname" type="text" placeholder="Alex" required /></div>' +
                            '<div><label class="cn-field-lbl" for="cn-su-lname">Last Name</label>' +
                            '<input class="cn-field-input" id="cn-su-lname" type="text" placeholder="Mercer" required /></div>' +
                        '</div>' +
                        '<div><label class="cn-field-lbl" for="cn-su-uname">Username</label>' +
                        '<input class="cn-field-input" id="cn-su-uname" type="text" minlength="3" maxlength="40" pattern="[a-zA-Z0-9._-]+" placeholder="alex_mercer" required />' +
                        '<div style="font-size:11px;color:var(--cn-muted);margin-top:5px;">3-40 characters: letters, numbers, dots, underscores, or hyphens.</div></div>' +
                        '<button type="submit" class="cn-auth-btn-primary" id="cn-su3-submit">Complete Registration</button>' +
                    '</form>';
            } else if (authViewMode === 'forgot') {
                innerForm =
                    '<form id="cn-auth-forgot-form" style="display:flex;flex-direction:column;gap:14px;">' +
                        '<div><label class="cn-field-lbl" for="cn-fp-email">Email Address</label>' +
                        '<input class="cn-field-input" id="cn-fp-email" type="email" placeholder="you@domain.com" required /></div>' +
                        captchaHtml +
                        '<button type="submit" class="cn-auth-btn-primary" id="cn-fp-submit">Send Reset Link</button>' +
                        '<button type="button" id="cn-btn-back-signin" style="background:none;border:none;color:#94a3b8;font-size:12.5px;cursor:pointer;">&larr; Back to Sign In</button>' +
                    '</form>';
            } else if (authViewMode === 'reset') {
                innerForm =
                    '<form id="cn-auth-reset-form" style="display:flex;flex-direction:column;gap:14px;">' +
                        '<div><label class="cn-field-lbl" for="cn-rs-email">Email Address</label>' +
                        '<input class="cn-field-input" id="cn-rs-email" type="email" value="' + esc(resetEmailPrefill) + '" placeholder="you@domain.com" required /></div>' +
                        '<div><label class="cn-field-lbl" for="cn-rs-pw">New Password</label>' +
                        '<div class="cn-pw-wrap">' +
                            '<input class="cn-field-input" id="cn-rs-pw" type="password" minlength="8" autocomplete="new-password" placeholder="Minimum 8 characters" required />' +
                            '<button type="button" class="cn-pw-eye" data-target="cn-rs-pw">' + EYE_OPEN_SVG + '</button>' +
                        '</div></div>' +
                        '<div><label class="cn-field-lbl" for="cn-rs-pw2">Confirm New Password</label>' +
                        '<div class="cn-pw-wrap">' +
                            '<input class="cn-field-input" id="cn-rs-pw2" type="password" minlength="8" autocomplete="new-password" placeholder="Repeat password" required />' +
                            '<button type="button" class="cn-pw-eye" data-target="cn-rs-pw2">' + EYE_OPEN_SVG + '</button>' +
                        '</div></div>' +
                        '<button type="submit" class="cn-auth-btn-primary" id="cn-rs-submit">Update Password</button>' +
                        '<button type="button" id="cn-btn-back-signin" style="background:none;border:none;color:#94a3b8;font-size:12.5px;cursor:pointer;">&larr; Back to Sign In</button>' +
                    '</form>';
            } else {
                innerForm =
                    '<form id="cn-auth-totp-form" style="display:flex;flex-direction:column;gap:14px;">' +
                        '<div><label class="cn-field-lbl" for="cn-totp-code">Authentication Code</label>' +
                        '<input class="cn-field-input cn-otp-input" id="cn-totp-code" type="text" inputmode="numeric" placeholder="000000" required /></div>' +
                        '<button type="submit" class="cn-auth-btn-primary" id="cn-totp-submit">Verify Code</button>' +
                        '<button type="button" id="cn-btn-back-signin" style="background:none;border:none;color:#94a3b8;font-size:12.5px;cursor:pointer;">&larr; Back to Sign In</button>' +
                    '</form>';
            }

            shell.innerHTML =
                '<div class="cn-auth-wrap">' +
                    '<div class="cn-auth-brand-row">' + buildLockupHtml() + '</div>' +
                    '<section class="cn-auth-card">' +
                        '<span class="cn-auth-accent"></span>' +
                        '<h1 class="cn-auth-title">' + heading + '</h1>' +
                        '<p class="cn-auth-sub">' + sub + '</p>' +
                        modeTabsHtml +
                        alertHtml + innerForm +
                    '</section>' +
                '</div>';

            bindPasswordEyes(shell);

            shell.querySelectorAll('[data-auth-tab]').forEach(function (tabBtn) {
                tabBtn.onclick = function () {
                    var target = tabBtn.getAttribute('data-auth-tab');
                    stopCooldown();
                    authViewMode = target === 'signup' ? 'signup1' : 'signin';
                    renderAuthCard();
                };
            });

            shell.querySelectorAll('.cn-oauth-btn[data-ready="0"]').forEach(function (btn) {
                btn.onclick = function (e) {
                    e.preventDefault();
                    var pName = btn.getAttribute('data-provider') === 'discord' ? 'Discord' : 'Google';
                    renderAuthCard({
                        type: 'error',
                        text: pName + ' OAuth is not configured yet. Enable & add Client ID / Secret in Admin -> Comet Theme.'
                    });
                };
            });

            if (needsCaptcha) {
                var mountRecaptcha = function (tries) {
                    var slot = document.getElementById('cn-recaptcha-slot');
                    if (!slot || slot.hasChildNodes()) return;
                    if (window.grecaptcha && typeof window.grecaptcha.render === 'function') {
                        try {
                            recaptchaWidgetId = window.grecaptcha.render(slot, {
                                sitekey: siteCfg.recaptcha.siteKey,
                                theme: 'dark'
                            });
                        } catch (e) {}
                    } else if (tries > 0) {
                        setTimeout(function () { mountRecaptcha(tries - 1); }, 250);
                    }
                };
                mountRecaptcha(14);
            }

            var forgotBtn = shell.querySelector('#cn-btn-forgot');
            if (forgotBtn) forgotBtn.onclick = function () { authViewMode = 'forgot'; renderAuthCard(); };
            var backBtn = shell.querySelector('#cn-btn-back-signin');
            if (backBtn) backBtn.onclick = function () { authViewMode = 'signin'; renderAuthCard(); };

            var siForm = shell.querySelector('#cn-auth-signin-form');
            if (siForm) {
                siForm.onsubmit = function (e) {
                    e.preventDefault();
                    var payload = {
                        user: shell.querySelector('#cn-si-user').value.trim(),
                        password: shell.querySelector('#cn-si-pw').value
                    };
                    if (recaptchaEnabled && window.grecaptcha && recaptchaWidgetId !== null) {
                        var tok = window.grecaptcha.getResponse(recaptchaWidgetId);
                        if (tok) payload['g-recaptcha-response'] = tok;
                    }
                    var btn = shell.querySelector('#cn-si-submit');
                    btn.disabled = true; btn.textContent = 'Signing in...';
                    api('/auth/login', {
                        method: 'POST',
                        body: JSON.stringify(payload)
                    }).then(function (r) {
                        var d = (r && r.data) || {};
                        if (d.complete) {
                            window.location.href = d.intended || '/';
                        } else if (d.confirmation_token) {
                            pendingConfirmationToken = d.confirmation_token;
                            authViewMode = 'totp';
                            renderAuthCard();
                        } else {
                            window.location.href = '/';
                        }
                    }).catch(function (err) {
                        renderAuthCard({ type: 'error', text: err.message || 'Invalid credentials.' });
                    });
                };
            }

            var su1Form = shell.querySelector('#cn-auth-su1-form');
            if (su1Form) {
                su1Form.onsubmit = function (e) {
                    e.preventDefault();
                    var emailVal = shell.querySelector('#cn-su-email').value.trim();
                    var pwVal = shell.querySelector('#cn-su-pw').value;
                    var payload = { email: emailVal, password: pwVal };
                    if (recaptchaEnabled && window.grecaptcha && recaptchaWidgetId !== null) {
                        var tok = window.grecaptcha.getResponse(recaptchaWidgetId);
                        if (tok) payload['g-recaptcha-response'] = tok;
                    }
                    var btn = shell.querySelector('#cn-su1-submit');
                    btn.disabled = true; btn.textContent = 'Sending code...';
                    api('/comet-oauth/register/send-code', {
                        method: 'POST',
                        body: JSON.stringify(payload)
                    }).then(function (r) {
                        signupEmail = (r && r.email) || emailVal;
                        signupPassword = pwVal;
                        signupCode = '';
                        authViewMode = 'signup2';
                        startCooldown(45);
                        renderAuthCard({ type: 'success', text: (r && r.message) || ('Verification code sent to ' + signupEmail) });
                    }).catch(function (err) {
                        renderAuthCard({ type: 'error', text: err.message || 'Unable to send verification code.' });
                    });
                };
            }

            var su2Form = shell.querySelector('#cn-auth-su2-form');
            if (su2Form) {
                var resendBtn = shell.querySelector('#cn-su-resend');
                if (resendBtn) {
                    resendBtn.onclick = function () {
                        resendBtn.disabled = true;
                        resendBtn.textContent = 'Resending...';
                        api('/comet-oauth/register/send-code', {
                            method: 'POST',
                            body: JSON.stringify({ email: signupEmail, password: signupPassword, resend: true })
                        }).then(function (r) {
                            startCooldown(45);
                            renderAuthCard({ type: 'success', text: (r && r.message) || 'A new verification code has been emailed.' });
                        }).catch(function (err) {
                            renderAuthCard({ type: 'error', text: err.message || 'Unable to resend verification code.' });
                        });
                    };
                }
                var editEmailBtn = shell.querySelector('#cn-su-edit-email');
                if (editEmailBtn) {
                    editEmailBtn.onclick = function () {
                        stopCooldown();
                        authViewMode = 'signup1';
                        renderAuthCard();
                    };
                }
                su2Form.onsubmit = function (e) {
                    e.preventDefault();
                    var codeVal = shell.querySelector('#cn-su-code').value.trim();
                    var btn = shell.querySelector('#cn-su2-submit');
                    btn.disabled = true; btn.textContent = 'Verifying...';
                    api('/comet-oauth/register/verify-code', {
                        method: 'POST',
                        body: JSON.stringify({ code: codeVal })
                    }).then(function () {
                        stopCooldown();
                        signupCode = codeVal;
                        authViewMode = 'signup3';
                        renderAuthCard();
                    }).catch(function (err) {
                        renderAuthCard({ type: 'error', text: err.message || 'Invalid verification code.' });
                    });
                };
            }

            var su3Form = shell.querySelector('#cn-auth-su3-form');
            if (su3Form) {
                su3Form.onsubmit = function (e) {
                    e.preventDefault();
                    var btn = shell.querySelector('#cn-su3-submit');
                    btn.disabled = true; btn.textContent = 'Creating account...';
                    api('/comet-oauth/register/complete', {
                        method: 'POST',
                        body: JSON.stringify({
                            code: signupCode,
                            first_name: shell.querySelector('#cn-su-fname').value.trim(),
                            last_name: shell.querySelector('#cn-su-lname').value.trim(),
                            username: shell.querySelector('#cn-su-uname').value.trim()
                        })
                    }).then(function (r) {
                        signupPassword = '';
                        signupCode = '';
                        window.location.href = (r && r.redirect) || '/';
                    }).catch(function (err) {
                        renderAuthCard({ type: 'error', text: err.message || 'Could not complete account registration.' });
                    });
                };
            }

            var fpForm = shell.querySelector('#cn-auth-forgot-form');
            if (fpForm) {
                fpForm.onsubmit = function (e) {
                    e.preventDefault();
                    var payload = { email: shell.querySelector('#cn-fp-email').value.trim() };
                    if (recaptchaEnabled && window.grecaptcha && recaptchaWidgetId !== null) {
                        var tok = window.grecaptcha.getResponse(recaptchaWidgetId);
                        if (tok) payload['g-recaptcha-response'] = tok;
                    }
                    var btn = shell.querySelector('#cn-fp-submit');
                    btn.disabled = true; btn.textContent = 'Sending...';
                    api('/auth/password/email', {
                        method: 'POST',
                        body: JSON.stringify(payload)
                    }).then(function () {
                        renderAuthCard({ type: 'success', text: 'If that email exists, a reset link has been sent.' });
                    }).catch(function (err) {
                        renderAuthCard({ type: 'error', text: err.message || 'Could not send reset email.' });
                    });
                };
            }

            var rsForm = shell.querySelector('#cn-auth-reset-form');
            if (rsForm) {
                rsForm.onsubmit = function (e) {
                    e.preventDefault();
                    var pw1 = shell.querySelector('#cn-rs-pw').value;
                    var pw2 = shell.querySelector('#cn-rs-pw2').value;
                    if (pw1 !== pw2) {
                        renderAuthCard({ type: 'error', text: 'Passwords do not match.' });
                        return;
                    }
                    var btn = shell.querySelector('#cn-rs-submit');
                    btn.disabled = true; btn.textContent = 'Updating...';
                    api('/auth/password/reset', {
                        method: 'POST',
                        body: JSON.stringify({
                            token: resetToken,
                            email: shell.querySelector('#cn-rs-email').value.trim(),
                            password: pw1,
                            password_confirmation: pw2
                        })
                    }).then(function (res) {
                        if (res && res.redirect_to) { window.location.href = res.redirect_to; return; }
                        authViewMode = 'signin';
                        try { window.history.replaceState(null, '', '/auth/login'); } catch (ex) {}
                        renderAuthCard({ type: 'success', text: 'Password updated! You can now sign in.' });
                    }).catch(function (err) {
                        renderAuthCard({ type: 'error', text: err.message || 'Could not reset password.' });
                    });
                };
            }

            var totpForm = shell.querySelector('#cn-auth-totp-form');
            if (totpForm) {
                totpForm.onsubmit = function (e) {
                    e.preventDefault();
                    var btn = shell.querySelector('#cn-totp-submit');
                    btn.disabled = true; btn.textContent = 'Verifying...';
                    api('/auth/login/checkpoint', {
                        method: 'POST',
                        body: JSON.stringify({
                            confirmation_token: pendingConfirmationToken,
                            authentication_code: shell.querySelector('#cn-totp-code').value.trim()
                        })
                    }).then(function (r) {
                        var d = (r && r.data) || {};
                        window.location.href = d.intended || '/';
                    }).catch(function (err) {
                        renderAuthCard({ type: 'error', text: err.message || 'Invalid 2FA code.' });
                    });
                };
            }
        }

        renderAuthCard();
    }

    function enhanceAuthFallback() {
        var form = document.querySelector('#app form');
        if (!form || !form.parentNode) return;
        if (!document.getElementById('cn-auth-brand-top')) {
            var brandTop = document.createElement('div');
            brandTop.id = 'cn-auth-brand-top';
            brandTop.className = 'cn-auth-brand-top';
            brandTop.innerHTML = buildLockupHtml();
            form.parentNode.insertBefore(brandTop, form);
        }
        var oauthCfg = cfg.oauth || {};
        if (window.location.pathname.startsWith('/auth/login') && (oauthCfg.google || oauthCfg.discord) && !document.getElementById('cn-oauth-auth-box')) {
            var box = document.createElement('div');
            box.id = 'cn-oauth-auth-box';
            box.innerHTML = '<div class="cn-oauth-divider"><span>or continue with</span></div>' +
                '<div class="cn-oauth-grid' + (oauthCfg.google && oauthCfg.discord ? '' : ' single') + '">' +
                (oauthCfg.google ? '<a class="cn-oauth-btn" href="/comet-oauth/google/redirect">' + GOOGLE_OAUTH_SVG + '<span>Google</span></a>' : '') +
                (oauthCfg.discord ? '<a class="cn-oauth-btn" href="/comet-oauth/discord/redirect">' + DISCORD_OAUTH_SVG + '<span>Discord</span></a>' : '') +
                '</div>';
            form.parentNode.appendChild(box);
        }
    }

    // 11B. NATIVE CARBON MATTE SERVER SUBPAGES (100% Zero Default Pterodactyl / OS Chrome)
    var NATIVE_SUBPAGES = ['files', 'startup', 'settings', 'backups', 'network', 'subdomains', 'databases', 'schedules', 'users', 'activity'];
    var activeSubpageKey = '';
    var fmState = { srvId: null, dir: '/', search: '', selected: {}, editFile: null, items: [] };

    function bindCopyMini(root) {
        root.querySelectorAll('[data-copy-txt]').forEach(function (btn) {
            btn.onclick = function () {
                var txt = btn.getAttribute('data-copy-txt') || '';
                if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(function () {});
                var old = btn.textContent;
                btn.textContent = 'Copied';
                toast('Copied to clipboard.', 'success');
                setTimeout(function () { btn.textContent = old; }, 1200);
            };
        });
    }

    function ensureSubpageSlot() {
        var el = document.getElementById('cn-subpage-slot');
        if (!el) {
            el = document.createElement('section');
            el.id = 'cn-subpage-slot';
            el.className = 'cn-subpage-stage';
            var stage = document.getElementById('cn-server-stage');
            document.body.insertBefore(el, stage ? stage.nextSibling : null);
        }
        return el;
    }

    function mountNativeSubpage(srvId, sub, forceRefresh) {
        if (sub && MC_FEATURE_KEYS.indexOf(sub) !== -1 && currentIsMinecraft) {
            navigateMcFeature(sub, srvId);
            return;
        }
        if (!sub || NATIVE_SUBPAGES.indexOf(sub) === -1 || activeMcTab) {
            var oldSlot = document.getElementById('cn-subpage-slot');
            if (oldSlot) oldSlot.remove();
            activeSubpageKey = '';
            return;
        }
        var key = srvId + ':' + sub;
        var slot = ensureSubpageSlot();
        if (!forceRefresh && activeSubpageKey === key && slot.innerHTML !== '') return;
        activeSubpageKey = key;
        slot.innerHTML = '<div class="cn-sub-card"><div class="cn-mc-sub">Loading ' + esc(sub) + '...</div></div>';

        if (sub === 'files') renderNativeFiles(srvId, slot);
        else if (sub === 'startup') renderNativeStartup(srvId, slot);
        else if (sub === 'settings') renderNativeSettings(srvId, slot);
        else if (sub === 'backups') renderNativeBackups(srvId, slot);
        else if (sub === 'network') renderNativeNetwork(srvId, slot);
        else if (sub === 'subdomains') renderNativeSubdomains(srvId, slot);
        else if (sub === 'databases') renderNativeDatabases(srvId, slot);
        else if (sub === 'schedules') renderNativeSchedules(srvId, slot);
        else if (sub === 'users') renderNativeUsers(srvId, slot);
        else if (sub === 'activity') renderNativeActivity(srvId, slot);
    }

    // Native File Manager + Built-In Code Editor (Screenshot-3 Parity + Visual Move Browser)
    function renderNativeFiles(srvId, slot) {
        if (fmState.srvId !== srvId) {
            var h = (window.location.hash || '').replace(/^#/, '').trim();
            fmState = { srvId: srvId, dir: h && h.startsWith('/') ? h : '/', search: '', selected: {}, editFile: null, items: [] };
        }

        function joinPath(dir, name) {
            return (dir === '/' ? '' : dir.replace(/\/+$/, '')) + '/' + name;
        }

        function isTextEditable(a) {
            if (!a || !a.is_file) return false;
            if (a.is_editable) return true;
            if (/\.(ya?ml|json|properties|txt|log|conf|cfg|ini|toml|sh|bat|js|ts|py|md|xml|csv|env|mcmeta)$/i.test(a.name || '')) return true;
            return String(a.mimetype || '').indexOf('text/') === 0;
        }

        function openVisualMoveModal(filesList) {
            var singleName = filesList.length === 1 ? filesList[0] : (filesList.length + ' selected item(s)');
            var curDir = fmState.dir || '/';
            var browseDir = curDir;
            var targetDestDir = curDir;

            openModal('Move ' + singleName,
                '<div class="cn-mv-crumbs" id="cn-fm-mv-crumbs"></div>' +
                '<div class="cn-mv-list" id="cn-fm-mv-list"><div class="cn-mc-sub">Loading folders...</div></div>' +
                '<div class="cn-mv-dest-bar">' +
                    '<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Destination: <strong id="cn-fm-mv-cur" style="color:#7dd3fc;font-family:monospace;"></strong></span>' +
                    '<button type="button" class="cn-btn" id="cn-fm-mv-mkdir" style="padding:4px 9px;font-size:11.5px;flex-shrink:0;">+ New Folder</button>' +
                '</div>' +
                '<div><label class="cn-field-lbl">Or Edit Destination Path Manually</label>' +
                '<input id="cn-fm-mv-path" class="cn-field-input" value="' + esc(curDir) + '" /></div>' +
                '<div style="display:flex;justify-content:flex-end;gap:8px;">' +
                    '<button type="button" class="cn-btn" id="cn-fm-mv-cancel">Cancel</button>' +
                    '<button type="button" class="cn-btn light" id="cn-fm-mv-go">Move Here</button>' +
                '</div>',
                function (mb) {
                    var pathInp = mb.querySelector('#cn-fm-mv-path');
                    var crumbsEl = mb.querySelector('#cn-fm-mv-crumbs');
                    var listEl = mb.querySelector('#cn-fm-mv-list');
                    var curLbl = mb.querySelector('#cn-fm-mv-cur');
                    var newDirBtn = mb.querySelector('#cn-fm-mv-mkdir');

                    var folderSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>';
                    var upSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11"/></svg>';
                    var chevRight = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="9 18 15 12 9 6"/></svg>';

                    function setDest(d) {
                        targetDestDir = d || '/';
                        pathInp.value = targetDestDir;
                        if (curLbl) curLbl.textContent = targetDestDir;
                    }

                    pathInp.oninput = function () {
                        targetDestDir = pathInp.value.trim() || '/';
                        if (curLbl) curLbl.textContent = targetDestDir;
                    };

                    function loadMoveDir(dir) {
                        browseDir = dir || '/';
                        setDest(browseDir);
                        var parts = browseDir.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
                        var parentDir = parts.length ? ('/' + parts.slice(0, -1).join('/')) : '/';

                        var cHtml = '<button type="button" class="cn-mv-crumb' + (parts.length === 0 ? ' current' : '') + '" data-mvcd="/">/ root</button>';
                        var walk = '';
                        parts.forEach(function (seg, idx) {
                            walk += '/' + seg;
                            cHtml += '<span style="color:#4b5563;">/</span><button type="button" class="cn-mv-crumb' + (idx === parts.length - 1 ? ' current' : '') + '" data-mvcd="' + esc(walk) + '">' + esc(seg) + '</button>';
                        });
                        crumbsEl.innerHTML = cHtml;
                        crumbsEl.querySelectorAll('[data-mvcd]').forEach(function (b) {
                            b.onclick = function () { loadMoveDir(b.getAttribute('data-mvcd')); };
                        });

                        listEl.innerHTML = '<div class="cn-mc-sub" style="padding:8px;">Loading folders in ' + esc(browseDir) + '...</div>';
                        api('/api/client/servers/' + srvId + '/files/list?directory=' + encodeURIComponent(browseDir)).then(function (r) {
                            var dirs = ((r && r.data) || [])
                                .filter(function (x) { return x.attributes && !x.attributes.is_file; })
                                .map(function (x) { return x.attributes.name; })
                                .sort(function (a, b) { return a.localeCompare(b); });

                            var rowsHtml = '';
                            if (browseDir !== '/') {
                                rowsHtml += '<button type="button" class="cn-mv-row parent" data-mvcd="' + esc(parentDir) + '">' +
                                    '<span class="cn-mv-row-l">' + upSvg + '<span>.. (Back to ' + esc(parentDir) + ')</span></span>' +
                                    '<span style="font-size:11px;opacity:0.8;">Up</span></button>';
                            }
                            if (dirs.length) {
                                rowsHtml += dirs.map(function (f) {
                                    var full = (browseDir === '/' ? '' : browseDir) + '/' + f;
                                    return '<button type="button" class="cn-mv-row" data-mvcd="' + esc(full) + '">' +
                                        '<span class="cn-mv-row-l">' + folderSvg + '<span>' + esc(f) + '</span></span>' +
                                        chevRight + '</button>';
                                }).join('');
                            } else if (browseDir === '/') {
                                rowsHtml += '<div class="cn-mc-sub" style="padding:8px;">No folders in root.</div>';
                            } else {
                                rowsHtml += '<div class="cn-mc-sub" style="padding:8px;">No subfolders inside ' + esc(browseDir) + '. Tap Move Here below.</div>';
                            }

                            listEl.innerHTML = rowsHtml;
                            listEl.querySelectorAll('[data-mvcd]').forEach(function (row) {
                                row.onclick = function () { loadMoveDir(row.getAttribute('data-mvcd')); };
                            });
                        }).catch(function () {
                            listEl.innerHTML = '<div class="cn-mc-sub" style="padding:8px;color:#fda4af;">Failed to list folder.</div>';
                        });
                    }

                    newDirBtn.onclick = function () {
                        var nm = promptFolderName();
                        if (!nm) return;
                        api('/api/client/servers/' + srvId + '/files/create-folder', {
                            method: 'POST',
                            body: JSON.stringify({ root: browseDir, name: nm })
                        }).then(function () {
                            var createdPath = (browseDir === '/' ? '' : browseDir) + '/' + nm;
                            toast('Created folder ' + nm, 'success');
                            loadMoveDir(createdPath);
                        }).catch(function (e) { toast(e.message, 'error'); });
                    };
                    function promptFolderName() {
                        // Inline quick toggle inside modal (avoids native window.prompt())
                        var existing = mb.querySelector('#cn-fm-mv-mkbox');
                        if (existing) { existing.remove(); return ''; }
                        var box = document.createElement('div');
                        box.id = 'cn-fm-mv-mkbox';
                        box.className = 'cn-copy-field-row';
                        box.innerHTML = '<input id="cn-fm-mv-mkname" class="cn-field-input" placeholder="New folder name..." />' +
                            '<button type="button" class="cn-btn light" id="cn-fm-mv-mkgo">Create</button>';
                        newDirBtn.closest('.cn-mv-dest-bar').insertAdjacentElement('afterend', box);
                        box.querySelector('#cn-fm-mv-mkname').focus();
                        box.querySelector('#cn-fm-mv-mkgo').onclick = function () {
                            var nm = box.querySelector('#cn-fm-mv-mkname').value.trim();
                            if (!nm) return;
                            api('/api/client/servers/' + srvId + '/files/create-folder', {
                                method: 'POST',
                                body: JSON.stringify({ root: browseDir, name: nm })
                            }).then(function () {
                                box.remove();
                                toast('Created folder ' + nm, 'success');
                                loadMoveDir((browseDir === '/' ? '' : browseDir) + '/' + nm);
                            }).catch(function (e) { toast(e.message, 'error'); });
                        };
                        return '';
                    }

                    loadMoveDir(browseDir);
                    mb.querySelector('#cn-fm-mv-cancel').onclick = closeModal;
                    mb.querySelector('#cn-fm-mv-go').onclick = function () {
                        var dest = pathInp.value.trim() || '/';
                        var pairs = filesList.map(function (fn) {
                            return { from: fn, to: computeRelativeMovePath(curDir, dest, fn) };
                        });
                        api('/api/client/servers/' + srvId + '/files/rename', { method: 'PUT', body: JSON.stringify({ root: curDir, files: pairs }) })
                            .then(function () { fmState.selected = {}; closeModal(); toast('Moved to ' + dest, 'success'); loadFiles(); })
                            .catch(function (e) { toast(e.message, 'error'); });
                    };
                }
            );
        }

        function openEditor(filePath) {
            fmState.editFile = filePath;
            slot.innerHTML = '<div class="cn-sub-card"><div class="cn-mc-sub">Opening ' + esc(filePath) + '...</div></div>';
            fetch('/api/client/servers/' + srvId + '/files/contents?file=' + encodeURIComponent(filePath), {
                credentials: 'same-origin',
                headers: { Accept: 'text/plain', 'X-CSRF-TOKEN': csrfToken }
            }).then(function (r) {
                if (!r.ok) throw new Error('HTTP ' + r.status);
                return r.text();
            }).then(function (content) {
                function editorStatsText(val) {
                    var ln = val ? val.split(/\r\n|\r|\n/).length : 1;
                    return ln + ' lines &bull; ' + fmtBytes(val ? val.length : 0) + ' &bull; Ctrl+S to save';
                }
                slot.innerHTML =
                    '<div class="cn-sub-card">' +
                        '<div class="cn-sub-card-head">' +
                            '<div><div class="cn-sub-card-title" style="font-family:monospace;">' + esc(filePath) + '</div><div class="cn-mc-sub" id="cn-fm-ed-stats">' + editorStatsText(content) + '</div></div>' +
                            '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
                                '<button type="button" class="cn-btn" id="cn-fm-ed-back">&larr; Back</button>' +
                                '<button type="button" class="cn-btn light" id="cn-fm-ed-save">Save Content</button>' +
                            '</div>' +
                        '</div>' +
                        '<textarea id="cn-fm-ed-txt" class="cn-fm-editor-area" spellcheck="false">' + esc(content) + '</textarea>' +
                    '</div>';
                var edArea = slot.querySelector('#cn-fm-ed-txt');
                var saveBtn = slot.querySelector('#cn-fm-ed-save');
                var statsEl = slot.querySelector('#cn-fm-ed-stats');
                var isDirty = false;
                function doSave() {
                    saveBtn.disabled = true; saveBtn.textContent = 'Saving...';
                    fetch('/api/client/servers/' + srvId + '/files/write?file=' + encodeURIComponent(filePath), {
                        method: 'POST',
                        credentials: 'same-origin',
                        headers: { 'Content-Type': 'text/plain', 'X-CSRF-TOKEN': csrfToken },
                        body: edArea.value
                    }).then(function (r) {
                        if (!r.ok) throw new Error('Save failed (HTTP ' + r.status + ')');
                        isDirty = false;
                        if (statsEl) statsEl.innerHTML = editorStatsText(edArea.value);
                        toast('Saved ' + filePath.split('/').pop(), 'success');
                    }).catch(function (e) { toast(e.message, 'error'); })
                      .finally(function () { saveBtn.disabled = false; saveBtn.textContent = 'Save Content'; });
                }
                edArea.oninput = function () {
                    isDirty = true;
                    if (statsEl) statsEl.innerHTML = '<span style="color:#fbbf24;">Unsaved</span> &bull; ' + editorStatsText(edArea.value);
                };
                edArea.onkeydown = function (ev) {
                    if ((ev.ctrlKey || ev.metaKey) && String(ev.key).toLowerCase() === 's') {
                        ev.preventDefault();
                        doSave();
                    } else if (ev.key === 'Tab') {
                        ev.preventDefault();
                        var s = edArea.selectionStart;
                        var e = edArea.selectionEnd;
                        edArea.value = edArea.value.substring(0, s) + '    ' + edArea.value.substring(e);
                        edArea.selectionStart = edArea.selectionEnd = s + 4;
                        edArea.oninput();
                    }
                };
                slot.querySelector('#cn-fm-ed-back').onclick = function () { fmState.editFile = null; loadFiles(); };
                saveBtn.onclick = doSave;
            }).catch(function (err) {
                fmState.editFile = null;
                toast(err.message || 'Cannot open file', 'error');
                loadFiles();
            });
        }

        function renderFileList() {
            var q = fmState.search.trim().toLowerCase();
            var filtered = fmState.items.filter(function (a) { return !q || (a.name || '').toLowerCase().indexOf(q) !== -1; });
            var selNames = Object.keys(fmState.selected).filter(function (k) { return fmState.selected[k]; });
            var parts = fmState.dir.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
            var parentDir = parts.length ? ('/' + parts.slice(0, -1).join('/')) : '/';

            var crumbsHtml = '<button type="button" class="cn-fm-crumb' + (parts.length === 0 ? ' current' : '') + '" data-cd="/">root</button>';
            var walk = '';
            parts.forEach(function (seg, idx) {
                walk += '/' + seg;
                crumbsHtml += '<span>/</span><button type="button" class="cn-fm-crumb' + (idx === parts.length - 1 ? ' current' : '') + '" data-cd="' + esc(walk) + '">' + esc(seg) + '</button>';
            });

            var fileSvg = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>';
            var kebabSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>';

            var rowsHtml = filtered.length ? filtered.map(function (a) {
                var isArch = /\.(tar\.gz|tgz|zip|gz)$/i.test(a.name || '');
                return '<div class="cn-fm-row" data-fname="' + esc(a.name) + '" data-isf="' + (a.is_file ? '1' : '0') + '">' +
                    checkBoxHtml('cn-fm-chk', !!fmState.selected[a.name], 'data-fname="' + esc(a.name) + '"') +
                    '<div class="cn-fm-row-left" data-open-row="' + esc(a.name) + '">' +
                        '<span class="cn-fm-row-ico">' + (a.is_file ? fileSvg : ICONS.files) + '</span>' +
                        '<span class="cn-fm-row-name">' + esc(a.name) + '</span>' +
                    '</div>' +
                    '<span class="cn-fm-row-meta">' + (a.is_file ? fmtBytes(a.size || 0) : 'Folder') + '</span>' +
                    '<div class="cn-fm-kebab-wrap">' +
                        '<button type="button" class="cn-fm-kebab-btn" data-kebab="' + esc(a.name) + '">' + kebabSvg + '</button>' +
                        '<div class="cn-fm-menu">' +
                            (isTextEditable(a) ? '<button type="button" class="cn-fm-menu-item" data-act="edit">Edit Content</button>' : '') +
                            '<button type="button" class="cn-fm-menu-item" data-act="rename">Rename</button>' +
                            '<button type="button" class="cn-fm-menu-item" data-act="move">Move</button>' +
                            '<button type="button" class="cn-fm-menu-item" data-act="chmod">Permissions</button>' +
                            (a.is_file ? '<button type="button" class="cn-fm-menu-item" data-act="download">Download</button>' : '') +
                            '<button type="button" class="cn-fm-menu-item" data-act="' + (isArch ? 'unarchive' : 'archive') + '">' + (isArch ? 'Unarchive' : 'Archive') + '</button>' +
                            '<button type="button" class="cn-fm-menu-item danger" data-act="delete">Delete</button>' +
                        '</div>' +
                    '</div>' +
                '</div>';
            }).join('') : '<div class="cn-sub-card"><div class="cn-mc-sub">This directory is empty.</div></div>';

            slot.innerHTML =
                '<div class="cn-fm-head">' +
                    '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
                        (fmState.dir !== '/' ? '<button type="button" class="cn-btn" id="cn-fm-up" style="padding:5px 9px;">&larr;</button>' : '') +
                        '<div class="cn-fm-crumbs">' + crumbsHtml + '</div>' +
                    '</div>' +
                    '<div class="cn-fm-actions">' +
                        (selNames.length ? '<button type="button" class="cn-btn" id="cn-fm-bulk-mv">Move (' + selNames.length + ')</button>' +
                            '<button type="button" class="cn-btn" id="cn-fm-bulk-arch">Archive</button>' : '') +
                        '<button type="button" class="cn-btn' + (selNames.length ? ' danger' : '') + '" id="cn-fm-trash"' + (selNames.length ? '' : ' disabled style="opacity:0.45;"') + '>Trash' + (selNames.length ? ' (' + selNames.length + ')' : '') + '</button>' +
                        '<button type="button" class="cn-btn" id="cn-fm-mkdir">New Folder</button>' +
                        '<button type="button" class="cn-btn" id="cn-fm-mkfile">New File</button>' +
                        '<button type="button" class="cn-btn light" id="cn-fm-upload">Upload</button>' +
                        '<input type="file" id="cn-fm-uinput" multiple style="display:none;" />' +
                    '</div>' +
                '</div>' +
                '<div class="cn-fm-search-bar">' +
                    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
                    '<input type="text" class="cn-fm-search-inp" id="cn-fm-search" value="' + esc(fmState.search) + '" placeholder="Search files..." />' +
                '</div>' +
                '<div class="cn-fm-list-head">' +
                    checkBoxHtml('cn-fm-chkall', filtered.length > 0 && filtered.every(function (x) { return !!fmState.selected[x.name]; })) +
                    '<span>NAME &darr;</span>' +
                '</div>' +
                '<div class="cn-fm-rows">' + rowsHtml + '</div>';

            if (slot.querySelector('#cn-fm-up')) slot.querySelector('#cn-fm-up').onclick = function () { changeDir(parentDir); };
            slot.querySelectorAll('[data-cd]').forEach(function (b) { b.onclick = function () { changeDir(b.getAttribute('data-cd')); }; });
            slot.querySelector('#cn-fm-search').oninput = function (e) { fmState.search = e.target.value; renderFileList(); };

            slot.querySelector('.cn-fm-chkall').onchange = function (e) {
                filtered.forEach(function (x) { fmState.selected[x.name] = e.target.checked; });
                renderFileList();
            };
            slot.querySelectorAll('.cn-fm-chk').forEach(function (c) {
                c.onclick = function (e) { e.stopPropagation(); };
                c.onchange = function (e) { fmState.selected[c.getAttribute('data-fname')] = e.target.checked; renderFileList(); };
            });

            slot.querySelectorAll('[data-open-row]').forEach(function (rowLeft) {
                rowLeft.onclick = function () {
                    var nm = rowLeft.getAttribute('data-open-row');
                    var item = fmState.items.find(function (x) { return x.name === nm; });
                    if (!item) return;
                    if (!item.is_file) changeDir(joinPath(fmState.dir, nm));
                    else if (isTextEditable(item)) openEditor(joinPath(fmState.dir, nm));
                    else toast('Binary file — use the menu to download.', 'info');
                };
            });

            slot.querySelectorAll('[data-kebab]').forEach(function (kb) {
                kb.onclick = function (e) {
                    e.stopPropagation();
                    var menu = kb.nextElementSibling;
                    var wasOpen = menu.classList.contains('open');
                    document.querySelectorAll('.cn-fm-menu.open').forEach(function (m) { m.classList.remove('open'); });
                    if (!wasOpen) menu.classList.add('open');
                };
            });

            slot.querySelectorAll('.cn-fm-menu-item').forEach(function (mi) {
                mi.onclick = function (e) {
                    e.stopPropagation();
                    document.querySelectorAll('.cn-fm-menu.open').forEach(function (m) { m.classList.remove('open'); });
                    var row = mi.closest('.cn-fm-row');
                    var fname = row.getAttribute('data-fname');
                    var act = mi.getAttribute('data-act');
                    var fItem = fmState.items.find(function (x) { return x.name === fname; });

                    if (act === 'edit') openEditor(joinPath(fmState.dir, fname));
                    else if (act === 'move') openVisualMoveModal([fname]);
                    else if (act === 'rename') {
                        openModal('Rename ' + fname,
                            '<input id="cn-fm-ren" class="cn-field-input" value="' + esc(fname) + '" />' +
                            '<button type="button" class="cn-btn light" id="cn-fm-rengo">Save Name</button>',
                            function (mb) {
                                mb.querySelector('#cn-fm-rengo').onclick = function () {
                                    var next = mb.querySelector('#cn-fm-ren').value.trim();
                                    if (!next || next === fname) return closeModal();
                                    api('/api/client/servers/' + srvId + '/files/rename', { method: 'PUT', body: JSON.stringify({ root: fmState.dir, files: [{ from: fname, to: next }] }) })
                                        .then(function () { closeModal(); toast('Renamed to ' + next, 'success'); loadFiles(); })
                                        .catch(function (err) { toast(err.message, 'error'); });
                                };
                            }
                        );
                    } else if (act === 'chmod') {
                        openModal('Permissions — ' + fname,
                            '<input id="cn-fm-mod" class="cn-field-input" value="' + esc((fItem && fItem.mode_bits) || '755') + '" placeholder="e.g. 755 or 644" />' +
                            '<button type="button" class="cn-btn light" id="cn-fm-modgo">Apply Mode</button>',
                            function (mb) {
                                mb.querySelector('#cn-fm-modgo').onclick = function () {
                                    api('/api/client/servers/' + srvId + '/files/chmod', { method: 'POST', body: JSON.stringify({ root: fmState.dir, files: [{ file: fname, mode: mb.querySelector('#cn-fm-mod').value.trim() }] }) })
                                        .then(function () { closeModal(); toast('Permissions updated.', 'success'); loadFiles(); })
                                        .catch(function (err) { toast(err.message, 'error'); });
                                };
                            }
                        );
                    } else if (act === 'download') {
                        api('/api/client/servers/' + srvId + '/files/download?file=' + encodeURIComponent(joinPath(fmState.dir, fname)))
                            .then(function (d) { if (d && d.attributes && d.attributes.url) window.location.href = d.attributes.url; })
                            .catch(function (err) { toast(err.message, 'error'); });
                    } else if (act === 'archive') {
                        api('/api/client/servers/' + srvId + '/files/compress', { method: 'POST', body: JSON.stringify({ root: fmState.dir, files: [fname] }) })
                            .then(function () { toast('Archive created.', 'success'); loadFiles(); })
                            .catch(function (err) { toast(err.message, 'error'); });
                    } else if (act === 'unarchive') {
                        api('/api/client/servers/' + srvId + '/files/decompress', { method: 'POST', body: JSON.stringify({ root: fmState.dir, file: fname }) })
                            .then(function () { toast('Archive extracted.', 'success'); loadFiles(); })
                            .catch(function (err) { toast(err.message, 'error'); });
                    } else if (act === 'delete') {
                        openConfirm('Delete File', 'Delete "' + fname + '" permanently?', 'Delete', function () {
                            api('/api/client/servers/' + srvId + '/files/delete', { method: 'POST', body: JSON.stringify({ root: fmState.dir, files: [fname] }) })
                                .then(function () { toast('Deleted ' + fname, 'success'); loadFiles(); })
                                .catch(function (err) { toast(err.message, 'error'); });
                        }, true);
                    }
                };
            });

            if (slot.querySelector('#cn-fm-bulk-mv')) slot.querySelector('#cn-fm-bulk-mv').onclick = function () { openVisualMoveModal(selNames); };
            if (slot.querySelector('#cn-fm-bulk-arch')) {
                slot.querySelector('#cn-fm-bulk-arch').onclick = function () {
                    api('/api/client/servers/' + srvId + '/files/compress', { method: 'POST', body: JSON.stringify({ root: fmState.dir, files: selNames }) })
                        .then(function () { fmState.selected = {}; toast('Compressed selected items.', 'success'); loadFiles(); })
                        .catch(function (e) { toast(e.message, 'error'); });
                };
            }
            if (slot.querySelector('#cn-fm-trash') && selNames.length) {
                slot.querySelector('#cn-fm-trash').onclick = function () {
                    openConfirm('Delete Selected', 'Permanently delete ' + selNames.length + ' selected item(s)?', 'Delete All', function () {
                        api('/api/client/servers/' + srvId + '/files/delete', { method: 'POST', body: JSON.stringify({ root: fmState.dir, files: selNames }) })
                            .then(function () { fmState.selected = {}; toast('Deleted selected files.', 'success'); loadFiles(); })
                            .catch(function (e) { toast(e.message, 'error'); });
                    }, true);
                };
            }
            slot.querySelector('#cn-fm-mkdir').onclick = function () {
                openModal('New Directory',
                    '<input id="cn-fm-dirn" class="cn-field-input" placeholder="Folder name (e.g. configs)" />' +
                    '<button type="button" class="cn-btn light" id="cn-fm-dirgo">Create Folder</button>',
                    function (mb) {
                        mb.querySelector('#cn-fm-dirgo').onclick = function () {
                            var nm = mb.querySelector('#cn-fm-dirn').value.trim();
                            if (!nm) return;
                            api('/api/client/servers/' + srvId + '/files/create-folder', { method: 'POST', body: JSON.stringify({ root: fmState.dir, name: nm }) })
                                .then(function () { closeModal(); toast('Folder created.', 'success'); loadFiles(); })
                                .catch(function (e) { toast(e.message, 'error'); });
                        };
                    }
                );
            };
            slot.querySelector('#cn-fm-mkfile').onclick = function () {
                openModal('New File',
                    '<input id="cn-fm-fn" class="cn-field-input" placeholder="Filename (e.g. config.yml)" />' +
                    '<button type="button" class="cn-btn light" id="cn-fm-fngo">Create &amp; Open Editor</button>',
                    function (mb) {
                        mb.querySelector('#cn-fm-fngo').onclick = function () {
                            var nm = mb.querySelector('#cn-fm-fn').value.trim();
                            if (!nm) return;
                            var fp = joinPath(fmState.dir, nm);
                            fetch('/api/client/servers/' + srvId + '/files/write?file=' + encodeURIComponent(fp), {
                                method: 'POST', credentials: 'same-origin',
                                headers: { 'Content-Type': 'text/plain', 'X-CSRF-TOKEN': csrfToken }, body: ''
                            }).then(function () { closeModal(); openEditor(fp); }).catch(function (e) { toast(e.message, 'error'); });
                        };
                    }
                );
            };
            var uBtn = slot.querySelector('#cn-fm-upload');
            var uInp = slot.querySelector('#cn-fm-uinput');
            function uploadFileList(files) {
                if (!files || !files.length) return;
                uBtn.disabled = true; uBtn.textContent = 'Uploading (' + files.length + ')...';
                api('/api/client/servers/' + srvId + '/files/upload').then(function (r) {
                    var upUrl = r && r.attributes && r.attributes.url;
                    if (!upUrl) throw new Error('Failed to get Wings upload URL.');
                    var targetUrl = upUrl + (upUrl.indexOf('?') !== -1 ? '&' : '?') + 'directory=' + encodeURIComponent(fmState.dir);
                    var fd = new FormData();
                    for (var i = 0; i < files.length; i++) fd.append('files', files[i]);
                    return fetch(targetUrl, { method: 'POST', body: fd });
                }).then(function (res) {
                    if (!res.ok) throw new Error('Upload failed (HTTP ' + res.status + ')');
                    toast('Uploaded ' + files.length + ' file(s)!', 'success');
                    loadFiles();
                }).catch(function (e) { toast(e.message, 'error'); })
                  .finally(function () { uBtn.disabled = false; uBtn.textContent = 'Upload'; uInp.value = ''; });
            }
            uBtn.onclick = function () { uInp.click(); };
            uInp.onchange = function () { uploadFileList(uInp.files); };

            var rowsBox = slot.querySelector('.cn-fm-rows');
            if (rowsBox) {
                rowsBox.ondragover = function (ev) {
                    ev.preventDefault();
                    rowsBox.classList.add('cn-fm-drop-active');
                };
                rowsBox.ondragleave = function (ev) {
                    if (!rowsBox.contains(ev.relatedTarget)) rowsBox.classList.remove('cn-fm-drop-active');
                };
                rowsBox.ondrop = function (ev) {
                    ev.preventDefault();
                    rowsBox.classList.remove('cn-fm-drop-active');
                    if (ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files.length) {
                        uploadFileList(ev.dataTransfer.files);
                    }
                };
            }
        }

        function changeDir(nextDir) {
            fmState.dir = nextDir || '/';
            fmState.selected = {};
            fmState.search = '';
            try { history.replaceState(null, '', window.location.pathname + '#' + fmState.dir); } catch (e) {}
            loadFiles();
        }

        function loadFiles() {
            if (fmState.editFile) return openEditor(fmState.editFile);
            api('/api/client/servers/' + srvId + '/files/list?directory=' + encodeURIComponent(fmState.dir)).then(function (r) {
                var list = ((r && r.data) || []).map(function (x) { return x.attributes || {}; });
                list.sort(function (a, b) {
                    if (a.is_file !== b.is_file) return a.is_file ? 1 : -1;
                    return String(a.name || '').localeCompare(String(b.name || ''));
                });
                fmState.items = list;
                renderFileList();
            }).catch(function (err) {
                slot.innerHTML = '<div class="cn-sub-card"><div class="cn-mc-sub">' + esc(err.message) + '</div></div>';
            });
        }
        loadFiles();
    }

    function renderNativeStartup(srvId, slot) {
        api('/api/client/servers/' + srvId + '/startup').then(function (r) {
            var vars = (r && r.data) || [];
            var meta = (r && r.meta) || {};
            var cmd = meta.startup_command || (currentServerMeta && currentServerMeta.invocation) || '';
            var images = meta.docker_images || {};
            var currentImg = (currentServerMeta && currentServerMeta.dockerImage) || '';
            var imgOpts = Object.keys(images).map(function (label) { return { value: images[label], label: label }; });

            var varCards = vars.map(function (item) {
                var v = item.attributes || {};
                var val = v.server_value != null ? v.server_value : (v.default_value || '');
                return '<div class="cn-sub-card">' +
                    '<div class="cn-sub-card-head"><span class="cn-sub-card-title">' + esc(v.name || v.env_variable) + '</span>' +
                    '<span class="cn-badge">' + esc(v.env_variable) + '</span></div>' +
                    '<div class="cn-copy-field-row">' +
                        '<input class="cn-field-input cn-var-inp" data-vkey="' + esc(v.env_variable) + '" value="' + esc(val) + '"' + (v.is_editable === false ? ' disabled' : '') + ' />' +
                        (v.is_editable !== false ? '<button type="button" class="cn-btn light cn-var-save" data-vkey="' + esc(v.env_variable) + '">Save</button>' : '') +
                    '</div>' +
                    '<div class="cn-sub-card-sub">' + esc(v.description || 'Environment variable') + ' &bull; Rules: <code>' + esc(v.rules || 'string') + '</code></div>' +
                '</div>';
            }).join('');

            slot.innerHTML =
                '<div class="cn-sub-card">' +
                    '<div class="cn-sub-card-head"><span class="cn-sub-card-title">Startup Command</span>' +
                    '<button type="button" class="cn-copy-mini-btn" data-copy-txt="' + esc(cmd) + '">Copy</button></div>' +
                    '<div class="cn-code-block">' + esc(cmd || 'No startup command returned.') + '</div>' +
                    '<div class="cn-sub-card-sub">This command is dynamically constructed from your server configuration and variables below.</div>' +
                '</div>' +
                (imgOpts.length ? '<div class="cn-sub-card">' +
                    '<div class="cn-sub-card-head"><span class="cn-sub-card-title">Docker Image</span></div>' +
                    buildCustomSelectHtml('cn-st-docker', imgOpts, currentImg) +
                    '<div class="cn-sub-card-sub">Select the Docker image environment to execute this server container in.</div>' +
                '</div>' : '') +
                '<div class="cn-section-head-row"><span class="cn-sub-card-title">Server Variables</span><span class="cn-mc-sub">' + vars.length + ' variables</span></div>' +
                '<div class="cn-var-grid">' + (varCards || '<div class="cn-sub-card"><div class="cn-mc-sub">No editable variables defined for this egg.</div></div>') + '</div>';

            bindCopyMini(slot);
            bindCustomSelects(slot, function (sid, val) {
                if (sid === 'cn-st-docker') {
                    api('/api/client/servers/' + srvId + '/settings/docker-image', { method: 'PUT', body: JSON.stringify({ docker_image: val }) })
                        .then(function () { if (currentServerMeta) currentServerMeta.dockerImage = val; toast('Docker image updated.', 'success'); renderNativeStartup(srvId, slot); })
                        .catch(function (e) { toast(e.message, 'error'); });
                }
            });
            slot.querySelectorAll('.cn-var-save').forEach(function (btn) {
                btn.onclick = function () {
                    var k = btn.getAttribute('data-vkey');
                    var inp = slot.querySelector('.cn-var-inp[data-vkey="' + k + '"]');
                    btn.disabled = true; btn.textContent = 'Saving...';
                    api('/api/client/servers/' + srvId + '/startup/variable', { method: 'PUT', body: JSON.stringify({ key: k, value: inp.value }) })
                        .then(function () { toast(k + ' saved.', 'success'); renderNativeStartup(srvId, slot); })
                        .catch(function (e) { btn.disabled = false; btn.textContent = 'Save'; toast(e.message, 'error'); });
                };
            });
        }).catch(function (err) { slot.innerHTML = '<div class="cn-sub-card"><div class="cn-mc-sub">' + esc(err.message) + '</div></div>'; });
    }

    function renderNativeSettings(srvId, slot) {
        var m = currentServerMeta || {};
        var sftp = m.sftp || {};
        var aliasMap = (cfg && cfg.sftp_aliases) || {};
        var nodeKey = String(m.node || '').trim();
        var sftpAlias = aliasMap[nodeKey] || aliasMap[nodeKey.toLowerCase()] || aliasMap[sftp.ip] || null;
        var effIp = (sftpAlias && sftpAlias.host) ? String(sftpAlias.host).trim() : sftp.ip;
        var effPort = (sftpAlias && sftpAlias.port) ? String(sftpAlias.port).trim() : (sftp.port || 2022);
        var sftpHost = effIp ? ('sftp://' + effIp + ':' + effPort) : 'Unavailable';
        var sftpUser = (user ? user.username : 'user') + '.' + srvId;

        slot.innerHTML =
            '<div class="cn-grid-2">' +
                '<div class="cn-sub-card">' +
                    '<div class="cn-sub-card-head"><span class="cn-sub-card-title">SFTP Details</span>' +
                    '<a class="cn-btn light" href="' + esc(sftpHost !== 'Unavailable' ? ('sftp://' + encodeURIComponent(sftpUser) + '@' + effIp + ':' + effPort) : '#') + '">Launch SFTP</a></div>' +
                    '<div><label class="cn-field-lbl">Server Address</label><div class="cn-copy-field-row"><input class="cn-field-input" readonly value="' + esc(sftpHost) + '" /><button type="button" class="cn-copy-mini-btn" data-copy-txt="' + esc(sftpHost) + '">Copy</button></div></div>' +
                    '<div><label class="cn-field-lbl">Username</label><div class="cn-copy-field-row"><input class="cn-field-input" readonly value="' + esc(sftpUser) + '" /><button type="button" class="cn-copy-mini-btn" data-copy-txt="' + esc(sftpUser) + '">Copy</button></div></div>' +
                    '<div class="cn-sub-card-sub">Your SFTP password is the same password you use to access this panel.</div>' +
                '</div>' +
                '<div class="cn-sub-card">' +
                    '<div class="cn-sub-card-head"><span class="cn-sub-card-title">Rename &amp; Description</span></div>' +
                    '<div><label class="cn-field-lbl">Server Name</label><input class="cn-field-input" id="cn-set-name" value="' + esc(m.name || '') + '" /></div>' +
                    '<div><label class="cn-field-lbl">Description</label><textarea class="cn-field-textarea" id="cn-set-desc" rows="2">' + esc(m.description || '') + '</textarea></div>' +
                    '<div><button type="button" class="cn-btn light" id="cn-set-save">Save Server Details</button></div>' +
                '</div>' +
            '</div>' +
            '<div class="cn-grid-2">' +
                '<div class="cn-sub-card">' +
                    '<div class="cn-sub-card-head"><span class="cn-sub-card-title">Debug Information</span><span class="cn-badge cyan">' + esc(m.node || 'Node') + '</span></div>' +
                    '<div><label class="cn-field-lbl">Server UUID</label><div class="cn-copy-field-row"><input class="cn-field-input" readonly value="' + esc(m.uuid || srvId) + '" /><button type="button" class="cn-copy-mini-btn" data-copy-txt="' + esc(m.uuid || srvId) + '">Copy</button></div></div>' +
                '</div>' +
                '<div class="cn-sub-card">' +
                    '<div class="cn-sub-card-head"><span class="cn-sub-card-title">Reinstall Server</span></div>' +
                    '<div class="cn-sub-card-sub">Runs the egg install script again. Existing files may be modified or overwritten.</div>' +
                    '<div><button type="button" class="cn-btn danger" id="cn-set-reinstall">Reinstall Server</button></div>' +
                '</div>' +
            '</div>' +
            (currentIsMinecraft ? buildMcIconCardHtml() : '');

        if (currentIsMinecraft) bindMcIconCard(srvId, slot, function () { renderNativeSettings(srvId, slot); });
        bindCopyMini(slot);
        slot.querySelector('#cn-set-save').onclick = function () {
            var btn = slot.querySelector('#cn-set-save');
            var nm = slot.querySelector('#cn-set-name').value.trim();
            var ds = slot.querySelector('#cn-set-desc').value.trim();
            if (!nm) return;
            btn.disabled = true; btn.textContent = 'Saving...';
            api('/api/client/servers/' + srvId + '/settings/rename', { method: 'POST', body: JSON.stringify({ name: nm, description: ds }) })
                .then(function () {
                    if (currentServerMeta) { currentServerMeta.name = nm; currentServerMeta.description = ds; }
                    updateServerHeroAndTelemetry();
                    toast('Server details saved.', 'success');
                    btn.textContent = 'Saved!'; setTimeout(function () { btn.disabled = false; btn.textContent = 'Save Server Details'; }, 1400);
                })
                .catch(function (e) { btn.disabled = false; btn.textContent = 'Save Server Details'; toast(e.message, 'error'); });
        };
        slot.querySelector('#cn-set-reinstall').onclick = function () {
            openConfirm('Reinstall Server', 'Reinstall this server now? Existing files may be overwritten.', 'Reinstall Server', function () {
                api('/api/client/servers/' + srvId + '/settings/reinstall', { method: 'POST', body: '{}' })
                    .then(function () { toast('Server reinstallation started.', 'info'); })
                    .catch(function (e) { toast(e.message, 'error'); });
            }, true);
        };
    }

    function renderNativeBackups(srvId, slot) {
        api('/api/client/servers/' + srvId + '/backups').then(function (r) {
            var list = (r && r.data) || [];
            var limit = (r && r.meta && r.meta.backup_count != null) ? Number(r.meta.backup_count) : Number((currentServerMeta && currentServerMeta.limits && currentServerMeta.limits.backups) || 0);
            var totalBytes = list.reduce(function (acc, it) { return acc + Number((it.attributes && it.attributes.bytes) || 0); }, 0);
            var pct = limit > 0 ? Math.min(100, Math.round((list.length / limit) * 100)) : 0;

            var cards = list.map(function (item) {
                var b = item.attributes || {};
                var dt = b.created_at ? new Date(b.created_at).toLocaleString() : 'Unknown';
                var stBadge = b.is_successful === false
                    ? '<span class="cn-badge red">Failed</span>'
                    : (b.completed_at ? '<span class="cn-badge green">Completed</span>' : '<span class="cn-badge amber">In Progress</span>');
                return '<div class="cn-sub-card">' +
                    '<div class="cn-sub-card-head">' +
                        '<div style="display:flex;align-items:center;gap:10px;min-width:0;">' +
                            '<div class="cn-ver-ico">' + ICONS.backups + '</div>' +
                            '<div style="min-width:0;"><div class="cn-sub-card-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(b.name || b.uuid) + '</div>' +
                            '<div class="cn-mc-sub">' + esc(String(b.uuid || '').slice(0, 8)) + ' &bull; ' + esc(dt) + '</div></div>' +
                        '</div>' +
                        '<div style="display:flex;gap:5px;flex-wrap:wrap;">' +
                            (b.is_locked ? '<span class="cn-badge amber">Locked</span>' : '') + stBadge +
                        '</div>' +
                    '</div>' +
                    '<div class="cn-kv-grid">' +
                        '<div class="cn-kv-item"><span class="cn-kv-k">Archive Size</span><span class="cn-kv-v">' + esc(fmtBytes(b.bytes || 0)) + '</span></div>' +
                        '<div class="cn-kv-item"><span class="cn-kv-k">Checksum</span><span class="cn-kv-v">' + esc(b.checksum ? String(b.checksum).slice(0, 16) : 'Pending') + '</span></div>' +
                    '</div>' +
                    '<div class="cn-mc-foot">' +
                        '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
                            '<button type="button" class="cn-btn light" data-bkdl="' + esc(b.uuid) + '">Download</button>' +
                            '<button type="button" class="cn-btn" data-bkrest="' + esc(b.uuid) + '">Restore</button>' +
                            '<button type="button" class="cn-btn" data-bklk="' + esc(b.uuid) + '">' + (b.is_locked ? 'Unlock' : 'Lock') + '</button>' +
                        '</div>' +
                        (!b.is_locked ? '<button type="button" class="cn-btn danger" data-bkdel="' + esc(b.uuid) + '">Delete</button>' : '') +
                    '</div></div>';
            }).join('');

            slot.innerHTML =
                '<div class="cn-sub-summary">' +
                    '<div><div class="cn-sub-card-title">Backups</div>' +
                    '<div class="cn-mc-sub">' + list.length + (limit ? ' / ' + limit + ' slots used' : ' snapshot(s)') + ' &bull; Total: ' + esc(fmtBytes(totalBytes)) + '</div></div>' +
                    (limit > 0 ? '<div class="cn-prog-wrap"><div class="cn-prog-meta"><span>Storage Slots</span><span>' + list.length + ' / ' + limit + '</span></div><div class="cn-prog-bar"><div class="cn-prog-fill" style="width:' + pct + '%;"></div></div></div>' : '') +
                    '<button type="button" class="cn-btn light" id="cn-bk-new">+ Create Backup</button>' +
                '</div>' +
                '<div class="cn-mc-card-grid">' + (cards || '<div class="cn-sub-card"><div class="cn-mc-sub">No backups created yet. Click "+ Create Backup" to snapshot server files.</div></div>') + '</div>';

            slot.querySelector('#cn-bk-new').onclick = function () {
                openModal('Create Backup',
                    '<input id="cn-bk-name" class="cn-field-input" placeholder="Backup name (optional)" />' +
                    '<textarea id="cn-bk-ign" class="cn-field-textarea" rows="3" placeholder="Ignored files/folders (one per line, optional)"></textarea>' +
                    toggleSwitchHtml('cn-bk-lock', 'Lock backup against deletion', false) +
                    '<button type="button" class="cn-btn light" id="cn-bk-go">Start Backup</button>',
                    function (mb) {
                        mb.querySelector('#cn-bk-go').onclick = function () {
                            api('/api/client/servers/' + srvId + '/backups', {
                                method: 'POST',
                                body: JSON.stringify({
                                    name: mb.querySelector('#cn-bk-name').value.trim() || undefined,
                                    ignored: mb.querySelector('#cn-bk-ign').value.trim() || undefined,
                                    is_locked: mb.querySelector('#cn-bk-lock').checked
                                })
                            }).then(function () { closeModal(); toast('Backup creation started.', 'success'); renderNativeBackups(srvId, slot); })
                              .catch(function (e) { toast(e.message, 'error'); });
                        };
                    }
                );
            };
            slot.querySelectorAll('[data-bkdl]').forEach(function (b) {
                b.onclick = function () {
                    api('/api/client/servers/' + srvId + '/backups/' + b.getAttribute('data-bkdl') + '/download')
                        .then(function (d) { if (d && d.attributes && d.attributes.url) window.location.href = d.attributes.url; })
                        .catch(function (e) { toast(e.message, 'error'); });
                };
            });
            slot.querySelectorAll('[data-bkrest]').forEach(function (b) {
                b.onclick = function () {
                    var uid = b.getAttribute('data-bkrest');
                    openConfirm('Restore Backup', 'Restore this backup now? Conflicting files may be overwritten.', 'Restore Backup', function () {
                        api('/api/client/servers/' + srvId + '/backups/' + uid + '/restore', { method: 'POST', body: JSON.stringify({ truncate: false }) })
                            .then(function () { toast('Backup restore queued.', 'success'); })
                            .catch(function (e) { toast(e.message, 'error'); });
                    }, false);
                };
            });
            slot.querySelectorAll('[data-bklk]').forEach(function (b) {
                b.onclick = function () {
                    api('/api/client/servers/' + srvId + '/backups/' + b.getAttribute('data-bklk') + '/lock', { method: 'POST', body: '{}' })
                        .then(function () { toast('Backup lock updated.', 'success'); renderNativeBackups(srvId, slot); })
                        .catch(function (e) { toast(e.message, 'error'); });
                };
            });
            slot.querySelectorAll('[data-bkdel]').forEach(function (b) {
                b.onclick = function () {
                    var uid = b.getAttribute('data-bkdel');
                    openConfirm('Delete Backup', 'Delete this backup permanently?', 'Delete Backup', function () {
                        api('/api/client/servers/' + srvId + '/backups/' + uid, { method: 'DELETE' })
                            .then(function () { toast('Backup deleted.', 'success'); renderNativeBackups(srvId, slot); })
                            .catch(function (e) { toast(e.message, 'error'); });
                    }, true);
                };
            });
        }).catch(function (err) { slot.innerHTML = '<div class="cn-sub-card"><div class="cn-mc-sub">' + esc(err.message) + '</div></div>'; });
    }

    function renderNativeNetwork(srvId, slot) {
        api('/api/client/servers/' + srvId + '/network/allocations').then(function (r) {
            var list = (r && r.data) || [];
            var allocLimit = Number((currentServerMeta && currentServerMeta.limits && currentServerMeta.limits.allocations) || 0);
            var pct = allocLimit > 0 ? Math.min(100, Math.round((list.length / allocLimit) * 100)) : 0;

            var cards = list.map(function (item) {
                var a = item.attributes || {};
                var hostOnly = a.ip_alias || a.ip || '';
                var addr = hostOnly + ':' + a.port;
                return '<div class="cn-sub-card">' +
                    '<div class="cn-sub-card-head">' +
                        '<div style="display:flex;align-items:center;gap:10px;min-width:0;">' +
                            '<div class="cn-ver-ico">' + ICONS.network + '</div>' +
                            '<div style="min-width:0;"><div class="cn-sub-card-title" style="font-family:monospace;">' + esc(addr) + '</div>' +
                            '<div class="cn-mc-sub">' + (a.is_default ? 'Primary Game / Query Endpoint' : 'Secondary Port Allocation') + '</div></div>' +
                        '</div>' +
                        '<div style="display:flex;gap:5px;align-items:center;">' +
                            (a.is_default ? '<span class="cn-badge cyan">Primary</span>' : '<span class="cn-badge">Secondary</span>') +
                            '<button type="button" class="cn-copy-mini-btn" data-copy-txt="' + esc(addr) + '">Copy</button>' +
                        '</div>' +
                    '</div>' +
                    '<div class="cn-kv-grid">' +
                        '<div class="cn-kv-item"><span class="cn-kv-k">Host / Alias</span><span class="cn-kv-v">' + esc(hostOnly) + '</span></div>' +
                        '<div class="cn-kv-item"><span class="cn-kv-k">Port</span><span class="cn-kv-v">' + esc(String(a.port)) + '</span></div>' +
                    '</div>' +
                    '<div><label class="cn-field-lbl">Allocation Notes</label>' +
                        '<div class="cn-copy-field-row">' +
                            '<input class="cn-field-input cn-al-note" data-aid="' + a.id + '" placeholder="e.g. Geyser UDP, Dynmap, Voicechat..." value="' + esc(a.notes || '') + '" />' +
                            '<button type="button" class="cn-btn cn-al-savenote" data-aid="' + a.id + '">Save Note</button>' +
                        '</div>' +
                    '</div>' +
                    (!a.is_default ? '<div class="cn-mc-foot">' +
                        '<button type="button" class="cn-btn light" data-alprim="' + a.id + '">Make Primary</button>' +
                        '<button type="button" class="cn-btn danger" data-aldel="' + a.id + '">Delete</button>' +
                    '</div>' : '') +
                '</div>';
            }).join('');

            slot.innerHTML =
                '<div id="cn-net-subdom-slot"></div>' +
                '<div class="cn-sub-summary">' +
                    '<div><div class="cn-sub-card-title">Network Allocations</div>' +
                    '<div class="cn-mc-sub">' + list.length + (allocLimit ? ' / ' + allocLimit + ' port slots used' : ' assigned port(s)') + '</div></div>' +
                    (allocLimit > 0 ? '<div class="cn-prog-wrap"><div class="cn-prog-meta"><span>Port Quota</span><span>' + list.length + ' / ' + allocLimit + '</span></div><div class="cn-prog-bar"><div class="cn-prog-fill" style="width:' + pct + '%;"></div></div></div>' : '') +
                    '<button type="button" class="cn-btn light" id="cn-al-new">+ Create Allocation</button>' +
                '</div>' +
                '<div class="cn-mc-card-grid">' + (cards || '<div class="cn-sub-card"><div class="cn-mc-sub">No network allocations assigned.</div></div>') + '</div>';

            api('/api/client/servers/' + srvId + '/comet/subdomains').then(function (sd) {
                var hostBar = slot.querySelector('#cn-net-subdom-slot');
                if (!hostBar || !sd || !sd.enabled || sd.limit <= 0) return;
                var recs = sd.records || [];
                if (recs.length) {
                    var primary = recs[0];
                    var cAddr = primary.connect_address || primary.fqdn;
                    hostBar.innerHTML =
                        '<div class="cn-subdom-net-bar">' +
                            '<div style="display:flex;align-items:center;gap:10px;min-width:0;">' +
                                '<div class="cn-ver-ico">' + ICONS.subdomains + '</div>' +
                                '<div style="min-width:0;"><div style="font-size:13.5px;font-weight:700;color:#f8fafc;">Active Subdomain: <code style="color:#7dd3fc;">' + esc(cAddr) + '</code></div>' +
                                '<div class="cn-mc-sub">' + esc(primary.record_type || 'DNS') + ' &bull; ' + recs.length + ' / ' + sd.limit + ' subdomain slot(s) used</div></div>' +
                            '</div>' +
                            '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">' +
                                '<button type="button" class="cn-copy-mini-btn" data-copy-txt="' + esc(cAddr) + '">Copy Address</button>' +
                                '<button type="button" class="cn-btn" id="cn-net-go-subdom">Manage Subdomains &rarr;</button>' +
                            '</div>' +
                        '</div>';
                    bindCopyMini(hostBar);
                } else {
                    hostBar.innerHTML =
                        '<div class="cn-subdom-net-bar">' +
                            '<div style="display:flex;align-items:center;gap:10px;min-width:0;">' +
                                '<div class="cn-ver-ico">' + ICONS.subdomains + '</div>' +
                                '<div><div style="font-size:13.5px;font-weight:700;color:#f8fafc;">Custom Server Subdomain Available</div>' +
                                '<div class="cn-mc-sub">Create a custom address (' + esc(String(sd.limit)) + ' slot included)' + (sd.uses_srv ? ' &bull; Automatic Minecraft SRV (no port needed)' : '') + '</div></div>' +
                            '</div>' +
                            '<button type="button" class="cn-btn light" id="cn-net-go-subdom">Create Subdomain &rarr;</button>' +
                        '</div>';
                }
                var goBtn = hostBar.querySelector('#cn-net-go-subdom');
                if (goBtn) goBtn.onclick = function () { navigateSpa('/server/' + srvId + '/subdomains'); };
            }).catch(function () {});

            bindCopyMini(slot);

            slot.querySelector('#cn-al-new').onclick = function () {
                api('/api/client/servers/' + srvId + '/network/allocations', { method: 'POST', body: '{}' })
                    .then(function () { toast('New port allocated.', 'success'); renderNativeNetwork(srvId, slot); })
                    .catch(function (e) { toast(e.message, 'error'); });
            };
            slot.querySelectorAll('.cn-al-savenote').forEach(function (b) {
                b.onclick = function () {
                    var id = b.getAttribute('data-aid');
                    var note = slot.querySelector('.cn-al-note[data-aid="' + id + '"]').value;
                    api('/api/client/servers/' + srvId + '/network/allocations/' + id, { method: 'POST', body: JSON.stringify({ notes: note }) })
                        .then(function () { toast('Note saved.', 'success'); b.textContent = 'Saved'; setTimeout(function () { b.textContent = 'Save Note'; }, 1000); })
                        .catch(function (e) { toast(e.message, 'error'); });
                };
            });
            slot.querySelectorAll('[data-alprim]').forEach(function (b) {
                b.onclick = function () {
                    api('/api/client/servers/' + srvId + '/network/allocations/' + b.getAttribute('data-alprim') + '/primary', { method: 'POST', body: '{}' })
                        .then(function () { toast('Primary allocation updated.', 'success'); renderNativeNetwork(srvId, slot); })
                        .catch(function (e) { toast(e.message, 'error'); });
                };
            });
            slot.querySelectorAll('[data-aldel]').forEach(function (b) {
                b.onclick = function () {
                    var id = b.getAttribute('data-aldel');
                    openConfirm('Delete Allocation', 'Remove this port allocation from the server?', 'Delete Port', function () {
                        api('/api/client/servers/' + srvId + '/network/allocations/' + id, { method: 'DELETE' })
                            .then(function () { toast('Allocation removed.', 'success'); renderNativeNetwork(srvId, slot); })
                            .catch(function (e) { toast(e.message, 'error'); });
                    }, true);
                };
            });
        }).catch(function (err) { slot.innerHTML = '<div class="cn-sub-card"><div class="cn-mc-sub">' + esc(err.message) + '</div></div>'; });
    }

    function renderNativeSubdomains(srvId, slot) {
        api('/api/client/servers/' + srvId + '/comet/subdomains').then(function (data) {
            var enabled = !!data.enabled;
            var configured = !!data.configured;
            var limit = Number(data.limit || 0);
            var records = data.records || [];
            var domains = data.domains || [];
            var allocs = data.allocations || [];
            var used = records.length;
            var pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;

            if (currentServerMeta && currentServerUuid === srvId) {
                currentServerMeta.primarySubdomain = data.primary_subdomain || null;
                updateServerHeroAndTelemetry();
            }

            var selDomain = domains[0] ? domains[0].domain : '';
            var defAlloc = allocs.find(function (a) { return a.is_default; }) || allocs[0];
            var selAllocId = defAlloc ? String(defAlloc.id) : '';
            var availTimer = null;

            var cardsHtml = records.map(function (rec) {
                var cAddr = rec.connect_address || rec.fqdn;
                var createdStr = rec.created_at ? new Date(rec.created_at * 1000).toLocaleDateString() : 'Active';
                return '<div class="cn-sub-card">' +
                    '<div class="cn-sub-card-head">' +
                        '<div style="display:flex;align-items:center;gap:10px;min-width:0;">' +
                            '<div class="cn-ver-ico">' + ICONS.subdomains + '</div>' +
                            '<div style="min-width:0;"><div class="cn-sub-card-title" style="font-family:monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(cAddr) + '</div>' +
                            '<div class="cn-mc-sub">' + (rec.record_type && rec.record_type.indexOf('SRV') !== -1 ? 'Direct Connect (SRV enabled &mdash; no port needed)' : 'Direct Hostname DNS Record') + '</div></div>' +
                        '</div>' +
                        '<div style="display:flex;gap:5px;align-items:center;flex-shrink:0;">' +
                            '<span class="cn-badge green">' + esc(rec.record_type || 'DNS') + '</span>' +
                            '<button type="button" class="cn-copy-mini-btn" data-copy-txt="' + esc(cAddr) + '">Copy</button>' +
                        '</div>' +
                    '</div>' +
                    '<div class="cn-kv-grid">' +
                        '<div class="cn-kv-item"><span class="cn-kv-k">Subdomain</span><span class="cn-kv-v">' + esc(rec.fqdn) + '</span></div>' +
                        '<div class="cn-kv-item"><span class="cn-kv-k">Target Endpoint</span><span class="cn-kv-v">' + esc(rec.target_host + ':' + rec.target_port) + '</span></div>' +
                        '<div class="cn-kv-item"><span class="cn-kv-k">DNS Record</span><span class="cn-kv-v">' + esc(rec.record_type || 'A') + '</span></div>' +
                        '<div class="cn-kv-item"><span class="cn-kv-k">Created</span><span class="cn-kv-v">' + esc(createdStr) + '</span></div>' +
                    '</div>' +
                    '<div class="cn-mc-foot">' +
                        '<button type="button" class="cn-btn" data-copy-txt="' + esc(cAddr) + '">Copy Address</button>' +
                        '<button type="button" class="cn-btn danger cn-subdom-del" data-sub-id="' + esc(rec.id) + '" data-sub-fqdn="' + esc(rec.fqdn) + '">Delete</button>' +
                    '</div>' +
                '</div>';
            }).join('');

            var creatorHtml = '';
            if (!enabled || limit <= 0) {
                creatorHtml = '<div class="cn-sub-card" style="margin-bottom:14px;"><div class="cn-mc-title">Subdomains Disabled</div><div class="cn-mc-sub">Subdomain limit is currently 0 for this server. Contact an administrator if you need custom subdomains enabled.</div></div>';
            } else if (!configured || !domains.length) {
                creatorHtml = '<div class="cn-sub-card" style="margin-bottom:14px;"><div class="cn-mc-title">Cloudflare Setup Pending</div><div class="cn-mc-sub">Administrator has not configured a Cloudflare API token &amp; root domain yet under Admin &rarr; Comet Theme &rarr; Subdomain Manager.</div></div>';
            } else if (used >= limit) {
                creatorHtml = '<div class="cn-sub-card" style="margin-bottom:14px;"><div class="cn-mc-title">Subdomain Limit Reached (' + used + ' / ' + limit + ')</div><div class="cn-mc-sub">Delete an existing subdomain below if you want to create a different one.</div></div>';
            } else {
                var domOpts = domains.map(function (d) { return { value: d.domain, label: '.' + d.domain + (d.srv_mode === 'auto' && data.uses_srv ? ' (SRV)' : '') }; });
                var allocOpts = allocs.map(function (a) { return { value: String(a.id), label: a.label + (a.is_default ? ' (Primary)' : '') }; });
                creatorHtml =
                    '<div class="cn-sub-card" style="margin-bottom:14px;">' +
                        '<div class="cn-sub-card-head">' +
                            '<div><div class="cn-sub-card-title">Create Subdomain</div>' +
                            '<div class="cn-mc-sub">' + (data.uses_srv ? 'Automatic DNS A + Minecraft SRV (no port required to connect)' : 'Automatic unproxied DNS record mapped to this server') + '</div></div>' +
                            '<span class="cn-badge cyan">' + esc(String(limit - used)) + ' Slot Left</span>' +
                        '</div>' +
                        '<div class="cn-subdom-grid">' +
                            '<div>' +
                                '<label class="cn-field-lbl" for="cn-subdom-label">Subdomain Prefix</label>' +
                                '<input type="text" id="cn-subdom-label" class="cn-field-input" style="font-family:ui-monospace,monospace;" maxlength="32" placeholder="play, smp, lobby..." autocomplete="off" />' +
                            '</div>' +
                            '<div>' +
                                '<label class="cn-field-lbl">Domain</label>' +
                                buildCustomSelectHtml('cn-subdom-dom', domOpts, selDomain, '') +
                            '</div>' +
                        '</div>' +
                        (allocOpts.length > 1
                            ? '<div><label class="cn-field-lbl">Target Port Allocation</label>' + buildCustomSelectHtml('cn-subdom-alloc', allocOpts, selAllocId, '') + '</div>'
                            : '') +
                        '<div class="cn-subdom-footer">' +
                            '<div class="cn-subdom-preview-wrap">' +
                                '<div class="cn-subdom-preview"><span style="width:6px;height:6px;border-radius:50%;background:#38bdf8;flex-shrink:0;"></span><span id="cn-subdom-prev-txt">yourname.' + esc(selDomain) + '</span></div>' +
                                '<span class="cn-subdom-avail wait" id="cn-subdom-avail">Type at least 2 characters</span>' +
                            '</div>' +
                            '<button type="button" class="cn-btn light" id="cn-subdom-create-btn">Create Subdomain</button>' +
                        '</div>' +
                    '</div>';
            }

            slot.innerHTML =
                '<div class="cn-sub-summary">' +
                    '<div><div class="cn-sub-card-title">Subdomains</div>' +
                    '<div class="cn-mc-sub">' + used + (limit ? ' / ' + limit + ' subdomain slot(s) used' : ' active subdomains') + '</div></div>' +
                    (limit > 0 ? '<div class="cn-prog-wrap"><div class="cn-prog-meta"><span>Subdomain Quota</span><span>' + used + ' / ' + limit + '</span></div><div class="cn-prog-bar"><div class="cn-prog-fill" style="width:' + pct + '%;"></div></div></div>' : '') +
                '</div>' +
                creatorHtml +
                (cardsHtml ? '<div class="cn-mc-card-grid">' + cardsHtml + '</div>' : '');

            bindCopyMini(slot);
            bindCustomSelects(slot, function (sid, val) {
                if (sid === 'cn-subdom-dom') { selDomain = val; syncPreviewAndCheck(); }
                if (sid === 'cn-subdom-alloc') { selAllocId = val; }
            });

            var lblInp = slot.querySelector('#cn-subdom-label');
            var prevTxt = slot.querySelector('#cn-subdom-prev-txt');
            var availEl = slot.querySelector('#cn-subdom-avail');
            var createBtn = slot.querySelector('#cn-subdom-create-btn');

            function syncPreviewAndCheck() {
                if (!lblInp || !prevTxt || !availEl) return;
                var raw = lblInp.value.toLowerCase().replace(/[^a-z0-9-]/g, '');
                if (lblInp.value !== raw) lblInp.value = raw;
                prevTxt.textContent = (raw || 'yourname') + '.' + selDomain;
                if (availTimer) clearTimeout(availTimer);
                if (raw.length < 2) {
                    availEl.className = 'cn-subdom-avail wait';
                    availEl.textContent = 'Enter at least 2 characters to check availability.';
                    return;
                }
                availEl.className = 'cn-subdom-avail wait';
                availEl.textContent = 'Checking ' + raw + '.' + selDomain + '...';
                availTimer = setTimeout(function () {
                    var targetFqdn = raw + '.' + selDomain;
                    api('/api/client/servers/' + srvId + '/comet/subdomains/check?label=' + encodeURIComponent(raw) + '&domain=' + encodeURIComponent(selDomain)).then(function (chk) {
                        if (!lblInp || (lblInp.value.toLowerCase() + '.' + selDomain) !== targetFqdn) return;
                        if (chk && chk.available) {
                            availEl.className = 'cn-subdom-avail ok';
                            availEl.textContent = targetFqdn + ' is available!';
                        } else {
                            availEl.className = 'cn-subdom-avail bad';
                            availEl.textContent = (chk && chk.reason) || 'Unavailable';
                        }
                    }).catch(function () {});
                }, 380);
            }

            if (lblInp) {
                lblInp.oninput = syncPreviewAndCheck;
                lblInp.onkeydown = function (e) { if (e.key === 'Enter' && createBtn) createBtn.click(); };
            }

            if (createBtn) {
                createBtn.onclick = function () {
                    var raw = lblInp ? lblInp.value.trim().toLowerCase() : '';
                    if (raw.length < 2) { toast('Enter at least 2 characters for subdomain prefix.', 'error'); return; }
                    createBtn.disabled = true;
                    createBtn.textContent = 'Creating DNS...';
                    api('/api/client/servers/' + srvId + '/comet/subdomains', {
                        method: 'POST',
                        body: JSON.stringify({
                            label: raw,
                            domain: selDomain,
                            allocation_id: selAllocId ? Number(selAllocId) : null
                        })
                    }).then(function (res) {
                        toast('Created ' + ((res && res.record && res.record.connect_address) || (raw + '.' + selDomain)) + '!', 'success');
                        if (currentServerMeta && currentServerUuid === srvId) {
                            currentServerMeta.primarySubdomain = (res && res.primary_subdomain) || null;
                            updateServerHeroAndTelemetry();
                        }
                        renderNativeSubdomains(srvId, slot);
                    }).catch(function (err) {
                        createBtn.disabled = false;
                        createBtn.textContent = 'Create Subdomain';
                        toast(err.message || 'Failed to create subdomain', 'error');
                    });
                };
            }

            slot.querySelectorAll('.cn-subdom-del').forEach(function (b) {
                b.onclick = function () {
                    var recId = b.getAttribute('data-sub-id');
                    var fqdn = b.getAttribute('data-sub-fqdn');
                    openConfirm('Delete Subdomain', 'Remove DNS records for ' + fqdn + ' from Cloudflare?', 'Delete Subdomain', function () {
                        api('/api/client/servers/' + srvId + '/comet/subdomains/' + encodeURIComponent(recId), { method: 'DELETE' }).then(function (res) {
                            toast('Subdomain ' + fqdn + ' deleted from Cloudflare.', 'success');
                            if (currentServerMeta && currentServerUuid === srvId) {
                                currentServerMeta.primarySubdomain = (res && res.primary_subdomain) || null;
                                updateServerHeroAndTelemetry();
                            }
                            renderNativeSubdomains(srvId, slot);
                        }).catch(function (err) { toast(err.message || 'Delete failed', 'error'); });
                    }, true);
                };
            });
        }).catch(function (err) { slot.innerHTML = '<div class="cn-sub-card"><div class="cn-mc-sub">' + esc(err.message) + '</div></div>'; });
    }

    function renderNativeDatabases(srvId, slot) {
        api('/api/client/servers/' + srvId + '/databases?include=password').then(function (r) {
            var list = (r && r.data) || [];
            var dbLimit = Number((currentServerMeta && currentServerMeta.limits && currentServerMeta.limits.databases) || 0);
            var pct = dbLimit > 0 ? Math.min(100, Math.round((list.length / dbLimit) * 100)) : 0;

            var cards = list.map(function (item, idx) {
                var db = item.attributes || {};
                var host = db.host ? (db.host.address + ':' + db.host.port) : 'Unavailable';
                var pw = (db.relationships && db.relationships.password && db.relationships.password.attributes && db.relationships.password.attributes.password) || '';
                var jdbcUrl = host !== 'Unavailable' ? ('mysql://' + (db.username || '') + ':' + pw + '@' + host + '/' + (db.name || '')) : '';
                var pwInpId = 'cn-db-pw-' + idx;
                return '<div class="cn-sub-card">' +
                    '<div class="cn-sub-card-head">' +
                        '<div style="display:flex;align-items:center;gap:10px;min-width:0;">' +
                            '<div class="cn-ver-ico">' + ICONS.databases + '</div>' +
                            '<div style="min-width:0;"><div class="cn-sub-card-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(db.name) + '</div>' +
                            '<div class="cn-mc-sub">MySQL / MariaDB Instance</div></div>' +
                        '</div>' +
                        '<span class="cn-badge cyan">' + esc(host) + '</span>' +
                    '</div>' +
                    '<div class="cn-kv-grid">' +
                        '<div class="cn-kv-item"><span class="cn-kv-k">Username</span><span class="cn-kv-v">' + esc(db.username || '') + '</span></div>' +
                        '<div class="cn-kv-item"><span class="cn-kv-k">Connections From</span><span class="cn-kv-v">' + esc(db.connections_from || '%') + '</span></div>' +
                    '</div>' +
                    '<div><label class="cn-field-lbl">Password</label>' +
                        '<div class="cn-copy-field-row">' +
                            '<div class="cn-pw-wrap" style="flex:1;"><input class="cn-field-input" id="' + pwInpId + '" type="password" readonly value="' + esc(pw || 'Click Rotate to generate') + '" /><button type="button" class="cn-pw-eye" data-target="' + pwInpId + '">' + EYE_OPEN_SVG + '</button></div>' +
                            '<button type="button" class="cn-copy-mini-btn" data-copy-txt="' + esc(pw) + '">Copy</button>' +
                        '</div>' +
                    '</div>' +
                    '<div class="cn-mc-foot">' +
                        '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
                            (jdbcUrl ? '<button type="button" class="cn-btn" data-copy-txt="' + esc(jdbcUrl) + '">Copy URI</button>' : '') +
                            '<button type="button" class="cn-btn" data-dbrot="' + esc(db.id) + '">Rotate Password</button>' +
                        '</div>' +
                        '<button type="button" class="cn-btn danger" data-dbdel="' + esc(db.id) + '">Delete</button>' +
                    '</div></div>';
            }).join('');

            slot.innerHTML =
                '<div class="cn-sub-summary">' +
                    '<div><div class="cn-sub-card-title">Databases</div>' +
                    '<div class="cn-mc-sub">' + list.length + (dbLimit ? ' / ' + dbLimit + ' databases created' : ' active database(s)') + '</div></div>' +
                    (dbLimit > 0 ? '<div class="cn-prog-wrap"><div class="cn-prog-meta"><span>Database Quota</span><span>' + list.length + ' / ' + dbLimit + '</span></div><div class="cn-prog-bar"><div class="cn-prog-fill" style="width:' + pct + '%;"></div></div></div>' : '') +
                    '<button type="button" class="cn-btn light" id="cn-db-new">+ New Database</button>' +
                '</div>' +
                '<div class="cn-mc-card-grid">' + (cards || '<div class="cn-sub-card"><div class="cn-mc-sub">No databases created yet. Click "+ New Database" to create one.</div></div>') + '</div>';

            bindPasswordEyes(slot);
            bindCopyMini(slot);
            slot.querySelector('#cn-db-new').onclick = function () {
                openModal('Create Database',
                    '<input id="cn-db-n" class="cn-field-input" placeholder="Database name" required />' +
                    '<input id="cn-db-r" class="cn-field-input" value="%" placeholder="Connections from (% = anywhere)" />' +
                    '<button type="button" class="cn-btn light" id="cn-db-go">Create Database</button>',
                    function (mb) {
                        mb.querySelector('#cn-db-go').onclick = function () {
                            api('/api/client/servers/' + srvId + '/databases', {
                                method: 'POST',
                                body: JSON.stringify({ database: mb.querySelector('#cn-db-n').value.trim(), remote: mb.querySelector('#cn-db-r').value.trim() || '%' })
                            }).then(function () { closeModal(); toast('Database created.', 'success'); renderNativeDatabases(srvId, slot); })
                              .catch(function (e) { toast(e.message, 'error'); });
                        };
                    }
                );
            };
            slot.querySelectorAll('[data-dbrot]').forEach(function (b) {
                b.onclick = function () {
                    api('/api/client/servers/' + srvId + '/databases/' + b.getAttribute('data-dbrot') + '/rotate-password', { method: 'POST', body: '{}' })
                        .then(function () { toast('Password rotated.', 'success'); renderNativeDatabases(srvId, slot); })
                        .catch(function (e) { toast(e.message, 'error'); });
                };
            });
            slot.querySelectorAll('[data-dbdel]').forEach(function (b) {
                b.onclick = function () {
                    var did = b.getAttribute('data-dbdel');
                    openConfirm('Delete Database', 'Delete this database and all its tables permanently?', 'Delete Database', function () {
                        api('/api/client/servers/' + srvId + '/databases/' + did, { method: 'DELETE' })
                            .then(function () { toast('Database deleted.', 'success'); renderNativeDatabases(srvId, slot); })
                            .catch(function (e) { toast(e.message, 'error'); });
                    }, true);
                };
            });
        }).catch(function (err) { slot.innerHTML = '<div class="cn-sub-card"><div class="cn-mc-sub">' + esc(err.message) + '</div></div>'; });
    }

    function describeCron(m, h, dm, mo, dw) {
        var str = [m, h, dm, mo, dw].join(' ');
        if (str === '* * * * *') return 'Every minute';
        if (/^\*\/\d+$/.test(m) && h === '*' && dm === '*' && mo === '*' && dw === '*') return 'Every ' + m.slice(2) + ' minutes';
        if (m === '0' && h === '*' && dm === '*' && mo === '*' && dw === '*') return 'Hourly (on the hour)';
        if (m === '0' && /^\*\/\d+$/.test(h) && dm === '*' && mo === '*' && dw === '*') return 'Every ' + h.slice(2) + ' hours';
        if (/^\d+$/.test(m) && /^\d+$/.test(h) && dm === '*' && mo === '*' && dw === '*') return 'Daily at ' + h.padStart(2, '0') + ':' + m.padStart(2, '0') + ' UTC';
        if (/^\d+$/.test(m) && /^\d+$/.test(h) && dm === '*' && mo === '*' && dw === '0') return 'Weekly (Sundays ' + h.padStart(2, '0') + ':' + m.padStart(2, '0') + ')';
        return 'Custom cron (' + str + ')';
    }

    function renderNativeSchedules(srvId, slot) {
        api('/api/client/servers/' + srvId + '/schedules').then(function (r) {
            var list = (r && r.data) || [];
            var activeCount = list.filter(function (x) { return x.attributes && x.attributes.is_active; }).length;

            function openScheduleEditorModal(existingSched) {
                var isEdit = !!existingSched;
                var cr = (existingSched && existingSched.cron) || {};
                var m0 = cr.minute || '0', h0 = cr.hour || '*/6', dm0 = cr.day_of_month || '*', mo0 = cr.month || '*', dw0 = cr.day_of_week || '*';
                openModal(isEdit ? ('Edit Schedule — ' + existingSched.name) : 'Create Schedule',
                    '<div><label class="cn-field-lbl">Schedule Name</label>' +
                    '<input id="cn-sc-name" class="cn-field-input" value="' + esc(isEdit ? existingSched.name : '') + '" placeholder="e.g. Auto Restart & Backup" required /></div>' +
                    '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
                        '<button type="button" class="cn-btn cn-sc-preset" style="padding:5px 9px;font-size:11.5px;" data-cron="*/5 * * * *">Every 5m</button>' +
                        '<button type="button" class="cn-btn cn-sc-preset" style="padding:5px 9px;font-size:11.5px;" data-cron="0 * * * *">Hourly</button>' +
                        '<button type="button" class="cn-btn cn-sc-preset" style="padding:5px 9px;font-size:11.5px;" data-cron="0 */6 * * *">Every 6h</button>' +
                        '<button type="button" class="cn-btn cn-sc-preset" style="padding:5px 9px;font-size:11.5px;" data-cron="0 0 * * *">Daily Midnight</button>' +
                        '<button type="button" class="cn-btn cn-sc-preset" style="padding:5px 9px;font-size:11.5px;" data-cron="0 0 * * 0">Weekly</button>' +
                    '</div>' +
                    '<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;">' +
                        '<div><label class="cn-field-lbl" style="font-size:10px;">Min</label><input id="cn-sc-m" class="cn-field-input cn-sc-cr" value="' + esc(m0) + '" /></div>' +
                        '<div><label class="cn-field-lbl" style="font-size:10px;">Hour</label><input id="cn-sc-h" class="cn-field-input cn-sc-cr" value="' + esc(h0) + '" /></div>' +
                        '<div><label class="cn-field-lbl" style="font-size:10px;">Day</label><input id="cn-sc-dm" class="cn-field-input cn-sc-cr" value="' + esc(dm0) + '" /></div>' +
                        '<div><label class="cn-field-lbl" style="font-size:10px;">Month</label><input id="cn-sc-mo" class="cn-field-input cn-sc-cr" value="' + esc(mo0) + '" /></div>' +
                        '<div><label class="cn-field-lbl" style="font-size:10px;">WkDay</label><input id="cn-sc-dw" class="cn-field-input cn-sc-cr" value="' + esc(dw0) + '" /></div>' +
                    '</div>' +
                    '<div class="cn-mv-dest-bar"><span id="cn-sc-human">' + esc(describeCron(m0, h0, dm0, mo0, dw0)) + '</span></div>' +
                    toggleSwitchHtml('cn-sc-onl', 'Only run when server is online', isEdit ? !!existingSched.only_when_online : true) +
                    toggleSwitchHtml('cn-sc-act', 'Schedule enabled', isEdit ? !!existingSched.is_active : true) +
                    '<button type="button" class="cn-btn light" id="cn-sc-go">' + (isEdit ? 'Save Changes' : 'Create Schedule') + '</button>',
                    function (mb) {
                        function syncHuman() {
                            var hEl = mb.querySelector('#cn-sc-human');
                            if (hEl) hEl.textContent = describeCron(
                                mb.querySelector('#cn-sc-m').value.trim() || '*',
                                mb.querySelector('#cn-sc-h').value.trim() || '*',
                                mb.querySelector('#cn-sc-dm').value.trim() || '*',
                                mb.querySelector('#cn-sc-mo').value.trim() || '*',
                                mb.querySelector('#cn-sc-dw').value.trim() || '*'
                            );
                        }
                        mb.querySelectorAll('.cn-sc-cr').forEach(function (inp) { inp.oninput = syncHuman; });
                        mb.querySelectorAll('.cn-sc-preset').forEach(function (pb) {
                            pb.onclick = function () {
                                var pts = pb.getAttribute('data-cron').split(' ');
                                mb.querySelector('#cn-sc-m').value = pts[0] || '*';
                                mb.querySelector('#cn-sc-h').value = pts[1] || '*';
                                mb.querySelector('#cn-sc-dm').value = pts[2] || '*';
                                mb.querySelector('#cn-sc-mo').value = pts[3] || '*';
                                mb.querySelector('#cn-sc-dw').value = pts[4] || '*';
                                syncHuman();
                            };
                        });
                        mb.querySelector('#cn-sc-go').onclick = function () {
                            var url = '/api/client/servers/' + srvId + '/schedules' + (isEdit ? ('/' + existingSched.id) : '');
                            api(url, {
                                method: 'POST',
                                body: JSON.stringify({
                                    name: mb.querySelector('#cn-sc-name').value.trim(),
                                    minute: mb.querySelector('#cn-sc-m').value.trim(),
                                    hour: mb.querySelector('#cn-sc-h').value.trim(),
                                    day_of_month: mb.querySelector('#cn-sc-dm').value.trim(),
                                    month: mb.querySelector('#cn-sc-mo').value.trim(),
                                    day_of_week: mb.querySelector('#cn-sc-dw').value.trim(),
                                    only_when_online: mb.querySelector('#cn-sc-onl').checked,
                                    is_active: mb.querySelector('#cn-sc-act').checked
                                })
                            }).then(function () { closeModal(); toast(isEdit ? 'Schedule updated.' : 'Schedule created.', 'success'); renderNativeSchedules(srvId, slot); })
                              .catch(function (e) { toast(e.message, 'error'); });
                        };
                    }
                );
            }

            var cards = list.map(function (item) {
                var s = item.attributes || {};
                var cr = s.cron || {};
                var m = cr.minute || '*', h = cr.hour || '*', dm = cr.day_of_month || '*', mo = cr.month || '*', dw = cr.day_of_week || '*';
                var tasks = (s.relationships && s.relationships.tasks && s.relationships.tasks.data) || [];
                var nextTxt = s.next_run_at ? new Date(s.next_run_at).toLocaleString() : 'Disabled';
                var lastTxt = s.last_run_at ? new Date(s.last_run_at).toLocaleString() : 'Never';
                var taskPreview = tasks.slice(0, 3).map(function (t, i) {
                    var ta = t.attributes || {};
                    return '<div class="cn-task-preview-item"><span><strong>' + (i + 1) + '. ' + esc(String(ta.action || '').toUpperCase()) + '</strong> ' + esc(ta.payload || '(auto)') + '</span>' +
                        '<span class="cn-badge">' + (ta.time_offset || 0) + 's</span></div>';
                }).join('');

                return '<div class="cn-sub-card">' +
                    '<div class="cn-sub-card-head">' +
                        '<div style="display:flex;align-items:center;gap:10px;min-width:0;">' +
                            '<div class="cn-ver-ico">' + ICONS.schedules + '</div>' +
                            '<div style="min-width:0;"><div class="cn-sub-card-title">' + esc(s.name) + '</div>' +
                            '<div class="cn-mc-sub">' + esc(describeCron(m, h, dm, mo, dw)) + '</div></div>' +
                        '</div>' +
                        '<div style="display:flex;gap:5px;flex-wrap:wrap;">' +
                            '<span class="cn-badge ' + (s.only_when_online ? 'cyan' : '') + '">' + (s.only_when_online ? 'Online Only' : 'Always') + '</span>' +
                            '<span class="cn-badge ' + (s.is_active ? 'green' : 'amber') + '">' + (s.is_active ? 'Active' : 'Paused') + '</span>' +
                        '</div>' +
                    '</div>' +
                    '<div class="cn-cron-badges">' +
                        '<span class="cn-cron-chip">' + esc(m + ' ' + h + ' ' + dm + ' ' + mo + ' ' + dw) + '</span>' +
                        '<span class="cn-mc-sub">Next: ' + esc(nextTxt) + ' &bull; Last: ' + esc(lastTxt) + '</span>' +
                    '</div>' +
                    (taskPreview ? '<div class="cn-task-preview-list">' + taskPreview + (tasks.length > 3 ? '<div class="cn-mc-sub">+' + (tasks.length - 3) + ' more task(s)</div>' : '') + '</div>' : '<div class="cn-mc-sub">No tasks queued in this schedule yet.</div>') +
                    '<div class="cn-mc-foot">' +
                        '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
                            '<button type="button" class="cn-btn light" data-scrun="' + s.id + '">Run Now</button>' +
                            '<button type="button" class="cn-btn" data-scedit="' + s.id + '">Edit</button>' +
                            '<button type="button" class="cn-btn" data-sctasks="' + s.id + '">Tasks (' + tasks.length + ')</button>' +
                        '</div>' +
                        '<button type="button" class="cn-btn danger" data-scdel="' + s.id + '">Delete</button>' +
                    '</div></div>';
            }).join('');

            slot.innerHTML =
                '<div class="cn-sub-summary">' +
                    '<div><div class="cn-sub-card-title">Schedules</div>' +
                    '<div class="cn-mc-sub">' + activeCount + ' active of ' + list.length + ' total automation schedules</div></div>' +
                    '<button type="button" class="cn-btn light" id="cn-sc-new">+ Create Schedule</button>' +
                '</div>' +
                '<div class="cn-mc-card-grid">' + (cards || '<div class="cn-sub-card"><div class="cn-mc-sub">No schedules created yet. Automate restarts, backups, and commands.</div></div>') + '</div>';

            slot.querySelector('#cn-sc-new').onclick = function () { openScheduleEditorModal(null); };
            slot.querySelectorAll('[data-scedit]').forEach(function (b) {
                b.onclick = function () {
                    var sid = b.getAttribute('data-scedit');
                    var obj = list.find(function (x) { return String(x.attributes.id) === String(sid); });
                    if (obj) openScheduleEditorModal(obj.attributes);
                };
            });
            slot.querySelectorAll('[data-scrun]').forEach(function (b) {
                b.onclick = function () {
                    api('/api/client/servers/' + srvId + '/schedules/' + b.getAttribute('data-scrun') + '/execute', { method: 'POST', body: '{}' })
                        .then(function () { toast('Schedule triggered!', 'success'); })
                        .catch(function (e) { toast(e.message, 'error'); });
                };
            });
            slot.querySelectorAll('[data-scdel]').forEach(function (b) {
                b.onclick = function () {
                    var sid = b.getAttribute('data-scdel');
                    openConfirm('Delete Schedule', 'Delete this schedule and its tasks permanently?', 'Delete Schedule', function () {
                        api('/api/client/servers/' + srvId + '/schedules/' + sid, { method: 'DELETE' })
                            .then(function () { toast('Schedule deleted.', 'success'); renderNativeSchedules(srvId, slot); })
                            .catch(function (e) { toast(e.message, 'error'); });
                    }, true);
                };
            });
            slot.querySelectorAll('[data-sctasks]').forEach(function (b) {
                b.onclick = function () {
                    var sid = b.getAttribute('data-sctasks');
                    var schedObj = list.find(function (x) { return String(x.attributes.id) === String(sid); });
                    var tList = (schedObj && schedObj.attributes.relationships && schedObj.attributes.relationships.tasks && schedObj.attributes.relationships.tasks.data) || [];
                    var tHtml = tList.map(function (t, idx) {
                        var ta = t.attributes || {};
                        return '<div class="cn-task-preview-item" style="padding:9px 11px;">' +
                            '<div><strong style="font-size:12.5px;">' + (idx + 1) + '. ' + esc(String(ta.action || '').toUpperCase()) + '</strong> ' +
                            '<span class="cn-mc-sub">' + esc(ta.payload || '(backup/auto)') + ' &bull; +' + (ta.time_offset || 0) + 's</span></div>' +
                            '<button type="button" class="cn-btn danger" style="padding:4px 9px;" data-tdel="' + ta.id + '">Remove</button></div>';
                    }).join('') || '<div class="cn-mc-sub">No tasks in this schedule yet.</div>';

                    openModal('Schedule Tasks — ' + ((schedObj && schedObj.attributes.name) || 'Tasks'),
                        '<div style="display:flex;flex-direction:column;gap:6px;max-height:190px;overflow-y:auto;">' + tHtml + '</div>' +
                        '<hr style="border-color:#1e222b;width:100%;margin:4px 0;" />' +
                        buildCustomSelectHtml('cn-tk-act', [
                            { value: 'command', label: 'Send Command' },
                            { value: 'power', label: 'Send Power Action' },
                            { value: 'backup', label: 'Create Backup' }
                        ], 'command') +
                        '<input id="cn-tk-pay" class="cn-field-input" placeholder="Command (e.g. say Restarting) or start/restart/stop" />' +
                        '<input id="cn-tk-off" class="cn-field-input" type="number" value="0" placeholder="Time offset (seconds)" />' +
                        toggleSwitchHtml('cn-tk-cof', 'Continue on failure', false) +
                        '<button type="button" class="cn-btn light" id="cn-tk-add">Add Task</button>',
                        function (mb) {
                            bindCustomSelects(mb);
                            mb.querySelectorAll('[data-tdel]').forEach(function (db) {
                                db.onclick = function () {
                                    api('/api/client/servers/' + srvId + '/schedules/' + sid + '/tasks/' + db.getAttribute('data-tdel'), { method: 'DELETE' })
                                        .then(function () { closeModal(); toast('Task removed.', 'success'); renderNativeSchedules(srvId, slot); });
                                };
                            });
                            mb.querySelector('#cn-tk-add').onclick = function () {
                                api('/api/client/servers/' + srvId + '/schedules/' + sid + '/tasks', {
                                    method: 'POST',
                                    body: JSON.stringify({
                                        action: mb.querySelector('#cn-tk-act').getAttribute('data-val'),
                                        payload: mb.querySelector('#cn-tk-pay').value.trim(),
                                        time_offset: Number(mb.querySelector('#cn-tk-off').value) || 0,
                                        continue_on_failure: mb.querySelector('#cn-tk-cof').checked
                                    })
                                }).then(function () { closeModal(); toast('Task added.', 'success'); renderNativeSchedules(srvId, slot); })
                                  .catch(function (e) { toast(e.message, 'error'); });
                            };
                        }
                    );
                };
            });
        }).catch(function (err) { slot.innerHTML = '<div class="cn-sub-card"><div class="cn-mc-sub">' + esc(err.message) + '</div></div>'; });
    }

    function renderNativeUsers(srvId, slot) {
        Promise.all([
            api('/api/client/servers/' + srvId + '/users'),
            api('/api/client/permissions').catch(function () { return { attributes: { permissions: {} } }; })
        ]).then(function (pair) {
            var list = (pair[0] && pair[0].data) || [];
            var permGroups = (pair[1] && pair[1].attributes && pair[1].attributes.permissions) || {};
            var groupKeys = Object.keys(permGroups);

            function openSubuserModal(existingUser) {
                var isEdit = !!existingUser;
                var curSet = {};
                if (isEdit && Array.isArray(existingUser.permissions)) {
                    existingUser.permissions.forEach(function (p) { curSet[p] = true; });
                }

                var groupsHtml = groupKeys.map(function (grp) {
                    var keysObj = (permGroups[grp] && permGroups[grp].keys) || {};
                    var keys = Object.keys(keysObj);
                    if (!keys.length) return '';
                    return '<div><div class="cn-perm-group-title">' + esc(grp) + '</div><div class="cn-perm-grid">' +
                        keys.map(function (k) {
                            var pk = grp + '.' + k;
                            return '<label class="cn-check-pill">' +
                                '<input type="checkbox" class="cn-toggle-inp cn-up-chk" value="' + esc(pk) + '"' + (curSet[pk] ? ' checked' : '') + ' />' +
                                '<span class="cn-check-box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span>' +
                                '<code>' + esc(pk) + '</code></label>';
                        }).join('') +
                    '</div></div>';
                }).join('') || '<span class="cn-mc-sub">No permissions list available</span>';

                openModal(isEdit ? ('Edit Permissions — ' + (existingUser.username || existingUser.email)) : 'Invite Subuser',
                    (!isEdit ? '<div><label class="cn-field-lbl">User Email Address</label><input id="cn-up-email" type="email" class="cn-field-input" placeholder="user@domain.com" required /></div>' : '') +
                    '<div style="display:flex;justify-content:space-between;align-items:center;">' +
                        '<span class="cn-field-lbl" style="margin:0;">Permissions</span>' +
                        '<div style="display:flex;gap:6px;">' +
                            '<button type="button" class="cn-btn" id="cn-up-all" style="padding:4px 8px;font-size:11px;">Select All</button>' +
                            '<button type="button" class="cn-btn" id="cn-up-none" style="padding:4px 8px;font-size:11px;">Clear</button>' +
                        '</div>' +
                    '</div>' +
                    '<div class="cn-perm-box">' + groupsHtml + '</div>' +
                    '<button type="button" class="cn-btn light" id="cn-up-go">' + (isEdit ? 'Save Permissions' : 'Send Invite') + '</button>',
                    function (mb) {
                        mb.querySelector('#cn-up-all').onclick = function () { mb.querySelectorAll('.cn-up-chk').forEach(function (c) { c.checked = true; }); };
                        mb.querySelector('#cn-up-none').onclick = function () { mb.querySelectorAll('.cn-up-chk').forEach(function (c) { c.checked = false; }); };
                        mb.querySelector('#cn-up-go').onclick = function () {
                            var perms = [];
                            mb.querySelectorAll('.cn-up-chk:checked').forEach(function (c) { perms.push(c.value); });
                            var btn = mb.querySelector('#cn-up-go');
                            btn.disabled = true; btn.textContent = isEdit ? 'Saving...' : 'Inviting...';
                            var url = '/api/client/servers/' + srvId + '/users' + (isEdit ? ('/' + existingUser.uuid) : '');
                            var bodyObj = isEdit ? { permissions: perms } : { email: mb.querySelector('#cn-up-email').value.trim(), permissions: perms };
                            api(url, { method: 'POST', body: JSON.stringify(bodyObj) })
                                .then(function () { closeModal(); toast(isEdit ? 'Permissions updated.' : 'Subuser invited.', 'success'); renderNativeUsers(srvId, slot); })
                                .catch(function (e) { btn.disabled = false; btn.textContent = isEdit ? 'Save Permissions' : 'Send Invite'; toast(e.message, 'error'); });
                        };
                    }
                );
            }

            var cards = list.map(function (item) {
                var u = item.attributes || {};
                var disp = u.username || u.email || 'User';
                var init = disp.slice(0, 2);
                var perms = u.permissions || [];
                var has2fa = !!(u['2fa_enabled'] || u.two_factor_enabled);
                var previewBadges = perms.slice(0, 5).map(function (p) { return '<span class="cn-badge">' + esc(p) + '</span>'; }).join('') +
                    (perms.length > 5 ? '<span class="cn-badge cyan">+' + (perms.length - 5) + ' more</span>' : '');

                return '<div class="cn-sub-card">' +
                    '<div class="cn-sub-card-head">' +
                        '<div style="display:flex;align-items:center;gap:11px;min-width:0;">' +
                            '<div class="cn-usr-avatar">' + esc(init) + '</div>' +
                            '<div style="min-width:0;"><div class="cn-sub-card-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(u.username || u.email) + '</div>' +
                            '<div class="cn-mc-sub" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(u.email || '') + '</div></div>' +
                        '</div>' +
                        '<div style="display:flex;gap:5px;flex-wrap:wrap;">' +
                            '<span class="cn-badge ' + (has2fa ? 'green' : 'amber') + '">' + (has2fa ? '2FA On' : '2FA Off') + '</span>' +
                            '<span class="cn-badge cyan">' + perms.length + ' perms</span>' +
                        '</div>' +
                    '</div>' +
                    '<div style="display:flex;gap:5px;flex-wrap:wrap;">' + (previewBadges || '<span class="cn-mc-sub">No permissions granted</span>') + '</div>' +
                    '<div class="cn-mc-foot">' +
                        '<button type="button" class="cn-btn light" data-uedit="' + esc(u.uuid) + '">Edit Permissions</button>' +
                        '<button type="button" class="cn-btn danger" data-udel="' + esc(u.uuid) + '">Remove User</button>' +
                    '</div></div>';
            }).join('');

            slot.innerHTML =
                '<div class="cn-sub-summary">' +
                    '<div><div class="cn-sub-card-title">Subusers &amp; Access Control</div>' +
                    '<div class="cn-mc-sub">' + list.length + ' member(s) with server panel access</div></div>' +
                    '<button type="button" class="cn-btn light" id="cn-usr-new">+ Invite Subuser</button>' +
                '</div>' +
                '<div class="cn-mc-card-grid">' + (cards || '<div class="cn-sub-card"><div class="cn-mc-sub">No subusers added yet. Click "+ Invite Subuser" to share access.</div></div>') + '</div>';

            slot.querySelector('#cn-usr-new').onclick = function () { openSubuserModal(null); };
            slot.querySelectorAll('[data-uedit]').forEach(function (b) {
                b.onclick = function () {
                    var uid = b.getAttribute('data-uedit');
                    var obj = list.find(function (x) { return x.attributes && x.attributes.uuid === uid; });
                    if (obj) openSubuserModal(obj.attributes);
                };
            });
            slot.querySelectorAll('[data-udel]').forEach(function (b) {
                b.onclick = function () {
                    var uid = b.getAttribute('data-udel');
                    openConfirm('Remove Subuser', 'Revoke this user\'s access to the server?', 'Remove User', function () {
                        api('/api/client/servers/' + srvId + '/users/' + uid, { method: 'DELETE' })
                            .then(function () { toast('Subuser removed.', 'success'); renderNativeUsers(srvId, slot); })
                            .catch(function (e) { toast(e.message, 'error'); });
                    }, true);
                };
            });
        }).catch(function (err) { slot.innerHTML = '<div class="cn-sub-card"><div class="cn-mc-sub">' + esc(err.message) + '</div></div>'; });
    }

    function renderNativeActivity(srvId, slot) {
        api('/api/client/servers/' + srvId + '/activity?include=actor').then(function (r) {
            var list = (r && r.data) || [];
            var actQuery = '';
            var actCat = 'all';

            function classifyEvent(ev) {
                var s = String(ev || '').toLowerCase();
                if (s.indexOf('power') !== -1 || s.indexOf('console') !== -1) return { cat: 'power', cls: s.indexOf('stop') !== -1 || s.indexOf('kill') !== -1 ? 'bad' : 'ok', ico: ICONS.overview };
                if (s.indexOf('file') !== -1) return { cat: 'files', cls: s.indexOf('delete') !== -1 ? 'bad' : '', ico: ICONS.files };
                if (s.indexOf('user') !== -1 || s.indexOf('subuser') !== -1) return { cat: 'users', cls: 'warn', ico: ICONS.users };
                if (s.indexOf('backup') !== -1) return { cat: 'backups', cls: s.indexOf('delete') !== -1 ? 'bad' : 'ok', ico: ICONS.backups };
                if (s.indexOf('allocation') !== -1 || s.indexOf('network') !== -1) return { cat: 'network', cls: '', ico: ICONS.network };
                return { cat: 'config', cls: '', ico: ICONS.settings };
            }

            function drawActivity() {
                var q = actQuery.trim().toLowerCase();
                var filtered = list.filter(function (item) {
                    var a = item.attributes || {};
                    var actor = (a.relationships && a.relationships.actor && a.relationships.actor.attributes) || {};
                    var meta = classifyEvent(a.event);
                    if (actCat !== 'all' && meta.cat !== actCat) return false;
                    if (!q) return true;
                    return String(a.event || '').toLowerCase().indexOf(q) !== -1 ||
                        String(actor.email || actor.username || '').toLowerCase().indexOf(q) !== -1 ||
                        String(a.ip || '').toLowerCase().indexOf(q) !== -1;
                });

                var rowsHtml = filtered.map(function (item) {
                    var a = item.attributes || {};
                    var actor = (a.relationships && a.relationships.actor && a.relationships.actor.attributes) || {};
                    var meta = classifyEvent(a.event);
                    var rawEv = String(a.event || 'activity');
                    var niceTitle = rawEv.replace(/^server:/, '').replace(/[._]/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
                    var props = a.properties && typeof a.properties === 'object' ? Object.keys(a.properties).slice(0, 3).map(function (pk) {
                        var pv = a.properties[pk];
                        if (pv == null || typeof pv === 'object') return '';
                        return '<span class="cn-badge">' + esc(pk + ': ' + String(pv).slice(0, 36)) + '</span>';
                    }).join('') : '';

                    return '<div class="cn-act-card">' +
                        '<div class="cn-act-left">' +
                            '<div class="cn-act-ico ' + meta.cls + '">' + meta.ico + '</div>' +
                            '<div style="min-width:0;flex:1;">' +
                                '<div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">' +
                                    '<strong style="font-size:13.5px;color:#f8fafc;">' + esc(niceTitle) + '</strong>' +
                                    '<span class="cn-badge cyan">' + esc(rawEv) + '</span>' +
                                '</div>' +
                                '<div class="cn-mc-sub" style="margin-top:3px;">' + esc(actor.username || actor.email || 'System') + (actor.email && actor.username ? ' (' + esc(actor.email) + ')' : '') + ' &bull; <code>' + esc(a.ip || 'internal') + '</code></div>' +
                                (props ? '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px;">' + props + '</div>' : '') +
                            '</div>' +
                        '</div>' +
                        '<span class="cn-badge">' + esc(a.timestamp ? new Date(a.timestamp).toLocaleString() : '') + '</span>' +
                    '</div>';
                }).join('');

                var cats = [
                    { k: 'all', l: 'All' }, { k: 'power', l: 'Power' }, { k: 'files', l: 'Files' },
                    { k: 'users', l: 'Users' }, { k: 'backups', l: 'Backups' }, { k: 'network', l: 'Network' }, { k: 'config', l: 'Config' }
                ];

                slot.innerHTML =
                    '<div class="cn-sub-summary">' +
                        '<div><div class="cn-sub-card-title">Activity Audit Log</div>' +
                        '<div class="cn-mc-sub">' + filtered.length + ' of ' + list.length + ' recorded events</div></div>' +
                        '<input type="text" id="cn-act-search" class="cn-field-input" style="max-width:240px;" value="' + esc(actQuery) + '" placeholder="Filter event, user, IP..." />' +
                    '</div>' +
                    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;">' +
                        cats.map(function (c) {
                            return '<button type="button" class="cn-mc-nav-pill' + (actCat === c.k ? ' active' : '') + '" data-acat="' + c.k + '">' + c.l + '</button>';
                        }).join('') +
                    '</div>' +
                    '<div style="display:flex;flex-direction:column;gap:10px;">' +
                        (rowsHtml || '<div class="cn-sub-card"><div class="cn-mc-sub">No activity events matched your filter.</div></div>') +
                    '</div>';

                slot.querySelector('#cn-act-search').oninput = function (e) { actQuery = e.target.value; drawActivity(); };
                slot.querySelectorAll('[data-acat]').forEach(function (b) {
                    b.onclick = function () { actCat = b.getAttribute('data-acat'); drawActivity(); };
                });
            }
            drawActivity();
        }).catch(function (err) { slot.innerHTML = '<div class="cn-sub-card"><div class="cn-mc-sub">' + esc(err.message) + '</div></div>'; });
    }

    var uptimeTicker = null;
    var lastObservedPath = window.location.pathname;
    var mcFeatureLoaded = '';

    function startServerPollingTimers() {
        fetchServerLiveState();
        if (serverResTimer) clearInterval(serverResTimer);
        serverResTimer = setInterval(fetchServerLiveState, 2000);
        if (uptimeTicker) clearInterval(uptimeTicker);
        uptimeTicker = setInterval(function () {
            var upEl = document.getElementById('cn-hero-uptime-val');
            if (!upEl) return;
            upEl.textContent = (currentServerRes && currentServerRes.current_state === 'running')
                ? fmtUptime(getComputedUptimeMs())
                : '0s';
        }, 1000);
    }

    function mountMcRouteShell(featureKey) {
        if (!user) return;
        activeMcTab = featureKey;
        document.body.classList.add('cn-route-server', 'cn-mc-active');
        document.body.classList.remove('cn-tab-console');
        hideStockServerClutter();

        if (currentServerUuid && currentIsMinecraft && currentServerMeta) {
            var key = featureKey + '|' + currentServerUuid;
            if (mcFeatureLoaded === key && document.getElementById('cn-mc-drawer-panel')) return;
            mcFeatureLoaded = key;
            ensureTopbar();
            ensureDrawer(currentServerUuid);
            openMcModule(currentServerUuid, featureKey);
            return;
        }

        var savedId = '';
        try { savedId = localStorage.getItem('cn_last_mc_srv') || ''; } catch (e) {}

        function loadMcServersList(useAdmin) {
            var q = useAdmin && user.root_admin ? '?type=admin' : '';
            return Promise.all([
                api('/api/client' + q).catch(function () { return { data: [] }; }),
                api('/api/client/comet/eggs' + q).catch(function () { return { servers: {} }; })
            ]);
        }

        loadMcServersList(false).then(function (pair) {
            var list = (pair[0] && pair[0].data) || [];
            var eggs = (pair[1] && pair[1].servers) || {};
            var mcList = list.filter(function (item) {
                var a = item.attributes || {};
                var em = eggs[a.identifier] || {};
                return !!(em.is_minecraft || resolveEffectiveEggType(em.egg_type, em.egg_name, a.name) === 'minecraft');
            });
            if (!mcList.length && user.root_admin) {
                return loadMcServersList(true).then(function (adminPair) {
                    var aList = (adminPair[0] && adminPair[0].data) || [];
                    var aEggs = (adminPair[1] && adminPair[1].servers) || {};
                    return {
                        raw: aList,
                        eggs: aEggs,
                        mc: aList.filter(function (item) {
                            var a = item.attributes || {};
                            var em = aEggs[a.identifier] || {};
                            return !!(em.is_minecraft || resolveEffectiveEggType(em.egg_type, em.egg_name, a.name) === 'minecraft');
                        })
                    };
                });
            }
            return { raw: list, eggs: eggs, mc: mcList };
        }).then(function (resolved) {
            if (parseMcRootRoute() !== featureKey) return;
            var mcItems = resolved.mc || [];
            if (!mcItems.length) {
                var emptyHost = document.getElementById('cn-mc-drawer-panel');
                if (!emptyHost) {
                    emptyHost = document.createElement('div');
                    emptyHost.id = 'cn-mc-drawer-panel';
                    emptyHost.className = 'cn-mc-drawer-panel';
                    document.body.appendChild(emptyHost);
                }
                emptyHost.innerHTML =
                    '<div class="cn-sub-card">' +
                        '<div class="cn-sub-card-title">No Minecraft Servers Found</div>' +
                        '<div class="cn-mc-sub" style="margin:6px 0 12px;">Create or access a Minecraft server first to manage ' + esc(featureKey) + '.</div>' +
                        '<div><a href="/" class="cn-btn light" style="text-decoration:none;">&larr; All Servers</a></div>' +
                    '</div>';
                return;
            }

            var pickedItem = mcItems.find(function (x) { return x.attributes && x.attributes.identifier === savedId; }) || mcItems[0];
            var a = pickedItem.attributes || {};
            var srvId = a.identifier;
            var em = (resolved.eggs && resolved.eggs[srvId]) || {};
            var allocs = (a.relationships && a.relationships.allocations && a.relationships.allocations.data) || [];
            var defAlloc = allocs.find(function (x) { return x.attributes && x.attributes.is_default; }) || allocs[0];
            var ip = defAlloc && defAlloc.attributes ? ((defAlloc.attributes.ip_alias || defAlloc.attributes.ip) + ':' + defAlloc.attributes.port) : '';

            try { localStorage.setItem('cn_last_mc_srv', srvId); } catch (e) {}
            currentServerUuid = srvId;
            currentIsMinecraft = true;
            currentServerMeta = {
                name: a.name || ('Server ' + srvId),
                description: a.description || '',
                uuid: a.uuid || srvId,
                node: a.node || '',
                invocation: a.invocation || '',
                dockerImage: a.docker_image || '',
                sftp: a.sftp_details || {},
                ip: ip,
                eggType: em.egg_type || 'minecraft',
                eggName: em.egg_name || 'Minecraft',
                mcPlatform: em.mc_platform || null,
                iconDataUrl: null,
                limits: a.limits || {}
            };
            mcFeatureLoaded = featureKey + '|' + srvId;
            api('/api/client/servers/' + srvId + '/comet/icon').then(function (ir) {
                if (ir && ir.has_icon && ir.data_url && currentServerMeta && currentServerUuid === srvId) {
                    currentServerMeta.iconDataUrl = ir.data_url;
                    updateServerHeroAndTelemetry();
                    var pre = document.getElementById('cn-mc-icon-prev');
                    if (pre) pre.innerHTML = '<img src="' + esc(ir.data_url) + '" alt="Server Icon" />';
                }
            }).catch(function () {});
            ensureTopbar();
            ensureDrawer(srvId);
            openMcModule(srvId, featureKey);
            startServerPollingTimers();
        }).catch(function (err) {
            var errHost = document.getElementById('cn-mc-drawer-panel');
            if (!errHost) {
                errHost = document.createElement('div');
                errHost.id = 'cn-mc-drawer-panel';
                errHost.className = 'cn-mc-drawer-panel';
                document.body.appendChild(errHost);
            }
            errHost.innerHTML = '<div class="cn-mc-card"><div class="cn-mc-sub">' + esc(err.message || 'Failed to load servers') + '</div></div>';
        });
    }

    // 12. ROUTE COORDINATOR
    function cleanupRouteShells(nextPath) {
        lastObservedPath = nextPath;
        var isDash = nextPath === '/';
        var isAcc = nextPath.startsWith('/account');
        var isAuth = nextPath.startsWith('/auth');
        var mcRoot = parseMcRootRoute();
        var isMcRoot = !!(mcRoot && user);
        var srvRoute = parseServerRoute();
        var isSrv = !!srvRoute;
        var isSrvShell = !!(isSrv || isMcRoot);
        var isConsoleTab = isSrv && srvRoute.sub === 'console' && !activeMcTab && !isMcRoot;
        var isNativeSub = isSrv && !activeMcTab && NATIVE_SUBPAGES.indexOf(srvRoute.sub) !== -1;

        if (!isMcRoot && mcFeatureLoaded) {
            mcFeatureLoaded = '';
            activeMcTab = null;
            var mcHost = document.getElementById('cn-mc-drawer-panel');
            if (mcHost) mcHost.remove();
            isConsoleTab = isSrv && srvRoute.sub === 'console';
        }

        document.body.classList.toggle('cn-panel-active', !!user);
        document.body.classList.toggle('cn-route-auth', isAuth);
        document.body.classList.toggle('cn-route-dashboard', isDash && !!user);
        document.body.classList.toggle('cn-route-account', isAcc && !!user);
        document.body.classList.toggle('cn-route-server', isSrvShell && !!user);
        document.body.classList.toggle('cn-mc-active', isMcRoot || (isSrv && !!activeMcTab));
        document.body.classList.toggle('cn-tab-console', isConsoleTab);
        document.body.classList.toggle('cn-subpage-native', isNativeSub && !!user);

        if (!isConsoleTab) {
            ['cn-console-slot', 'cn-metrics-slot', 'cn-charts-slot'].forEach(function (id) {
                var s = document.getElementById(id);
                if (s) s.innerHTML = '';
            });
        }
        if (!isNativeSub) {
            var oldSub = document.getElementById('cn-subpage-slot');
            if (oldSub) oldSub.remove();
            activeSubpageKey = '';
        }

        if (!isAuth) {
            document.body.classList.remove('cn-auth-custom');
            var authShell = document.getElementById('cn-auth-shell');
            if (authShell) authShell.remove();
        }
        if (!isDash) {
            var dash = document.getElementById('cn-live-dashboard');
            if (dash) dash.remove();
            if (dashResTimer) { clearInterval(dashResTimer); dashResTimer = null; }
        }
        if (!isAcc) {
            var acc = document.getElementById('cn-live-account');
            if (acc) acc.remove();
        }
        if (!isSrvShell) {
            closeServerWebSocket();
            currentServerUuid = null;
            currentIsMinecraft = false;
            currentServerMeta = null;
            currentServerRes = null;
            activeMcTab = null;
            mcFeatureLoaded = '';
            consoleLogs = [];
            telemetrySamples = [];
            uptimeBaseMs = 0;
            uptimeAnchorTs = 0;
            lastNetBytes = null;
            lastNetTs = 0;
            document.body.classList.remove('cn-mc-active');
            if (serverResTimer) { clearInterval(serverResTimer); serverResTimer = null; }
            if (uptimeTicker) { clearInterval(uptimeTicker); uptimeTicker = null; }
            ['cn-server-stage', 'cn-subpage-slot', 'cn-mc-drawer-panel', 'cn-server-drawer', 'cn-drawer-backdrop'].forEach(function (id) {
                var el = document.getElementById(id);
                if (el) el.remove();
            });
            activeSubpageKey = '';
            document.body.classList.remove('cn-subpage-native');
        }
    }

    function applyCometFavicon() {
        var fav = (cfg && cfg.favicon_url) ? String(cfg.favicon_url).trim() : '';
        if (!fav || !document.head) return;
        document.head.querySelectorAll('link[rel*="icon"], link[rel="manifest"]').forEach(function (lnk) {
            if (!lnk.getAttribute('data-comet-fav')) lnk.remove();
        });
        var existing = document.head.querySelector('link[rel="icon"][data-comet-fav="1"]');
        if (!existing || existing.getAttribute('href') !== fav) {
            ['icon', 'shortcut icon', 'apple-touch-icon'].forEach(function (relVal) {
                var old = document.head.querySelector('link[rel="' + relVal + '"][data-comet-fav="1"]');
                if (old) old.remove();
                var l = document.createElement('link');
                l.rel = relVal;
                l.href = fav;
                l.setAttribute('data-comet-fav', '1');
                document.head.appendChild(l);
            });
        }
    }

    function checkRouteChange() {
        var nextPath = window.location.pathname;
        applyCometFavicon();
        cleanupRouteShells(nextPath);
        forceHidePterodactylNativeNav();
        ensureTopbar();
        mountAuthShell();

        if (nextPath === '/') {
            mountDashboardShell();
            return;
        }
        if (nextPath.startsWith('/account')) {
            mountAccountShell();
            return;
        }

        var mcRoot = parseMcRootRoute();
        if (mcRoot && user) {
            mountMcRouteShell(mcRoot);
            return;
        }

        var srvRoute = parseServerRoute();
        if (!srvRoute || !user) return;

        hideStockServerClutter();
        if (srvRoute.id !== currentServerUuid || !document.getElementById('cn-server-stage')) {
            currentServerUuid = srvRoute.id;
            currentIsMinecraft = false;
            currentServerMeta = null;
            currentServerRes = null;
            activeMcTab = null;
            consoleLogs = [];
            telemetrySamples = [];
            uptimeBaseMs = 0;
            uptimeAnchorTs = 0;
            lastNetBytes = null;
            lastNetTs = 0;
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
                if (currentIsMinecraft) {
                    try { localStorage.setItem('cn_last_mc_srv', srvRoute.id); } catch (e) {}
                }
                currentServerMeta = {
                    name: sAttr.name || ('Server ' + srvRoute.id),
                    description: sAttr.description || '',
                    uuid: sAttr.uuid || srvRoute.id,
                    node: sAttr.node || '',
                    invocation: sAttr.invocation || '',
                    dockerImage: sAttr.docker_image || '',
                    sftp: sAttr.sftp_details || {},
                    ip: ip,
                    primarySubdomain: cStat.primary_subdomain || null,
                    eggType: cStat.egg_type || 'generic',
                    eggName: cStat.egg_name || 'Server',
                    mcPlatform: cStat.mc_platform || null,
                    iconDataUrl: null,
                    limits: sAttr.limits || {}
                };
                if (currentIsMinecraft) {
                    api('/api/client/servers/' + srvRoute.id + '/comet/icon').then(function (ir) {
                        if (ir && ir.has_icon && ir.data_url && currentServerMeta && currentServerUuid === srvRoute.id) {
                            currentServerMeta.iconDataUrl = ir.data_url;
                            updateServerHeroAndTelemetry();
                            var pre = document.getElementById('cn-mc-icon-prev');
                            if (pre) pre.innerHTML = '<img src="' + esc(ir.data_url) + '" alt="Server Icon" />';
                        }
                    }).catch(function () {});
                }
                ensureTopbar();
                ensureDrawer(srvRoute.id);
                renderServerHeroAndTelemetry();
                mountNativeSubpage(srvRoute.id, srvRoute.sub, true);
                startServerPollingTimers();
            });
        } else {
            ensureDrawer(srvRoute.id);
            renderServerHeroAndTelemetry();
            mountNativeSubpage(srvRoute.id, srvRoute.sub, false);
        }
    }

    var mutationDebounce = null;
    var observer = new MutationObserver(function () {
        if (window.location.pathname !== lastObservedPath) {
            checkRouteChange();
            return;
        }
        if (mutationDebounce) return;
        mutationDebounce = setTimeout(function () {
            mutationDebounce = null;
            if (window.location.pathname !== lastObservedPath) {
                checkRouteChange();
                return;
            }
            forceHidePterodactylNativeNav();
            mountAuthShell();
            hideStockServerClutter();
        }, 120);
    });

    setInterval(function () {
        if (window.location.pathname !== lastObservedPath) {
            checkRouteChange();
        }
    }, 180);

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
