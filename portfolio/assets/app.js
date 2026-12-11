(function () {
    'use strict';

    var root = document.documentElement;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    var $ = function (s, c) { return (c || document).querySelector(s); };
    var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

    /* ---------- Rideau : chargement + transitions de page ---------- */
    var curtain = $('.curtain');
    var onReady = [];
    function open() {
        root.classList.add('ready');
        setTimeout(function () { onReady.forEach(function (fn) { fn(); }); }, reduce ? 0 : 280);
    }
    (function () {
        var first = false;
        try { first = !sessionStorage.getItem('seen'); sessionStorage.setItem('seen', '1'); } catch (e) {}
        if (!first || reduce || !curtain) { setTimeout(open, 40); return; }
        root.classList.add('first-visit');
        var count = $('.curtain-count'), start = Date.now(), dur = 900;
        var timer = setInterval(function () {
            var p = Math.min(1, (Date.now() - start) / dur);
            count.textContent = Math.round(p * 100);
            if (p === 1) { clearInterval(timer); setTimeout(open, 150); }
        }, 30);
    })();

    document.addEventListener('click', function (ev) {
        var a = ev.target.closest('a');
        if (!a || reduce || !curtain || ev.defaultPrevented) return;
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button !== 0) return;
        if (a.target === '_blank' || a.hasAttribute('download')) return;
        var url;
        try { url = new URL(a.href); } catch (e) { return; }
        if (url.origin !== location.origin || /\.pdf$/i.test(url.pathname)) return;
        if (url.pathname === location.pathname && url.search === location.search) return;
        ev.preventDefault();
        root.classList.remove('first-visit');
        curtain.style.transition = 'none';
        curtain.style.transform = 'translateY(100%)';
        void curtain.offsetHeight;
        curtain.style.transition = '';
        root.classList.remove('ready');
        curtain.style.transform = '';
        setTimeout(function () { location.href = a.href; }, 620);
    });
    window.addEventListener('pageshow', function (ev) { if (ev.persisted) root.classList.add('ready'); });

    /* ---------- Titres découpés mot par mot ---------- */
    $$('[data-split]').forEach(function (el) {
        var i = 0;
        function walk(node, out) {
            Array.prototype.slice.call(node.childNodes).forEach(function (ch) {
                if (ch.nodeType === 3) {
                    ch.textContent.split(/(\s+)/).forEach(function (tok) {
                        if (!tok) return;
                        if (/^\s+$/.test(tok)) { out.appendChild(document.createTextNode(' ')); return; }
                        var w = document.createElement('span'); w.className = 'w';
                        var wi = document.createElement('span'); wi.className = 'wi';
                        wi.style.setProperty('--i', i++);
                        wi.textContent = tok;
                        w.appendChild(wi); out.appendChild(w);
                    });
                } else if (ch.nodeName === 'BR') {
                    out.appendChild(ch.cloneNode(false));
                } else {
                    var shell = ch.cloneNode(false);
                    walk(ch, shell);
                    out.appendChild(shell);
                }
            });
        }
        var frag = document.createDocumentFragment();
        walk(el, frag);
        el.textContent = '';
        el.appendChild(frag);
    });

    /* ---------- Apparitions au scroll ---------- */
    $$('[data-stagger]').forEach(function (group) {
        Array.prototype.slice.call(group.children).forEach(function (child, idx) {
            if (!child.hasAttribute('data-reveal')) child.setAttribute('data-reveal', '');
            child.style.setProperty('--d', (idx * 0.09) + 's');
        });
    });

    function countUp(el) {
        var target = parseFloat(el.dataset.count), start = performance.now(), dur = 1600;
        (function tick(now) {
            var p = Math.min(1, (now - start) / dur);
            el.textContent = Math.round(target * (1 - Math.pow(2, -10 * p)) / (1 - Math.pow(2, -10)));
            if (p < 1) requestAnimationFrame(tick);
        })(start);
    }

    onReady.push(function () {
        var targets = $$('[data-reveal], [data-split], [data-count], [data-terminal]');
        if (!('IntersectionObserver' in window) || reduce) {
            targets.forEach(function (t) { t.classList.add('is-in'); if (t.dataset.count) t.textContent = t.dataset.count; if (t.hasAttribute('data-terminal')) runTerminal(t, true); });
            return;
        }
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (en) {
                if (!en.isIntersecting) return;
                var t = en.target;
                t.classList.add('is-in');
                if (t.dataset.count) countUp(t);
                if (t.hasAttribute('data-terminal')) runTerminal(t, false);
                io.unobserve(t);
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
        targets.forEach(function (t) { io.observe(t); });
    });

    /* ---------- Terminal animé ---------- */
    function runTerminal(el, instant) {
        var lines;
        try { lines = JSON.parse(el.dataset.terminal); } catch (e) { return; }
        var body = $('.window-body', el) || el;
        body.textContent = '';
        var li = 0;
        function next() {
            if (li >= lines.length) {
                var c = document.createElement('span'); c.className = 'caret'; body.appendChild(c);
                return;
            }
            var line = lines[li++], row = document.createElement('div');
            row.className = 't-' + line.t;
            body.appendChild(row);
            if (line.t !== 'cmd' || instant) {
                row.innerHTML = line.h || '';
                if (line.t === 'cmd') row.textContent = line.s;
                instant ? next() : setTimeout(next, 130);
                return;
            }
            var ci = 0;
            (function type() {
                row.textContent = line.s.slice(0, ++ci);
                if (ci < line.s.length) setTimeout(type, 38 + Math.random() * 40);
                else setTimeout(next, 380);
            })();
        }
        next();
    }

    /* ---------- Texte tapé en boucle ---------- */
    $$('[data-typed]').forEach(function (el) {
        var words;
        try { words = JSON.parse(el.dataset.typed); } catch (e) { return; }
        if (reduce) { el.textContent = words[0]; return; }
        var wi = 0, ci = 0, del = false;
        (function loop() {
            var word = words[wi];
            ci += del ? -1 : 1;
            el.textContent = word.slice(0, ci);
            var wait = del ? 45 : 85;
            if (!del && ci === word.length) { del = true; wait = 1700; }
            else if (del && ci === 0) { del = false; wi = (wi + 1) % words.length; wait = 350; }
            setTimeout(loop, wait);
        })();
    });

    /* ---------- Navigation ---------- */
    var nav = $('.nav'), bar = $('.scroll-bar'), lastY = 0, ticking = false;
    var parallax = $$('[data-parallax]');
    function onScroll() {
        var y = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight;
        if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? y / max : 0) + ')';
        if (nav) {
            nav.classList.toggle('scrolled', y > 30);
            if (!nav.classList.contains('nav-open')) nav.classList.toggle('hidden', y > 420 && y > lastY);
        }
        if (!reduce) {
            var vh = window.innerHeight;
            parallax.forEach(function (el) {
                var r = el.getBoundingClientRect();
                if (r.bottom < -200 || r.top > vh + 200) return;
                var off = (r.top + r.height / 2 - vh / 2) * parseFloat(el.dataset.parallax);
                el.style.transform = 'translate3d(0,' + off.toFixed(1) + 'px,0)';
            });
        }
        lastY = y;
        ticking = false;
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();

    var burger = $('.burger');
    if (burger) burger.addEventListener('click', function () {
        var isOpen = nav.classList.toggle('nav-open');
        burger.setAttribute('aria-expanded', isOpen);
    });

    /* ---------- Curseur, tilt, spotlight, boutons magnétiques ---------- */
    if (finePointer && !reduce) {
        var ring = $('.cursor-ring'), mx = 0, my = 0, rx = 0, ry = 0;
        document.addEventListener('pointermove', function (ev) {
            mx = ev.clientX; my = ev.clientY;
            ring.classList.add('on');
            ring.classList.toggle('hover', !!ev.target.closest('a, button, input, .tab'));
        });
        document.addEventListener('pointerleave', function () { ring.classList.remove('on'); });
        (function follow() {
            rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
            ring.style.transform = 'translate3d(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px,0)';
            requestAnimationFrame(follow);
        })();

        $$('.card').forEach(function (card) {
            var tilt = card.classList.contains('tilt');
            card.addEventListener('pointermove', function (ev) {
                var r = card.getBoundingClientRect();
                var px = (ev.clientX - r.left) / r.width, py = (ev.clientY - r.top) / r.height;
                card.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
                card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
                if (tilt) {
                    card.style.setProperty('--rx', ((0.5 - py) * 7).toFixed(2) + 'deg');
                    card.style.setProperty('--ry', ((px - 0.5) * 9).toFixed(2) + 'deg');
                }
            });
            card.addEventListener('pointerleave', function () {
                card.style.setProperty('--rx', '0deg');
                card.style.setProperty('--ry', '0deg');
            });
        });

        $$('.magnetic').forEach(function (btn) {
            btn.addEventListener('pointermove', function (ev) {
                var r = btn.getBoundingClientRect();
                var dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height / 2);
                btn.style.transform = 'translate(' + (dx * 0.28).toFixed(1) + 'px,' + (dy * 0.38).toFixed(1) + 'px)';
            });
            btn.addEventListener('pointerleave', function () { btn.style.transform = ''; });
        });
    }

    /* ---------- Constellation du hero ---------- */
    var canvas = $('.hero-canvas');
    if (canvas && canvas.getContext) {
        var ctx = canvas.getContext('2d'), W = 0, H = 0, pts = [], mouse = { x: -999, y: -999 }, running = false;
        function resize() {
            var dpr = Math.min(2, window.devicePixelRatio || 1);
            W = canvas.clientWidth; H = canvas.clientHeight;
            canvas.width = W * dpr; canvas.height = H * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            var n = Math.max(24, Math.min(95, Math.floor(W * H / 15000)));
            pts = [];
            for (var i = 0; i < n; i++) {
                pts.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 0.45, vy: (Math.random() - 0.5) * 0.45, r: 1 + Math.random() * 1.4, amber: Math.random() < 0.12 });
            }
        }
        function frame() {
            ctx.clearRect(0, 0, W, H);
            for (var i = 0; i < pts.length; i++) {
                var p = pts[i];
                p.x += p.vx; p.y += p.vy;
                if (p.x < 0 || p.x > W) p.vx *= -1;
                if (p.y < 0 || p.y > H) p.vy *= -1;
                var dm = Math.hypot(p.x - mouse.x, p.y - mouse.y);
                if (dm < 170) {
                    ctx.strokeStyle = 'rgba(255,178,36,' + (0.5 * (1 - dm / 170)).toFixed(3) + ')';
                    ctx.lineWidth = 1;
                    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
                    p.x += (p.x - mouse.x) / dm * 0.35; p.y += (p.y - mouse.y) / dm * 0.35;
                }
                for (var j = i + 1; j < pts.length; j++) {
                    var q = pts[j], d = Math.hypot(p.x - q.x, p.y - q.y);
                    if (d < 125) {
                        ctx.strokeStyle = 'rgba(46,230,200,' + (0.22 * (1 - d / 125)).toFixed(3) + ')';
                        ctx.lineWidth = 1;
                        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
                    }
                }
                ctx.fillStyle = p.amber ? 'rgba(255,178,36,0.9)' : 'rgba(46,230,200,0.75)';
                ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
            }
            if (running) requestAnimationFrame(frame);
        }
        resize();
        window.addEventListener('resize', resize);
        var hero = canvas.parentElement;
        hero.addEventListener('pointermove', function (ev) {
            var r = canvas.getBoundingClientRect();
            mouse.x = ev.clientX - r.left; mouse.y = ev.clientY - r.top;
        });
        hero.addEventListener('pointerleave', function () { mouse.x = mouse.y = -999; });
        if (reduce) frame();
        else if ('IntersectionObserver' in window) {
            new IntersectionObserver(function (en) {
                var vis = en[0].isIntersecting;
                if (vis && !running) { running = true; requestAnimationFrame(frame); }
                else if (!vis) running = false;
            }).observe(canvas);
        } else { running = true; frame(); }
    }

    /* ---------- Cours : coloration, onglets, copie, exécution PHP ---------- */
    function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    function highlight(text, lang) {
        var re, cls;
        if (lang === 'algo') {
            re = /("(?:[^"\\]|\\.)*")|\b(DEBUT|FIN|LIRE|AFFICHER|SI|ALORS|SINON|FINSI|MOD|RACINE)\b|\b(\d+(?:\.\d+)?)\b|(<-)/g;
            cls = ['s', 'k', 'n', 'v'];
        } else {
            re = /(\/\/[^\n]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(#include\b|<\?php|\?>)|(\$[A-Za-z_]\w*)|\b(int|float|double|void|return|if|else|echo|isset)\b|\b(printf|scanf|sqrt|main)\b|\b(\d+(?:\.\d+)?)\b/g;
            cls = ['c', 's', 'k', 'v', 'k', 'f', 'n'];
        }
        var out = '', last = 0, m;
        while ((m = re.exec(text))) {
            out += esc(text.slice(last, m.index));
            for (var g = 1; g < m.length; g++) {
                if (m[g] !== undefined) { out += '<span class="' + cls[g - 1] + '">' + esc(m[0]) + '</span>'; break; }
            }
            last = m.index + m[0].length;
        }
        return out + esc(text.slice(last));
    }

    $$('.exo').forEach(function (exo) {
        var tabs = $$('.tab', exo), panes = $$('.code', exo), pill = $('.tab-pill', exo);
        panes.forEach(function (p) {
            var code = $('code', p);
            code.innerHTML = highlight(code.textContent, p.dataset.lang);
        });
        function movePill() {
            var on = $('.tab.on', exo);
            if (!on || !pill) return;
            pill.style.width = on.offsetWidth + 'px';
            pill.style.transform = 'translateX(' + on.offsetLeft + 'px)';
        }
        tabs.forEach(function (tab) {
            tab.addEventListener('click', function () {
                tabs.forEach(function (t) { t.classList.toggle('on', t === tab); t.setAttribute('aria-selected', t === tab); });
                panes.forEach(function (p) { p.classList.toggle('on', p.dataset.lang === tab.dataset.lang); });
                movePill();
            });
        });
        movePill();
        window.addEventListener('resize', movePill);
        window.addEventListener('load', movePill);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(movePill);

        var copy = $('.copy', exo);
        if (copy) copy.addEventListener('click', function () {
            var txt = $('.code.on code', exo).textContent, label = $('span', copy);
            var done = function () { label.textContent = 'Copié !'; setTimeout(function () { label.textContent = 'Copier'; }, 1400); };
            if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done, function () {});
        });

        var form = $('form', exo), output = $('.output', exo), body = $('.output-body', exo), timer;
        function show(state, text) {
            clearTimeout(timer);
            output.className = 'output ' + state;
            if (reduce || state === 'busy') { body.textContent = text; return; }
            var i = 0;
            (function type() {
                body.textContent = text.slice(0, ++i);
                if (i < text.length) timer = setTimeout(type, 14);
            })();
        }
        if (form) form.addEventListener('submit', function (ev) {
            ev.preventDefault();
            show('busy', 'Exécution…');
            var d = calcLocal(new FormData(form));
            setTimeout(function () { show(d.ok ? 'ok' : 'err', '> ' + d.lignes.join('\n> ')); }, 250);
        });
    });

    var tocLinks = $$('.toc a');
    if (tocLinks.length && 'IntersectionObserver' in window) {
        var spy = new IntersectionObserver(function (entries) {
            entries.forEach(function (en) {
                if (!en.isIntersecting) return;
                tocLinks.forEach(function (l) { l.classList.toggle('on', l.getAttribute('href') === '#' + en.target.id); });
            });
        }, { rootMargin: '-25% 0px -65% 0px' });
        $$('.exo[id], #referentiel').forEach(function (s) { spy.observe(s); });
    }
})();

/* Version GitHub Pages : même logique que calc.php, exécutée dans le navigateur. */
function calcLocal(fd) {
    function R(ok, l) { return { ok: ok, lignes: [].concat(l) }; }
    function fmt(x) { return (Math.round(x * 100) / 100).toString().replace('.', ','); }
    function fr2(x) { return x.toFixed(2).replace('.', ','); }
    var err = null;
    function n(k) {
        var v = String(fd.get(k) || '').trim().replace(',', '.');
        if (v === '' || isNaN(v)) { err = 'Merci de remplir tous les champs avec des nombres.'; return 0; }
        return parseFloat(v);
    }
    var ex = fd.get('exercice'), a, b, c, d;
    switch (ex) {
        case 'moyenne':
            a = n('n1'); b = n('n2'); c = n('n3'); if (err) return R(false, err);
            if ([a, b, c].some(function (x) { return x < 0 || x > 20; })) return R(false, 'Chaque note doit être comprise entre 0 et 20.');
            return R(true, 'La moyenne est de : ' + fr2((a + b + c) / 3) + ' / 20.');
        case 'rectangle':
            a = n('lg'); b = n('lr'); if (err) return R(false, err);
            if (a < 0 || b < 0) return R(false, 'Les dimensions doivent être positives.');
            return R(true, ['Surface : ' + fmt(a * b), 'Périmètre : ' + fmt(2 * (a + b))]);
        case 'salaire':
            a = n('nh'); b = n('th'); if (err) return R(false, err);
            if (a < 0 || b < 0) return R(false, 'Les valeurs doivent être positives.');
            return R(true, 'Le salaire est de : ' + fr2(a * b) + ' €');
        case 'temps':
            a = Math.trunc(n('h')); b = Math.trunc(n('m')); c = Math.trunc(n('s')); if (err) return R(false, err);
            if (a < 0 || b < 0 || b > 59 || c < 0 || c > 59) return R(false, 'Durée invalide : minutes et secondes entre 0 et 59.');
            return R(true, a + ' h ' + b + ' min ' + c + ' s = ' + (a * 3600 + b * 60 + c) + ' secondes');
        case 'premier_degre':
            a = n('a'); b = n('b'); if (err) return R(false, err);
            if (a !== 0) return R(true, 'La solution est x = ' + fmt(-b / a));
            return R(true, b === 0 ? 'Tous les réels sont solutions' : 'Pas de solution');
        case 'second_degre':
            a = n('a'); b = n('b'); c = n('c'); if (err) return R(false, err);
            if (a === 0) return R(false, "a = 0 : ce n'est pas une équation du second degré.");
            d = b * b - 4 * a * c;
            if (d > 0) return R(true, ['Δ = ' + fmt(d) + ' > 0 : deux solutions', 'x1 = ' + fmt((-b - Math.sqrt(d)) / (2 * a)) + '   x2 = ' + fmt((-b + Math.sqrt(d)) / (2 * a))]);
            if (d === 0) return R(true, ['Δ = 0 : solution double', 'x = ' + fmt(-b / (2 * a))]);
            return R(true, ['Δ = ' + fmt(d) + ' < 0', 'Pas de solution réelle']);
        case 'pair_impair':
            a = n('nombre'); if (err) return R(false, err);
            if (a !== Math.floor(a)) return R(false, 'Merci de saisir un nombre entier.');
            return R(true, 'Le nombre ' + a + ' est ' + (a % 2 === 0 ? 'pair' : 'impair'));
    }
    return R(false, 'Exercice inconnu.');
}
