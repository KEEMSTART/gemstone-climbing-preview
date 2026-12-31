/* Gemstone Climbing Center. Everything here adds to pages that already work without it. */
(function () {
  'use strict';
  var $ = function (q, r) { return (r || document).querySelector(q); }, $$ = function (q, r) { return Array.prototype.slice.call((r || document).querySelectorAll(q)); };

  // ── Opening hours, in Twin Falls time. Same hours as the Hours page. ──
  var WEEK = [[12, 17], [10, 21], [10, 21], [10, 21], [10, 21], [10, 21], [10, 20]], DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function nth(y, m, wd, n) { var f = new Date(Date.UTC(y, m, 1)).getUTCDay(); return 1 + (wd - f + 7) % 7 + (n - 1) * 7; }
  function easter(y) { var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return [Math.floor(n / 31) - 1, n % 31 + 1]; }
  function hoursOn(y, m, d) {
    var is = function (a, b) { return m === a && d === b; }, wd = new Date(Date.UTC(y, m, d)).getUTCDay(), E = easter(y), may = nth(y, 4, 1, 5); if (may > 31) may -= 7;
    if (is(E[0], E[1])) return { why: 'Easter' }; if (is(4, may)) return { why: 'Memorial Day' }; if (is(6, 4)) return { why: 'July 4th' }; if (is(8, nth(y, 8, 1, 1))) return { why: 'Labor Day' };
    if (is(10, nth(y, 10, 4, 4))) return { why: 'Thanksgiving' }; if (is(11, 25)) return { why: 'Christmas' }; if (is(11, 31)) return { why: 'New Year’s Eve' };
    if (is(11, 24)) return { a: 10, z: 14, why: 'Christmas Eve' }; if (is(0, 1)) return { a: 12, z: 20, why: 'New Year’s Day' };
    return { a: WEEK[wd][0], z: WEEK[wd][1] };
  }
  function clock(date) {
    var o = {}; new Intl.DateTimeFormat('en-US', { timeZone: 'America/Boise', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(date).forEach(function (p) { o[p.type] = +p.value; });
    return { y: o.year, m: o.month - 1, d: o.day, h: o.hour + o.minute / 60, wd: new Date(Date.UTC(o.year, o.month - 1, o.day)).getUTCDay() };
  }
  var fmt = function (h) { return (h % 12 || 12) + (h < 12 ? 'am' : 'pm'); };
  function status(date) {
    var c = clock(date || new Date()), t = hoursOn(c.y, c.m, c.d);
    if (t.z && c.h >= t.a && c.h < t.z) return { open: true, text: 'Open now until ' + fmt(t.z), c: c };
    if (t.z && c.h < t.a) return { open: false, text: 'Opens today at ' + fmt(t.a), c: c };
    var lead = !t.z ? 'Closed today for ' + t.why + '.' : 'Closed for the day.';
    for (var i = 1; i < 9; i++) { var n = new Date(Date.UTC(c.y, c.m, c.d + i)), q = hoursOn(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()); if (q.z) return { open: false, text: lead + ' Opens ' + (i === 1 ? 'tomorrow' : DAYS[n.getUTCDay()]) + ' at ' + fmt(q.a), c: c }; }
    return { open: false, text: lead, c: c };
  }
  window.GemHours = { status: status, hoursOn: hoursOn };

  function init() {
    var ac = new AbortController(), done = [], on = function (t, e, f, o) { if (t) t.addEventListener(e, f, Object.assign({ signal: ac.signal }, o || {})); };
    var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Menu
    var top = $('.top'), menu = $('.menu');
    if (menu) {
      var set = function (o) { top.classList.toggle('open', o); menu.setAttribute('aria-expanded', o); $('span', menu).textContent = o ? 'Close' : 'Menu'; };
      on(menu, 'click', function () { set(!top.classList.contains('open')); });
      on(document, 'keydown', function (e) { if (e.key === 'Escape' && top.classList.contains('open')) { set(false); menu.focus(); } });
      on(document, 'click', function (e) { if (!top.contains(e.target)) set(false); }); $$('.nav a').forEach(function (a) { on(a, 'click', function () { set(false); }); });
    }

    // Open or closed right now
    var st = status(); $$('[data-status]').forEach(function (el) { el.textContent = st.text; el.classList.toggle('is-open', st.open); el.hidden = false; });
    var bar = $('.hours tr[data-days~="' + st.c.wd + '"] .span'), today = hoursOn(st.c.y, st.c.m, st.c.d);
    if (bar && !today.why && st.c.h >= 6 && st.c.h <= 21) { var pin = document.createElement('b'); pin.title = 'Now'; bar.style.setProperty('--now', st.c.h.toFixed(2)); bar.appendChild(pin); }

    // The rope runs, and the belayer keeps up with it
    var rope = $('.rope i'), arm = $('.belay .arm');
    if (rope && !calm) { var due = 0, run = function () { due = 0; var y = window.scrollY; rope.style.transform = 'translateY(' + (y * .4 % 23).toFixed(1) + 'px)'; if (arm) arm.style.setProperty('--pull', (Math.sin(y / 46) * 9).toFixed(1) + 'deg'); }; on(window, 'scroll', function () { if (!due) due = requestAnimationFrame(run); }, { passive: true }); }

    // Holds get bolted on once, when their section arrives
    var groups = $$('.bolts');
    if (!('IntersectionObserver' in window)) groups.forEach(function (g) { g.classList.add('on'); });
    else { var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); } }); }, { threshold: .12 }); groups.forEach(function (g) { io.observe(g); }); done.push(function () { io.disconnect(); }); }

    // Home: the wall you can climb
    var cv = $('.wallhero canvas');
    if (cv && window.GemWall) {
      var hint = $('.hint'), wall = window.GemWall(cv, { avoid: function () { return $$('.wallhero__copy, .hint'); }, onClimb: function () { if (hint) hint.textContent = 'Keep going'; } });
      on(hint, 'click', function () { wall.up(); hint.textContent = 'Keep going'; }); done.push(wall.stop);
    }

    // Photo strip: drag with a mouse, swipe on a phone, or use the arrows
    $$('.strip').forEach(function (s) {
      var bar = s.parentNode.querySelector('.arrows'), b = bar ? $$('button', bar) : [], raf = 0;
      var ends = function () { if (b[0]) { b[0].disabled = s.scrollLeft < 8; b[1].disabled = s.scrollLeft > s.scrollWidth - s.clientWidth - 8; } };
      b.forEach(function (k, i) { on(k, 'click', function () { s.scrollBy({ left: (i ? 1 : -1) * s.clientWidth * .7, behavior: calm ? 'auto' : 'smooth' }); }); });
      on(s, 'scroll', ends, { passive: true }); on(window, 'load', ends); ends();
      var x0, l0, vx, tl, xl;
      on(s, 'pointerdown', function (e) { if (e.pointerType !== 'mouse' || e.button) return; cancelAnimationFrame(raf); x0 = xl = e.clientX; l0 = s.scrollLeft; vx = 0; tl = performance.now(); s.setPointerCapture(e.pointerId); s.classList.add('drag'); });
      on(s, 'pointermove', function (e) { if (x0 == null) return; s.scrollLeft = l0 - (e.clientX - x0); var t = performance.now(); if (e.clientX !== xl) { vx = (e.clientX - xl) / Math.max(8, t - tl); xl = e.clientX; tl = t; } });
      var end = function (e) { if (x0 == null) return; x0 = null; if (e.type === 'pointercancel' || calm || performance.now() - tl > 50) { s.classList.remove('drag'); return; } var last = performance.now(); (function glide(n) { var dt = Math.min(32, n - last); last = n; s.scrollLeft -= vx * dt; vx *= Math.pow(.9955, dt); if (Math.abs(vx) > .03) raf = requestAnimationFrame(glide); else s.classList.remove('drag'); }(last)); };
      on(s, 'pointerup', end); on(s, 'pointercancel', end); done.push(function () { cancelAnimationFrame(raf); });
    });

    // Add up a visit
    var calc = $('.calc');
    if (calc) {
      var N = { adult: 1, youth: 0, tot: 0, gear: 1 }, P = { adult: 16, youth: 14, tot: 0, gear: 7 }, sum = $('.total output', calc), msg = $('.calc__msg', calc), prev = null;
      var draw = function () {
        var free = Math.min(N.tot, N.adult), total = N.adult * P.adult + N.youth * P.youth + N.gear * P.gear;
        Object.keys(N).forEach(function (k) { var r = $('[data-k="' + k + '"]', calc); $('output', r).textContent = N[k]; $('button', r).disabled = N[k] <= 0; $$('button', r)[1].disabled = N[k] >= 20; });
        msg.textContent = N.tot > free ? 'Kids 3 and under are free one-to-one with a paid adult. Call us about ' + (N.tot - free === 1 ? 'the extra little one.' : 'the ' + (N.tot - free) + ' extra little ones.') : 'Based on the prices on this page. The front desk has the final total.';
        if (prev !== null && prev !== total && !calm && sum.animate) sum.animate([{ transform: 'translateY(' + (total > prev ? 14 : -14) + 'px)', opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: 'cubic-bezier(.23,1,.32,1)' });
        sum.textContent = '$' + total; prev = total;
      };
      on(calc, 'click', function (e) { var b = e.target.closest('.stepper button'); if (!b) return; var k = b.closest('[data-k]').dataset.k; N[k] = Math.max(0, Math.min(20, N[k] + (+b.dataset.d))); draw(); }); on(calc, 'submit', function (e) { e.preventDefault(); }); draw();
    }

    // Class board: today, and the yoga or fitness filter
    var wk = $('.week');
    if (wk) {
      var td = $('.day[data-day="' + st.c.wd + '"]', wk); if (td) td.classList.add('today');
      $$('.filter button').forEach(function (b, i, all) { on(b, 'click', function () { all.forEach(function (o) { o.setAttribute('aria-pressed', o === b); }); wk.dataset.show = b.dataset.show; }); });
    }

    // Sends in the Dark: your pointer is the headlamp
    var dark = $('.dark');
    if (dark) {
      var lit = $('.dark__lit', dark), small = innerWidth < 821, p = { x: small ? .5 : .74, y: small ? .8 : .46 }, q = { x: p.x, y: p.y }, fr = 0, touched = false, t0 = 0;
      var beam = function () { fr = 0; if (t0 && !touched && !calm) { var t = (performance.now() - t0) / 2600; if (t < 1) { q.x = (small ? .5 : .74) + Math.sin(t * 6.28) * (small ? .3 : .17); q.y = (small ? .8 : .46) - Math.sin(t * 12.56) * .1; } else t0 = 0; } p.x += (q.x - p.x) * .2; p.y += (q.y - p.y) * .2; lit.style.setProperty('--mx', (p.x * 100).toFixed(2) + '%'); lit.style.setProperty('--my', (p.y * 100).toFixed(2) + '%'); if (t0 || Math.abs(q.x - p.x) + Math.abs(q.y - p.y) > .0006) fr = requestAnimationFrame(beam); };
      var kick = function () { if (!fr) fr = requestAnimationFrame(beam); }, aim = function (e) { touched = true; var r = dark.getBoundingClientRect(); q.x = (e.clientX - r.left) / r.width; q.y = (e.clientY - r.top) / r.height; if (calm) { p.x = q.x; p.y = q.y; } kick(); };
      on(dark, 'pointermove', aim); on(dark, 'pointerdown', aim); beam();
      if ('IntersectionObserver' in window && !calm) { var sweep = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { t0 = performance.now(); kick(); sweep.disconnect(); } }, { threshold: .45 }); sweep.observe(dark); done.push(function () { sweep.disconnect(); }); }
      done.push(function () { cancelAnimationFrame(fr); });
    }

    // Gift card tilts toward the pointer
    var gc = $('.gc__in');
    if (gc && !calm && matchMedia('(hover:hover) and (pointer:fine)').matches) {
      var host = gc.closest('.ph'), a = { x: 7, y: -13 }, b2 = { x: 7, y: -13 }, f2 = 0, spin = function () { f2 = 0; a.x += (b2.x - a.x) * .12; a.y += (b2.y - a.y) * .12; gc.style.setProperty('--rx', a.x.toFixed(2) + 'deg'); gc.style.setProperty('--ry', a.y.toFixed(2) + 'deg'); gc.style.setProperty('--sh', (a.y * 1.5).toFixed(1)); if (Math.abs(b2.x - a.x) + Math.abs(b2.y - a.y) > .05) f2 = requestAnimationFrame(spin); };
      on(host, 'pointermove', function (e) { var r = gc.parentNode.getBoundingClientRect(); b2.y = Math.max(-24, Math.min(24, (e.clientX - r.left - r.width / 2) / r.width * 26)); b2.x = Math.max(-18, Math.min(18, -(e.clientY - r.top - r.height / 2) / r.height * 18)); if (!f2) f2 = requestAnimationFrame(spin); });
      on(host, 'pointerleave', function () { b2.x = 7; b2.y = -13; if (!f2) f2 = requestAnimationFrame(spin); }); done.push(function () { cancelAnimationFrame(f2); });
    }

    // Birthday page: one burst of holds, instead of paper confetti
    var party = $('[data-burst]');
    if (party && !calm && party.animate) {
      var src = $$('.ph__route img', party).map(function (i) { return i.src; }), layer = document.createElement('div'); layer.setAttribute('aria-hidden', 'true'); layer.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:1'; party.appendChild(layer);
      var W = party.clientWidth, H = party.clientHeight, n = W < 700 ? 16 : 28, left = n;
      for (var i = 0; i < n; i++) (function (i) {
        var m = new Image(), z = 22 + Math.random() * 34, x = W * (.42 + Math.random() * .16), dx = (Math.random() - .5) * W * .95, up = H * (.35 + Math.random() * .5), r = (Math.random() - .5) * 900; m.src = src[i % src.length]; m.alt = ''; m.style.cssText = 'position:absolute;left:0;top:0;width:' + z + 'px;height:auto;will-change:transform'; layer.appendChild(m);
        var k = []; for (var s = 0; s <= 14; s++) { var t = s / 14; k.push({ transform: 'translate(' + (x + dx * t) + 'px,' + (H + 40 - up * 4 * t * (1 - t) * 1.15 + t * 60) + 'px) rotate(' + r * t + 'deg)' }); }
        m.animate(k, { duration: 1500 + Math.random() * 700, delay: 250 + Math.random() * 260, easing: 'linear', fill: 'both' }).onfinish = function () { m.remove(); if (!--left) layer.remove(); };
      }(i)); done.push(function () { layer.remove(); });
    }

    return function () { ac.abort(); done.forEach(function (f) { f(); }); };
  }

  window.GemInit = init;
  if (!window.GEM_MANUAL) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init(); }
}());
