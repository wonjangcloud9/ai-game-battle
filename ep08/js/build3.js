/* 빨리빨리 서울 — build3: 한강, 다리 6개, 남산(순환도로·터널·하늘타워), 외곽 산, 지하철 출입구 */
(function () {
  'use strict';
  const SG = window.SG, C = SG.city, D = SG.data, T = SG.tex, M = SG.MODE, W = SG.world, lerp = SG.lerp, clamp = SG.clamp, smooth = SG.smooth;
  let L;
  W.zoneGen = {}; W.dyn = []; W.reserved = [];
  W.reserve = (x0, z0, x1, z1) => W.reserved.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]);
  W.reservedAt = (x, z) => { const r = W.reserved; for (let k = 0; k < r.length; k++) if (x > r[k][0] && x < r[k][2] && z > r[k][1] && z < r[k][3]) return true; return false; };

  // ---------- 공용 도형 ----------
  // 격자 지형 메시: 정점마다 노멀과 색. o = { y(x,z), layer(i,j,xc,zc,yc,ny,ya,yb,yc,yd) (-1이면 생략), col(x,z,y,ny), uv }
  function gridTerrain(xs, zs, o) {
    const nx = xs.length, nz = zs.length, Y = new Float32Array(nx * nz), NR = new Float32Array(nx * nz * 3), CL = new Int32Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) Y[j * nx + i] = o.y(xs[i], zs[j]);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(nx - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nz - 1, j + 1);
      const sx = (Y[j * nx + i1] - Y[j * nx + i0]) / (xs[i1] - xs[i0]), sz = (Y[j1 * nx + i] - Y[j0 * nx + i]) / (zs[j1] - zs[j0]);
      const l = Math.hypot(sx, 1, sz), k = (j * nx + i) * 3;
      NR[k] = -sx / l; NR[k + 1] = 1 / l; NR[k + 2] = -sz / l;
      CL[j * nx + i] = o.col(xs[i], zs[j], Y[j * nx + i], 1 / l);
    }
    const us = o.uv || 6;
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = (j + 1) * nx + i, b = a + 1, c = j * nx + i + 1, d = j * nx + i;
      const yc = (Y[a] + Y[b] + Y[c] + Y[d]) / 4, nyc = (NR[a * 3 + 1] + NR[b * 3 + 1] + NR[c * 3 + 1] + NR[d * 3 + 1]) / 4;
      const xc = (xs[i] + xs[i + 1]) / 2, zc = (zs[j] + zs[j + 1]) / 2;
      const lay = o.layer(i, j, xc, zc, yc, nyc, Y[a], Y[b], Y[c], Y[d]);
      if (lay < 0) continue;
      const g = W.gb(xc, zc, o.distantTerrain); g.lay(lay, 0, 0, 0);
      const P = [a, b, c, d], PX = [xs[i], xs[i + 1], xs[i + 1], xs[i]], PZ = [zs[j + 1], zs[j + 1], zs[j], zs[j]];
      let f = 0;
      for (let q = 0; q < 4; q++) { const p = P[q]; g.c(CL[p]); const vi = g.v(PX[q], Y[p], PZ[q], NR[p * 3], NR[p * 3 + 1], NR[p * 3 + 2], PX[q] / us, -PZ[q] / us); if (!q) f = vi; }
      g.I.push(f, f + 1, f + 2, f, f + 2, f + 3);
    }
  }
  W.gridTerrain = gridTerrain;
  // z방향으로 긴 경사 상자 (다리 난간 등). caps: 1 = -z 끝, 2 = +z 끝
  function slopeBox(g, xa, xb, z0, z1, y0, y1, h, caps) {
    g.quad(xa, y1 + h, z1, xb, y1 + h, z1, xb, y0 + h, z0, xa, y0 + h, z0);
    g.quad(xb, y1, z1, xb, y0, z0, xb, y0 + h, z0, xb, y1 + h, z1);
    g.quad(xa, y0, z0, xa, y1, z1, xa, y1 + h, z1, xa, y0 + h, z0);
    if (caps & 1) g.wall(xb, z0, xa, z0, y0, y0 + h); if (caps & 2) g.wall(xa, z1, xb, z1, y1, y1 + h);
  }
  function sphere(g, cx, cy, cz, r, seg, rings) {
    const base = g.n;
    for (let j = 0; j <= rings; j++) {
      const ph = j / rings * Math.PI, sy = Math.cos(ph), sr = Math.sin(ph);
      for (let i = 0; i <= seg; i++) { const a = i / seg * 6.28319, nx = Math.cos(a) * sr, nz = Math.sin(a) * sr; g.v(cx + nx * r, cy + sy * r, cz + nz * r, nx, sy, nz, i / seg, 1 - j / rings); }
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = base + j * (seg + 1) + i, b = a + seg + 1; g.I.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  W.sphere = sphere;
  // 원통 띠 (외벽 텍스처를 둘레로 반복)
  function ring(g, cx, cz, y0, y1, r0, r1, seg, urep, v0, v1) {
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * 6.28319, a1 = (i + 1) / seg * 6.28319;
      g.quad(cx + Math.cos(a1) * r0, y0, cz + Math.sin(a1) * r0, cx + Math.cos(a0) * r0, y0, cz + Math.sin(a0) * r0, cx + Math.cos(a0) * r1, y1, cz + Math.sin(a0) * r1, cx + Math.cos(a1) * r1, y1, cz + Math.sin(a1) * r1,
        (i + 1) * urep / seg, v0 === undefined ? 0 : v0, i * urep / seg, v1 === undefined ? 1 : v1);
    }
  }
  W.ring = ring;
  function disc(g, cx, y, cz, r, seg, down) {
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * 6.28319, a1 = (i + 1) / seg * 6.28319;
      if (down) g.tri(cx, y, cz, cx + Math.cos(a0) * r, y, cz + Math.sin(a0) * r, cx + Math.cos(a1) * r, y, cz + Math.sin(a1) * r);
      else g.tri(cx, y, cz, cx + Math.cos(a1) * r, y, cz + Math.sin(a1) * r, cx + Math.cos(a0) * r, y, cz + Math.sin(a0) * r);
    }
  }
  W.disc = disc;
  // 실내 (안쪽을 보는 벽 4면)
  function room(g, x0, z0, x1, z1, y0, y1, hex) {
    g.solid(hex).wall(x1, z1, x0, z1, y0, y1).wall(x1, z0, x1, z1, y0, y1).wall(x0, z0, x1, z0, y0, y1).wall(x0, z1, x0, z0, y0, y1);
  }
  W.room = room;
  // 지면을 따라가는 길 띠 (데칼). pts = [{x,z,y}], hw 반폭
  function ribbon(pts, hw, layer, color, alpha, vpm, yo, u0, u1) {
    let s = 0;
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1], p = pts[Math.max(0, k - 1)], n = pts[Math.min(pts.length - 1, k + 2)];
      let ax = b.x - p.x, az = b.z - p.z, bx = n.x - a.x, bz = n.z - a.z;
      let l = Math.hypot(ax, az) || 1; ax /= l; az /= l; l = Math.hypot(bx, bz) || 1; bx /= l; bz /= l;
      const len = Math.hypot(b.x - a.x, b.z - a.z), g = W.gb((a.x + b.x) / 2, (a.z + b.z) / 2);
      g.decal().lay(layer).c(color, alpha);
      // 오른쪽 벡터 (-dz, dx). u = 폭 방향, v = 길이 방향 (vpm 0이면 실선)
      g.quad(a.x + az * hw, a.y + yo, a.z - ax * hw, a.x - az * hw, a.y + yo, a.z + ax * hw, b.x - bz * hw, b.y + yo, b.z + bx * hw, b.x + bz * hw, b.y + yo, b.z - bx * hw,
        u0 === undefined ? 0 : u0, vpm ? s * vpm : 0.06, u1 === undefined ? 1 : u1, vpm ? (s + len) * vpm : 0.3);
      g.opaque(); s += len;
    }
  }
  W.ribbon = ribbon;

  // ---------- 지하철 출입구 ----------
  W.planSubways = function () {
    W.subPlan = [];
    for (const st of D.stations) {
      const x = C.XS[st.i], z = C.ZS[st.j], cv = C.CLS[C.colCls[st.i]], ch = C.CLS[C.rowCls[st.j]], id = st.j * C.NX + st.i;
      const pref = cv.rank >= ch.rank; let n = 0;
      for (const cr of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        if (n >= 2) break;
        const sx = cr[0], sz = cr[1];
        // 구역(궁·타워 등)에 막혀 길이 없는 쪽에는 그 길의 인도도 없다 → 있는 길 쪽으로 돌려 놓는다
        const hasV = C.nbr[id * 4 + (sz > 0 ? 1 : 3)] >= 0, hasH = C.nbr[id * 4 + (sx > 0 ? 0 : 2)] >= 0;
        if (!hasV && !hasH) continue;
        const alongV = hasV && (pref || !hasH), sw = alongV ? cv.sw : ch.sw, hw = sw >= 4.5 ? 1.5 : 1.05, off = hw + (sw >= 4.5 ? 0.75 : 0.55);
        let ex, ez, nx, nz, side;
        if (alongV) { ex = x + sx * (cv.hw + off); ez = z + sz * (ch.hw + 9); nx = 0; nz = -sz; side = sx * sz; }
        else { ex = x + sx * (cv.hw + 9); ez = z + sz * (ch.hw + off); nx = -sx; nz = 0; side = -sx * sz; }
        const b = C.blockAt(ex, ez); if (!b || b.kind === 'verge') continue;
        const bx = ex - nx * 7.2, bz = ez - nz * 7.2;
        W.reserve(Math.min(ex, bx) - 2.6, Math.min(ez, bz) - 2.6, Math.max(ex, bx) + 2.6, Math.max(ez, bz) + 2.6);
        W.subPlan.push({ st, x: ex, z: ez, nx, nz, side, hw, no: ++n });
      }
    }
  };
  W.buildSubways = function () {
    L = T.L;
    for (const p of W.subPlan) W.subwayEntrance(W.gb(p.x, p.z), p.x, C.CURB, p.z, p.nx, p.nz, p.st, p.no, p.side, p.hw);
  };

  // ---------- 한강 ----------
  W.buildRiver = function () {
    L = T.L;
    const B = C.BOUND, I = C.ISLE, xs = [], zs = [-240, -236, -232, -226, -220, -212];
    for (let x = -4200; x < B.x0; x += 120) xs.push(x);
    for (let x = B.x0; x <= B.x1; x += 12) xs.push(x);
    for (let x = B.x1 + 120; x <= 4200; x += 120) xs.push(x);
    for (let z = -204; z <= 204; z += 8) zs.push(z);
    zs.push(212, 220, 226, 232, 236, 240);
    const isleQ = (x, z) => Math.hypot((x - I.x) / I.rx, (z - I.z) / I.rz);
    gridTerrain(xs, zs, {
      y: C.corridorY, uv: 6,
      layer: (i, j, xc, zc, yc, ny, ya, yb, y2, yd) => {
        if (ya < -6.12 && yb < -6.12 && y2 < -6.12 && yd < -6.12) return -1;
        if (isleQ(xc, zc) < 0.9) return L.grass;
        if (Math.abs(zc - C.rivC(xc)) - C.rivH(xc) < 4.5) return L.dirt;
        return Math.abs(zc) > 226 ? L.concrete : L.grass;
      },
      col: (x, z, y) => {
        const dS = Math.abs(z - C.rivC(x)) - C.rivH(x), n = SG.fbm(x * 0.021 + 1, z * 0.021 + 5, 3);
        if (isleQ(x, z) < 0.9) return SG.shade(0xe6efd8, 0.86 + n * 0.22);
        if (dS < 4.5) return SG.shade(0xf2e6c4, 0.8 + n * 0.25);
        if (Math.abs(z) > 226) return SG.shade(0xd2cfc6, 0.9 + n * 0.14);
        return SG.shade(0xe6efd8, 0.82 + n * 0.26);
      }
    });
    SG.gfx.setWater(-4600, -238, 4600, 238, C.RIV.waterY); SG.gfx.water.isle = [I.x, I.z, I.rx, I.rz];
    riverParks(); isle();
    // 강변도로 난간 (블록 가운데마다 한강공원으로 내려가는 틈)
    for (const sgn of [-1, 1]) {
      const z = sgn * 240.5, put = (x0, x1) => { if (x1 - x0 < 2) return; const g = W.gb((x0 + x1) / 2, z); g.solid(0xbdbbb3).box(x0, 0, z - 0.25, x1, 0.78, z + 0.25); g.solid(0xe8c62c).box(x0, 0.78, z - 0.25, x1, 0.84, z + 0.25, 1); C.addBox(x0, z - 0.25, x1, z + 0.25, -1, 0.85, false); };
      const gapAt = i => { const br = D.bridges.find(q => q.col === i); return br ? br.hw + 1 : 0; };
      put(B.x0, C.XS[0] - gapAt(0));
      for (let i = 0; i < C.NX - 1; i++) { const xa = C.XS[i] + gapAt(i), xb = C.XS[i + 1] - gapAt(i + 1), mid = (C.XS[i] + C.XS[i + 1]) / 2; for (let x = xa; x < mid - 11; x += 60) put(x, Math.min(x + 60, mid - 11)); for (let x = mid + 11; x < xb; x += 60) put(x, Math.min(x + 60, xb)); }
      put(C.XS[C.NX - 1] + gapAt(C.NX - 1), B.x1);
    }
  };
  const shoreZ = (x, sgn) => C.rivC(x) + sgn * C.rivH(x);
  function riverParks() {
    const R = SG.rng(9091), B = C.BOUND;
    const underBridge = x => { for (const br of D.bridges) if (Math.abs(x - br.x) < br.hw + 4) return true; return false; };
    for (const sgn of [-1, 1]) {
      // 자전거·산책길
      const pts = [];
      for (let x = B.x0 + 6; x <= B.x1 - 6; x += 12) { const z = shoreZ(x, sgn) + sgn * 15; pts.push({ x, z, y: C.corridorY(x, z) }); }
      ribbon(pts, 2.5, L.pave, 0xd9b9a2, 255, 1 / 4, 0.03, 0, 1.25);
      ribbon(pts, 0.07, L.lines, 0xf2f2ee, 220, 1 / 8, 0.05);
      for (let k = 2; k < pts.length - 2; k++) {
        const p = pts[k], g = W.gb(p.x, p.z);
        if (underBridge(p.x)) continue;
        if (k % 3 === 0) W.lamp(g, p.x, p.y, p.z + sgn * 3.4, 0, -sgn, 6.2, 1.1, true);
        else if (k % 4 === 1) W.bench(g, p.x, p.y, p.z - sgn * 3.3, 0);
      }
      // 나무: 둔치 숲 + 둑 위 벚나무 길
      for (let x = B.x0 + 8; x < B.x1 - 8; x += 9) {
        if (underBridge(x)) continue;
        const zs = shoreZ(x, sgn), za = Math.abs(zs) + 21, zb = 223;
        const n = Math.floor((zb - za) / 26);
        for (let k = 0; k < n; k++) {
          if (R() < 0.42) continue;
          const tx = x + R.range(-4, 4), tz = sgn * R.range(za, zb); if (W.reservedAt(tx, tz)) continue;
          W.tree(W.gb(tx, tz), tx, C.corridorY(tx, tz), tz, R.pick(['zelkova', 'zelkova', 'cherry', 'pine', 'ginkgo', 'maple']), R, R.range(0.9, 1.25));
        }
        if (((x - B.x0 - 8) / 9) % 2 < 1) { const tz = sgn * 229.5; W.tree(W.gb(x, tz), x, C.corridorY(x, tz), tz, 'cherry', R, 1.05, true); }
      }
    }
  }
  // 한강공원 주차장·매점 (블록 생성 전에 자리를 잡아 둔다)
  W.planRiver = function () {
    L = T.L; W.riverLots = [];
    for (const it of [[5, -1, 0], [10, -1, 1], [15, -1, 0], [3, 1, 0], [9, 1, 1], [16, 1, 0]]) {
      const x = (C.XS[it[0]] + C.XS[it[0] + 1]) / 2, sgn = it[1], zs = Math.abs(shoreZ(x, sgn)), z = sgn * Math.min(214, Math.max(zs + 34, 196));
      W.riverLots.push({ x, z, sgn, store: it[2] }); W.reserve(x - 30, z - 12, x + 34, z + 12);
    }
  };
  W.buildRiverLots = function () {
    const R = SG.rng(717);
    for (const lot of W.riverLots) {
      const x = lot.x, z = lot.z, sgn = lot.sgn, y = C.corridorY(x, z) + 0.03, g = W.gb(x, z);
      g.decal().lay(L.asphalt).c(0xd6d6d6, 255).topUV(x - 15, z - 6, x + 15, z + 6, y, (x - 15) / 8, z / 8, (x + 15) / 8, (z + 12) / 8);
      g.lay(L.lines).c(0xf2f2ee, 225);
      for (let i = 0; i <= 10; i++) g.topUV(x - 14 + i * 2.8 - 0.06, z - 5.6, x - 14 + i * 2.8 + 0.06, z - 0.4, y + 0.02, 0, 0.06, 1, 0.3);
      g.opaque();
      for (let i = 0; i < 10; i++) if (i < 3 || R() < 0.5) C.pois.parking.push({ x: x - 14 + (i + 0.5) * 2.8, z: z - 3, yaw: 0, type: i === 0 ? 'sedan' : i === 1 ? 'scooter' : W.pickCar(R) });
      W.lamp(g, x - 16.5, y, z, 1, 0, 7, 1.4); W.lamp(g, x + 16.5, y, z, -1, 0, 7, 1.4);
      const px = x - 16.2, pz = z - 5; g.solid(0x4a4f57).cyl(px, y, pz, 0.06, 3.2, 5);
      W.signQ(g, T.plain('sq', 'pmodu', 'P', '#15c9a5', '#ffffff', '모두카 존'), px, y + 2.3, pz, 0.95, 0.95, 0, sgn, M.SIGN, true);
      if (lot.store) { // 한강 매점
        const sx = x + 25, x0 = sx - 6, x1 = sx + 6, z0 = z - 4, z1 = z + 4, yy = y - 0.03;
        g.lay(L.f_shop, M.SHOP).c(0xffffff);
        for (let k = 0; k < 4; k++) { const s = W.sideSeg(x0, z0, x1, z1, k), n = Math.max(1, Math.round(s[6] / 4)); g.wall(s[0], s[1], s[2], s[3], yy, yy + 3.6, 0, n / 4, 0.754, 0.996); }
        g.solid(0x5536d4).box(x0 - 0.5, yy + 3.6, z0 - 0.5, x1 + 0.5, yy + 4.95, z1 + 0.5, 63);
        const fz = sgn < 0 ? z1 : z0, fn = sgn < 0 ? 1 : -1;
        W.signQ(g, T.storeBand(), sx, yy + 3.63, fz + fn * 0.56, 10.4, 1.3, 0, fn);
        W.glow.push(sx, yy + 3, fz + fn * 0.8, 3.4, 205, 225, 255, 0); W.pool(g, sx, yy, fz + fn * 3, 9, 0xdde8ff, 190);
        for (const q of [-3.5, 0, 3.5]) W.parasol(g, sx + q, yy, fz + fn * 3.2, R.pick(W.PAL.parasol));
        C.addBox(x0, z0, x1, z1, yy, yy + 4);
        C.pois.stores.push({ x: sx, z: fz + fn * 1.2, nx: 0, nz: fn, name: '모아24 한강공원점' });
      }
      C.pois.landmarks.push({ x, z, name: sgn < 0 ? '한강공원 북쪽 주차장' : '한강공원 남쪽 주차장' });
    }
    // 오리배 선착장
    for (const dk of [[-905, -1], [390, 1], [1140, -1]]) {
      const x = dk[0], sgn = dk[1], zs = shoreZ(x, sgn), g = W.gb(x, zs), wy = C.RIV.waterY;
      g.lay(L.wood).c(0xc9a36e).box(x - 2, wy - 0.4, Math.min(zs - sgn * 16, zs + sgn * 4), x + 2, wy + 0.45, Math.max(zs - sgn * 16, zs + sgn * 4));
      g.box(x - 9, wy - 0.4, zs - sgn * 16 - 1.6, x + 9, wy + 0.45, zs - sgn * 16 + 1.6);
      for (let k = 0; k < 5; k++) {
        const bx = x - 8 + k * 4, bz = zs - sgn * (19.5 + (k % 2) * 1.2), col = [0xffe14a, 0xff8fb3, 0x7fd4ff, 0xffffff, 0xffe14a][k];
        g.solid(0xf4f4f0).box(bx - 0.9, wy - 0.1, bz - 1.3, bx + 0.9, wy + 0.5, bz + 1.3);
        g.lay(0, M.FLAT).c(col).blobS(bx, wy + 0.95, bz, 0.85, 0.75, 0.1, k); g.blobS(bx, wy + 1.9, bz - sgn * 0.9, 0.42, 1, 0.1, k + 9);
        g.solid(0xf08a2e).cbox(bx, wy + 1.8, bz - sgn * 1.38, 0.24, 0.14, 0.36);
      }
      C.pois.landmarks.push({ x, z: zs + sgn * 20, name: '오리배 선착장' });
    }
  };
  // 달섬
  function isle() {
    const I = C.ISLE, R = SG.rng(3003), y = x => C.corridorY(x, I.z);
    const mx = I.x - 62, my = y(mx), g = W.gb(mx, I.z);
    g.solid(0xcfcabb).prism(mx, my - 0.5, I.z, 7, 1.3, 16, 6.4); g.solid(0x8a8f96).cyl(mx, my + 0.8, I.z, 0.9, 3.2, 8, 0.5);
    g.lay(0, M.NIGHT, 0, 0).c(0xfff3cf); sphere(g, mx, my + 9.2, I.z, 5.6, 20, 12);
    W.glow.push(mx, my + 9.2, I.z, 16, 255, 240, 200, 0); W.pool(g, mx, my, I.z, 26, 0xfff0c8, 170);
    C.addCyl(mx, I.z, 7, my - 1, my + 3);
    C.pois.landmarks.push({ x: mx, z: I.z + 9, name: '달섬 보름달 광장' });
    // 전망 카페
    const cx = I.x + 96, cy = y(cx), gc = W.gb(cx, I.z);
    gc.seed(5).lay(L.f_glassC, M.FACADE).c(0xffffff).wallsRect(cx - 7, I.z - 5, cx + 7, I.z + 5, cy, cy + 4.2, 2.8, 4.2);
    gc.solid(0xf2efe8).box(cx - 8.2, cy + 4.2, I.z - 6.2, cx + 8.2, cy + 4.6, I.z + 6.2, 63);
    C.addBox(cx - 7, I.z - 5, cx + 7, I.z + 5, cy, cy + 4.6);
    for (const q of [-5, 0, 5]) W.parasol(gc, cx + q, cy, I.z + 8.5, R.pick(W.PAL.parasol));
    for (let k = 0; k < 46; k++) {
      const a = R() * 6.283, q = Math.sqrt(R()) * 0.84, tx = I.x + Math.cos(a) * q * I.rx, tz = I.z + Math.sin(a) * q * I.rz;
      if (Math.abs(tx - I.x) < 20 && Math.abs(tz - I.z) < 14) continue; if (Math.hypot(tx - mx, tz - I.z) < 11 || (Math.abs(tx - cx) < 12 && Math.abs(tz - I.z) < 12)) continue;
      if (tx > I.x + 6 && tx < I.x + 82 && Math.abs(tz - I.z) < 5) continue;
      W.tree(W.gb(tx, tz), tx, C.corridorY(tx, tz), tz, R.pick(['cherry', 'cherry', 'zelkova', 'pine', 'maple']), R, R.range(0.9, 1.2));
    }
    for (let k = 0; k < 6; k++) { const lx = I.x - 100 + k * 40; if (Math.abs(lx - I.x) < 12) continue; W.lamp(W.gb(lx, I.z), lx, y(lx), I.z - 9, 0, 1, 5.5, 0.9, true); W.bench(W.gb(lx, I.z), lx + 6, y(lx + 6), I.z + 10, 0); }
  }

  // ---------- 다리 ----------
  W.buildBridges = function () { L = T.L; for (const br of D.bridges) bridge(br); };
  function bridgeLamp(g, br, px, pz, ax) {
    const y = br.y(pz), h = 9.5, hx = px + ax * 2.8, hy = y + h + 0.3;
    g.solid(0x464b52).cyl(px, y + 0.4, pz, 0.12, h - 0.4, 6, 0.075, 0); g.beam(px, y + h - 0.1, pz, hx, hy, pz, 0.11);
    g.solid(0x3a3e44).cbox(hx, hy - 0.08, pz, 0.7, 0.18, 0.6);
    g.lay(0, M.LAMP).c(0xffe2b4).bottom(hx - 0.3, pz - 0.26, hx + 0.3, pz + 0.26, hy - 0.09);
    W.glow.push(hx, hy - 0.15, pz, 2.4, 255, 226, 180, 0);
    const r = 18, xa = Math.max(br.x - br.hw, hx - r), xb = Math.min(br.x + br.hw, hx + r), za = pz - r, zb = pz + r;
    g.add().lay(L.glow).c(0xffe2b4, 150).quad(xa, br.y(zb) + 0.06, zb, xb, br.y(zb) + 0.06, zb, xb, br.y(za) + 0.06, za, xa, br.y(za) + 0.06, za, (xa - hx + r) / (2 * r), 0, (xb - hx + r) / (2 * r), 1); g.opaque();
  }
  function pier(br, zp) {
    const x = br.x, yt = br.y(zp) - 1.7, yb = C.corridorY(x, zp) - 1.5, g = W.gb(x, zp);
    if (yt - yb < 1.6) return;
    g.solid(0xc2c2bc);
    for (const s of [-1, 1]) { const cx = x + s * br.hw * 0.52; g.box(cx - 1.2, yb, zp - 1.7, cx + 1.2, yt - 1.2, zp + 1.7, 60); C.addBox(cx - 1.2, zp - 1.7, cx + 1.2, zp + 1.7, yb, yt); }
    g.solid(0xb4b4ae).box(x - br.hw + 0.6, yt - 1.2, zp - 2, x + br.hw - 0.6, yt, zp + 2, 62);
  }
  function bridge(br) {
    const x = br.x, hw = br.hw, cls = C.CLS[br.cls], rw = cls.hw, NS = 20, big = cls.rank >= 3, I = C.ISLE, TH = 1.7;
    const zk = k => -241 + 482 * k / NS, Y = br.y, island = br.style === 'girder';
    for (let k = 0; k < NS; k++) {
      const z0 = zk(k), z1 = zk(k + 1), y0 = Y(z0), y1 = Y(z1), g = W.gb(x, (z0 + z1) / 2), lo = Math.min(y0, y1), hi = Math.max(y0, y1);
      g.lay(L.asphalt).c(0xffffff).quad(x - rw, y1, z1, x + rw, y1, z1, x + rw, y0, z0, x - rw, y0, z0, (x - rw) / 8, -z1 / 8, (x + rw) / 8, -z0 / 8);
      g.lay(L.pave).c(0xf2f2f2);
      g.quad(x - hw, y1, z1, x - rw, y1, z1, x - rw, y0, z0, x - hw, y0, z0, (x - hw) / 4, -z1 / 4, (x - rw) / 4, -z0 / 4);
      g.quad(x + rw, y1, z1, x + hw, y1, z1, x + hw, y0, z0, x + rw, y0, z0, (x + rw) / 4, -z1 / 4, (x + hw) / 4, -z0 / 4);
      g.solid(0xa3a4a0);
      g.quad(x + hw, y1 - TH, z1, x + hw, y0 - TH, z0, x + hw, y0, z0, x + hw, y1, z1);
      g.quad(x - hw, y0 - TH, z0, x - hw, y1 - TH, z1, x - hw, y1, z1, x - hw, y0, z0);
      g.solid(0x70726f).quad(x - hw, y0 - TH, z0, x + hw, y0 - TH, z0, x + hw, y1 - TH, z1, x - hw, y1 - TH, z1);
      for (const s of [-1, 1]) {
        const xr = x + s * (hw - 0.16);
        let parts = [[z0, z1]];
        if (island && s === 1 && z0 < I.z && z1 > I.z) parts = [[z0, I.z - 3.3], [I.z + 3.3, z1]];
        for (const p of parts) {
          const ya = Y(p[0]), yb = Y(p[1]);
          g.solid(0xb5b6b2); slopeBox(g, xr - 0.16, xr + 0.16, p[0], p[1], ya, yb, 0.5, 3);
          g.solid(0x5c6268).beam(xr, ya + 1.15, p[0], xr, yb + 1.15, p[1], 0.09);
          const n = Math.max(1, Math.round((p[1] - p[0]) / 4));
          for (let i = 0; i <= n; i++) g.cbox(xr, lerp(ya, yb, i / n) + 0.5, lerp(p[0], p[1], i / n), 0.07, 0.65, 0.07, 60);
          C.addBox(xr - 0.16, p[0], xr + 0.16, p[1], Math.min(ya, yb) - 0.3, Math.max(ya, yb) + 1.3, false);
        }
        const za = Math.max(z0, -236), zb = Math.min(z1, 236);
        if (zb > za) { const xb = x + s * (rw + 0.25); g.solid(0xc4c4be); slopeBox(g, xb - 0.2, xb + 0.2, za, zb, Y(za), Y(zb), 0.8, (za > z0 ? 1 : 0) | (zb < z1 ? 2 : 0)); C.addBox(xb - 0.2, za, xb + 0.2, zb, lo - 0.3, hi + 0.85, false); }
        if (k % 2 === 1) bridgeLamp(g, br, xr, z0, -s);
      }
      if (big) { const za = Math.max(z0, -233), zb = Math.min(z1, 233); if (zb > za) { g.solid(0xc4c4be); slopeBox(g, x - 0.55, x + 0.55, za, zb, Y(za), Y(zb), 0.8, (za > z0 ? 1 : 0) | (zb < z1 ? 2 : 0)); C.addBox(x - 0.55, za, x + 0.55, zb, lo - 0.3, hi + 0.85, false); } }
    }
    const pz = { cable: [-205, -150, 150, 205], arch: [-205, -152, 152, 205], suspension: [-215, -160, 160, 215], fountain: [-200, -160, -120, -80, -40, 0, 40, 80, 120, 160, 200], truss: [-193, -145, -96, -48, 0, 48, 96, 145, 193], girder: [-180, -120, -60, 0, 60, 120, 180] }[br.style];
    for (let zp of pz) { for (const sgn of [-1, 1]) if (Math.abs(zp - (shoreZ(x, sgn) + sgn * 15)) < 6) zp += 9 * sgn; pier(br, zp); }
    // 다리 이름 표지
    for (const e of [-1, 1]) {
      const zz = e * 229, yy = Y(zz), g = W.gb(x, zz), rec = T.plain('big', 'br' + br.col, br.name, '#1f6b45', '#ffffff', '한강 · 안전운전 · 제한속도 ' + Math.max(60, cls.speed));
      g.solid(0x70767c);
      for (const s of [-1, 1]) g.cyl(x + s * (rw + 0.25), yy + 0.8, zz, 0.16, 6.9, 6);
      g.beam(x - rw - 0.25, yy + 7.6, zz, x + rw + 0.25, yy + 7.6, zz, 0.3, 0.5);
      const w = Math.min(rw - cls.med - 0.8, 9);
      W.signQ(g, rec, x + (e < 0 ? -1 : 1) * (cls.med + (rw - cls.med) / 2), yy + 5.5, zz + e * 0.3, w, w / 4, 0, e, M.PLAIN, false);
      g.solid(0x2a2d33).wall(x + (e < 0 ? -1 : 1) * (cls.med + (rw - cls.med) / 2) + e * w / 2, zz + e * 0.26, x + (e < 0 ? -1 : 1) * (cls.med + (rw - cls.med) / 2) - e * w / 2, zz + e * 0.26, yy + 5.5, yy + 5.5 + w / 4);
    }
    C.pois.landmarks.push({ x, z: -250, name: br.name + ' 북단' }, { x, z: 250, name: br.name + ' 남단' });
    ({ cable: cableStay, arch: archBridge, truss: trussBridge, suspension: suspBridge, fountain: fountainBridge, girder: isleRamp })[br.style](br);
  }
  function cableStay(br) {
    const x = br.x, hw = br.hw;
    for (const zp of [-86, 86]) {
      const g = W.gb(x, zp), yd = br.y(zp), top = yd + 82, legX = h => lerp(hw + 1.5, 3.4, clamp((h - yd - 2) / (top - yd - 2), 0, 1));
      for (const s of [-1, 1]) {
        const bx = x + s * (hw + 1.5);
        g.solid(0xf2efe8).beam(bx, -9, zp, bx, yd + 2, zp, 4.6, 3.2).beam(bx, yd + 2, zp, x + s * 3.4, top, zp, 3.8, 2.6);
        g.lay(0, M.NIGHT).c(0xffb060).beam(bx - s * 0.2, yd + 3, zp + 1.95, x + s * 3.2, top - 1, zp + 1.95, 0.12, 0.5).beam(bx - s * 0.2, yd + 3, zp - 1.95, x + s * 3.2, top - 1, zp - 1.95, 0.12, 0.5);
        C.addBox(bx - 1.6, zp - 2.3, bx + 1.6, zp + 2.3, -9, yd + 12);
        for (let n = 1; n <= 6; n++) for (const dir of [-1, 1]) {
          const az = zp + dir * n * 13.6, hh = yd + 36 + n * 7.2;
          g.solid(0xe2e2de).beam(x + s * (hw - 0.3), br.y(az) + 0.8, az, x + s * legX(hh), hh, zp, 0.2);
        }
        W.glow.push(x + s * 3.4, top + 1.2, zp, 4, 255, 60, 40, 1);
      }
      g.solid(0xf2efe8).beam(x - legX(yd + 28), yd + 28, zp, x + legX(yd + 28), yd + 28, zp, 2.4, 3).beam(x - 3.6, top - 1.5, zp, x + 3.6, top - 1.5, zp, 3, 3.4);
      W.glow.push(x, yd + 30, zp, 9, 255, 190, 120, 0);
    }
  }
  function archBridge(br) {
    const x = br.x, hw = br.hw, S = 152, RISE = 46, NSEG = 26, col = 0xc8442e, base = br.y(0) - 3.2;
    const ya = z => base + (RISE + 3.2) * (1 - (z / S) * (z / S));
    for (let k = 0; k < NSEG; k++) {
      const za = -S + 2 * S * k / NSEG, zb = -S + 2 * S * (k + 1) / NSEG, g = W.gb(x, (za + zb) / 2);
      for (const s of [-1, 1]) {
        const xr = x + s * (hw + 1.0);
        g.solid(col).beam(xr, ya(za), za, xr, ya(zb), zb, 1.5, 2.0);
        g.lay(0, M.NIGHT).c(0xffd9a0).beam(xr + s * 0.78, ya(za), za, xr + s * 0.78, ya(zb), zb, 0.08, 0.5);
        if (k > 0 && ya(za) - br.y(za) > 2.5) g.solid(0xe8e6e0).beam(xr, br.y(za) - 0.4, za, xr, ya(za), za, 0.16);
      }
      if (k > 0 && ya(za) - br.y(za) > 13 && k % 2 === 0) { g.solid(col).beam(x - hw - 1, ya(za) - 0.2, za, x + hw + 1, ya(za) - 0.2, za, 0.8, 1.0); W.glow.push(x, ya(za), za, 3, 255, 200, 140, 0); }
    }
    W.glow.push(x, ya(0) + 2, 0, 4, 255, 60, 40, 1);
    for (const e of [-1, 1]) for (const s of [-1, 1]) { const g = W.gb(x, e * S), cx = x + s * (hw + 1); g.solid(0xbdbdb6).box(cx - 2, -12, e * S - 3, cx + 2, br.y(e * S) - 1, e * S + 3, 60); C.addBox(cx - 2, e * S - 3, cx + 2, e * S + 3, -12, br.y(e * S) - 1); }
  }
  function trussBridge(br) {
    const x = br.x, rw = C.CLS[br.cls].hw, H = 10.5, col = 0x3f8f86, NP = 36, zA = -216.9, dz = 433.8 / NP, xs = [x - rw - 0.25, x + rw + 0.25];
    for (let k = 0; k <= NP; k++) {
      const z = zA + k * dz, z2 = z + dz, g = W.gb(x, z), yb = br.y(z) + 0.7, yt = br.y(z) + H, yb2 = br.y(z2) + 0.7, yt2 = br.y(z2) + H;
      for (const xx of xs) {
        g.solid(col).beam(xx, yb, z, xx, yt, z, 0.45);
        if (k < NP) { g.beam(xx, yt, z, xx, yt2, z2, 0.6, 0.7); if (k % 2 === 0) g.beam(xx, yb, z, xx, yt2, z2, 0.4); else g.beam(xx, yt, z, xx, yb2, z2, 0.4); g.lay(0, M.NIGHT).c(0x9fe8ff).beam(xx + (xx < x ? 0.36 : -0.36), yt - 0.1, z, xx + (xx < x ? 0.36 : -0.36), yt2 - 0.1, z2, 0.06, 0.3); }
      }
      g.solid(col).beam(xs[0], yt, z, xs[1], yt, z, 0.45);
      if (k < NP) g.beam(xs[k % 2], yt, z, xs[1 - k % 2], yt2, z2, 0.22);
      if (k % 6 === 3) W.glow.push(x, yt + 0.6, z, 2.6, 160, 230, 255, 0);
    }
    W.glow.push(x, br.y(0) + H + 2, 0, 4, 255, 60, 40, 1);
  }
  function suspBridge(br) {
    const x = br.x, hw = br.hw, ZT = 104, HT = 74, y0 = br.y(0) + 7, yTop = br.y(ZT) + HT;
    const cy = z => { const a = Math.abs(z); return a <= ZT ? y0 + (yTop - y0) * (a / ZT) * (a / ZT) : lerp(yTop, br.y(238) + 1.4, (a - ZT) / (238 - ZT)); };
    for (const e of [-1, 1]) {
      const zp = e * ZT, g = W.gb(x, zp), yd = br.y(zp);
      for (const s of [-1, 1]) { const bx = x + s * (hw + 1.3); g.solid(0xd9d4c8).beam(bx, -9, zp, bx, yTop + 1.5, zp, 4.2, 3.0); C.addBox(bx - 1.5, zp - 2.1, bx + 1.5, zp + 2.1, -9, yd + 12); W.glow.push(bx, yTop + 2.6, zp, 4, 255, 60, 40, 1); g.lay(0, M.NIGHT).c(0xcfe6ff).beam(bx, yd + 2, zp + 2.14, bx, yTop, zp + 2.14, 0.1, 0.6).beam(bx, yd + 2, zp - 2.14, bx, yTop, zp - 2.14, 0.1, 0.6); }
      g.solid(0xd9d4c8);
      for (const hh of [yd + 24, yd + 48, yTop - 1.5]) g.beam(x - hw - 1.3, hh, zp, x + hw + 1.3, hh, zp, 2.6, 3.2);
      g.solid(0xcfc9bb).box(x - hw - 3, -9, zp - 4, x + hw + 3, yd - 1.7 - 0.2, zp + 4, 60);
    }
    for (let z = -238; z < 238; z += 8.5) {
      const z2 = Math.min(238, z + 8.5), g = W.gb(x, z);
      for (const s of [-1, 1]) {
        const xc = x + s * (hw + 1.3);
        g.solid(0x9aa0a6).beam(xc, cy(z), z, xc, cy(z2), z2, 0.5);
        if (cy(z) - br.y(z) > 2 && Math.abs(Math.abs(z) - ZT) > 5) g.solid(0xc9ccd0).beam(xc, br.y(z) - 0.3, z, xc, cy(z), z, 0.12);
        W.glow.push(xc, cy(z) + 0.5, z, 2.3, 255, 238, 205, 0);
      }
    }
  }
  function fountainBridge(br) {
    const x = br.x, hw = br.hw;
    for (let z = -200; z < 200; z += 40) for (const s of [-1, 1]) {
      const g = W.gb(x, z + 20), xx = x + s * (hw + 0.12);
      g.solid(0x7c8288).beam(xx, br.y(z) - 0.9, z, xx, br.y(z + 40) - 0.9, z + 40, 0.22);
      g.lay(0, M.NIGHT).c(SG.hsl((z + 200) / 400, 0.9, 0.62)).beam(xx + s * 0.06, br.y(z) - 0.5, z, xx + s * 0.06, br.y(z + 40) - 0.5, z + 40, 0.06, 0.22);
    }
    W.fountain = { x, hw, y: br.y };
    // 분수 물줄기 (실시간)
    W.dyn.push(function (t, env, cam) {
      const G = SG.gfx, f = W.fountain, n = env.night;
      if (Math.abs(cam.x - f.x) > 900 || Math.abs(cam.z) > 1100) return;
      const lyr = T.L.glow, wy = C.RIV.waterY;
      for (let k = 0; k < 44; k++) for (const s of [-1, 1]) {
        const z = -193 + k * 9, ph = t * 1.1 + k * 0.42 + (s > 0 ? 1.7 : 0), pw = 0.62 + 0.38 * Math.sin(ph);
        const c = SG.hsl(k / 44 + t * 0.03, 0.85, 0.6), d = 0.16 + n * 0.84, a = 60 + 150 * n;
        const r = lerp(215, (c >> 16) & 255, n) * d, gg = lerp(232, (c >> 8) & 255, n) * d, b = lerp(255, c & 255, n) * d;
        let px = f.x + s * (f.hw + 0.2), py = f.y(z) - 0.6;
        const vx = s * 8.5 * pw, vy0 = 3.2 * pw;
        for (let q = 0; q < 4; q++) {
          const t0 = q * 0.42, t1 = t0 + 0.42, x0 = px + vx * t0, y0 = py + vy0 * t0 - 4.9 * t0 * t0, x1 = px + vx * t1, y1 = Math.max(wy, py + vy0 * t1 - 4.9 * t1 * t1);
          if (y0 <= wy) break;
          G.quad(0, x0, y0, z - 0.55, x0, y0, z + 0.55, x1, y1, z + 0.75, x1, y1, z - 0.75, lyr, r, gg, b, a, 0.3, 0, 0.7, 1);
        }
      }
    });
  }
  // 달섬대교 → 달섬 보행 램프
  function isleRamp(br) {
    const I = C.ISLE, x0 = br.x + br.hw, len = 64, x1 = x0 + len, ya = br.y(I.z), yb = C.corridorY(x1, I.z) + 0.02, z0 = I.z - 3.2, z1 = I.z + 3.2;
    const yr = xx => lerp(ya, yb, clamp((xx - x0) / len, 0, 1));
    C.decks.push({ x0, x1, z0, z1, y: (xx) => yr(xx), ramp: true });
    for (let k = 0; k < 8; k++) {
      const xa = x0 + len * k / 8, xb = x0 + len * (k + 1) / 8, g = W.gb((xa + xb) / 2, I.z), h0 = yr(xa), h1 = yr(xb);
      g.lay(L.pave).c(0xf0f0f0).quad(xa, h0, z1, xb, h1, z1, xb, h1, z0, xa, h0, z0, xa / 4, 0, xb / 4, 1.6);
      g.solid(0x7c8084).quad(xa, h0 - 0.45, z0, xb, h1 - 0.45, z0, xb, h1 - 0.45, z1, xa, h0 - 0.45, z1);
      for (const zz of [z0, z1]) {
        g.solid(0xa3a4a0).quad(xa, h0 - 0.45, zz, xb, h1 - 0.45, zz, xb, h1 + 0.5, zz, xa, h0 + 0.5, zz).quad(xb, h1 - 0.45, zz, xa, h0 - 0.45, zz, xa, h0 + 0.5, zz, xb, h1 + 0.5, zz);
        g.solid(0x5c6268).beam(xa, h0 + 1.15, zz, xb, h1 + 1.15, zz, 0.09); g.cbox(xa, h0 + 0.5, zz, 0.07, 0.65, 0.07, 60);
        C.addBox(xa, zz - 0.14, xb, zz + 0.14, Math.min(h0, h1) - 0.4, Math.max(h0, h1) + 1.3, false);
      }
      if (k < 7 && h1 - C.corridorY(xb, I.z) > 1.5) { g.solid(0xb4b4ae).cbox(xb, C.corridorY(xb, I.z) - 1, I.z, 0.7, h1 - C.corridorY(xb, I.z) + 0.6, 2.4, 60); C.addBox(xb - 0.35, I.z - 1.2, xb + 0.35, I.z + 1.2, -6, h1 - 0.4, false); }
    }
    const g = W.gb(x0, I.z);
    W.signQ(g, T.plain('h', 'isle', '달섬 가는 길', '#15c9a5', '#ffffff'), br.x + br.hw - 0.4, ya + 2.3, I.z - 3.3, 2.6, 0.65, -1, 0, M.SIGN, true);
    g.solid(0x4a4f57).cyl(br.x + br.hw - 0.4, ya + 0.5, I.z - 3.3, 0.06, 1.9, 5);
  }

  // ---------- 남산 ----------
  W.zoneGen.namsan = function (b, R) {
    L = T.L;
    const N = C.NAMSAN, TU = C.TUNNEL, y = C.CURB, st = N.step, hf = N.hf, w = N.w, G = SG.gfx;
    // 가장자리 인도
    const strip = (x0, z0, x1, z1) => { for (let xa = x0; xa < x1 - 0.1; xa += 120) for (let za = z0; za < z1 - 0.1; za += 120) { const xb = Math.min(xa + 120, x1), zb = Math.min(za + 120, z1); W.gb((xa + xb) / 2, (za + zb) / 2).lay(L.pave).c(0xffffff).top(xa, za, xb, zb, y, 4); } };
    const curb = (x0, z0, x1, z1) => W.gb((x0 + x1) / 2, (z0 + z1) / 2).solid(0x9c9a94).wall(x0, z0, x1, z1, 0, y);
    for (const px of [[b.x0, -11.2], [11.2, b.x1]]) { strip(px[0], b.z0, px[1], N.z0); strip(px[0], N.z1, px[1], b.z1); curb(px[1], b.z0, px[0], b.z0); curb(px[0], b.z1, px[1], b.z1); }
    strip(b.x0, N.z0, N.x0, N.z1); curb(b.x0, b.z0, b.x0, b.z1);
    strip(N.x1, N.z0, b.x1, -685.2); strip(N.x1, -674.8, b.x1, N.z1); curb(b.x1, -685.2, b.x1, b.z0); curb(b.x1, b.z1, b.x1, -674.8);
    C.pedLoops.push({ x0: b.x0 + 1.7, z0: b.z0 + 1.7, x1: b.x1 - 1.7, z1: b.z1 - 1.7, w: 0.5 });
    // 산 지형
    const xs = [], zs = []; for (let i = 0; i < w; i++) xs.push(N.x0 + i * st); for (let j = 0; j < N.h; j++) zs.push(N.z0 + j * st);
    const HF = (x, z) => hf[Math.round((z - N.z0) / st) * w + Math.round((x - N.x0) / st)];
    const jS = Math.round((TU.z1 - N.z0) / st) - 1, jN = Math.round((TU.z0 - N.z0) / st);
    gridTerrain(xs, zs, {
      y: HF, uv: 6,
      layer: (i, j, xc, zc, yc, ny, ya, yb, y2, yd) => {
        if (ya < 0.01 && yb < 0.01 && y2 < 0.01 && yd < 0.01) return -1;
        if ((j === jS || j === jN) && Math.abs(xc) < 15) return -1;
        if (Math.hypot(xc - N.cx, zc - N.cz) < N.plateau - 1) return L.plaza;
        return ny < 0.74 ? L.rock : L.grass;
      },
      col: (x, z, yy, ny) => {
        const n = SG.fbm(x * 0.03 + 3, z * 0.03 + 1, 3), rd = C.namsanRoadDist(x, z);
        if (Math.hypot(x - N.cx, z - N.cz) < N.plateau + 1) return 0xf2efe8;
        let c = SG.shade(0xdcebd0, 0.74 + n * 0.3);
        if (ny < 0.8) c = SG.mixHex(c, 0xcfc8ba, smooth(0.8, 0.66, ny));
        if (rd < 9.5) c = SG.mixHex(0xd8d0bc, c, smooth(5.5, 9.5, rd));
        return c;
      }
    });
    // 순환도로
    const P = N.path;
    ribbon(P, N.roadHW, L.asphalt, 0xffffff, 255, 1 / 8, 0.035, 0, N.roadHW * 2 / 8);
    ribbon(P, 0.07, L.lines, 0xf2c230, 235, 0, 0.06, 0, 1);
    for (const s of [-1, 1]) ribbon(P.map((p, k) => { const a = P[Math.max(0, k - 1)], c = P[Math.min(P.length - 1, k + 1)], l = Math.hypot(c.x - a.x, c.z - a.z) || 1; return { x: p.x - (c.z - a.z) / l * s * (N.roadHW - 0.4), z: p.z + (c.x - a.x) / l * s * (N.roadHW - 0.4), y: p.y }; }), 0.07, L.lines, 0xf2f2ee, 230, 0, 0.06, 0, 1);
    for (let k = 4; k < P.length - 3; k++) {
      const p = P[k], a = P[k - 1], c = P[k + 1], l = Math.hypot(c.x - a.x, c.z - a.z) || 1, tx = (c.x - a.x) / l, tz = (c.z - a.z) / l;
      let ox = -tz, oz = tx; if (ox * (p.x - N.cx) + oz * (p.z - N.cz) < 0) { ox = -ox; oz = -oz; }   // 바깥(내리막) 쪽
      const g = W.gb(p.x, p.z), px = p.x + ox * (N.roadHW + 0.7), pz = p.z + oz * (N.roadHW + 0.7), py = C.namsanY(px, pz);
      g.solid(0xf4f4f0).cbox(px, py, pz, 0.12, 0.85, 0.12, 61); g.lay(0, M.NIGHT).c(0xff5030).cbox(px - tx * 0.07, py + 0.55, pz - tz * 0.07, 0.13, 0.18, 0.13, 60); g.lay(0, 0);
      if (k % 4 === 0) W.lamp(g, px + ox * 0.5, C.namsanY(px + ox * 0.5, pz + oz * 0.5), pz + oz * 0.5, -ox, -oz, 7.2, 1.6, true);
    }
    { const g = W.gb(438, -689); W.signQ(g, T.plain('big', 'nsroad', '남산 하늘타워 가는 길', '#6b4a2f', '#f6e7c8', '순환도로 · 제한속도 30'), 436, y + 3.2, -688.5, 7, 1.75, 1, 0, M.PLAIN, true); g.solid(0x5a4632).cyl(436, y, -685.4, 0.12, 5, 5).cyl(436, y, -691.6, 0.12, 5, 5); C.addCyl(436, -685.4, 0.2, y, y + 5); C.addCyl(436, -691.6, 0.2, y, y + 5); }
    // 터널
    {
      const hw = TU.hw, H = TU.h, z0 = TU.z0, z1 = TU.z1;
      for (let z = z0; z < z1; z += 40) {
        const zb = Math.min(z + 40, z1), zm = (z + zb) / 2, g = W.gb(0, zm), u = (zb - z) / 4;
        g.lay(L.concrete).c(0xefe8d6); g.wall(-hw, zb, -hw, z, 0, 3.4, 0, u, 0, 0.85); g.wall(hw, z, hw, zb, 0, 3.4, 0, u, 0, 0.85);
        g.c(0x938d82); g.wall(-hw, zb, -hw, z, 3.4, H, 0, u, 0, 1); g.wall(hw, z, hw, zb, 3.4, H, 0, u, 0, 1);
        g.c(0x6c6862).quad(-hw, H, z, hw, H, z, hw, H, zb, -hw, H, zb, 0, 0, 5, u);
        g.solid(0xe07a2e); g.wall(-hw + 0.02, zb, -hw + 0.02, z, 1.05, 1.3); g.wall(hw - 0.02, z, hw - 0.02, zb, 1.05, 1.3);
        g.lay(0, M.LED).c(0xffd49a); g.wall(-hw + 0.03, zb - 4, -hw + 0.03, z + 4, 5.5, 5.85); g.wall(hw - 0.03, z + 4, hw - 0.03, zb - 4, 5.5, 5.85);
        for (const s of [-1, 1]) { W.glow.push(s * (hw - 0.5), 5.7, zm - 10, 3.2, 255, 200, 130, 2); W.glow.push(s * (hw - 0.5), 5.7, zm + 10, 3.2, 255, 200, 130, 2); }
        W.pool(g, -5.5, 0, zm, 15, 0xffc890, 120); W.pool(g, 5.5, 0, zm, 15, 0xffc890, 120);
      }
      C.addBox(-hw - 2, z0, -hw, z1, 0, H + 1); C.addBox(hw, z0, hw + 2, z1, 0, H + 1);
      for (const pt of [[z1, 1], [z0, -1]]) {
        const zp = pt[0], dir = pt[1], zin = zp - dir * 6, zout = zp + dir * 0.6, za = Math.min(zin, zout), zb = Math.max(zin, zout);
        let top = 0; for (let x = -15; x <= 15; x += 5) top = Math.max(top, HF(x, zp - dir * 5));
        top += 1.6; const g = W.gb(0, zp);
        g.lay(L.concrete).c(0xd9d5cb).box(-16.5, 0, za, -hw, top, zb, 61).box(hw, 0, za, 16.5, top, zb, 61).box(-hw, H, za, hw, top, zb, 63);
        g.solid(0xe8c62c).box(-hw - 0.3, H - 0.25, zout - dir * 0.05 - 0.05, hw + 0.3, H, zout - dir * 0.05 + 0.05);
        const sh = clamp(top - H - 1.0, 1.2, 2.75);
        W.signQ(g, T.plain('big', 'tunnel', '남산터널', '#1c4fa3', '#ffffff', 'NAMSAN TUNNEL · 전조등을 켜세요'), 0, H + 0.5, zout + dir * 0.06, sh * 4, sh, 0, dir, M.SIGN);
        C.addBox(-16.5, za, -hw, zb, 0, top); C.addBox(hw, za, 16.5, zb, 0, top); C.addBox(-hw, za, hw, zb, H, top, false);
        for (const s of [-1, 1]) W.glow.push(s * 8, H + 0.2, zout + dir * 0.4, 3, 255, 215, 150, 0);
      }
    }
    // 정상 광장과 하늘타워
    const ty = N.top + y, cx = N.cx, cz = N.cz;
    skyTower(W.gb(cx, cz), cx, ty, cz);
    { const g = W.gb(cx + 26, cz + 18); W.pavilion(g, cx + 26, ty, cz + 18, 4.6, R); }
    for (let k = 0; k < 5; k++) C.pois.parking.push({ x: cx + 21 + k * 3, z: cz - 30, yaw: Math.PI, type: ['suv', 'sedan', 'compact', 'scooter', 'sports'][k] });
    { const g = W.gb(cx + 27, cz - 30); g.decal().lay(L.lines).c(0xf2f2ee, 225); for (let k = 0; k <= 5; k++) g.topUV(cx + 19.5 + k * 3 - 0.06, cz - 33, cx + 19.5 + k * 3 + 0.06, cz - 27.4, ty + 0.03, 0, 0.06, 1, 0.3); g.opaque(); }
    for (let k = 0; k < 28; k++) { // 전망 난간
      const a0 = k / 28 * 6.283, a1 = (k + 1) / 28 * 6.283, r = N.plateau + 0.5, ax = cx + Math.cos(a0) * r, az = cz + Math.sin(a0) * r, bx = cx + Math.cos(a1) * r, bz = cz + Math.sin(a1) * r;
      if (Math.abs(a0 - 4.71) < 0.5) continue;
      const g = W.gb(ax, az); g.solid(0x6a6e74).beam(ax, ty + 1.05, az, bx, ty + 1.05, bz, 0.08).beam(ax, ty + 0.55, az, bx, ty + 0.55, bz, 0.05).cbox(ax, ty, az, 0.1, 1.1, 0.1, 60);
      C.addCyl(ax, az, 0.16, ty - 1, ty + 1.2);
      if (k % 4 === 0) W.lamp(g, cx + Math.cos(a0) * (r - 1.2), ty, cz + Math.sin(a0) * (r - 1.2), -Math.cos(a0), -Math.sin(a0), 5, 0.8, true);
    }
    C.pois.landmarks.push({ x: cx + 6, z: cz - 24, name: '남산 하늘타워' });
    // 케이블카
    const lo = { x: -150, z: -432 }, up = { x: -30, z: -652 };
    lo.y = C.namsanY(lo.x, lo.z); up.y = ty;
    for (const s of [lo, up]) {
      const g = W.gb(s.x, s.z), sn = s === lo ? 1 : -1, zE = s.z + sn * 4.8, zB = s.z - sn * 4.8;
      g.seed(9).lay(L.f_glassC, M.FACADE).c(0xffffff).wallsRect(s.x - 6, s.z - 5, s.x + 6, s.z + 5, s.y, s.y + 4.4, 3, 4.4, s === lo ? 14 : 11);
      {   // 입구 쪽은 가운데 4.8m를 틔우고 양옆만 벽(바깥 유리 + 안벽)
        const y0 = s.y, y1 = s.y + 4.4, zo = s.z + sn * 5, zi = s.z + sn * 4.9, zk = s.z - sn * 4.9, xa = s.x - 5.9, xb = s.x + 5.9;
        if (sn > 0) g.wall(s.x - 6, zo, s.x - 2.4, zo, y0, y1, 0, 0.25, 0, 0.25).wall(s.x + 2.4, zo, s.x + 6, zo, y0, y1, 0.25, 0.5, 0, 0.25);
        else g.wall(s.x - 2.4, zo, s.x - 6, zo, y0, y1, 0, 0.25, 0, 0.25).wall(s.x + 6, zo, s.x + 2.4, zo, y0, y1, 0.25, 0.5, 0, 0.25);
        g.solid(0x8f959c).wall(xb, s.z - 4.9, xb, s.z + 4.9, y0, y1).wall(xa, s.z + 4.9, xa, s.z - 4.9, y0, y1);
        if (sn > 0) g.wall(xa, zk, xb, zk, y0, y1).wall(xb, zi, s.x + 2.4, zi, y0, y1).wall(s.x - 2.4, zi, xa, zi, y0, y1);
        else g.wall(xb, zk, xa, zk, y0, y1).wall(xa, zi, s.x - 2.4, zi, y0, y1).wall(s.x + 2.4, zi, xb, zi, y0, y1);
        g.solid(0x6f757c).box(s.x - 2.5, y0, Math.min(zo, zi), s.x - 2.4, y1, Math.max(zo, zi), 4).box(s.x + 2.4, y0, Math.min(zo, zi), s.x + 2.5, y1, Math.max(zo, zi), 8);
      }
      g.solid(0xe8432f).box(s.x - 7, s.y + 4.4, s.z - 6, s.x + 7, s.y + 9, s.z + 6, 61).box(s.x - 7, s.y + 4.4, s.z - 6, s.x + 7, s.y + 4.5, s.z + 6, 2);
      W.signQ(g, T.plain('big', 'cable', '남산 케이블카', '#e8432f', '#ffffff', '하늘타워까지 3분 · 편도 2,000원'), s.x, s.y + 5.6, s.z + sn * 6.06, 10, 2.5, 0, sn, M.SIGN);
      C.addBox(s.x - 6, zB - 0.2, s.x + 6, zB + 0.2, s.y, s.y + 9);
      C.addBox(s.x - 6, zE - 0.2, s.x - 2.4, zE + 0.2, s.y, s.y + 9); C.addBox(s.x + 2.4, zE - 0.2, s.x + 6, zE + 0.2, s.y, s.y + 9);
      C.addBox(s.x - 6.2, s.z - 5, s.x - 5.8, s.z + 5, s.y, s.y + 9); C.addBox(s.x + 5.8, s.z - 5, s.x + 6.2, s.z + 5, s.y, s.y + 9);
      W.glow.push(s.x, s.y + 4, s.z + sn * 6.5, 3, 255, 220, 190, 0);
    }
    const ca = [lo.x, lo.y + 8.4, lo.z - 6], cb = [up.x, up.y + 8.4, up.z + 6];
    for (const o of [-1.6, 1.6]) { const g = W.gb((ca[0] + cb[0]) / 2, (ca[2] + cb[2]) / 2); g.solid(0x2a2d33).beam(ca[0] + o, ca[1], ca[2], cb[0] + o, cb[1], cb[2], 0.09); }
    for (const t of [0.3, 0.64]) { const px = lerp(ca[0], cb[0], t), pz = lerp(ca[2], cb[2], t), py = C.namsanY(px, pz), top = lerp(ca[1], cb[1], t) + 0.4, g = W.gb(px, pz); g.solid(0xd8d8d2).beam(px, py - 1, pz, px, top, pz, 0.9, 0.9).beam(px - 2.4, top, pz, px + 2.4, top, pz, 0.5, 0.5); C.addCyl(px, pz, 0.7, py - 1, top); }
    C.pois.cable = { lo: { x: lo.x, z: lo.z + 7.5, y: lo.y }, up: { x: up.x, z: up.z - 7.5, y: up.y }, a: ca, b: cb };
    C.pois.landmarks.push({ x: lo.x, z: lo.z + 9, name: '남산 케이블카 승강장' });
    // 숲
    const RT = SG.rng(4242);
    for (let k = 0; k < 5200; k++) {
      const tx = RT.range(N.x0 + 5, N.x1 - 5), tz = RT.range(N.z0 + 5, N.z1 - 5);
      if (C.namsanRoadDist(tx, tz) < N.roadHW + 3.4) continue;
      if (Math.hypot(tx - cx, tz - cz) < N.plateau + 4) continue;
      if (Math.abs(tx) < 27 && (tz > TU.z1 - 9 || tz < TU.z0 + 9)) continue;
      if (Math.hypot(tx - lo.x, tz - lo.z) < 15 || (tx > 425 && Math.abs(tz + 680) < 14)) continue;
      const yy = C.namsanY(tx, tz); if (yy < 1 && RT() < 0.45) continue;
      const q = RT(); W.tree(W.gb(tx, tz), tx, yy, tz, q < 0.62 ? 'forest' : q < 0.8 ? 'pine' : q < 0.9 ? 'maple' : q < 0.96 ? 'cherry' : 'ginkgo', RT, RT.range(0.95, 1.5));
    }
  };
  function skyTower(g, x, y, z) {
    g.seed(3);
    // 기단 (전시관)
    g.lay(L.f_glassC, M.FACADE).c(0xffffff); ring(g, x, z, y, y + 8.8, 14, 14, 28, 7, 0, 0.5);
    g.lay(L.plaza).c(0xe8e4da); disc(g, x, y + 8.8, z, 15.2, 28); g.solid(0xd9d5cb); ring(g, x, z, y + 8.2, y + 9.4, 15.2, 15.2, 28, 1);
    C.addCyl(x, z, 14.1, y, y + 9.4);
    // 기둥
    g.solid(0xe9e6de).cyl(x, y + 8.8, z, 4.6, 76, 20, 3.5, 0);
    for (let k = 0; k < 5; k++) { g.lay(0, M.NIGHT).c([0x6fe0ff, 0x9f8cff, 0xff8fd0, 0x6fe0ff, 0xffe08a][k]); ring(g, x, z, y + 20 + k * 13, y + 21.2 + k * 13, 4.5 - k * 0.16, 4.48 - k * 0.16, 20, 1); }
    // 전망대
    const py = y + 84;
    g.solid(0xdedbd2).cyl(x, py, z, 3.6, 4.5, 24, 11.5, 0); disc(g, x, py, z, 3.6, 12, true);
    g.lay(L.f_glassB, M.FACADE).c(0xffffff); ring(g, x, z, py + 4.5, py + 12.3, 11.5, 11.5, 32, 6, 0, 0.5);
    g.lay(0, M.NIGHT).c(0x7fe8ff); ring(g, x, z, py + 12.3, py + 13.0, 11.7, 11.7, 32, 1);
    g.solid(0xdedbd2).cyl(x, py + 13, z, 11.7, 0.5, 32, 10.4, 0);
    g.lay(L.f_glassA, M.FACADE).c(0xe8f4ff); ring(g, x, z, py + 13.5, py + 17.4, 10.2, 9.6, 32, 6, 0, 0.25);
    g.solid(0xcfccc4).cyl(x, py + 17.4, z, 9.8, 4.2, 28, 2.6, 0);
    // 안테나
    for (let k = 0; k < 9; k++) g.solid(k % 2 ? 0xf2f2ee : 0xd8362c).cyl(x, py + 21.6 + k * 5.2, z, 1.5 - k * 0.14, 5.2, 8, 1.5 - (k + 1) * 0.14, 0);
    g.solid(0x8a8f96).cyl(x, py + 68.4, z, 0.16, 9, 5, 0.05, 0);
    W.glow.push(x, py + 78, z, 5, 255, 50, 40, 1); W.glow.push(x, py + 45, z, 4, 255, 50, 40, 1); W.glow.push(x, py + 21.6, z, 4, 255, 50, 40, 1);
    W.glow.push(x, py + 9, z, 34, 130, 220, 255, 0);
    W.tower = { x, z, y: py + 12.6, r: 11.9 };
  }

  // ---------- 외곽 ----------
  W.buildOutskirts = function () {
    L = T.L;
    const B = C.BOUND, xs = [], zs = [];
    for (let x = -4200; x <= 4200; x += 60) xs.push(x);
    for (let z = -4200; z <= 4080; z += 60) zs.push(z);
    gridTerrain(xs, zs, {
      y: C.outY, uv: 14, distantTerrain: true,
      layer: (i, j, xc, zc, yc, ny) => { if ((xc > B.x0 && xc < B.x1 && zc > B.z0 && zc < B.z1) || (zc > -240 && zc < 240)) return -1; return (ny < 0.7 || yc > 340) ? L.rock : L.grass; },
      col: (x, z, y, ny) => { const n = SG.fbm(x * 0.006 + 9, z * 0.006 + 2, 3); let c = SG.mixHex(0xc4d8b4, 0x93b088, clamp(y / 160 + n * 0.5 - 0.2, 0, 1)); if (ny < 0.78 || y > 300) c = SG.mixHex(c, 0xcfc9bd, clamp(smooth(0.78, 0.6, ny) + smooth(300, 420, y), 0, 1)); return SG.shade(c, 0.8 + n * 0.3); }
    });
    // 월드 경계 (보이지 않는 벽)
    C.addBox(B.x0 - 8, B.z0 - 8, B.x0, B.z1 + 8, -30, 400, false); C.addBox(B.x1, B.z0 - 8, B.x1 + 8, B.z1 + 8, -30, 400, false);
    C.addBox(B.x0, B.z0 - 8, B.x1, B.z0, -30, 400, false); C.addBox(B.x0, B.z1, B.x1, B.z1 + 8, -30, 400, false);
    // 경계 숲
    const R = SG.rng(8080);
    for (let k = 0; k < 2600; k++) {
      const side = k % 4, t = R(), d = R.range(4, 150);
      let x, z; if (side === 0) { x = lerp(B.x0, B.x1, t); z = B.z0 - d; } else if (side === 1) { x = lerp(B.x0, B.x1, t); z = B.z1 + d; } else if (side === 2) { x = B.x0 - d; z = lerp(B.z0, B.z1, t); } else { x = B.x1 + d; z = lerp(B.z0, B.z1, t); }
      if (Math.abs(z) < 262) continue;
      W.tree(W.gb(x, z), x, C.outY(x, z), z, R() < 0.7 ? 'forest' : 'pine', R, R.range(1.2, 2.1), true);
    }
  };
  W.zoneGen.verge = function (b, R) {
    L = T.L; const y = C.CURB;
    for (let xa = b.x0; xa < b.x1 - 0.1; xa += 120) for (let za = b.z0; za < b.z1 - 0.1; za += 120) {
      const xb = Math.min(xa + 120, b.x1), zb = Math.min(za + 120, b.z1), g = W.gb((xa + xb) / 2, (za + zb) / 2);
      g.lay(L.grass).c(0xdfe8d2).top(xa, za, xb, zb, y, 6);
      const n = Math.round((xb - xa) * (zb - za) / 150);
      for (let k = 0; k < n; k++) { const tx = R.range(xa + 1.5, xb - 1.5), tz = R.range(za + 1.5, zb - 1.5); W.tree(W.gb(tx, tz), tx, y, tz, R() < 0.55 ? 'forest' : R() < 0.5 ? 'pine' : 'zelkova', R, R.range(1, 1.7)); }
    }
    // 도로 쪽 연석
    const g = W.gb((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2); g.solid(0x9c9a94);
    for (let k = 0; k < 4; k++) { const s = W.sideSeg(b.x0, b.z0, b.x1, b.z1, k); g.wall(s[0], s[1], s[2], s[3], 0, y); }
  };

  // ---------- 실시간 월드 효과 ----------
  W.initDyn = function () {
    const G = SG.gfx, g = new SG.GB(256);
    // 케이블카 객차
    g.solid(0xe8432f).box(-1.3, -3.1, -1.7, 1.3, -2.5, 1.7, 63).box(-1.3, -1.25, -1.7, 1.3, -0.9, 1.7, 63);
    g.solid(0xbfe3f2, 200).box(-1.24, -2.5, -1.64, 1.24, -1.25, 1.64, 60);
    g.solid(0xf4f4f0).box(-1.34, -2.56, -1.74, 1.34, -2.4, 1.74, 60);
    g.solid(0x33373c).box(-0.08, -0.9, -0.08, 0.08, 0, 0.08, 60).box(-0.5, -0.08, -0.5, 0.5, 0.1, 0.5);
    W.cabin = G.mesh('cabin', g.bake(), { cap: 4 });
    W.dyn.push(function (t, env, cam) {
      const cb = C.pois.cable; if (!cb) return;
      const a = cb.a, b = cb.b, yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
      for (let k = 0; k < 2; k++) {
        const ph = (t * 0.012 + k * 0.5) % 1, u = 0.5 - 0.5 * Math.cos(ph * 6.283), o = k ? 1.6 : -1.6;
        const x = lerp(a[0], b[0], u) + o, yy = lerp(a[1], b[1], u), z = lerp(a[2], b[2], u);
        G.draw(W.cabin, x, yy, z, yaw, 0, 0, 1, 1, 1, 1, 1, 1, 1);
        if (env.night > 0.3) G.glow(x, yy - 1.8, z, 2.2, 255, 230, 180, 2);
      }
      // 하늘타워 회전 조명
      const tw = W.tower; if (tw && env.night > 0.25) { const a2 = t * 0.5; for (let k = 0; k < 3; k++) G.glow(tw.x + Math.cos(a2 + k * 2.094) * tw.r, tw.y, tw.z + Math.sin(a2 + k * 2.094) * tw.r, 6, 255, 255, 255, 2); }
    });
  };
  W.update = function (t, env, cam) { for (let k = 0; k < W.dyn.length; k++) W.dyn[k](t, env, cam); };
})();
