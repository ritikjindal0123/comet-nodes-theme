(function () {
    'use strict';

    var prefersReducedMotion = false;
    try {
        prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) {}

    function hideLoader() {
        var el = document.getElementById('cm-pay-loader');
        if (!el) return;
        setTimeout(function () {
            el.classList.add('is-hidden');
            setTimeout(function () {
                if (el && el.parentNode) el.parentNode.removeChild(el);
            }, 300);
        }, 480);
    }

    function initSpaceCanvas() {
        var c = document.getElementById('cm-pay-space');
        if (!c || c.getAttribute('data-cm-bound') === '1') return;
        c.setAttribute('data-cm-bound', '1');
        var ctx = c.getContext('2d');
        if (!ctx) return;

        var stars = [];
        var comets = [];
        var nextCometAt = Date.now() + 2600;

        function resize() {
            c.width = window.innerWidth;
            c.height = window.innerHeight;
            var count = Math.min(85, Math.max(30, Math.floor((c.width * c.height) / 20000)));
            stars = [];
            for (var i = 0; i < count; i++) {
                stars.push({
                    x: Math.random() * c.width,
                    y: Math.random() * c.height,
                    r: Math.random() * 1.45 + 0.35,
                    a: Math.random() * 0.52 + 0.16,
                    v: (Math.random() - 0.5) * 0.014,
                    dx: (Math.random() - 0.5) * 0.04
                });
            }
        }

        function spawnComet() {
            var startX = Math.random() * c.width * 0.8 + c.width * 0.1;
            var startY = Math.random() * c.height * 0.35;
            var speed = 7 + Math.random() * 4;
            var angle = Math.PI * (0.2 + Math.random() * 0.12);
            comets.push({
                x: startX,
                y: startY,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                len: 70 + Math.random() * 55,
                life: 0,
                maxLife: 48
            });
        }

        function draw() {
            if (!document.body.contains(c)) return;
            ctx.clearRect(0, 0, c.width, c.height);

            for (var i = 0; i < stars.length; i++) {
                var s = stars[i];
                if (!prefersReducedMotion) {
                    s.a += s.v;
                    if (s.a > 0.72 || s.a < 0.14) s.v = -s.v;
                    s.x += s.dx;
                    if (s.x < 0) s.x = c.width;
                    if (s.x > c.width) s.x = 0;
                }
                ctx.fillStyle = 'rgba(186, 230, 253, ' + s.a.toFixed(2) + ')';
                ctx.beginPath();
                ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
                ctx.fill();
            }

            if (!prefersReducedMotion) {
                var now = Date.now();
                if (now >= nextCometAt && comets.length < 2) {
                    spawnComet();
                    nextCometAt = now + 4500 + Math.random() * 4500;
                }

                for (var j = comets.length - 1; j >= 0; j--) {
                    var cm = comets[j];
                    cm.x += cm.vx;
                    cm.y += cm.vy;
                    cm.life++;
                    var progress = cm.life / cm.maxLife;
                    var alpha = Math.sin(progress * Math.PI) * 0.48;
                    var mag = Math.hypot(cm.vx, cm.vy) || 1;
                    var tx = cm.x - (cm.vx / mag) * cm.len;
                    var ty = cm.y - (cm.vy / mag) * cm.len;

                    var grad = ctx.createLinearGradient(cm.x, cm.y, tx, ty);
                    grad.addColorStop(0, 'rgba(186, 230, 253, ' + alpha.toFixed(3) + ')');
                    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
                    ctx.strokeStyle = grad;
                    ctx.lineWidth = 1.6;
                    ctx.beginPath();
                    ctx.moveTo(cm.x, cm.y);
                    ctx.lineTo(tx, ty);
                    ctx.stroke();

                    if (cm.life >= cm.maxLife) {
                        comets.splice(j, 1);
                    }
                }
            }

            if (!prefersReducedMotion) {
                requestAnimationFrame(draw);
            }
        }

        resize();
        window.addEventListener('resize', resize);
        if (prefersReducedMotion) {
            draw();
        } else {
            requestAnimationFrame(draw);
        }
    }

    var revealObserver = null;

    function initAnimations() {
        var targets = document.querySelectorAll(
            '.cm-cat-card, .cm-plan-card, .cm-infra-card, .cm-tech-tile, .cm-service-card, .cm-invoice-card, .cm-dash-hero, .cm-card, [data-cm-reveal]'
        );
        if (!targets.length) return;

        if (prefersReducedMotion || typeof IntersectionObserver === 'undefined') {
            for (var k = 0; k < targets.length; k++) {
                targets[k].classList.add('cm-in');
            }
            return;
        }

        document.documentElement.classList.add('cm-anim-ready');

        if (revealObserver) {
            revealObserver.disconnect();
        }

        var visibleDelay = 0;
        revealObserver = new IntersectionObserver(
            function (entries) {
                var batchIndex = 0;
                entries.forEach(function (entry) {
                    if (entry.isIntersecting) {
                        var el = entry.target;
                        if (!el.classList.contains('cm-in')) {
                            var delay = Math.min(batchIndex * 45, 270);
                            el.style.transitionDelay = delay + 'ms';
                            requestAnimationFrame(function () {
                                el.classList.add('cm-in');
                            });
                            batchIndex++;
                        }
                        revealObserver.unobserve(el);
                    }
                });
            },
            { threshold: 0.06, rootMargin: '0px 0px -20px 0px' }
        );

        for (var i = 0; i < targets.length; i++) {
            var el = targets[i];
            if (el.classList.contains('cm-in')) continue;
            var rect = el.getBoundingClientRect();
            if (rect.top < window.innerHeight * 0.95) {
                el.style.transitionDelay = Math.min(visibleDelay * 45, 270) + 'ms';
                visibleDelay++;
                (function (targetEl) {
                    requestAnimationFrame(function () {
                        targetEl.classList.add('cm-in');
                    });
                })(el);
            } else {
                revealObserver.observe(el);
            }
        }
    }

    function boot() {
        hideLoader();
        initSpaceCanvas();
        initAnimations();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }

    document.addEventListener('livewire:navigated', function () {
        var el = document.getElementById('cm-pay-loader');
        if (el) el.remove();
        initSpaceCanvas();
        initAnimations();
    });
})();
