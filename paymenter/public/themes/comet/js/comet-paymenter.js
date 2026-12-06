(function () {
    'use strict';

    function hideLoader() {
        var el = document.getElementById('cm-pay-loader');
        if (!el) return;
        setTimeout(function () {
            el.classList.add('is-hidden');
            setTimeout(function () {
                if (el && el.parentNode) el.parentNode.removeChild(el);
            }, 280);
        }, 550);
    }

    function initSpaceCanvas() {
        var c = document.getElementById('cm-pay-space');
        if (!c || c.getAttribute('data-cm-bound') === '1') return;
        c.setAttribute('data-cm-bound', '1');
        var ctx = c.getContext('2d');
        if (!ctx) return;

        var stars = [];
        function resize() {
            c.width = window.innerWidth;
            c.height = window.innerHeight;
            var count = Math.min(75, Math.max(28, Math.floor((c.width * c.height) / 22000)));
            stars = [];
            for (var i = 0; i < count; i++) {
                stars.push({
                    x: Math.random() * c.width,
                    y: Math.random() * c.height,
                    r: Math.random() * 1.4 + 0.3,
                    a: Math.random() * 0.55 + 0.15,
                    v: (Math.random() - 0.5) * 0.015
                });
            }
        }

        function draw() {
            if (!document.body.contains(c)) return;
            ctx.clearRect(0, 0, c.width, c.height);
            for (var i = 0; i < stars.length; i++) {
                var s = stars[i];
                s.a += s.v;
                if (s.a > 0.72 || s.a < 0.12) s.v = -s.v;
                ctx.fillStyle = 'rgba(186, 230, 253, ' + s.a.toFixed(2) + ')';
                ctx.beginPath();
                ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
                ctx.fill();
            }
            requestAnimationFrame(draw);
        }

        resize();
        window.addEventListener('resize', resize);
        requestAnimationFrame(draw);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
            hideLoader();
            initSpaceCanvas();
        });
    } else {
        hideLoader();
        initSpaceCanvas();
    }

    document.addEventListener('livewire:navigated', function () {
        var el = document.getElementById('cm-pay-loader');
        if (el) el.remove();
        initSpaceCanvas();
    });
})();
