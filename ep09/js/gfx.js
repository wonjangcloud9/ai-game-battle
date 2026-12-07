/* 1인칭 투영(세계 cm → 화면 px)과 도형 그리기 도구 */
(function () {
  'use strict';
  const T = window.T, C = T.CAM;
  const SIN = Math.sin(C.pitch), COS = Math.cos(C.pitch);
  T.sway = { x: 0, y: 0 };

  // 세계 좌표 → 화면 좌표. s = 그 지점의 px/cm 배율
  T.P = function (x, y, z) {
    const dz = (z || 0) - C.z;
    const zc = y * COS - dz * SIN;
    const s = C.f / zc;
    return { x: C.cx + x * s + T.sway.x, y: C.cy - (y * SIN + dz * COS) * s + T.sway.y, s: s };
  };
  // 프레임: 물체 기준 좌표(lx,ly,lz) → 화면. 철판 위(frameW)와 손 안(frameS)에서 같은 그림 함수를 쓴다.
  T.frameW = function (cx, cy, z0) {
    return function (lx, ly, lz) { return T.P(cx + lx, cy + ly, (z0 || 0) + (lz || 0)); };
  };
  T.frameS = function (sx, sy, k, rot) {
    const c = Math.cos(rot || 0), s = Math.sin(rot || 0);
    return function (lx, ly, lz) {
      const X = lx * c - ly * s, Y = lx * s + ly * c;
      return { x: sx + X * k, y: sy - Y * k * 0.82 - (lz || 0) * k * 0.75, s: k };
    };
  };

  const g = T.g = {};
  g.poly = function (ctx, fr, pts, z) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = fr(pts[i][0], pts[i][1], z);
      if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
    }
    ctx.closePath();
  };
  g.line = function (ctx, fr, pts, z) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = fr(pts[i][0], pts[i][1], z);
      if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
    }
  };
  g.rect = function (ctx, fr, x0, y0, x1, y1, z) { g.poly(ctx, fr, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z); };
  // 모서리 둥근 사각형 (가운데 ox,oy / 가로 w / 깊이 d)
  g.rrPts = function (w, d, r, ox, oy) {
    ox = ox || 0; oy = oy || 0;
    const hw = w / 2, hd = d / 2, pts = [];
    r = Math.min(r, hw, hd);
    const cs = [[hw - r, hd - r, 0], [-hw + r, hd - r, 1], [-hw + r, -hd + r, 2], [hw - r, -hd + r, 3]];
    for (const c of cs) for (let i = 0; i <= 4; i++) {
      const a = (c[2] + i / 4) * Math.PI / 2;
      pts.push([ox + c[0] + Math.cos(a) * r, oy + c[1] + Math.sin(a) * r]);
    }
    return pts;
  };
  g.rr = function (ctx, fr, w, d, r, z, ox, oy) { g.poly(ctx, fr, g.rrPts(w, d, r, ox, oy), z); };
  g.ellPts = function (rx, ry, ox, oy, n) {
    const pts = []; n = n || 22;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pts.push([(ox || 0) + Math.cos(a) * rx, (oy || 0) + Math.sin(a) * ry]); }
    return pts;
  };
  g.ell = function (ctx, fr, rx, ry, z, ox, oy, n) { g.poly(ctx, fr, g.ellPts(rx, ry, ox, oy, n), z); };
  // 두께가 있는 판: 옆면 색으로 여러 겹 쌓고 윗면을 덮는다
  g.slab = function (ctx, fr, pts, z0, h, top, side, stroke) {
    const n = Math.max(2, Math.ceil(h / 0.6));
    ctx.fillStyle = side;
    for (let i = 0; i < n; i++) { g.poly(ctx, fr, pts, z0 + h * i / n); ctx.fill(); }
    g.poly(ctx, fr, pts, z0 + h); ctx.fillStyle = top; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
  };
  // 세계 좌표 상자 (앞면·안쪽 옆면·윗면)
  g.box = function (ctx, x0, y0, x1, y1, z0, z1, top, front, side) {
    const W = T.frameW(0, 0, 0);
    if (x0 > 0) { ctx.fillStyle = side; quadZ(ctx, x0, y0, x0, y1, z0, z1); }
    else if (x1 < 0) { ctx.fillStyle = side; quadZ(ctx, x1, y0, x1, y1, z0, z1); }
    ctx.fillStyle = front; quadZ(ctx, x0, y0, x1, y0, z0, z1);
    g.rect(ctx, W, x0, y0, x1, y1, z1); ctx.fillStyle = top; ctx.fill();
  };
  function quadZ(ctx, xa, ya, xb, yb, z0, z1) {
    const a = T.P(xa, ya, z0), b = T.P(xb, yb, z0), c = T.P(xb, yb, z1), d = T.P(xa, ya, z1);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); ctx.fill();
  }
  g.quadZ = quadZ;
  // 세워진 원통(병·컵·솥): 바닥 타원 + 몸통 + 윗 타원
  // 아래·위 원을 실제로 투영해서 그 볼록 껍질을 몸통으로 칠한다. 화면 가장자리에서 기울어 보이는 것까지 맞는다.
  function hull(pts) {
    pts = pts.slice().sort(function (a, b) { return a.x - b.x || a.y - b.y; });
    const cr = function (o, a, b) { return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x); };
    const lo = [], up = [];
    for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    lo.pop(); up.pop();
    return lo.concat(up);
  }
  function trace(ctx, pts) { ctx.beginPath(); for (let i = 0; i < pts.length; i++) { if (i) ctx.lineTo(pts[i].x, pts[i].y); else ctx.moveTo(pts[i].x, pts[i].y); } ctx.closePath(); }
  // body: 색 문자열 또는 [어두운색, 밝은색, 중간색] (축에 수직으로 번지는 금속·플라스틱 광택)
  g.cyl = function (ctx, x, y, z0, z1, r0, r1, body, top) {
    const n = 18, A = [], B = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      A.push(T.P(x + c * r0, y + s * r0, z0)); B.push(T.P(x + c * r1, y + s * r1, z1));
    }
    const pa = T.P(x, y, z0), pb = T.P(x, y, z1);
    if (Array.isArray(body)) {
      let ax = pb.x - pa.x, ay = pb.y - pa.y; const len = Math.hypot(ax, ay) || 1; ax /= len; ay /= len;
      const R = Math.max(r0 * pa.s, r1 * pb.s), mx = (pa.x + pb.x) / 2, my = (pa.y + pb.y) / 2;
      const gr = ctx.createLinearGradient(mx + ay * R, my - ax * R, mx - ay * R, my + ax * R);
      gr.addColorStop(0, body[0]); gr.addColorStop(0.3, body[1]); gr.addColorStop(0.62, body[2] || body[0]); gr.addColorStop(1, body[0]);
      ctx.fillStyle = gr;
    } else ctx.fillStyle = body;
    trace(ctx, hull(A.concat(B))); ctx.fill();
    if (top) { ctx.fillStyle = top; trace(ctx, B); ctx.fill(); }
    return { a: pa, b: pb };
  };
  // 화면 좌표 둥근 사각형
  g.srr = function (ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  };
  const FONT = '"Apple SD Gothic Neo","Pretendard","Malgun Gothic","Noto Sans KR",system-ui,sans-serif';
  g.font = function (size, weight) { return (weight || 700) + ' ' + size + 'px ' + FONT; };
  g.text = function (ctx, str, x, y, size, color, align, weight, stroke) {
    ctx.font = g.font(size, weight); ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    if (stroke) { ctx.lineWidth = Math.max(3, size * 0.22); ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.strokeText(str, x, y); }
    ctx.fillStyle = color; ctx.fillText(str, x, y);
  };
  // 세계 좌표 발자국의 화면 경계 상자 (클릭 판정용)
  g.bounds = function (x, y, w, d, z0, z1) {
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    const zs = z1 == null ? [z0 || 0] : [z0 || 0, z1];
    for (const z of zs) for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const p = T.P(x + sx * w / 2, y + sy * d / 2, z);
      if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x; if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
    }
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  };

  // ---------- 색 ----------
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const css = c => 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')';
  T.mix = mix; T.css = css;
  T.shade = (c, k) => css([c[0] * k, c[1] * k, c[2] * k]);
  // 익은 정도 d: 0 날것 → 1 익음 → 2 진함 → 3 탐
  const PAL = {
    plain: [[251, 242, 218], [229, 172, 86], [178, 112, 50], [36, 27, 22]],
    grain: [[218, 186, 140], [181, 124, 64], [130, 82, 40], [33, 25, 20]],
    egg:   [[255, 212, 64], [255, 228, 98], [238, 188, 76], [44, 32, 22]],
    slice: [[247, 166, 168], [228, 122, 112], [172, 86, 70], [40, 26, 22]],
    thick: [[240, 142, 152], [214, 104, 98], [160, 74, 62], [38, 25, 21]],
    bacon: [[228, 112, 112], [178, 72, 50], [128, 50, 34], [36, 24, 20]],
    hash:  [[242, 228, 184], [228, 172, 72], [170, 110, 40], [38, 28, 20]]
  };
  T.cookRGB = function (sub, d) {
    const p = PAL[sub] || PAL.plain;
    d = T.clamp(d, 0, 3);
    const i = Math.min(2, d | 0);
    return mix(p[i], p[i + 1], d - i);
  };
})();
