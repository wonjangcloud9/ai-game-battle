/* 빨리빨리 서울 — build4: 이름 있는 구역 ① 새빛궁 · 돌담마을 · 한울대학교 · 중앙역 (+ 공용 도형) */
(function () {
  'use strict';
  const SG = window.SG, C = SG.city, D = SG.data, T = SG.tex, M = SG.MODE, W = SG.world, clamp = SG.clamp;
  const Y = C.CURB, PI = Math.PI;
  let L;
  const Z = W.z = {};

  // ================= 공용 도형 =================
  // 텍스처 상자 (월드 좌표 UV). topLay: -1이면 윗면 없음
  function tbox(g, lay, tint, x0, z0, x1, z1, ya, yb, s, topLay) {
    s = s || 4; g.lay(lay).c(tint);
    g.wall(x0, z1, x1, z1, ya, yb, x0 / s, x1 / s, ya / s, yb / s).wall(x1, z1, x1, z0, ya, yb, z1 / s, z0 / s, ya / s, yb / s)
      .wall(x1, z0, x0, z0, ya, yb, x1 / s, x0 / s, ya / s, yb / s).wall(x0, z0, x0, z1, ya, yb, z0 / s, z1 / s, ya / s, yb / s);
    if (topLay !== -1) g.lay(topLay === undefined ? lay : topLay).c(tint).top(x0, z0, x1, z1, yb, s);
    return g;
  }
  // 사각뿔대 옆면 4장 (아래 사각형 → 위 사각형)
  function frustum(g, x0, z0, x1, z1, ya, X0, Z0, X1, Z1, yb, s) {
    const sl = Math.hypot(yb - ya, Z1 - z1) / s, sl2 = Math.hypot(yb - ya, X1 - x1) / s;
    g.quad(x0, ya, z1, x1, ya, z1, X1, yb, Z1, X0, yb, Z1, x0 / s, 0, x1 / s, sl);
    g.quad(x1, ya, z0, x0, ya, z0, X0, yb, Z0, X1, yb, Z0, x1 / s, 0, x0 / s, sl);
    g.quad(x1, ya, z1, x1, ya, z0, X1, yb, Z0, X1, yb, Z1, z1 / s, 0, z0 / s, sl2);
    g.quad(x0, ya, z0, x0, ya, z1, X0, yb, Z1, X0, yb, Z0, z0 / s, 0, z1 / s, sl2);
  }
  // 우진각 지붕 윗부분. axis 0 = 용마루가 x방향
  function hipTop(g, x0, z0, x1, z1, y, h, ins, axis, s) {
    if (!axis) {
      const zm = (z0 + z1) / 2, xa = x0 + ins, xb = x1 - ins, sl = Math.hypot(h, zm - z0) / s, sl2 = Math.hypot(h, ins) / s;
      g.quad(x0, y, z1, x1, y, z1, xb, y + h, zm, xa, y + h, zm, x0 / s, 0, x1 / s, sl);
      g.quad(x1, y, z0, x0, y, z0, xa, y + h, zm, xb, y + h, zm, x1 / s, 0, x0 / s, sl);
      g.tri(x0, y, z0, x0, y, z1, xa, y + h, zm, z0 / s, 0, z1 / s, 0, zm / s, sl2);
      g.tri(x1, y, z1, x1, y, z0, xb, y + h, zm, z1 / s, 0, z0 / s, 0, zm / s, sl2);
    } else {
      const xm = (x0 + x1) / 2, za = z0 + ins, zb = z1 - ins, sl = Math.hypot(h, xm - x0) / s, sl2 = Math.hypot(h, ins) / s;
      g.quad(x1, y, z1, x1, y, z0, xm, y + h, za, xm, y + h, zb, z1 / s, 0, z0 / s, sl);
      g.quad(x0, y, z0, x0, y, z1, xm, y + h, zb, xm, y + h, za, z0 / s, 0, z1 / s, sl);
      g.tri(x0, y, z1, x1, y, z1, xm, y + h, zb, x0 / s, 0, x1 / s, 0, xm / s, sl2);
      g.tri(x1, y, z0, x0, y, z0, xm, y + h, za, x1 / s, 0, x0 / s, 0, xm / s, sl2);
    }
  }
  // 기와지붕: 처마(완만) + 몸통(가파름) + 용마루. 반환 = 꼭대기 높이
  function kiwa(g, x0, z0, x1, z1, y, h, axis, ov, tint) {
    ov = ov === undefined ? 1.5 : ov;
    const X0 = x0 - ov, X1 = x1 + ov, Z0 = z0 - ov, Z1 = z1 + ov, e = h * 0.3, in1 = ov * 1.35, s = 5;
    g.solid(0x7a4f36).bottom(X0, Z0, X1, Z1, y);
    g.solid(0x2b2d31).box(X0, y, Z0, X1, y + 0.2, Z1, 60);
    g.lay(L.rooftile).c(tint || 0xffffff);
    frustum(g, X0, Z0, X1, Z1, y + 0.2, X0 + in1, Z0 + in1, X1 - in1, Z1 - in1, y + 0.2 + e, s);
    const a0 = X0 + in1, a1 = X1 - in1, c0 = Z0 + in1, c1 = Z1 - in1, ins = Math.min((axis ? (a1 - a0) : (c1 - c0)) * 0.42, (axis ? (c1 - c0) : (a1 - a0)) * 0.3);
    hipTop(g, a0, c0, a1, c1, y + 0.2 + e, h - e, ins, axis, s);
    const ty = y + 0.2 + h; g.solid(0x24262a);
    if (!axis) g.box(a0 + ins - 0.3, ty - 0.14, (c0 + c1) / 2 - 0.22, a1 - ins + 0.3, ty + 0.3, (c0 + c1) / 2 + 0.22);
    else g.box((a0 + a1) / 2 - 0.22, ty - 0.14, c0 + ins - 0.3, (a0 + a1) / 2 + 0.22, ty + 0.3, c1 - ins + 0.3);
    return ty + 0.3;
  }
  // 아래층 지붕(치마): 위층 벽으로 이어진다
  function skirt(g, x0, z0, x1, z1, y, ov, rise, ins) {
    const X0 = x0 - ov, X1 = x1 + ov, Z0 = z0 - ov, Z1 = z1 + ov;
    g.solid(0x7a4f36).bottom(X0, Z0, X1, Z1, y); g.solid(0x2b2d31).box(X0, y, Z0, X1, y + 0.2, Z1, 60);
    g.lay(L.rooftile).c(0xffffff); frustum(g, X0, Z0, X1, Z1, y + 0.2, x0 + ins, z0 + ins, x1 - ins, z1 - ins, y + 0.2 + rise, 5);
    return y + 0.2 + rise;
  }
  // 돌담 + 기와 (축 정렬 사각형)
  function dam(x0, z0, x1, z1, h, tint) {
    const g = W.gb((x0 + x1) / 2, (z0 + z1) / 2);
    tbox(g, L.stonewall, tint || 0xe6dfd0, x0, z0, x1, z1, Y, Y + h, 4, -1);
    g.lay(L.rooftile).c(0xffffff).gable(x0 - 0.3, z0 - 0.3, x1 + 0.3, z1 + 0.3, Y + h, 0.5, (x1 - x0) >= (z1 - z0) ? 0 : 1, 3);
    C.addBox(x0, z0, x1, z1, Y, Y + h + 0.3, h > 3);
  }
  function damX(xa, xb, z, h, th, gaps, tint) {
    const G = (gaps || []).slice().sort((p, q) => p[0] - q[0]); G.push([xb, xb]); let x = xa;
    for (const gp of G) { for (let s = x; s < gp[0] - 0.01; s += 60) dam(s, z - th / 2, Math.min(s + 60, gp[0]), z + th / 2, h, tint); x = gp[1]; }
  }
  function damZ(za, zb, x, h, th, gaps, tint) {
    const G = (gaps || []).slice().sort((p, q) => p[0] - q[0]); G.push([zb, zb]); let z = za;
    for (const gp of G) { for (let s = z; s < gp[0] - 0.01; s += 60) dam(x - th / 2, s, x + th / 2, Math.min(s + 60, gp[0]), h, tint); z = gp[1]; }
  }
  // 전각: 기단 + 단청 벽 + 기와지붕 (tiers 2 = 중층)
  function hall(cx, cz, w, d, o) {
    o = o || {};
    const g = W.gb(cx, cz), y = o.y === undefined ? Y : o.y, base = o.base === undefined ? 0.45 : o.base, bm = o.bm === undefined ? 1.6 : o.bm, H = o.H || 4.4;
    const axis = o.axis === undefined ? (w >= d ? 0 : 1) : o.axis, ov = o.ov === undefined ? 1.7 : o.ov;
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, yb = y + base, lay = o.lay || L.f_palace, tint = o.tint || 0xffffff, bay = o.bay || 3.2;
    if (base > 0) { tbox(g, L.stonewall, 0xf0ece2, x0 - bm, z0 - bm, x1 + bm, z1 + bm, y, yb, 4, L.plaza); C.decks.push({ x0: x0 - bm, x1: x1 + bm, z0: z0 - bm, z1: z1 + bm, y: () => yb }); }
    g.seed(o.seed === undefined ? 3 : o.seed & 255);
    g.lay(lay, M.FACADE).c(tint).wallsRect(x0, z0, x1, z1, yb, yb + H, bay, H);
    if (!o.noCol) C.addBox(x0, z0, x1, z1, yb, yb + H + 4);
    let yt = yb + H, tx0 = x0, tz0 = z0, tx1 = x1, tz1 = z1, up = null;
    if (o.tiers === 2) {
      const ins = Math.min(w, d) * 0.15, ys = skirt(g, x0, z0, x1, z1, yt, ov, ins * 0.55, ins), h2 = H * 0.6;
      tx0 += ins; tx1 -= ins; tz0 += ins; tz1 -= ins;
      g.lay(lay, M.FACADE).c(tint).wallsRect(tx0, tz0, tx1, tz1, ys - 0.1, ys + h2, bay, h2 + 0.1);
      up = [tx0, tz0, tx1, tz1, ys, ys + h2]; yt = ys + h2;
    }
    const top = kiwa(g, tx0, tz0, tx1, tz1, yt, o.rh || Math.min(tx1 - tx0, tz1 - tz0) * 0.3 + 1.2, axis, ov);
    return { x0, z0, x1, z1, yb, top, up, g };
  }
  // 평범한 건물 상자: 외벽 + 옥상 + 충돌
  function block(g, x0, z0, x1, z1, H, lay, tint, bay, fh, o) {
    o = o || {}; const ya = o.y === undefined ? Y : o.y;
    g.seed(o.seed === undefined ? ((Math.abs(x0) * 3 + Math.abs(z0) * 7) & 255) : o.seed);
    g.lay(lay, M.FACADE).c(tint).wallsRect(x0, z0, x1, z1, ya, ya + H, bay, fh);
    if (!o.noRoof) { g.lay(L.roofgrey).c(0xffffff).top(x0, z0, x1, z1, ya + H, 6); g.solid(o.trim || 0xb4b0a6); W.parapet(g, x0, z0, x1, z1, ya + H, 1.0, 0.3); }
    if (!o.noCol) C.addBox(x0, z0, x1, z1, ya, ya + H);
  }
  // 두 타원 레일 사이의 띠. A, B = [rx, rz, y]. 안→밖 순서면 위/안쪽에서 보이고, flip이면 반대
  function band(g, cx, cz, A, B, seg, t0, t1, flip, ur, v0, v1) {
    v0 = v0 || 0; if (v1 === undefined) v1 = 1;
    for (let i = 0; i < seg; i++) {
      const a = t0 + (t1 - t0) * i / seg, c = t0 + (t1 - t0) * (i + 1) / seg, ca = Math.cos(a), sa = Math.sin(a), cc = Math.cos(c), sc = Math.sin(c);
      const u0 = ur ? i * ur / seg : 0, u1 = ur ? (i + 1) * ur / seg : 1;
      if (!flip) g.quad(cx + ca * A[0], A[2], cz + sa * A[1], cx + cc * A[0], A[2], cz + sc * A[1], cx + cc * B[0], B[2], cz + sc * B[1], cx + ca * B[0], B[2], cz + sa * B[1], u0, v0, u1, v1);
      else g.quad(cx + cc * A[0], A[2], cz + sc * A[1], cx + ca * A[0], A[2], cz + sa * A[1], cx + ca * B[0], B[2], cz + sa * B[1], cx + cc * B[0], B[2], cz + sc * B[1], u1, v0, u0, v1);
    }
  }
  function ellDisc(g, cx, y, cz, rx, rz, seg) {
    for (let i = 0; i < seg; i++) { const a0 = i / seg * PI * 2, a1 = (i + 1) / seg * PI * 2; g.tri(cx, y, cz, cx + Math.cos(a1) * rx, y, cz + Math.sin(a1) * rz, cx + Math.cos(a0) * rx, y, cz + Math.sin(a0) * rz); }
  }
  // z축으로 긴 반원통 지붕. glass = [i0, i1] 구간은 유리
  function vaultZ(g, x0, x1, z0, z1, y, h, seg, lay, tint, glass) {
    const xm = (x0 + x1) / 2, rx = (x1 - x0) / 2, P = i => [xm + Math.cos(PI * i / seg) * rx, y + Math.sin(PI * i / seg) * h];
    for (let i = 0; i < seg; i++) {
      const a = P(i), c = P(i + 1), gl = glass && i >= glass[0] && i < glass[1];
      if (gl) g.solid(0x8fc4d8, 215); else g.lay(lay).c(tint);
      g.quad(a[0], a[1], z1, a[0], a[1], z0, c[0], c[1], z0, c[0], c[1], z1, z1 / 6, i / 2, z0 / 6, (i + 1) / 2);
    }
  }
  function vaultEnds(g, x0, x1, z0, z1, y, h, seg, col, gloss) {
    const xm = (x0 + x1) / 2, rx = (x1 - x0) / 2; g.solid(col, gloss || 0);
    for (let i = 0; i < seg; i++) {
      const a0 = PI * i / seg, a1 = PI * (i + 1) / seg, ax = xm + Math.cos(a0) * rx, ay = y + Math.sin(a0) * h, bx = xm + Math.cos(a1) * rx, by = y + Math.sin(a1) * h;
      g.tri(xm, y, z1, ax, ay, z1, bx, by, z1); g.tri(xm, y, z0, bx, by, z0, ax, ay, z0);
    }
  }
  function lantern(g, x, z) {
    g.solid(0xcfc9bc).cbox(x, Y, z, 0.5, 0.25, 0.5).cbox(x, Y + 0.25, z, 0.22, 1.0, 0.22);
    g.lay(0, M.NIGHT).c(0xffd08a).cbox(x, Y + 1.25, z, 0.46, 0.42, 0.46, 60); g.solid(0x4a4d52).prism(x, Y + 1.67, z, 0.5, 0.32, 4, 0.05, PI / 4);
    W.glow.push(x, Y + 1.45, z, 1.5, 255, 196, 120, 0); C.addCyl(x, z, 0.3, Y, Y + 1.6);
  }
  function pond(g, x0, z0, x1, z1, col) {
    const r = 0.7, st = 0xdcd6c8;
    tbox(g, L.stonewall, st, x0, z0, x1, z0 + r, Y, Y + 0.45, 3); tbox(g, L.stonewall, st, x0, z1 - r, x1, z1, Y, Y + 0.45, 3);
    tbox(g, L.stonewall, st, x0, z0 + r, x0 + r, z1 - r, Y, Y + 0.45, 3); tbox(g, L.stonewall, st, x1 - r, z0 + r, x1, z1 - r, Y, Y + 0.45, 3);
    g.solid(col || 0x3f7f8f, 235).top(x0 + r, z0 + r, x1 - r, z1 - r, Y + 0.3);
    C.addBox(x0, z0, x1, z1, Y, Y + 1.0, false);
  }
  // 깃대와 깃발
  function flag(g, x, z, h, col, ax) {
    g.solid(0xd0d3d6).cyl(x, Y, z, 0.07, h, 5, 0.05, 0); g.solid(col);
    const w = 1.9, fh = 1.2, y = Y + h - 0.1 - fh;
    if (ax) g.wall2(x, z, x, z + w, y, y + fh); else g.wall2(x, z, x + w, z, y, y + fh);
    C.addCyl(x, z, 0.12, Y, Y + 3);
  }
  const clockRec = () => T.sign('sq', 'clock', (x) => {
    x.fillStyle = '#efe6d2'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#fffdf6'; x.beginPath(); x.arc(64, 64, 58, 0, 7); x.fill();
    x.strokeStyle = '#2a2420'; x.lineWidth = 5; x.beginPath(); x.arc(64, 64, 56, 0, 7); x.stroke();
    for (let i = 0; i < 12; i++) { const a = i * PI / 6; x.lineWidth = i % 3 ? 2 : 5; x.beginPath(); x.moveTo(64 + Math.sin(a) * 43, 64 - Math.cos(a) * 43); x.lineTo(64 + Math.sin(a) * 52, 64 - Math.cos(a) * 52); x.stroke(); }
    x.lineCap = 'round'; x.lineWidth = 6; x.beginPath(); x.moveTo(64, 64); x.lineTo(44, 46); x.stroke(); x.lineWidth = 4; x.beginPath(); x.moveTo(64, 64); x.lineTo(80, 26); x.stroke();
  });
  // 주차 칸 한 줄 (북쪽이 통로). 반환 없이 POI만 추가
  function parkRow(g, x0, x1, z, R, dir, types, p) {
    const n = Math.floor((x1 - x0) / 2.8), o0 = (x1 - x0 - n * 2.8) / 2, zb = z + dir * 5.4;
    g.decal().lay(L.asphalt).c(0xd4d4d4, 255).topUV(x0, Math.min(z, zb), x1, Math.max(z, zb), Y + 0.012, x0 / 8, z / 8, x1 / 8, zb / 8);
    g.lay(L.lines).c(0xf2f2ee, 230);
    for (let i = 0; i <= n; i++) { const lx = x0 + o0 + i * 2.8; g.topUV(lx - 0.06, Math.min(z, zb) + 0.2, lx + 0.06, Math.max(z, zb) - 0.2, Y + 0.025, 0, 0.06, 1, 0.3); }
    g.opaque();
    for (let i = 0; i < n; i++) if (R() < (p === undefined ? 0.55 : p)) C.pois.parking.push({ x: x0 + o0 + (i + 0.5) * 2.8, z: z + dir * 2.7, yaw: dir > 0 ? PI : 0, type: types ? types[i % types.length] : W.pickCar(R) });
  }
  Object.assign(Z, { tbox, frustum, hipTop, kiwa, skirt, dam, damX, damZ, hall, block, band, ellDisc, vaultZ, vaultEnds, lantern, pond, flag, clockRec, parkRow, setL: () => { L = T.L; } });

  // ================= 새빛궁 =================
  W.zoneGen.palace = function (b, R) {
    L = T.L;
    const I = W.slab(b, L.dirt, 0xffffff, 9), cx = (I.x0 + I.x1) / 2;
    W.perimeter(b, R, { trees: 'pine', pedW: 1.6, clear: (x, z) => z > I.z1 && Math.abs(x - cx) < 24 });
    const xW = I.x0 + 3, xE = I.x1 - 3, zN = I.z0 + 3, zS = I.z1 - 3, zm = (zN + zS) / 2, used = [];
    const use = (x0, z0, x1, z1) => used.push([x0, z0, x1, z1]);
    const free = (x, z, m) => { for (const u of used) if (x > u[0] - m && x < u[2] + m && z > u[1] - m && z < u[3] + m) return false; return true; };
    // 궁장: 남쪽 정문, 동·서 협문, 북쪽 암문
    damX(xW, xE, zS, 3.8, 1.2, [[cx - 16, cx + 16]]); damX(xW, xE, zN, 3.8, 1.2, [[cx - 2.5, cx + 2.5]]);
    damZ(zN, zS, xW, 3.8, 1.2, [[zm - 3.5, zm + 3.5]]); damZ(zN, zS, xE, 3.8, 1.2, [[zm - 3.5, zm + 3.5]]);
    for (const e of [xW, xE]) {
      const g = W.gb(e, zm);
      for (const s of [-1, 1]) { g.solid(0x8e2f24).cbox(e, Y, zm + s * 3.6, 0.7, 4.6, 0.7); C.addCyl(e, zm + s * 3.6, 0.5, Y, Y + 4.6); }
      kiwa(g, e - 1.1, zm - 4, e + 1.1, zm + 4, Y + 4.6, 1.9, 1, 0.9);
    }
    // 정문 '새빛문': 돌 육축(문 셋) + 중층 문루
    {
      const gz = zS - 2, g = W.gb(cx, gz), za = gz - 4.5, zb = gz + 4.5, bh = 6.6, oh = 4.6, st = 0xe9e2d4;
      for (const p of [[-16, -10.4], [-6.4, -3], [3, 6.4], [10.4, 16]]) { tbox(g, L.stonewall, st, cx + p[0], za, cx + p[1], zb, Y, Y + bh, 4, -1); C.addBox(cx + p[0], za, cx + p[1], zb, Y, Y + bh + 8); }
      for (const p of [[-10.4, -6.4], [-3, 3], [6.4, 10.4]]) {
        const hw = (p[1] - p[0]) / 2;
        g.lay(L.stonewall).c(st).wall(cx + p[0], zb, cx + p[1], zb, Y + oh, Y + bh, p[0] / 4, p[1] / 4, oh / 4, bh / 4).wall(cx + p[1], za, cx + p[0], za, Y + oh, Y + bh, p[1] / 4, p[0] / 4, oh / 4, bh / 4);
        g.solid(0x8a2c22).bottom(cx + p[0], za, cx + p[1], zb, Y + oh);
        g.solid(0x9a3226).wall(cx + p[0] + 0.08, za + 0.4 + hw, cx + p[0] + 0.08, za + 0.4, Y, Y + oh - 0.1).wall(cx + p[1] - 0.08, za + 0.4, cx + p[1] - 0.08, za + 0.4 + hw, Y, Y + oh - 0.1);
      }
      g.lay(L.plaza).c(0xffffff).top(cx - 16, za, cx + 16, zb, Y + bh, 4); g.solid(0xd9d2c4); W.parapet(g, cx - 16, za, cx + 16, zb, Y + bh, 0.9, 0.4);
      hall(cx, gz, 23, 6.2, { y: Y + bh, base: 0, H: 3.4, tiers: 2, bay: 3.3, ov: 2.0, noCol: true, seed: 5 });
      W.signQ(g, T.plain('h', 'pal_gate', '새빛문', '#17130f', '#f1dfa0'), cx, Y + bh + 1.5, gz + 3.16, 4.4, 1.1, 0, 1, M.PLAIN);
      for (const s of [-1, 1]) {   // 돌짐승 한 쌍
        const sx = cx + s * 21, sz = I.z1 - 1.3;
        g.solid(0xcfc9bc).cbox(sx, Y, sz, 1.7, 1.1, 1.3); g.lay(0, M.FLAT).c(0xd6d0c2).blobS(sx, Y + 1.9, sz - 0.1, 0.85, 0.95, 0.2, 7 + s).blobS(sx, Y + 2.75, sz + 0.35, 0.5, 1, 0.2, 9 + s); g.lay(0, 0);
        C.addBox(sx - 0.85, sz - 0.65, sx + 0.85, sz + 0.65, Y, Y + 2.6, false);
      }
      W.glow.push(cx, Y + 5.6, zb + 1.5, 6, 255, 200, 140, 0); W.pool(g, cx, Y, zb + 5, 16, 0xffd9a8, 150);
      use(cx - 18, za - 2, cx + 18, zb + 2);
    }
    const zM = zS - 64, zT = zM - 58, cw = 58, zC = zT - 46;
    // 박석 깔린 길과 마당
    { const g = W.gb(cx, zm); g.decal().lay(L.plaza).c(0xf6f1e6, 255);
      g.topUV(cx - 5, zM + 3.2, cx + 5, zS - 6.5, Y + 0.012, (cx - 5) / 4, zM / 4, (cx + 5) / 4, zS / 4);
      g.topUV(cx - cw, zC, cx + cw, zM - 2, Y + 0.012, (cx - cw) / 4, zC / 4, (cx + cw) / 4, zM / 4);
      g.topUV(cx - 4, zN + 8, cx + 4, zC - 4, Y + 0.012, (cx - 4) / 4, zN / 4, (cx + 4) / 4, zC / 4); g.opaque(); }
    // 행각 (마당을 두른 긴 집)
    const corr = (x0, z0, x1, z1) => {
      const g = W.gb((x0 + x1) / 2, (z0 + z1) / 2), ax = (x1 - x0) >= (z1 - z0) ? 0 : 1; g.seed(9);
      g.lay(L.f_palace, M.FACADE).c(0xffffff).wallsRect(x0, z0, x1, z1, Y, Y + 3.6, 3.2, 3.6);
      g.solid(0x7a4f36).bottom(x0 - 0.9, z0 - 0.9, x1 + 0.9, z1 + 0.9, Y + 3.6); g.lay(L.rooftile).c(0xffffff).gable(x0 - 0.9, z0 - 0.9, x1 + 0.9, z1 + 0.9, Y + 3.6, 1.7, ax, 5);
      C.addBox(x0, z0, x1, z1, Y, Y + 5);
    };
    corr(cx - cw - 4, zM - 2, cx - 9, zM + 2); corr(cx + 9, zM - 2, cx + cw + 4, zM + 2);
    corr(cx - cw - 4, zC, cx - cw, zM - 2); corr(cx + cw, zC, cx + cw + 4, zM - 2);
    corr(cx - cw - 4, zC - 4, cx - 7, zC); corr(cx + 7, zC - 4, cx + cw + 4, zC);
    use(cx - cw - 6, zC - 6, cx + cw + 6, zM + 5);
    // 중문 '밝은문'
    {
      const g = W.gb(cx, zM), za = zM - 3.2, zb = zM + 3.2;
      for (const s of [-1, 1]) { const x0 = s < 0 ? cx - 9 : cx + 2.8, x1 = s < 0 ? cx - 2.8 : cx + 9; g.seed(5); g.lay(L.f_palace, M.FACADE).c(0xffffff).wallsRect(x0, za, x1, zb, Y, Y + 5, 3.1, 5); C.addBox(x0, za, x1, zb, Y, Y + 7); }
      g.solid(0x8a2c22).bottom(cx - 2.8, za, cx + 2.8, zb, Y + 4.2); g.solid(0x1f5a48).wall(cx - 2.8, zb, cx + 2.8, zb, Y + 4.2, Y + 5).wall(cx + 2.8, za, cx - 2.8, za, Y + 4.2, Y + 5);
      kiwa(g, cx - 9, za, cx + 9, zb, Y + 5, 4.4, 0, 2.2);
      W.signQ(g, T.plain('h', 'pal_mid', '밝은문', '#17130f', '#f1dfa0'), cx, Y + 4.24, zb + 0.06, 2.8, 0.7, 0, 1, M.PLAIN);
    }
    // 정전 '밝은전': 이중 월대 위의 중층 전각
    {
      const g = W.gb(cx, zT);
      tbox(g, L.stonewall, 0xf0ece2, cx - 31, zT - 22, cx + 31, zT + 22, Y, Y + 0.5, 4, L.plaza); C.decks.push({ x0: cx - 31, x1: cx + 31, z0: zT - 22, z1: zT + 22, y: () => Y + 0.5 });
      tbox(g, L.stonewall, 0xf0ece2, cx - 26, zT - 17.5, cx + 26, zT + 17.5, Y + 0.5, Y + 1.0, 4, L.plaza); C.decks.push({ x0: cx - 26, x1: cx + 26, z0: zT - 17.5, z1: zT + 17.5, y: () => Y + 1.0 });
      const h = hall(cx, zT, 34, 21, { y: Y + 1.0, base: 0, H: 6.4, tiers: 2, bay: 3.4, ov: 2.8, seed: 2 });
      W.signQ(g, T.plain('h', 'pal_main', '밝은전', '#17130f', '#f1dfa0'), cx, h.up[4] + 1.6, h.up[3] + 0.07, 4.8, 1.2, 0, 1, M.PLAIN);
      for (let k = 0; k < 9; k++) for (const s of [-1, 1]) g.solid(0xd8d2c6).cbox(cx + s * 7.5, Y, zT + 25.5 + k * 3, 0.34, 0.55, 0.34);   // 품계석
      for (const s of [-1, 1]) { lantern(g, cx + s * 14, zT + 24); W.glow.push(cx + s * 12, Y + 5, zT + 12.5, 5, 255, 200, 140, 0); }
      W.pool(g, cx, Y, zT + 26, 30, 0xffd9a8, 120);
    }
    // 뒤쪽 전각들
    const zR = zC - 36;
    for (const q of [[-50, 2, 26, 11], [0, -4, 30, 13], [50, 2, 26, 11]]) { const h = hall(cx + q[0], zR + q[1], q[2], q[3], { base: 0.45, H: 4.4, bay: 3.2, seed: 40 + q[0] }); use(h.x0 - 3, h.z0 - 3, h.x1 + 3, h.z1 + 3); W.glow.push(cx + q[0], Y + 3.6, zR + q[1] + q[3] / 2 + 1.5, 3, 255, 196, 130, 0); }
    // 서쪽 연못과 누각 '연지루'
    {
      const px0 = xW + 44, px1 = xW + 140, pz0 = zm - 34, pz1 = zm + 34, mx = (px0 + px1) / 2, mz = (pz0 + pz1) / 2, g = W.gb(mx, mz);
      pond(g, px0, pz0, px1, pz1); use(px0 - 2, pz0 - 2, px1 + 2, pz1 + 2);
      tbox(g, L.stonewall, 0xe6dfd0, mx - 13, mz - 9, mx + 13, mz + 9, Y, Y + 0.75, 4, L.plaza);
      g.solid(0xcfc9bc); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) g.cyl(mx - 10 + i * 4, Y + 0.75, mz - 6 + j * 4, 0.36, 2.9, 6, 0.36, 0);
      g.lay(L.wood).c(0x9a6a44).box(mx - 11.2, Y + 3.65, mz - 7.2, mx + 11.2, Y + 3.95, mz + 7.2, 63);
      g.solid(0x8e2f24); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if (i === 0 || i === 5 || j === 0 || j === 3) g.cyl(mx - 10 + i * 4, Y + 3.95, mz - 6 + j * 4, 0.22, 3.1, 6, 0.22, 0);
      g.solid(0x1f5a48).box(mx - 10.6, Y + 7.05, mz - 6.6, mx + 10.6, Y + 7.35, mz + 6.6, 62);
      kiwa(g, mx - 10.6, mz - 6.6, mx + 10.6, mz + 6.6, Y + 7.35, 4.6, 0, 2.4);
      W.signQ(g, T.plain('h', 'pal_lake', '연지루', '#17130f', '#f1dfa0'), mx, Y + 6.1, mz + 6.75, 3.2, 0.8, 0, 1, M.PLAIN);
      for (let k = 0; k < 34; k++) { const lx = R.range(px0 + 3, px1 - 3), lz = R.range(pz0 + 3, pz1 - 3); if (Math.abs(lx - mx) < 15 && Math.abs(lz - mz) < 11) continue; g.solid(0x4f9a52).prism(lx, Y + 0.3, lz, R.range(0.5, 0.9), 0.03, 7, 0.6); if (k % 4 === 0) { g.lay(0, M.FLAT).c(0xf6a8c8).blobS(lx, Y + 0.5, lz, 0.25, 1, 0.2, k); g.lay(0, 0); } }
      W.glow.push(mx, Y + 6, mz, 6, 255, 196, 130, 0); W.glow.push(mx, Y + 2, mz + 9.5, 3, 255, 196, 130, 0);
    }
    // 동쪽 후원: 정자와 작은 전각
    { const px = xE - 86, pz = zm + 22; W.pavilion(W.gb(px, pz), px, Y, pz, 4.4, R); use(px - 8, pz - 8, px + 8, pz + 8);
      for (const q of [[-52, -38, 22, 10], [-118, -44, 18, 9], [-70, 62, 20, 9]]) { const h = hall(xE + q[0], zm + q[1], q[2], q[3], { base: 0.4, H: 4.1, seed: 70 + q[0] }); use(h.x0 - 3, h.z0 - 3, h.x1 + 3, h.z1 + 3); } }
    // 석등과 나무
    for (let z = zM + 12; z < zS - 16; z += 13) for (const s of [-1, 1]) lantern(W.gb(cx, z), cx + s * 7, z);
    for (let k = 0; k < 330; k++) {
      const tx = R.range(xW + 4, xE - 4), tz = R.range(zN + 4, zS - 4);
      if (Math.abs(tx - cx) < 9 || (tz > zM - 4 && Math.abs(tx - cx) < 49) || !free(tx, tz, 3.5)) continue;
      W.tree(W.gb(tx, tz), tx, Y, tz, R.pick(['pine', 'pine', 'maple', 'cherry', 'zelkova', 'ginkgo']), R, R.range(0.9, 1.25));
    }
    for (let k = 0; k < 10; k++) { const bx = cx + (k < 5 ? -1 : 1) * (20 + (k % 5) * 4), bz = zS - 16; W.bench(W.gb(bx, bz), bx, Y, bz, 0); }
    C.pedLoops.push({ x0: cx - 44, z0: zM + 8, x1: cx + 44, z1: zS - 11, w: 2.2 }, { x0: cx - cw + 5, z0: zC + 5, x1: cx + cw - 5, z1: zM - 5.5, w: 2 });
    C.pois.landmarks.push({ x: cx, z: I.z1 + 2.5, name: '새빛궁', big: true });
    C.pois.doors.push({ x: cx + 24, z: I.z1 + 1.2, nx: 0, nz: 1, kind: 'fac' });
  };

  // ================= 돌담마을 (한옥) =================
  const SHOPS = ['돌담찻집', '한지 공방', '떡 방앗간', '한복 나들이', '매듭 공방', '달빛 주막', '옹기 가게', '전통 과자점', '붓글씨 교실', '국악 사랑방'];
  function wing(g, x0, z0, x1, z1, H, seed) {
    tbox(g, L.stonewall, 0xe4ded2, x0 - 0.45, z0 - 0.45, x1 + 0.45, z1 + 0.45, Y, Y + 0.35, 3, L.plaza);
    g.seed(seed & 255); g.lay(L.f_hanok, M.FACADE).c(0xffffff).wallsRect(x0, z0, x1, z1, Y + 0.35, Y + 0.35 + H, 2.5, H);
    kiwa(g, x0, z0, x1, z1, Y + 0.35 + H, Math.min(x1 - x0, z1 - z0) * 0.28 + 0.9, (x1 - x0) >= (z1 - z0) ? 0 : 1, 0.95);
    C.addBox(x0 - 0.45, z0 - 0.45, x1 + 0.45, z1 + 0.45, Y, Y + H + 2.2);
  }
  function hanokHouse(l, R, shop, near) {
    const g = W.gb((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2), f = l.f;
    let k = -1; for (const q of [2, 1, 3, 0]) if (f[q] === (shop ? 2 : 1)) { k = q; break; }
    if (k < 0) for (const q of [2, 1, 3, 0]) if (f[q]) { k = q; break; }
    if (k < 0) k = 2;
    const x0 = l.x0 + 0.25, x1 = l.x1 - 0.25, z0 = l.z0 + 0.25, z1 = l.z1 - 0.25, w = x1 - x0, d = z1 - z0, th = 0.55, wh = 1.9, hg = 1.25, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    const s = W.sideSeg(x0, z0, x1, z1, k), nx = s[4], nz = s[5];
    if (shop) {   // 길가의 가게 한옥: 담 없이 처마를 길 쪽으로
      const ix0 = x0 + (k === 3 ? 1.6 : 1), ix1 = x1 - (k === 1 ? 1.6 : 1), iz0 = z0 + (k === 0 ? 1.6 : 1), iz1 = z1 - (k === 2 ? 1.6 : 1);
      if (ix1 - ix0 < 5 || iz1 - iz0 < 5) return;
      wing(g, ix0, iz0, ix1, iz1, 3.3, (x0 * 7 + z0) | 0);
      const fx = k === 1 ? ix1 : k === 3 ? ix0 : mx, fz = k === 2 ? iz1 : k === 0 ? iz0 : mz, sw = Math.min(5.2, (k % 2 ? iz1 - iz0 : ix1 - ix0) - 1.5);
      W.signQ(g, T.plain('h', 'hs_' + shop, shop, '#3b2a1c', '#f3e3b8'), fx + nx * 0.5, Y + 2.55, fz + nz * 0.5, sw, sw / 4, nx, nz, M.SIGN);
      for (const q of [-1, 1]) { const lx = fx + nx * 0.9 + nz * q * (sw / 2 + 0.5), lz = fz + nz * 0.9 + nx * q * (sw / 2 + 0.5); g.lay(0, M.NIGHT).c(q < 0 ? 0xe8432f : 0x2f6fe8).cbox(lx, Y + 2.2, lz, 0.3, 0.5, 0.3, 63); W.glow.push(lx, Y + 2.4, lz, 1.5, 255, 170, 110, 0); }
      g.lay(0, 0); W.pool(g, fx + nx * 2.5, Y, fz + nz * 2.5, 5, 0xffd0a0, 150);
      C.pois.doors.push({ x: fx + nx * 1.5, z: fz + nz * 1.5, nx, nz, kind: 'comm' });
      return;
    }
    const tint = R.pick([0xe6dfd0, 0xded6c6, 0xece6da, 0xd8d0c0]);
    const wall = (ax0, az0, ax1, az1) => {
      if (ax1 - ax0 < 0.3 || az1 - az0 < 0.3) return;
      tbox(g, L.stonewall, tint, ax0, az0, ax1, az1, Y, Y + wh, 3, -1);
      g.lay(L.rooftile).c(0xffffff).gable(ax0 - 0.22, az0 - 0.22, ax1 + 0.22, az1 + 0.22, Y + wh, 0.4, (ax1 - ax0) >= (az1 - az0) ? 0 : 1, 3);
      C.addBox(ax0, az0, ax1, az1, Y, Y + wh + 0.3, false);
    };
    if (k === 0) { wall(x0, z0, mx - hg, z0 + th); wall(mx + hg, z0, x1, z0 + th); } else wall(x0, z0, x1, z0 + th);
    if (k === 2) { wall(x0, z1 - th, mx - hg, z1); wall(mx + hg, z1 - th, x1, z1); } else wall(x0, z1 - th, x1, z1);
    if (k === 3) { wall(x0, z0 + th, x0 + th, mz - hg); wall(x0, mz + hg, x0 + th, z1 - th); } else wall(x0, z0 + th, x0 + th, z1 - th);
    if (k === 1) { wall(x1 - th, z0 + th, x1, mz - hg); wall(x1 - th, mz + hg, x1, z1 - th); } else wall(x1 - th, z0 + th, x1, z1 - th);
    // 대문 (닫힌 나무 문짝 + 문 지붕)
    const gx = (s[0] + s[2]) / 2 - nx * th / 2, gz = (s[1] + s[3]) / 2 - nz * th / 2, ax = Math.abs(nz), az = Math.abs(nx);
    g.lay(L.wood).c(0x8a5a36).cbox(gx, Y, gz, ax * hg * 2 + az * 0.16, 2.25, az * hg * 2 + ax * 0.16);
    g.solid(0x4a3120).cbox(gx - ax * hg, Y, gz - az * hg, 0.3, 2.6, 0.3).cbox(gx + ax * hg, Y, gz + az * hg, 0.3, 2.6, 0.3);
    g.lay(L.rooftile).c(0xffffff).gable(gx - ax * (hg + 0.6) - az * 0.95, gz - az * (hg + 0.6) - ax * 0.95, gx + ax * (hg + 0.6) + az * 0.95, gz + az * (hg + 0.6) + ax * 0.95, Y + 2.6, 0.8, ax ? 0 : 1, 3);
    C.addBox(gx - ax * hg - az * 0.2, gz - az * hg - ax * 0.2, gx + ax * hg + az * 0.2, gz + az * hg + ax * 0.2, Y, Y + 2.4, false);
    if (near) C.pois.doors.push({ x: gx + nx * 1.5, z: gz + nz * 1.5, nx, nz, kind: 'villa' });
    // 안채(대문 맞은편) + 사랑채(옆)
    const ix0 = x0 + th + 0.9, ix1 = x1 - th - 0.9, iz0 = z0 + th + 0.9, iz1 = z1 - th - 0.9, iw = ix1 - ix0, id = iz1 - iz0;
    if (iw < 5 || id < 5) return;
    const sd = (l.x0 * 13 + l.z0 * 7) | 0, side = R() < 0.5;
    { const gy = W.gb(mx, mz); gy.decal().lay(L.dirt).c(0xffffff, 255).topUV(x0 + th, z0 + th, x1 - th, z1 - th, Y + 0.012, x0 / 5, z0 / 5, x1 / 5, z1 / 5); gy.opaque(); }
    let yx, yz;   // 마당 한가운데
    if (k % 2 === 0) {   // 대문이 남/북
      const md = clamp(id * 0.34, 4.4, 6.2), mz0 = k === 2 ? iz0 : iz1 - md; wing(g, ix0, mz0, ix1, mz0 + md, 2.9, sd);
      const rest = id - md, sw = clamp(iw * 0.3, 4, 5.4);
      if (rest > 6.5 && iw > 11) { const sx0 = side ? ix0 : ix1 - sw, sz0 = k === 2 ? iz0 + md - 0.3 : iz0 + rest * 0.3; wing(g, sx0, sz0, sx0 + sw, sz0 + rest * 0.7 + 0.3, 2.7, sd + 5); yx = side ? (ix0 + sw + ix1) / 2 : (ix0 + ix1 - sw) / 2; } else yx = mx;
      yz = k === 2 ? iz0 + md + rest * 0.5 : iz0 + rest * 0.5;
    } else {
      const md = clamp(iw * 0.34, 4.4, 6.2), mx0 = k === 1 ? ix0 : ix1 - md; wing(g, mx0, iz0, mx0 + md, iz1, 2.9, sd);
      const rest = iw - md, sw = clamp(id * 0.3, 4, 5.4);
      if (rest > 6.5 && id > 11) { const sz0 = side ? iz0 : iz1 - sw, sx0 = k === 1 ? ix0 + md - 0.3 : ix0 + rest * 0.3; wing(g, sx0, sz0, sx0 + rest * 0.7 + 0.3, sz0 + sw, 2.7, sd + 5); yz = side ? (iz0 + sw + iz1) / 2 : (iz0 + iz1 - sw) / 2; } else yz = mz;
      yx = k === 1 ? ix0 + md + rest * 0.5 : ix0 + rest * 0.5;
    }
    // 마당: 장독대, 평상, 나무
    for (let j = 0; j < 5; j++) { const jx = yx + 1.6 + (j % 3) * 0.75, jz = yz + 1.2 + ((j / 3) | 0) * 0.8, r = 0.26 + (j % 2) * 0.08; g.solid(0x5a3a2a, 90).cyl(jx, Y, jz, r * 0.7, 0.7, 7, r, 0).cyl(jx, Y + 0.7, jz, r, 0.12, 7, r * 0.5); }
    g.lay(L.wood).c(0xb98a5a).cbox(yx - 1.6, Y + 0.3, yz - 0.6, 2.0, 0.12, 1.4); g.solid(0x4a3120).cbox(yx - 1.6, Y, yz - 0.6, 1.8, 0.3, 1.2, 60);
    if (R() < 0.75) W.tree(g, yx - 0.5, Y, yz + 2.2, R.pick(['maple', 'cherry', 'pine', 'zelkova']), R, 0.7, true);
    W.glow.push(yx, Y + 2.3, yz, 1.8, 255, 190, 120, 0);
  }
  W.zoneGen.hanok = function (b, R) {
    L = T.L;
    const I = W.slab(b, L.pave, 0xeadfcb, 4);
    const sp = W.splitLots(I, R, 26, 23, 3.6, 12), cx = (I.x0 + I.x1) / 2, cz = (I.z0 + I.z1) / 2;
    // 마을 어귀 일주문 자리: 남쪽 큰길로 열린 골목 가운데 마을 한복판에 가장 가까운 것
    let ga = null, gd = 1e9;
    for (const a of sp.alleys) if (a.ax && a.z1 > I.z1 - 0.5) { const d = Math.abs((a.x0 + a.x1) / 2 - cx); if (d < gd) { gd = d; ga = a; } }
    const gx = ga ? (ga.x0 + ga.x1) / 2 : cx;
    W.perimeter(b, R, { trees: 'zelkova', pedW: 1.4, clear: (x, z) => z > I.z1 && Math.abs(x - gx) < 8 });
    let sq = null, bd = 1e9; for (const l of sp.lots) { const d = Math.hypot((l.x0 + l.x1) / 2 - cx, (l.z0 + l.z1) / 2 - cz); if (d < bd) { bd = d; sq = l; } }
    let ns = 0, ni = 0;
    for (const l of sp.lots) {
      if (l === sq) continue;
      const street = l.f[0] === 2 || l.f[1] === 2 || l.f[2] === 2 || l.f[3] === 2;
      hanokHouse(l, R, street && R() < 0.55 ? SHOPS[ns++ % SHOPS.length] : null, Math.min(l.x0 - I.x0, I.x1 - l.x1, l.z0 - I.z0, I.z1 - l.z1) < 46);
      if (l.f[0] === 1 && l.f[1] === 1 && l.f[2] === 1 && l.f[3] === 1 && (ni++ % 2 === 0)) C.pedLoops.push({ x0: l.x0 - 1.8, z0: l.z0 - 1.8, x1: l.x1 + 1.8, z1: l.z1 + 1.8, w: 0.5 });
    }
    // 마을 마당: 정자나무와 정자, 우물
    {
      const mx = (sq.x0 + sq.x1) / 2, mz = (sq.z0 + sq.z1) / 2, hw = (sq.x1 - sq.x0) / 2, hd = (sq.z1 - sq.z0) / 2, g = W.gb(mx, mz);
      g.decal().lay(L.dirt).c(0xffffff, 255).topUV(sq.x0, sq.z0, sq.x1, sq.z1, Y + 0.012, sq.x0 / 5, sq.z0 / 5, sq.x1 / 5, sq.z1 / 5); g.opaque();
      const tx = mx - hw * 0.45, tz = mz - hd * 0.35, tr = Math.min(2.4, hw * 0.3);
      W.tree(g, tx, Y, tz, 'zelkova', R, 2.1); g.solid(0xcfc9bc).prism(tx, Y, tz, tr, 0.45, 10, tr); C.addCyl(tx, tz, tr, Y, Y + 0.5);
      W.pavilion(g, mx + hw * 0.45, Y, mz + hd * 0.3, clamp(Math.min(hw, hd) * 0.3 - 0.4, 1.6, 2.6), R);
      const wx = mx - hw * 0.5, wz = mz + hd * 0.55;
      g.solid(0xbdb7aa).cyl(wx, Y, wz, 0.9, 0.8, 9, 0.9, 0); g.solid(0x1c2a33).cyl(wx, Y + 0.6, wz, 0.7, 0.02, 9); C.addCyl(wx, wz, 0.9, Y, Y + 0.9);
      W.bench(g, mx - hw * 0.82, Y, mz + 0.5, 1); W.bench(g, mx + hw * 0.1, Y, mz - hd * 0.78, 0);
      W.glow.push(mx, Y + 4, mz, 5, 255, 200, 140, 0); W.pool(g, mx, Y, mz, 12, 0xffd9a8, 150);
      C.pois.landmarks.push({ x: mx, z: mz, name: '돌담마을 정자나무' });
    }
    // 골목 청사초롱
    let li = 0;
    for (const a of sp.alleys) {
      const len = a.ax ? (a.z1 - a.z0) : (a.x1 - a.x0);
      for (let q = 7; q < len - 4; q += 15, li++) {
        const x = a.ax ? a.x0 + 0.35 : a.x0 + q, z = a.ax ? a.z0 + q : a.z0 + 0.35, g = W.gb(x, z);
        g.solid(0x4a3120).cyl(x, Y, z, 0.06, 2.9, 4, 0.05, 0).box(x - (a.ax ? 0 : 0.03), Y + 2.75, z - (a.ax ? 0.03 : 0), x + (a.ax ? 0.7 : 0.03), Y + 2.85, z + (a.ax ? 0.03 : 0.7));
        const lx = x + (a.ax ? 0.6 : 0), lz = z + (a.ax ? 0 : 0.6);
        g.lay(0, M.NIGHT).c(li % 2 ? 0xe8432f : 0x2f6fe8).cbox(lx, Y + 2.2, lz, 0.28, 0.5, 0.28, 63); g.lay(0, 0);
        W.glow.push(lx, Y + 2.4, lz, 1.6, 255, 170, 110, 0); W.pool(g, lx, Y, lz, 5.5, 0xffc890, 150);
      }
    }
    // 마을 어귀 일주문: 남쪽 큰길로 열린 골목 위에 세운다
    if (ga) {
      const gz = I.z1 - 0.9, g = W.gb(gx, gz), xa = ga.x0 - 0.3, xb = ga.x1 + 0.3;
      g.solid(0x8e2f24).cbox(xa, Y, gz, 0.5, 4.6, 0.5).cbox(xb, Y, gz, 0.5, 4.6, 0.5); C.addCyl(xa, gz, 0.35, Y, Y + 4.6); C.addCyl(xb, gz, 0.35, Y, Y + 4.6);
      g.solid(0x1f5a48).box(xa - 0.5, Y + 4.2, gz - 0.2, xb + 0.5, Y + 4.6, gz + 0.2, 63);
      kiwa(g, xa - 0.6, gz - 0.7, xb + 0.6, gz + 0.7, Y + 4.6, 1.5, 0, 0.9);
      W.signQ(g, T.plain('h', 'hanokgate', '돌담마을', '#17130f', '#f1dfa0'), gx, Y + 3.3, gz, Math.min(3.4, ga.x1 - ga.x0 - 0.3), 0.85, 0, 1, M.SIGN, true);
      W.glow.push(gx, Y + 3.0, gz + 1.0, 3, 255, 200, 140, 0); W.pool(g, gx, Y, gz + 2, 7, 0xffd9a8, 150);
    }
    C.pois.landmarks.push({ x: gx, z: I.z1 + 2, name: '돌담마을', big: true });
  };

  // ================= 한울대학교 =================
  function discUV(g, cx, y, cz, r, seg, s) {
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * PI * 2, a1 = (i + 1) / seg * PI * 2, x0 = cx + Math.cos(a0) * r, z0 = cz + Math.sin(a0) * r, x1 = cx + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
      g.tri(cx, y, cz, x1, y, z1, x0, y, z0, cx / s, cz / s, x1 / s, z1 / s, x0 / s, z0 / s);
    }
  }
  W.zoneGen.campus = function (b, R) {
    L = T.L;
    const I = W.slab(b, L.grass, 0xffffff, 6);
    const cx = (I.x0 + I.x1) / 2, zN = I.z0, zS = I.z1, zP = zN + 62, zQ = (zN + zS) / 2 + 9, zR = zS - 39, used = [];
    W.perimeter(b, R, { trees: 'ginkgo', pedW: 1.5, clear: (x, z) => (x > I.x1 && Math.abs(z - (zS - 23.5)) < 7) || (z > I.z1 && x > cx - 28 && x < cx + 12) });
    const use = (x0, z0, x1, z1) => used.push([x0, z0, x1, z1]);
    const free = (x, z, m) => { for (const u of used) if (x > u[0] - m && x < u[2] + m && z > u[1] - m && z < u[3] + m) return false; return true; };
    const brick = [0xa85a44, 0x9a4f3c, 0xb06a50];
    const path = (x0, z0, x1, z1) => { const g = W.gb((x0 + x1) / 2, (z0 + z1) / 2); g.decal().lay(L.pave).c(0xf2ead8, 255).topUV(x0, z0, x1, z1, Y + 0.012, x0 / 4, z0 / 4, x1 / 4, z1 / 4); g.opaque(); use(x0, z0, x1, z1); };
    // 은행나무길(남북), 가로지르는 길(동서), 강의동 앞길
    path(cx - 4.5, zN + 46.5, cx + 4.5, zS); path(I.x0, zQ - 3, I.x1, zQ + 3);
    path(cx - 96, zP - 3, cx - 90, zR + 3); path(cx + 90, zP - 3, cx + 96, zR + 3);
    path(cx - 90, zP - 3, cx + 90, zP + 3); path(cx - 90, zR - 3, cx + 90, zR + 3);
    use(cx - 10, zN + 46, cx + 10, zS);
    // 가운데 둥근 광장과 동상
    {
      const g = W.gb(cx, zQ), sz = zQ - 9.5; g.decal().lay(L.plaza).c(0xffffff, 255); discUV(g, cx, Y + 0.02, zQ, 15, 28, 4); g.opaque();
      g.solid(0xcfc9bc).prism(cx, Y, sz, 3.0, 1.6, 8, 3.0, PI / 8); g.solid(0x5a6a5a, 120).prism(cx, Y + 1.6, sz, 1.0, 4.2, 6, 0.5);
      g.lay(0, M.FLAT).c(0x66786a).blobS(cx, Y + 6.5, sz, 1.1, 1, 0.25, 3); g.lay(0, 0); C.addCyl(cx, sz, 3.0, Y, Y + 3);
      W.signQ(g, T.plain('h', 'hanul_statue', '배워서 남 주자', '#cfc9bc', '#3a3a36'), cx, Y + 0.55, sz + 2.79, 2.2, 0.55, 0, 1, M.PLAIN);
      W.glow.push(cx, Y + 4, sz + 3.8, 3, 255, 220, 170, 0);
      use(cx - 16, zQ - 16, cx + 16, zQ + 16);
    }
    for (let i = 0; ; i++) {
      const z = zN + 70 + i * 9; if (z >= zS - 6) break;
      if (Math.abs(z - zQ) < 17 || Math.abs(z - zR) < 5) continue;
      for (const s of [-1, 1]) { const tx = cx + s * 6.4; if (i % 4 === 2) W.lamp(W.gb(tx, z), tx, Y, z, -s, 0, 5.5, 1, true); else W.tree(W.gb(tx, z), tx, Y, z, 'ginkgo', R, 1.15); }
    }
    // 본관 + 시계탑
    {
      const z0 = zN + 20, z1 = zN + 40, g = W.gb(cx, z0), col = brick[0], tz = z0 + 10;
      block(g, cx - 34, z0, cx - 6, z1, 15.6, L.f_brick, col, 2.7, 3.9, { seed: 21 }); block(g, cx + 6, z0, cx + 34, z1, 15.6, L.f_brick, col, 2.7, 3.9, { seed: 22 });
      block(g, cx - 6, z0 - 2, cx + 6, z1 + 2, 19.5, L.f_brick, col, 2.4, 3.9, { seed: 23 });
      block(g, cx - 5.6, tz - 5.6, cx + 5.6, tz + 5.6, 11.7, L.f_brick, col, 2.24, 3.9, { y: Y + 19.5, seed: 24, noRoof: true, noCol: true });
      g.solid(0x2f5a4a, 60).prism(cx, Y + 31.2, tz, 8.77, 8, 4, 0.2, PI / 4); g.solid(0x24443a).bottom(cx - 6.2, tz - 6.2, cx + 6.2, tz + 6.2, Y + 31.2);
      g.solid(0xd9b24a, 160).cyl(cx, Y + 39.2, tz, 0.12, 3, 5, 0.03);
      const ck = clockRec(); for (const n of [[0, 1], [1, 0], [0, -1], [-1, 0]]) W.signQ(g, ck, cx + n[0] * 5.66, Y + 22.5, tz + n[1] * 5.66, 5.2, 5.2, n[0], n[1], M.SIGN);
      g.solid(0xe9e4d8).box(cx - 9, Y, z1 + 2, cx + 9, Y + 0.5, z1 + 6.5).box(cx - 9, Y + 5.4, z1 + 2, cx + 9, Y + 6, z1 + 6.5, 63);
      for (let i = 0; i < 4; i++) { g.solid(0xf1ede4).cyl(cx - 7.5 + i * 5, Y + 0.5, z1 + 5.6, 0.45, 4.9, 8, 0.4, 0); C.addCyl(cx - 7.5 + i * 5, z1 + 5.6, 0.5, Y, Y + 5); }
      C.decks.push({ x0: cx - 9, x1: cx + 9, z0: z1 + 2, z1: z1 + 6.5, y: () => Y + 0.5 });
      W.signQ(g, T.plain('big', 'hanul_main', '한울대학교', '#7a1a1a', '#ffe9c2', 'HANUL UNIVERSITY · 본관'), cx, Y + 6.6, z1 + 2.06, 9.6, 2.4, 0, 1, M.SIGN);
      W.glow.push(cx, Y + 26, tz + 7, 7, 255, 220, 170, 0); W.pool(g, cx, Y, z1 + 12, 18, 0xffe2b8, 140);
      C.pois.doors.push({ x: cx, z: z1 + 8, nx: 0, nz: 1, kind: 'office' }); use(cx - 37, z0 - 4, cx + 37, z1 + 9);
    }
    // 강의동들 (문은 캠퍼스 길 쪽)
    const bld = (x0, z0, x1, z1, fl, lay, tint, name, key, side) => {
      const g = W.gb((x0 + x1) / 2, (z0 + z1) / 2), H = fl * 3.9, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      block(g, x0, z0, x1, z1, H, lay, tint, 2.7, 3.9);
      const fx = side === 'e' ? x1 : side === 'w' ? x0 : mx, fz = side === 's' ? z1 : side === 'n' ? z0 : mz, nx = side === 'e' ? 1 : side === 'w' ? -1 : 0, nz = side === 's' ? 1 : side === 'n' ? -1 : 0;
      g.solid(0xe9e4d8).cbox(fx + nx * 1.6, Y + 3.3, fz + nz * 1.6, 3.2 + Math.abs(nz) * 6, 0.35, 3.2 + Math.abs(nx) * 6, 63);
      for (const q of [-1, 1]) { const qx = fx + nx * 2.9 + Math.abs(nz) * q * 4.2, qz = fz + nz * 2.9 + Math.abs(nx) * q * 4.2; g.solid(0xd9d4c8).cbox(qx, Y, qz, 0.3, 3.3, 0.3, 60); C.addCyl(qx, qz, 0.2, Y, Y + 3.3); }
      W.signQ(g, T.plain('h', key, name, '#f3ead8', '#7a2a1a'), fx + nx * 0.06, Y + 4.1, fz + nz * 0.06, 6.4, 1.6, nx, nz, M.SIGN);
      W.glow.push(fx + nx * 3.7, Y + 3.0, fz + nz * 3.7, 3, 255, 220, 170, 0);
      C.pois.doors.push({ x: fx + nx * 4.2, z: fz + nz * 4.2, nx, nz, kind: 'office' }); use(x0 - 4, z0 - 4, x1 + 4, z1 + 4);
    };
    bld(cx - 128, zN + 70, cx - 100, zN + 122, 5, L.f_glassC, 0xffffff, '중앙도서관', 'hanul_lib', 'e');
    bld(cx + 100, zN + 70, cx + 130, zN + 124, 6, L.f_office, 0xd6d0c4, '공학관', 'hanul_eng', 'w');
    bld(cx - 132, zQ + 17, cx - 100, zQ + 69, 4, L.f_brick, brick[1], '인문관', 'hanul_hum', 'e');
    bld(cx + 100, zQ + 17, cx + 126, zQ + 61, 3, L.f_brick, brick[2], '학생회관', 'hanul_stu', 'w');
    bld(cx - 80, zN + 14, cx - 46, zN + 44, 4, L.f_brick, brick[2], '음악관', 'hanul_mus', 's');
    // 체육관 (둥근 지붕)
    {
      const x0 = cx + 50, x1 = cx + 88, z0 = zN + 12, z1 = zN + 46, g = W.gb((x0 + x1) / 2, (z0 + z1) / 2);
      block(g, x0, z0, x1, z1, 8, L.f_concrete, 0xe6e2d8, 3.2, 4, { noRoof: true });
      vaultZ(g, x0 - 0.5, x1 + 0.5, z0 - 0.5, z1 + 0.5, Y + 8, 7, 8, L.metal, 0xbcd0dc); vaultEnds(g, x0 - 0.5, x1 + 0.5, z0 - 0.5, z1 + 0.5, Y + 8, 7, 8, 0xd9dde0);
      g.solid(0x8a9198).bottom(x0 - 0.5, z0 - 0.5, x1 + 0.5, z1 + 0.5, Y + 8);
      W.signQ(g, T.plain('h', 'hanul_gym', '한울 체육관', '#f3ead8', '#7a2a1a'), (x0 + x1) / 2, Y + 4.4, z1 + 0.08, 7, 1.75, 0, 1, M.SIGN); use(x0 - 3, z0 - 3, x1 + 3, z1 + 3);
      C.pois.doors.push({ x: (x0 + x1) / 2, z: z1 + 2, nx: 0, nz: 1, kind: 'office' });
    }
    // 운동장: 트랙 + 잔디 + 골대 + 스탠드
    {
      const fx = cx + 48, fz = zN + 99, g = W.gb(fx, fz); g.decal().lay(L.white).c(0xb0563e, 255); ellDisc(g, fx, Y + 0.015, fz, 34, 24, 28);
      g.c(0x55a047, 255).topUV(fx - 22, fz - 13, fx + 22, fz + 13, Y + 0.02, 0, 0, 1, 1); g.c(0xf2f2ee, 235);
      for (const q of [[-22, -13, 22, -12.8], [-22, 12.8, 22, 13], [-22, -13, -21.8, 13], [21.8, -13, 22, 13], [-0.1, -13, 0.1, 13]]) g.topUV(fx + q[0], fz + q[1], fx + q[2], fz + q[3], Y + 0.03, 0, 0, 1, 1);
      g.opaque();
      for (const s of [-1, 1]) { const px = fx + s * 22; g.solid(0xf4f4f4).cbox(px, Y, fz - 3, 0.12, 2.4, 0.12).cbox(px, Y, fz + 3, 0.12, 2.4, 0.12).box(px - 0.06, Y + 2.34, fz - 3, px + 0.06, Y + 2.46, fz + 3); C.addCyl(px, fz - 3, 0.12, Y, Y + 2.4); C.addCyl(px, fz + 3, 0.12, Y, Y + 2.4); }
      g.solid(0xb9bcc0).box(fx - 22, Y, fz + 24.5, fx + 22, Y + 0.6, fz + 27.5).box(fx - 22, Y + 0.6, fz + 25.5, fx + 22, Y + 1.2, fz + 27.5).box(fx - 22, Y + 1.2, fz + 26.5, fx + 22, Y + 1.8, fz + 27.5); C.addBox(fx - 22, fz + 24.5, fx + 22, fz + 27.5, Y, Y + 1.8, false);
      use(fx - 36, fz - 26, fx + 36, fz + 29.5);
    }
    // 연못
    { const g = W.gb(cx - 50, zN + 97); pond(g, cx - 70, zN + 82, cx - 30, zN + 112, 0x4a8a94); use(cx - 72, zN + 80, cx - 28, zN + 114);
      for (const q of [[-50, 78.6, 0], [-50, 115.4, 0], [-74, 97, 1], [-26, 97, 1]]) W.bench(g, cx + q[0], Y, zN + q[1], q[2]);
      W.glow.push(cx - 50, Y + 2.2, zN + 97, 4, 200, 230, 255, 0); }
    // 정문: 벽돌 문기둥 + 이름 벽 + 축제 현수막
    {
      const g = W.gb(cx, zS);
      for (const s of [-1, 1]) { tbox(g, L.brickwall, 0xffffff, cx + s * 9 - 1.3, zS - 2.9, cx + s * 9 + 1.3, zS - 0.3, Y, Y + 7.5, 4); g.solid(0xe9e4d8).cbox(cx + s * 9, Y + 7.5, zS - 1.6, 3.2, 0.5, 3.2, 63); C.addBox(cx + s * 9 - 1.3, zS - 2.9, cx + s * 9 + 1.3, zS - 0.3, Y, Y + 8); W.glow.push(cx + s * 9, Y + 8.5, zS - 1.6, 3, 255, 220, 170, 0); }
      tbox(g, L.brickwall, 0xffffff, cx - 26, zS - 2.2, cx - 11, zS - 1.2, Y, Y + 2.8, 4); C.addBox(cx - 26, zS - 2.2, cx - 11, zS - 1.2, Y, Y + 2.8, false);
      W.signQ(g, T.plain('big', 'hanul_gate', '한울대학교', '#7a1a1a', '#ffe9c2', 'HANUL UNIVERSITY'), cx - 18.5, Y + 0.5, zS - 1.14, 8, 2.0, 0, 1, M.SIGN);
      const bn = T.plain('wide', 'hanul_fest', '봄 축제 한울제 · 다 함께 놀자!', '#ffffff', '#1f5fbf');
      g.solid(0x4a4f57).cyl(cx - 5.7, Y, zS - 18, 0.08, 6, 5, 0.08, 0).cyl(cx + 5.7, Y, zS - 18, 0.08, 6, 5, 0.08, 0); W.signQ(g, bn, cx, Y + 4.5, zS - 18, 11.2, 1.4, 0, 1, M.PLAIN, true);
      C.addCyl(cx - 5.7, zS - 18, 0.15, Y, Y + 6); C.addCyl(cx + 5.7, zS - 18, 0.15, Y, Y + 6);
    }
    // 주차장(동쪽 길에서 들어온다) + 편의점
    { const g = W.gb(cx + 64, zS - 23), ex = I.x1 + b.sw.e;
      g.decal().lay(L.asphalt).c(0xd4d4d4, 255).topUV(cx + 40, zS - 27, ex, zS - 20, Y + 0.012, (cx + 40) / 8, (zS - 27) / 8, ex / 8, (zS - 20) / 8); g.opaque();
      parkRow(g, cx + 40, cx + 88, zS - 20, R, 1, null, 0.4); parkRow(g, cx + 40, cx + 88, zS - 27, R, -1, null, 0.4); use(cx + 36, zS - 34, I.x1, zS - 13);
      W.lamp(g, cx + 38.5, Y, zS - 23.5, 1, 0, 7, 1.6);
      W.building({ x0: cx - 74, z0: zS - 30, x1: cx - 56, z1: zS - 16, f: [0, 0, 2, 0] }, R, { type: 'comm', fl: [1, 2], store: true, district: '한울대', neon: false }); use(cx - 76, zS - 32, cx - 54, zS - 10);
      path(cx - 68, zS - 16, cx - 62, zS); }
    for (let k = 0; k < 230; k++) {
      const tx = R.range(I.x0 + 4, I.x1 - 4), tz = R.range(I.z0 + 4, I.z1 - 4); if (!free(tx, tz, 3.2)) continue;
      W.tree(W.gb(tx, tz), tx, Y, tz, R.pick(['cherry', 'zelkova', 'zelkova', 'maple', 'pine', 'ginkgo']), R, R.range(0.9, 1.2));
    }
    for (const z of [84.5, 110.5, 164.5, 191.5]) for (const s of [-1, 1]) W.bench(W.gb(cx + s * 8.6, zN + z), cx + s * 8.6, Y, zN + z, 1);
    for (const s of [-1, 1]) {
      for (const z of [zN + 66, zQ - 8, zQ + 12, zR - 4]) W.lamp(W.gb(cx + s * 97, z), cx + s * 97, Y, z, -s, 0, 5.5, 1, true);
      W.lamp(W.gb(cx + s * 45, zQ + 3.8), cx + s * 45, Y, zQ + 3.8, 0, -1, 5.5, 1, true);
    }
    C.pedLoops.push({ x0: cx - 93, z0: zP, x1: cx + 93, z1: zQ, w: 1.6 }, { x0: cx - 93, z0: zQ, x1: cx + 93, z1: zR, w: 1.6 });
    C.pois.landmarks.push({ x: cx, z: I.z1 + 2.5, name: '한울대학교', big: true });
  };

  // ================= 중앙역 =================
  function train(g, x, z0, cars, body, stripe, dir) {
    const CL = 22, hw = 1.45;
    for (let c = 0; c < cars; c++) {
      const za = z0 + c * (CL + 0.7), zb = za + CL, first = c === 0, lastC = c === cars - 1;
      g.solid(0x2a2d33).box(x - 1.2, Y + 0.25, za + 2, x + 1.2, Y + 1.0, za + 5.5, 60).box(x - 1.2, Y + 0.25, zb - 5.5, x + 1.2, Y + 1.0, zb - 2, 60);
      g.solid(body, 150).box(x - hw, Y + 1.0, za, x + hw, Y + 3.7, zb, 63);
      g.solid(0x1d2a38, 220).box(x - hw - 0.02, Y + 2.2, za + 1.4, x + hw + 0.02, Y + 3.05, zb - 1.4, 12);
      g.solid(stripe).box(x - hw - 0.02, Y + 1.5, za + 0.2, x + hw + 0.02, Y + 1.8, zb - 0.2, 12);
      g.solid(0xcfd4d8).box(x - 0.9, Y + 3.7, za + 3, x + 0.9, Y + 3.95, zb - 3);
      for (const e of [[first, za, -1], [lastC, zb, 1]]) if (e[0]) {   // 유선형 앞머리
        const zn = e[1] + e[2] * 5.5, s = e[2];
        g.solid(body, 150);
        const A = [[x - hw, Y + 1.0], [x + hw, Y + 1.0], [x + hw, Y + 3.7], [x - hw, Y + 3.7]], B = [[x - 0.7, Y + 1.0], [x + 0.7, Y + 1.0], [x + 0.5, Y + 2.0], [x - 0.5, Y + 2.0]];
        for (let i = 0; i < 4; i++) { const a = A[i], a2 = A[(i + 1) % 4], b2 = B[(i + 1) % 4], bq = B[i]; if (s > 0) g.quad(a2[0], a2[1], e[1], a[0], a[1], e[1], bq[0], bq[1], zn, b2[0], b2[1], zn); else g.quad(a[0], a[1], e[1], a2[0], a2[1], e[1], b2[0], b2[1], zn, bq[0], bq[1], zn); }
        if (s > 0) g.quad(B[1][0], B[1][1], zn, B[0][0], B[0][1], zn, B[3][0], B[3][1], zn, B[2][0], B[2][1], zn); else g.quad(B[0][0], B[0][1], zn, B[1][0], B[1][1], zn, B[2][0], B[2][1], zn, B[3][0], B[3][1], zn);
        g.lay(0, M.NIGHT).c(0xfff2c8).cbox(x, Y + 1.25, zn + s * 0.02, 1.0, 0.25, 0.06, 63); g.lay(0, 0);
        W.glow.push(x, Y + 1.4, zn + s * 0.3, 2.6, 255, 240, 200, 0);
      }
    }
    C.addBox(x - hw, z0 - 5.5, x + hw, z0 + cars * (CL + 0.7) + 5, Y, Y + 4);
  }
  W.zoneGen.station = function (b, R) {
    L = T.L;
    const I = W.slab(b, L.plaza, 0xdbd6cc, 4); W.perimeter(b, R, { trees: 'zelkova', pedW: 2.2, clear: (x, z) => x > I.x1 && z < I.z0 + 30 });
    const cz = (I.z0 + I.z1) / 2, tx0 = I.x0 + 3, tx1 = tx0 + 74, zA = I.z0 + 14, zB = I.z1 - 6, zX = zB - 10, PY = Y + 0.55;
    const hx0 = tx1 + 2, hx1 = hx0 + 52, hz0 = cz - 84, hz1 = cz + 84;
    // --- 선로와 승강장 ---
    {
      const g = W.gb((tx0 + tx1) / 2, cz);
      g.decal().lay(L.rock).c(0xc9c2b4, 255).topUV(tx0 - 0.5, zA, tx1 + 0.5, zB + 0.4, Y + 0.012, tx0 / 5, zA / 5, tx1 / 5, zB / 5); g.opaque();
      const TR = [6, 13.8, 27.7, 37.8, 51.7, 61.8], PF = [[15.5, 26], [39.5, 50], [63.5, 74]];
      for (const t of TR) {
        const x = tx0 + t; g.decal().lay(L.wood).c(0x8a7a66, 255).quad(x + 1.3, Y + 0.02, zB, x + 1.3, Y + 0.02, zA, x - 1.3, Y + 0.02, zA, x - 1.3, Y + 0.02, zB, 0, 0, (zB - zA) / 4.8, 1); g.opaque();
        g.solid(0x6f7378, 200).box(x - 0.79, Y, zA, x - 0.67, Y + 0.16, zB, 61).box(x + 0.67, Y, zA, x + 0.79, Y + 0.16, zB, 61);
        g.solid(0xd8362c).cbox(x, Y, zB - 0.6, 2.4, 1.1, 0.6); g.solid(0xf2c12e).cbox(x, Y + 1.1, zB - 0.6, 2.4, 0.2, 0.7); C.addBox(x - 1.2, zB - 0.9, x + 1.2, zB - 0.3, Y, Y + 1.3, false);
      }
      // 건널목: 승강장 남쪽 끝 ↔ 광장
      g.decal().lay(L.concrete).c(0xd8d4c8, 255).topUV(tx0 + 15.5, zX - 2, tx1 + 0.5, zX + 2, Y + 0.03, (tx0 + 15.5) / 5, (zX - 2) / 5, (tx1 + 0.5) / 5, (zX + 2) / 5);
      g.lay(L.white).c(0xf2c12e, 240).topUV(tx0 + 15.5, zX - 2, tx1 + 0.5, zX - 1.8, Y + 0.04, 0, 0, 1, 1).topUV(tx0 + 15.5, zX + 1.8, tx1 + 0.5, zX + 2, Y + 0.04, 0, 0, 1, 1); g.opaque();
      PF.forEach((pf, pi) => {   // 승강장 + 나비 지붕 + 계단실
        const x0 = tx0 + pf[0], x1 = tx0 + pf[1], z0 = zA + 6, z1 = zX - 5, xm = (x0 + x1) / 2;
        tbox(g, L.concrete, 0xe6e4de, x0, z0, x1, z1, Y, PY, 5);
        g.lay(L.concrete).c(0xdedcd6).quad(x0, Y, z1 + 3, x1, Y, z1 + 3, x1, PY, z1, x0, PY, z1, x0 / 5, 0, x1 / 5, 0.6);
        g.solid(0xcfcdc6).tri(x0, Y, z1, x0, Y, z1 + 3, x0, PY, z1).tri(x1, Y, z1 + 3, x1, Y, z1, x1, PY, z1);
        C.decks.push({ x0, x1, z0, z1: z1 + 3, y: (x, z) => Y + 0.55 * clamp((z1 + 3 - z) / 3, 0, 1) });
        g.decal().lay(L.white).c(0xf2c12e, 240).topUV(x0 + 0.35, z0, x0 + 0.6, z1, PY + 0.015, 0, 0, 1, 1).topUV(x1 - 0.6, z0, x1 - 0.35, z1, PY + 0.015, 0, 0, 1, 1); g.opaque();
        for (let z = z0 + 8; z < z1 - 4; z += 16) {
          if (Math.abs(z - cz) < 5) continue;
          g.solid(0x5a6570).cyl(xm, PY, z, 0.2, 4.2, 6, 0.2, 0).beam(xm - 4.6, Y + 5.3, z, xm, Y + 4.7, z, 0.2).beam(xm + 4.6, Y + 5.3, z, xm, Y + 4.7, z, 0.2);
          C.addCyl(xm, z, 0.25, Y, Y + 4.8); W.glow.push(xm + 1.3, Y + 4.3, z, 2.2, 235, 240, 255, 0);
        }
        g.lay(L.metal).c(0xb8c8d2); g.quad(xm - 4.9, Y + 5.45, z1, xm, Y + 4.85, z1, xm, Y + 4.85, z0, xm - 4.9, Y + 5.45, z0, 0, 0, 1, (z1 - z0) / 5); g.quad(xm, Y + 4.85, z1, xm + 4.9, Y + 5.45, z1, xm + 4.9, Y + 5.45, z0, xm, Y + 4.85, z0, 0, 0, 1, (z1 - z0) / 5);
        g.solid(0x6a7680); g.quad(xm, Y + 4.8, z1, xm - 4.9, Y + 5.4, z1, xm - 4.9, Y + 5.4, z0, xm, Y + 4.8, z0); g.quad(xm + 4.9, Y + 5.4, z1, xm, Y + 4.8, z1, xm, Y + 4.8, z0, xm + 4.9, Y + 5.4, z0);
        tbox(g, L.concrete, 0xd9dcdf, xm - 1.8, cz - 3.5, xm + 1.8, cz + 3.5, PY, Y + 9.9, 4); C.addBox(xm - 1.8, cz - 3.5, xm + 1.8, cz + 3.5, Y, Y + 9.9);
        g.solid(0x9cc4d6, 215).wall(xm - 1.2, cz + 3.53, xm + 1.2, cz + 3.53, PY + 0.1, PY + 2.5).wall(xm + 1.2, cz - 3.53, xm - 1.2, cz - 3.53, PY + 0.1, PY + 2.5);
        const ex = T.plain('h', 'plat_exit', '나가는 곳', '#f2c12e', '#1c1c1c');
        W.signQ(g, ex, xm, PY + 2.7, cz + 3.54, 2.8, 0.7, 0, 1, M.SIGN); W.signQ(g, ex, xm, PY + 2.7, cz - 3.54, 2.8, 0.7, 0, -1, M.SIGN);
        for (let z = z0 + 16; z < z1 - 8; z += 32) { if (Math.abs(z - cz) < 7) continue; W.bench(g, xm, PY, z, 1); W.pool(g, xm, PY, z + 8, 9, 0xe8f0ff, 130); }
        g.solid(0x5a6570).cbox(xm - 1.6, Y + 4.2, z1 - 3, 0.06, 0.75, 0.06, 60).cbox(xm + 1.6, Y + 4.2, z1 - 3, 0.06, 0.75, 0.06, 60);
        W.signQ(g, T.plain('h', 'plat_' + pi, '타는 곳 ' + ['1·2', '3·4', '5·6'][pi], '#12336e', '#ffffff'), xm, Y + 3.3, z1 - 3, 3.6, 0.9, 0, 1, M.SIGN, true);
      });
      // 북쪽 지하 구간 입구
      tbox(g, L.concrete, 0xb9b6ae, tx0 - 0.6, zA - 8, tx1 + 0.6, zA, Y, Y + 7.5, 5); C.addBox(tx0 - 0.6, zA - 8, tx1 + 0.6, zA, Y, Y + 7.5);
      for (const q of [[9.9, 6.6], [32.75, 7.4], [56.75, 7.4]]) {
        g.solid(0x0c0d10).wall(tx0 + q[0] - q[1], zA + 0.03, tx0 + q[0] + q[1], zA + 0.03, Y, Y + 5.6);
        g.lay(0, M.LED).c(0xffb030).wall(tx0 + q[0] - 1, zA + 0.05, tx0 + q[0] + 1, zA + 0.05, Y + 6.1, Y + 6.6); g.lay(0, 0);
      }
      train(g, tx0 + TR[1], zA + 22, 5, 0xf4f5f7, 0xff8a1f, 1); train(g, tx0 + TR[3], zA + 60, 4, 0xf4f5f7, 0x19b5a5, 1);
      train(g, tx0 + TR[5], zA + 30, 6, 0xe9eef2, 0x2f5fa8, 1); train(g, tx0 + TR[0], zA + 4, 3, 0xdfe3e6, 0x7a4fc2, 1);
      // 선로 위 구름다리 (승강장 계단실 ↔ 역사)
      const bxa = tx0 + PF[0][0] + 3.45;
      g.solid(0x8d99a3).box(bxa, Y + 6.2, cz - 3, hx0, Y + 6.6, cz + 3, 63).box(bxa, Y + 9.4, cz - 3.2, hx0, Y + 9.7, cz + 3.2, 63);
      g.solid(0x9cc4d6, 215).wall2(bxa, cz - 3, hx0, cz - 3, Y + 6.6, Y + 9.4).wall2(bxa, cz + 3, hx0, cz + 3, Y + 6.6, Y + 9.4);
      g.solid(0x6a7680); for (let x = bxa + 6; x < hx0 - 1; x += 6) g.box(x - 0.08, Y + 6.6, cz - 3.06, x + 0.08, Y + 9.4, cz + 3.06, 60);
      // 선로 울타리 (건널목 자리만 열려 있다)
      const fence = (x0, z0, x1, z1) => { g.solid(0x8a9198).wall2(x0, z0, x1, z1, Y, Y + 1.6); C.addBox(Math.min(x0, x1) - 0.1, Math.min(z0, z1) - 0.1, Math.max(x0, x1) + 0.1, Math.max(z0, z1) + 0.1, Y, Y + 1.6, false); };
      fence(tx0 - 0.5, zA, tx0 - 0.5, zB + 0.4); fence(tx0 - 0.5, zB + 0.4, tx1 + 0.5, zB + 0.4);
      fence(tx1 + 0.5, zX + 2.6, tx1 + 0.5, zB + 0.4); fence(tx1 + 0.5, hz1, tx1 + 0.5, zX - 2.6); fence(tx1 + 0.5, hz1, hx0, hz1);
      fence(tx1 + 0.5, zA, tx1 + 0.5, hz0); fence(tx1 + 0.5, hz0, hx0, hz0);
      g.solid(0x4a4f57).cbox(tx1 + 0.5, Y, zX - 2.6, 0.2, 3.5, 0.2).cbox(tx1 + 0.5, Y, zX + 2.6, 0.2, 3.5, 0.2);
      W.signQ(g, T.plain('h', 'plat_gate', '타는 곳 · 건널목', '#12336e', '#ffffff'), tx1 + 0.5, Y + 2.4, zX, 4.4, 1.1, 1, 0, M.SIGN, true);
      W.glow.push(tx1 + 1.4, Y + 3.2, zX, 2.6, 235, 240, 255, 0);
    }
    // --- 역사: 유리 벽 + 둥근 지붕 ---
    {
      const g = W.gb((hx0 + hx1) / 2, cz), H = 15;
      g.seed(11); g.lay(L.f_shop, M.SHOP).c(0xffffff);
      { const n = Math.round((hz1 - hz0) / 4.2); g.wall(hx1, hz1, hx1, hz0, Y, Y + 4.8, 0, n / 4, 0.754, 0.996); }
      g.lay(L.f_glassA, M.FACADE).c(0xe4f2ff).wallsRect(hx0, hz0, hx1, hz1, Y + 4.8, Y + H, 3, 5.1, 2);
      g.lay(L.f_glassA, M.FACADE).c(0xe4f2ff).wallsRect(hx0, hz0, hx1, hz1, Y, Y + H, 3, 5, 13);
      vaultZ(g, hx0 - 1.5, hx1 + 1.5, hz0 - 2, hz1 + 2, Y + H, 13, 12, L.metal, 0xc4d2da, [5, 7]); vaultEnds(g, hx0 - 1.5, hx1 + 1.5, hz0 - 2, hz1 + 2, Y + H, 13, 12, 0x9cc4d6, 200);
      g.solid(0x7a8894).box(hx0 - 1.5, Y + H - 0.5, hz0 - 2, hx1 + 1.5, Y + H + 0.2, hz1 + 2, 62);
      C.addBox(hx0, hz0, hx1, hz1, Y, Y + H + 12);
      // 정면 캐노피, 역 이름, 시계
      g.solid(0xf2f4f6, 120).box(hx1, Y + 6.2, cz - 26, hx1 + 9, Y + 6.8, cz + 26, 63);
      for (let z = cz - 24; z <= cz + 24; z += 12) { g.solid(0xdfe3e6).cyl(hx1 + 8, Y, z, 0.3, 6.2, 8, 0.3, 0); C.addCyl(hx1 + 8, z, 0.35, Y, Y + 6.2); W.glow.push(hx1 + 5, Y + 5.8, z, 2.6, 235, 240, 255, 0); }
      g.solid(0x12336e).box(hx1 + 8.7, Y + 6.8, cz - 11.1, hx1 + 9.04, Y + 12.2, cz + 11.1, 63);
      W.signQ(g, T.plain('big', 'jungang', '중앙역', '#12336e', '#ffffff', 'JUNGANG STATION · 누리선 환승'), hx1 + 9.06, Y + 6.9, cz, 22, 5.2, 1, 0, M.SIGN);
      g.solid(0xe8ecef).box(hx1 - 6, Y + H, cz - 4.5, hx1 + 1.6, Y + 24.5, cz + 4.5, 61);
      W.signQ(g, clockRec(), hx1 + 1.66, Y + 16.6, cz, 7, 7, 1, 0, M.SIGN);
      W.pool(g, hx1 + 12, Y, cz, 26, 0xe8f0ff, 150); W.pool(g, hx1 + 12, Y, cz - 40, 20, 0xe8f0ff, 110); W.pool(g, hx1 + 12, Y, cz + 40, 20, 0xe8f0ff, 110);
      C.pois.doors.push({ x: hx1 + 10.5, z: cz - 12, nx: 1, nz: 0, kind: 'office' });
    }
    // --- 역 광장 ---
    const px0 = hx1 + 10, px1 = I.x1, pcx = (px0 + px1) / 2;
    {
      const g = W.gb(pcx, cz), fx = pcx + 8;
      g.solid(0xcfc9bc).prism(fx, Y, cz, 9, 0.5, 18, 9); g.solid(0x4f93b8, 225).prism(fx, Y + 0.42, cz, 8.3, 0.1, 18, 8.3); g.solid(0xdcd6c8).prism(fx, Y, cz, 1.2, 2.6, 8, 0.7); g.solid(0xe9f3f8, 230).prism(fx, Y + 2.6, cz, 0.25, 2.2, 6, 0.9);
      C.addCyl(fx, cz, 9, Y, Y + 0.7); W.glow.push(fx, Y + 5.2, cz, 5, 200, 230, 255, 0);
      for (let k = 0; k < 8; k++) { const a = k * PI / 4 + 0.39; W.bench(g, fx + Math.cos(a) * 12.5, Y, cz + Math.sin(a) * 12.5, k % 2); }
      for (let z = I.z0 + 60; z < I.z1 - 50; z += 14) for (const x of [px0 + 8, px1 - 17.5]) { if (Math.abs(z - cz) < 30 && x < pcx) continue; g.solid(0xb9b6ae).cbox(x, Y, z, 1.8, 0.5, 1.8); C.addBox(x - 0.9, z - 0.9, x + 0.9, z + 0.9, Y, Y + 0.5, false); W.tree(W.gb(x, z), x, Y + 0.45, z, R() < 0.4 ? 'cherry' : 'zelkova', R, 1, true); }
      for (const z of [cz - 62, cz - 22, cz + 22, cz + 62]) W.lamp(g, pcx - 6, Y, z, 1, 0, 9, 2.2);
      // 택시 승강장 (까치대로 남행 차로 옆)
      const tzx = px1 - 5.2;
      g.decal().lay(L.asphalt).c(0xd4d4d4, 255).topUV(tzx - 2.4, cz + 30, tzx + 2.4, cz + 66, Y + 0.012, 0, (cz + 30) / 8, 0.6, (cz + 66) / 8); g.lay(L.lines).c(0xf2c230, 235).topUV(tzx - 2.5, cz + 30, tzx - 2.35, cz + 66, Y + 0.025, 0, 0.06, 1, 0.3); g.opaque();
      for (let i = 0; i < 4; i++) C.pois.parking.push({ x: tzx, z: cz + 36 + i * 7.6, yaw: 0, type: 'taxi', job: 'taxi' });
      g.solid(0x4a4f57).cyl(tzx - 2.8, Y, cz + 28.5, 0.07, 3.3, 5, 0.07, 0); C.addCyl(tzx - 2.8, cz + 28.5, 0.15, Y, Y + 3.3);
      W.signQ(g, T.plain('sq', 'taxistop', '택시', '#ff8a1f', '#1c1c1c', '타는 곳'), tzx - 2.8, Y + 2.3, cz + 28.5, 1, 1, 0, -1, M.SIGN, true);
      C.pois.taxiStands.push({ x: tzx - 4, z: cz + 30, name: '중앙역 택시 승강장', yaw: 0 });
      // 주차장 (북쪽, 까치대로에서 들어온다) + 편의점 (남쪽)
      { const ex = I.x1 + b.sw.e; g.decal().lay(L.asphalt).c(0xd4d4d4, 255);
        g.topUV(px0 + 6, I.z0 + 4, px1 - 8, I.z0 + 10, Y + 0.012, (px0 + 6) / 8, (I.z0 + 4) / 8, (px1 - 8) / 8, (I.z0 + 10) / 8).topUV(px0 + 6, I.z0 + 22, px1 - 8, I.z0 + 28, Y + 0.012, (px0 + 6) / 8, (I.z0 + 22) / 8, (px1 - 8) / 8, (I.z0 + 28) / 8)
          .topUV(px1 - 8, I.z0 + 4, ex, I.z0 + 28, Y + 0.012, (px1 - 8) / 8, (I.z0 + 4) / 8, ex / 8, (I.z0 + 28) / 8); g.opaque(); }
      parkRow(g, px0 + 6, px1 - 8, I.z0 + 10, R, 1, null, 0.3); parkRow(g, px0 + 6, px1 - 8, I.z0 + 22, R, -1, null, 0.3); parkRow(g, px0 + 6, px1 - 8, I.z0 + 28, R, 1, null, 0.3);
      W.lamp(g, px0 + 4, Y, I.z0 + 16, 1, 0, 8, 1.8); W.lamp(g, pcx, Y, I.z0 + 16, 0, 1, 8, 1.8);
      W.building({ x0: px0 + 6, z0: I.z1 - 24, x1: px0 + 26, z1: I.z1 - 9, f: [2, 0, 0, 0] }, R, { type: 'comm', fl: [1, 2], store: true, district: '중앙역', neon: false });
      // 광고 전광판
      { const sz = cz - 50; g.solid(0x2a2d33).cbox(fx, Y, sz, 0.5, 4.4, 0.5).cbox(fx, Y + 4.4, sz, 0.6, 3.0, 5.6, 63);
        W.signQ(g, R.pick(T.pool.led), fx + 0.31, Y + 4.6, sz, 5.2, 2.6, 1, 0, M.LED); W.signQ(g, R.pick(T.pool.led), fx - 0.31, Y + 4.6, sz, 5.2, 2.6, -1, 0, M.LED);
        C.addCyl(fx, sz, 0.4, Y, Y + 4.4); W.glow.push(fx + 1.4, Y + 5.9, sz, 5, 200, 220, 255, 0); }
    }
    C.pedLoops.push({ x0: px0 + 2, z0: I.z0 + 38, x1: px1 - 12, z1: I.z1 - 32, w: 2.2 });
    C.pois.landmarks.push({ x: I.x1 + 2, z: cz - 6, name: '중앙역 광장', big: true });
  };
})();
