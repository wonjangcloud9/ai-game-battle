/* 솔솔 카드놀이 — 규칙 엔진과 풀이기. DOM을 쓰지 않아서 node에서도 그대로 돌아가요.
   카드 번호 = 무늬 * 13 + 숫자(0=A … 12=K), 무늬 0 스페이드 · 1 하트 · 2 다이아 · 3 클로버 */
(function (root) {
  'use strict';

  const RECYCLE_COST = { 1: 50, 3: 20 };
  const suitOf = c => (c / 13) | 0;
  const rankOf = c => c % 13;
  const isRed = c => { const s = (c / 13) | 0; return s === 1 || s === 2; };

  /* ---------- 섞기 ---------- */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffled(seed) {
    const d = [], r = rng(seed);
    for (let i = 0; i < 52; i++) d.push(i);
    for (let i = 51; i > 0; i--) { const j = (r() * (i + 1)) | 0, x = d[i]; d[i] = d[j]; d[j] = x; }
    return d;
  }

  const randomSeed = () => 1 + ((Math.random() * 999999) | 0);

  /* ---------- 판 상태 ---------- */
  function newState(seed, draw) {
    const deck = shuffled(seed);
    const s = {
      seed: seed, draw: draw === 3 ? 3 : 1,
      stock: [], waste: [], found: [[], [], [], []],
      tab: [[], [], [], [], [], [], []], down: [0, 1, 2, 3, 4, 5, 6],
      score: 0, moves: 0, recycles: 0
    };
    let k = 0;
    for (let row = 0; row < 7; row++) for (let col = row; col < 7; col++) s.tab[col].push(deck[k++]);
    while (k < 52) s.stock.push(deck[k++]);
    return s;
  }

  const pile = (s, loc) => loc.pile === 'tab' ? s.tab[loc.i] : loc.pile === 'found' ? s.found[loc.i] : loc.pile === 'waste' ? s.waste : s.stock;

  function locate(s, c) {
    let i = s.stock.indexOf(c);
    if (i >= 0) return { pile: 'stock', i: 0, idx: i };
    i = s.waste.indexOf(c);
    if (i >= 0) return { pile: 'waste', i: 0, idx: i };
    for (let f = 0; f < 4; f++) { i = s.found[f].indexOf(c); if (i >= 0) return { pile: 'found', i: f, idx: i }; }
    for (let t = 0; t < 7; t++) { i = s.tab[t].indexOf(c); if (i >= 0) return { pile: 'tab', i: t, idx: i }; }
    return null;
  }

  /* ---------- 규칙 ---------- */
  const canFound = (s, c) => s.found[suitOf(c)].length === rankOf(c);

  function canTab(s, c, col) {
    const t = s.tab[col];
    if (!t.length) return rankOf(c) === 12;
    const top = t[t.length - 1];
    return isRed(top) !== isRed(c) && rankOf(top) === rankOf(c) + 1;
  }

  /* 이 자리에서 집으면 몇 장이 같이 움직이는지 (0이면 못 집어요) */
  function movable(s, loc) {
    if (loc.pile === 'waste') return loc.idx === s.waste.length - 1 ? 1 : 0;
    if (loc.pile === 'found') return loc.idx === s.found[loc.i].length - 1 ? 1 : 0;
    if (loc.pile === 'tab') return loc.idx >= s.down[loc.i] ? s.tab[loc.i].length - loc.idx : 0;
    return 0;
  }

  function canMove(s, loc, dest) {
    const n = movable(s, loc);
    if (!n) return false;
    const c = pile(s, loc)[loc.idx];
    if (dest.pile === 'found') return n === 1 && loc.pile !== 'found' && canFound(s, c);
    if (dest.pile === 'tab') return !(loc.pile === 'tab' && loc.i === dest.i) && canTab(s, c, dest.i);
    return false;
  }

  function addScore(s, delta) { const before = s.score; s.score = Math.max(0, s.score + delta); return s.score - before; }

  /* 규칙 검사는 canMove에서 끝났다고 보고 실제로 옮겨요 */
  function move(s, loc, dest) {
    const src = pile(s, loc), cards = src.splice(loc.idx);
    let delta = 0, flipped = -1, to;
    if (dest.pile === 'found') {
      to = { pile: 'found', i: suitOf(cards[0]) };
      s.found[to.i].push(cards[0]);
      delta = 10;
    } else {
      to = { pile: 'tab', i: dest.i };
      for (let i = 0; i < cards.length; i++) s.tab[to.i].push(cards[i]);
      delta = loc.pile === 'waste' ? 5 : loc.pile === 'found' ? -15 : 0;
    }
    if (loc.pile === 'tab' && src.length && s.down[loc.i] >= src.length) {
      s.down[loc.i] = src.length - 1;
      flipped = src[src.length - 1];
      delta += 5;
    }
    s.moves++;
    return { cards: cards, to: to, flipped: flipped, delta: addScore(s, delta) };
  }

  function draw(s) {
    if (s.stock.length) {
      const cards = [];
      for (let n = Math.min(s.draw, s.stock.length); n > 0; n--) { const c = s.stock.pop(); s.waste.push(c); cards.push(c); }
      s.moves++;
      return { type: 'draw', cards: cards, delta: 0 };
    }
    if (s.waste.length) {
      while (s.waste.length) s.stock.push(s.waste.pop());
      s.recycles++; s.moves++;
      return { type: 'recycle', delta: addScore(s, -RECYCLE_COST[s.draw]) };
    }
    return null;
  }

  const isWon = s => s.found[0].length + s.found[1].length + s.found[2].length + s.found[3].length === 52;
  const timeBonus = sec => Math.min(2000, Math.round(120000 / Math.max(1, sec)));

  /* 카드를 한 번 눌렀을 때 보낼 자리 */
  function bestDest(s, loc) {
    const n = movable(s, loc);
    if (!n) return null;
    const c = pile(s, loc)[loc.idx];
    if (n === 1 && loc.pile !== 'found' && canFound(s, c)) return { pile: 'found', i: suitOf(c) };
    let empty = null;
    for (let col = 0; col < 7; col++) {
      if ((loc.pile === 'tab' && col === loc.i) || !canTab(s, c, col)) continue;
      if (s.tab[col].length) return { pile: 'tab', i: col };
      if (!(loc.pile === 'tab' && loc.idx === 0) && !empty) empty = { pile: 'tab', i: col };
    }
    return empty;
  }

  /* ---------- 자동 완성 ---------- */
  function canAutoFinish(s) {
    if (isWon(s)) return false;
    for (let i = 0; i < 7; i++) if (s.down[i] > 0) return false;
    return s.draw === 1 || (!s.stock.length && !s.waste.length);
  }

  /* 다음에 올릴 카드 하나. 1장 뽑기에서는 더미 속 카드도 전부 꺼낼 수 있으니 바로 집어요 */
  function autoStep(s) {
    let best = null, bestR = 99;
    const see = (c, loc) => { if (canFound(s, c) && rankOf(c) < bestR) { bestR = rankOf(c); best = loc; } };
    for (let i = 0; i < 7; i++) { const t = s.tab[i]; if (t.length) see(t[t.length - 1], { pile: 'tab', i: i, idx: t.length - 1 }); }
    if (s.draw === 1) {
      for (let j = 0; j < s.waste.length; j++) see(s.waste[j], { pile: 'waste', i: 0, idx: j });
      for (let j = 0; j < s.stock.length; j++) see(s.stock[j], { pile: 'stock', i: 0, idx: j });
    } else if (s.waste.length) see(s.waste[s.waste.length - 1], { pile: 'waste', i: 0, idx: s.waste.length - 1 });
    return best;
  }

  function collect(s, loc) {
    const c = pile(s, loc).splice(loc.idx, 1)[0];
    s.found[suitOf(c)].push(c);
    s.moves++;
    return { card: c, delta: addScore(s, 10) };
  }

  /* ---------- 풀이기 ----------
     더미는 T 한 줄과 포인터 p로 봐요: T[0..p)가 버린 카드, T[p-1]이 맨 위, T[p..]가 남은 더미.
     몇 번이고 다시 넘길 수 있으니 p, p+N, …, 끝, 그리고 N, 2N, … 자리의 카드를 모두 꺼낼 수 있어요. */
  function solve(s0, maxNodes, deadline) {
    const N = s0.draw, ch = String.fromCharCode;
    const init = {
      T: s0.waste.concat(s0.stock.slice().reverse()), p: s0.waste.length,
      tab: s0.tab.map(a => a.slice()), down: s0.down.slice(), f: s0.found.map(a => a.length)
    };
    const seen = new Set(), path = [];
    let nodes = 0, aborted = false;

    function key(st) {
      const cols = [];
      for (let i = 0; i < 7; i++) {
        const t = st.tab[i];
        let k = ch(48 + st.down[i]);
        for (let j = 0; j < t.length; j++) k += ch(48 + t[j]);
        cols.push(k);
      }
      cols.sort();
      let k = ch(48 + st.f[0], 48 + st.f[1], 48 + st.f[2], 48 + st.f[3], 48 + st.p) + '|';
      for (let j = 0; j < st.T.length; j++) k += ch(48 + st.T[j]);
      return k + '|' + cols.join('|');
    }

    const fits = (c, top) => (c % 13) + 1 === top % 13 && isRed(c) !== isRed(top);
    const needs = (f, c) => f[(c / 13) | 0] === c % 13;
    const safe = (f, su, r) => r < 2 || (su === 1 || su === 2 ? f[0] >= r && f[3] >= r : f[1] >= r && f[2] >= r);

    function reach(st) {
      const L = st.T.length, res = [], mark = {};
      const add = q => { if (q > 0 && !mark[q]) { mark[q] = 1; res.push(q); } };
      if (!L) return res;
      add(st.p);
      for (let q = st.p; q < L;) { q = Math.min(L, q + N); add(q); }
      for (let q = 0; q < L;) { q = Math.min(L, q + N); add(q); }
      return res;
    }

    function apply(st, m) {
      const n = { T: st.T, p: st.p, tab: st.tab.slice(), down: st.down.slice(), f: st.f.slice() };
      const flip = i => { const t = n.tab[i]; if (t.length && n.down[i] >= t.length) n.down[i] = t.length - 1; };
      if (m.k === 'tf') {
        const t = n.tab[m.c] = n.tab[m.c].slice();
        n.f[(t.pop() / 13) | 0]++;
        flip(m.c);
      } else if (m.k === 'tt') {
        const src = n.tab[m.c], cut = src.length - m.n;
        n.tab[m.d] = n.tab[m.d].concat(src.slice(cut));
        n.tab[m.c] = src.slice(0, cut);
        flip(m.c);
      } else {
        const c = st.T[m.q - 1];
        n.T = st.T.slice(); n.T.splice(m.q - 1, 1); n.p = m.q - 1;
        if (m.k === 'wf') n.f[(c / 13) | 0]++; else n.tab[m.d] = n.tab[m.d].concat([c]);
      }
      return n;
    }

    function gen(st) {
      const out = [], later = [], talon = [];
      let firstEmpty = -1;
      for (let i = 0; i < 7; i++) if (!st.tab[i].length) { firstEmpty = i; break; }
      for (let i = 0; i < 7; i++) { const t = st.tab[i]; if (t.length && needs(st.f, t[t.length - 1])) out.push({ k: 'tf', c: i }); }
      for (let i = 0; i < 7; i++) {
        const t = st.tab[i];
        if (!t.length) continue;
        const dn = st.down[i], head = t[dn], n = t.length - dn;
        for (let j = 0; j < 7; j++) {
          if (j === i) continue;
          const d = st.tab[j];
          if (d.length) { if (fits(head, d[d.length - 1])) (dn > 0 ? out : later).push({ k: 'tt', c: i, n: n, d: j }); }
          else if (j === firstEmpty && dn > 0 && head % 13 === 12) out.push({ k: 'tt', c: i, n: n, d: j });
        }
      }
      const qs = reach(st);
      for (let x = 0; x < qs.length; x++) {
        const q = qs[x], c = st.T[q - 1];
        if (needs(st.f, c)) out.push({ k: 'wf', q: q });
        for (let j = 0; j < 7; j++) {
          const d = st.tab[j];
          if (d.length ? fits(c, d[d.length - 1]) : (j === firstEmpty && c % 13 === 12)) talon.push({ k: 'wt', q: q, d: j });
        }
      }
      for (let i = 0; i < later.length; i++) out.push(later[i]);
      for (let i = 0; i < talon.length; i++) out.push(talon[i]);
      for (let i = 0; i < 7; i++) {
        const t = st.tab[i];
        for (let k = st.down[i] + 1; k < t.length; k++) {
          if (!needs(st.f, t[k - 1])) continue;
          for (let j = 0; j < 7; j++) {
            const d = st.tab[j];
            if (j !== i && d.length && fits(t[k], d[d.length - 1])) out.push({ k: 'tt', c: i, n: t.length - k, d: j });
          }
        }
      }
      return out;
    }

    function dfs(st, depth) {
      if (aborted) return false;
      if (++nodes > maxNodes || (deadline && (nodes & 127) === 0 && Date.now() > deadline)) { aborted = true; return false; }
      let pushed = 0;
      for (let again = true; again;) {
        again = false;
        for (let i = 0; i < 7; i++) {
          const t = st.tab[i];
          if (!t.length) continue;
          const c = t[t.length - 1];
          if (needs(st.f, c) && safe(st.f, (c / 13) | 0, c % 13)) {
            const m = { k: 'tf', c: i };
            st = apply(st, m); path.push(m); pushed++; again = true;
          }
        }
      }
      if (st.f[0] + st.f[1] + st.f[2] + st.f[3] === 52) return true;
      const k = depth < MAX_DEPTH ? key(st) : null;   // 너무 깊이 들어간 길은 접어요 (호출 스택 보호)
      if (k !== null && !seen.has(k)) {
        seen.add(k);
        const ms = gen(st);
        for (let i = 0; i < ms.length; i++) {
          path.push(ms[i]);
          if (dfs(apply(st, ms[i]), depth + 1)) return true;
          path.pop();
          if (aborted) break;
        }
      }
      path.length -= pushed;
      return false;
    }

    const solved = dfs(init, 0);
    return { solved: solved, path: solved ? path : [], nodes: nodes, aborted: aborted };
  }
  const MAX_DEPTH = 320;

  /* 풀이기의 수를 실제 판에서 둘 수 있는 한 걸음으로 바꿔요 */
  function hint(s) {
    let r;
    try { r = solve(s, 30000, Date.now() + 250); }
    catch (e) { r = { solved: false, path: [], aborted: true }; }   // 풀이기가 멈춰도 힌트는 둘 수 있는 수로 답해요
    if (r.solved && r.path.length) {
      const m = r.path[0];
      if (m.k === 'tf') {
        const t = s.tab[m.c];
        return { type: 'move', loc: { pile: 'tab', i: m.c, idx: t.length - 1 }, dest: { pile: 'found', i: suitOf(t[t.length - 1]) } };
      }
      if (m.k === 'tt') return { type: 'move', loc: { pile: 'tab', i: m.c, idx: s.tab[m.c].length - m.n }, dest: { pile: 'tab', i: m.d } };
      if (m.q !== s.waste.length) return { type: 'draw' };
      const w = s.waste[s.waste.length - 1];
      return { type: 'move', loc: { pile: 'waste', i: 0, idx: s.waste.length - 1 }, dest: m.k === 'wf' ? { pile: 'found', i: suitOf(w) } : { pile: 'tab', i: m.d } };
    }
    const f = anyMove(s);
    if (f && !r.aborted) f.dead = true;
    return f;
  }

  function anyMove(s) {
    const mv = (p, i, idx, dp, di) => ({ type: 'move', loc: { pile: p, i: i, idx: idx }, dest: { pile: dp, i: di } });
    for (let i = 0; i < 7; i++) {
      const t = s.tab[i];
      if (t.length && canFound(s, t[t.length - 1])) return mv('tab', i, t.length - 1, 'found', suitOf(t[t.length - 1]));
    }
    const wi = s.waste.length - 1, w = wi >= 0 ? s.waste[wi] : -1;
    if (w >= 0 && canFound(s, w)) return mv('waste', 0, wi, 'found', suitOf(w));
    for (let i = 0; i < 7; i++) {
      const dn = s.down[i], t = s.tab[i];
      if (!t.length || !dn) continue;
      for (let j = 0; j < 7; j++) if (j !== i && canTab(s, t[dn], j)) return mv('tab', i, dn, 'tab', j);
    }
    if (w >= 0) for (let j = 0; j < 7; j++) if (canTab(s, w, j)) return mv('waste', 0, wi, 'tab', j);
    if (s.stock.length || s.waste.length > 1) return { type: 'draw' };
    return null;
  }

  /* ---------- 풀 수 있는 판 고르기 ---------- */
  /* 정해진 시간 안에 풀이기가 끝까지 푼 판을 찾아요. 못 찾으면 verified가 false인 아무 판이에요 */
  function findDeal(draw, budgetMs) {
    const end = Date.now() + (budgetMs || 450);
    try {
      while (Date.now() < end) {
        const seed = randomSeed();
        if (solve(newState(seed, draw), 5000, end).solved) return { seed: seed, verified: true };
      }
    } catch (e) { /* 아래에서 아무 판으로 넘어가요 */ }
    return { seed: randomSeed(), verified: false };
  }

  const api = {
    suitOf, rankOf, isRed, shuffled, randomSeed, newState, pile, locate,
    canFound, canTab, movable, canMove, move, draw, isWon, timeBonus, bestDest,
    canAutoFinish, autoStep, collect, solve, hint, anyMove, findDeal, RECYCLE_COST
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.SS = root.SS || {}).Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
