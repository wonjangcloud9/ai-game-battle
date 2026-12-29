/* SUNDRIFT GP 2 — scenery for circuits six to ten, plus the meshes of the things that move on the road. */
(function (root) {
  'use strict';
  var SD = root.SD, MAT = SD.MAT, hex = SD.hex, TAU = SD.TAU, M = SD.M, S = SD.SCENERY, T = S.tools;
  var scatter = T.scatter, reserve = T.reserve, mountains = T.mountains, infield = T.infield, arch = T.arch;

  function boards(k, t, off, names) { names.forEach(function (n, q) { k.board(t.length * (q + off) / names.length, q % 2 ? 1 : -1, n); }); }
  function at(mb, x, y, z, yaw, sc, fn) { mb.push(); mb.translate(x, y, z); mb.rotY(yaw || 0); if (sc && sc !== 1) mb.scale(sc); fn(); mb.pop(); }
  function flat(w, x, z, r, tol) { var y = w.heightAt(x, z); return Math.abs(w.heightAt(x + r, z) - y) < tol && Math.abs(w.heightAt(x, z + r) - y) < tol && Math.abs(w.heightAt(x - r, z) - y) < tol; }
  function stand(w, k, placed, a, b) {
    var t = w.track; k.grandstand(t.sOf('main', 0.6) + 8, -1, 48, hex(a), hex(b)); reserve(w, placed, t.sOf('main', 0.6) + 8, -(k.WO + 8), 28);
  }
  /** A post every `step` metres on alternating sides; fn draws it at the origin, sd points at the road side. */
  function posts(w, mb, k, step, off, fn) { for (var i = 0; i < Math.floor(w.track.length / step); i++) { var sd = i % 2 ? 1 : -1; k.frame(i * step + off, sd * (k.WO + 1.2), 0); fn(sd, i); mb.pop(); } }

  // ================================================================ 모래 왕국
  S.desert = function (w, mb, k) {
    var t = w.track, rng = k.rng, WO = k.WO, placed = [], i;
    stand(w, k, placed, 0x7a3fd0, 0xf2c14a);
    k.bunting(t.sOf('main', 0.2)); k.bunting(t.sOf('main', 0.8));
    boards(k, t, 0.45, ['hero', 'ad1', 'boost', 'ad0', 'drift', 'ad3', 'ad5']);
    function pyramid(x, y, z, s, yaw) {
      at(mb, x, y - 2, z, yaw, 1, function () {
        var n = 12;
        for (var q = 0; q < n; q++) { var f = 1 - q / n; mb.color(SD.shade(hex(0xe2b062), 0.9 + (q % 2) * 0.12), MAT.MATTE); mb.box(0, (q + 0.5) * s * 0.62 / n, 0, s * f, s * 0.62 / n, s * f); }
        mb.color(0xffd84a, MAT.METAL); mb.push(); mb.translate(0, s * 0.62, 0); mb.rotY(Math.PI / 4); mb.cyl(s * 0.075, 0, s * 0.08, 4, { flat: true }); mb.pop();
        mb.color(0x3a2418, MAT.MATTE); mb.box(0, s * 0.07, s * 0.47, s * 0.09, s * 0.14, s * 0.08);
      });
    }
    function cactus(x, y, z, sc) {
      at(mb, x, y - 0.2, z, rng.next() * TAU, sc, function () {
        mb.color(0x4a9a4c, MAT.GLOSS); mb.cyl(0.42, 0.38, 3.2, 8); mb.push(); mb.translate(0, 3.2, 0); mb.sphere(0.38, 8, 5); mb.pop();
        [[1, 1.3, 1.2], [-1, 1.9, 0.9]].forEach(function (a) { mb.push(); mb.translate(a[0] * 0.8, a[1], 0); mb.box(-a[0] * 0.35, 0, 0, 0.75, 0.4, 0.4); mb.cyl(0.25, 0.23, a[2], 7); mb.translate(0, a[2], 0); mb.sphere(0.23, 7, 5); mb.pop(); });
        mb.color(0xff6fa8, MAT.GLOSS); mb.push(); mb.translate(0, 3.6, 0); mb.ico(0.2); mb.pop();
      });
    }
    function obelisk(sc) {
      mb.push(); mb.scale(sc); mb.color(0xd9a864, MAT.MATTE); mb.box(0, 0.3, 0, 2, 1.4, 2); mb.box(0, 4.4, 0, 1.3, 7, 1.3, 0.72, 0.72);
      mb.color(0x7a3fd0, MAT.PAINT); for (var q = 0; q < 4; q++) mb.box(0, 2 + q * 1.5, 0, 1.32 - q * 0.09, 0.2, 1.32 - q * 0.09);
      mb.color(0xffd84a, MAT.METAL); mb.push(); mb.translate(0, 7.9, 0); mb.rotY(Math.PI / 4); mb.cyl(0.67, 0, 1.1, 4, { flat: true }); mb.pop(); mb.pop();
    }
    function catStatue(x, y, z, yaw, sc) {                              // a sitting stone cat guards the straight
      at(mb, x, y, z, yaw, sc, function () {
        mb.color(0xd9a864, MAT.PAINT); mb.box(0, 0.6, -0.6, 4.4, 1.8, 7); mb.color(0xe6bc78, MAT.PAINT);
        mb.rbox(0, 3, -1.4, 3, 3.4, 3.6, 0.7, 2); mb.rbox(0, 5.6, 0.2, 2.5, 2.4, 2.4, 0.7, 2);
        [-1, 1].forEach(function (s) { mb.rbox(s * 1, 1.9, 2, 0.9, 1, 2.8, 0.3, 2); mb.push(); mb.translate(s * 0.85, 6.6, 0.1); mb.cyl(0.55, 0, 1.2, 4, { flat: true }); mb.pop(); mb.color(0x2a1c30, MAT.GLASS); mb.box(s * 0.55, 5.8, 1.42, 0.46, 0.34, 0.1); mb.color(0xe6bc78, MAT.PAINT); });
        mb.color(0x7a3fd0, MAT.PAINT); mb.box(0, 4.35, 0.1, 2.9, 0.5, 2.9); mb.color(0xffd84a, MAT.METAL); mb.box(0, 4.3, 1.6, 0.7, 0.7, 0.2);
      });
    }
    var c = infield(w, 24), cy = w.heightAt(c[0], c[1]);
    pyramid(c[0], cy, c[1], Math.min(52, c[2] * 1.05), 0.5); placed.push([c[0], c[1], Math.min(38, c[2] * 0.75)]);
    [-1, 1].forEach(function (sd) { [['main', 0.1], ['s4', 0.5], ['s8', 0.6]].forEach(function (a) { k.frame(t.sOf(a[0], a[1]), sd * (WO + 2.4), 0); obelisk(1); mb.pop(); reserve(w, placed, t.sOf(a[0], a[1]), sd * (WO + 2.4), 2.5); }); });
    var p = [0, 0, 0]; [['s2', 0.9], ['s6', 0.5], ['s1', 0.9]].forEach(function (a) { var s = t.sOf(a[0], a[1]); t.pointAt(s, -(WO + 11), p); catStatue(p[0], w.heightAt(p[0], p[2]) - 0.4, p[2], t.headingAt(s) + Math.PI, 1.3); placed.push([p[0], p[2], 7]); });
    var pyr = 0, oasis = 0, cac = 0, tents = 0;
    scatter(w, rng, 900, 24, 6, function (x, y, z, d) { if (pyr > 5) return 0; pyr++; var s = rng.range(20, 38); if (d < WO + s * 0.75) return 0; pyramid(x, y, z, s, rng.next()); return s * 0.75; }, placed);
    scatter(w, rng, 700, 12, 4, function (x, y, z) {
      if (oasis > 4 || !flat(w, x, z, 5, 1.1)) return 0; oasis++;
      at(mb, x, y + 0.1, z, 0, 1, function () { mb.color(0x2fb8c8, MAT.GLASS); mb.cyl(5, 5, 0.12, 18); mb.color(0x6aa850, MAT.MATTE); for (var q = 0; q < 14; q++) { mb.push(); mb.rotY(q / 14 * TAU); mb.translate(5.2, 0, 0); mb.ico(rng.range(0.4, 0.8), { sy: 0.6 }); mb.pop(); } });
      for (var q = 0; q < 5; q++) k.palm(x + Math.cos(q * 1.3) * 6.3, y - 0.2, z + Math.sin(q * 1.3) * 6.3, rng.range(0.9, 1.3));
      return 9;
    }, placed);
    scatter(w, rng, 700, 10, 3, function (x, y, z, d) {
      if (tents > 12 || d > 46) return 0; tents++; var col = rng.pick([0xe2434f, 0x7a3fd0, 0x1fa89a, 0xf2f0e4]);
      at(mb, x, y - 0.2, z, rng.next() * TAU, 1.2, function () { for (var q = 0; q < 8; q++) { mb.color(q % 2 ? col : 0xfff4dc, MAT.MATTE); var a = q / 8 * TAU, b = (q + 1) / 8 * TAU; mb.quad([Math.cos(b) * 3, 0, Math.sin(b) * 3], [Math.cos(a) * 3, 0, Math.sin(a) * 3], [Math.cos(a) * 3, 2, Math.sin(a) * 3], [Math.cos(b) * 3, 2, Math.sin(b) * 3]); mb.tri([Math.cos(b) * 3.5, 1.9, Math.sin(b) * 3.5], [Math.cos(a) * 3.5, 1.9, Math.sin(a) * 3.5], [0, 4.4, 0]); } });
      return 4.5;
    }, placed);
    scatter(w, rng, 5000, 4, 1, function (x, y, z, d) { if (cac > 170) return 0; cac++; if (rng.next() < 0.66) { cactus(x, y, z, rng.range(0.7, 1.4)); return 1.8; } k.rock(x, y - 0.3, z, rng.range(0.7, 2.4)); return 2.6; }, placed);
    // far dunes and giant pyramids beyond the island
    mountains(mb, w, 20, 420, 22, 48, 0xd89a50, 0xe8b468, MAT.MATTE);
    [[-0.4, 520, 230], [0.1, 640, 300], [2.4, 600, 260], [3.9, 560, 220]].forEach(function (a) { pyramid(Math.cos(a[0]) * a[1], -4, Math.sin(a[0]) * a[1], a[2], a[0]); });
    // hot-air balloons
    [[0xe2434f, 0xffd84a], [0x7a3fd0, 0xffffff], [0x1fa89a, 0xfff0d2]].forEach(function (cc, q) {
      var g = new SD.MeshBuilder(4096);
      for (var j = 0; j < 12; j++) { g.color(cc[j % 2], MAT.GLOSS); g.sphere(6, 2, 10, { sy: 1.15, ph0: j / 12 * TAU, ph1: (j + 1) / 12 * TAU }); }
      g.color(0x8a5a38, MAT.MATTE); g.box(0, -10, 0, 2, 1.6, 2); g.color(0x4a3424, MAT.MATTE); [-1, 1].forEach(function (a) { [-1, 1].forEach(function (b) { g.box(a * 0.9, -8, b * 0.9, 0.08, 4, 0.08); }); });
      w.dynamic.push({ noShadow: true, built: g.build(), update: function (m, time) { var a = time * 0.02 + q * 2.1; M.fromPose(m, Math.cos(a) * 150, 48 + q * 9 + Math.sin(time * 0.4 + q) * 2, 120 + Math.sin(a) * 130, a, 0, 0); } });
    });
  };

  // ================================================================ 과자 나라
  S.candy = function (w, mb, k) {
    var t = w.track, rng = k.rng, WO = k.WO, placed = [], POP = [0xff5f9e, 0x4fc8e8, 0xffd84a, 0xa07af0, 0x5fd88a, 0xff8a4a], i;
    stand(w, k, placed, 0xff8fc0, 0xfff4e4);
    k.bunting(t.sOf('main', 0.15)); k.bunting(t.sOf('main', 0.75)); k.bunting(t.sOf('s8', 0.5));
    boards(k, t, 0.4, ['ad0', 'hero', 'drift', 'ad3', 'boost', 'ad2', 'ad5']);
    function cane(h) {                                                  // striped candy cane, hook leaning over +X
      for (var q = 0; q < 8; q++) { mb.color(q % 2 ? 0xff3f6e : 0xffffff, MAT.GLOSS); mb.push(); mb.translate(0, q * h / 8, 0); mb.cyl(0.28, 0.28, h / 8, 8, { caps: false }); mb.pop(); }
      var px = 0, py = h; for (q = 1; q <= 7; q++) { var a = q / 7 * Math.PI, nx = 0.9 - Math.cos(a) * 0.9, ny = h + Math.sin(a) * 0.9; mb.color(q % 2 ? 0xff3f6e : 0xffffff, MAT.GLOSS); mb.push(); var L = mb.alignY(px, py, 0, nx, ny, 0); mb.cyl(0.28, 0.28, L * 1.12, 8); mb.pop(); px = nx; py = ny; }
    }
    posts(w, mb, k, 26, 9, function (sd) { mb.push(); mb.rotY(sd > 0 ? Math.PI : 0); cane(3.6); mb.pop(); });
    function lolly(x, y, z, sc) {
      var c1 = rng.pick(POP), c2 = rng.pick([0xffffff, 0xfff0a8, 0xffd0e6]);
      at(mb, x, y - 0.3, z, rng.next() * TAU, sc, function () {
        mb.color(0xffffff, MAT.GLOSS); mb.cyl(0.15, 0.15, 3.6, 6); mb.translate(0, 5, 0);
        for (var q = 0; q < 12; q++) { mb.color(q % 2 ? c1 : c2, MAT.GLOSS); mb.sphere(1.65, 2, 8, { sz: 0.32, ph0: 0, ph1: 0.0001 }); var a = q / 12 * TAU, b = (q + 1) / 12 * TAU; [-1, 1].forEach(function (f) { var A = [0, 0, f * 0.42], B = [Math.cos(a) * 1.55, Math.sin(a) * 1.55, f * 0.3], C = [Math.cos(b) * 1.55, Math.sin(b) * 1.55, f * 0.3]; if (f > 0) mb.tri(A, B, C); else mb.tri(A, C, B); }); mb.quad([Math.cos(a) * 1.55, Math.sin(a) * 1.55, 0.3], [Math.cos(a) * 1.55, Math.sin(a) * 1.55, -0.3], [Math.cos(b) * 1.55, Math.sin(b) * 1.55, -0.3], [Math.cos(b) * 1.55, Math.sin(b) * 1.55, 0.3]); }
      });
    }
    function cupcake(x, y, z, sc) {
      var ic = rng.pick([0xff8fc0, 0xfff4e4, 0x9ae4e0, 0xb89af4]);
      at(mb, x, y - 0.2, z, rng.next() * TAU, sc, function () {
        for (var q = 0; q < 14; q++) { mb.push(); mb.rotY(q / 14 * TAU); mb.color(q % 2 ? 0xffd84a : 0xff9a4a, MAT.PAINT); mb.translate(1.42, 0.85, 0); mb.rotZ(-0.2); mb.box(0, 0, 0, 0.4, 1.7, 0.7); mb.pop(); }
        mb.color(0xc88a58, MAT.MATTE); mb.cyl(1.25, 1.6, 1.8, 14); mb.color(ic, MAT.GLOSS);
        [[1.75, 1.9], [1.35, 2.7], [0.85, 3.4]].forEach(function (a) { mb.push(); mb.translate(0, a[1], 0); mb.sphere(a[0], 14, 8, { sy: 0.45 }); mb.pop(); });
        mb.color(0xe2243f, MAT.GLOSS); mb.push(); mb.translate(0, 4.05, 0); mb.sphere(0.48, 10, 8); mb.pop();
        for (q = 0; q < 16; q++) { var a = rng.next() * TAU, r = rng.range(0.6, 1.5); mb.color(rng.pick(POP), MAT.GLOSS); mb.push(); mb.translate(Math.cos(a) * r, 3.75 - r * 0.8, Math.sin(a) * r); mb.rotY(a * 3); mb.box(0, 0, 0, 0.32, 0.12, 0.12); mb.pop(); }
      });
    }
    function donut(R, r, col) {
      for (var q = 0; q < 24; q++) for (var j = 0; j < 10; j++) {
        var f = function (a, b) { var A = a / 24 * TAU, B = b / 10 * TAU; return [[Math.cos(A) * (R + r * Math.cos(B)), r * Math.sin(B), Math.sin(A) * (R + r * Math.cos(B))], [Math.cos(A) * Math.cos(B), Math.sin(B), Math.sin(A) * Math.cos(B)]]; };
        var a = f(q, j), b = f(q, j + 1), c = f(q + 1, j + 1), d = f(q + 1, j);
        mb.color(j < 5 ? col : 0xd9a05e, j < 5 ? MAT.GLOSS : MAT.MATTE); mb.quadN(a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]);
      }
      for (q = 0; q < 34; q++) { var A = rng.next() * TAU, B = rng.range(0.4, 2.7); mb.color(rng.pick(POP), MAT.GLOSS); mb.push(); mb.translate(Math.cos(A) * (R + r * Math.cos(B)), r * Math.sin(B), Math.sin(A) * (R + r * Math.cos(B))); mb.rotY(A * 5); mb.box(0, 0, 0, r * 0.32, r * 0.14, r * 0.12); mb.pop(); }
    }
    // giant doughnuts to drive through
    [['s2', 0.4, 0xff8fc0], ['s4', 0.85, 0x8a5a3c], ['s7', 0.85, 0x9ae4e0], ['s8', 0.2, 0xffd84a]].forEach(function (a) { k.frame(t.sOf(a[0], a[1]), 0, 0); mb.translate(0, 0.5, 0); mb.rotX(-Math.PI / 2); donut(WO + 3, 2.1, a[2]); mb.pop(); });
    // gingerbread castle
    var c = infield(w, 22), cy = w.heightAt(c[0], c[1]);
    at(mb, c[0], cy - 1, c[1], 0.4, 1.25, function () {
      function tw(x, z, h, r, roof) {
        mb.push(); mb.translate(x, 0, z); mb.color(0xc98a54, MAT.MATTE); mb.cyl(r, r * 0.94, h, 14); mb.color(0xffffff, MAT.GLOSS); for (var q = 0; q < 14; q++) { var a = q / 14 * TAU; mb.push(); mb.translate(Math.cos(a) * r, h, Math.sin(a) * r); mb.sphere(r * 0.24, 7, 5); mb.pop(); }
        for (q = 0; q < 6; q++) { mb.color(q % 2 ? roof : 0xffffff, MAT.GLOSS); mb.push(); mb.translate(0, h + q * r * 0.42, 0); mb.cyl(r * 1.2 * (1 - q / 6), r * 1.2 * (1 - (q + 1) / 6), r * 0.42, 14, { caps: false }); mb.pop(); }
        mb.color(0xffe08a, MAT.EMISSIVE); for (q = 0; q < 4; q++) { mb.push(); mb.rotY(q * Math.PI / 2); mb.box(0, h * 0.66, r * 0.95, r * 0.4, r * 0.62, 0.2); mb.pop(); } mb.pop();
      }
      tw(0, 0, 17, 4.2, 0xff5f9e); tw(-8, 3, 11, 2.8, 0x4fc8e8); tw(8, 3, 11, 2.8, 0xffd84a); tw(-5, -7, 9, 2.4, 0xa07af0); tw(6, -7, 9, 2.4, 0x5fd88a);
      mb.color(0xb87848, MAT.MATTE); mb.box(0, 3, 5, 16, 6, 2.4); mb.color(0xffffff, MAT.GLOSS); mb.box(0, 6.1, 5, 16.4, 0.5, 2.8); mb.color(0x7a4a2c, MAT.MATTE); mb.box(0, 2, 6.3, 3.4, 4.2, 0.2);
    });
    placed.push([c[0], c[1], 19]);
    var cup = 0, lol = 0, tr = 0, cho = 0;
    scatter(w, rng, 900, 9, 3, function (x, y, z, d) { if (cup > 22 || !flat(w, x, z, 3, 1.4)) return 0; cup++; var s = rng.range(0.9, d > 34 ? 2.8 : 1.5); cupcake(x, y, z, s); return 2.2 * s; }, placed);
    scatter(w, rng, 900, 8, 3, function (x, y, z) { if (cho > 14) return 0; cho++; at(mb, x, y - 0.8, z, rng.next() * TAU, rng.range(0.8, 1.5), function () { mb.rotZ(rng.range(-0.25, 0.25)); mb.color(0x6a3a22, MAT.GLOSS); mb.rbox(0, 2.6, 0, 4, 5.6, 0.8, 0.12, 1); for (var a = 0; a < 3; a++) for (var b = 0; b < 4; b++) { mb.color(0x7e4a2c, MAT.GLOSS); mb.box(-1.2 + a * 1.2, 0.8 + b * 1.3, 0, 1, 1.1, 1.05, 0.86, 1); } mb.color(0xff5f9e, MAT.PAINT); mb.box(0, 0.7, 0, 4.2, 2, 1.12); }); return 3.4; }, placed);
    scatter(w, rng, 2600, 3.4, 1, function (x, y, z, d) { if (lol > 120 || d > 60) return 0; lol++; lolly(x, y, z, rng.range(0.65, 1.5)); return 2; }, placed);
    scatter(w, rng, 3600, 5, 0.8, function (x, y, z) { if (tr > 170) return 0; tr++; k.roundTree(x, y, z, rng.range(0.85, 1.6)); return 3; }, placed);
    scatter(w, rng, 900, 2.4, 0.4, function (x, y, z, d) { if (d > WO + 9) return 0; mb.color(rng.pick(POP), MAT.GLOSS); mb.push(); mb.translate(x, y + 0.3, z); mb.sphere(rng.range(0.45, 0.9), 10, 7, { sy: 0.85 }); mb.pop(); return 1.1; }, placed);
    // ice-cream mountains
    for (i = 0; i < 15; i++) { var a = i / 15 * TAU, r = rng.range(400, 500), s = rng.range(34, 62); at(mb, Math.cos(a) * r, -8, Math.sin(a) * r, 0, 1, function () { mb.color(rng.pick([0xffb4d4, 0xfff0dc, 0xa8e8d8, 0xd4bcf8, 0xb07858]), MAT.MATTE); mb.sphere(s, 18, 10, { sy: 1.05 }); mb.color(rng.pick([0x8a5236, 0xffffff, 0xff7fb0]), MAT.MATTE); mb.push(); mb.translate(0, s * 0.16, 0); mb.sphere(s, 18, 6, { sy: 1, th1: 1.0 }); mb.pop(); mb.color(0xe2243f, MAT.GLOSS); mb.push(); mb.translate(0, s * 1.24, 0); mb.sphere(s * 0.13, 10, 7); mb.pop(); }); }
    // balloons shaped like sweets
    POP.slice(0, 4).forEach(function (cc, q) {
      var g = new SD.MeshBuilder(1024); g.color(cc, MAT.GLOSS); g.sphere(2.6, 14, 10); g.color(0xffffff, MAT.GLOSS); g.sphere(2.66, 14, 2, { th0: 1.4, th1: 1.74 });
      [-1, 1].forEach(function (sd) { g.color(cc, MAT.GLOSS); g.push(); g.translate(sd * 2.4, 0, 0); g.rotZ(-sd * Math.PI / 2); g.cyl(0.3, 1.5, 1.9, 8, { flat: true }); g.pop(); });
      w.dynamic.push({ noShadow: true, built: g.build(), update: function (m, time) { M.fromPose(m, c[0] + Math.cos(q * 1.6 + time * 0.05) * 62, 34 + q * 5 + Math.sin(time * 0.8 + q) * 2, c[1] + Math.sin(q * 1.6 + time * 0.05) * 62, time * 0.4 + q, 0.2, Math.sin(time + q) * 0.15); } });
    });
  };

  // ================================================================ dinosaurs (shared by the scenery and the crossings)
  function dinosaur(mb, body, belly, spot) {                             // long-neck, facing +Z, feet on y = 0, about 9 m tall
    mb.color(body, MAT.GLOSS); mb.push(); mb.translate(0, 3.5, 0); mb.sphere(2, 16, 12, { sz: 1.5, sy: 0.95 }); mb.pop();
    mb.color(belly, MAT.GLOSS); mb.push(); mb.translate(0, 3.05, 0.1); mb.sphere(1.82, 14, 10, { sz: 1.45, sy: 0.9 }); mb.pop();
    mb.color(body, MAT.GLOSS);
    [[-1, 1.5], [1, 1.5], [-1, -1.5], [1, -1.5]].forEach(function (l) { mb.color(body, MAT.GLOSS); mb.push(); mb.translate(l[0] * 1.15, 0, l[1]); mb.cyl(0.78, 0.68, 3, 10); mb.color(0xfff0d0, MAT.GLOSS); for (var q = -1; q < 2; q++) { mb.push(); mb.translate(q * 0.36, 0.2, 0.68); mb.sphere(0.2, 6, 5); mb.pop(); } mb.pop(); });
    var px = 0, py = 4.2, pz = 2.3, q; mb.color(body, MAT.GLOSS);
    for (q = 1; q <= 6; q++) { var u = q / 6, ny = 4.2 + 4.2 * u, nz = 2.3 + 1.7 * Math.sin(u * 1.7); mb.push(); var L = mb.alignY(0, py, pz, 0, ny, nz); mb.cyl(1.0 - 0.09 * (q - 1), 1.0 - 0.09 * q, L * 1.1, 10); mb.pop(); py = ny; pz = nz; }
    mb.push(); mb.translate(0, 8.8, 4.5); mb.sphere(0.98, 14, 10, { sz: 1.35, sy: 0.9 });
    [-1, 1].forEach(function (s) { mb.color(0xffffff, MAT.GLOSS); mb.push(); mb.translate(s * 0.68, 0.4, 0.45); mb.sphere(0.34, 9, 7); mb.color(0x1a1c22, MAT.GLASS); mb.translate(s * 0.16, 0.02, 0.17); mb.sphere(0.2, 8, 6); mb.pop(); mb.color(0xff9a9a, MAT.GLOSS); mb.push(); mb.translate(s * 0.72, -0.16, 0.8); mb.sphere(0.17, 7, 5); mb.pop(); });
    mb.pop();
    mb.color(body, MAT.GLOSS); py = 3.6; pz = -2.4; for (q = 1; q <= 5; q++) { var y2 = 3.6 - q * 0.42, z2 = -2.4 - q * 0.95; mb.push(); var L2 = mb.alignY(0, py, pz, 0, y2, z2); mb.cyl(0.95 - 0.17 * (q - 1), 0.95 - 0.17 * q, L2 * 1.1, 9); mb.pop(); py = y2; pz = z2; }
    mb.color(spot, MAT.GLOSS); for (q = 0; q < 7; q++) { mb.push(); mb.translate(0, 5.35 - Math.abs(q - 3) * 0.2, 1.8 - q * 0.65); mb.cyl(0.34, 0, 0.75, 4, { flat: true }); mb.pop(); }
  }
  function ptero(mb, col) { mb.two = true; mb.color(col, MAT.MATTE); mb.sphere(0.8, 10, 7, { sz: 2.2 }); [-1, 1].forEach(function (s) { mb.tri([s * 0.4, 0.2, 1], [s * 0.4, 0.2, -1.2], [s * 5.4, 0.8, -1]); }); mb.push(); mb.translate(0, 0.4, 2.1); mb.sphere(0.5, 8, 6); mb.color(0xffc53a, MAT.MATTE); mb.rotX(Math.PI / 2); mb.cyl(0.3, 0, 1.7, 5); mb.pop(); mb.two = false; }

  // ================================================================ 공룡 정글
  S.dino = function (w, mb, k) {
    var t = w.track, rng = k.rng, WO = k.WO, placed = [], i;
    stand(w, k, placed, 0xf07a1e, 0x2c7a4a);
    boards(k, t, 0.38, ['ad3', 'hero', 'boost', 'ad1', 'drift', 'ad2', 'ad4']);
    // zebra crossings, warning posts and trampled gaps where the dinosaurs walk
    t.haz.forEach(function (h) {
      k.frame(h.s, 0, 0); for (i = -4; i <= 4; i++) { mb.color(0xffd84a, MAT.PAINT); mb.box(i * 1.6, 0.03, 0, 0.8, 0.02, 4.6); } mb.pop();
      [-1, 1].forEach(function (sd) {
        k.frame(h.s - 4.6, sd * (WO + 0.9), 0); mb.color(0x6a4a2c, MAT.MATTE); mb.cyl(0.16, 0.14, 3.6, 6); mb.color(0xffc53a, MAT.EMISSIVE); mb.translate(0, 4, 0); mb.rotX(Math.PI / 2); mb.rotY(Math.PI / 4); mb.translate(0, -0.08, 0); mb.cyl(0.95, 0.95, 0.16, 4, { flat: true }); mb.pop();
        k.frame(h.s - 4.72, sd * (WO + 0.9), 0); mb.color(0x1a1c22, MAT.MATTE); mb.box(0, 4.15, 0, 0.16, 0.6, 0.1); mb.box(0, 3.65, 0, 0.16, 0.16, 0.1); mb.pop();
        reserve(w, placed, h.s, sd * (WO + 5), 6); reserve(w, placed, h.s, sd * (WO + 13), 6);
      });
    });
    function jungleTree(x, y, z, sc) {
      at(mb, x, y - 0.5, z, rng.next() * TAU, sc, function () {
        var h = rng.range(6, 9.5); mb.color(0x6a4e34, MAT.MATTE); mb.cyl(0.75, 0.42, h, 7, { caps: false, flat: true });
        for (var q = 0; q < 5; q++) { mb.push(); mb.rotY(q * 1.26); mb.rotZ(0.9); mb.color(0x5a4230, MAT.MATTE); mb.cyl(0.4, 0.05, 1.7, 4, { flat: true }); mb.pop(); }
        mb.uvc(0.04, rng.next() * TAU);
        for (q = 0; q < 4; q++) { mb.color(rng.pick(k.C.leaf), MAT.FOLIAGE); mb.push(); mb.translate(Math.cos(q * 1.7) * 1.5, h + (q % 2) * 1.1, Math.sin(q * 1.7) * 1.5); mb.ico(rng.range(1.9, 2.7), { detail: 1, jitter: 0.12, rng: rng, sy: 0.6 }); mb.pop(); }
        mb.uvc(0, 0); mb.color(0x3f8c32, MAT.FLAG); mb.two = true; for (q = 0; q < 3; q++) { mb.push(); mb.rotY(q * 2.1); mb.box(1.9, h - 1.6, 0, 0.09, 3.4, 0.09); mb.pop(); } mb.two = false;
      });
    }
    function fern(x, y, z, sc) { at(mb, x, y, z, rng.next() * TAU, sc, function () { mb.two = true; mb.uvc(0.05, x); for (var q = 0; q < 8; q++) { mb.push(); mb.rotY(q / 8 * TAU); mb.color(q % 2 ? 0x54b03e : 0x3c9a3a, MAT.FOLIAGE); mb.quad([-0.16, 0, 0], [0.16, 0, 0], [0.32, 1, 1], [-0.32, 1, 1]); mb.tri([-0.32, 1, 1], [0.32, 1, 1], [0, 0.7, 2.1]); mb.pop(); } mb.uvc(0, 0); mb.two = false; }); }
    function egg(x, y, z, sc) { at(mb, x, y, z, 0, sc, function () { mb.color(0x8a6a40, MAT.MATTE); for (var q = 0; q < 12; q++) { mb.push(); mb.rotY(q / 12 * TAU); mb.translate(1.7, 0.2, 0); mb.rotY(0.4); mb.box(0, 0, 0, 0.35, 0.4, 1.2); mb.pop(); } [[0, 0], [0.8, 0.6], [-0.7, 0.7]].forEach(function (e, q) { mb.color([0xfff0d0, 0xc8f0e0, 0xffd8c0][q], MAT.GLOSS); mb.push(); mb.translate(e[0], 0.8, e[1]); mb.sphere(0.72, 12, 9, { sy: 1.3 }); mb.color([0x5fc07a, 0xff9a4a, 0xa07af0][q], MAT.GLOSS); mb.translate(0.35, 0.3, 0.5); mb.sphere(0.24, 7, 5); mb.pop(); }); }); }
    // stone heads / ruins: a moss-covered gate
    [['s3', 0.75], ['s7', 0.1]].forEach(function (a) { k.frame(t.sOf(a[0], a[1]), 0, 0); [-1, 1].forEach(function (sd) { for (var q = 0; q < 5; q++) { mb.color(q % 2 ? 0x7e7e68 : 0x6a6a58, MAT.ROCK); mb.box(sd * (WO + 2.4), q * 2 + 0.4, 0, 3.4 - q * 0.14, 2, 3.4 - q * 0.14); } mb.color(0x4a9a38, MAT.MATTE); mb.box(sd * (WO + 2.4), 5, 0, 3.25, 0.5, 3.3); }); mb.color(0x74745e, MAT.ROCK); mb.box(0, 10.6, 0, WO * 2 + 9, 2, 3.6); mb.color(0x4a9a38, MAT.MATTE); mb.box(0, 11.7, 0, WO * 2 + 9.4, 0.4, 4); mb.pop(); });
    // a waterfall cliff in the infield
    var c = infield(w, 22), cy = w.heightAt(c[0], c[1]), R = Math.min(20, c[2] * 0.6);
    at(mb, c[0], cy - 2, c[1], 0.6, 1, function () {
      for (var q = 0; q < 6; q++) { mb.color(q % 2 ? 0x6e705c : 0x5e6050, MAT.ROCK); mb.push(); mb.translate(rng.range(-2, 2), q * 4.4, -3 + rng.range(-1, 1)); mb.cyl(R * (0.72 - q * 0.075), R * (0.68 - q * 0.075), 4.6, 9, { flat: true }); mb.pop(); }
      mb.color(0x4a9a38, MAT.MATTE); mb.push(); mb.translate(0, 26.6, -3); mb.cyl(R * 0.36, R * 0.3, 0.8, 9); mb.pop();
      mb.color(0xc4f4f4, MAT.ICE); mb.box(0, 13.5, R * 0.5, 5, 27, 1.6, 0.8, 0.6); mb.color(0x3fb8b0, MAT.GLASS); mb.push(); mb.translate(0, 2.05, R * 0.72); mb.cyl(8, 8, 0.2, 20); mb.pop();
    });
    placed.push([c[0], c[1], R + 3]); w.fxPoints.push({ x: c[0] + Math.sin(0.6) * R * 0.6, y: cy + 0.8, z: c[1] + Math.cos(0.6) * R * 0.6, kind: 'mist' });
    var din = 0, eg = 0, tr = 0, fe = 0;
    scatter(w, rng, 900, 14, 5, function (x, y, z) { if (din > 6 || !flat(w, x, z, 4, 2)) return 0; din++; var cc = rng.pick([[0x5f9ae0, 0xd8ecff, 0x2f5fb0], [0xe28a4a, 0xffe4c0, 0xa8502a], [0x9a7ad8, 0xe8dcff, 0x6a4ab0], [0x6ab85a, 0xe8f8c8, 0x3a7a3a]]); at(mb, x, y - 0.2, z, rng.next() * TAU, rng.range(0.8, 1.5), function () { dinosaur(mb, cc[0], cc[1], cc[2]); }); return 7; }, placed);
    scatter(w, rng, 500, 4, 2, function (x, y, z, d) { if (eg > 14 || d > WO + 14) return 0; eg++; egg(x, y, z, rng.range(0.8, 1.2)); return 2.4; }, placed);
    scatter(w, rng, 6000, 7, 0.6, function (x, y, z) { if (tr > 230) return 0; tr++; if (rng.next() < 0.25) k.palm(x, y, z, rng.range(1, 1.6)); else jungleTree(x, y, z, rng.range(0.8, 1.35)); return 2.7; }, placed);
    scatter(w, rng, 4000, 2.4, 0.2, function (x, y, z, d) { if (fe > 260 || d > WO + 22) return 0; fe++; fern(x, y, z, rng.range(0.8, 1.7)); return 1; }, placed);
    mountains(mb, w, 16, 430, 60, 125, 0x4a8a5a, 0x6aa468, MAT.MATTE); mountains(mb, w, 10, 620, 130, 220, 0x5f9488, 0x88b8a4, MAT.MATTE);
    [0xd87a4a, 0x7a8ad8, 0xd8b04a, 0xb85a8a].forEach(function (cc, q) { var g = new SD.MeshBuilder(1024); ptero(g, cc); w.dynamic.push({ built: g.build(), noShadow: true, update: function (m, time) { var a = time * (0.13 + q * 0.02) + q * 1.7, r = 70 + q * 26; M.fromPose(m, Math.cos(a) * r + c[0], 38 + q * 6 + Math.sin(time * 0.9 + q) * 4, Math.sin(a) * r + c[1], -a, 0, 0.35 + Math.sin(time * 4 + q) * 0.12); } }); });
  };

  // ================================================================ 유령 마을
  S.ghost = function (w, mb, k) {
    var t = w.track, rng = k.rng, WO = k.WO, placed = [], i, NE = 0x8affb0;
    stand(w, k, placed, 0x5a3a9a, 0x2a3048);
    boards(k, t, 0.42, ['drift', 'ad2', 'hero', 'ad0', 'boost', 'ad5', 'ad3']);
    var P = w.map.env.night[0];
    for (i = 0; i * P + P / 2 < t.length; i++) {                         // crooked gas lamps, matched to the road's light pools
      var side = i % 2 ? -1 : 1; k.frame(i * P + P / 2, side * (WO + 1.1), 0); mb.rotZ(side * 0.09); mb.color(0x23262f, MAT.METAL); mb.cyl(0.17, 0.1, 4.8, 6); mb.box(-side * 0.55, 4.7, 0, 1.3, 0.12, 0.12); mb.color(0xb4ffc8, MAT.EMISSIVE); mb.box(-side * 1.1, 4.2, 0, 0.42, 0.62, 0.42); mb.color(0x23262f, MAT.METAL); mb.push(); mb.translate(-side * 1.1, 4.52, 0); mb.cyl(0.46, 0, 0.4, 4, { flat: true }); mb.pop(); mb.pop();
    }
    function house(x, y, z, yaw, sc) {
      var col = rng.pick([0x4a4460, 0x3e4a58, 0x54424e, 0x40404e]), h = rng.range(5, 9);
      at(mb, x, y - 0.8, z, yaw, sc, function () {
        mb.rotZ(rng.range(-0.05, 0.05)); mb.color(col, MAT.MATTE); mb.box(0, h / 2, 0, 6, h, 5.4, 1.08, 1.08);
        mb.color(SD.shade(hex(col), 0.8), MAT.MATTE); for (var q = 1; q < h; q += 1) mb.box(0, q, 0, 6.15 + q * 0.05, 0.12, 5.55 + q * 0.045);
        mb.color(0x2a2438, MAT.TILE); mb.push(); mb.translate(0, h, 0); mb.rotY(Math.PI / 4); mb.cyl(5.4, 0.5, 5, 4, { flat: true }); mb.pop();
        if (rng.next() < 0.6) { mb.color(col, MAT.MATTE); mb.push(); mb.translate(2, 0, 2); mb.cyl(1.5, 1.5, h + 3, 8, { flat: true }); mb.translate(0, h + 3, 0); mb.color(0x2a2438, MAT.TILE); mb.cyl(2.1, 0, 4.6, 8, { flat: true }); mb.pop(); }
        var lit = rng.next() < 0.7 ? 0xffc85a : NE; [-1, 1].forEach(function (s) { [-1, 1].forEach(function (f) { for (var r = 0; r < (h > 6.5 ? 2 : 1); r++) { mb.color(rng.next() < 0.75 ? lit : 0x1a1c28, MAT.EMISSIVE); mb.box(s * 1.5, 2.6 + r * 2.8, f * 2.86, 1, 1.4, 0.1); mb.color(0x1e2030, MAT.MATTE); mb.box(s * 1.5, 2.6 + r * 2.8, f * 2.9, 0.12, 1.4, 0.1); mb.box(s * 1.5, 2.6 + r * 2.8, f * 2.9, 1, 0.12, 0.1); } }); });
        mb.color(0x1e1a28, MAT.MATTE); mb.box(0, 1.6, 2.86, 1.2, 2.4, 0.14);
      });
    }
    function tomb(x, y, z) { at(mb, x, y - 0.2, z, rng.range(-0.5, 0.5), rng.range(0.9, 1.4), function () { mb.rotX(rng.range(-0.18, 0.18)); mb.color(rng.pick([0x7a7e8c, 0x686c7a, 0x8a8e9a]), MAT.PAINT); if (rng.next() < 0.3) { mb.box(0, 0.9, 0, 0.3, 1.9, 0.3); mb.box(0, 1.3, 0, 1.1, 0.3, 0.3); } else { mb.box(0, 0.6, 0, 1, 1.3, 0.3); mb.push(); mb.translate(0, 1.25, -0.15); mb.rotX(Math.PI / 2); mb.cyl(0.5, 0.5, 0.3, 12); mb.pop(); } mb.color(0x4c5a4a, MAT.MATTE); mb.box(0, 0.12, 0.9, 1.1, 0.26, 1.6); }); }
    function deadTree(x, y, z, sc) { at(mb, x, y - 0.3, z, rng.next() * TAU, sc, function () { mb.color(0x2a2630, MAT.MATTE); mb.cyl(0.42, 0.18, 4.4, 6, { flat: true }); for (var q = 0; q < 7; q++) { mb.push(); mb.translate(0, 1.8 + q * 0.38, 0); mb.rotY(q * 2.3); mb.rotZ(rng.range(0.5, 1.2)); mb.cyl(0.15, 0.03, rng.range(1.5, 2.8), 4, { flat: true }); mb.translate(0, 1.4, 0); mb.rotZ(0.7); mb.cyl(0.07, 0.01, 1.1, 4, { flat: true }); mb.pop(); } }); }
    function pumpkin(x, y, z, sc) { at(mb, x, y, z, rng.next() * TAU, sc, function () { mb.color(0xf08a24, MAT.GLOSS); for (var q = 0; q < 7; q++) { mb.push(); mb.rotY(q / 7 * TAU); mb.translate(0.42, 0.62, 0); mb.sphere(0.62, 9, 7, { sz: 0.75, sy: 1.02 }); mb.pop(); } mb.color(0x3f6a34, MAT.MATTE); mb.push(); mb.translate(0, 1.1, 0); mb.cyl(0.13, 0.08, 0.4, 5); mb.pop(); mb.color(0xffe45e, MAT.EMISSIVE); [-1, 1].forEach(function (s) { mb.push(); mb.translate(s * 0.34, 0.76, 0.93); mb.tri([-0.17, -0.12, 0], [0.17, -0.12, 0], [0, 0.18, 0]); mb.pop(); }); mb.box(0, 0.42, 0.98, 0.78, 0.13, 0.06); mb.box(-0.16, 0.52, 0.99, 0.13, 0.12, 0.06); mb.box(0.2, 0.33, 0.99, 0.13, 0.12, 0.06); }); }
    // iron arches over the road
    [['main', 0.14], ['s3', 0.3], ['s6', 0.7], ['s8', 0.35], ['s10', 0.8]].forEach(function (a) { k.frame(t.sOf(a[0], a[1]), 0, 0); [-1, 1].forEach(function (sd) { mb.color(0x565a66, MAT.ROCK); mb.box(sd * (WO + 1.7), 3, 0, 1.6, 7, 1.6); mb.push(); mb.translate(sd * (WO + 1.7), 6.6, 0); pumpkin(0, 0, 0, 1.2); mb.pop(); }); for (var q = 0; q < 12; q++) { var A = q / 12 * Math.PI, B = (q + 1) / 12 * Math.PI, r = WO + 1.5; mb.color(0x23262f, MAT.METAL); mb.push(); var L = mb.alignY(Math.cos(A) * r, 6 + Math.sin(A) * 3, 0, Math.cos(B) * r, 6 + Math.sin(B) * 3, 0); mb.cyl(0.14, 0.14, L * 1.03, 5); mb.pop(); if (q % 2) { mb.push(); mb.translate(Math.cos(A) * r, 6 + Math.sin(A) * 3 + 0.1, 0); mb.cyl(0.13, 0, 1, 4); mb.pop(); } } mb.pop(); });
    // the manor on its hill
    var c = infield(w, 22), cy = w.heightAt(c[0], c[1]);
    at(mb, c[0], cy - 2, c[1], 2.6, 1, function () { mb.color(0x3a4a40, MAT.MATTE); mb.cyl(18, 11, 7, 12, { flat: true }); });
    house(c[0], cy + 5.4, c[1], 2.6, 1.9); house(c[0] - 8, cy + 4.4, c[1] + 4, 2.4, 1.2); placed.push([c[0], c[1], 20]);
    var ho = 0, to = 0, tr = 0, pu = 0;
    scatter(w, rng, 2600, 9, 2, function (x, y, z, d) { if (ho > 46 || d > 60 || d < WO + 8 || Math.abs(w.heightAt(x + 3, z) - y) > 1.8) return 0; ho++; house(x, y, z, t.headingAt(t.nearest(x, z, -1) * t.ds) + Math.PI / 2, rng.range(0.9, 1.25)); return 5.2; }, placed);
    scatter(w, rng, 1200, 3, 0.4, function (x, y, z, d) { if (to > 110 || d > WO + 26) return 0; to++; tomb(x, y, z); return 1.3; }, placed);
    scatter(w, rng, 700, 2.2, 0.6, function (x, y, z, d) { if (pu > 60 || d > WO + 9) return 0; pu++; pumpkin(x, y, z, rng.range(0.7, 1.5)); return 1.4; }, placed);
    scatter(w, rng, 3600, 5, 0.6, function (x, y, z) { if (tr > 170) return 0; tr++; deadTree(x, y, z, rng.range(0.9, 1.8)); return 2; }, placed);
    mountains(mb, w, 17, 430, 60, 130, 0x2c3450, 0x384468, MAT.MATTE);
    // bats
    for (i = 0; i < 5; i++) (function (q) { var g = new SD.MeshBuilder(256); g.two = true; g.color(0x15131f, MAT.MATTE); g.sphere(0.4, 7, 5); [-1, 1].forEach(function (s) { g.tri([0, 0, 0.3], [0, 0, -0.4], [s * 1.5, 0.6, 0]); g.tri([s * 1.5, 0.6, 0], [0, 0, -0.4], [s * 2.4, -0.1, -0.5]); }); w.dynamic.push({ noShadow: true, built: g.build(), update: function (m, time) { var a = time * (0.5 + q * 0.07) + q * 1.3; M.fromPose(m, c[0] + Math.cos(a) * (18 + q * 7), cy + 26 + Math.sin(time * 1.7 + q) * 4, c[1] + Math.sin(a) * (18 + q * 7), -a, 0, 0); M.scale(m, m, 1.5, 1.5 * Math.sin(time * 13 + q), 1.5); } }); })(i);
  };

  // ================================================================ 달 기지
  S.moon = function (w, mb, k) {
    var t = w.track, rng = k.rng, WO = k.WO, placed = [], i, B = 0x6ad4ff, O = 0xff9a4a;
    stand(w, k, placed, 0x2f6fe0, 0xeef2ff);
    boards(k, t, 0.4, ['hero', 'ad4', 'boost', 'ad2', 'drift', 'ad0', 'ad5']);
    posts(w, mb, k, 22, 7, function (sd, q) { mb.color(0xc4cad8, MAT.METAL); mb.cyl(0.22, 0.16, 3.4, 8); mb.color(q % 4 < 2 ? B : O, MAT.NEON); mb.uvc(q * 0.4, 0.5); mb.push(); mb.translate(0, 3.5, 0); mb.sphere(0.34, 9, 7); mb.pop(); mb.uvc(0, 0); });
    for (i = 0; i < 9; i++) arch(mb, k, t.sOf('s4', 0.45 + i * 0.06), i % 2 ? O : B, WO + 0.7, 13, 0.3, 0.7);
    [['main', 0.08], ['s1', 0.5], ['s2', 0.6], ['s6', 0.5]].forEach(function (a, n) { arch(mb, k, t.sOf(a[0], a[1]), n % 2 ? O : B, WO + 0.7, 13, 0.3, 0.4); });
    function crater(x, y, z, r) { mb.push(); mb.translate(x, y, z); for (var q = 0; q < 16; q++) { var A = q / 16 * TAU, C = (q + 1) / 16 * TAU, f = function (a, rr, h) { return [Math.cos(a) * rr, h, Math.sin(a) * rr]; }; mb.color(q % 2 ? 0xb4b8c6 : 0xa6aab8, MAT.MATTE); mb.quad(f(C, r * 1.35, -0.3), f(A, r * 1.35, -0.3), f(A, r, r * 0.17), f(C, r, r * 0.17)); mb.color(0x767a88, MAT.MATTE); mb.quad(f(C, r, r * 0.17), f(A, r, r * 0.17), f(A, r * 0.7, 0.06), f(C, r * 0.7, 0.06)); mb.color(0x6c707e, MAT.MATTE); mb.tri(f(C, r * 0.7, 0.06), f(A, r * 0.7, 0.06), [0, 0.04, 0]); } mb.pop(); }
    function dome(x, y, z, r) {
      at(mb, x, y - 0.4, z, rng.next() * TAU, r / 5, function () {
        mb.color(0xdfe4f0, MAT.PAINT); mb.cyl(5.3, 5.1, 1.5, 20); mb.color(0x9ad0f4, MAT.GLASS); mb.push(); mb.translate(0, 1.4, 0); mb.sphere(4.7, 20, 8, { th1: Math.PI / 2 }); mb.pop();
        mb.color(0xdfe4f0, MAT.PAINT); for (var q = 0; q < 6; q++) { mb.push(); mb.rotY(q / 6 * Math.PI); for (var j = 0; j < 10; j++) { var A = j / 10 * Math.PI, C = (j + 1) / 10 * Math.PI; mb.push(); var L = mb.alignY(Math.cos(A) * 4.75, 1.4 + Math.sin(A) * 4.75, 0, Math.cos(C) * 4.75, 1.4 + Math.sin(C) * 4.75, 0); mb.cyl(0.1, 0.1, L * 1.05, 4, { caps: false }); mb.pop(); } mb.pop(); }
        mb.color(B, MAT.NEON); mb.uvc(x, 0.3); mb.push(); mb.translate(0, 1.4, 0); mb.cyl(5.2, 5.2, 0.18, 20); mb.pop(); mb.uvc(0, 0); mb.color(0xeef2ff, MAT.PAINT); mb.box(0, 1.2, 5.6, 2.2, 2.6, 2.4); mb.color(0x2f6fe0, MAT.GLOSS); mb.box(0, 1.1, 6.83, 1.3, 1.9, 0.08);
      });
    }
    function dish(x, y, z, sc) { at(mb, x, y - 0.3, z, rng.next() * TAU, sc, function () { mb.color(0xc4cad8, MAT.METAL); mb.cyl(0.8, 0.4, 3.4, 8); mb.translate(0, 4, 0); mb.rotX(0.8); mb.two = true; mb.color(0xeef2ff, MAT.PAINT); mb.push(); mb.translate(0, 2.6, 0); mb.sphere(3, 18, 4, { th0: Math.PI * 0.62, th1: Math.PI }); mb.pop(); mb.two = false; mb.color(O, MAT.NEON); mb.push(); mb.translate(0, 2.4, 0); mb.ico(0.26); mb.pop(); mb.color(0xc4cad8, MAT.METAL); mb.cyl(0.06, 0.06, 2.4, 4); }); }
    function panels(x, y, z) { at(mb, x, y, z, 0.6, 1, function () { for (var q = 0; q < 3; q++) { mb.push(); mb.translate(q * 4.4 - 4.4, 2, 0); mb.color(0xc4cad8, MAT.METAL); mb.box(0, -1.1, 0, 0.2, 2.2, 0.2); mb.rotX(-0.6); mb.color(0x1c3a8a, MAT.GLASS); mb.box(0, 0, 0, 4, 0.14, 2.8); mb.color(0xc4cad8, MAT.METAL); for (var g = -1; g < 2; g++) mb.box(g * 1.3, 0.08, 0, 0.06, 0.06, 2.8); mb.pop(); } }); }
    // the rocket on its pad
    var c = infield(w, 24), cy = w.heightAt(c[0], c[1]);
    at(mb, c[0], cy - 0.6, c[1], 0, 1.3, function () {
      mb.color(0x8a90a0, MAT.PAINT); mb.cyl(12, 11, 1.4, 10, { flat: true }); mb.color(O, MAT.NEON); mb.push(); mb.translate(0, 1.4, 0); mb.cyl(9, 9, 0.1, 24); mb.color(0x6a7080, MAT.PAINT); mb.cyl(8.5, 8.5, 0.16, 24); mb.pop();
      mb.color(0xf4f6ff, MAT.GLOSS); mb.push(); mb.translate(0, 4, 0); mb.cyl(2.6, 2.9, 7, 20); mb.translate(0, 7, 0); mb.cyl(2.9, 2.2, 6, 20); mb.translate(0, 6, 0); mb.color(0xff5a3c, MAT.GLOSS); mb.cyl(2.2, 0.1, 4.6, 20); mb.pop();
      mb.color(0x2f6fe0, MAT.GLOSS); mb.push(); mb.translate(0, 8, 0); mb.cyl(2.94, 2.96, 0.9, 20); mb.pop(); for (var q = 0; q < 4; q++) { mb.push(); mb.rotY(q * Math.PI / 2); mb.color(0xff5a3c, MAT.GLOSS); mb.tri([2.6, 8, 0.2], [2.6, 3, 0.2], [6, 1.4, 0.2]); mb.tri([2.6, 3, -0.2], [2.6, 8, -0.2], [6, 1.4, -0.2]); mb.quad([2.6, 8, -0.2], [2.6, 8, 0.2], [6, 1.4, 0.2], [6, 1.4, -0.2]); mb.color(0x9ad0f4, MAT.GLASS); mb.push(); mb.translate(0, 12.5, 2.5); mb.sphere(0.8, 12, 9, { sz: 0.4 }); mb.pop(); mb.pop(); }
      mb.color(0x3a3f4c, MAT.METAL); mb.push(); mb.translate(0, 2, 0); mb.cyl(2.3, 1.5, 2, 14); mb.pop();
      mb.color(0xd8603a, MAT.PAINT); mb.box(-7, 9, 0, 1.4, 16, 1.4); for (q = 0; q < 4; q++) mb.box(-4.6, 4 + q * 4, 0, 4, 0.4, 0.8);
    });
    placed.push([c[0], c[1], 19]);
    var dm = 0, ds = 0, pn = 0, cr = 0, rk = 0;
    scatter(w, rng, 900, 11, 3, function (x, y, z, d) { if (dm > 15 || !flat(w, x, z, 5, 1.5)) return 0; var r = rng.range(3.6, 7); if (d < WO + r + 4) return 0; dm++; dome(x, y, z, r); return r * 1.3; }, placed);
    scatter(w, rng, 500, 9, 3, function (x, y, z) { if (ds > 9) return 0; ds++; dish(x, y, z, rng.range(0.9, 1.6)); return 4.5; }, placed);
    scatter(w, rng, 500, 9, 3, function (x, y, z) { if (pn > 8 || !flat(w, x, z, 5, 1)) return 0; pn++; panels(x, y, z); return 7.5; }, placed);
    scatter(w, rng, 2600, 6, 1, function (x, y, z) { var r = rng.range(2, 6); if (cr > 60 || !flat(w, x, z, r, 0.9)) return 0; cr++; crater(x, y, z, r); return r * 1.35; }, placed);
    scatter(w, rng, 2600, 3, 0.8, function (x, y, z) { if (rk > 130) return 0; rk++; k.rock(x, y - 0.3, z, rng.range(0.5, 2.2)); return 2; }, placed);
    mountains(mb, w, 22, 420, 36, 90, 0x7a7e8c, 0xa8acba, MAT.MATTE);
    // Earth, a ring station and a shuttle
    var g = new SD.MeshBuilder(8192), n = 34, m2 = 18;
    for (i = 0; i < n; i++) for (var j = 0; j < m2; j++) { var A0 = i / n * TAU, A1 = (i + 1) / n * TAU, T0 = j / m2 * Math.PI, T1 = (j + 1) / m2 * Math.PI, f = function (a, th) { return [Math.sin(th) * Math.cos(a) * 58, Math.cos(th) * 58, Math.sin(th) * Math.sin(a) * 58]; }, v = Math.sin(A0 * 2 + T0 * 3) + Math.sin(A0 * 3.3 - T0 * 4.1) * 0.8 + Math.sin(T0 * 7 + A0) * 0.45, cl = Math.sin(A0 * 5 + T0 * 9) + Math.sin(A0 * 2.2 - T0 * 12); g.color(j < 2 || j > m2 - 3 ? 0xf4fbff : (cl > 1.15 ? 0xe8f4ff : (v > 0.75 ? 0x4aa85a : 0x2468d0)), MAT.EMISSIVE); g.quad(f(A1, T0), f(A0, T0), f(A0, T1), f(A1, T1)); }
    w.dynamic.push({ noShadow: true, built: g.build(), update: function (m, time) { M.fromPose(m, -250, 190, 470, time * 0.02, 0.3, 0); } });
    g = new SD.MeshBuilder(4096); for (i = 0; i < 28; i++) { var a0 = i / 28 * TAU, a1 = (i + 1) / 28 * TAU; g.color(i % 4 ? 0xdfe4f0 : B, i % 4 ? MAT.PAINT : MAT.NEON); g.push(); var L = g.alignY(Math.cos(a0) * 18, Math.sin(a0) * 18, 0, Math.cos(a1) * 18, Math.sin(a1) * 18, 0); g.cyl(1.7, 1.7, L * 1.05, 8); g.pop(); } for (i = 0; i < 4; i++) { g.color(0xc4cad8, MAT.PAINT); g.push(); g.alignY(0, 0, 0, Math.cos(i * TAU / 4), Math.sin(i * TAU / 4), 0); g.cyl(0.7, 0.7, 17, 6); g.pop(); } g.color(0xeef2ff, MAT.PAINT); g.sphere(3.6, 14, 10);
    w.dynamic.push({ noShadow: true, built: g.build(), update: function (m, time) { M.fromPose(m, 190, 120, 330, -0.7, 0.25, 0); M.rotateZ(m, m, time * 0.12); } });
    g = new SD.MeshBuilder(1024); g.color(0xeef2ff, MAT.GLOSS); g.sphere(1.5, 12, 9, { sz: 3 }); g.color(0x2f6fe0, MAT.GLOSS); g.box(0, 0, -1.5, 8, 0.25, 2.6); g.box(0, 1.4, -3, 0.25, 2.4, 1.6); g.color(B, MAT.NEON); g.push(); g.translate(0, 0, -4.4); g.ico(0.9); g.pop();
    w.dynamic.push({ noShadow: true, built: g.build(), update: function (m, time) { var a = time * 0.11; M.fromPose(m, Math.cos(a) * 120, 40 + Math.sin(time * 0.3) * 6, 160 + Math.sin(a) * 130, -a, 0, 0.3); } });
  };

  // ================================================================ things on the road
  S.hazardMeshes = function () {
    var out = {}, g = new SD.MeshBuilder(8192), i, j;
    dinosaur(g, 0x4fb86a, 0xf0f8c8, 0xff8a3a); out.dino = g.build();
    g = new SD.MeshBuilder(4096);                                        // ghost, hovering, facing +Z
    g.color(0xe8fff4, MAT.EMISSIVE); g.push(); g.translate(0, 1.9, 0); g.sphere(1, 16, 7, { th1: Math.PI / 2, sy: 1.15 }); g.pop();
    for (i = 0; i < 16; i++) { var a = i / 16 * TAU, b = (i + 1) / 16 * TAU, r = 1.22, y0 = i % 2 ? 0.25 : 0.7, y1 = i % 2 ? 0.7 : 0.25; g.two = true; g.color(i % 2 ? 0xc8f4e0 : 0xe0fff0, MAT.EMISSIVE); g.quad([Math.cos(b) * r, y1, Math.sin(b) * r], [Math.cos(a) * r, y0, Math.sin(a) * r], [Math.cos(a), 1.9, Math.sin(a)], [Math.cos(b), 1.9, Math.sin(b)]); g.two = false; }
    [-1, 1].forEach(function (s) { g.color(0x1a1430, MAT.MATTE); g.push(); g.translate(s * 0.36, 2.3, 0.82); g.sphere(0.23, 9, 7, { sy: 1.5, sz: 0.6 }); g.pop(); g.color(0xe8fff4, MAT.EMISSIVE); g.push(); g.translate(s * 1.15, 1.7, 0.45); g.sphere(0.3, 8, 6, { sz: 1.5 }); g.pop(); g.color(0xff9ab8, MAT.EMISSIVE); g.push(); g.translate(s * 0.66, 1.94, 0.75); g.sphere(0.14, 7, 5, { sz: 0.5 }); g.pop(); });
    g.color(0x1a1430, MAT.MATTE); g.push(); g.translate(0, 1.76, 0.96); g.sphere(0.26, 9, 7, { sy: 1.3, sz: 0.5 }); g.pop(); out.ghost = g.build();
    g = new SD.MeshBuilder(8192); g.two = true;                          // whirlwind: tilted ribbons that widen upwards
    for (j = 0; j < 13; j++) { var y = j * 0.62, R = 0.55 + Math.pow(j / 12, 1.35) * 3.4, ox = Math.sin(j * 0.9) * 0.28, oz = Math.cos(j * 0.9) * 0.28; for (i = 0; i < 20; i++) { if ((i + j * 3) % 7 === 0) continue; var p = i / 20 * TAU, q = (i + 1) / 20 * TAU, w0 = Math.sin(p) * 0.18, w1 = Math.sin(q) * 0.18; g.color(j % 2 ? 0xffe4b0 : 0xe0a858, MAT.MATTE); g.quad([ox + Math.cos(p) * R, y + w0, oz + Math.sin(p) * R], [ox + Math.cos(q) * R, y + w1, oz + Math.sin(q) * R], [ox + Math.cos(q) * R * 1.07, y + 0.4 + w1, oz + Math.sin(q) * R * 1.07], [ox + Math.cos(p) * R * 1.07, y + 0.4 + w0, oz + Math.sin(p) * R * 1.07]); } }
    out.twister = g.build();
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
