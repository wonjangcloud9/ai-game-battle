/* 게임 규칙: 굽기, 주문, 배달 기사, 채점 */
(function () {
  'use strict';
  const T = window.T, R = T.RULE;
  let uid = 1;
  T.uid = () => uid++;

  // ---------- 음식 ----------
  T.mkItem = function (kind, sub) {
    return { id: uid++, kind: kind, sub: sub, d: [0, 0], down: 0, flips: 0, buttered: false, burnt: false, flipT: 0, age: 0, warned: 0 };
  };
  T.cookKey = it => it.kind === 'bread' ? 'bread' : it.kind === 'egg' ? 'egg' : it.sub;
  T.sideQ = d => d < 0.8 ? 'under' : d < 2 ? 'good' : d < 3 ? 'over' : 'burnt';
  // 지금 이 음식에 해야 할 일: cook(기다림) flip(뒤집기) done(꺼내기) danger(타기 직전) burnt
  T.itemState = function (it) {
    if (it.burnt) return 'burnt';
    const a = it.d[it.down], b = it.d[1 - it.down];
    if (a >= 2) return b >= 0.8 ? 'danger-done' : 'danger-flip';
    if (a >= 1) return b >= 0.8 ? 'done' : 'flip';
    return 'cook';
  };
  T.slotPos = function (zone, i, z) { const s = T.SLOTS[zone][i]; return T.P(s[0], s[1], z == null ? 1 : z); };

  // ---------- 새 판 ----------
  T.newGame = function (dur) {
    T.S = {
      mode: 'play', t: 0, dur: dur, level: 1, over: false, overT: 0,
      money: 0, made: 0, burned: 0, hygiene: 0, missed: 0, mistakes: 0, ordersDone: 0, perfect: 0, tips: 0,
      slots: {
        bread: T.SLOTS.bread.map(() => ({ item: null, butter: false })),
        egg: T.SLOTS.egg.map(() => ({ item: null })),
        ham: T.SLOTS.ham.map(() => ({ item: null }))
      },
      board: [null, null, null], fry: [null, null],
      soup: { stick: 0, burnt: 0, ang: 0, stirFx: 0 },
      pending: [], printT: 0, rail: [null, null, null, null], bags: [null, null, null, null],
      riders: [null, null], riderQ: [],
      nextOrder: R.firstOrder, orderSeq: 0, hallSeq: 11 + ((Math.random() * 20) | 0), usedNums: [],
      fx: [], floaters: [], msg: null, shake: 0, hygCd: 0, flash: 0, nCooking: 0, nFrying: 0, tickT: 0,
      hands: T.newHands()
    };
    return T.S;
  };

  // ---------- 화면에 뜨는 글자·연기 ----------
  T.floater = function (x, y, text, color, size, sub) {
    T.S.floaters.push({ x: x, y: y, text: text, color: color || '#fff', size: size || 28, sub: sub || '', t: 0, life: sub ? 2.1 : 1.3 });
  };
  T.hint = function (text) { T.S.msg = { text: text, t: 0 }; };
  T.puff = function (x, y, type, n) {
    const fx = T.S.fx;
    for (let i = 0; i < n; i++) {
      if (fx.length > 260) fx.shift();
      const a = Math.random() * Math.PI * 2, sp = Math.random();
      if (type === 'smoke') fx.push({ type: type, x: x + T.rand(-14, 14), y: y, vx: T.rand(-10, 10), vy: T.rand(-70, -35), t: 0, life: T.rand(0.9, 1.6), r: T.rand(10, 22) });
      else if (type === 'steam') fx.push({ type: type, x: x + T.rand(-16, 16), y: y, vx: T.rand(-8, 8), vy: T.rand(-55, -25), t: 0, life: T.rand(0.6, 1.1), r: T.rand(7, 15) });
      else if (type === 'oil') fx.push({ type: type, x: x, y: y, vx: Math.cos(a) * 90 * sp, vy: -Math.abs(Math.sin(a)) * 120 * sp - 20, t: 0, life: T.rand(0.25, 0.5), r: T.rand(1.2, 2.6) });
      else fx.push({ type: type, x: x, y: y, vx: Math.cos(a) * 160 * sp, vy: Math.sin(a) * 160 * sp - 60, t: 0, life: T.rand(0.4, 0.8), r: T.rand(2, 5), c: type });
    }
  };

  // ---------- 주문 ----------
  function activeOrders() {
    const S = T.S, out = S.pending.slice();
    for (const o of S.rail) if (o) out.push(o);
    for (const o of S.bags) if (o) out.push(o);
    return out;
  }
  T.activeOrders = activeOrders;

  function toastLine(key, L) {
    const m = T.MENU[key];
    const l = { kind: 'toast', menu: key, name: m.name, bread: 'plain', protein: m.protein.slice(), cheese: m.cheese, sauce: m.sauce, price: m.price, opts: [], done: false, pay: 0 };
    const hi = l.protein.indexOf('slice');
    if (hi >= 0 && Math.random() < 0.10 + 0.09 * L) { l.protein[hi] = 'thick'; l.price += T.OPT.thick.price; l.opts.push('thick'); }
    if (Math.random() < 0.06 + 0.08 * L) { l.bread = 'grain'; l.price += T.OPT.grain.price; l.opts.push('grain'); }
    return l;
  }
  const sideLine = k => ({ kind: 'side', side: k, name: T.SIDES[k].name, price: T.SIDES[k].price, done: false, pay: 0 });

  function delNum() {
    const S = T.S, act = activeOrders().filter(o => o.type === 'del').map(o => o.num);
    for (let tries = 0; tries < 40; tries++) {
      let n;
      if (act.length && Math.random() < 0.7) {           // 일부러 헷갈리는 번호 (자리 바꾸기 / 한 자리만 다르게)
        const d = String(T.pick(act)).split('');
        const i = (Math.random() * 3) | 0;
        if (Math.random() < 0.5) { const j = (i + 1 + ((Math.random() * 2) | 0)) % 3; const t = d[i]; d[i] = d[j]; d[j] = t; }
        else d[i] = String((+d[i] + 1 + ((Math.random() * 8) | 0)) % 10);
        n = +d.join('');
      } else n = 100 + ((Math.random() * 900) | 0);
      if (n >= 100 && act.indexOf(n) < 0 && S.usedNums.indexOf(n) < 0) { S.usedNums.push(n); return n; }
    }
    return 100 + ((Math.random() * 900) | 0);
  }

  function genOrder() {
    const S = T.S, L = S.level, first = S.orderSeq === 0, r = Math.random();
    const pool = Object.keys(T.MENU).filter(k => T.MENU[k].lv <= L);
    let nT = 1;
    if (L === 2) nT = r < 0.35 ? 2 : 1;
    else if (L === 3) nT = r < 0.6 ? 2 : 1;
    else if (L === 4) nT = r < 0.25 ? 3 : r < 0.85 ? 2 : 1;
    else if (L >= 5) nT = r < 0.4 ? 3 : 2;
    const lines = [];
    for (let i = 0; i < nT; i++) lines.push(first ? toastLine('classic', -9) : toastLine(T.pick(pool), L));
    let nS = 0;
    if (!first) {
      const maxS = nT >= 3 ? 1 : 2;
      if (Math.random() < 0.08 + 0.07 * L && nS < maxS) { lines.push(sideLine('hash')); nS++; }
      if (Math.random() < 0.06 + 0.06 * L && nS < maxS) { lines.push(sideLine('soup')); nS++; }
    }
    const p = S.t / S.dur;
    const patience = first ? 150 : (60 + 26 * nT + 14 * nS) * (1.15 - 0.3 * p);
    const del = !first && Math.random() < 0.42;
    S.orderSeq++;
    return {
      id: uid++, type: del ? 'del' : 'hall', num: del ? delNum() : S.hallSeq++, lines: lines,
      born: S.t, patience: patience, deadline: S.t + patience, state: 'print',
      riderT: S.t + patience * T.rand(0.42, 0.58), rider: null, queued: false, held: false, wob: 0, sum: 0,
      total: lines.reduce((a, l) => a + l.price, 0)
    };
  }

  T.genOrder = genOrder;

  T.orderPos = function (o) {
    const S = T.S;
    if (o.state === 'rail') { const i = S.rail.indexOf(o); return { x: T.RAIL.x + i * (T.RAIL.w + T.RAIL.gap) + T.RAIL.w / 2, y: 150 }; }
    if (o.state === 'bag') { const p = T.P(T.BAGS[Math.max(0, S.bags.indexOf(o))], T.SHELF.yc, 8); return { x: p.x, y: p.y }; }
    return { x: T.PRINTER.x + T.PRINTER.w / 2, y: 150 };
  };

  function removeOrder(o) {
    const S = T.S; let i;
    if ((i = S.pending.indexOf(o)) >= 0) S.pending.splice(i, 1);
    if ((i = S.rail.indexOf(o)) >= 0) S.rail[i] = null;
    if ((i = S.bags.indexOf(o)) >= 0) S.bags[i] = null;
    if ((i = S.riderQ.indexOf(o)) >= 0) S.riderQ.splice(i, 1);
    const h = S.hands.R;
    if (h.hold && h.hold.k === 'bag' && h.hold.order === o) h.hold = null;
  }

  function cancelOrder(o) {
    const S = T.S, p = T.orderPos(o);
    S.missed++;
    if (o.rider) { o.rider.leave = 0.01; o.rider.mood = 'angry'; }
    removeOrder(o);
    T.floater(p.x, p.y, '주문 취소…', '#ff7a6b', 32, (o.type === 'del' ? '배달 ' : '매장 ') + o.num + '번을 놓쳤어요');
    T.audio.play('fail'); S.shake = Math.max(S.shake, 0.5);
  }

  function payOrder(o, x, y) {
    const S = T.S;
    const frac = (o.deadline - S.t) / o.patience;
    const tip = frac > 0.45 ? Math.round(o.sum * 0.1 / 100) * 100 : 0;
    S.money += o.sum + tip; S.tips += tip; S.ordersDone++;
    T.floater(x, y, '+' + T.won(o.sum + tip) + '원', '#ffe066', 38, tip ? '빨리 나가서 팁 +' + T.won(tip) : '');
    T.puff(x, y, '#ffd84d', 10);
    T.audio.play('cash');
  }

  function completeOrder(o) {
    const S = T.S, p = T.orderPos(o);
    o.sum = o.lines.reduce((a, l) => a + l.pay, 0);
    if (o.type === 'hall') { payOrder(o, p.x, p.y); removeOrder(o); return; }
    const bi = S.bags.indexOf(null);
    S.rail[S.rail.indexOf(o)] = null; S.bags[bi] = o; o.state = 'bag'; o.packT = S.t;
    o.deadline = Math.max(o.deadline, S.t + 16);
    if (!o.rider) o.riderT = Math.min(o.riderT, S.t + T.rand(1.5, 3.5));
    T.floater(p.x, p.y, '배달 포장 끝!', '#9fe3ff', 30, o.num + '번 기사님께 넘겨요');
    T.audio.play('wrap');
  }

  T.tearReceipt = function () {
    const S = T.S;
    if (!S.pending.length) return false;
    const i = S.rail.indexOf(null);
    if (i < 0) { T.hint('영수증 걸 자리가 없어요. 주문부터 내보내요'); T.audio.play('nope'); return false; }
    const o = S.pending.shift(); o.state = 'rail'; S.rail[i] = o; o.wob = 1; S.printT = S.pending.length ? 0.4 : 0;
    T.audio.play('tear');
    return true;
  };

  // 포장지 위에 쌓인 것을 재료 목록으로
  T.evalToast = function (st) {
    const v = { bread: [], eggs: 0, protein: [], cheese: 0, sauces: st.sauces.slice(), flaws: 0 };
    for (const it of st.items) {
      if (it.kind === 'cheese') { v.cheese++; continue; }
      if (it.kind === 'bread') { v.bread.push(it.sub); if (!it.buttered) v.flaws++; }
      else if (it.kind === 'egg') v.eggs++;
      else v.protein.push(it.sub);
      if (T.sideQ(it.d[0]) !== 'good' || T.sideQ(it.d[1]) !== 'good') v.flaws++;
    }
    return v;
  };
  T.matchLine = function (v, l) {
    const why = []; let mm = 0;
    if (v.bread.some(b => b !== l.bread)) { mm++; why.push('빵 종류 다름'); }
    if (v.eggs !== 1) { mm++; why.push(v.eggs ? '계란 많음' : '계란 빠짐'); }
    const exp = l.protein.slice(), extra = [];
    for (const p of v.protein) { const i = exp.indexOf(p); if (i >= 0) exp.splice(i, 1); else extra.push(p); }
    const pm = Math.max(exp.length, extra.length);
    if (pm) { mm += pm; why.push(exp.length ? T.NAMES[exp[0]] + ' 빠짐' : T.NAMES[extra[0]] + ' 더 들어감'); }
    if ((v.cheese > 0) !== l.cheese) { mm++; why.push(l.cheese ? '치즈 빠짐' : '치즈 들어감'); }
    const has = v.sauces.indexOf(l.sauce) >= 0, other = v.sauces.some(s => s !== l.sauce);
    if (!has || other) { mm++; why.push(!has ? T.NAMES[l.sauce] + ' 빠짐' : '소스 섞임'); }
    return { mm: mm, why: why };
  };

  // 포장된 토스트·사이드를 영수증에 올린다
  T.giveToOrder = function (o, thing, px, py) {
    const S = T.S;
    let line = null, mm = 0, why = [], flaws = 0;
    if (thing.k === 'side') {
      line = o.lines.find(l => l.kind === 'side' && l.side === thing.side && !l.done);
      if (!line) { T.hint('이 주문엔 ' + T.NAMES[thing.side] + ' 없어요'); T.audio.play('nope'); return false; }
      flaws = thing.over ? 1 : 0;
    } else {
      const v = T.evalToast(thing.stack); let best = null;
      for (const l of o.lines) if (l.kind === 'toast' && !l.done) { const m = T.matchLine(v, l); if (!best || m.mm < best.m.mm) best = { l: l, m: m }; }
      if (!best) { T.hint('이 주문 토스트는 이미 다 나갔어요'); T.audio.play('nope'); return false; }
      if (best.m.mm > R.mismatchMax) { T.hint('이 주문과 너무 달라요: ' + best.m.why.join(', ')); T.audio.play('nope'); return false; }
      line = best.l; mm = best.m.mm; why = best.m.why; flaws = v.flaws;
    }
    const willComplete = o.lines.every(l => l.done || l === line);
    if (willComplete && o.type === 'del' && S.bags.indexOf(null) < 0) { T.hint('배달 선반이 꽉 찼어요. 기사님께 먼저 넘겨요'); T.audio.play('nope'); return false; }
    line.done = true;
    line.pay = Math.round(line.price * Math.max(0.3, 1 - 0.25 * mm - 0.07 * flaws) / 10) * 10;
    if (thing.k === 'toast') {
      S.made++;
      if (S.made === 1) T.hint('연습 끝! 이제부터는 재료가 더 빨리 타요');
      if (mm > 0) { S.mistakes++; T.floater(px, py, '잘못 만들었어요', '#ff8a7a', 30, why.join(' · ')); T.audio.play('nope'); }
      else if (flaws === 0) { line.pay += 300; S.perfect++; T.floater(px, py, '완벽! +300', '#8cff9e', 32); T.audio.play('perfect'); }
      else { T.floater(px, py, '나갔어요', '#ffffff', 26, '덜 익었거나 마가린이 빠졌어요'); T.audio.play('drop'); }
    } else T.audio.play('drop');
    o.wob = 1;
    if (willComplete) completeOrder(o);
    return true;
  };

  T.giveBag = function (o, ri, px, py) {
    const S = T.S, r = S.riders[ri];
    if (!r || r.leave) return false;
    if (r.order !== o) {
      S.mistakes++; S.money = Math.max(0, S.money - 500); r.shake = 1;
      T.floater(px, py, '번호가 달라요!', '#ff8a7a', 34, '기사님 ' + r.order.num + '번 ≠ 봉투 ' + o.num + '번 (−500원)');
      T.audio.play('buzz'); return false;
    }
    payOrder(o, px, py); r.leave = 0.01; r.mood = 'happy'; o.rider = null; removeOrder(o);
    return true;
  };

  // 포장지에 재료 올리기
  T.addToStack = function (bi, it) {
    const S = T.S; let st = S.board[bi];
    if (it.burnt) return '탄 건 못 써요. 휴지통에 버려요';
    if (!st) {
      if (it.kind !== 'bread') return '포장지엔 빵부터 깔아요';
      S.board[bi] = { id: uid++, items: [it], sauces: [], closed: false, wrapped: false, wrapT: 0, held: false, pop: 1 };
      return '';
    }
    if (st.closed || st.wrapped) return '이미 덮은 토스트예요';
    if (it.kind === 'bread') {
      if (st.items.length < 2) return '속재료를 먼저 올려요';
      st.items.push(it); st.closed = true; st.pop = 1; return '';
    }
    if (st.items.length >= 6) return '더는 못 올려요';
    st.items.push(it); st.pop = 1; return '';
  };

  // ---------- 매 프레임 ----------
  function updateOrders(dt) {
    const S = T.S;
    const L = Math.min(5, 1 + Math.floor(S.t / S.dur * 5));
    if (L !== S.level) { S.level = L; T.floater(800, 330, '러시 ' + L + '단계!', '#ffd166', 50, '주문이 더 빨리 들어와요'); T.audio.play('rush'); }
    S.nextOrder -= dt;
    if (activeOrders().length === 0 && S.nextOrder > 1.2) S.nextOrder = 1.2;
    if (S.nextOrder <= 0) {
      if (S.pending.length >= R.maxPending) S.nextOrder = 1;
      else {
        S.pending.push(genOrder()); S.printT = 0.6;
        T.audio.play('print'); T.audio.play('order');
        S.nextOrder = T.lerp(R.intervalStart, R.intervalEnd, S.t / S.dur) * T.rand(0.85, 1.15);
      }
    }
    if (S.printT > 0) S.printT -= dt;
    for (const o of activeOrders()) {
      if (o.wob > 0) o.wob = Math.max(0, o.wob - dt * 3);
      // 포장은 끝났는데 기사님이 아직 안 왔으면 내 잘못이 아니니 기다려 준다 (도착 뒤 12초)
      if (o.state === 'bag' && !o.rider) o.deadline = Math.max(o.deadline, S.t + 12);
      if (S.t > o.deadline) cancelOrder(o);
      else if (o.type === 'del' && !o.rider && !o.queued && S.t >= o.riderT) { o.queued = true; S.riderQ.push(o); }
    }
    for (let i = 0; i < 2; i++) {
      const r = S.riders[i];
      if (r) {
        r.t += dt; if (r.shake > 0) r.shake = Math.max(0, r.shake - dt * 2.5);
        if (r.leave) { r.leave += dt; if (r.leave > 0.7) S.riders[i] = null; }
      }
      if (!S.riders[i] && S.riderQ.length) {
        let k = S.riderQ.findIndex(o => o.state === 'bag'); if (k < 0) k = 0;
        const o = S.riderQ.splice(k, 1)[0];
        o.rider = S.riders[i] = { order: o, slot: i, t: 0, leave: 0, shake: 0, mood: 'wait', look: (Math.random() * 5) | 0 };
        T.audio.play('rider');
      }
    }
  }

  function updateCooking(dt) {
    const S = T.S; let n = 0, nf = 0;
    // 익는 속도는 그대로, 익은 뒤 타기까지만 늦춘다: 첫 토스트 전(설명을 읽는 동안)과 양면이 다 익어 조립을 기다릴 때
    const first = S.made === 0 ? R.firstEase : 1;
    for (const z of ['bread', 'egg', 'ham']) for (let i = 0; i < S.slots[z].length; i++) {
      const it = S.slots[z][i].item; if (!it) continue;
      it.age += dt;
      if (it.flipT > 0) { it.flipT -= dt; continue; }
      if (it.burnt) continue;
      n++;
      const ct = T.COOK[T.cookKey(it)]; let d = it.d[it.down];
      const ease = first * (it.d[1 - it.down] >= 0.8 ? R.doneEase : 1);
      d += dt / (d < 1 ? ct[0] : (d < 2 ? ct[1] : ct[2]) * ease);
      it.d[it.down] = d;
      if (d >= 2 && it.warned !== it.down + 1) { it.warned = it.down + 1; T.audio.play('warn'); }
      if (d >= 3) {
        it.burnt = true; S.burned++;
        const p = T.slotPos(z, i);
        T.floater(p.x, p.y - 34, '탔다!', '#ff7a5c', 30); T.puff(p.x, p.y, 'smoke', 8);
        T.audio.play('burn'); S.shake = Math.max(S.shake, 0.35);
      }
    }
    for (let i = 0; i < 2; i++) {
      const f = S.fry[i]; if (!f) continue;
      f.age += dt;
      if (f.state !== 'fry' || f.burnt) continue;
      nf++;
      const ct = T.COOK.hash;
      f.d += dt / (f.d < 1 ? ct[0] : f.d < 2 ? ct[1] : ct[2]);
      if (f.d >= 2 && !f.warned) { f.warned = 1; T.audio.play('warn'); }
      if (f.d >= 3) {
        f.burnt = true; S.burned++;
        const p = T.P(T.FRY[i][0], T.FRY[i][1], 6);
        T.floater(p.x, p.y - 30, '해시가 탔다!', '#ff7a5c', 28); T.puff(p.x, p.y, 'smoke', 8); T.audio.play('burn');
      }
    }
    S.nCooking = n; S.nFrying = nf;
    const so = S.soup;
    if (so.stirFx > 0) so.stirFx = Math.max(0, so.stirFx - dt * 2);
    if (so.burnt > 0) { so.burnt -= dt; if (so.burnt <= 0) { so.burnt = 0; so.stick = 0; T.hint('스프를 새로 끓였어요'); } }
    else {
      so.stick += dt / R.soupStickTime;
      if (so.stick >= 1) {
        so.burnt = R.soupClean; S.burned++;
        const p = T.P(T.POT.x, T.POT.y, 14);
        T.floater(p.x, p.y - 30, '스프가 눌어붙었어요!', '#ff7a5c', 28, '가끔 오른손으로 저어 줘요'); T.puff(p.x, p.y, 'smoke', 10); T.audio.play('burn');
      }
    }
  }

  function updateFx(dt) {
    const S = T.S;
    for (let i = S.fx.length - 1; i >= 0; i--) {
      const f = S.fx[i]; f.t += dt;
      if (f.t >= f.life) { S.fx.splice(i, 1); continue; }
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.type !== 'smoke' && f.type !== 'steam') f.vy += 420 * dt;
    }
    for (let i = S.floaters.length - 1; i >= 0; i--) { const f = S.floaters[i]; f.t += dt; if (f.t >= f.life) S.floaters.splice(i, 1); }
    if (S.msg) { S.msg.t += dt; if (S.msg.t > 2.4) S.msg = null; }
    // 굽는 중인 음식에서 김·기름·연기
    for (const z of ['bread', 'egg', 'ham']) for (let i = 0; i < S.slots[z].length; i++) {
      const it = S.slots[z][i].item; if (!it || it.flipT > 0) continue;
      const st = T.itemState(it), p = T.slotPos(z, i);
      if (st === 'burnt' || st.indexOf('danger') === 0) { if (Math.random() < dt * (st === 'burnt' ? 5 : 9)) T.puff(p.x, p.y - 8, 'smoke', 1); }
      else { if (Math.random() < dt * 2.2) T.puff(p.x, p.y - 6, 'steam', 1); if (Math.random() < dt * 2.5) T.puff(p.x + T.rand(-30, 30), p.y + T.rand(-12, 12), 'oil', 1); }
    }
    for (let i = 0; i < 2; i++) { const f = S.fry[i]; if (f && f.state === 'fry' && Math.random() < dt * 7) { const p = T.P(T.FRY[i][0] + T.rand(-6, 6), T.FRY[i][1] + T.rand(-5, 5), 5); T.puff(p.x, p.y, 'oil', 1); } }
    if (S.soup.burnt <= 0 && Math.random() < dt * 2.5) { const p = T.P(T.POT.x + T.rand(-5, 5), T.POT.y, 14); T.puff(p.x, p.y, 'steam', 1); }
    if (S.nCooking && Math.random() < dt * S.nCooking * 1.6) T.audio.play('crackle');
  }

  T.calcScore = function (S) {
    const raw = S.money / 100 + S.made * 8 - S.burned * 10 - S.hygiene * 12 - S.missed * 20 - S.mistakes * 8;
    const score = Math.max(0, Math.round(raw * 240 / S.dur));
    let gi = 0;
    T.GRADES.forEach((g, i) => { if (score >= g.min) gi = i; });
    return { score: score, gi: gi };
  };

  T.update = function (dt) {
    const S = T.S;
    if (!S || S.mode !== 'play') return;
    if (S.over) { S.overT += dt; updateFx(dt); T.updateHands(dt); return; }
    S.t += dt;
    if (S.hygCd > 0) S.hygCd -= dt;
    if (S.flash > 0) S.flash = Math.max(0, S.flash - dt * 2.2);
    if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 2.5);
    updateOrders(dt); updateCooking(dt); updateFx(dt); T.updateHands(dt);
    // 굽는 소리는 재료가 늘수록 커지되, 주문 벨·경고음을 덮지 않을 만큼만
    T.audio.setLoop('sizzle', S.nCooking ? Math.min(0.2, 0.05 + S.nCooking * 0.028) : 0);
    T.audio.setLoop('fry', S.nFrying * 0.16);
    T.audio.setLoop('soup', S.soup.burnt > 0 ? 0 : 0.10);
    const left = S.dur - S.t;
    if (left <= 10 && left > 0) { S.tickT -= dt; if (S.tickT <= 0) { S.tickT = 1; T.audio.play('tick'); } }
    if (S.t >= S.dur) {
      S.t = S.dur; S.over = true; S.overT = 0;
      T.audio.play('end'); T.audio.setLoop('sizzle', 0); T.audio.setLoop('fry', 0); T.audio.setLoop('soup', 0);
    }
  };
})();
