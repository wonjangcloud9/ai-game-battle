/* 장면 그리기 3: 두 손(왼손 비닐장갑·오른손 맨손), 손에 든 것, 효과, 전체 그리기 순서 */
(function () {
  'use strict';
  const T = window.T, g = T.g, D = T.draw;
  const SKIN = '#e9b78e', SKIN_D = '#c58e66', LINE = 'rgba(110,62,34,0.55)';

  function capsule(ctx, x0, y0, x1, y1, w) {
    ctx.lineCap = 'round'; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  // 오른손 등 기준 좌표: 검지 끝이 (0,0), 손바닥은 아래(+y). 왼손은 좌우를 뒤집어 그린다.
  const FINGERS = [[0, 0, 2, 84, 23], [24, -11, 24, 82, 24], [47, 1, 45, 84, 22], [68, 26, 63, 90, 19]];
  function handShape(ctx, curl, pad, fill, stroke, sw) {
    const draw = function (col, extra) {
      ctx.strokeStyle = col;
      for (const f of FINGERS) {
        const tx = T.lerp(f[0], f[2], curl * 0.46), ty = T.lerp(f[1], f[3], curl * 0.46);
        capsule(ctx, tx, ty, f[2], f[3], f[4] + pad + extra);
      }
      capsule(ctx, T.lerp(-42, -20, curl), T.lerp(74, 84, curl), -6, 140, 26 + pad + extra);    // 엄지
      ctx.fillStyle = col; g.srr(ctx, -15 - pad / 2 - extra / 2, 70 - extra / 2, 92 + pad + extra, 104 + extra, 32); ctx.fill();
    };
    draw(stroke, sw * 2); draw(fill, 0);
  }

  function drawArm(ctx, S, side, t) {
    const h = S.hands[side], L = side === 'L';
    const rc = h.recoil, fx = h.x + (L ? -1 : 1) * rc * 34, fy = h.y + rc * 50;
    const sc = T.lerp(0.8, 1.16, T.clamp(fy / 900, 0, 1));
    const ax = L ? 250 : 1350, ay = 1180;
    const rot = Math.atan2(fy - ay, fx - ax) + Math.PI / 2;
    const hd = h.hold, tool = !L ? (hd ? null : (h.toolShow || h.tool)) : null;
    const off = tool ? (tool === 'spatula' || tool === 'tongs' ? 96 : tool === 'margarine' ? 86 : 112) : 0;
    const offX = tool ? -31 : 0;                 // 도구를 쥐면 손바닥 가운데가 도구 축에 오게
    const curl = hd || tool ? 0.5 : h.down ? 0.22 : 0.1 + Math.sin(t * 1.7 + (L ? 0 : 2)) * 0.03;
    const mx = L ? -1 : 1;

    // 손에 든 음식·포장은 손보다 먼저 (손가락이 위에서 잡는다)
    if (hd) heldThing(ctx, S, side, hd, fx, fy, sc, t);

    ctx.save();
    ctx.translate(fx, fy); ctx.rotate(rot); ctx.scale(sc * mx, sc);
    if (tool) drawTool(ctx, tool, h, t);
    ctx.translate(offX, off);
    // 팔뚝과 소매
    ctx.fillStyle = SKIN_D; ctx.beginPath(); ctx.moveTo(-10, 150); ctx.lineTo(72, 150); ctx.lineTo(96, 900); ctx.lineTo(-34, 900); ctx.closePath(); ctx.fill();
    ctx.fillStyle = SKIN; ctx.beginPath(); ctx.moveTo(-6, 150); ctx.lineTo(68, 150); ctx.lineTo(88, 900); ctx.lineTo(-26, 900); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1c1b1f'; ctx.beginPath(); ctx.moveTo(-24, 330); ctx.lineTo(84, 330); ctx.lineTo(108, 900); ctx.lineTo(-46, 900); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2c2b31'; g.srr(ctx, -27, 318, 114, 26, 10); ctx.fill();
    handShape(ctx, curl, 0, SKIN, LINE, 1.6);
    ctx.strokeStyle = 'rgba(140,84,50,0.35)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';        // 손등 주름
    for (const f of FINGERS) { ctx.beginPath(); ctx.arc(f[2], f[3] + 4, 8, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
    if (L) {
      // 비닐장갑: 헐렁하고 반투명, 구김과 번들거림
      handShape(ctx, curl, 9, '#e6eff9', 'rgba(104,136,174,0.95)', 1.5);
      ctx.globalAlpha = 0.36; handShape(ctx, curl, -9, SKIN, SKIN, 0); ctx.globalAlpha = 1;      // 비쳐 보이는 살색
      ctx.fillStyle = 'rgba(230,239,249,0.74)'; ctx.strokeStyle = 'rgba(104,136,174,0.95)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-22, 162); ctx.lineTo(84, 162); ctx.lineTo(96, 268);
      for (let i = 0; i <= 6; i++) ctx.lineTo(96 - i * 21, 268 + (i % 2 ? 9 : -3));
      ctx.closePath(); ctx.fill(); ctx.stroke();
      const wr = [[-4, 96, 20, 108], [30, 122, 62, 112], [8, 150, 44, 160], [-6, 190, 30, 204], [40, 218, 74, 208], [-4, 44, 6, 62], [20, 36, 30, 56], [42, 40, 50, 60]];
      ctx.strokeStyle = 'rgba(104,136,174,0.65)'; ctx.lineWidth = 2;                              // 구김 그림자
      for (const w of wr) { ctx.beginPath(); ctx.moveTo(w[0], w[1] + 3); ctx.quadraticCurveTo((w[0] + w[2]) / 2, w[1] - 4, w[2], w[3] + 3); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 2.4;                            // 구김 빛
      for (const w of wr) { ctx.beginPath(); ctx.moveTo(w[0], w[1]); ctx.quadraticCurveTo((w[0] + w[2]) / 2, w[1] - 7, w[2], w[3]); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; g.srr(ctx, 34, 88, 8, 40, 4); ctx.fill(); g.srr(ctx, 52, 98, 5, 24, 2.5); ctx.fill();
    } else if (curl < 0.4) {
      ctx.fillStyle = 'rgba(255,236,224,0.8)';                                                     // 손톱
      for (const f of FINGERS) { const tx = T.lerp(f[0], f[2], curl * 0.46), ty = T.lerp(f[1], f[3], curl * 0.46); g.srr(ctx, tx - f[4] * 0.3, ty - f[4] * 0.2, f[4] * 0.6, f[4] * 0.62, 5); ctx.fill(); }
    }
    ctx.restore();
    // 손 이름표 (항상 똑바로)
    const lx = (31 + offX) * mx, ly = 250 + off, c = Math.cos(rot), s = Math.sin(rot);
    const tx = fx + (lx * c - ly * s) * sc, ty = fy + (lx * s + ly * c) * sc;
    if (ty < 890) D.label(ctx, L ? '왼손 · 음식' : '오른손 · 도구', tx, ty, side, 13);
  }

  // 오른손 도구: 끝(작업 지점)이 (0,0)
  function drawTool(ctx, tool, h, t) {
    ctx.lineCap = 'round';
    if (tool === 'spatula') {
      ctx.strokeStyle = '#2a2420'; ctx.lineWidth = 15; ctx.beginPath(); ctx.moveTo(0, 150); ctx.lineTo(0, 250); ctx.stroke();
      ctx.strokeStyle = '#b8bec4'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(0, 40); ctx.lineTo(0, 160); ctx.stroke();
      const gr = ctx.createLinearGradient(-38, 0, 38, 0); gr.addColorStop(0, '#9da3a9'); gr.addColorStop(0.5, '#f1f4f6'); gr.addColorStop(1, '#a4aab0');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(-38, -36); ctx.lineTo(38, -36); ctx.lineTo(30, 46); ctx.lineTo(-30, 46); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(60,66,72,0.6)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(60,66,72,0.35)'; ctx.lineWidth = 3;
      for (const sx of [-14, 0, 14]) { ctx.beginPath(); ctx.moveTo(sx, -18); ctx.lineTo(sx, 26); ctx.stroke(); }
    } else if (tool === 'tongs') {
      for (const s of [-1, 1]) {
        ctx.strokeStyle = '#c9cfd4'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(s * 15, -8); ctx.quadraticCurveTo(s * 36, 90, 0, 210); ctx.stroke();
        ctx.strokeStyle = '#eef1f3'; ctx.lineWidth = 15; ctx.beginPath(); ctx.moveTo(s * 15, -8); ctx.lineTo(s * 18, 10); ctx.stroke();
      }
    } else if (tool === 'margarine') {
      ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(0, 130); ctx.lineTo(0, 240); ctx.stroke();
      ctx.fillStyle = '#dfe4e8'; ctx.beginPath(); ctx.moveTo(-16, -14); ctx.quadraticCurveTo(10, -26, 14, 8); ctx.lineTo(11, 136); ctx.lineTo(-11, 136); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(60,66,72,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#ffe36e'; D.ell(ctx, -2, 4, 17, 14); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; D.ell(ctx, -6, 0, 6, 4); ctx.fill();
    } else {                                    // 짜는 통: 계란물 / 소스
      const rgb = tool === 'eggBottle' ? [255, 205, 60] : tool === 'sauceSweet' ? [240, 178, 44] : [214, 54, 38];
      const lo = T.css(T.mix(rgb, [0, 0, 0], 0.28)), hi = T.css(T.mix(rgb, [255, 255, 255], 0.4));
      const sq = h.squirt > 0 ? 0.86 : 1;
      const gr = ctx.createLinearGradient(-32, 0, 32, 0); gr.addColorStop(0, lo); gr.addColorStop(0.35, hi); gr.addColorStop(1, lo);
      ctx.fillStyle = gr; g.srr(ctx, -32 * sq, 46, 64 * sq, 190, 18); ctx.fill();
      ctx.fillStyle = '#fbfbf8'; ctx.beginPath(); ctx.moveTo(-24, 54); ctx.lineTo(24, 54); ctx.lineTo(9, 26); ctx.lineTo(-9, 26); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-9, 28); ctx.lineTo(9, 28); ctx.lineTo(3.5, -2); ctx.lineTo(-3.5, -2); ctx.closePath(); ctx.fill();
      if (h.squirt > 0) {                         // 쭉 짜는 줄기
        ctx.strokeStyle = T.css(rgb); ctx.lineWidth = 8;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(Math.sin(t * 40) * 6, -14, -4, -26); ctx.stroke();
      }
    }
  }

  const SAMPLE = {};
  function heldThing(ctx, S, side, hd, x, y, sc, t) {
    const k = 10.6 * sc;
    if (hd.k === 'raw') {
      const def = T.RAWITEM[hd.what], n = Math.min(hd.n, 3);
      for (let i = n - 1; i >= 0; i--) {
        const fr = T.frameS(x - 6 + i * 9, y - 14 - i * 8, k);
        if (def) { const it = SAMPLE[hd.what] || (SAMPLE[hd.what] = T.mkItem(def[0], def[1])); D.item(ctx, it, fr); }
        else if (hd.what === 'cheese') D.cheese(ctx, fr); else D.hash(ctx, fr, 0, false, 1);
      }
      if (hd.n > 1) D.badge(ctx, x - 58 * sc, y - 60 * sc, '×' + hd.n, '#1b1b1b', 18);
    } else if (hd.k === 'item') {
      D.item(ctx, hd.item, T.frameS(x - 6, y - 14, k));
    } else if (hd.k === 'stack' || hd.k === 'toast') {
      const fr = T.frameS(x - (side === 'L' ? 6 : -30), y - 10, k);
      D.stack(ctx, hd.stack, fr);
      chipsPill(ctx, D.stackChips(hd.stack), x - (side === 'L' ? 6 : -30), y - 96 * sc - 22);
    } else if (hd.k === 'side') {
      const cx = x + 30, cy = y - 8;
      if (hd.side === 'hash') {
        D.hash(ctx, T.frameS(cx, cy - 26 * sc, k), hd.over ? 2.3 : 1.2, false, 1);
        ctx.fillStyle = '#fff6e2'; ctx.beginPath(); ctx.moveTo(cx - 52 * sc, cy - 22 * sc); ctx.lineTo(cx + 52 * sc, cy - 22 * sc); ctx.lineTo(cx + 44 * sc, cy + 34 * sc); ctx.lineTo(cx - 44 * sc, cy + 34 * sc); ctx.closePath(); ctx.fill();
        ctx.fillStyle = D.ORANGE; ctx.fillRect(cx - 47 * sc, cy - 4 * sc, 94 * sc, 9 * sc);
      } else {
        ctx.fillStyle = '#f4ead6'; ctx.beginPath(); ctx.moveTo(cx - 40 * sc, cy - 40 * sc); ctx.lineTo(cx + 40 * sc, cy - 40 * sc); ctx.lineTo(cx + 30 * sc, cy + 34 * sc); ctx.lineTo(cx - 30 * sc, cy + 34 * sc); ctx.closePath(); ctx.fill();
        ctx.fillStyle = D.ORANGE; ctx.fillRect(cx - 36 * sc, cy - 12 * sc, 72 * sc, 12 * sc);
        ctx.fillStyle = '#fffdf6'; D.ell(ctx, cx, cy - 42 * sc, 43 * sc, 15 * sc); ctx.fill();
        ctx.fillStyle = '#f3d27a'; D.ell(ctx, cx, cy - 42 * sc, 34 * sc, 10 * sc); ctx.fill();
      }
    } else if (hd.k === 'bag') D.bagS(ctx, x + 34, y + 30, hd.order.num);
  }
  function chipsPill(ctx, list, x, y) {
    if (!list.length) return;
    const w = list.length * 20 - 3 + 14;
    g.srr(ctx, x - w / 2, y - 4, w, 25, 9); ctx.fillStyle = 'rgba(20,16,12,0.78)'; ctx.fill();
    D.chipRow(ctx, list, x, y, 17, true);
  }

  // ---------- 효과 ----------
  function drawFx(ctx, S) {
    for (const f of S.fx) {
      const k = f.t / f.life;
      if (f.type === 'steam') { ctx.fillStyle = 'rgba(255,255,255,' + (0.17 * (1 - k)) + ')'; D.ell(ctx, f.x, f.y, f.r * (1 + k * 1.7), f.r * (1 + k * 1.7)); ctx.fill(); }
      else if (f.type === 'smoke') { ctx.fillStyle = 'rgba(44,40,38,' + (0.36 * (1 - k)) + ')'; D.ell(ctx, f.x, f.y, f.r * (1 + k * 2.2), f.r * (1 + k * 2.2)); ctx.fill(); }
      else if (f.type === 'oil') { ctx.fillStyle = 'rgba(255,238,176,' + (1 - k) + ')'; D.ell(ctx, f.x, f.y, f.r, f.r); ctx.fill(); }
      else { ctx.globalAlpha = 1 - k; ctx.fillStyle = f.c; ctx.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2); ctx.globalAlpha = 1; }
    }
  }
  function drawFloaters(ctx, S) {
    for (const f of S.floaters) {
      const k = f.t / f.life, pop = 1 + 0.45 * Math.max(0, 1 - f.t / 0.14);
      const x = T.clamp(f.x, 190, 1410), y = Math.max(70, f.y - 46 * (1 - Math.pow(1 - k, 2)));
      ctx.globalAlpha = k < 0.78 ? 1 : (1 - k) / 0.22;
      g.text(ctx, f.text, x, y, f.size * pop, f.color, 'center', 900, '#1a120c');
      if (f.sub) g.text(ctx, f.sub, x, y + f.size * 0.86 + 4, Math.max(16, f.size * 0.5), '#ffffff', 'center', 800, '#1a120c');
      ctx.globalAlpha = 1;
    }
  }
  function pill(ctx, text, y, color, size) {
    ctx.font = g.font(size, 800);
    const w = ctx.measureText(text).width + 34;
    g.srr(ctx, 800 - w / 2, y - size * 0.85, w, size * 1.7, size * 0.85); ctx.fillStyle = 'rgba(14,10,8,0.80)'; ctx.fill();
    g.text(ctx, text, 800, y + 1, size, color, 'center', 800);
  }

  // ---------- 한 프레임 전체 ----------
  T.render = function (ctx, t) {
    const S = T.S, v = T.view;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#14110f'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    if (!S) return;
    const k = v.scale * v.dpr;
    ctx.setTransform(k, 0, 0, k, v.ox * v.dpr, v.oy * v.dpr);
    const live = S.mode === 'play';
    T.sway.x = Math.sin(t * 0.8) * 2.4 + (Math.random() - 0.5) * S.shake * 14;
    T.sway.y = Math.sin(t * 1.15 + 1) * 1.8 + (Math.random() - 0.5) * S.shake * 10;
    T.buildTargets();

    D.backdrop(ctx);
    D.windowAndRiders(ctx, S, t);
    D.printer(ctx, S, t);
    D.shelf(ctx, S, t);
    D.bags(ctx, S);
    D.griddle(ctx, S, t);
    D.shelfLabels(ctx);
    D.fryer(ctx, S, t);
    D.pot(ctx, S, t);
    // 철판 위 음식: 먼 줄 먼저
    for (const row of [76, 53]) for (const z of ['ham', 'egg', 'bread']) T.SLOTS[z].forEach(function (s, i) {
      if (s[1] !== row) return;
      const it = S.slots[z][i].item;
      if (z === 'egg') D.mold(ctx, s[0], s[1], false);
      if (it) D.item(ctx, it, T.frameW(s[0], s[1], T.GZ + 0.05));
      if (z === 'egg') D.mold(ctx, s[0], s[1], true);
    });
    D.board(ctx, S, t);
    for (let i = 0; i < 3; i++) {
      const st = S.board[i]; if (!st || st.held) continue;
      const x = T.BOARD[i][0], y = T.BOARD[i][1];
      D.stack(ctx, st, T.frameW(x, y, 1.15));
      const p = T.P(x, y + 7.5, 1.2 + D.stackH(st));
      chipsPill(ctx, D.stackChips(st), p.x, p.y - 34);
      if (st.closed) D.badge(ctx, p.x, p.y - 52 + Math.sin(t * 8 + i) * 2.5, st.wrapped ? '영수증으로' : '포장하기', D.ORANGE, 14);
    }
    // 익힘 고리
    for (const z of ['ham', 'egg', 'bread']) T.SLOTS[z].forEach(function (s, i) {
      const it = S.slots[z][i].item; if (!it || it.flipT > 0) return;
      const st = T.itemState(it);
      if (z === 'egg' && it.flips === 0 && it.d[0] < 0.08) return;
      const p = T.P(s[0], s[1], T.GZ + 1.5), w = z === 'bread' ? 12.2 : z === 'egg' ? 10.2 : 9.4;
      D.gauge(ctx, p.x, p.y, w * 0.5 * p.s * 0.8, st, it.d[it.down], t, i * 1.3);
    });
    for (let i = 0; i < 2; i++) {
      const f = S.fry[i]; if (!f) continue;
      const p = T.P(T.FRY[i][0], T.FRY[i][1], f.state === 'up' ? 10 : 6);
      if (f.burnt) D.badge(ctx, p.x, p.y - 20, '탐 · 버리기', '#3a3a3a', 13);
      else if (f.state === 'up') D.badge(ctx, p.x, p.y - 34 + Math.sin(t * 8) * 2.5, '봉투에 담기', D.ORANGE, 14);
      else {
        const st = f.d >= 2 ? 'danger-done' : f.d >= 1 ? 'done' : 'cook';
        D.gauge(ctx, p.x, p.y, 52, st, f.d, t, i);
        if (st !== 'cook') D.badge(ctx, p.x, p.y - 48 + Math.sin(t * 8) * 2.5, '건지기', f.d >= 2 ? '#e23a2a' : D.ORANGE, 14);
      }
    }
    D.tickets(ctx, S, t);
    drawFx(ctx, S);
    if (live) {
      const order = S.hands.last === 'L' ? ['R', 'L'] : ['L', 'R'];
      for (const side of order) drawArm(ctx, S, side, t);
    }
    drawFloaters(ctx, S);
    if (live && !S.over) {
      // 터치 기기: 손 버튼이 아래에 있으니 안내를 그 위로 올리고, '클릭' 대신 손 이름으로 말한다
      const tm = T.touchMode, py = tm ? 796 : 866;
      const coach = tm ? T.coach().replace(/오른쪽 클릭으로/g, '오른손으로').replace(/왼쪽 클릭으로/g, '왼손으로') : T.coach();
      if (coach) pill(ctx, coach, py, '#ffe27a', 23);
      if (S.msg) { ctx.globalAlpha = Math.min(1, (2.4 - S.msg.t) / 0.4); pill(ctx, S.msg.text, coach ? py - 48 : py, '#ffffff', 20); ctx.globalAlpha = 1; }
      // 커서: 왼쪽 반은 왼손(파랑), 오른쪽 반은 오른손(주황)
      // 가리킨 것에 맞는 손 쪽이 굵고 밝아진다
      const c = S.hands.cur, want = T.handFor(T.hitAt(c.x, c.y));
      ctx.lineCap = 'butt';
      ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(c.x, c.y, 14, 0, 7); ctx.stroke();
      ctx.globalAlpha = want === 'R' ? 0.3 : 1; ctx.lineWidth = want === 'L' ? 7 : 3.5;
      ctx.strokeStyle = '#4da3ff'; ctx.beginPath(); ctx.arc(c.x, c.y, 14, Math.PI * 0.55, Math.PI * 1.45); ctx.stroke();
      ctx.globalAlpha = want === 'L' ? 0.3 : 1; ctx.lineWidth = want === 'R' ? 7 : 3.5;
      ctx.strokeStyle = '#ff9d3c'; ctx.beginPath(); ctx.arc(c.x, c.y, 14, -Math.PI * 0.45, Math.PI * 0.45); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff'; D.ell(ctx, c.x, c.y, 2.5, 2.5); ctx.fill();
    }
    // 화면 효과: 위생 감점 번쩍임, 카메라 가장자리 어둡게
    if (S.flash > 0) {
      const gr = ctx.createRadialGradient(800, 450, 300, 800, 450, 950);
      gr.addColorStop(0, 'rgba(255,40,30,0)'); gr.addColorStop(1, 'rgba(255,40,30,' + (0.55 * S.flash) + ')');
      ctx.fillStyle = gr; ctx.fillRect(-600, -400, 2800, 1700);
    }
    const vg = ctx.createRadialGradient(800, 450, 420, 800, 450, 1050);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = vg; ctx.fillRect(-600, -400, 2800, 1700);
    if (S.over) {
      ctx.fillStyle = 'rgba(10,6,4,' + Math.min(0.6, S.overT * 0.8) + ')'; ctx.fillRect(-600, -400, 2800, 1700);
      const pop = 1 + 0.5 * Math.max(0, 1 - S.overT / 0.2);
      g.text(ctx, '마감!', 800, 420, 150 * pop, '#ffd166', 'center', 900, '#2a1608');
      g.text(ctx, '수고했어요. 정산하는 중…', 800, 530, 30, '#fff', 'center', 800, '#2a1608');
    }
  };
})();
