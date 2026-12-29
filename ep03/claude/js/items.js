/* SUNDRIFT GP 2 — item mode: boxes on the road, six items, homing shots and dropped traps. Pure logic. */
(function (root) {
  'use strict';
  var SD = root.SD;

  SD.ITEMS = {
    turbo: { name: '터보', tip: '바로 부스터!' },
    missile: { name: '꿀밤 로켓', tip: '바로 앞 차를 따라가요' },
    peel: { name: '기름통', tip: '뒤에 떨어뜨려요' },
    shield: { name: '방패', tip: '한 번 막아 줘요' },
    magnet: { name: '자석', tip: '앞차 쪽으로 끌려가요' },
    bolt: { name: '번개', tip: '앞에 있는 모두가 작아져요' }
  };
  //            1st place ............ last place
  var ODDS = {
    turbo: [1, 5], missile: [0.6, 4], peel: [5, 0.6], shield: [4.5, 1], magnet: [0, 4], bolt: [0, 1.5]
  };

  function ItemField(race) {
    this.race = race;
    this.track = race.track;
    this.boxes = []; this.traps = []; this.shots = [];
    this.queued = false;
    var p = [0, 0, 0], t = this.track;
    for (var r = 0; r < t.rows.length; r++) for (var c = 0; c < 5; c++) {
      var d = (c - 2) * 2.5;
      t.pointAt(t.rows[r], d, p);
      this.boxes.push({ s: t.rows[r], d: d, x: p[0], y: p[1], z: p[2], cool: 0 });
    }
  }
  var F = ItemField.prototype;

  F.pick = function (rank, n) {
    var q = n > 1 ? (rank - 1) / (n - 1) : 0, sum = 0, w = {}, k;
    for (k in ODDS) { w[k] = SD.lerp(ODDS[k][0], ODDS[k][1], q); sum += w[k]; }
    var x = this.race.rng.next() * sum;
    for (k in w) { x -= w[k]; if (x <= 0) return k; }
    return 'turbo';
  };

  /** The kart directly ahead on the road (by race distance), or null. */
  F.ahead = function (k, max) {
    var best = null, bd = max || 160, ks = this.race.karts;
    for (var i = 0; i < ks.length; i++) {
      var g = ks[i].dist - k.dist;
      if (ks[i] !== k && !ks[i].finished && g > 1 && g < bd) { bd = g; best = ks[i]; }
    }
    return best;
  };

  F.use = function (k) {
    if (!k.items.length || k.spinT > 0 || k.finished) return false;
    var id = k.items.shift(), ks = this.race.karts, i, tgt;
    if (id === 'turbo') { k.boostT = 1.9; k.events.push({ type: 'boost' }); }
    else if (id === 'shield') k.shieldT = 7;
    else if (id === 'magnet') { k.magnetT = 2.8; }
    else if (id === 'peel') {
      var p = [0, 0, 0], s = SD.mod(k.s - 3.2, this.track.length);
      this.track.pointAt(s, k.d, p);
      this.traps.push({ s: s, d: k.d, x: p[0], y: p[1], z: p[2], owner: k, age: 0 });
      if (this.traps.length > 22) this.traps.shift();
    } else if (id === 'missile') {
      tgt = this.ahead(k, 190);
      this.shots.push({ s: k.s + 2, d: k.d, v: Math.max(50, k.speed + 18), target: tgt, owner: k, life: 4.2, x: k.x, y: k.y + 0.8, z: k.z, yaw: k.course });
    } else if (id === 'bolt') {
      for (i = 0; i < ks.length; i++) {
        if (ks[i] === k || ks[i].finished || ks[i].dist < k.dist) continue;
        if (ks[i].shieldT > 0) { ks[i].shieldT = 0; ks[i].events.push({ type: 'block' }); continue; }
        ks[i].shrinkT = 3.4; ks[i].boostT = 0; ks[i].events.push({ type: 'shrink' });
      }
    }
    k.events.push({ type: 'item', id: id, target: tgt || null });
    return true;
  };

  /** Lateral nudge that takes an AI round a dropped trap ahead of it. */
  F.dodge = function (k, skill) {
    for (var i = 0; i < this.traps.length; i++) {
      var tr = this.traps[i], a = this.track.delta(tr.s, k.s);
      if (a > 1 && a < 10 + skill * 22 && Math.abs(tr.d - k.d) < 2.2) return (k.d >= tr.d ? 1 : -1) * 2.8;
    }
    return 0;
  };

  F.update = function (dt, input, autopilot) {
    var race = this.race, ks = race.karts, t = this.track, i, j, k, b;
    // ---- boxes
    for (i = 0; i < this.boxes.length; i++) {
      b = this.boxes[i];
      if (b.cool > 0) { b.cool -= dt; continue; }
      for (j = 0; j < ks.length; j++) {
        k = ks[j];
        if (Math.abs(t.delta(k.s, b.s)) < 1.5 && Math.abs(k.d - b.d) < 1.5 && k.y - b.y < 2) {
          b.cool = 2.6;
          if (!k.rollItem && k.items.length < 2 && !k.finished) { k.rollItem = this.pick(k.rank, ks.length); k.rollT = k.isPlayer ? 0.95 : 0.6; }
          k.events.push({ type: 'box', x: b.x, y: b.y + 1, z: b.z });
          break;
        }
      }
    }
    for (j = 0; j < ks.length; j++) {
      k = ks[j];
      if (k.rollItem) {
        k.rollT -= dt;
        if (k.rollT <= 0) { k.items.push(k.rollItem); k.events.push({ type: 'got', id: k.rollItem }); k.rollItem = null; k.aiHold = race.rng.range(0.6, 3.4); }
      }
      if (k.isPlayer && !autopilot) { if (input && input.item) this.use(k); }
      else if (k.items.length) this._think(k, dt);
    }
    if (input) input.item = false;
    // ---- traps
    for (i = this.traps.length - 1; i >= 0; i--) {
      var tr = this.traps[i], gone = false;
      tr.age += dt;
      for (j = 0; j < ks.length && !gone; j++) {
        k = ks[j];
        if (k === tr.owner && tr.age < 0.9) continue;
        if (Math.abs(t.delta(k.s, tr.s)) < 1.35 && Math.abs(k.d - tr.d) < 1.35 && k.y - tr.y < 1.2) { this._hit(k, tr.owner, 'peel'); gone = true; }
      }
      if (gone) this.traps.splice(i, 1);
    }
    // ---- shots follow the road and home in on their target
    var p = [0, 0, 0];
    for (i = this.shots.length - 1; i >= 0; i--) {
      var sh = this.shots[i], dead = false;
      sh.life -= dt;
      sh.s = SD.mod(sh.s + sh.v * dt, t.length);
      if (sh.target) {
        var gap = t.delta(sh.target.s, sh.s);
        sh.d = SD.damp(sh.d, sh.target.d, gap < 40 ? 7 : 2.4, dt);
        if (sh.target.finished) sh.target = null;
        else if (Math.abs(gap) < 1.7 && Math.abs(sh.d - sh.target.d) < 1.6) { this._hit(sh.target, sh.owner, 'missile'); dead = true; }
      } else sh.d = SD.damp(sh.d, t.sample(t.line, sh.s), 1.5, dt);
      for (j = this.traps.length - 1; j >= 0 && !dead; j--) {
        if (Math.abs(t.delta(this.traps[j].s, sh.s)) < 1.4 && Math.abs(this.traps[j].d - sh.d) < 1.5) { this.traps.splice(j, 1); dead = true; }
      }
      t.pointAt(sh.s, sh.d, p);
      sh.x = p[0]; sh.y = p[1] + 0.8; sh.z = p[2]; sh.yaw = t.headingAt(sh.s);
      if (dead || sh.life <= 0) { race.events.push({ type: 'boom', x: sh.x, y: sh.y, z: sh.z }); this.shots.splice(i, 1); }
    }
  };

  F._hit = function (k, by, how) {
    var r = k.spinOut();
    if (r) this.race.events.push({ type: 'itemHit', kart: k, by: by, how: how, blocked: r === 'block' });
  };

  /** Metres to the nearest shot chasing kart k, or -1. */
  F.threat = function (k) {
    var best = -1;
    for (var i = 0; i < this.shots.length; i++) if (this.shots[i].target === k) {
      var g = SD.mod(k.s - this.shots[i].s, this.track.length);
      if (best < 0 || g < best) best = g;
    }
    return best;
  };

  F._think = function (k, dt) {
    k.aiHold -= dt;
    var id = k.items[0], go = false, a;
    if (id === 'shield') go = this.threat(k) >= 0 || k.aiHold < -2;
    else if (k.aiHold > 0) return;
    else if (id === 'missile') { a = this.ahead(k, 110); go = !!a || k.aiHold < -9; }
    else if (id === 'peel') {
      for (var i = 0; i < this.race.karts.length; i++) { a = k.dist - this.race.karts[i].dist; if (a > 4 && a < 26) go = true; }
      go = go || k.aiHold < -5;
    } else if (id === 'magnet') { go = !!this.ahead(k, 90) || k.aiHold < -6; }
    else if (id === 'turbo') go = Math.abs(this.track.sample(this.track.kapS, SD.mod(k.s + 22, this.track.length))) < 0.012 && !k.drifting;
    else go = true;
    if (go) { this.use(k); k.aiHold = this.race.rng.range(0.8, 2.5); }
  };

  SD.ItemField = ItemField;
})(typeof window !== 'undefined' ? window : globalThis);
