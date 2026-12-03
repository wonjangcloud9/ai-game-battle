/* 빨리빨리 서울 — build2: 블록 생성기 (인도, 필지, 골목, 건물, 간판, 아파트 단지, 빌딩 숲) */
(function () {
  'use strict';
  const SG = window.SG, C = SG.city, D = SG.data, T = SG.tex, M = SG.MODE, W = SG.world, clamp = SG.clamp;
  let L;
  C.pedLoops = [];
  const PAL = W.PAL = {
    comm: [0xe9e4d8, 0xd9d4c8, 0xcfd6da, 0xe6d9c6, 0xd6c9b8, 0xc8ccd0, 0xead6cf, 0xdfe6dc, 0xbfc5c9, 0xf2ede2, 0xd8c8b0, 0xc9d4c4],
    villa: [0xa85a44, 0x9a4f3c, 0x8c5a3c, 0xb06a50, 0x9a958c, 0xd8cdb4, 0x8a3d30, 0xc9c5bc, 0xb8785a, 0x7d6a5c, 0xa0604a, 0xc4b49a],
    stucco: [0xefe8da, 0xe6dcc8, 0xd9e2e6, 0xf0e0d0, 0xdfe8d8, 0xe8d8d8, 0xd0d4d8, 0xf4ecd4],
    office: [0xd6d0c4, 0xc4c8cc, 0xe0dcd2, 0xb8bcc0, 0xd8cdbd],
    glassTint: [0xffffff, 0xe8f4ff, 0xdfeee8, 0xfff2e0, 0xd8e4f0, 0xeef0ff, 0xffffff],
    apt: [0xefece4, 0xe6e2d6, 0xe9e9e6, 0xe2dccc, 0xdfe4e6],
    aptAccent: [0x5a7fa8, 0x7a9a5a, 0xb8704a, 0x8a6aa8, 0x4a8a8a, 0xa85a5a],
    parasol: [0xe8432f, 0x2f6fe8, 0xf2c12e, 0x2fa86a, 0xf08a2e, 0x3fc7a8]
  };
  // 변: 0 북(-z) 1 동(+x) 2 남(+z) 3 서(-x). 반환 [ax,az,bx,bz,nx,nz,len] (바깥이 진행 방향 오른쪽)
  const sideSeg = W.sideSeg = function (x0, z0, x1, z1, k) {
    if (k === 2) return [x0, z1, x1, z1, 0, 1, x1 - x0];
    if (k === 1) return [x1, z1, x1, z0, 1, 0, z1 - z0];
    if (k === 0) return [x1, z0, x0, z0, 0, -1, x1 - x0];
    return [x0, z0, x0, z1, -1, 0, z1 - z0];
  };
  const SIDES = ['n', 'e', 's', 'w'];

  // 블록 바닥: 연석 + 인도 + 내부 바닥
  const slab = W.slab = function (b, layer, tint, uvs) {
    const g = W.gb((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2), y = C.CURB;
    g.solid(0x9c9a94);
    for (let k = 0; k < 4; k++) { const s = sideSeg(b.x0, b.z0, b.x1, b.z1, k); g.wall(s[0], s[1], s[2], s[3], 0, y); }
    const I = { x0: b.x0 + b.sw.w, x1: b.x1 - b.sw.e, z0: b.z0 + b.sw.n, z1: b.z1 - b.sw.s, f: [2, 2, 2, 2] };
    g.lay(L.pave).c(0xffffff);
    if (b.sw.n > 0) g.top(b.x0, b.z0, b.x1, I.z0, y, 4); if (b.sw.s > 0) g.top(b.x0, I.z1, b.x1, b.z1, y, 4);
    if (b.sw.w > 0) g.top(b.x0, I.z0, I.x0, I.z1, y, 4); if (b.sw.e > 0) g.top(I.x1, I.z0, b.x1, I.z1, y, 4);
    if (layer !== undefined) { g.lay(layer).c(tint === undefined ? 0xffffff : tint); g.top(I.x0, I.z0, I.x1, I.z1, y, uvs || 6); }
    return I;
  };
  // 인도 가로수·가로등·버스정류장 + 보행자 순환로
  const perimeter = W.perimeter = function (b, R, o) {
    o = o || {}; const y = C.CURB, g = W.gb((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);
    for (let k = 0; k < 4; k++) {
      const sd = SIDES[k], sw = b.sw[sd], cls = b.cls[sd]; if (sw < 1.5) continue;
      const s = sideSeg(b.x0, b.z0, b.x1, b.z1, k), ax = s[0], az = s[1], nx = s[4], nz = s[5], len = s[6], dx = (s[2] - ax) / len, dz = (s[3] - az) / len;
      const big = cls !== 'C', skip = o.skip && o.skip.indexOf(sd) >= 0; if (skip) continue;
      let busAt = (big && len > 110 && R() < 0.5 && !o.noBus) ? len * R.range(0.35, 0.65) : -1, busDone = false, idx = 0;
      if (busAt > 0 && o.clear && (o.clear(ax + dx * busAt - nx * 0.8, az + dz * busAt - nz * 0.8) || o.clear(ax + dx * (busAt - 5) - nx * 0.8, az + dz * (busAt - 5) - nz * 0.8) || o.clear(ax + dx * (busAt + 5) - nx * 0.8, az + dz * (busAt + 5) - nz * 0.8))) busAt = -1;
      for (let q = 13; q < len - 12; q += 7.5, idx++) {
        const px = ax + dx * q - nx * 0.8, pz = az + dz * q - nz * 0.8;
        if ((o.clear && o.clear(px, pz)) || W.reservedAt(px, pz)) continue;
        if (busAt > 0 && Math.abs(q - busAt) < 7.5) { if (!busDone) { W.busStop(g, ax + dx * busAt - nx * 1.5, y, az + dz * busAt - nz * 1.5, nx, nz, R); busDone = true; } continue; }
        if (big) {
          if (idx % 5 === 2) W.lamp(g, px, y, pz, nx, nz, cls === 'B' ? 8 : 9.5, cls === 'B' ? 1.8 : 2.4);
          else if (idx % 2 === 0 && o.trees !== null) W.tree(g, px, y, pz, o.trees || 'ginkgo', R);
        } else {
          if (idx % 6 === 3) W.lamp(g, px, y, pz, nx, nz, 5.6, 0.9, true);
          else if (idx % 3 === 0 && o.trees !== null && R() < 0.7) W.tree(g, px, y, pz, o.treesC || 'zelkova', R, 0.8);
        }
      }
    }
    const m = sd => Math.max(1.4, b.sw[sd] * 0.62);
    if (!o.noPeds) C.pedLoops.push({ x0: b.x0 + m('w'), z0: b.z0 + m('n'), x1: b.x1 - m('e'), z1: b.z1 - m('s'), w: o.pedW || 1 });
  };
  // 필지 분할 (상위 단계 분할선은 골목)
  const splitLots = W.splitLots = function (I, R, maxW, maxD, alleyW, levels) {
    const lots = [], alleys = [];
    (function rec(r, depth) {
      const w = r.x1 - r.x0, d = r.z1 - r.z0;
      if (w <= maxW && d <= maxD) { lots.push(r); return; }
      const sx = w / maxW >= d / maxD, gap = depth < levels ? alleyW : (R() < 0.3 ? 1.1 : 0), fl = gap >= 3 ? 1 : 0;
      if (sx) {
        const m = r.x0 + (w - gap) * R.range(0.4, 0.6);
        if (fl) alleys.push({ x0: m, z0: r.z0, x1: m + gap, z1: r.z1, ax: 1 });
        rec({ x0: r.x0, z0: r.z0, x1: m, z1: r.z1, f: [r.f[0], fl, r.f[2], r.f[3]] }, depth + 1);
        rec({ x0: m + gap, z0: r.z0, x1: r.x1, z1: r.z1, f: [r.f[0], r.f[1], r.f[2], fl] }, depth + 1);
      } else {
        const m = r.z0 + (d - gap) * R.range(0.4, 0.6);
        if (fl) alleys.push({ x0: r.x0, z0: m, x1: r.x1, z1: m + gap, ax: 0 });
        rec({ x0: r.x0, z0: r.z0, x1: r.x1, z1: m, f: [r.f[0], r.f[1], fl, r.f[3]] }, depth + 1);
        rec({ x0: r.x0, z0: m + gap, x1: r.x1, z1: r.z1, f: [fl, r.f[1], r.f[2], r.f[3]] }, depth + 1);
      }
    })({ x0: I.x0, z0: I.z0, x1: I.x1, z1: I.z1, f: I.f || [2, 2, 2, 2] }, 0);
    return { lots, alleys };
  };
  // 모서리 떼어내기: corner 0 NW 1 NE 2 SE 3 SW → {fac, rest:[...]}
  function carve(I, w, d, corner, gap) {
    gap = gap || 5; w = Math.min(w, (I.x1 - I.x0) - 24); d = Math.min(d, (I.z1 - I.z0) - 24);
    const west = corner === 0 || corner === 3, north = corner === 0 || corner === 1;
    const fx0 = west ? I.x0 : I.x1 - w, fx1 = west ? I.x0 + w : I.x1, fz0 = north ? I.z0 : I.z1 - d, fz1 = north ? I.z0 + d : I.z1;
    const fac = { x0: fx0, z0: fz0, x1: fx1, z1: fz1, f: [north ? 2 : 1, west ? 1 : 2, north ? 1 : 2, west ? 2 : 1] };
    const r1 = { x0: west ? fx1 + gap : I.x0, x1: west ? I.x1 : fx0 - gap, z0: fz0, z1: fz1, f: [north ? 2 : 1, west ? 2 : 1, north ? 1 : 2, west ? 1 : 2] };
    const r2 = { x0: I.x0, x1: I.x1, z0: north ? fz1 + gap : I.z0, z1: north ? I.z1 : fz0 - gap, f: [north ? 1 : 2, 2, north ? 2 : 1, 2] };
    return { fac, rest: [r1, r2] };
  }
  function parapet(g, x0, z0, x1, z1, H, ph, pt) {
    for (let k = 0; k < 4; k++) { const s = sideSeg(x0, z0, x1, z1, k); g.wall(s[0], s[1], s[2], s[3], H, H + ph); const i = sideSeg(x0 + pt, z0 + pt, x1 - pt, z1 - pt, k); g.wall(i[2], i[3], i[0], i[1], H, H + ph); }
    g.top(x0, z0, x1, z0 + pt, H + ph); g.top(x0, z1 - pt, x1, z1, H + ph); g.top(x0, z0 + pt, x0 + pt, z1 - pt, H + ph); g.top(x1 - pt, z0 + pt, x1, z1 - pt, H + ph);
  }
  W.parapet = parapet;
  function roof(g, x0, z0, x1, z1, H, R, kind, wall) {
    const w = x1 - x0, d = z1 - z0, green = (kind === 'villa' || kind === 'comm') && R() < 0.55;
    g.lay(green ? L.roofgreen : L.roofgrey).c(0xffffff).top(x0, z0, x1, z1, H, 6);
    g.solid(SG.shade(wall, 0.78)); parapet(g, x0, z0, x1, z1, H, kind === 'office' ? 1.3 : 0.85, 0.22);
    if (w < 6 || d < 6) return;
    const cx = R() < 0.5 ? x0 + 0.5 : x1 - 3.6, cz = R() < 0.5 ? z0 + 0.5 : z1 - 3.4;
    if (R() < 0.6) { // 계단실
      g.solid(SG.shade(wall, 0.9)).box(cx, H, cz, cx + 3.1, H + 2.6, cz + 2.9); g.solid(0x4a5a6a).wall(cx + 0.9, cz + 2.93, cx + 1.9, cz + 2.93, H, H + 2.0);
    }
    const tx = x0 + w * R.range(0.3, 0.7), tz = z0 + d * R.range(0.3, 0.7);
    if (kind === 'villa' && R() < 0.55 || kind === 'comm' && R() < 0.3) { // 물탱크
      g.solid(0x8a8f96); g.cbox(tx, H, tz, 1.6, 0.5, 1.6); g.solid(R() < 0.7 ? 0xe9c62c : 0x3d7bd8).cyl(tx, H + 0.5, tz, R.range(0.8, 1.1), 1.5, 8);
    } else if (kind === 'villa' && R() < 0.35 && w > 9 && d > 9) { // 옥탑방
      const ox = x0 + 1.2, oz = z0 + 1.2;
      g.lay(L.f_stucco, M.FACADE).c(R.pick(PAL.stucco)).wallsRect(ox, oz, ox + 5.2, oz + 4.2, H, H + 2.9, 2.6, 2.9);
      g.solid(0x6a7a8a).top(ox - 0.3, oz - 0.3, ox + 5.5, oz + 4.5, H + 2.9); g.solid(0x55606c).box(ox - 0.3, H + 2.75, oz - 0.3, ox + 5.5, H + 2.9, oz + 4.5, 60);
    }
    const n = kind === 'office' ? R.int(2, 5) : R.int(0, 3);
    for (let k = 0; k < n; k++) { const ux = x0 + 1 + R() * (w - 2.4), uz = z0 + 1 + R() * (d - 2.2); g.solid(0xd3d6d8).cbox(ux, H, uz, 1.0, 0.75, 0.42); g.solid(0x7c8288).cbox(ux, H + 0.75, uz, 0.9, 0.04, 0.36); }
    if (R() < 0.2) g.solid(0x8a8f96).cyl(x0 + w * 0.5, H, z0 + d * 0.5, 0.05, R.range(3, 6), 4);
  }
  // 한 변에 간판 달기
  function signsOnSide(g, s, y0, gh, fh, floors, R, o) {
    const ax = s[0], az = s[1], nx = s[4], nz = s[5], len = s[6], dx = (s[2] - ax) / len, dz = (s[3] - az) / len;
    if (!o.noBand) {
      const n = Math.max(1, Math.round(len / 7.5)), sw = len / n;
      for (let i = 0; i < n; i++) {
        const c = (i + 0.5) * sw, rec = (o.neon && R() < 0.42) ? R.pick(T.pool.neon) : R.pick(T.pool.h);
        const w = Math.min(sw - 0.35, 6.2), h = clamp(w / 4, 0.8, 1.2);
        W.signQ(g, rec, ax + dx * c + nx * 0.14, y0 + gh - 0.18 - h, az + dz * c + nz * 0.14, w, h, nx, nz);
      }
    }
    for (let f = 1; f < floors; f++) {
      if (R() > o.upperP * (1 - f / (floors + 4))) continue;
      const w = R.range(3, Math.min(len - 0.6, 7.5)); if (w < 2.6 || len < 4) continue;
      const c = R.range(w / 2 + 0.3, len - w / 2 - 0.3), yy = y0 + gh + (f - 1) * fh + 0.1;
      W.signQ(g, (o.neon && R() < 0.3) ? R.pick(T.pool.neon) : R.pick(T.pool.h), ax + dx * c + nx * 0.14, yy, az + dz * c + nz * 0.14, w, clamp(w / 4.2, 0.7, 1.15), nx, nz);
    }
    if (R() < o.vertP && floors >= 2) {
      const e = R() < 0.5 ? 0.3 : len - 0.3, k = R.int(1, Math.min(4, floors - 1)); let yy = y0 + gh + 0.3;
      const px = ax + dx * e + nx * 0.78, pz = az + dz * e + nz * 0.78;
      for (let i = 0; i < k; i++) { W.signQ(g, R.pick(T.pool.v), px, yy, pz, 0.95, 3.5, dx, dz, M.SIGN, true); yy += 3.65; }
    }
  }
  const CARMIX = ['sedan', 'sedan', 'sedan', 'compact', 'compact', 'compact', 'suv', 'suv', 'taxi', 'truck', 'sports', 'scooter', 'scooter'];
  W.pickCar = R => R.pick(CARMIX);

  // 일반 건물 (상가 / 빌라 / 중층 오피스)
  function building(lot, R, o) {
    const f = lot.f, ins = k => f[k] === 2 ? R.range(0.15, 0.7) : f[k] === 1 ? R.range(0.05, 0.35) : 0.12;
    const x0 = lot.x0 + ins(3), x1 = lot.x1 - ins(1), z0 = lot.z0 + ins(0), z1 = lot.z1 - ins(2);
    if (x1 - x0 < 4.5 || z1 - z0 < 4.5) return null;
    const g = W.gb((x0 + x1) / 2, (z0 + z1) / 2), y0 = C.CURB, type = o.type; g.seed(R.int(0, 255));
    let floors = R.int(o.fl[0], o.fl[1]), gh, fh, bay, lay, tint;
    if (type === 'villa') { gh = 0; fh = 2.9; bay = 2.7; if (R() < 0.72) { lay = L.f_brick; tint = R.pick(PAL.villa); } else { lay = L.f_stucco; tint = R.pick(PAL.stucco); } }
    else if (type === 'comm') { gh = 4.2; fh = 3.4; bay = 3.3; const q = R(); if (q < 0.5) { lay = L.f_tile; tint = R.pick(PAL.comm); } else if (q < 0.8) { lay = L.f_stucco; tint = R.pick(PAL.stucco); } else { lay = L.f_office; tint = R.pick(PAL.office); } }
    else { gh = 5; fh = 3.9; bay = 2.7; const q = R(); if (q < 0.4) { lay = L.f_glassC; tint = R.pick(PAL.glassTint); } else if (q < 0.68) { lay = L.f_glassB; tint = 0xffffff; } else if (q < 0.86) { lay = L.f_glassA; tint = R.pick(PAL.glassTint); } else { lay = L.f_office; tint = R.pick(PAL.office); } }
    const anyFace = f[0] || f[1] || f[2] || f[3];
    const piloti = type === 'villa' && !o.store && R() < 0.3 && anyFace && (x1 - x0) > 7.5 && (z1 - z0) > 7.5;
    let H, bodyY = y0;
    // 가장 좋은 정면
    let best = -1; for (let k = 0; k < 4; k++) if (f[k] === 2 && (best < 0 || sideSeg(x0, z0, x1, z1, k)[6] > sideSeg(x0, z0, x1, z1, best)[6])) best = k;
    if (best < 0) for (let k = 0; k < 4; k++) if (f[k] === 1) { best = k; break; }
    if (type !== 'villa') {
      H = gh + (floors - 1) * fh;
      const row = (type === 'office' || o.store) ? 0 : R.int(0, 3), uo = R.int(0, 3) / 4;
      for (let k = 0; k < 4; k++) {
        const s = sideSeg(x0, z0, x1, z1, k);
        if (f[k] >= 1 || type === 'office') { g.lay(L.f_shop, M.SHOP).c(0xffffff); const n = Math.max(1, Math.round(s[6] / 4.2)); g.wall(s[0], s[1], s[2], s[3], y0, y0 + gh, uo, uo + n / 4, 1 - (row + 1) / 4 + 0.004, 1 - row / 4 - 0.004); }
        else { g.lay(L.concrete).c(SG.shade(tint, 0.82)); g.wall(s[0], s[1], s[2], s[3], y0, y0 + gh, 0, s[6] / 6, 0, gh / 6); }
      }
      if (floors > 1) g.lay(lay, M.FACADE).c(tint).wallsRect(x0, z0, x1, z1, y0 + gh, y0 + H, bay, fh);
    } else if (piloti) {
      const ph = 2.8; floors = Math.max(2, floors - 1); H = ph + floors * fh;
      g.solid(SG.shade(tint, 0.72));
      for (const p of [[x0 + 0.4, z0 + 0.4], [x1 - 0.4, z0 + 0.4], [x0 + 0.4, z1 - 0.4], [x1 - 0.4, z1 - 0.4], [(x0 + x1) / 2, z0 + 0.4], [(x0 + x1) / 2, z1 - 0.4]]) { g.cbox(p[0], y0, p[1], 0.5, ph, 0.5); C.addCyl(p[0], p[1], 0.36, y0, y0 + ph); }
      g.solid(0x34373c).bottom(x0, z0, x1, z1, y0 + ph);
      const cw = Math.min(3.4, (x1 - x0) * 0.4), cd = Math.min(4, (z1 - z0) * 0.45), cx0 = (x0 + x1) / 2 - cw / 2, cz0 = (z0 + z1) / 2 - cd / 2;
      g.lay(L.concrete).c(SG.shade(tint, 0.9)).box(cx0, y0, cz0, cx0 + cw, y0 + ph, cz0 + cd, 60); C.addBox(cx0, cz0, cx0 + cw, cz0 + cd, y0, y0 + ph);
      g.lay(lay, M.FACADE).c(tint).wallsRect(x0, z0, x1, z1, y0 + ph, y0 + H, bay, fh); bodyY = y0 + ph;
      if (R() < 0.5) C.pois.parking.push({ x: (x0 + x1) / 2 + (R() < 0.5 ? -2.2 : 2.2), z: (z0 + z1) / 2 + (cd / 2 + 2.6) * (R() < 0.5 ? 1 : -1), yaw: R() < 0.5 ? Math.PI / 2 : -Math.PI / 2, type: R() < 0.5 ? 'scooter' : 'compact', under: true });
    } else { H = floors * fh; g.lay(lay, M.FACADE).c(tint).wallsRect(x0, z0, x1, z1, y0, y0 + H, bay, fh); }
    roof(g, x0, z0, x1, z1, y0 + H, R, type, tint);
    C.addBox(x0, z0, x1, z1, bodyY, y0 + H);
    // 정면 처리
    if (best >= 0) {
      const s = sideSeg(x0, z0, x1, z1, best), nx = s[4], nz = s[5], len = s[6], dx = (s[2] - s[0]) / len, dz = (s[3] - s[1]) / len;
      const mx = s[0] + dx * len * 0.5, mz = s[1] + dz * len * 0.5;
      if (type === 'villa' && !piloti) {
        const q = len * R.range(0.25, 0.75), px = s[0] + dx * q + nx * 0.05, pz = s[1] + dz * q + nz * 0.05;
        g.solid(R.pick([0x3d5a4a, 0x4a3a2e, 0x2f4a6a, 0x6a6e74, 0x7a2f2a])).wall(px - dx * 0.55, pz - dz * 0.55, px + dx * 0.55, pz + dz * 0.55, y0, y0 + 2.1);
        g.solid(SG.shade(tint, 0.6)).cbox(px + nx * 0.4, y0 + 2.2, pz + nz * 0.4, 1.7 * Math.abs(dx) + 0.9 * Math.abs(nx), 0.14, 1.7 * Math.abs(dz) + 0.9 * Math.abs(nz));
        C.pois.doors.push({ x: px + nx * 1.0, z: pz + nz * 1.0, nx, nz, kind: 'villa' });
      } else C.pois.doors.push({ x: mx + nx * 1.1, z: mz + nz * 1.1, nx, nz, kind: type });
      if (o.store) {
        W.signQ(g, T.storeBand(), mx + nx * 0.16, y0 + gh - 1.3, mz + nz * 0.16, Math.min(len - 0.3, 13), 1.15, nx, nz);
        W.glow.push(mx + nx * 0.5, y0 + gh - 0.7, mz + nz * 0.5, 3.4, 205, 225, 255, 0); W.pool(g, mx + nx * 3, y0, mz + nz * 3, 9, 0xdde8ff, 190);
        if (f[best] === 2) for (const q of [-2.8, 2.8]) if (len > 9 || q < 0) W.parasol(g, mx + dx * q + nx * 1.7, y0, mz + dz * q + nz * 1.7, R.pick(PAL.parasol));
        C.pois.stores.push({ x: mx + nx * 1.3, z: mz + nz * 1.3, nx, nz, name: '모아24 ' + o.district + '점' });
      }
    }
    if (type === 'comm') {
      for (let k = 0; k < 4; k++) {
        if (!f[k]) continue; const s = sideSeg(x0, z0, x1, z1, k);
        signsOnSide(g, s, y0, gh, fh, floors, R, { neon: o.neon, upperP: f[k] === 2 ? 0.6 : 0.28, vertP: f[k] === 2 ? 0.62 : 0.25, noBand: o.store && k === best });
      }
      if (R() < 0.09 && x1 - x0 > 9 && best >= 0) { // 옥상 전광판
        const s = sideSeg(x0, z0, x1, z1, best), mx = (s[0] + s[2]) / 2 - s[4] * 0.4, mz = (s[1] + s[3]) / 2 - s[5] * 0.4, ad = R.pick(T.pool.led);
        g.solid(0x2a2d33); const ddx = (s[2] - s[0]) / s[6], ddz = (s[3] - s[1]) / s[6];
        for (const q of [-2.6, 2.6]) g.cyl(mx + ddx * q, y0 + H, mz + ddz * q, 0.09, 1.6, 4);
        W.signQ(g, ad, mx, y0 + H + 1.5, mz, 7, 3.5, s[4], s[5], M.LED, false); g.solid(0x1c1e22); const bx = mx - s[4] * 0.05, bz = mz - s[5] * 0.05; g.wall(bx + ddx * 3.5, bz + ddz * 3.5, bx - ddx * 3.5, bz - ddz * 3.5, y0 + H + 1.5, y0 + H + 5);
      }
    } else if (type === 'villa' && best >= 0 && f[best] === 2 && R() < 0.2 && !piloti) {
      const s = sideSeg(x0, z0, x1, z1, best); signsOnSide(g, s, y0, 3.3, fh, 1, R, { upperP: 0, vertP: 0.3 });
    } else if (type === 'office') {
      const nm = R.pick(D.corp), rec = T.corpSign(nm, R.int(0, 4));
      for (let k = 0; k < 4; k++) if (f[k] === 2 && R() < 0.7) { const s = sideSeg(x0, z0, x1, z1, k); W.signQ(g, rec, (s[0] + s[2]) / 2 + s[4] * 0.15, y0 + H - 3.2, (s[1] + s[3]) / 2 + s[5] * 0.15, Math.min(s[6] * 0.6, 12), Math.min(s[6] * 0.15, 3), s[4], s[5]); }
      if (H > 45) W.glow.push(x0 + 0.5, y0 + H + 1.6, z0 + 0.5, 3.2, 255, 50, 40, 1);
    }
    return { x0, z0, x1, z1, H };
  }
  // 노상 주차장 (모두카 존)
  function parkingLot(lot, R, forced) {
    let k = -1; for (let q = 0; q < 4; q++) if (lot.f[q] === 2) { k = q; break; }
    if (k < 0) for (let q = 0; q < 4; q++) if (lot.f[q] === 1) { k = q; break; }
    if (k < 0) return false;
    const s = sideSeg(lot.x0, lot.z0, lot.x1, lot.z1, k), ax = s[0], az = s[1], nx = s[4], nz = s[5], len = s[6], dx = (s[2] - ax) / len, dz = (s[3] - az) / len;
    const g = W.gb((lot.x0 + lot.x1) / 2, (lot.z0 + lot.z1) / 2), y = C.CURB, n = Math.floor((len - 1.2) / 2.8); if (n < 2) return false;
    const F = W.frame(ax, az, -nx, -nz), yaw = Math.atan2(nx, nz), o0 = (len - n * 2.8) / 2;
    g.decal().lay(L.concrete).c(0xd9d9d9, 255); W.LQ(g, F, 0, 0, 6.2, len, y + 0.012, y + 0.012, 0, 0, len / 6, 1);
    g.lay(L.lines).c(0xf2f2ee, 230);
    for (let i = 0; i <= n; i++) W.LQ(g, F, 0.3, o0 + i * 2.8 - 0.06, 5.6, o0 + i * 2.8 + 0.06, y + 0.025, y + 0.025, 0, 0.06, 1, 0.3);
    g.opaque();
    for (let i = 0; i < n; i++) {
      const q = o0 + (i + 0.5) * 2.8, px = ax + dx * q - nx * 3.1, pz = az + dz * q - nz * 3.1;
      const ty = forced && forced[i] ? forced[i] : (R() < 0.62 ? W.pickCar(R) : null);
      if (ty) C.pois.parking.push({ x: px, z: pz, yaw, type: ty });
    }
    // 뒷담 + P 표지
    const depth = (k % 2 === 0 ? lot.z1 - lot.z0 : lot.x1 - lot.x0);
    if (depth > 8) { const bx0 = ax - nx * 6.6, bz0 = az - nz * 6.6; g.lay(L.brickwall).c(0xd8d0c4); g.wall2(bx0, bz0, bx0 + dx * len, bz0 + dz * len, y, y + 1.5, 0, len / 4, 0, 0.4); C.addBox(Math.min(bx0, bx0 + dx * len) - 0.12, Math.min(bz0, bz0 + dz * len) - 0.12, Math.max(bx0, bx0 + dx * len) + 0.12, Math.max(bz0, bz0 + dz * len) + 0.12, y, y + 1.5, false); }
    const px = ax + dx * 0.5 - nx * 0.5, pz = az + dz * 0.5 - nz * 0.5;
    g.solid(0x4a4f57).cyl(px, y, pz, 0.06, 3.2, 5);
    W.signQ(g, T.plain('sq', 'pmodu', 'P', '#15c9a5', '#ffffff', '모두카 존'), px, y + 2.3, pz, 0.95, 0.95, nx, nz, M.SIGN, true);
    W.lamp(g, ax + dx * (len - 0.6) - nx * 5.8, y, az + dz * (len - 0.6) - nz * 5.8, nx * 0.7 - dx * 0.7, nz * 0.7 - dz * 0.7, 6, 1.2, false);
    return true;
  }
  // 골목 소품: 전봇대와 전선, 스쿠터
  function alleyProps(alleys, R, dense) {
    for (const a of alleys) {
      const len = a.ax ? a.z1 - a.z0 : a.x1 - a.x0; if (len < 18) continue;
      const g = W.gb((a.x0 + a.x1) / 2, (a.z0 + a.z1) / 2), y = C.CURB; let prev = null;
      for (let s = 5; s < len - 3; s += 26) {
        const px = a.ax ? a.x0 + 0.35 : a.x0 + s, pz = a.ax ? a.z0 + s : a.z0 + 0.35;
        W.utilPole(g, px, y, pz, R, a.ax);
        if (prev) { for (const o of [-0.7, 0, 0.7]) W.wire(g, prev[0] + (a.ax ? o : 0), y + 8.4, prev[1] + (a.ax ? 0 : o), px + (a.ax ? o : 0), y + 8.4, pz + (a.ax ? 0 : o), 0.6 + R() * 0.5); }
        if (R() < 0.7) { const tx = a.ax ? a.x1 + R.range(1, 4) : px + R.range(-6, 6), tz = a.ax ? pz + R.range(-6, 6) : a.z1 + R.range(1, 4); W.wire(g, px, y + 7.6, pz, tx, y + R.range(5, 8), tz, 0.4); }
        if (s > 5 && R() < 0.5) { W.glow.push(px, y + 5.2, pz, 2.0, 255, 190, 120, 0); W.pool(g, px + (a.ax ? 1.6 : 0), y, pz + (a.ax ? 0 : 1.6), 8, 0xffb878, 130); g.solid(0x464b52).beam(px, y + 5.2, pz, px + (a.ax ? 0.8 : 0), y + 5.3, pz + (a.ax ? 0 : 0.8), 0.07); }
        prev = [px, pz];
      }
      if (dense && R() < 0.3) C.pois.parking.push({ x: a.ax ? a.x1 - 0.7 : a.x0 + len * R.range(0.2, 0.8), z: a.ax ? a.z0 + len * R.range(0.2, 0.8) : a.z1 - 0.7, yaw: a.ax ? 0 : Math.PI / 2, type: 'scooter' });
    }
  }

  // ---------- 블록 종류별 ----------
  function lotsBlock(b, R, kind) {
    const comm = kind === 'C', it = kind === 'I';
    const I = slab(b, L.asphalt, comm ? 0xc4c4c4 : 0xd2cfc8, 8);
    perimeter(b, R, { trees: it ? 'zelkova' : 'ginkgo', pedW: comm ? 2 : it ? 1.2 : 0.7 });
    const neon = comm && (b.district === D.districts.youth || b.district === D.districts.moon || b.district === D.districts.gaon);
    let rects = [I], fac = null;
    const special = { D: 'depot', T: 'taxi', K: 'police', U: 'dealer' }[kind];
    if (special) { const cv = carve(I, special === 'police' ? 46 : 62, special === 'police' ? 40 : 50, special === 'depot' ? 3 : 2, 5.5); fac = cv.fac; rects = cv.rest; }
    const all = [], alleys = [];
    for (const r of rects) {
      const sp = it ? splitLots(r, R, 40, 34, 6, 1) : comm || special ? splitLots(r, R, 23, 19, 5.5, 3) : splitLots(r, R, 17, 15, 4.4, 3);
      for (const l of sp.lots) all.push(l); for (const a of sp.alleys) alleys.push(a);
    }
    const starter = b.i0 === 10 && b.j0 === 8;
    const taken = new Set();
    // 주차장 / 편의점 자리
    const single = all.filter(l => l.f.filter(v => v === 2).length === 1), corner = all.filter(l => l.f.filter(v => v === 2).length >= 2);
    if (starter) {
      const west = all.filter(l => l.f[3] === 2).sort((p, q) => Math.abs((p.z0 + p.z1) / 2 + 335) - Math.abs((q.z0 + q.z1) / 2 + 335));
      if (west[0]) { parkingLot(west[0], R, ['sedan', 'taxi', 'compact', 'scooter', 'suv', 'sports', 'sedan']); taken.add(west[0]); W.starter = { x: b.x0 + 2.4, z: (west[0].z0 + west[0].z1) / 2 + 9 }; }
      if (west[1]) { building(west[1], R, { type: 'comm', fl: [4, 7], store: true, district: b.district, neon }); taken.add(west[1]); }
    } else if (!it) {
      if (single.length && R() < 0.62) { const l = R.pick(single); if (parkingLot(l, R)) taken.add(l); }
      if (corner.length && R() < (comm ? 0.5 : 0.36)) { const l = R.pick(corner); if (!taken.has(l)) { building(l, R, { type: comm ? 'comm' : 'villa', fl: comm ? [3, 7] : [3, 4], store: true, district: b.district, neon }); taken.add(l); } }
    }
    const coreC = comm && (b.j0 >= 11 && b.j0 <= 13 && b.i0 >= 4 || b.j0 === 2 || b.j0 === 8);
    for (const l of all) {
      if (taken.has(l)) continue;
      if (it) building(l, R, { type: 'office', fl: [7, 15] });
      else if (comm || special) building(l, R, { type: 'comm', fl: coreC ? [4, 12] : [3, 8], neon });
      else if (kind === 'V' && R() < 0.06 && l.f.indexOf(2) >= 0) pocketPark(l, R);
      else building(l, R, (R() < 0.12 && l.f.indexOf(2) >= 0) ? { type: 'comm', fl: [2, 4] } : { type: 'villa', fl: [3, 5] });
    }
    alleyProps(alleys, R, !it);
    if (fac) W.facility(special, fac, b, R);
    // 포장마차 (유흥가 인도)
    if (neon) { const g = W.gb(b.x0, b.z0); for (let k = 0; k < 2; k++) if (R() < 0.55 && b.sw.w >= 5) W.tent(g, b.x0 + 2.9, C.CURB, b.z0 + (b.z1 - b.z0) * R.range(0.2, 0.8), 1); }
  }
  function pocketPark(l, R) {
    const g = W.gb((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2), y = C.CURB;
    g.decal().lay(L.grass).c(0xffffff, 255).topUV(l.x0 + 0.3, l.z0 + 0.3, l.x1 - 0.3, l.z1 - 0.3, y + 0.012, l.x0 / 6, l.z0 / 6, l.x1 / 6, l.z1 / 6); g.opaque();
    for (let k = 0; k < 4; k++) W.tree(g, R.range(l.x0 + 1.5, l.x1 - 1.5), y, R.range(l.z0 + 1.5, l.z1 - 1.5), R.pick(['cherry', 'zelkova', 'maple']), R, 0.9);
    W.bench(g, (l.x0 + l.x1) / 2, y, (l.z0 + l.z1) / 2, R() < 0.5 ? 1 : 0);
    // 놀이기구
    const px = l.x0 + 3, pz = l.z0 + 3; g.solid(0xe8432f).cbox(px, y, pz, 0.12, 2.2, 0.12).cbox(px + 2.4, y, pz, 0.12, 2.2, 0.12); g.solid(0xf2c12e).box(px - 0.1, y + 2.1, pz - 0.08, px + 2.5, y + 2.25, pz + 0.08); g.solid(0x2f6fe8).box(px + 0.9, y + 0.5, pz - 0.3, px + 1.5, y + 0.58, pz + 0.3);
  }
  // 업무지구 고층 빌딩
  function towerLot(lot, R, core, b) {
    const w = lot.x1 - lot.x0, d = lot.z1 - lot.z0, y = C.CURB, cx = (lot.x0 + lot.x1) / 2, cz = (lot.z0 + lot.z1) / 2, g = W.gb(cx, cz);
    g.seed(R.int(0, 255));
    const q = R(); let lay, tint;
    if (q < 0.34) { lay = L.f_glassA; tint = R.pick(PAL.glassTint); } else if (q < 0.6) { lay = L.f_glassB; tint = R.pick([0xffffff, 0xfff0d8, 0xd8f0ff]); } else if (q < 0.82) { lay = L.f_glassC; tint = R.pick(PAL.glassTint); } else { lay = L.f_office; tint = R.pick(PAL.office); }
    const pod = R() < 0.72, pIn = R.range(2.5, 5), pH = pod ? R.int(2, 3) * 4.6 : 0;
    const px0 = lot.x0 + pIn, px1 = lot.x1 - pIn, pz0 = lot.z0 + pIn, pz1 = lot.z1 - pIn;
    if (pod) {
      const uo = R.int(0, 3) / 4;
      for (let k = 0; k < 4; k++) { const s = W.sideSeg(px0, pz0, px1, pz1, k), n = Math.max(1, Math.round(s[6] / 4.2)); g.lay(L.f_shop, M.SHOP).c(0xffffff).wall(s[0], s[1], s[2], s[3], y, y + 4.6, uo, uo + n / 4, 0.754, 0.996); }
      g.lay(lay, M.FACADE).c(tint).wallsRect(px0, pz0, px1, pz1, y + 4.6, y + pH, 2.6, 4.6);
      g.lay(L.roofgrey).c(0xffffff).top(px0, pz0, px1, pz1, y + pH, 6); g.solid(0x8a8d90); parapet(g, px0, pz0, px1, pz1, y + pH, 1.1, 0.25);
      C.addBox(px0, pz0, px1, pz1, y, y + pH);
      if (R() < 0.38) { const k = R.int(0, 3), s = W.sideSeg(px0, pz0, px1, pz1, k), ad = R.pick(T.pool.led), bw = Math.min(s[6] * 0.55, 16); W.signQ(g, ad, (s[0] + s[2]) / 2 + s[4] * 0.2, y + 5.2, (s[1] + s[3]) / 2 + s[5] * 0.2, bw, bw * 0.5, s[4], s[5], M.LED); }
    }
    const fw = clamp(w * R.range(0.48, 0.7), 18, 46), fd = clamp(d * R.range(0.48, 0.7), 18, 46);
    const floors = core ? R.int(26, 54) : R.int(11, 28), fh = 4, H = floors * fh;
    const ox = cx + R.range(-1, 1) * (w - fw - 2 * pIn) * 0.3, oz = cz + R.range(-1, 1) * (d - fd - 2 * pIn) * 0.3;
    const tiers = R() < 0.55 ? 1 : R() < 0.6 ? 2 : 3; let yy = y + pH, tw = fw, td = fd;
    const hsum = [1], cuts = tiers === 1 ? [1] : tiers === 2 ? [0.72, 1] : [0.6, 0.84, 1];
    let top = { x0: 0, z0: 0, x1: 0, z1: 0 };
    for (let t = 0; t < tiers; t++) {
      const y1 = y + pH + Math.round((H - pH) * cuts[t] / fh) * fh; if (y1 <= yy) continue;
      const x0 = ox - tw / 2, x1 = ox + tw / 2, z0 = oz - td / 2, z1 = oz + td / 2;
      g.lay(lay, M.FACADE).c(tint).wallsRect(x0, z0, x1, z1, yy, y1, 2.6, fh);
      g.lay(L.roofgrey).c(0xffffff).top(x0, z0, x1, z1, y1, 6);
      C.addBox(x0, z0, x1, z1, yy, y1); top = { x0, z0, x1, z1, y: y1 };
      yy = y1; tw *= R.range(0.72, 0.86); td *= R.range(0.72, 0.86);
    }
    // 옥상부
    const ty = top.y; g.solid(0x8a8d90); parapet(g, top.x0, top.z0, top.x1, top.z1, ty, 1.5, 0.3);
    const cr = R();
    if (cr < 0.3) { g.solid(0x9aa0a6).box(top.x0 + 3, ty, top.z0 + 3, top.x1 - 3, ty + 4.5, top.z1 - 3); g.solid(0x8a8f96).cyl((top.x0 + top.x1) / 2, ty + 4.5, (top.z0 + top.z1) / 2, 0.25, R.range(12, 30), 5, 0.06); }
    else if (cr < 0.55) { // 헬리패드
      const hx = (top.x0 + top.x1) / 2, hz = (top.z0 + top.z1) / 2, r = Math.min(top.x1 - top.x0, top.z1 - top.z0) * 0.34;
      g.solid(0xe8c62c).prism(hx, ty + 0.02, hz, r, 0.06, 20, r); g.solid(0x3d6a55).prism(hx, ty + 0.05, hz, r * 0.9, 0.06, 20, r * 0.9);
      g.solid(0xf2f2ee).box(hx - r * 0.3, ty + 0.12, hz - r * 0.4, hx - r * 0.18, ty + 0.14, hz + r * 0.4).box(hx + r * 0.18, ty + 0.12, hz - r * 0.4, hx + r * 0.3, ty + 0.14, hz + r * 0.4).box(hx - r * 0.2, ty + 0.12, hz - r * 0.06, hx + r * 0.2, ty + 0.14, hz + r * 0.06);
    } else if (cr < 0.75) { g.lay(lay, M.FACADE).c(tint); const s = 4; g.wallsRect(top.x0 + s, top.z0 + s, top.x1 - s, top.z1 - s, ty, ty + 8, 2.6, fh); g.lay(L.roofgrey).c(0xffffff).top(top.x0 + s, top.z0 + s, top.x1 - s, top.z1 - s, ty + 8, 6); }
    else { g.solid(SG.shade(0x9aa0a6, 0.9)).gable(top.x0 + 1, top.z0 + 1, top.x1 - 1, top.z1 - 1, ty, Math.min(14, (top.x1 - top.x0) * 0.4), R() < 0.5 ? 0 : 1); }
    const nm = R.pick(D.corp), rec = T.corpSign(nm, R.int(0, 4));
    for (let k = 0; k < 4; k++) if (R() < 0.5) { const s = W.sideSeg(top.x0, top.z0, top.x1, top.z1, k), sw = Math.min(s[6] * 0.62, 14); W.signQ(g, rec, (s[0] + s[2]) / 2 + s[4] * 0.2, ty - 4.4, (s[1] + s[3]) / 2 + s[5] * 0.2, sw, sw / 4, s[4], s[5]); }
    W.glow.push(top.x0 + 0.6, ty + 2.2, top.z0 + 0.6, 3.6, 255, 50, 40, 1); W.glow.push(top.x1 - 0.6, ty + 2.2, top.z1 - 0.6, 3.6, 255, 50, 40, 1);
    // 광장 소품
    for (let k = 0; k < 4; k++) {
      const s = W.sideSeg(lot.x0, lot.z0, lot.x1, lot.z1, k); if (R() < 0.5) continue;
      const n = Math.floor(s[6] / 9);
      for (let i = 1; i < n; i++) { const tx = s[0] + (s[2] - s[0]) * i / n - s[4] * 1.2, tz = s[1] + (s[3] - s[1]) * i / n - s[5] * 1.2; if (pod && tx > px0 - 1 && tx < px1 + 1 && tz > pz0 - 1 && tz < pz1 + 1) continue; g.solid(0xb9b6ae).cbox(tx, y, tz, 1.5, 0.45, 1.5); W.tree(g, tx, y + 0.4, tz, R() < 0.3 ? 'cherry' : 'zelkova', R, 0.85, true); C.addBox(tx - 0.75, tz - 0.75, tx + 0.75, tz + 0.75, y, y + 0.5, false); }
    }
    const ds = W.sideSeg(px0, pz0, px1, pz1, 2); C.pois.doors.push({ x: (ds[0] + ds[2]) / 2, z: pz1 + 1.3, nx: 0, nz: 1, kind: 'office' });
  }
  function bizBlock(b, R) {
    const I = slab(b, L.plaza, 0xffffff, 4); perimeter(b, R, { trees: 'ginkgo', pedW: 1.8 });
    const w = I.x1 - I.x0, d = I.z1 - I.z0, nx = w > 118 ? 2 : 1, nz = d > 112 ? 2 : 1, gap = 9;
    const core = (b.j0 >= 11 && b.j0 <= 12 && b.i0 >= 9 && b.i0 <= 15) || (b.j0 === 2 && b.i0 >= 8 && b.i0 <= 12) || R() < 0.15;
    const lw = (w - gap * (nx - 1)) / nx, ld = (d - gap * (nz - 1)) / nz; let k = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) {
      const lot = { x0: I.x0 + i * (lw + gap), z0: I.z0 + j * (ld + gap), x1: I.x0 + i * (lw + gap) + lw, z1: I.z0 + j * (ld + gap) + ld };
      if (nx * nz >= 3 && R() < 0.12) plazaPark(lot, R); else towerLot(lot, R, core && R() < 0.75, b);
    }
    if (b.kind === 'K') W.facilityHint = b;
  }
  function plazaPark(lot, R) {
    const g = W.gb((lot.x0 + lot.x1) / 2, (lot.z0 + lot.z1) / 2), y = C.CURB, cx = (lot.x0 + lot.x1) / 2, cz = (lot.z0 + lot.z1) / 2;
    g.decal().lay(L.grass).c(0xffffff, 255).topUV(lot.x0 + 2, lot.z0 + 2, lot.x1 - 2, lot.z1 - 2, y + 0.012, lot.x0 / 6, lot.z0 / 6, lot.x1 / 6, lot.z1 / 6); g.opaque();
    g.solid(0xb9b6ae).prism(cx, y, cz, 6.2, 0.5, 16, 6.2); g.solid(0x4f93b8, 220).prism(cx, y + 0.42, cz, 5.6, 0.1, 16, 5.6); g.solid(0xc9c6be).prism(cx, y, cz, 0.7, 2.2, 8, 0.4);
    C.addCyl(cx, cz, 6.2, y, y + 0.6);
    for (let k = 0; k < 14; k++) { const a = R() * 6.28, r = R.range(9, Math.min(lot.x1 - lot.x0, lot.z1 - lot.z0) / 2 - 3); W.tree(g, cx + Math.cos(a) * r, y, cz + Math.sin(a) * r, R.pick(['cherry', 'zelkova', 'maple', 'ginkgo']), R); }
    for (let k = 0; k < 4; k++) W.bench(g, cx + Math.cos(k * 1.57) * 7.6, y, cz + Math.sin(k * 1.57) * 7.6, k % 2 ? 0 : 1);
  }
  // 아파트 단지
  function aptTower(g, x0, z0, x1, z1, y, H, wall, acc, num, brand, R) {
    g.seed(R.int(0, 255));
    g.lay(L.f_apt, M.FACADE).c(wall).wallsRect(x0, z0, x1, z1, y, y + H, 3.6, 2.9, 5);
    g.solid(wall).wall(x1, z1, x1, z0, y, y + H).wall(x0, z0, x0, z1, y, y + H);
    const cz = (z0 + z1) / 2, cx = (x0 + x1) / 2, wc = SG.css(wall), ac = SG.css(acc);
    g.solid(acc).wall(x1 + 0.04, cz + 1.3, x1 + 0.04, cz - 1.3, y + 3, y + H - 7).wall(x0 - 0.04, cz - 1.3, x0 - 0.04, cz + 1.3, y + 3, y + H - 7);
    const nr = T.aptNum(num, wc);
    W.signQ(g, nr, x1 + 0.07, y + H - 6.2, cz, 4.2, 4.2, 1, 0, M.PLAIN); W.signQ(g, nr, x0 - 0.07, y + H - 6.2, cz, 4.2, 4.2, -1, 0, M.PLAIN);
    W.signQ(g, T.aptBrand(brand, wc, ac), cx, y + H - 2.9, z1 + 0.07, 11, 2.75, 0, 1, M.PLAIN);
    g.lay(L.roofgrey).c(0xffffff).top(x0, z0, x1, z1, y + H, 6); g.solid(SG.shade(wall, 0.8)); parapet(g, x0, z0, x1, z1, y + H, 1.0, 0.25);
    const nb = Math.max(1, Math.round((x1 - x0) / 20));
    for (let k = 0; k < nb; k++) { const bx = x0 + (x1 - x0) * (k + 0.5) / nb; g.solid(SG.shade(wall, 0.92)).box(bx - 2.4, y + H, cz - 2.2, bx + 2.4, y + H + 3, cz + 2.2); g.solid(SG.shade(wall, 0.7)).box(bx - 1.5, y, z0 - 1.6, bx + 1.5, y + 3.1, z0); C.pois.doors.push({ x: bx, z: z0 - 2.8, nx: 0, nz: -1, kind: 'apt' }); }
    C.addBox(x0, z0 - 1.6, x1, z1, y, y + H);
    W.glow.push(x0 + 0.8, y + H + 3.6, cz, 3.2, 255, 50, 40, 1);
  }
  function aptBlock(b, R) {
    const I = slab(b, L.grass, 0xffffff, 6); perimeter(b, R, { trees: 'zelkova', pedW: 0.8 });
    const g = W.gb((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2), y = C.CURB;
    const brand = R.pick(D.aptBrands), wall = R.pick(PAL.apt), acc = R.pick(PAL.aptAccent);
    const w = I.x1 - I.x0, d = I.z1 - I.z0, cols = w > 150 ? 2 : 1, tdep = 13.5, tlen = Math.min(58, (w - 12 * (cols + 1)) / cols);
    const rows = Math.max(1, Math.floor((d - 14) / 44)), rowGap = (d - rows * tdep) / (rows + 1);
    const baseF = R.int(15, 24); let num = 101;
    // 담장(생울타리) + 출입구
    const gateSide = b.cls.n === 'C' ? 0 : b.cls.s === 'C' ? 2 : b.cls.e === 'C' ? 1 : b.cls.w === 'C' ? 3 : 2;
    for (let k = 0; k < 4; k++) {
      const s = W.sideSeg(I.x0 + 0.5, I.z0 + 0.5, I.x1 - 0.5, I.z1 - 0.5, k), len = s[6], dx = (s[2] - s[0]) / len, dz = (s[3] - s[1]) / len;
      const segs = k === gateSide ? [[0, len / 2 - 5], [len / 2 + 5, len]] : [[0, len]];
      for (const sg of segs) {
        const ax = s[0] + dx * sg[0], az = s[1] + dz * sg[0], bx = s[0] + dx * sg[1], bz = s[1] + dz * sg[1];
        g.solid(0x3f7038).box(Math.min(ax, bx) - 0.4, y, Math.min(az, bz) - 0.4, Math.max(ax, bx) + 0.4, y + 1.3, Math.max(az, bz) + 0.4);
        C.addBox(Math.min(ax, bx) - 0.4, Math.min(az, bz) - 0.4, Math.max(ax, bx) + 0.4, Math.max(az, bz) + 0.4, y, y + 1.3, false);
      }
      if (k === gateSide) { // 문주 + 경비실
        const mx = s[0] + dx * len / 2, mz = s[1] + dz * len / 2;
        for (const q of [-5.4, 5.4]) g.solid(SG.shade(wall, 0.85)).cbox(mx + dx * q, y, mz + dz * q, 1.1, 4.2, 1.1);
        g.solid(acc).cbox(mx, y + 4.2, mz, Math.abs(dx) * 12 + 1.2, 0.7, Math.abs(dz) * 12 + 1.2);
        W.signQ(g, T.aptBrand(brand, SG.css(wall), SG.css(acc)), mx + s[4] * 0.62, y + 3.0, mz + s[5] * 0.62, 6, 1.1, s[4], s[5], M.PLAIN);
        g.lay(L.f_stucco, M.FACADE).c(0xe8e4da).seed(7).wallsRect(mx + dx * 7.5 - 1.5 - s[4] * 3, mz + dz * 7.5 - 1.5 - s[5] * 3, mx + dx * 7.5 + 1.5 - s[4] * 3, mz + dz * 7.5 + 1.5 - s[5] * 3, y, y + 2.9, 3, 2.9);
        g.solid(0x5a6a7a).top(mx + dx * 7.5 - 1.8 - s[4] * 3, mz + dz * 7.5 - 1.8 - s[5] * 3, mx + dx * 7.5 + 1.8 - s[4] * 3, mz + dz * 7.5 + 1.8 - s[5] * 3, y + 2.9);
        C.addBox(mx + dx * 7.5 - 1.5 - s[4] * 3, mz + dz * 7.5 - 1.5 - s[5] * 3, mx + dx * 7.5 + 1.5 - s[4] * 3, mz + dz * 7.5 + 1.5 - s[5] * 3, y, y + 3, false);
      }
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const cx = I.x0 + (w / cols) * (c + 0.5), cz = I.z0 + rowGap * (r + 1) + tdep * (r + 0.5), fl = baseF + R.int(-2, 2);
      aptTower(g, cx - tlen / 2, cz - tdep / 2, cx + tlen / 2, cz + tdep / 2, y, fl * 2.9, wall, acc, num++, brand, R);
      // 동 앞 주차장 (북쪽)
      const pz1 = cz - tdep / 2 - 3.2, pz0 = Math.max(I.z0 + 2.5, pz1 - 13); if (pz1 - pz0 < 8) continue;
      const px0 = cx - tlen / 2, px1 = cx + tlen / 2;
      g.decal().lay(L.asphalt).c(0xdadada, 255).topUV(px0, pz0, px1, pz1, y + 0.012, px0 / 8, pz0 / 8, px1 / 8, pz1 / 8);
      g.lay(L.lines).c(0xf2f2ee, 225);
      const n = Math.floor((px1 - px0 - 1) / 2.7), o0 = (px1 - px0 - n * 2.7) / 2;
      for (let i = 0; i <= n; i++) { const lx = px0 + o0 + i * 2.7; g.topUV(lx - 0.06, pz0 + 0.2, lx + 0.06, pz0 + 5.2, y + 0.024, 0, 0.06, 1, 0.3); }
      g.opaque();
      for (let i = 0; i < n; i++) if (R() < 0.42) C.pois.parking.push({ x: px0 + o0 + (i + 0.5) * 2.7, z: pz0 + 2.8, yaw: 0, type: W.pickCar(R) });
      W.lamp(g, px0 - 0.6, y, pz0 + 6, 1, 0, 6, 1.2); W.lamp(g, px1 + 0.6, y, pz0 + 6, -1, 0, 6, 1.2);
    }
    // 나무, 놀이터
    for (let k = 0; k < Math.floor(w * d / 420); k++) {
      const tx = R.range(I.x0 + 3, I.x1 - 3), tz = R.range(I.z0 + 3, I.z1 - 3);
      const list = C.query(tx, tz, 3.5); let ok = true; for (let q = 0; q < list.length; q++) { const cc = list[q]; if (cc.t === 0 && tx > cc.x0 - 3.5 && tx < cc.x1 + 3.5 && tz > cc.z0 - 3.5 && tz < cc.z1 + 3.5) { ok = false; break; } }
      if (ok && !inParking(tx, tz)) W.tree(g, tx, y, tz, R.pick(['zelkova', 'zelkova', 'cherry', 'pine', 'maple']), R);
    }
    function inParking(tx, tz) {
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const cx = I.x0 + (w / cols) * (c + 0.5), cz = I.z0 + rowGap * (r + 1) + tdep * (r + 0.5); if (Math.abs(tx - cx) < tlen / 2 + 2 && tz > cz - tdep / 2 - 18 && tz < cz - tdep / 2) return true; }
      return false;
    }
  }
  // 공원
  function parkBlock(b, R) {
    const I = slab(b, L.grass, 0xffffff, 6); perimeter(b, R, { trees: 'cherry', pedW: 1.3 });
    const g = W.gb((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2), y = C.CURB, cx = (I.x0 + I.x1) / 2, cz = (I.z0 + I.z1) / 2;
    g.decal().lay(L.pave).c(0xf0e8d8, 255);
    g.topUV(I.x0, cz - 2, I.x1, cz + 2, y + 0.012, I.x0 / 4, 0, I.x1 / 4, 1); g.topUV(cx - 2, I.z0, cx + 2, I.z1, y + 0.012, 0, I.z0 / 4, 1, I.z1 / 4); g.opaque();
    W.pavilion(g, cx, y, cz, 5.2, R);
    for (let k = 0; k < Math.floor((I.x1 - I.x0) * (I.z1 - I.z0) / 150); k++) {
      const tx = R.range(I.x0 + 2, I.x1 - 2), tz = R.range(I.z0 + 2, I.z1 - 2);
      if (Math.abs(tx - cx) < 3.5 || Math.abs(tz - cz) < 3.5 || Math.hypot(tx - cx, tz - cz) < 10) continue;
      W.tree(g, tx, y, tz, R.pick(['cherry', 'cherry', 'zelkova', 'pine', 'maple', 'ginkgo']), R);
    }
    for (let k = -2; k <= 2; k++) { if (!k) continue; W.bench(g, cx + k * 14, y, cz - 2.8, 0); W.bench(g, cx + 2.8, y, cz + k * 14, 1); if (k % 2) W.lamp(g, cx + k * 14 + 3, y, cz + 2.6, 0, -1, 5, 0.8, true); }
  }
  // 팔각정
  W.pavilion = function (g, x, y, z, r, R) {
    g.solid(0xb9b6ae).prism(x, y, z, r + 1.2, 0.6, 8, r + 1.2, 0.39);
    g.solid(0x8e2f24); for (let k = 0; k < 8; k++) { const a = 0.39 + k * Math.PI / 4; g.cyl(x + Math.cos(a) * r * 0.86, y + 0.6, z + Math.sin(a) * r * 0.86, 0.17, 3.2, 6); }
    g.solid(0x1f5a48).prism(x, y + 3.8, z, r * 0.95, 0.5, 8, r * 0.95, 0.39);
    g.lay(L.rooftile).c(0xffffff).prism(x, y + 4.2, z, r + 1.5, 2.3, 8, 0.25, 0.39); g.solid(0x2a2c30).prism(x, y + 6.4, z, 0.35, 0.8, 6, 0.1);
    g.solid(0x2e3136); for (let k = 0; k < 8; k++) { const a0 = 0.39 + k * Math.PI / 4, a1 = a0 + Math.PI / 4, rr = r + 1.5; g.tri(x, y + 4.2, z, x + Math.cos(a0) * rr, y + 4.2, z + Math.sin(a0) * rr, x + Math.cos(a1) * rr, y + 4.2, z + Math.sin(a1) * rr); }
    C.addCyl(x, z, r + 1.2, y, y + 0.55);
  };
  // 재래시장
  function marketBlock(b, R) {
    const I = slab(b, L.asphalt, 0xc9c5bc, 8); perimeter(b, R, { trees: null, pedW: 2.4 });
    const g = W.gb((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2), y = C.CURB, cz = (I.z0 + I.z1) / 2, aw = 8;
    const north = { x0: I.x0, z0: I.z0, x1: I.x1, z1: cz - aw / 2, f: [2, 2, 1, 2] }, south = { x0: I.x0, z0: cz + aw / 2, x1: I.x1, z1: I.z1, f: [1, 2, 2, 2] };
    const alleys = [];
    for (const r of [north, south]) { const sp = splitLots(r, R, 13, 60, 4.2, 1); for (const l of sp.lots) building(l, R, { type: 'comm', fl: [2, 3], neon: false }); for (const a of sp.alleys) alleys.push(a); }
    alleyProps(alleys, R, true);
    // 아케이드 지붕
    const z0 = cz - aw / 2 - 0.5, z1 = cz + aw / 2 + 0.5, h = 9.2;
    g.solid(0xe9f1f4, 160).gable(I.x0, z0, I.x1, z1, y + h, 2.4, 0);
    g.solid(0xcfdde2); g.quad(I.x0, y + h, z0, I.x1, y + h, z0, I.x1, y + h + 2.4, cz, I.x0, y + h + 2.4, cz); g.quad(I.x1, y + h, z1, I.x0, y + h, z1, I.x0, y + h + 2.4, cz, I.x1, y + h + 2.4, cz);
    g.solid(0x5a6a74); for (let x = I.x0 + 1; x < I.x1; x += 13) { g.cyl(x, y, z0 + 0.3, 0.14, h, 5); g.cyl(x, y, z1 - 0.3, 0.14, h, 5); g.beam(x, y + h, z0, x, y + h + 2.3, cz, 0.16); g.beam(x, y + h, z1, x, y + h + 2.3, cz, 0.16); C.addCyl(x, z0 + 0.3, 0.2, y, y + 4); C.addCyl(x, z1 - 0.3, 0.2, y, y + 4); }
    // 좌판 + 전구
    for (let x = I.x0 + 6; x < I.x1 - 5; x += 6.5) for (const sgn of [-1, 1]) {
      if (R() < 0.25) continue; const sz = cz + sgn * (aw / 2 - 1.3), col = R.pick(PAL.parasol);
      g.lay(L.wood).c(0xc9a36e).cbox(x, y, sz, 3.2, 0.8, 1.5); C.addBox(x - 1.6, sz - 0.75, x + 1.6, sz + 0.75, y, y + 0.85, false);
      for (let k = 0; k < 5; k++) g.solid(R.pick([0xe8432f, 0xf2c12e, 0x2fa86a, 0xf08a2e, 0xd8d0b8, 0x8a4a2e])).cbox(x - 1.2 + k * 0.6, y + 0.8, sz, 0.5, 0.28, 1.1);
      g.solid(col); g.quad(x - 1.9, y + 2.9, sz + sgn * 1.2, x + 1.9, y + 2.9, sz + sgn * 1.2, x + 1.9, y + 2.3, sz - sgn * 1.3, x - 1.9, y + 2.3, sz - sgn * 1.3); g.quad(x + 1.9, y + 2.9, sz + sgn * 1.2, x - 1.9, y + 2.9, sz + sgn * 1.2, x - 1.9, y + 2.3, sz - sgn * 1.3, x + 1.9, y + 2.3, sz - sgn * 1.3);
      W.glow.push(x, y + 2.5, sz - sgn * 0.9, 1.9, 255, 200, 120, 0);
    }
    for (let x = I.x0 + 8; x < I.x1; x += 16) W.pool(g, x, y, cz, 10, 0xffc888, 150);
    const sgn = T.plain('big', 'market', '동녘시장', '#b81f2e', '#ffe9a8', '전통시장 · 먹자골목');
    for (const e of [[I.x0 - 0.1, -1], [I.x1 + 0.1, 1]]) { g.solid(0x7a241b).cbox(e[0], y, z0, 0.6, 7, 0.6).cbox(e[0], y, z1, 0.6, 7, 0.6); W.signQ(g, sgn, e[0] + e[1] * 0.35, y + 5, cz, aw + 1.6, 2.3, e[1], 0); }
    C.pois.landmarks.push({ x: (I.x0 + I.x1) / 2, z: cz, name: '동녘시장' });
  }
  // 특수 시설 (택배 집하장 / 택시 차고지 / 경찰서 / 중고차)
  W.facility = function (kind, r, b, R) {
    const g = W.gb((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2), y = C.CURB, w = r.x1 - r.x0, d = r.z1 - r.z0;
    g.decal().lay(L.concrete).c(0xe2e2e2, 255).topUV(r.x0, r.z0, r.x1, r.z1, y + 0.012, r.x0 / 6, r.z0 / 6, r.x1 / 6, r.z1 / 6); g.opaque();
    // 길 쪽 면 찾기
    let k = -1; for (let q = 0; q < 4; q++) if (r.f[q] === 2 && (k < 0 || W.sideSeg(r.x0, r.z0, r.x1, r.z1, q)[6] > W.sideSeg(r.x0, r.z0, r.x1, r.z1, k)[6])) k = q;
    const s = W.sideSeg(r.x0, r.z0, r.x1, r.z1, k), nx = s[4], nz = s[5], len = s[6], dx = (s[2] - s[0]) / len, dz = (s[3] - s[1]) / len;
    const depth = k % 2 === 0 ? d : w;
    // 건물: 뒤쪽에
    const bd = kind === 'police' ? 16 : 15, bl = len - (kind === 'taxi' ? 22 : 4);
    const P = (q, t) => [s[0] + dx * q - nx * t, s[1] + dz * q - nz * t];
    const c0 = P(2, depth - 1.5), c1 = P(2 + bl, depth - 1.5 - bd);
    const bx0 = Math.min(c0[0], c1[0]), bx1 = Math.max(c0[0], c1[0]), bz0 = Math.min(c0[1], c1[1]), bz1 = Math.max(c0[1], c1[1]);
    const fm = P(2 + bl / 2, depth - 1.5 - bd - 0.2), yaw = Math.atan2(nx, nz);
    g.seed(R.int(0, 255));
    if (kind === 'depot') {
      g.lay(L.f_warehouse, M.FACADE).c(0xf2f6f8).wallsRect(bx0, bz0, bx1, bz1, y, y + 9.2, 4, 4.6);
      g.lay(L.metal).c(0x9fb4c4).gable(bx0 - 0.4, bz0 - 0.4, bx1 + 0.4, bz1 + 0.4, y + 9.2, 2.2, k % 2 === 0 ? 0 : 1, 3);
      for (let i = 0; i < 3; i++) { const p = P(2 + bl * (i + 0.5) / 3, depth - 1.5 - bd - 0.06); g.solid(0x2a2d33).wall(p[0] - dx * 2.6, p[1] - dz * 2.6, p[0] + dx * 2.6, p[1] + dz * 2.6, y, y + 4.4); g.solid(0xf2c12e).wall(p[0] - dx * 2.6, p[1] - dz * 2.6, p[0] + dx * 2.6, p[1] + dz * 2.6, y + 4.4, y + 4.75); }
      W.signQ(g, T.plain('big', 'bolt', '번개택배', '#ffd21f', '#1b1b1b', '오늘 주문 · 오늘 도착 · 집하장'), fm[0] + nx * 0.1, y + 5.4, fm[1] + nz * 0.1, Math.min(bl - 2, 16), 3.4, nx, nz);
      for (let i = 0; i < 3; i++) { const p = P(6 + i * 4.2, 6); C.pois.parking.push({ x: p[0], z: p[1], yaw, type: 'truck', job: 'delivery' }); }
      for (let i = 0; i < 3; i++) { const p = P(len - 4 - i * 1.6, 3.4); C.pois.parking.push({ x: p[0], z: p[1], yaw, type: 'scooter' }); }
      for (let i = 0; i < 7; i++) { const p = P(len - 8 - R() * 9, depth - bd - 4 - R() * 5), sz = R.range(0.6, 1.1); g.lay(L.wood).c(R.pick([0xd9b98a, 0xc9a36e, 0xe0c498])).cbox(p[0], y, p[1], sz, sz * 0.8, sz); }
      const mp = P(len * 0.5, 2.2); C.pois.depots.push({ x: mp[0], z: mp[1], name: '번개택배 ' + b.district + ' 집하장', yaw });
    } else if (kind === 'taxi') {
      g.lay(L.f_stucco, M.FACADE).c(0xf2ead8).wallsRect(bx0, bz0, bx1, bz1, y, y + 6.2, 3, 3.1);
      g.solid(0x4a5560).top(bx0 - 0.3, bz0 - 0.3, bx1 + 0.3, bz1 + 0.3, y + 6.2);
      W.signQ(g, T.plain('big', 'kkachi', '까치택시', '#ff8a1f', '#1c1c1c', '차고지 · 기사님 쉼터'), fm[0] + nx * 0.1, y + 3.4, fm[1] + nz * 0.1, Math.min(bl - 2, 14), 2.6, nx, nz);
      // 캐노피 주차
      const q0 = len - 19, cA = P(q0, 1.5), cB = P(len - 1, 9.5);
      const ax0 = Math.min(cA[0], cB[0]), ax1 = Math.max(cA[0], cB[0]), az0 = Math.min(cA[1], cB[1]), az1 = Math.max(cA[1], cB[1]);
      g.solid(0xff8a1f).box(ax0, y + 3.6, az0, ax1, y + 3.85, az1, 63); g.solid(0x4a4f57);
      for (const p of [[ax0 + 0.3, az0 + 0.3], [ax1 - 0.3, az0 + 0.3], [ax0 + 0.3, az1 - 0.3], [ax1 - 0.3, az1 - 0.3]]) { g.cyl(p[0], y, p[1], 0.12, 3.6, 5); C.addCyl(p[0], p[1], 0.2, y, y + 3.6); }
      for (let i = 0; i < 5; i++) { const p = P(q0 + 2.2 + i * 3.4, 5.4); C.pois.parking.push({ x: p[0], z: p[1], yaw, type: 'taxi', job: 'taxi' }); }
      const mp = P(q0 - 3, 3); C.pois.taxiStands.push({ x: mp[0], z: mp[1], name: '까치택시 ' + b.district + ' 차고지', yaw });
      W.glow.push((ax0 + ax1) / 2, y + 3.4, (az0 + az1) / 2, 3, 255, 200, 140, 0); W.pool(g, (ax0 + ax1) / 2, y, (az0 + az1) / 2, 12, 0xffc890, 170);
    } else if (kind === 'police') {
      g.lay(L.f_office, M.FACADE).c(0xdfe6ee).wallsRect(bx0, bz0, bx1, bz1, y, y + 11.4, 3, 3.8);
      g.solid(0x1c3f8a).box(bx0 - 0.15, y + 11.4, bz0 - 0.15, bx1 + 0.15, y + 12.4, bz1 + 0.15, 61);
      W.signQ(g, T.plain('big', 'police', '경찰서', '#1c3f8a', '#ffffff', 'POLICE · 교통안전 365일'), fm[0] + nx * 0.12, y + 7.8, fm[1] + nz * 0.12, Math.min(bl - 3, 13), 2.6, nx, nz);
      g.solid(0xc9ccd0).cyl(P(4, 3)[0], y, P(4, 3)[1], 0.07, 9, 5); g.solid(0xf4f4f4).wall2(P(4, 3)[0], P(4, 3)[1], P(4, 3)[0] + dx * 1.6, P(4, 3)[1] + dz * 1.6, y + 7.8, y + 8.9);
      for (let i = 0; i < 3; i++) { const p = P(len - 5 - i * 3.6, 5.2); C.pois.police.push({ x: p[0], z: p[1], yaw, parked: true }); }
      W.glow.push(fm[0] + nx, y + 4, fm[1] + nz, 3, 120, 160, 255, 0);
    } else {
      g.lay(L.f_glassC, M.FACADE).c(0xffffff).wallsRect(bx0, bz0, bx1, bz1, y, y + 5.2, 2.6, 5.2);
      g.solid(0xe8432f).box(bx0 - 0.4, y + 5.2, bz0 - 0.4, bx1 + 0.4, y + 6.1, bz1 + 0.4, 61);
      W.signQ(g, T.plain('big', 'dealer', '으뜸 중고차', '#e8432f', '#ffffff', '무사고 · 현금 최고가 매입'), fm[0] + nx * 0.5, y + 6.2, fm[1] + nz * 0.5, Math.min(bl - 2, 15), 2.8, nx, nz, M.SIGN, true);
      const types = ['sports', 'suv', 'sedan', 'sports', 'compact', 'suv', 'sedan', 'sports', 'sedan', 'compact', 'suv', 'sedan'];
      let ti = 0; for (let row = 0; row < 2; row++) for (let i = 0; i < Math.floor((len - 6) / 3.3); i++) { const p = P(3.6 + i * 3.3, 4.4 + row * 8.5); C.pois.parking.push({ x: p[0], z: p[1], yaw, type: types[ti++ % types.length], sale: true }); }
      // 만국기
      const cols = [0xe8432f, 0xf2c12e, 0x2f6fe8, 0x2fa86a, 0xffffff, 0xf08a2e];
      for (let row = 0; row < 3; row++) { const a = P(1, 1.5 + row * 8), e = P(len - 1, 1.5 + row * 8); g.solid(0x4a4f57).cyl(a[0], y, a[1], 0.07, 5.6, 4).cyl(e[0], y, e[1], 0.07, 5.6, 4); W.wire(g, a[0], y + 5.5, a[1], e[0], y + 5.5, e[1], 1.3); for (let i = 1; i < 22; i++) { const t = i / 22, fx = a[0] + (e[0] - a[0]) * t, fz = a[1] + (e[1] - a[1]) * t, fy = y + 5.5 - 1.3 * 4 * t * (1 - t) * 1.25; g.solid(cols[i % cols.length]); g.tri(fx - dx * 0.28, fy, fz - dz * 0.28, fx + dx * 0.28, fy, fz + dz * 0.28, fx, fy - 0.6, fz); g.tri(fx + dx * 0.28, fy, fz + dz * 0.28, fx - dx * 0.28, fy, fz - dz * 0.28, fx, fy - 0.6, fz); } }
      C.pois.landmarks.push({ x: fm[0], z: fm[1], name: '으뜸 중고차' });
    }
    g.lay(L.roofgrey).c(0xffffff); if (kind !== 'depot' && kind !== 'taxi') g.top(bx0, bz0, bx1, bz1, y + (kind === 'police' ? 11.4 : 5.2), 6);
    C.addBox(bx0, bz0, bx1, bz1, y, y + 9);
    C.pois.doors.push({ x: fm[0] + nx * 1.2, z: fm[1] + nz * 1.2, nx, nz, kind: 'fac' });
    // 울타리 (길 쪽 제외)
    for (let q = 0; q < 4; q++) { if (r.f[q] === 2) continue; const e = W.sideSeg(r.x0, r.z0, r.x1, r.z1, q); g.solid(0x8a9198).wall2(e[0], e[1], e[2], e[3], y, y + 1.7); C.addBox(Math.min(e[0], e[2]) - 0.1, Math.min(e[1], e[3]) - 0.1, Math.max(e[0], e[2]) + 0.1, Math.max(e[1], e[3]) + 0.1, y, y + 1.7, false); }
    W.lamp(g, P(1.2, 1)[0], y, P(1.2, 1)[1], -nx, -nz, 7, 1.4); W.lamp(g, P(len - 1.2, 1)[0], y, P(len - 1.2, 1)[1], -nx, -nz, 7, 1.4);
  };

  W.genBlock = function (b) {
    L = T.L;
    const R = SG.rng(b.seed * 7919 + 13), k = b.kind;
    if (k === 'C' || k === 'V' || k === 'I' || k === 'D' || k === 'T' || k === 'U') lotsBlock(b, R, k);
    else if (k === 'K') lotsBlock(b, R, 'K');
    else if (k === 'B') bizBlock(b, R);
    else if (k === 'A') aptBlock(b, R);
    else if (k === 'P') parkBlock(b, R);
    else if (k === 'M') marketBlock(b, R);
    else if (W.zoneGen && W.zoneGen[k]) W.zoneGen[k](b, R);
    else { slab(b, L.grass, 0xffffff, 6); }
  };
  W.building = building; W.towerLot = towerLot; W.aptTower = aptTower; W.parkingLot = parkingLot; W.roofGen = roof; W.signsOnSide = signsOnSide;
})();
