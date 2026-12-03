/* 빨리빨리 서울 — player: 걷기·달리기·점프, 차량 승하차와 운전 입력, 카메라 */
(function () {
  'use strict';
  const SG = window.SG, G = SG.gfx, C = SG.city, E = SG.env, V = SG.veh, W = SG.world;
  let I = null;   // SG.input은 main.js에서 만들어지므로 init 때 잡는다
  const clamp = SG.clamp, damp = SG.damp, wrapPi = SG.wrapPi;
  const Pl = SG.player = {
    name: '한결', x: 0, y: 0.18, z: 0, yaw: 0, vy: 0, spd: 0, dx: 0, dz: 1, veh: null, ground: true, ph: 0, amp: 0, frozen: false, carry: false, boost: 0,
    camYaw: 0, camPitch: 0.3, camDist: 5.4, camMode: 0, idle: 9, dcur: 5, shake: 0, near: null, safe: null, safeT: 0, fade: 0, fadeTo: 0, tp: null, resetT: 0, kmh: 0, fov: 60
  };
  const _c = [0, 0, 0];

  Pl.init = function () {
    I = SG.input;
    const col = SG.people.col; Pl.cs = col(0xd9a21c); Pl.cp = col(0x27324c); Pl.ch = col(0x1a1512);
    const s = W.starter || { x: 4, z: -330 };
    Pl.place(s.x, s.z, s.yaw ?? Math.PI);
  };
  Pl.place = function (x, z, yaw, y) {
    Pl.x = x; Pl.z = z; Pl.y = y !== undefined ? y : C.groundY(x, z); Pl.vy = 0; Pl.ground = true; Pl.spd = 0;
    if (yaw !== undefined) { Pl.yaw = yaw; Pl.camYaw = yaw; } Pl.safe = { x, z, yaw: Pl.yaw };
  };
  // 화면을 어둡게 했다가 옮기기
  Pl.teleport = function (x, z, yaw, cb, keepVeh, y) { if (Pl.tp) return; Pl.tp = { x, z, yaw, y, cb, t: 0, done: false, keepVeh }; Pl.fadeTo = 1; };
  const canEnter = v => v.ctrl === 'parked' && v.type !== 'police' && !v.sunk && !v.locked && (!v.sale || v.owned);
  function vehDist(v, x, z) { let b = 1e9; for (let k = 0; k < v.spec.nC; k++) { V.circ(v, k, _c); const d = Math.hypot(_c[0] - x, _c[1] - z) - v.spec.rad; if (d < b) b = d; } return b; }
  Pl.enter = function (v) {
    if (!v || Pl.veh) return;
    if(v.shuttle)Pl.camMode=0;
    Pl.veh = v; V.playerV = v; v.ctrl = 'player'; v.sleep = false; v.kin = false; v.used = true; v.rest = 0; Pl.idle = 9; Pl.carry = false;
    if (SG.hud && SG.hud.vehName) SG.hud.vehName(v);
    if (SG.audio && SG.audio.sfx) SG.audio.sfx('door');
    if (SG.missions && SG.missions.onEnter) SG.missions.onEnter(v);
  };
  Pl.exit = function (force) {
    const v = Pl.veh; if (!v) return false;
    if (!force && Math.abs(v.spd) > 4) { if (SG.hud) SG.hud.tip('차를 먼저 세우세요'); return false; }
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), rx = -fz, rz = fx, w = v.spec.wid / 2 + 0.7, l = v.spec.len / 2 + 0.8;
    const cand = [[-rx * w, -rz * w], [rx * w, rz * w], [-fx * l, -fz * l], [fx * l, fz * l], [-rx * (w + 1.2), -rz * (w + 1.2)], [rx * (w + 1.2), rz * (w + 1.2)]];
    if(v.shuttle)cand.unshift([rx*w+fx*3.8,rz*w+fz*3.8],[rx*w,rz*w]);
    let px, pz;
    for (const c of cand) {
      const x = v.x + c[0], z = v.z + c[1];
      if (C.pushOut(x, z, 0.32, v.y + 0.4, v.y + 1.7)) continue;
      if (Math.abs(C.groundY(x, z, v.y + 0.8) - v.y) > 1.3) continue;
      let ok = true; for (const o of V.list) if (o !== v && Math.abs(o.y - v.y) < 2.2 && Math.abs(o.x - x) < 8 && Math.abs(o.z - z) < 8 && vehDist(o, x, z) < 0.3) { ok = false; break; }
      if (ok) { px = x; pz = z; break; }
    }
    if (px === undefined) {
      if (!force) { if (SG.hud) SG.hud.tip('내릴 공간이 없어요. 차를 조금 옮겨 주세요.'); return false; }
      px = v.x + cand[0][0]; pz = v.z + cand[0][1];
    }
    Pl.veh = null; V.playerV = null; v.ctrl = 'parked'; v.rest = 0; v.in.thr = 0; v.in.steer = 0;
    if(v.shuttle)Pl.camMode=0;
    Pl.x = px; Pl.z = pz; Pl.y = Math.max(C.groundY(px, pz, v.y + 0.8), v.y - 0.3); Pl.yaw = v.yaw; Pl.vy = 0; Pl.ground = true; Pl.spd = 0; Pl.idle = 9;
    if (SG.audio && SG.audio.sfx) SG.audio.sfx('door');
    if (SG.missions && SG.missions.onExit) SG.missions.onExit(v);
    return true;
  };
  // 같은 도로층에서 원래 방향의 빈 차로를 찾는다. 분리된 일방 차도는 허용 방향을 따른다.
  function recoveryLane(v) {
    const tube = C.tunnelAt(v.x, v.z, v.y + 1);
    let p = tube || C.roadAt(v.x, v.z, v.y);
    const tried = new Set();
    for (let attempt = 0; attempt < 8; attempt++) {
      if (!p) p = C.nearestRoadPoint(v.x, v.z, s => !tried.has(s) &&
        (tube ? s.road === tube.road : !s.tunnel && s.component === C.mainComponent));
      if (!p) break;
      const s = p.seg, a = C.nodes[s.a];
      const forward = s.oneWay || Math.sin(v.yaw)*s.dx + Math.cos(v.yaw)*s.dz >= 0 ? 1 : -1;
      const dx = s.dx*forward, dz = s.dz*forward, lane = Math.max(0, Math.min(s.hw*.45, s.hw-v.spec.rad-.15));
      const margin = Math.min(v.spec.len*.5+.3, s.len*.5);
      for (const offset of [0, 7, -7, 15, -15, 28, -28]) {
        const along = clamp(p.t*s.len + forward*offset, margin, s.len-margin);
        const x = a.x + s.dx*along - dz*lane, z = a.z + s.dz*along + dx*lane;
        const roadY = C.segmentY(s, along/s.len), y = C.groundY(x,z,roadY);
        if (Math.abs(y-roadY)>2 || (tube && C.tunnelAt(x,z,y+1)?.road !== tube.road)) continue;
        const blocked = [-v.spec.hl,0,v.spec.hl].some(k => {
          const tx=x+dx*k, tz=z+dz*k;
          return C.pushOut(tx,tz,v.spec.rad+.08,y+.25,y+v.spec.hgt) ||
            V.list.some(o => o!==v && Math.abs(o.y-y)<2 && Math.abs(o.x-tx)<o.spec.br+v.spec.rad &&
              Math.abs(o.z-tz)<o.spec.br+v.spec.rad && vehDist(o,tx,tz)<v.spec.rad+.15);
        });
        if (!blocked) return {x,z,y,yaw:Math.atan2(dx,dz)};
      }
      tried.add(s); p=null;
    }
    return null;
  }
  // 물에 빠지거나 끼였을 때: 가까운 도로로
  Pl.rescue = function (msg, fee) {
    if (Pl.tp) return;
    const s = Pl.safe || W.starter, v = Pl.veh;
    let x = s.x, z = s.z, yaw = s.yaw || 0, y=s.y;
    if (v) {
      const p = recoveryLane(v);
      if (p) { x=p.x; z=p.z; yaw=p.yaw; y=p.y; }
      else if (!v.sunk) { if (SG.hud) SG.hud.tip('주변에 차를 옮길 공간이 없어요.'); return; }
    }
    Pl.teleport(x, z, yaw, () => { if (SG.hud && msg) SG.hud.toast(msg); if (fee && SG.missions) SG.missions.pay(-fee, '구조 비용'); }, true, y);
  };

  function walk(dt) {
    const f = Pl.frozen ? 0 : I.axis('KeyS', 'KeyW', 'ArrowDown', 'ArrowUp'), s = Pl.frozen ? 0 : I.axis('KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight');
    if (f || s) {
      const cy = Pl.camYaw, fx = Math.sin(cy), fz = Math.cos(cy);
      let mx = fx * f - fz * s, mz = fz * f + fx * s; const l = Math.hypot(mx, mz); mx /= l; mz /= l; Pl.dx = mx; Pl.dz = mz;
      const run = I.down('ShiftLeft') || I.down('ShiftRight');
      Pl.yaw += wrapPi(Math.atan2(mx, mz) - Pl.yaw) * Math.min(1, dt * 12);
      Pl.spd = damp(Pl.spd, (run ? 6.6 : 3.6) * (Pl.boost > 0 ? 1.3 : 1) * (Pl.carry ? 0.85 : 1), 10, dt);
    } else Pl.spd = damp(Pl.spd, 0, 14, dt);
    let nx = Pl.x + Pl.dx * Pl.spd * dt, nz = Pl.z + Pl.dz * Pl.spd * dt;
    for (const v of V.list) {
      if (Math.abs(v.x - nx) > 8 || Math.abs(v.z - nz) > 8 || Math.abs(v.y - Pl.y) > 2.2) continue;
      for (let k = 0; k < v.spec.nC; k++) { V.circ(v, k, _c); const ex = nx - _c[0], ez = nz - _c[1], rr = v.spec.rad + 0.3, d2 = ex * ex + ez * ez; if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2); nx += ex / d * (rr - d); nz += ez / d * (rr - d); } }
    }
    if (C.pushOut(nx, nz, 0.3, Pl.y + 0.4, Pl.y + 1.7)) { nx += C.push[0]; nz += C.push[1]; }
    let gy = C.groundY(nx, nz, Pl.y + 0.7);
    if (gy - Pl.y > 0.8) { nx = Pl.x; nz = Pl.z; gy = C.groundY(nx, nz, Pl.y + 0.7); Pl.spd *= 0.5; }
    Pl.x = nx; Pl.z = nz;
    if (Pl.ground) {
      if (I.hit('Space') && !Pl.frozen) { Pl.vy = 5.8; Pl.ground = false; if (SG.audio && SG.audio.sfx) SG.audio.sfx('jump'); }
      else if (Pl.y > gy + 0.4) { Pl.ground = false; Pl.vy = 0; } else Pl.y = damp(Pl.y, gy, 30, dt);
    }
    if (!Pl.ground) { Pl.vy -= 19 * dt; Pl.y += Pl.vy * dt; if (Pl.y <= gy) { Pl.y = gy; Pl.vy = 0; Pl.ground = true; } }
    Pl.ph += Pl.spd * dt * (Pl.spd > 4.5 ? 2.5 : 3.6); Pl.amp = damp(Pl.amp, Pl.ground ? clamp(Pl.spd / 3.4, 0, 1.3) : 0.7, 12, dt);
    Pl.kmh = Pl.spd * 3.6;
    if (C.isWater(Pl.x, Pl.z) && Pl.y < C.waterHeight(Pl.x, Pl.z) - 0.5) { if (SG.audio && SG.audio.sfx) SG.audio.sfx('splash'); Pl.rescue(C.waterName(Pl.x,Pl.z)+'에 빠졌어요! 수상 구조대가 건져 줬습니다.', 5000); }
  }
  function drive(dt) {
    const v = Pl.veh, In = v.in;
    In.thr = Pl.frozen ? 0 : I.axis('KeyS', 'KeyW', 'ArrowDown', 'ArrowUp'); In.steer = Pl.frozen ? 0 : I.axis('KeyD', 'KeyA', 'ArrowRight', 'ArrowLeft');
    In.hand = !Pl.frozen && I.down('Space'); In.brk = Pl.frozen ? 1 : 0;
    if(v.doorTarget || v.doorOpen>.02){In.thr=0;In.hand=true;In.brk=1;}
    Pl.x = v.x; Pl.y = v.y; Pl.z = v.z; Pl.yaw = v.yaw; Pl.kmh = Math.abs(v.spd) * 3.6; Pl.spd = 0;
    if (I.hit('KeyH')) { v.horn = 0.45; if (SG.audio && SG.audio.sfx) SG.audio.sfx('horn'); }
    if (v.horn > 0) v.horn -= dt;
    if (v.sunk && SG.app.t - v.sunkT > 1.1) { if (SG.audio && SG.audio.sfx) SG.audio.sfx('splash'); Pl.rescue('차가 '+(C.waterName(v.x,v.z)||'물')+'에 빠졌어요! 견인차가 건져 줬습니다.', 30000); }
    if (I.hit('KeyR') && SG.app.t - Pl.resetT > 4 && !Pl.frozen) { Pl.resetT = SG.app.t; Pl.rescue('차를 도로 위로 옮겼어요.', 0); }
  }
  Pl.boardCable = function(fromKey,toKey,onArrival) {
    const fare=W.cableCars.ticket(fromKey,SG.app.t);
    Pl.cableRide={...fare,toKey,to:C.pois.cable[toKey],stage:'wait',progress:0,windowView:false,
      x:Pl.x,y:Pl.y,z:Pl.z,oldPitch:Pl.camPitch,onArrival};
    Pl.spd=Pl.vy=Pl.kmh=0;Pl.near=null;
  };
  function moveCable(r,dt,last){
    const t=SG.app.t,line=W.cableCars;
    const skip=last && I.hit('Space');
    if(skip || t>=r.arrive+1){
      Pl.cableRide=null;Pl.camPitch=r.oldPitch;
      const to=r.to,yaw=Math.atan2(to.nx,to.nz);
      if(skip)Pl.teleport(to.x,to.z,yaw,r.onArrival,false,to.y);
      else {Pl.place(to.x,to.z,yaw,to.y);r.onArrival();}
      return;
    }
    if(t<r.boardAt)return;
    const at=line.cabinAt(r.cabin,t),floor=at[1]-line.floorDrop;
    if(r.stage==='wait'){
      Pl.camYaw=line.yaw+Math.PI;Pl.camPitch=.17;
      SG.audio.sfx('door');
    }
    if(t<r.depart){
      r.stage='board';
      const u=SG.smooth(0,1,t-r.boardAt);
      Pl.x=SG.lerp(r.x,at[0],u);Pl.y=SG.lerp(r.y,floor,u);Pl.z=SG.lerp(r.z,at[2],u);
    } else if(t<r.arrive){
      if(r.stage!=='ride')SG.audio.sfx('cableBell');
      r.stage='ride';r.progress=(t-r.depart)/(r.arrive-r.depart);
      Pl.x=at[0];Pl.y=floor;Pl.z=at[2];
      Pl.camYaw+=I.axis('KeyD','KeyA','ArrowRight','ArrowLeft')*dt*1.2;
      if(last && I.hit('KeyC'))r.windowView=!r.windowView;
    } else {
      if(r.stage!=='exit')SG.audio.sfx('cableBell');
      r.stage='exit';r.progress=1;
      const u=SG.smooth(0,1,t-r.arrive);
      Pl.x=SG.lerp(at[0],r.to.x,u);Pl.y=SG.lerp(floor,r.to.y,u);Pl.z=SG.lerp(at[2],r.to.z,u);
    }
  }
  Pl.update = function (dt, last) {
    if (Pl.boost > 0) Pl.boost -= dt;
    Pl.fade = damp(Pl.fade, Pl.fadeTo, 9, dt);
    if (Math.abs(Pl.fade - Pl.fadeTo) < .02) Pl.fade = Pl.fadeTo;
    G.env.fade[0] = G.env.fade[1] = G.env.fade[2] = .02;
    G.env.fade[3] = Math.max(Pl.fade, SG.app.fadeIn || 0);
    if(Pl.cableRide){moveCable(Pl.cableRide,dt,last);return;}
    // 순간이동(암전) 처리
    const tp = Pl.tp;
    if (tp) {
      tp.t += dt;
      if (!tp.done && Pl.fade > 0.97) {
        tp.done = true; const v = Pl.veh;
        if (v && tp.keepVeh) { v.x = tp.x; v.z = tp.z; v.yaw = tp.yaw; v.vx = v.vz = v.vy = 0; v.spd = 0; v.yawV = 0; v.sunk = false; v.air = 0; v.pitch = v.roll = 0; v.y = C.groundY(tp.x, tp.z, tp.y); Pl.camYaw = tp.yaw; Pl.safe = { x: tp.x, z: tp.z, yaw: tp.yaw }; }
        else { if (v) Pl.exit(true); Pl.place(tp.x, tp.z, tp.yaw, tp.y); }
        if (SG.people) SG.people.clear(); if (SG.traffic && SG.traffic.refill) SG.traffic.refill();
        if (tp.cb) tp.cb(); Pl.fadeTo = 0;
      }
      if (tp.done && tp.t > 0.5 && Pl.fade < 0.05) Pl.tp = null;
      if (Pl.veh) { Pl.veh.in.thr = 0; Pl.veh.in.brk = 1; Pl.veh.in.steer = 0; }
      return;
    }
    if (Pl.veh) drive(dt); else walk(dt);
    if (!last) return;
    // 탈 수 있는 차 찾기 / 승하차
    if (!Pl.veh) {
      let best = null, bd = 2.4;
      for (const v of V.list) { if (Math.abs(v.x - Pl.x) > 9 || Math.abs(v.z - Pl.z) > 9 || Math.abs(v.y - Pl.y) > 2.2 || !canEnter(v)) continue; const d = vehDist(v, Pl.x, Pl.z); if (d < bd) { bd = d; best = v; } }
      Pl.near = best;
      if (best && I.hit('KeyF') && !Pl.frozen) Pl.enter(best);
      if (Pl.ground && !C.isWater(Pl.x, Pl.z) && SG.app.t - Pl.safeT > 1) { Pl.safeT = SG.app.t; Pl.safe = { x: Pl.x, z: Pl.z, y: Pl.y, yaw: Pl.yaw }; }
    } else { Pl.near = null; if (I.hit('KeyF') && !Pl.frozen) Pl.exit(false); }
    if (I.hit('KeyC')) {
      if(Pl.veh?.shuttle)Pl.toggleBusView();
      else if(SG.heungin.underArch(Pl))SG.gateWalk.toggleVault(Pl);
      else Pl.camMode = (Pl.camMode + 1) % (Pl.veh ? 3 : 2);
    }
  };
  Pl.toggleBusView=function(){
    if(!Pl.veh?.shuttle||Pl.frozen||SG.app.paused||SG.hud.modal()||SG.app.free)return;
    Pl.camMode=Pl.camMode===2?0:2;Pl.camYaw=Pl.veh.yaw;Pl.idle=9;
  };

  Pl.camera = function (dt) {
    const c = G.cam, v = Pl.veh;
    if(SG.gateWalk.camera(c))return;
    const bus=SG.missions.job;
    if(bus?.type==='bus' && bus.phase!=='approach'){SG.busDuty.camera(bus,c);return;}
    if(SG.busDuty.inCab(v)){SG.busCab.camera(v,c);return;}
    if(SG.banpo.performing){SG.banpo.camera();return;}
    if(SG.missions.job?.type==='hotteok'){SG.hotteokStall.camera(c);return;}
    if (I.locked || I.drag) { if (I.mx || I.my) Pl.idle = 0; Pl.camYaw -= I.mx * 0.0032; Pl.camPitch = clamp(Pl.camPitch + I.my * 0.0026, -0.22, 1.3); }
    Pl.idle += dt;
    const ride=Pl.cableRide;
    if(ride?.windowView && ride.stage==='ride'){
      c.x=Pl.x;c.y=Pl.y+1.5;c.z=Pl.z;
      c.tx=c.x+10*Math.sin(Pl.camYaw);c.ty=c.y-10*Math.tan(Pl.camPitch);c.tz=c.z+10*Math.cos(Pl.camYaw);
      c.fov=60;c.focus=[Pl.x,Pl.y,Pl.z];return;
    }
    if (I.wheel) Pl.camDist = clamp(Pl.camDist + I.wheel * 0.55, 2.6, 12);
    let tx, ty, tz, dist, fov = 60;
    if (v) {
      const sp = Math.abs(v.spd), fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
      if (Pl.idle > 1.3) { Pl.camYaw += wrapPi(v.yaw - Pl.camYaw) * (1 - Math.exp(-dt * (1.6 + sp * 0.16))); Pl.camPitch = damp(Pl.camPitch, Pl.camMode === 1 ? 0.3 : 0.2, 2.5, dt); }
      if (Pl.camMode === 2 && !v.spec.bike) {
        const hy = v.y + v.spec.hgt + 0.18;
        c.x = v.x + fx * 0.2; c.y = hy; c.z = v.z + fz * 0.2;
        const cy = Pl.idle > 1.3 ? v.yaw : Pl.camYaw; c.tx = c.x + Math.sin(cy) * 10; c.ty = hy - 1.2 - v.pitch * 6; c.tz = c.z + Math.cos(cy) * 10;
        c.fov = Pl.fov = damp(Pl.fov, 66 + Math.min(18, sp * 0.4), 5, dt); c.focus = [v.x, v.y, v.z]; return;
      }
      tx = v.x + fx * 0.6; ty = v.y + 1.25 + v.spec.hgt * 0.3; tz = v.z + fz * 0.6;
      dist = (3.6 + v.spec.len * 0.72) * (Pl.camMode === 1 ? 1.75 : 1) * (Pl.camDist / 5.4) + sp * 0.04; fov = 58 + Math.min(20, sp * 0.4);
    } else {
      tx = Pl.x; ty = Pl.y + 1.55; tz = Pl.z; dist = Pl.camDist * (Pl.camMode === 1 ? 1.6 : 1); fov = 60;
    }
    if (Pl.shake > 0) { Pl.shake = Math.max(0, Pl.shake - dt * 2.2); const k = Pl.shake * 0.35; tx += (Math.random() - 0.5) * k; ty += (Math.random() - 0.5) * k; }
    const cp = Math.cos(Pl.camPitch), sp2 = Math.sin(Pl.camPitch), bx = -Math.sin(Pl.camYaw) * cp, bz = -Math.cos(Pl.camYaw) * cp;
    let cx = tx + bx * dist, cy = ty + sp2 * dist, cz = tz + bz * dist;
    const t = C.rayHit(tx, ty, tz, cx, cy, cz), want = dist * Math.max(0.12, t < 1 ? t - 0.06 : 1);
    Pl.dcur = want < Pl.dcur ? want : damp(Pl.dcur, want, 5, dt);
    cx = tx + bx * Pl.dcur; cy = ty + sp2 * Pl.dcur; cz = tz + bz * Pl.dcur;
    const tunnel = C.tunnelAt(tx, tz, ty), behind = tunnel && C.tunnelAt(cx, cz, tunnel.y+1);
    const gy = behind ? behind.y : C.groundY(cx, cz, cy+2);
    if (cy < gy + 0.35) cy = gy + 0.35;
    if (behind) cy = Math.min(cy, behind.ceiling-0.25);
    c.x = cx; c.y = cy; c.z = cz; c.tx = tx; c.ty = ty; c.tz = tz; c.fov = Pl.fov = damp(Pl.fov, fov, 4, dt); c.focus = [Pl.x, Pl.y, Pl.z];
  };
  Pl.draw = function () {
    if (SG.postcards.active || SG.banpo.performing || SG.missions.job?.type==='hotteok') return;
    if (SG.gateWalk.view || Pl.veh || (Pl.cableRide && Pl.cableRide.stage!=='wait') || SG.app.state !== 'play') return;
    const pose = Pl.carry === 'basket' ? 5 : Pl.carry==='film' ? 6 : Pl.carry==='print' ? 7 : Pl.carry ? 4 : 0;
    SG.people.figure(Pl.x, Pl.y, Pl.z, Pl.yaw, Pl.ph, Pl.amp, pose, Pl.cs, Pl.cp, Pl.ch, 1.0, Pl.spd > 4.5 ? 0.12 : 0);
  };
  V.onHit.push(function (a, b, imp) { if (a === Pl.veh || b === Pl.veh) Pl.shake = Math.min(1, Pl.shake + imp * 0.07); });
})();
