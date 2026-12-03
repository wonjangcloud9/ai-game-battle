/* 빨리빨리 서울 — build5: 이름 있는 구역 ② 가람숲 · 미르타워 · 한빛종합운동장 · 가온 엑스포 */
(function () {
  'use strict';
  const SG = window.SG, C = SG.city, D = SG.data, T = SG.tex, M = SG.MODE, W = SG.world, clamp = SG.clamp, lerp = SG.lerp, Z = W.z;
  const Y = C.CURB, PI = Math.PI, TAU = PI * 2;
  let L;

  // ================= 공용 =================
  // 닫힌 곡선을 따라 원통 충돌체를 촘촘히 세운다. P(i) → [x, z]
  function fence(P, n, r, y0, y1, skip) {
    for (let i = 0; i < n; i++) {
      const a = P(i), b = P(i + 1), len = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(len / (r * 1.5)));
      for (let k = 0; k < m; k++) { const x = a[0] + (b[0] - a[0]) * k / m, z = a[1] + (b[1] - a[1]) * k / m; if (skip && skip(x, z)) continue; C.addCyl(x, z, r, y0, y1); }
    }
  }
  // 월드 좌표 UV를 가진 타원 원판 (위를 봄)
  function discT(g, cx, y, cz, rx, rz, seg, s) {
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU, x0 = cx + Math.cos(a0) * rx, z0 = cz + Math.sin(a0) * rz, x1 = cx + Math.cos(a1) * rx, z1 = cz + Math.sin(a1) * rz;
      g.tri(cx, y, cz, x1, y, z1, x0, y, z0, cx / s, -cz / s, x1 / s, -z1 / s, x0 / s, -z0 / s);
    }
  }
  // 각진 탑 한 단: 외벽 텍스처 칸을 면마다 맞춘다. cap = 윗면
  function tier(g, cx, cz, y0, y1, r0, r1, seg, rot, bay, fh, cap) {
    const nu = bay ? Math.max(1, Math.round(2 * r0 * Math.sin(PI / seg) / bay)) / 4 : 1, nv = fh ? Math.max(1, Math.round((y1 - y0) / fh)) / 4 : 1;
    for (let i = 0; i < seg; i++) {
      const a0 = rot + i / seg * TAU, a1 = rot + (i + 1) / seg * TAU, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      g.quad(cx + c1 * r0, y0, cz + s1 * r0, cx + c0 * r0, y0, cz + s0 * r0, cx + c0 * r1, y1, cz + s0 * r1, cx + c1 * r1, y1, cz + s1 * r1, i * nu, 0, (i + 1) * nu, nv);
      if (cap) g.tri(cx, y1, cz, cx + c1 * r1, y1, cz + s1 * r1, cx + c0 * r1, y1, cz + s0 * r1);
    }
  }
  // 타원 연못: 돌 테두리 + 물 + 충돌체. gap(x, z)가 true인 곳은 충돌체를 비운다
  function lake(g, cx, cz, rx, rz, col, gap) {
    const n = 64, ur = PI * (rx + rz) / 4;
    g.lay(L.stonewall).c(0xdcd6c8);
    Z.band(g, cx, cz, [rx + 0.9, rz + 0.9, Y], [rx + 0.9, rz + 0.9, Y + 0.42], n, 0, TAU, true, ur, 0, 0.1);
    Z.band(g, cx, cz, [rx, rz, Y + 0.42], [rx + 0.9, rz + 0.9, Y + 0.42], n, 0, TAU, false, ur, 0, 0.22);
    Z.band(g, cx, cz, [rx, rz, Y + 0.2], [rx, rz, Y + 0.42], n, 0, TAU, false, ur, 0, 0.06);
    g.solid(col || 0x3f7f8f, 235); Z.ellDisc(g, cx, Y + 0.26, cz, rx, rz, n);
    fence(i => { const t = i / 96 * TAU; return [cx + Math.cos(t) * (rx + 0.35), cz + Math.sin(t) * (rz + 0.35)]; }, 96, 1.0, Y, Y + 1.2, gap);
  }
  // 화단 속 나무
  function planter(x, z, kind, R, sc) {
    const g = W.gb(x, z); g.solid(0xb9b6ae).cbox(x, Y, z, 1.8, 0.5, 1.8); C.addBox(x - 0.9, z - 0.9, x + 0.9, z + 0.9, Y, Y + 0.5, false);
    W.tree(g, x, Y + 0.45, z, kind, R, sc || 1, true);
  }
  // 세로 현수막 간판
  const vban = (key, s, bg, fg) => T.sign('v', key, (x, w, h) => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.fillRect(0, 0, w, 6); x.fillRect(0, h - 6, w, 6);
    const ch = Array.from(s), n = ch.length, ch_h = (h - 28) / n, px = Math.min(w * 0.74, ch_h * 0.9);
    for (let i = 0; i < n; i++) T.text(x, ch[i], w / 2, 14 + ch_h * (i + 0.5), w - 10, px, fg, 900);
  });
  const rgb = hex => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

  // ================= 가람숲 =================
  function deer(g, x, z, yaw, s, col) {
    g.at(x, Y + 0.5, z, yaw); g.solid(col || 0xb98a5a, 40);
    g.box(-0.24 * s, 0.78 * s, -0.7 * s, 0.24 * s, 1.24 * s, 0.62 * s, 63);
    for (const p of [[-0.17, -0.58], [0.17, -0.58], [-0.17, 0.5], [0.17, 0.5]]) g.box((p[0] - 0.06) * s, 0, (p[1] - 0.06) * s, (p[0] + 0.06) * s, 0.8 * s, (p[1] + 0.06) * s, 60);
    g.beam(0, 1.12 * s, 0.5 * s, 0, 1.72 * s, 0.84 * s, 0.24 * s);
    g.box(-0.13 * s, 1.62 * s, 0.7 * s, 0.13 * s, 1.9 * s, 1.18 * s, 63);
    g.solid(0x6a4a2e);
    for (const q of [-1, 1]) { g.beam(q * 0.08 * s, 1.88 * s, 0.8 * s, q * 0.36 * s, 2.42 * s, 0.66 * s, 0.05 * s); g.beam(q * 0.24 * s, 2.2 * s, 0.72 * s, q * 0.46 * s, 2.38 * s, 0.92 * s, 0.04 * s); }
    g.reset(); g.solid(0xcfc9bc).cbox(x, Y, z, 2.0, 0.5, 2.0); C.addBox(x - 1, z - 1, x + 1, z + 1, Y, Y + 2.4, false);
  }
  function playground(px, pz, R) {
    const g = W.gb(px, pz);
    g.decal().lay(L.white).c(0xd9a066, 255); Z.ellDisc(g, px, Y + 0.014, pz, 15, 13, 28);
    g.c(0xe8d9a8, 255); Z.ellDisc(g, px - 6, Y + 0.02, pz + 6, 4.4, 3.6, 16); g.opaque();
    // 미끄럼틀
    let x = px - 7, z = pz - 5;
    g.solid(0xe8432f); for (const q of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) g.cbox(x + q[0], Y, z + q[1], 0.14, 2.9, 0.14, 60);
    g.solid(0x2f6fe8).box(x - 0.7, Y + 1.7, z - 0.7, x + 0.7, Y + 1.82, z + 0.7, 63); g.solid(0xf2c12e).prism(x, Y + 2.9, z, 1.15, 0.8, 4, 0.05, PI / 4);
    g.solid(0xf2c12e, 120);
    g.quad(x + 0.7, Y + 1.8, z + 0.45, x + 4.2, Y + 0.25, z + 0.45, x + 4.2, Y + 0.25, z - 0.45, x + 0.7, Y + 1.8, z - 0.45);
    g.quad(x + 4.2, Y + 0.2, z + 0.45, x + 0.7, Y + 1.75, z + 0.45, x + 0.7, Y + 1.75, z - 0.45, x + 4.2, Y + 0.2, z - 0.45);
    g.solid(0xe8432f).beam(x + 0.7, Y + 2.0, z + 0.48, x + 4.2, Y + 0.45, z + 0.48, 0.08, 0.3).beam(x + 0.7, Y + 2.0, z - 0.48, x + 4.2, Y + 0.45, z - 0.48, 0.08, 0.3);
    C.addBox(x - 0.8, z - 0.8, x + 4.3, z + 0.8, Y, Y + 2.6, false);
    // 그네
    x = px + 5; z = pz - 6; g.solid(0x2fa86a);
    for (const s of [-1, 1]) { g.beam(x + s * 2.3, Y, z - 0.9, x + s * 2.3, Y + 2.6, z, 0.1).beam(x + s * 2.3, Y, z + 0.9, x + s * 2.3, Y + 2.6, z, 0.1); C.addCyl(x + s * 2.3, z, 0.3, Y, Y + 2.6); }
    g.beam(x - 2.3, Y + 2.6, z, x + 2.3, Y + 2.6, z, 0.12);
    for (const s of [-0.9, 0.9]) { g.solid(0x3a3d42).beam(x + s - 0.25, Y + 2.6, z, x + s - 0.25, Y + 0.6, z, 0.03).beam(x + s + 0.25, Y + 2.6, z, x + s + 0.25, Y + 0.6, z, 0.03); g.solid(0xe8432f).box(x + s - 0.3, Y + 0.55, z - 0.12, x + s + 0.3, Y + 0.61, z + 0.12, 63); }
    // 시소
    x = px + 6; z = pz + 5; g.solid(0x4a4f57).prism(x, Y, z, 0.35, 0.55, 4, 0.1, PI / 4); g.solid(0x2f6fe8).beam(x - 1.9, Y + 0.3, z, x + 1.9, Y + 0.85, z, 0.08, 0.3); C.addCyl(x, z, 0.4, Y, Y + 0.8);
    // 정글짐
    x = px - 1; z = pz + 7; g.solid(0xf08a2e);
    for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) g.beam(x - 1.3 + i * 1.3, Y, z - 1.3 + j * 1.3, x - 1.3 + i * 1.3, Y + 2.6, z - 1.3 + j * 1.3, 0.07);
    for (const yy of [1.3, 2.6]) for (let i = 0; i <= 2; i++) { g.beam(x - 1.3, Y + yy, z - 1.3 + i * 1.3, x + 1.3, Y + yy, z - 1.3 + i * 1.3, 0.07); g.beam(x - 1.3 + i * 1.3, Y + yy, z - 1.3, x - 1.3 + i * 1.3, Y + yy, z + 1.3, 0.07); }
    C.addBox(x - 1.35, z - 1.35, x + 1.35, z + 1.35, Y, Y + 2.6, false);
    W.bench(g, px - 11, Y, pz + 1, 1); W.bench(g, px + 11, Y, pz - 1, 1);
    W.lamp(g, px + 12.5, Y, pz + 7, -1, 0, 5.5, 1.2, true);
  }
  W.zoneGen.forest = function (b, R) {
    L = T.L; Z.setL();
    const I = W.slab(b, L.grass, 0xffffff, 6); W.perimeter(b, R, { trees: 'zelkova', pedW: 1.2 });
    const cx = (I.x0 + I.x1) / 2, cz = (I.z0 + I.z1) / 2, lx = cx - 18, lz = cz + 2, RX = 54, RZ = 35, pw = 2.2;
    const PX0 = lx - 67, PX1 = lx + 67, PZ0 = lz - 48, PZ1 = lz + 48, rects = [], circs = [];
    const path = (x0, z0, x1, z1) => {
      const g = W.gb((x0 + x1) / 2, (z0 + z1) / 2); g.decal().lay(L.pave).c(0xe9dfc8, 255).topUV(x0, z0, x1, z1, Y + 0.012, x0 / 4, z0 / 4, x1 / 4, z1 / 4); g.opaque();
      rects.push([x0 - 1.6, z0 - 1.6, x1 + 1.6, z1 + 1.6]);
    };
    // 호수 둘레길 + 네 방향 들머리
    path(PX0 - pw, PZ0 - pw, PX1 + pw, PZ0 + pw); path(PX0 - pw, PZ1 - pw, PX1 + pw, PZ1 + pw); path(PX0 - pw, PZ0 + pw, PX0 + pw, PZ1 - pw); path(PX1 - pw, PZ0 + pw, PX1 + pw, PZ1 - pw);
    path(lx - pw, PZ1 + pw, lx + pw, I.z1); path(lx - pw, I.z0, lx + pw, PZ0 - pw); path(I.x0, lz - pw, PX0 - pw, lz + pw); path(PX1 + pw, lz - pw, I.x1, lz + pw);
    rects.push([PX0, PZ0, PX1, PZ1]);
    // 호수
    {
      const g = W.gb(lx, lz);
      lake(g, lx, lz, RX, RZ, 0x3d7c8a, (x, z) => Math.abs(x - lx) < 2.7 && z > lz + 20);
      for (let k = 0; k < 30; k++) {
        const a = R() * TAU, r = Math.sqrt(R()) * 0.9, x = lx + Math.cos(a) * RX * r, z = lz + Math.sin(a) * RZ * r; if (Math.abs(x - lx) < 12 && z > lz - 2) continue;
        g.solid(0x4f9a52).prism(x, Y + 0.26, z, R.range(0.5, 0.95), 0.03, 7, 0.6); if (k % 4 === 0) { g.lay(0, M.FLAT).c(0xf6a8c8).blobS(x, Y + 0.5, z, 0.26, 1, 0.2, k); g.lay(0, 0); }
      }
      g.solid(0xe9f3f8, 230).prism(lx - 30, Y + 0.26, lz - 6, 0.3, 5.5, 6, 1.5); W.glow.push(lx - 30, Y + 4, lz - 6, 6, 190, 230, 255, 0);
      // 물 위 정자와 나무 다리
      const px = lx, pz = lz + 10, DH = Y + 0.5, zs = lz + RZ + 2.4;
      g.lay(L.wood).c(0x8a6a4a).cyl(px, Y + 0.2, pz, 9, 0.3, 16, 9, 0); g.c(0xb98a5a); discT(g, px, DH, pz, 9, 9, 16, 2);
      g.c(0xb98a5a).top(px - 1.6, pz + 8.6, px + 1.6, zs, DH, 2);
      g.c(0x8a6a4a).wall(px - 1.6, pz + 8.6, px - 1.6, zs, Y + 0.2, DH).wall(px + 1.6, zs, px + 1.6, pz + 8.6, Y + 0.2, DH).wall(px - 1.6, zs, px + 1.6, zs, Y, DH);
      g.solid(0x5a4632);
      for (const s of [-1, 1]) {
        for (let z = pz + 9.4; z <= zs - 0.3; z += 2.6) g.cbox(px + s * 1.5, DH, z, 0.12, 1.05, 0.12, 61);
        g.box(px + s * 1.5 - 0.05, DH + 0.95, pz + 8.7, px + s * 1.5 + 0.05, DH + 1.05, zs - 0.2).box(px + s * 1.5 - 0.04, DH + 0.5, pz + 8.7, px + s * 1.5 + 0.04, DH + 0.56, zs - 0.2);
        g.beam(px + s * 3.37, DH + 1.0, pz + 8.13, px + s * 1.5, DH + 1.0, pz + 8.7, 0.09);
        C.addBox(px + s * 1.6 - 0.12, pz + 8.2, px + s * 1.6 + 0.12, lz + RZ + 1.0, Y, Y + 1.9, false);
      }
      for (let k = 0; k < 16; k++) {
        const a0 = k / 16 * TAU, a1 = (k + 1) / 16 * TAU, ax = px + Math.cos(a0) * 8.8, az = pz + Math.sin(a0) * 8.8, bx = px + Math.cos(a1) * 8.8, bz = pz + Math.sin(a1) * 8.8;
        if (k !== 4) g.cbox(ax, DH, az, 0.12, 1.05, 0.12, 61); if (k === 3 || k === 4) continue;
        g.beam(ax, DH + 1.0, az, bx, DH + 1.0, bz, 0.09).beam(ax, DH + 0.53, az, bx, DH + 0.53, bz, 0.07);
      }
      fence(i => { const t = i / 40 * TAU; return [px + Math.cos(t) * 9.05, pz + Math.sin(t) * 9.05]; }, 40, 0.6, Y, Y + 1.9, (x, z) => Math.abs(x - px) < 1.9 && z > pz);
      C.decks.push({ x0: px - 9, x1: px + 9, z0: pz - 9, z1: pz + 9, y: (x, z) => (x - px) * (x - px) + (z - pz) * (z - pz) < 81 ? DH : -50 }, { x0: px - 1.6, x1: px + 1.6, z0: pz + 8, z1: zs, y: () => DH });
      W.pavilion(g, px, DH, pz, 3.4, R);
      W.glow.push(px, DH + 3.3, pz + 5.2, 3.5, 255, 200, 140, 0); W.glow.push(px, DH + 3.3, pz - 5.2, 3.5, 255, 200, 140, 0); W.pool(g, px, DH, pz, 11, 0xffd9a8, 150);
      C.pois.landmarks.push({ x: lx, z: PZ1 + 1, name: '가람숲 호수 정자' });
    }
    // 호숫가 벚나무, 긴 의자, 가로등
    for (let k = 0; k < 36; k++) {
      const t = (k + 0.5) / 36 * TAU, x = lx + Math.cos(t) * (RX + 6.5), z = lz + Math.sin(t) * (RZ + 6.5); if (Math.abs(x - lx) < 6 && z > lz) continue;
      W.tree(W.gb(x, z), x, Y, z, k % 5 === 2 ? 'maple' : 'cherry', R, 1.15);
    }
    for (const s of [-1, 1]) for (let x = lx - 54; x <= lx + 54; x += 18) { if (Math.abs(x - lx) < 5) continue; const z = lz + s * (48 - pw - 1.1); W.bench(W.gb(x, z), x, Y, z, 0); }
    for (const s of [-1, 1]) {
      for (let x = lx - 55; x <= lx + 55; x += 22) { const z = lz + s * (48 + pw + 0.6); W.lamp(W.gb(x, z), x + 9, Y, z, 0, -s, 5.5, 1.2, true); }
      for (let z = lz - 33; z <= lz + 33; z += 22) { const x = lx + s * (67 + pw + 0.6); W.lamp(W.gb(x, z), x, Y, z, -s, 0, 5.5, 1.2, true); }
    }
    for (const q of [[lx + pw + 0.6, (PZ1 + I.z1) / 2, -1, 0], [lx + pw + 0.6, (PZ0 + I.z0) / 2, -1, 0], [(I.x0 + PX0) / 2, lz + pw + 0.6, 0, -1], [(PX1 + I.x1) / 2 - 12, lz + pw + 0.6, 0, -1]]) W.lamp(W.gb(q[0], q[1]), q[0], Y, q[1], q[2], q[3], 5.5, 1.2, true);
    // 잔디 마당 (북동)
    {
      const mx = cx + 96, mz = cz - 67, g = W.gb(mx, mz); circs.push([mx, mz, 31]); path(mx - 1.6, mz + 29, mx + 1.6, lz - pw);
      const MAT = [0xe8432f, 0x2f6fe8, 0xf2c12e, 0xf6a8c8, 0x3fc7a8, 0xffffff];
      g.decal().lay(L.white);
      for (let k = 0; k < 9; k++) { const a = k * 0.7 + 0.3, r = 8 + (k % 3) * 6.5, x = mx + Math.cos(a) * r, z = mz + Math.sin(a) * r; g.c(MAT[k % MAT.length], 255).topUV(x - 1.3, z - 0.9, x + 1.3, z + 0.9, Y + 0.016, 0, 0, 1, 1); }
      g.opaque();
      for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.8; W.parasol(g, mx + Math.cos(a) * 15, Y, mz + Math.sin(a) * 15, W.PAL.parasol[k]); }
      for (let k = 0; k < 6; k++) { const a = k * 1.047 + 0.55; W.bench(g, mx + Math.cos(a) * 27.5, Y, mz + Math.sin(a) * 27.5, k % 2); }
      W.tree(g, mx - 3, Y, mz - 2, 'zelkova', R, 2.3);
      g.solid(0x5a4632).cyl(mx + 4.2, Y, mz + 27.5, 0.08, 2.4, 5, 0.08, 0); W.signQ(g, T.plain('h', 'gr_lawn', '잔디 마당', '#2f5a3a', '#f3ecd0'), mx + 4.2, Y + 1.5, mz + 27.5, 2.6, 0.65, 0, 1, M.PLAIN, true);
    }
    // 놀이터 (남동)
    { const px = cx + 96, pz = cz + 70; circs.push([px, pz, 17]); path(px - 1.6, lz + pw, px + 1.6, pz - 12); playground(px, pz, R); }
    // 사슴 동산 (북서)
    {
      const dx = cx - 108, dz = cz - 78, g = W.gb(dx, dz); circs.push([dx, dz, 14]); path(dx - 1.6, dz + 12, dx + 1.6, lz - pw);
      g.decal().lay(L.dirt).c(0xffffff, 255); Z.ellDisc(g, dx, Y + 0.014, dz, 12, 12, 24); g.opaque();
      deer(g, dx - 3, dz - 2, 0.6, 1.25); deer(g, dx + 3.2, dz - 4, -0.5, 1.0, 0xc9a27a); deer(g, dx + 1, dz + 3.5, 2.4, 0.8, 0xd2b08a); deer(g, dx - 5.5, dz + 4, 1.4, 0.7, 0xd2b08a);
      g.lay(L.rock).c(0xb9b3a6).blob(dx + 6.5, Y + 0.6, dz + 1.5, 1.6, 0.7, 0.4, 5); C.addCyl(dx + 6.5, dz + 1.5, 1.5, Y, Y + 1.4);
      g.solid(0x5a4632).cyl(dx + 3.4, Y, dz + 11, 0.08, 2.4, 5, 0.08, 0); W.signQ(g, T.plain('h', 'gr_deer', '사슴 동산', '#2f5a3a', '#f3ecd0'), dx + 3.4, Y + 1.5, dz + 11, 2.6, 0.65, 0, 1, M.PLAIN, true);
      W.bench(g, dx - 9, Y, dz - 6, 1); W.glow.push(dx, Y + 3, dz, 3, 255, 200, 140, 0);
    }
    // 숲속 쉼터 (남서)
    {
      const sx = cx - 108, sz = cz + 72, g = W.gb(sx, sz); circs.push([sx, sz, 11]); path(sx - 1.6, lz + pw, sx + 1.6, sz - 4.6);
      g.lay(L.wood).c(0xb98a5a).top(sx - 6, sz - 4.5, sx + 6, sz + 4.5, Y + 0.3, 2); g.c(0x8a6a4a).box(sx - 6, Y, sz - 4.5, sx + 6, Y + 0.3, sz + 4.5, 60);
      C.decks.push({ x0: sx - 6, x1: sx + 6, z0: sz - 4.5, z1: sz + 4.5, y: () => Y + 0.3 });
      W.bench(g, sx - 3.5, Y + 0.3, sz + 3, 0); W.bench(g, sx + 3.5, Y + 0.3, sz + 3, 0); W.bench(g, sx - 5, Y + 0.3, sz - 1, 1);
      g.solid(0x5a4632); for (const q of [[-5.6, -4.1], [5.6, -4.1], [-5.6, 4.1], [5.6, 4.1]]) { g.cbox(sx + q[0], Y + 0.3, sz + q[1], 0.2, 2.7, 0.2, 60); C.addCyl(sx + q[0], sz + q[1], 0.2, Y, Y + 3); }
      g.lay(L.wood).c(0xa87a4c).box(sx - 6.3, Y + 3.0, sz - 4.8, sx + 6.3, Y + 3.18, sz + 4.8, 63);
      W.glow.push(sx, Y + 2.7, sz + 5, 3, 255, 200, 140, 0); W.pool(g, sx, Y + 0.3, sz, 9, 0xffd9a8, 150);
    }
    // 남쪽 들머리 문
    {
      const g = W.gb(lx, I.z1); rects.push([lx - 12, I.z1 - 14, lx + 12, I.z1]);
      for (const s of [-1, 1]) { g.lay(L.wood).c(0x7a5a3a).cbox(lx + s * 6, Y, I.z1 - 1, 0.55, 5.6, 0.55); C.addCyl(lx + s * 6, I.z1 - 1, 0.4, Y, Y + 5.6); W.glow.push(lx + s * 6, Y + 4.2, I.z1 - 0.4, 3, 255, 200, 140, 0); }
      g.lay(L.wood).c(0x8a6a4a).box(lx - 7, Y + 5.6, I.z1 - 1.4, lx + 7, Y + 6.1, I.z1 - 0.6, 63);
      W.signQ(g, T.plain('big', 'garam', '가람숲', '#2f5a3a', '#f3ecd0', 'GARAM FOREST · 도심 속 쉼터'), lx, Y + 3.3, I.z1 - 1, 9, 2.25, 0, 1, M.SIGN, true);
      W.pool(g, lx, Y, I.z1 - 4, 9, 0xffd9a8, 150);
    }
    // 나무와 덤불
    const blocked = (x, z, m) => { for (const r of rects) if (x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m) return true; for (const c of circs) if (Math.hypot(x - c[0], z - c[1]) < c[2] + m) return true; return false; };
    for (let k = 0; k < 1750; k++) {
      const tx = R.range(I.x0 + 2.5, I.x1 - 2.5), tz = R.range(I.z0 + 2.5, I.z1 - 2.5); if (blocked(tx, tz, 1.2)) continue;
      const q = R(); W.tree(W.gb(tx, tz), tx, Y, tz, q < 0.5 ? 'forest' : q < 0.65 ? 'pine' : q < 0.78 ? 'zelkova' : q < 0.88 ? 'maple' : q < 0.95 ? 'cherry' : 'ginkgo', R, R.range(1.0, 1.6));
    }
    for (let k = 0; k < 280; k++) { const tx = R.range(I.x0 + 2, I.x1 - 2), tz = R.range(I.z0 + 2, I.z1 - 2); if (blocked(tx, tz, 0.3)) continue; W.bush(W.gb(tx, tz), tx, Y, tz, R.range(0.7, 1.3), R.pick([0x4d7f3a, 0x3f7038, 0x5a8a40, 0x6a9a3c])); }
    C.pedLoops.push({ x0: PX0, z0: PZ0, x1: PX1, z1: PZ1, w: 1.5 });
    C.pois.landmarks.push({ x: lx, z: I.z1 + 2, name: '가람숲', big: true });
  };

  // ================= 미르타워 =================
  function mirStatue(g, x, z) {
    g.solid(0xcfc9bc).prism(x, Y, z, 5.2, 0.6, 12, 5.2); g.solid(0x2a2d33, 120).prism(x, Y + 0.6, z, 3.8, 0.5, 12, 3.4);
    const N = 26;
    for (let k = 0; k < N; k++) { const a = k * 0.62, rr = 2.9 - k * 0.085, r = 0.95 - k * 0.02; g.solid(k % 2 ? 0xe2b33c : 0xd09a2a, 170); W.sphere(g, x + Math.cos(a) * rr, Y + 1.7 + k * 0.55, z + Math.sin(a) * rr, r, 8, 5); }
    const a = N * 0.62, hx = x + Math.cos(a) * 0.7, hz = z + Math.sin(a) * 0.7, hy = Y + 1.7 + N * 0.55 + 0.5;
    g.solid(0xe8bf4a, 170); W.sphere(g, hx, hy, hz, 1.3, 10, 6);
    g.solid(0xf4f0e6); for (const q of [-1, 1]) g.cyl(hx + q * 0.65, hy + 0.8, hz, 0.17, 1.6, 5, 0.02, 0);
    g.lay(0, M.NIGHT, 200).c(0x9fefff); W.sphere(g, hx, hy + 0.1, hz - 2.1, 0.55, 8, 5); g.lay(0, 0);
    W.glow.push(hx, hy + 0.1, hz - 2.8, 5, 150, 235, 255, 0); W.glow.push(x, Y + 3, z - 5.6, 4, 255, 220, 150, 0); W.glow.push(x, Y + 3, z + 5.6, 4, 255, 220, 150, 0);
    C.addCyl(x, z, 5.2, Y, Y + 4);
  }
  W.zoneGen.mir = function (b, R) {
    L = T.L; Z.setL();
    const I = W.slab(b, L.plaza, 0xffffff, 4); W.perimeter(b, R, { trees: 'ginkgo', pedW: 2 });
    const cx = (I.x0 + I.x1) / 2, cz = (I.z0 + I.z1) / 2, px0 = cx - 56, px1 = cx + 56, pz0 = cz - 44, pz1 = cz + 44, PH = 15.6;
    // --- 미르몰 (저층부) ---
    {
      const g = W.gb(cx, cz); g.seed(31);
      for (let k = 0; k < 4; k++) { const s = W.sideSeg(px0, pz0, px1, pz1, k), n = Math.max(1, Math.round(s[6] / 4.2)); g.lay(L.f_shop, M.SHOP).c(0xffffff).wall(s[0], s[1], s[2], s[3], Y, Y + 4.8, 0, n / 4, 0.754, 0.996); }
      g.lay(L.f_glassC, M.FACADE).c(0xeaf4ff).wallsRect(px0, pz0, px1, pz1, Y + 4.8, Y + PH, 2.8, 5.4);
      g.lay(L.plaza).c(0xffffff).top(px0, pz0, px1, pz1, Y + PH, 4); g.solid(0x8a8d90); W.parapet(g, px0, pz0, px1, pz1, Y + PH, 1.2, 0.35);
      C.addBox(px0, pz0, px1, pz1, Y, Y + PH); C.addBox(cx - 24, cz - 24, cx + 24, cz + 24, Y + PH, Y + 392);
      const ms = T.plain('big', 'mirmall', '미르몰', '#0d1422', '#8fe9ff', 'MIR MALL · 쇼핑 · 전망대 · 스카이라운지');
      for (const s of [-1, 1]) {
        const fz = s < 0 ? pz0 : pz1;
        W.signQ(g, ms, cx, Y + 9.6, fz + s * 0.2, 20, 5, 0, s, M.SIGN);
        for (const q of [-1, 1]) W.signQ(g, R.pick(T.pool.led), cx + q * 36, Y + 5.6, fz + s * 0.2, 17, 8.5, 0, s, M.LED);
        g.solid(0xf2f4f6, 90).box(cx - 13, Y + 4.9, Math.min(fz, fz + s * 7), cx + 13, Y + 5.4, Math.max(fz, fz + s * 7), 63);
        for (const q of [-1, 1]) { g.solid(0xdfe3e6).cyl(cx + q * 12, Y, fz + s * 6.3, 0.35, 4.9, 8, 0.35, 0); C.addCyl(cx + q * 12, fz + s * 6.3, 0.4, Y, Y + 4.9); }
        W.glow.push(cx, Y + 4.4, fz + s * 4, 4, 235, 240, 255, 0); W.pool(g, cx, Y, fz + s * 8, 16, 0xdde8ff, 170);
        C.pois.doors.push({ x: cx + 5, z: fz + s * 8.5, nx: 0, nz: s, kind: 'comm' });
      }
      for (let k = 0; k < 16; k++) { const a = k / 16 * TAU + 0.2, r = 46; const tx = clamp(cx + Math.cos(a) * r * 1.2, px0 + 3, px1 - 3), tz = clamp(cz + Math.sin(a) * r, pz0 + 3, pz1 - 3); W.tree(g, tx, Y + PH, tz, k % 3 ? 'pine' : 'maple', R, 0.9, true); }
    }
    // --- 미르타워: 아홉 단으로 비틀려 올라가는 팔각 탑 ---
    {
      const g = W.gb(cx, cz), y0 = Y + PH;
      const HT = [0, 56, 108, 156, 200, 240, 276, 308, 336, 360], RR = [34, 30.6, 27.5, 24.8, 22.3, 20.1, 18.1, 16.3, 14.6];
      const LED = [0x5fe3ff, 0x66d4ff, 0x74c2ff, 0x86aeff, 0x9a9aff, 0xb089ff, 0xc97dff, 0xe274ee, 0xff6fd8];
      for (let k = 0; k < 9; k++) {
        const ya = y0 + HT[k], yb = y0 + HT[k + 1], r0 = RR[k], r1 = r0 * 0.955, rot = PI / 8 + k * PI / 16, rb = lerp(r0, r1, 1 - 3.2 / (yb - ya)), lc = rgb(LED[k]);
        g.seed(40 + k * 7).lay(k % 2 ? L.f_glassB : L.f_glassA, M.FACADE).c(k % 2 ? 0xe6f2ff : 0xffffff);
        tier(g, cx, cz, ya, yb - 3.2, r0, rb, 8, rot, 3.2, 4);
        g.solid(0x2c343e, 90); tier(g, cx, cz, yb - 3.2, yb, rb, r1, 8, rot, 0, 0, true);
        g.lay(0, M.NIGHT).c(LED[k]); tier(g, cx, cz, yb - 2.3, yb - 1.1, rb + 0.14, r1 + 0.16, 8, rot);
        for (let q = 0; q < 8; q++) {
          const a = rot + q * PI / 4, ca = Math.cos(a), sa = Math.sin(a);
          g.beam(cx + ca * (r0 + 0.15), ya, cz + sa * (r0 + 0.15), cx + ca * (rb + 0.15), yb - 3.2, cz + sa * (rb + 0.15), 0.5);
          if (q % 2 === k % 2) W.glow.push(cx + ca * (r1 + 1.2), yb - 1.7, cz + sa * (r1 + 1.2), 9, lc[0], lc[1], lc[2], 0);
        }
        g.lay(0, 0);
      }
      const yc = y0 + 360, rc = RR[8] * 0.955;
      g.seed(9).lay(L.f_glassB, M.FACADE).c(0xffffff); tier(g, cx, cz, yc, yc + 20, rc * 0.86, rc * 0.5, 8, PI / 8 + 9 * PI / 16, 3, 4, true);
      g.lay(0, M.NIGHT).c(0xfff0c8); tier(g, cx, cz, yc + 20, yc + 22, rc * 0.5 + 0.2, rc * 0.42, 8, 0, 0, 0, true);
      g.solid(0xd9dde0, 120).cyl(cx, yc + 22, cz, 1.7, 40, 8, 0.12, 0);
      W.glow.push(cx, yc + 63, cz, 7, 255, 50, 40, 1); W.glow.push(cx, yc + 42, cz + 1.2, 5, 255, 50, 40, 1);
      for (let q = 0; q < 4; q++) W.glow.push(cx + Math.cos(q * PI / 2 + 0.4) * (rc * 0.5 + 1.6), yc + 21, cz + Math.sin(q * PI / 2 + 0.4) * (rc * 0.5 + 1.6), 16, 255, 236, 190, 0);
      W.mir = { x: cx, z: cz, y0, HT, RR };
      W.dyn.push(function (t, env) {   // 밤에 탑을 타고 오르는 빛
        const m = W.mir; if (!m || env.night < 0.3) return;
        for (let q = 0; q < 2; q++) { const u = (t * 0.11 + q * 0.5) % 1, h = u * 360; let k = 0; while (k < 8 && h > m.HT[k + 1]) k++; const r = m.RR[k] + 1.4, a = t * 0.35 + q * PI; SG.gfx.glow(m.x + Math.cos(a) * r, m.y0 + h, m.z + Math.sin(a) * r, 20, 255, 255, 255, 2); }
      });
    }
    // --- 북쪽 앞마당: 미르대교에서 곧장 이어지는 길 ---
    {
      const zF = I.z0, sy = pz0 - 40, g = W.gb(cx, sy);
      g.decal().lay(L.pave).c(0xdcd6c8, 255).topUV(cx - 6, zF, cx + 6, pz0 - 7, Y + 0.012, (cx - 6) / 4, zF / 4, (cx + 6) / 4, pz0 / 4);
      g.lay(L.white).c(0x39424d, 210); Z.band(g, cx, sy, [12.4, 12.4, Y + 0.02], [13.2, 13.2, Y + 0.02], 40, 0, TAU, false); g.opaque();
      mirStatue(g, cx, sy);
      W.signQ(g, T.plain('h', 'mir_statue', '하늘로 오르는 미르', '#2a2d33', '#e8bf4a'), cx, Y + 0.72, sy + 3.62, 3.4, 0.36, 0, 1, M.PLAIN);
      for (let z = zF + 10; z < pz0 - 14; z += 10) for (const q of [-1, 1]) for (const o of [18, 28]) { if (Math.abs(z - sy) < 16 && o === 18) continue; planter(cx + q * o, z, o === 18 ? 'zelkova' : 'cherry', R); }
      for (let k = 0; k < 6; k++) { const a = k * PI / 3 + PI / 6; W.bench(g, cx + Math.cos(a) * 16, Y, sy + Math.sin(a) * 16, Math.abs(Math.cos(a)) > 0.5 ? 1 : 0); }
      for (const q of [-1, 1]) { W.lamp(g, cx + q * 40, Y, zF + 22, -q, 0, 9, 2.2); W.lamp(g, cx + q * 40, Y, zF + 54, -q, 0, 9, 2.2); }
      const FC = [0x2f6fe8, 0xffffff, 0xe8432f, 0xf2c12e];
      for (let k = 0; k < 4; k++) for (const q of [-1, 1]) Z.flag(g, cx + q * (44 + k * 7), zF + 4, 12, FC[k], 0);
      W.signQ(g, T.plain('big', 'mirtower', '미르타워', '#0d1422', '#ffffff', 'MIR TOWER · 서울에서 가장 높은 곳'), cx - 46, Y + 1.2, zF + 9, 12, 3, 0, -1, M.SIGN, true);
      g.solid(0x2a2d33).cbox(cx - 46, Y, zF + 9, 12.6, 1.2, 0.5).cbox(cx - 46, Y + 4.2, zF + 9, 12.6, 0.25, 0.5); C.addBox(cx - 52.3, zF + 8.7, cx - 39.7, zF + 9.3, Y, Y + 4.4, false);
      C.pedLoops.push({ x0: cx - 34, z0: zF + 6, x1: cx + 34, z1: pz0 - 9, w: 2 });
      C.pois.landmarks.push({ x: cx, z: zF - 2, name: '미르타워', big: true });
    }
    // --- 남쪽 미르호수 ---
    {
      const kx = cx, kz = pz1 + 46, RX = 72, RZ = 25, g = W.gb(kx, kz);
      lake(g, kx, kz, RX, RZ, 0x3a7890);
      for (let k = 0; k < 5; k++) { const fx = kx + (k - 2) * 24; g.solid(0xe9f3f8, 230).prism(fx, Y + 0.26, kz, 0.3, 4.2 + (k % 2) * 1.8, 6, 1.2); W.glow.push(fx, Y + 3.2, kz, 5, 190, 230, 255, 0); }
      for (let k = 0; k < 44; k++) {
        const t = k / 44 * TAU, ct = Math.cos(t), st = Math.sin(t), x = kx + ct * (RX + 6), z = kz + st * (RZ + 6);
        if (k % 4 === 2) W.lamp(g, x, Y, z, -ct, -st, 5.5, 1.2, true); else if (k % 2 === 0) W.tree(g, x, Y, z, 'cherry', R, 1.1);
        else if (k % 4 === 1) W.bench(g, kx + ct * (RX + 3.4), Y, kz + st * (RZ + 3.4), Math.abs(ct) > 0.7 ? 1 : 0);
      }
      C.pedLoops.push({ x0: kx - RX - 9, z0: kz - RZ - 9, x1: kx + RX + 9, z1: kz + RZ + 9, w: 1.4 });
      C.pois.landmarks.push({ x: kx, z: I.z1 + 2.5, name: '미르호수' });
    }
    // --- 서쪽 주차장 ---
    {
      const x0 = I.x0 + 6, x1 = px0 - 14, g = W.gb((x0 + x1) / 2, cz), types = ['sports', 'suv', 'sedan', 'sedan', 'compact', 'suv', 'sports', 'sedan'];
      g.decal().lay(L.asphalt).c(0xd4d4d4, 255).topUV(x0, cz - 26, x1, cz - 19, Y + 0.012, x0 / 8, (cz - 26) / 8, x1 / 8, (cz - 19) / 8).topUV(x0, cz + 4, x1, cz + 11, Y + 0.012, x0 / 8, (cz + 4) / 8, x1 / 8, (cz + 11) / 8); g.opaque();
      Z.parkRow(g, x0, x1, cz - 26, R, -1, types, 0.36); Z.parkRow(g, x0, x1, cz - 19, R, 1, types, 0.36); Z.parkRow(g, x0, x1, cz + 4, R, -1, types, 0.32); Z.parkRow(g, x0, x1, cz + 11, R, 1, types, 0.32);
      g.solid(0x3f7038).box(x0, Y, cz - 9, x1, Y + 1.0, cz - 6); C.addBox(x0, cz - 9, x1, cz - 6, Y, Y + 1.0, false);
      for (let x = x0 + 6; x < x1 - 3; x += 12) W.tree(g, x, Y + 0.8, cz - 7.5, 'zelkova', R, 0.9, true);
      g.solid(0x4a4f57).cyl(x1 + 2, Y, cz - 22.5, 0.07, 3.4, 5, 0.07, 0); W.signQ(g, T.plain('sq', 'p_mir', 'P', '#1c4fa3', '#ffffff', '미르몰 주차장'), x1 + 2, Y + 2.4, cz - 22.5, 1, 1, 1, 0, M.SIGN, true); C.addCyl(x1 + 2, cz - 22.5, 0.15, Y, Y + 3.4);
      for (const z of [cz - 22.5, cz + 7.5]) { W.lamp(g, x0 - 1.5, Y, z, 1, 0, 8, 1.8); W.lamp(g, x1 + 4.5, Y, z + 3, -1, 0, 8, 1.8); }
      for (let k = 0; k < 14; k++) { const tx = R.range(x0, x1), tz = k < 7 ? R.range(I.z0 + 8, cz - 40) : R.range(cz + 24, cz + 44); planter(tx, tz, R.pick(['zelkova', 'ginkgo', 'maple']), R); }
    }
    // --- 동쪽: 미르 스위트 (호텔동) ---
    {
      const x0 = cx + 84, x1 = cx + 124, z0 = cz - 34, z1 = cz + 4, g = W.gb((x0 + x1) / 2, (z0 + z1) / 2), H1 = 96, H2 = 136;
      g.seed(77).lay(L.f_shop, M.SHOP).c(0xffffff);
      for (let k = 0; k < 4; k++) { const s = W.sideSeg(x0, z0, x1, z1, k), n = Math.max(1, Math.round(s[6] / 4.2)); g.wall(s[0], s[1], s[2], s[3], Y, Y + 4.8, 0, n / 4, 0.754, 0.996); }
      g.lay(L.f_glassB, M.FACADE).c(0xfff2e0).wallsRect(x0, z0, x1, z1, Y + 4.8, Y + H1, 2.6, 4);
      g.lay(L.roofgrey).c(0xffffff).top(x0, z0, x1, z1, Y + H1, 6);
      g.lay(L.f_glassB, M.FACADE).c(0xfff2e0).wallsRect(x0 + 5, z0 + 5, x1 - 5, z1 - 5, Y + H1, Y + H2, 2.6, 4);
      g.lay(L.roofgrey).c(0xffffff).top(x0 + 5, z0 + 5, x1 - 5, z1 - 5, Y + H2, 6); g.solid(0x8a8d90); W.parapet(g, x0 + 5, z0 + 5, x1 - 5, z1 - 5, Y + H2, 1.5, 0.3);
      g.lay(0, M.NIGHT).c(0xffd9a0).box(x0 + 4.8, Y + H2 - 0.6, z0 + 4.8, x1 - 4.8, Y + H2 + 0.1, z1 - 4.8, 60); g.lay(0, 0);
      const hs = T.plain('h', 'mirsuite', '미르 스위트', '#141414', '#ffcf5a');
      W.signQ(g, hs, (x0 + x1) / 2, Y + H1 - 6, z0 - 0.2, 16, 4, 0, -1, M.SIGN); W.signQ(g, hs, x0 - 0.2, Y + H1 - 6, (z0 + z1) / 2, 16, 4, -1, 0, M.SIGN);
      W.glow.push(x0 + 5.5, Y + H2 + 2.2, z0 + 5.5, 3.6, 255, 50, 40, 1); W.glow.push(x1 - 5.5, Y + H2 + 2.2, z1 - 5.5, 3.6, 255, 50, 40, 1);
      C.addBox(x0, z0, x1, z1, Y, Y + H2);
      g.solid(0xf2f4f6, 90).box(x0 - 6, Y + 4.4, (z0 + z1) / 2 - 7, x0, Y + 4.8, (z0 + z1) / 2 + 7, 63);
      for (const q of [-6, 6]) { g.solid(0xdfe3e6).cyl(x0 - 5.4, Y, (z0 + z1) / 2 + q, 0.3, 4.4, 8, 0.3, 0); C.addCyl(x0 - 5.4, (z0 + z1) / 2 + q, 0.35, Y, Y + 4.4); }
      W.glow.push(x0 - 3, Y + 4, (z0 + z1) / 2, 3.5, 255, 226, 180, 0); W.pool(g, x0 - 5, Y, (z0 + z1) / 2, 11, 0xffe2b8, 160);
      C.pois.doors.push({ x: x0 - 7.2, z: (z0 + z1) / 2, nx: -1, nz: 0, kind: 'office' });
      // 잔디와 나무
      const gx0 = cx + 70, gx1 = I.x1 - 6, gz0 = cz + 14, gz1 = cz + 42;
      g.decal().lay(L.grass).c(0xffffff, 255).topUV(gx0, gz0, gx1, gz1, Y + 0.012, gx0 / 6, gz0 / 6, gx1 / 6, gz1 / 6); g.opaque();
      for (let k = 0; k < 16; k++) { const tx = R.range(gx0 + 2, gx1 - 2), tz = R.range(gz0 + 2, gz1 - 2); W.tree(W.gb(tx, tz), tx, Y, tz, R.pick(['zelkova', 'cherry', 'maple', 'pine']), R, R.range(0.9, 1.25)); }
      for (let k = 0; k < 8; k++) planter(k < 4 ? cx + 76 : I.x1 - 8, I.z0 + 12 + (k % 4) * 11, 'ginkgo', R);
    }
  };

  // ================= 한빛종합운동장 =================
  W.zoneGen.stadium = function (b, R) {
    L = T.L; Z.setL();
    const I = W.slab(b, L.plaza, 0xd2cdc2, 4); W.perimeter(b, R, { trees: 'zelkova', pedW: 2 });
    const sx = (I.x0 + I.x1) / 2, sz = (I.z0 + I.z1) / 2 + 8, N = 96, EX = 0.77, GW = 4.3, TH = 5.5, g = W.gb(sx, sz);
    const RA = [[67, 47], [85, 65], [103, 83], [105, 85]];   // 관중석 앞 / 중간 / 뒤 / 외벽
    const isGate = i => (((i % N) + N) % N) % (N / 4) === 0;
    // 둘레 위의 점 (구간 경계 i). 문 양옆 경계는 축과 나란히 맞춘다
    const P = (a, bb, i, raw) => {
      const k = ((i % N) + N) % N, t = (k - 0.5) / N * TAU, c = Math.cos(t), s = Math.sin(t);
      let x = a * Math.sign(c) * Math.pow(Math.abs(c), EX), z = bb * Math.sign(s) * Math.pow(Math.abs(s), EX);
      if (!raw) { const m = k % (N / 4); if (m === 0 || m === 1) { if (((k / (N / 4)) | 0) % 2 === 0) z = Math.sign(z) * GW; else x = Math.sign(x) * GW; } }
      return [sx + x, sz + z];
    };
    const S = [0]; for (let i = 0; i < N; i++) { const a = P(105, 85, i), c = P(105, 85, i + 1); S.push(S[i] + Math.hypot(c[0] - a[0], c[1] - a[1])); }
    const pt = (r, i, y) => { const p = P(RA[r][0], RA[r][1], i); return [p[0], y, p[1]]; };
    const mix = (r0, r1, f, i, y) => { const p = P(RA[r0][0], RA[r0][1], i), q = P(RA[r1][0], RA[r1][1], i); return [p[0] + (q[0] - p[0]) * f, y, p[1] + (q[1] - p[1]) * f]; };
    const Q = (a, bq, c, d, flip, u0, v0, u1, v1) => {
      if (!flip) g.quad(a[0], a[1], a[2], bq[0], bq[1], bq[2], c[0], c[1], c[2], d[0], d[1], d[2], u0, v0, u1, v1);
      else g.quad(bq[0], bq[1], bq[2], a[0], a[1], a[2], d[0], d[1], d[2], c[0], c[1], c[2], u1, v0, u0, v1);
    };
    const Q2 = (a, bq, c, d) => { Q(a, bq, c, d, false); Q(a, bq, c, d, true); };
    const SEAT = [0xd8362c, 0xd8362c, 0xf2f2ee, 0x2f63c9, 0x2f63c9, 0xf2f2ee, 0xf2c12e, 0xf2f2ee], RIB = [0xff5a4a, 0xffe24f, 0x4aa8ff, 0x5fe38a], FG = (TH - 2.4) / 9.6;
    for (let i = 0; i < N; i++) {
      const gt = isGate(i), j = i + 1, c1 = SEAT[(i >> 2) % SEAT.length], c2 = SEAT[((i >> 2) + 3) % SEAT.length];
      if (!gt) { g.solid(0xe9e6de); Q(pt(0, i, Y), pt(0, j, Y), pt(0, j, Y + 2.4), pt(0, i, Y + 2.4)); }
      for (let k = 0; k < 5; k++) {   // 아래층 좌석
        const f0 = gt ? Math.max(k / 5, FG) : k / 5, f1 = (k + 1) / 5; if (f0 >= f1 - 1e-4) continue;
        g.solid(SG.shade(c1, k % 2 ? 0.86 : 1));
        Q(mix(0, 1, f0, i, Y + 2.4 + 9.6 * f0), mix(0, 1, f0, j, Y + 2.4 + 9.6 * f0), mix(0, 1, f1, j, Y + 2.4 + 9.6 * f1), mix(0, 1, f1, i, Y + 2.4 + 9.6 * f1));
      }
      g.solid(0xdcd8ce); Q(pt(1, i, Y + 12), pt(1, j, Y + 12), pt(1, j, Y + 15), pt(1, i, Y + 15));
      g.lay(0, M.LED).c(RIB[(i >> 3) % 4]); Q(mix(0, 1, 0.985, i, Y + 12.9), mix(0, 1, 0.985, j, Y + 12.9), mix(0, 1, 0.985, j, Y + 14.1), mix(0, 1, 0.985, i, Y + 14.1));
      for (let k = 0; k < 6; k++) {   // 위층 좌석
        const f0 = k / 6, f1 = (k + 1) / 6; g.solid(SG.shade(c2, k % 2 ? 0.86 : 1));
        Q(mix(1, 2, f0, i, Y + 15 + 15 * f0), mix(1, 2, f0, j, Y + 15 + 15 * f0), mix(1, 2, f1, j, Y + 15 + 15 * f1), mix(1, 2, f1, i, Y + 15 + 15 * f1));
      }
      g.solid(0xcfccc4); Q(pt(2, i, Y + 30), pt(2, j, Y + 30), pt(3, j, Y + 30), pt(3, i, Y + 30));
      // 외벽
      const ya = gt ? Y + TH : Y;
      g.seed(5).lay(L.f_concrete, M.FACADE).c(0xf2efe8); Q(pt(3, i, ya), pt(3, j, ya), pt(3, j, Y + 18), pt(3, i, Y + 18), true, S[i] / 13.2, (ya - Y) / 18, S[j] / 13.2, 1);
      g.lay(L.metal).c(0xf4f6f8); Q(pt(3, i, Y + 18), pt(3, j, Y + 18), pt(3, j, Y + 30.6), pt(3, i, Y + 30.6), true, S[i] / 6, 0, S[j] / 6, 2);
      // 지붕
      const a = P(80, 60, i, true), bq = P(80, 60, j, true), c = P(109.5, 89.5, j, true), d = P(109.5, 89.5, i, true);
      g.solid(0xf6f7f8, 40); Q([a[0], Y + 37.5, a[1]], [bq[0], Y + 37.5, bq[1]], [c[0], Y + 31.6, c[1]], [d[0], Y + 31.6, d[1]]);
      g.solid(0xc3c9cf); Q([a[0], Y + 37, a[1]], [bq[0], Y + 37, bq[1]], [c[0], Y + 31.1, c[1]], [d[0], Y + 31.1, d[1]], true);
      g.solid(0xe3e7ea); Q([a[0], Y + 37, a[1]], [bq[0], Y + 37, bq[1]], [bq[0], Y + 37.5, bq[1]], [a[0], Y + 37.5, a[1]]);
      Q([d[0], Y + 31.1, d[1]], [c[0], Y + 31.1, c[1]], [c[0], Y + 31.6, c[1]], [d[0], Y + 31.6, d[1]], true);
      if (i % 3 === 2) { const p = P(106.2, 86.2, i, true), q = P(110, 90, i, true); g.solid(0xf4f6f8).beam(p[0], Y, p[1], q[0], Y + 32, q[1], 0.9, 1.4); }
    }
    // 네 방향 문 (경기장 안까지 뚫린 통로)
    const GN = ['동문', '남문', '서문', '북문 · 정문'];
    for (let q = 0; q < 4; q++) {
      const gi = q * N / 4, A = [gi, gi + 1].map(s => { const p0 = P(67, 47, s), p1 = P(85, 65, s), p3 = P(105, 85, s); return { p0, pm: [lerp(p0[0], p1[0], FG), lerp(p0[1], p1[1], FG)], p3 }; });
      g.solid(0xd9d5cb);
      for (const s of A) {
        Q2([s.p0[0], Y, s.p0[1]], [s.pm[0], Y, s.pm[1]], [s.pm[0], Y + TH, s.pm[1]], [s.p0[0], Y + 2.4, s.p0[1]]);
        Q2([s.pm[0], Y, s.pm[1]], [s.p3[0], Y, s.p3[1]], [s.p3[0], Y + TH, s.p3[1]], [s.pm[0], Y + TH, s.pm[1]]);
      }
      g.solid(0xbdb9b0); Q2([A[0].pm[0], Y + TH, A[0].pm[1]], [A[1].pm[0], Y + TH, A[1].pm[1]], [A[1].p3[0], Y + TH, A[1].p3[1]], [A[0].p3[0], Y + TH, A[0].p3[1]]);
      const ax = q % 2 === 0, sg = q < 2 ? 1 : -1, ox = ax ? sg : 0, oz = ax ? 0 : sg;
      const e3 = ax ? Math.abs(A[0].p3[0] - sx) : Math.abs(A[0].p3[1] - sz), e0 = ax ? Math.abs(A[0].p0[0] - sx) : Math.abs(A[0].p0[1] - sz);
      W.signQ(g, T.plain('h', 'hb_gate' + q, GN[q], '#12336e', '#ffffff'), sx + ox * (e3 + 0.25), Y + TH + 0.5, sz + oz * (e3 + 0.25), 7.6, 1.9, ox, oz, M.SIGN);
      for (const w of [-1, 1]) {
        if (ax) C.addBox(sx + sg * (e0 - 0.5), sz + w * GW, sx + sg * (e3 + 0.5), sz + w * (GW + 1.6), Y, Y + 12);
        else C.addBox(sx + w * GW, sz + sg * (e0 - 0.5), sx + w * (GW + 1.6), sz + sg * (e3 + 0.5), Y, Y + 12);
      }
      const mx = sx + ox * (e0 + e3) / 2, mz = sz + oz * (e0 + e3) / 2;
      W.glow.push(mx, Y + TH - 0.5, mz, 3.5, 255, 236, 200, 2); W.pool(g, mx, Y, mz, 9, 0xffe6c0, 150);
      if (q === 3) C.pois.doors.push({ x: sx + 7, z: sz - e3 - 4, nx: 0, nz: -1, kind: 'fac' });
    }
    const inGate = (x, z, m) => (Math.abs(z - sz) < GW + m && Math.abs(x - sx) > 30) || (Math.abs(x - sx) < GW + m && Math.abs(z - sz) > 30);
    fence(i => P(105.5, 85.5, i), N, 1.5, Y, Y + 14, (x, z) => inGate(x, z, 1.3));
    fence(i => P(67, 47, i), N, 1.1, Y, Y + 3.2, (x, z) => inGate(x, z, 0.9));
    // 트랙과 잔디 구장
    g.decal().lay(L.white);
    const fan = (a, bb, y, col) => { g.c(col, 255); for (let i = 0; i < N; i++) { const p = P(a, bb, i, true), q = P(a, bb, i + 1, true); g.tri(sx, y, sz, q[0], y, q[1], p[0], y, p[1]); } };
    fan(66.4, 46.4, Y + 0.012, 0xb5553c); fan(60, 40, Y + 0.016, 0x4c9646);
    for (let k = 0; k < 10; k++) g.c(k % 2 ? 0x57a44f : 0x4a9444, 255).topUV(sx - 46 + k * 9.2, sz - 29, sx - 36.8 + k * 9.2, sz + 29, Y + 0.02, 0, 0, 1, 1);
    g.c(0xf4f4f0, 240);
    const ln = (x0, z0, x1, z1) => g.topUV(sx + x0, sz + z0, sx + x1, sz + z1, Y + 0.026, 0, 0, 1, 1);
    ln(-46, -29, 46, -28.8); ln(-46, 28.8, 46, 29); ln(-46, -29, -45.8, 29); ln(45.8, -29, 46, 29); ln(-0.1, -29, 0.1, 29);
    for (const s of [-1, 1]) {
      ln(s > 0 ? 32 : -46, -17, s > 0 ? 46 : -32, -16.8); ln(s > 0 ? 32 : -46, 16.8, s > 0 ? 46 : -32, 17); ln(s * 32 - 0.1, -17, s * 32 + 0.1, 17);
      ln(s > 0 ? 41 : -46, -8, s > 0 ? 46 : -41, -7.8); ln(s > 0 ? 41 : -46, 7.8, s > 0 ? 46 : -41, 8); ln(s * 41 - 0.1, -8, s * 41 + 0.1, 8);
    }
    Z.band(g, sx, sz, [7.9, 7.9, Y + 0.026], [8.1, 8.1, Y + 0.026], 32, 0, TAU, false);
    for (let k = 0; k < 4; k++) {
      const a = 61.3 + k * 1.25, bb = 41.3 + k * 1.25;
      for (let i = 0; i < N; i++) { const p = P(a, bb, i, true), q = P(a, bb, i + 1, true), p2 = P(a + 0.12, bb + 0.12, i, true), q2 = P(a + 0.12, bb + 0.12, i + 1, true); g.quad(p[0], Y + 0.022, p[1], q[0], Y + 0.022, q[1], q2[0], Y + 0.022, q2[1], p2[0], Y + 0.022, p2[1]); }
    }
    g.opaque();
    for (const s of [-1, 1]) {   // 골대
      const gx = sx + s * 46; g.solid(0xf6f6f6);
      for (const w of [-3.66, 3.66]) { g.cyl(gx, Y, sz + w, 0.07, 2.44, 6, 0.07, 0); g.beam(gx, Y + 2.44, sz + w, gx + s * 1.8, Y, sz + w, 0.05); C.addCyl(gx, sz + w, 0.12, Y, Y + 2.5); }
      g.beam(gx, Y + 2.44, sz - 3.66, gx, Y + 2.44, sz + 3.66, 0.12);
    }
    for (const s of [-1, 1]) {   // 선수 대기석
      const x0 = sx + s * 14 - 5, z1 = sz - 35.5;
      g.solid(s < 0 ? 0xd8362c : 0x2f63c9).box(x0, Y, z1 - 1.4, x0 + 10, Y + 0.5, z1, 61); g.solid(0x8a9198).wall(x0, z1 - 1.9, x0 + 10, z1 - 1.9, Y, Y + 2.2);
      g.solid(0xdfe6ee, 160).box(x0 - 0.2, Y + 2.2, z1 - 2, x0 + 10.2, Y + 2.34, z1 + 0.5, 63); C.addBox(x0, z1 - 2, x0 + 10, z1, Y, Y + 2.3, false);
    }
    W.pool(g, sx - 26, Y, sz, 44, 0xfff2d8, 95); W.pool(g, sx + 26, Y, sz, 44, 0xfff2d8, 95);
    // 전광판 (지붕 안쪽 끝 위)
    const score = T.sign('led', 'hb_score', (x, w, h) => {
      x.fillStyle = '#05080f'; x.fillRect(0, 0, w, h); T.text(x, '가온 FC', 64, 34, 112, 26, '#ff6a5a', 900); T.text(x, '미르 UTD', 192, 34, 112, 26, '#5ab4ff', 900);
      T.text(x, '2 : 1', 128, 78, 160, 48, '#ffe24f', 900); T.text(x, '후반 37분 · 관중 41,208명', 128, 112, 230, 15, '#d8dde6', 700);
    });
    for (const s of [-1, 1]) {
      const bx = sx + s * 81, by = Y + 38;
      g.solid(0x1c1e22).box(bx - 0.6, by, sz - 12.6, bx + 0.6, by + 12, sz + 12.6, 63);
      W.signQ(g, score, bx - s * 0.66, by + 0.5, sz, 24, 11, -s, 0, M.LED); W.signQ(g, R.pick(T.pool.led), bx + s * 0.66, by + 0.5, sz, 24, 11, s, 0, M.LED);
      g.solid(0x3a3e44); for (const w of [-9, 9]) g.beam(bx + s * 6, Y + 36.4, sz + w, bx, by + 9, sz + w, 0.5);
    }
    // 조명탑 네 개
    for (const m of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const mx = sx + m[0] * 97, mz = sz + m[1] * 79, gm = W.gb(mx, mz), yaw = Math.atan2(sx - mx, sz - mz), cy = Math.cos(yaw), sy = Math.sin(yaw);
      gm.solid(0xd9dde0).cyl(mx, Y, mz, 1.1, 46, 8, 0.5, 0); C.addCyl(mx, mz, 1.2, Y, Y + 46);
      gm.at(mx, Y + 44, mz, yaw); gm.solid(0x3a3e44).box(-5, 0, -0.5, 5, 7, 0.1, 63);
      gm.lay(0, M.NIGHT).c(0xfff6dc); for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) gm.box(-4.6 + c * 1.56, 0.5 + r * 2.15, 0.1, -3.2 + c * 1.56, 2.2 + r * 2.15, 0.24, 16);
      gm.reset(); gm.lay(0, 0);
      for (const o of [-3.2, 0, 3.2]) W.glow.push(mx + o * cy + 0.9 * sy, Y + 47.5, mz - o * sy + 0.9 * cy, 13, 255, 246, 220, 0);
    }
    // 북쪽 광장: 이름 간판, 매표소, 깃발, 나무
    {
      const zN = I.z0, gp = W.gb(sx, zN + 14);
      const nm = T.plain('big', 'hanbit', '한빛종합운동장', '#12336e', '#ffffff', 'HANBIT STADIUM · 가온 FC 홈구장');
      gp.solid(0x2a2d33).cbox(sx - 47, Y, zN + 5, 0.5, 6.2, 0.5).cbox(sx - 33, Y, zN + 5, 0.5, 6.2, 0.5); C.addCyl(sx - 47, zN + 5, 0.4, Y, Y + 6); C.addCyl(sx - 33, zN + 5, 0.4, Y, Y + 6);
      W.signQ(gp, nm, sx - 40, Y + 2.6, zN + 5, 14, 3.5, 0, -1, M.SIGN, true);
      const tk = T.plain('h', 'hb_ticket', '매표소', '#f2c12e', '#1b1b1b');
      for (const s of [-1, 1]) {
        const kx = sx + s * 27, kz = sz - 99;
        gp.seed(3).lay(L.f_stucco, M.FACADE).c(0xf2ead8).wallsRect(kx - 3, kz - 1.75, kx + 3, kz + 1.75, Y, Y + 3.1, 3, 3.1); gp.solid(0x12336e).box(kx - 3.4, Y + 3.1, kz - 2.6, kx + 3.4, Y + 3.4, kz + 2.15, 63);
        W.signQ(gp, tk, kx, Y + 2.2, kz - 1.82, 3.2, 0.8, 0, -1, M.SIGN); C.addBox(kx - 3, kz - 1.75, kx + 3, kz + 1.75, Y, Y + 3.4, false); W.glow.push(kx, Y + 2.8, kz - 2.4, 2.6, 255, 226, 180, 0);
      }
      const FC = [0xd8362c, 0xffffff, 0x2f63c9, 0xf2c12e];
      for (let k = 0; k < 8; k++) Z.flag(gp, sx + (k - 3.5) * 7, zN + 6, 11, FC[k % 4], 0);
      for (let x = I.x0 + 12; x < I.x1 - 10; x += 12) { if (Math.abs(x - sx) < 30 || (x > sx - 52 && x < sx - 28)) continue; planter(x, zN + 15, 'zelkova', R); }
      for (const s of [-1, 1]) { W.lamp(gp, sx + s * 62, Y, zN + 24, -s, 0, 9.5, 2.4); W.lamp(gp, sx + s * 118, Y, sz - 40, -s, 0, 9.5, 2.4); W.lamp(gp, sx + s * 118, Y, sz + 40, -s, 0, 9.5, 2.4); }
      for (let z = zN + 30; z < I.z1 - 34; z += 12) { planter(I.x0 + 9, z, 'zelkova', R); planter(I.x1 - 9, z, 'zelkova', R); }
      for (let k = 0; k < 6; k++) W.bench(gp, sx + (k < 3 ? -1 : 1) * (36 + (k % 3) * 9), Y, zN + 21, 0);
    }
    // 남쪽 주차장
    {
      const gp = W.gb(sx, I.z1 - 14), z1 = I.z1 - 4;
      for (const h of [[I.x0 + 8, sx - 14], [sx + 14, I.x1 - 8]]) {
        gp.decal().lay(L.asphalt).c(0xd4d4d4, 255).topUV(h[0], z1 - 12.6, h[1], z1 - 5.4, Y + 0.012, h[0] / 8, (z1 - 12.6) / 8, h[1] / 8, (z1 - 5.4) / 8); gp.opaque();
        Z.parkRow(gp, h[0], h[1], z1 - 18, R, 1, null, 0.2); Z.parkRow(gp, h[0], h[1], z1, R, -1, null, 0.2);
        W.lamp(gp, (h[0] + h[1]) / 2, Y, z1 - 19.2, 0, 1, 8, 1.8);
      }
    }
    C.pedLoops.push({ x0: sx - 113, z0: sz - 93, x1: sx + 113, z1: sz + 93, w: 1.6 });
    C.pois.landmarks.push({ x: sx, z: I.z0 - 2.5, name: '한빛종합운동장', big: true });
  };

  // ================= 가온 엑스포 =================
  W.zoneGen.expo = function (b, R) {
    L = T.L; Z.setL();
    const I = W.slab(b, L.plaza, 0xffffff, 4); W.perimeter(b, R, { trees: 'ginkgo', pedW: 2 });
    const cx = (I.x0 + I.x1) / 2, hx0 = cx - 98, hx1 = cx + 98, hz0 = I.z0 + 44, hz1 = I.z1 - 6, H = 15, g = W.gb(cx, (hz0 + hz1) / 2);
    // 전시장: 유리 벽 + 물결 지붕 다섯 칸
    g.seed(17).lay(L.f_glassA, M.FACADE).c(0xe4f2ff).wallsRect(hx0, hz0, hx1, hz1, Y, Y + H, 3.3, 5, 14);
    g.lay(L.f_warehouse, M.FACADE).c(0xe9edf0).wallsRect(hx0, hz0, hx1, hz1, Y, Y + H, 4, 5, 1);
    const VW = (hx1 - hx0) / 5;
    for (let k = 0; k < 5; k++) {
      const xa = hx0 + k * VW, xb = xa + VW;
      Z.vaultZ(g, xa, xb, hz0 - 1.5, hz1 + 1.5, Y + H, 8.5, 8, L.metal, 0xdfe6ea, [3, 5]); Z.vaultEnds(g, xa, xb, hz0 - 1.5, hz1 + 1.5, Y + H, 8.5, 8, 0x9cc4d6, 200);
    }
    g.solid(0xc3c9cf).bottom(hx0, hz0 - 1.5, hx1, hz0, Y + H).bottom(hx0, hz1, hx1, hz1 + 1.5, Y + H);
    for (let k = 0; k <= 5; k++) { const x = hx0 + k * VW; g.solid(0xf4f6f8).box(x - 0.7, Y, hz0 - 1.5, x + 0.7, Y + H, hz0, 60); }
    C.addBox(hx0, hz0, hx1, hz1, Y, Y + H + 8);
    // 들머리 지붕, 문, 간판, 전광판
    g.solid(0xf4f6f8, 60).box(cx - 26, Y + 5.6, hz0 - 9, cx + 26, Y + 6.3, hz0, 63);
    for (let k = 0; k < 5; k++) { const x = cx - 24 + k * 12; g.solid(0xdfe3e6).cyl(x, Y, hz0 - 8.2, 0.35, 5.6, 8, 0.35, 0); C.addCyl(x, hz0 - 8.2, 0.4, Y, Y + 5.6); if (k % 2) W.glow.push(x, Y + 5.2, hz0 - 5, 3, 235, 240, 255, 0); }
    g.solid(0x1d2a38, 220).wall(cx + 13, hz0 - 0.06, cx - 13, hz0 - 0.06, Y, Y + 3.4);
    W.signQ(g, T.plain('big', 'expo', '가온 엑스포', '#0d1422', '#ffffff', 'GAON EXPO · 전시 · 박람회 · 공연'), cx, Y + 7, hz0 - 0.1, 30, 7.5, 0, -1, M.SIGN);
    for (const q of [-1, 1]) W.signQ(g, R.pick(T.pool.led), cx + q * 39.2, Y + 2.4, hz0 - 0.1, 21, 10.5, 0, -1, M.LED);
    W.pool(g, cx, Y, hz0 - 12, 24, 0xdde8ff, 160); W.pool(g, cx - 39, Y, hz0 - 9, 16, 0xdde8ff, 120); W.pool(g, cx + 39, Y, hz0 - 9, 16, 0xdde8ff, 120);
    C.pois.doors.push({ x: cx, z: hz0 - 10.2, nx: 0, nz: -1, kind: 'office' });
    // 광장
    {
      const zN = I.z0, gp = W.gb(cx, zN + 20), COL = [0xe8432f, 0x2f6fe8, 0xf2c12e, 0x2fa86a, 0xffffff, 0xf08a2e, 0x3fc7a8];
      for (let k = 0; k < 14; k++) Z.flag(gp, cx - 91 + k * 14, zN + 3.5, 11, COL[k % COL.length], 0);
      // 빛나는 공 조형물
      const bx = cx - 46, bz = zN + 21;
      gp.solid(0xdfe3e6).cyl(bx, Y, bz, 2.4, 2.2, 12, 1.2, 0); gp.lay(0, M.NIGHT, 200).c(0x7fd8ff); W.sphere(gp, bx, Y + 6.6, bz, 4.6, 20, 12); gp.lay(0, 0);
      gp.solid(0xf4f6f8); Z.band(gp, bx, bz, [5.6, 5.6, Y + 6.4], [6.3, 6.3, Y + 6.4], 24, 0, TAU, false); Z.band(gp, bx, bz, [5.6, 5.6, Y + 6.3], [6.3, 6.3, Y + 6.3], 24, 0, TAU, true);
      C.addCyl(bx, bz, 3, Y, Y + 5);
      for (let k = 0; k < 4; k++) W.glow.push(bx + Math.cos(k * PI / 2 + 0.6) * 5.2, Y + 6.6, bz + Math.sin(k * PI / 2 + 0.6) * 5.2, 11, 130, 215, 255, 0);
      W.pool(gp, bx, Y, bz, 13, 0x9fe0ff, 150);
      // 행사 현수막과 세로 깃발
      const ev = T.plain('wide', 'expo_ev', '미래 모빌리티 박람회 · 하늘을 나는 택시가 온다', '#ffd21f', '#1b1b1b');
      gp.solid(0x4a4f57).cyl(cx + 30, Y, zN + 21, 0.09, 6.4, 5, 0.09, 0).cyl(cx + 54, Y, zN + 21, 0.09, 6.4, 5, 0.09, 0); C.addCyl(cx + 30, zN + 21, 0.15, Y, Y + 6); C.addCyl(cx + 54, zN + 21, 0.15, Y, Y + 6);
      W.signQ(gp, ev, cx + 42, Y + 3.1, zN + 21, 24, 3, 0, -1, M.SIGN, true);
      const VB = [['모빌리티', '#1f5fbf', '#ffffff'], ['로봇', '#1b1b1b', '#ffd21f'], ['우주여행', '#7a3fd6', '#ffffff'], ['미래도시', '#1f8f4e', '#ffffff'], ['게임', '#d6332a', '#ffffff'], ['먹거리', '#ff8a1f', '#1b1b1b']];
      for (let k = 0; k < 6; k++) {
        const x = cx + (k < 3 ? -1 : 1) * (14 + (k % 3) * 9), z = hz0 - 17;
        gp.solid(0x4a4f57).cyl(x, Y, z, 0.07, 7.4, 5, 0.07, 0); C.addCyl(x, z, 0.14, Y, Y + 7);
        W.signQ(gp, vban('expo_v' + k, VB[k][0], VB[k][1], VB[k][2]), x + 0.75, Y + 2.2, z, 1.25, 5, 0, -1, M.SIGN, true);
      }
      for (let x = cx - 88; x <= cx + 88; x += 16) { if (Math.abs(x - bx) < 9 || (x > cx + 26 && x < cx + 58)) continue; planter(x, zN + 16, x % 32 < 16 ? 'ginkgo' : 'cherry', R); }
      for (let k = 0; k < 6; k++) W.bench(gp, cx + (k < 3 ? -1 : 1) * (70 + (k % 3) * 7), Y, zN + 26, 0);
      for (const q of [-1, 1]) { W.lamp(gp, cx + q * 96, Y, zN + 26, -q, 0, 9, 2.2); W.lamp(gp, cx + q * 22, Y, zN + 11.5, 0, 1, 9, 2.2); }
      C.pedLoops.push({ x0: cx - 104, z0: zN + 8, x1: cx + 104, z1: hz0 - 11.5, w: 1.8 });
    }
    // 서쪽 하역장
    {
      const gd = W.gb(hx0 - 16, (hz0 + hz1) / 2), x0 = I.x0 + 3, x1 = hx0 - 1;
      gd.decal().lay(L.asphalt).c(0xd4d4d4, 255).topUV(x0, hz0 + 4, x1, hz1 - 2, Y + 0.012, x0 / 8, hz0 / 8, x1 / 8, hz1 / 8); gd.opaque();
      for (let k = 0; k < 3; k++) { const z = hz0 + 16 + k * 16; gd.solid(0x2a2d33).wall(hx0 - 0.06, z - 3, hx0 - 0.06, z + 3, Y, Y + 5); gd.solid(0xf2c12e).wall(hx0 - 0.08, z - 3, hx0 - 0.08, z + 3, Y + 5, Y + 5.4); C.pois.parking.push({ x: hx0 - 9, z, yaw: -PI / 2, type: k === 1 ? 'suv' : 'truck' }); }
      W.signQ(gd, T.plain('h', 'expo_dock', '하역장', '#f2c12e', '#1b1b1b'), hx0 - 0.1, Y + 6.2, (hz0 + hz1) / 2, 6, 1.5, -1, 0, M.SIGN);
      W.lamp(gd, x0 + 1, Y, (hz0 + hz1) / 2, 1, 0, 8, 1.8);
    }
    // 동쪽 주차장
    {
      const x0 = hx1 + 5, x1 = I.x1 - 4, gp2 = W.gb((x0 + x1) / 2, (hz0 + hz1) / 2);
      gp2.decal().lay(L.asphalt).c(0xd4d4d4, 255).topUV(x0, hz0 + 4, x1, hz1 - 2, Y + 0.012, x0 / 8, hz0 / 8, x1 / 8, hz1 / 8); gp2.opaque();
      Z.parkRow(gp2, x0, x1, hz0 + 10, R, -1, null, 0.4); Z.parkRow(gp2, x0, x1, hz0 + 17, R, 1, null, 0.4); Z.parkRow(gp2, x0, x1, hz0 + 38, R, -1, null, 0.35); Z.parkRow(gp2, x0, x1, hz0 + 45, R, 1, null, 0.35);
      gp2.solid(0x4a4f57).cyl(x0 - 2, Y, hz0 + 2, 0.07, 3.4, 5, 0.07, 0); W.signQ(gp2, T.plain('sq', 'p_expo', 'P', '#1c4fa3', '#ffffff', '엑스포 주차장'), x0 - 2, Y + 2.4, hz0 + 2, 1, 1, 0, -1, M.SIGN, true); C.addCyl(x0 - 2, hz0 + 2, 0.15, Y, Y + 3.4);
      W.lamp(gp2, x1 + 1, Y, hz0 + 28, -1, 0, 8, 1.8);
    }
    C.pois.landmarks.push({ x: cx, z: I.z0 - 2.5, name: '가온 엑스포', big: true });
  };
})();
