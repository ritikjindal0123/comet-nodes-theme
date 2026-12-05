(function () {
    'use strict';

    var cfg = window.CometThemeConfig || {
        brand_text: 'COMET NODES',
        logo_mode: 'default_glyph',
        logo_url: '',
        favicon_url: '',
        loader_enabled: true,
        accent_color: '#38bdf8',
        egg_banners: {}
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
            return r.json().catch(function () { return {}; }).then(function (body) {
                if (!r.ok) throw new Error(body.error || (body.errors && body.errors[0] && body.errors[0].detail) || ('HTTP ' + r.status));
                return body;
            });
        });
    }

    // 1. 1-Second Comet Loader
    var loaderEl = document.getElementById('ptero-comet-loader');
    if (loaderEl) {
        setTimeout(function () { loaderEl.classList.add('is-hidden'); }, 1000);
    }

    // 2. Animated Comet Canvas
    var canvas = document.getElementById('cn-space-bg');
    if (canvas && canvas.getContext) {
        var ctx = canvas.getContext('2d');
        var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        var w = 0, h = 0, dpr = 1, stars = [], comets = [], tick = 0;

        function resize() {
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            w = window.innerWidth; h = window.innerHeight;
            canvas.width = w * dpr; canvas.height = h * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        function initStars() {
            stars = [];
            var n = Math.min(85, Math.floor((w * h) / 13500));
            for (var i = 0; i < n; i++) {
                stars.push({
                    x: Math.random() * w, y: Math.random() * h,
                    r: Math.random() * 1.15 + 0.35, a: Math.random() * 0.5 + 0.14,
                    spd: Math.random() * 0.015 + 0.005, ph: Math.random() * Math.PI * 2,
                    vx: Math.random() * 0.04 + 0.01, vy: Math.random() * 0.04 + 0.01
                });
            }
        }

        function spawnComet() {
            var top = Math.random() > 0.38;
            comets.push({
                x: top ? Math.random() * w * 0.8 : -70,
                y: top ? -50 : Math.random() * h * 0.6,
                vx: Math.random() * 2.3 + 2.6, vy: (Math.random() * 2.3 + 2.6) * 0.9,
                len: Math.random() * 90 + 80, alpha: 0, maxAlpha: Math.random() * 0.32 + 0.36,
                life: 0, maxLife: Math.random() * 120 + 120
            });
        }

        function draw() {
            ctx.clearRect(0, 0, w, h);
            for (var i = 0; i < stars.length; i++) {
                var s = stars[i];
                if (!reduced) {
                    s.x += s.vx; s.y += s.vy; s.ph += s.spd;
                    if (s.x > w + 4) s.x = -4;
                    if (s.y > h + 4) s.y = -4;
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
                    if (cm.life >= cm.maxLife || cm.x > w + 120 || cm.y > h + 120) comets.splice(c, 1);
                }
                requestAnimationFrame(draw);
            }
        }

        resize(); initStars();
        if (!reduced) setTimeout(spawnComet, 700);
        draw();
        window.addEventListener('resize', function () { resize(); initStars(); if (reduced) draw(); });
    }

    // 3. Brand Lockup + Minecraft Head Avatar Enhancer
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

    // Inbuilt Crisp SVG Egg Banners (MC, JS / Node.js, PY / Python)
    var INBUILT_BANNERS = {
        mc: 'data:image/svg+xml;utf8,' + encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 320" preserveAspectRatio="xMidYMid slice">' +
            '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="#174069"/><stop offset="60%" stop-color="#2c6392"/><stop offset="100%" stop-color="#0f253d"/>' +
            '</linearGradient></defs>' +
            '<rect width="800" height="320" fill="url(#sky)"/>' +
            '<path d="M0 245 L110 190 L210 230 L340 165 L490 220 L630 175 L800 235 L800 320 L0 320 Z" fill="#1e3c54" opacity="0.72"/>' +
            '<path d="M0 270 L160 220 L310 265 L470 215 L650 260 L800 225 L800 320 L0 320 Z" fill="#122739" opacity="0.88"/>' +
            '<g transform="translate(465,36)">' +
            '<polygon points="105,0 210,48 105,96 0,48" fill="#59b842"/>' +
            '<polygon points="0,48 105,96 105,204 0,156" fill="#7c5438"/>' +
            '<polygon points="105,96 210,48 210,156 105,204" fill="#5a3b26"/>' +
            '<polygon points="0,48 105,96 105,116 0,68" fill="#469933"/>' +
            '<polygon points="105,96 210,48 210,68 105,116" fill="#377828"/>' +
            '</g>' +
            '<g transform="translate(360,118) scale(0.32)"><polygon points="80,0 160,36 80,72 0,36" fill="#63c74a"/><polygon points="0,36 80,72 80,152 0,116" fill="#7c5438"/><polygon points="80,72 160,36 160,116 80,152" fill="#5a3b26"/></g>' +
            '</svg>'
        ),
        js: 'data:image/svg+xml;utf8,' + encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 320" preserveAspectRatio="xMidYMid slice">' +
            '<rect width="800" height="320" fill="#0d121a"/>' +
            '<polygon points="0,0 210,60 120,210 0,180" fill="#131a25" opacity="0.8"/>' +
            '<polygon points="210,60 440,0 380,170 120,210" fill="#17202e" opacity="0.65"/>' +
            '<polygon points="440,0 680,80 540,240 380,170" fill="#121822" opacity="0.85"/>' +
            '<polygon points="680,80 800,0 800,260 540,240" fill="#172130" opacity="0.72"/>' +
            '<g opacity="0.24" transform="translate(360,92)">' +
            '<polygon points="160,10 215,42 215,104 160,136 105,104 105,42" fill="none" stroke="#38bdf8" stroke-width="10"/>' +
            '<text x="160" y="88" text-anchor="middle" fill="#38bdf8" font-family="sans-serif" font-weight="800" font-size="42">JS</text>' +
            '<circle cx="48" cy="72" r="38" fill="none" stroke="#64748b" stroke-width="10"/>' +
            '</g></svg>'
        ),
        py: 'data:image/svg+xml;utf8,' + encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 320" preserveAspectRatio="xMidYMid slice">' +
            '<defs>' +
            '<linearGradient id="pyBg" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="#070b14"/>' +
            '<stop offset="55%" stop-color="#0b1322"/>' +
            '<stop offset="100%" stop-color="#101d34"/>' +
            '</linearGradient>' +
            '<radialGradient id="pyBlueGlow" cx="72%" cy="38%" r="48%">' +
            '<stop offset="0%" stop-color="#38bdf8" stop-opacity="0.28"/>' +
            '<stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>' +
            '</radialGradient>' +
            '<radialGradient id="pyGoldGlow" cx="80%" cy="72%" r="42%">' +
            '<stop offset="0%" stop-color="#fbbf24" stop-opacity="0.18"/>' +
            '<stop offset="100%" stop-color="#fbbf24" stop-opacity="0"/>' +
            '</radialGradient>' +
            '<linearGradient id="pySnakeBlue" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="#60a5fa"/>' +
            '<stop offset="50%" stop-color="#3776ab"/>' +
            '<stop offset="100%" stop-color="#1d4ed8"/>' +
            '</linearGradient>' +
            '<linearGradient id="pySnakeGold" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="#fde047"/>' +
            '<stop offset="60%" stop-color="#f59e0b"/>' +
            '<stop offset="100%" stop-color="#d97706"/>' +
            '</linearGradient>' +
            '</defs>' +
            '<rect width="800" height="320" fill="url(#pyBg)"/>' +
            '<rect width="800" height="320" fill="url(#pyBlueGlow)"/>' +
            '<rect width="800" height="320" fill="url(#pyGoldGlow)"/>' +
            '<polygon points="0,0 260,0 140,320 0,320" fill="#090f1b" opacity="0.65"/>' +
            '<polygon points="480,0 800,0 800,240 610,160" fill="#13223b" opacity="0.38"/>' +
            '<g stroke="#38bdf8" stroke-opacity="0.09" stroke-width="1.2" fill="none">' +
            '<path d="M410 56 H505 L525 76 H610"/>' +
            '<path d="M445 258 H535 L558 235 H695"/>' +
            '<circle cx="410" cy="56" r="3" fill="#38bdf8" fill-opacity="0.18"/>' +
            '<circle cx="695" cy="235" r="3" fill="#fbbf24" fill-opacity="0.22"/>' +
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
            '</g>' +
            '</svg>'
        )
    };

    function resolveBannerForText(text) {
        var banners = cfg.egg_banners || {};
        var low = (text || '').toLowerCase();
        var customUrl = '';
        Object.keys(banners).forEach(function (k) {
            if (!customUrl && k && low.indexOf(k.toLowerCase()) !== -1) customUrl = banners[k];
        });
        if (customUrl) return customUrl;

        if (/\b(mc|minecraft|paper|purpur|spigot|bukkit|forge|fabric|neoforge|velocity|bungee|waterfall|bedrock|survival|skyblock|smp)\b/i.test(low)) {
            return INBUILT_BANNERS.mc;
        }
        if (/\b(py|python|pycord|nextcord|django|flask|fastapi|pip)\b/i.test(low)) {
            return INBUILT_BANNERS.py;
        }
        if (/\b(js|node|nodejs|node\.js|discord|bot|ts|typescript|bun|deno)\b/i.test(low)) {
            return INBUILT_BANNERS.js;
        }
        return '';
    }

    function enhanceServerCards() {
        if (window.location.pathname !== '/' && !window.location.pathname.startsWith('/dashboard')) return;
        document.querySelectorAll('#app a[href^="/server/"]').forEach(function (card) {
            if (card.dataset.cnCard) return;
            card.dataset.cnCard = '1';
            var bannerUrl = resolveBannerForText(card.textContent || '');
            if (bannerUrl) {
                card.style.backgroundImage = 'linear-gradient(90deg, rgba(11,15,24,0.92) 0%, rgba(11,15,24,0.72) 58%, rgba(11,15,24,0.5) 100%), url("' + bannerUrl.replace(/"/g, '\\"') + '")';
                card.style.backgroundSize = 'cover';
                card.style.backgroundPosition = 'center';
            } else {
                card.style.backgroundImage = 'radial-gradient(circle at 88% 20%, rgba(56,189,248,0.12) 0%, rgba(13,18,28,0) 60%)';
            }
        });
    }

    function enhanceNavbar() {
        var navBrand = document.querySelector('#app #logo a, #app [class*="NavigationBar"] #logo a, #app nav a[href="/"]');
        if (navBrand && !navBrand.dataset.cnBranded) {
            navBrand.dataset.cnBranded = '1';
            navBrand.innerHTML = buildLockupHtml();
        }

        if (user) {
            var accLink = document.querySelector('#app a[href="/account"], #app [class*="NavigationBar"] a[href*="/account"]');
            if (accLink && !accLink.dataset.cnHeaded) {
                accLink.dataset.cnHeaded = '1';
                var skin = encodeURIComponent(user.username || 'MHF_Steve');
                accLink.innerHTML =
                    '<span class="cn-mc-head" title="' + esc(user.username) + '">' +
                        '<img src="https://mc-heads.net/avatar/' + skin + '/64" alt="' + esc(user.username) + '" ' +
                        'onerror="this.src=\'https://mc-heads.net/avatar/MHF_Steve/64\'" />' +
                    '</span>';
            }
        }
    }

    // 4. Reusable WebView-Safe Modal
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

    // 5. Egg-Gated Real Minecraft Extensions (Players / Worlds / Plugins)
    var currentServerUuid = null;
    var currentIsMinecraft = false;
    var activeMcPanel = null;

    function parseServerUuid() {
        var m = window.location.pathname.match(/^\/server\/([a-zA-Z0-9-]+)/);
        return m ? m[1] : null;
    }

    function unmountMcUI() {
        var strip = document.getElementById('cn-mc-toolbar-strip');
        if (strip) strip.remove();
        var drawer = document.getElementById('cn-mc-drawer-panel');
        if (drawer) drawer.remove();
        activeMcPanel = null;
    }

    function mountMcToolbar(uuid) {
        if (document.getElementById('cn-mc-toolbar-strip')) return;
        var appRoot = document.getElementById('app');
        var subNav = appRoot && (appRoot.querySelector('[class*="SubNavigation-"]') || appRoot.querySelector('nav'));
        if (!subNav || !subNav.parentNode) return;

        var strip = document.createElement('div');
        strip.id = 'cn-mc-toolbar-strip';
        strip.className = 'cn-mc-toolbar-strip';
        strip.innerHTML =
            '<span style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#5b6980;margin-right:4px;">Minecraft:</span>' +
            '<button type="button" class="cn-mc-nav-pill" data-mc="players">Players</button>' +
            '<button type="button" class="cn-mc-nav-pill" data-mc="worlds">Worlds</button>' +
            '<button type="button" class="cn-mc-nav-pill" data-mc="plugins">Plugins (Modrinth)</button>';

        subNav.parentNode.insertBefore(strip, subNav.nextSibling);

        var panel = document.createElement('div');
        panel.id = 'cn-mc-drawer-panel';
        panel.className = 'cn-mc-drawer-panel';
        panel.style.display = 'none';
        strip.parentNode.insertBefore(panel, strip.nextSibling);

        strip.querySelectorAll('.cn-mc-nav-pill').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var mode = btn.getAttribute('data-mc');
                if (activeMcPanel === mode) {
                    activeMcPanel = null;
                    btn.classList.remove('active');
                    panel.style.display = 'none';
                    return;
                }
                activeMcPanel = mode;
                strip.querySelectorAll('.cn-mc-nav-pill').forEach(function (b) { b.classList.toggle('active', b === btn); });
                panel.style.display = 'block';
                if (mode === 'players') loadPlayersPanel(uuid, panel);
                else if (mode === 'worlds') loadWorldsPanel(uuid, panel);
                else if (mode === 'plugins') loadPluginsPanel(uuid, panel);
            });
        });
    }

    // ---- LIVE PLAYERS VIEW ----
    function loadPlayersPanel(uuid, container) {
        container.innerHTML = '<div class="cn-mc-card"><div class="cn-mc-sub">Loading live server players, whitelist, operators &amp; bans...</div></div>';
        api('/api/client/servers/' + uuid + '/comet/players').then(function (data) {
            var sub = 'online';
            function draw() {
                var listHtml = '';
                if (sub === 'online') {
                    var online = data.online_players || [];
                    if (!online.length) {
                        listHtml = '<div class="cn-mc-card"><div class="cn-mc-sub">Online count: ' + data.online_count + ' / ' + data.max_players + '. Individual player names appear when SLP sample is exposed or players join.</div></div>';
                    } else {
                        listHtml = '<div class="cn-mc-card-grid">' + online.map(function (p) {
                            return '<div class="cn-mc-card" data-pname="' + esc(p.name) + '">' +
                                '<div class="cn-mc-card-top"><div class="cn-mc-id">' +
                                    '<div class="cn-mc-avatar"><img src="https://mc-heads.net/avatar/' + encodeURIComponent(p.name) + '/64" alt="' + esc(p.name) + '" onerror="this.src=\'https://mc-heads.net/avatar/MHF_Steve/64\'" /></div>' +
                                    '<div class="cn-mc-meta"><div class="cn-mc-title">' + esc(p.name) + '</div><div class="cn-mc-sub">' + esc(p.uuid || 'Online') + '</div></div>' +
                                '</div>' +
                                '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
                                    '<button type="button" class="cn-btn act-op">OP</button>' +
                                    '<button type="button" class="cn-btn act-kick">Kick</button>' +
                                    '<button type="button" class="cn-btn danger act-ban">Ban</button>' +
                                '</div></div>' +
                                '<div class="cn-gm-pills">' +
                                    ['Survival', 'Creative', 'Adventure', 'Spectator'].map(function (gm) {
                                        return '<button type="button" class="cn-gm-pill" data-gm="' + gm + '">' + gm + '</button>';
                                    }).join('') +
                                '</div></div>';
                        }).join('') + '</div>';
                    }
                } else {
                    var arr = sub === 'whitelist' ? data.whitelist : (sub === 'ops' ? data.ops : (sub === 'banned' ? data.banned : data.banned_ips));
                    listHtml = '<div class="cn-mc-card-grid">' + ((arr && arr.length) ? arr.map(function (item) {
                        var label = item.name || item.ip || 'Unknown';
                        var subtxt = item.reason ? (item.reason + ' • ' + (item.source || '')) : (item.level ? ('OP Level ' + item.level) : (item.uuid || 'Allowed'));
                        var actBtn = sub === 'whitelist'
                            ? '<button type="button" class="cn-btn danger act-row" data-act="whitelist-remove" data-val="' + esc(label) + '">Remove</button>'
                            : (sub === 'ops'
                                ? '<button type="button" class="cn-btn danger act-row" data-act="deop" data-val="' + esc(label) + '">De-OP</button>'
                                : (sub === 'banned'
                                    ? '<button type="button" class="cn-btn act-row" data-act="pardon" data-val="' + esc(label) + '">Unban</button>'
                                    : '<button type="button" class="cn-btn act-row" data-act="pardon-ip" data-val="' + esc(label) + '">Unban IP</button>'));
                        return '<div class="cn-mc-card"><div class="cn-mc-card-top"><div class="cn-mc-id">' +
                            '<div class="cn-mc-meta"><div class="cn-mc-title">' + esc(label) + '</div><div class="cn-mc-sub">' + esc(subtxt) + '</div></div>' +
                            '</div>' + actBtn + '</div></div>';
                    }).join('') : '<div class="cn-mc-card"><div class="cn-mc-sub">No entries found in ' + esc(sub) + '.</div></div>') + '</div>';
                }

                container.innerHTML =
                    '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px;">' +
                        '<div><div style="font-size:18px;font-weight:700;">Players (' + data.online_count + ' / ' + data.max_players + ')</div>' +
                        '<div style="font-size:12.5px;color:var(--cn-muted);">Live queries whitelist.json, ops.json, banned-players.json &amp; Wings console</div></div>' +
                        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
                            '<button type="button" class="cn-btn" id="cn-wl-tog">Whitelist: ' + (data.whitelist_enabled ? 'ON' : 'OFF') + '</button>' +
                            '<button type="button" class="cn-btn light" id="cn-pl-add">Add Entry</button>' +
                        '</div>' +
                    '</div>' +
                    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;">' +
                        '<button type="button" class="cn-mc-nav-pill ' + (sub === 'online' ? 'active' : '') + '" data-psub="online">Online (' + data.online_count + ')</button>' +
                        '<button type="button" class="cn-mc-nav-pill ' + (sub === 'whitelist' ? 'active' : '') + '" data-psub="whitelist">Whitelist (' + data.whitelist.length + ')</button>' +
                        '<button type="button" class="cn-mc-nav-pill ' + (sub === 'ops' ? 'active' : '') + '" data-psub="ops">Operators (' + data.ops.length + ')</button>' +
                        '<button type="button" class="cn-mc-nav-pill ' + (sub === 'banned' ? 'active' : '') + '" data-psub="banned">Banned (' + data.banned.length + ')</button>' +
                        '<button type="button" class="cn-mc-nav-pill ' + (sub === 'ips' ? 'active' : '') + '" data-psub="ips">Banned IPs (' + data.banned_ips.length + ')</button>' +
                    '</div>' + listHtml;

                container.querySelectorAll('[data-psub]').forEach(function (b) {
                    b.onclick = function () { sub = b.getAttribute('data-psub'); draw(); };
                });

                var wlBtn = container.querySelector('#cn-wl-tog');
                if (wlBtn) wlBtn.onclick = function () {
                    var next = !data.whitelist_enabled;
                    api('/api/client/servers/' + uuid + '/comet/players/action', {
                        method: 'POST',
                        body: JSON.stringify({ action: 'whitelist-toggle', value: next ? 'on' : 'off' })
                    }).then(function () { loadPlayersPanel(uuid, container); });
                };

                container.querySelectorAll('.act-row').forEach(function (b) {
                    b.onclick = function () {
                        api('/api/client/servers/' + uuid + '/comet/players/action', {
                            method: 'POST',
                            body: JSON.stringify({ action: b.getAttribute('data-act'), player: b.getAttribute('data-val') })
                        }).then(function () { loadPlayersPanel(uuid, container); });
                    };
                });

                container.querySelectorAll('[data-pname]').forEach(function (card) {
                    var pname = card.getAttribute('data-pname');
                    card.querySelectorAll('[data-gm]').forEach(function (gb) {
                        gb.onclick = function () {
                            api('/api/client/servers/' + uuid + '/comet/players/action', {
                                method: 'POST',
                                body: JSON.stringify({ action: 'gamemode', player: pname, value: gb.getAttribute('data-gm') })
                            }).then(function () { loadPlayersPanel(uuid, container); });
                        };
                    });
                    card.querySelector('.act-op').onclick = function () {
                        api('/api/client/servers/' + uuid + '/comet/players/action', {
                            method: 'POST',
                            body: JSON.stringify({ action: 'op', player: pname })
                        }).then(function () { loadPlayersPanel(uuid, container); });
                    };
                    card.querySelector('.act-kick').onclick = function () {
                        api('/api/client/servers/' + uuid + '/comet/players/action', {
                            method: 'POST',
                            body: JSON.stringify({ action: 'kick', player: pname, value: 'Kicked via Comet Panel' })
                        }).then(function () { loadPlayersPanel(uuid, container); });
                    };
                    card.querySelector('.act-ban').onclick = function () {
                        api('/api/client/servers/' + uuid + '/comet/players/action', {
                            method: 'POST',
                            body: JSON.stringify({ action: 'ban', player: pname, value: 'Banned via Comet Panel' })
                        }).then(function () { loadPlayersPanel(uuid, container); });
                    };
                });

                var addBtn = container.querySelector('#cn-pl-add');
                if (addBtn) addBtn.onclick = function () {
                    openModal('Add Player Entry',
                        '<label style="font-size:12px;">Target<select id="m-act" style="width:100%;margin-top:4px;padding:9px;border-radius:8px;background:#080c14;border:1px solid #1a2233;color:#f8fafc;"><option value="whitelist-add">Whitelist Add</option><option value="op">Promote Operator (OP)</option><option value="ban">Ban Username</option><option value="ban-ip">Ban IP</option></select></label>' +
                        '<label style="font-size:12px;">Username or IP<input id="m-val" style="width:100%;margin-top:4px;padding:9px;border-radius:8px;background:#080c14;border:1px solid #1a2233;color:#f8fafc;" placeholder="Notch" /></label>' +
                        '<div style="display:flex;justify-content:flex-end;gap:8px;"><button type="button" class="cn-btn" id="m-can">Cancel</button><button type="button" class="cn-btn light" id="m-go">Apply</button></div>',
                        function (b) {
                            b.querySelector('#m-can').onclick = closeModal;
                            b.querySelector('#m-go').onclick = function () {
                                var act = b.querySelector('#m-act').value;
                                var val = b.querySelector('#m-val').value.trim();
                                if (!val) return;
                                api('/api/client/servers/' + uuid + '/comet/players/action', {
                                    method: 'POST',
                                    body: JSON.stringify({ action: act, player: val, value: 'Added via Comet Panel' })
                                }).then(function () { closeModal(); loadPlayersPanel(uuid, container); });
                            };
                        }
                    );
                };
            }
            draw();
        }).catch(function (err) {
            container.innerHTML = '<div class="cn-mc-card"><div class="cn-mc-title">Unable to load Players</div><div class="cn-mc-sub">' + esc(err.message) + '</div></div>';
        });
    }

    // ---- LIVE WORLDS VIEW ----
    function loadWorldsPanel(uuid, container) {
        container.innerHTML = '<div class="cn-mc-card"><div class="cn-mc-sub">Scanning Minecraft world folders &amp; server.properties...</div></div>';
        api('/api/client/servers/' + uuid + '/comet/worlds').then(function (data) {
            var worlds = data.worlds || [];
            container.innerHTML =
                '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px;">' +
                    '<div><div style="font-size:18px;font-weight:700;">Worlds</div>' +
                    '<div style="font-size:12.5px;color:var(--cn-muted);">Reads container level.dat folders &amp; updates server.properties + live gamerules</div></div>' +
                '</div>' +
                '<div class="cn-mc-card-grid">' + (worlds.length ? worlds.map(function (w) {
                    return '<div class="cn-mc-card">' +
                        '<div class="cn-mc-card-top"><div class="cn-mc-id">' +
                            '<div class="cn-mc-meta"><div class="cn-mc-title">' + esc(w.name) + ' <span class="cn-badge green">' + esc(w.env) + '</span>' +
                                (w.is_default ? ' <span class="cn-badge cyan">Default</span>' : '') +
                            '</div><div class="cn-mc-sub">Difficulty: ' + esc(w.difficulty) + ' &bull; Seed: ' + esc(w.seed) + '</div></div>' +
                        '</div></div>' +
                        '<div class="cn-mc-foot">' +
                            '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
                                (!w.is_default ? '<button type="button" class="cn-btn act-def" data-w="' + esc(w.name) + '">Set Default</button>' : '') +
                                '<button type="button" class="cn-btn act-bk" data-w="' + esc(w.name) + '">Backup Snapshot</button>' +
                            '</div>' +
                            '<div style="display:flex;gap:6px;">' +
                                '<button type="button" class="cn-btn light act-cfg" data-w="' + esc(w.name) + '">Settings</button>' +
                                (!w.is_default ? '<button type="button" class="cn-btn danger act-del" data-w="' + esc(w.name) + '">Delete</button>' : '') +
                            '</div>' +
                        '</div></div>';
                }).join('') : '<div class="cn-mc-card"><div class="cn-mc-sub">No generated world folders containing level.dat found yet. Start the server once to generate the world.</div></div>') + '</div>';

            container.querySelectorAll('.act-bk').forEach(function (b) {
                b.onclick = function () {
                    b.disabled = true; b.textContent = 'Compressing...';
                    api('/api/client/servers/' + uuid + '/comet/worlds/backup', {
                        method: 'POST', body: JSON.stringify({ world: b.getAttribute('data-w') })
                    }).then(function () { b.textContent = 'Saved tar.gz'; }).catch(function () { b.textContent = 'Failed'; });
                };
            });

            container.querySelectorAll('.act-def').forEach(function (b) {
                b.onclick = function () {
                    var firstW = worlds[0] || {};
                    api('/api/client/servers/' + uuid + '/comet/worlds/configure', {
                        method: 'POST',
                        body: JSON.stringify({
                            difficulty: firstW.difficulty || 'Normal',
                            pvp: firstW.pvp !== false,
                            enable_command_block: Boolean(firstW.cmd_blocks),
                            keep_inventory: false,
                            default_world: b.getAttribute('data-w')
                        })
                    }).then(function () { loadWorldsPanel(uuid, container); });
                };
            });

            container.querySelectorAll('.act-del').forEach(function (b) {
                b.onclick = function () {
                    api('/api/client/servers/' + uuid + '/comet/worlds/delete', {
                        method: 'POST', body: JSON.stringify({ world: b.getAttribute('data-w') })
                    }).then(function () { loadWorldsPanel(uuid, container); });
                };
            });

            container.querySelectorAll('.act-cfg').forEach(function (b) {
                var wObj = worlds.find(function (x) { return x.name === b.getAttribute('data-w'); }) || {};
                b.onclick = function () {
                    openModal('World Settings — ' + wObj.name,
                        '<label style="font-size:12px;">Difficulty<select id="w-diff" style="width:100%;margin-top:4px;padding:9px;border-radius:8px;background:#080c14;border:1px solid #1a2233;color:#f8fafc;">' +
                        ['Peaceful', 'Easy', 'Normal', 'Hard'].map(function (d) { return '<option ' + (wObj.difficulty === d ? 'selected' : '') + '>' + d + '</option>'; }).join('') +
                        '</select></label>' +
                        '<label style="display:flex;justify-content:space-between;font-size:13px;"><span>Enable PvP</span><input type="checkbox" id="w-pvp" ' + (wObj.pvp ? 'checked' : '') + ' /></label>' +
                        '<label style="display:flex;justify-content:space-between;font-size:13px;"><span>Command Blocks</span><input type="checkbox" id="w-cmd" ' + (wObj.cmd_blocks ? 'checked' : '') + ' /></label>' +
                        '<label style="display:flex;justify-content:space-between;font-size:13px;"><span>Gamerule: keepInventory</span><input type="checkbox" id="w-keep" /></label>' +
                        '<div style="display:flex;justify-content:flex-end;gap:8px;"><button type="button" class="cn-btn" id="m-can">Cancel</button><button type="button" class="cn-btn light" id="m-go">Save</button></div>',
                        function (bd) {
                            bd.querySelector('#m-can').onclick = closeModal;
                            bd.querySelector('#m-go').onclick = function () {
                                api('/api/client/servers/' + uuid + '/comet/worlds/configure', {
                                    method: 'POST',
                                    body: JSON.stringify({
                                        difficulty: bd.querySelector('#w-diff').value,
                                        pvp: bd.querySelector('#w-pvp').checked,
                                        enable_command_block: bd.querySelector('#w-cmd').checked,
                                        keep_inventory: bd.querySelector('#w-keep').checked
                                    })
                                }).then(function () { closeModal(); loadWorldsPanel(uuid, container); });
                            };
                        }
                    );
                };
            });
        }).catch(function (err) {
            container.innerHTML = '<div class="cn-mc-card"><div class="cn-mc-sub">' + esc(err.message) + '</div></div>';
        });
    }

    // ---- LIVE MODRINTH + WINGS PLUGINS VIEW ----
    function loadPluginsPanel(uuid, container) {
        var mode = 'installed';
        var query = '';

        function renderInstalled() {
            container.innerHTML = '<div class="cn-mc-card"><div class="cn-mc-sub">Reading /plugins directory from Wings...</div></div>';
            api('/api/client/servers/' + uuid + '/comet/plugins/installed').then(function (data) {
                var list = data.plugins || [];
                container.innerHTML =
                    '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px;">' +
                        '<div><div style="font-size:18px;font-weight:700;">Plugins</div>' +
                        '<div style="font-size:12.5px;color:var(--cn-muted);">Manage installed jars and install directly from Modrinth</div></div>' +
                        '<div style="display:flex;gap:6px;">' +
                            '<button type="button" class="cn-mc-nav-pill active" data-plm="installed">Installed (' + list.length + ')</button>' +
                            '<button type="button" class="cn-mc-nav-pill" data-plm="browse">Modrinth Browser</button>' +
                        '</div>' +
                    '</div>' +
                    '<div class="cn-mc-card-grid">' + (list.length ? list.map(function (p) {
                        return '<div class="cn-mc-card">' +
                            '<div class="cn-mc-card-top"><div class="cn-mc-meta">' +
                                '<div class="cn-mc-title">' + esc(p.name) + ' <span class="cn-badge">v' + esc(p.version) + '</span> <span class="cn-badge ' + (p.enabled ? 'green' : '') + '">' + (p.enabled ? 'Enabled' : 'Disabled') + '</span></div>' +
                                '<div class="cn-mc-sub">' + esc(p.file) + '</div>' +
                            '</div></div>' +
                            '<div class="cn-mc-foot">' +
                                '<button type="button" class="cn-btn act-tog" data-f="' + esc(p.file) + '">' + (p.enabled ? 'Disable' : 'Enable') + '</button>' +
                                '<button type="button" class="cn-btn danger act-del" data-f="' + esc(p.file) + '">Delete</button>' +
                            '</div></div>';
                    }).join('') : '<div class="cn-mc-card"><div class="cn-mc-sub">No plugin jars installed yet. Open the Modrinth Browser tab to 1-click install plugins!</div></div>') + '</div>';

                container.querySelector('[data-plm="browse"]').onclick = function () { mode = 'browse'; renderBrowser(); };
                container.querySelectorAll('.act-tog').forEach(function (b) {
                    b.onclick = function () {
                        api('/api/client/servers/' + uuid + '/comet/plugins/toggle', {
                            method: 'POST', body: JSON.stringify({ file: b.getAttribute('data-f') })
                        }).then(renderInstalled);
                    };
                });
                container.querySelectorAll('.act-del').forEach(function (b) {
                    b.onclick = function () {
                        api('/api/client/servers/' + uuid + '/comet/plugins/delete', {
                            method: 'POST', body: JSON.stringify({ file: b.getAttribute('data-f') })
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
                        }).then(function () {
                            b.textContent = 'Installed';
                        }).catch(function () {
                            b.textContent = 'Error'; b.disabled = false;
                        });
                    };
                });
            });
        }

        if (mode === 'installed') renderInstalled(); else renderBrowser();
    }

    function checkRouteChange() {
        enhanceNavbar();
        enhanceServerCards();
        var nextUuid = parseServerUuid();
        if (!nextUuid) {
            currentServerUuid = null;
            currentIsMinecraft = false;
            unmountMcUI();
            return;
        }
        if (nextUuid !== currentServerUuid) {
            currentServerUuid = nextUuid;
            currentIsMinecraft = false;
            unmountMcUI();
            api('/api/client/servers/' + nextUuid + '/comet/status').then(function (res) {
                if (!res || parseServerUuid() !== nextUuid) return;
                // Apply matching Egg banner tint to console/server top card (egg_type overrides generic heuristics)
                var customBanners = cfg.egg_banners || {};
                var matchText = ((res.egg_name || '') + ' ' + (res.nest_name || '') + ' ' + (res.egg_type || '')).toLowerCase();
                var heroUrl = '';
                Object.keys(customBanners).forEach(function (k) {
                    if (!heroUrl && k && matchText.indexOf(k.toLowerCase()) !== -1) heroUrl = customBanners[k];
                });
                if (!heroUrl) {
                    if (res.egg_type === 'minecraft') heroUrl = INBUILT_BANNERS.mc;
                    else if (res.egg_type === 'python') heroUrl = INBUILT_BANNERS.py;
                    else if (res.egg_type === 'nodejs') heroUrl = INBUILT_BANNERS.js;
                    else heroUrl = resolveBannerForText(matchText);
                }
                if (heroUrl) {
                    var topBox = document.querySelector('#app [class*="ServerConsole"] > div:first-child, #app main [class*="TitledGreyBox"], #app main [class*="ContentBox"]');
                    if (topBox) {
                        topBox.style.backgroundImage = 'linear-gradient(90deg, rgba(10,14,22,0.93) 0%, rgba(10,14,22,0.74) 60%, rgba(10,14,22,0.54) 100%), url("' + heroUrl.replace(/"/g, '\\"') + '")';
                        topBox.style.backgroundSize = 'cover';
                        topBox.style.backgroundPosition = 'center';
                    }
                }
                if (res.is_minecraft) {
                    currentIsMinecraft = true;
                    setTimeout(function () { mountMcToolbar(nextUuid); }, 180);
                }
            }).catch(function () {});
        } else if (currentIsMinecraft && !document.getElementById('cn-mc-toolbar-strip')) {
            mountMcToolbar(nextUuid);
        }
    }

    var GOOGLE_OAUTH_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">' +
        '<path fill="#EA4335" d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"/>' +
        '<path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"/>' +
        '<path fill="#FBBC05" d="M5.3 14.8c-.2-.8-.4-1.6-.4-2.5s.1-1.7.4-2.5L1.6 7C.6 9 0 11.2 0 13.5s.6 4.5 1.6 6.5l3.7-2.8z"/>' +
        '<path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.8C3.5 21.4 7.4 24 12 24z"/>' +
        '</svg>';

    var DISCORD_OAUTH_SVG = '<svg width="17" height="17" viewBox="0 0 24 24" fill="#5865F2" aria-hidden="true">' +
        '<path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3a13.8 13.8 0 0 0-.6 1.3 18.4 18.4 0 0 0-5.6 0A13.8 13.8 0 0 0 8.6 3a19.7 19.7 0 0 0-4.9 1.4C.6 9-.2 13.5.2 18a19.9 19.9 0 0 0 6 3 14.5 14.5 0 0 0 1.3-2.1 12.8 12.8 0 0 1-2-.9l.5-.4a14.2 14.2 0 0 0 12 0l.5.4a12.8 12.8 0 0 1-2 .9A14.5 14.5 0 0 0 17.8 21a19.9 19.9 0 0 0 6-3c.5-5.2-.8-9.7-3.5-13.6zM8.1 15.3c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4c1.2 0 2.1 1.1 2.1 2.4s-.9 2.4-2.1 2.4zm7.8 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4c1.2 0 2.1 1.1 2.1 2.4s-.9 2.4-2.1 2.4z"/>' +
        '</svg>';

    function consumeOAuthBanner() {
        try {
            var q = new URLSearchParams(window.location.search);
            var err = q.get('comet_oauth_error');
            var linked = q.get('comet_oauth_linked');
            if (!err && !linked) return null;
            q.delete('comet_oauth_error');
            q.delete('comet_oauth_linked');
            var nextUrl = window.location.pathname + (q.toString() ? '?' + q.toString() : '') + window.location.hash;
            history.replaceState(null, '', nextUrl);
            return err ? { type: 'error', text: err } : { type: 'success', text: linked.charAt(0).toUpperCase() + linked.slice(1) + ' account linked successfully.' };
        } catch (e) {
            return null;
        }
    }

    var pendingOAuthNotice = consumeOAuthBanner();

    function enhanceAuthPage() {
        if (!window.location.pathname.startsWith('/auth/login')) return;
        var oauthCfg = cfg.oauth || {};
        var hasGoogle = !!oauthCfg.google;
        var hasDiscord = !!oauthCfg.discord;
        if (!hasGoogle && !hasDiscord && !pendingOAuthNotice) return;

        var form = document.querySelector('#app form');
        if (!form || !form.parentNode || document.getElementById('cn-oauth-auth-box')) return;

        var box = document.createElement('div');
        box.id = 'cn-oauth-auth-box';

        var html = '';
        if (pendingOAuthNotice) {
            html += '<div class="cn-oauth-alert ' + pendingOAuthNotice.type + '">' + esc(pendingOAuthNotice.text) + '</div>';
        }
        if (hasGoogle || hasDiscord) {
            html += '<div class="cn-oauth-divider"><span>or continue with</span></div>';
            html += '<div class="cn-oauth-grid' + (hasGoogle && hasDiscord ? '' : ' single') + '">';
            if (hasGoogle) {
                html += '<a class="cn-oauth-btn" href="/comet-oauth/google/redirect">' + GOOGLE_OAUTH_SVG + '<span>Google</span></a>';
            }
            if (hasDiscord) {
                html += '<a class="cn-oauth-btn" href="/comet-oauth/discord/redirect">' + DISCORD_OAUTH_SVG + '<span>Discord</span></a>';
            }
            html += '</div>';
        }
        box.innerHTML = html;
        form.parentNode.appendChild(box);
    }

    var loadingAccountOAuth = false;
    function enhanceAccountPage() {
        if (window.location.pathname !== '/account') return;
        var oauthCfg = cfg.oauth || {};
        if (!oauthCfg.google && !oauthCfg.discord) return;
        if (document.getElementById('cn-account-oauth-card') || loadingAccountOAuth) return;

        var host = document.querySelector('#app [class*="PageContentBlock"]') || document.querySelector('#app main') || document.getElementById('app');
        if (!host) return;

        loadingAccountOAuth = true;
        api('/comet-oauth/account').then(function (res) {
            loadingAccountOAuth = false;
            if (window.location.pathname !== '/account' || document.getElementById('cn-account-oauth-card')) return;
            var providers = (res && res.providers) || [];
            var enabledProviders = providers.filter(function (p) { return p.enabled; });
            if (!enabledProviders.length && !pendingOAuthNotice) return;

            var card = document.createElement('section');
            card.id = 'cn-account-oauth-card';
            card.className = 'cn-acc-oauth-card';

            function renderCard(list) {
                var noticeHtml = pendingOAuthNotice
                    ? '<div class="cn-oauth-alert ' + pendingOAuthNotice.type + '" style="margin-bottom:12px;">' + esc(pendingOAuthNotice.text) + '</div>'
                    : '';
                var rowsHtml = list.map(function (p) {
                    var icon = p.key === 'google' ? GOOGLE_OAUTH_SVG : DISCORD_OAUTH_SVG;
                    var actionBtn = p.linked
                        ? '<button type="button" class="cn-mc-nav-pill cn-unlink-oauth" data-provider="' + esc(p.key) + '">Disconnect</button>'
                        : '<a class="cn-mc-nav-pill active" href="/comet-oauth/' + esc(p.key) + '/redirect" style="text-decoration:none;">Connect</a>';
                    return '<div class="cn-acc-oauth-row">' +
                        '<div class="cn-acc-oauth-left">' +
                            '<div class="cn-oauth-logo-tile ' + esc(p.key) + '">' + icon + '</div>' +
                            '<div>' +
                                '<div style="font-size:13.5px;font-weight:700;">' + esc(p.name) + '</div>' +
                                '<div style="font-size:12px;color:var(--cn-muted);">' + (p.linked ? 'Linked as <strong style="color:#7dd3fc;">' + esc(p.handle || p.name) + '</strong>' : 'Not linked') + '</div>' +
                            '</div>' +
                        '</div>' +
                        actionBtn +
                    '</div>';
                }).join('');

                card.innerHTML =
                    '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:12px;">' +
                        '<div>' +
                            '<div style="font-size:15px;font-weight:700;">Connected Accounts</div>' +
                            '<div style="font-size:12px;color:var(--cn-muted);">Sign in faster using your linked Google or Discord identity.</div>' +
                        '</div>' +
                    '</div>' +
                    noticeHtml +
                    '<div style="display:flex;flex-direction:column;gap:10px;">' + rowsHtml + '</div>';

                card.querySelectorAll('.cn-unlink-oauth').forEach(function (btn) {
                    btn.onclick = function () {
                        var prov = btn.getAttribute('data-provider');
                        btn.disabled = true;
                        btn.textContent = 'Disconnecting...';
                        api('/comet-oauth/' + prov + '/unlink', { method: 'POST', body: '{}' }).then(function () {
                            list = list.map(function (item) {
                                return item.key === prov ? Object.assign({}, item, { linked: false, handle: null }) : item;
                            });
                            renderCard(list);
                        }).catch(function (err) {
                            pendingOAuthNotice = { type: 'error', text: err.message || 'Could not disconnect provider.' };
                            renderCard(list);
                        });
                    };
                });
            }

            renderCard(enabledProviders);
            host.appendChild(card);
        }).catch(function () {
            loadingAccountOAuth = false;
        });
    }

    // Hook SPA navigation + DOM mutations cleanly
    var observer = new MutationObserver(function () {
        enhanceNavbar();
        enhanceServerCards();
        enhanceAuthPage();
        enhanceAccountPage();
        if (currentIsMinecraft && currentServerUuid && !document.getElementById('cn-mc-toolbar-strip')) {
            mountMcToolbar(currentServerUuid);
        }
    });

    if (document.body) {
        observer.observe(document.body, { childList: true, subtree: true });
    }

    ['pushState', 'replaceState'].forEach(function (fn) {
        var orig = history[fn];
        history[fn] = function () {
            orig.apply(history, arguments);
            setTimeout(checkRouteChange, 120);
            setTimeout(enhanceAuthPage, 160);
            setTimeout(enhanceAccountPage, 180);
        };
    });
    window.addEventListener('popstate', function () {
        setTimeout(checkRouteChange, 120);
        setTimeout(enhanceAuthPage, 160);
        setTimeout(enhanceAccountPage, 180);
    });
    window.addEventListener('DOMContentLoaded', function () {
        checkRouteChange();
        enhanceAuthPage();
        enhanceAccountPage();
    });
    setTimeout(function () {
        checkRouteChange();
        enhanceAuthPage();
        enhanceAccountPage();
    }, 250);
})();
