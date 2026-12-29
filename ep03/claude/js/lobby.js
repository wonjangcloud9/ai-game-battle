/* SUNDRIFT GP 2 — lobby: mode, map, rivals, "AI 봐주기" switch and car. Mouse, touch and arrow keys all work. */
(function (root) {
  'use strict';
  var SD = root.SD, set = SD.save.d.set;
  function $(id) { return document.getElementById(id); }
  var MODES = [['speed', '스피드전', '드리프트와 부스터로 겨루기'], ['item', '아이템전', '로켓, 기름통, 번개까지'], ['time', '타임어택', '어제의 나와 달리기'], ['gp', '그랑프리', '맵 5개 연속, 우승컵 2개']];
  var L = SD.lobby = { row: 2, rows: ['row-mode', 'row-map', 'row-diff', 'row-assist', 'row-car'], onChange: null, MODES: MODES };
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
    each('#cars button', function (b, i) { tap(b, 4, function () { L.set('racer', i); }); });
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

  /** Arrow keys. */
  L.key = function (a) {
    var usable = function (r) { return !(set.mode === 'time' && (r === 2 || r === 3)); }, d;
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
    $('row-diff').classList.toggle('off', solo); $('row-assist').classList.toggle('off', solo);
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
