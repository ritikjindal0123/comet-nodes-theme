/* ==========================================================================
   Comet Nodes — Animated Starfield & Passing Comets Background
   Renders behind the auth card on #cn-space-bg canvas.
   ========================================================================== */
(function () {
    var canvas = document.getElementById('cn-space-bg');
    if (!canvas || !canvas.getContext) return;

    var ctx = canvas.getContext('2d');
    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var width = 0, height = 0, dpr = 1;
    var stars = [];
    var comets = [];
    var frameTick = 0;

    function resizeCanvas() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function initStars() {
        stars = [];
        var count = Math.min(85, Math.floor((width * height) / 14000));
        for (var i = 0; i < count; i++) {
            stars.push({
                x: Math.random() * width,
                y: Math.random() * height,
                r: Math.random() * 1.2 + 0.35,
                alpha: Math.random() * 0.55 + 0.15,
                twinkleSpeed: Math.random() * 0.015 + 0.004,
                phase: Math.random() * Math.PI * 2,
                vx: Math.random() * 0.06 + 0.02,
                vy: Math.random() * 0.06 + 0.02
            });
        }
    }

    function spawnComet() {
        var fromTop = Math.random() > 0.4;
        var startX = fromTop ? Math.random() * (width * 0.75) : -60;
        var startY = fromTop ? -40 : Math.random() * (height * 0.55);
        var speed = Math.random() * 2.2 + 2.6;
        comets.push({
            x: startX,
            y: startY,
            vx: speed,
            vy: speed * 0.92,
            len: Math.random() * 75 + 65,
            alpha: 0,
            maxAlpha: Math.random() * 0.35 + 0.35,
            life: 0,
            maxLife: Math.random() * 110 + 110
        });
    }

    function drawBg() {
        ctx.clearRect(0, 0, width, height);

        for (var i = 0; i < stars.length; i++) {
            var s = stars[i];
            if (!reducedMotion) {
                s.x += s.vx;
                s.y += s.vy;
                s.phase += s.twinkleSpeed;
                if (s.x > width + 4) s.x = -4;
                if (s.y > height + 4) s.y = -4;
            }
            var a = s.alpha * (0.65 + 0.35 * Math.sin(s.phase));
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(210, 235, 255, ' + a.toFixed(3) + ')';
            ctx.fill();
        }

        if (!reducedMotion) {
            frameTick++;
            if (frameTick % 160 === 0 && comets.length < 3) {
                spawnComet();
            }

            for (var c = comets.length - 1; c >= 0; c--) {
                var cm = comets[c];
                cm.x += cm.vx;
                cm.y += cm.vy;
                cm.life++;

                var progress = cm.life / cm.maxLife;
                if (progress < 0.2) {
                    cm.alpha = (progress / 0.2) * cm.maxAlpha;
                } else if (progress > 0.75) {
                    cm.alpha = ((1 - progress) / 0.25) * cm.maxAlpha;
                } else {
                    cm.alpha = cm.maxAlpha;
                }

                var mag = Math.hypot(cm.vx, cm.vy);
                var tx = cm.x - (cm.vx / mag) * cm.len;
                var ty = cm.y - (cm.vy / mag) * cm.len;

                var grad = ctx.createLinearGradient(tx, ty, cm.x, cm.y);
                grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
                grad.addColorStop(0.65, 'rgba(56, 189, 248, ' + (cm.alpha * 0.45).toFixed(3) + ')');
                grad.addColorStop(1, 'rgba(224, 242, 254, ' + cm.alpha.toFixed(3) + ')');

                ctx.beginPath();
                ctx.moveTo(tx, ty);
                ctx.lineTo(cm.x, cm.y);
                ctx.strokeStyle = grad;
                ctx.lineWidth = 1.6;
                ctx.lineCap = 'round';
                ctx.stroke();

                ctx.beginPath();
                ctx.arc(cm.x, cm.y, 1.8, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(255, 255, 255, ' + cm.alpha.toFixed(3) + ')';
                ctx.fill();

                if (cm.life >= cm.maxLife || cm.x > width + 100 || cm.y > height + 100) {
                    comets.splice(c, 1);
                }
            }
            requestAnimationFrame(drawBg);
        }
    }

    resizeCanvas();
    initStars();
    if (!reducedMotion) {
        setTimeout(spawnComet, 900);
    }
    drawBg();
    window.addEventListener('resize', function () {
        resizeCanvas();
        initStars();
        if (reducedMotion) drawBg();
    });
})();
