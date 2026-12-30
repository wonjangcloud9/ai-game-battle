/* SUNDRIFT GP — HUD and menus (plain DOM over the canvas) plus the 2D minimap. */
(function (root) {
  'use strict';
  var SD = root.SD;
  function $(id) { return document.getElementById(id); }

  var H = { el: {}, last: {}, rows: [], map: null };

  H.init = function () {
    var ids = ['hud', 'hud-pos', 'pos-num', 'pos-total', 'hud-board', 'lap-num', 'lap-total', 'hud-time', 'hud-best', 'minimap', 'hud-speed', 'speed-num',
      'gauge', 'gauge-fill', 'stock0', 'stock1', 'drift-tag', 'key-boost', 'hud-msg', 'hud-sub', 'hud-wrong', 'count', 'flash', 'title', 'pause', 'results',
      'res-pos', 'res-title', 'res-list', 'res-best', 'loading', 'fatal', 'fatal-text', 'mute', 'diff', 'btn-start', 'btn-resume', 'btn-restart', 'btn-quit',
      'btn-again', 'btn-title', 'touch', 'lobby', 'intro', 'in-lv', 'in-name', 'in-en', 'in-feat', 'btn-play', 'btn-back', 'btn-next', 'hud-gap', 'gap-a', 'gap-b', 'hud-items',
      'slot0', 'slot1', 'key-item', 'item-name', 'hud-pops', 'hud-warn', 'hud-mode', 'hud-ta', 'spinfx', 'res-medal', 'res-sub', 'pause-info', 'btn-share', 'btn-save', 'toast'];
    for (var i = 0; i < ids.length; i++) H.el[ids[i]] = $(ids[i]);
  };
  /** Call once the HUD is visible so the minimap can size itself from layout. */
  H.setTrack = function (track) { H.track = track; H._mapInit(); };

  H.show = function (id, on) { var e = H.el[id]; if (!e) return; if (on) e.classList.remove('bye'); e.classList.toggle('hidden', !on); };
  /** Hide a screen, but let it slide away first. It stops taking clicks at once. */
  H.leave = function (id) {
    var e = H.el[id];
    if (!e || e.classList.contains('hidden')) return;
    e.style.setProperty('--dsp', getComputedStyle(e).display);
    e.classList.add('bye', 'hidden');
    root.setTimeout(function () { e.classList.remove('bye'); }, 420);
  };
  H.progress = function (i, n) { document.getElementById('loading-bar').style.transform = 'scaleX(' + (i + 1) / n + ')'; document.getElementById('loading-text').textContent = '맵을 만드는 중… ' + (i + 1) + ' / ' + n; };

  function setText(key, el, v) { if (H.last[key] !== v) { H.last[key] = v; el.textContent = v; } }
  function setClass(key, el, cls, on) { var k = key + ':' + cls; if (H.last[k] !== on) { H.last[k] = on; el.classList.toggle(cls, on); } }
  function retrigger(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

  // ---------------------------------------------------------------- standings
  H.buildBoard = function (karts) {
    var box = H.el['hud-board'];
    box.innerHTML = '';
    H.rows = [];
    for (var i = 0; i < karts.length; i++) {
      var k = karts[i], row = document.createElement('div');
      row.className = 'row' + (k.isPlayer ? ' me' : '');
      row.innerHTML = '<span class="n"></span><span class="chip"></span><span class="name"></span>';
      row.children[1].style.background = SD.css(SD.hex(k.racer.primary));
      row.children[2].textContent = k.name;
      box.appendChild(row);
      H.rows.push({ el: row, n: row.children[0], rank: -1, done: false });
    }
    setText('total', H.el['pos-total'], String(karts.length));
    H.last = {};
  };

  // ---------------------------------------------------------------- per-frame
  H.update = function (race, player, dt) {
    var e = H.el, C = SD.CFG, i;
    setText('pos', e['pos-num'], String(player.rank));
    if (H.last.posPrev !== undefined && H.last.posPrev !== player.rank) retrigger(e['hud-pos'], 'pop');
    H.last.posPrev = player.rank;
    setClass('pos', e['hud-pos'], 'p1', player.rank === 1);
    setText('lap', e['lap-num'], String(race.lapOf(player)));
    setText('laps', e['lap-total'], String(race.laps));
    var tt = player.finished ? player.finishTime : Math.max(0, race.time);
    setText('time', e['hud-time'], SD.fmtTime(tt));
    H._gaps(race, player);
    if (race.items) H._items(race, player);
    setText('best', e['hud-best'], 'BEST ' + SD.fmtTime(player.bestLap));
    setText('speed', e['speed-num'], String(Math.round(Math.abs(player.speed) * C.speedUnit)));
    setClass('speed', e['hud-speed'], 'boost', player.boostAmount() > 0);
    // gauge
    var g = player.stock >= C.maxStock ? 1 : SD.clamp01(player.gauge);
    var gq = Math.round(g * 200) / 200;
    if (H.last.g !== gq) { H.last.g = gq; e['gauge-fill'].style.transform = 'scaleX(' + gq + ')'; }
    setClass('gauge', e.gauge, 'drifting', player.drifting);
    setClass('gauge', e.gauge, 'full', player.stock >= C.maxStock);
    setClass('s0', e.stock0, 'on', player.stock >= 1);
    setClass('s1', e.stock1, 'on', player.stock >= 2);
    setClass('tag', e['drift-tag'], 'on', player.drifting);
    setClass('kb', e['key-boost'], 'ready', player.stock > 0 && player.boostT <= 0);
    // standings
    for (i = 0; i < race.karts.length; i++) {
      var k = race.karts[i], row = H.rows[i];
      if (!row) continue;
      if (row.rank !== k.rank) {
        row.rank = k.rank;
        row.el.style.transform = 'translateY(' + ((k.rank - 1) * 112) + '%)';
        row.n.textContent = String(k.rank);
      }
      if (row.done !== k.finished) { row.done = k.finished; row.el.classList.toggle('done', k.finished && !k.isPlayer); }
    }
    H._mapDraw(race, player, H.ghost);
  };

  H.message = function (text, cls, sub) {
    var m = H.el['hud-msg'];
    m.textContent = text;
    m.className = cls || '';
    retrigger(m, 'show');
    var s = H.el['hud-sub'];
    s.classList.remove('low');
    if (sub) { s.textContent = sub; retrigger(s, 'show'); } else s.classList.remove('show');
  };
  /** Small hint line low on the screen (kept clear of the countdown digits). */
  H.tip = function (text) {
    var s = H.el['hud-sub'];
    s.textContent = text;
    s.classList.add('low');
    retrigger(s, 'show');
  };
  H.count = function (text, go) {
    var c = H.el.count;
    c.classList.remove('hidden');
    c.textContent = text;
    c.className = '';
    retrigger(c, go ? 'go' : 'tick');
  };
  H.flash = function (gold) {
    var f = H.el.flash;
    f.classList.toggle('gold', !!gold);
    retrigger(f, 'on');
  };
  H.wrongWay = function (on) { setClass('wrong', H.el['hud-wrong'], 'hidden', !on); };
  H.muted = function (on) { H.show('mute', on); };

  /** Seconds to the rival ahead and behind. */
  H._gaps = function (race, p) {
    if (race.karts.length < 2) return;
    H.gapT = (H.gapT || 0) + 1;
    if (H.gapT % 12) return;
    var a = race.order[p.rank - 2], b = race.order[p.rank], v = Math.max(12, Math.abs(p.speed));
    var on = !p.finished && race.time > 2;
    setText('ga', H.el['gap-a'], on && a && !a.finished ? '▲ ' + a.name + ' ' + ((a.dist - p.dist) / v).toFixed(1) + '초' : '');
    setText('gb', H.el['gap-b'], on && b ? '▼ ' + b.name + ' ' + ((p.dist - b.dist) / Math.max(12, b.speed)).toFixed(1) + '초' : '');
  };

  H.ICON = {
    turbo: '<svg viewBox="0 0 48 48"><path fill="#ffd21f" d="M27 3 8 28h12l-3 17 20-26H25z"/><path fill="#fff" opacity=".55" d="M27 3 8 28h6z"/></svg>',
    missile: '<svg viewBox="0 0 48 48"><path fill="#ff4d5a" d="M24 3c7 6 9 14 9 22v9H15v-9c0-8 2-16 9-22z"/><circle cx="24" cy="19" r="4.6" fill="#fff"/><path fill="#ffb02e" d="M18 36h12l-6 10z"/><path fill="#b8283a" d="M15 25 7 35v5l8-4zm18 0 8 10v5l-8-4z"/></svg>',
    peel: '<svg viewBox="0 0 48 48"><path fill="#36b37e" d="M11 9h26v32a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4z"/><path fill="#23845a" d="M9 7h30v6H9zm2 15h26v4H11z"/><path fill="#10231a" d="M24 27c4 5 6 7 6 10a6 6 0 0 1-12 0c0-3 2-5 6-10z"/></svg>',
    shield: '<svg viewBox="0 0 48 48"><path fill="#29b6ff" d="M24 3 42 9v14c0 11-8 18-18 22C14 41 6 34 6 23V9z"/><path fill="#fff" opacity=".8" d="M24 9v29c-7-3-12-8-12-15v-10z"/></svg>',
    magnet: '<svg viewBox="0 0 48 48"><path fill="#e2434f" d="M6 6h12v18a6 6 0 0 0 12 0V6h12v18a18 18 0 0 1-36 0z"/><path fill="#fff" d="M6 6h12v8H6zm24 0h12v8H30z"/></svg>',
    bolt: '<svg viewBox="0 0 48 48"><path fill="#a06bff" d="M36 25a10 10 0 0 0-3-19A13 13 0 0 0 9 10a8 8 0 0 0 2 15z"/><path fill="#ffe45e" d="M26 18 14 33h8l-3 13 14-18h-8l4-10z"/></svg>'
  };
  var IDS = ['turbo', 'missile', 'peel', 'shield', 'magnet', 'bolt'];
  H._items = function (race, p) {
    var a, b = p.items[1] || '', roll = !!p.rollItem;
    H.rollN = (H.rollN || 0) + 1;
    if (roll && !p.items.length) a = IDS[Math.floor(H.rollN / 4) % 6]; else a = p.items[0] || '';
    if (roll && p.items.length === 1) b = IDS[Math.floor(H.rollN / 4) % 6];
    if (H.last.sa !== a) { H.last.sa = a; H.el.slot0.innerHTML = a ? H.ICON[a] : ''; if (roll && !p.items.length && !p.finished) SD.audio.play('roll'); }
    if (H.last.sb !== b) { H.last.sb = b; H.el.slot1.innerHTML = b ? H.ICON[b] : ''; }
    setClass('sl', H.el.slot0, 'ready', p.items.length > 0);
    setClass('ki', H.el['key-item'], 'ready', p.items.length > 0);
    setText('in', H.el['item-name'], p.items.length ? SD.ITEMS[p.items[0]].name + ' · ' + SD.ITEMS[p.items[0]].tip : (roll ? '두구두구…' : '물음표 상자를 먹으면 나와요'));
    var th = race.items.threat(p);
    setClass('warn', H.el['hud-warn'], 'hidden', !(th >= 0 && !p.finished));
    if (th >= 0 && !p.finished) { H.beepT = (H.beepT || 0) + 1; if (H.beepT % Math.max(6, Math.round(th / 3)) === 0) SD.audio.play('warn'); }
  };

  /** Small stacking call-outs on the right of the kart: overtakes, slipstream, drift ratings. */
  H.pop = function (text, cls) {
    var box = H.el['hud-pops'], d = document.createElement('div');
    d.className = 'pop ' + (cls || ''); d.textContent = text;
    box.insertBefore(d, box.firstChild);
    while (box.children.length > 3) box.removeChild(box.lastChild);
    root.setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1300);
  };
  H.toast = function (text) { H.el.toast.textContent = text; retrigger(H.el.toast, 'show'); };
  H.spinFx = function () { retrigger(H.el.spinfx, 'on'); };
  H.intro = function (map, mode) {
    var e = H.el;
    e['in-lv'].textContent = mode; e['in-name'].textContent = map.name; e['in-en'].textContent = map.en; e['in-feat'].textContent = map.feature;
    e.intro.style.setProperty('--a', map.ui[0]); e.intro.style.setProperty('--b', map.ui[1]);
    H.show('intro', true); retrigger(e.intro, 'go');
  };
  /** o: { rows: [{pos, name, me, color, right, sub}], pos, title, sub, foot, medal, next, again } */
  H.results = function (o) {
    var e = H.el, html = '';
    e['res-pos'].textContent = o.pos;
    e['res-title'].textContent = o.title;
    e['res-sub'].textContent = o.sub || '';
    e['res-medal'].style.display = o.medal ? '' : 'none';
    if (o.medal) { e['res-medal'].style.background = o.medal.c; e['res-medal'].textContent = '★'; }
    for (var i = 0; i < o.rows.length; i++) {
      var r = o.rows[i];
      html += '<div class="r' + (r.me ? ' me' : '') + (r.cls ? ' ' + r.cls : '') + '" style="animation-delay:' + (0.12 + i * 0.07).toFixed(2) + 's"><span class="n">' + r.pos + '</span><span class="chip" style="background:' + r.color +
        '"></span><span class="nm">' + r.name + '</span><span class="s">' + (r.sub || '') + '</span><span class="t">' + r.right + '</span></div>';
    }
    e['res-list'].innerHTML = html;
    e['res-best'].innerHTML = o.foot || '';
    e['btn-again'].firstChild.nodeValue = o.again || '한 판 더!';
    H.show('btn-next', !!o.next);
    H.show('btn-title', !o.noQuit); H.show('btn-share', !!o.share); H.show('btn-save', !!o.share);
    H.show('results', true);
    retrigger(e.results, 'go');
  };

  H.fatal = function (text) {
    H.show('loading', false);
    H.el['fatal-text'].textContent = text;
    H.show('fatal', true);
  };

  // ---------------------------------------------------------------- minimap
  H._mapInit = function () {
    var cv = H.el.minimap, t = H.track, b = t.bounds;
    var dpr = Math.min(root.devicePixelRatio || 1, 2);
    var cssW = cv.clientWidth || 260, cssH = cv.clientHeight || 150;
    cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr);
    var pad = 14 * dpr, sx = (cv.width - pad * 2) / (b.maxx - b.minx), sz = (cv.height - pad * 2) / (b.maxz - b.minz), s = Math.min(sx, sz);
    var ox = (cv.width - (b.maxx - b.minx) * s) / 2 - b.minx * s, oz = (cv.height - (b.maxz - b.minz) * s) / 2 - b.minz * s;
    var m = H.map = { cv: cv, ctx: cv.getContext('2d'), s: s, ox: ox, oz: oz, dpr: dpr, bg: document.createElement('canvas') };
    m.bg.width = cv.width; m.bg.height = cv.height;
    var c = m.bg.getContext('2d'), i;
    c.lineJoin = 'round'; c.lineCap = 'round';
    function path() {
      c.beginPath();
      for (i = 0; i < t.N; i += 2) { var x = t.px[i] * s + ox, y = t.pz[i] * s + oz; if (i === 0) c.moveTo(x, y); else c.lineTo(x, y); }
      c.closePath();
    }
    path(); c.strokeStyle = 'rgba(8,14,30,0.6)'; c.lineWidth = 11 * dpr; c.stroke();
    path(); c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 6.5 * dpr; c.stroke();
    path(); c.strokeStyle = '#3a4152'; c.lineWidth = 4 * dpr; c.stroke();
    // start line
    var px = t.px[0] * s + ox, py = t.pz[0] * s + oz, nx = t.nx[0], nz = t.nz[0];
    c.strokeStyle = '#ffffff'; c.lineWidth = 2.5 * dpr; c.lineCap = 'butt';
    t.ramps.forEach(function (r) { var q = [0, 0, 0]; t.pointAt(r.s, 0, q); c.fillStyle = '#ffb02e'; c.beginPath(); c.arc(q[0] * s + ox, q[2] * s + oz, 3 * dpr, 0, 7); c.fill(); });
    c.beginPath(); c.moveTo(px - nx * 7 * dpr, py - nz * 7 * dpr); c.lineTo(px + nx * 7 * dpr, py + nz * 7 * dpr); c.stroke();
  };
  H._mapDraw = function (race, player, ghost) {
    var m = H.map;
    if (!m) return;
    var c = m.ctx, karts = race.karts, dpr = m.dpr, i, k;
    c.clearRect(0, 0, m.cv.width, m.cv.height);
    c.drawImage(m.bg, 0, 0);
    if (ghost) { c.beginPath(); c.arc(ghost.x * m.s + m.ox, ghost.z * m.s + m.oz, 3.8 * dpr, 0, 6.2832); c.fillStyle = 'rgba(95,227,255,.85)'; c.fill(); }
    if (race.items) race.items.shots.forEach(function (q) { c.fillStyle = '#ff4d5a'; c.fillRect(q.x * m.s + m.ox - 2.5 * dpr, q.z * m.s + m.oz - 2.5 * dpr, 5 * dpr, 5 * dpr); });
    for (i = karts.length - 1; i >= 0; i--) {
      k = karts[i];
      var x = k.x * m.s + m.ox, y = k.z * m.s + m.oz;
      c.beginPath(); c.arc(x, y, (k.isPlayer ? 5.2 : 3.6) * dpr, 0, 6.2832);
      c.fillStyle = SD.css(SD.hex(k.racer.primary)); c.fill();
      c.lineWidth = (k.isPlayer ? 2.4 : 1.4) * dpr; c.strokeStyle = k.isPlayer ? '#ffffff' : 'rgba(10,16,30,0.9)'; c.stroke();
    }
  };

  SD.hud = H;
})(typeof window !== 'undefined' ? window : globalThis);
