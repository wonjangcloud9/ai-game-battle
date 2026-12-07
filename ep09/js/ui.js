/* 화면 전환, 상단 정보, 정산표, 전체 화면, 소리 버튼 */
(function () {
  'use strict';
  const T = window.T, $ = id => document.getElementById(id);
  const KEY = 'dalgrak-toast-best-v1';
  let len = 240, resultShown = false, lastHud = '';

  function loadBest() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function saveBest(b) { try { localStorage.setItem(KEY, JSON.stringify(b)); } catch (e) { /* 저장 못 해도 게임은 계속 */ } }
  function show(id, on) { $(id).classList.toggle('hidden', !on); }
  function bestLine() {
    const b = loadBest();
    return b ? '내 최고 기록: ' + b.grade + ' · ' + b.score + '점 · 매출 ' + T.won(b.money) + '원' : '';
  }

  // 타이틀 뒤에 깔리는 가게 풍경
  T.demo = function () {
    const S = T.newGame(240);
    S.mode = 'title'; S.level = 3; S.orderSeq = 1;
    const put = (z, i, sub, d0, d1, down) => { const it = T.mkItem(z, sub); it.d = [d0, d1]; it.down = down; it.flips = down; it.age = 9; it.buttered = true; S.slots[z][i].item = it; };
    put('bread', 0, 'plain', 1.3, 0.5, 1); put('bread', 1, 'plain', 0.6, 0, 0); put('bread', 4, 'grain', 1.2, 1.1, 1); put('bread', 5, 'plain', 0.2, 0, 0);
    put('egg', 0, 'egg', 1.2, 0.4, 1); put('egg', 1, 'egg', 0.5, 0, 0); put('ham', 0, 'slice', 1.2, 0.3, 1); put('ham', 2, 'bacon', 0.7, 0, 0); put('ham', 3, 'thick', 1.4, 1.0, 1);
    S.slots.bread[2].butter = true; S.slots.bread[3].butter = true;
    for (let i = 0; i < 3; i++) { const o = T.genOrder(); o.state = 'rail'; o.patience = 100; o.deadline = 100 - i * 30; S.rail[i] = o; }
    return S;
  };

  function start() {
    T.audio.init(); T.audio.resume();
    T.newGame(len); resultShown = false; lastHud = '';
    show('title', false); show('result', false); show('pause', false); show('hud', true);
    $('cv').classList.add('playing');
    T.audio.setLoop('hood', 0.10); T.audio.play('start');
  }
  function toTitle() {
    T.demo(); resultShown = false;
    show('title', true); show('result', false); show('pause', false); show('hud', false);
    $('cv').classList.remove('playing');
    for (const k of ['sizzle', 'fry', 'soup', 'hood']) T.audio.setLoop(k, 0);
    T.audio.resume();
    $('bestLine').textContent = bestLine();
  }
  function pause(on) {
    const S = T.S; if (!S || S.over) return;
    if (on && S.mode === 'play') {
      S.mode = 'pause'; S.hands.L.down = S.hands.R.down = false; S.hands.R.stirring = false;
      show('pause', true); $('cv').classList.remove('playing'); T.audio.suspend();
    } else if (!on && S.mode === 'pause') {
      S.mode = 'play'; show('pause', false); $('cv').classList.add('playing'); T.audio.resume();
    }
  }
  function toggleFull() {
    const d = document, el = d.documentElement;
    try {
      if (!d.fullscreenElement && !d.webkitFullscreenElement) {
        const p = (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
        if (p && p.catch) p.catch(function () {});
      } else {
        const p = (d.exitFullscreen || d.webkitExitFullscreen).call(d);
        if (p && p.catch) p.catch(function () {});
      }
    } catch (e) { /* 전체 화면을 못 쓰는 환경 */ }
  }
  function toggleMute() {
    T.audio.setMuted(!T.audio.muted);
    $('btnMute').textContent = T.audio.muted ? '🔇' : '🔊';
  }

  function showResult() {
    const S = T.S, r = T.calcScore(S), gr = T.GRADES[r.gi];
    resultShown = true;
    $('rMoney').textContent = T.won(S.money) + '원';
    $('rMade').textContent = S.made + '개';
    $('rOrders').textContent = S.ordersDone + '건';
    $('rBurn').textContent = S.burned + '개';
    $('rHyg').textContent = S.hygiene + '회';
    $('rMiss').textContent = S.missed + '건';
    $('rMist').textContent = S.mistakes + '개';
    $('rScore').textContent = r.score + '점';
    $('rGrade').textContent = gr.name;
    $('rComment').textContent = gr.say;
    $('rLadder').innerHTML = T.GRADES.map(function (x, i) {
      return '<li class="' + (i === r.gi ? 'now' : i < r.gi ? 'got' : '') + '"><span>' + x.name + '</span><span>' + (i ? x.min + '점~' : '') + '</span></li>';
    }).join('');
    const b = loadBest();
    if (!b || r.score > b.score) {
      saveBest({ score: r.score, grade: gr.name, money: S.money, len: S.dur });
      $('rBest').textContent = b ? '최고 기록 갱신! (이전 ' + b.score + '점)' : '첫 기록이 저장됐어요.';
    } else $('rBest').textContent = bestLine();
    const st = document.querySelector('.stamp'); st.style.animation = 'none'; void st.offsetWidth; st.style.animation = '';
    show('result', true); show('hud', false); $('cv').classList.remove('playing');
    T.audio.setLoop('hood', 0); T.audio.play('grade', r.gi);
  }

  T.ui = {
    init: function () {
      $('btnStart').onclick = start; $('btnAgain').onclick = start; $('btnRestart').onclick = function () { T.audio.resume(); start(); };
      $('btnHome').onclick = toTitle; $('btnQuit').onclick = toTitle;
      $('btnResume').onclick = function () { pause(false); };
      $('btnPause').onclick = function () { pause(true); };
      $('btnFull').onclick = toggleFull; $('btnFull2').onclick = toggleFull;
      $('btnMute').onclick = toggleMute;
      document.querySelectorAll('.lenb').forEach(function (b) {
        b.onclick = function () {
          len = +b.dataset.len;
          document.querySelectorAll('.lenb').forEach(x => x.classList.toggle('on', x === b));
          T.audio.init(); T.audio.play('click');
        };
      });
      const pickHand = function (side) { T.touchHand = side; $('thL').classList.toggle('on', side === 'L'); $('thR').classList.toggle('on', side === 'R'); };
      $('thL').onclick = function () { pickHand('L'); }; $('thR').onclick = function () { pickHand('R'); };
      window.addEventListener('keydown', function (e) {
        if (e.repeat) return;
        const S = T.S, mode = S ? S.mode : 'title';
        if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(true); else if (mode === 'pause') pause(false); }
        else if (e.code === 'KeyM') toggleMute();
        else if ((e.code === 'Enter' || e.code === 'Space') && (mode === 'title' || (S && S.over && resultShown))) { e.preventDefault(); start(); }
      });
      document.addEventListener('contextmenu', function (e) { if (T.S && T.S.mode === 'play') e.preventDefault(); });
      document.addEventListener('visibilitychange', function () { if (document.hidden) pause(true); });
      window.addEventListener('blur', function () { pause(true); });
      $('bestLine').textContent = bestLine();
      // 손가락이 기본 입력인 기기는 손 버튼을 처음부터 띄운다
      if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) T.ui.showTouch();
    },
    showTouch: function () { T.touchMode = true; show('touchHands', true); },
    tick: function () {
      const S = T.S; if (!S || S.mode === 'title') return;
      if (S.over && S.overT > 1.5 && !resultShown) showResult();
      const left = Math.max(0, Math.ceil(S.dur - S.t));
      const key = left + '|' + S.money + '|' + S.made + '|' + S.burned + '|' + S.hygiene + '|' + S.level;
      if (key === lastHud) return; lastHud = key;
      $('hTime').textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
      $('hTimeBar').style.width = (100 * (1 - S.t / S.dur)) + '%';
      $('hTime').parentNode.classList.toggle('low', left <= 10);
      $('hRush').textContent = S.level; $('hMoney').textContent = T.won(S.money);
      $('hMade').textContent = S.made; $('hBurn').textContent = S.burned; $('hHyg').textContent = S.hygiene;
    },
    start: start, pause: pause
  };
})();
