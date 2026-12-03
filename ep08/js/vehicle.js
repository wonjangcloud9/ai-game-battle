/* 빨리빨리 서울 — vehicle: 차량 모델(절차 생성), 주행 물리, 충돌, 조명 */
(function () {
  'use strict';
  const SG = window.SG, G = SG.gfx, C = SG.city, D = SG.data, T = SG.tex, M = SG.MODE, E = SG.env;
  const clamp = SG.clamp, damp = SG.damp, wrapPi = SG.wrapPi;
  const V = SG.veh = { list: [], mesh: {}, specs: {}, onHit: [], nextId: 1, playerV: null, marks: [], markI: 0 };
  const GLASS = 0x1a232d, DARK = 0x191b1f, TRIM = 0x24272c, PLATE = 0xd8d8d2;

  // ================= 메시 도우미 =================
  // 사각형 (대각선 외적 노멀). 힌트 방향과 반대면 뒤집는다
  function QP(g, p, hx, hy, hz, u0, v0, u1, v1) {
    const a = p[0], b = p[1], c = p[2], d = p[3];
    let nx = (c[1] - a[1]) * (d[2] - b[2]) - (c[2] - a[2]) * (d[1] - b[1]);
    let ny = (c[2] - a[2]) * (d[0] - b[0]) - (c[0] - a[0]) * (d[2] - b[2]);
    let nz = (c[0] - a[0]) * (d[1] - b[1]) - (c[1] - a[1]) * (d[0] - b[0]);
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const flip = hx !== undefined && (nx * hx + ny * hy + nz * hz) < 0;
    if (flip) { nx = -nx; ny = -ny; nz = -nz; }
    if (u0 === undefined) { u0 = 0; v0 = 0; u1 = 1; v1 = 1; }
    const i = g.v(a[0], a[1], a[2], nx, ny, nz, u0, v0); g.v(b[0], b[1], b[2], nx, ny, nz, u1, v0); g.v(c[0], c[1], c[2], nx, ny, nz, u1, v1); g.v(d[0], d[1], d[2], nx, ny, nz, u0, v1);
    if (flip) g.I.push(i, i + 2, i + 1, i, i + 3, i + 2); else g.I.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  // 면 위의 부분 사각형 (u,v 0..1), 바깥으로 off 만큼 띄움
  function inset(f, u0, v0, u1, v1, off) {
    const a = f[0], b = f[1], c = f[2], d = f[3];
    let nx = (c[1] - a[1]) * (d[2] - b[2]) - (c[2] - a[2]) * (d[1] - b[1]);
    let ny = (c[2] - a[2]) * (d[0] - b[0]) - (c[0] - a[0]) * (d[2] - b[2]);
    let nz = (c[0] - a[0]) * (d[1] - b[1]) - (c[1] - a[1]) * (d[0] - b[0]);
    const l = Math.hypot(nx, ny, nz) || 1; nx *= off / l; ny *= off / l; nz *= off / l;
    const P = (u, v) => { const k0 = (1 - u) * (1 - v), k1 = u * (1 - v), k2 = u * v, k3 = (1 - u) * v; return [a[0] * k0 + b[0] * k1 + c[0] * k2 + d[0] * k3 + nx, a[1] * k0 + b[1] * k1 + c[1] * k2 + d[1] * k3 + ny, a[2] * k0 + b[2] * k1 + c[2] * k2 + d[2] * k3 + nz]; };
    return [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
  }
  const ov = (g, f, u0, v0, u1, v1, off, rec, rev) => {
    const q = inset(f, u0, v0, u1, v1, off === undefined ? 0.012 : off);
    if (rec) { if (rev) QP(g, q, undefined, 0, 0, rec.u1, rec.v1, rec.u0, rec.v0); else QP(g, q, undefined, 0, 0, rec.u0, rec.v0, rec.u1, rec.v1); }
    else QP(g, q);
  };
  // 볼록 다각형 (부채꼴 분할)
  function poly(g, pts, hx, hy, hz) {
    let nx = 0, ny = 0, nz = 0; const n = pts.length;
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); }
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const flip = nx * hx + ny * hy + nz * hz < 0; if (flip) { nx = -nx; ny = -ny; nz = -nz; }
    const i0 = g.n; for (const p of pts) g.v(p[0], p[1], p[2], nx, ny, nz, 0, 0);
    for (let i = 1; i < n - 1; i++) { if (flip) g.I.push(i0, i0 + i + 1, i0 + i); else g.I.push(i0, i0 + i, i0 + i + 1); }
  }
  // 단면 [z, 아래y, 위y, 아래 반폭, 위 반폭]을 이어 붙인 몸통. 면 목록을 돌려준다(겉에서 봤을 때 u 왼→오, v 아래→위)
  function loft(g, S, m) {
    const F = { top: [], L: [], R: [], bot: [], back: null, front: null }, n = S.length;
    const pt = (s, side, top) => [side * (top ? s[4] : s[3]), top ? s[2] : s[1], s[0]];
    for (let i = 0; i < n - 1; i++) {
      const a = S[i], b = S[i + 1];
      F.top.push([pt(a, 1, 1), pt(a, -1, 1), pt(b, -1, 1), pt(b, 1, 1)]);
      F.L.push([pt(b, 1, 0), pt(a, 1, 0), pt(a, 1, 1), pt(b, 1, 1)]);
      F.R.push([pt(a, -1, 0), pt(b, -1, 0), pt(b, -1, 1), pt(a, -1, 1)]);
      F.bot.push([pt(a, -1, 0), pt(a, 1, 0), pt(b, 1, 0), pt(b, -1, 0)]);
    }
    F.back = [pt(S[0], 1, 0), pt(S[0], -1, 0), pt(S[0], -1, 1), pt(S[0], 1, 1)];
    F.front = [pt(S[n - 1], -1, 0), pt(S[n - 1], 1, 0), pt(S[n - 1], 1, 1), pt(S[n - 1], -1, 1)];
    for (let i = 0; i < n - 1; i++) {
      if (!m || m('top', i) !== false) QP(g, F.top[i], 0, 1, 0);
      if (!m || m('side', i) !== false) { QP(g, F.L[i], 1, 0, 0); QP(g, F.R[i], -1, 0, 0); }
      if (!m || m('bot', i) !== false) QP(g, F.bot[i], 0, -1, 0);
    }
    if (!m || m('back', 0) !== false) QP(g, F.back, 0, 0, -1);
    if (!m || m('front', 0) !== false) QP(g, F.front, 0, 0, 1);
    return F;
  }
  const PAINT = (g, gl) => g.lay(0, 0, gl === undefined ? 78 : gl).c(0xffffff, 255);
  const FLAT = (g, hex, gl) => g.lay(0, 0, gl || 0).c(hex, 0);
  const GLS = g => g.lay(0, 0, 220).c(GLASS, 0);
  const LAMP = (g, mode, hex) => g.lay(0, mode, 30).c(hex, 0);
  const SIGN = (g, rec, mode) => g.lay(rec.l, mode === undefined ? M.PLAIN : mode, 0).c(0xffffff, 0);
  const side2 = (g, F, i, u0, u1, v0, v1, off) => { ov(g, F.L[i], u0, v0, u1, v1, off); ov(g, F.R[i], 1 - u1, v0, 1 - u0, v1, off); };
  function arch(g, x, zc, wr, cl) {
    for (const sg of [-1, 1]) {
      const R = wr + 0.075, pts = [[sg * x, cl, zc - R]];
      for (let k = 0; k <= 8; k++) { const t = Math.PI * (1 - k / 8); pts.push([sg * x, wr + Math.sin(t) * R, zc + Math.cos(t) * R]); }
      pts.push([sg * x, cl, zc + R]); poly(g, pts, sg, 0, 0);
    }
  }
  const boxM = (g, x0, y0, z0, x1, y1, z1) => { g.box(x0, y0, z0, x1, y1, z1, 63); g.box(-x1, y0, z0, -x0, y1, z1, 63); };

  // ================= 승용차 계열 =================
  function buildCar(o, s) {
    const g = new SG.GB(3072), hw = s.wid / 2, zr = -s.len / 2, zf = s.len / 2, cl = o.clear, H = s.hgt, rec = V.rec;
    const B = loft(g, [
      [zr, cl + 0.15, o.tail - 0.05, hw * 0.87, hw * 0.85], [zr + 0.15, cl, o.tail, hw, hw * 0.97], [o.deck, cl, o.belt, hw, hw * 0.97],
      [o.cowl, cl, o.belt, hw, hw * 0.97], [zf - 0.16, cl, o.nose, hw, hw * 0.95], [zf, cl + 0.15, o.nose - 0.07, hw * 0.87, hw * 0.83]
    ], (k, i) => { if (k === 'bot') FLAT(g, DARK); else if (k === 'top' && i === 2) return false; else PAINT(g); });
    const wB = hw * 0.95, wR = hw * o.roofW;
    const K = loft(g, [[o.deck, o.belt - 0.03, o.belt + 0.02, wB, wB * 0.99], [o.roofR, o.belt - 0.03, H, wB, wR], [o.roofF, o.belt - 0.03, H - 0.02, wB, wR], [o.cowl, o.belt - 0.03, o.belt + 0.02, wB, wB * 0.99]], k => { if (k === 'bot') return false; PAINT(g); });
    // 유리
    GLS(g);
    ov(g, K.top[0], 0.07, 0.12, 0.93, 0.9); ov(g, K.top[2], 0.06, 0.08, 0.94, 0.9);
    side2(g, K, 1, 0.05, 0.47, 0.14, 0.84); side2(g, K, 1, 0.53, 0.95, 0.14, 0.84);
    side2(g, K, 0, 0.06, 0.56, 0.18, 0.8); side2(g, K, 2, 0.44, 0.94, 0.18, 0.8);
    // 아래 몰딩 · 휠 아치
    FLAT(g, TRIM);
    for (let i = 0; i < 5; i++) side2(g, B, i, 0, 1, 0, i === 0 || i === 4 ? 0.34 : 0.17, 0.006);
    ov(g, B.front, 0, 0, 1, 0.3, 0.006); ov(g, B.back, 0, 0, 1, 0.26, 0.006);
    FLAT(g, 0x0c0d0f);
    for (const w of s.wheels) if (w[0] > 0) arch(g, hw + 0.012, w[1], s.wheelR, cl);
    // 전기차는 닫힌 앞판과 얇게 나뉜 주간등, 해치 전체 폭으로 이어지는 후미등을 쓴다.
    if (s.electric) {
      FLAT(g, 0x213c40); ov(g,B.front,.03,.48,.97,.90);
      LAMP(g,M.HEAD,0xd1efe3);
      ov(g,B.front,.045,.69,.445,.82,.019); ov(g,B.front,.555,.69,.955,.82,.019);
      ov(g,B.front,.05,.43,.082,.78,.019); ov(g,B.front,.918,.43,.95,.78,.019);
      FLAT(g,0x26383c); ov(g,B.back,.035,.67,.965,.94);
      LAMP(g,M.TAIL,0xdf503d); ov(g,B.back,.05,.75,.95,.84,.020);
      for(const u of [.07,.88])ov(g,B.back,u,.62,u+.052,.84,.021);
    } else {
      LAMP(g, M.HEAD, 0xd9d3c2); ov(g, B.front, 0.03, 0.44, 0.3, 0.92); ov(g, B.front, 0.7, 0.44, 0.97, 0.92);
      FLAT(g, 0x101214); ov(g, B.front, 0.35, 0.4, 0.65, 0.9);
      LAMP(g, M.TAIL, 0xb91c18); ov(g, B.back, 0.03, 0.5, 0.31, 0.92); ov(g, B.back, 0.69, 0.5, 0.97, 0.92);
    }
    FLAT(g, PLATE); ov(g, B.front, 0.4, 0.06, 0.6, 0.27, 0.016);
    FLAT(g, PLATE); ov(g, B.back, 0.39, 0.32, 0.61, 0.6, 0.016);
    // 사이드미러
    PAINT(g); boxM(g, hw * 0.95, o.belt + 0.01, o.cowl - 0.24, hw * 0.95 + 0.15, o.belt + 0.12, o.cowl - 0.13);
    const zc = (o.roofF + o.roofR) / 2;
    if (s.taxi) {
      const badge=s.electric?rec.evTaxi:rec.taxi, cap=s.electric?rec.evCap:rec.taxicap, half=s.electric ? .42 : .30;
      FLAT(g,s.electric?0xe1e0c9:0x1c1c1c);
      for (let i=1;i<4;i++) side2(g,B,i,0,1,.82,.90,.01);
      SIGN(g,badge);
      ov(g,B.L[2],.26,.37,.74,.76,.014,badge); ov(g,B.R[2],.26,.37,.74,.76,.014,badge);
      if (s.electric) {
        FLAT(g,0xf0e8cb,48); ov(g,K.top[1],0,0,1,1,.006);
        FLAT(g,0x34484b,160); ov(g,K.top[1],.12,.10,.88,.91,.013);
        FLAT(g,0xe4dfc9); boxM(g,wR-.09,H+.016,o.roofR+.13,wR-.05,H+.077,o.roofF-.11);
        FLAT(g,0x24433e); ov(g,B.R[1],.31,.30,.75,.67,.016);
        FLAT(g,0xc0dacc); ov(g,B.R[1],.36,.36,.70,.61,.021);
        boxM(g,hw*.984,o.belt-.145,-1.19,hw+.02,o.belt-.088,-.88);
      }
      FLAT(g,s.electric?0xbce9d6:0xffd21f);
      g.box(-half,H-.016,zc-.091,half,H+.185,zc+.091,63);
      SIGN(g,cap,M.SIGN);
      const l=half-.014;
      QP(g,[[-l,H,zc+.095],[l,H,zc+.095],[l,H+.174,zc+.095],[-l,H+.174,zc+.095]],0,0,1,cap.u0,cap.v0,cap.u1,cap.v1);
      QP(g,[[l,H,zc-.095],[-l,H,zc-.095],[-l,H+.174,zc-.095],[l,H+.174,zc-.095]],0,0,-1,cap.u0,cap.v0,cap.u1,cap.v1);
    } else if (o.kind === 'police') {
      FLAT(g, 0x1d4fb4, 60); for (let i = 1; i < 4; i++) side2(g, B, i, 0, 1, 0.4, 0.66, 0.009);
      SIGN(g, rec.police); ov(g, B.L[2], 0.34, 0.36, 0.66, 0.7, 0.016, rec.police); ov(g, B.R[2], 0.34, 0.36, 0.66, 0.7, 0.016, rec.police);
      ov(g, B.top[3], 0.3, 0.3, 0.7, 0.66, 0.012, rec.police, true);
      FLAT(g, 0x2a2d32); g.box(-0.6, H - 0.02, zc - 0.16, 0.6, H + 0.05, zc + 0.16, 63);
      LAMP(g, M.SIRA, 0xff2b2b); g.box(0.06, H + 0.05, zc - 0.13, 0.58, H + 0.17, zc + 0.13, 63);
      LAMP(g, M.SIRB, 0x2b6bff); g.box(-0.58, H + 0.05, zc - 0.13, -0.06, H + 0.17, zc + 0.13, 63);
      FLAT(g, 0xe9e9e4); g.box(-0.06, H + 0.05, zc - 0.11, 0.06, H + 0.15, zc + 0.11, 63);
    } else if (o.kind === 'suv') {
      FLAT(g, 0x2a2d32); boxM(g, wR - 0.1, H - 0.01, o.roofR + 0.1, wR - 0.04, H + 0.06, o.roofF - 0.1);
    } else if (o.kind === 'sports' || o.kind === 'racer') {
      const big = o.kind === 'racer', wy = o.tail + (big ? 0.34 : 0.13);
      PAINT(g); g.box(-hw * 0.9, wy, zr + 0.04, hw * 0.9, wy + 0.04, zr + (big ? 0.42 : 0.3), 63);
      FLAT(g, DARK); boxM(g, hw * 0.55, o.tail - 0.02, zr + 0.14, hw * 0.55 + 0.05, wy, zr + 0.26);
      if (big) {
        FLAT(g, 0xf6f6f2, 60);
        for (const u of [0.4, 0.54]) { ov(g, B.top[3], u, 0, u + 0.06, 1, 0.01); ov(g, K.top[1], u, 0, u + 0.06, 1, 0.01); ov(g, B.top[1], u, 0, u + 0.06, 1, 0.01); }
        FLAT(g, DARK); g.box(-hw * 0.8, cl - 0.03, zf - 0.12, hw * 0.8, cl + 0.03, zf + 0.1, 63);
      }
    }
    return g.bake();
  }
  const SHAPE = {
    sedan: { clear: 0.19, belt: 0.86, nose: 0.7, tail: 0.84, cowl: 0.95, deck: -1.45, roofF: 0.25, roofR: -0.75, roofW: 0.76 },
    taxi: { kind: 'taxi', clear: 0.19, belt: 0.88, nose: 0.72, tail: 0.86, cowl: 0.95, deck: -1.45, roofF: 0.25, roofR: -0.75, roofW: 0.77 },
    evTaxi: { clear: 0.20, belt: 1.01, nose: 0.83, tail: 1.02, cowl: 1.62, deck: -2.16, roofF: 0.60, roofR: -1.67, roofW: 0.84 },
    police: { kind: 'police', clear: 0.2, belt: 0.88, nose: 0.72, tail: 0.86, cowl: 0.98, deck: -1.48, roofF: 0.27, roofR: -0.76, roofW: 0.77 },
    compact: { clear: 0.17, belt: 0.84, nose: 0.74, tail: 0.84, cowl: 0.9, deck: -1.6, roofF: 0.42, roofR: -1.42, roofW: 0.8 },
    suv: { kind: 'suv', clear: 0.27, belt: 1.02, nose: 0.92, tail: 1.02, cowl: 0.95, deck: -2.15, roofF: 0.36, roofR: -1.9, roofW: 0.82 },
    sports: { kind: 'sports', clear: 0.13, belt: 0.72, nose: 0.52, tail: 0.74, cowl: 0.62, deck: -1.7, roofF: -0.04, roofR: -0.72, roofW: 0.72 },
    racer: { kind: 'racer', clear: 0.12, belt: 0.72, nose: 0.5, tail: 0.74, cowl: 0.62, deck: -1.7, roofF: -0.04, roofR: -0.72, roofW: 0.72 }
  };

  // ================= 버스 =================
  const shuttleDoors=[3.8,0], doorHalf=.63, bodySide=1.217;
  const shuttleSeats=[[.70,3.0],[-.70,2.25],[.70,1.42],[-.70,-1.50],[.70,-.20],[.70,-1.94],[-.70,-3.08],[.70,-3.52]];
  // 실제 출입구를 남긴 차체와 유리창. 두 문의 좌표는 승하차 동선에도 사용한다.
  const rightSections=[[-5.22,-doorHalf],[doorHalf,3.8-doorHalf],[3.8+doorHalf,5.00]];
  function shuttleSides(g,glass) {
    for(const side of [-1,1]){
      const x=bodySide*side, sections=side<0?rightSections:[[-5.22,5]];
      if(!glass){
        PAINT(g);g.cbox(x,2.46,-.11,.074,.69,10.22);
        g.solid(0xffd38b).cbox(x+side*.041,2.47,-.11,.012,.054,10.22);
      }
      for(const [a,b] of sections){
        const z=(a+b)*.5,len=b-a;
        if(glass){
          g.lay(0,0,140).c(0x96c5ce,84);
          QP(g,[[x,1.30,a],[x,1.30,b],[x,2.46,b],[x,2.46,a]],side,0,0);
        }else{
          PAINT(g);g.cbox(x,.34,z,.074,.97,len);
          g.solid(0xffe0a3).cbox(x+side*.041,.80,z,.012,.135,len);
          g.solid(0x1e363a).cbox(x,1.25,z,.085,.065,len);
          const cols=Math.ceil(len/1.45);
          for(let n=0;n<=cols;n++)g.cbox(x,1.28,a+.04+(len-.08)*n/cols,.08,1.19,.066);
          g.solid(0x425459).cbox(x,2.17,z,.064,.035,len);
        }
      }
    }
  }
  function shuttleCabin(g,B){
    shuttleSides(g,false);
    g.solid(0x575c58).cbox(0,.42,0,2.37,.115,10.25);
    for(const z of shuttleDoors){
      g.solid(0x343a39).cbox(-1.04,.32,z,.43,.13,1.24);
      g.solid(0xf2c164).cbox(-1.223,.45,z,.060,.019,1.22);
      for(const j of [-1,1]){
        g.solid(0x27363a).cbox(-bodySide,.35,z+j*(doorHalf+.015),.117,2.12,.067);
        g.solid(0xe7b757).cyl(-1.07,.51,z+j*(doorHalf+.02),.024,1.84,7);
      }
    }
    for(const [x,z] of shuttleSeats){
      g.solid(0x667373).cbox(x,.53,z,.10,.40,.11);
      g.solid(0x48817b).cbox(x,.92,z,.47,.115,.43).cbox(x,1.00,z-.185,.47,.48,.085);
    }
    const strip=V.rec.shuttleRoute;
    SIGN(g,strip,M.SIGN);ov(g,B.L[1],.25,.754,.73,.969,.046,strip);
    ov(g,B.R[1],.23,.754,.71,.969,.046,strip);
    SIGN(g,V.rec.shuttleFront,M.LED);
    ov(g,B.front,.045,.755,.955,.97,.025,V.rec.shuttleFront);
    ov(g,B.back,.08,.755,.92,.965,.025,V.rec.shuttleFront);
    g.solid(0x6f9e97).cbox(.68,.96,4.30,.55,.20,.44);
    g.solid(0x243b3b).cbox(.68,1.13,4.12,.55,.48,.12);
    g.solid(0x52615f).cbox(.45,.86,4.76,1.13,.45,.35);
    g.solid(0xf4e1a3).cbox(0,2.95,-.50,.13,.055,7.75);
  }
  function buildDoorLeaf(){
    const g=new SG.GB(256);
    g.solid(0x233a3d).cbox(0,0,0,.069,2.09,doorHalf-.01);
    g.solid(0x35565c,120).cbox(-.038,.34,0,.012,1.55,.515);
    g.solid(0xc4d3c1).cbox(-.047,.76,0,.025,.038,.55);
    g.solid(0xe7b565).cbox(-.045,.03,0,.016,.092,doorHalf-.035);
    return g.bake();
  }
  function buildShuttleRider(){
    const g=new SG.GB(256);
    PAINT(g);g.cbox(0,0,0,.35,.50,.23);
    g.solid(0xe2b391).cbox(0,.49,.012,.21,.22,.20);
    g.solid(0x423c39).cbox(0,.65,-.005,.222,.09,.216);
    return g.bake();
  }
  function buildBus(s, led, shuttle=false) {
    const g = new SG.GB(3072), hw = s.wid / 2, zr = -s.len / 2, zf = s.len / 2, cl = 0.34, H = s.hgt;
    const B = loft(g, [[zr, cl + 0.2, H - 0.1, hw * 0.95, hw * 0.93], [zr + 0.18, cl, H, hw, hw * 0.97], [zf - 0.4, cl, H, hw, hw * 0.97], [zf, cl + 0.2, H - 0.3, hw * 0.96, hw * 0.92]],
      (k,i)=>{if(shuttle && k==='side' && i===1)return false;if(k==='bot')FLAT(g,DARK);else if(k==='top' && i===1)FLAT(g,0xe6e6e1,30);else PAINT(g);});
    FLAT(g, TRIM);side2(g,B,0,0,1,0,.12,.006);side2(g,B,2,0,1,0,.12,.006);
    ov(g,B.front,0,0,1,.14,.006);ov(g,B.back,0,0,1,.12,.006);
    GLS(g);ov(g,B.front,.04,.30,.96,.9);ov(g,B.back,.14,.50,.86,.84);
    if(shuttle)shuttleCabin(g,B);
    else{
      FLAT(g,TRIM);side2(g,B,1,0,1,0,.09,.006);
      FLAT(g,0xf2f2ee,40);side2(g,B,1,0,1,.26,.31,.008);
      GLS(g);
      for(let k=0;k<7;k++){
        const u0=.035+k*.135,r0=1-u0-.12;
        ov(g,B.L[1],u0,.47,u0+.12,.8);
        if(!(r0>.8 || (r0>.4&&r0<.56)))ov(g,B.R[1],r0,.47,r0+.12,.8);
      }
      ov(g,B.R[1],.86,.1,.955,.8);ov(g,B.R[1],.44,.1,.56,.8);
      FLAT(g,0x9aa0a6);ov(g,B.R[1],.905,.1,.912,.8,.016);ov(g,B.R[1],.497,.1,.503,.8,.016);
      SIGN(g,led,M.LED);ov(g,B.top[2],.16,.12,.84,.9,.012,led,true);
    }
    LAMP(g, M.HEAD, 0xd9d3c2); ov(g, B.front, 0.05, 0.05, 0.2, 0.19, 0.016); ov(g, B.front, 0.8, 0.05, 0.95, 0.19, 0.016);
    LAMP(g, M.TAIL, 0xb91c18); ov(g, B.back, 0.04, 0.2, 0.14, 0.4); ov(g, B.back, 0.86, 0.2, 0.96, 0.4);
    FLAT(g, PLATE); ov(g, B.back, 0.42, 0.14, 0.58, 0.24, 0.016); ov(g, B.front, 0.42, 0.02, 0.58, 0.11, 0.018);
    FLAT(g, 0x0c0d0f); for (const w of s.wheels) if (w[0] > 0) arch(g, hw + 0.012, w[1], s.wheelR, cl);
    FLAT(g, 0xd6d6d1, 20); g.box(-0.75, H, -2.2, 0.75, H + 0.24, 0.6, 63);
    PAINT(g); boxM(g, hw * 0.97, 2.0, zf - 0.5, hw * 0.97 + 0.22, 2.3, zf - 0.38);
    return g.bake();
  }

  // ================= 1톤 트럭 =================
  function buildTruck(s, livery) {
    const g = new SG.GB(3072), hw = s.wid / 2, cl = 0.3, rec = V.rec;
    const K = loft(g, [[1.1, cl, 1.95, hw, hw * 0.96], [2.02, cl, 1.95, hw, hw * 0.95], [2.5, cl, 1.05, hw, hw * 0.98], [2.6, cl + 0.12, 0.95, hw * 0.95, hw * 0.95]], k => { if (k === 'bot') FLAT(g, DARK); else PAINT(g); });
    GLS(g); ov(g, K.top[1], 0.06, 0.08, 0.94, 0.9); side2(g, K, 0, 0.1, 0.74, 0.56, 0.9);
    FLAT(g, TRIM); for (let i = 0; i < 3; i++) side2(g, K, i, 0, 1, 0, 0.16, 0.006); ov(g, K.front, 0, 0, 1, 0.3, 0.006);
    LAMP(g, M.HEAD, 0xd9d3c2); ov(g, K.front, 0.04, 0.4, 0.26, 0.9); ov(g, K.front, 0.74, 0.4, 0.96, 0.9);
    FLAT(g, 0x101214); ov(g, K.front, 0.32, 0.4, 0.68, 0.86); FLAT(g, PLATE); ov(g, K.front, 0.4, 0.05, 0.6, 0.28, 0.016);
    FLAT(g, 0x0c0d0f); arch(g, hw + 0.012, s.wheels[0][1], s.wheelR, cl);
    PAINT(g); boxM(g, hw * 0.96, 1.25, 2.0, hw * 0.96 + 0.2, 1.6, 2.1);
    FLAT(g, DARK); g.box(-0.5, 0.4, -2.56, 0.5, 0.67, 1.1, 63);
    const bx = 0.95, y0 = 0.67, y1 = s.hgt, z0 = -2.58, z1 = 1.02;
    FLAT(g, livery ? 0xffd21f : 0xf0f0ea, 25); g.box(-bx, y0, z0, bx, y1, z1, 63);
    FLAT(g, livery ? 0x1c1c1c : 0x9aa0a8); g.box(-bx - 0.01, y0 - 0.04, z0 - 0.01, bx + 0.01, y0 + 0.05, z1 + 0.01, 63);
    const fL = [[bx, y0, z1], [bx, y0, z0], [bx, y1, z0], [bx, y1, z1]], fR = [[-bx, y0, z0], [-bx, y0, z1], [-bx, y1, z1], [-bx, y1, z0]], fB = [[bx, y0, z0], [-bx, y0, z0], [-bx, y1, z0], [bx, y1, z0]];
    if (livery) { SIGN(g, rec.deliv); ov(g, fL, 0.08, 0.3, 0.92, 0.72, 0.012, rec.deliv); ov(g, fR, 0.08, 0.3, 0.92, 0.72, 0.012, rec.deliv); ov(g, fB, 0.06, 0.56, 0.94, 0.8, 0.012, rec.deliv); }
    else { FLAT(g, 0xc9cdd2); for (const f of [fL, fR]) for (let k = 1; k < 4; k++) ov(g, f, k / 4 - 0.004, 0.04, k / 4 + 0.004, 0.96, 0.008); }
    LAMP(g, M.TAIL, 0xb91c18); ov(g, fB, 0.03, 0.03, 0.17, 0.12, 0.014); ov(g, fB, 0.83, 0.03, 0.97, 0.12, 0.014);
    FLAT(g, PLATE); ov(g, fB, 0.4, 0.03, 0.6, 0.13, 0.014);
    return g.bake();
  }

  // ================= 스쿠터 =================
  function buildScooter() {
    const g = new SG.GB(1024);
    FLAT(g, 0x26282c); g.box(-0.15, 0.2, -0.32, 0.15, 0.27, 0.42, 63);
    PAINT(g); g.box(-0.19, 0.24, 0.38, 0.19, 0.9, 0.47, 63); g.box(-0.17, 0.3, -0.78, 0.17, 0.66, -0.05, 63); g.box(-0.06, 0.5, 0.48, 0.06, 0.56, 0.86, 63);
    FLAT(g, 0x1c1d20); g.box(-0.15, 0.66, -0.62, 0.15, 0.76, 0.02, 63);
    FLAT(g, 0x3a3d42); g.box(-0.03, 0.3, 0.5, 0.03, 1.02, 0.56, 63); g.box(-0.3, 0.98, 0.44, 0.3, 1.03, 0.5, 63);
    LAMP(g, M.HEAD, 0xd9d3c2); QP(g, [[-0.1, 0.68, 0.476], [0.1, 0.68, 0.476], [0.1, 0.82, 0.476], [-0.1, 0.82, 0.476]], 0, 0, 1);
    LAMP(g, M.TAIL, 0xb91c18); QP(g, [[0.1, 0.5, -0.786], [-0.1, 0.5, -0.786], [-0.1, 0.6, -0.786], [0.1, 0.6, -0.786]], 0, 0, -1);
    FLAT(g, 0xe9e9e4, 20); g.box(-0.2, 0.78, -0.94, 0.2, 1.12, -0.54, 63);
    return g.bake();
  }
  function buildWheel() {
    const g = new SG.GB(512), n = 10, TAU = Math.PI * 2, ri = 0.64;
    for (let i = 0; i < n; i++) {
      const a0 = i / n * TAU, a1 = (i + 1) / n * TAU, y0 = Math.cos(a0), z0 = Math.sin(a0), y1 = Math.cos(a1), z1 = Math.sin(a1), ym = (y0 + y1) / 2, zm = (z0 + z1) / 2;
      FLAT(g, 0x151619); QP(g, [[-0.5, y0, z0], [0.5, y0, z0], [0.5, y1, z1], [-0.5, y1, z1]], 0, ym, zm);
      QP(g, [[0.5, y0, z0], [0.5, y1, z1], [0.5, y1 * ri, z1 * ri], [0.5, y0 * ri, z0 * ri]], 1, 0, 0);
      FLAT(g, i % 2 ? 0xc6cbd1 : 0x858b93, 60); poly(g, [[0.5, 0, 0], [0.5, y0 * ri, z0 * ri], [0.5, y1 * ri, z1 * ri]], 1, 0, 0);
      FLAT(g, 0x101113); poly(g, [[-0.5, 0, 0], [-0.5, y0, z0], [-0.5, y1, z1]], -1, 0, 0);
    }
    return g.bake();
  }

  // ================= 초기화 =================
  V.pre = function () {
    const led = (key, no, name) => T.sign('h', key, (x, w, h) => { x.fillStyle = '#0a0b0d'; x.fillRect(0, 0, w, h); T.text(x, no, 44, h / 2, 76, 44, '#ffb52e', 900); T.text(x, name, 166, h / 2, 160, 30, '#ffb52e', 800); });
    V.rec = {
      police: T.plain('h', 'v_police', '경찰', '#1d4fb4', '#ffffff'),
      taxi: T.plain('h', 'v_taxi', '까치택시', '#fff3d0', '#1b1b1b'),
      taxicap: T.plain('h', 'v_taxicap', '택시', '#ffd21f', '#1b1b1b'),
      evTaxi: T.plain('h', 'v_yeoul', '여울 전기택시', '#e9ebd6', '#245c56'),
      evCap: T.plain('h', 'v_yeoul_roof', '전기택시', '#d0f3d8', '#164b45'),
      deliv: T.sign('big', 'v_deliv', (x, w, h) => {
        x.fillStyle = '#ffd21f'; x.fillRect(0, 0, w, h);
        x.fillStyle = '#1b1b1b'; x.beginPath(); x.moveTo(86, 12); x.lineTo(40, 70); x.lineTo(68, 70); x.lineTo(50, 116); x.lineTo(104, 52); x.lineTo(74, 52); x.closePath(); x.fill();
        T.text(x, '번개택배', 292, h * 0.44, 340, 78, '#1b1b1b', 900); T.text(x, '오늘 주문 오늘 도착', 292, h * 0.84, 330, 22, '#1b1b1b', 700);
      }),
      shuttleFront:led('v_shuttle_front','도심','서울광장'),
      shuttleRoute:T.plain('h','v_shuttle_route','서울역 → 숭례문 → 서울광장','#f6e6bc','#234944'),
      busA: led('v_busA', '88', '한강·남산'), busB: led('v_busB', '12', '남대문시장')
    };
  };
  V.init = function () {
    for (const k in D.vehicles) {
      const s = D.vehicles[k]; s.key = k; s.bike = s.kind === 'bike';
      s.rad = s.bike ? 0.42 : s.wid / 2 + 0.06; s.nC = s.len > 7 ? 3 : 2; s.hl = Math.max(0.2, s.len / 2 - s.rad); s.br = s.len / 2 + 0.45;
      s.maxSteer = s.bike ? 0.7 : k === 'bus' ? 0.56 : 0.6; s.ww = s.bike ? 0.11 : k === 'bus' ? 0.3 : 0.22; s.ik = 5 / (s.len * s.len);
      const wo = k === 'truck' ? 0.1 : k === 'bus' ? 0.25 : 0.04, wx = s.wid / 2 - s.ww / 2 + 0.03;
      s.wheels = s.bike ? [[0, 0.65, 1], [0, -0.65, 0]] : [[wx, s.wb / 2 + wo, 1], [-wx, s.wb / 2 + wo, 1], [wx, -s.wb / 2 + wo, 0], [-wx, -s.wb / 2 + wo, 0]];
      V.specs[k] = s;
    }
    const mk = (name, bk, cap) => (V.mesh[name] = G.mesh('v_' + name, bk, { cap: cap || 32 }));
    for (const k in SHAPE) mk(k, buildCar(SHAPE[k], V.specs[k]), 48);
    mk('busA', buildBus(V.specs.bus, V.rec.busA), 16); mk('busB', buildBus(V.specs.bus, V.rec.busB), 16);
    // 앞바퀴 아치와 승차 계단을 떨어뜨리고 두 차축의 간격은 물리 휠베이스와 맞춘다.
    const bus=V.specs.bus,frontAxle=3.8-doorHalf-bus.wheelR-.12;
    V.shuttleSpec={...bus,wheels:bus.wheels.map(([x,,front])=>[x,front?frontAxle:frontAxle-bus.wb,front])};
    mk('shuttle',buildBus(V.shuttleSpec,V.rec.shuttleFront,true),4);
    mk('shuttleDoor',buildDoorLeaf(),16);mk('shuttleRider',buildShuttleRider(),32);
    const glass=new SG.GB(128);shuttleSides(glass,true);
    V.mesh.shuttleGlass=G.mesh('v_shuttle_glass',glass.bake(),{cap:4,transparent:true,cast:false});
    mk('truck', buildTruck(V.specs.truck, false), 24); mk('truckD', buildTruck(V.specs.truck, true), 16);
    mk('scooter', buildScooter(), 48);
    V.wheel = G.mesh('v_wheel', buildWheel(), { cap: 512 });
  };
  const PAINT_OF = { taxi: 0xff8a1f, evTaxi: 0x4fa59d, police: 0xf4f5f7 };
  V.spawn = function (type, x, z, yaw, o) {
    o=o||{};
    const shuttle=type==='bus' && (o.job==='shuttle'||o.variant===2);
    const s=shuttle?V.shuttleSpec:V.specs[type];if(!s)return null;
    let mesh=type,paint=o.paint;
    if(shuttle){mesh='shuttle';if(paint===undefined)paint=0x35877b;}
    else if (type === 'bus') { const b = o.variant !== undefined ? o.variant : (V.nextId & 1); mesh = b ? 'busB' : 'busA'; if (paint === undefined) paint = b ? 0x3a9a58 : 0x2f6fd0; }
    else if (type === 'truck') { if (o.livery) { mesh = 'truckD'; if (paint === undefined) paint = 0xffd21f; } else if (paint === undefined) paint = [0xf2f2f0, 0x2f5fa8, 0xf2f2f0, 0x4a4f57][V.nextId % 4]; }
    else if (paint === undefined) paint = PAINT_OF[type] !== undefined ? PAINT_OF[type] : type === 'racer' ? D.racerPaints[V.nextId % D.racerPaints.length] : type === 'scooter' ? [0xd9382f, 0x2f6fd0, 0xf2f2f0, 0x1d1f24, 0x2fa86a, 0xf0b429][V.nextId % 6] : D.paints[(V.nextId * 7) % D.paints.length];
    const rgb = SG.rgb(paint), ctrl = o.ctrl || 'parked';
    const v = {
      id: V.nextId++, type, spec: s, mesh: V.mesh[mesh], name: s.name, x, y: o.y !== undefined ? o.y : C.groundY(x, z, o.yRef), z, yaw, pitch: 0, roll: 0,
      vx: 0, vy: 0, vz: 0, spd: 0, yawV: 0, yawRate: 0, steer: 0, slope: 0, slip: 0, air: 0, wrot: 0, rest: 0, regen: 0,
      in: { thr: 0, steer: 0, brk: 0, hand: false }, ctrl, kin: !!o.kin, sleep: ctrl === 'parked', lights: false, brakeL: 0, siren: false, horn: 0,
      pr: rgb[0] / 255, pg: rgb[1] / 255, pb: rgb[2] / 255, paint, sunk: false, knock: 0, rider: !!o.rider, hitT: -9, dead: false,
      job: o.job || null, sale: !!o.sale, livery: !!o.livery, tag: o.tag || null
    };
    if(shuttle){v.shuttle=true;v.name='도심 마을버스';v.doorOpen=0;v.doorTarget=false;v.busLoad=0;}
    V.list.push(v); return v;
  };
  V.remove = function (v) { if (!v || v.dead) return; v.dead = true; const i = V.list.indexOf(v); if (i >= 0) { V.list[i] = V.list[V.list.length - 1]; V.list.pop(); } if (V.playerV === v) V.playerV = null; };
  V.wake = function (v) { v.sleep = false; v.rest = 0; };
  V.nearest = function (x, z, maxD, filter) {
    let best = null, bd = maxD * maxD;
    for (const v of V.list) { const d = (v.x - x) * (v.x - x) + (v.z - z) * (v.z - z); if (d < bd && (!filter || filter(v))) { bd = d; best = v; } }
    return best;
  };
  // 충돌 원 c의 중심 → out[x, z, 차 중심으로부터의 앞뒤 거리]
  V.circ = function (v, c, out) { const s = v.spec, o = s.hl * (1 - 2 * c / (s.nC - 1)); out[0] = v.x + Math.sin(v.yaw) * o; out[1] = v.z + Math.cos(v.yaw) * o; out[2] = o; return out; };
  // 목표점을 향해 조향·가감속 (AI 공용). 반환: 목표와의 각도 차
  V.driveTo = function (v, tx, tz, speed) {
    const a = wrapPi(Math.atan2(tx - v.x, tz - v.z) - v.yaw), I = v.in;
    I.steer = clamp(a * 2.4, -1, 1); I.hand = false;
    const e = speed * (1 - 0.5 * Math.min(1, Math.abs(a) / 1.1)) - v.spd;
    if (e > 0) { I.thr = clamp(e * 0.7, 0, 1); I.brk = 0; } else { I.thr = 0; I.brk = clamp(-e * 0.3 - 0.08, 0, 1); }
    return a;
  };
  // 지면에 붙이기 (레일 주행 차량용)
  V.place = function (v, yRef) {
    const s = v.spec, hb = s.wb * 0.5, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), r = yRef === undefined ? v.y + 0.8 : yRef;
    const gF = C.groundY(v.x + fx * hb, v.z + fz * hb, r), gR = C.groundY(v.x - fx * hb, v.z - fz * hb, r);
    v.y = (gF + gR) * 0.5; v.pitch = -Math.atan2(gF - gR, s.wb);
  };
  function emit(a, b, imp, nx, nz) {
    const t = SG.app.t; if (t - a.hitT < 0.18 && imp < 6) return; a.hitT = t; if (b) b.hitT = t;
    for (let k = 0; k < V.onHit.length; k++) V.onHit[k](a, b, imp, nx, nz);
  }

  // ================= 물리 =================
  const P = C.push;
  function step(v, dt) {
    const s = v.spec, I = v.in;
    let fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), rx = -fz, rz = fx;
    let vf = v.vx * fx + v.vz * fz, vl = v.vx * rx + v.vz * rz;
    const sp = Math.abs(vf), grounded = v.air < 0.05;
    const lim = Math.min(s.maxSteer, Math.atan(s.wb * s.grip * 1.12 / Math.max(sp * sp, 4)));
    v.steer = damp(v.steer, clamp(I.steer, -1, 1) * lim, sp > 22 ? 7 : 10, dt);
    let acc = 0, w = 0;
    v.regen = 0;
    if (v.sunk) { v.vx *= 1 - Math.min(1, 3 * dt); v.vz *= 1 - Math.min(1, 3 * dt); }
    else if (grounded) {
      const thr = clamp(I.thr, -1, 1); let brk = clamp(I.brk, 0, 1);
      if ((thr > 0 && vf < -1) || (thr < 0 && vf > 1)) brk = Math.max(brk, Math.abs(thr));
      else if (!I.hand) {
        if (thr > 0) acc = s.accel * thr * Math.pow(clamp(1 - vf / s.maxSpd, 0, 1), 0.7);
        else if (thr < 0) acc = s.accel * 0.75 * thr * clamp(1 + vf / (s.maxSpd * 0.28), 0, 1);
      }
      v.brakeL = (brk > 0.08 || I.hand) ? 1 : 0;
      const dec = 0.3 + 0.011 * sp + s.brake * brk + (I.hand ? 6.5 : 0) + (v.offroad ? 1.0 + 0.045 * sp : 0);
      const sl = v.slope / Math.sqrt(1 + v.slope * v.slope);
      vf += (acc - 9.8 * sl) * dt;
      const dv = dec * dt; vf = Math.abs(vf) <= dv ? 0 : vf - Math.sign(vf) * dv;
      if (s.electric && !thr && !brk && !I.hand && dt>0) {
        v.regen = Math.min(s.regen * clamp(sp/5,0,1), Math.abs(vf)/dt);
        vf -= Math.sign(vf)*v.regen*dt;
        if(v.regen>.75)v.brakeL=1;
      }
      const mx = s.grip * (I.hand ? 0.3 : 1) * (v.offroad ? 0.8 : 1) * dt;
      v.slip = Math.abs(vl); vl = Math.abs(vl) <= mx ? 0 : vl - Math.sign(vl) * mx;
      w = vf * Math.tan(v.steer) / s.wb; if (I.hand && sp > 5) w *= 1.5;
      v.vx = fx * vf + rx * vl; v.vz = fz * vf + rz * vl;
    } else v.slip = 0;
    v.accel = acc; v.yawRate = w; v.spd = vf;
    v.yaw += (w + v.yawV) * dt; v.yawV *= Math.exp(-3.5 * dt);
    v.x += v.vx * dt; v.z += v.vz * dt;
    v.wrot += vf / s.wheelR * dt;
    // --- 건물·시설물 충돌 ---
    fx = Math.sin(v.yaw); fz = Math.cos(v.yaw);
    const y0 = v.y + 0.28, y1 = v.y + 1.5, hl = s.hl, rad = s.rad;
    let ax = v.x + fx * hl, az = v.z + fz * hl, bx = v.x - fx * hl, bz = v.z - fz * hl, hit = 0, nx = 0, nz = 0;
    if (C.pushOut(ax, az, rad, y0, y1)) { ax += P[0]; az += P[1]; nx += P[2]; nz += P[3]; hit++; }
    if (C.pushOut(bx, bz, rad, y0, y1)) { bx += P[0]; bz += P[1]; nx += P[2]; nz += P[3]; hit++; }
    if (s.nC === 3 && C.pushOut(v.x, v.z, rad, y0, y1)) { ax += P[0]; az += P[1]; bx += P[0]; bz += P[1]; nx += P[2]; nz += P[3]; hit++; }
    if (hit) {
      v.x = (ax + bx) / 2; v.z = (az + bz) / 2;
      v.yaw += clamp(wrapPi(Math.atan2(ax - bx, az - bz) - v.yaw), -0.12, 0.12);
      const l = Math.hypot(nx, nz);
      if (l > 0.001) {
        nx /= l; nz /= l; const vn = v.vx * nx + v.vz * nz;
        if (vn < 0) { v.vx -= nx * vn * 1.18; v.vz -= nz * vn * 1.18; v.vx *= 0.985; v.vz *= 0.985; if (vn < -1.2) emit(v, null, -vn, nx, nz); }
      }
      v.scrape = 0.15;
    } else if (v.scrape > 0) v.scrape -= dt;
    // --- 지면 ---
    fx = Math.sin(v.yaw); fz = Math.cos(v.yaw); rx = -fz; rz = fx;
    const hb = s.wb * 0.5, ht = s.bike ? 0.2 : s.wid * 0.4, yr = v.y + 0.8;
    const gF = C.groundY(v.x + fx * hb, v.z + fz * hb, yr), gR = C.groundY(v.x - fx * hb, v.z - fz * hb, yr);
    const gL = C.groundY(v.x - rx * ht, v.z - rz * ht, yr), gT = C.groundY(v.x + rx * ht, v.z + rz * ht, yr);
    const gy = Math.max((gF + gR) * 0.5, (gL + gT) * 0.5 - 0.06), py = v.y;
    if (v.y > gy + 0.3) {
      v.vy -= 22 * dt; v.y += v.vy * dt; v.air += dt;
      if (v.y <= gy) { v.y = gy; if (v.vy < -7) emit(v, null, -v.vy * 0.5, 0, 0); v.vy = 0; v.air = 0; }
    } else {
      if (gy >= v.y) v.y += (gy - v.y) * Math.min(1, dt * 24); else v.y = Math.max(gy, v.y - (3 + sp * 0.4) * dt);
      v.vy = clamp((v.y - py) / dt, -4, 14); v.air = 0;
    }
    v.slope = clamp((gF - gR) / s.wb, -0.7, 0.7);
    const lat = vf * w;
    const tp = -Math.atan(v.slope) - clamp(acc * 0.0045, -0.03, 0.03) + (v.brakeL && sp > 2 ? 0.022 : 0);
    const tr = Math.atan2(gL - gT, 2 * ht) + (s.bike ? -clamp(Math.atan(lat / 9.8) * 0.9, -0.6, 0.6) : clamp(lat * 0.0065, -0.075, 0.075));
    v.pitch = damp(v.pitch, v.air > 0.1 ? 0.06 : tp, 10, dt); v.roll = damp(v.roll, tr, 9, dt);
    // --- 도로 밖 / 물 ---
    v.offroad = !v.air && !C.roadAt(v.x, v.z, v.y);
    if (!v.sunk && C.isWater(v.x, v.z) && v.y < C.waterHeight(v.x, v.z) - 0.45) { v.sunk = true; v.sunkT = SG.app.t; }
  }
  const _a = [0, 0, 0], _b = [0, 0, 0];
  function pairs() {
    const L = V.list, n = L.length;
    for (let i = 0; i < n; i++) {
      const a = L[i]; if (a.kin || a.sleep) continue;
      for (let j = 0; j < n; j++) {
        const b = L[j]; if (b === a) continue;
        if (!(b.kin || b.sleep) && j < i) continue;
        const dx = a.x - b.x, dz = a.z - b.z, R = a.spec.br + b.spec.br;
        if (dx * dx + dz * dz > R * R || Math.abs(a.y - b.y) > 2.4) continue;
        let best = 0, bnx = 0, bnz = 0, oa = 0, ob = 0; const rr = a.spec.rad + b.spec.rad;
        for (let p = 0; p < a.spec.nC; p++) {
          V.circ(a, p, _a);
          for (let q = 0; q < b.spec.nC; q++) {
            V.circ(b, q, _b);
            const ex = _a[0] - _b[0], ez = _a[1] - _b[1], d2 = ex * ex + ez * ez;
            if (d2 < rr * rr) { const d = Math.sqrt(d2) || 0.001, pen = rr - d; if (pen > best) { best = pen; bnx = ex / d; bnz = ez / d; oa = _a[2]; ob = _b[2]; } }
          }
        }
        if (best > 0) resolve(a, b, bnx, bnz, best, oa, ob);
      }
    }
  }
  function resolve(a, b, nx, nz, pen, oa, ob) {
    if (b.kin) { b.kin = false; b.vx = Math.sin(b.yaw) * b.spd; b.vz = Math.cos(b.yaw) * b.spd; b.vy = 0; b.air = 0; b.in.thr = 0; b.in.brk = 1; b.in.steer = 0; b.in.hand = false; }
    if (b.sleep) { b.sleep = false; b.rest = 0; }
    b.knock = 4;
    const ia = 1 / a.spec.mass, ib = 1 / b.spec.mass, k = 1 / (ia + ib);
    a.x += nx * pen * ia * k; a.z += nz * pen * ia * k; b.x -= nx * pen * ib * k; b.z -= nz * pen * ib * k;
    const vr = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
    if (vr >= 0) return;
    const j = -1.3 * vr * k;
    a.vx += nx * j * ia; a.vz += nz * j * ia; b.vx -= nx * j * ib; b.vz -= nz * j * ib;
    a.yawV += (Math.cos(a.yaw) * nx - Math.sin(a.yaw) * nz) * oa * j * ia * a.spec.ik;
    b.yawV -= (Math.cos(b.yaw) * nx - Math.sin(b.yaw) * nz) * ob * j * ib * b.spec.ik;
    a.yawV = clamp(a.yawV, -4, 4); b.yawV = clamp(b.yawV, -4, 4);
    if (-vr > 0.7) emit(a, b, -vr, nx, nz);
  }
  V.update = function (dt) {
    const L = V.list;
    for (let k = 0; k < L.length; k++) {
      const v = L[k];
      if(v.shuttle){
        const gap=Number(!!v.doorTarget)-v.doorOpen;
        v.doorOpen+=clamp(gap,-dt/.45,dt/.45);
      }
      if (v.knock > 0) v.knock -= dt;
      if (v.kin) { v.wrot += v.spd / v.spec.wheelR * dt; continue; }
      if (v.sleep) continue;
      if (v.ctrl === 'parked') { const I = v.in; I.thr = 0; I.brk = 0.6; I.hand = true; I.steer = 0; }
      // 낮은 프레임에서 앞바퀴가 얇은 다리 난간을 한 번에 통과하지 않게 한다.
      const stride=v.spec.rad*.65, travelSq=(v.vx*v.vx+v.vz*v.vz)*dt*dt;
      let steps=1;
      if(travelSq>stride*stride) {
        const travel=Math.sqrt(travelSq);
        if(C.nearBridgeRail(v.x,v.z,v.y,v.spec.br+travel+.3))steps=Math.ceil(travel/stride);
      }
      for(let sub=0;sub<steps;sub++)step(v,dt/steps);
      if (v.ctrl === 'parked') {
        if (Math.abs(v.spd) < 0.06 && Math.abs(v.yawV) < 0.03 && v.air === 0 && v.slip < 0.1) { v.rest += dt; if (v.rest > 0.7) { v.sleep = true; v.vx = v.vz = 0; v.spd = 0; v.brakeL = 0; } } else v.rest = 0;
      }
      // 스키드 마크
      if (v.slip > 2.4 && v.air === 0 && Math.abs(v.spd) > 3 && !v.offroad) {
        const s = v.spec, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), bz = s.wheels[s.wheels.length - 1][1], wx = s.bike ? 0 : s.wid * 0.42;
        const cx = v.x + fx * bz, cz = v.z + fz * bz;
        if (v.mk && SG.dist2(cx, cz, v.mk[0], v.mk[1]) > 0.16) {
          if (SG.dist2(cx, cz, v.mk[0], v.mk[1]) < 9) { const m = V.marks[V.markI] || (V.marks[V.markI] = {}); V.markI = (V.markI + 1) % 220; m.x0 = v.mk[0]; m.z0 = v.mk[1]; m.x1 = cx; m.z1 = cz; m.y = v.y + 0.035; m.w = wx; m.t = SG.app.t; }
          v.mk[0] = cx; v.mk[1] = cz;
        } else if (!v.mk) v.mk = [cx, cz];
      } else v.mk = null;
    }
    pairs();
  };

  // ================= 그리기 =================
  const riderCoats=[0xe2a16b,0x8faabc,0x848774,0xb86e64,0xd1be8c,0x707c9b,0x588c86,0xc88e9c].map(c=>SG.rgb(c).map(k=>k/255));
  const doorTint=[1,1,1];
  function busPart(name,body,index,x,y,z,tint){
    const mesh=V.mesh[name],i=G.put(mesh),o=mesh.inst;
    SG.trsMul(o,i,body.inst,index,x,y,z,0,0,0,1,1,1);
    o[i+12]=tint[0];o[i+13]=tint[1];o[i+14]=tint[2];o[i+15]=1;
  }
  function drawShuttle(v,body,index,near){
    busPart('shuttleGlass',body,index,0,0,0,doorTint);
    const open=v.doorOpen;
    for(const z of shuttleDoors)for(const side of [-1,1])
      busPart('shuttleDoor',body,index,-bodySide-.025-.058*open,.355,z+side*(doorHalf*.5+doorHalf*open),doorTint);
    if(!near)return;
    for(let i=0;i<Math.min(shuttleSeats.length,v.busLoad);i++){
      const [x,z]=shuttleSeats[i];
      busPart('shuttleRider',body,index,x,1.035,z,riderCoats[i]);
    }
  }
  V.draw = function () {
    const cam = G.cam, t = SG.app.t, night = E.night || 0, L = V.list, wm = V.wheel, LS = T.L.shadow, LB = T.L.beam;
    const env = G.env; let spot = false;
    const fl = (Math.floor(t * 5.5) & 1), fl2 = (Math.floor(t * 11) & 1);
    for (let k = 0; k < L.length; k++) {
      const v = L[k], dx = v.x - cam.x, dz = v.z - cam.z, d2 = dx * dx + dz * dz;
      if (d2 > 810000) continue;
      const s = v.spec;
      v.lights = v.ctrl !== 'parked' && !v.sunk && (night > 0.4 || C.inTunnel(v.x, v.z, v.y));
      const inCab=v.shuttle && SG.busDuty.inCab(v);
      if (!inCab && !G.sphereVisible(v.x, v.y + 1, v.z, s.br + (v.lights ? 16 : 2))) continue;
      const lit = v.lights ? 1 : 0, p1 = v.brakeL > 0.5 ? 1 : lit * 0.32;
      let p2 = 0, p3 = 0; if (v.siren) { p2 = fl ? 1 : 0.04; p3 = fl ? 0.04 : 1; if (fl2 && d2 < 40000) { p2 *= 0.75; p3 *= 0.75; } }
      const m = v.mesh, i = inCab ? 0 : G.draw(m, v.x, v.y, v.z, v.yaw, v.pitch, v.roll, 1, 1, 1, v.pr, v.pg, v.pb, 1, lit, p1, p2, p3);
      const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), rx = -fz, rz = fx;
      if(inCab)SG.busCab.draw(v);
      else if(v.shuttle)drawShuttle(v,m,i,d2<10000);
      if (!inCab && d2 < 52900) {
        const ws = s.wheels;
        for (let q = 0; q < ws.length; q++) {
          const w = ws[q], wi = G.put(wm), o = wm.inst, right = w[0] < 0;
          SG.trsMul(o, wi, m.inst, i, w[0], s.wheelR, w[1], (w[2] ? v.steer : 0) + (right ? Math.PI : 0), right ? -v.wrot : v.wrot, 0, s.ww, s.wheelR, s.wheelR);
          o[wi + 12] = 1; o[wi + 13] = 1; o[wi + 14] = 1; o[wi + 15] = 1; o[wi + 16] = 0; o[wi + 17] = 0; o[wi + 18] = 0; o[wi + 19] = 0;
        }
      }
      // 바닥 그림자
      if (d2 < 19600 && v.air < 0.4 && !v.sunk) {
        const hl = s.len * 0.5 + 0.35, hw = s.wid * 0.5 + 0.3, tp = Math.tan(v.pitch) * hl, y = v.y + 0.04;
        const ax = v.x - fx * hl - rx * hw, az = v.z - fz * hl - rz * hw, bx = v.x - fx * hl + rx * hw, bz = v.z - fz * hl + rz * hw;
        const cx = v.x + fx * hl + rx * hw, cz = v.z + fz * hl + rz * hw, ex = v.x + fx * hl - rx * hw, ez = v.z + fz * hl - rz * hw;
        G.quad(1, ax, y + tp, az, bx, y + tp, bz, cx, y - tp, cz, ex, y - tp, ez, LS, 0, 0, 0, 150);
      }
      const hf = s.len * 0.5, hy = v.y + (s.key === 'bus' ? 0.75 : s.key === 'truck' ? 0.8 : s.bike ? 0.76 : 0.62), toCam = -(dx * fx + dz * fz);
      if (lit) {
        const wx = s.bike ? 0 : s.wid * 0.36;
        if (!inCab && toCam > -2) { G.glow(v.x + fx * hf + rx * wx, hy, v.z + fz * hf + rz * wx, 1.5, 255, 242, 214, 2); if (wx) G.glow(v.x + fx * hf - rx * wx, hy, v.z + fz * hf - rz * wx, 1.5, 255, 242, 214, 2); }
        if (d2 < 14400) {
          const d0 = hf + 0.6, d1 = hf + 19, bw = 4.6, y = v.y + 0.06;
          G.quad(0, v.x + fx * d0 - rx * bw, y, v.z + fz * d0 - rz * bw, v.x + fx * d0 + rx * bw, y, v.z + fz * d0 + rz * bw, v.x + fx * d1 + rx * bw, y, v.z + fz * d1 + rz * bw, v.x + fx * d1 - rx * bw, y, v.z + fz * d1 - rz * bw, LB, 255, 238, 200, v === V.playerV ? 60 : 105);
        }
        if (v === V.playerV) {
          const sp = env.spotP, sd = env.spotD; sp[0] = v.x + fx * (hf - 0.3); sp[1] = v.y + 0.95; sp[2] = v.z + fz * (hf - 0.3); sp[3] = 5.5;
          const l = Math.hypot(fx, 0.16, fz); sd[0] = fx / l; sd[1] = -0.16 / l; sd[2] = fz / l; sd[3] = 0.8; spot = true;
        }
      }
      if ((lit || p1 > 0.5) && toCam < 2) {
        const wx = s.bike ? 0 : s.wid * 0.38, sz = p1 > 0.5 ? 1.25 : 0.75, ty = hy + 0.12;
        G.glow(v.x - fx * hf + rx * wx, ty, v.z - fz * hf + rz * wx, sz, 255, 36, 28, 2); if (wx) G.glow(v.x - fx * hf - rx * wx, ty, v.z - fz * hf - rz * wx, sz, 255, 36, 28, 2);
      }
      if (v.siren) {
        const ry = v.y + s.hgt + 0.12;
        G.glow(v.x - rx * 0.32, ry, v.z - rz * 0.32, fl ? 4.2 : 0.8, 255, 40, 40, 2); G.glow(v.x + rx * 0.32, ry, v.z + rz * 0.32, fl ? 0.8 : 4.2, 50, 110, 255, 2);
      }
    }
    if (!spot) env.spotP[3] = 0;
    // 스키드 마크
    const MK = V.marks, LL = T.L.lines;
    for (let k = 0; k < MK.length; k++) {
      const m = MK[k], age = t - m.t; if (age > 40) continue;
      const mx = (m.x0 + m.x1) / 2 - cam.x, mz = (m.z0 + m.z1) / 2 - cam.z; if (mx * mx + mz * mz > 14400) continue;
      let ex = m.x1 - m.x0, ez = m.z1 - m.z0; const l = Math.hypot(ex, ez) || 1; ex /= l; ez /= l;
      const px = -ez, pz = ex, a = Math.round(120 * clamp(1 - age / 40, 0, 1));
      for (const sg of (m.w ? [-1, 1] : [0])) {
        const ox = px * m.w * sg, oz = pz * m.w * sg, hw = 0.11;
        G.quad(1, m.x0 + ox - px * hw, m.y, m.z0 + oz - pz * hw, m.x0 + ox + px * hw, m.y, m.z0 + oz + pz * hw, m.x1 + ox + px * hw, m.y, m.z1 + oz + pz * hw, m.x1 + ox - px * hw, m.y, m.z1 + oz - pz * hw, LL, 12, 12, 14, a, 0, 0.08, 1, 0.28);
      }
    }
  };
})();
