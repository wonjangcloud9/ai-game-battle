/* 실제 도로 그래프의 차로를 따라 이동하는 교통과 주변 주차 차량. */
(function () {
  'use strict';
  const SG = window.SG,
    C = SG.city,
    V = SG.veh,
    G = SG.gfx;
  const T = (SG.traffic = { cars: [], max: 38, force: 0, scanT: -10 });
  T.init = function () {
    T.park = C.pois.parking;
  };
  T.refill = function () {
    T.force = 35;
    T.scanT = -10;
  };
  T.release = function (v) {
    const i = T.cars.indexOf(v);
    if (i >= 0) T.cars.splice(i, 1);
    v.ai = null;
    v.kin = false;
    v.vx = Math.sin(v.yaw) * v.spd;
    v.vz = Math.cos(v.yaw) * v.spd;
  };
  T.clear = function () {
    for (const v of T.cars) V.remove(v);
    T.cars.length = 0;
  };
  function scanParked(x, z) {
    for (const p of T.park) {
      if (p.v && (p.v.dead || p.v.used || p.v.ctrl !== 'parked')) {
        p.gone = p.v.used ? SG.app.t : -1000;
        p.v = null;
      }
      const d = Math.hypot(x - p.x, z - p.z);
      if (p.v && d > 420 && !p.v.keep) {
        V.remove(p.v);
        p.v = null;
      }
      if (
        !p.v &&
        d < 260 &&
        SG.app.t - (p.gone ?? -1000) > 45 &&
        !V.list.some((v) => Math.hypot(v.x - p.x, v.z - p.z) < 3)
      ) {
        p.v = V.spawn(p.type || 'sedan', p.x, p.z, p.yaw || 0, {
          job: p.job,
          livery: p.livery || p.job === 'delivery',
          sale: p.sale,
          paint: p.paint,
        });
        if (p.v) p.v.poi = p;
      }
    }
    for (const v of [...V.list])
      if (v.ctrl === 'parked' && !v.keep && (!v.poi || v.poi.v !== v) && (v.sunk || Math.hypot(v.x - x, v.z - z) > 480))
        V.remove(v);
  }
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const types = [
    'sedan',
    'sedan',
    'sedan',
    'compact',
    'compact',
    'suv',
    'suv',
    'taxi',
    'taxi',
    'truck',
    'sports',
    'scooter',
    'scooter',
    'bus',
    'police',
  ];
  const lane = (s) => Math.max(0.9, Math.min(s.hw - 1.15, s.hw * 0.52));
  function chooseNext(s, to, type) {
    const sign=s.b===to?1:-1;
    const opts=C.nodes[to].links.filter(q=>q!==s && C.canDriveFrom(q,to) &&
      !(q.road.bridge && type==='scooter' && q.road.t==='trunk'));
    const straight=opts.filter(q=>{
      const turn=sign*(q.a===to?1:-1);
      return (q.dx*s.dx+q.dz*s.dz)*turn>.65;
    });
    return straight.length && Math.random()<.7 ? pick(straight) : opts.length ? pick(opts) : null;
  }
  function setLeg(ai, s, from) {
    ai.seg=s;ai.sign=s.a===from?1:-1;ai.to=ai.sign>0?s.b:s.a;
    ai.dx=s.dx*ai.sign;ai.dz=s.dz*ai.sign;
    if(ai.plan?.[0]===s)ai.plan.shift();
    else ai.plan=[];
    if(!ai.plan.length)ai.plan.push(chooseNext(s,ai.to,ai.type));
    ai.next=ai.plan[0];
  }

  // 정지선이 교차로 이전의 다른 OSM 선분에 놓이기도 한다. 미리 고른 진행
  // 경로를 감속과 실제 주행에 같이 사용해야 갈림길의 다른 신호를 읽지 않는다.
  function distanceToRed(ai, left, speed, length, time) {
    const horizon=speed*speed/7 + length*.5 + 23;
    if(left>horizon)return Infinity;
    const plan=ai.plan || (ai.plan=[ai.next]);
    let s=ai.seg,to=ai.to,d=left,nearest=Infinity;
    for(let i=0;d<=horizon;i++){
      const gap=d-s.hw-6-length*.5;
      if(gap>=-.001 && gap<nearest && C.nodes[to].signal &&
          C.signalState(to,s.dx,s.dz,time)===0)nearest=Math.max(0,gap);
      if(i===plan.length)plan.push(chooseNext(s,to,ai.type));
      s=plan[i];
      if(!s)break;
      to=s.a===to?s.b:s.a;d+=s.len;
    }
    return nearest;
  }
  function spawn(x, z, early) {
    const ang = Math.random() * Math.PI * 2,
      r = (early ? 22 : 90) + Math.random() * 150;
    const player = SG.player,
      underground = SG.app.state === 'play' && C.inTunnel(player.x, player.z, player.y);
    const p = C.nearestRoadPoint(
      x + Math.sin(ang) * r,
      z + Math.cos(ang) * r,
      (s) => s.len > 24 && (!s.tunnel || underground),
    );
    if (!p) return;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < 18 || d > 270 || (!early && d < 125 && G.sphereVisible(p.x, p.y, p.z, 4))) return;
    const s = p.seg,
      sign = !s.oneWay && Math.random() < 0.5 ? -1 : 1,
      dist = SG.clamp((sign > 0 ? p.t : 1 - p.t) * s.len, 7, s.len - 7);
    const ai = { dist, cruise: 0.72 + Math.random() * 0.24, recover: 0, type: pick(types) };
    setLeg(ai, s, sign > 0 ? s.a : s.b);
    const o = C.nodes[sign > 0 ? s.a : s.b],
      off = lane(s),
      px = o.x + ai.dx * dist - ai.dz * off,
      pz = o.z + ai.dz * dist + ai.dx * off;
    if (V.list.some((v) => Math.hypot(v.x - px, v.z - pz) < 12) || C.pushOut(px, pz, 0.9, p.y + 0.3, p.y + 1.4)) return;
    const v = V.spawn(ai.type, px, pz, Math.atan2(ai.dx, ai.dz), { ctrl: 'ai', kin: true, rider: true, y: p.y });
    if (!v) return;
    ai.ox = -ai.dz * off;
    ai.oz = ai.dx * off;
    v.ai = ai;
    v.spd = (s.limit / 3.6) * ai.cruise * 0.7;
    T.cars.push(v);
  }
  T.update = function (dt, last) {
    if (last === false) {
      T.acc = (T.acc || 0) + dt;
      return;
    }
    dt += T.acc || 0;
    T.acc = 0;
    const pl = SG.player,
      A = SG.app,
      play = A.state === 'play',
      x = play ? pl.x : G.cam.x,
      z = play ? pl.z : G.cam.z;
    if (A.t - T.scanT > 0.5) {
      scanParked(x, z);
      T.scanT = A.t;
    }
    const cap = Math.round(T.max * (T.scale ?? 1) * (SG.env.tod < 5 ? 0.5 : 1));
    for (let i = 0; i < (T.force > 0 ? 6 : 2) && T.cars.length < cap; i++) spawn(x, z, T.force > 0);
    if (T.force > 0) T.force--;
    for (let i = T.cars.length - 1; i >= 0; i--) {
      const v = T.cars[i],
        ai = v.ai,
        far = Math.hypot(v.x - x, v.z - z);
      if (!ai || v.dead || far > 350 || v.sunk) {
        T.cars.splice(i, 1);
        if (ai && !v.dead) V.remove(v);
        continue;
      }
      if (!v.kin) {
        // 접촉 후 정차하고 현장에 남아 탑승 가능한 차가 된다.
        ai.recover += dt;
        v.in.thr = 0;
        v.in.brk = 1;
        v.in.steer = 0;
        if (ai.recover > 2.2 && Math.abs(v.spd) < 1.5) {
          v.ctrl = 'parked';
          v.ai = null;
          T.cars.splice(i, 1);
        }
        continue;
      }
      const s=ai.seg,rem=s.len-ai.dist;
      const stopGap=distanceToRed(ai,rem,v.spd,v.spec.len,A.t);
      let desired = (s.limit / 3.6) * ai.cruise;
      desired=Math.min(desired,Math.sqrt(7*stopGap));
      if (ai.next && rem < 17) {
        const k = ai.next.a === ai.to ? 1 : -1;
        if ((ai.dx * ai.next.dx + ai.dz * ai.next.dz) * k < 0.7) desired = Math.min(desired, 6 + rem * 0.2);
      }
      for (const o of V.list) {
        if (o === v || Math.abs(v.y - o.y) > 3) continue;
        const rx = o.x - v.x,
          rz = o.z - v.z,
          forward = rx * ai.dx + rz * ai.dz;
        if (forward <= 0 || forward > 30 || Math.abs(rx * ai.dz - rz * ai.dx) > (o.spec.wid + v.spec.wid) / 2 + 0.4)
          continue;
        const gap = forward - (o.spec.len + v.spec.len) * 0.5 - 1.4;
        desired = Math.min(desired, Math.max(0, gap * 0.65 + Math.max(0, o.spd * Math.cos(v.yaw - o.yaw))));
      }
      if (play && !pl.veh && Math.abs(pl.y - v.y) < 2) {
        const rx = pl.x - v.x,
          rz = pl.z - v.z,
          fwd = rx * ai.dx + rz * ai.dz;
        if (fwd > 0 && fwd < 22 && Math.abs(rx * ai.dz - rz * ai.dx) < v.spec.wid * 0.5 + 0.65)
          desired = Math.min(desired, Math.max(0, (fwd - v.spec.len * 0.5 - 1.5) * 0.8));
      }
      const old = v.spd;
      v.spd += SG.clamp(desired - v.spd, -10 * dt, 2.7 * dt);
      v.brakeL = old > v.spd + 0.015 || v.spd < 0.1 ? 1 : 0;
      const travel=Math.min(v.spd*dt,stopGap);
      ai.dist+=travel;
      if(travel>=stopGap){v.spd=0;v.brakeL=1;}
      while(ai.dist>=ai.seg.len && ai.next){
        ai.dist-=ai.seg.len;
        setLeg(ai,ai.next,ai.to);
      }
      if(ai.dist>=ai.seg.len){
        T.cars.splice(i,1);V.remove(v);continue;
      }
      const leg = ai.seg,
        origin = C.nodes[ai.sign > 0 ? leg.a : leg.b],
        t = SG.clamp(ai.dist / leg.len, 0, 1),
        offset = lane(leg);
      const soften = 1 - Math.exp(-dt * (2 + v.spd * 0.28));
      ai.ox += (-ai.dz * offset - ai.ox) * soften;
      ai.oz += (ai.dx * offset - ai.oz) * soften;
      v.x = origin.x + ai.dist * ai.dx + ai.ox;
      v.z = origin.z + ai.dist * ai.dz + ai.oz;
      v.yaw += SG.wrapPi(Math.atan2(ai.dx, ai.dz) - v.yaw) * soften;
      v.y = C.segmentY(leg, ai.sign > 0 ? t : 1 - t);
      V.place(v, v.y + 0.6);
      v.vx = Math.sin(v.yaw) * v.spd;
      v.vz = Math.cos(v.yaw) * v.spd;
    }
  };
})();
