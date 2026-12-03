/* 빨리빨리 서울 — main: 부팅·로딩, 입력, 메인 루프, 화면 상태(타이틀/플레이/일시정지) */
(function () {
  'use strict';
  const SG = window.SG, G = SG.gfx, C = SG.city, W = SG.world, T = SG.tex, E = SG.env, D = SG.data, lerp = SG.lerp, clamp = SG.clamp;
  const A = SG.app = { state: 'boot', t: 0, paused: false, fps: 60, free: false, frame: 0, slow: 0 };
  const $ = id => document.getElementById(id);
  A.autoPreset = function () {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const scale = Math.min(1, Math.sqrt(1400000 / (innerWidth * innerHeight)) / dpr);
    return { scale, shadows: 1, msaa: 0, bloom: true };
  };

  // ---------- 입력 ----------
  const I = SG.input = { keys: {}, pressed: {}, mx: 0, my: 0, wheel: 0, locked: false, drag: false, any: false };
  I.down = c => !!I.keys[c];
  I.hit = c => !!I.pressed[c];
  I.axis = (neg, pos, neg2, pos2) => ((I.keys[pos] || I.keys[pos2]) ? 1 : 0) - ((I.keys[neg] || I.keys[neg2]) ? 1 : 0);
  const BLOCK = { ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, Space: 1 };
  window.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey) return;
    if (e.target.tagName === 'SELECT' && e.code !== 'Escape' && e.code !== 'KeyM') return;
    if (e.target.tagName === 'BUTTON' && (e.code === 'Enter' || e.code === 'Space')) return;
    if (!I.keys[e.code]) I.pressed[e.code] = true;
    I.keys[e.code] = true; I.any = true;
    if (BLOCK[e.code]) e.preventDefault();
  });
  window.addEventListener('keyup', e => { I.keys[e.code] = false; });
  window.addEventListener('blur', () => {
    I.keys = {}; I.pressed = {}; I.drag = false; I.mx = I.my = 0;
    if (A.state === 'play' && !A.paused && A.autoPause !== false) A.setPause(true);
  });
  function bindMouse(cv) {
    cv.addEventListener('mousedown', e => {
      I.drag = true; I.any = true;
      if (A.state === 'play' && !A.paused && !I.locked && cv.requestPointerLock && e.button === 0 && !A.free) { try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (err) { } }
    });
    window.addEventListener('mouseup', () => { I.drag = false; });
    window.addEventListener('mousemove', e => { if (I.locked || I.drag) { I.mx += e.movementX || 0; I.my += e.movementY || 0; } });
    document.addEventListener('pointerlockchange', () => {
      const was = I.locked; I.locked = document.pointerLockElement === cv;
      if (!was || I.locked) return;
      if (A.state === 'play' && !A.paused && !A.free && A.autoPause !== false && !SG.hud.modal()) {
        // Some browsers also deliver Escape as a key event after releasing the pointer.
        I.escMute = performance.now() + 250;
        A.setPause(true);
      }
    });
    cv.addEventListener('wheel', e => { I.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    cv.addEventListener('contextmenu', e => e.preventDefault());
  }

  // ---------- 로딩 ----------
  function setLoad(p, txt) { const b = $('loadbar'), t = $('loadtxt'); if (b) b.style.width = Math.round(p * 100) + '%'; if (t && txt) t.textContent = txt; }
  function fail(err) {
    console.error(err);
    const t = $('loadtxt'); if (t) { t.textContent = '문제가 생겼어요: ' + (err && err.message ? err.message : err); t.style.color = '#ff8a8a'; }
    const l = $('loading'); if (l) l.style.display = 'flex';
  }
  function boot() {
    const cv = $('c');
    Object.assign(G.quality, A.autoPreset());
    try { G.init(cv); } catch (err) { fail(err); return; }
    bindMouse(cv);
    const steps = [];
    steps.push(['간판과 벽돌을 그리는 중…', () => T.init()]);
    steps.push(['서울 도로망을 연결하는 중…', () => C.init()]);
    steps.push(['서울역과 일거리를 배치하는 중…', () => SG.missions.planCity()]);
    steps.push(['남산과 한강 지형을 만드는 중…', () => W.buildGround()]);
    steps.push(['도로와 교량을 놓는 중…', () => W.buildRoads()]);
    const total = window.SEOUL_MAP.buildings.length, batch = 1600;
    for (let start = 0; start < total; start += batch) {
      const end = Math.min(total, start + batch);
      steps.push(['서울 건물 ' + end.toLocaleString('ko-KR') + ' / ' + total.toLocaleString('ko-KR'), () => W.buildBuildings(start, end)]);
    }
    steps.push(['명소와 거리 풍경을 더하는 중…', () => W.buildDetails()]);
    steps.push(['네온사인을 켜는 중…', () => { SG.metroScene.pre();for (const m of MODS) if (SG[m] && SG[m].pre) SG[m].pre(); T.finalize(); }]);
    steps.push(['도시를 구역별로 묶는 중…', () => { W.finalize(); W.initDyn(); }]);
    steps.push(['시동을 거는 중…', () => { SG.metroScene.init();SG.busCab.init();for (const m of MODS) if (SG[m] && SG[m].init) SG[m].init(); E.apply(); }]);
    let i = 0; const t0 = performance.now();
    const next = () => {
      if (i >= steps.length) { A.loadMs = performance.now() - t0; ready(); return; }
      setLoad(i / steps.length, steps[i][0]);
      requestAnimationFrame(() => setTimeout(() => { try { steps[i][1](); } catch (err) { fail(err); return; } i++; next(); }, 0));
    };
    next();
  }
  const MODS = ['veh', 'people', 'traffic', 'player', 'police', 'missions', 'hud', 'audio'];
  const UPD = ['player', 'veh', 'traffic', 'people', 'police', 'missions'];

  function ready() {
    setLoad(1, '준비 완료!');
    const l = $('loading'); if (l) l.classList.add('hide');
    if (l) { l.setAttribute('aria-hidden', 'true'); setTimeout(() => l.remove(), 700); }
    A.state = SG.hud && $('title') ? 'title' : 'play';
    if (A.state === 'title') { $('title').classList.add('show'); if (SG.hud.titleReady) SG.hud.titleReady(); }
    else { A.free = !SG.player; if (SG.hud) SG.hud.show(true); }
    A.last = performance.now();
    requestAnimationFrame(frame);
  }
  A.start = function (cont) {
    if (A.state !== 'title') return;
    A.state = 'play'; $('title').classList.remove('show');
    if (SG.missions && SG.missions.begin) SG.missions.begin(!!cont);
    if (SG.hud) SG.hud.show(true);
    if (SG.audio) SG.audio.start();
    $('c').focus({ preventScroll: true });
  };
  A.setPause = function (p) {
    if (A.state !== 'play') return;
    A.paused = p; const el = $('pause'); if (el) el.classList.toggle('show', p);
    if (p && document.exitPointerLock && I.locked) document.exitPointerLock();
    if (SG.audio) SG.audio.pause(p || SG.hud.modal());
    if (p && SG.missions && SG.missions.save) SG.missions.save();
    if (!p && !SG.hud.modal()) $('c').focus({ preventScroll: true });
  };

  // ---------- 자유 카메라 (디버그·타이틀) ----------
  const fc = A.fc = { x: 60, y: 60, z: -150, yaw: 2.6, pitch: -0.35 };
  function freeCam(dt) {
    const sp = (I.down('ShiftLeft') ? 160 : 40) * dt, f = I.axis('KeyS', 'KeyW', 'ArrowDown', 'ArrowUp'), s = I.axis('KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'), u = I.axis('KeyQ', 'KeyE');
    if (I.drag || I.locked) { fc.yaw -= I.mx * 0.004; fc.pitch = clamp(fc.pitch - I.my * 0.004, -1.5, 1.5); }
    const fx = Math.sin(fc.yaw) * Math.cos(fc.pitch), fy = Math.sin(fc.pitch), fz = Math.cos(fc.yaw) * Math.cos(fc.pitch);
    fc.x += (fx * f - Math.cos(fc.yaw) * s) * sp; fc.y += (fy * f + u) * sp; fc.z += (fz * f + Math.sin(fc.yaw) * s) * sp;
    const c = G.cam; c.x = fc.x; c.y = fc.y; c.z = fc.z; c.tx = fc.x + fx; c.ty = fc.y + fy; c.tz = fc.z + fz; c.fov = 60; c.focus = null;
  }
  // 타이틀 화면: 도시를 천천히 도는 카메라
  const SHOTS = [
    { name:'남산 · N서울타워', x: 1220, z: 640, y: 296, tx: 1140, tz: 1660, ty: 290, r: 100, sp: .025 },
    { name:'광화문 · 경복궁', x: -62, z: -845, y: 78, tx: -130, tz: -1165, ty: 43, r: 15, sp: .04 },
    { name:'한강 · 반포대교', x: 2130, z: 5480, y: 112, tx: 1400, tz: 5700, ty: 19, r: 75, sp: .028 },
    { name:'동대문디자인플라자', x: 2632, z: 59, y: 103, tx: 2728, tz: -95, ty: 41, r: 8, sp: .055 }
  ];
  function titleCam(dt) {
    const T0 = 13, k = Math.floor(A.t / T0) % SHOTS.length, s = SHOTS[k], u = (A.t % T0) / T0, a = A.t * s.sp + k;
    if (A.shot !== k) { $('viewname').textContent = s.name; A.shot = k; }
    const c = G.cam; c.x = s.x + Math.cos(a) * s.r + u * 30; c.z = s.z + Math.sin(a) * s.r; c.y = s.y + u * 8; c.tx = s.tx; c.ty = s.ty; c.tz = s.tz; c.fov = 52; c.focus = null;
    const f = Math.min(u * T0, (1 - u) * T0); G.env.fade[3] = clamp(1 - f / 0.9, 0, 1);
  }

  // ---------- 메인 루프 ----------
  let acc = 0, accN = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.max(0.001, (now - A.last) / 1000);
    A.last = now; A.frame++;
    const dt = Math.min(elapsed, 0.1);
    const env = G.env;
    if (A.state === 'title') {
      A.t += dt; E.real += dt; E.apply(); titleCam(dt);
      if (SG.traffic) SG.traffic.update(dt); if (SG.people) SG.people.update(dt); if (SG.veh) SG.veh.update(dt);
      if (I.hit('Enter') || I.hit('Space')) A.start(!!(SG.missions && SG.missions.hasSave && SG.missions.hasSave()));
    } else if (A.state === 'play') {
      if (((I.hit('Escape') && performance.now() > (I.escMute || 0)) || I.hit('KeyP')) && (A.paused || !SG.hud.modal())) {
        A.setPause(!A.paused);
        delete I.pressed.Escape;
      }
      if (!A.paused && SG.player.metroRide) {
        A.t+=dt;SG.metro.update(dt);SG.audio.update(dt);
      } else if (!A.paused && (!SG.hud.modal() || SG.postcards.active)) {
        A.t += dt; E.update(dt);
        if (!SG.postcards.active) {
          const sub = dt > 0.022 ? 2 : 1, h = dt / sub;
          for (let s = 0; s < sub; s++) for (const m of UPD) if (SG[m] && SG[m].update) SG[m].update(h, s === sub - 1);
          if (A.free || !SG.player) freeCam(dt); else SG.player.camera(dt);
          if (SG.audio) SG.audio.update(dt);
        }
        if (SG.postcards.active) SG.postcards.update(dt);
      }
      if (!SG.hud.modal() && I.hit('F3')) { A.free = !A.free; if (A.free) { const c = G.cam; fc.x = c.x; fc.y = c.y; fc.z = c.z; fc.yaw = Math.atan2(c.tx - c.x, c.tz - c.z); fc.pitch = 0; } }
    }
    if (A.state !== 'boot') {
      // 일시정지와 지도에서는 마지막 3D 장면을 유지하고 메뉴 입력만 받는다.
      if (!A.paused && (!SG.hud.modal() || SG.postcards.active)) {
        const train=SG.player.metroRide;
        if(train){
          if(train.river)W.update(A.t,env,G.cam);
          SG.metroScene.draw(train);
        }else{
          W.update(A.t, env, G.cam);
          for (const m of MODS) if (SG[m] && SG[m].draw) SG[m].draw(dt);
        }
        G.render();
        if (SG.postcards.active) SG.postcards.afterRender();
        if (!document.hidden && elapsed < 1) autoQuality(elapsed);
      }
      SG.hud.update(dt);
    }
    I.pressed = {}; I.mx = 0; I.my = 0; I.wheel = 0;
  }
  // 프레임이 떨어지면 화질을 한 단계씩 낮춘다
  function autoQuality(dt) {
    acc += dt; accN++;
    if (acc < 1.5) return;
    const fps = accN / acc;
    A.fps = fps; acc = 0; accN = 0;
    if (A.lockQuality || fps >= 34) return;
    const q = G.quality;
    if (q.msaa) q.msaa = 0;
    else if (q.shadows > 1) q.shadows = 1;
    else if (q.scale > .73) q.scale = Math.max(.72, q.scale - .12);
    else if (q.shadows) q.shadows = 0;
    else if (q.bloom) q.bloom = false;
    else if (q.scale > .5) q.scale = Math.max(.5, q.scale - .08);
    A.slow++;
  }

  // ---------- 디버그 도구 (콘솔에서 SG.debug.*) ----------
  SG.debug = {
    cam(x, y, z, yaw, pitch) { A.free = true; fc.x = x; fc.y = y; fc.z = z; if (yaw !== undefined) fc.yaw = yaw; if (pitch !== undefined) fc.pitch = pitch; },
    look(x, y, z, tx, ty, tz) { A.free = true; fc.x = x; fc.y = y; fc.z = z; const dx = tx - x, dy = ty - y, dz = tz - z; fc.yaw = Math.atan2(dx, dz); fc.pitch = Math.atan2(dy, Math.hypot(dx, dz)); },
    time(h) { E.tod = h; E.apply(); },
    free(on) { A.free = on !== false; },
    stats() { return { fps: Math.round(A.fps), draws: G.stats.draws, tris: Math.round(G.stats.tris), inst: G.stats.inst, world: W.stats, loadMs: Math.round(A.loadMs || 0), tex: T.count, colliders: C.col?.n, quality: Object.assign({}, G.quality), res: [G.w, G.h] }; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
