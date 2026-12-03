/* 빨리빨리 서울 — people: 상자 인형(보행자·승객·플레이어 몸), 인도 보행, 차 피하기 (다치는 사람은 없다) */
(function () {
  'use strict';
  const SG = window.SG, G = SG.gfx, C = SG.city, D = SG.data, E = SG.env, V = SG.veh;
  const clamp = SG.clamp, damp = SG.damp, wrapPi = SG.wrapPi;
  const P = SG.people = { list: [], actors: [], max: 64, near: [], nearT: 0 };
  const SKIN = 0xe3b48f;
  const col = hex => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
  const SHIRTS = [0xf2f2f0, 0x1d1f24, 0x2f4f8f, 0xc9382f, 0x3f7a4f, 0xe8c63a, 0x8a8f96, 0xe58aa8, 0x6b4a9a, 0xd9652a, 0x7fb6d9, 0xf0e2c0, 0x34495e, 0x9ab973].map(col);
  const PANTS = [0x23262e, 0x2c3e66, 0x4a4f57, 0x6b5a45, 0x1b1c20, 0x8a8f96, 0x3a5a8a, 0xc8b89a].map(col);
  const HAIR = [0x17140f, 0x17140f, 0x241a12, 0x3a2a1a, 0x17140f, 0x6b6b6b, 0x8a5a2a, 0xb0b0b0].map(col);
  const HELM = [0xf2f2f0, 0x1d1f24, 0xd9382f, 0xf0b429].map(col);
  P.col = col; P.SHIRTS = SHIRTS; P.PANTS = PANTS; P.HAIR = HAIR;

  P.init = function () {
    let g = new SG.GB(128);
    g.lay(0, 0, 0).c(0xffffff, 255).box(-0.5, -0.86, -0.5, 0.5, 0, 0.5, 63); g.c(0x1a1a1c, 0).box(-0.56, -1, -0.5, 0.56, -0.86, 0.95, 63);
    P.mLeg = G.mesh('p_leg', g.bake(), { cap: 256 });
    g = new SG.GB(128);
    g.lay(0, 0, 0).c(0xffffff, 255).box(-0.5, -0.82, -0.5, 0.5, 0, 0.5, 63); g.c(SKIN, 0).box(-0.42, -1, -0.42, 0.42, -0.82, 0.42, 63);
    P.mArm = G.mesh('p_arm', g.bake(), { cap: 256 });
    g = new SG.GB(64); g.lay(0, 0, 0).c(0xffffff, 255).box(-0.5, 0, -0.5, 0.5, 1, 0.5, 63);
    P.mBody = G.mesh('p_body', g.bake(), { cap: 256 });
    g = new SG.GB(256);
    g.lay(0, 0, 0).c(SKIN, 0).box(-0.5, 0, -0.5, 0.5, 0.92, 0.5, 63);
    g.c(0xffffff, 255).box(-0.55, 0.7, -0.56, 0.55, 1.06, 0.52, 63); g.box(-0.55, 0.16, -0.56, 0.55, 0.7, -0.18, 63);
    g.c(0x1a1a1c, 0).wall(-0.3, 0.505, -0.12, 0.505, 0.38, 0.52).wall(0.12, 0.505, 0.3, 0.505, 0.38, 0.52);
    P.mHead = G.mesh('p_head', g.bake(), { cap: 128 });
    g = new SG.GB(64); g.lay(0, 0, 0).c(0xc79a62, 0).box(-0.5, 0, -0.5, 0.5, 1, 0.5, 63); g.c(0x8a6a3c, 0).box(-0.08, 0, -0.51, 0.08, 1.005, 0.51, 63);
    P.mBox = G.mesh('p_box', g.bake(), { cap: 32 });
    g = new SG.GB(384);
    g.solid(0xbc864a).box(-.235,0,-.138,.235,.034,.138,63);
    for (const sign of [-1,1]) {
      const side=sign*.138, end=sign*.23;
      g.solid(0xcb985b).box(-.235,.025,side-.009,.235,.17,side+.009,63);
      g.box(end-.009,.025,-.138,end+.009,.17,.138,63);
      g.solid(0xedbe78).box(-.246,.153,side-.014,.246,.184,side+.014,63);
      g.box(end-.014,.153,-.14,end+.014,.184,.14,63);
      for (const x of [-.14,-.045,.045,.14]) g.box(x-.007,.03,side-.012,x+.007,.154,side+.012,63);
      g.solid(0x865937).beam(end,.17,0,sign*.18,.30,0,.026);
      g.beam(sign*.18,.30,0,sign*.10,.34,0,.026);
    }
    g.beam(-.10,.34,0,.10,.34,0,.026);
    g.solid(0xf0e8d4).cyl(-.094,.035,-.018,.063,.185,7,.084,3);
    g.cyl(-.094,.22,-.018,.084,.039,7,.023,3).cyl(-.094,.259,-.018,.023,.026,6,.036,3);
    for (let i=0;i<3;i++) {
      const x=.054+i*.035, z=.052-i*.027;
      g.solid(0xa5ca76).beam(x,.10,z,x+.03,.245,z,.032);
      g.solid(i===1?0x548547:0x6fa852).beam(x+.03,.231,z,x+.064,.30+i*.025,z-.025,.046,.027);
    }
    P.mBasket = G.mesh('p_market_basket',g.bake(),{cap:2});
    g=new SG.GB(256);
    // 윗부분이 드러난 호떡과 접은 종이 봉투.
    for(let i=0;i<14;i++){
      const a=i*2*Math.PI/14,b=(i+1)*2*Math.PI/14;
      const x=.105*Math.cos(a),y=.165+.105*Math.sin(a),u=.105*Math.cos(b),v=.165+.105*Math.sin(b);
      g.solid(i%4?0xd79546:0xc9853d).tri(0,.165,.014,x,y,.014,u,v,.014)
        .tri(0,.165,-.014,u,v,-.014,x,y,-.014);
      g.solid(0xe4b262).quad(x,y,-.014,u,v,-.014,u,v,.014,x,y,.014);
    }
    g.solid(0xf3dba7).cbox(0,0,0,.25,.165,.043);
    g.solid(0xc99459).cbox(-.098,.014,.024,.012,.135,.004);
    P.mHotteok=G.mesh('p_hotteok_sleeve',g.bake(),{cap:8});
    P.loops = [];
    for (const seg of C.segments) {
      if (seg.tunnel || seg.road.bridge || seg.road.t === 'trunk' || seg.len < 17) continue;
      const from = C.nodes[seg.a];
      for (const side of [-1, 1]) {
        const offset = (seg.hw + 1.1) * side;
        // 긴 도로 한가운데서도 보행자가 생성되도록 인도를 짧은 구간으로 나눈다.
        const count = Math.ceil(seg.len / 85), length = seg.len / count;
        for (let i = 0; i < count; i++) {
          const x = from.x + seg.dx * (i * length + 3) - seg.dz * offset;
          const z = from.z + seg.dz * (i * length + 3) + seg.dx * offset;
          const half = (length - 6) / 2, cx = x + seg.dx * half, cz = z + seg.dz * half;
          const y = C.groundY(cx, cz);
          if (C.isWater(cx, cz) || C.pushOut(cx, cz, .45, y + .2, y + 1.6)) continue;
          P.loops.push({x, z, cx, cz, dx: seg.dx, dz: seg.dz, per: half * 4, w: 0.35});
        }
      }
    }
  };

  // ---------- 인형 한 명 그리기 ----------
  // pose: 0 걷기/서기, 1 앉기, 2 손 흔들기, 3 깜짝, 4 상자, 5 장바구니, 6 필름 봉투, 7 인화 봉투, 8 호떡
  const _m = new Float32Array(12), W1 = [1, 1, 1];
  function part(mesh, lx, ly, lz, pitch, roll, sx, sy, sz, c) {
    const i = G.put(mesh), o = mesh.inst; SG.trsMul(o, i, _m, 0, lx, ly, lz, 0, pitch, roll, sx, sy, sz);
    o[i + 12] = c[0]; o[i + 13] = c[1]; o[i + 14] = c[2]; o[i + 15] = 1; o[i + 16] = 0; o[i + 17] = 0; o[i + 18] = 0; o[i + 19] = 0;
  }
  P.figure = function (x, y, z, yaw, ph, amp, pose, cs, cp, ch, h, lean, roll, helm) {
    const s = h || 1, t = SG.app.t;
    SG.trs(_m, 0, x, y, z, yaw, lean || 0, roll || 0, s, s, s);
    const sw = Math.sin(ph) * amp; let la = sw * 0.75, lb = -sw * 0.75, aa = -sw * 0.6, ab = sw * 0.6, hip = 0.86, ls = 0.86, ra = 0.06;
    let bob = Math.abs(Math.cos(ph)) * amp * 0.035;
    if (pose === 1) { la = lb = -1.05; aa = ab = -0.95; ls = 0.62; bob = 0; }
    else if (pose === 2) { ab = -2.75 + Math.sin(t * 9) * 0.28; aa = 0.05; }
    else if (pose === 3) { aa = ab = -2.7 + Math.sin(t * 22) * 0.12; ra = 0.3; }
    else if (pose >= 4 && pose <= 8) { aa = ab = -1.15; }
    const ty = hip - 0.02 + bob;
    part(P.mLeg, 0.095, hip + bob, 0, la, 0, 0.15, ls, 0.16, cp); part(P.mLeg, -0.095, hip + bob, 0, lb, 0, 0.15, ls, 0.16, cp);
    part(P.mBody, 0, ty, 0, 0, 0, 0.38, 0.58, 0.21, cs);
    part(P.mArm, 0.245, ty + 0.56, 0, aa, ra, 0.105, 0.6, 0.11, cs); part(P.mArm, -0.245, ty + 0.56, 0, ab, -ra, 0.105, 0.6, 0.11, cs);
    part(P.mHead, 0, ty + 0.6, 0, 0, 0, 0.215, 0.245, 0.225, ch);
    if (helm) part(P.mBody, 0, ty + 0.76, -0.005, 0, 0, 0.26, 0.13, 0.27, helm);
    if (pose === 4) part(P.mBox, 0, ty + 0.12, 0.36, 0, 0, 0.42, 0.3, 0.32, W1);
    if (pose === 5) part(P.mBasket, 0, ty + .07, .49, 0, 0, 1, 1, 1, W1);
    if (pose === 8) part(P.mHotteok,0,ty+.16,.46,-.20,0,1,1,1,W1);
    if (pose === 6 || pose === 7) {
      part(P.mBody,0,ty+.18,.46,-.34,0,.38,.23,.035,pose===6?filmPaper:printPaper);
      part(P.mBody,.1,ty+.24,.468,-.34,0,.06,.032,.041,filmSeal);
    }
  };
  const filmPaper=col(0xe4ad68), printPaper=col(0xffefd6), filmSeal=col(0x5b6768);

  // ---------- 보행자 ----------
  const _lp = [0, 0, 0, 0];
  function loopPos(L, s, off, o) {
    const half = L.per / 2, progress = s <= half ? s : L.per - s, dir = s <= half ? 1 : -1;
    o[0] = L.x + progress * L.dx - off * L.dz; o[1] = L.z + progress * L.dz + off * L.dx;
    o[2] = L.dx * dir; o[3] = L.dz * dir;
    return o;
  }
  function spawn(force) {
    const cam = G.cam, near = P.near; if (!near.length) return;
    for (let tries = 0; tries < 6; tries++) {
      const L = near[Math.floor(Math.random() * near.length)], s = Math.random() * L.per, off = (Math.random() * 2 - 1) * L.w;
      loopPos(L, s, off, _lp);
      const d = Math.hypot(_lp[0] - P.fx, _lp[1] - P.fz);
      if (d < (force ? 12 : 38) || d > 150) continue;
      if (!force && d < 95 && G.sphereVisible(_lp[0], C.groundY(_lp[0],_lp[1])+1, _lp[1], 1.5)) continue;
      const y = C.groundY(_lp[0], _lp[1]);
      if (C.pushOut(_lp[0], _lp[1], 0.3, y + .2, y + 1.6) || C.isWater(_lp[0], _lp[1])) continue;
      const R = Math.random;
      P.list.push({ L, s, off, dir: R() < 0.5 ? 1 : -1, spd: 1.0 + R() * 0.75, x: _lp[0], z: _lp[1], y: C.groundY(_lp[0], _lp[1]), yaw: 0, ph: R() * 6, ox: 0, oz: 0, vx: 0, vz: 0, st: 0, t: 4 + R() * 30, amp: 1,
        cs: SHIRTS[Math.floor(R() * SHIRTS.length)], cp: PANTS[Math.floor(R() * PANTS.length)], ch: HAIR[Math.floor(R() * HAIR.length)], h: 0.9 + R() * 0.18, fr: Math.floor(R() * 4), first: true });
      return;
    }
  }
  const movers = [];
  P.update = function (dt, last) {
    if (last === false) { P.acc = (P.acc || 0) + dt; return; } dt = Math.min(0.05, dt + (P.acc || 0)); P.acc = 0; const t = SG.app.t, cam = G.cam, pl = SG.player;
    const fx = P.fx = pl && SG.app.state === 'play' && !SG.app.free ? pl.x : cam.x, fz = P.fz = pl && SG.app.state === 'play' && !SG.app.free ? pl.z : cam.z;
    if (t - P.nearT > 1.5 || P.nearT === 0) { P.nearT = t; P.near = P.loops.filter(l => Math.abs(l.cx - fx) < 230 && Math.abs(l.cz - fz) < 230); }
    const tod = E.tod, dens = tod < 5 ? 0.22 : tod < 7 ? 0.5 : tod < 22 ? 1 : 0.5, want = Math.round(P.max * dens);
    for (let k = 0; k < 3 && P.list.length < want; k++) spawn(t < 1.5 || P.force > 0);
    if (P.force > 0) P.force--;
    movers.length = 0;
    for (const v of V.list) if (!v.kin && !v.sleep && Math.abs(v.spd) > 2.6) movers.push(v);
    const L = P.list, fr = SG.app.frame;
    for (let k = L.length - 1; k >= 0; k--) {
      const p = L[k], dx = p.x - fx, dz = p.z - fz, d2 = dx * dx + dz * dz;
      if (d2 > 32400 || (d2 > 12100 && L.length > want)) { L[k] = L[L.length - 1]; L.pop(); continue; }
      p.t -= dt;
      if (p.st === 0) {
        p.s += p.dir * p.spd * dt; if (p.s < 0) p.s += p.L.per; else if (p.s >= p.L.per) p.s -= p.L.per;
        p.ph += p.spd * dt * 4.3; p.amp = damp(p.amp, 1, 6, dt);
        if (p.t < 0) { p.st = 2; p.t = 2.5 + Math.random() * 6; }
      } else if (p.st === 2) { p.amp = damp(p.amp, 0, 8, dt); if (p.t < 0) { p.st = 0; p.t = 8 + Math.random() * 40; if (Math.random() < 0.25) p.dir = -p.dir; } }
      else { p.amp = damp(p.amp, 0.3, 6, dt); p.ph += dt * 14; if (p.t < 0) { p.st = 0; p.t = 6 + Math.random() * 20; } }
      p.ox += p.vx * dt; p.oz += p.vz * dt; const dk = Math.exp(-4.5 * dt); p.vx *= dk; p.vz *= dk;
      if (p.st !== 1) { const rk = Math.exp(-0.9 * dt); p.ox *= rk; p.oz *= rk; }
      loopPos(p.L, p.s, p.off, _lp);
      let x = _lp[0] + p.ox, z = _lp[1] + p.oz; const tyaw = Math.atan2(_lp[2] * p.dir, _lp[3] * p.dir);
      // 달려오는 차 피하기
      if (d2 < 10000) {
        for (let m = 0; m < movers.length; m++) {
          const v = movers[m], rx = x - v.x, rz = z - v.z; if (rx * rx + rz * rz > 225 || Math.abs(v.y - p.y) > 2) continue;
          const sp = Math.hypot(v.vx, v.vz) || 1, ux = v.vx / sp, uz = v.vz / sp, al = rx * ux + rz * uz, la = -rx * uz + rz * ux;
          const hw = v.spec.wid * 0.5 + 0.75;
          if (al > -v.spec.len * 0.5 - 0.3 && al < v.spec.len * 0.5 + 1.2 + sp * 0.55 && Math.abs(la) < hw) {
            const sg = la >= 0 ? 1 : -1, push = (hw - Math.abs(la)) + 0.2;
            p.vx += -uz * sg * (3.2 + push * 4); p.vz += ux * sg * (3.2 + push * 4);
            if (p.st !== 1) {
              p.st = 1; p.t = 1.1;
              if (v === V.playerV) { if (SG.police && (!C.roadAt(v.x, v.z) || (al < v.spec.len * 0.5 + 2.2 && Math.abs(la) < v.spec.wid * 0.5 + 0.35))) SG.police.report('scare', 1); /* 인도로 올라왔거나 정말 칠 뻔했을 때만 신고 (모퉁이를 도는 것만으로는 신고하지 않음) */ if (SG.hud && SG.hud.bubble && Math.random() < 0.8) SG.hud.bubble(x, p.y + 1.95, z, D.pedScare[Math.floor(Math.random() * D.pedScare.length)], 1.6); if (SG.audio && SG.audio.sfx) SG.audio.sfx('yelp', x, z); }
            }
          }
        }
        if (((fr + p.fr) & 3) === 0 && d2 < 4900) {
          if (C.pushOut(x, z, 0.3, p.y + 0.25, p.y + 1.6)) { p.ox += C.push[0]; p.oz += C.push[1]; x += C.push[0]; z += C.push[1]; }
          p.y = C.groundY(x, z, p.y + 0.6);
        }
        if (pl && !pl.veh) { const qx = x - pl.x, qz = z - pl.z, q2 = qx * qx + qz * qz; if (q2 < 0.36 && q2 > 0.0001) { const q = Math.sqrt(q2), k2 = (0.6 - q) / q; p.ox += qx * k2; p.oz += qz * k2; x += qx * k2; z += qz * k2; } }
      } else if (p.first) p.y = C.groundY(x, z, p.y + 0.6);
      p.first = false; p.x = x; p.z = z;
      p.yaw += wrapPi((p.st === 1 ? Math.atan2(p.vx, p.vz) : tyaw) - p.yaw) * Math.min(1, dt * 7);
    }
    // 배우 (택시 손님 등)
    for (const a of P.actors) {
      if (a.tx !== undefined) {
        const ex = a.tx - a.x, ez = a.tz - a.z, d = Math.hypot(ex, ez);
        if (d < 0.25) { a.tx = undefined; a.amp = 0; if (a.cb) { const cb = a.cb; a.cb = null; cb(a); } }
        else { const st = Math.min(d, a.spd * dt); a.x += ex / d * st; a.z += ez / d * st; a.yaw = Math.atan2(ex, ez); a.ph += st * 4.3; a.amp = 1; a.y = C.groundY(a.x, a.z, a.y + 0.6); }
      }
    }
  };
  P.addActor = function (o) {
    const R = Math.random, a = Object.assign({ x: 0, z: 0, yaw: 0, pose: 0, ph: 0, amp: 0, spd: 2.4, h: 0.92 + R() * 0.14, cs: SHIRTS[Math.floor(R() * SHIRTS.length)], cp: PANTS[Math.floor(R() * PANTS.length)], ch: HAIR[Math.floor(R() * HAIR.length)], hide: false }, o);
    if (a.y === undefined) a.y = C.groundY(a.x, a.z); P.actors.push(a); return a;
  };
  P.removeActor = function (a) { const i = P.actors.indexOf(a); if (i >= 0) P.actors.splice(i, 1); };
  P.walkTo = function (a, x, z, cb, spd) { a.tx = x; a.tz = z; a.cb = cb || null; if (spd) a.spd = spd; };
  P.clear = function () { P.list.length = 0; P.force = 30; };

  P.draw = function () {
    const cam = G.cam, L = P.list;
    for (let k = 0; k < L.length; k++) {
      const p = L[k], dx = p.x - cam.x, dz = p.z - cam.z; if (dx * dx + dz * dz > 25600 || !G.sphereVisible(p.x, p.y + 0.9, p.z, 1.4)) continue;
      P.figure(p.x, p.y, p.z, p.yaw, p.ph, p.amp, p.st === 1 ? 3 : 0, p.cs, p.cp, p.ch, p.h);
    }
    for (const a of P.actors) if (!a.hide && G.sphereVisible(a.x, a.y + 0.9, a.z, 1.5)) P.figure(a.x, a.y, a.z, a.yaw, a.ph, a.amp, a.pose, a.cs, a.cp, a.ch, a.h);
    // 이륜차 운전자
    for (const v of V.list) {
      if (!v.spec.bike || !(v.rider || v.ctrl === 'ai' || v.ctrl === 'player')) continue;
      const dx = v.x - cam.x, dz = v.z - cam.z; if (dx * dx + dz * dz > 32400 || !G.sphereVisible(v.x, v.y + 1, v.z, 1.6)) continue;
      const me = v.ctrl === 'player' && SG.player, id = v.id;
      const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
      P.figure(v.x - fx * 0.3, v.y - 0.1 + 0.02, v.z - fz * 0.3, v.yaw, 0, 0, 1, me ? SG.player.cs : SHIRTS[id % SHIRTS.length], me ? SG.player.cp : PANTS[id % PANTS.length], me ? SG.player.ch : HAIR[id % HAIR.length], 0.96, v.pitch, v.roll, HELM[id % HELM.length]);
    }
  };
})();
