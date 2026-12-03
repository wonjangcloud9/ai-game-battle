/* 빨리빨리 서울 — tex: 모든 텍스처를 캔버스로 직접 그려서 만든다 (외부 이미지 없음) */
(function () {
  'use strict';
  const SG = window.SG, D = SG.data;
  const S = 512;
  const T = SG.tex = { size: S, layers: [], L: {}, signBase: 0, pages: [], pool: { h: [], v: [], sq: [], neon: [], led: [] }, named: {} };
  const FONT = '"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR","Nanum Gothic","Segoe UI",sans-serif';
  T.FONT = FONT;

  function mk() { const c = document.createElement('canvas'); c.width = c.height = S; return c; }
  function toLayer(color, mask) {
    const d = color.getContext('2d').getImageData(0, 0, S, S).data;
    const m = mask ? mask.getContext('2d').getImageData(0, 0, S, S).data : null;
    const out = new Uint8Array(S * S * 4);
    for (let y = 0; y < S; y++) {
      const sy = (S - 1 - y) * S * 4, dy = y * S * 4;
      for (let k = 0; k < S * 4; k += 4) { out[dy + k] = d[sy + k]; out[dy + k + 1] = d[sy + k + 1]; out[dy + k + 2] = d[sy + k + 2]; out[dy + k + 3] = m ? m[sy + k] : 255; }
    }
    return out;
  }
  function layer(name, draw, drawMask) {
    const c = mk(), x = c.getContext('2d', { willReadFrequently: true }); draw(x);
    let c2 = null;
    if (drawMask) { c2 = mk(); const x2 = c2.getContext('2d', { willReadFrequently: true }); x2.fillStyle = '#000'; x2.fillRect(0, 0, S, S); drawMask(x2); }
    T.layers.push(toLayer(c, c2)); T.L[name] = T.layers.length - 1; return T.L[name];
  }
  const rect = (x, c, a, b, w, h) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
  function grain(x, amt, seed) {
    const im = x.getImageData(0, 0, S, S), d = im.data, r = SG.rng(seed || 1);
    for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    x.putImageData(im, 0, 0);
  }
  // fbm 얼룩 (타일링: 주기 P)
  function blot(x, rgb, amax, cells, seed, lo, hi) {
    const im = x.getImageData(0, 0, S, S), d = im.data; lo = lo === undefined ? 0.45 : lo; hi = hi === undefined ? 0.75 : hi;
    const tn = (px, py) => { // 타일링 값 노이즈
      const fx = px / S * cells, fy = py / S * cells, xi = Math.floor(fx), yi = Math.floor(fy), u = fx - xi, v = fy - yi, uu = u * u * (3 - 2 * u), vv = v * v * (3 - 2 * v);
      const h = (a, b) => SG.hash(((a % cells) + cells) % cells + seed * 131, ((b % cells) + cells) % cells + seed * 17);
      const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), e = h(xi + 1, yi + 1);
      return a + (b - a) * uu + (c - a) * vv + (a - b - c + e) * uu * vv;
    };
    for (let y = 0; y < S; y++) for (let xx = 0; xx < S; xx++) {
      const n = tn(xx, y) * 0.6 + tn(xx * 2 + 91, y * 2 + 37) * 0.28 + tn(xx * 4 + 13, y * 4 + 71) * 0.12;
      const a = SG.smooth(lo, hi, n) * amax; if (a <= 0) continue;
      const i = (y * S + xx) * 4; d[i] += (rgb[0] - d[i]) * a; d[i + 1] += (rgb[1] - d[i + 1]) * a; d[i + 2] += (rgb[2] - d[i + 2]) * a;
    }
    x.putImageData(im, 0, 0);
  }
  function text(x, str, cx, cy, maxW, px, color, weight, stroke, sw) {
    x.font = (weight || 900) + ' ' + px + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle';
    let w = x.measureText(str).width, sx = 1;
    if (w > maxW) { sx = maxW / w; if (sx < 0.6) { px = px * sx / 0.6; x.font = (weight || 900) + ' ' + px + 'px ' + FONT; sx = 0.6; } }
    x.save(); x.translate(cx, cy + px * 0.04); x.scale(sx, 1);
    if (stroke) { x.lineJoin = 'round'; x.lineWidth = sw || px * 0.14; x.strokeStyle = stroke; x.strokeText(str, 0, 0); }
    x.fillStyle = color; x.fillText(str, 0, 0); x.restore();
  }
  T.text = text;

  // ================= 기본 레이어 =================
  function baseLayers() {
    const R = SG.rng(4242);
    layer('white', x => rect(x, '#fff', 0, 0, S, S));
    layer('asphalt', x => {
      rect(x, '#3d4046', 0, 0, S, S); blot(x, [78, 80, 84], 0.4, 6, 11); blot(x, [42, 43, 47], 0.5, 9, 23, 0.5, 0.8); grain(x, 26, 3);
      for (let i = 0; i < 900; i++) { rect(x, R() < 0.5 ? 'rgba(120,122,126,0.5)' : 'rgba(30,31,34,0.5)', R() * S, R() * S, 1 + R() * 1.5, 1 + R() * 1.5); }
      x.strokeStyle = 'rgba(22,23,26,0.55)'; x.lineWidth = 1;
      for (let i = 0; i < 4; i++) { let px = R() * S, py = R() * S; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 9; k++) { px += (R() - 0.5) * 50; py += (R() - 0.3) * 40; x.lineTo(px, py); } x.stroke(); }
    });
    layer('pave', x => {
      rect(x, '#a9a6a0', 0, 0, S, S);
      for (let r = 0; r < 32; r++) for (let c = -1; c < 16; c++) {
        const v = 160 + Math.floor(R() * 30), t = R() < 0.12 ? 12 : 0;
        rect(x, 'rgb(' + (v + t) + ',' + (v - 2) + ',' + (v - 8 - t) + ')', c * 32 + (r % 2) * 16 + 1, r * 16 + 1, 30, 14);
      }
      grain(x, 14, 5); blot(x, [120, 118, 112], 0.25, 5, 31);
    });
    layer('grass', x => { rect(x, '#7c9166', 0, 0, S, S); blot(x, [104, 124, 86], 0.7, 7, 41); blot(x, [148, 160, 112], 0.5, 12, 43, 0.55, 0.85); grain(x, 26, 7); });
    layer('plaza', x => {
      rect(x, '#9b968c', 0, 0, S, S);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const v = 188 + Math.floor(R() * 22); rect(x, 'rgb(' + v + ',' + (v - 4) + ',' + (v - 12) + ')', c * 128 + 2, r * 128 + 2, 124, 124); }
      grain(x, 12, 9); blot(x, [150, 146, 136], 0.3, 6, 51);
    });
    layer('concrete', x => {
      rect(x, '#96958f', 0, 0, S, S); blot(x, [120, 119, 113], 0.5, 5, 61); blot(x, [170, 169, 163], 0.4, 8, 63, 0.5, 0.8); grain(x, 16, 11);
      rect(x, 'rgba(70,70,66,0.5)', 0, 0, S, 2); rect(x, 'rgba(70,70,66,0.5)', 0, 0, 2, S);
    });
    layer('dirt', x => { rect(x, '#a58f6b', 0, 0, S, S); blot(x, [140, 118, 84], 0.6, 6, 71); blot(x, [196, 176, 140], 0.4, 10, 73, 0.55, 0.85); grain(x, 22, 13); });
    layer('rock', x => {
      rect(x, '#7c776e', 0, 0, S, S); blot(x, [96, 92, 84], 0.7, 5, 81); blot(x, [150, 144, 132], 0.5, 9, 83, 0.5, 0.8); grain(x, 30, 15);
      x.strokeStyle = 'rgba(40,38,34,0.5)'; x.lineWidth = 1.5;
      for (let i = 0; i < 14; i++) { let px = R() * S, py = R() * S; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (R() - 0.5) * 70; py += (R() - 0.5) * 70; x.lineTo(px, py); } x.stroke(); }
    });
    // 차선 페인트: v 0..0.375 구간만 칠해짐 (점선), u는 폭
    layer('lines', x => { rect(x, '#f1f1ec', 0, 0, S, S); grain(x, 10, 17); }, x => {
      rect(x, '#fff', 0, S * (1 - 0.375), S, S * 0.375);
      for (let i = 0; i < 260; i++) rect(x, 'rgba(0,0,0,' + (0.25 + R() * 0.5) + ')', R() * S, S * 0.625 + R() * S * 0.375, 2 + R() * 9, 1 + R() * 3);
    });
    layer('zebra', x => { rect(x, '#f1f1ec', 0, 0, S, S); grain(x, 10, 19); }, x => {
      rect(x, '#fff', 0, 0, S * 0.5, S);
      for (let i = 0; i < 300; i++) rect(x, 'rgba(0,0,0,' + (0.2 + R() * 0.5) + ')', R() * S * 0.5, R() * S, 1 + R() * 4, 2 + R() * 10);
    });
    // 노면 표시 아틀라스 4x4
    const arts = (x, mask) => {
      const cell = (c, r, f) => { x.save(); x.translate(c * 128, r * 128); x.beginPath(); x.rect(0, 0, 128, 128); x.clip(); f(); x.restore(); };
      const col = (c, r, color) => { if (!mask) rect(x, color, c * 128, r * 128, 128, 128); };
      const W = '#fff';
      const arrowUp = () => { x.fillStyle = W; x.beginPath(); x.moveTo(64, 8); x.lineTo(96, 52); x.lineTo(74, 52); x.lineTo(74, 120); x.lineTo(54, 120); x.lineTo(54, 52); x.lineTo(32, 52); x.closePath(); x.fill(); };
      const arrowTurn = (dir) => { x.save(); if (dir < 0) { x.translate(128, 0); x.scale(-1, 1); } x.fillStyle = W; x.beginPath(); x.moveTo(36, 120); x.lineTo(36, 60); x.quadraticCurveTo(36, 40, 60, 40); x.lineTo(84, 40); x.lineTo(84, 18); x.lineTo(120, 50); x.lineTo(84, 82); x.lineTo(84, 60); x.lineTo(62, 60); x.quadraticCurveTo(56, 60, 56, 68); x.lineTo(56, 120); x.closePath(); x.fill(); x.restore(); };
      cell(0, 0, arrowUp); cell(1, 0, () => arrowTurn(-1)); cell(2, 0, () => arrowTurn(1));
      cell(3, 0, () => { arrowUp(); arrowTurn(-1); });
      cell(0, 1, () => { arrowUp(); arrowTurn(1); });
      const roundel = (c, r, n) => {
        col(c, r, '#d8362c');
        cell(c, r, () => {
          if (mask) { x.strokeStyle = W; x.lineWidth = 13; x.beginPath(); x.arc(64, 64, 52, 0, 7); x.stroke(); text(x, n, 64, 64, 80, 58, W, 900); }
          else { x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 45, 0, 7); x.fill(); }
        });
      };
      roundel(1, 1, '30'); roundel(2, 1, '50'); roundel(3, 1, '60');
      const word = (c, r, s, color) => { if (color) col(c, r, color); cell(c, r, () => { if (mask || !color) text(x, s, 64, 64, 120, 56, W, 900); }); };
      word(0, 2, '천천히'); word(1, 2, '버스', '#3d7be0'); word(2, 2, '정지'); word(0, 3, 'P');
      cell(3, 2, () => { x.strokeStyle = W; x.lineWidth = 9; x.beginPath(); x.arc(38, 84, 22, 0, 7); x.stroke(); x.beginPath(); x.arc(92, 84, 22, 0, 7); x.stroke(); x.beginPath(); x.moveTo(38, 84); x.lineTo(60, 44); x.lineTo(92, 84); x.moveTo(60, 44); x.lineTo(84, 44); x.stroke(); });
      cell(1, 3, () => { x.strokeStyle = W; x.lineWidth = 12; x.beginPath(); x.moveTo(64, 8); x.lineTo(104, 64); x.lineTo(64, 120); x.lineTo(24, 64); x.closePath(); x.stroke(); });
      word(2, 3, '어린이', '#f0c020'); word(3, 3, '보호구역', '#f0c020');
    };
    layer('roadart', x => { rect(x, '#f1f1ec', 0, 0, S, S); arts(x, false); }, x => arts(x, true));
    // 조명 그라디언트
    layer('glow', x => {
      const im = x.createImageData(S, S), d = im.data;
      for (let y = 0; y < S; y++) for (let xx = 0; xx < S; xx++) { const r = Math.hypot(xx - 255.5, y - 255.5) / 256; const v = Math.pow(Math.max(0, 1 - r), 2.2) * 255; const i = (y * S + xx) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
      x.putImageData(im, 0, 0);
    });
    layer('beam', x => {
      const im = x.createImageData(S, S), d = im.data;
      for (let y = 0; y < S; y++) for (let xx = 0; xx < S; xx++) {
        const dx = (xx - 255.5) / 256, dy = (S - y) / S; const dist = Math.hypot(dx * 0.9, dy), ang = Math.atan2(dx, dy + 0.02);
        let v = Math.exp(-Math.pow(ang / 0.36, 2)) * Math.pow(Math.max(0, 1 - dist), 1.5) * Math.min(1, dy * 9);
        const i = (y * S + xx) * 4; d[i] = d[i + 1] = d[i + 2] = Math.min(255, v * 300); d[i + 3] = 255;
      }
      x.putImageData(im, 0, 0);
    });
    // 부드러운 그림자 (알파 마스크)
    layer('shadow', x => rect(x, '#000', 0, 0, S, S), x => {
      const im = x.createImageData(S, S), d = im.data;
      for (let y = 0; y < S; y++) for (let xx = 0; xx < S; xx++) { const ax = Math.abs(xx - 255.5) / 256, ay = Math.abs(y - 255.5) / 256, v = SG.smooth(1, 0.55, ax) * SG.smooth(1, 0.55, ay) * 255, i = (y * S + xx) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
      x.putImageData(im, 0, 0);
    });
    // 효과용 도형 아틀라스 4x4 (검은 바탕 + 흰 도형, 알파 = 도형)
    const fx = x => {
      const cell = (c, r, f) => { x.save(); x.translate(c * 128, r * 128); x.beginPath(); x.rect(0, 0, 128, 128); x.clip(); x.fillStyle = '#fff'; x.strokeStyle = '#fff'; f(); x.restore(); };
      cell(0, 0, () => { x.beginPath(); x.moveTo(12, 64); x.lineTo(62, 20); x.lineTo(62, 48); x.lineTo(116, 48); x.lineTo(116, 80); x.lineTo(62, 80); x.lineTo(62, 108); x.closePath(); x.fill(); });
      cell(1, 0, () => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 62); g.addColorStop(0, '#fff'); g.addColorStop(0.45, 'rgba(255,255,255,0.65)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
      cell(2, 0, () => { x.lineWidth = 13; x.beginPath(); x.arc(64, 64, 48, 0, 7); x.stroke(); });
      cell(3, 0, () => { for (const o of [0, 46]) { x.beginPath(); x.moveTo(64, 10 + o); x.lineTo(114, 62 + o); x.lineTo(90, 62 + o); x.lineTo(64, 36 + o); x.lineTo(38, 62 + o); x.lineTo(14, 62 + o); x.closePath(); x.fill(); } });
      cell(0, 1, () => x.fillRect(6, 6, 116, 116));
      cell(1, 1, () => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 24 : 56; x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } x.closePath(); x.fill(); });
      cell(2, 1, () => { const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, '#fff'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
      cell(3, 1, () => { x.lineWidth = 16; x.lineCap = 'round'; x.beginPath(); x.moveTo(64, 20); x.lineTo(64, 76); x.stroke(); x.beginPath(); x.arc(64, 104, 10, 0, 7); x.fill(); });
    };
    layer('fx', x => { rect(x, '#000', 0, 0, S, S); fx(x); }, x => fx(x));
    T.fxCell = (c, r) => [c / 4 + 0.004, 1 - (r + 1) / 4 + 0.004, (c + 1) / 4 - 0.004, 1 - r / 4 - 0.004];
    // 일반 벽/지붕 재질
    const bricks = (x, cols, mortar, bw, bh, seed) => {
      const r = SG.rng(seed); rect(x, mortar, 0, 0, S, S);
      for (let row = 0; row < S / bh; row++) for (let c = -1; c < S / bw; c++) rect(x, r.pick(cols), c * bw + (row % 2) * bw / 2 + 1, row * bh + 1, bw - 2, bh - 2);
    };
    T._bricks = bricks;
    layer('brickwall', x => { bricks(x, ['#a4543e', '#9a4c38', '#ad5c44', '#8f4433', '#b0624a'], '#b9ab9a', 32, 16, 101); grain(x, 14, 21); blot(x, [110, 60, 44], 0.3, 6, 91); });
    layer('stonewall', x => {
      rect(x, '#6f6a60', 0, 0, S, S); const r = SG.rng(55);
      for (let row = 0; row < 8; row++) { let px = -r() * 40; while (px < S) { const w = 50 + r() * 60, v = 150 + Math.floor(r() * 40); x.fillStyle = 'rgb(' + v + ',' + (v - 6) + ',' + (v - 18) + ')'; x.beginPath(); x.roundRect(px + 2, row * 64 + 2, w - 4, 60, 7); x.fill(); px += w; } }
      grain(x, 20, 23);
    });
    layer('rooftile', x => {
      rect(x, '#2e3136', 0, 0, S, S);
      for (let c = 0; c < 16; c++) { const g = x.createLinearGradient(c * 32, 0, c * 32 + 32, 0); g.addColorStop(0, '#1f2226'); g.addColorStop(0.3, '#4a4e55'); g.addColorStop(0.55, '#3a3d43'); g.addColorStop(1, '#1b1d20'); x.fillStyle = g; x.fillRect(c * 32, 0, 32, S); }
      for (let r = 0; r < 16; r++) rect(x, 'rgba(10,10,12,0.5)', 0, r * 32, S, 3);
      grain(x, 12, 25);
    });
    layer('roofgreen', x => { rect(x, '#3f8a5c', 0, 0, S, S); blot(x, [52, 112, 76], 0.6, 5, 111); blot(x, [86, 150, 110], 0.45, 9, 113, 0.5, 0.8); blot(x, [120, 120, 110], 0.35, 4, 115, 0.62, 0.8); grain(x, 14, 27); });
    layer('roofgrey', x => { rect(x, '#8a8983', 0, 0, S, S); blot(x, [110, 109, 103], 0.6, 5, 121); blot(x, [60, 62, 60], 0.3, 7, 123, 0.6, 0.85); grain(x, 16, 29); });
    layer('metal', x => {
      for (let c = 0; c < 32; c++) { const g = x.createLinearGradient(c * 16, 0, c * 16 + 16, 0); g.addColorStop(0, '#c9d0d6'); g.addColorStop(0.5, '#f0f3f5'); g.addColorStop(1, '#aab2b9'); x.fillStyle = g; x.fillRect(c * 16, 0, 16, S); }
      grain(x, 8, 31);
    });
    layer('wood', x => {
      const r = SG.rng(77);
      for (let c = 0; c < 8; c++) { const v = 150 + Math.floor(r() * 40); rect(x, 'rgb(' + v + ',' + Math.floor(v * 0.72) + ',' + Math.floor(v * 0.45) + ')', c * 64, 0, 64, S); rect(x, 'rgba(50,30,15,0.7)', c * 64, 0, 2, S); }
      grain(x, 16, 33);
    });
  }

  // ================= 건물 외벽 (4x4 셀, 알파=유리 마스크) =================
  function facade(name, o) {
    const R = SG.rng(o.seed || 7), wins = [];
    for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 4; cx++) {
      const list = typeof o.win === 'function' ? o.win(cx, cy, R) : [o.win];
      for (const r of list) wins.push({ x: cx * 128 + r[0], y: cy * 128 + r[1], w: r[2], h: r[3], blind: R() < (o.blindP === undefined ? 0.28 : o.blindP) ? R.range(0.2, 0.7) : 0, k: R(), cx, cy });
    }
    return layer(name, x => {
      o.wall(x, R);
      for (const w of wins) {
        if (o.frame) rect(x, o.frame, w.x - o.fw, w.y - o.fw, w.w + 2 * o.fw, w.h + 2 * o.fw);
        const g = x.createLinearGradient(0, w.y, 0, w.y + w.h); g.addColorStop(0, o.g0); g.addColorStop(1, o.g1); x.fillStyle = g; x.fillRect(w.x, w.y, w.w, w.h);
        rect(x, 'rgba(255,255,255,' + (w.k * 0.09).toFixed(3) + ')', w.x, w.y, w.w, w.h);
        x.fillStyle = 'rgba(255,255,255,0.07)'; x.beginPath(); x.moveTo(w.x + w.w * 0.15, w.y + w.h); x.lineTo(w.x + w.w * 0.55, w.y); x.lineTo(w.x + w.w * 0.8, w.y); x.lineTo(w.x + w.w * 0.4, w.y + w.h); x.fill();
        if (w.blind) { rect(x, o.blindCol || '#cfcbc1', w.x, w.y, w.w, w.h * w.blind); for (let yy = 3; yy < w.h * w.blind; yy += 5) rect(x, 'rgba(0,0,0,0.12)', w.x, w.y + yy, w.w, 1); }
        if (o.mull) for (let i = 1; i < o.mull; i++) rect(x, o.frame || '#333', w.x + w.w * i / o.mull - 1.5, w.y, 3, w.h);
        if (o.hmull) rect(x, o.frame || '#333', w.x, w.y + w.h * o.hmull - 1.5, w.w, 3);
        if (o.extra) o.extra(x, w, R);
      }
      if (o.post) o.post(x, R);
      grain(x, o.grain || 8, (o.seed || 7) + 1000);
    }, x => {
      for (const w of wins) {
        rect(x, '#fff', w.x, w.y, w.w, w.h);
        if (w.blind) rect(x, '#9a9a9a', w.x, w.y, w.w, w.h * w.blind);
        if (o.mull) for (let i = 1; i < o.mull; i++) rect(x, '#555', w.x + w.w * i / o.mull - 1.5, w.y, 3, w.h);
        if (o.maskExtra) o.maskExtra(x, w, R);
      }
    });
  }
  function facadeLayers() {
    facade('f_glassA', {
      seed: 11, win: [5, 6, 118, 94], blindP: 0.18, g0: '#86aacb', g1: '#4e7396', blindCol: '#b9c7d3',
      wall: x => { rect(x, '#2d4259', 0, 0, S, S); for (let r = 0; r < 4; r++) rect(x, '#3f5d7c', 0, r * 128 + 102, S, 26); for (let c = 0; c < 4; c++) rect(x, '#24364a', c * 128, 0, 5, S); }
    });
    facade('f_glassB', {
      seed: 13, win: [3, 14, 122, 100], blindP: 0.12, g0: '#4f6168', g1: '#2a383d', mull: 2, frame: '#1c2529', fw: 0, blindCol: '#77858a',
      wall: x => { rect(x, '#1d2529', 0, 0, S, S); for (let r = 0; r < 4; r++) { const g = x.createLinearGradient(0, r * 128, 0, r * 128 + 14); g.addColorStop(0, '#c2c9cd'); g.addColorStop(1, '#8a9399'); x.fillStyle = g; x.fillRect(0, r * 128, S, 13); } }
    });
    facade('f_glassC', {
      seed: 15, win: [8, 4, 112, 120], blindP: 0.1, g0: '#8fd0c8', g1: '#4f9a96', hmull: 0.5, frame: '#e8ecec', fw: 0, blindCol: '#cfe6e2',
      wall: x => { rect(x, '#eef1f0', 0, 0, S, S); }
    });
    facade('f_office', {
      seed: 17, win: [18, 26, 92, 72], blindP: 0.4, g0: '#3d566c', g1: '#263a4c', frame: '#6c7074', fw: 3, mull: 2,
      wall: x => { rect(x, '#cdc6b8', 0, 0, S, S); blot(x, [188, 180, 166], 0.5, 6, 131); for (let r = 0; r < 4; r++) rect(x, 'rgba(90,84,74,0.35)', 0, r * 128, S, 2); for (let c = 0; c < 4; c++) rect(x, 'rgba(90,84,74,0.25)', c * 128, 0, 2, S); },
      extra: (x, w) => rect(x, '#a9a294', w.x - 6, w.y + w.h + 3, w.w + 12, 5)
    });
    facade('f_apt', {
      seed: 19, win: [8, 22, 112, 84], blindP: 0.3, g0: '#56708a', g1: '#34495e', frame: '#f6f6f4', fw: 4, mull: 3, blindCol: '#e3ded2',
      wall: x => { rect(x, '#e7e3d9', 0, 0, S, S); blot(x, [214, 208, 196], 0.4, 5, 141); for (let r = 0; r < 4; r++) rect(x, 'rgba(120,114,104,0.35)', 0, r * 128 + 116, S, 3); },
      extra: (x, w, R) => { rect(x, 'rgba(230,230,228,0.9)', w.x, w.y + w.h - 26, w.w, 3); for (let i = 0; i <= 14; i++) rect(x, 'rgba(230,230,228,0.75)', w.x + i * w.w / 14 - 0.5, w.y + w.h - 26, 1.5, 26); if (w.k > 0.8) rect(x, '#d9d9d6', w.x + w.w - 30, w.y + w.h + 6, 26, 8); }
    });
    facade('f_brick', {
      seed: 21, win: [34, 30, 60, 66], blindP: 0.35, g0: '#4b6278', g1: '#2f4254', frame: '#efece4', fw: 4, mull: 2,
      wall: x => { T._bricks(x, ['#f2f2f2', '#e6e6e6', '#fafafa', '#dcdcdc', '#ededed'], '#b4b0a8', 32, 16, 201); },
      extra: (x, w) => { rect(x, '#d8d4ca', w.x - 8, w.y + w.h + 4, w.w + 16, 6); if (w.k > 0.7) { x.strokeStyle = 'rgba(60,60,60,0.8)'; x.lineWidth = 1.5; for (let i = 0; i <= 6; i++) { x.beginPath(); x.moveTo(w.x + i * w.w / 6, w.y + w.h * 0.45); x.lineTo(w.x + i * w.w / 6, w.y + w.h); x.stroke(); } } }
    });
    facade('f_tile', {
      seed: 23, win: [8, 24, 112, 78], blindP: 0.2, g0: '#5a7388', g1: '#3a4f61', frame: '#8b8f93', fw: 3, mull: 3,
      wall: x => { rect(x, '#f0eee8', 0, 0, S, S); for (let i = 0; i < 32; i++) { rect(x, 'rgba(120,116,108,0.28)', i * 16, 0, 1, S); rect(x, 'rgba(120,116,108,0.28)', 0, i * 16, S, 1); } },
      extra: (x, w, R) => {
        if (w.k > 0.5) { const cols = ['#e8432f', '#2f6fe8', '#f2c12e', '#2fa86a', '#f08a2e', '#e85aa0', '#ffffff']; const c = cols[Math.floor(w.k * 97) % cols.length]; x.globalAlpha = 0.82; rect(x, c, w.x + 4, w.y + w.h * 0.3, w.w - 8, w.h * 0.42); x.globalAlpha = 1; for (let i = 0; i < 3; i++) rect(x, c === '#ffffff' ? '#333' : 'rgba(255,255,255,0.9)', w.x + 12 + i * 4, w.y + w.h * 0.38 + i * 9, w.w - 34 - i * 14, 5); }
      }
    });
    facade('f_stucco', {
      seed: 25, win: [28, 34, 72, 60], blindP: 0.35, g0: '#4d6377', g1: '#30414f', frame: '#f2efe8', fw: 3, mull: 2,
      wall: x => { rect(x, '#efebe2', 0, 0, S, S); blot(x, [218, 212, 200], 0.55, 5, 151); blot(x, [180, 174, 162], 0.25, 3, 153, 0.6, 0.85); },
      extra: (x, w) => { if (w.k > 0.62) { rect(x, '#e9e9e6', w.x + w.w - 22, w.y + w.h + 6, 30, 20); rect(x, '#9a9c9e', w.x + w.w - 19, w.y + w.h + 9, 24, 14); } rect(x, '#cfc9bc', w.x - 5, w.y + w.h + 3, w.w + 10, 4); }
    });
    facade('f_concrete', {
      seed: 27, win: [6, 46, 116, 44], blindP: 0, g0: '#22272c', g1: '#15191d', frame: null,
      wall: x => { rect(x, '#b5b3ac', 0, 0, S, S); blot(x, [150, 148, 140], 0.5, 5, 161); for (let r = 0; r < 4; r++) rect(x, 'rgba(60,60,56,0.4)', 0, r * 128 + 100, S, 3); },
      maskExtra: (x, w) => rect(x, '#444', w.x, w.y, w.w, w.h)
    });
    facade('f_warehouse', {
      seed: 29, win: [20, 20, 88, 30], blindP: 0, g0: '#52687c', g1: '#34485a', frame: '#7c858c', fw: 2, mull: 3,
      wall: x => { for (let c = 0; c < 32; c++) { const g = x.createLinearGradient(c * 16, 0, c * 16 + 16, 0); g.addColorStop(0, '#d4dadf'); g.addColorStop(0.5, '#f4f6f7'); g.addColorStop(1, '#b4bcc3'); x.fillStyle = g; x.fillRect(c * 16, 0, 16, S); } }
    });
    facade('f_hanok', {
      seed: 31, win: (cx, cy) => [[14, 30, 46, 74], [68, 30, 46, 74]], blindP: 0, g0: '#f1e7cf', g1: '#e3d6b6', frame: '#4a3120', fw: 3,
      wall: x => { rect(x, '#f3efe6', 0, 0, S, S); for (let r = 0; r < 4; r++) { rect(x, '#4a3120', 0, r * 128, S, 9); rect(x, '#8a8478', 0, r * 128 + 110, S, 18); rect(x, '#6f6a60', 0, r * 128 + 110, S, 2); } for (let c = 0; c < 4; c++) rect(x, '#553823', c * 128, 0, 8, S); },
      extra: (x, w) => { x.strokeStyle = 'rgba(74,49,32,0.85)'; x.lineWidth = 1.5; for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(w.x + w.w * i / 5, w.y); x.lineTo(w.x + w.w * i / 5, w.y + w.h); x.stroke(); } for (let i = 1; i < 7; i++) { x.beginPath(); x.moveTo(w.x, w.y + w.h * i / 7); x.lineTo(w.x + w.w, w.y + w.h * i / 7); x.stroke(); } },
      maskExtra: (x, w) => rect(x, '#b0b0b0', w.x, w.y, w.w, w.h)
    });
    facade('f_palace', {
      seed: 33, win: [22, 40, 84, 62], blindP: 0, g0: '#2f6e58', g1: '#1f4e3e', frame: '#6e2118', fw: 4,
      wall: x => {
        rect(x, '#96342a', 0, 0, S, S);
        for (let r = 0; r < 4; r++) { const y = r * 128; rect(x, '#1f5a48', 0, y, S, 22); const cs = ['#e8b83a', '#2f7fb8', '#d8452f', '#f0ead2']; for (let i = 0; i < 32; i++) rect(x, cs[i % 4], i * 16, y + 4, 12, 7); rect(x, '#e8b83a', 0, y + 22, S, 3); rect(x, '#8a8478', 0, y + 112, S, 16); }
        for (let c = 0; c < 4; c++) { rect(x, '#7a241b', c * 128, 0, 14, S); rect(x, 'rgba(255,255,255,0.08)', c * 128 + 2, 0, 3, S); }
      },
      extra: (x, w) => { x.strokeStyle = 'rgba(232,184,58,0.5)'; x.lineWidth = 1.5; for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(w.x + w.w * i / 6, w.y); x.lineTo(w.x + w.w * i / 6, w.y + w.h); x.stroke(); } for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(w.x, w.y + w.h * i / 5); x.lineTo(w.x + w.w, w.y + w.h * i / 5); x.stroke(); } },
      maskExtra: (x, w) => rect(x, '#777', w.x, w.y, w.w, w.h)
    });
    // 1층 상가: 4행 = 4가지 스타일, 가로 4베이
    const shopGlass = [];
    const R = SG.rng(909);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const y = r * 128, x0 = c * 128;
      if (r === 0) { shopGlass.push([x0 + 6, y + 20, 116, 90, 0]); }
      else if (r === 1) { shopGlass.push([x0 + 10, y + 24, 50, 84, 1], [x0 + 68, y + 24, 50, 84, 1]); }
      else if (r === 2) { shopGlass.push([x0 + 6, y + 20, 116, c % 2 ? 90 : 46, 2]); }
      else { shopGlass.push([x0 + 6, y + 22, 74, 86, 3], [x0 + 86, y + 22, 36, 100, 3]); }
    }
    layer('f_shop', x => {
      rect(x, '#3a3d42', 0, 0, S, S);
      for (let r = 0; r < 4; r++) {
        const y = r * 128;
        rect(x, ['#2b2e33', '#5a3d28', '#6d7278', '#e9e4d8'][r], 0, y, S, 128);
        rect(x, ['#1e2024', '#3d2819', '#4c5056', '#bdb6a6'][r], 0, y, S, 16);
        rect(x, ['#55585e', '#3d2819', '#3c4046', '#8a8478'][r], 0, y + 112, S, 16);
      }
      for (const g of shopGlass) {
        const gr = x.createLinearGradient(0, g[1], 0, g[1] + g[3]); gr.addColorStop(0, '#6f8798'); gr.addColorStop(1, '#3f5362'); x.fillStyle = gr; x.fillRect(g[0], g[1], g[2], g[3]);
        x.strokeStyle = ['#c9ced3', '#2a1a10', '#9aa0a6', '#f6f4ee'][g[4]]; x.lineWidth = 3; x.strokeRect(g[0], g[1], g[2], g[3]);
        if (g[4] === 0) { rect(x, '#c9ced3', g[0] + g[2] / 2 - 1.5, g[1], 3, g[3]); rect(x, '#aab0b6', g[0] + g[2] / 2 + 6, g[1] + g[3] * 0.5, 3, 16); }
        if (g[4] === 3 && g[2] > 50) { const cs = ['#e8432f', '#f2c12e', '#2fa86a', '#2f6fe8', '#f08a2e']; for (let i = 0; i < 3; i++) { rect(x, R.pick(cs), g[0] + 6 + i * 23, g[1] + 8, 19, 26); rect(x, 'rgba(255,255,255,0.85)', g[0] + 9 + i * 23, g[1] + 13, 13, 3); rect(x, 'rgba(255,255,255,0.6)', g[0] + 9 + i * 23, g[1] + 20, 9, 3); } }
        if (g[4] === 1) { x.fillStyle = 'rgba(255,220,150,0.25)'; x.fillRect(g[0], g[1] + g[3] * 0.6, g[2], g[3] * 0.4); }
      }
      // 반쯤 내린 셔터
      for (let c = 0; c < 4; c += 2) { const y = 2 * 128; for (let yy = 68; yy < 110; yy += 5) { rect(x, '#b9bec4', c * 128 + 6, y + yy, 116, 4); rect(x, '#8a9096', c * 128 + 6, y + yy + 4, 116, 1); } }
      grain(x, 8, 919);
    }, x => { for (const g of shopGlass) rect(x, '#fff', g[0], g[1], g[2], g[3]); });
  }

  // ================= 간판 =================
  const KIND = { h: [256, 64], v: [64, 256], sq: [128, 128], wide: [512, 64], led: [256, 128], big: [512, 128], mural: [S, S] };
  const cur = {};
  function cell(kind) {
    const wh = KIND[kind], w = wh[0], h = wh[1], per = (S / w) * (S / h);
    let st = cur[kind];
    if (!st || st.i >= per) { const c = mk(), x = c.getContext('2d'); x.fillStyle = '#16171a'; x.fillRect(0, 0, S, S); st = cur[kind] = { c, x, i: 0, idx: T.pages.length }; T.pages.push(st); }
    const cols = S / w, col = st.i % cols, row = Math.floor(st.i / cols); st.i++;
    const X = col * w, Y = row * h, p = 2;
    return { x: st.x, X, Y, w, h, rec: { l: T.signBase + st.idx, u0: (X + p) / S, v0: 1 - (Y + h - p) / S, u1: (X + w - p) / S, v1: 1 - (Y + p) / S, asp: w / h } };
  }
  // 이름 붙은 간판 (캐시)
  T.sign = function (kind, key, draw) {
    const k = kind + ':' + key; if (T.named[k]) return T.named[k];
    const c = cell(kind); c.x.save(); c.x.beginPath(); c.x.rect(c.X, c.Y, c.w, c.h); c.x.clip(); c.x.translate(c.X, c.Y); draw(c.x, c.w, c.h); c.x.restore();
    return (T.named[k] = c.rec);
  };
  const STY = [
    ['#fbfbf7', '#d6332a'], ['#fbfbf7', '#1f5fbf'], ['#fbfbf7', '#1b1b1b'], ['#d6332a', '#ffffff'], ['#1f5fbf', '#ffffff'], ['#ffd21f', '#1b1b1b'], ['#1f8f4e', '#ffffff'],
    ['#ff8a1f', '#ffffff'], ['#1b2a4a', '#ffd86a'], ['#ff7fb0', '#ffffff'], ['#6b4a2f', '#f6e7c8'], ['#3fc7a8', '#0e3a34'], ['#fbfbf7', '#1f8f4e'], ['#7a3fd6', '#ffffff'],
    ['#f3ead8', '#7a2a1a'], ['#111318', '#ffd21f'], ['#e9f1ff', '#16408f'], ['#b81f2e', '#ffe9a8']
  ];
  const NEON = [['#101116', '#ff4fa3'], ['#101116', '#4ff0ff'], ['#0d1020', '#ffe24f'], ['#160d18', '#7dff8a'], ['#101116', '#ff7a3d'], ['#0a0f1a', '#b08bff']];
  function drawH(x, w, h, s, sty, R) {
    rect(x, sty[0], 0, 0, w, h);
    const v = R.int(0, 4);
    let tx = w / 2, tw = w - 20;
    if (v === 1) { rect(x, sty[1], 0, 0, h, h); x.fillStyle = sty[0]; x.beginPath(); x.arc(h / 2, h / 2, h * 0.28, 0, 7); x.fill(); tx = h + (w - h) / 2; tw = w - h - 16; }
    else if (v === 2) { rect(x, sty[1], 0, h - 9, w, 9); }
    else if (v === 3) { x.strokeStyle = sty[1]; x.lineWidth = 4; x.strokeRect(4, 4, w - 8, h - 8); }
    if (v === 4) { text(x, s, tx, h * 0.4, tw, h * 0.52, sty[1], 900); text(x, '02-' + R.int(200, 999) + '-' + R.int(1000, 9999), tx, h * 0.8, tw, h * 0.22, sty[1], 700); }
    else text(x, s, tx, h * (v === 2 ? 0.44 : 0.5), tw, h * 0.6, sty[1], 900);
  }
  function drawNeon(x, w, h, s, sty) {
    rect(x, sty[0], 0, 0, w, h);
    x.shadowColor = sty[1]; x.shadowBlur = 12; x.strokeStyle = sty[1]; x.lineWidth = 3; x.beginPath(); x.roundRect(6, 6, w - 12, h - 12, 12); x.stroke();
    text(x, s, w / 2, h / 2, w - 34, h * 0.56, '#ffffff', 900, sty[1], 5); x.shadowBlur = 0;
  }
  function drawV(x, w, h, s, sty) {
    rect(x, sty[0], 0, 0, w, h); rect(x, sty[1], 0, 0, w, 7); rect(x, sty[1], 0, h - 7, w, 7);
    const ch = Array.from(s), n = ch.length, ch_h = (h - 26) / n, px = Math.min(w * 0.74, ch_h * 0.92);
    for (let i = 0; i < n; i++) text(x, ch[i], w / 2, 13 + ch_h * (i + 0.5), w - 10, px, sty[1], 900);
  }
  function signPool() {
    const R = SG.rng(20261202);
    const nameOf = () => { const p = R.pick(D.signPrefix), t = R() < 0.55 ? R.pick(D.signFood) : R.pick(D.signShop); return R() < 0.82 ? p + ' ' + t : t; };
    for (let i = 0; i < 176; i++) { const c = cell('h'); c.x.save(); c.x.translate(c.X, c.Y); c.x.beginPath(); c.x.rect(0, 0, c.w, c.h); c.x.clip(); drawH(c.x, c.w, c.h, nameOf(), R.pick(STY), R); c.x.restore(); T.pool.h.push(c.rec); }
    for (let i = 0; i < 32; i++) { const c = cell('h'); c.x.save(); c.x.translate(c.X, c.Y); c.x.beginPath(); c.x.rect(0, 0, c.w, c.h); c.x.clip(); drawNeon(c.x, c.w, c.h, R.pick(D.signPrefix) + ' ' + R.pick(D.signNeon), R.pick(NEON)); c.x.restore(); T.pool.neon.push(c.rec); }
    for (let i = 0; i < 80; i++) { const c = cell('v'); c.x.save(); c.x.translate(c.X, c.Y); c.x.beginPath(); c.x.rect(0, 0, c.w, c.h); c.x.clip(); drawV(c.x, c.w, c.h, D.signVert[i % D.signVert.length], R() < 0.22 ? R.pick(NEON) : R.pick(STY)); c.x.restore(); T.pool.v.push(c.rec); }
    // 정사각 간판 (층별 유리창 간판/로고)
    const sqW = ['약', '24', 'PC', '학원', '치과', '헬스', '카페', '분식', '안경', '꽃', '당구', '노래', '세탁', '빵', '책', '사진', '국밥', '치킨', '요가', '네일', '의원', '부동산', '열쇠', '미용', '한의원', '문구', '떡', '차', '정육', '과일', '반찬', '수선'];
    for (let i = 0; i < 32; i++) { const c = cell('sq'), sty = R.pick(STY); c.x.save(); c.x.translate(c.X, c.Y); c.x.beginPath(); c.x.rect(0, 0, c.w, c.h); c.x.clip(); rect(c.x, sty[0], 0, 0, 128, 128); if (R() < 0.5) { c.x.fillStyle = sty[1]; c.x.beginPath(); c.x.arc(64, 64, 54, 0, 7); c.x.fill(); text(c.x, sqW[i], 64, 64, 92, 56, sty[0], 900); } else { c.x.strokeStyle = sty[1]; c.x.lineWidth = 6; c.x.strokeRect(6, 6, 116, 116); text(c.x, sqW[i], 64, 64, 104, 62, sty[1], 900); } c.x.restore(); T.pool.sq.push(c.rec); }
    // LED 전광판 광고
    for (let i = 0; i < D.ledAds.length; i++) {
      const a = D.ledAds[i], c = cell('led'), x = c.x; x.save(); x.translate(c.X, c.Y); x.beginPath(); x.rect(0, 0, c.w, c.h); x.clip();
      const bg = SG.css(a[2]), fg = SG.css(a[3]);
      const g = x.createLinearGradient(0, 0, c.w, c.h); g.addColorStop(0, bg); g.addColorStop(1, SG.css(SG.mixHex(a[2], a[3], 0.28))); x.fillStyle = g; x.fillRect(0, 0, c.w, c.h);
      x.globalAlpha = 0.18; x.fillStyle = fg; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(R() * c.w, R() * c.h, 20 + R() * 50, 0, 7); x.fill(); } x.globalAlpha = 1;
      text(x, a[0], c.w / 2, c.h * 0.4, c.w - 20, 46, fg, 900); text(x, a[1], c.w / 2, c.h * 0.76, c.w - 24, 21, fg, 700);
      x.restore(); T.pool.led.push(c.rec);
    }
  }
  // 자주 쓰는 이름 간판들
  T.plain = (kind, key, str, bg, fg, sub) => T.sign(kind, key, (x, w, h) => {
    rect(x, bg, 0, 0, w, h);
    if (sub) { text(x, str, w / 2, h * 0.4, w - 16, h * 0.5, fg, 900); text(x, sub, w / 2, h * 0.8, w - 16, h * 0.22, fg, 700); }
    else text(x, str, w / 2, h / 2, w - 14, h * 0.62, fg, 900);
  });
  T.storeBand = () => T.sign('wide', 'moa24', (x, w, h) => {
    rect(x, '#5536d4', 0, 0, w, h); rect(x, '#3fe0b5', 0, h - 12, w, 12); rect(x, '#ffffff', 0, 0, w, 5);
    text(x, '모아24', 110, h * 0.44, 180, 44, '#ffffff', 900); x.fillStyle = '#3fe0b5'; x.beginPath(); x.arc(214, h * 0.42, 15, 0, 7); x.fill(); text(x, '24', 214, h * 0.42, 26, 17, '#3a1fb0', 900);
    text(x, '언제나 열려 있는 동네 편의점', 372, h * 0.44, 250, 21, '#e8e2ff', 700);
  });
  T.stationSign = (st) => T.sign('h', 'st_' + st.name, (x, w, h) => {
    const lc = SG.css(D.lines[st.line].color);
    rect(x, '#fbfbf8', 0, 0, w, h); rect(x, lc, 0, 0, w, 9); rect(x, lc, 0, h - 9, w, 9);
    x.fillStyle = lc; x.beginPath(); x.arc(34, h / 2, 19, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(23, h / 2 - 9, 22, 15, 4); x.fill(); rect(x, lc, 26, h / 2 - 6, 16, 6); rect(x, '#fff', 25, h / 2 + 7, 5, 4); rect(x, '#fff', 38, h / 2 + 7, 5, 4);
    text(x, st.name, 152, h / 2, 176, 34, '#16181c', 900);
  });
  T.subwayIcon = (line) => T.sign('sq', 'sub_' + line, (x, w, h) => {
    const lc = SG.css(D.lines[line].color);
    rect(x, '#fbfbf8', 0, 0, w, h); x.fillStyle = lc; x.beginPath(); x.arc(64, 54, 42, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.roundRect(40, 30, 48, 40, 9); x.fill(); rect(x, lc, 46, 37, 36, 15); x.fillStyle = lc; x.beginPath(); x.arc(51, 61, 3.5, 0, 7); x.arc(77, 61, 3.5, 0, 7); x.fill();
    rect(x, '#fff', 44, 72, 9, 7); rect(x, '#fff', 75, 72, 9, 7);
    text(x, D.lines[line].name, 64, 111, 116, 22, '#16181c', 900);
  });
  T.roadSign = (name) => T.sign('h', 'road_' + name, (x, w, h) => {
    rect(x, '#1c4fa3', 0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, 8); x.stroke();
    text(x, name, w / 2, h / 2, w - 30, 34, '#ffffff', 900);
  });
  T.limitSign = (n) => T.sign('sq', 'lim_' + n, (x, w, h) => {
    rect(x, '#e9e9e6', 0, 0, w, h); x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 58, 0, 7); x.fill(); x.strokeStyle = '#d8281f'; x.lineWidth = 13; x.beginPath(); x.arc(64, 64, 50, 0, 7); x.stroke();
    text(x, '' + n, 64, 66, 78, 58, '#16181c', 900);
  });
  T.aptNum = (n, wall) => T.sign('sq', 'apt_' + n + wall, (x, w, h) => { rect(x, wall, 0, 0, w, h); text(x, '' + n, 64, 64, 112, 62, '#3a4250', 900); });
  T.aptBrand = (name, wall, col) => T.sign('h', 'aptb_' + name + wall, (x, w, h) => { rect(x, wall, 0, 0, w, h); rect(x, col, 14, h - 14, w - 28, 5); text(x, name, w / 2, h * 0.42, w - 24, 38, col, 900); });
  T.corpSign = (name, i) => T.sign('h', 'corp_' + name + i, (x, w, h) => { const sty = [['#0d1422', '#ffffff'], ['#0d1422', '#6fd0ff'], ['#141414', '#ffcf5a'], ['#0f2a22', '#b8ffd8'], ['#ffffff', '#12336e']][i % 5]; rect(x, sty[0], 0, 0, w, h); text(x, name, w / 2, h / 2, w - 26, 44, sty[1], 900); });

  T.init = function () {
    baseLayers(); facadeLayers();
    T.signBase = T.layers.length;
    signPool();
  };
  // 월드 빌드 후 호출: 간판 페이지를 레이어로 변환하고 GPU에 올린다
  T.finalize = function () {
    for (const p of T.pages) T.layers.push(toLayer(p.c, null));
    SG.gfx.uploadTextures(T.layers, S);
    T.count = T.layers.length;
    T.layers = null; T.pages.forEach(p => { p.c.width = p.c.height = 1; });
  };
})();
