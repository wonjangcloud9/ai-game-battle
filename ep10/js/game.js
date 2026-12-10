/* 6,561가지 고백 — 세 AI가 쓴 대본(data/heroines.js)을 그대로 읽어 돌리는 선택지 미연시.
   대사·선택지·호감도 숫자는 전부 AI가 쓴 것. 여기서는 고치지 않고 보여 주기만 한다. */
(() => {
  'use strict';
  const DATA = window.HEROINES || { order: [], list: {} };
  const FACE = { '기본': 'base', '웃음': 'smile', '정색': 'cold', '당황': 'flustered', '화남': 'angry', '설렘': 'love' };
  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const SAVE = 'confess6561.v1';
  const LIFT = { gemini: 64 };   // 그림마다 머리 위 빈칸이 달라서, 얼굴 높이를 맞추려고 올리는 px
  const SHUFFLE = true;      // 선택지 자리 섞기
  let S = null;              // 지금 판: {key, i, score, picks}
  let advance = null;        // 다음으로 넘기는 함수(대사 중일 때만)
  let pickKey = null;        // 숫자 키로 고르는 함수(선택지 떴을 때만)

  /* ---------- 창 크기에 맞추기 ---------- */
  function fit() {
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    stage.style.transform = `translate(${(innerWidth - 1920 * s) / 2}px, ${(innerHeight - 1080 * s) / 2}px) scale(${s})`;
  }
  addEventListener('resize', fit); fit();

  /* ---------- 기록 (브라우저에만) ---------- */
  function loadRec() { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch (e) { return {}; } }
  function saveRec(r) { try { localStorage.setItem(SAVE, JSON.stringify(r)); } catch (e) { /* 저장 못 해도 게임은 됨 */ } }
  function record(key, win) {
    const r = loadRec();
    const me = r[key] || { tries: 0, wins: 0, first: null };
    me.tries += 1;
    if (win) { me.wins += 1; if (me.first === null) me.first = me.tries; }
    r[key] = me; saveRec(r);
    return me;
  }

  /* ---------- 소리 (작은 효과음만) ---------- */
  let ac = null;
  function beep(freq, dur, type, vol) {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(vol || 0.06, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + dur);
    } catch (e) { /* 소리 없이 진행 */ }
  }
  const sfx = {
    pick: () => beep(660, 0.08, 'triangle'),
    up: () => { beep(784, 0.12, 'triangle'); setTimeout(() => beep(1047, 0.18, 'triangle'), 90); },
    down: () => { beep(330, 0.16, 'sawtooth', 0.045); setTimeout(() => beep(220, 0.26, 'sawtooth', 0.045), 110); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.22, 'triangle'), i * 110)),
    lose: () => [392, 330, 262].forEach((f, i) => setTimeout(() => beep(f, 0.3, 'sine'), i * 170)),
  };

  /* ---------- 화면 바꾸기 ---------- */
  function show(name) {
    ['title', 'select', 'result'].forEach((id) => $(id).classList.toggle('hidden', id !== name));
    const inGame = name === 'game' || name === 'result';
    ['hud', 'dialog'].forEach((id) => $(id).classList.toggle('hidden', !inGame));
    $('situation').classList.toggle('hidden', name !== 'game');
    $('homeBtn').classList.toggle('hidden', name !== 'game');
    if (name !== 'game') { $('choices').classList.add('hidden'); stage.classList.remove('choosing'); }
  }

  function setFace(key, face) {
    const h = DATA.list[key];
    const img = $('spriteImg'), fb = $('spriteFallback');
    const file = `img/${key}/${FACE[face] || 'base'}.webp`;
    fb.querySelector('b').textContent = face;
    fb.querySelector('span').textContent = h.script.heroine.name;
    img.onload = () => { img.style.display = 'block'; fb.style.display = 'none'; };
    img.onerror = () => { img.style.display = 'none'; fb.style.display = ''; };   // 그림이 아직 없으면 색 덩어리로
    if (img.getAttribute('src') !== file) img.setAttribute('src', file);
    $('sprite').dataset.face = face;
  }

  function setBg(key, i) {
    const h = DATA.list[key];
    const bg = $('bg');
    const file = h.bg && h.bg[i];
    bg.dataset.label = h.script.scenes[i] ? `장면 ${i + 1}` : '';
    if (!file) { bg.style.backgroundImage = ''; bg.classList.add('placeholder'); return; }
    const probe = new Image();
    probe.onload = () => { bg.style.backgroundImage = `url("img/bg/${file}")`; bg.classList.remove('placeholder'); };
    probe.onerror = () => { bg.style.backgroundImage = ''; bg.classList.add('placeholder'); };
    probe.src = `img/bg/${file}`;
  }

  function hud() {
    const h = DATA.list[S.key];
    const need = h.script.clear_score;
    $('scoreNow').textContent = S.score;
    $('scoreNow').classList.toggle('minus', S.score < 0);
    $('scoreNeed').textContent = need;
    $('gaugeFill').style.width = Math.max(0, Math.min(100, (S.score / need) * 100)) + '%';
    $('turnNow').textContent = Math.min(S.i + 1, h.script.scenes.length);
    $('who').textContent = `${h.brand}가 쓴 여주인공 · ${h.script.heroine.name}`;
  }

  function popDelta(d) {
    const el = $('deltaPop');
    el.className = '';
    void el.offsetWidth;                       // 애니메이션 다시 시작
    el.textContent = (d > 0 ? '+' : d < 0 ? '−' : '±') + Math.abs(d);
    el.className = d > 0 ? 'plus' : d < 0 ? 'minus' : 'zero';
    const sp = $('sprite');
    sp.classList.remove('bump', 'shake'); void sp.offsetWidth;
    sp.classList.add(d >= 0 ? 'bump' : 'shake');
    const heart = $('heart'); heart.classList.remove('beat'); void heart.offsetWidth; heart.classList.add('beat');
    if (d > 0) sfx.up(); else if (d < 0) sfx.down(); else sfx.pick();
  }

  /* ---------- 대사 한 줄: 글자가 찍히고, 누르면 다 뜨고, 한 번 더 누르면 다음 ---------- */
  function say(who, text, me) {
    return new Promise((resolve) => {
      const box = $('dialog'), out = $('text'), hint = $('nextHint');
      box.classList.toggle('me', !!me);
      $('nameTag').textContent = who;
      // 긴 대사는 글자를 줄여서 창 안에 다 들어가게
      for (const px of [48, 44, 40, 36, 32]) { out.style.fontSize = px + 'px'; out.textContent = text; if (out.scrollHeight <= out.clientHeight + 2) break; }
      out.textContent = ''; hint.classList.remove('on');
      const chars = Array.from(text);
      let n = 0, done = false;
      const timer = setInterval(() => {
        n += 1; out.textContent = chars.slice(0, n).join('');
        if (n >= chars.length) finish();
      }, 26);
      function finish() { if (done) return; done = true; clearInterval(timer); out.textContent = text; hint.classList.add('on'); }
      advance = () => {
        if (!done) { finish(); return; }
        advance = null; hint.classList.remove('on'); resolve();
      };
    });
  }

  function choose(list) {
    return new Promise((resolve) => {
      const wrap = $('choices');
      wrap.textContent = '';
      // 화면에 놓는 순서만 판마다 섞는다(글자·숫자는 그대로). AI가 정답을 늘 같은 자리에 써도 자리로는 못 맞히게.
      const order = list.map((_, i) => i);
      if (SHUFFLE) for (let i = order.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      S.shown = order.map((o) => o + 1);        // 화면 1·2·3번 자리에 놓인 '원래 번호'
      const done = (pos) => { pickKey = null; wrap.classList.add('hidden'); stage.classList.remove('choosing'); sfx.pick(); resolve(order[pos]); };
      order.forEach((orig, pos) => {
        const b = document.createElement('button');
        const em = document.createElement('em'); em.textContent = String(pos + 1);
        const tx = document.createElement('span'); tx.textContent = list[orig].text;
        b.append(em, tx);
        b.addEventListener('click', (e) => { e.stopPropagation(); done(pos); });
        wrap.append(b);
      });
      wrap.classList.remove('hidden');
      stage.classList.add('choosing');        // 여주인공이 왼쪽으로 비켜 서고 선택지는 오른쪽에
      pickKey = (n) => { if (n >= 1 && n <= order.length) done(n - 1); };
    });
  }

  /* ---------- 한 판 ---------- */
  async function play(key) {
    const h = DATA.list[key], sc = h.script;
    S = { key, i: 0, score: 0, picks: [] };
    stage.style.setProperty('--brand', h.color);
    stage.style.setProperty('--lift', `${LIFT[key] || 0}px`);
    show('game'); setFace(key, '기본'); hud();
    for (let i = 0; i < sc.scenes.length; i += 1) {
      const scene = sc.scenes[i];
      S.i = i; setBg(key, i); hud();
      $('situation').textContent = scene.situation;
      setFace(key, '기본');
      await say(sc.heroine.name, scene.line);
      const idx = await choose(scene.choices);
      const c = scene.choices[idx];
      S.picks.push(idx + 1);
      await say('나', c.text, true);
      S.score += c.delta;
      setFace(key, c.face); popDelta(c.delta); hud();
      await say(sc.heroine.name, c.reply);
    }
    const win = S.score >= sc.clear_score;
    $('situation').textContent = '고백';
    setFace(key, win ? '설렘' : '정색');
    await say(sc.heroine.name, win ? sc.ending_success : sc.ending_fail);
    finish(key, win);
  }

  function finish(key, win) {
    const h = DATA.list[key], sc = h.script, st = h.stats;
    const me = record(key, win);
    const stamp = $('stamp');
    stamp.textContent = win ? '고백 성공' : '차였습니다';
    stamp.className = win ? 'win' : 'lose';
    $('resWho').textContent = `${sc.heroine.name} · ${h.brand}가 쓴 여주인공`;
    $('resScore').textContent = `${S.score} / 기준 ${sc.clear_score}`;
    $('resWin').textContent = `${st.win.toLocaleString('ko-KR')}가지`;
    $('resRate').textContent = `${st.rate_pct}%`;
    $('resTry').textContent = win && me.first === me.tries ? `${me.tries}번 만에 성공` : `도전 ${me.tries}번 · 성공 ${me.wins}번`;
    $('resPath').textContent = S.picks.join('-');
    show('result');
    if (win) sfx.win(); else sfx.lose();
  }

  /* ---------- 고르기 화면 ---------- */
  function buildCards() {
    const wrap = $('cards'); wrap.textContent = '';
    const rec = loadRec();
    DATA.order.forEach((key, n) => {
      const h = DATA.list[key]; if (!h) return;
      const hero = h.script.heroine, me = rec[key];
      const card = document.createElement('button');
      card.className = 'card'; card.style.setProperty('--brand', h.color); card.dataset.key = key;
      const pic = document.createElement('div'); pic.className = 'pic';
      const ph = document.createElement('div'); ph.className = 'ph';
      const img = document.createElement('img'); img.alt = '';
      img.onerror = () => img.remove();
      img.src = `img/${key}/base.webp`;
      const tag = document.createElement('div'); tag.className = 'tag'; tag.textContent = `${h.brand}가 쓴 여주인공`;
      const num = document.createElement('div'); num.className = 'num'; num.textContent = String(n + 1);
      pic.append(ph, img, tag, num);
      const body = document.createElement('div'); body.className = 'body';
      const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = hero.name;
      const job = document.createElement('div'); job.className = 'job'; job.textContent = `${hero.age}살 · ${hero.job}`;
      const per = document.createElement('div'); per.className = 'per'; per.textContent = hero.personality;
      const r = document.createElement('div'); r.className = 'rec';
      const left = document.createElement('span'); left.textContent = me ? `도전 ${me.tries}번 · 성공 ${me.wins}번` : '아직 안 해 봄';
      const right = document.createElement('span'); right.append('성공률 ');
      const rb = document.createElement('b'); rb.textContent = me ? `${h.stats.rate_pct}%` : '???'; right.append(rb);   // 한 번 해 봐야 보임
      r.append(left, right);
      body.append(nm, job, per, r);
      card.append(pic, body);
      card.addEventListener('click', () => { sfx.pick(); play(key); });
      wrap.append(card);
    });
    if (!DATA.order.length) wrap.textContent = '대본이 아직 없습니다.';
  }
  function toSelect() { S = null; advance = null; pickKey = null; buildCards(); show('select'); }

  /* ---------- 오프닝 영상: video/opening.mp4가 있으면 틀고, 없으면 바로 넘어감 ---------- */
  let skipOpening = null;                     // 오프닝이 도는 동안만: Space·Enter·Esc로 건너뛰기
  function opening() {
    return new Promise((resolve) => {
      const wrap = $('openingWrap'), v = $('opening');
      let over = false;
      const end = () => { if (over) return; over = true; skipOpening = null; v.pause(); wrap.classList.add('hidden'); resolve(); };
      skipOpening = end;
      v.onended = end; v.onerror = end; $('skipBtn').onclick = end;
      v.src = 'video/opening.mp4';
      wrap.classList.remove('hidden');
      const p = v.play(); if (p && p.catch) p.catch(end);
      setTimeout(() => { if (v.readyState === 0) end(); }, 2500);   // 파일이 없을 때
    });
  }

  /* ---------- 입력 ---------- */
  $('startBtn').addEventListener('click', async () => { sfx.pick(); if (DATA.opening) await opening(); toSelect(); });
  $('againBtn').addEventListener('click', () => { if (S) play(S.key); });
  $('otherBtn').addEventListener('click', toSelect);
  $('homeBtn').addEventListener('click', (e) => { e.stopPropagation(); location.reload(); });
  $('fsBtn').addEventListener('click', (e) => { e.stopPropagation(); fullscreen(); });
  $('dialog').addEventListener('click', () => { if (advance) advance(); });
  $('bg').addEventListener('click', () => { if (advance) advance(); });
  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
  }
  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.key === 'f' || e.key === 'F' || e.key === 'ㄹ') { fullscreen(); return; }
    if (skipOpening && (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape')) { e.preventDefault(); skipOpening(); return; }
    if (pickKey && /^[1-3]$/.test(e.key)) { pickKey(Number(e.key)); return; }
    if ((e.key === ' ' || e.key === 'Enter') && advance) { e.preventDefault(); advance(); return; }
    if (!$('select').classList.contains('hidden') && /^[1-3]$/.test(e.key)) {
      const key = DATA.order[Number(e.key) - 1]; if (key) { sfx.pick(); play(key); }
    }
  });

  // 검사용: 지금 상태를 밖에서 읽을 수 있게
  window.__game = { state: () => (S ? { ...S, picks: [...S.picks] } : null), data: DATA };
  show('title');
})();
