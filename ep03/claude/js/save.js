/* SUNDRIFT GP 2 — settings, records, medals and ghosts kept in this browser. */
(function (root) {
  'use strict';
  var SD = root.SD, KEY = 'sundrift2.v1';
  var D = { set: { map: 0, mode: 'speed', diff: 1, assist: true, racer: 0 }, rec: {}, cups: [0, 0], pick: {} };
  try {
    var raw = JSON.parse(root.localStorage.getItem(KEY) || 'null');
    if (raw && raw.set) { for (var k in raw.set) if (typeof raw.set[k] === typeof D.set[k]) D.set[k] = raw.set[k]; D.rec = raw.rec || {}; D.cups = raw.cups || [raw.cup || 0, 0]; D.pick = raw.pick || {}; }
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

  // ---------------------------------------------------------------- time-attack runs: the ten best on each map, each with its ghost
  /* A run is sampled HZ times a second as x, y, z, yaw, distance. Packed as whole numbers, differences only, in URL-safe letters: about 5 KB. */
  var HZ = S.HZ = 6, KEEP = S.KEEP = 10, AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', Q = [20, 20, 20, 100, 1], SECOND = [1, 0, 1, 0, 1];
  S.pack = function (p) {
    var out = '', last = [0, 0, 0, 0, 0], step = [0, 0, 0, 0, 0];
    for (var i = 0; i < p.length; i++) {
      var c = i % 5, v = Math.round(p[i] * Q[c]), d = v - last[c], n = SECOND[c] ? d - step[c] : d;
      last[c] = v; step[c] = d;
      n = n < 0 ? -n * 2 - 1 : n * 2;
      do { var b = n % 32; n = Math.floor(n / 32); out += AB[n ? b + 32 : b]; } while (n);
    }
    return out;
  };
  /** null when the text is damaged or does not hold exactly n samples. */
  S.unpack = function (s, n) {
    var p = [], last = [0, 0, 0, 0, 0], step = [0, 0, 0, 0, 0], v = 0, m = 1;
    for (var i = 0; i < s.length; i++) {
      var b = AB.indexOf(s[i]);
      if (b < 0 || m > 1e9) return null;
      v += (b & 31) * m; m *= 32;
      if (b & 32) continue;
      var c = p.length % 5, d = v % 2 ? -(v + 1) / 2 : v / 2;
      if (SECOND[c]) d += step[c];
      step[c] = d; last[c] += d; p.push(last[c] / Q[c]); v = 0; m = 1;
    }
    return m === 1 && p.length === n * 5 ? p : null;
  };
  function read(k) { try { return JSON.parse(root.localStorage.getItem(KEY + k) || 'null'); } catch (e) { return null; } }
  function keep(k, v) { try { root.localStorage.setItem(KEY + k, JSON.stringify(v)); return true; } catch (e) { return false; /* no room: kept until the page closes */ } }
  var runs = {}, friends = {};
  /** The best runs on a map, fastest first: { id, t, car, n, g }. */
  S.runs = function (id) {
    if (runs[id]) return runs[id];
    var l = read('.runs.' + id), old, p = [], i;
    if (!Array.isArray(l)) {
      l = [];
      if (S.rec(id).ta > 0) {                                                    // the single ghost of the previous version becomes run number one
        old = read('.ghost.' + id);
        if (old && old.p && old.p.length > 80) for (i = 0; i + 4 < old.p.length; i += 10) p.push(old.p[i], old.p[i + 1], old.p[i + 2], old.p[i + 3], old.p[i + 4]);
        l.push({ id: 1, t: S.rec(id).ta, car: old ? old.car | 0 : 0, n: p.length / 5, g: S.pack(p) });
        keep('.runs.' + id, l);
      }
    }
    return (runs[id] = l);
  };
  /** Store a finished run. Returns its place, or 0 when it is outside the ten. */
  S.addRun = function (id, run) {
    var l = S.runs(id);
    run.id = l.reduce(function (a, q) { return Math.max(a, q.id); }, 0) + 1;
    l.push(run); l.sort(function (a, b) { return a.t - b.t || a.id - b.id; }); l.splice(KEEP);
    keep('.runs.' + id, l);
    return l.indexOf(run) + 1;
  };
  /* Runs the player chose to keep. They never move with the ten best: a 1:29 kept here is still 1:29 after a hundred faster runs. */
  var saved = {}, SAVED = S.SAVED = 10;
  S.saved = function (id) { var l = saved[id] || read('.saved.' + id); return (saved[id] = Array.isArray(l) ? l : []); };
  S.isSaved = function (id, r) { return S.saved(id).some(function (q) { return q.t === r.t && q.g === r.g; }); };
  function keepSaved(id, l) { if (!keep('.saved.' + id, l)) return false; saved[id] = l; return true; }
  /** Keep a run; `over` is the id of a kept run it takes the place of. Returns 'ok', 'same', 'full' or 'room' (the browser has no space). */
  S.saveRun = function (id, r, over) {
    var l = S.saved(id), top = l.reduce(function (a, q) { return Math.max(a, q.id); }, 0);
    if (S.isSaved(id, r)) return 'same';
    l = l.filter(function (q) { return q.id !== over; });
    if (l.length >= SAVED) return 'full';
    l.push({ id: top + 1, t: r.t, car: r.car, n: r.n, g: r.g });
    l.sort(function (a, b) { return a.t - b.t || a.id - b.id; });
    return keepSaved(id, l) ? 'ok' : 'room';
  };
  S.dropSaved = function (id, n) { return keepSaved(id, S.saved(id).filter(function (q) { return q.id !== n; })); };
  S.friend = function (id) { return id in friends ? friends[id] : (friends[id] = read('.friend.' + id)); };
  /** Who to race on this map: 'best', 'none', 'friend', the id of one run, or 's' + the id of a kept run. A run that is gone becomes 'best'. */
  S.pick = function (id) {
    var v = D.pick[id];
    if (v === 'none' || (v === 'friend' && S.friend(id))) return v;
    if (S.saved(id).some(function (r) { return 's' + r.id === v; })) return v;
    return S.runs(id).some(function (r) { return r.id === v; }) ? v : 'best';
  };
  S.setPick = function (id, v) { D.pick[id] = v; S.write(); };
  /** The chosen rival, ready to drive: { t, car, p, label } or null. */
  S.rival = function (id) {
    var v = S.pick(id), mine = String(v)[0] === 's', l = mine ? S.saved(id) : S.runs(id), r = mine ? l.filter(function (q) { return 's' + q.id === v; })[0] : v === 'friend' ? S.friend(id) : v === 'none' ? null : v === 'best' ? l[0] : l.filter(function (q) { return q.id === v; })[0];
    var p = r && r.n > 8 ? S.unpack(r.g, r.n) : null;
    return p ? { t: r.t, car: r.car, p: p, label: v === 'friend' ? '친구 기록' : (mine ? '저장한 ' : '') + (l.indexOf(r) + 1) + '위 기록' } : null;
  };
  S.link = function (id, r) { return root.location.href.split('#')[0] + '#g=1.' + id + '.' + r.car + '.' + Math.round(r.t * 1000) + '.' + r.n + '.' + r.g; };
  /** Read a ghost out of a link. It comes from a stranger, so everything is checked. Returns the map index, or -1. */
  S.openLink = function (hash) {
    var a = hash.replace(/^#g=/, '').split('.'), i = SD.MAPS.map(function (m) { return m.id; }).indexOf(a[1]), t = a[3] / 1000, n = +a[4];
    if (a.length !== 6 || a[0] !== '1' || i < 0 || !/^[0-7]$/.test(a[2]) || !(t > 20 && t < 600) || !(Math.abs(n / HZ - t) < 1) || a[5].length > 60000 || !S.unpack(a[5], n)) return -1;
    friends[a[1]] = { t: t, car: +a[2], n: n, g: a[5] };
    keep('.friend.' + a[1], friends[a[1]]);
    S.setPick(a[1], 'friend');
    return i;
  };
  S.MEDALS = [null, { n: '동메달', c: '#d98a4e' }, { n: '은메달', c: '#c9d3e0' }, { n: '금메달', c: '#ffc928' }, { n: '마스터', c: '#5fe3ff' }];
})(typeof window !== 'undefined' ? window : globalThis);
