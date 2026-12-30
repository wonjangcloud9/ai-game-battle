/* SUNDRIFT GP — game: boot, state machine, chase camera, effects, main loop. */
(function (root) {
  'use strict';
  var SD = root.SD, M = SD.M, C = SD.CFG, hud = SD.hud, input = SD.input, audio = SD.audio, save = SD.save, set = SD.save.d.set, lobby = SD.lobby;
  var DEG = Math.PI / 180, TEST = !!root.__TEST__;

  var G = SD.game = {
    state: 'loading', paused: false, map: null, mapIdx: -1, gp: null, items: {}, ghost: null, rec: null,
    time: 0, lastNow: 0, fade: 0,
    track: null, world: null, R: null, race: null, player: null,
    meshes: [], draws: [], drawCount: 0,
    fxAdd: null, fxAlpha: null, skid: null, introT: 0, introShot: 0,
    cam: { yaw: 0, y: 0, fov: 62 * DEG, roll: 0, shake: 0, boost: 0, orbit: 0, pitch: 0, eye: [0, 30, 0], target: [0, 0, 0], focus: [0, 0, 0] },
    lights: [0, 0, 0], crowd: 0.6, countShown: 9, autopilot: false,
    finishT: 0, wrongT: 0, hintShown: false, everDrifted: false, driftTip: false, lost: false, bestEver: Infinity
  };
  var cam = G.cam;
  var mGh = M.create(), mCh = M.create(), mBody = M.create(), mTmp = M.create();
  var scene;
  /** What one world needs to be drawn: its own draw list and (unless shared) particles and skid marks. */
  function freshScene(share) {
    if (!share) { G.fxAdd = new SD.Particles(2600); G.fxAlpha = new SD.Particles(1800); G.skid = new SD.Skid(2400); }
    G.draws = []; G.drawCount = 0;
    for (var i = 0; i < 150; i++) G.draws.push({ mesh: null, m: M.create(), tint: new Float32Array(4), noShadow: false, ghost: false });
    scene = { time: 0, headPos: [0, 0, 0], headDir: [0, 0, 1], cam: { eye: cam.eye, target: cam.target, fov: cam.fov, roll: 0 }, focus: cam.focus, draws: G.draws, drawCount: 0,
      skid: G.skid, fxAdd: G.fxAdd, fxAlpha: G.fxAlpha, fx: { blur: 0, lines: 0, tint: 0, fade: 1, crowd: 0.6, lights: G.lights } };
  }

  function rnd(a, b) { return a + Math.random() * (b - a); }

  // ================================================================= boot
  G.init = function () {
    hud.init();
    try {
      G.R = new SD.Renderer(document.getElementById('gl'));
      for (var i = 0; i < SD.RACERS.length; i++) {
        var b = SD.buildKart(SD.RACERS[i], i + 1);
        G.meshes.push({ body: G.R.addMesh(b.body), head: G.R.addMesh(b.head), wheelF: G.R.addMesh(b.wheelF), wheelR: G.R.addMesh(b.wheelR) });
      }
      itemMeshes();
      var hm = SD.SCENERY.hazardMeshes(); for (var hk in hm) G.items[hk] = G.R.addMesh(hm[hk]);
      freshScene();
      G.loadMap(set.map);
    } catch (e) {
      var msg = String(e && e.message || e);
      if (root.console) console.error(e);
      hud.fatal(msg === 'WEBGL2_UNAVAILABLE'
        ? '이 브라우저는 WebGL2를 지원하지 않아요. 최신 Chrome · Edge · Safari · Firefox에서 열어 주세요.'
        : '초기화 중 문제가 생겼어요: ' + msg.split('\n')[0]);
      return;
    }
    input.attach();
    lobby.init(lobbyChanged);
    wireUI();
    var next = 0;
    (function warm() {                                     // build every circuit up front, so changing maps never stalls
      if (!TEST && !LITE) while (next < SD.MAPS.length && G.worlds[next]) next++;
      if (!TEST && !LITE && next < SD.MAPS.length) {
        hud.progress(next, SD.MAPS.length); circuit(next); root.setTimeout(warm, 0); return;
      }
      if (TEST) begin(); else rehearse(begin);
    })();
    function begin() {
      G.toTitle();
      hud.show('loading', false);
      hud.muted(audio.muted);
      G.lastNow = performance.now();
      if (!TEST) root.requestAnimationFrame(G.frame);
      G.openLink(); root.addEventListener('hashchange', G.openLink);
      root.__ready = true;
    }
  };
  /** Opened from a friend's link: go straight to that map with their ghost chosen. */
  G.openLink = function () {
    var h = root.location.hash, i;
    if (h.indexOf('#g=') !== 0) return;
    i = save.openLink(h);
    try { root.history.replaceState(null, '', root.location.href.split('#')[0]); } catch (e) { /* the long address stays */ }
    if (i < 0) { hud.toast('링크가 잘렸어요. 주소를 끝까지 복사했는지 봐 주세요'); return; }
    if (G.state !== 'title' && G.state !== 'lobby') { hud.toast('친구 기록을 받았어요. 타임어택 ' + SD.MAPS[i].name + '에 있어요'); return; }
    set.mode = 'time'; set.map = i; lobby.row = 4; save.write(); lobby.paint();
    if (G.state === 'title') G.toLobby(); else lobbyChanged('map');
    hud.toast('친구 기록 ' + SD.fmtTime(save.friend(SD.MAPS[i].id).t) + ' 도착! 출발을 누르면 붙어요');
  };
  /** Behind the loading picture: wake the sound engine and draw every screen once, so nothing is slow the first time it is seen. */
  function rehearse(done) {
    var ids = ['lobby', 'intro', 'hud', 'results', 'title'], n = 0, over = false;
    audio.init();
    G.newRace(true); G.tick(0.016); G.render(0.016);
    G.R.overlay(G.R.grab(), 0.5, 0, 0, [0.5, 0.5], [1, 1, 1], [1, 1, 1]); G.R.oldTarget();
    var pics = Array.prototype.map.call(document.querySelectorAll('#row-map img'), function (im) { return im.decode ? im.decode().catch(function () { /* no picture: the card keeps its colours */ }) : null; });
    function finish() { if (!over) { over = true; ids.forEach(function (id) { hud.show(id, false); }); done(); } }
    root.setTimeout(finish, 2500);
    Promise.all(pics).then(function step() {
      if (over) return;
      if (n >= ids.length * 2) { finish(); return; }
      ids.forEach(function (id, i) { hud.show(id, i === n >> 1); });
      n++; root.requestAnimationFrame(step);
    });
  }

  // Phones and small machines keep three circuits in memory; everything else keeps all ten.
  var LITE = (root.matchMedia && root.matchMedia('(pointer: coarse)').matches) || (root.navigator.deviceMemory || 8) < 4;
  G.worlds = []; G.used = [];
  function circuit(i) {
    var c = G.worlds[i];
    if (!c) {
      var t = SD.trackFor(i), w = new SD.World(t, SD.MAPS[i]);
      c = G.worlds[i] = { world: w, gpu: G.R.upload(w, t) };
    }
    G.used = G.used.filter(function (q) { return q !== i; }); G.used.push(i);
    if (LITE && G.used.length > 3) { var o = G.used.shift(); G.R.drop(G.worlds[o].gpu); G.worlds[o] = null; }
    return c;
  }

  /** Swap the whole circuit: geometry, light, signs, music. */
  G.loadMap = function (i) {
    if (G.mapIdx === i) return;
    G.mapIdx = i; G.map = SD.MAPS[i];
    G.track = SD.trackFor(i);
    var c = circuit(i); G.world = c.world; G.R.use(c.gpu);
    audio.setSong(G.map.song);
    G.world.fxPoints.forEach(function (f) { f.acc = Math.random(); });
  };

  function itemMeshes() {
    var b = new SD.MeshBuilder(1024), uv = SD.atlasUV('q'), A = SD.MAT.SIGNLIT, h = 0.75, k;
    b.color(0xffffff, A);
    for (k = 0; k < 4; k++) { b.push(); b.rotY(k * Math.PI / 2); b.quad([-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h], [uv[0], uv[3]], [uv[2], uv[3]], [uv[2], uv[1]], [uv[0], uv[1]]); b.pop(); }
    [-1, 1].forEach(function (q) { b.push(); b.rotX(q * Math.PI / 2); b.quad([-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h], [uv[0], uv[3]], [uv[2], uv[3]], [uv[2], uv[1]], [uv[0], uv[1]]); b.pop(); });
    G.items.box = G.R.addMesh(b.build());
    b = new SD.MeshBuilder(1024);                                  // oil can
    b.color(0x36b37e, SD.MAT.GLOSS); b.cyl(0.55, 0.55, 1.15, 14); b.color(0x23845a, SD.MAT.GLOSS);
    b.push(); b.translate(0, 0.25, 0); b.cyl(0.6, 0.6, 0.12, 14); b.translate(0, 0.55, 0); b.cyl(0.6, 0.6, 0.12, 14); b.pop();
    b.color(0xffd21f, SD.MAT.EMISSIVE); b.box(0, 0.6, 0.56, 0.5, 0.34, 0.06); b.box(0, 0.6, -0.56, 0.5, 0.34, 0.06);
    b.color(0x0c1410, SD.MAT.GLASS); b.push(); b.translate(0, 0.02, 0); b.cyl(1.25, 1.25, 0.03, 16); b.pop();
    G.items.peel = G.R.addMesh(b.build());
    b = new SD.MeshBuilder(1024);                                  // rocket, nose along +Z
    b.rotX(Math.PI / 2);
    b.color(0xff4d5a, SD.MAT.GLOSS); b.push(); b.translate(0, -0.6, 0); b.cyl(0.32, 0.32, 1.1, 12); b.pop();
    b.color(0xffffff, SD.MAT.GLOSS); b.push(); b.translate(0, 0.5, 0); b.cyl(0.32, 0, 0.6, 12); b.pop();
    b.color(0xffd21f, SD.MAT.GLOSS); for (k = 0; k < 4; k++) { b.push(); b.rotY(k * Math.PI / 2); b.box(0.45, -0.45, 0, 0.4, 0.4, 0.07); b.pop(); }
    b.color(0xffb347, SD.MAT.EMISSIVE); b.push(); b.translate(0, -0.7, 0); b.ico(0.24); b.pop();
    G.items.missile = G.R.addMesh(b.build());
  }

  /** Something changed in the lobby: show it right away behind the menu. */
  var mapTimer = 0;
  function lobbyChanged(key) {
    if (key === 'racer') { swapCar(); return; }
    if (key === 'map') {
      root.clearTimeout(mapTimer);
      mapTimer = root.setTimeout(function change() {
        if (G.state !== 'lobby' || G.mapIdx === set.map) return;
        if (tr && tr.t < 0.3) { mapTimer = root.setTimeout(change, 60); return; }     // let the last ring get going first
        G.morph(0, function () { if (G.state !== 'lobby' || G.mapIdx === set.map) return; G.loadMap(set.map); G.newRace(true); if (audio.ready) audio.musicStart(0); });
        audio.play('whoosh');
      }, TEST ? 0 : 70);
    }
  }
  /** New paint without stopping: trade cars with whoever is driving the chosen one. */
  function swapCar() {
    var p = G.player, was = p.racerIdx, q;
    G.race.karts.forEach(function (k) { if (k !== p && k.racerIdx === set.racer) { k.racerIdx = was; k.racer = SD.RACERS[was]; k.name = k.racer.name; } });
    p.racerIdx = set.racer; p.racer = SD.RACERS[set.racer];
    hud.buildBoard(G.race.karts);
    var c = SD.hex(p.racer.primary), vx = Math.sin(p.course) * p.speed, vz = Math.cos(p.course) * p.speed;
    for (q = 0; q < 46; q++) { var a = q / 46 * SD.TAU; G.fxAdd.spawn(p.x + Math.sin(a) * 1.3, p.y + rnd(0.2, 1.4), p.z + Math.cos(a) * 1.3, vx + Math.sin(a) * rnd(2, 5), rnd(0.5, 4), vz + Math.cos(a) * rnd(2, 5), rnd(0.3, 0.7), 0.2, 0.03, c[0] + 0.15, c[1] + 0.15, c[2] + 0.15, 1, q % 3 ? 3 : 1, 1.5, 0); }
  }

  // ================================================================= moving between worlds
  /* The world being left keeps running (its own race, camera and particles) until the new one has covered it. */
  var tr = null, queue = [], REDUCE = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var DUR = [1.05, 1.0, 0.6], KEEP = ['state', 'paused', 'race', 'player', 'track', 'world', 'map', 'mapIdx', 'introT', 'introShot', 'crowd', 'fxAdd', 'fxAlpha', 'skid', 'draws', 'drawCount', 'ghost', 'ghostPos'];
  function takeStage() {
    var s = { v: {}, scene: scene, gpu: G.R.W, cam: {} };
    KEEP.forEach(function (k) { s.v[k] = G[k]; });
    for (var k in cam) s.cam[k] = Array.isArray(cam[k]) ? cam[k].slice() : cam[k];
    return s;
  }
  function putStage(s) {
    KEEP.forEach(function (k) { G[k] = s.v[k]; });
    scene = s.scene; G.R.use(s.gpu);
    for (var k in s.cam) if (Array.isArray(s.cam[k])) for (var i = 0; i < s.cam[k].length; i++) cam[k][i] = s.cam[k][i]; else cam[k] = s.cam[k];
  }
  /** Run fn (which changes the scene) at the end of this frame and carry the picture across. share: same race, only the camera moves. */
  G.morph = function (kind, fn, share) {
    if (TEST) { fn(); return; }
    queue.push({ kind: REDUCE ? 2 : kind, fn: fn, share: !!share });
  };
  function startMorph() {
    var q = queue, last = q[q.length - 1], share = q.every(function (a) { return a.share; }), old = null, tex = null;
    queue = [];
    if (tr || LITE || G.R.quality < 0.8) tex = G.R.grab();   // already changing, or a slow machine: carry the exact picture instead
    else old = takeStage();
    freshScene(share);
    G.fade = 1;
    q.forEach(function (a) { a.fn(); });
    updateCamera(0.0001); buildDraws(0);
    tr = { t: 0, kind: last.kind, old: old, tex: tex, share: share, slow: 0, a: rgb(G.map.ui[0]), b: rgb(G.map.ui[1]) };
  }
  function rgb(h) { var v = parseInt(h.slice(1), 16); return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; }
  /** One frame of the world being left, into its own picture. */
  function runOld(dt) {
    var now = takeStage(), i, h;
    putStage(tr.old);
    if (!G.paused) {
      if (G.state === 'intro') G.introT += dt;
      else if (!tr.share) {
        for (i = 0, h = dt / 2; i < 2; i++) G.race.update(h, null, true);
        G.race.karts.forEach(function (k) { k.events.length = 0; }); G.race.events.length = 0;
      }
      if (!tr.share) { G.fxAdd.update(dt); G.fxAlpha.update(dt); }
      tr.inside = true; updateCamera(dt); buildDraws(dt); tr.inside = false;
    }
    tr.tex = G.R.oldTarget().tex;
    drawScene(G.R.oldTarget(), 1);
    tr.old = takeStage();
    putStage(now);
  }

  function wireUI() {
    var e = hud.el;
    function click(el, fn) { if (el) el.addEventListener('click', function (ev) { ev.preventDefault(); el.blur(); fn(); }); }
    click(e['btn-play'], function () { G.toLobby(); });
    click(e['btn-back'], function () { audio.play('click'); G.toTitle(); });
    click(e['btn-start'], function () { G.start(); });
    click(e['btn-again'], function () { G.again(); });
    click(e['btn-next'], function () { G.nextMap(); });
    click(e['btn-share'], function () { if (G.run) lobby.share(G.map.id, G.run); });
    click(e['btn-save'], function () { keepRun(); });
    e['res-list'].addEventListener('click', function (ev) { var b = ev.target.closest('button'); if (b) { b.blur(); swapRun(b.getAttribute('data-v')); } });
    click(e['btn-title'], function () { audio.play('click'); G.toLobby(); });
    click(e['btn-resume'], function () { G.setPaused(false); });
    click(e['btn-restart'], function () { G.restart(); });
    click(e['btn-quit'], function () { G.toLobby(); });
    click(e.intro, function () { G.skipIntro(); });
    root.addEventListener('keydown', function (ev) { if (ev.code === 'KeyV' && !ev.repeat && !ev.metaKey && !ev.ctrlKey && !ev.altKey && G.state === 'results' && !G.busy) keepRun(); });
    root.addEventListener('keydown', function (ev) { if (ev.code === 'KeyN' && !ev.repeat && !ev.metaKey && !ev.ctrlKey && G.state === 'results' && !G.gp) G.nextMap(); });
    input.on(function (a) {
      if (a === 'mute') { audio.setMuted(!audio.muted); hud.muted(audio.muted); return; }
      if (a === 'fullscreen') { toggleFullscreen(); return; }
      if (G.busy) return;
      if (G.state === 'title') {
        if (a === 'confirm' || a === 'confirm-soft') G.toLobby();
      } else if (G.state === 'lobby') {
        if (a === 'confirm' || a === 'confirm-soft') G.start();
        else if (a === 'pause') G.toTitle();
        else if (a === 'assist') { if (set.mode !== 'time') lobby.set('assist', !set.assist); }
        else lobby.key(a);
      } else if (G.state === 'intro') {
        if (a === 'confirm' || a === 'confirm-soft' || a === 'pause') G.skipIntro();
      } else if (G.state === 'results') {
        if (a === 'confirm' || a === 'restart') G.again();
        else if (a === 'pause') G.toLobby();
      } else if (G.state === 'race' || G.state === 'countdown') {
        if (a === 'pause') G.setPaused(!G.paused);
        else if (G.paused && a === 'confirm') G.setPaused(false);
        else if (a === 'restart' && (G.paused || set.mode === 'time')) G.restart();
      } else if (G.state === 'finish') {
        if (a === 'confirm' && G.finishT > 1.2) showResults();
      }
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && !TEST && (G.state === 'race' || G.state === 'countdown')) G.setPaused(true);
    });
    root.addEventListener('resize', function () { if (G.state !== 'title' && G.state !== 'lobby' && G.state !== 'loading') hud.setTrack(G.track); });
    G.R.canvas.addEventListener('webglcontextlost', function (ev) {
      ev.preventDefault();
      G.lost = true;
      hud.fatal('그래픽 장치가 초기화됐어요. 페이지를 새로고침(F5 / ⌘R)해 주세요.');
    });
    // browsers only allow sound after a gesture: wake the audio engine on the first click / key press
    function wake() {
      audio.init(); audio.resume();
      if ((G.state === 'title' || G.state === 'lobby') && audio.ready && !G.titleMusic) { G.titleMusic = true; audio.musicStart(0); }
    }
    root.addEventListener('pointerdown', wake, { passive: true });
    root.addEventListener('keydown', wake);
  }
  function toggleFullscreen() {
    var d = document, el = d.documentElement;
    try {
      if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
      else {
        var rq = el.requestFullscreen || el.webkitRequestFullscreen;
        if (rq) { var pr = rq.call(el); if (pr && pr.catch) pr.catch(function () { /* denied */ }); }
      }
    } catch (e) { /* fullscreen unavailable */ }
  }

  // ================================================================= states
  G.newRace = function (attract) {
    var mode = attract ? 'speed' : (set.mode === 'gp' ? 'speed' : set.mode);
    G.race = new SD.Race(G.track, { laps: 3, difficulty: attract ? 1 : set.diff, assist: attract ? true : set.assist, mode: mode, racer: set.racer, seed: ((Math.random() * 1e9) | 0) + 1 });
    G.player = G.race.player;
    for (var i = 0; i < G.race.karts.length; i++) {
      G.race.karts[i].fx = { smoke: 0, spark: 0, flame: 0, dust: 0, skid: [null, null] };
    }
    G.fxAdd.clear(); G.fxAlpha.clear(); G.skid.clear();
    if (attract) {                                     // the field is already flying when the camera arrives
      G.race.time = 0; G.player.baseTop = G.player.topMult = 0.9;      // hang back a little: nobody parks in front of the lens
      for (i = 0; i < 270; i++) { G.race.update(1 / 60, null, true); G.race.events.length = 0; for (var e2 = 0; e2 < G.race.karts.length; e2++) G.race.karts[e2].events.length = 0; }
    }
    G.lights[0] = G.lights[1] = G.lights[2] = 0;
    G.countShown = 9; G.wrongT = 0; G.finishT = 0; G.confetti = 0; G.driftTip = false; G.lastRank = 0; G.rankT = 0; G.passT = 0; G.draftTip = false;
    cam.yaw = G.player.course; cam.y = G.player.y; cam.boost = 0; cam.roll = 0; cam.shake = 0; cam.pitch = 0;
    // time attack: record this run, chase the chosen one
    G.rec = !attract && mode === 'time' ? { t: 0, p: [] } : null;
    G.ghost = G.rec ? save.rival(G.map.id) : null; G.run = null;
    G.ghostPos = null; hud.ghost = null;
    hud.buildBoard(G.race.karts);
    hud.wrongWay(false);
  };

  function screens(on) {
    ['title', 'lobby', 'results', 'pause', 'hud', 'intro', 'count'].forEach(function (id) { if (id !== on) { if (TEST) hud.show(id, false); else hud.leave(id); } });
    if (on) hud.show(on, true);
  }
  /** The two grand prix cups: which five maps, in order. */
  G.cupOf = function () { return set.map >= 5 ? 1 : 0; };
  G.toTitle = function () {
    var stay = G.state === 'lobby';
    G.gp = null;
    if (stay) glide(1.3); else G.newRace(true);
    G.state = 'title'; G.paused = false;
    screens('title');
    if (!stay) { menuMusic(); G.fade = 0; }
  };
  function menuMusic() { G.titleMusic = false; if (audio.ready) { audio.musicStart(0); G.titleMusic = true; } }

  G.toLobby = function () {
    if (G.state === 'title' && G.mapIdx === set.map) { glide(1.3); enterLobby(); }
    else G.morph(0, enterLobby);
  };
  function enterLobby() {
    var fromTitle = G.state === 'title';
    G.gp = null; G.paused = false;
    audio.play('select');
    var moved = G.mapIdx !== set.map;
    if (moved) G.loadMap(set.map);
    if (!fromTitle || moved) { G.newRace(true); menuMusic(); }
    G.state = 'lobby';
    screens('lobby');
    lobby.paint();
  }

  /** Leave the lobby: grand prix starts at map 1, everything else on the chosen map. */
  G.start = function () {
    if (G.busy) return;
    if (set.mode === 'gp') G.gp = { i: 0, base: G.cupOf() * 5, pts: {} }; else G.gp = null;
    go(G.gp ? G.gp.base : set.map, true);
  };
  G.again = function () {
    if (G.gp) {
      if (G.gp.done) { G.toLobby(); return; }
      if (!G.gp.shown) { gpTable(); return; }
      G.gp.i++; go(G.gp.base + G.gp.i, true); return;
    }
    go(set.map, false);
  };
  G.restart = function () { go(G.mapIdx, false); };
  G.nextMap = function () { if (G.gp) return; lobby.set('map', SD.mod(set.map + 1, SD.MAPS.length)); go(set.map, true); };

  function go(i, intro) {
    audio.init(); audio.resume();
    audio.play('whoosh');
    G.busy = true;
    root.clearTimeout(mapTimer);
    G.morph(1, function () {
      G.busy = false;
      G.loadMap(i);
      if (G.gp) G.gp.shown = false;
      G.newRace(false);
      G.paused = false; G.fade = 1;
      if (intro) {
        G.state = 'intro'; G.introT = 0; G.introShot = 0;
        screens('intro');
        hud.intro(G.map, G.gp ? lobby.CUPS[G.cupOf()].name + ' ' + (G.gp.i + 1) + ' / 5' : modeName());
        audio.musicStart(0);
      } else countIn();
    });
  }
  function modeName() { for (var i = 0; i < 4; i++) if (lobby.MODES[i][0] === set.mode) return lobby.MODES[i][1]; }
  G.skipIntro = function () { if (G.state === 'intro' && G.introT > 0.25) endIntro(); };
  /** From the fly-by to the grid: glide there when it is close, dissolve when it is across the map. */
  function endIntro() {
    if (TEST) { countIn(); return; }
    if (G.busy) return;
    var p = G.player;
    if (Math.hypot(cam.eye[0] - p.x, cam.eye[2] - p.z) < 75) { glide(1.5); countIn(); return; }
    G.busy = true;
    G.morph(2, function () { G.busy = false; countIn(); }, true);
  }
  function countIn() {
    var solo = G.race.mode === 'time';
    G.state = 'countdown';
    screens('hud');
    hud.show('hud-items', G.race.mode === 'item');
    hud.show('hud-board', !solo); hud.show('hud-pos', !solo); hud.show('hud-gap', !solo); hud.show('hud-ta', solo); hud.show('hud-warn', false);
    hud.el['hud-pops'].innerHTML = '';
    hud.el['hud-mode'].innerHTML = solo ? '타임어택' : (G.gp ? lobby.CUPS[G.cupOf()].name + ' ' + (G.gp.i + 1) + '/5' : modeName()) + (set.assist ? '' : ' <b>AI 봐주기 끔</b>');
    if (solo) {
      var h = '', r = save.rec(G.map.id);
      for (var i = 3; i >= 0; i--) h += '<div><i style="background:' + save.MEDALS[i + 1].c + '"></i>' + save.MEDALS[i + 1].n + '<b>' + SD.fmtTime(G.map.medals[i]) + '</b></div>';
      hud.el['hud-ta'].innerHTML = h + '<div class="me"><i></i>내 최고<b>' + (r.ta ? SD.fmtTime(r.ta) : '--:--.--') + '</b></div>' + (G.ghost ? '<div class="gh"><i></i>' + G.ghost.label + '<b>' + SD.fmtTime(G.ghost.t) + '</b></div>' : '') + '<div class="dl" id="ta-d"></div>';
    }
    hud.setTrack(G.track);
    hud.update(G.race, G.player, 0);
    audio.musicStart(0);
  }

  G.setPaused = function (p) {
    if (G.state !== 'race' && G.state !== 'countdown') p = false;
    G.paused = p;
    hud.show('pause', p);
    if (p) { audio.musicPause(true); audio.update({ on: false, speed: 0, throttle: 0, boost: 0, drift: 0, offroad: false, charge: -1 }); }
    else { audio.musicPause(false); G.lastNow = performance.now(); }
    audio.play('click');
  };

  function css(c) { return SD.css(SD.hex(c)); }
  function showResults() {
    if (G.state === 'results') return;
    G.state = 'results';
    var res = G.race.results(), pos = 1, i, r = save.rec(G.map.id), foot = '', best = G.player.bestLap, solo = G.race.mode === 'time', t0 = res[0].time;
    for (i = 0; i < res.length; i++) if (res[i].isPlayer) pos = res[i].pos;
    screens(null);
    if (isFinite(best) && !(r.lap <= best)) { r.lap = best; foot = '베스트 랩 <b>' + SD.fmtTime(best) + '</b> 신기록!'; }
    else foot = '베스트 랩 <b>' + SD.fmtTime(best) + '</b>';
    if (solo) { taResults(r, foot); save.write(); return; }
    if (pos === 1) r.win = (r.win || 0) + 1;
    save.write();
    if (G.gp) {
      var P = [10, 8, 6, 5, 4, 3, 2, 1];
      res.forEach(function (q) { q.pts = P[q.pos - 1]; G.gp.pts[q.id] = (G.gp.pts[q.id] || 0) + q.pts; });
      G.gp.lastBest = G.gp.lastBest || {};
    }
    hud.results({
      pos: pos + '위', title: pos === 1 ? '우승! 완벽한 드리프트!' : (pos <= 3 ? '시상대에 올랐어요!' : (pos <= 5 ? '조금만 더!' : '다음엔 잡는다!')),
      sub: G.map.name + ' · AI ' + SD.DIFFICULTY[set.diff].label + (set.assist ? '' : ' · 봐주기 없이 달렸어요'),
      rows: res.map(function (q) { return { pos: q.pos, name: q.name, me: q.isPlayer, color: css(q.color), sub: G.gp ? '+' + q.pts + '점' : (q.pos > 1 ? '+' + (q.time - t0).toFixed(2) : ''), right: SD.fmtTime(q.time) }; }),
      foot: foot, medal: pos <= 3 ? { c: ['#ffc928', '#c9d3e0', '#d98a4e'][pos - 1] } : null,
      next: !G.gp, again: G.gp ? '점수 보기' : '한 판 더!'
    });
    if (pos <= 3) audio.play('medal', 1, 0.3);
  }
  function taResults(r, foot) {
    var t = G.player.finishTime, old = r.ta, md = save.medal(G.map, t), rec = !(old <= t), g = G.ghost, l = save.runs(G.map.id), place;
    G.run = { t: t, car: G.player.racerIdx, n: G.rec.p.length / 5, g: save.pack(G.rec.p) };
    place = save.addRun(G.map.id, G.run);
    if (rec) r.ta = t;
    var rows = G.player.lapTimes.map(function (l, i) { return { pos: i + 1, name: (i + 1) + '번째 바퀴', color: css(G.player.racer.primary), me: l === G.player.bestLap, right: SD.fmtTime(l), sub: l === G.player.bestLap ? '가장 빨라요' : '' }; });
    for (var i = 3; i >= 0; i--) rows.push({ pos: '★', name: save.MEDALS[i + 1].n, color: save.MEDALS[i + 1].c, cls: t <= G.map.medals[i] ? 'got' : 'no', sub: t <= G.map.medals[i] ? '달성' : (t - G.map.medals[i]).toFixed(2) + '초 남음', right: SD.fmtTime(G.map.medals[i]) });
    hud.results({
      pos: SD.fmtTime(t), title: rec ? (old ? (old - t).toFixed(2) + '초 줄였어요!' : '첫 기록!') : place ? '내 기록 ' + place + '위!' : '10위까지 ' + (t - l[l.length - 1].t).toFixed(2) + '초',
      sub: G.map.name + ' · 타임어택' + (g ? ' · ' + g.label + (g.t > t ? '을 ' + (g.t - t).toFixed(2) + '초 차이로 이겼어요!' : '에 ' + (t - g.t).toFixed(2) + '초 졌어요') : place ? ' · 이제 이 기록과 붙을 수 있어요' : ''), rows: rows, foot: foot,
      medal: md ? save.MEDALS[md] : null, next: true, share: true, again: '다시 도전!'
    });
    listHtml = null; saveButton();
    if (md) audio.play('medal', 1, 0.3);
  }
  // ---- keeping the run that just ended
  var listHtml = null;                                           // the lap table, put aside while the player picks which kept run to replace
  function saveButton() {
    var b = hud.el['btn-save'], done = save.isSaved(G.map.id, G.run);
    b.firstChild.nodeValue = done ? '저장했어요' : listHtml !== null ? '저장 취소' : '기록 저장'; b.disabled = done;
  }
  function closeSwap() { if (listHtml !== null) { hud.el['res-list'].innerHTML = listHtml; listHtml = null; } }
  function keepRun() {
    if (!G.run || G.gp || set.mode !== 'time' || save.isSaved(G.map.id, G.run)) return;
    if (listHtml !== null) closeSwap();
    else if (lobby.keepRun(G.map.id, G.run) === 'full') {
      listHtml = hud.el['res-list'].innerHTML;
      hud.el['res-list'].innerHTML = '<p class="swap-h">저장한 기록 10개가 꽉 찼어요. 이번 기록과 바꿀 기록을 골라 주세요</p><div class="ghosts">' + save.saved(G.map.id).map(function (r, i) { return '<button data-v="' + r.id + '"><span>' + (i + 1) + '위</span><b>' + SD.fmtTime(r.t) + '</b></button>'; }).join('') + '</div>';
    }
    saveButton();
  }
  function swapRun(v) { if (listHtml === null || !G.run) return; lobby.keepRun(G.map.id, G.run, +v); closeSwap(); saveButton(); }
  function gpTable() {
    var g = G.gp, last = g.i === 4, cup = G.cupOf(), ks = G.race.karts.slice().sort(function (a, b) { return g.pts[b.index] - g.pts[a.index]; }), pos = 1;
    g.shown = true; g.done = last;
    ks.forEach(function (k, i) { if (k.isPlayer) pos = i + 1; });
    if (last) { if (!save.d.cups[cup] || pos < save.d.cups[cup]) save.d.cups[cup] = pos; save.write(); G.confetti = pos <= 3 ? 6 : 0; if (pos <= 3) audio.play('finish'); }
    hud.results({
      pos: pos + '위', title: last ? (pos === 1 ? lobby.CUPS[cup].name + ' 우승!' : lobby.CUPS[cup].name + ' 끝!') : '중간 순위', sub: last ? '맵 5개를 다 달렸어요' : (g.i + 1) + ' / 5 · 다음은 ' + SD.MAPS[g.base + g.i + 1].name,
      rows: ks.map(function (k, i) { return { pos: i + 1, name: k.name, me: k.isPlayer, color: css(k.racer.primary), right: g.pts[k.index] + '점' }; }),
      medal: pos <= 3 ? { c: ['#ffc928', '#c9d3e0', '#d98a4e'][pos - 1] } : null, again: last ? '끝내기' : '다음 맵으로!', next: false, noQuit: false
    });
    audio.play('select');
  }

  // ================================================================= simulation
  G.tick = function (dt) {
    G.time += dt;
    G.fade = Math.min(1, G.fade + dt * 1.6);
    var inp = input.poll(), race = G.race, p = G.player, st = G.state, i;

    var menu = st === 'title' || st === 'lobby';
    if (menu && race.player.finished && !queue.length) { G.morph(0, function () { G.newRace(true); }); race = G.race; p = G.player; }
    if (st === 'intro') { G.introT += dt; if (G.introT > 4.6) { endIntro(); st = G.state; } }
    if (st !== 'loading' && st !== 'intro') {
      var before = race.time;
      // physics in small steps for stability at any frame rate
      var steps = Math.max(1, Math.ceil(dt / (1 / 100))), h = dt / steps;
      for (i = 0; i < steps; i++) {
        race.update(h, inp, G.autopilot || menu);
        if (i === 0) { inp.boost = false; inp.item = false; }
      }
      if (st === 'countdown') countdown(before, race.time, inp);
    }
    if (menu) {
      for (i = 0; i < race.karts.length; i++) kartEvents(race.karts[i]);
    } else if (st === 'race' || st === 'finish' || st === 'results') {
      for (i = 0; i < race.karts.length; i++) kartEvents(race.karts[i]);
      raceEvents();
      // first-timer nudge: explain drifting on the way into the hairpin
      if (p.drifting) G.everDrifted = true;
      if (st === 'race' && !G.everDrifted && !G.driftTip && !G.autopilot) {
        var toT2 = G.track.delta(G.track.sOf(G.map.id === 'snow' ? 't2' : (G.map.id === 'cape' ? 't2' : 't1'), 0), p.s);
        if (toT2 > 8 && toT2 < 55) { G.driftTip = true; hud.tip('코너에서 SPACE + 방향키 = 드리프트!'); }
      }
      if (st === 'race' && G.lights[0] === 2 && G.time - G.goAt > 2.4) G.lights[0] = G.lights[1] = G.lights[2] = 0;
      // wrong way?
      var ti = p.ti, fwd = Math.cos(p.course - G.track.hd[ti]);
      if (st === 'race' && fwd < -0.35 && Math.abs(p.speed) > 2) G.wrongT += dt; else G.wrongT = 0;
      hud.wrongWay(G.wrongT > 1.0);
    }
    if (st === 'race' || st === 'finish') taStep(race, p, dt);
    if (st === 'race') { rankWatch(race, p, dt); ghostTip(race, p); }
    ambient(dt);
    if (st === 'finish') {
      G.finishT += dt;
      celebrate(dt);
      if (G.finishT > 5.2) showResults();
    } else if (st === 'results') {
      celebrate(dt);
    }
    for (i = 0; i < race.karts.length; i++) race.karts[i].events.length = 0;
    race.events.length = 0;

    G.fxAdd.update(dt); G.fxAlpha.update(dt);
    updateCamera(dt);
    buildDraws(dt);

    var onStraight = Math.abs(G.track.delta(p.s, G.track.sOf('main', 0.5))) < 70;
    G.crowd = SD.damp(G.crowd, (st === 'finish' || st === 'results') ? 1.25 : (onStraight || st === 'countdown' ? 1.0 : 0.55), 2, dt);

    if (!menu && st !== 'intro') hud.update(race, p, dt);
    var racing = (st === 'race' || st === 'countdown' || st === 'finish') && !G.paused;
    audio.update({
      on: racing, speed: Math.abs(p.speed) / C.topSpeed, throttle: st === 'finish' ? 0.2 : inp.throttle, boost: cam.boost,
      drift: p.drifting && p.grounded ? SD.clamp01(0.45 + Math.abs(p.slip)) : 0, offroad: p.offroad,
      charge: p.drifting && st === 'race' ? (p.stock >= C.maxStock ? 1 : p.gauge) : -1
    });
  };

  /** Time attack: sample the run, and move the chosen ghost. */
  function taStep(race, p, dt) {
    if (race.mode !== 'time') return;
    if (G.rec && !p.finished) {
      while (G.rec.t <= race.time) { G.rec.p.push(Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100, Math.round(p.z * 100) / 100, Math.round((p.course + p.slip) * 1000) / 1000, Math.round(p.dist)); G.rec.t += 1 / save.HZ; }
    }
    var g = G.ghost;
    if (!g) return;
    var f = Math.max(0, race.time) * save.HZ, i = Math.floor(f), n = g.p.length / 5;
    if (i >= n - 1) { G.ghostPos = hud.ghost = null; }
    else {
      var a = i * 5, b = a + 5, q = f - i;
      G.ghostPos = hud.ghost = { x: curve(g.p, a, n, q), y: SD.lerp(g.p[a + 1], g.p[b + 1], q), z: curve(g.p, a + 2, n, q), yaw: g.p[a + 3] + SD.wrapAngle(g.p[b + 3] - g.p[a + 3]) * q, dist: SD.lerp(g.p[a + 4], g.p[b + 4], q) };
      var e = document.getElementById('ta-d');
      G.dT = (G.dT || 0) + dt;
      if (e && G.dT > 0.25 && !p.finished) {
        G.dT = 0;
        var gap = (G.ghostPos.dist - p.dist) / Math.max(14, Math.abs(p.speed));
        e.textContent = g.label + '과 ' + (gap > 0 ? '+' : '−') + Math.abs(gap).toFixed(1) + '초'; e.className = 'dl ' + (gap > 0 ? 'bad' : 'good');
      }
    }
  }
  /** Smooth path through the samples (Catmull-Rom). */
  function curve(p, i, n, q) {
    var b = p[i], c = p[i + 5], a = i >= 5 ? p[i - 5] : b * 2 - c, d = i + 10 < n * 5 ? p[i + 10] : c * 2 - b;
    return b + 0.5 * q * (c - a + q * (2 * a - 5 * b + 4 * c - d + q * (3 * (b - c) + d - a)));
  }
  /** Ghost town: tell a first-timer how to fight back while the first ghost is still ahead. */
  function ghostTip(race, p) {
    if (G.shooTip || !race.hazards || p.finished || race.time < 3) return;
    race.hazards.list.forEach(function (h) { var a = G.track.delta(h.s, p.s); if (h.kind === 'ghost' && a > 20 && a < 80 && !G.shooTip) { G.shooTip = true; hud.tip('유령은 부스터로 들이받으면 도망가요!'); } });
  }
  /** Overtakes, both ways. A place has to hold for a moment before it is called out. */
  function rankWatch(race, p, dt) {
    if (race.karts.length < 2) return;
    G.passT -= dt;
    if (race.time < 2.5) { G.lastRank = p.rank; return; }
    if (p.rank === G.lastRank) { G.rankT = 0; return; }
    G.rankT += dt;
    if (G.rankT < 0.35) return;
    if (p.rank < G.lastRank) { hud.pop(p.rank === 1 ? '선두!' : p.rank + '위로 추월!', p.rank === 1 ? 'gold' : 'good'); audio.play('pass'); }
    else if (G.passT <= 0) { hud.pop(race.order[p.rank - 2].name + '에게 따라잡혔어요', 'bad'); audio.play('passed'); G.passT = 2; }
    G.lastRank = p.rank; G.rankT = 0;
  }
  var LEAF = [[0.9, 0.33, 0.16], [0.95, 0.55, 0.14], [0.84, 0.23, 0.15], [0.97, 0.72, 0.2]];
  /** Weather around the camera plus smoke, fire and lava bubbles at fixed spots. */
  function ambient(dt) {
    var w = G.map.weather, e = cam.eye, t = cam.target, dx = t[0] - e[0], dz = t[2] - e[2], l = Math.hypot(dx, dz) || 1, n, q, x, z, i;
    dx /= l; dz /= l;
    G.amb = (G.amb || 0) + dt * (w === 'snow' ? 150 : (w === 'leaf' ? 26 : ({ ember: 34, sand: 90, sprinkle: 22, firefly: 16, wisp: 14 }[w] || 0)));
    var v = G.state === 'race' ? G.player.speed : 0;
    for (n = Math.min(12, Math.floor(G.amb)), G.amb -= Math.floor(G.amb); n > 0; n--) {
      var fr = rnd(2, 40) + v * 0.8, sd = rnd(-24, 24);
      x = e[0] + dx * fr - dz * sd; z = e[2] + dz * fr + dx * sd;
      if (w === 'snow') G.fxAlpha.spawn(x, e[1] + rnd(1, 12), z, rnd(-2.4, 0.6), rnd(-4.5, -2.4), rnd(-1.2, 1.2), rnd(2, 3.4), rnd(0.05, 0.13), 0.08, 1, 1, 1, 0.95, 3, 0, 0);
      else if (w === 'leaf') { q = LEAF[(Math.random() * 4) | 0]; G.fxAlpha.spawn(x, e[1] + rnd(2, 10), z, rnd(-2.5, 1), rnd(-1.6, -0.6), rnd(-1.5, 1.5), rnd(3, 5), 0.15, 0.15, q[0], q[1], q[2], 1, 2, 0, 0); }
      else if (w === 'sand') G.fxAlpha.spawn(x, G.world.heightAt(x, z) + rnd(0, 3) * rnd(0.2, 1), z, rnd(9, 17), rnd(-0.4, 0.8), rnd(2, 6), rnd(0.8, 1.6), rnd(0.08, 0.2), rnd(0.3, 1.1), 0.94, 0.76, 0.48, rnd(0.2, 0.45), 0, 0, 0);
      else if (w === 'sprinkle') { q = CONF[(Math.random() * CONF.length) | 0]; G.fxAlpha.spawn(x, e[1] + rnd(2, 11), z, rnd(-0.8, 0.8), rnd(-1.8, -0.9), rnd(-0.8, 0.8), rnd(3, 5), 0.11, 0.11, q[0], q[1], q[2], 1, 2, 0, 0); }
      else if (w === 'firefly') G.fxAdd.spawn(x, G.world.heightAt(x, z) + rnd(0.6, 5), z, rnd(-1, 1), rnd(-0.4, 0.8), rnd(-1, 1), rnd(1.5, 3), 0.14, 0.04, 0.85, 1, 0.35, 0.9, 3, 0, 0);
      else if (w === 'wisp') G.fxAdd.spawn(x, G.world.heightAt(x, z) + rnd(0.4, 4), z, rnd(-0.8, 0.8), rnd(0.4, 1.4), rnd(-0.8, 0.8), rnd(2, 3.6), rnd(0.2, 0.45), 0.05, 0.4, 1, 0.65, 0.5, 3, 0, 0);
      else G.fxAdd.spawn(x, G.world.heightAt(x, z) + rnd(0, 4), z, rnd(-1.4, 1.4), rnd(1.2, 4.5), rnd(-1.4, 1.4), rnd(1.4, 3), rnd(0.05, 0.12), 0.02, 1, rnd(0.35, 0.65), 0.12, 1, 3, 0, 0);
    }
    var f = G.world.fxPoints;
    for (i = 0; i < f.length; i++) {
      var p = f[i], d = Math.hypot(p.x - e[0], p.z - e[2]);
      if (p.kind !== 'crater' && d > 130) continue;
      p.acc += dt * ({ chimney: 5, fire: 22, bubble: 5, crater: 7, mist: 16 })[p.kind];
      while (p.acc >= 1) {
        p.acc -= 1;
        if (p.kind === 'chimney') G.fxAlpha.spawn(p.x, p.y, p.z, rnd(-0.6, 0.2), rnd(1.4, 2.4), rnd(-0.3, 0.3), rnd(2, 3.2), 0.4, 1.7, 0.86, 0.88, 0.92, 0.45, 0, 0.2, 0);
        else if (p.kind === 'mist') G.fxAlpha.spawn(p.x + rnd(-4, 4), p.y, p.z + rnd(-4, 4), rnd(-1, 1), rnd(1, 2.6), rnd(-1, 1), rnd(1.2, 2.2), 1, 3.6, 0.88, 0.98, 0.98, 0.35, 0, 0.3, 0);
        else if (p.kind === 'fire') G.fxAdd.spawn(p.x + rnd(-0.2, 0.2), p.y, p.z + rnd(-0.2, 0.2), rnd(-0.4, 0.4), rnd(1.5, 3.4), rnd(-0.4, 0.4), rnd(0.25, 0.6), rnd(0.35, 0.6), 0.05, 1, rnd(0.35, 0.65), 0.1, 0.6, 3, 0.5, 0);
        else if (p.kind === 'bubble') G.fxAdd.spawn(p.x + rnd(-2, 2), p.y, p.z + rnd(-2, 2), rnd(-0.8, 0.8), rnd(3, 7), rnd(-0.8, 0.8), rnd(0.5, 1), 0.22, 0.05, 1, 0.5, 0.12, 1, 3, 0, 10);
        else {
          G.fxAlpha.spawn(p.x + rnd(-18, 18), p.y, p.z + rnd(-18, 18), rnd(4, 9), rnd(9, 17), rnd(1, 5), rnd(5, 8), 16, 52, 0.16, 0.11, 0.12, 0.7, 0, 0.05, 0);
          G.fxAdd.spawn(p.x + rnd(-14, 14), p.y, p.z + rnd(-14, 14), rnd(-14, 14), rnd(26, 52), rnd(-14, 14), rnd(2, 3.6), 2.6, 0.8, 1, 0.42, 0.1, 1, 3, 0, 17);
        }
      }
    }
  }

  function countdown(t0, t1, inp) {
    var n = Math.ceil(-t1);                       // 3, 2, 1 while waiting, 0 at GO
    if (t1 >= 0) {
      G.lights[0] = G.lights[1] = G.lights[2] = 2;
      hud.count('GO!', true);
      audio.play('go');
      audio.musicStart(1);                           // the tune proper kicks in on GO
      G.state = 'race';
      G.goAt = G.time;
      // rocket start: throttle pressed just before the lights go green
      var since = performance.now() - input.throttleDownAt;
      if (!G.autopilot && inp.throttle > 0.5 && since >= 0 && since < 430) {
        G.player.boostT = C.startBoostTime;
        hud.message('로켓 스타트!', 'gold');
        hud.flash(true);
        audio.play('rocket');
        cam.shake = 0.5;
      }
      return;
    }
    if (n <= 3 && n !== G.countShown) {
      G.countShown = n;
      hud.count(String(n), false);
      audio.play('beep');
      G.lights[0] = n <= 3 ? 1 : 0; G.lights[1] = n <= 2 ? 1 : 0; G.lights[2] = n <= 1 ? 1 : 0;
      if (n === 3) hud.tip('신호가 바뀌기 직전에 ↑ 를 누르면 로켓 스타트!');
    }
  }

  function raceEvents() {
    var ev = G.race.events, p = G.player, q;
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i];
      if (e.type === 'bump') {
        if (e.a === p || e.b === p) { audio.play('bump'); cam.shake = Math.max(cam.shake, 0.25); }
        var mx = (e.a.x + e.b.x) / 2, mz = (e.a.z + e.b.z) / 2;
        for (q = 0; q < 6; q++) G.fxAdd.spawn(mx, e.a.y + 0.5, mz, rnd(-5, 5), rnd(1, 5), rnd(-5, 5), rnd(0.2, 0.4), 0.1, 0.02, 1, 0.8, 0.4, 1, 1, 1, 12, e.a.y);
      } else if (e.type === 'lap' && e.kart === p) {
        if (e.lap === G.race.laps) {
          hud.message('FINAL LAP!', 'pink', '랩 타임 ' + SD.fmtTime(e.time));
          audio.play('final'); audio.musicLevel(2, 1.08);
        } else {
          hud.message('LAP ' + e.lap, '', '랩 타임 ' + SD.fmtTime(e.time));
          audio.play('lap');
        }
      } else if (e.type === 'boom') {
        for (q = 0; q < 26; q++) G.fxAdd.spawn(e.x, e.y, e.z, rnd(-9, 9), rnd(1, 9), rnd(-9, 9), rnd(0.25, 0.6), rnd(0.4, 0.8), 0.05, 1, rnd(0.4, 0.8), 0.2, 1, 3, 2, 8);
        if (Math.hypot(e.x - p.x, e.z - p.z) < 60) audio.play('boom');
      } else if (e.type === 'itemHit') {
        if (e.by === p && e.kart !== p) { hud.pop(e.blocked ? e.kart.name + ((e.kart.name.charCodeAt(e.kart.name.length - 1) - 44032) % 28 ? '이' : '가') + ' 막았어요' : e.kart.name + ' 명중!', e.blocked ? '' : 'gold'); if (!e.blocked) audio.play('nice'); }
        else if (e.kart === p && !e.blocked) hud.pop(e.how === 'peel' ? '기름 밟았다!' : e.by.name + '의 로켓!', 'bad');
      } else if (e.type === 'finish' && e.kart === p) {
        glide(1.4); G.state = 'finish'; G.finishT = 0;
        hud.message(G.race.mode === 'time' ? SD.fmtTime(e.time) : (e.pos === 1 ? '1등 골인!' : 'FINISH!'), 'gold', G.race.mode === 'time' ? '완주!' : e.pos + '위 · ' + SD.fmtTime(e.time));
        hud.flash(true);
        audio.musicStop(0.5);
        cam.shake = 0.3;
        audio.play('finish');
        cam.orbit = 0;
        G.confetti = 3.2;
      }
    }
  }

  function kartEvents(k) {
    var ev = k.events, isP = k.isPlayer && G.state !== 'title' && G.state !== 'lobby', i, q;
    for (i = 0; i < ev.length; i++) {
      var e = ev[i];
      switch (e.type) {
        case 'driftStart': if (isP) audio.play('driftStart'); break;
        case 'stock':
          if (isP) {
            audio.play('stock'); hud.flash(true);
            if (!G.hintShown) { G.hintShown = true; hud.message('부스터 충전 완료!', 'gold', 'SHIFT 를 눌러 발사!'); }
          }
          for (q = 0; q < 22; q++) {
            var a = q / 22 * SD.TAU;
            G.fxAdd.spawn(k.x, k.y + 0.7, k.z, Math.sin(a) * 7 + Math.sin(k.course) * k.speed, rnd(0.5, 2.5), Math.cos(a) * 7 + Math.cos(k.course) * k.speed,
              0.42, 0.34, 0.05, 1, 0.85, 0.3, 1, 3, 2.5, 0);
          }
          break;
        case 'boost':
          if (isP) { audio.play('boost'); hud.flash(false); cam.shake = Math.max(cam.shake, 0.55); }
          burstBehind(k, 34, 0.45, 0.85, 1.0);
          break;
        case 'driftEnd':
          if (isP && G.state === 'race' && e.v > 1.0 && k.spinT <= 0) { hud.pop(e.v > 2.3 ? '완벽한 드리프트!' : (e.v > 1.6 ? '멋진 드리프트!' : '굿 드리프트'), e.v > 2.3 ? 'gold' : (e.v > 1.6 ? 'good' : '')); if (e.v > 1.6) audio.play('nice'); }
          break;
        case 'dino': if (isP) hud.pop('공룡이랑 쾅!', 'bad'); break;
        case 'spook': if (isP) { hud.pop(e.stole ? '부스터 도둑맞음! 다음 유령을 부스터로 받아요' : '게이지 도둑맞음! 다음 유령을 부스터로 받아요', 'bad'); audio.play('spook'); hud.spinFx(); }
          for (q = 0; q < 16; q++) G.fxAdd.spawn(k.x, k.y + 1, k.z, rnd(-5, 5), rnd(1, 6), rnd(-5, 5), rnd(0.4, 0.9), 0.4, 0.05, 0.5, 1, 0.7, 1, 3, 1, 0);
          break;
        case 'shoo': if (isP) { hud.pop(e.back >= 1 ? '유령 퇴치! 부스터 되찾음' : e.back > 0.05 ? '유령 퇴치! 게이지 되찾음' : '유령 퇴치!', 'gold'); audio.play('shoo'); cam.shake = Math.max(cam.shake, 0.3); }
          for (q = 0; q < 24; q++) G.fxAdd.spawn(k.x, k.y + 1.2, k.z, rnd(-7, 7), rnd(2, 9), rnd(-7, 7), rnd(0.5, 1), 0.45, 0.05, 0.5, 1, 0.75, 1, 3, 1, 0);
          break;
        case 'jump': if (isP && e.how === 'twister') { hud.pop('회오리 탔다!', 'gold'); audio.play('whoosh'); } if (isP) { audio.play(e.how === 'jelly' ? 'boing' : 'jump'); if (!G.everTrick) hud.tip('지금 SPACE! 묘기를 부리면 착지할 때 빨라져요'); }
          for (q = 0; q < 10; q++) G.fxAlpha.spawn(k.x + rnd(-0.8, 0.8), k.y, k.z + rnd(-0.8, 0.8), rnd(-2, 2), rnd(0.5, 2), rnd(-2, 2), rnd(0.4, 0.8), 0.3, 1.3, 0.95, 0.95, 0.95, 0.4, 0, 1.4, 0);
          break;
        case 'trick': if (isP) { G.everTrick = true; audio.play('trick'); }
          for (q = 0; q < 18; q++) { var ta = q / 18 * SD.TAU; G.fxAdd.spawn(k.x, k.y + 0.7, k.z, Math.sin(ta) * 5 + Math.sin(k.course) * k.speed, rnd(-1, 2), Math.cos(ta) * 5 + Math.cos(k.course) * k.speed, 0.5, 0.26, 0.04, rnd(0.4, 1), rnd(0.5, 1), 1, 1, 3, 1.5, 0); }
          break;
        case 'trickLand': if (isP) { audio.play('trickLand'); hud.flash(true); hud.pop('묘기 성공! 가속', 'gold'); cam.shake = Math.max(cam.shake, 0.45); } burstBehind(k, 26, 1.0, 0.8, 0.3); break;
        case 'draft': if (isP) { audio.play('draft'); if (G.state === 'race') hud.pop('앞차 바람 탔다!', 'cyan'); } break;
        case 'box': if (isP) audio.play('box');
          for (q = 0; q < 16; q++) { var bc = CONF[(Math.random() * CONF.length) | 0]; G.fxAlpha.spawn(e.x, e.y, e.z, rnd(-6, 6) + Math.sin(k.course) * k.speed * 0.6, rnd(1, 7), rnd(-6, 6) + Math.cos(k.course) * k.speed * 0.6, rnd(0.5, 0.9), 0.2, 0.1, bc[0], bc[1], bc[2], 1, 2, 1, 12, k.y); }
          break;
        case 'got': if (isP) audio.play('got'); break;
        case 'item':
          if (isP || e.id === 'bolt') audio.play(e.id === 'turbo' ? 'boost' : e.id);
          if (e.id === 'bolt' && G.state === 'race') { hud.flash(false); if (!isP) hud.pop(k.name + '의 번개!', 'bad'); }
          if (isP && e.id === 'missile') hud.pop(e.target ? e.target.name + '에게 발사!' : '앞에 아무도 없어요', '');
          break;
        case 'block': if (isP) { audio.play('block'); hud.pop('방패로 막았다!', 'cyan'); } burstBehind(k, 24, 0.4, 0.9, 1); break;
        case 'spin': if (isP) { audio.play('spin'); cam.shake = 0.9; hud.spinFx(); }
          for (q = 0; q < 20; q++) G.fxAlpha.spawn(k.x, k.y + 0.6, k.z, rnd(-4, 4), rnd(1, 4), rnd(-4, 4), rnd(0.5, 1), 0.4, 1.7, 0.9, 0.9, 0.92, 0.5, 0, 1.4, 0);
          break;
        case 'shrink': if (isP) { hud.pop('작아졌어요…', 'bad'); hud.spinFx(); }
          for (q = 0; q < 14; q++) G.fxAdd.spawn(k.x + rnd(-0.4, 0.4), k.y + q * 0.7, k.z + rnd(-0.4, 0.4), 0, -4, 0, rnd(0.2, 0.45), 0.5, 0.1, 0.75, 0.6, 1, 1, 3, 0, 0);
          break;
        case 'kick': if (isP) audio.play('kick'); burstBehind(k, 10, 1.0, 0.6, 0.25); break;
        case 'pad': if (isP) { audio.play('pad'); hud.flash(false); cam.shake = Math.max(cam.shake, 0.3); } burstBehind(k, 16, 0.3, 0.95, 1.0); break;
        case 'wall':
          if (isP) { audio.play('wall', e.v); cam.shake = Math.max(cam.shake, 0.35 + e.v * 0.6); }
          for (q = 0; q < 10 + e.v * 14; q++) {
            G.fxAdd.spawn(e.x, k.y + rnd(0.2, 0.8), e.z, rnd(-6, 6) + Math.sin(k.course) * k.speed * 0.5, rnd(1, 6), rnd(-6, 6) + Math.cos(k.course) * k.speed * 0.5,
              rnd(0.25, 0.5), 0.1, 0.02, 1, rnd(0.6, 0.9), 0.3, 1, 1, 0.8, 14, k.y);
          }
          for (q = 0; q < 4; q++) G.fxAlpha.spawn(e.x, k.y + 0.5, e.z, rnd(-2, 2), rnd(0.5, 2), rnd(-2, 2), rnd(0.5, 0.9), 0.4, 1.6, 0.9, 0.9, 0.9, 0.4, 0, 1.5, -0.5);
          break;
        case 'land': if (isP && e.v > 3) audio.play('land'); break;
        default: break;
      }
    }
  }
  function burstBehind(k, n, r, g, b) {
    var hx = Math.sin(k.course + k.slip), hz = Math.cos(k.course + k.slip), vx = Math.sin(k.course) * k.speed, vz = Math.cos(k.course) * k.speed;
    for (var q = 0; q < n; q++) {
      G.fxAdd.spawn(k.x - hx * 1.4 + rnd(-0.3, 0.3), k.y + 0.6 + rnd(-0.1, 0.2), k.z - hz * 1.4 + rnd(-0.3, 0.3),
        vx * 0.6 - hx * rnd(2, 9) + rnd(-3, 3), rnd(-0.5, 3), vz * 0.6 - hz * rnd(2, 9) + rnd(-3, 3), rnd(0.2, 0.5), rnd(0.3, 0.6), 0.04, r, g, b, 1, 3, 2, 0);
    }
  }
  var CONF = [[1, 0.25, 0.3], [1, 0.8, 0.15], [0.25, 0.85, 1], [0.45, 0.95, 0.4], [1, 0.45, 0.8], [1, 1, 1], [0.6, 0.45, 1]];
  function celebrate(dt) {
    if (G.confetti <= 0) return;
    G.confetti -= dt;
    var p = G.player, n = Math.round(dt * 150);
    for (var q = 0; q < n; q++) {
      var c = CONF[(Math.random() * CONF.length) | 0];
      G.fxAlpha.spawn(p.x + rnd(-9, 9), p.y + rnd(6, 10), p.z + rnd(-9, 9), rnd(-2, 2) + Math.sin(p.course) * p.speed * 0.8, rnd(-1, 2), rnd(-2, 2) + Math.cos(p.course) * p.speed * 0.8,
        rnd(2.2, 3.6), 0.16, 0.16, c[0], c[1], c[2], 1, 2, 0.9, 3.2, p.y + 0.05);
    }
  }

  // ================================================================= camera
  var P0 = [0, 0, 0], P1 = [0, 0, 0];
  /** Three sweeping shots of the circuit before the lights. */
  function introCam() {
    var T = G.track, u = G.introT / 4.6, want = Math.min(2, Math.floor(u * 3));
    if (want !== G.introShot && !(tr && tr.inside)) {      // next shot: dissolve while the last one keeps flying
      if (TEST) G.introShot = want; else if (!queue.length) G.morph(2, function () { G.introShot = want; }, true);
    }
    var sh = G.introShot, f = u * 3 - sh, ff = SD.clamp01(f), e = cam.eye, q = cam.target;
    var bits = [[0.34, 60, 9, 30, 15], [0.66, 70, -10, 22, 11], [0.985, -34, 5, 15, 4]][sh], s = T.length * bits[0] + f * bits[1];
    T.pointAt(SD.mod(s, T.length), bits[2] * 1.2, P0); T.pointAt(SD.mod(s + (sh === 2 ? 26 : 34), T.length), 0, P1);
    e[0] = P0[0]; e[2] = P0[2]; e[1] = Math.max(P0[1] + SD.lerp(bits[3], bits[4], ff * ff * (3 - 2 * ff)), G.world.heightAt(P0[0], P0[2]) + 2.5);
    q[0] = P1[0]; q[1] = P1[1] + 1.5; q[2] = P1[2];
    cam.fov = 58 * DEG; cam.roll = Math.sin(u * 5) * 0.03;
    cam.focus[0] = P1[0]; cam.focus[1] = P1[1]; cam.focus[2] = P1[2];
  }
  /** Fly the camera from where it is now to wherever the next state wants it, instead of cutting. */
  function glide(sec) {
    if (TEST) return;
    var p = G.player;
    cam.from = [cam.eye[0] - p.x, cam.eye[1] - p.y, cam.eye[2] - p.z, cam.target[0] - p.x, cam.target[1] - p.y, cam.target[2] - p.z];
    cam.fromFov = cam.vf || cam.fov; cam.glT = 0; cam.glD = sec;
  }
  function updateCamera(dt) {
    camPose(dt);
    cam.vf = cam.fov;
    if (!(cam.glD > 0)) return;
    cam.glT += dt;
    var u = cam.glT / cam.glD, p = G.player, F = cam.from, i, P = [p.x, p.y, p.z];
    if (u >= 1) { cam.glD = 0; return; }
    u = u * u * u * (u * (u * 6 - 15) + 10);
    // swing round the kart rather than through it: blend angle, distance and height
    var ex = cam.eye[0] - p.x, ez = cam.eye[2] - p.z, a0 = Math.atan2(F[0], F[2]), a1 = Math.atan2(ex, ez), r = SD.lerp(Math.hypot(F[0], F[2]), Math.hypot(ex, ez), u), a = a0 + SD.wrapAngle(a1 - a0) * u;
    cam.eye[1] = SD.lerp(F[1] + p.y, cam.eye[1], u); cam.eye[0] = p.x + Math.sin(a) * r; cam.eye[2] = p.z + Math.cos(a) * r;
    cam.eye[1] = Math.max(cam.eye[1], G.world.heightAt(cam.eye[0], cam.eye[2]) + 1.2);
    for (i = 0; i < 3; i++) cam.target[i] = SD.lerp(F[3 + i] + P[i], cam.target[i], u);
    cam.vf = SD.lerp(cam.fromFov, cam.fov, u);
  }
  function camPose(dt) {
    var k = G.player, st = G.state, t = G.track;
    var sf = SD.clamp01(Math.abs(k.speed) / C.topSpeed), b = k.boostAmount();
    cam.boost = SD.damp(cam.boost, b, b > cam.boost ? 10 : 2.4, dt);
    cam.shake = Math.max(0, cam.shake - dt * 1.6);
    var yaw, dist, h, look = 5.2, fov;
    if (st === 'intro') { introCam(); return; }
    if (st === 'lobby') {                                  // close beauty shot, kart between the side panels
      cam.orbit += dt * 0.22;
      cam.y = SD.damp(cam.y, k.y, 6, dt); cam.yaw = SD.dampAngle(cam.yaw, k.course, 2.6, dt);
      var la = cam.yaw + Math.PI + Math.sin(cam.orbit) * 1.25, lr = 6.6;
      cam.eye[0] = k.x - Math.sin(la) * lr; cam.eye[2] = k.z - Math.cos(la) * lr;
      cam.eye[1] = Math.max(cam.y + 2.3, G.world.heightAt(cam.eye[0], cam.eye[2]) + 1.3);
      cam.target[0] = k.x; cam.target[1] = cam.y + 0.35; cam.target[2] = k.z;
      cam.fov = 54 * DEG; cam.roll = 0;
      cam.focus[0] = k.x; cam.focus[1] = k.y; cam.focus[2] = k.z;
      return;
    }
    if (st === 'title') {
      cam.orbit += dt * 0.11;
      cam.y = SD.damp(cam.y, k.y, 5, dt);
      cam.yaw = SD.dampAngle(cam.yaw, k.course, 2.2, dt);
      var oa = cam.yaw + cam.orbit, rr = 11.5 + Math.sin(cam.orbit * 0.6) * 2.5, hh = 5.2 + Math.sin(cam.orbit * 0.43) * 1.6;
      var tx = k.x - Math.sin(oa) * rr, tz = k.z - Math.cos(oa) * rr, ty = Math.max(cam.y + hh, G.world.heightAt(tx, tz) + 2.2);
      cam.eye[0] = tx; cam.eye[1] = ty; cam.eye[2] = tz;
      cam.target[0] = k.x; cam.target[1] = cam.y + 0.9; cam.target[2] = k.z;
      cam.fov = 52 * DEG; cam.roll = 0;
      cam.focus[0] = k.x; cam.focus[1] = k.y; cam.focus[2] = k.z;
      return;
    }
    cam.y = SD.damp(cam.y, k.y, 10, dt);
    cam.pitch = SD.damp(cam.pitch, k.groundPitch, 3.5, dt);
    if (st === 'countdown') {
      var u = SD.smoothstep(-SD.COUNTDOWN, -0.3, G.race.time);
      yaw = k.course + (1 - u) * 2.55;
      cam.yaw = k.course;
      dist = SD.lerp(7.6, 6.3, u); h = SD.lerp(1.5, 2.75, u); look = SD.lerp(0.5, 5.2, u);
      fov = SD.lerp(48, 60, u) * DEG;
    } else if (st === 'finish' || st === 'results') {
      cam.orbit += dt * 0.5;
      yaw = k.course + Math.PI * 0.82 + Math.sin(cam.orbit * 0.5) * 0.9;
      dist = 7.2; h = 2.2; look = 0;
      fov = 52 * DEG;
    } else {
      cam.yaw = SD.dampAngle(cam.yaw, k.course + k.slip * 0.34, 5.2 + sf * 2.6, dt);
      yaw = cam.yaw;
      dist = 6.3 + sf * 0.5 + cam.boost * 1.15; h = 2.75 - cam.boost * 0.18;
      fov = (60 + sf * 9 + cam.boost * 15 + (k.draftOn ? 3 : 0)) * DEG;
      cam.air = SD.damp(cam.air || 0, k.grounded ? 0 : 1, 4, dt); dist += cam.air * 1.3; h += cam.air * 0.7;
    }
    cam.fov = SD.damp(cam.fov, fov, 5.5, dt);
    cam.roll = SD.damp(cam.roll, st === 'race' ? -k.yawRate * 0.03 * sf : 0, 4, dt);
    var dx = Math.sin(yaw), dz = Math.cos(yaw);
    var sh = cam.shake + cam.boost * 0.045;
    var ex = k.x - dx * dist + (Math.random() - 0.5) * sh * 0.5, ez = k.z - dz * dist + (Math.random() - 0.5) * sh * 0.5;
    var ey = cam.y + h - Math.tan(cam.pitch) * dist * 0.55 + (Math.random() - 0.5) * sh * 0.4;
    var floor = G.world.heightAt(ex, ez) + 1.25;
    if (ey < floor) ey = floor;
    cam.eye[0] = ex; cam.eye[1] = ey; cam.eye[2] = ez;
    cam.target[0] = k.x + dx * look; cam.target[1] = cam.y + 1.0 + Math.tan(cam.pitch) * look * 0.7; cam.target[2] = k.z + dz * look;
    cam.focus[0] = k.x + dx * 24; cam.focus[1] = k.y; cam.focus[2] = k.z + dz * 24;
  }

  // ================================================================= draw list + per-kart effects
  var W = SD.KART.wheels, WR = SD.KART.wheelR, EX = SD.KART.exhaust, HD = SD.KART.head;
  function buildDraws(dt) {
    var karts = G.race.karts, n = 0, i, w, d;
    for (i = 0; i < karts.length; i++) {
      var k = karts[i], ms = G.meshes[k.racerIdx], yaw = k.course + k.slip + k.spinVis + k.trickVis * k.trickDir;
      M.fromPose(mCh, k.x, k.y, k.z, yaw, -k.groundPitch, k.groundRoll + (k.trickVis > 0 ? Math.sin(k.trickVis) * 0.35 * k.trickDir : 0));
      if (k.scale < 0.995) M.scale(mCh, mCh, k.scale, k.scale, k.scale);
      // body (leans and squats on top of the chassis)
      M.copy(mBody, mCh);
      M.translate(mBody, mBody, 0, 0.3 + k.hop, 0);
      M.rotateX(mBody, mBody, k.pitch); M.rotateZ(mBody, mBody, k.roll);
      M.translate(mBody, mBody, 0, -0.3, 0);
      if (!k.isPlayer) {                                     // a rival sitting on the lens would block the whole view
        var cdx = k.x - cam.eye[0], cdz = k.z - cam.eye[2];
        if (cdx * cdx + cdz * cdz < 9.5) { if (!G.paused) kartFx(k, dt); continue; }
      }
      var tintA = k.boostAmount() * 0.1;
      d = G.draws[n++]; d.mesh = ms.body; d.m.set(mBody); d.tint[0] = 0.3; d.tint[1] = 0.7; d.tint[2] = 1; d.tint[3] = tintA; d.ghost = false;
      d = G.draws[n++]; d.mesh = ms.head;
      M.translate(d.m, mBody, HD[0], HD[1], HD[2]); M.rotateY(d.m, d.m, k.headYaw); M.rotateZ(d.m, d.m, -k.roll * 0.6);
      d.tint[3] = 0; d.ghost = false;
      for (w = 0; w < 4; w++) {
        d = G.draws[n++]; d.mesh = w < 2 ? ms.wheelF : ms.wheelR; d.ghost = false;
        M.translate(d.m, mCh, W[w][0], W[w][1] + k.hop * 0.35, W[w][2]);
        if (w < 2) M.rotateY(d.m, d.m, k.steerVis);
        M.rotateX(d.m, d.m, k.wheelSpin / WR[w]);
        d.tint[3] = 0;
      }
      if (!G.paused) kartFx(k, dt);
    }
    // head-lights follow the player
    var pl = G.player, hy = pl.course + pl.slip * 0.6;
    scene.headPos[0] = pl.x + Math.sin(hy) * 0.6; scene.headPos[1] = pl.y + 1.3; scene.headPos[2] = pl.z + Math.cos(hy) * 0.6;
    var hp = pl.groundPitch - 0.075; scene.headDir[0] = Math.sin(hy) * Math.cos(hp); scene.headDir[1] = Math.sin(hp); scene.headDir[2] = Math.cos(hy) * Math.cos(hp);
    // time-attack ghost
    var gp = G.ghostPos;
    if (gp && Math.hypot(gp.x - cam.eye[0], gp.z - cam.eye[2]) > 4.5) {
      ms = G.meshes[(G.ghost.car | 0) % 8];
      M.fromPose(mGh, gp.x, gp.y, gp.z, gp.yaw, 0, 0);
      [[ms.body, 0, 0, 0], [ms.head, HD[0], HD[1], HD[2]], [ms.wheelF].concat(W[0]), [ms.wheelF].concat(W[1]), [ms.wheelR].concat(W[2]), [ms.wheelR].concat(W[3])].forEach(function (a) {
        d = G.draws[n++]; d.mesh = a[0]; M.translate(d.m, mGh, a[1], a[2], a[3]); d.tint[3] = 0; d.ghost = true;
      });
    }
    // item boxes, dropped cans, rockets
    var it = G.race.items;
    if (it) {
      var add = function (mesh, x, y, z, yaw, sc) { if (n >= G.draws.length || Math.hypot(x - cam.eye[0], z - cam.eye[2]) > 240) return; d = G.draws[n++]; d.mesh = mesh; M.fromPose(d.m, x, y, z, yaw, 0, 0); if (sc !== 1) M.scale(d.m, d.m, sc, sc, sc); d.tint[3] = 0; d.ghost = false; };
      it.boxes.forEach(function (b, q) { var s2 = b.cool > 0 ? SD.clamp01(1 - b.cool * 2.5) : 1; if (s2 > 0) add(G.items.box, b.x, b.y + 1.15 + Math.sin(G.time * 2.4 + q) * 0.14, b.z, G.time * 1.6 + q, s2); });
      it.traps.forEach(function (b) { add(G.items.peel, b.x, b.y, b.z, 0, Math.min(1, b.age * 5 + 0.2)); });
      it.shots.forEach(function (b) {
        add(G.items.missile, b.x, b.y, b.z, b.yaw, 1.35);
        for (var q = 0; q < 2; q++) G.fxAdd.spawn(b.x - Math.sin(b.yaw) * 1.2, b.y, b.z - Math.cos(b.yaw) * 1.2, rnd(-1, 1), rnd(-0.5, 1), rnd(-1, 1), rnd(0.2, 0.5), 0.45, 0.05, 1, rnd(0.4, 0.8), 0.15, 0.9, 3, 0, 0);
      });
    }
    // dinosaurs, ghosts, whirlwinds
    if (G.race.hazards) G.race.hazards.list.forEach(function (h) {
      var dist = Math.hypot(h.x - cam.eye[0], h.z - cam.eye[2]);
      if (n >= G.draws.length || dist > 260) return;
      d = G.draws[n++]; d.mesh = G.items[h.kind]; d.tint[3] = 0; d.ghost = false; d.noShadow = h.kind !== 'dino';
      if (h.kind === 'dino') {
        var w = G.time * 5 + h.index, walk = Math.abs(h.vd) > 0.5 ? 1 : 0.15;
        M.fromPose(d.m, h.x, h.y + Math.abs(Math.sin(w)) * 0.28 * walk, h.z, h.yaw, 0, Math.sin(w) * 0.07 * walk);
        if (walk === 1 && !G.paused) {
          h.stepN = Math.floor(w / Math.PI);
          if (h.stepN !== h.stepOld) { h.stepOld = h.stepN; if (dist < 48 && G.state === 'race') { cam.shake = Math.max(cam.shake, 0.28 * (1 - dist / 48)); if (dist < 40) audio.play('stomp', 1 - dist / 50); } for (var q = 0; q < 5; q++) G.fxAlpha.spawn(h.x + rnd(-1.6, 1.6), h.y + 0.2, h.z + rnd(-1.6, 1.6), rnd(-2, 2), rnd(0.5, 1.6), rnd(-2, 2), rnd(0.5, 0.9), 0.5, 1.8, 0.62, 0.52, 0.36, 0.45, 0, 1.4, 0); }
        }
      } else if (h.kind === 'ghost' && h.shooT > G.race.time) {              // scared: bolts ahead and up, never back into the lens
        var up = SD.Hazards.SHOO - (h.shooT - G.race.time), sz = 1.3 * Math.max(0.01, 1 - up / 1.2);
        M.fromPose(d.m, h.x - Math.sin(h.yaw) * (4 + up * 62), h.y + 0.8 + up * 7, h.z - Math.cos(h.yaw) * (4 + up * 62), h.yaw + up * 14, 0, 0); M.scale(d.m, d.m, sz, sz, sz);
      } else if (h.kind === 'ghost') M.fromPose(d.m, h.x, h.y + 0.35 + Math.sin(G.time * 2.6 + h.index) * 0.28, h.z, h.yaw, 0, -h.vd * 0.05), M.scale(d.m, d.m, 1.3, 1.3, 1.3);
      else {
        M.fromPose(d.m, h.x, h.y, h.z, G.time * 7 + h.index, 0, 0);
        if (!G.paused && dist < 150) { var a2 = rnd(0, SD.TAU), r2 = rnd(0.6, 3); G.fxAlpha.spawn(h.x + Math.cos(a2) * r2, h.y + rnd(0, 4), h.z + Math.sin(a2) * r2, -Math.sin(a2) * 9, rnd(3, 8), Math.cos(a2) * 9, rnd(0.4, 0.9), 0.3, 1.1, 0.92, 0.72, 0.42, 0.5, 0, 0.6, 0); }
      }
    });
    G.drawCount = n;
  }

  function sparkColor(g, out) {           // matches the HUD gauge gradient: cyan -> violet -> pink
    if (g < 0.55) { var a = g / 0.55; out[0] = 0.22 + a * 0.2; out[1] = 0.9 - a * 0.35; out[2] = 1; }
    else { var b2 = (g - 0.55) / 0.45; out[0] = 0.42 + b2 * 0.58; out[1] = 0.55 - b2 * 0.3; out[2] = 1 - b2 * 0.4; }
    return out;
  }
  var DUST = { cape: [0.78, 0.7, 0.5], neon: [0.5, 0.52, 0.66], snow: [0.95, 0.97, 1], volcano: [0.36, 0.3, 0.3], palace: [0.8, 0.68, 0.46], desert: [0.92, 0.74, 0.46], candy: [1, 0.86, 0.92], dino: [0.52, 0.42, 0.28], ghost: [0.4, 0.44, 0.46], moon: [0.74, 0.76, 0.82] };
  var colTmp = [0, 0, 0];
  function kartFx(k, dt) {
    var fx = k.fx, sp = Math.abs(k.speed), vx = Math.sin(k.course) * k.speed, vz = Math.cos(k.course) * k.speed, w, p, q;
    var lx = mCh[0], ly = mCh[1], lz = mCh[2];                      // kart's left axis in world space
    if (k.drifting && k.grounded) {
      var g = k.stock >= C.maxStock ? 1 : k.gauge;
      sparkColor(g, colTmp);
      fx.smoke += dt * (10 + sp * 0.45);
      fx.spark += dt * (26 + g * 34);
      while (fx.smoke >= 1) {
        fx.smoke -= 1;
        p = M.point(mCh, Math.random() < 0.5 ? 0.75 : -0.75, 0.12, -0.8);
        G.fxAlpha.spawn(p[0], p[1], p[2], vx * 0.12 + rnd(-1.2, 1.2), rnd(0.4, 1.4), vz * 0.12 + rnd(-1.2, 1.2), rnd(0.5, 0.95), 0.32, rnd(1.2, 1.9), 0.95, 0.95, 0.97, 0.36, 0, 1.4, -0.7);
      }
      while (fx.spark >= 1) {
        fx.spark -= 1;
        var side = Math.random() < 0.5 ? 1 : -1;
        p = M.point(mCh, side * 0.78, 0.06, -0.86);
        var out = -k.driftDir * rnd(1, 5);
        G.fxAdd.spawn(p[0], p[1], p[2], vx * 0.35 + lx * out + rnd(-1.5, 1.5), rnd(1.2, 4.6), vz * 0.35 + lz * out + rnd(-1.5, 1.5),
          rnd(0.24, 0.5), 0.135, 0.03, colTmp[0], colTmp[1], colTmp[2], 1, 1, 0.6, 13, k.y + 0.02);
      }
      // tyre marks
      for (w = 0; w < 2; w++) {
        p = M.point(mCh, w === 0 ? 0.75 : -0.75, 0.035, -0.72);
        var prev = fx.skid[w];
        if (!prev) { fx.skid[w] = { x: p[0], y: p[1], z: p[2], lx: lx, lz: lz, a: 0 }; continue; }
        var ddx = p[0] - prev.x, ddz = p[2] - prev.z;
        if (ddx * ddx + ddz * ddz > 0.3) {
          var hw = 0.17, a1 = Math.min(0.5, prev.a + 0.14);
          G.skid.add(prev.x + prev.lx * hw, prev.y, prev.z + prev.lz * hw, prev.x - prev.lx * hw, prev.y, prev.z - prev.lz * hw,
            p[0] + lx * hw, p[1], p[2] + lz * hw, p[0] - lx * hw, p[1], p[2] - lz * hw, prev.a, a1);
          prev.x = p[0]; prev.y = p[1]; prev.z = p[2]; prev.lx = lx; prev.lz = lz; prev.a = a1;
        }
      }
    } else {
      fx.skid[0] = fx.skid[1] = null;
    }
    // booster / kick / pad flames from the exhausts
    var ba = k.boostAmount();
    if (ba > 0) {
      var blue = k.boostT > 0 || (k.padT > 0 && k.trickT <= 0);
      fx.flame += dt * (blue ? 110 : 60);
      while (fx.flame >= 1) {
        fx.flame -= 1;
        var ex = EX[(Math.random() * 2) | 0];
        p = M.point(mBody, ex[0], ex[1], ex[2] - 0.05);
        var hot = Math.random();
        if (blue) q = [0.35 + hot * 0.5, 0.75 + hot * 0.2, 1.0]; else q = [1.0, 0.55 + hot * 0.35, 0.15 + hot * 0.2];
        G.fxAdd.spawn(p[0], p[1], p[2], vx * 0.6 + rnd(-0.5, 0.5), rnd(-0.2, 0.7), vz * 0.6 + rnd(-0.5, 0.5), rnd(0.09, 0.2) * (0.7 + ba * 0.5), 0.2 * (0.7 + ba * 0.45), 0.03,
          q[0], q[1], q[2], 0.5, 3, 0.4, -1.2);
      }
    }
    if (k.shieldT > 0) for (q = 0; q < 2; q++) {              // shield bubble
      var sa = rnd(0, SD.TAU), sb = Math.acos(rnd(-0.3, 1));
      G.fxAdd.spawn(k.x + Math.sin(sb) * Math.cos(sa) * 1.7, k.y + 0.6 + Math.cos(sb) * 1.6, k.z + Math.sin(sb) * Math.sin(sa) * 1.7, vx, 0, vz, 0.24, 0.42, 0.2, 0.2, 0.75, 1, k.shieldT < 1.5 ? 0.3 : 0.75, 3, 0, 0);
    }
    if (k.magnetT > 0) G.fxAdd.spawn(k.x + rnd(-1, 1), k.y + rnd(0.2, 1.4), k.z + rnd(-1, 1), vx * 1.5, 0, vz * 1.5, 0.3, 0.12, 0.03, 1, 0.3, 0.4, 1, 1, 0, 0);
    if (k.draft > 0.25 || k.draftOn) {                         // slipstream: air rushing past the nose
      if (Math.random() < (k.draftOn ? 0.9 : 0.4)) { var ds2 = Math.random() < 0.5 ? 1 : -1; p = M.point(mCh, ds2 * rnd(0.9, 1.7), rnd(0.2, 1.7), rnd(1, 4)); G.fxAdd.spawn(p[0], p[1], p[2], -vx * 0.25, 0, -vz * 0.25, 0.26, 0.09, 0.03, 0.7, 0.95, 1, k.draftOn ? 0.8 : 0.35, 1, 0, 0); }
    }
    if (k.onIce && sp > 6 && Math.random() < 0.7) { p = M.point(mCh, rnd(-0.8, 0.8), 0.1, -0.8); G.fxAlpha.spawn(p[0], p[1], p[2], rnd(-2, 2), rnd(0.6, 2.4), rnd(-2, 2), rnd(0.4, 0.8), 0.16, 0.7, 0.86, 0.95, 1, 0.5, 0, 1.3, 1); }
    // dust off the tarmac
    if (k.offroad && sp > 7 && k.grounded) {
      fx.dust += dt * 16;
      while (fx.dust >= 1) {
        fx.dust -= 1;
        p = M.point(mCh, rnd(-0.8, 0.8), 0.15, -0.8);
        G.fxAlpha.spawn(p[0], p[1], p[2], vx * 0.2 + rnd(-1.5, 1.5), rnd(0.6, 2), vz * 0.2 + rnd(-1.5, 1.5), rnd(0.5, 0.9), 0.3, rnd(1.1, 1.8), DUST[G.map.id][0], DUST[G.map.id][1], DUST[G.map.id][2], 0.4, 0, 1.3, -0.3);
      }
    }
  }

  // ================================================================= frame
  G.render = function (dt) {
    G.R.resize();
    if (tr) {
      tr.t += dt || 0;
      if (tr.t >= DUR[tr.kind]) tr = null;
      else if (tr.old && !(tr.slow > 6 && tr.tex)) runOld(dt || 0);        // too heavy for this machine: hold its last picture
    }
    drawScene(null, G.fade);
    if (tr) {
      var m = G.R.viewProj, p = G.player, w = m[3] * p.x + m[7] * (p.y + 0.8) + m[11] * p.z + m[15], c = [0.5, 0.5];
      if (tr.kind === 0 && w > 0.5) c = [SD.clamp(0.5 + (m[0] * p.x + m[4] * (p.y + 0.8) + m[8] * p.z + m[12]) / w / 2, 0.1, 0.9), SD.clamp(0.5 + (m[1] * p.x + m[5] * (p.y + 0.8) + m[9] * p.z + m[13]) / w / 2, 0.1, 0.9)];
      G.R.overlay(tr.tex, tr.t / DUR[tr.kind], tr.kind, G.time, c, tr.a, tr.b);
    }
    if (queue.length) startMorph();
  };
  function drawScene(into, fade) {
    var f = scene.fx;
    scene.time = G.time;
    // narrow windows: widen the vertical field of view so the horizontal one stays playable
    var asp = G.R.canvas.width / Math.max(1, G.R.canvas.height);
    var vf = cam.vf || cam.fov;
    scene.cam.fov = asp < 1.4 ? 2 * Math.atan(Math.tan(vf / 2) * Math.min(2.1, 1.4 / asp)) : vf;
    scene.cam.roll = cam.roll;
    scene.drawCount = G.drawCount;
    var sf = SD.clamp01(Math.abs(G.player.speed) / (C.topSpeed * 1.35));
    var racing = G.state === 'race';
    f.blur = racing ? cam.boost * 0.062 : 0;
    f.lines = racing ? SD.clamp01(cam.boost * 0.95 + Math.max(0, sf - 0.7) * 0.5 + (G.player.draftOn ? 0.35 : 0)) : 0;
    f.tint = racing ? cam.boost * 0.7 : 0;
    f.fade = fade;
    f.crowd = G.crowd;
    G.R.render(scene, into);
  }

  G.frame = function (now) {
    if (G.lost) return;
    root.requestAnimationFrame(G.frame);
    var raw = now - G.lastNow;
    G.lastNow = now;
    if (tr) { if (raw > 24) tr.slow++; } else if (raw > 0 && raw < 250) G.R.adapt(raw);
    var dt = Math.min(0.05, Math.max(0.0005, raw / 1000));
    if (!G.paused) G.tick(dt);
    G.render(dt);
  };
  G.morphing = function () { return tr ? { t: tr.t, kind: tr.kind, live: !!tr.old, slow: tr.slow } : null; };

  /* Test hooks (used by the headless harness; harmless in normal play). */
  SD.debug = {
    run: function (seconds, fps) {
      var n = Math.round(seconds * (fps || 60));
      for (var i = 0; i < n; i++) G.tick(1 / (fps || 60));
      G.render();
      return SD.debug.info();
    },
    info: function () {
      var p = G.player, r = G.race;
      return { state: G.state, t: +r.time.toFixed(2), rank: p.rank, lap: r.lapOf(p), speed: +p.speed.toFixed(1), s: +p.s.toFixed(0), d: +p.d.toFixed(1),
        gauge: +p.gauge.toFixed(2), stock: p.stock, drift: p.drifting, boostT: +Math.max(0, p.boostT).toFixed(2),
        partsAdd: G.fxAdd.n, partsAlpha: G.fxAlpha.n, skid: G.skid.used, glErr: G.R.gl.getError(), q: G.R.quality, res: G.R.T.w + 'x' + G.R.T.h };
    }
  };

  /** Wait briefly for the web font: the signs are painted once, into a texture. */
  function boot() {
    var done = false, run = function () { if (!done) { done = true; root.setTimeout(G.init, 30); } };
    root.setTimeout(run, 1500);
    try { Promise.all([document.fonts.load('900 40px Paperlogy', '가A'), document.fonts.load('700 20px Paperlogy', '가A')]).then(run, run); } catch (e) { run(); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
