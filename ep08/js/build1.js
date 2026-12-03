/* 빨리빨리 서울 — build1: 월드 빌더 기반, 지면, 도로 표시, 신호등, 공용 소품 */
(function () {
  'use strict';
  const SG = window.SG, C = SG.city, D = SG.data, T = SG.tex, M = SG.MODE, lerp = SG.lerp;
  const W = SG.world = { CH: 240, chunks: new Map(), glow: [], wires: 0 };
  let L;

  W.gb = function (x, z, distantTerrain) {
    // 외곽 산은 60m 격자라서 넓은 청크로 묶어도 정점이 적다.
    const size = distantTerrain ? W.CH * 4 : W.CH;
    const k = (Math.floor(x / size) + 64) + (Math.floor(z / size) + 64) * 256 + (distantTerrain ? 65536 : 0);
    let g = W.chunks.get(k); if (!g) { g = new SG.GB(distantTerrain ? 1024 : 4096); W.chunks.set(k, g); }
    g.reset().opaque().seed(0); return g;
  };
  W.finalize = function () {
    let nv = 0, ni = 0;
    for (const [key, g] of W.chunks) {
      const bk = g.bake(); nv += bk.n; ni += bk.idx.length;
      SG.gfx.addStatic(bk);
      W.chunks.delete(key);
    }
    SG.gfx.setStaticGlow(W.glow); W.stats = { verts: nv, tris: ni / 3, glows: W.glow.length / 8 }; W.glow = null;
  };
  // 로컬 프레임: 원점 + 진행방향(s) + 오른쪽(t)
  W.frame = (ox, oz, dx, dz) => ({ ox, oz, dx, dz, rx: -dz, rz: dx });
  // 바닥 쿼드: u = t방향(폭), v = s방향(길이). y0/y1 = s0/s1 끝의 높이
  W.LQ = function (g, F, s0, t0, s1, t1, y0, y1, u0, v0, u1, v1) {
    if (y1 === undefined) y1 = y0;
    const x00 = F.ox + F.dx * s0 + F.rx * t0, z00 = F.oz + F.dz * s0 + F.rz * t0, x01 = F.ox + F.dx * s0 + F.rx * t1, z01 = F.oz + F.dz * s0 + F.rz * t1;
    const x11 = F.ox + F.dx * s1 + F.rx * t1, z11 = F.oz + F.dz * s1 + F.rz * t1, x10 = F.ox + F.dx * s1 + F.rx * t0, z10 = F.oz + F.dz * s1 + F.rz * t0;
    g.quad(x00, y0, z00, x01, y0, z01, x11, y1, z11, x10, y1, z10, u0, v0, u1, v1);
  };
  // 긴 띠 (다리처럼 높이가 변하면 breaks로 분할). vpm = 미터당 v
  W.strip = function (g, F, s0, s1, t0, t1, yFn, breaks, u0, u1, vpm, vfix0, vfix1) {
    if (s1 <= s0) return;
    const yo = W._yo || 0;
    const seg = (a, b) => {
      const ya = (yFn ? yFn(a) : 0) + yo, yb = (yFn ? yFn(b) : 0) + yo;
      if (vpm) W.LQ(g, F, a, t0, b, t1, ya, yb, u0, a * vpm, u1, b * vpm); else W.LQ(g, F, a, t0, b, t1, ya, yb, u0, vfix0, u1, vfix1);
    };
    if (!breaks) { seg(s0, s1); return; }
    let a = s0;
    for (let k = 0; k < breaks.length; k++) { const b = breaks[k]; if (b <= a + 0.01) continue; if (b >= s1) break; seg(a, b); a = b; }
    seg(a, s1);
  };
  const WHITE = 0xf2f2ee, YELLOW = 0xf2c230, BLUE = 0x3a7be0;
  // 차선: dashed=점선
  W.line = function (g, F, s0, s1, t, w, color, dashed, yFn, breaks) {
    g.decal().lay(L.lines).c(color, 235);
    W._yo = 0.025;
    if (dashed) W.strip(g, F, s0, s1, t - w / 2, t + w / 2, yFn, breaks, 0, 1, 1 / 8);
    else W.strip(g, F, s0, s1, t - w / 2, t + w / 2, yFn, breaks, 0, 1, 0, 0.06, 0.3);
    W._yo = 0; g.opaque();
  };
  // 간판 쿼드: 법선 (nx,nz) 방향. two = 양면
  W.signQ = function (g, rec, cx, y0, cz, w, h, nx, nz, mode, two) {
    const dx = nz, dz = -nx, ax = cx - dx * w / 2, az = cz - dz * w / 2, bx = cx + dx * w / 2, bz = cz + dz * w / 2;
    g.lay(rec.l, mode === undefined ? M.SIGN : mode).c(0xffffff);
    g.wall(ax, az, bx, bz, y0, y0 + h, rec.u0, rec.u1, rec.v0, rec.v1);
    if (two) g.wall(bx, bz, ax, az, y0, y0 + h, rec.u0, rec.u1, rec.v0, rec.v1);
  };

  // ---------- 소품 ----------
  const TREE = {
    ginkgo: { trunk: 0x6b5a45, col: [0x93b548, 0xa6c04e, 0x86a843], h: [2.6, 3.4], r: [1.7, 2.3], sy: 1.45, n: 1 },
    zelkova: { trunk: 0x5a4a3a, col: [0x4f8a3c, 0x5c9a44, 0x447a36], h: [2.4, 3.2], r: [2.0, 2.8], sy: 0.95, n: 2 },
    cherry: { trunk: 0x4a3a33, col: [0xf6bcd4, 0xf9cfe0, 0xf2a9c6], h: [1.9, 2.6], r: [1.8, 2.5], sy: 0.85, n: 2 },
    pine: { trunk: 0x8a5a44, col: [0x2f5d3a, 0x376b42, 0x284f33], h: [3.6, 6.2], r: [1.6, 2.4], sy: 0.5, n: 3 },
    forest: { trunk: 0x54463a, col: [0x3f7a3a, 0x4c8a40, 0x356b35, 0x5a9446, 0x6a9a3c], h: [2.6, 4.6], r: [2.2, 3.4], sy: 1.15, n: 1 },
    maple: { trunk: 0x54463a, col: [0xd8623a, 0xe08a2e, 0xc94a34], h: [2.2, 3.0], r: [1.7, 2.3], sy: 1.0, n: 1 }
  };
  W.tree = function (g, x, y, z, kind, R, sc, noCol) {
    const t = TREE[kind] || TREE.zelkova; sc = sc || 1;
    const h = R.range(t.h[0], t.h[1]) * sc, r = R.range(t.r[0], t.r[1]) * sc;
    g.solid(t.trunk).cyl(x, y - 0.3, z, 0.2 * sc, h + 0.8, 5, 0.13 * sc, 0);
    const col = SG.shade(R.pick(t.col), R.range(0.9, 1.08)); g.lay(0, M.FLAT).c(col);
    if (t.n === 1) g.blobS(x, y + h + r * t.sy * 0.75, z, r, t.sy, 0.3, (x * 7 + z * 3) | 0);
    else for (let k = 0; k < t.n; k++) { const a = R() * 6.28, o = k === 0 ? 0 : r * 0.6; g.c(SG.shade(col, 0.94 + k * 0.05)).blobS(x + Math.cos(a) * o, y + h + r * t.sy * (0.6 + k * (kind === 'pine' ? 0.75 : 0.3)), z + Math.sin(a) * o, r * (1 - k * 0.16), t.sy, 0.3, (x * 5 + z * 11 + k) | 0); }
    g.lay(0, 0);
    if (!noCol) C.addCyl(x, z, 0.3 * sc, y - 1, y + 3);
  };
  W.bush = function (g, x, y, z, r, col) { g.lay(0, M.FLAT).c(col || 0x4d7f3a).blobS(x, y + r * 0.55, z, r, 0.7, 0.25, (x * 3 + z * 7) | 0); g.lay(0, 0); };
  // 가로등: (ax,az) = 차도 방향
  W.lamp = function (g, x, y, z, ax, az, h, arm, warm) {
    g.solid(0x464b52).cyl(x, y, z, 0.12, h, 6, 0.075, 0);
    const hx = x + ax * arm, hz = z + az * arm, hy = y + h + 0.3;
    g.beam(x, y + h - 0.1, z, hx, hy, hz, 0.11);
    g.solid(0x3a3e44).box(hx - 0.3 - Math.abs(az) * 0.05, hy - 0.08, hz - 0.3 - Math.abs(ax) * 0.05, hx + 0.3 + Math.abs(az) * 0.05, hy + 0.1, hz + 0.3 + Math.abs(ax) * 0.05);
    const cr = warm ? [255, 196, 128] : [255, 226, 180];
    g.lay(0, M.LAMP).c((cr[0] << 16) | (cr[1] << 8) | cr[2]).bottom(hx - 0.26, hz - 0.26, hx + 0.26, hz + 0.26, hy - 0.09);
    W.glow.push(hx, hy - 0.15, hz, 2.4, cr[0], cr[1], cr[2], 0);
    const R = h * 2.1;
    g.add().lay(L.glow).c((cr[0] << 16) | (cr[1] << 8) | cr[2], 150).topUV(hx - R, hz - R, hx + R, hz + R, y + 0.06, 0, 0, 1, 1); g.opaque();
    C.addCyl(x, z, 0.2, y, y + h);
  };
  W.pool = function (g, x, y, z, r, hex, a) { g.add().lay(L.glow).c(hex, a === undefined ? 150 : a).topUV(x - r, z - r, x + r, z + r, y + 0.06, 0, 0, 1, 1); g.opaque(); };
  // 전선 (살짝 늘어짐)
  W.wire = function (g, ax, ay, az, bx, by, bz, sag) {
    sag = sag === undefined ? 0.7 : sag; g.solid(0x1c1d20);
    const mx = (ax + bx) / 2, my = (ay + by) / 2 - sag, mz = (az + bz) / 2;
    const q1x = lerp(ax, mx, 0.5), q1y = lerp(ay, my, 0.5) - sag * 0.25, q1z = lerp(az, mz, 0.5), q2x = lerp(mx, bx, 0.5), q2y = lerp(my, by, 0.5) - sag * 0.25, q2z = lerp(mz, bz, 0.5);
    const P = [[ax, ay, az], [q1x, q1y, q1z], [mx, my, mz], [q2x, q2y, q2z], [bx, by, bz]];
    for (let k = 0; k < 4; k++) { // 얇은 십자 리본
      const a = P[k], b = P[k + 1], t = 0.03;
      g.quad(a[0], a[1] - t, a[2], b[0], b[1] - t, b[2], b[0], b[1] + t, b[2], a[0], a[1] + t, a[2]);
      g.quad(b[0], b[1] - t, b[2], a[0], a[1] - t, a[2], a[0], a[1] + t, a[2], b[0], b[1] + t, b[2]);
    }
    W.wires++;
  };
  W.utilPole = function (g, x, y, z, R, axis) {
    g.solid(0x8d8a82).cyl(x, y, z, 0.17, 9.2, 6, 0.12, 0);
    if (axis) g.solid(0x5a5d62).box(x - 0.9, y + 8.3, z - 0.06, x + 0.9, y + 8.45, z + 0.06); else g.solid(0x5a5d62).box(x - 0.06, y + 8.3, z - 0.9, x + 0.06, y + 8.45, z + 0.9);
    if (R() < 0.45) g.solid(0x9a9ea3).cyl(x + (axis ? 0 : 0.42), y + 6.6, z + (axis ? 0.42 : 0), 0.28, 0.85, 7);
    C.addCyl(x, z, 0.22, y, y + 9);
  };
  W.bench = function (g, x, y, z, axis) {
    const w = axis ? 0.5 : 1.7, d = axis ? 1.7 : 0.5;
    g.lay(L.wood).c(0xc9a36e).box(x - w / 2, y + 0.4, z - d / 2, x + w / 2, y + 0.48, z + d / 2); g.solid(0x3a3d42);
    if (axis) { g.box(x - 0.2, y, z - 0.75, x + 0.2, y + 0.4, z - 0.65); g.box(x - 0.2, y, z + 0.65, x + 0.2, y + 0.4, z + 0.75); }
    else { g.box(x - 0.75, y, z - 0.2, x - 0.65, y + 0.4, z + 0.2); g.box(x + 0.65, y, z - 0.2, x + 0.75, y + 0.4, z + 0.2); }
    C.pois.benches.push({ x, z, y });
  };
  // 편의점 앞 파라솔 테이블
  W.parasol = function (g, x, y, z, col) {
    g.solid(0x2f63c9).prism(x, y, z, 0.5, 0.72, 8, 0.5); g.solid(0xdadada).cyl(x, y + 0.72, z, 0.03, 1.5, 4);
    g.solid(col).prism(x, y + 2.0, z, 1.5, 0.5, 8, 0.05);
    for (let k = 0; k < 3; k++) { const a = k * 2.1 + x; g.solid(k % 2 ? 0xd8362c : 0x2f63c9).cbox(x + Math.cos(a) * 0.85, y, z + Math.sin(a) * 0.85, 0.4, 0.45, 0.4); }
    C.addCyl(x, z, 0.5, y, y + 1);
  };
  // 포장마차
  W.tent = function (g, x, y, z, axis, col) {
    const w = axis ? 2.4 : 3.6, d = axis ? 3.6 : 2.4; col = col || 0xf07a1e;
    g.lay(0, M.NIGHT).c(SG.shade(col, 0.75));
    g.box(x - w / 2, y, z - d / 2, x + w / 2, y + 2.1, z + d / 2, 60);
    g.lay(0, 0).c(col).gable(x - w / 2 - 0.15, z - d / 2 - 0.15, x + w / 2 + 0.15, z + d / 2 + 0.15, y + 2.1, 0.8, axis ? 1 : 0);
    W.glow.push(x, y + 1.9, z, 3.2, 255, 170, 90, 0); W.pool(g, x, y, z, 6, 0xffa050, 120);
    C.addBox(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y, y + 2.6, false);
  };
  W.vending = function (g, x, y, z, nx, nz, col) {
    g.solid(col || 0xd83a3a).cbox(x, y, z, 1.0 + Math.abs(nx) * -0.25, 1.85, 1.0 + Math.abs(nz) * -0.25);
    g.lay(0, M.NIGHT).c(0xf4f8ff); const d = 0.39;
    if (nz) g.wall(x - 0.4 * nz, z + d * nz, x + 0.4 * nz, z + d * nz, y + 0.75, y + 1.7); else g.wall(x + d * nx, z + 0.4 * nx, x + d * nx, z - 0.4 * nx, y + 0.75, y + 1.7);
    C.addBox(x - 0.5, z - 0.5, x + 0.5, z + 0.5, y, y + 1.9, false);
  };
  // 버스 정류장 (nx,nz = 차도 방향)
  W.busStop = function (g, x, y, z, nx, nz, R) {
    const dx = nz, dz = -nx, hw = 2.2;
    g.solid(0x3d4148);
    for (const s of [-1, 1]) g.cyl(x + dx * hw * s - nx * 0.6, y, z + dz * hw * s - nz * 0.6, 0.06, 2.5, 5);
    g.solid(0x2a2d33).cbox(x - nx * 0.1, y + 2.5, z - nz * 0.1, Math.abs(dx) * 4.8 + Math.abs(nx) * 1.7, 0.1, Math.abs(dz) * 4.8 + Math.abs(nz) * 1.7);
    g.solid(0x9fc4d6, 200); g.wall2(x - dx * hw - nx * 0.6, z - dz * hw - nz * 0.6, x + dx * hw - nx * 0.6, z + dz * hw - nz * 0.6, y + 0.3, y + 2.3);
    const ad = R.pick(T.pool.led); W.signQ(g, ad, x + dx * (hw + 0.05) - nx * 0.05, y + 0.5, z + dz * (hw + 0.05) - nz * 0.05, 1.1, 1.7, dx, dz, M.LED, true);
    g.lay(L.wood).c(0xc9a36e).cbox(x - nx * 0.3, y + 0.42, z - nz * 0.3, Math.abs(dx) * 2.6 + Math.abs(nx) * 0.4, 0.07, Math.abs(dz) * 2.6 + Math.abs(nz) * 0.4);
    const px = x - dx * (hw + 0.9) + nx * 0.5, pz = z - dz * (hw + 0.9) + nz * 0.5;
    g.solid(0x3d4148).cyl(px, y, pz, 0.05, 2.9, 5);
    W.signQ(g, T.plain('sq', 'busstop', '버스', '#2f6fe8', '#ffffff'), px, y + 2.2, pz, 0.7, 0.7, nx, nz, M.SIGN, true);
    W.glow.push(x, y + 2.3, z, 1.8, 220, 235, 255, 0);
    C.pois.busStops.push({ x: x + nx * 0.6, z: z + nz * 0.6, nx, nz });
    C.addBox(x - (Math.abs(dx) * hw + 0.2) - nx * 0.6 - 0.1, z - (Math.abs(dz) * hw + 0.2) - nz * 0.6 - 0.1, x + (Math.abs(dx) * hw + 0.2) - nx * 0.6 + 0.1, z + (Math.abs(dz) * hw + 0.2) - nz * 0.6 + 0.1, y, y + 2.5, false);
  };
  // 지하철 출입구 (nx,nz = 계단이 내려가는 반대 방향 = 출입구 정면)
  W.subwayEntrance = function (g, x, y, z, nx, nz, st, exitNo, side, hwOpt) {
    const dx = nz, dz = -nx, len = 6.5, hw = hwOpt || 1.5, lc = D.lines[st.line].color;
    const P = (s, t) => [x + nx * s + dx * t, z + nz * s + dz * t];
    // 난간 벽 3면 + 계단 구덩이(어두운 바닥)
    const a = P(0, -hw), b = P(0, hw), c = P(-len, hw), d = P(-len, -hw);
    g.solid(0x8c9198);
    g.wall2(b[0], b[1], c[0], c[1], y, y + 1.05); g.wall2(c[0], c[1], d[0], d[1], y, y + 1.05); g.wall2(d[0], d[1], a[0], a[1], y, y + 1.05);
    g.solid(0x15171a).quad(a[0], y + 0.03, a[1], b[0], y + 0.03, b[1], c[0], y + 0.03, c[1], d[0], y + 0.03, d[1]);
    // 계단 단 (시각용)
    for (let k = 0; k < 6; k++) { const s0 = -0.3 - k * 0.5, p0 = P(s0, -hw + 0.1), p1 = P(s0, hw - 0.1), p2 = P(s0 - 0.5, hw - 0.1), p3 = P(s0 - 0.5, -hw + 0.1), v = 0x70757c - k * 0x0c0c0c; g.solid(Math.max(v, 0x1c1e22)).quad(p0[0], y + 0.05, p0[1], p1[0], y + 0.05, p1[1], p2[0], y + 0.05, p2[1], p3[0], y + 0.05, p3[1]); }
    // 캐노피
    const cs = [P(0.4, -hw - 0.3), P(0.4, hw + 0.3), P(-len - 0.2, hw + 0.3), P(-len - 0.2, -hw - 0.3)];
    g.solid(0x7fb6cf, 210).quad(cs[0][0], y + 2.75, cs[0][1], cs[1][0], y + 2.75, cs[1][1], cs[2][0], y + 2.95, cs[2][1], cs[3][0], y + 2.95, cs[3][1]);
    g.quad(cs[1][0], y + 2.74, cs[1][1], cs[0][0], y + 2.74, cs[0][1], cs[3][0], y + 2.94, cs[3][1], cs[2][0], y + 2.94, cs[2][1]);
    g.solid(0x4a4f57); for (const p of cs) g.cyl(p[0], y, p[1], 0.06, 2.85, 5);
    // 역명 간판 + 기둥 사인
    const sp = P(0.45, 0);
    W.signQ(g, T.stationSign(st), sp[0], y + 2.15, sp[1], Math.min(2.9, hw * 2 - 0.1), Math.min(0.62, hw * 0.42), nx, nz, M.SIGN, true);
    const pp = P(0.9, (hw + 0.35) * (side || 1));
    g.solid(SG.shade(lc, 0.9)).cbox(pp[0], y, pp[1], 0.42, 3.4, 0.42);
    const ic = T.subwayIcon(st.line);
    for (const n of [[1, 0], [-1, 0], [0, 1], [0, -1]]) W.signQ(g, ic, pp[0] + n[0] * 0.22, y + 2.45, pp[1] + n[1] * 0.22, 0.42, 0.42, n[0], n[1], M.SIGN, false);
    g.lay(0, M.SIGN).c(0xffd21f).cbox(pp[0], y + 3.4, pp[1], 0.5, 0.5, 0.5);
    W.glow.push(pp[0], y + 3.6, pp[1], 2.2, 255, 220, 120, 0); W.pool(g, x - nx * 2, y, z - nz * 2, 7, 0xbfe0ff, 110);
    C.addBox(Math.min(a[0], b[0], c[0], d[0]) - 0.1, Math.min(a[1], b[1], c[1], d[1]) - 0.1, Math.max(a[0], b[0], c[0], d[0]) + 0.1, Math.max(a[1], b[1], c[1], d[1]) + 0.1, y, y + 1.1, false);
    C.addCyl(pp[0], pp[1], 0.35, y, y + 3.5);
    const ep = P(1.3, 0);
    C.pois.stations.push({ x: ep[0], z: ep[1], st, nx, nz });
  };

  // ---------- 지면 ----------
  W.buildGround = function () {
    L = T.L;
    const B = C.BOUND, CH = W.CH;
    const fill = (z0, z1) => {
      for (let x = B.x0; x < B.x1; x += CH) for (let z = z0; z < z1; z += CH) {
        const x1 = Math.min(x + CH, B.x1), zz1 = Math.min(z + CH, z1);
        W.gb((x + x1) / 2, (z + zz1) / 2).lay(L.asphalt).c(0xffffff).top(x, z, x1, zz1, 0, 8);
      }
    };
    fill(B.z0, -240); fill(240, B.z1);
  };

  // ---------- 도로 표시 / 신호등 ----------
  C.sigHeads = [];
  W.buildRoads = function () {
    L = T.L;
    const NX = C.NX, NZ = C.NZ, CLS = C.CLS, hw2 = [0, 0], R = SG.rng(555);
    const art = (c, r) => [c / 4 + 0.006, 1 - (r + 1) / 4 + 0.006, (c + 1) / 4 - 0.006, 1 - r / 4 - 0.006];
    for (let a = 0; a < NX * NZ; a++) {
      if (!C.nodeOK[a]) continue;
      for (let d = 0; d < 4; d++) {
        const b = C.nbr[a * 4 + d]; if (b < 0) continue;
        const dv = C.DIRS[d], ax = C.nx(a), az = C.nz(a), bx = C.nx(b), bz = C.nz(b), len = Math.abs(bx - ax) + Math.abs(bz - az);
        const clsCh = C.edgeCls(a, d), cls = CLS[clsCh], F = W.frame(ax, az, dv[0], dv[1]);
        C.nodeHW(a, hw2); const sA = d % 2 === 0 ? hw2[0] : hw2[1], crossA = sA > 0;
        C.nodeHW(b, hw2); const sB = len - (d % 2 === 0 ? hw2[0] : hw2[1]), crossB = (d % 2 === 0 ? hw2[0] : hw2[1]) > 0;
        const sigA = C.signal[a], sigB = C.signal[b];
        const s0 = sA + (sigA ? 6.6 : crossA ? 0.6 : 0), s1 = sB - (sigB ? 6.6 : crossB ? 0.6 : 0);
        const mid = (ax + bx) / 2, midz = (az + bz) / 2, g = W.gb(mid, midz);
        const isBridge = (d % 2 === 1) && ((a / NX | 0) === 9 && d === 1 || (a / NX | 0) === 10 && d === 3);
        const isTunnel = (a % NX) === 10 && d % 2 === 1 && Math.min(az, bz) >= -960 && Math.max(az, bz) <= -400;
        let yFn = null, breaks = null;
        if (isBridge) { const br = D.bridges.find(q => q.col === (a % NX)); yFn = s => br.y(az + dv[1] * s); breaks = []; for (let k = 1; k < 20; k++) { const zz = -241 + 482 * k / 20; breaks.push(Math.abs(zz - az)); } breaks.sort((p, q) => p - q); }
        // --- 방향별 차로 표시 ---
        for (let k = 1; k < cls.lanes; k++) {
          const t = cls.med + k * cls.lw;
          if (clsCh === 'A' && k === cls.lanes - 1 && !isBridge && !isTunnel) W.line(g, F, s0, s1, t, 0.16, BLUE, false, yFn, breaks);
          else W.line(g, F, s0, s1, t, 0.14, WHITE, true, yFn, breaks);
        }
        if (cls.rank >= 3) W.line(g, F, s0, s1, cls.hw - 0.3, 0.14, WHITE, false, yFn, breaks);
        if (cls.med > 0.5) W.line(g, F, s0, s1, cls.med + 0.12, 0.14, YELLOW, false, yFn, breaks);
        // 정지선
        const rankCross = crossB ? CLS[C.edgeCls(b, (d + 1) % 4)].rank : 0;
        if (sigB || (crossB && cls.rank < rankCross)) {
          g.decal().lay(L.lines).c(WHITE, 240); W.LQ(g, F, s1 - 0.6, cls.med + 0.1, s1 - 0.1, cls.hw - 0.2, 0.03, 0.03, 0, 0.06, 1, 0.3); g.opaque();
        }
        // 화살표
        if (sigB && len > 90 && !isBridge) {
          g.decal().lay(L.roadart).c(WHITE, 225);
          for (let k = 0; k < cls.lanes; k++) {
            const t = cls.med + (k + 0.5) * cls.lw; let cell = art(0, 0);
            if (cls.lanes > 1 && k === 0) cell = art(3, 0); else if (cls.lanes > 1 && k === cls.lanes - 1) cell = art(0, 1); else if (cls.lanes === 1) cell = art(0, 0);
            W.LQ(g, F, s1 - 17, t - 0.85, s1 - 12, t + 0.85, 0.03, 0.03, cell[0], cell[1], cell[2], cell[3]);
            if (len > 130) W.LQ(g, F, s1 - 44, t - 0.85, s1 - 39, t + 0.85, 0.03, 0.03, cell[0], cell[1], cell[2], cell[3]);
          }
          g.opaque();
        }
        // 이면도로 속도 표시
        if (clsCh === 'C' && len > 100 && !isBridge) {
          g.decal().lay(L.roadart).c(WHITE, 225); const cc = art(1, 1), t = cls.lw / 2;
          W.LQ(g, F, s0 + 16, t - 1.15, s0 + 20.6, t + 1.15, 0.03, 0.03, cc[0], cc[1], cc[2], cc[3]);
          if (R() < 0.35) { const c2 = art(0, 2); W.LQ(g, F, len / 2 - 2.5, t - 1.2, len / 2 + 2.5, t + 1.2, 0.03, 0.03, c2[0], c2[1], c2[2], c2[3]); }
          g.opaque();
        }
        // --- 무방향 요소: d=0,1 에서만 ---
        if (d < 2) {
          if (cls.med < 0.5) {
            if (clsCh === 'B') { W.line(g, F, s0, s1, -0.14, 0.12, YELLOW, false, yFn, breaks); W.line(g, F, s0, s1, 0.14, 0.12, YELLOW, false, yFn, breaks); }
            else W.line(g, F, s0, s1, 0, 0.13, YELLOW, len < 120, yFn, breaks);
          } else {
            // 중앙분리대
            W.line(g, F, s0, s1, -(cls.med + 0.12), 0.14, YELLOW, false, yFn, breaks);
            const m0 = s0 + (crossA ? 16 : 0), m1 = s1 - (crossB ? 16 : 0), mw = cls.med - 0.25;
            if (m1 - m0 > 12 && !isBridge) medianStrip(g, F, m0, m1, mw, isTunnel, R);
          }
          // 횡단보도
          const zeb = (sc, sgn) => { g.decal().lay(L.zebra).c(WHITE, 235); W.LQ(g, F, sc - 2, -cls.hw + 0.35, sc + 2, cls.hw - 0.35, 0.03, 0.03, 0, 0, (2 * cls.hw - 0.7) / 1.1, 1); g.opaque(); };
          if (sigA && crossA) zeb(sA + 3.4); if (sigB && crossB) zeb(sB - 3.4);
        }
        // --- 신호등 (b 교차로로 진입하는 방향 d) ---
        if (sigB) signalPole(b, d, cls, clsCh);
        // 과속 단속 카메라
        if (cls.rank >= 3 && len > 250 && !isTunnel && ((a * 7 + d * 3) % 5 === 0)) speedCam(g, F, len * 0.5, cls, clsCh, yFn, a, d);
      }
    }
  };
  function medianStrip(g, F, m0, m1, mw, tunnel, R) {
    const ax = F.ox + F.dx * m0, az = F.oz + F.dz * m0, bx = F.ox + F.dx * m1, bz = F.oz + F.dz * m1;
    const x0 = Math.min(ax, bx) - Math.abs(F.rx) * mw, x1 = Math.max(ax, bx) + Math.abs(F.rx) * mw, z0 = Math.min(az, bz) - Math.abs(F.rz) * mw, z1 = Math.max(az, bz) + Math.abs(F.rz) * mw;
    if (tunnel) { g.solid(0xb9b6ae).box(x0, 0, z0, x1, 0.85, z1); C.addBox(x0, z0, x1, z1, 0, 0.9, false); return; }
    g.solid(0xa7a49c).box(x0, 0, z0, x1, 0.24, z1);
    g.lay(L.grass).c(0xd2dcc4).top(x0 + 0.18, z0 + 0.18, x1 - 0.18, z1 - 0.18, 0.25, 5);
    C.addBox(x0, z0, x1, z1, 0, 0.75, false);
    const len = m1 - m0;
    for (let s = 6; s < len - 4; s += 7.5) { const px = ax + F.dx * s, pz = az + F.dz * s; W.bush(g, px, 0.2, pz, mw * 0.85 + 0.25, R() < 0.3 ? 0x6fa04a : 0x4d7f3a); }
    for (let s = 20; s < len - 10; s += 44) {
      const px = ax + F.dx * s, pz = az + F.dz * s, h = 9.5;
      g.solid(0x464b52).cyl(px, 0.2, pz, 0.14, h, 6, 0.09, 0);
      for (const sg of [-1, 1]) {
        const hx = px + F.rx * 2.6 * sg, hz = pz + F.rz * 2.6 * sg;
        g.solid(0x464b52).beam(px, h, pz, hx, h + 0.35, hz, 0.11);
        g.lay(0, M.LAMP).c(0xffe2b4).bottom(hx - 0.3, hz - 0.3, hx + 0.3, hz + 0.3, h + 0.28);
        W.glow.push(hx, h + 0.2, hz, 2.6, 255, 226, 180, 0); W.pool(g, hx + F.rx * 2 * sg, 0, hz + F.rz * 2 * sg, 17, 0xffe2b4, 140);
      }
      C.addCyl(px, pz, 0.22, 0, 9);
    }
  }
  function signalPole(node, d, cls, clsCh) {
    const dv = C.DIRS[d], rx = -dv[1], rz = dv[0], nx = C.nx(node), nz = C.nz(node), hw2 = C.nodeHW(node, [0, 0]);
    const along = d % 2 === 0 ? hw2[0] : hw2[1];
    // 교차로 건너편 오른쪽 모서리
    const px = nx + dv[0] * (along + 1.3) + rx * (cls.hw + 1.1), pz = nz + dv[1] * (along + 1.3) + rz * (cls.hw + 1.1);
    const g = W.gb(px, pz), H = 6.4, y0 = C.CURB;
    g.solid(0x50555c).cyl(px, y0, pz, 0.16, H + 0.5, 6, 0.11, 0);
    const armLen = cls.hw + 1.1 - cls.med - 0.4;
    const ex = px - rx * armLen, ez = pz - rz * armLen;
    g.beam(px, y0 + H, pz, ex, y0 + H + 0.15, ez, 0.14);
    C.addCyl(px, pz, 0.24, y0, y0 + H);
    const heads = cls.lanes >= 3 ? 2 : 1;
    for (let h = 0; h < heads; h++) {
      const t = cls.med + cls.lw * (heads === 1 ? cls.lanes * 0.5 : (h === 0 ? 0.6 : cls.lanes - 0.9));
      const hx = nx + dv[0] * (along + 1.3) + rx * t, hz = nz + dv[1] * (along + 1.3) + rz * t, hy = y0 + H - 0.45;
      // 가로형 4구 신호등
      g.solid(0x1b1d21);
      const bw = 1.1;
      g.box(hx - Math.abs(rx) * bw - Math.abs(dv[0]) * 0.16, hy - 0.26, hz - Math.abs(rz) * bw - Math.abs(dv[1]) * 0.16, hx + Math.abs(rx) * bw + Math.abs(dv[0]) * 0.16, hy + 0.26, hz + Math.abs(rz) * bw + Math.abs(dv[1]) * 0.16, 63);
      g.solid(0x50555c).beam(hx, hy + 0.26, hz, hx, y0 + H + 0.1, hz, 0.07);
      C.sigHeads.push({ node, d, x: hx - dv[0] * 0.18, y: hy, z: hz - dv[1] * 0.18, rx, rz, fx: -dv[0], fz: -dv[1] });
    }
    // 도로명 표지 (교차하는 도로 이름)
    const cross = d % 2 === 0 ? D.colNames[node % C.NX] : D.rowNames[(node / C.NX) | 0];
    const sx = px - rx * 2.2, sz = pz - rz * 2.2;
    W.signQ(g, T.roadSign(cross), sx - dv[0] * 0.1, y0 + H + 0.3, sz - dv[1] * 0.1, 2.6, 0.66, -dv[0], -dv[1], M.PLAIN, true);
  }
  function speedCam(g, F, s, cls, clsCh, yFn, a, d) {
    const y = yFn ? yFn(s) : 0, px = F.ox + F.dx * s + F.rx * (cls.hw + 0.9), pz = F.oz + F.dz * s + F.rz * (cls.hw + 0.9);
    const y0 = y + (yFn ? 0.2 : C.CURB), H = 6.8;
    g = W.gb(px, pz);
    g.solid(0x8f959c).cyl(px, y0, pz, 0.17, H, 6, 0.12, 0);
    const ex = px - F.rx * (cls.hw - cls.med), ez = pz - F.rz * (cls.hw - cls.med);
    g.beam(px, y0 + H, pz, ex, y0 + H, ez, 0.16);
    C.addCyl(px, pz, 0.25, y0, y0 + H);
    for (let k = 0; k < cls.lanes; k += 2) {
      const t = cls.med + (k + 0.6) * cls.lw, cx = F.ox + F.dx * s + F.rx * t, cz = F.oz + F.dz * s + F.rz * t;
      g.solid(0xe8e8e4).cbox(cx, y0 + H - 0.6, cz, 0.55, 0.45, 0.55);
      g.solid(0x15171a).cbox(cx - F.dx * 0.25, y0 + H - 0.5, cz - F.dz * 0.25, 0.3, 0.26, 0.3);
    }
    const lim = cls.speed;
    W.signQ(g, T.limitSign(lim), px - F.rx * 1.6 - F.dx * 0.12, y0 + H - 1.5, pz - F.rz * 1.6 - F.dz * 0.12, 1.2, 1.2, -F.dx, -F.dz, M.PLAIN, false);
    W.signQ(g, T.plain('h', 'camwarn', '과속 단속중', '#ffd21f', '#1b1b1b'), px - F.rx * 3.9 - F.dx * 0.12, y0 + H - 1.2, pz - F.rz * 3.9 - F.dz * 0.12, 2.8, 0.7, -F.dx, -F.dz, M.PLAIN, false);
    C.pois.cameras.push({ x: F.ox + F.dx * s, z: F.oz + F.dz * s, dx: F.dx, dz: F.dz, rx: F.rx, rz: F.rz, t0: cls.med, t1: cls.hw, limit: lim, y: y0 + H - 0.5, cx: F.ox + F.dx * s + F.rx * (cls.med + cls.lw), cz: F.oz + F.dz * s + F.rz * (cls.med + cls.lw), cool: 0 });
  }
})();
