/* 빨리빨리 서울 — city: 도시 배치(도로 격자·구역·한강·남산), 지형 높이, 충돌, 길찾기 */
(function () {
  'use strict';
  const SG = window.SG, D = SG.data, lerp = SG.lerp, smooth = SG.smooth;
  const C = SG.city = {};

  // ---------- 도로 격자 ----------
  const XS = C.XS = [-1500, -1340, -1180, -1020, -880, -740, -600, -450, -300, -150, 0, 150, 300, 450, 600, 750, 900, 1040, 1180, 1340, 1500];
  const ZS = C.ZS = [-1520, -1380, -1240, -1100, -960, -820, -680, -540, -400, -256, 256, 400, 540, 680, 820, 960, 1100, 1240, 1380];
  const colCls = C.colCls = 'BCACBCABBCACBBACBCACB'.split('');
  const rowCls = C.rowCls = 'BCACBCCCBEECACBCACB'.split('');
  const NX = C.NX = XS.length, NZ = C.NZ = ZS.length, CX = C.CX = NX - 1, CZ = C.CZ = NZ - 1;
  // 도로 등급: hw 반폭, lanes 편도 차로 수, lw 차로 폭, med 중앙분리대 반폭, sw 인도 폭, speed 제한속도(km/h)
  const CLS = C.CLS = {
    E: { hw: 15, lanes: 4, lw: 3.4, med: 1.4, sw: 3.5, speed: 80, rank: 4 },
    A: { hw: 11, lanes: 3, lw: 3.3, med: 1.1, sw: 5, speed: 60, rank: 3 },
    B: { hw: 6.6, lanes: 2, lw: 3.2, med: 0.2, sw: 3.5, speed: 50, rank: 2 },
    C: { hw: 3.5, lanes: 1, lw: 3.5, med: 0, sw: 2.5, speed: 30, rank: 1 }
  };
  C.BOUND = { x0: -1560, x1: 1560, z0: -1560, z1: 1440 };
  C.RIV = { z0: -240, z1: 240, waterY: -6 };
  C.CURB = 0.18;
  C.rivC = x => 30 * Math.sin(x * 0.0021 + 0.5) + 16 * Math.sin(x * 0.0057 + 2.1);
  C.rivH = x => 128 + 16 * Math.sin(x * 0.0033 + 1.0);
  C.ISLE = { x: -300, z: 0, rx: 120, rz: 34 };
  C.ISLE.z = C.rivC(-300) + 4;
  C.BRIDGE_COLS = D.bridges.map(b => b.col);
  C.TUNNEL = { col: 10, x: 0, z0: -880, z1: -480, hw: 10.6, h: 7.4 };
  C.NAMSAN = { x0: -440, x1: 440, z0: -950, z1: -410, cx: 0, cz: -680, rx: 400, rz: 235, H: 108, step: 5 };

  // 구역 (셀 범위)
  const ZONES = C.ZONES = [
    { id: 'namsan', i0: 7, i1: 12, j0: 4, j1: 7 }, { id: 'palace', i0: 8, i1: 11, j0: 0, j1: 1 }, { id: 'campus', i0: 0, i1: 1, j0: 0, j1: 1 },
    { id: 'hanok', i0: 5, i1: 6, j0: 0, j1: 1 }, { id: 'station', i0: 4, i1: 5, j0: 5, j1: 6 }, { id: 'forest', i0: 15, i1: 16, j0: 6, j1: 7 },
    { id: 'mir', i0: 17, i1: 18, j0: 10, j1: 11 }, { id: 'stadium', i0: 17, i1: 18, j0: 12, j1: 13 }, { id: 'expo', i0: 12, i1: 13, j0: 12, j1: 12 }
  ];
  // 일반 셀 용도: B 업무, C 상가, V 빌라, A 아파트, P 공원, M 시장, I IT밸리
  const PLAN = [
    '..CCC..C....VVVVVVVV', '..CCC..C....VVCVVVVV', 'VCCCCCCBBBBBBKCCVVVV', 'VVCCCCCBBBBBBBVMVVAA', 'VVCCVCC......CDVVAAV', 'VVVC..C......CVVVAVV',
    'VVCC..C......CV..VVV', 'VAVCCCT......CV..AVV', 'AAPAAACCCCCCCCAAPAAA', '....................', 'AAAAAAAPAAAAAAAAA..A', 'VVCVVCCCBBBBBBBBB..A',
    'IIIICUCCBBBB..BBB..V', 'IIDVCCCTBBKBBBCBB..V', 'VVAAVCCVAAPCCVVAAVVV', 'AAVVVCCAAVVCCVAAVVAA', 'CCVVACCVVAACCVVPAAVV', 'VVAAVVVAAVVVAAVVVAAV'
  ];  // D 택배 집하장, T 택시 차고지, K 경찰서, U 중고차 매장
  function districtOf(i, j) {
    const d = D.districts;
    if (j === 9) return d.river;
    if (j <= 3) return i <= 4 ? d.youth : i <= 13 ? d.palace : d.market;
    if (j <= 7) return i <= 6 ? (j >= 6 ? d.noeul : d.youth) : (j <= 5 ? d.market : d.garam);
    if (j === 8) return i <= 5 ? d.noeul : i <= 13 ? d.moon : d.garam;
    if (j === 10) return i <= 16 ? d.eunha : d.mir;
    if (j <= 13) return i <= 7 ? d.solnae : i <= 16 ? d.gaon : d.mir;
    return i <= 9 ? d.solnae : d.byeol;
  }

  C.init = function () {
    // --- 셀 → 구역 ---
    const cellZone = C.cellZone = new Array(CX * CZ).fill(null);
    for (const z of ZONES) for (let j = z.j0; j <= z.j1; j++) for (let i = z.i0; i <= z.i1; i++) cellZone[j * CX + i] = z;
    const RIVER = { id: 'river' };
    for (let i = 0; i < CX; i++) cellZone[9 * CX + i] = RIVER;
    const zoneOf = (i, j) => (i < 0 || j < 0 || i >= CX || j >= CZ) ? null : cellZone[j * CX + i];
    // --- 그래프 ---
    const nbr = C.nbr = new Int16Array(NX * NZ * 4).fill(-1);
    const hasH = (i, j) => { // 노드(i,j)-(i+1,j)
      const a = zoneOf(i, j - 1), b = zoneOf(i, j);
      if (a && a === b) return false;
      return true;
    };
    const hasV = (i, j) => { // 노드(i,j)-(i,j+1)
      if (j === 9) return C.BRIDGE_COLS.indexOf(i) >= 0;
      const a = zoneOf(i - 1, j), b = zoneOf(i, j);
      if (a && a === b) return (i === 10 && a.id === 'namsan');
      return true;
    };
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const id = j * NX + i;
      if (i < NX - 1 && hasH(i, j)) { nbr[id * 4] = id + 1; nbr[(id + 1) * 4 + 2] = id; }
      if (j < NZ - 1 && hasV(i, j)) { nbr[id * 4 + 1] = id + NX; nbr[(id + NX) * 4 + 3] = id; }
    }
    const nodeOK = C.nodeOK = new Uint8Array(NX * NZ), signal = C.signal = new Uint8Array(NX * NZ), sigOff = C.sigOff = new Float32Array(NX * NZ);
    for (let id = 0; id < NX * NZ; id++) {
      const e = nbr[id * 4] >= 0, s = nbr[id * 4 + 1] >= 0, w = nbr[id * 4 + 2] >= 0, n = nbr[id * 4 + 3] >= 0;
      nodeOK[id] = (e || s || w || n) ? 1 : 0;
      const i = id % NX, j = (id / NX) | 0;
      const hC = rowCls[j], vC = colCls[i];
      if ((e || w) && (s || n) && hC !== 'C' && vC !== 'C') signal[id] = 1;
      sigOff[id] = (i * 11 + j * 17) % 48;
    }
    // --- 블록 ---
    const blocks = C.blocks = [], cellBlk = C.cellBlk = new Array(CX * CZ).fill(null);
    const mkBlock = (kind, i0, i1, j0, j1) => {
      const cw = colCls[i0], ce = colCls[i1 + 1], cn = rowCls[j0], cs = rowCls[j1 + 1];
      const b = {
        id: blocks.length, kind, i0, i1, j0, j1,
        x0: XS[i0] + CLS[cw].hw, x1: XS[i1 + 1] - CLS[ce].hw, z0: ZS[j0] + CLS[cn].hw, z1: ZS[j1 + 1] - CLS[cs].hw,
        cls: { n: cn, e: ce, s: cs, w: cw }, sw: { n: CLS[cn].sw, e: CLS[ce].sw, s: CLS[cs].sw, w: CLS[cw].sw },
        district: districtOf(i0, j0), seed: (i0 * 73 + j0 * 151 + 7) | 0
      };
      blocks.push(b);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) cellBlk[j * CX + i] = b;
      return b;
    };
    for (const z of ZONES) { const b = mkBlock(z.id, z.i0, z.i1, z.j0, z.j1); b.district = D.districts[z.id] || b.district; z.block = b; }
    for (let j = 0; j < CZ; j++) for (let i = 0; i < CX; i++) {
      if (j === 9 || cellBlk[j * CX + i]) continue;
      mkBlock(PLAN[j][i], i, i, j, j);
    }
    // 외곽 녹지대
    const B = C.BOUND, ring = 6.6;
    const verge = (x0, z0, x1, z1, side) => { const b = { id: blocks.length, kind: 'verge', x0, z0, x1, z1, side, cls: { n: 'B', e: 'B', s: 'B', w: 'B' }, sw: { n: 0, e: 0, s: 0, w: 0 }, district: '서울 외곽', seed: blocks.length * 31 }; blocks.push(b); return b; };
    C.verges = [
      verge(B.x0, B.z0, B.x1, ZS[0] - ring, 'n'), verge(B.x0, ZS[NZ - 1] + ring, B.x1, B.z1, 's'),
      verge(B.x0, ZS[0] - ring, XS[0] - ring, -271, 'w'), verge(B.x0, 271, XS[0] - ring, ZS[NZ - 1] + ring, 'w'),
      verge(XS[NX - 1] + ring, ZS[0] - ring, B.x1, -271, 'e'), verge(XS[NX - 1] + ring, 271, B.x1, ZS[NZ - 1] + ring, 'e')
    ];
    // 고가/다리/터널 바닥면
    C.decks = [];
    for (const br of D.bridges) {
      const cls = CLS[colCls[br.col]], x = XS[br.col], hw = cls.hw + 2.6, camber = cls.rank >= 3 ? 5.5 : 4.2;
      br.x = x; br.hw = hw; br.camber = camber; br.cls = colCls[br.col];
      br.y = z => 0.02 + camber * Math.max(0, 1 - (z / 241) * (z / 241));
      C.decks.push({ x0: x - hw, x1: x + hw, z0: -241, z1: 241, y: (xx, zz) => br.y(zz), bridge: br });
    }
    const TU = C.TUNNEL;
    C.decks.push({ x0: -TU.hw, x1: TU.hw, z0: TU.z0 - 1, z1: TU.z1 + 1, y: () => 0, tunnel: true });
    buildNamsan();
    C.col = { size: 16, map: new Map(), stamp: 1, n: 0 };
    C.pois = { stores: [], stations: [], doors: [], parking: [], lamps: [], cameras: [], busStops: [], taxiStands: [], depots: [], races: [], homes: [], police: [], landmarks: [], collect: [], benches: [] };
  };

  // ---------- 조회 ----------
  C.colIdx = x => { if (x < XS[0]) return -1; for (let i = 1; i < NX; i++) if (x < XS[i]) return i - 1; return NX - 1; };
  C.rowIdx = z => { if (z < ZS[0]) return -1; for (let j = 1; j < NZ; j++) if (z < ZS[j]) return j - 1; return NZ - 1; };
  C.blockAt = function (x, z) {
    const i = C.colIdx(x), j = C.rowIdx(z);
    if (i >= 0 && i < CX && j >= 0 && j < CZ) {
      const b = C.cellBlk[j * CX + i];
      if (b && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) return b;
      if (b) return null;
    }
    for (const v of C.verges) if (x > v.x0 && x < v.x1 && z > v.z0 && z < v.z1) return v;
    return null;
  };
  // 도로 위 정보: {cls, axis:'h'|'v'|'x', i, j, node, limit, name}
  const _road = { cls: 'C', axis: 'h', i: 0, j: 0, node: -1, limit: 30, name: '' };
  C.roadAt = function (x, z) {
    let ic = -1, jr = -1;
    for (let i = 0; i < NX; i++) { const d = Math.abs(x - XS[i]); if (d <= CLS[colCls[i]].hw + 0.3) { ic = i; break; } if (XS[i] > x + 20) break; }
    for (let j = 0; j < NZ; j++) { const d = Math.abs(z - ZS[j]); if (d <= CLS[rowCls[j]].hw + 0.3) { jr = j; break; } if (ZS[j] > z + 20) break; }
    const r = _road; r.node = -1;
    if (ic >= 0 && jr >= 0) {
      const id = jr * NX + ic; if (!C.nodeOK[id]) return null;
      const hasV = C.nbr[id * 4 + 1] >= 0 || C.nbr[id * 4 + 3] >= 0, hasH = C.nbr[id * 4] >= 0 || C.nbr[id * 4 + 2] >= 0;
      const cv = colCls[ic], ch = rowCls[jr];
      if (hasV && hasH) { r.node = id; r.axis = 'x'; r.cls = CLS[cv].rank >= CLS[ch].rank ? cv : ch; r.i = ic; r.j = jr; r.limit = CLS[r.cls].speed; r.name = CLS[cv].rank >= CLS[ch].rank ? D.colNames[ic] : D.rowNames[jr]; return r; }
      if (hasV) jr = -1; else ic = -1;
    }
    if (ic >= 0) {
      const j = C.rowIdx(z); if (j < 0 || j >= NZ - 1) return null;
      if (C.nbr[(j * NX + ic) * 4 + 1] < 0) return null;
      r.axis = 'v'; r.cls = colCls[ic]; r.i = ic; r.j = j; r.limit = CLS[r.cls].speed; r.name = D.colNames[ic];
      if (j === 9) { const b = D.bridges.find(q => q.col === ic); r.name = b ? b.name : r.name; r.limit = Math.max(r.limit, 60); }
      if (ic === 10 && j >= 4 && j <= 7 && z > C.TUNNEL.z0 && z < C.TUNNEL.z1) r.name = '남산터널';
      return r;
    }
    if (jr >= 0) {
      const i = C.colIdx(x); if (i < 0 || i >= NX - 1) return null;
      if (C.nbr[(jr * NX + i) * 4] < 0) return null;
      r.axis = 'h'; r.cls = rowCls[jr]; r.i = i; r.j = jr; r.limit = CLS[r.cls].speed; r.name = D.rowNames[jr]; return r;
    }
    return null;
  };
  C.districtAt = function (x, z) {
    if (z > -240 && z < 240) { const c = C.rivC(x), h = C.rivH(x); return Math.abs(z - c) < h ? D.districts.river : (z < c ? D.districts.riverN : D.districts.riverS); }
    const b = C.blockAt(x, z); if (b) return b.district;
    const i = Math.max(0, Math.min(CX - 1, C.colIdx(x))), j = Math.max(0, Math.min(CZ - 1, C.rowIdx(z)));
    const bb = C.cellBlk[j * CX + i]; return bb ? bb.district : districtOf(i, j);
  };

  // ---------- 지형 ----------
  function corridorY(x, z) {
    const c = C.rivC(x), hw = C.rivH(x), dS = Math.abs(z - c) - hw;
    let y;
    if (dS >= 0) {
      const dE = 240 - Math.abs(z);
      y = lerp(0, -3.6, smooth(1.5, 15, dE));
      y = lerp(y, -5.5, smooth(9, 0, dS));
    } else y = -5.5 - Math.min(7, -dS * 0.45);
    const I = C.ISLE, q = Math.hypot((x - I.x) / I.rx, (z - I.z) / I.rz);
    if (q < 1.32) y = lerp(y, -3.7 + 0.5 * Math.max(0, 1 - q), smooth(1.3, 0.93, q));
    return y;
  }
  C.corridorY = corridorY;
  function outY(x, z) {
    const B = C.BOUND, dx = Math.max(B.x0 - x, 0, x - B.x1), dz = Math.max(B.z0 - z, 0, z - B.z1), d = Math.hypot(dx, dz);
    if (d <= 0) return 0;
    let k = smooth(8, 300, d);
    if (dx > 0) k *= smooth(240, 560, Math.abs(z));
    const n = SG.fbm(x * 0.0017 + 3.1, z * 0.0017 + 7.7, 4), rg = 1 - Math.abs(SG.fbm(x * 0.0031 + 11, z * 0.0031 + 5, 3) * 2 - 1);
    let h = k * (26 + 210 * n * smooth(40, 800, d) + 70 * rg * k);
    if (z < B.z0) h *= 1 + 1.1 * smooth(0, 900, B.z0 - z);
    return h;
  }
  C.outY = outY;
  // 남산 높이장
  function buildNamsan() {
    const N = C.NAMSAN, st = N.step, w = Math.round((N.x1 - N.x0) / st) + 1, h = Math.round((N.z1 - N.z0) / st) + 1;
    N.w = w; N.h = h; const H = N.hf = new Float32Array(w * h), RD = N.rd = new Float32Array(w * h);
    const prof = r => Math.pow(Math.max(0, 1 - smooth(0, 1, r)), 0.85);
    // 순환도로 (나선)
    const path = N.path = []; const turns = 1.75, K = 150;
    const top = N.top = N.H * 0.985; N.plateau = 44;
    path.push({ x: 443.4, z: -680, y: 0.02 }, { x: 420, z: -680, y: 0.9 }, { x: 396, z: -678, y: 2.4 });
    for (let k = 0; k <= K; k++) {
      const s = k / K, th = s * turns * Math.PI * 2, rho = lerp(0.9, 0.17, Math.pow(s, 0.9));
      path.push({ x: N.cx + N.rx * rho * Math.cos(th), z: N.cz + N.rz * rho * Math.sin(th), y: lerp(N.H * prof(rho), top, smooth(0.82, 1.0, s)) });
    }
    const last = path[path.length - 1];
    path.push({ x: lerp(last.x, N.cx, 0.35), z: lerp(last.z, N.cz, 0.3), y: lerp(last.y, top, 0.6) }, { x: N.cx + 6, z: N.cz - 22, y: top });
    let acc = 0; path[0].s = 0;
    for (let k = 1; k < path.length; k++) { acc += Math.hypot(path[k].x - path[k - 1].x, path[k].z - path[k - 1].z); path[k].s = acc; }
    N.pathLen = acc; N.roadHW = 4.6;
    const TU = C.TUNNEL;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = N.x0 + i * st, z = N.z0 + j * st;
      const px = (x - N.cx) / N.rx, pz = (z - N.cz) / N.rz, ang = Math.atan2(pz, px);
      let r = Math.hypot(px, pz) * (1 + 0.09 * Math.sin(ang * 3 + 0.7) + 0.05 * Math.sin(ang * 5 + 2.1));
      let t = prof(r), y = N.H * t;
      y += (SG.fbm(x * 0.013 + 5, z * 0.013 + 9, 3) - 0.5) * 16 * smooth(0.02, 0.3, t) * smooth(1, 0.75, t);
      y += 20 * Math.exp(-((x + 215) * (x + 215) + (z + 700) * (z + 700)) / (95 * 95)) * smooth(0, 0.2, t);
      const e = Math.min(x - N.x0, N.x1 - x, z - N.z0, N.z1 - z);
      y *= smooth(0, 42, e);
      // 정상 평지
      const dc = Math.hypot(x - N.cx, z - N.cz);
      y = lerp(y, top, smooth(N.plateau + 14, N.plateau, dc));
      y = Math.max(y, 0) + C.CURB;
      // 도로 깎기
      let best = 1e9, by = 0;
      for (let k = 1; k < path.length; k++) {
        const a = path[k - 1], b = path[k], ex = b.x - a.x, ez = b.z - a.z, l2 = ex * ex + ez * ez;
        let u = ((x - a.x) * ex + (z - a.z) * ez) / l2; u = u < 0 ? 0 : u > 1 ? 1 : u;
        const qx = a.x + ex * u - x, qz = a.z + ez * u - z, d2 = qx * qx + qz * qz;
        if (d2 < best) { best = d2; by = a.y + (b.y - a.y) * u; }
      }
      best = Math.sqrt(best);
      y = lerp(by, y, smooth(N.roadHW + 1.2, N.roadHW + 15, best));
      RD[j * w + i] = best;
      // 터널 진입로
      const ax = Math.abs(x - TU.x);
      if (ax < 26 && (z >= TU.z1 || z <= TU.z0)) y = lerp(0, y, smooth(12.2, 25, ax));
      H[j * w + i] = Math.max(y, 0);
    }
  }
  function namsanY(x, z) {
    const N = C.NAMSAN;
    if (x <= N.x0 || x >= N.x1 || z <= N.z0 || z >= N.z1) {
      if (Math.abs(x) < 11.2) return 0;
      if (x > N.x1 && Math.abs(z + 680) < 5.2) return 0.02;
      return C.CURB;
    }
    const fx = (x - N.x0) / N.step, fz = (z - N.z0) / N.step, i = Math.min(N.w - 2, Math.floor(fx)), j = Math.min(N.h - 2, Math.floor(fz)), u = fx - i, v = fz - j, H = N.hf, w = N.w;
    const a = H[j * w + i], b = H[j * w + i + 1], c = H[(j + 1) * w + i], d = H[(j + 1) * w + i + 1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  C.namsanY = namsanY;
  C.namsanRoadDist = function (x, z) {
    const N = C.NAMSAN; if (x <= N.x0 || x >= N.x1 || z <= N.z0 || z >= N.z1) return 999;
    return N.rd[Math.round((z - N.z0) / N.step) * N.w + Math.round((x - N.x0) / N.step)];
  };
  C.terrainY = function (x, z) {
    const B = C.BOUND;
    if (z > -240 && z < 240) return corridorY(x, z);
    if (x < B.x0 || x > B.x1 || z < B.z0 || z > B.z1) return outY(x, z);
    const b = C.blockAt(x, z);
    if (!b) return 0;
    if (b.kind === 'namsan') return namsanY(x, z);
    return C.CURB;
  };
  // 실제 서 있을 수 있는 바닥 높이 (다리·터널 층 구분: yRef = 현재 높이)
  C.groundY = function (x, z, yRef) {
    let best = -1e9, has = false;
    const dk = C.decks;
    for (let k = 0; k < dk.length; k++) {
      const d = dk[k];
      if (x < d.x0 || x > d.x1 || z < d.z0 || z > d.z1) continue;
      const y = d.y(x, z);
      if (d.tunnel) { if (yRef !== undefined && yRef < y + 6) return y; }
      else if (yRef === undefined || yRef >= y - 1.4) { if (y > best) best = y; has = true; }
    }
    const t = C.terrainY(x, z);
    return has ? Math.max(best, t) : t;
  };
  C.inTunnel = (x, z, y) => Math.abs(x) < C.TUNNEL.hw + 0.5 && z > C.TUNNEL.z0 && z < C.TUNNEL.z1 && y < 8;
  C.underDeck = function (x, z, y) {
    for (const d of C.decks) { if (d.tunnel || x < d.x0 || x > d.x1 || z < d.z0 || z > d.z1) continue; if (y < d.y(x, z) - 1.4) return true; }
    return false;
  };

  // ---------- 충돌체 ----------
  const KEY = (ix, iz) => (ix + 512) + (iz + 512) * 1024;
  function insert(c, x0, z0, x1, z1) {
    const s = C.col.size, a = Math.floor(x0 / s), b = Math.floor(x1 / s), cc = Math.floor(z0 / s), d = Math.floor(z1 / s), m = C.col.map;
    for (let iz = cc; iz <= d; iz++) for (let ix = a; ix <= b; ix++) { const k = KEY(ix, iz); let l = m.get(k); if (!l) { l = []; m.set(k, l); } l.push(c); }
    C.col.n++;
  }
  // flags: 1 카메라 가림, 2 낮은 소품(사람은 통과 못 하지만 부술 수는 없음)
  C.addBox = function (x0, z0, x1, z1, y0, y1, cam) {
    if (x0 > x1) { const t = x0; x0 = x1; x1 = t; } if (z0 > z1) { const t = z0; z0 = z1; z1 = t; }
    y0 = y0 || 0; if (y1 === undefined) y1 = 50;
    const c = { t: 0, x0, z0, x1, z1, y0, y1, cam: cam === undefined ? (y1 - y0 > 3.5) : cam, st: 0 };
    insert(c, x0, z0, x1, z1); return c;
  };
  C.addCyl = function (x, z, r, y0, y1) { const c = { t: 1, x, z, r, y0: y0 || 0, y1: y1 === undefined ? 8 : y1, cam: false, st: 0 }; insert(c, x - r, z - r, x + r, z + r); return c; };
  const _q = [];
  C.query = function (x, z, r) {
    const s = C.col.size, a = Math.floor((x - r) / s), b = Math.floor((x + r) / s), cc = Math.floor((z - r) / s), d = Math.floor((z + r) / s), m = C.col.map, st = ++C.col.stamp;
    _q.length = 0;
    for (let iz = cc; iz <= d; iz++) for (let ix = a; ix <= b; ix++) { const l = m.get(KEY(ix, iz)); if (!l) continue; for (let k = 0; k < l.length; k++) { const c = l[k]; if (c.st !== st) { c.st = st; _q.push(c); } } }
    return _q;
  };
  // 원(x,z,r, 높이 y0..y1) vs 충돌체 → 밀어내기 벡터. out = [px, pz, nx, nz, depth]. 충돌 수 반환
  const _push = [0, 0, 0, 0, 0];
  C.pushOut = function (x, z, r, y0, y1) {
    const list = C.query(x, z, r + 0.01); let px = 0, pz = 0, n = 0, nx = 0, nz = 0, md = 0;
    for (let k = 0; k < list.length; k++) {
      const c = list[k]; if (c.y1 <= y0 || c.y0 >= y1) continue;
      const cx = x + px, cz = z + pz;
      if (c.t === 0) {
        const qx = cx < c.x0 ? c.x0 : cx > c.x1 ? c.x1 : cx, qz = cz < c.z0 ? c.z0 : cz > c.z1 ? c.z1 : cz;
        let dx = cx - qx, dz = cz - qz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-8) { const d = Math.sqrt(d2), p = r - d; dx /= d; dz /= d; px += dx * p; pz += dz * p; if (p > md) { md = p; nx = dx; nz = dz; } }
        else { // 안쪽: 가장 가까운 면으로
          const l = cx - c.x0, rr = c.x1 - cx, t = cz - c.z0, b = c.z1 - cz, m = Math.min(l, rr, t, b);
          if (m === l) { px -= l + r; dx = -1; dz = 0; } else if (m === rr) { px += rr + r; dx = 1; dz = 0; } else if (m === t) { pz -= t + r; dx = 0; dz = -1; } else { pz += b + r; dx = 0; dz = 1; }
          if (m + r > md) { md = m + r; nx = dx; nz = dz; }
        }
        n++;
      } else {
        let dx = cx - c.x, dz = cz - c.z; const rr = r + c.r, d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr) continue;
        const d = Math.sqrt(d2), p = rr - d;
        if (d > 0) { dx /= d; dz /= d; } else { dx = 1; dz = 0; }
        px += dx * p; pz += dz * p; if (p > md) { md = p; nx = dx; nz = dz; } n++;
      }
    }
    _push[0] = px; _push[1] = pz; _push[2] = nx; _push[3] = nz; _push[4] = md; return n;
  };
  C.push = _push;
  // 카메라 가림 검사: 선분이 건물과 만나는 최소 t (0..1), 없으면 1
  C.rayHit = function (x0, y0, z0, x1, y1, z1) {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, len = Math.hypot(dx, dz), steps = Math.max(1, Math.ceil(len / 10));
    let tmin = 1; const m = C.col.map, s = C.col.size, st = ++C.col.stamp;
    for (let k = 0; k <= steps; k++) {
      const px = x0 + dx * k / steps, pz = z0 + dz * k / steps, ix = Math.floor(px / s), iz = Math.floor(pz / s);
      for (let oz = -1; oz <= 1; oz++) for (let ox = -1; ox <= 1; ox++) {
        const l = m.get(KEY(ix + ox, iz + oz)); if (!l) continue;
        for (let q = 0; q < l.length; q++) {
          const c = l[q]; if (c.st === st || !c.cam || c.t !== 0) continue; c.st = st;
          let t0 = 0, t1 = tmin;
          if (Math.abs(dx) < 1e-6) { if (x0 < c.x0 || x0 > c.x1) continue; } else { let a = (c.x0 - x0) / dx, b = (c.x1 - x0) / dx; if (a > b) { const t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
          if (Math.abs(dz) < 1e-6) { if (z0 < c.z0 || z0 > c.z1) continue; } else { let a = (c.z0 - z0) / dz, b = (c.z1 - z0) / dz; if (a > b) { const t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
          const bottom = c.y0 - 0.5;
          if (Math.abs(dy) < 1e-6) { if (y0 < bottom || y0 > c.y1) continue; }
          else {
            const a = (bottom - y0) / dy, b = (c.y1 - y0) / dy;
            t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
            if (t0 > t1) continue;
          }
          if (t0 < tmin) tmin = t0;
        }
      }
    }
    return tmin;
  };

  // ---------- 그래프 유틸 ----------
  C.DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  C.nx = id => XS[id % NX]; C.nz = id => ZS[(id / NX) | 0];
  C.edgeCls = (id, d) => (d === 0 || d === 2) ? rowCls[(id / NX) | 0] : colCls[id % NX];
  // 교차로 박스 반크기 [x방향, z방향]
  C.nodeHW = function (id, out) {
    const i = id % NX, j = (id / NX) | 0, n = C.nbr;
    const hasV = n[id * 4 + 1] >= 0 || n[id * 4 + 3] >= 0, hasH = n[id * 4] >= 0 || n[id * 4 + 2] >= 0;
    out[0] = hasV ? CLS[colCls[i]].hw : 0; out[1] = hasH ? CLS[rowCls[j]].hw : 0; return out;
  };
  C.nearestNode = function (x, z) {
    let best = -1, bd = 1e18;
    const i0 = Math.max(0, C.colIdx(x) - 1), j0 = Math.max(0, C.rowIdx(z) - 1);
    for (let j = j0; j <= Math.min(NZ - 1, j0 + 3); j++) for (let i = i0; i <= Math.min(NX - 1, i0 + 3); i++) {
      const id = j * NX + i; if (!C.nodeOK[id]) continue;
      const d = (XS[i] - x) * (XS[i] - x) + (ZS[j] - z) * (ZS[j] - z); if (d < bd) { bd = d; best = id; }
    }
    return best;
  };
  // 신호: 0 빨강, 1 초록, 2 노랑, 3 좌회전 화살표. 반환 [남북, 동서]
  const _sg = [0, 0];
  C.sigState = function (id, t) {
    let tau = (t + C.sigOff[id]) % 48; let ns = 0, ew = 0;
    const f = u => u < 6 ? 3 : u < 20 ? 1 : u < 23 ? 2 : 0;
    if (tau < 24) ns = f(tau); else ew = f(tau - 24);
    _sg[0] = ns; _sg[1] = ew; return _sg;
  };
  // A* 경로 (노드 id 배열)
  C.route = function (from, to) {
    if (from < 0 || to < 0) return [];
    if (from === to) return [from];
    const N = NX * NZ, g = new Float32Array(N).fill(1e18), came = new Int16Array(N).fill(-1), closed = new Uint8Array(N), open = [from];
    const f = new Float32Array(N).fill(1e18);
    const hx = C.nx(to), hz = C.nz(to); g[from] = 0; f[from] = Math.abs(C.nx(from) - hx) + Math.abs(C.nz(from) - hz);
    while (open.length) {
      let bi = 0; for (let k = 1; k < open.length; k++) if (f[open[k]] < f[open[bi]]) bi = k;
      const cur = open[bi]; open[bi] = open[open.length - 1]; open.pop();
      if (cur === to) break;
      if (closed[cur]) continue; closed[cur] = 1;
      for (let d = 0; d < 4; d++) {
        const nb = C.nbr[cur * 4 + d]; if (nb < 0 || closed[nb]) continue;
        const len = Math.abs(C.nx(nb) - C.nx(cur)) + Math.abs(C.nz(nb) - C.nz(cur)), rk = CLS[C.edgeCls(cur, d)].rank;
        const ng = g[cur] + len * (rk === 1 ? 1.4 : rk === 2 ? 1.12 : 1);
        if (ng < g[nb]) { g[nb] = ng; came[nb] = cur; f[nb] = ng + Math.abs(C.nx(nb) - hx) + Math.abs(C.nz(nb) - hz); open.push(nb); }
      }
    }
    if (came[to] < 0) return [];
    const path = [to]; let c = to; while (c !== from) { c = came[c]; path.push(c); } path.reverse(); return path;
  };
  C.routeLen = function (path) { let l = 0; for (let k = 1; k < path.length; k++) l += Math.abs(C.nx(path[k]) - C.nx(path[k - 1])) + Math.abs(C.nz(path[k]) - C.nz(path[k - 1])); return l; };
  // 가장 가까운 도로 위 지점(차를 세울 곳)
  C.nearestRoadPoint = function (x, z) {
    const id = C.nearestNode(x, z); let best = null, bd = 1e18;
    const cand = [id]; for (let d = 0; d < 4; d++) if (C.nbr[id * 4 + d] >= 0) cand.push(C.nbr[id * 4 + d]);
    for (const a of cand) for (let d = 0; d < 2; d++) {
      const b = C.nbr[a * 4 + d]; if (b < 0) continue;
      const ax = C.nx(a), az = C.nz(a), bx = C.nx(b), bz = C.nz(b), ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez;
      let u = ((x - ax) * ex + (z - az) * ez) / l2; u = SG.clamp(u, 0.08, 0.92);
      const px = ax + ex * u, pz = az + ez * u, dd = (px - x) * (px - x) + (pz - z) * (pz - z);
      if (dd < bd) { bd = dd; best = { x: px, z: pz, a, b, d, cls: C.edgeCls(a, d) }; }
    }
    return best;
  };
})();
