/* SUNDRIFT GP 2 — trackside scenery for the four new circuits. Each function decorates one world. */
(function (root) {
  'use strict';
  var SD = root.SD, MAT = SD.MAT, hex = SD.hex, TAU = SD.TAU, M = SD.M;
  var S = SD.SCENERY = {};

  // ================================================================ shared tools
  /** Random spots on land, clear of the road and of each other. fn(x, y, z, d, e) may return a radius to reserve. */
  function scatter(w, rng, tries, minD, gap, fn, placed) {
    var b = w.track.bounds, R = w.map.land.reach + 24;
    placed = placed || [];
    for (var n = 0; n < tries; n++) {
      var x = rng.range(b.minx - R, b.maxx + R), z = rng.range(b.minz - R, b.maxz + R);
      var d = w.trackDist(x, z), e = w.shoreDist(x, z);
      if (d < w.track.wallOffset + minD || e < 4) continue;
      var y = w.heightAt(x, z), ok = true;
      if (y < 0.6) continue;
      for (var q = 0; q < placed.length && ok; q++) if (Math.hypot(placed[q][0] - x, placed[q][1] - z) < placed[q][2] + gap) ok = false;
      if (!ok) continue;
      var r = fn(x, y, z, d, e);
      if (r) placed.push([x, z, r]);
    }
    return placed;
  }
  function reserve(w, placed, s, d, r) { var p = [0, 0, 0]; w.track.pointAt(SD.mod(s, w.track.length), d, p); placed.push([p[0], p[2], r]); }

  /** Box with metre-scaled UVs so the facade shader can draw windows. */
  function tower(mb, w, h, d, y0) {
    var x = w / 2, z = d / 2, y1 = y0 + h;
    function side(a, b, len) { mb.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [0, 0], [len, 0], [len, h], [0, h]); }
    side([-x, z], [x, z], w); side([x, z], [x, -z], d); side([x, -z], [-x, -z], w); side([-x, -z], [-x, z], d);
  }
  /** Upright glowing frame across the road (two posts and a beam). */
  function arch(mb, k, s, col, halfW, h, th, pulse) {
    k.frame(s, 0, 0);
    mb.color(col, MAT.NEON); mb.uvc(s * 0.12, pulse);
    mb.box(halfW, h / 2, 0, th, h, th); mb.box(-halfW, h / 2, 0, th, h, th); mb.box(0, h, 0, halfW * 2 + th, th, th);
    mb.uvc(0, 0); mb.pop();
  }
  /** Curved Korean tile roof over a w x d footprint. */
  function giwa(mb, w, d, h, over, tile, under) {
    var ew = w / 2 + over, ed = d / 2 + over, ridge = Math.max(0.4, (w - d) / 2 + d * 0.16), pts = [], n = 10, i, j;
    function edge(ax, az, bx, bz, rx0, rx1) {
      for (i = 0; i < n; i++) {
        var u = i / n, c = Math.pow(Math.abs(u * 2 - 1), 3);
        pts.push([SD.lerp(ax, bx, u), SD.lerp(az, bz, u), SD.lerp(rx0, rx1, u), c, u * Math.hypot(bx - ax, bz - az)]);
      }
    }
    edge(-ew, ed, ew, ed, -ridge, ridge); edge(ew, ed, ew, -ed, ridge, ridge); edge(ew, -ed, -ew, -ed, ridge, -ridge); edge(-ew, -ed, -ew, ed, -ridge, -ridge);
    var ST = 5;
    function at(p, t) {
      return [SD.lerp(p[0], p[2], t), h * (0.45 * t + 0.55 * t * t) + 0.16 * h * p[3] * (1 - t) * (1 - t), SD.lerp(p[1], 0, t)];
    }
    for (i = 0; i < pts.length; i++) {
      var a = pts[i], b = pts[(i + 1) % pts.length], ub = b[4] > a[4] ? b[4] : a[4] + (a[4] > 0 ? a[4] / (i % n || 1) : 1);
      mb.color(tile, MAT.TILE);
      for (j = 0; j < ST; j++) {
        var t0 = j / ST, t1 = (j + 1) / ST;
        mb.quad(at(a, t0), at(b, t0), at(b, t1), at(a, t1), [a[4], t0 * h * 2], [ub, t0 * h * 2], [ub, t1 * h * 2], [a[4], t1 * h * 2]);
      }
      var e0 = at(a, 0), e1 = at(b, 0);
      mb.color(under, MAT.PAINT); mb.two = true;
      mb.quad([e0[0], e0[1] - 0.24, e0[2]], [e1[0], e1[1] - 0.24, e1[2]], e1, e0);
      mb.quad([e0[0] * 0.8, -0.3, e0[2] * 0.8], [e1[0] * 0.8, -0.3, e1[2] * 0.8], [e1[0], e1[1] - 0.24, e1[2]], [e0[0], e0[1] - 0.24, e0[2]]);
      mb.two = false;
    }
    mb.color(0xeee7d8, MAT.PAINT); mb.box(0, h + 0.05, 0, ridge * 2 + 0.7, 0.42, 0.42);
    mb.color(SD.shade(hex(0x3c434c), 0.8), MAT.PAINT); mb.box(0, h + 0.3, 0, ridge * 2 + 0.9, 0.16, 0.5);
    for (i = -1; i <= 1; i += 2) { mb.box(i * (ridge + 0.4), h + 0.42, 0, 0.36, 0.7, 0.44, 0.6, 0.7); }
  }
  function mountains(mb, w, n, rad, hMin, hMax, colA, colCap, mat) {
    var rng = w.rng;
    for (var i = 0; i < n; i++) {
      var a = i / n * TAU + rng.range(-0.1, 0.1), r = rad * rng.range(0.92, 1.22), h = rng.range(hMin, hMax), bw = h * rng.range(1.15, 1.6), sg = 9, k, prof = [];
      mb.push(); mb.translate(Math.cos(a) * r, -6, Math.sin(a) * r); mb.rotY(rng.next() * TAU);
      for (k = 0; k < sg; k++) prof.push([rng.range(0.82, 1.2), rng.range(0.78, 1.25), rng.range(0.5, 0.72)]);
      for (k = 0; k < sg; k++) {
        var p = prof[k], q = prof[(k + 1) % sg], a0 = k / sg * TAU, a1 = (k + 1) / sg * TAU;
        function v(pp, ang, f, hh) { return [Math.cos(ang) * bw * pp[f ? 1 : 0] * (f ? 0.42 : 1), hh, -Math.sin(ang) * bw * pp[f ? 1 : 0] * (f ? 0.42 : 1)]; }
        var b0 = v(p, a0, 0, 0), b1 = v(q, a1, 0, 0), m0 = v(p, a0, 1, h * p[2]), m1 = v(q, a1, 1, h * q[2]), top = [0, h, 0];
        mb.color(SD.shade(hex(colA), 0.9 + (k % 3) * 0.08), mat); mb.quad(b0, b1, m1, m0);
        mb.color(SD.shade(hex(colCap), 0.94 + (k % 2) * 0.06), mat); mb.tri(m0, m1, top);
      }
      mb.pop();
    }
  }

  S.tools = { scatter: scatter, reserve: reserve, mountains: mountains, arch: arch, infield: function (w, n) { return infield(w, n); } };

  // ================================================================ 네온 항구
  S.neon = function (w, mb, k) {
    var t = w.track, rng = k.rng, WO = k.WO, NEON = [0x29e0ff, 0xff2fa8, 0xffd21f, 0x8a5bff, 0x36ff9e], placed = [], i, s;
    k.grandstand(t.sOf('main', 0.5) + 6, -1, 60, hex(0xff2fa8), hex(0x2a2f55));
    k.grandstand(t.sOf('main', 0.5) - 10, 1, 40, hex(0x29e0ff), hex(0x2a2f55));
    reserve(w, placed, t.sOf('main', 0.5) + 6, -(WO + 8), 34); reserve(w, placed, t.sOf('main', 0.5) - 10, WO + 8, 24);
    // glowing tunnel along the top straight, single arches elsewhere
    for (i = 0; i < 13; i++) arch(mb, k, t.sOf('s6', 0.02 + i / 13), NEON[i % 2], WO + 0.6, 7.2 + Math.sin(i * 0.5) * 0.5, 0.34, 0.8);
    [['main', 0.2], ['main', 0.82], ['s4', 0.1], ['s4', 0.9], ['s8', 0.05], ['s8', 0.95], ['s10', 0.5], ['s1', 0.5]].forEach(function (a, n) { arch(mb, k, t.sOf(a[0], a[1]), NEON[n % 5], WO + 0.7, 7.6, 0.3, 0.4); });
    // street lamps, matched to the light pools the road shader draws
    var P = w.map.env.night[0];
    for (i = 0; i * P + P / 2 < t.length; i++) {
      s = i * P + P / 2; var side = i % 2 ? -1 : 1;
      k.frame(s, side * (WO + 1.0), 0);
      mb.color(0x2c3042, MAT.METAL); mb.cyl(0.13, 0.09, 6.6, 6);
      mb.box(-side * 1.1, 6.5, 0, 2.4, 0.12, 0.16);
      mb.color(0xffd9a0, MAT.EMISSIVE); mb.box(-side * 2.1, 6.38, 0, 0.9, 0.12, 0.34);
      mb.pop();
    }
    ['ad0', 'ad2', 'boost', 'ad3', 'drift', 'ad5', 'hero', 'ad4', 'ad1'].forEach(function (n, q) { k.board(t.length * (q + 0.35) / 9, q % 2 ? 1 : -1, n); });
    // the city
    scatter(w, rng, 5200, 9, 5, function (x, y, z, d, e) {
      if (e < 13) return 0;
      var ww = rng.range(8, 15), dd = rng.range(8, 15), rad = Math.max(ww, dd) * 0.72;
      if (d < WO + 4 + rad) return 0;
      var h = SD.lerp(9, 58, Math.pow(rng.next(), 1.5)) * SD.lerp(0.55, 1.1, SD.smoothstep(WO + 10, 70, d));
      mb.push(); mb.translate(x, y - 1.5, z); mb.rotY(t.headingAt(t.nearest(x, z, -1) * t.ds));
      mb.color(rng.pick([0x2b3052, 0x363a5e, 0x2a3f5c, 0x43365c, 0x31344a]), MAT.BUILD); tower(mb, ww, h, dd, 0);
      mb.color(0x23273c, MAT.MATTE); mb.box(0, h + 0.2, 0, ww + 0.5, 0.5, dd + 0.5);
      if (rng.next() < 0.5) { mb.color(rng.pick(NEON), MAT.NEON); mb.uvc(rng.next() * 9, 0.3); mb.box(0, h + 0.55, 0, ww + 0.55, 0.22, dd + 0.55); mb.uvc(0, 0); mb.color(0x1c2036, MAT.MATTE); mb.box(0, h + 0.6, 0, ww - 0.2, 0.3, dd - 0.2); }
      if (h > 26) {
        mb.color(0x2c3042, MAT.METAL); mb.push(); mb.translate(0, h, 0); mb.cyl(0.25, 0.06, 9, 5); mb.pop();
        mb.color(0xff3030, MAT.NEON); mb.uvc(rng.next() * 9, 1); mb.push(); mb.translate(0, h + 9, 0); mb.ico(0.35); mb.pop(); mb.uvc(0, 0);
      }
      if (rng.next() < 0.45 && h > 12) {             // vertical sign on a corner
        mb.color(rng.pick(NEON), MAT.NEON); mb.uvc(rng.next() * 9, 0.25);
        mb.box(ww / 2 + 0.5, h * 0.55, dd / 2 - 0.6, 0.8, h * 0.4, 1.2); mb.uvc(0, 0);
      }
      mb.pop();
      return rad;
    }, placed);
    // harbour edge: containers and cranes
    var boxes = [0xc8453a, 0x2f74c8, 0xd89a2a, 0x2f9a72, 0x7a56c0];
    scatter(w, rng, 2600, 8, 3.4, function (x, y, z, d, e) {
      if (e > 20) return 0;
      mb.push(); mb.translate(x, y, z); mb.rotY(Math.round(rng.next() * 4) * Math.PI / 4);
      for (var q = 0, n = rng.int(1, 3); q < n; q++) { mb.color(rng.pick(boxes), MAT.PAINT); mb.box(0, 1.2 + q * 2.5, 0, 2.5, 2.4, 6.2); }
      mb.pop();
      return 3.6;
    }, placed);
    // far shore: a ring of silhouettes with lit windows
    for (i = 0; i < 74; i++) {
      var a = i / 74 * TAU + rng.range(-0.02, 0.02), r = rng.range(520, 640), hh = rng.range(24, 120) * (0.6 + 0.4 * Math.sin(a * 3));
      mb.push(); mb.translate(Math.cos(a) * r, -1, Math.sin(a) * r); mb.rotY(-a);
      mb.color(rng.pick([0x2b3052, 0x363a5e, 0x2a3f5c]), MAT.BUILD); tower(mb, rng.range(20, 40), Math.max(16, hh), rng.range(24, 46), 0); mb.pop();
    }
    // Ferris wheel in the middle of the lap
    var c = infield(w, 22), fy = w.heightAt(c[0], c[1]);
    mb.push(); mb.translate(c[0], fy, c[1]);
    mb.color(0xd8dcf0, MAT.METAL);
    [-1, 1].forEach(function (sd) { [-1, 1].forEach(function (q) { mb.push(); mb.alignY(q * 8, -1, sd * 2.6, 0, 20, sd * 1.4); mb.cyl(0.4, 0.3, 23, 6); mb.pop(); }); });
    mb.pop();
    var wh = new SD.MeshBuilder(8192), R = 16;
    wh.uvc(0, 0.5);
    for (i = 0; i < 24; i++) {
      var a0 = i / 24 * TAU, a1 = (i + 1) / 24 * TAU;
      wh.color(NEON[i % 2], MAT.NEON); wh.uvc(i * 0.5, 0.7);
      [-1.1, 1.1].forEach(function (zz) { wh.push(); var L = wh.alignY(Math.cos(a0) * R, Math.sin(a0) * R, zz, Math.cos(a1) * R, Math.sin(a1) * R, zz); wh.cyl(0.2, 0.2, L, 5, { caps: false }); wh.pop(); });
      if (i % 2 === 0) {
        wh.color(0x8a5bff, MAT.NEON); wh.push(); wh.alignY(0, 0, 0, Math.cos(a0) * R, Math.sin(a0) * R, 0); wh.cyl(0.1, 0.1, R, 4, { caps: false }); wh.pop();
        wh.color(NEON[(i / 2) % 5], MAT.GLOSS); wh.uvc(0, 0); wh.push(); wh.translate(Math.cos(a0) * R, Math.sin(a0) * R, 0); wh.sphere(1.15, 8, 6); wh.pop();
      }
    }
    w.dynamic.push({ built: wh.build(), update: function (m, time) { M.fromPose(m, c[0], fy + 20, c[1], 0.5, 0, 0); M.rotateZ(m, m, time * 0.16); } });
    // an airship with a glowing belly
    var bl = new SD.MeshBuilder(4096);
    bl.color(0x4a4f86, MAT.GLOSS); bl.sphere(5, 18, 12, { sz: 2.7, sy: 0.95 });
    bl.color(0xff2fa8, MAT.NEON); bl.uvc(0, 0.6); bl.box(0, -4.7, 0, 1.2, 0.5, 9); bl.uvc(0, 0);
    bl.color(0x29e0ff, MAT.NEON); bl.box(0, 0, -13, 0.3, 7, 3); bl.box(0, 0, -13, 7, 0.3, 3);
    w.dynamic.push({ noShadow: true, built: bl.build(), update: function (m, time) { var q = time * 0.035; M.fromPose(m, Math.cos(q) * 170, 72 + Math.sin(time * 0.3) * 2, Math.sin(q) * 150, -q, 0, 0); } });
  };
  /** The open spot inside the lap that is farthest from any road. */
  function infield(w, want) {
    var b = w.track.bounds, best = [0, 0, -1], t = w.track;
    for (var x = b.minx; x < b.maxx; x += 8) for (var z = b.minz; z < b.maxz; z += 8) {
      var out = {}, d = t.distanceTo(x, z, out);
      if (out.d < 0) continue;                                   // left of travel = inside (laps run anticlockwise)
      if (d > best[2]) best = [x, z, d];
    }
    return best;
  }

  // ================================================================ 눈꽃 고개
  S.snow = function (w, mb, k) {
    var t = w.track, rng = k.rng, WO = k.WO, placed = [], i;
    k.grandstand(t.sOf('main', 0.5) + 2, -1, 48, hex(0x2c78d4), hex(0xffffff));
    reserve(w, placed, t.sOf('main', 0.5) + 2, -(WO + 8), 28);
    k.bunting(t.sOf('main', 0.25)); k.bunting(t.sOf('main', 0.85));
    ['ad2', 'drift', 'hero', 'ad0', 'boost', 'ad3', 'ad1'].forEach(function (n, q) { k.board(t.length * (q + 0.4) / 7, q % 2 ? 1 : -1, n); });
    function fir(x, y, z, sc) {
      mb.push(); mb.translate(x, y - 0.4, z); mb.rotY(rng.next() * TAU); mb.scale(sc);
      var ph = rng.next() * TAU;
      mb.color(0x6b4a34, MAT.MATTE); mb.cyl(0.28, 0.22, 1.8, 6, { caps: false, flat: true });
      mb.uvc(0.04, ph);
      for (var q = 0; q < 4; q++) {
        var r = 2.1 - q * 0.44, yy = 1.2 + q * 1.35;
        mb.color(q % 2 ? 0x2a7a62 : 0x226a55, MAT.FOLIAGE); mb.push(); mb.translate(0, yy, 0); mb.cyl(r, 0, 2.3, 7, { flat: true }); mb.pop();
        mb.color(0xf6fafe, MAT.FOLIAGE); mb.push(); mb.translate(0, yy + 0.62, 0); mb.cyl(r * 0.76, 0, 1.75, 7, { flat: true }); mb.pop();
      }
      mb.uvc(0, 0); mb.pop();
    }
    function snowman(x, y, z) {
      mb.push(); mb.translate(x, y, z); mb.rotY(rng.next() * TAU);
      mb.color(0xffffff, MAT.SNOW);
      mb.push(); mb.translate(0, 0.8, 0); mb.sphere(1.0, 12, 9); mb.translate(0, 1.35, 0); mb.sphere(0.72, 12, 9); mb.translate(0, 1.02, 0); mb.sphere(0.5, 12, 9);
      mb.color(0xff7a1a, MAT.MATTE); mb.push(); mb.translate(0, 0, 0.45); mb.rotX(Math.PI / 2); mb.cyl(0.09, 0, 0.5, 6); mb.pop();
      mb.color(0x20242c, MAT.MATTE); mb.push(); mb.translate(0.17, 0.14, 0.43); mb.ico(0.07); mb.translate(-0.34, 0, 0); mb.ico(0.07); mb.pop();
      mb.push(); mb.translate(0, 0.42, 0); mb.cyl(0.62, 0.62, 0.08, 10); mb.cyl(0.38, 0.38, 0.6, 10); mb.pop();
      mb.color(0xe2434f, MAT.MATTE); mb.push(); mb.translate(0, -0.48, 0); mb.cyl(0.5, 0.5, 0.2, 10); mb.pop();
      mb.pop(); mb.pop();
    }
    function cabin(x, y, z, yaw) {
      mb.push(); mb.translate(x, y - 0.4, z); mb.rotY(yaw);
      mb.color(0x8a5a38, MAT.MATTE); mb.box(0, 1.9, 0, 7, 3.8, 5.4);
      mb.color(0x6e452a, MAT.MATTE); for (var q = 0; q < 4; q++) mb.box(0, 0.7 + q * 0.95, 0, 7.15, 0.14, 5.55);
      [-1, 1].forEach(function (sd) {
        mb.color(0xffffff, MAT.SNOW); mb.push(); mb.translate(0, 4.95, sd * 1.75); mb.rotX(sd * 0.62); mb.box(0, 0, 0, 8.4, 0.55, 4.6); mb.pop();
        mb.color(0xffd98a, MAT.EMISSIVE); mb.box(sd * 2, 2.1, 2.72, 1.3, 1.2, 0.08); mb.box(sd * 2, 2.1, -2.72, 1.3, 1.2, 0.08);
      });
      mb.color(0x8a5a38, MAT.MATTE); [-1, 1].forEach(function (sd) { mb.push(); mb.translate(sd * 3.4, 3.8, 0); mb.tri([0, 0, 2.7], [0, 0, -2.7], [0, 2, 0]); mb.tri([0, 0, -2.7], [0, 0, 2.7], [0, 2, 0]); mb.pop(); });
      mb.color(0x5e3a22, MAT.MATTE); mb.box(0, 1.3, 2.74, 1.1, 2.3, 0.1);
      mb.color(0x8d99ac, MAT.ROCK); mb.box(2.3, 6, -0.9, 0.9, 3, 0.9); mb.pop();
      w.fxPoints.push({ x: x + Math.cos(yaw) * 2.3 - Math.sin(yaw) * 0.9, y: y + 7.4, z: z - Math.sin(yaw) * 2.3 - Math.cos(yaw) * 0.9, kind: 'chimney' });
    }
    function crystal(x, y, z, sc) {
      mb.push(); mb.translate(x, y, z);
      for (var q = 0; q < 5; q++) {
        mb.push(); mb.rotY(q * 1.3 + rng.next()); mb.rotZ(rng.range(0.05, 0.6)); mb.scale(sc);
        mb.color(q % 2 ? 0x8fdcff : 0xc6f0ff, MAT.ICE); mb.cyl(0.42, 0.34, rng.range(1.4, 3), 6, { flat: true });
        mb.translate(0, 1.4, 0); mb.cyl(0.38, 0, 1.9, 6, { flat: true }); mb.pop();
      }
      mb.pop();
    }
    var cabins = 0, men = 0, cr = 0, trees = 0;
    scatter(w, rng, 700, 9, 3, function (x, y, z, d) { if (cabins > 8 || d > 42 || Math.abs(w.heightAt(x + 4, z) - y) > 1.8) return 0; cabins++; cabin(x, y, z, rng.next() * TAU); return 6.5; }, placed);
    scatter(w, rng, 1500, 3, 1, function (x, y, z, d) {
      if (d < WO + 8) { if (men < 15 && rng.next() < 0.3) { men++; snowman(x, y, z); return 2; } if (cr < 26) { cr++; crystal(x, y, z, rng.range(0.7, 1.3)); return 2; } }
      return 0;
    }, placed);
    scatter(w, rng, 9000, 5, 0.6, function (x, y, z, d) {
      if (trees > 420) return 0;
      if (Math.abs(w.heightAt(x + 2, z) - y) > 2 && rng.next() < 0.6) { k.rock(x, y - 0.3, z, rng.range(0.9, 2.6)); return 2; }
      trees++; fir(x, y, z, rng.range(0.85, d > 40 ? 2.1 : 1.45)); return 2.2;
    }, placed);
    // ice gates over the road
    [['s3', 0.6], ['s5', 0.85], ['s8', 0.92]].forEach(function (a) {
      k.frame(t.sOf(a[0], a[1]), 0, 0);
      for (var q = 0; q <= 14; q++) {
        var an = q / 14 * Math.PI, rr = WO + 2.6;
        mb.color(q % 2 ? 0x9fe2ff : 0xd4f4ff, MAT.ICE); mb.push(); mb.translate(Math.cos(an) * rr, Math.sin(an) * 9.5 - 0.4, 0); mb.rotZ(an); mb.box(0, 0, 0, 1.9, 2.9, 2.2, 0.86, 0.86); mb.pop();
        if (q > 1 && q < 13) { mb.color(0xe4f8ff, MAT.ICE); mb.push(); mb.translate(Math.cos(an) * (rr - 1), Math.sin(an) * 8.4 - 0.4, 0); mb.rotX(Math.PI); mb.cyl(0.22, 0, rng.range(0.7, 1.7), 5, { flat: true }); mb.pop(); }
      }
      mb.pop();
    });
    mountains(mb, w, 17, 470, 90, 190, 0x8fa3bf, 0xf4f9ff, MAT.MATTE);
    mountains(mb, w, 13, 640, 170, 260, 0x9db4d2, 0xffffff, MAT.MATTE);
    // ski lift across the infield
    var A = [0, 0, 0], B = [0, 0, 0]; t.pointAt(t.sOf('main', 0.1), WO + 13, A); t.pointAt(t.sOf('s5', 0.5), WO + 10, B);
    var ya = w.heightAt(A[0], A[2]) + 13, yb = w.heightAt(B[0], B[2]) + 13;
    [[A, ya], [B, yb]].forEach(function (q) { mb.push(); mb.translate(q[0][0], q[1] - 14, q[0][2]); mb.color(0xe2434f, MAT.PAINT); mb.cyl(0.5, 0.36, 14.4, 8); mb.box(0, 14.2, 0, 5, 0.4, 0.7); mb.pop(); });
    var yaw = Math.atan2(B[0] - A[0], B[2] - A[2]), cx = Math.cos(yaw) * 2, cz = -Math.sin(yaw) * 2;
    [-1, 1].forEach(function (sd) { mb.color(0x3a4252, MAT.METAL); mb.push(); var Ln = mb.alignY(A[0] + cx * sd, ya + 0.2, A[2] + cz * sd, B[0] + cx * sd, yb + 0.2, B[2] + cz * sd); mb.cyl(0.05, 0.05, Ln, 4, { caps: false }); mb.pop(); });
    [0xe2434f, 0xffc928, 0x2c78d4, 0x36b37e, 0xff7ad1, 0xffffff].forEach(function (c, q) {
      var g = new SD.MeshBuilder(1024);
      g.color(0x3a4252, MAT.METAL); g.box(0, -0.7, 0, 0.1, 1.6, 0.1);
      g.color(c, MAT.GLOSS); g.rbox(0, -2.4, 0, 1.7, 1.9, 2.2, 0.3, 2); g.color(0x8fd3ff, MAT.GLASS); g.box(0, -2.1, 0, 1.76, 0.7, 1.6);
      w.dynamic.push({ built: g.build(), update: function (m, time) {
        var u = SD.mod(time * 0.018 + q / 6, 1), dir = u < 0.5 ? 1 : -1, f = u < 0.5 ? u * 2 : 2 - u * 2;
        M.fromPose(m, SD.lerp(A[0], B[0], f) + cx * dir, SD.lerp(ya, yb, f) + 0.2, SD.lerp(A[2], B[2], f) + cz * dir, yaw, 0, Math.sin(time * 1.3 + q) * 0.05);
      } });
    });
  };

  // ================================================================ 불뫼 화산
  S.volcano = function (w, mb, k) {
    var t = w.track, rng = k.rng, WO = k.WO, placed = [], i;
    k.grandstand(t.sOf('main', 0.6) + 14, -1, 48, hex(0xff5a1e), hex(0x3a3034));
    reserve(w, placed, t.sOf('main', 0.6) + 14, -(WO + 8), 28);
    ['boost', 'ad2', 'hero', 'ad3', 'drift', 'ad4', 'ad0'].forEach(function (n, q) { k.board(t.length * (q + 0.55) / 7, q % 2 ? 1 : -1, n); });
    function torch(s, sd) {
      k.frame(s, sd * (WO + 1.1), 0);
      mb.color(0x3a3236, MAT.ROCK); mb.cyl(0.42, 0.26, 2.6, 6, { flat: true }); mb.translate(0, 2.6, 0); mb.color(0x5f5256, MAT.ROCK); mb.cyl(0.35, 0.72, 0.5, 6, { flat: true });
      mb.color(0xffa030, MAT.EMISSIVE); mb.translate(0, 0.45, 0); mb.ico(0.42, { sy: 1.5 }); mb.pop();
      var p = [0, 0, 0]; t.pointAt(SD.mod(s, t.length), sd * (WO + 1.1), p); w.fxPoints.push({ x: p[0], y: p[1] + 3.3, z: p[2], kind: 'fire' });
    }
    for (i = 0; i < t.length / 30; i++) torch(i * 30 + 8, i % 2 ? 1 : -1);
    function spire(x, y, z, sc) {
      mb.push(); mb.translate(x, y - 1, z); mb.rotY(rng.next() * TAU);
      for (var q = 0; q < 4; q++) { mb.push(); mb.translate(rng.range(-1.4, 1.4) * sc, 0, rng.range(-1.4, 1.4) * sc); mb.rotZ(rng.range(-0.2, 0.2)); mb.color(rng.pick([0x3a3236, 0x4c4246, 0x2c262a]), MAT.ROCK); mb.cyl(rng.range(0.9, 1.6) * sc, 0, rng.range(4, 10) * sc, 5, { flat: true }); mb.pop(); }
      mb.pop();
    }
    function gem(x, y, z, sc) {
      mb.push(); mb.translate(x, y - 0.2, z);
      for (var q = 0; q < 5; q++) { mb.push(); mb.rotY(q * 1.26); mb.rotZ(rng.range(0.1, 0.7)); mb.color(q % 2 ? 0xff5a1e : 0xffa02e, MAT.NEON); mb.uvc(rng.next() * 6, 0.35); mb.cyl(0.34 * sc, 0, rng.range(1.4, 3) * sc, 5, { flat: true }); mb.uvc(0, 0); mb.pop(); }
      mb.pop();
    }
    function pool(x, y, z, r) {
      mb.push(); mb.translate(x, y + 0.12, z); mb.color(0xffffff, MAT.LAVA);
      for (var q = 0; q < 14; q++) { var a = q / 14 * TAU, b = (q + 1) / 14 * TAU, ra = r * (0.85 + 0.15 * Math.sin(q * 2.3)), rb = r * (0.85 + 0.15 * Math.sin(((q + 1) % 14) * 2.3)); mb.tri([0, 0, 0], [Math.cos(b) * rb, 0, Math.sin(b) * rb], [Math.cos(a) * ra, 0, Math.sin(a) * ra], [x, z], [x + Math.cos(b) * rb, z + Math.sin(b) * rb], [x + Math.cos(a) * ra, z + Math.sin(a) * ra]); }
      for (q = 0; q < 9; q++) { mb.push(); mb.rotY(q / 9 * TAU); mb.translate(r, -0.2, 0); mb.color(0x3a3236, MAT.ROCK); mb.ico(rng.range(0.6, 1.2), { jitter: 0.25, rng: rng, sy: 0.7 }); mb.pop(); }
      mb.pop(); w.fxPoints.push({ x: x, y: y + 0.4, z: z, kind: 'bubble' });
    }
    function deadTree(x, y, z, sc) {
      mb.push(); mb.translate(x, y - 0.3, z); mb.rotY(rng.next() * TAU); mb.scale(sc); mb.color(0x2c2422, MAT.MATTE);
      mb.cyl(0.34, 0.16, 3.4, 5, { flat: true });
      for (var q = 0; q < 5; q++) { mb.push(); mb.translate(0, 1.5 + q * 0.42, 0); mb.rotY(q * 2.1); mb.rotZ(rng.range(0.6, 1.1)); mb.cyl(0.12, 0.02, rng.range(1.2, 2.2), 4, { flat: true }); mb.pop(); }
      mb.pop();
    }
    var pools = 0, gems = 0;
    scatter(w, rng, 1200, 9, 3, function (x, y, z) { if (pools > 13 || Math.abs(w.heightAt(x + 4, z) - y) > 0.7 || Math.abs(w.heightAt(x, z + 4) - y) > 0.7) return 0; pools++; var r = rng.range(2.6, 5); pool(x, y, z, r); return r + 1.5; }, placed);
    scatter(w, rng, 1600, 3, 0.6, function (x, y, z, d) { if (d < WO + 9 && gems < 44) { gems++; gem(x, y, z, rng.range(0.6, 1.2)); return 1.6; } return 0; }, placed);
    scatter(w, rng, 3000, 9, 2, function (x, y, z, d) { var q = rng.next(); if (q < 0.34 && d > WO + 13) { spire(x, y, z, rng.range(0.8, 1.7)); return 4; } if (q < 0.62) { deadTree(x, y, z, rng.range(0.9, 1.5)); return 2; } k.rock(x, y - 0.3, z, rng.range(0.8, 2.6)); return 2.4; }, placed);
    // the ribs of something very old, over the road
    [['s3', 0.25, 5], ['s8', 0.35, 6]].forEach(function (a) {
      for (var q = 0; q < a[2]; q++) {
        k.frame(t.sOf(a[0], a[1]) + q * 6, 0, 0);
        [-1, 1].forEach(function (sd) {
          var px = sd * (WO + 2.2), py = -0.6, n = 7;
          for (var g = 1; g <= n; g++) {
            var an = g / n * 1.42, nx2 = sd * (WO + 2.2) * Math.cos(an) + sd * 0.4, ny2 = Math.sin(an) * (9.5 + Math.sin(q) * 0.8);
            mb.color(g % 2 ? 0xe9dcc4 : 0xd9c8aa, MAT.MATTE); mb.push(); var Ln = mb.alignY(px, py, 0, nx2, ny2, 0); mb.cyl(0.62 - g * 0.05, 0.57 - g * 0.05, Ln * 1.05, 7, { flat: true }); mb.pop();
            px = nx2; py = ny2;
          }
        });
        mb.color(0xe9dcc4, MAT.MATTE); mb.push(); mb.translate(0, 9.9 + Math.sin(q) * 0.8, 0); mb.ico(0.95, { sz: 1.6 }); mb.pop();
        mb.pop();
      }
    });
    // Fire Mountain itself
    var VX = -330, VZ = -330, H = 190, seg = 26, prof = [[260, -10], [190, 30], [128, 78], [80, 130], [46, 172], [34, H]];
    mb.push(); mb.translate(VX, 0, VZ);
    for (i = 0; i < seg; i++) {
      var a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU, flow = i % 5 === 1;
      for (var q = 0; q < prof.length - 1; q++) {
        var j0 = 1 + 0.09 * Math.sin(i * 2.1 + q), j1 = 1 + 0.09 * Math.sin(((i + 1) % seg) * 2.1 + q), n0 = 1 + 0.09 * Math.sin(i * 2.1 + q + 1), n1 = 1 + 0.09 * Math.sin(((i + 1) % seg) * 2.1 + q + 1);
        var v = function (an, r, y) { return [Math.cos(an) * r, y, -Math.sin(an) * r]; };
        if (flow && q > 0) mb.color(0xffffff, MAT.LAVA); else mb.color(SD.shade(hex(0x453a40), 0.85 + 0.12 * ((i + q) % 3)), MAT.ROCK);
        mb.quad(v(a0, prof[q][0] * j0, prof[q][1]), v(a1, prof[q][0] * j1, prof[q][1]), v(a1, prof[q + 1][0] * n1, prof[q + 1][1]), v(a0, prof[q + 1][0] * n0, prof[q + 1][1]), [i, prof[q][1] * 0.12], [i + 4, prof[q][1] * 0.12], [i + 4, prof[q + 1][1] * 0.12], [i, prof[q + 1][1] * 0.12]);
      }
      mb.color(0xffffff, MAT.LAVA); mb.tri([0, H - 8, 0], [Math.cos(a0) * 36, H - 5, -Math.sin(a0) * 36], [Math.cos(a1) * 36, H - 5, -Math.sin(a1) * 36], [0, 0], [i, 6], [i + 1, 6]);
    }
    mb.pop();
    w.fxPoints.push({ x: VX, y: H + 4, z: VZ, kind: 'crater' });
    for (i = 0; i < 16; i++) { var an2 = i / 16 * TAU, rr = rng.range(300, 420); if (Math.hypot(Math.cos(an2) * rr - VX, Math.sin(an2) * rr - VZ) < 230) continue; mb.push(); mb.translate(Math.cos(an2) * rr, 0, Math.sin(an2) * rr); mb.scale(rng.range(3, 6)); spire(0, 0, 0, 1.5); mb.pop(); }
  };

  // ================================================================ 단풍 궁궐
  S.palace = function (w, mb, k) {
    var t = w.track, rng = k.rng, WO = k.WO, placed = [], TILE = hex(0x4a535e), RED = 0xa8382a, GREEN = 0x2f7f68, i;
    k.grandstand(t.sOf('main', 0.6) + 4, -1, 48, hex(0xc8402c), hex(0x2f8f6f));
    reserve(w, placed, t.sOf('main', 0.6) + 4, -(WO + 8), 28);
    ['hero', 'ad1', 'boost', 'ad3', 'drift', 'ad0', 'ad5'].forEach(function (n, q) { k.board(t.length * (q + 0.62) / 7, q % 2 ? 1 : -1, n); });
    /** A hall: stone base, red columns, white walls, tiled roof. */
    function hall(x, y, z, yaw, ww, dd, hh, tiers) {
      mb.push(); mb.translate(x, y - 0.6, z); mb.rotY(yaw);
      mb.color(0xcfc7ba, MAT.PAINT); mb.box(0, 0.6, 0, ww + 2.4, 1.6, dd + 2.4); mb.box(0, 0.2, 0, ww + 4, 1.0, dd + 4);
      var y0 = 1.4;
      for (var tr = 0; tr < tiers; tr++) {
        var f = 1 - tr * 0.28, wa = ww * f, da = dd * f, hb = hh * (tr ? 0.6 : 1);
        mb.color(0xeee4d0, MAT.MATTE); mb.box(0, y0 + hb / 2, 0, wa - 0.5, hb, da - 0.5);
        var nc = Math.max(3, Math.round(wa / 2.6));
        for (var c = 0; c <= nc; c++) [-1, 1].forEach(function (sd) {
          mb.color(RED, MAT.GLOSS); mb.push(); mb.translate(-wa / 2 + wa * c / nc, y0, sd * da / 2); mb.cyl(0.24, 0.24, hb, 8, { caps: false }); mb.pop();
          if (c < nc) { mb.color(c % 2 ? 0x8a5a38 : 0x9c6840, MAT.MATTE); mb.box(-wa / 2 + wa * (c + 0.5) / nc, y0 + hb * 0.42, sd * (da / 2 - 0.2), wa / nc * 0.72, hb * 0.72, 0.12); }
        });
        mb.color(GREEN, MAT.PAINT); mb.box(0, y0 + hb - 0.1, 0, wa + 0.5, 0.45, da + 0.5);
        mb.color(0xd8603a, MAT.PAINT); mb.box(0, y0 + hb + 0.2, 0, wa + 0.9, 0.2, da + 0.9);
        mb.push(); mb.translate(0, y0 + hb + 0.55, 0); giwa(mb, wa, da, Math.max(1.7, da * 0.36), 1.7, TILE, hex(GREEN)); mb.pop();
        y0 += hb + Math.max(1.7, da * 0.36) * 0.62;
      }
      mb.pop();
    }
    /** Gatehouse spanning the road. */
    function gate(s) {
      k.frame(s, 0, 0);
      var gw = WO + 1.5;
      [-1, 1].forEach(function (sd) {
        mb.color(0xbdb4a6, MAT.PAINT); mb.box(sd * (gw + 2.2), 3, 0, 5.4, 9, 6, 0.94, 0.94);
        mb.color(0xa69c8e, MAT.PAINT); for (var q = 0; q < 5; q++) mb.box(sd * (gw + 2.2), q * 1.6 - 0.6, 0, 5.5 - q * 0.05, 0.1, 6.1 - q * 0.05);
      });
      mb.color(0xbdb4a6, MAT.PAINT); mb.box(0, 8.0, 0, gw * 2 + 9.4, 1.4, 5.8);
      mb.color(0xeee4d0, MAT.MATTE); mb.box(0, 10.2, 0, gw * 2 + 3, 3, 3.4);
      for (var c = 0; c <= 9; c++) [-1, 1].forEach(function (sd) { mb.color(RED, MAT.GLOSS); mb.push(); mb.translate(-gw - 1.6 + (gw * 2 + 3.2) * c / 9, 8.7, sd * 2.1); mb.cyl(0.24, 0.24, 3.1, 8, { caps: false }); mb.pop(); });
      mb.color(GREEN, MAT.PAINT); mb.box(0, 11.8, 0, gw * 2 + 4, 0.5, 4.8);
      k.sign('hero', 0, 8.9, 11.2, 2.9, -2.42); k.signBack('hero', 0, 8.9, 11.2, 2.9, 2.42);
      mb.push(); mb.translate(0, 12.2, 0); giwa(mb, gw * 2 + 3.4, 4.6, 3.2, 2.1, TILE, hex(GREEN)); mb.pop();
      mb.pop();
    }
    gate(t.sOf('main', 0.12)); gate(t.sOf('s3', 0.5)); gate(t.sOf('s8', 0.75));
    // lanterns strung on posts all round the lap
    for (i = 0; i < t.length / 15; i++) {
      var sd = i % 2 ? 1 : -1;
      k.frame(i * 15 + 6, sd * (WO + 1.1), 0);
      mb.color(0x5e3a26, MAT.MATTE); mb.cyl(0.11, 0.09, 3.7, 6); mb.box(-sd * 0.5, 3.6, 0, 1.3, 0.12, 0.12);
      mb.color(i % 4 < 2 ? 0xe8402a : 0x2f66c8, MAT.EMISSIVE); mb.push(); mb.translate(-sd * 0.95, 2.75, 0); mb.sphere(0.4, 10, 8, { sy: 1.15 }); mb.pop();
      mb.color(0xffd98a, MAT.EMISSIVE); mb.box(-sd * 0.95, 2.72, 0, 0.84, 0.16, 0.84);
      mb.color(0x2a2e37, MAT.MATTE); mb.box(-sd * 0.95, 3.24, 0, 0.46, 0.1, 0.46);
      mb.pop();
    }
    // tiled palace walls lining the lanes
    [['s1', 0.1, 0.9], ['s3', 0.05, 0.42], ['s3', 0.58, 0.95], ['s5', 0.1, 0.9], ['s6', 0.1, 0.9], ['s7', 0.1, 0.9], ['s9', 0.1, 0.9], ['s10', 0.1, 0.9], ['s11', 0.1, 0.9]].forEach(function (a) {
      var s0 = t.sOf(a[0], a[1]), len = SD.mod(t.sOf(a[0], a[2]) - s0, t.length);
      if (!(len > 8) || len > 260) return;
      for (var q = 0; q < Math.floor(len / 4); q++) [-1, 1].forEach(function (sd) {
        k.frame(s0 + q * 4 + 2, sd * (WO + 4.2), 0);
        mb.color(q % 2 ? 0xb5a894 : 0xab9d88, MAT.PAINT); mb.box(0, 0.4, 0, 0.8, 2.4, 4.02);
        mb.color(0xd97a4a, MAT.PAINT); mb.box(0, 2.0, 0, 0.7, 1.0, 4.02);
        mb.color(0xf0e6d2, MAT.PAINT); mb.box(0, 2.0, 0, 0.76, 0.5, 3.3);
        mb.color(TILE, MAT.TILE);
        [-1, 1].forEach(function (f) { var A = [f * 0.95, 2.45, -2.01 * f], B = [f * 0.95, 2.45, 2.01 * f], C2 = [0, 3.15, 2.01 * f], D = [0, 3.15, -2.01 * f]; mb.quad(B, A, D, C2, [4, 0], [0, 0], [0, 1.2], [4, 1.2]); });
        mb.color(0x3a424c, MAT.PAINT); mb.box(0, 3.17, 0, 0.3, 0.18, 4.02);
        mb.pop();
      });
      reserveRun(s0, len);
    });
    function reserveRun(s0, len) { for (var q = 0; q < len; q += 6) { reserve(w, placed, s0 + q, WO + 4.2, 2.4); reserve(w, placed, s0 + q, -(WO + 4.2), 2.4); } }
    // main hall in the infield, facing the straight
    var c = infield(w, 24), hy = w.heightAt(c[0], c[1]);
    if (c[2] > 26) { hall(c[0], hy, c[1], 0, Math.min(26, c[2] * 0.8), Math.min(15, c[2] * 0.5), 5.4, 2); placed.push([c[0], c[1], Math.min(24, c[2] * 0.72)]); }
    function pagoda(x, y, z, sc) {
      mb.push(); mb.translate(x, y - 0.3, z); mb.scale(sc); mb.color(0xc9c0b2, MAT.PAINT); mb.box(0, 0.5, 0, 4, 1.4, 4);
      var yy = 1.2; for (var q = 0; q < 5; q++) { var f = 1 - q * 0.15; mb.color(0xc9c0b2, MAT.PAINT); mb.box(0, yy + 0.7, 0, 1.9 * f, 1.4, 1.9 * f); mb.color(0xb5ab9c, MAT.PAINT); mb.box(0, yy + 1.6, 0, 3.3 * f, 0.46, 3.3 * f, 0.72, 0.72); mb.box(0, yy + 1.36, 0, 3.5 * f, 0.16, 3.5 * f); yy += 1.85; }
      mb.color(0xd8a83a, MAT.METAL); mb.push(); mb.translate(0, yy - 0.1, 0); mb.cyl(0.18, 0.02, 1.8, 6); mb.pop(); mb.pop();
    }
    var halls = 0, pag = 0, trees = 0;
    scatter(w, rng, 4500, 11, 2, function (x, y, z, d) {
      if (halls > 24 || d > 62 || Math.abs(w.heightAt(x + 5, z) - y) > 1.6 || Math.abs(w.heightAt(x, z + 5) - y) > 1.6) return 0;
      var ww = rng.range(8, 13), dd = rng.range(5.5, 7.5); if (d < WO + 3 + ww * 0.62 + 2) return 0;
      halls++; hall(x, y, z, t.headingAt(t.nearest(x, z, -1) * t.ds) + Math.PI / 2, ww, dd, 3.2, 1); return ww * 0.78;
    }, placed);
    scatter(w, rng, 700, 7, 3, function (x, y, z) { if (pag > 6) return 0; pag++; pagoda(x, y, z, rng.range(0.9, 1.4)); return 3.5; }, placed);
    scatter(w, rng, 8000, 5, 0.7, function (x, y, z, d) {
      if (trees > 330) return 0;
      var q = rng.next();
      if (y < 2.2) { if (q < 0.3) k.rock(x, y, z, rng.range(0.6, 1.5)); return q < 0.3 ? 2 : 0; }
      trees++;
      if (q < 0.16) { k.pine(x, y, z, rng.range(1, 1.7)); return 2.4; }
      k.roundTree(x, y, z, rng.range(0.85, 1.55)); return 3.1;
    }, placed);
    scatter(w, rng, 900, 2.4, 0.3, function (x, y, z, d) { if (d < WO + 7) { k.bush(x, y, z, rng.range(0.6, 1.1)); return 1.2; } return 0; }, placed);
    mountains(mb, w, 15, 430, 50, 105, 0xb98a68, 0xc9976a, MAT.MATTE);
    mountains(mb, w, 13, 640, 100, 180, 0xa891a0, 0xb8a0a8, MAT.MATTE);
    // kites over the palace
    [[0xe8402a, 0xffffff], [0x2f66c8, 0xffd21f], [0x2f8f6f, 0xffffff]].forEach(function (cc, q) {
      var g = new SD.MeshBuilder(256); g.two = true;
      g.color(cc[0], MAT.MATTE); g.quad([-1.5, -2, 0], [1.5, -2, 0], [1.5, 0, 0.3], [-1.5, 0, 0.3]); g.color(cc[1], MAT.MATTE); g.quad([-1.5, 0, 0.3], [1.5, 0, 0.3], [1.5, 2, 0], [-1.5, 2, 0]);
      g.color(cc[0], MAT.FLAG); for (var f = 0; f < 6; f++) g.quad([-0.14, -2 - f, 0], [0.14, -2 - f, 0], [0.14, -3 - f, 0], [-0.14, -3 - f, 0], [f / 6, q], [f / 6, q], [(f + 1) / 6, q], [(f + 1) / 6, q]);
      w.dynamic.push({ noShadow: true, built: g.build(), update: function (m, time) { M.fromPose(m, c[0] - 40 + q * 45 + Math.sin(time * 0.4 + q * 2) * 9, 42 + q * 7 + Math.sin(time * 0.7 + q) * 3, c[1] - 30 + q * 26, 0.3 * Math.sin(time * 0.5 + q), -0.35, Math.sin(time * 0.9 + q) * 0.3); M.scale(m, m, 1.8, 1.8, 1.8); } });
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
