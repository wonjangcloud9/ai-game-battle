/* 빨리빨리 서울 — police: 교통 위반 감지(신호·과속·단속 카메라·접촉 사고), 수배 단계, 순찰차 추격, 단속(범칙금). 총도 폭력도 없다 */
(function () {
  'use strict';
  const SG = window.SG, G = SG.gfx, C = SG.city, D = SG.data, E = SG.env, V = SG.veh, T = SG.tex;
  const clamp = SG.clamp, wrapPi = SG.wrapPi, hyp = Math.hypot;
  const Po = SG.police = { level: 0, heat: 0, cars: [], units: [], seen: false, evade: 0, evadeK: 0, busting: false, off: false, quiet: 99, lastX: 0, lastZ: 0, heli: null, stats: { busted: 0, escaped: 0 } };
  let Pl = null, H = null, TR = null, P = null;
  const TH = [10, 30, 55, 85, 120];
  const FINE = [0, 20000, 50000, 100000, 180000, 300000];
  const MSG = { red: '신호 위반!', speed: '과속!', cam: '찰칵! 과속 단속 카메라', crash: '접촉 사고!', cop: '순찰차를 들이받았습니다!', scare: '보행자 위협 운전!' };
  const sfx = (n, x, z, k) => { if (SG.audio && SG.audio.sfx) SG.audio.sfx(n, x, z, k); };
  const won = v => '₩' + Math.round(v).toLocaleString('ko-KR');
  const msgT = {};

  Po.init = function () {
    Pl = SG.player; H = SG.hud; TR = SG.traffic; P = SG.people;
    V.onHit.push(onHit);
    // 헬리콥터 (수배 4단계부터 하늘에서 비춘다)
    let g = new SG.GB(256);
    g.lay(0, 0, 60).c(0xf4f5f7, 0).box(-0.9, -0.2, -1.6, 0.9, 1.3, 1.9, 63); g.c(0x1d4fb4, 0).box(-0.92, 0.25, -1.62, 0.92, 0.6, 1.92, 60);
    g.c(0x1a232d, 0).box(-0.8, 0.5, 1.9, 0.8, 1.2, 2.5, 63); g.c(0xf4f5f7, 0).box(-0.22, 0.4, -5.2, 0.22, 0.9, -1.6, 63); g.c(0x1d4fb4, 0).box(-0.08, 0.6, -5.6, 0.08, 2.0, -4.6, 63);
    g.c(0x33373c, 0).box(-1.2, -0.75, -1.4, -1.0, -0.6, 1.6, 63).box(1.0, -0.75, -1.4, 1.2, -0.6, 1.6, 63).box(-0.1, 1.3, -0.1, 0.1, 1.7, 0.1, 63);
    Po.mHeli = G.mesh('p_heli', g.bake(), { cap: 2 });
    g = new SG.GB(32); g.lay(0, 0, 0).c(0x2a2d33, 0).box(-5.2, 0, -0.16, 5.2, 0.06, 0.16, 63).box(-0.16, 0, -5.2, 0.16, 0.06, 5.2, 63);
    Po.mRotor = G.mesh('p_rotor', g.bake(), { cap: 2 });
  };
  Po.suspend = function (b) { Po.off = !!b; if (b) clear(false); };
  Po.clear = () => clear(false);
  function clear(escaped) {
    if (escaped && Po.level > 0) { Po.stats.escaped++; if (H) H.banner('따돌렸다!', '경찰이 추격을 포기했습니다', 2.8, '#3fe0b5'); sfx('escape'); }
    Po.level = 0; Po.heat = 0; Po.seen = false; Po.evade = 0; Po.evadeK = 0; bustT = 0; Po.heatShown = 0; Po.knowT = 0; Po.dispatch = false;
    for (const u of Po.units) { u.st = 'leave'; u.t = 0; u.v.siren = false; }
  }

  // ---------- 위반 신고 ----------
  Po.report = function (kind, amount, x, z) {
    if (Po.off || Po.busting || !Pl || !Pl.veh || SG.app.state !== 'play') return;
    const t = SG.app.t; let amt = amount || 0;
    if (kind === 'scare') { if (Math.abs(Pl.veh.spd) < 4 || t - (msgT.sc || -9) < 0.8) return; msgT.sc = t; amt = 3.5; }
    // 근처에 순찰차가 있으면 가중
    let wit = null;
    for (const o of V.list) { if (o.type !== 'police' || o.ctrl === 'parked' || Math.abs(o.x - Pl.x) > 75 || Math.abs(o.z - Pl.z) > 75) continue; wit = o; break; }
    if (wit) amt *= 1.6;
    Po.heat = Math.min(TH[4] + 20, Po.heat + amt); Po.quiet = 0;
    if (MSG[kind] && t - (msgT[kind] || -99) > (kind === 'speed' ? 10 : 2.5)) { msgT[kind] = t; if (H) H.toast(MSG[kind] + (kind === 'speed' || kind === 'cam' ? ' (제한 ' + (H.limit || 50) + 'km/h)' : ''), 'bad'); if (kind !== 'cam') sfx('alert'); }
    let lv = 0; while (lv < 5 && Po.heat >= TH[lv]) lv++;
    if (lv > Po.level) {
      const first = Po.level === 0; Po.level = lv; Po.evade = 0; Po.seen = true; Po.lastX = Pl.x; Po.lastZ = Pl.z; spawnT = first ? 0.6 : 0; Po.knowT = t + (first ? 9 : 5);   // 신고 직후 잠깐은 위치가 무전으로 전달된다 (순찰차가 실제로 쫓아오게)
      if (H) H.banner('수배 ' + lv + '단계', first ? '경찰이 출동했습니다! 시야에서 벗어나 따돌리세요' : '경찰이 더 몰려옵니다', 2.6, '#ff6b7a'); sfx('wanted');
      if (wit && wit.ai && TR) join(wit);
    }
  };
  function onHit(a, b, imp) {
    const pv = Pl && Pl.veh; if (!pv || !b || (a !== pv && b !== pv) || imp < 3) return;
    const o = a === pv ? b : a, t = SG.app.t; if (t - (msgT.hit || -9) < 1.2) return; msgT.hit = t;
    if (o.type === 'police' && o.ctrl !== 'parked') { if (Po.level > 0 && Math.abs(pv.spd) < 6) return; Po.report('cop', 14); }
    else if (o.ctrl !== 'parked' && Math.abs(pv.spd) + 1 >= Math.abs(o.spd)) Po.report('crash', clamp(imp * 0.9, 3, 11));
    else if (o.ctrl === 'parked' && imp > 5) Po.report('crash', 3);
  }

  // ---------- 순찰차 ----------
  let spawnT = 0, seenT = 0, bustT = 0, holdT = 0;
  function join(v) {   // 순찰 중이던 차가 추격에 합류
    if (Po.units.some(u => u.v === v)) return;
    TR.release(v); v.ctrl = 'police'; v.siren = true; v.keep = true; v.sleep = false;
    Po.units.push({ v, st: 'chase', wp: [], rpT: 0, stuck: 0, rev: 0, los: false, losT: 0, shift: 0, shT: 0, t: 0, nrev: 0 });
  }
  function spawnUnit() {
    if (TR) for (const o of TR.cars) if (o.type === 'police' && o.kin && hyp(o.x - Pl.x, o.z - Pl.z) < 170) { join(o); return true; }
    const playerRoad = C.nearestRoadPoint(Pl.x, Pl.z);
    for (let tries = 0; tries < 8; tries++) {
      const yaw = playerRoad?.seg.oneWay ? Math.atan2(playerRoad.dx,playerRoad.dz) : Pl.veh ? Pl.veh.yaw : Pl.yaw;
      const a = tries < 2 ? yaw + Math.PI + (Math.random() - .5) * .5 : Math.random()*6.283;
      const d = 90 + Math.random()*65;
      const rp = C.nearestRoadPoint(Pl.x + Math.sin(a)*d, Pl.z + Math.cos(a)*d, seg => !playerRoad || seg.component === playerRoad.seg.component);
      if (!rp) continue;
      const sign = rp.seg.oneWay || (Pl.x-rp.x)*rp.dx + (Pl.z-rp.z)*rp.dz >= 0 ? 1 : -1;
      const ddx = rp.dx * sign, ddz = rp.dz * sign, off = Math.max(.9,rp.hw*.48);
      const x = rp.x - ddz * off, z = rp.z + ddx * off;
      if (hyp(x-Pl.x,z-Pl.z)<65 || C.pushOut(x,z,1,rp.y+.2,rp.y+1.6)) continue;
      if (V.list.some(o => hyp(o.x-x,o.z-z)<9)) continue;
      const v = V.spawn('police', x, z, Math.atan2(ddx,ddz), {ctrl:'police',y:rp.y});
      if (!v) return false;
      v.vx = ddx * 12; v.vz = ddz * 12; v.spd = 12; v.siren = true; v.keep = true;
      Po.units.push({ v, st: 'chase', wp: [], rpT: 0, stuck: 0, rev: 0, los: false, losT: 0, shift: 0, shT: 0, t: 0, nrev: 0 });
      return true;
    }
    return false;
  }
  function plan(u,tx,tz) {
    const v = u.v, pts = C.routePoints(v.x,v.z,tx,tz,v.y, u.st==='chase' && Po.seen ? Pl.y : undefined, true);
    u.wp = [];
    if (!pts.length) {
      const road = C.roadAt(v.x,v.z,v.y);
      if (road?.seg.oneWay) {
        const exit = C.nodes[road.b], lane = road.hw*.45;
        u.wp.push({x:exit.x-road.dz*lane, z:exit.z+road.dx*lane, plain:true});
        return;
      }
    }
    for (let i=1;i<pts.length;i++) {
      const a=pts[i-1], b=pts[i], len=hyp(b[0]-a[0],b[1]-a[1]);
      if(len<1) continue;
      const dx=(b[0]-a[0])/len, dz=(b[1]-a[1])/len;
      const rd=C.roadAt((a[0]+b[0])*.5,(a[1]+b[1])*.5), off=rd?Math.min(3.3,rd.hw*.45):1.25;
      const x=b[0]-dz*off,z=b[1]+dx*off;
      if(hyp(x-v.x,z-v.z)>5)u.wp.push({x,z,plain:true});
    }
    u.wp.push({x:tx,z:tz,plain:true});
  }
  function directBridgePath(v, tx, ty, tz) {
    const from = C.roadAt(v.x,v.z,v.y), to = C.roadAt(tx,tz,ty);
    if (!from?.seg.oneWay && !to?.seg.oneWay) return true;
    if (!from || !to) return false;
    const dx=tx-v.x, dz=tz-v.z;
    for (const road of [from,to]) {
      if (road.seg.oneWay && dx*road.dx+dz*road.dz < -1) return false;
    }
    // 평행한 반대편 상판이나 상판 사이 수면으로 가로지르지 않는다.
    if (from.seg.oneWay && to.seg.oneWay && from.dx*to.dx+from.dz*to.dz < .7) return false;
    return Math.abs(dx*from.dz-dz*from.dx) < from.hw*1.7 && !!C.roadAt((tx+v.x)*.5,(tz+v.z)*.5,(ty+v.y)*.5);
  }
  function updUnit(u, dt, tx, ty, tz, tvx, tvz, tsp, pv) {
    const v = u.v, In = v.in, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), dist = hyp(tx - v.x, tz - v.z), sp = Math.abs(v.spd), chase = u.st === 'chase';
    u.losT -= dt;
    if (u.losT <= 0) { u.losT = 0.28 + Math.random() * 0.12; u.los = chase && dist < 130 && Math.abs(ty - v.y) < 9 && C.rayHit(v.x, v.y + 1.3, v.z, tx, ty + 1.3, tz) >= 1; }
    if (u.rev > 0) { u.rev -= dt; In.thr = -0.85; In.brk = 0; In.hand = false; In.steer = u.revS; return; }
    let gx, gz, vt;
    if (chase && Po.seen && u.los && dist < 95 && directBridgePath(v,tx,ty,tz)) {
      const lead = clamp(dist / 45, 0, 1); gx = tx + tvx * lead; gz = tz + tvz * lead; u.wp.length = 0; u.rpT = 0;
      vt = dist > 28 ? v.spec.maxSpd : dist > 8 ? tsp + (dist - 8) * 0.55 : Math.max(0, tsp - (8 - dist) * 1.5);
    } else {
      u.rpT -= dt;
      if (chase && Po.seen) u.sx = undefined;
      else if (chase && (u.sx === undefined ? hyp(Po.lastX - v.x, Po.lastZ - v.z) < 16 : hyp(u.sx - v.x, u.sz - v.z) < 16)) { const rp = C.nearestRoadPoint(Po.lastX + (Math.random() - 0.5) * 300, Po.lastZ + (Math.random() - 0.5) * 300); if (rp) { u.sx = rp.x; u.sz = rp.z; u.rpT = 0; } }
      const ax = chase ? (Po.seen ? tx : u.sx !== undefined ? u.sx : Po.lastX) : u.gx, az = chase ? (Po.seen ? tz : u.sx !== undefined ? u.sz : Po.lastZ) : u.gz;
      if (u.rpT <= 0 || !u.wp.length) { u.rpT = 1.5 + Math.random() * 0.4; plan(u, ax, az); }
      while (u.wp.length > 1 && hyp(u.wp[0].x-v.x,u.wp[0].z-v.z)<8) u.wp.shift();
      const w=u.wp[0];gx=w.x;gz=w.z;
      const dw=hyp(gx-v.x,gz-v.z);
      vt=chase?Math.min(v.spec.maxSpd,25+dist*.13):13;
      if(u.wp.length===1)vt=Math.min(vt,5+dw*.5);
      else if(dw<26){const q=u.wp[1],angle=Math.abs(wrapPi(Math.atan2(q.x-w.x,q.z-w.z)-Math.atan2(gx-v.x,gz-v.z)));if(angle>.45)vt=Math.min(vt,7+dw*.45);}
    }
    // 앞을 막은 차: 옆 차로로 비키거나 속도를 맞춘다 (들이받지 않는다)
    u.shT -= dt;
    for (const o of V.list) {
      if (o === v || Math.abs(o.x - v.x) > 34 || Math.abs(o.z - v.z) > 34 || Math.abs(o.y - v.y) > 3) continue;
      const rx = o.x - v.x, rz = o.z - v.z, al = rx * fx + rz * fz, la = -rx * fz + rz * fx;
      if (al < 1.5 || al > 8 + sp * 0.85 || Math.abs(la) > 1.9 + (o.spec.wid - 1.8) * 0.5) continue;
      const os = Math.max(0, o.spd * Math.cos(wrapPi(o.yaw - v.yaw)));
      if (o === pv) { vt = Math.min(vt, os + Math.max(0, al - 6) * 0.9); continue; }
      if (os > sp - 1) continue;
      vt = Math.min(vt, os + Math.max(0, al - 6.5) * 0.9);
    }
    // 끼임
    if (sp < 1.0 && vt > 3) {
      u.stuck += dt;
      if (u.stuck > 1.7) { u.stuck = 0; u.rev = 1.25; u.revS = clamp(-wrapPi(Math.atan2(gx - v.x, gz - v.z) - v.yaw) * 2, -1, 1) || (Math.random() < 0.5 ? 1 : -1); u.nrev++; u.rpT = 0; }
    } else { u.stuck = Math.max(0, u.stuck - dt); if (sp > 9) u.nrev = 0; }
    V.driveTo(v, gx, gz, vt);
    if (v.horn > 0) v.horn -= dt;
  }
  function removeUnit(k) { const u = Po.units[k]; Po.units.splice(k, 1); if (!u.v.dead) V.remove(u.v); }

  // ---------- 단속 ----------
  function bust(u) {
    Po.busting = true; holdT = 3.8; Po.stats.busted++;
    const lv = Po.level, fine = Math.min(FINE[lv], Math.floor((SG.missions ? SG.missions.money : 0) * 0.6 / 100) * 100);   // 가진 돈의 60%까지만: 빈털터리로 만들지는 않는다
    if (H) H.banner('단속되었습니다', '수배 ' + lv + '단계 · 범칙금 ' + won(fine) + ' · 안전 운전하세요', 3.6, '#8fb7ff');
    if (SG.missions && fine > 0) SG.missions.pay(-fine, '범칙금');
    sfx('bust');
    // 경찰관이 걸어와서 한마디
    if (P && u) {
      const v = u.v, a = P.addActor({ x: v.x + Math.cos(v.yaw) * (v.spec.wid / 2 + 0.6), z: v.z - Math.sin(v.yaw) * (v.spec.wid / 2 + 0.6), y: v.y, cs: P.col(0x2a4a9a), cp: P.col(0x1b2238), ch: P.col(0x17140f), pose: 0, spd: 2.6 });
      const dx = Pl.x - a.x, dz = Pl.z - a.z, d = hyp(dx, dz) || 1, stop = Pl.veh ? Pl.veh.spec.wid / 2 + 1.0 : 1.1;
      P.walkTo(a, Pl.x - dx / d * stop, Pl.z - dz / d * stop, () => { a.yaw = Math.atan2(Pl.x - a.x, Pl.z - a.z); if (H) H.bubble(a.x, a.y + 2.0, a.z, lv >= 3 ? '운전을 왜 그렇게 하세요!' : '면허증 좀 보여 주시죠.', 2.4); });
      Po.officer = a;
    }
    clear(false);
  }

  // ---------- 매 프레임 ----------
  let crossing = null, previousCar = null, previousX = 0, previousZ = 0, speedT = 0;
  function checkSignal(v, road, time) {
    if (previousCar !== v) crossing = null;
    if (crossing) {
      const {s,dx,dz,stop} = crossing, rx=v.x-s.x, rz=v.z-s.z;
      const along=rx*dx+rz*dz, right=-rx*dz+rz*dx;
      if (Math.hypot(rx,rz)<stop-2) crossing.entered=true;
      if (crossing.entered && Math.hypot(rx,rz)>stop+1) {
        if (crossing.red && along>-stop*.65 && right<Math.max(3,Math.abs(along)*.8)) Po.report('red',10);
        crossing=null;
      } else if (along < -stop-3) crossing=null;
    }
    if (road && !crossing && previousCar===v) {
      const vx=v.x-previousX,vz=v.z-previousZ,move=hyp(vx,vz);
      if (move>.0001 && move<12) for (const s of C.signals) {
        const rx=s.x-v.x,rz=s.z-v.z;
        if (Math.abs(rx)>34 || Math.abs(rz)>34 || Math.abs(C.groundY(s.x,s.z)-v.y)>5) continue;
        for (const a of s.approaches) {
          const forward=vx*a.dx+vz*a.dz, dist=rx*a.dx+rz*a.dz;
          if(forward<move*.8 || Math.abs(rx*a.dz-rz*a.dx)>a.hw+1)continue;
          const stop=a.hw+6+v.spec.len*.5;
          if(dist<=stop && dist+forward>stop) {
            crossing={s,dx:a.dx,dz:a.dz,stop,red:C.signalState(s.id,a.dx,a.dz,time)===0,entered:false};break;
          }
        }
        if(crossing)break;
      }
    }
    previousCar=v;previousX=v.x;previousZ=v.z;
  }
  Po.update = function (dt, last) {
    if (!last) { Po.acc = (Po.acc || 0) + dt; return; } dt += Po.acc || 0; Po.acc = 0;
    const A = SG.app, t = A.t, pv = Pl.veh;
    if (Po.busting) { holdT -= dt; if (holdT <= 0) { Po.busting = false; if (Po.officer) { P.removeActor(Po.officer); Po.officer = null; } } }
    // --- 위반 감지 (운전 중에만) ---
    if (pv && !Po.off && !Po.busting && !Pl.tp) {
      const sp = Math.abs(pv.spd), kmh = sp * 3.6, rd = C.roadAt(pv.x, pv.z, pv.y), tun = C.inTunnel(pv.x, pv.z, pv.y);
      // 앞 범퍼가 정지선을 넘을 때의 신호를 기억하고 출구에서 우회전·좌회전을 판별한다.
      checkSignal(pv, rd, t);
      // 과속
      const limit = rd ? rd.limit : 0;
      if (limit && kmh > limit + 12) { speedT += dt; if (speedT > 2.5) Po.report('speed', (0.9 + (kmh - limit - 12) / 28) * dt * (Po.level > 0 ? 0.6 : 1)); } else speedT = Math.max(0, speedT - dt * 2);
      // 단속 카메라
      if (!tun && kmh > 40) for (const c of C.pois.cameras) {
        if (c.cool > t || Math.abs(c.x - pv.x) > 30 || Math.abs(c.z - pv.z) > 30) continue;
        const rx = pv.x - c.x, rz = pv.z - c.z, al = rx * c.dx + rz * c.dz, la = rx * c.rx + rz * c.rz;
        if (Math.abs(al) < 4 + sp * dt && la > c.t0 - 1.5 && la < c.t1 + 1.5 && pv.vx * c.dx + pv.vz * c.dz > 0 && kmh > c.limit + 12) { c.cool = t + 9; G.env.flash = 0.85; sfx('shutter'); Po.report('cam', 12); }
      }
    } else { crossing = null; previousCar = null; speedT = 0; }
    Po.quiet += dt;
    if (Po.level === 0) { if (Po.quiet > 6 && Po.heat > 0) Po.heat = Math.max(0, Po.heat - dt * 1.6); }
    // --- 추격 ---
    const px = Pl.x, py = Pl.y, pz = Pl.z, tvx = pv ? pv.vx : Pl.dx * Pl.spd, tvz = pv ? pv.vz : Pl.dz * Pl.spd, tsp = pv ? Math.abs(pv.spd) : Pl.spd;
    if (Po.level > 0 && !Po.busting) {
      // 필요한 만큼 출동
      let n = 0; for (const u of Po.units) if (u.st === 'chase') n++;
      spawnT -= dt; if (n < Po.level && spawnT <= 0) { spawnT = spawnUnit() ? 2.2 : 0.6; }
      // 들켰나?
      seenT -= dt;
      if (seenT <= 0) {
        seenT = 0.25; let s = false;
        for (const u of Po.units) { if (u.st !== 'chase') continue; const d = hyp(u.v.x - px, u.v.z - pz); if (d < (pv ? 20 : 12) || (u.los && d < (pv ? 120 : 60))) { s = true; break; } }
        const hl = Po.heli; if (!s && pv && hl && hl.on && hyp(hl.x - px, hl.z - pz) < 90 && !C.inTunnel(px, pz, py) && !C.underDeck(px, pz, py + 1)) s = true;
        Po.dispatch = !s && t < (Po.knowT || 0);
        Po.seen = s || Po.dispatch;
      }
      if (Po.seen) { Po.evade = 0; Po.lastX = px; Po.lastZ = pz; }
      else { Po.evade += dt; const need = 9 + 3.5 * Po.level; Po.evadeK = clamp(Po.evade / need, 0, 1); if (Po.evade >= need) clear(true); }
      // 단속: 멈춰 선 채로 순찰차가 바로 옆에 있으면
      let close = null; for (const u of Po.units) if (u.st === 'chase' && hyp(u.v.x - px, u.v.z - pz) < (pv ? 9.5 : 6.5) && Math.abs(u.v.y - py) < 3) { close = u; break; }
      if (close && tsp < (pv ? 2.2 : 4.6) && Po.level > 0) { bustT += dt; if (bustT > 1.5) bust(close); } else bustT = Math.max(0, bustT - dt * 0.7);
      Po.bustK = clamp(bustT / 1.5, 0, 1);
    }
    for (let k = Po.units.length - 1; k >= 0; k--) {
      const u = Po.units[k], v = u.v, d = hyp(v.x - px, v.z - pz);
      if (v.dead) { Po.units.splice(k, 1); continue; }
      if (v.sunk) { if (t - v.sunkT > 2.5) removeUnit(k); continue; }
      if (u.st === 'leave') {
        u.t += dt; v.siren = false;
        if (!u.gx || hyp(u.gx - v.x, u.gz - v.z) < 30) { const a = Math.atan2(v.x - px, v.z - pz) + (Math.random() - 0.5), rp = C.nearestRoadPoint(v.x + Math.sin(a) * 260, v.z + Math.cos(a) * 260); u.gx = rp ? rp.x : v.x; u.gz = rp ? rp.z : v.z; u.rpT = 0; }
        if (Po.busting && d < 14) { v.in.thr = 0; v.in.brk = 1; v.in.steer = 0; continue; }
        if (u.t > 45 || (u.t > 5 && d > 110 && !G.sphereVisible(v.x, 1, v.z, 5)) || d > 360) { removeUnit(k); continue; }
      } else {
        v.siren = true;
        if (d > 430 || (u.nrev >= 4 && d > 70 && !G.sphereVisible(v.x, 1, v.z, 5))) { removeUnit(k); spawnT = Math.min(spawnT, 0.5); continue; }
        if (Po.busting) { v.in.thr = 0; v.in.brk = 1; continue; }
      }
      updUnit(u, dt, px, py, pz, tvx, tvz, tsp, pv);
    }
    Po.cars.length = 0; for (const u of Po.units) if (u.st === 'chase') Po.cars.push(u.v);
    // 헬리콥터
    const wantH = Po.level >= 4 && !Po.busting;
    let hl = Po.heli;
    if (wantH && !hl) hl = Po.heli = { x: px + 260, y: py + 150, z: pz - 260, yaw: 0, on: true, sx: px, sz: pz };
    if (hl) {
      hl.on = wantH;
      const gx = wantH ? Po.lastX + Math.sin(t * 0.35) * 26 : hl.x + Math.sin(hl.yaw) * 400, gz = wantH ? Po.lastZ + Math.cos(t * 0.35) * 26 : hl.z + Math.cos(hl.yaw) * 400, gy = (wantH ? C.groundY(Po.lastX, Po.lastZ) + 62 : hl.y + 30);
      const k = 1 - Math.exp(-dt * (wantH ? 0.9 : 0.25)), ox = hl.x, oz = hl.z;
      hl.x += (gx - hl.x) * k; hl.z += (gz - hl.z) * k; hl.y += (gy - hl.y) * (1 - Math.exp(-dt * 0.8));
      if (hyp(hl.x - ox, hl.z - oz) > 0.01) hl.yaw += wrapPi(Math.atan2(hl.x - ox, hl.z - oz) - hl.yaw) * Math.min(1, dt * 2);
      hl.sx += (Po.lastX - hl.sx) * (1 - Math.exp(-dt * 2.2)); hl.sz += (Po.lastZ - hl.sz) * (1 - Math.exp(-dt * 2.2));
      if (!wantH && hyp(hl.x - px, hl.z - pz) > 420) Po.heli = null;
    }
  };
  Po.draw = function () {
    const hl = Po.heli; if (!hl || SG.app.state !== 'play') return;
    const t = SG.app.t;
    G.draw(Po.mHeli, hl.x, hl.y, hl.z, hl.yaw, 0.12, 0, 1.25, 1.25, 1.25, 1, 1, 1, 1); G.draw(Po.mRotor, hl.x, hl.y + 2.2, hl.z, t * 21, 0, 0, 1.25, 1, 1.25, 1, 1, 1, 1);
    G.glow(hl.x, hl.y - 1, hl.z, 5, 255, 60, 60, 1); G.glow(hl.x + Math.sin(hl.yaw) * 3, hl.y - 0.6, hl.z + Math.cos(hl.yaw) * 3, 9, 235, 245, 255, 2);
    if (hl.on) {
      const y = C.groundY(hl.sx, hl.sz, Pl.y + 2) + 0.12, r = 15, L = T.L.glow;
      G.quad(0, hl.sx - r, y, hl.sz + r, hl.sx + r, y, hl.sz + r, hl.sx + r, y, hl.sz - r, hl.sx - r, y, hl.sz - r, L, 215, 232, 255, E.night > 0.4 ? 210 : 70);
    }
  };
})();
