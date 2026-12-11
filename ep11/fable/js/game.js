/* 솔솔 카드놀이 — 화면과 조작 */
(function () {
  'use strict';

  const E = SS.Engine, Art = SS.Art, Sfx = SS.Audio;
  const $ = id => document.getElementById(id);
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장을 못 해도 게임은 계속돼요 */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* 위와 같아요 */ } }
  };

  const settings = Object.assign({ draw: 1, sound: true, solvable: true }, store.get('solsol.settings', {}));
  const stats = Object.assign({ played: 0, won: 0, bestScore: 0, bestTime: 0 }, store.get('solsol.stats', {}));

  const board = $('board'), cards = [], inner = [], pos = [], fly = [];
  const slots = { stock: null, waste: null, found: [], tab: [] };
  let M = {}, state = null, history = [], elapsed = 0, running = false, lastTick = 0, counted = false;
  let locked = false, won = false, drag = null, lastTap = null, marked = [];
  let timers = [], zTimer = 0, hintTimer = 0, toastTimer = 0;

  /* ---------- 화면 만들기 ---------- */
  function build() {
    document.body.insertAdjacentHTML('afterbegin', Art.defs());
    let h = '<div class="slot stock"><svg viewBox="0 0 24 24"><use href="#i-again"/></svg></div><div class="slot waste"></div>';
    for (let i = 0; i < 4; i++) h += '<div class="slot found"><svg viewBox="0 0 32 32"><use href="#su' + i + '"/></svg></div>';
    for (let i = 0; i < 7; i++) h += '<div class="slot tab"></div>';
    board.insertAdjacentHTML('afterbegin', h);
    const all = board.querySelectorAll('.slot');
    slots.stock = all[0]; slots.waste = all[1];
    for (let i = 0; i < 4; i++) slots.found.push(all[2 + i]);
    for (let i = 0; i < 7; i++) slots.tab.push(all[6 + i]);
    for (let id = 0; id < 52; id++) {
      const el = document.createElement('div');
      el.className = 'card';
      el.dataset.id = id;
      el.innerHTML = '<div class="ci"><div class="cfw">' + Art.face(id) + '</div><div class="cbw">' + Art.back() + '</div></div>';
      board.appendChild(el);
      cards.push(el); inner.push(el.firstChild); pos.push({ x: 0, y: 0, z: 0, up: false, spin: false }); fly.push(0);
    }
  }

  const xy = (el, x, y) => { el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)'; };

  function measure() {
    const W = board.clientWidth, H = board.clientHeight;
    const pad = Math.max(8, Math.min(24, W * 0.02)), g = 0.15;
    let cw = Math.min((W - 2 * pad) / (7 + 6 * g), 128, (H - 2 * pad) / (1.4 * 4.5));
    cw = Math.max(34, Math.floor(cw));
    const ch = Math.round(cw * 1.4), gap = cw * g, left = (W - (7 * cw + 6 * gap)) / 2;
    M = {
      W, H, pad, cw, ch, top: pad, tabY: pad + ch + Math.max(12, ch * 0.14),
      fan: cw * 0.3, up: ch * 0.27, dn: ch * 0.1, colX: i => left + i * (cw + gap)
    };
    board.style.setProperty('--cw', cw + 'px');
    board.style.setProperty('--ch', ch + 'px');
    board.classList.toggle('compact', cw < 60);
    xy(slots.stock, M.colX(0), M.top); xy(slots.waste, M.colX(1), M.top);
    for (let i = 0; i < 4; i++) xy(slots.found[i], M.colX(3 + i), M.top);
    for (let i = 0; i < 7; i++) xy(slots.tab[i], M.colX(i), M.tabY);
  }

  /* 지금 판 상태에서 카드 52장이 있어야 할 자리 */
  function targets() {
    const t = [], s = state;
    for (let j = 0; j < s.stock.length; j++) { const o = Math.min(3, (j / 8) | 0) * 1.2; t[s.stock[j]] = { x: M.colX(0) - o, y: M.top - o, z: j, up: false }; }
    const wl = s.waste.length, first = Math.max(0, wl - (s.draw === 3 ? 3 : 1));
    for (let j = 0; j < wl; j++) t[s.waste[j]] = { x: M.colX(1) + Math.max(0, j - first) * M.fan, y: M.top, z: j, up: true };
    for (let i = 0; i < 4; i++) for (let j = 0; j < s.found[i].length; j++) t[s.found[i][j]] = { x: M.colX(3 + i), y: M.top, z: j, up: true };
    const avail = M.H - M.tabY - M.ch - M.pad - 6;
    for (let i = 0; i < 7; i++) {
      const col = s.tab[i], dn = s.down[i], upN = Math.max(0, col.length - dn - 1);
      let dnS = M.dn, upS = M.up, need = dn * dnS + upN * upS;
      if (need > avail) { dnS = M.ch * 0.05; need = dn * dnS + upN * upS; }
      if (need > avail && upN) { upS = Math.max(M.ch * 0.165, (avail - dn * dnS) / upN); need = dn * dnS + upN * upS; }
      if (need > avail) { const k = avail / need; dnS *= k; upS *= k; }
      let y = M.tabY;
      for (let j = 0; j < col.length; j++) { t[col[j]] = { x: M.colX(i), y: y, z: j, up: j >= dn }; y += j < dn ? dnS : upS; }
    }
    return t;
  }

  function put(id, p, now, instant) {
    const o = pos[id], el = cards[id];
    if (!instant && (Math.abs(o.x - p.x) > 0.5 || Math.abs(o.y - p.y) > 0.5 || o.spin)) fly[id] = now + 330;
    o.x = p.x; o.y = p.y; o.z = p.z; o.spin = false;
    xy(el, p.x, p.y);
    el.style.zIndex = (fly[id] > now ? 1000 : 0) + p.z;
    el.classList.remove('drag');
    if (o.up !== p.up) { o.up = p.up; inner[id].classList.toggle('up', p.up); }
  }

  function render(instant) {
    const t = targets(), now = performance.now();
    if (instant) board.classList.add('noanim');
    for (let id = 0; id < 52; id++) put(id, t[id], now, instant);
    if (instant) { void board.offsetWidth; board.classList.remove('noanim'); }
    settleZ();
    hud();
  }

  /* 날아가는 동안만 다른 카드 위로 띄웠다가 내려놓아요 */
  function settleZ() {
    clearTimeout(zTimer);
    zTimer = setTimeout(() => {
      const now = performance.now();
      for (let id = 0; id < 52; id++) if (!pos[id].spin) cards[id].style.zIndex = (fly[id] > now ? 1000 : 0) + pos[id].z;
    }, 350);
  }

  const fmt = ms => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  function hud() {
    const sc = $('score');
    if (sc.textContent !== String(state.score)) {
      sc.textContent = state.score;
      sc.classList.remove('bump'); void sc.offsetWidth; sc.classList.add('bump');
    }
    $('moves').textContent = state.moves;
    $('time').textContent = fmt(elapsed);
    $('btn-undo').disabled = !history.length || won || locked;
    $('btn-hint').disabled = won || locked;
    $('btn-auto').classList.toggle('show', !won && !locked && E.canAutoFinish(state));
    $('deal-no').textContent = '판 번호 ' + state.seed + ' · ' + state.draw + '장 뽑기';
  }

  function toast(msg) {
    const el = $('toast');
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  function pop(x, y, delta) {
    if (!delta) return;
    const el = document.createElement('div');
    el.className = 'pop' + (delta < 0 ? ' neg' : '');
    el.textContent = (delta > 0 ? '+' : '−') + Math.abs(delta);
    el.style.left = (x + M.cw / 2) + 'px'; el.style.top = (y + M.ch * 0.2) + 'px';
    board.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }

  /* ---------- 저장 ---------- */
  function save() {
    if (won) return store.del('solsol.game');
    store.set('solsol.game', { v: 1, state: state, history: history.slice(-200), elapsed: elapsed, counted: counted });
  }

  function restore() {
    const g = store.get('solsol.game', null);
    if (!g || g.v !== 1 || !g.state || !g.state.tab) return false;
    const all = g.state.stock.concat(g.state.waste, ...g.state.found, ...g.state.tab);
    if (all.length !== 52 || new Set(all).size !== 52) return false;
    state = g.state; history = g.history || []; elapsed = g.elapsed || 0; counted = !!g.counted;
    return true;
  }

  /* ---------- 한 수 ---------- */
  function begin() {
    history.push(JSON.parse(JSON.stringify(state)));
    if (history.length > 600) history.shift();
    if (!running) { running = true; lastTick = performance.now(); }
    if (!counted) { counted = true; stats.played++; store.set('solsol.stats', stats); }
    clearHint();
  }

  function after() {
    render();
    if (E.isWon(state)) return win();
    save();
  }

  function doDraw() {
    if (locked || won) return;
    if (!state.stock.length && !state.waste.length) return Sfx.invalid();
    begin();
    const r = E.draw(state);
    if (r.type === 'draw') Sfx.draw(); else { Sfx.recycle(); pop(M.colX(0), M.top, r.delta); }
    after();
  }

  function doMove(loc, dest) {
    begin();
    const r = E.move(state, loc, dest);
    if (r.to.pile === 'found') Sfx.found(E.rankOf(r.cards[0])); else Sfx.place();
    if (r.flipped >= 0) setTimeout(Sfx.flip, 150);
    after();
    const p = pos[r.cards[0]];
    pop(p.x, p.y, r.delta);
  }

  function undo() {
    if (locked || won || !history.length) return;
    clearHint();
    state = history.pop();
    Sfx.undo();
    render(); save();
  }

  /* ---------- 끌어다 놓기 ---------- */
  function onDown(e) {
    if (e.button || drag || locked || won) return;
    Sfx.unlock();
    const el = e.target.closest('.card');
    if (!el) { if (e.target.closest('.slot.stock')) doDraw(); return; }
    e.preventDefault();
    const loc = E.locate(state, +el.dataset.id);
    if (loc.pile === 'stock') return doDraw();
    if (!E.movable(state, loc)) return;
    drag = { pid: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, on: false, loc: loc, ids: E.pile(state, loc).slice(loc.idx) };
    try { board.setPointerCapture(e.pointerId); } catch (err) { /* 잡지 못해도 끌기는 돼요 */ }
  }

  function onMove(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.on) {
      if (dx * dx + dy * dy < 36) return;
      drag.on = true;
      clearHint(); Sfx.pick();
      drag.ids.forEach((id, k) => { cards[id].classList.add('drag'); cards[id].style.zIndex = 3000 + k; });
    }
    drag.dx = dx; drag.dy = dy;
    drag.ids.forEach(id => xy(cards[id], pos[id].x + dx, pos[id].y + dy));
  }

  function onUp(e, cancel) {
    if (!drag || e.pointerId !== drag.pid) return;
    const d = drag;
    drag = null;
    try { board.releasePointerCapture(d.pid); } catch (err) { /* 이미 풀렸어요 */ }
    if (!d.on) { if (!cancel) tap(d, e); return; }
    const now = performance.now();
    d.ids.forEach(id => { fly[id] = now + 330; });
    const t = cancel ? null : dropTarget(d);
    if (t && t.dest) return doMove(d.loc, t.dest);
    if (t && t.bad) Sfx.invalid();
    render();
  }

  /* 끌던 카드와 가장 많이 겹친 자리를 골라요 */
  function dropTarget(d) {
    const p = pos[d.ids[0]], x = p.x + d.dx, y = p.y + d.dy, area = M.cw * M.ch, list = [];
    const ov = (rx, ry, rw, rh) => {
      const w = Math.min(x + M.cw, rx + rw) - Math.max(x, rx), h = Math.min(y + M.ch, ry + rh) - Math.max(y, ry);
      return w > 0 && h > 0 ? w * h : 0;
    };
    const see = (a, dest) => { if (a > area * 0.1) list.push({ a: a, dest: dest, ok: E.canMove(state, d.loc, dest) }); };
    for (let i = 0; i < 4; i++) see(ov(M.colX(3 + i), M.top, M.cw, M.ch), { pile: 'found', i: i });
    for (let i = 0; i < 7; i++) if (!(d.loc.pile === 'tab' && d.loc.i === i)) see(ov(M.colX(i), M.tabY, M.cw, M.H - M.tabY), { pile: 'tab', i: i });
    list.sort((a, b) => b.a - a.a);
    for (let k = 0; k < list.length; k++) if (list[k].ok && (k === 0 || list[k].a > area * 0.3)) return { dest: list[k].dest };
    return { bad: list.length > 0 };
  }

  /* 한 번 누르면 알맞은 자리로 보내요 */
  function tap(d, e) {
    if (d.loc.pile === 'found') return;
    const now = performance.now();
    if (lastTap && now - lastTap.t < 380 && Math.abs(e.clientX - lastTap.x) < 12 && Math.abs(e.clientY - lastTap.y) < 12) return;   // 두 번 누르기로 다음 카드까지 딸려 가는 걸 막아요
    const dest = E.bestDest(state, d.loc);
    if (dest) { lastTap = { t: now, x: e.clientX, y: e.clientY }; return doMove(d.loc, dest); }
    Sfx.invalid();
    d.ids.forEach(id => { const c = inner[id]; c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); setTimeout(() => c.classList.remove('shake'), 340); });
  }

  /* ---------- 힌트 ---------- */
  function clearHint() {
    clearTimeout(hintTimer);
    marked.forEach(el => el.classList.remove('hint', 'hint-to'));
    marked = [];
  }

  function showHint() {
    if (locked || won) return;
    clearHint(); Sfx.unlock();
    const h = E.hint(state);
    if (!h) { Sfx.invalid(); return toast('둘 수 있는 수가 없어요. 되돌리기나 새 게임을 써 보세요.'); }
    Sfx.hint();
    if (h.type === 'draw') {
      const el = state.stock.length ? cards[state.stock[state.stock.length - 1]] : slots.stock;
      el.classList.add('hint'); marked = [el];
    } else {
      const from = E.pile(state, h.loc).slice(h.loc.idx).map(id => cards[id]);
      const dp = E.pile(state, h.dest);
      const to = dp.length ? cards[dp[dp.length - 1]] : (h.dest.pile === 'found' ? slots.found : slots.tab)[h.dest.i];
      from.forEach(el => el.classList.add('hint')); to.classList.add('hint-to');
      marked = from.concat([to]);
    }
    if (h.dead) toast('이대로는 끝까지 풀기 어려워 보여요. 되돌리기를 써 보세요.');
    hintTimer = setTimeout(clearHint, 2600);
  }

  /* ---------- 자동 완성 ---------- */
  function autoFinish() {
    if (locked || won || !E.canAutoFinish(state)) return;
    Sfx.unlock(); clearHint();
    locked = true;
    (function step() {
      const a = E.autoStep(state);
      if (!a) { locked = false; return after(); }
      begin();
      const r = E.collect(state, a);
      Sfx.found(E.rankOf(r.card));
      render();
      if (E.isWon(state)) { locked = false; return win(); }
      timers.push(setTimeout(step, 85));
    })();
  }

  /* ---------- 새 판 ---------- */
  function pickSeed() {
    if (!settings.solvable) return E.randomSeed();
    const f = E.findDeal(settings.draw, 450);
    if (!f.verified) toast('풀리는 판을 제때 못 찾아서 아무 판이나 나눴어요.');
    return f.seed;
  }

  function newGame(seed) {
    stopFx(); closeAll(); clearHint();
    timers.forEach(clearTimeout); timers = [];
    if (seed == null) seed = pickSeed();
    state = E.newState(seed, settings.draw);
    history = []; elapsed = 0; running = false; won = false; counted = false; drag = null;
    save();
    deal(false);
  }

  function deal(first) {
    locked = true;
    hud();
    const t = targets(), now = performance.now(), sx = M.colX(0), sy = M.top;
    if (first) board.classList.add('noanim');
    for (let id = 0; id < 52; id++) put(id, { x: sx, y: sy, z: t[id].z, up: false }, now, first);
    if (first) { void board.offsetWidth; board.classList.remove('noanim'); }
    const base = first ? 200 : 430;
    let k = 0;
    for (let row = 0; row < 7; row++) for (let col = row; col < 7; col++) {
      const c = state.tab[col][row];
      timers.push(setTimeout(() => { put(c, t[c], performance.now(), false); Sfx.deal(); }, base + (k++) * 34));
    }
    timers.push(setTimeout(() => { locked = false; render(); }, base + 28 * 34 + 280));
  }

  /* ---------- 승리 ---------- */
  function win() {
    tick();
    won = true; running = false; locked = false;
    const sec = Math.max(1, Math.round(elapsed / 1000)), bonus = E.timeBonus(sec), total = state.score + bonus;
    const record = total > stats.bestScore;
    stats.won++;
    if (record) stats.bestScore = total;
    if (!stats.bestTime || sec < stats.bestTime) stats.bestTime = sec;
    store.set('solsol.stats', stats);
    store.del('solsol.game');
    hud();
    $('w-base').textContent = state.score;
    $('w-bonus').textContent = '+' + bonus;
    $('w-time').textContent = fmt(elapsed);
    $('w-moves').textContent = state.moves;
    $('w-rec').classList.toggle('on', record);
    $('w-best').textContent = '최고 점수 ' + stats.bestScore + ' · 가장 빠른 판 ' + fmt(stats.bestTime * 1000) + ' · ' + stats.won + '번째 승리';
    $('w-total').textContent = '0';
    timers.push(setTimeout(() => {
      startFx(); Sfx.win();
      timers.push(setTimeout(() => { open('m-win'); countUp($('w-total'), total); }, 1500));
    }, 420));
  }

  function countUp(el, to) {
    const t0 = performance.now();
    (function f(now) {
      const u = Math.min(1, (now - t0) / 900);
      el.textContent = Math.round(to * (1 - Math.pow(1 - u, 3)));
      if (u < 1) requestAnimationFrame(f);
    })(t0);
  }

  /* 축하 화면: 카드 52장이 솔잎 고리처럼 둥글게 돌고, 종이 꽃가루가 날려요 */
  const cv = $('fx'), g2 = cv.getContext('2d');
  const fx = { on: false, raf: 0, t0: 0, last: 0, next: 0, from: [], parts: [] };
  const COLORS = ['#e3b341', '#fdf9ef', '#cf3d33', '#9fe3c4', '#f4a259', '#7fb7e6'];
  const SHAPES = [new Path2D(Art.SUIT_D[1]), new Path2D(Art.SUIT_D[2]), new Path2D(Art.SUIT_D[0])];
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function sizeCanvas() {
    const r = Math.min(2, window.devicePixelRatio || 1);
    cv.width = innerWidth * r; cv.height = innerHeight * r;
    g2.setTransform(r, 0, 0, r, 0, 0);
  }

  function burst(x, y, n, ang, spread, speed) {
    if (calm) n = Math.ceil(n / 4);
    for (let k = 0; k < n; k++) {
      const a = ang + (Math.random() - 0.5) * spread, v = speed * (0.4 + Math.random() * 0.8);
      fx.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 12, s: 6 + Math.random() * 8, c: COLORS[(Math.random() * COLORS.length) | 0], k: (Math.random() * 6) | 0, ph: Math.random() * 6.28 });
    }
  }

  function startFx() {
    stopFx();
    fx.on = true; fx.t0 = fx.last = performance.now(); fx.next = 1.3; fx.parts = [];
    fx.from = pos.map(p => ({ x: p.x, y: p.y }));
    board.classList.add('party');
    sizeCanvas();
    burst(innerWidth * 0.1, innerHeight, 110, -1.1, 0.9, 1250);
    burst(innerWidth * 0.9, innerHeight, 110, -2.04, 0.9, 1250);
    fx.raf = requestAnimationFrame(frame);
  }

  function stopFx() {
    if (!fx.on) return;
    fx.on = false;
    cancelAnimationFrame(fx.raf);
    g2.clearRect(0, 0, innerWidth, innerHeight);
    board.classList.remove('party');
  }

  function frame(now) {
    if (!fx.on) return;
    const t = (now - fx.t0) / 1000, dt = Math.min(0.05, (now - fx.last) / 1000);
    fx.last = now;
    const cx = M.W / 2 - M.cw / 2, cy = M.H / 2 - M.ch / 2;
    const Rx = Math.max(M.cw * 1.5, Math.min(M.W / 2 - M.cw * 0.8, M.cw * 5.4)), Ry = Math.max(M.ch * 0.8, M.H / 2 - M.ch * 0.62);
    for (let i = 0; i < 52; i++) {
      const p = fx.from[i], u = Math.min(1, Math.max(0, (t - i * 0.022) / 1.05)), e = 1 - Math.pow(1 - u, 3);
      const a = (i / 52) * 6.2832 + (calm ? 0 : t * 0.2) - 1.5708, wob = 1 + 0.045 * Math.sin(t * 1.7 + i * 0.72);
      const x = p.x + (cx + Math.cos(a) * Rx * wob - p.x) * e, y = p.y + (cy + Math.sin(a) * Ry * wob - p.y) * e;
      cards[i].style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + ((a * 57.2958 + 90) * e).toFixed(1) + 'deg) scale(' + (1 - 0.16 * e).toFixed(3) + ')';
      cards[i].style.zIndex = 10 + i;
      pos[i].spin = true;
    }
    if (t > fx.next && t < 14) { fx.next = t + 0.8; burst(innerWidth * (0.1 + Math.random() * 0.8), -12, 26, 1.57, 2.6, 260); }
    g2.clearRect(0, 0, innerWidth, innerHeight);
    const H = innerHeight + 40;
    for (let i = fx.parts.length - 1; i >= 0; i--) {
      const q = fx.parts[i];
      q.vy += 620 * dt; q.vx -= q.vx * 1.7 * dt; q.vy -= q.vy * 2.6 * dt;
      q.x += (q.vx + Math.sin(t * 3 + q.ph) * 34) * dt; q.y += q.vy * dt; q.r += q.vr * dt;
      if (q.y > H) { fx.parts.splice(i, 1); continue; }
      g2.save();
      g2.translate(q.x, q.y); g2.rotate(q.r); g2.scale(1, Math.cos(t * 6 + q.ph) * 0.8 + 0.2);
      g2.fillStyle = q.c;
      if (q.k < 3) g2.fillRect(-q.s / 2, -q.s / 4, q.s, q.s / 2);
      else { const k = q.s / 20; g2.scale(k, k); g2.translate(-16, -16); g2.fill(SHAPES[q.k - 3]); }
      g2.restore();
    }
    fx.raf = requestAnimationFrame(frame);
  }

  /* ---------- 시간 ---------- */
  function tick() {
    const now = performance.now();
    if (running && !document.hidden) elapsed += now - lastTick;
    lastTick = now;
  }

  /* ---------- 창과 버튼 ---------- */
  const open = id => $(id).classList.add('open');
  const closeAll = () => document.querySelectorAll('.modal.open').forEach(m => m.classList.remove('open'));

  function fillSettings() {
    $('seg-draw').querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.v === settings.draw));
    $('chk-solv').checked = settings.solvable;
    $('chk-snd').checked = settings.sound;
    $('snd-use').setAttribute('href', settings.sound ? '#i-snd' : '#i-mute');
    Sfx.setEnabled(settings.sound);
    const rate = stats.played ? Math.round(stats.won / stats.played * 100) + '%' : '–';
    $('rec').innerHTML = '<div><span>판 수</span><b>' + stats.played + '</b></div><div><span>승률</span><b>' + rate + '</b></div>' +
      '<div><span>최고 점수</span><b>' + (stats.bestScore || '–') + '</b></div><div><span>최단 시간</span><b>' + (stats.bestTime ? fmt(stats.bestTime * 1000) : '–') + '</b></div>';
  }

  function setSound(v) {
    settings.sound = v;
    store.set('solsol.settings', settings);
    fillSettings();
    if (v) { Sfx.unlock(); Sfx.click(); }
  }

  function askNew() {
    Sfx.unlock(); Sfx.click();
    if (state.moves > 0 && !won) open('m-new'); else newGame();
  }

  function bind() {
    board.addEventListener('pointerdown', onDown);
    board.addEventListener('pointermove', onMove);
    board.addEventListener('pointerup', e => onUp(e, false));
    board.addEventListener('pointercancel', e => onUp(e, true));
    board.addEventListener('contextmenu', e => e.preventDefault());

    $('btn-new').onclick = askNew;
    $('btn-undo').onclick = () => { Sfx.unlock(); undo(); };
    $('btn-hint').onclick = showHint;
    $('btn-auto').onclick = autoFinish;
    $('btn-snd').onclick = () => setSound(!settings.sound);
    $('btn-set').onclick = () => { Sfx.unlock(); Sfx.click(); fillSettings(); open('m-set'); };
    $('n-new').onclick = () => newGame();
    $('n-again').onclick = () => newGame(state.seed);
    $('w-new').onclick = () => newGame();
    $('w-watch').onclick = () => { closeAll(); toast('다음 판은 위쪽 새 게임 버튼으로 시작해요.'); };
    $('chk-snd').onchange = e => setSound(e.target.checked);
    $('chk-solv').onchange = e => { settings.solvable = e.target.checked; store.set('solsol.settings', settings); };
    $('seg-draw').onclick = e => {
      const b = e.target.closest('button');
      if (!b || +b.dataset.v === settings.draw) return;
      settings.draw = +b.dataset.v;
      store.set('solsol.settings', settings);
      fillSettings();
      if (state.moves === 0 || won) newGame(); else toast('다음 새 판부터 ' + settings.draw + '장씩 뽑아요.');
    };
    document.querySelectorAll('.modal').forEach(m => m.addEventListener('click', e => {
      if (e.target.closest('[data-close]') || (e.target === m && m.id !== 'm-win')) closeAll();
    }));

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') return closeAll();
      if (document.querySelector('.modal.open') || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'z') { e.preventDefault(); undo(); }
      else if (e.metaKey || e.ctrlKey) return;
      else if (k === ' ' || k === 'd') { e.preventDefault(); Sfx.unlock(); doDraw(); }
      else if (k === 'h') showHint();
      else if (k === 'n') askNew();
    });

    setInterval(() => { tick(); if (state && !won) $('time').textContent = fmt(elapsed); }, 250);
    document.addEventListener('visibilitychange', () => { tick(); if (document.hidden && state && running) save(); });
    window.addEventListener('pagehide', () => { tick(); if (state && running) save(); });
    window.addEventListener('resize', () => { measure(); if (fx.on) sizeCanvas(); else if (state) render(true); });
  }

  /* ---------- 시작 ---------- */
  build();
  measure();
  bind();
  fillSettings();
  if (restore()) render(true);
  else {
    state = E.newState(pickSeed(), settings.draw);
    save();
    deal(true);
  }

  SS.app = { get state() { return state; }, get won() { return won; }, get locked() { return locked; }, newGame: newGame };
})();
