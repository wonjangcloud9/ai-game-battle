/* SUNDRIFT GP 2 — settings, records, medals and ghosts kept in this browser. */
(function (root) {
  'use strict';
  var SD = root.SD, KEY = 'sundrift2.v1';
  var D = { set: { map: 0, mode: 'speed', diff: 1, assist: true, racer: 0 }, rec: {}, cups: [0, 0] };
  try {
    var raw = JSON.parse(root.localStorage.getItem(KEY) || 'null');
    if (raw && raw.set) { for (var k in raw.set) if (typeof raw.set[k] === typeof D.set[k]) D.set[k] = raw.set[k]; D.rec = raw.rec || {}; D.cups = raw.cups || [raw.cup || 0, 0]; }
    var old = parseFloat(root.localStorage.getItem('sundrift.best'));          // best lap carried over from the first game
    if (old > 0 && !D.rec.cape) D.rec.cape = { lap: old };
  } catch (e) { /* storage unavailable: play on without records */ }
  D.set.map = SD.clamp(D.set.map | 0, 0, SD.MAPS.length - 1);
  D.set.diff = SD.clamp(D.set.diff | 0, 0, 2); D.set.racer = SD.clamp(D.set.racer | 0, 0, 7);
  if (['speed', 'item', 'time', 'gp'].indexOf(D.set.mode) < 0) D.set.mode = 'speed';

  var S = SD.save = { d: D };
  S.write = function () { try { root.localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { /* full or blocked */ } };
  S.rec = function (id) { return D.rec[id] || (D.rec[id] = {}); };
  /** Medal for a time-attack total: 0 none, 1 bronze, 2 silver, 3 gold, 4 master. */
  S.medal = function (map, time) {
    if (!(time > 0)) return 0;
    for (var i = 3; i >= 0; i--) if (time <= map.medals[i]) return i + 1;
    return 0;
  };
  S.ghost = function (id) { try { return JSON.parse(root.localStorage.getItem(KEY + '.ghost.' + id) || 'null'); } catch (e) { return null; } };
  S.setGhost = function (id, g) { try { root.localStorage.setItem(KEY + '.ghost.' + id, JSON.stringify(g)); } catch (e) { /* no room */ } };
  S.MEDALS = [null, { n: '동메달', c: '#d98a4e' }, { n: '은메달', c: '#c9d3e0' }, { n: '금메달', c: '#ffc928' }, { n: '마스터', c: '#5fe3ff' }];
})(typeof window !== 'undefined' ? window : globalThis);
