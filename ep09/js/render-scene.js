/* 장면 그리기 1: 벽, 조리대, 철판, 선반 재료, 튀김기, 스프 솥, 포장대 */
(function () {
  'use strict';
  const T = window.T, g = T.g;
  const W0 = T.frameW(0, 0, 0);
  const D = T.draw = {};
  T.GZ = 3;                                   // 철판 윗면 높이(cm)
  const BLUE = '#2f7fd6', ORANGE = '#f08a24';
  D.BLUE = BLUE; D.ORANGE = ORANGE;

  function ell(ctx, x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2); }
  D.ell = ell;
  // 이름표: 파랑 = 왼손(음식), 주황 = 오른손(도구)
  D.label = function (ctx, text, x, y, hand, size) {
    size = size || 14;
    ctx.font = g.font(size, 800);
    const w = ctx.measureText(text).width + 14, h = size + 7;
    g.srr(ctx, x - w / 2, y - h / 2, w, h, h / 2);
    ctx.fillStyle = hand === 'L' ? '#12365f' : hand === 'R' ? '#6b3206' : '#2b2b2b'; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = hand === 'L' ? '#7cc0ff' : hand === 'R' ? '#ffb469' : '#999'; ctx.stroke();
    g.text(ctx, text, x, y + 1, size, '#fff', 'center', 800);
  };

  // ---------- 벽과 조리대 ----------
  D.backdrop = function (ctx) {
    const base = T.P(0, 107, 0).y;
    let gr = ctx.createLinearGradient(0, 0, 0, base);
    gr.addColorStop(0, '#bdb5a3'); gr.addColorStop(1, '#e6dfcf');
    ctx.fillStyle = gr; ctx.fillRect(-600, -400, 2800, base + 400);
    ctx.strokeStyle = 'rgba(110,96,78,0.20)'; ctx.lineWidth = 2; ctx.beginPath();
    for (let x = -600 + T.sway.x; x < 2200; x += 88) { ctx.moveTo(x, -400); ctx.lineTo(x, base); }
    for (let y = base - 60; y > -400; y -= 60) { ctx.moveTo(-600, y); ctx.lineTo(2200, y); }
    ctx.stroke();
    gr = ctx.createLinearGradient(0, base, 0, 900);
    gr.addColorStop(0, '#8d9399'); gr.addColorStop(0.35, '#b3b8bd'); gr.addColorStop(1, '#969ca2');
    ctx.fillStyle = gr; ctx.fillRect(-600, base, 2800, 1500 - base);
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1; ctx.beginPath();     // 스테인리스 결
    for (let i = 0; i < 26; i++) { const y = base + 12 + i * i * 1.15 + i * 6; ctx.moveTo(-600, y); ctx.lineTo(2200, y); }
    ctx.stroke();
    gr = ctx.createLinearGradient(0, base, 0, base + 26);
    gr.addColorStop(0, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(-600, base, 2800, 26);
    // 선반
    g.box(ctx, -96, 90.4, 108, 106.9, 0, 1.2, '#c4c9cd', '#868c92', '#7b8187');
    // 후드와 영수증 레일
    gr = ctx.createLinearGradient(0, -400, 0, 36);
    gr.addColorStop(0, '#14110f'); gr.addColorStop(0.8, '#3a3835'); gr.addColorStop(1, '#5a5855');
    ctx.fillStyle = gr; ctx.fillRect(-600, -400, 2800, 436);
    gr = ctx.createLinearGradient(0, 34, 0, 46);
    gr.addColorStop(0, '#e9edf0'); gr.addColorStop(0.5, '#8d9399'); gr.addColorStop(1, '#5d6368');
    g.srr(ctx, 188, 34, T.RAIL.n * (T.RAIL.w + T.RAIL.gap) + 4, 11, 5); ctx.fillStyle = gr; ctx.fill();
  };

  // ---------- 배달 픽업 창과 기사님 ----------
  const JACKET = ['#e2574c', '#2d9c6b', '#3b6fd4', '#8a5bd1', '#e39a1f'];
  const HELMET = ['#f4f4f4', '#ffd23f', '#222831', '#ff7e3d', '#e8eef5'];
  D.windowAndRiders = function (ctx, S, t) {
    const Wn = T.WINDOW;
    g.srr(ctx, Wn.x - 8, Wn.y - 8, Wn.w + 16, Wn.h + 16, 10); ctx.fillStyle = '#6d7379'; ctx.fill();
    ctx.save();
    g.srr(ctx, Wn.x, Wn.y, Wn.w, Wn.h, 5); ctx.clip();
    const gr = ctx.createLinearGradient(0, Wn.y, 0, Wn.y + Wn.h);
    gr.addColorStop(0, '#20324e'); gr.addColorStop(1, '#4b5f7c');
    ctx.fillStyle = gr; ctx.fillRect(Wn.x, Wn.y, Wn.w, Wn.h);
    ctx.fillStyle = 'rgba(255,214,130,0.5)';
    for (let i = 0; i < 7; i++) ctx.fillRect(Wn.x + 20 + i * 62, Wn.y + 14 + (i * 37) % 30, 9, 9);   // 건너편 불빛
    for (let i = 0; i < 2; i++) { const r = S.riders[i]; if (r) rider(ctx, r, Wn.riders[i], Wn.y + Wn.h, t); }
    ctx.restore();
    ctx.lineWidth = 3; ctx.strokeStyle = '#c9ced2'; g.srr(ctx, Wn.x, Wn.y, Wn.w, Wn.h, 5); ctx.stroke();
    g.srr(ctx, Wn.x + Wn.w / 2 - 62, Wn.y - 9, 124, 22, 6); ctx.fillStyle = '#1d2630'; ctx.fill();
    g.text(ctx, '배달 픽업 창구', Wn.x + Wn.w / 2, Wn.y + 3, 14, '#9fd3ff', 'center', 800);
    for (let i = 0; i < 2; i++) { const r = S.riders[i]; if (r && !r.leave) riderBubble(ctx, r, Wn.riders[i], Wn.y, S); }
  };
  function rider(ctx, r, cx, floor, t) {
    const inK = Math.min(1, r.t / 0.35), outK = r.leave ? Math.min(1, r.leave / 0.6) : 0;
    const ease = 1 - Math.pow(1 - inK, 3);
    const x = cx + (r.slot ? 1 : -1) * (1 - ease) * 60 + outK * 260 + Math.sin(r.shake * 30) * r.shake * 8;
    const y = floor + (1 - ease) * 40 + Math.sin(t * 2 + r.slot) * 1.5;
    const jc = JACKET[r.look], hc = HELMET[r.look];
    ctx.fillStyle = jc; g.srr(ctx, x - 62, y - 72, 124, 90, 30); ctx.fill();                 // 몸
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x - 5, y - 70, 10, 80);
    ctx.fillStyle = '#e9b98f'; ell(ctx, x, y - 92, 30, 32); ctx.fill();                      // 얼굴
    ctx.fillStyle = hc; ctx.beginPath(); ctx.arc(x, y - 100, 38, Math.PI, 0); ctx.lineTo(x + 38, y - 88); ctx.lineTo(x - 38, y - 88); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(20,30,45,0.85)'; g.srr(ctx, x - 30, y - 102, 60, 17, 8); ctx.fill(); // 고글
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; g.srr(ctx, x - 24, y - 99, 16, 4, 2); ctx.fill();
    ctx.strokeStyle = '#6b3d24'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath();     // 입
    if (r.mood === 'happy') ctx.arc(x, y - 78, 9, 0.15 * Math.PI, 0.85 * Math.PI);
    else if (r.mood === 'angry') ctx.arc(x, y - 68, 9, 1.15 * Math.PI, 1.85 * Math.PI);
    else { ctx.moveTo(x - 7, y - 74); ctx.lineTo(x + 7, y - 74); }
    ctx.stroke();
    // 번호가 뜬 휴대폰
    ctx.fillStyle = '#e9b98f'; ell(ctx, x + 46, y - 34, 13, 12); ctx.fill();
    g.srr(ctx, x + 6, y - 60, 76, 44, 7); ctx.fillStyle = '#10151c'; ctx.fill();
    g.srr(ctx, x + 10, y - 56, 68, 36, 4); ctx.fillStyle = '#f7fbff'; ctx.fill();
    g.text(ctx, String(r.order.num), x + 44, y - 37, 30, '#111', 'center', 900);
  }
  function riderBubble(ctx, r, cx, top, S) {
    const o = r.order, frac = T.clamp((o.deadline - S.t) / o.patience, 0, 1);
    const ready = o.state === 'bag';
    const txt = ready ? o.num + '번 주세요!' : o.num + '번 기다려요';
    ctx.font = g.font(17, 800);
    const w = ctx.measureText(txt).width + 22, x = cx - 20 - w / 2, y = top + 8;
    g.srr(ctx, x, y, w, 28, 12); ctx.fillStyle = ready ? '#fff7c9' : '#ffffff'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = ready ? '#f0a500' : '#8b97a3'; ctx.stroke();
    g.text(ctx, txt, x + w / 2, y + 15, 17, '#1b2430', 'center', 800);
    g.srr(ctx, x + 4, y + 31, w - 8, 5, 2.5); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
    g.srr(ctx, x + 4, y + 31, (w - 8) * frac, 5, 2.5); ctx.fillStyle = frac > 0.5 ? '#6ddc7a' : frac > 0.25 ? '#ffc94a' : '#ff5a4d'; ctx.fill();
  }

  // ---------- 영수증 프린터 ----------
  D.printer = function (ctx, S, t) {
    const Pn = T.PRINTER, n = S.pending.length;
    g.srr(ctx, Pn.x, Pn.y, Pn.w, 62, 10); ctx.fillStyle = '#2b2f34'; ctx.fill();
    g.srr(ctx, Pn.x + 6, Pn.y + 6, Pn.w - 12, 20, 6); ctx.fillStyle = '#3c4249'; ctx.fill();
    g.text(ctx, '주문 프린터', Pn.x + 14, Pn.y + 17, 13, '#aeb7c0', 'left', 700);
    ctx.fillStyle = n && Math.sin(t * 12) > 0 ? '#ff4d3d' : '#51201c'; ell(ctx, Pn.x + Pn.w - 20, Pn.y + 16, 6, 6); ctx.fill();
    ctx.fillStyle = '#0c0d0f'; ctx.fillRect(Pn.x + 16, Pn.y + 50, Pn.w - 32, 7);
    if (!n) return;
    const o = S.pending[0], out = 1 - T.clamp(S.printT / 0.6, 0, 1);
    const len = 22 + out * 62, jig = S.printT > 0 ? Math.sin(t * 60) * 1.5 : 0;
    for (let i = Math.min(n, 3) - 1; i >= 0; i--) {
      ctx.fillStyle = i ? '#d9d5cb' : '#fffdf6';
      ctx.fillRect(Pn.x + 22 + i * 5, Pn.y + 54, Pn.w - 44, len + jig - i * 5);
    }
    const del = o.type === 'del', y0 = Pn.y + 54;
    ctx.save(); ctx.beginPath(); ctx.rect(Pn.x + 22, y0, Pn.w - 44, len); ctx.clip();
    g.text(ctx, del ? '배달' : '매장', Pn.x + 34, y0 + len - 62, 16, del ? '#1765c1' : '#1f8a4c', 'left', 900);
    g.text(ctx, String(o.num), Pn.x + Pn.w - 34, y0 + len - 62, 22, '#111', 'right', 900);
    ctx.fillStyle = '#bbb'; for (let i = 0; i < 3; i++) ctx.fillRect(Pn.x + 34, y0 + len - 44 + i * 11, 70 + (i % 2) * 24, 4);
    ctx.restore();
    const frac = T.clamp((o.deadline - S.t) / o.patience, 0, 1);
    ctx.fillStyle = frac > 0.5 ? '#6ddc7a' : frac > 0.25 ? '#ffc94a' : '#ff5a4d'; ctx.fillRect(Pn.x + 22, y0, (Pn.w - 44) * frac, 4);
    const by = y0 + len + 20 + Math.sin(t * 6) * 4;
    D.label(ctx, '뜯기 ' + (n > 1 ? '(' + n + '장)' : ''), Pn.x + Pn.w / 2, by, 'R', 15);
  };

  // ---------- 선반 위 재료·도구 ----------
  function tray(ctx, x, y, w, d, h, inner) {
    g.box(ctx, x - w / 2, y - d / 2, x + w / 2, y + d / 2, 1.2, 1.2 + h, '#dfe3e6', '#a2a8ae', '#8a9096');
    g.rect(ctx, W0, x - w / 2 + 0.7, y - d / 2 + 0.7, x + w / 2 - 0.7, y + d / 2 - 0.7, 1.2 + h); ctx.fillStyle = inner || '#565c63'; ctx.fill();
  }
  let RAW = null;
  D.shelf = function (ctx, S, t) {
    if (!RAW) RAW = { slice: T.mkItem('ham', 'slice'), thick: T.mkItem('ham', 'thick'), bacon: T.mkItem('ham', 'bacon'), plain: T.mkItem('bread', 'plain'), grain: T.mkItem('bread', 'grain') };
    const R = S.hands.R, SR = T.SRC, y = T.SHELF.yc;
    let s = SR.hashBox;
    g.box(ctx, s.x - 7, y - 6, s.x + 7, y + 6, 1.2, 6, '#3d2f22', '#b98a55', '#9c7243');
    for (let i = 0; i < 3; i++) D.hash(ctx, T.frameW(s.x - 1.5 + i * 1.5, y - 2 + i * 2, 4.2 + i * 0.5), 0, false, 0.78);
    s = SR.hamSlice; tray(ctx, s.x, y, 14, 13, 3);
    for (let i = 0; i < 3; i++) D.item(ctx, RAW.slice, T.frameW(s.x - 1.6 + i * 1.6, y + 1.2 - i * 1.2, 3 + i * 0.4), { k: 0.86 });
    s = SR.hamThick; tray(ctx, s.x, y, 14, 13, 3);
    for (let i = 0; i < 2; i++) D.item(ctx, RAW.thick, T.frameW(s.x - 1 + i * 2, y + 0.8 - i * 1.6, 3 + i * 1.2), { k: 0.86 });
    s = SR.bacon; tray(ctx, s.x, y, 14, 13, 3);
    for (let i = 0; i < 2; i++) D.item(ctx, RAW.bacon, T.frameW(s.x - 0.8 + i * 1.4, y + 1 - i * 2, 3 + i * 0.5), { k: 0.9 });
    s = SR.eggBottle;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; g.ell(ctx, W0, 3.6, 3.6, 1.3, s.x, y); ctx.fill();
    if (R.tool !== 'eggBottle') D.bottleW(ctx, s.x, y, 1.2, 8, 3.2, [255, 205, 60]);
    s = SR.cheese; tray(ctx, s.x, y, 13, 13, 2.4);
    for (let i = 0; i < 4; i++) { g.rr(ctx, T.frameW(s.x + (i % 2) * 0.5, y, 2.6 + i * 0.5), 9.2, 9.2, 0.6, 0); ctx.fillStyle = i % 2 ? '#ffc93c' : '#ffb81f'; ctx.fill(); }
    s = SR.margarine; tray(ctx, s.x, y, 13, 12, 3, '#f7e9a8');
    g.rr(ctx, T.frameW(s.x, y, 4), 9.5, 8.5, 1.5, 0); ctx.fillStyle = '#ffe36e'; ctx.fill();
    g.rr(ctx, T.frameW(s.x - 1, y + 1, 4.1), 5, 3.5, 1.5, 0); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
    if (R.tool !== 'margarine') {                      // 버터 칼
      const a = T.P(s.x + 1, y - 2, 4.6), b = T.P(s.x + 8, y - 8, 7);
      ctx.lineCap = 'round'; ctx.strokeStyle = '#d7dce0'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo((a.x + b.x) / 2, (a.y + b.y) / 2); ctx.stroke();
      ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (const k of ['plain', 'grain']) {
      s = k === 'plain' ? SR.breadPlain : SR.breadGrain;
      g.rr(ctx, T.frameW(s.x, y, 1.3), 14.5, 13.5, 2, 0); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill();
      for (let i = 0; i < 5; i++) D.item(ctx, RAW[k], T.frameW(s.x + (i % 2 ? 0.3 : -0.3), y, 1.3 + i * 1.45), { k: 0.98 });
    }
  };
  // 선반 이름표는 철판 뒤 테두리 위에 얹어 그린다 (철판에 가려지지 않게)
  D.shelfLabels = function (ctx) {
    const SR = T.SRC;
    for (const k of ['hashBox', 'hamSlice', 'hamThick', 'bacon', 'eggBottle', 'cheese', 'margarine', 'breadPlain', 'breadGrain']) {
      const p = T.P(SR[k].x, 91.6, 3.6); D.label(ctx, SR[k].label, p.x, p.y, SR[k].hand, 14);
    }
    const p = T.P(80, 91.6, 3.6); D.label(ctx, '배달 봉투 선반', p.x, p.y, 'R', 14);
  };

  // 서 있는 소스통·계란물통 (세계 좌표)
  const CAP = ['#c9c9c3', '#ffffff', '#e8e8e2'];
  D.bottleW = function (ctx, x, y, z0, h, r, rgb) {
    const lo = T.css(T.mix(rgb, [0, 0, 0], 0.32)), hi = T.css(T.mix(rgb, [255, 255, 255], 0.45)), mid = T.css(rgb);
    g.cyl(ctx, x, y, z0, z0 + h, r, r * 0.92, [lo, hi, mid], mid);
    g.cyl(ctx, x, y, z0 + h, z0 + h + 1.4, r * 0.92, r * 0.5, CAP, null);
    g.cyl(ctx, x, y, z0 + h + 1.4, z0 + h + 4, r * 0.36, r * 0.14, CAP, '#ffffff');
  };

  // ---------- 철판 ----------
  D.griddle = function (ctx, S, t) {
    const G = T.GR, Z = T.GZ;
    g.box(ctx, G.x0 - 2.6, G.y0 - 3.4, G.x1 + 2.6, G.y1 + 2.2, 0, Z + 0.5, '#cfd4d8', '#8f959b', '#7d8389');
    g.rect(ctx, W0, G.x0, G.y0, G.x1, G.y1, Z);
    const a = T.P(0, G.y0, Z), b = T.P(0, G.y1, Z);
    let gr = ctx.createLinearGradient(0, b.y, 0, a.y);
    gr.addColorStop(0, '#1d1a18'); gr.addColorStop(1, '#34302c');
    ctx.fillStyle = gr; ctx.fill();
    ctx.save(); ctx.clip();
    // 기름 번들거림
    for (const z of [[-41, 64, 15, '120,82,40'], [-17, 64, 17, '128,100,44'], [24, 64, 34, '120,90,46']]) {
      const c = T.P(z[0], z[1], Z), rr = z[2] * c.s;
      gr = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, rr);
      gr.addColorStop(0, 'rgba(' + z[3] + ',0.34)'); gr.addColorStop(1, 'rgba(' + z[3] + ',0)');
      ctx.fillStyle = gr; ctx.fillRect(c.x - rr, c.y - rr * 0.7, rr * 2, rr * 1.4);
    }
    const hl = T.P(8, 82, Z); gr = ctx.createRadialGradient(hl.x, hl.y, 0, hl.x, hl.y, 520);
    gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 1600, 900);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.lineWidth = 2; ctx.setLineDash([10, 9]);
    for (const x of G.zx) { g.line(ctx, W0, [[x, G.y0 + 1], [x, G.y1 - 1]], Z); ctx.stroke(); }
    ctx.setLineDash([]);
    // 기름받이 + 구역 이름
    g.rect(ctx, W0, G.x0, G.y0 - 2.6, G.x1, G.y0 - 0.9, Z + 0.5); ctx.fillStyle = '#23201d'; ctx.fill();
    const names = [[-45, '햄 · 베이컨'], [-12, '계란 틀'], [45, '식빵']];
    for (const n of names) { const p = T.P(n[0], G.y0 - 3.4, 1.9); g.text(ctx, n[1], p.x, p.y, 15, 'rgba(40,46,52,0.85)', 'center', 800); }
    // 빈자리 표시와 마가린 자국
    for (let i = 0; i < T.SLOTS.bread.length; i++) {
      const s = T.SLOTS.bread[i], sl = S.slots.bread[i], fr = T.frameW(s[0], s[1], Z);
      if (sl.butter) {
        g.rr(ctx, fr, 11.6, 11.6, 3.2, 0.05); ctx.fillStyle = 'rgba(255,226,110,0.34)'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,236,140,0.62)'; ctx.lineWidth = 6; ctx.lineCap = 'round';      // 칼로 쓱쓱 바른 자국
        for (let k = -1; k <= 1; k++) { g.line(ctx, fr, [[-3.8, k * 3.1 - 0.7], [3.8, k * 3.1 + 0.7]], 0.06); ctx.stroke(); }
        g.ell(ctx, fr, 1.6, 0.9, 0.07, -2.2, 2.6); ctx.fillStyle = 'rgba(255,255,255,' + (0.45 + Math.sin(t * 9 + i) * 0.25) + ')'; ctx.fill();
      } else if (!sl.item) { g.rr(ctx, fr, 12, 12, 2, 0.05); ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
    for (let i = 0; i < T.SLOTS.ham.length; i++) if (!S.slots.ham[i].item) {
      const s = T.SLOTS.ham[i]; g.ell(ctx, T.frameW(s[0], s[1], Z), 4.6, 4.6, 0.05); ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1.5; ctx.stroke();
    }
  };
  // 네모난 계란 틀 (뒤쪽 벽 → 계란 → 앞쪽 테두리 순으로 그리도록 둘로 나눔)
  D.mold = function (ctx, x, y, front) {
    const Z = T.GZ, o = 5.8, i = 5.2, h = 1.9;
    if (!front) {
      g.rect(ctx, W0, x - o, y - o, x + o, y + o, Z); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
      ctx.fillStyle = '#7f858b'; g.quadZ(ctx, x - i, y + i, x + i, y + i, Z, Z + h);
      ctx.fillStyle = '#6d7379'; g.quadZ(ctx, x < 0 ? x - i : x + i, y - i, x < 0 ? x - i : x + i, y + i, Z, Z + h);
      return;
    }
    ctx.fillStyle = '#aab0b6'; g.quadZ(ctx, x - o, y - o, x + o, y - o, Z, Z + h);
    ctx.beginPath();
    const P = (a, b) => T.P(x + a, y + b, Z + h);
    let p = P(-o, -o); ctx.moveTo(p.x, p.y); p = P(o, -o); ctx.lineTo(p.x, p.y); p = P(o, o); ctx.lineTo(p.x, p.y); p = P(-o, o); ctx.lineTo(p.x, p.y); ctx.closePath();
    p = P(-i, -i); ctx.moveTo(p.x, p.y); p = P(-i, i); ctx.lineTo(p.x, p.y); p = P(i, i); ctx.lineTo(p.x, p.y); p = P(i, -i); ctx.lineTo(p.x, p.y); ctx.closePath();
    ctx.fillStyle = '#e3e7ea'; ctx.fill('evenodd');
  };

  // ---------- 튀김기 ----------
  D.fryer = function (ctx, S, t) {
    g.box(ctx, -77, 43.6, -55.4, 84.4, 0, 5, '#cdd2d6', '#8f959b', '#7d8389');
    for (let i = 0; i < 2; i++) {
      const x = T.FRY[i][0], y = T.FRY[i][1], f = S.fry[i], up = f && f.state === 'up';
      g.rect(ctx, W0, x - 8.4, y - 8.4, x + 8.4, y + 8.4, 5); ctx.fillStyle = '#3b2f1a'; ctx.fill();
      g.rect(ctx, W0, x - 7.7, y - 7.7, x + 7.7, y + 7.7, 4.1);
      const c = T.P(x, y, 4.1), gr = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, 80);
      gr.addColorStop(0, '#e3a933'); gr.addColorStop(1, '#a56c12'); ctx.fillStyle = gr; ctx.fill();
      if (f && f.state === 'fry' && !f.burnt) {
        ctx.fillStyle = 'rgba(255,238,170,0.75)';
        for (let k = 0; k < 14; k++) {
          const ph = (t * (1.3 + (k % 5) * 0.3) + k * 0.37) % 1, bx = Math.sin(k * 12.9) * 6.4, by = Math.cos(k * 7.7) * 5.6;
          const p = T.P(x + bx, y + by, 4.2); ell(ctx, p.x, p.y, (1 + ph * 3.2), (1 + ph * 3.2) * 0.6); ctx.globalAlpha = 1 - ph; ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      const bz = up ? 9 : 4.3;
      // 바스켓 철망
      ctx.strokeStyle = up ? 'rgba(235,238,240,0.95)' : 'rgba(235,238,240,0.55)'; ctx.lineWidth = 1.6;
      for (let k = -3; k <= 3; k++) { g.line(ctx, W0, [[x + k * 2.2, y - 6.8], [x + k * 2.2, y + 6.8]], bz); ctx.stroke(); g.line(ctx, W0, [[x - 6.8, y + k * 2.2], [x + 6.8, y + k * 2.2]], bz); ctx.stroke(); }
      ctx.lineWidth = 3.5; ctx.strokeStyle = '#eef1f3'; g.rect(ctx, W0, x - 6.9, y - 6.9, x + 6.9, y + 6.9, bz); ctx.stroke();
      if (f) D.hash(ctx, T.frameW(x, y, bz + 0.3), f.d, f.burnt, 1);
      const h0 = T.P(x + 6.9, y - 6.9, bz), h1 = T.P(x + 12.5, y - 11.5, bz + 4);
      ctx.strokeStyle = '#eef1f3'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(h0.x, h0.y); ctx.lineTo(h1.x, h1.y); ctx.stroke();
      ctx.strokeStyle = '#1e1e1e'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo((h0.x + h1.x) / 2, (h0.y + h1.y) / 2); ctx.lineTo(h1.x, h1.y); ctx.stroke();
    }
    const p = T.P(-66, 42.6, 3); D.label(ctx, '튀김기', p.x, p.y, null, 14);
  };

  // ---------- 스프 솥, 컵 ----------
  D.pot = function (ctx, S, t) {
    const Pt = T.POT, so = S.soup, burnt = so.burnt > 0;
    const X = Pt.x, Y = Pt.y, ZS = 11.4, rs = Pt.r * 0.93;
    ctx.fillStyle = 'rgba(0,0,0,0.26)'; g.ell(ctx, W0, Pt.r * 1.15, Pt.r * 1.15, 0.05, X + 1.5, Y - 1.5); ctx.fill();
    g.cyl(ctx, X, Y, 0, 12.4, Pt.r, Pt.r + 0.4, ['#6b7177', '#e4e8eb', '#a3a9af'], '#eef1f3');
    const col = burnt ? [70, 44, 26] : T.mix([247, 216, 122], [186, 126, 52], so.stick * so.stick);
    g.ell(ctx, W0, rs, rs, 12.4, X, Y); ctx.fillStyle = '#7d8389'; ctx.fill();          // 안쪽 벽
    g.ell(ctx, W0, rs, rs, ZS, X, Y); ctx.fillStyle = T.css(col); ctx.fill();
    ctx.save(); g.ell(ctx, W0, rs, rs, 12.4, X, Y); ctx.clip();
    ctx.strokeStyle = burnt ? 'rgba(20,10,5,0.5)' : 'rgba(255,246,200,0.8)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {                                                        // 젓는 결
      const rr = rs * (0.3 + k * 0.22), pts = [];
      for (let j = 0; j <= 8; j++) { const a = so.ang + k * 2.1 + j * 0.19; pts.push([X + Math.cos(a) * rr, Y + Math.sin(a) * rr]); }
      g.line(ctx, W0, pts, ZS); ctx.stroke();
    }
    if (!burnt) for (let k = 0; k < 5; k++) {
      const ph = (t * 0.8 + k * 0.23) % 1, p = T.P(X + Math.sin(k * 5.1) * rs * 0.6, Y + Math.cos(k * 3.3) * rs * 0.6, ZS);
      ctx.fillStyle = 'rgba(255,250,220,' + (0.7 * (1 - ph)) + ')'; ell(ctx, p.x, p.y, 2 + ph * 5, (2 + ph * 5) * 0.62); ctx.fill();
    }
    ctx.restore();
    // 국자
    const la = so.ang * 0.8, l0 = T.P(X + Math.cos(la) * 3, Y + Math.sin(la) * 3, ZS), l1 = T.P(X + 7, Y - 4, 27);
    const lm = { x: l0.x + (l1.x - l0.x) * 0.62, y: l0.y + (l1.y - l0.y) * 0.62 };
    ctx.strokeStyle = '#d8dde1'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(l0.x, l0.y); ctx.lineTo(l1.x, l1.y); ctx.stroke();
    ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(lm.x, lm.y); ctx.lineTo(l1.x, l1.y); ctx.stroke();
    // 눌어붙는 정도
    const gp = T.P(X, Y - Pt.r - 1, 0.5), bw = 130, bx = gp.x - bw / 2, by = gp.y + 26, danger = so.stick > 0.7 && !burnt;
    D.label(ctx, '옥수수 스프 · 누른 채 젓기', gp.x, gp.y + 8, 'R', 14);
    g.srr(ctx, bx, by, bw, 13, 6.5); ctx.fillStyle = 'rgba(0,0,0,0.62)'; ctx.fill();
    if (!burnt) { g.srr(ctx, bx + 2, by + 2, Math.max(9, (bw - 4) * so.stick), 9, 4.5); ctx.fillStyle = so.stick < 0.5 ? '#6ddc7a' : so.stick < 0.75 ? '#ffc94a' : '#ff5a4d'; ctx.fill(); }
    const tp = T.P(X, Y, 14);
    if (burnt) g.text(ctx, '솥 닦는 중 ' + Math.ceil(so.burnt) + '초', tp.x, tp.y, 19, '#ffb4a6', 'center', 900, '#000');
    else if (danger && Math.sin(t * 10) > -0.3) g.text(ctx, '저어요!', tp.x, tp.y - 6, 24, '#ffdd55', 'center', 900, '#000');
    // 컵 더미
    const cs = T.SRC.cups, CUP = ['#d8cbb0', '#fffaf0', '#efe5cf'];
    for (let k = 0; k < 3; k++) g.cyl(ctx, cs.x, cs.y, k * 1.5, k * 1.5 + 7, 3.1, 4, CUP, k === 2 ? '#fffdf6' : null);
    g.ell(ctx, W0, 3.4, 3.4, 10, cs.x, cs.y); ctx.fillStyle = '#d9cdb3'; ctx.fill();
    const cl = T.P(cs.x, cs.y - 5.6, 0.5); D.label(ctx, cs.label, cl.x, cl.y, 'R', 14);
  };

  // ---------- 포장대: 포장지, 소스, 휴지통 ----------
  D.board = function (ctx, S, t) {
    g.box(ctx, -37.5, 18.2, 37.5, 37, 0, 1, '#f1ede4', '#c9c2b3', '#c9c2b3');
    for (let i = 0; i < 3; i++) {
      const x = T.BOARD[i][0], y = T.BOARD[i][1], fr = T.frameW(x, y, 1.1);
      g.rr(ctx, fr, T.PAPER[0], T.PAPER[1], 0.6, 0.02); ctx.fillStyle = '#fff8e8'; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.strokeStyle = 'rgba(240,138,36,0.30)'; ctx.lineWidth = 2;
      for (let k = -9; k <= 9; k += 3) { g.line(ctx, fr, [[k, -9], [k, 9]], 0.02); ctx.stroke(); g.line(ctx, fr, [[-10, k], [10, k]], 0.02); ctx.stroke(); }
      ctx.restore();
      if (!S.board[i]) { const p = T.P(x, y, 1.2); g.text(ctx, '포장지', p.x, p.y, 17, 'rgba(160,110,50,0.5)', 'center', 800); }
    }
    const R = S.hands.R;
    for (const k of ['sauceSweet', 'sauceSpicy']) {
      const s = T.SRC[k], rgb = k === 'sauceSweet' ? [240, 178, 44] : [214, 54, 38];
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; g.ell(ctx, W0, 4, 4, 0.1, s.x, s.y); ctx.fill();
      if (R.tool !== k) D.bottleW(ctx, s.x, s.y, 0, 8, 3.5, rgb);
      const p = T.P(s.x, s.y - 5.4, 0.5); D.label(ctx, s.label, p.x, p.y, 'R', 14);
    }
    const Tr = T.TRASH;
    g.cyl(ctx, Tr.x, Tr.y, 0, 8, Tr.r * 0.86, Tr.r, ['#2c3034', '#646b72', '#3c4146'], '#565c62');
    g.ell(ctx, W0, Tr.r * 0.84, Tr.r * 0.84, 8, Tr.x, Tr.y); ctx.fillStyle = '#17191b'; ctx.fill();
    const p = T.P(Tr.x, Tr.y - Tr.r - 1.2, 0.5); D.label(ctx, '휴지통', p.x, p.y, null, 14);
  };
})();
