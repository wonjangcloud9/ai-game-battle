/* 두 손: 왼손(비닐장갑)=음식, 오른손(맨손)=도구·종이·포장. 입력과 클릭 판정. */
(function () {
  'use strict';
  const T = window.T;
  const RAWMAX = { breadPlain: 8, breadGrain: 8, hamSlice: 4, hamThick: 4, bacon: 4, cheese: 4, hashBox: 2 };
  const RAWINC = { breadPlain: 2, breadGrain: 2, hamSlice: 1, hamThick: 1, bacon: 1, cheese: 1, hashBox: 1 };
  const RAWITEM = { breadPlain: ['bread', 'plain'], breadGrain: ['bread', 'grain'], hamSlice: ['ham', 'slice'], hamThick: ['ham', 'thick'], bacon: ['ham', 'bacon'] };
  const RAWZONE = { breadPlain: 'bread', breadGrain: 'bread', hamSlice: 'ham', hamThick: 'ham', bacon: 'ham' };
  T.RAWITEM = RAWITEM;

  T.newHands = function () {
    return {
      L: { side: 'L', x: 420, y: 960, down: false, hold: null, dab: 0, recoil: 0, px: 0, py: 0, moved: false, sweep: null, from: null, dragPick: false },
      R: { side: 'R', x: 1180, y: 960, down: false, hold: null, tool: null, dab: 0, recoil: 0, toolShow: null, toolT: 0, squirt: 0, stirring: false, px: 0, py: 0, moved: false, sweep: null, from: null, dragPick: false },
      cur: { x: 800, y: 560 }, last: 'R'
    };
  };

  T.ticketH = function (o) {
    let h = 40;
    for (const l of o.lines) h += l.kind === 'toast' ? 42 : 24;
    return h;
  };

  // ---------- 클릭 판정 대상 (앞에 있을수록 우선) ----------
  T.targets = [];
  T.buildTargets = function () {
    const S = T.S, out = [], g = T.g, RL = T.RAIL;
    const add = (o, b, pad) => { pad = pad || 0; o.x = b.x - pad; o.y = b.y - pad; o.w = b.w + pad * 2; o.h = b.h + pad * 2; out.push(o); };
    for (let i = 0; i < 2; i++) if (S.riders[i] && !S.riders[i].leave) add({ id: 'rider' + i, kind: 'rider', i: i }, { x: T.WINDOW.riders[i] - 104, y: T.WINDOW.y, w: 208, h: T.WINDOW.h - 34 });
    for (let i = 0; i < 4; i++) if (S.bags[i] && !S.bags[i].held) add({ id: 'bag' + i, kind: 'bag', i: i }, g.bounds(T.BAGS[i], T.SHELF.yc, 9.8, 6, 0, 9.4), 3);
    for (const k in T.SRC) {
      const s = T.SRC[k], tall = k.indexOf('sauce') === 0 ? 15 : k === 'cups' ? 11 : k === 'eggBottle' ? 9 : 3;
      add({ id: 'src:' + k, kind: 'src', sub: k }, g.bounds(s.x, s.y, s.w, s.y > 90 ? 13 : s.w, 0, tall), 2);
    }
    for (let i = 0; i < RL.n; i++) if (S.rail[i]) add({ id: 'ticket' + i, kind: 'ticket', i: i }, { x: RL.x + i * (RL.w + RL.gap), y: RL.y, w: RL.w, h: T.ticketH(S.rail[i]) });
    add({ id: 'printer', kind: 'printer' }, T.PRINTER);
    for (let i = 0; i < 3; i++) add({ id: 'board' + i, kind: 'board', i: i }, g.bounds(T.BOARD[i][0], T.BOARD[i][1], T.PAPER[0], T.PAPER[1], 0, 6));
    for (let i = 0; i < 2; i++) add({ id: 'fry' + i, kind: 'fry', i: i }, g.bounds(T.FRY[i][0], T.FRY[i][1], 17, 17, 0, 6));
    add({ id: 'pot', kind: 'pot' }, g.bounds(T.POT.x, T.POT.y, T.POT.r * 2, T.POT.r * 2, 0, 13));
    add({ id: 'trash', kind: 'trash' }, g.bounds(T.TRASH.x, T.TRASH.y, 14, 14, 0, 9), 4);
    for (const z of ['bread', 'egg', 'ham']) {
      const w = z === 'bread' ? 13.4 : z === 'egg' ? 12.2 : 10.4;
      T.SLOTS[z].forEach((s, i) => add({ id: z + i, kind: 'slot', zone: z, i: i }, g.bounds(s[0], s[1], w, 20, 0, 2)));
    }
    return (T.targets = out);
  };
  T.hitAt = function (px, py, prefer) {
    let hit = null;
    for (const t of T.targets) if (px >= t.x && px <= t.x + t.w && py >= t.y && py <= t.y + t.h) {
      if (!prefer || t.kind === prefer) return t;
      if (!hit) hit = t;
    }
    return hit;
  };
  // 손이 노리는 대상. 포장한 걸 들었으면 영수증을, 봉투를 들었으면 기사님을 먼저 잡는다.
  function aim(h, px, py) {
    const hd = h.hold;
    let tg = T.hitAt(px, py, hd && (hd.k === 'toast' || hd.k === 'side') ? 'ticket' : hd && hd.k === 'bag' ? 'rider' : null);
    aim.busy = false;
    if (tg && tg.kind === 'board') {              // 다른 손이 들고 있는 토스트의 자리는 건드리지 않는다
      const st = T.S.board[tg.i];
      if (st && st.held && !(hd && hd.stack === st)) { tg = null; aim.busy = true; }
    }
    return tg;
  }

  // ---------- 공통 ----------
  function nope(msg) { T.hint(msg); T.audio.play('nope'); }
  function showTool(h, name) { h.toolShow = name; h.toolT = 0.5; }
  function useRaw(h) { if (--h.hold.n <= 0) h.hold = null; }
  function violation(side, px, py) {
    const S = T.S, h = S.hands[side];
    h.recoil = 1;
    if (S.hygCd > 0) { T.audio.play('nope'); return; }
    S.hygCd = T.RULE.hygieneCooldown; S.hygiene++; S.flash = 1; S.shake = Math.max(S.shake, 0.3);
    T.floater(px, py - 20, '위생 감점!', '#ff5a4d', 40, side === 'L' ? '비닐장갑으로 도구·종이를 만졌어요 → 오른손으로' : '맨손으로 음식을 만졌어요 → 왼손으로');
    T.audio.play('buzz');
  }
  // 왼손이 만지면 안 되는 것
  function rightOnly(tg, h) {
    const S = T.S;
    switch (tg.kind) {
      case 'src': return T.SRC[tg.sub].hand === 'R';
      case 'printer': return S.pending.length > 0;
      case 'ticket': case 'bag': case 'rider': case 'pot': return true;
      case 'fry': return !!S.fry[tg.i] && !(h.hold && h.hold.k === 'raw' && h.hold.what === 'hashBox');
      case 'board': { const st = S.board[tg.i]; return !!st && st.wrapped; }
    }
    return false;
  }
  const leftOnly = tg => tg.kind === 'src' && T.SRC[tg.sub].hand === 'L';
  // 지금 가리키는 것에 어울리는 손 (커서 표시용 길잡이)
  T.handFor = function (tg) {
    const S = T.S, L = S.hands.L, R = S.hands.R;
    if (!tg) return null;
    switch (tg.kind) {
      case 'src': return T.SRC[tg.sub].hand;
      case 'printer': return S.pending.length ? 'R' : null;
      case 'ticket': case 'bag': case 'rider': case 'pot': return 'R';
      case 'fry': return S.fry[tg.i] ? 'R' : 'L';
      case 'board': {
        const st = S.board[tg.i];
        if (!st) return 'L';
        return st.closed || (R.tool && R.tool.indexOf('sauce') === 0 && !L.hold) ? 'R' : 'L';
      }
      case 'slot': {
        const it = S.slots[tg.zone][tg.i].item;
        if (it) return T.itemState(it).indexOf('done') >= 0 ? 'L' : 'R';
        if (tg.zone === 'egg') return 'R';
        if (tg.zone === 'ham') return 'L';
        return (L.hold && L.hold.k === 'raw') || S.slots.bread[tg.i].butter ? 'L' : 'R';
      }
    }
    return null;
  };

  // ---------- 왼손 ----------
  function leftPlace(h, tg, px, py, quiet) {
    const S = T.S, hd = h.hold;
    if (hd.k === 'raw') {
      const zone = RAWZONE[hd.what];
      if (tg.kind === 'slot') {
        const sl = S.slots[tg.zone][tg.i];
        if (sl.item) return quiet;
        if (!zone) { if (!quiet) nope(hd.what === 'cheese' ? '치즈는 포장지 위 토스트에 올려요' : '해시는 왼쪽 튀김기에 넣어요'); return true; }
        if (zone !== tg.zone) { if (!quiet) nope(zone === 'bread' ? '식빵은 오른쪽 철판에 올려요' : '햄·베이컨은 왼쪽 철판에 올려요'); return true; }
        const def = RAWITEM[hd.what], it = T.mkItem(def[0], def[1]);
        if (tg.zone === 'bread') { it.buttered = sl.butter; sl.butter = false; }
        sl.item = it; useRaw(h); T.audio.play('place');
        const p = T.slotPos(tg.zone, tg.i); T.puff(p.x, p.y, 'oil', 5); T.puff(p.x, p.y, 'steam', 2);
        return true;
      }
      if (tg.kind === 'board') {
        if (hd.what !== 'cheese') { if (!quiet) nope('먼저 철판에서 구워요'); return true; }
        const st = S.board[tg.i];
        if (!st || st.closed) { if (!quiet) nope(st ? '이미 덮은 토스트예요' : '포장지엔 빵부터 깔아요'); return true; }
        const e = T.addToStack(tg.i, { id: T.uid(), kind: 'cheese' });
        if (e) { if (!quiet) nope(e); } else { useRaw(h); T.audio.play('drop'); }
        return true;
      }
      if (tg.kind === 'fry') {
        if (hd.what !== 'hashBox') { if (!quiet) nope('튀김기엔 해시만 넣어요'); return true; }
        if (S.fry[tg.i]) { if (!quiet) nope('여긴 이미 튀기는 중이에요'); return true; }
        S.fry[tg.i] = { d: 0, state: 'fry', burnt: false, age: 0, warned: 0 };
        useRaw(h); T.audio.play('splash');
        const p = T.P(T.FRY[tg.i][0], T.FRY[tg.i][1], 5); T.puff(p.x, p.y, 'oil', 10);
        return true;
      }
      if (tg.kind === 'trash') { h.hold = null; T.audio.play('drop'); return true; }
      return false;
    }
    if (hd.k === 'item') {
      if (tg.kind === 'board') {
        const e = T.addToStack(tg.i, hd.item);
        if (e) nope(e); else { h.hold = null; T.audio.play('drop'); }
        return true;
      }
      if (tg.kind === 'slot') {
        const sl = S.slots[tg.zone][tg.i];
        if (sl.item) { if (!quiet) nope('빈자리에 놓아요'); return true; }
        if (hd.item.kind !== tg.zone) { if (!quiet) nope('여긴 다른 재료 자리예요'); return true; }
        sl.item = hd.item; h.hold = null; T.audio.play('place'); return true;
      }
      if (tg.kind === 'trash') { h.hold = null; T.audio.play('trash'); return true; }
      if (!quiet) nope('포장지나 휴지통에 놓아요');
      return true;
    }
    if (hd.k === 'stack') {
      if (tg.kind === 'board') {
        if (S.board[tg.i] && S.board[tg.i] !== hd.stack) { nope('빈 포장지에 놓아요'); return true; }
        S.board[hd.from] = null; S.board[tg.i] = hd.stack; hd.stack.held = false; h.hold = null; T.audio.play('drop'); return true;
      }
      if (tg.kind === 'trash') { S.board[hd.from] = null; h.hold = null; T.audio.play('trash'); return true; }
      hd.stack.held = false; h.hold = null;      // 엉뚱한 곳이면 제자리로
      return true;
    }
    return false;
  }

  function leftPick(h, tg) {
    const S = T.S, hd = h.hold;
    if (tg.kind === 'src') {
      const k = tg.sub;
      if (hd && hd.k !== 'raw') return nope('손에 든 것부터 내려놓아요');
      if (hd && hd.what === k) hd.n = Math.min(RAWMAX[k], hd.n + RAWINC[k]);
      else h.hold = { k: 'raw', what: k, n: RAWINC[k] };
      h.from = tg.id; T.audio.play('pick'); return;
    }
    if (tg.kind === 'slot') {
      const sl = S.slots[tg.zone][tg.i], it = sl.item;
      if (!it) return;
      if (hd && hd.k !== 'raw') return nope('손에 든 것부터 내려놓아요');
      if (it.flipT > 0) return;
      if (it.kind === 'egg' && it.flips === 0 && it.d[0] < 0.45) return nope('아직 계란물이에요. 조금만 기다려요');
      sl.item = null; h.hold = { k: 'item', item: it }; h.from = tg.id; T.audio.play('pick'); return;
    }
    if (tg.kind === 'board') {
      const st = S.board[tg.i];
      if (!st || (hd && hd.k !== 'raw')) return;
      st.held = true; h.hold = { k: 'stack', stack: st, from: tg.i }; h.from = tg.id; T.audio.play('pick');
    }
  }

  function leftDown(h, tg, px, py) {
    if (rightOnly(tg, h)) return violation('L', px, py);
    if (h.hold && leftPlace(h, tg, px, py, false)) return;
    leftPick(h, tg);
  }

  // ---------- 오른손 ----------
  function stir(dist) {
    const so = T.S.soup;
    if (so.burnt > 0) return;
    so.stick = Math.max(0, so.stick - dist * 0.0016); so.ang += dist * 0.02; so.stirFx = 1;
    so.acc = (so.acc || 0) + dist;
    if (so.acc > 90) { so.acc = 0; T.audio.play('stir'); }
  }

  function slotAct(h, tg, quiet) {
    const S = T.S, sl = S.slots[tg.zone][tg.i], it = sl.item, p = T.slotPos(tg.zone, tg.i);
    if (!it) {
      if (tg.zone === 'bread') {
        if (h.tool === 'margarine') { if (!sl.butter) { sl.butter = true; T.audio.play('butter'); T.puff(p.x, p.y, 'steam', 1); } }
        else if (!quiet) nope('마가린을 집어서 발라요');
      } else if (tg.zone === 'egg') {
        if (h.tool === 'eggBottle') { sl.item = T.mkItem('egg', 'egg'); h.squirt = 0.35; T.audio.play('pour'); T.puff(p.x, p.y, 'oil', 6); T.puff(p.x, p.y, 'steam', 3); }
        else if (!quiet) nope('계란물 통을 집어서 짜요');
      } else if (!quiet) nope('햄은 왼손으로 집어서 올려요');
      return;
    }
    if (it.flipT > 0) return;
    if (it.burnt) {                              // 탄 건 뒤집개로 긁어낸다
      if (quiet) return;
      sl.item = null; showTool(h, 'spatula'); T.audio.play('scrape'); T.puff(p.x, p.y, '#2a211c', 8); return;
    }
    if (tg.zone === 'bread' && h.tool === 'margarine' && !it.buttered) { it.buttered = true; T.audio.play('butter'); return; }
    if (quiet) { const st = T.itemState(it); if (st !== 'flip' && st !== 'danger-flip') return; }
    if (it.kind === 'egg' && it.flips === 0 && it.d[0] < 0.45) { if (!quiet) nope('아직 계란물이에요'); return; }
    it.down = 1 - it.down; it.flips++; it.flipT = 0.3;
    showTool(h, it.kind === 'ham' ? 'tongs' : 'spatula');
    T.audio.play('flip'); T.puff(p.x, p.y, 'oil', 6); T.puff(p.x, p.y, 'steam', 2);
  }

  function rightAct(h, tg) {
    const S = T.S;
    switch (tg.kind) {
      case 'src': {
        const k = tg.sub;
        if (k === 'cups') {
          if (S.soup.burnt > 0) return nope('스프 솥을 닦는 중이에요');
          h.tool = null; h.hold = { k: 'side', side: 'soup', over: false }; h.from = tg.id; T.audio.play('ladle'); return;
        }
        h.tool = h.tool === k ? null : k; T.audio.play('pick'); return;
      }
      case 'printer': if (S.pending.length) T.tearReceipt(); return;
      case 'ticket': S.rail[tg.i].wob = 1; return;
      case 'rider': return nope('봉투를 집어서 기사님께 줘요');
      case 'bag': {
        const o = S.bags[tg.i]; o.held = true; h.tool = null;
        h.hold = { k: 'bag', order: o, from: tg.i }; h.from = tg.id; T.audio.play('pick'); return;
      }
      case 'slot': return slotAct(h, tg, false);
      case 'board': {
        const st = S.board[tg.i]; if (!st) return;
        if (st.closed) {                           // 덮은 토스트 → 포장해서 집기
          if (!st.wrapped) { st.wrapped = true; st.wrapT = 0.35; T.audio.play('wrap'); } else T.audio.play('pick');
          st.held = true; h.tool = null; h.hold = { k: 'toast', stack: st, from: tg.i }; h.from = tg.id; return;
        }
        if (h.tool === 'sauceSweet' || h.tool === 'sauceSpicy') {
          const s = h.tool === 'sauceSweet' ? 'sweet' : 'spicy';
          if (st.sauces.indexOf(s) >= 0) return nope('그 소스는 이미 뿌렸어요');
          st.sauces.push(s); st.sAt = st.sAt || {}; st.sAt[s] = st.items.length; st.pop = 0.6; h.squirt = 0.3; T.audio.play('squirt'); return;
        }
        return nope(st.items.length < 2 ? '속재료를 올린 다음 소스를 뿌려요' : '소스통을 집어 뿌려요. 빵을 덮으면 포장돼요');
      }
      case 'fry': {
        const f = S.fry[tg.i]; if (!f) return;
        if (f.burnt) { S.fry[tg.i] = null; T.audio.play('trash'); return; }
        if (f.state === 'fry') {
          if (f.d < 0.8) return nope('해시가 아직 덜 익었어요');
          f.state = 'up'; T.audio.play('basket'); return;
        }
        S.fry[tg.i] = null; h.tool = null; h.hold = { k: 'side', side: 'hash', over: f.d >= 2 }; h.from = tg.id; T.audio.play('wrap'); return;
      }
      case 'pot': h.stirring = true; stir(20); return;
    }
  }

  function rightPlace(h, tg, px, py) {
    const S = T.S, hd = h.hold;
    if (tg && tg.kind === 'trash' && hd.k !== 'bag') {
      if (hd.k === 'toast') S.board[hd.from] = null;
      h.hold = null; T.audio.play('trash'); return;
    }
    if (hd.k === 'toast' || hd.k === 'side') {
      if (tg && tg.kind === 'ticket') {
        if (T.giveToOrder(S.rail[tg.i], hd, px, py)) { if (hd.k === 'toast') S.board[hd.from] = null; h.hold = null; }
        return;
      }
      if (hd.k === 'side') { if (tg) nope(T.NAMES[hd.side] + '는 영수증에 올려요 (버리려면 휴지통)'); return; }
      if (tg && tg.kind === 'board') {
        if (S.board[tg.i] && S.board[tg.i] !== hd.stack) return nope('빈 포장지에 놓아요');
        S.board[hd.from] = null; S.board[tg.i] = hd.stack; hd.stack.held = false; h.hold = null; T.audio.play('drop'); return;
      }
      hd.stack.held = false; h.hold = null;        // 엉뚱한 곳 → 포장지로 돌아감
      if (tg) nope('포장한 토스트는 영수증에 올려요');
      return;
    }
    if (hd.k === 'bag') {
      if (tg && tg.kind === 'rider') { if (!T.giveBag(hd.order, tg.i, px, py)) { hd.order.held = false; h.hold = null; } return; }
      hd.order.held = false; h.hold = null;
      if (tg && tg.kind !== 'bag') nope('봉투는 번호가 같은 기사님께 줘요');
    }
  }

  function rightDown(h, tg, px, py) {
    if (leftOnly(tg)) return violation('R', px, py);
    if (h.hold) return rightPlace(h, tg, px, py);
    rightAct(h, tg);
  }

  // ---------- 입력 진입점 ----------
  T.act = {
    down: function (side, px, py) {
      const S = T.S; if (!S || S.mode !== 'play' || S.over) return;
      const h = S.hands[side]; if (h.down) return;
      const had = !!h.hold;
      h.down = true; h.px = px; h.py = py; h.moved = false; h.dab = 1; h.from = null; S.hands.last = side;
      S.hands.cur.x = px; S.hands.cur.y = py;
      const tg = aim(h, px, py); h.sweep = tg ? tg.id : null;
      if (!tg) {
        if (aim.busy) nope('들고 있는 토스트의 포장지예요. 그것부터 내보내요');
        else if (side === 'R' && h.hold) rightPlace(h, null, px, py);
      }
      else if (side === 'L') leftDown(h, tg, px, py); else rightDown(h, tg, px, py);
      h.dragPick = !had && !!h.hold;
    },
    move: function (px, py) {
      const S = T.S; if (!S) return;
      const c = S.hands.cur, dist = Math.hypot(px - c.x, py - c.y);
      c.x = px; c.y = py;
      if (S.mode !== 'play' || S.over) return;
      for (const side of ['L', 'R']) {
        const h = S.hands[side]; if (!h.down) continue;
        if (!h.moved && Math.hypot(px - h.px, py - h.py) > 14) h.moved = true;
        const tg = T.hitAt(px, py);
        if (side === 'R' && h.stirring) { if (tg && tg.kind === 'pot') stir(dist); continue; }
        const id = tg ? tg.id : null;
        if (id === h.sweep) continue;
        h.sweep = id;
        if (!tg || tg.kind !== 'slot') continue;
        // 꾹 누른 채 쓸기: 왼손은 날재료 깔기, 오른손은 바르기·짜기·뒤집기
        if (side === 'L') { if (h.hold && h.hold.k === 'raw') leftPlace(h, tg, px, py, true); }
        else if (!h.hold) slotAct(h, tg, true);
      }
    },
    up: function (side, px, py) {
      const S = T.S; if (!S) return;
      const h = S.hands[side]; if (!h.down) return;
      h.down = false; h.stirring = false;
      if (S.mode !== 'play' || S.over || !h.moved || !h.hold || !h.dragPick) return;
      const tg = aim(h, px, py);
      if (tg && tg.id === h.from) return;          // 집은 자리에서 뗐으면 계속 들고 있는다
      if (side === 'R') return rightPlace(h, tg, px, py);
      if (!tg) { if (h.hold.k === 'stack') { h.hold.stack.held = false; h.hold = null; } return; }
      if (rightOnly(tg, h)) return nope('거긴 오른손 자리예요');
      leftPlace(h, tg, px, py, h.hold.k === 'raw');
    }
  };

  T.updateHands = function (dt) {
    const S = T.S, H = S.hands, c = H.cur;
    for (const side of ['L', 'R']) {
      const h = H[side], sg = side === 'L' ? -1 : 1;
      const holding = !!h.hold || (side === 'R' && !!h.tool);
      let tx, ty;
      if (h.down || h.dab > 0.05) { tx = c.x; ty = c.y; }
      else if (holding) { tx = c.x + sg * 30; ty = c.y + 34; }
      else {
        tx = T.clamp(c.x + sg * 190, side === 'L' ? 110 : 520, side === 'L' ? 1080 : 1490);
        ty = T.clamp(c.y + 215, 700, 915);
      }
      const k = 1 - Math.exp(-dt * (h.down || holding || h.dab > 0.05 ? 26 : 10));
      h.x += (tx - h.x) * k; h.y += (ty - h.y) * k;
      if (h.dab > 0 && !h.down) h.dab = Math.max(0, h.dab - dt * 4.5);
      if (h.recoil > 0) h.recoil = Math.max(0, h.recoil - dt * 3);
      if (h.toolT > 0) { h.toolT -= dt; if (h.toolT <= 0) h.toolShow = null; }
      if (h.squirt > 0) h.squirt -= dt;
    }
    for (const st of S.board) if (st) { if (st.pop > 0) st.pop = Math.max(0, st.pop - dt * 5); if (st.wrapT > 0) st.wrapT -= dt; }
  };

  // ---------- 첫 주문 동안의 길잡이 ----------
  T.coach = function () {
    const S = T.S;
    if (S.ordersDone > 0 || S.t > 170 || S.over) return '';
    const L = S.hands.L, Rh = S.hands.R;
    if (!S.rail.some(o => o)) return S.pending.length ? '① 오른쪽 클릭으로 왼쪽 위 영수증을 뜯어요' : '';
    if (Rh.hold && Rh.hold.k === 'toast') return '⑥ 위쪽 영수증에 올려요';
    const st = S.board.find(s => s);
    if (st) {
      if (st.closed) return '⑥ 오른쪽 클릭으로 토스트를 집어 영수증까지 끌어다 놓아요';
      const has = k => st.items.some(i => i.kind === k);
      if (L.hold && L.hold.k === 'item') return '⑤ 아래 포장지 위에 내려놓아요';
      if (!has('egg')) return '⑤ 익은 계란을 왼쪽 클릭으로 집어 포장지 빵 위에 올려요';
      if (!has('ham')) return '⑤ 익은 햄도 왼쪽 클릭으로 집어 올려요';
      if (!st.sauces.length) return Rh.tool === 'sauceSweet' ? '⑤ 토스트에 오른쪽 클릭으로 소스를 뿌려요' : '⑤ 오른쪽 클릭으로 달콤소스 통(오른쪽 아래)을 집어요';
      return '⑤ 남은 빵을 왼쪽 클릭으로 집어 덮어요';
    }
    const items = z => S.slots[z].filter(s => s.item).map(s => s.item);
    const br = items('bread'), eg = items('egg'), hm = items('ham');
    if (L.hold && L.hold.k === 'item') return '⑤ 아래 포장지 위에 내려놓아요';
    if (br.length < 2) {
      if (L.hold && L.hold.k === 'raw' && L.hold.what.indexOf('bread') === 0) return '② 오른쪽 철판 빈칸에 식빵 2장을 올려요';
      if (!br.length && !S.slots.bread.some(s => s.butter)) return Rh.tool === 'margarine' ? '② 오른쪽 철판을 꾹 누른 채 쓸어 마가린을 발라요' : '② 오른쪽 클릭으로 마가린(위쪽 선반)을 집어요';
      return '② 왼쪽 클릭으로 우유식빵(위쪽 선반)을 집어요';
    }
    if (!eg.length) return Rh.tool === 'eggBottle' ? '③ 가운데 네모 틀에 오른쪽 클릭으로 계란물을 짜요' : '③ 오른쪽 클릭으로 계란물 통(위쪽 선반)을 집어요';
    if (!hm.length) return (L.hold && L.hold.k === 'raw' && L.hold.what === 'hamSlice') ? '③ 왼쪽 철판에 햄을 올려요' : '③ 왼쪽 클릭으로 납작햄(위쪽 선반)을 집어요';
    const all = br.concat(eg, hm);
    if (all.some(i => T.itemState(i).indexOf('flip') >= 0)) return '④ 초록 불! 오른쪽 클릭으로 뒤집어요';
    if (br.some(i => T.itemState(i).indexOf('done') >= 0)) return '⑤ 다 익은 빵을 왼쪽 클릭으로 집어 아래 포장지에 놓아요';
    return '익는 중… 초록 불이 뜨면 뒤집어요';
  };

  // ---------- 마우스·터치·키보드 ----------
  T.touchHand = 'R';                             // 첫 일이 영수증 뜯기라 오른손부터
  T.touchMode = false;                           // 손 고르는 버튼이 떠 있는지
  T.bindInput = function (cv) {
    const pt = e => { const v = T.view; return { x: (e.clientX - v.ox) / v.scale, y: (e.clientY - v.oy) / v.scale }; };
    const btn = {};
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('mousedown', function (e) {
      if (e.button !== 0 && e.button !== 2) return;
      e.preventDefault();
      const side = (e.button === 2 || e.ctrlKey) ? 'R' : 'L', p = pt(e);
      btn[e.button] = side; T.act.move(p.x, p.y); T.act.down(side, p.x, p.y);
    });
    window.addEventListener('mousemove', function (e) { const p = pt(e); T.act.move(p.x, p.y); });
    window.addEventListener('mouseup', function (e) { const side = btn[e.button]; if (!side) return; btn[e.button] = null; const p = pt(e); T.act.up(side, p.x, p.y); });
    let tid = null;
    cv.addEventListener('touchstart', function (e) {
      e.preventDefault(); if (tid !== null) return;
      const t = e.changedTouches[0], p = pt(t);
      if (!T.touchMode) {                          // 첫 터치는 손 버튼만 띄운다 (엉뚱한 손으로 감점되지 않게)
        if (T.ui) T.ui.showTouch();
        if (T.S && T.S.mode === 'play') { T.hint('아래 버튼으로 쓸 손을 고른 다음 터치해요'); return; }
      }
      tid = t.identifier;
      T.act.move(p.x, p.y); T.act.down(T.touchHand, p.x, p.y);
    }, { passive: false });
    cv.addEventListener('touchmove', function (e) {
      e.preventDefault();
      for (const t of e.changedTouches) if (t.identifier === tid) { const p = pt(t); T.act.move(p.x, p.y); }
    }, { passive: false });
    const tend = function (e) {
      for (const t of e.changedTouches) if (t.identifier === tid) { const p = pt(t); tid = null; T.act.up('L', p.x, p.y); T.act.up('R', p.x, p.y); }
    };
    cv.addEventListener('touchend', tend); cv.addEventListener('touchcancel', tend);
    const keySide = { KeyF: 'L', KeyJ: 'R' };
    window.addEventListener('keydown', function (e) {
      const side = keySide[e.code];
      if (!side || e.repeat || !T.S || T.S.mode !== 'play') return;
      const c = T.S.hands.cur; T.act.down(side, c.x, c.y);
    });
    window.addEventListener('keyup', function (e) {
      const side = keySide[e.code];
      if (!side || !T.S) return;
      const c = T.S.hands.cur; T.act.up(side, c.x, c.y);
    });
  };
})();
