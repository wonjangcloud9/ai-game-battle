/* SUNDRIFT GP 2 — lobby: mode, map, rivals, "AI 봐주기" switch and car. Mouse, touch and arrow keys all work. */
(function (root) {
  'use strict';
  var SD = root.SD, set = SD.save.d.set;
  function $(id) { return document.getElementById(id); }
  var MODES = [['speed', '스피드전', '드리프트와 부스터로 겨루기'], ['item', '아이템전', '로켓, 기름통, 번개까지'], ['time', '타임어택', '내 기록 골라서 붙기'], ['gp', '그랑프리', '맵 5개 연속, 우승컵 2개']];
  var L = SD.lobby = { row: 2, rows: ['row-mode', 'row-map', 'row-diff', 'row-assist', 'row-ghost', 'row-car'], onChange: null, MODES: MODES };
  L.row = 1;
  L.CUPS = [{ name: '햇살컵', lv: '첫 번째 우승컵' }, { name: '달빛컵', lv: '두 번째 우승컵' }];

  L.init = function (onChange) {
    L.onChange = onChange;
    var h = '';
    MODES.forEach(function (m) { h += '<button data-v="' + m[0] + '">' + m[1] + '<small>' + m[2] + '</small></button>'; });
    $('row-mode').innerHTML = h;
    h = '';
    SD.MAPS.forEach(function (m, i) {
      h += '<button class="map" data-v="' + i + '" style="--a:' + m.ui[0] + ';--b:' + m.ui[1] + '"><img alt="" src="img/' + m.id + '.jpg" onerror="this.remove()"><canvas width="220" height="124"></canvas><span class="nm">' + m.name + '</span><span class="md"></span></button>';
    });
    $('row-map').innerHTML = h;
    each('#row-map .map', function (b, i) { outline(b.querySelector('canvas'), SD.trackFor(i)); });
    h = '';
    SD.RACERS.forEach(function (r, i) { h += '<button data-v="' + i + '" aria-label="' + r.name + '" style="--c:' + SD.css(SD.hex(r.primary)) + ';--d:' + SD.css(SD.hex(r.accent)) + '"></button>'; });
    $('cars').innerHTML = h;
    each('#row-mode button', function (b) { tap(b, 0, function () { L.set('mode', b.getAttribute('data-v')); }); });
    each('#row-map .map', function (b, i) { tap(b, 1, function () { L.set('map', set.mode === 'gp' ? (i >= 5 ? 5 : 0) : i); }); });
    each('#diff button', function (b, i) { tap(b, 2, function () { L.set('diff', i); }); });
    tap($('assist'), 3, function () { L.set('assist', !set.assist); });
    each('#cars button', function (b, i) { tap(b, 5, function () { L.set('racer', i); }); });
    $('ghosts').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { L.row = 4; pick(b.getAttribute('data-v')); } });
    tap($('gh-copy'), 4, function () { var id = SD.MAPS[set.map].id, r = chosen(id); if (r) L.share(id, r); });
    tap($('gh-save'), 4, function () { var id = SD.MAPS[set.map].id, r = chosen(id); if (r) L.keepRun(id, r); });
    tap($('gh-del'), 4, function () {
      var id = SD.MAPS[set.map].id, r = chosen(id);
      if (!r) return;
      if (sure !== r) { sure = r; SD.audio.play('click'); return; }             // the first press only asks
      sure = null;
      if (SD.save.dropSaved(id, r.id)) { SD.save.setPick(id, 'best'); SD.audio.play('select'); SD.hud.toast('저장한 기록 ' + SD.fmtTime(r.t) + '을 지웠어요'); }
      else SD.hud.toast('지우지 못했어요. 브라우저 저장 공간을 확인해 주세요');
    });
    tap($('gh-t0'), 4, function () { tab = 0; sure = null; SD.audio.play('click'); });
    tap($('gh-t1'), 4, function () { tab = 1; sure = null; SD.audio.play('click'); });
    L.paint();
  };
  function each(q, fn) { Array.prototype.forEach.call(document.querySelectorAll(q), fn); }
  function tap(el, row, fn) { el.addEventListener('click', function (e) { e.preventDefault(); el.blur(); L.row = row; fn(); L.paint(); }); }

  L.set = function (key, v) {
    if (set[key] === v) return;
    set[key] = v;
    SD.save.write();
    SD.audio.play(key === 'assist' ? 'got' : 'select');
    L.paint();
    if (L.onChange) L.onChange(key);
  };

  // ---- which ghost to race: the ten best (tab 0) or the runs the player kept (tab 1)
  var tab = 0, tabFor = '', sure = null;
  function choices(id) { return ['none'].concat(SD.save.runs(id).map(function (r) { return String(r.id); }), SD.save.friend(id) ? ['friend'] : [], SD.save.saved(id).map(function (r) { return 's' + r.id; })); }
  function current(id) { var v = SD.save.pick(id), l = SD.save.runs(id); return v === 'best' ? (l.length ? String(l[0].id) : 'none') : String(v); }
  function chosen(id) { var v = current(id), s = v[0] === 's'; return (s ? SD.save.saved(id) : SD.save.runs(id)).filter(function (r) { return (s ? 's' : '') + r.id === v && r.n > 8; })[0]; }
  function pick(v) {
    var id = SD.MAPS[set.map].id, l = SD.save.runs(id);
    SD.save.setPick(id, v === 'none' || v === 'friend' || v[0] === 's' ? v : (l[0] && String(l[0].id) === v ? 'best' : +v));      // first place stays "whatever is first"
    sure = null; tabFor = ''; SD.audio.play('select'); L.paint();
  }
  function paintGhosts(id) {
    var l = SD.save.runs(id), f = SD.save.friend(id), s = SD.save.saved(id), v = current(id), h = '', r = chosen(id), key = id + v;
    if (tabFor !== key) { if (v !== 'none') tab = v[0] === 's' ? 1 : 0; else if (tabFor.indexOf(id) !== 0 && tabFor) tab = 0; tabFor = key; sure = null; }      // show the list the chosen ghost is in
    function b(k, a, t) { h += '<button data-v="' + k + '"' + (k === v ? ' class="on"' : '') + '><span>' + a + '</span><b>' + t + '</b></button>'; }
    if (tab) s.forEach(function (q, i) { b('s' + q.id, (i + 1) + '위', SD.fmtTime(q.t)); });
    else { l.forEach(function (q, i) { b(String(q.id), (i + 1) + '위', SD.fmtTime(q.t)); }); if (f) b('friend', '친구', SD.fmtTime(f.t)); }
    if (tab ? s.length : l.length || f) b('none', '혼자 달리기', '');
    $('ghosts').innerHTML = h;
    $('gh-h').textContent = tab ? (s.length ? '' : '저장한 기록은 순위가 바뀌어도 그대로 남아요. 완주하고 \'기록 저장\'을 눌러 보세요') : !l.length && !f ? '완주하면 기록이 쌓여요. 10위까지 골라서 붙을 수 있어요' : '';
    if (v[0] === 's' ? !tab : tab) r = null;                                     // the buttons act on what this list shows
    $('gh-t0').classList.toggle('on', !tab); $('gh-t1').classList.toggle('on', !!tab);
    $('gh-t1').textContent = '저장한 기록' + (s.length ? ' ' + s.length : '');
    $('gh-copy').style.display = r ? '' : 'none';
    $('gh-save').style.display = r && !tab && !SD.save.isSaved(id, r) ? '' : 'none';
    $('gh-del').style.display = r && tab ? '' : 'none';
    $('gh-del').textContent = sure && sure === r ? '삭제?' : '삭제'; $('gh-del').classList.toggle('sure', !!sure && sure === r);
  }
  /** Keep a run apart from the ranking and say how it went. */
  L.keepRun = function (id, r, over) {
    var a = SD.save.saveRun(id, r, over);
    SD.audio.play(a === 'ok' ? 'got' : 'click');
    if (a !== 'full' || SD.game.state === 'lobby') SD.hud.toast(a === 'ok' ? SD.fmtTime(r.t) + ' 저장! 맵 고르기에서 붙어 보세요' : a === 'same' ? '이미 저장한 기록이에요' : a === 'full' ? '10개가 꽉 찼어요. 하나 지워 주세요' : '브라우저 저장 공간이 모자라서 저장하지 못했어요');
    return a;
  };
  /** Copy a link that carries the whole run, so a friend can race it. */
  L.share = function (id, r) {
    var url = SD.save.link(id, r), ok = function () { SD.hud.toast('링크를 복사했어요. 친구가 열면 이 기록과 붙어요'); }, no = function () { SD.hud.toast('복사가 막혔어요. 브라우저에서 클립보드를 허용해 주세요'); };
    function old() {
      var a = document.createElement('textarea'), done = false;
      a.value = url; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select();
      try { done = document.execCommand('copy'); } catch (e) { /* blocked */ }
      a.remove(); (done ? ok : no)();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, old); else old();
  };

  /** Arrow keys. */
  L.key = function (a) {
    var usable = function (r) { return set.mode === 'time' ? r !== 2 && r !== 3 : r !== 4; }, d;
    if (L.row === 1 && set.mode !== 'gp' && a === 'down' && set.map < 5) { L.set('map', set.map + 5); return; }
    if (L.row === 1 && set.mode !== 'gp' && a === 'up' && set.map >= 5) { L.set('map', set.map - 5); return; }
    if (a === 'up' || a === 'down') {
      d = a === 'down' ? 1 : -1;
      do { L.row = SD.mod(L.row + d, L.rows.length); } while (!usable(L.row));
      SD.audio.play('click'); L.paint();
    } else if (a === 'left' || a === 'right') {
      d = a === 'right' ? 1 : -1;
      if (L.row === 0) { var i = MODES.map(function (m) { return m[0]; }).indexOf(set.mode); L.set('mode', MODES[SD.mod(i + d, 4)][0]); }
      else if (L.row === 1) { if (set.mode === 'gp') L.set('map', set.map >= 5 ? 0 : 5); else L.set('map', SD.mod(set.map + d, SD.MAPS.length)); }
      else if (L.row === 2) L.set('diff', SD.clamp(set.diff + d, 0, 2));
      else if (L.row === 3) L.set('assist', !set.assist);
      else if (L.row === 4) { var id = SD.MAPS[set.map].id, c = choices(id); pick(c[SD.mod(c.indexOf(current(id)) + d, c.length)]); }
      else L.set('racer', SD.mod(set.racer + d, 8));
    }
  };

  var shown = null;
  L.paint = function () {
    var m = SD.MAPS[set.map], solo = set.mode === 'time', gp = set.mode === 'gp', r = SD.save.rec(m.id);
    var cp = set.map >= 5 ? 1 : 0;
    each('#row-mode button', function (b) { b.classList.toggle('on', b.getAttribute('data-v') === set.mode); });
    each('#row-map .map', function (b, i) {
      b.classList.toggle('on', i === set.map && !gp); b.classList.toggle('all', gp && (i >= 5 ? 1 : 0) === cp); b.classList.toggle('out', gp && (i >= 5 ? 1 : 0) !== cp);
      var md = SD.save.medal(SD.MAPS[i], SD.save.rec(SD.MAPS[i].id).ta), e = b.querySelector('.md');
      e.style.background = md ? SD.save.MEDALS[md].c : 'transparent'; e.classList.toggle('none', !md);
    });
    each('#diff button', function (b, i) { b.classList.toggle('on', i === set.diff); });
    each('#cars button', function (b, i) { b.classList.toggle('on', i === set.racer); });
    $('assist').classList.toggle('on', set.assist); $('assist').setAttribute('aria-checked', String(set.assist));
    $('assist-t').textContent = set.assist ? '켜짐' : '꺼짐';
    $('assist-h').textContent = set.assist ? '내가 뒤처지면 앞차들이 천천히 가 줘요' : '아무도 안 기다려요. 실수하면 그대로 뒤처져요!';
    $('car-name').textContent = SD.RACERS[set.racer].name;
    $('row-diff').classList.toggle('hidden', solo); $('row-assist').classList.toggle('hidden', solo); $('row-ghost').classList.toggle('hidden', !solo);
    if (solo) paintGhosts(m.id);
    L.rows.forEach(function (id, i) { $(id).classList.toggle('focus', i === L.row); });
    $('lb-lv').innerHTML = gp ? L.CUPS[cp].lv : '난이도 ' + '<b>' + '★'.repeat(m.level) + '</b>' + '★'.repeat(5 - m.level);
    $('lb-name').textContent = gp ? L.CUPS[cp].name : m.name;
    $('lb-desc').textContent = gp ? SD.MAPS.slice(cp * 5, cp * 5 + 5).map(function (q) { return q.name; }).join(', ') + '을 이어서 달려요. 점수를 다 더해 1등이면 우승!' : m.desc;
    $('lb-feat').textContent = gp ? '1등 10점 · 2등 8점 · 3등 6점' : m.feature;
    var h = '';
    if (gp) h = '<span>내 최고 순위</span><b>' + (SD.save.d.cups[cp] ? SD.save.d.cups[cp] + '위' : '아직 없어요') + '</b>';
    else if (solo) {
      var md2 = SD.save.medal(m, r.ta), nx = md2 < 4 ? md2 : -1;
      h = '<span>내 기록</span><b>' + (r.ta ? SD.fmtTime(r.ta) : '아직 없어요') + '</b>';
      h += nx >= 0 ? '<span>다음 목표</span><b style="color:' + SD.save.MEDALS[nx + 1].c + '">' + SD.save.MEDALS[nx + 1].n + ' ' + SD.fmtTime(m.medals[nx]) + '</b>' : '<span>메달</span><b style="color:#5fe3ff">마스터 달성!</b>';
    } else h = '<span>최고 랩</span><b>' + (r.lap ? SD.fmtTime(r.lap) : '아직 없어요') + '</b>' + (r.win ? '<span>1등</span><b>' + r.win + '번</b>' : '');
    $('lb-rec').innerHTML = h;
    $('lobby').style.setProperty('--a', m.ui[0]); $('lobby').style.setProperty('--b', m.ui[1]);
    var key = gp ? 10 + cp : set.map, info = document.querySelector('#lobby .info');
    if (shown !== null && shown !== key) { info.style.setProperty('--dir', key > shown ? 1 : -1); info.classList.remove('swap'); void info.offsetWidth; info.classList.add('swap'); }
    shown = key;
    var got = 0; SD.MAPS.forEach(function (q) { if (SD.save.medal(q, SD.save.rec(q.id).ta)) got++; });
    $('lb-cups').textContent = '메달 ' + got + ' / ' + SD.MAPS.length;
  };

  function outline(cv, t) {
    var c = cv.getContext('2d'), b = t.bounds, s = Math.min((cv.width - 60) / (b.maxx - b.minx), (cv.height - 34) / (b.maxz - b.minz)), i;
    var ox = cv.width / 2 - (b.maxx + b.minx) / 2 * s, oz = cv.height / 2 - (b.maxz + b.minz) / 2 * s;
    function path() { c.beginPath(); for (i = 0; i < t.N; i += 3) c.lineTo(t.px[i] * s + ox, t.pz[i] * s + oz); c.closePath(); c.stroke(); }
    c.lineJoin = 'round'; c.strokeStyle = 'rgba(8,12,28,.55)'; c.lineWidth = 9; path(); c.strokeStyle = '#fff'; c.lineWidth = 4.5; path();
  }
})(window);
