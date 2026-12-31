/* Gemstone climbing wall: tap a hold and the climber works their way to it.
   Plain canvas, no libraries. Draws only while something is moving. */
(function () {
  'use strict';

  // Sprite sizes and the visual centre of each hold.
  var SPR = {'chip-blue':[300,299,0.497,0.455],'chip-lime':[300,297,0.498,0.456],'chip-orange':[300,299,0.498,0.46],'chip-pink':[300,283,0.5,0.447],'chip-purple':[300,278,0.497,0.448],'chip-white':[300,282,0.498,0.447],'chip-yellow':[300,280,0.495,0.45],'dish-white':[242,300,0.498,0.5],'dish-white2':[300,264,0.498,0.498],'gem-blue':[278,300,0.496,0.433],'gem-white':[256,300,0.496,0.428],'honey-lime':[300,183,0.493,0.475],'honey-lime2':[232,300,0.506,0.475],'jug-blue':[300,260,0.498,0.427],'jug-orange':[300,263,0.498,0.428],'jug-pink':[300,262,0.498,0.427],'jug-purple':[300,260,0.498,0.427],'jug-yellow':[300,262,0.498,0.427],'lava-black':[300,158,0.477,0.453],'lava-orange':[300,147,0.477,0.442],'lava-orange2':[300,220,0.49,0.475],'pinch-purple':[181,300,0.489,0.467],'pinch-purple2':[300,204,0.497,0.436],'ring-yellow':[300,294,0.5,0.473],'slab-black':[300,215,0.495,0.493],'slab-lime':[213,300,0.512,0.5],'slab-pink':[293,300,0.49,0.515],'slab-pink2':[224,300,0.498,0.498],'wave-yellow':[195,300,0.5,0.465],'wave-yellow2':[299,300,0.462,0.473]};
  var BIG = ['jug-orange', 'wave-yellow', 'dish-white', 'jug-pink', 'honey-lime', 'slab-pink', 'jug-yellow', 'honey-lime2', 'dish-white2', 'lava-orange', 'pinch-purple', 'wave-yellow2', 'slab-lime', 'ring-yellow', 'slab-pink2', 'jug-purple', 'gem-white', 'lava-orange2'];
  var CHIP = ['chip-pink', 'chip-orange', 'chip-yellow', 'chip-purple', 'chip-lime', 'chip-white'];

  var asset = function (p) { return (window.GEM_ASSETS && window.GEM_ASSETS[p]) || p; };
  var cache = {};
  function load(name, src) {
    if (!cache[name]) cache[name] = new Promise(function (ok) {
      var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = asset(src);
    });
    return cache[name];
  }
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var hyp = Math.hypot, lerp = function (a, b, t) { return a + (b - a) * t; };
  var out = function (t) { return 1 - Math.pow(1 - t, 3); };
  function poly(c, pts, W, H) { c.beginPath(); for (var i = 0; i < pts.length; i += 2) c.lineTo(pts[i] * W, pts[i + 1] * H); c.closePath(); }

  // ── Drawing a limb: a tapered capsule with light from the upper left ──
  function capsule(c, a, b, r1, r2, lo, hi) {
    var dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy) || 1, nx = -dy / d, ny = dx / d;
    if (nx * -0.55 + ny * -0.83 < 0) { nx = -nx; ny = -ny; }        // n points at the light
    var r = Math.max(r1, r2), g = c.createLinearGradient(a.x + nx * r, a.y + ny * r, a.x - nx * r, a.y - ny * r);
    g.addColorStop(0, hi); g.addColorStop(.42, lo[0]); g.addColorStop(1, lo[1]);
    c.fillStyle = g; c.beginPath();
    var ang = Math.atan2(dy, dx), k = Math.acos(Math.max(-1, Math.min(1, (r1 - r2) / d)));
    c.arc(a.x, a.y, r1, ang + k, ang - k + Math.PI * 2); c.arc(b.x, b.y, r2, ang - k, ang + k); c.closePath(); c.fill();
  }
  // Two-bone reach. side = which way the joint bends.
  function joint(a, b, l1, l2, side) {
    var dx = b.x - a.x, dy = b.y - a.y, d = Math.max(.001, hyp(dx, dy)), D = Math.min(d, (l1 + l2) * .999);
    var q = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - q * q)), ux = dx / d, uy = dy / d;
    return { x: a.x + ux * q - uy * h * side, y: a.y + uy * q + ux * h * side };
  }

  var SKIN = [['#c98a5f', '#94593a'], '#e6b088'], PANT = [['#1597a8', '#0a5b69'], '#38bccb'], TANK = [['#2a2d35', '#14161b'], '#4a4e59'], SHOE = [['#f0b400', '#a67500'], '#ffd95a'];

  function figure(c, f, s) {
    var ch = f.chest, hp = f.hip, ux = ch.x - hp.x, uy = ch.y - hp.y, L = hyp(ux, uy) || 1; ux /= L; uy /= L;
    var rx = -uy, ry = ux;                                            // body right (seen from behind)
    var P = function (o, r, u) { return { x: o.x + rx * r * s + ux * u * s, y: o.y + ry * r * s + uy * u * s }; };
    var sh = { L: P(ch, -19, 0), R: P(ch, 19, 0) }, hj = { L: P(hp, -10, -2), R: P(hp, 10, -2) };
    ['L', 'R'].forEach(function (k) {
      var side = k === 'L' ? 1 : -1, foot = f[k + 'F'], hand = f[k + 'H'];
      // leg
      var knee = joint(hj[k], foot, 50 * s, 49 * s, side), an = { x: lerp(knee.x, foot.x, .97), y: lerp(knee.y, foot.y, .97) };
      capsule(c, knee, an, 9.5 * s, 7 * s, PANT[0], PANT[1]);
      capsule(c, hj[k], knee, 14 * s, 10 * s, PANT[0], PANT[1]);
      // shoe: toe points out and up onto the hold
      var toe = { x: foot.x + (k === 'L' ? -6 : 6) * s, y: foot.y - 9 * s }, heel = { x: foot.x + (k === 'L' ? 3 : -3) * s, y: foot.y + 5 * s };
      capsule(c, heel, toe, 7.2 * s, 5.2 * s, SHOE[0], SHOE[1]);
      c.fillStyle = '#1b1c20'; c.beginPath(); c.arc(heel.x, heel.y + 1.5 * s, 5 * s, 0, 7); c.fill();
      // arm
      var elb = joint(sh[k], hand, 41 * s, 40 * s, -side);
      capsule(c, elb, hand, 6.8 * s, 4.6 * s, SKIN[0], SKIN[1]);
      capsule(c, sh[k], elb, 8.6 * s, 6.6 * s, SKIN[0], SKIN[1]);
      capsule(c, hand, { x: hand.x + (k === 'L' ? 1.5 : -1.5) * s, y: hand.y - 5 * s }, 5.4 * s, 4.6 * s, SKIN[0], SKIN[1]);
    });
    // back
    var a = P(ch, -20, 6), b = P(ch, 20, 6), e = P(hp, 12, 2), d = P(hp, -12, 2), nk = P(ch, 0, 13);
    var g = c.createLinearGradient(a.x, a.y, e.x, e.y); g.addColorStop(0, TANK[1]); g.addColorStop(.35, TANK[0][0]); g.addColorStop(1, TANK[0][1]);
    capsule(c, P(ch, 0, 8), P(ch, 0, 21), 6.4 * s, 5.6 * s, SKIN[0], SKIN[1]);
    c.fillStyle = g; c.beginPath(); c.moveTo(a.x, a.y);
    var q = P(ch, -9, 12), w = P(ch, 9, 12); c.quadraticCurveTo(q.x, q.y, nk.x, nk.y); c.quadraticCurveTo(w.x, w.y, b.x, b.y);
    q = P(ch, 22, -14); w = P(hp, 11, 26); c.bezierCurveTo(q.x, q.y, w.x, w.y, e.x, e.y); c.lineTo(d.x, d.y); q = P(hp, -11, 26); w = P(ch, -22, -14); c.bezierCurveTo(q.x, q.y, w.x, w.y, a.x, a.y); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 1.6 * s; c.beginPath(); q = P(ch, 0, 2); w = P(hp, 0, 18); c.moveTo(q.x, q.y); c.lineTo(w.x, w.y); c.stroke();
    // seat, harness, chalk bag
    capsule(c, P(hp, -6, -4), P(hp, 6, -4), 12.5 * s, 12.5 * s, PANT[0], PANT[1]);
    c.lineCap = 'round'; c.strokeStyle = '#3b3e47'; c.lineWidth = 7 * s; c.beginPath(); q = P(hp, -12, 6); w = P(hp, 12, 6); c.moveTo(q.x, q.y); c.lineTo(w.x, w.y); c.stroke();
    c.strokeStyle = '#86c417'; c.lineWidth = 1.8 * s; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(w.x, w.y); c.stroke();
    c.strokeStyle = '#3b3e47'; c.lineWidth = 3.4 * s; ['L', 'R'].forEach(function (k) { var o = k === 'L' ? -1 : 1, m = P(hp, o * 2, -13), n = P(hp, o * 17, -9); c.beginPath(); c.moveTo(m.x, m.y); c.lineTo(n.x, n.y); c.stroke(); });
    var bg = P(hp, 0, -3); capsule(c, P(hp, 0, 2), bg, 7.4 * s, 6.6 * s, ['#e8307a', '#97164a'], '#ff77ad'); c.fillStyle = '#fff'; c.beginPath(); q = P(hp, 0, 7); c.ellipse(q.x, q.y, 6 * s, 2.2 * s, Math.atan2(ry, rx), 0, 7); c.fill();
    // head: looks toward the next move
    var hd = P(ch, 0, 32); hd.x += f.look.x * 5 * s; hd.y += f.look.y * 4 * s;
    var hg = c.createRadialGradient(hd.x - 5 * s, hd.y - 7 * s, 1, hd.x, hd.y, 16 * s); hg.addColorStop(0, '#6b4630'); hg.addColorStop(.6, '#3a241a'); hg.addColorStop(1, '#20130e');
    c.fillStyle = SKIN[0][1]; c.beginPath(); c.arc(hd.x - 12 * s, hd.y + 3 * s, 3 * s, 0, 7); c.arc(hd.x + 12 * s, hd.y + 3 * s, 3 * s, 0, 7); c.fill();
    c.fillStyle = hg; c.beginPath(); c.ellipse(hd.x, hd.y, 12.4 * s, 13.6 * s, 0, 0, 7); c.fill();
    [[-8, -9, 5.4], [0, -12, 6], [8, -9, 5.4], [-11, -1, 4.6], [11, -1, 4.6], [-6, 9, 5], [6, 9, 5]].forEach(function (o) { c.beginPath(); c.arc(hd.x + o[0] * s, hd.y + o[1] * s, o[2] * s, 0, 7); c.fill(); });
  }

  window.GemWall = function (cv, opt) {
    var ctx = cv.getContext('2d'), stat = document.createElement('canvas'), fig = document.createElement('canvas');
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var W, H, dpr, s, holds = [], imgs = {}, tile, plain, skips = [], raf = 0, last = 0, goal = null, moves = 0, dead = false, hover = null, puffs = [], ready = false, visible = true, firstRun = true;
    var F = { chest: { x: 0, y: 0, vx: 0, vy: 0 }, hip: { x: 0, y: 0, vx: 0, vy: 0 }, look: { x: 0, y: -1 }, limb: {} };
    var ac = new AbortController(), on = function (t, e, f, o) { t.addEventListener(e, f, Object.assign({ signal: ac.signal }, o || {})); };

    var cut = .5;
    function planes() {
      return W > 820 ? [
        { f: '#c5c9cc', p: [0, 0, .53, 0, .435, 1, 0, 1], l: [0, .10] },
        { f: '#1d4fc4', p: [.53, 0, .86, 0, .655, 1, .435, 1], l: [.10, -.16] },
        { f: '#34373f', p: [.86, 0, 1, 0, 1, .52, .655, 1], l: [.05, -.2] },
        { f: '#d6d9db', p: [1, .52, 1, 1, .655, 1], l: [.12, 0] }
      ] : [
        { f: '#c5c9cc', p: [0, 0, 1, 0, 1, cut - .2, 0, cut], l: [.08, 0] },
        { f: '#1d4fc4', p: [1, cut - .2, 1, .74, .40, 1, 0, 1, 0, cut], l: [.10, -.14] },
        { f: '#34373f', p: [1, .74, 1, 1, .40, 1], l: [.04, -.12] }
      ];
    }
    function seams() { return W > 820 ? [[.53, 0, .435, 1, 1], [.86, 0, .655, 1, 1], [1, .52, .655, 1, 0]] : [[0, cut, 1, cut - .2, 1], [1, .74, .40, 1, 1]]; }

    function build() {
      var box = cv.getBoundingClientRect(); W = Math.max(300, box.width); H = Math.max(300, box.height); dpr = Math.min(2, window.devicePixelRatio || 1);
      [cv, stat, fig].forEach(function (k) { k.width = Math.round(W * dpr); k.height = Math.round(H * dpr); });
      s = W > 820 ? Math.min(1.12, Math.max(.82, H / 720)) : Math.min(.86, Math.max(.7, W / 470));
      var skip = skips = (opt.avoid ? opt.avoid() : []).map(function (el) { var r = el.getBoundingClientRect(); return [r.left - box.left - 34 * s, r.top - box.top - 30 * s, r.right - box.left + 34 * s, r.bottom - box.top + 30 * s]; });
      cut = Math.min(.74, skips.length ? skips[0][3] / H + .075 : .5);
      var R = rng(W > 820 ? 11 : 29), tries = 0; holds = [];
      while (tries++ < 5200 && holds.length < 190) {
        var big = tries < 1500 || R() < .3, x = R() * (W + 40) - 20, y = R() * (H + 260 * s) - 10, sz = (big ? lerp(70, 122, R() * R()) : lerp(28, 40, R())) * s, rad = sz * .5;
        if (skip.some(function (q) { return x + rad > q[0] && x - rad < q[2] && y + rad > q[1] && y - rad < q[3]; })) continue;
        if (holds.some(function (h) { return hyp(h.x - x, h.y - y) < (h.big && big ? 74 * s : h.big || big ? 40 * s : 58 * s) + (h.r + rad) * .5; })) continue;
        var L = big ? BIG : CHIP; holds.push({ x: x, y: y, r: rad, big: big, n: L[Math.floor(R() * L.length)], a: (R() - .5) * .5, hit: 0 });
      }
    }
    function hold(c, h, grow) {
      var im = imgs[h.n]; if (!im) return; var m = SPR[h.n], k = h.r * 2 / Math.max(m[0], m[1]) * (grow || 1);
      c.save(); c.translate(h.x, h.y); c.rotate(h.a); c.drawImage(im, -m[0] * m[2] * k, -m[1] * m[3] * k, m[0] * k, m[1] * k); c.restore();
    }
    function paintStatic() {
      var c = stat.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      planes().forEach(function (p) {
        poly(c, p.p, W, H); c.fillStyle = p.f; c.fill(); var g = c.createLinearGradient(0, 0, W * .3, H), t = function (v) { return v > 0 ? 'rgba(255,255,255,' + v + ')' : 'rgba(5,8,20,' + -v + ')'; };
        g.addColorStop(0, t(p.l[0])); g.addColorStop(1, t(p.l[1])); c.fillStyle = g; c.fill();
      });
      if (tile && plain) {                                             // bolt holes everywhere except behind words
        c.save(); c.beginPath(); c.rect(0, 0, W, H); skips.forEach(function (q) { c.rect(q[2], q[1], q[0] - q[2], q[3] - q[1]); }); c.clip(); c.fillStyle = c.createPattern(tile, 'repeat'); c.fillRect(0, 0, W, H); c.restore();
        c.fillStyle = c.createPattern(plain, 'repeat'); skips.forEach(function (q) { c.fillRect(q[0], q[1], q[2] - q[0], q[3] - q[1]); });
      }
      seams().forEach(function (e) {
        var ax = e[0] * W, ay = e[1] * H, bx = e[2] * W, by = e[3] * H; c.lineCap = 'butt';
        c.strokeStyle = 'rgba(5,8,20,.28)'; c.lineWidth = (e[4] ? 20 : 7) * s; c.beginPath(); c.moveTo(ax + 5 * s, ay + 2); c.lineTo(bx + 5 * s, by + 2); c.stroke();
        if (e[4]) { c.strokeStyle = '#86c417'; c.lineWidth = 12 * s; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(ax - 5.4 * s, ay); c.lineTo(bx - 5.4 * s, by); c.stroke(); }
      });
      holds.forEach(function (h) { hold(c, h); });
    }

    // ── Climbing ──
    var ORDER = ['RH', 'LF', 'LH', 'RF'], step = 0, busy = 0;
    var limb = function (k) { return F.limb[k]; };
    function used(h, k) { return ORDER.some(function (o) { return o !== k && limb(o) && limb(o).h === h; }); }
    function restPose(x, y) {
      F.chest.x = x; F.chest.y = y; F.hip.x = x; F.hip.y = y + 62 * s; F.chest.vx = F.chest.vy = F.hip.vx = F.hip.vy = 0;
      var put = { LH: [-34, -58], RH: [36, -66], LF: [-30, 138], RF: [28, 122] };
      ORDER.forEach(function (k) { F.limb[k] = { x: x + put[k][0] * s, y: y + put[k][1] * s, h: null, t: 1, fx: 0, fy: 0, tx: x + put[k][0] * s, ty: y + put[k][1] * s, d: 1 }; });
      ORDER.forEach(function (k) { var h = near({ x: limb(k).x, y: limb(k).y }, 60 * s, k); if (h) snap(k, h); });
    }
    function near(p, max, k) { var best = null, bd = max; holds.forEach(function (h) { var d = hyp(h.x - p.x, h.y - p.y); if (d < bd && !used(h, k)) { bd = d; best = h; } }); return best; }
    function grip(k, h) { return k[1] === 'H' ? { x: h.x + (k === 'LH' ? -5 : 5) * s, y: h.y - h.r * .28 } : { x: h.x, y: h.y - h.r * .42 }; }
    function snap(k, h) { var g = grip(k, h), l = limb(k); l.h = h; l.x = l.tx = g.x; l.y = l.ty = g.y; l.t = 1; }
    function send(k, p, h, dur) { var l = limb(k); l.fx = l.x; l.fy = l.y; l.tx = p.x; l.ty = p.y; l.h = h; l.t = 0; l.d = dur; l.rel = 0; l.loose = false; busy++; }
    function want() {                                                 // where the body wants to hang
      var a = limb('LH'), b = limb('RH'), c = limb('LF'), d = limb('RF'); if (a.loose) a = b; else if (b.loose) b = a;
      var hx = (a.tx + b.tx) / 2, hy = (a.ty + b.ty) / 2, fx = (c.tx + d.tx) / 2, fy = (c.ty + d.ty) / 2;
      var T = { x: hx * .55 + fx * .45, y: Math.max(hy + 40 * s, fy - 146 * s) };
      for (var i = 0; i < 6; i++) ORDER.forEach(function (k) {
        var l = limb(k), H1 = k[1] === 'H', ox = (k[0] === 'L' ? -1 : 1) * (H1 ? 19 : 10) * s, oy = H1 ? 0 : 62 * s, m = (H1 ? 79 : 96) * s, dx = l.tx - T.x - ox, dy = l.ty - T.y - oy, D = hyp(dx, dy);
        if (D > m && !l.loose) { T.x += dx / D * (D - m) * .6; T.y += dy / D * (D - m) * .6; }
      });
      return T;
    }
    var pace = 1, bestD = 1e9, stall = 0;
    function relax(k, T) {
      var best = null, bc = 46 * s, o = k === 'LH' ? -1 : 1; holds.forEach(function (h) { var dx = (h.x - T.x) * o, dy = h.y - T.y; if (used(h, k) || dx < 30 * s || hyp(dx - 19 * s, dy) > 84 * s || dy > 20 * s) return; var c = hyp(dx - 62 * s, dy + 40 * s); if (c < bc) { bc = c; best = h; } }); return best;
    }
    function plan() {
      if (!goal || busy > 0) return;
      var hands = ['LH', 'RH'], got = goal.h && hands.some(function (k) { return limb(k).h === goal.h; });
      if (got && goal.settle <= 0) {
        if (!goal.fin) {                                              // free hand: a good hold to the side, or shake it out
          goal.fin = 1; var fk = limb('LH').h === goal.h ? 'RH' : 'LH', o = fk === 'LH' ? -1 : 1, C = want(), side = relax(fk, C);
          if (side) send(fk, grip(fk, side), side, 260); else { send(fk, { x: C.x + o * 37 * s, y: C.y + 60 * s }, null, 340); limb(fk).loose = true; }
          return;
        }
        goal = null; return;
      }
      if (moves++ > 130) { goal = null; return; }
      var T = want(), k = ORDER[step++ % 4], left = k[0] === 'L', gx = goal.x - T.x, gy = goal.y - (T.y - 50 * s), D = hyp(gx, gy) || 1, ux = gx / D, uy = gy / D, adv = Math.min(1, D / (90 * s));
      F.lookT = { x: ux, y: uy }; pace = Math.max(.42, Math.min(1, 1.12 - D / (650 * s)) / (1 + Math.max(0, moves - 14) / 40));
      if (D < bestD - 6 * s) { bestD = D; stall = 0; } else stall++;
      var far = stall > 6 ? 1.6 : 1;                                   // no good hold in reach: go for a big move
      if (got) {
        goal.settle--; if (k[1] === 'H') return plan();
      }
      if (k[1] === 'H') {
        var o = left ? -19 : 19, sx = T.x + o * s, other = limb(left ? 'RH' : 'LH'), me = limb(k), best = null, bc = 1e9, gh = goal.h;
        var cross = function (x) { return Math.max(0, left ? x - other.tx + 4 * s : other.tx - x + 4 * s); };
        if (gh && hyp(gh.x - sx, gh.y - T.y) < 100 * s * far && cross(gh.x) < 34 * s) best = gh;
        else {
          var px = sx + ux * 46 * s * adv, py = T.y - 34 * s + uy * 48 * s * adv;
          holds.forEach(function (h) {
            var r = hyp(h.x - sx, h.y - T.y); if (r > 100 * s * far || h === me.h) return;
            var dg = hyp(h.x - goal.x, h.y - goal.y), now = hyp(me.tx - goal.x, me.ty - goal.y); if (dg > now - 10 * s) return;     // every reach has to gain ground
            var c = hyp(h.x - px, h.y - py) * .7 + dg * .6 + cross(h.x) * 1.1 - (h.big ? 10 * s : 0) + (used(h, k) ? 22 * s : 0); if (c < bc) { bc = c; best = h; }
          });
        }
        if (best && best !== me.h) send(k, grip(k, best), best, 235 * pace); else if (got || stall < 5) { stall++; return plan(); }
        else send(k, { x: sx + ux * 60 * s, y: T.y - 36 * s + uy * 44 * s }, null, 235 * pace);
      } else {
        var ix = T.x + (left ? -25 : 25) * s + ux * 26 * s * adv, iy = T.y + 62 * s + (62 + (uy > 0 ? 30 : -12) * Math.abs(uy) * adv) * s + (left ? 9 : -6) * s, ft = null, fb = 40 * s;
        holds.forEach(function (h) { if (used(h, k) || hyp(h.x - T.x, h.y - T.y - 62 * s) > 96 * s) return; var c = hyp(h.x - ix, h.y - iy); if (left ? h.x > T.x + 4 * s : h.x < T.x - 4 * s) c += 30 * s; if (c < fb) { fb = c; ft = h; } });
        if (ft && ft === limb(k).h) return plan();
        if (ft) send(k, grip(k, ft), ft, 185 * pace); else send(k, { x: ix, y: iy }, null, 185 * pace);
      }
    }
    function tick(now) {
      raf = 0; if (dead) return; var dt = Math.min(34, now - last || 16); last = now; var moving = false;
      ORDER.forEach(function (k) {
        var l = limb(k); if (l.t >= 1) return; l.t = Math.min(1, l.t + dt / l.d); var e = out(l.t), dx = l.tx - l.fx, dy = l.ty - l.fy, D = hyp(dx, dy), arc = Math.sin(Math.PI * l.t) * Math.min(13 * s, D * .16) * (k[0] === 'L' ? -1 : 1);
        l.x = l.fx + dx * e + arc; l.y = l.fy + dy * e - Math.abs(arc) * .3; moving = true;
        if (!l.rel && l.t > .66) { l.rel = 1; busy--; }                // next limb leaves before this one lands
        if (l.t >= 1) { if (l.h) { l.h.hit = 1; if (k[1] === 'H') puff(l.x, l.y); } }
      });
      if (busy <= 0) plan();
      var T = want(), hipT = { x: T.x + (((limb('LF').tx + limb('RF').tx) / 2) - T.x) * .34, y: 0 };
      hipT.x = T.x + Math.max(-26 * s, Math.min(26 * s, hipT.x - T.x)); hipT.y = T.y + Math.sqrt(Math.max(1, 62 * 62 * s * s - Math.pow(hipT.x - T.x, 2)));
      [[F.chest, T, 118, 19], [F.hip, hipT, 96, 17]].forEach(function (q) {
        var o = q[0], n = 2, h = dt / 1000 / n; for (var i = 0; i < n; i++) { o.vx += ((q[1].x - o.x) * q[2] - o.vx * q[3]) * h; o.vy += ((q[1].y - o.y) * q[2] - o.vy * q[3]) * h; o.x += o.vx * h; o.y += o.vy * h; }
        if (hyp(o.vx, o.vy) > 1.2 || hyp(q[1].x - o.x, q[1].y - o.y) > .4) moving = true;
      });
      var lt = F.lookT || { x: 0, y: -1 }; F.look.x += (lt.x - F.look.x) * .12; F.look.y += (lt.y - F.look.y) * .12;
      holds.forEach(function (h) { if (h.hit > 0) { h.hit = Math.max(0, h.hit - dt / 260); moving = true; } });
      puffs = puffs.filter(function (p) { p.t += dt / 520; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += .00006 * dt; return p.t < 1; }); if (puffs.length) moving = true;
      draw(); if (moving || busy || goal) kick();
    }
    function kick() { if (!raf && !dead && visible) raf = requestAnimationFrame(tick); }
    function puff(x, y) { for (var i = 0; i < 7; i++) { var a = Math.random() * 6.28, v = (.02 + Math.random() * .05) * s; puffs.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .012, t: 0, r: (3 + Math.random() * 6) * s }); } }
    function draw() {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(stat, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      holds.forEach(function (h) { if (h.hit > 0) hold(ctx, h, 1 + .09 * Math.sin(Math.PI * h.hit)); });
      if (hover) { ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(hover.x, hover.y, hover.r + 9 * s, 0, 7); ctx.stroke(); ctx.restore(); }
      var c = fig.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, fig.width, fig.height); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      // rope up to the anchor
      var tx = F.hip.x + 3 * s, ty = F.hip.y - 6 * s, ax = F.chest.x + 10 * s; c.lineCap = 'round';
      [['#8e1547', 5.2], ['#f2417f', 3.8]].forEach(function (r) { c.strokeStyle = r[0]; c.lineWidth = r[1] * s; c.beginPath(); c.moveTo(ax, -10); c.quadraticCurveTo(F.chest.x + 7 * s, F.chest.y - 90 * s, tx, ty); c.stroke(); });
      c.save(); c.setLineDash([3 * s, 7 * s]); c.strokeStyle = '#ffc3d8'; c.lineWidth = 1.7 * s; c.beginPath(); c.moveTo(ax, -10); c.quadraticCurveTo(F.chest.x + 7 * s, F.chest.y - 90 * s, tx, ty); c.stroke(); c.restore();
      figure(c, { chest: F.chest, hip: F.hip, look: F.look, LH: limb('LH'), RH: limb('RH'), LF: limb('LF'), RF: limb('RF') }, s);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.shadowColor = 'rgba(4,7,18,.46)'; ctx.shadowBlur = 15 * s * dpr; ctx.shadowOffsetX = 15 * s * dpr; ctx.shadowOffsetY = 22 * s * dpr; ctx.drawImage(fig, 0, 0); ctx.restore();
      puffs.forEach(function (p) { ctx.fillStyle = 'rgba(255,255,255,' + (.55 * (1 - p.t)) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + p.t), 0, 7); ctx.fill(); });
    }
    function climbTo(h) {
      moves = 0; bestD = 1e9; stall = 0; goal = { x: h.x, y: h.y, h: h, settle: 4 };
      if (reduce) { restPose(h.x - 30 * s, Math.min(H - 200 * s, h.y + 66 * s)); snap('RH', h); goal = null; h.hit = 0; draw(); return; }
      last = performance.now(); kick();
    }
    function pick(x, y) { var b = null, bd = 60 * s; holds.forEach(function (h) { var d = hyp(h.x - x, h.y - y) - h.r; if (d < bd) { bd = d; b = h; } }); return b && hyp(b.x - x, b.y - y) < b.r + 26 * s ? b : null; }
    function start() {
      build(); paintStatic();
      var sx = W > 820 ? W * .60 : W * .72, sy = W > 820 ? H * .44 : H * .52, target = near({ x: sx + 30 * s, y: sy - 60 * s }, 200 * s, 'RH') || holds[0];
      if (reduce || !firstRun) { restPose(sx, sy); draw(); }
      else { restPose(sx - (W > 820 ? 40 : 60) * s, H - 10 * s); draw(); climbTo(target); }
      firstRun = false; cv.classList.add('is-ready');
    }

    on(cv, 'pointermove', function (e) { if (e.pointerType === 'touch' || !ready) return; var b = cv.getBoundingClientRect(), h = pick(e.clientX - b.left, e.clientY - b.top); cv.style.cursor = h ? 'pointer' : ''; if (h !== hover) { hover = h; if (!raf) draw(); } });
    on(cv, 'pointerleave', function () { hover = null; if (ready && !raf) draw(); });
    on(cv, 'click', function (e) { if (!ready) return; var b = cv.getBoundingClientRect(), h = pick(e.clientX - b.left, e.clientY - b.top); if (h) { climbTo(h); if (opt.onClimb) opt.onClimb(); } });
    var rt; on(window, 'resize', function () { clearTimeout(rt); rt = setTimeout(function () { var b = cv.getBoundingClientRect(); if (ready && (Math.abs(b.width - W) > 2 || Math.abs(b.height - H) > 90)) { goal = null; busy = 0; ORDER.forEach(function (k) { if (F.limb[k]) F.limb[k].t = 1; }); start(); } }, 180); });
    var io = 'IntersectionObserver' in window && new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible && ready) kick(); }); if (io) io.observe(cv);

    var names = BIG.concat(CHIP);
    Promise.all(names.map(function (n) { return load(n, 'assets/holds/' + n + '.webp').then(function (i) { imgs[n] = i; }); }).concat(load('tile', 'assets/wall/wall.webp').then(function (i) { tile = i; }), load('plain', 'assets/wall/grain.webp').then(function (i) { plain = i; }), document.fonts ? document.fonts.ready : 0)).then(function () { if (dead) return; ready = true; start(); });

    return {
      up: function () { if (!ready) return; var c = F.chest, high = c.y < H * .3, L = holds.filter(function (h) { return h.big && h.x > W * .08 && h.x < W * .95 && (high ? h.y > H * .45 && h.y < H * .8 : h.y < c.y - 60 * s && h.y > 50 * s && Math.abs(h.x - c.x) < 260 * s); }); if (L.length) climbTo(L[Math.floor(Math.random() * L.length)]); },
      stop: function () { dead = true; cancelAnimationFrame(raf); ac.abort(); if (io) io.disconnect(); }
    };
  };
}());
