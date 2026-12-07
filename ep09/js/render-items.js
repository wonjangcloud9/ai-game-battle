/* 장면 그리기 2: 음식, 익힘 표시, 쌓은 토스트, 영수증, 배달 봉투 */
(function () {
  'use strict';
  const T = window.T, g = T.g, D = T.draw;
  const dark = (rgb, d) => T.css(T.mix(rgb, [28, 21, 17], T.clamp(d / 3, 0, 1) * 0.88));

  // ---------- 음식 하나 ----------
  D.item = function (ctx, it, fr, o) {
    o = o || {};
    const k = o.k || 1;
    let ky = 1, lift = 0, up = 1 - it.down;
    if (it.flipT > 0) {                         // 뒤집히는 중: 떠올라 한 바퀴
      const tt = 1 - it.flipT / 0.3;
      ky = Math.max(0.08, Math.abs(Math.cos(tt * Math.PI))); lift = Math.sin(tt * Math.PI) * 7;
      if (tt < 0.5) up = it.down;
    }
    const f = (x, y, z) => fr(x * k, y * k * ky, (z || 0) * k + lift);
    const dU = it.burnt ? 3 : it.d[up], dD = it.burnt ? 3 : it.d[1 - up];
    const top = T.cookRGB(it.sub, dU), side = T.shade(T.cookRGB(it.sub, Math.max(dD, dU * 0.5)), 0.78);
    if (it.kind === 'bread') {
      const sz = T.SIZE.bread, crust = it.sub === 'grain' ? [150, 96, 48] : [200, 142, 70];
      g.slab(ctx, f, g.rrPts(sz[0], sz[1], 2.3), 0, 1.5, dark(crust, dU * 0.9), dark(crust, dD));
      g.rr(ctx, f, sz[0] - 1.6, sz[1] - 1.6, 1.7, 1.5); ctx.fillStyle = T.css(top); ctx.fill();
      if (dU > 0.4 && dU < 3) {
        ctx.fillStyle = 'rgba(120,62,18,' + Math.min(0.26, (dU - 0.4) * 0.2) + ')';
        g.ell(ctx, f, 3.2, 2.4, 1.5, -1.4, 1.2); ctx.fill(); g.ell(ctx, f, 2.2, 2.8, 1.5, 2.2, -1.6); ctx.fill();
      }
      if (it.sub === 'grain') {
        ctx.fillStyle = 'rgba(70,42,18,0.7)';
        for (let i = 0; i < 9; i++) { const p = f(Math.sin(i * 2.4 + it.id) * 4, Math.cos(i * 1.7 + it.id) * 4, 1.5); ctx.fillRect(p.x - 2, p.y - 1, 4, 2.4); }
      }
      if (it.buttered && dU < 0.6) { ctx.fillStyle = 'rgba(255,226,110,0.5)'; g.ell(ctx, f, 3.6, 3, 1.5); ctx.fill(); }
    } else if (it.kind === 'egg') {
      const s = 0.4 + 0.6 * Math.min(1, it.age / 0.4), w = T.SIZE.egg[0] * s;
      const wet = it.flips === 0 ? T.clamp(1 - it.d[0] / 0.9, 0, 1) : 0;
      g.slab(ctx, f, g.rrPts(w, w, 1.4), 0, 1.0, T.css(wet > 0 ? T.mix([255, 232, 150], [255, 212, 64], wet) : top), side);
      if (wet > 0) {
        g.rr(ctx, f, w * (0.5 + 0.42 * wet), w * (0.5 + 0.42 * wet), 1.2, 1.0); ctx.fillStyle = 'rgba(255,205,40,' + (0.95 * wet) + ')'; ctx.fill();
        g.ell(ctx, f, 2 * s, 1.2 * s, 1.02, -1.6, 1.7); ctx.fillStyle = 'rgba(255,255,255,' + (0.6 * wet) + ')'; ctx.fill();
      } else if (dU > 0.7) {
        ctx.fillStyle = 'rgba(176,104,30,' + Math.min(0.5, (dU - 0.6) * 0.3) + ')';
        g.ell(ctx, f, 2.4, 1.6, 1.0, -1.6, 1.3); ctx.fill(); g.ell(ctx, f, 1.6, 2.2, 1.0, 2, -1.2); ctx.fill(); g.ell(ctx, f, 1.2, 1, 1.0, 0.4, 2.6); ctx.fill();
      }
    } else if (it.sub === 'slice') {
      g.slab(ctx, f, g.ellPts(4.8, 4.8), 0, 0.5, T.css(top), side);
      g.ell(ctx, f, 3.7, 3.7, 0.5); ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,235,235,0.35)';
      for (let i = 0; i < 4; i++) { g.ell(ctx, f, 0.6, 0.5, 0.5, Math.sin(i * 2.1) * 2.4, Math.cos(i * 2.9) * 2.2, 8); ctx.fill(); }
      if (dU > 0.7) { g.ell(ctx, f, 4.5, 4.5, 0.5); ctx.strokeStyle = 'rgba(110,50,20,' + Math.min(0.6, dU * 0.25) + ')'; ctx.lineWidth = 3; ctx.stroke(); }
    } else if (it.sub === 'thick') {
      g.slab(ctx, f, g.rrPts(9, 9, 2.6), 0, 1.6, T.css(top), side);
      ctx.strokeStyle = 'rgba(120,40,40,0.45)'; ctx.lineWidth = 2.2;
      for (let i = -1; i <= 1; i++) { g.line(ctx, f, [[-2.6 + i * 2.2, -2.6], [2.6 + i * 2.2, 2.6]], 1.6); ctx.stroke(); }
      g.rr(ctx, f, 7.4, 7.4, 2, 1.6); ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5; ctx.stroke();
    } else {                                     // 베이컨 두 줄
      for (const j of [-1, 1]) {
        const a = [], b = [];
        for (let i = 0; i <= 8; i++) { const x = -5.2 + i * 1.3, w = Math.sin(i * 1.5 + j) * 0.4; a.push([x, j * 2 + w + 1.5]); b.unshift([x, j * 2 + w - 1.5]); }
        const pts = a.concat(b);
        g.slab(ctx, f, pts, 0, 0.4, T.css(top), side);
        ctx.strokeStyle = T.css(T.mix([252, 226, 214], [60, 40, 30], T.clamp(dU / 3, 0, 1))); ctx.lineWidth = 2.4;
        g.line(ctx, f, a.map(p => [p[0], p[1] - 0.9]), 0.4); ctx.stroke();
        g.line(ctx, f, a.map(p => [p[0], p[1] - 2.2]), 0.4); ctx.stroke();
      }
    }
  };
  D.cheese = function (ctx, fr) {
    g.slab(ctx, fr, g.rrPts(9.8, 9.8, 0.5), 0, 0.35, '#ffcb3d', '#e9a51e');
    g.ell(ctx, fr, 2.4, 1.4, 0.36, -1.6, 1.8); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill();
  };
  D.hash = function (ctx, fr, d, burnt, k) {
    k = k || 1;
    const c = T.cookRGB('hash', burnt ? 3 : d);
    g.slab(ctx, fr, g.rrPts(10 * k, 6.4 * k, 3 * k), 0, 1.3 * k, T.css(c), T.shade(c, 0.72));
    ctx.fillStyle = T.shade(c, 0.82);
    for (let i = 0; i < 7; i++) { const p = fr(Math.sin(i * 2.2) * 3.4 * k, Math.cos(i * 3.1) * 1.8 * k, 1.3 * k); ctx.fillRect(p.x - 2, p.y - 1, 4, 2); }
  };

  // ---------- 익힘 고리와 할 일 표시 ----------
  function badge(ctx, x, y, text, bg, size) {
    ctx.font = g.font(size, 900);
    const w = ctx.measureText(text).width + 12, h = size + 6;
    g.srr(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fillStyle = bg; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
    g.text(ctx, text, x, y + 1, size, '#fff', 'center', 900);
  }
  D.badge = badge;
  D.gauge = function (ctx, x, y, r, st, d, t, phase) {
    if (st === 'burnt') { badge(ctx, x, y - r * 0.5, '탐 · 긁어내기', '#3a3a3a', 13); return; }
    const ry = r * 0.72;
    ctx.lineCap = 'butt'; ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath(); ctx.ellipse(x, y, r, ry, 0, 0, Math.PI * 2); ctx.stroke();
    const danger = st.indexOf('danger') === 0;
    let frac, col;
    if (st === 'cook') { frac = d; col = '#ffd34d'; }
    else if (danger) { frac = 3 - d; col = Math.sin(t * 18) > 0 ? '#ff4433' : '#ffc2ba'; }
    else { frac = 2 - d; col = '#4be07a'; }
    ctx.lineWidth = 5; ctx.strokeStyle = col;
    ctx.beginPath(); ctx.ellipse(x, y, r, ry, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * T.clamp(frac, 0.03, 1)); ctx.stroke();
    if (st === 'cook') return;
    const flip = st.indexOf('flip') >= 0;
    badge(ctx, x, y - ry - 9 + Math.sin(t * 8 + phase) * 2.5, flip ? '뒤집기' : '꺼내기', danger ? '#e23a2a' : flip ? D.ORANGE : D.BLUE, 14);
  };

  // ---------- 재료 아이콘 줄 ----------
  function chip(ctx, type, x, y, s) {
    const h = s / 2, cx = x + h, cy = y + h;
    ctx.lineWidth = 2;
    if (type === 'plain' || type === 'grain') {
      g.srr(ctx, x, y + 1, s, s - 2, 4); ctx.fillStyle = type === 'plain' ? '#f8e9c2' : '#b88350'; ctx.fill();
      ctx.strokeStyle = type === 'plain' ? '#c98f43' : '#6f4620'; ctx.stroke();
      if (type === 'grain') { ctx.fillStyle = '#4e2f12'; ctx.fillRect(cx - 4, cy - 3, 3, 2); ctx.fillRect(cx + 1, cy + 1, 3, 2); ctx.fillRect(cx - 2, cy + 3, 3, 2); }
    } else if (type === 'egg') {
      g.srr(ctx, x + 1, y + 2, s - 2, s - 4, 3); ctx.fillStyle = '#ffd94a'; ctx.fill(); ctx.strokeStyle = '#d19a0c'; ctx.stroke();
    } else if (type === 'slice') {
      ctx.beginPath(); ctx.arc(cx, cy, h - 1, 0, 7); ctx.fillStyle = '#f7a3a8'; ctx.fill(); ctx.strokeStyle = '#d0606a'; ctx.stroke();
    } else if (type === 'thick') {
      g.srr(ctx, x, y, s, s, 5); ctx.fillStyle = '#d9485a'; ctx.fill(); ctx.strokeStyle = '#7d1826'; ctx.stroke();
      g.text(ctx, '통', cx, cy + 1, s * 0.62, '#fff', 'center', 900);
    } else if (type === 'bacon') {
      ctx.fillStyle = '#b8432f'; g.srr(ctx, x, y + 2, s, 5.5, 2); ctx.fill(); g.srr(ctx, x, y + s - 7.5, s, 5.5, 2); ctx.fill();
      ctx.fillStyle = '#f6d9cc'; ctx.fillRect(x + 1, y + 4, s - 2, 1.6); ctx.fillRect(x + 1, y + s - 5.5, s - 2, 1.6);
    } else if (type === 'cheese') {
      ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(x + s, cy); ctx.lineTo(cx, y + s); ctx.lineTo(x, cy); ctx.closePath();
      ctx.fillStyle = '#ffc93c'; ctx.fill(); ctx.strokeStyle = '#d98c00'; ctx.stroke();
    } else {                                     // 소스 방울
      ctx.beginPath(); ctx.moveTo(cx, y); ctx.quadraticCurveTo(x + s, cy + 1, cx, y + s); ctx.quadraticCurveTo(x, cy + 1, cx, y); ctx.closePath();
      ctx.fillStyle = type === 'sweet' ? '#f0b22c' : '#d6361e'; ctx.fill(); ctx.strokeStyle = type === 'sweet' ? '#a8720a' : '#7d1509'; ctx.stroke();
    }
  }
  D.chipRow = function (ctx, list, x, y, s, center) {
    const w = list.length * (s + 3) - 3;
    if (center) x -= w / 2;
    for (let i = 0; i < list.length; i++) chip(ctx, list[i], x + i * (s + 3), y, s);
    return w;
  };
  D.lineChips = l => [l.bread, 'egg'].concat(l.protein, l.cheese ? ['cheese'] : [], [l.sauce]);
  D.stackChips = function (st) {
    const out = [];
    st.items.forEach((it, i) => {
      out.push(it.kind === 'cheese' ? 'cheese' : it.kind === 'egg' ? 'egg' : it.sub);
      for (const s of st.sauces) if (st.sAt && st.sAt[s] === i + 1) out.push(s);
    });
    return out;
  };

  // ---------- 포장지 위에 쌓인 토스트 ----------
  const THICK = it => it.kind === 'cheese' ? 0.35 : it.kind === 'bread' ? 1.5 : it.kind === 'egg' ? 1.0 : it.sub === 'thick' ? 1.6 : it.sub === 'slice' ? 0.5 : 0.4;
  D.stack = function (ctx, st, fr) {
    if (st.wrapped) return D.wrapped(ctx, st, fr);
    let z = 0;
    const sq = 1 + (st.pop || 0) * 0.08;
    st.items.forEach((it, i) => {
      const zz = z, f = (x, y, lz) => fr(x * sq, y * sq, zz + (lz || 0));
      if (it.kind === 'cheese') D.cheese(ctx, f); else D.item(ctx, it, f);
      z += THICK(it);
      for (const s of st.sauces) if (st.sAt && st.sAt[s] === i + 1) {
        const zs = z, pts = [];
        for (let k = 0; k <= 8; k++) pts.push([-3.6 + k * 0.9, (k % 2 ? 2.6 : -2.6) + (s === 'spicy' ? 0.8 : -0.8)]);
        ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(3, fr(0, 0, 0).s * 0.55);
        ctx.strokeStyle = s === 'sweet' ? '#f2b62e' : '#d6361e';
        g.line(ctx, (x, y) => fr(x, y, zs), pts, 0); ctx.stroke();
        ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        g.line(ctx, (x, y) => fr(x - 0.15, y + 0.15, zs), pts, 0); ctx.stroke();
      }
    });
  };
  D.stackH = st => st.wrapped ? 4.4 : st.items.reduce((a, it) => a + THICK(it), 0);
  D.wrapped = function (ctx, st, fr) {
    const k = 1 - Math.max(0, st.wrapT || 0) * 0.5;
    const f = (x, y, z) => fr(x * k, y * k, z);
    g.slab(ctx, f, g.rrPts(13.8, 13.4, 2.4), 0, 4.2, '#fff6e2', '#e2cfa6');
    g.rr(ctx, f, 13.8, 13.4, 2.4, 4.2); ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(240,138,36,0.55)'; ctx.lineWidth = 4;
    for (let i = -6; i <= 6; i++) { g.line(ctx, f, [[i * 2.6 - 8, -8], [i * 2.6 + 8, 8]], 4.2); ctx.stroke(); }
    ctx.restore();
    const bread = st.items[st.items.length - 1];
    g.rr(ctx, f, 11.4, 3.6, 1.6, 4.3, 0, 4.6); ctx.fillStyle = T.css(T.cookRGB(bread && bread.sub || 'plain', 1.1)); ctx.fill();
    ctx.strokeStyle = 'rgba(120,80,30,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    g.poly(ctx, f, [[-6.9, 2.6], [6.9, 2.6], [0, -1.6]], 4.25); ctx.fillStyle = 'rgba(214,190,140,0.55)'; ctx.fill();
  };

  // ---------- 영수증 ----------
  T.canGive = function (o, hold) {            // 0 못 줌, 1 줄 수는 있음(틀린 데 있음), 2 딱 맞음
    if (hold.k === 'side') return o.lines.some(l => l.kind === 'side' && l.side === hold.side && !l.done) ? 2 : 0;
    const v = T.evalToast(hold.stack); let best = 99;
    for (const l of o.lines) if (l.kind === 'toast' && !l.done) best = Math.min(best, T.matchLine(v, l).mm);
    return best === 0 ? 2 : best <= T.RULE.mismatchMax ? 1 : 0;
  };
  function checkbox(ctx, x, y, done) {
    g.srr(ctx, x, y, 15, 15, 3); ctx.fillStyle = done ? '#2fae5d' : '#fff'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = done ? '#1d8a45' : '#7a7468'; ctx.stroke();
    if (done) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + 3.5, y + 8); ctx.lineTo(x + 6.5, y + 11); ctx.lineTo(x + 11.5, y + 4.5); ctx.stroke(); }
  }
  D.tickets = function (ctx, S, t) {
    const RL = T.RAIL, Rh = S.hands.R;
    for (let i = 0; i < RL.n; i++) {
      const o = S.rail[i]; if (!o) continue;
      const w = RL.w, h = T.ticketH(o), x = RL.x + i * (RL.w + RL.gap), y = RL.y;
      const frac = T.clamp((o.deadline - S.t) / o.patience, 0, 1), urgent = frac < 0.25;
      ctx.save();
      ctx.translate(x + w / 2, y); ctx.rotate(Math.sin(o.wob * 10) * o.wob * 0.06 + Math.sin(t * 1.2 + i * 2) * 0.004); ctx.translate(-w / 2, 0);
      g.srr(ctx, 4, 6, w, h, 4); ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fill();
      g.srr(ctx, 0, 0, w, h, 4); ctx.fillStyle = '#fffdf6'; ctx.fill();
      if (urgent) { ctx.fillStyle = 'rgba(255,70,50,' + (0.14 + 0.1 * Math.sin(t * 10)) + ')'; ctx.fill(); }
      g.srr(ctx, w / 2 - 17, -9, 34, 15, 4); ctx.fillStyle = '#2a2d31'; ctx.fill();
      const del = o.type === 'del';
      g.srr(ctx, 8, 8, 46, 23, 6); ctx.fillStyle = del ? '#1c6fd0' : '#1f9450'; ctx.fill();
      g.text(ctx, del ? '배달' : '매장', 31, 20.5, 15, '#fff', 'center', 900);
      g.text(ctx, o.num + '번', 62, 20.5, 23, '#161616', 'left', 900);
      g.text(ctx, T.won(o.total), w - 9, 21, 13, '#8a8478', 'right', 700);
      g.srr(ctx, 8, 34, w - 16, 5, 2.5); ctx.fillStyle = '#e0dbcf'; ctx.fill();
      g.srr(ctx, 8, 34, Math.max(5, (w - 16) * frac), 5, 2.5); ctx.fillStyle = frac > 0.5 ? '#38c768' : frac > 0.25 ? '#f2b21d' : '#ee4433'; ctx.fill();
      let ly = 44;
      for (const l of o.lines) {
        ctx.globalAlpha = l.done ? 0.42 : 1;
        if (l.kind === 'toast') {
          checkbox(ctx, 8, ly + 1, l.done);
          g.text(ctx, l.name, 29, ly + 9, 15.5, '#1b1b1b', 'left', 900);
          let ox = w - 8;
          for (let k = l.opts.length - 1; k >= 0; k--) {
            const txt = l.opts[k] === 'thick' ? '통통햄' : '곡물빵';
            ctx.font = g.font(13, 900); const tw = ctx.measureText(txt).width + 8;
            g.srr(ctx, ox - tw, ly - 1, tw, 20, 5); ctx.fillStyle = '#d9342b'; ctx.fill();
            g.text(ctx, txt, ox - tw / 2, ly + 9.5, 13, '#fff', 'center', 900); ox -= tw + 3;
          }
          D.chipRow(ctx, D.lineChips(l), 29, ly + 20, 16, false);
          ly += 42;
        } else {
          checkbox(ctx, 8, ly + 2, l.done);
          g.text(ctx, '＋ ' + l.name, 29, ly + 10, 15, '#7a4a12', 'left', 900);
          ly += 24;
        }
        ctx.globalAlpha = 1;
      }
      if (Rh.hold && (Rh.hold.k === 'toast' || Rh.hold.k === 'side')) {
        const cg = T.canGive(o, Rh.hold);
        if (cg) { ctx.lineWidth = 5; ctx.strokeStyle = cg === 2 ? '#2fd267' : '#ffbf1f'; g.srr(ctx, -3, -3, w + 6, h + 6, 7); ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 9); ctx.stroke(); ctx.globalAlpha = 1; }
      }
      ctx.restore();
    }
  };

  // ---------- 배달 봉투 ----------
  D.bagW = function (ctx, x, y, num) {
    const z0 = 1.2, z1 = 9.4;
    g.box(ctx, x - 4.9, y - 3, x + 4.9, y + 3, z0, z1, '#a87c47', '#d6aa70', '#b88a52');
    const a = T.P(x - 4.9, y - 3, z1), b = T.P(x + 4.9, y - 3, z1), c = T.P(x, y - 3, z0 + 3.9);
    ctx.strokeStyle = 'rgba(90,60,25,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a.x, a.y + 8); ctx.lineTo(b.x, b.y + 8); ctx.stroke();
    const w = (b.x - a.x) * 0.88;
    g.srr(ctx, c.x - w / 2, c.y - 15, w, 30, 4); ctx.fillStyle = '#fffdf6'; ctx.fill();
    g.text(ctx, String(num), c.x, c.y + 1, 24, '#111', 'center', 900);
  };
  D.bags = function (ctx, S) {
    for (let i = 0; i < 4; i++) { const o = S.bags[i]; if (o && !o.held) D.bagW(ctx, T.BAGS[i], T.SHELF.yc, o.num); }
  };
  D.bagS = function (ctx, x, y, num) {
    g.srr(ctx, x - 46, y - 96, 92, 100, 6); ctx.fillStyle = '#d6aa70'; ctx.fill();
    ctx.fillStyle = '#b88a52'; ctx.fillRect(x - 46, y - 96, 92, 16);
    g.srr(ctx, x - 37, y - 66, 74, 42, 5); ctx.fillStyle = '#fffdf6'; ctx.fill();
    g.text(ctx, String(num), x, y - 44, 32, '#111', 'center', 900);
  };
})();
