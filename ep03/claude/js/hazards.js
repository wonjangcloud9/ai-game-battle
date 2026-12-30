/* SUNDRIFT GP 2 — things that move on the road: crossing dinosaurs, booster-stealing ghosts, whirlwinds.
   Every position is a pure function of race time, so time attack is the same run every time. */
(function (root) {
  'use strict';
  var SD = root.SD;

  function Hazards(race) {
    this.race = race;
    this.track = race.track;
    this.list = race.track.haz.map(function (h, i) { return { kind: h.kind, s: h.s, amp: h.amp, period: h.period, phase: h.phase, index: i, x: 0, y: 0, z: 0, d: 0, vd: 0, yaw: 0, shooT: -1 }; });
    this.place(race.time);
  }
  var H = Hazards.prototype;
  var P = [0, 0, 0];

  /** Lateral position (m from the centre line) of hazard h at time t. */
  H.lateral = function (h, t) {
    var u = SD.mod(t / h.period + h.phase, 1);
    if (h.kind === 'dino') {                                         // walk across, rest in the bushes, walk back
      var w = u < 0.5 ? u * 2 : (1 - u) * 2;
      return SD.lerp(-h.amp, h.amp, SD.clamp01((w - 0.12) / 0.76));
    }
    return Math.sin(u * SD.TAU) * h.amp;
  };
  H.place = function (time) {
    for (var i = 0; i < this.list.length; i++) {
      var h = this.list[i], d = this.lateral(h, time), n = this.lateral(h, time + 0.05);
      h.d = d; h.vd = (n - d) / 0.05;
      this.track.pointAt(h.s, SD.clamp(d, -this.track.wallOffset - 8, this.track.wallOffset + 8), P);
      h.x = P[0]; h.y = P[1]; h.z = P[2];
      var hd = this.track.headingAt(h.s);
      if (h.kind === 'dino') { if (Math.abs(h.vd) > 0.1) h.side = h.vd > 0 ? 1 : -1; h.yaw = hd + (h.side || 1) * Math.PI / 2; } else h.yaw = hd + Math.PI;
    }
  };
  /* reach along the road, reach across it, height it still touches */
  var SIZE = { dino: [2.4, 3.0, 4.5], ghost: [1.5, 1.7, 2.4], twister: [1.9, 1.9, 3] };

  var SHOO = Hazards.SHOO = 2.5;                                      // seconds a scared ghost stays away

  H.update = function () {
    var race = this.race, ks = race.karts, t = this.track, i, j, h, k, z;
    this.place(race.time);
    for (i = 0; i < this.list.length; i++) {
      h = this.list[i]; z = SIZE[h.kind];
      if (Math.abs(h.d) > t.wallOffset + 2 || h.shooT > race.time) continue;
      for (j = 0; j < ks.length; j++) {
        k = ks[j];
        if (Math.abs(t.delta(k.s, h.s)) > z[0] || Math.abs(k.d - h.d) > z[1] || k.y - h.y > z[2] || k.finished) continue;
        if (h.kind === 'dino') { if (k.spinOut() === 'hit') k.events.push({ type: 'dino' }); }
        else if (h.kind === 'twister') { if (k.grounded && !(k.windT > race.time)) { k.windT = race.time + 1.5; k.speed = Math.max(k.speed, 26); k.launch(14.5, 'twister'); } }
        else if (!(k.spookT > race.time)) {
          if (k.boostT > 0) {                                        // a booster scares it off, and it drops what it took from you
            var back = k.robbed || 0; k.robbed = 0; h.shooT = race.time + SHOO;
            if (back >= 1) k.stock = Math.min(SD.CFG.maxStock, k.stock + 1); else k.gauge = Math.min(0.999, k.gauge + back);
            k.events.push({ type: 'shoo', back: back });
            break;
          }
          k.spookT = race.time + 2;
          if (k.shieldT > 0) { k.shieldT = 0; k.events.push({ type: 'block' }); continue; }
          var stole = k.stock > 0;
          if (stole) { k.stock--; k.robbed = 1; } else { k.robbed = Math.max(k.robbed || 0, k.gauge * 0.7); k.gauge *= 0.3; }
          k.speed *= 0.8;
          k.events.push({ type: 'spook', stole: stole });
        }
      }
    }
  };

  /** Lateral nudge for AI drivers: pass behind whatever will be in the way by the time they arrive. */
  H.dodge = function (k, skill) {
    var t = this.track, sp = Math.max(12, k.speed);
    for (var i = 0; i < this.list.length; i++) {
      var h = this.list[i], a = t.delta(h.s, k.s);
      if (h.kind === 'twister' || a < 0.5 || a > 22 + skill * 30) continue;
      var d = this.lateral(h, this.race.time + a / sp), w = SIZE[h.kind][1] + 1.6;
      if (Math.abs(d - k.d) < w) return (h.kind === 'dino' ? (h.vd > 0 ? -1 : 1) : (k.d >= d ? 1 : -1)) * 4;
    }
    return 0;
  };

  SD.Hazards = Hazards;
})(typeof window !== 'undefined' ? window : globalThis);
