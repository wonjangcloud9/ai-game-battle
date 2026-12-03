/* 빨리빨리 서울 — core: 수학, 난수, 지오메트리 빌더 (외부 라이브러리 없음) */
(function () {
  'use strict';
  const SG = window.SG = { ver: '1.0' };

  // ---------- 기본 수학 ----------
  const clamp = SG.clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
  SG.lerp = (a, b, t) => a + (b - a) * t;
  SG.smooth = (a, b, x) => { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
  SG.wrapPi = a => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
  SG.angLerp = (a, b, t) => a + SG.wrapPi(b - a) * t;
  SG.damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
  SG.dist2 = (ax, az, bx, bz) => { const dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; };
  SG.dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

  // 시드 난수 (mulberry32)
  SG.rng = function (seed) {
    let s = seed >>> 0;
    const f = function () {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.int = (a, b) => a + Math.floor(f() * (b - a + 1));
    f.range = (a, b) => a + f() * (b - a);
    f.pick = arr => arr[Math.floor(f() * arr.length)];
    f.chance = p => f() < p;
    return f;
  };
  SG.hash = (x, y) => {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  SG.vnoise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = SG.hash(xi, yi), b = SG.hash(xi + 1, yi), c = SG.hash(xi, yi + 1), d = SG.hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  SG.fbm = (x, y, oct) => {
    let s = 0, a = 0.5, f = 1, n = 0;
    for (let i = 0; i < (oct || 4); i++) { s += a * SG.vnoise(x * f, y * f); n += a; a *= 0.5; f *= 2.03; }
    return s / n;
  };

  // ---------- 색 ----------
  SG.rgb = hex => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  SG.shade = (hex, k) => {
    const r = clamp(Math.round(((hex >> 16) & 255) * k), 0, 255), g = clamp(Math.round(((hex >> 8) & 255) * k), 0, 255), b = clamp(Math.round((hex & 255) * k), 0, 255);
    return (r << 16) | (g << 8) | b;
  };
  SG.mixHex = (a, b, t) => {
    const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t), g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t), bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
    return (r << 16) | (g << 8) | bl;
  };
  SG.hsl = (h, s, l) => {
    h = ((h % 1) + 1) % 1;
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = t => { t = ((t % 1) + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return (Math.round(f(h + 1 / 3) * 255) << 16) | (Math.round(f(h) * 255) << 8) | Math.round(f(h - 1 / 3) * 255);
  };
  SG.css = hex => '#' + ('000000' + hex.toString(16)).slice(-6);

  // ---------- mat4 (열 우선) ----------
  const m4 = SG.m4 = {};
  m4.create = () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
  m4.perspective = (o, fovy, aspect, near, far) => {
    const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    o.fill(0); o[0] = f / aspect; o[5] = f; o[10] = (far + near) * nf; o[11] = -1; o[14] = 2 * far * near * nf; return o;
  };
  m4.ortho = (o, l, r, b, t, n, f) => {
    o.fill(0); o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n);
    o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); o[15] = 1; return o;
  };
  m4.lookAt = (o, ex, ey, ez, cx, cy, cz, ux, uy, uz) => {
    let zx = ex - cx, zy = ey - cy, zz = ez - cz; let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    let xx = uy * zz - uz * zy, xy = uz * zx - ux * zz, xz = ux * zy - uy * zx; l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    o[0] = xx; o[1] = yx; o[2] = zx; o[3] = 0; o[4] = xy; o[5] = yy; o[6] = zy; o[7] = 0; o[8] = xz; o[9] = yz; o[10] = zz; o[11] = 0;
    o[12] = -(xx * ex + xy * ey + xz * ez); o[13] = -(yx * ex + yy * ey + yz * ez); o[14] = -(zx * ex + zy * ey + zz * ez); o[15] = 1; return o;
  };
  m4.mul = (o, a, b) => {
    for (let c = 0; c < 4; c++) {
      const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      o[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      o[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      o[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      o[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return o;
  };
  m4.invert = (o, a) => {
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3], a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7], a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11], a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; if (!det) return null; det = 1 / det;
    o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det; o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det; o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det; o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det; o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return o;
  };

  // 3x4 인스턴스 변환 (행 3개 × vec4). R = Ry(yaw)·Rx(pitch)·Rz(roll), 스케일 sx,sy,sz
  SG.trs = (o, i, x, y, z, yaw, pitch, roll, sx, sy, sz) => {
    const cy = Math.cos(yaw), sy_ = Math.sin(yaw), cp = Math.cos(pitch || 0), sp = Math.sin(pitch || 0), cr = Math.cos(roll || 0), sr = Math.sin(roll || 0);
    if (sx === undefined) sx = 1; if (sy === undefined) sy = sx; if (sz === undefined) sz = sx;
    // Ry*Rx
    const m00 = cy, m01 = sy_ * sp, m02 = sy_ * cp, m10 = 0, m11 = cp, m12 = -sp, m20 = -sy_, m21 = cy * sp, m22 = cy * cp;
    // *Rz
    const r00 = m00 * cr + m01 * sr, r01 = -m00 * sr + m01 * cr, r02 = m02;
    const r10 = m10 * cr + m11 * sr, r11 = -m10 * sr + m11 * cr, r12 = m12;
    const r20 = m20 * cr + m21 * sr, r21 = -m20 * sr + m21 * cr, r22 = m22;
    o[i] = r00 * sx; o[i + 1] = r01 * sy; o[i + 2] = r02 * sz; o[i + 3] = x;
    o[i + 4] = r10 * sx; o[i + 5] = r11 * sy; o[i + 6] = r12 * sz; o[i + 7] = y;
    o[i + 8] = r20 * sx; o[i + 9] = r21 * sy; o[i + 10] = r22 * sz; o[i + 11] = z;
  };
  // 부모(3x4) × 로컬 TRS → out(3x4)
  SG.trsMul = (o, oi, p, pi, x, y, z, yaw, pitch, roll, sx, sy, sz) => {
    const t = SG._tmp12; SG.trs(t, 0, x, y, z, yaw, pitch, roll, sx, sy, sz);
    for (let r = 0; r < 3; r++) {
      const a = p[pi + r * 4], b = p[pi + r * 4 + 1], c = p[pi + r * 4 + 2], d = p[pi + r * 4 + 3];
      o[oi + r * 4] = a * t[0] + b * t[4] + c * t[8];
      o[oi + r * 4 + 1] = a * t[1] + b * t[5] + c * t[9];
      o[oi + r * 4 + 2] = a * t[2] + b * t[6] + c * t[10];
      o[oi + r * 4 + 3] = a * t[3] + b * t[7] + c * t[11] + d;
    }
  };
  SG._tmp12 = new Float32Array(12);

  // 덩어리(수관) 기본 꼴: 점 14개, 면 24개 (바깥을 향하도록 미리 정렬)
  const BP = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, -1, 0], [0.7, 0.55, 0.7], [-0.7, 0.55, 0.7], [-0.7, 0.55, -0.7], [0.7, 0.55, -0.7], [0.75, -0.45, 0.75], [-0.75, -0.45, 0.75], [-0.75, -0.45, -0.75], [0.75, -0.45, -0.75]];
  const BF = [[0, 6, 9], [0, 7, 6], [0, 8, 7], [0, 9, 8], [1, 9, 6], [2, 6, 7], [3, 7, 8], [4, 8, 9], [1, 6, 10], [2, 10, 6], [2, 7, 11], [3, 11, 7], [3, 8, 12], [4, 12, 8], [4, 9, 13], [1, 13, 9], [1, 10, 13], [2, 11, 10], [3, 12, 11], [4, 13, 12], [5, 10, 11], [5, 11, 12], [5, 12, 13], [5, 13, 10]].map(t => {
    const a = BP[t[0]], b = BP[t[1]], c = BP[t[2]];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    return (nx * (a[0] + b[0] + c[0]) + ny * (a[1] + b[1] + c[1]) + nz * (a[2] + b[2] + c[2]) < 0) ? [t[0], t[2], t[1]] : t;
  });

  // ---------- 지오메트리 빌더 ----------
  // 정점 32바이트: pos f32x3 | nor i8x4 | uv f32x2 | col u8x4 | misc u8x4 (layer, mode, gloss, seed)
  class GB {
    constructor(cap) {
      this.cap = cap || 2048; this.n = 0;
      this.f = new Float32Array(this.cap * 5);
      this.b = new Uint8Array(this.cap * 12);
      this.io = []; this.id = []; this.ia = []; this.I = this.io;
      this.cr = 255; this.cg = 255; this.cb = 255; this.ca = 255;
      this.ml = 0; this.mm = 0; this.mg = 0; this.ms = 0;
      this.xf = false; this.tx = 0; this.ty = 0; this.tz = 0; this.tc = 1; this.ts = 0;
      this.min = [1e9, 1e9, 1e9]; this.max = [-1e9, -1e9, -1e9];
    }
    _grow() {
      this.cap *= 2;
      const f = new Float32Array(this.cap * 5); f.set(this.f); this.f = f;
      const b = new Uint8Array(this.cap * 12); b.set(this.b); this.b = b;
    }
    // 상태 설정 (체이닝)
    c(hex, a) { this.cr = (hex >> 16) & 255; this.cg = (hex >> 8) & 255; this.cb = hex & 255; this.ca = a === undefined ? 255 : a; return this; }
    lay(layer, mode, gloss, seed) { this.ml = layer || 0; this.mm = mode || 0; this.mg = gloss || 0; if (seed !== undefined) this.ms = seed; return this; }
    solid(hex, gloss) { this.ml = 0; this.mm = 0; this.mg = gloss || 0; return this.c(hex); }
    seed(s) { this.ms = s & 255; return this; }
    opaque() { this.I = this.io; return this; }
    decal() { this.I = this.id; return this; }
    add() { this.I = this.ia; return this; }
    at(x, y, z, yaw) { this.xf = true; this.tx = x; this.ty = y; this.tz = z; this.tc = Math.cos(yaw || 0); this.ts = Math.sin(yaw || 0); return this; }
    reset() { this.xf = false; return this; }

    v(x, y, z, nx, ny, nz, u, v) {
      if (this.n >= this.cap) this._grow();
      if (this.xf) {
        const c = this.tc, s = this.ts;
        const X = x * c + z * s + this.tx, Z = -x * s + z * c + this.tz; x = X; z = Z; y += this.ty;
        const NX = nx * c + nz * s, NZ = -nx * s + nz * c; nx = NX; nz = NZ;
      }
      const i = this.n, f = this.f, b = this.b, fi = i * 5, bi = i * 12;
      f[fi] = x; f[fi + 1] = y; f[fi + 2] = z; f[fi + 3] = u; f[fi + 4] = v;
      b[bi] = (nx * 127) & 255; b[bi + 1] = (ny * 127) & 255; b[bi + 2] = (nz * 127) & 255; b[bi + 3] = 0;
      b[bi + 4] = this.cr; b[bi + 5] = this.cg; b[bi + 6] = this.cb; b[bi + 7] = this.ca;
      b[bi + 8] = this.ml; b[bi + 9] = this.mm; b[bi + 10] = this.mg; b[bi + 11] = this.ms;
      const mn = this.min, mx = this.max;
      if (x < mn[0]) mn[0] = x; if (y < mn[1]) mn[1] = y; if (z < mn[2]) mn[2] = z;
      if (x > mx[0]) mx[0] = x; if (y > mx[1]) mx[1] = y; if (z > mx[2]) mx[2] = z;
      this.n++; return i;
    }
    // 사각형 a,b,c,d (앞에서 봤을 때 반시계). uv: a=(u0,v0) b=(u1,v0) c=(u1,v1) d=(u0,v1)
    quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, u0, v0, u1, v1) {
      if (u0 === undefined) { u0 = 0; v0 = 0; u1 = 1; v1 = 1; }
      const ux = bx - ax, uy = by - ay, uz = bz - az, vx = dx - ax, vy = dy - ay, vz = dz - az;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const i = this.v(ax, ay, az, nx, ny, nz, u0, v0);
      this.v(bx, by, bz, nx, ny, nz, u1, v0); this.v(cx, cy, cz, nx, ny, nz, u1, v1); this.v(dx, dy, dz, nx, ny, nz, u0, v1);
      this.I.push(i, i + 1, i + 2, i, i + 2, i + 3); return this;
    }
    tri(ax, ay, az, bx, by, bz, cx, cy, cz, ua, va, ub, vb, uc, vc) {
      const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const i = this.v(ax, ay, az, nx, ny, nz, ua || 0, va || 0);
      this.v(bx, by, bz, nx, ny, nz, ub || 0, vb || 0); this.v(cx, cy, cz, nx, ny, nz, uc || 0, vc || 0);
      this.I.push(i, i + 1, i + 2); return this;
    }
    // 수직 벽: (x0,z0)→(x1,z1) 진행 방향의 오른쪽이 앞면
    wall(x0, z0, x1, z1, y0, y1, u0, u1, v0, v1) {
      if (u0 === undefined) { u0 = 0; u1 = 1; v0 = 0; v1 = 1; }
      return this.quad(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y1, z0, u0, v0, u1, v1);
    }
    // 양면 벽
    wall2(x0, z0, x1, z1, y0, y1, u0, u1, v0, v1) { this.wall(x0, z0, x1, z1, y0, y1, u0, u1, v0, v1); return this.wall(x1, z1, x0, z0, y0, y1, u1, u0, v0, v1); }
    // 수평 면 (위를 향함). uv는 월드 좌표/스케일
    top(x0, z0, x1, z1, y, us, vs) {
      us = us || 0; vs = vs || us;
      if (us) return this.quad(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0, x0 / us, -z1 / vs, x1 / us, -z0 / vs);
      return this.quad(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0, 0, 0, 1, 1);
    }
    // 수평 면 + 직접 uv
    topUV(x0, z0, x1, z1, y, u0, v0, u1, v1) { return this.quad(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0, u0, v0, u1, v1); }
    bottom(x0, z0, x1, z1, y) { return this.quad(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1, 0, 0, 1, 1); }
    // 축 정렬 상자. faces 비트: 1 위, 2 아래, 4 +x, 8 -x, 16 +z, 32 -z
    box(x0, y0, z0, x1, y1, z1, faces) {
      if (faces === undefined) faces = 61;
      if (faces & 1) this.top(x0, z0, x1, z1, y1);
      if (faces & 2) this.bottom(x0, z0, x1, z1, y0);
      if (faces & 16) this.wall(x0, z1, x1, z1, y0, y1);
      if (faces & 4) this.wall(x1, z1, x1, z0, y0, y1);
      if (faces & 32) this.wall(x1, z0, x0, z0, y0, y1);
      if (faces & 8) this.wall(x0, z0, x0, z1, y0, y1);
      return this;
    }
    // 중심 기준 상자
    cbox(cx, cy, cz, w, h, d, faces) { return this.box(cx - w / 2, cy, cz - d / 2, cx + w / 2, cy + h, cz + d / 2, faces); }
    // 건물 외벽: 타일 텍스처(4x4 셀) 매핑. bay/fh = 셀의 월드 크기
    wallsRect(x0, z0, x1, z1, y0, y1, bay, fh, sides) {
      if (sides === undefined) sides = 15;
      const vo = (this.ms % 4) / 4, uo = ((this.ms >> 2) % 4) / 4;
      const fl = Math.max(1, Math.round((y1 - y0) / fh)) / 4;
      const bx = Math.max(1, Math.round((x1 - x0) / bay)) / 4, bz = Math.max(1, Math.round((z1 - z0) / bay)) / 4;
      if (sides & 1) this.wall(x0, z1, x1, z1, y0, y1, uo, uo + bx, vo, vo + fl);       // 남(+z)
      if (sides & 2) this.wall(x1, z1, x1, z0, y0, y1, uo + bx, uo + bx + bz, vo, vo + fl); // 동(+x)
      if (sides & 4) this.wall(x1, z0, x0, z0, y0, y1, uo + bx + bz, uo + 2 * bx + bz, vo, vo + fl); // 북(-z)
      if (sides & 8) this.wall(x0, z0, x0, z1, y0, y1, uo + 2 * bx + bz, uo + 2 * bx + 2 * bz, vo, vo + fl); // 서(-x)
      return this;
    }
    // 원기둥/원뿔대 (y축). r0 아래 반지름, r1 위 반지름
    cyl(cx, y0, cz, r0, h, seg, r1, caps) {
      if (r1 === undefined) r1 = r0; if (caps === undefined) caps = 1; seg = seg || 8;
      const y1 = y0 + h, ny = (r0 - r1) / (h || 1);
      const base = this.n;
      for (let i = 0; i <= seg; i++) {
        const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), l = Math.hypot(1, ny);
        this.v(cx + c * r0, y0, cz + s * r0, c / l, ny / l, s / l, i / seg, 0);
        this.v(cx + c * r1, y1, cz + s * r1, c / l, ny / l, s / l, i / seg, 1);
      }
      for (let i = 0; i < seg; i++) { const a = base + i * 2; this.I.push(a, a + 1, a + 3, a, a + 3, a + 2); }
      if ((caps & 1) && r1 > 0.001) {
        const c0 = this.v(cx, y1, cz, 0, 1, 0, 0.5, 0.5);
        for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; this.v(cx + Math.cos(a) * r1, y1, cz + Math.sin(a) * r1, 0, 1, 0, 0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5); }
        for (let i = 0; i < seg; i++) this.I.push(c0, c0 + 2 + i, c0 + 1 + i);
      }
      if (caps & 2) {
        const c0 = this.v(cx, y0, cz, 0, -1, 0, 0.5, 0.5);
        for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; this.v(cx + Math.cos(a) * r0, y0, cz + Math.sin(a) * r0, 0, -1, 0, 0.5, 0.5); }
        for (let i = 0; i < seg; i++) this.I.push(c0, c0 + 1 + i, c0 + 2 + i);
      }
      return this;
    }
    // 각진 원기둥 (면 단위 노멀)
    prism(cx, y0, cz, r0, h, seg, r1, rot) {
      if (r1 === undefined) r1 = r0; rot = rot || 0;
      const y1 = y0 + h;
      for (let i = 0; i < seg; i++) {
        const a0 = rot + i / seg * Math.PI * 2, a1 = rot + (i + 1) / seg * Math.PI * 2;
        const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        this.quad(cx + c1 * r0, y0, cz + s1 * r0, cx + c0 * r0, y0, cz + s0 * r0, cx + c0 * r1, y1, cz + s0 * r1, cx + c1 * r1, y1, cz + s1 * r1, i / seg, 0, (i + 1) / seg, 1);
        if (r1 > 0.001) this.tri(cx, y1, cz, cx + c1 * r1, y1, cz + s1 * r1, cx + c0 * r1, y1, cz + s0 * r1);
      }
      return this;
    }
    // 두 점 사이 사각 빔
    beam(ax, ay, az, bx, by, bz, t, t2) {
      t2 = t2 || t;
      let dx = bx - ax, dy = by - ay, dz = bz - az; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
      let ux = 0, uy = 1, uz = 0; if (Math.abs(dy) > 0.95) { ux = 1; uy = 0; }
      let rx = dy * uz - dz * uy, ry = dz * ux - dx * uz, rz = dx * uy - dy * ux; let rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl;
      ux = ry * dz - rz * dy; uy = rz * dx - rx * dz; uz = rx * dy - ry * dx;
      const h = t / 2, h2 = t2 / 2;
      const P = (px, py, pz, sr, su) => [px + rx * sr * h + ux * su * h2, py + ry * sr * h + uy * su * h2, pz + rz * sr * h + uz * su * h2];
      const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (let i = 0; i < 4; i++) {
        const c0 = cs[i], c1 = cs[(i + 1) % 4];
        const a0 = P(ax, ay, az, c0[0], c0[1]), a1 = P(ax, ay, az, c1[0], c1[1]), b0 = P(bx, by, bz, c0[0], c0[1]), b1 = P(bx, by, bz, c1[0], c1[1]);
        this.quad(a1[0], a1[1], a1[2], a0[0], a0[1], a0[2], b0[0], b0[1], b0[2], b1[0], b1[1], b1[2], 0, 0, 1, 1);
      }
      return this;
    }
    // 저폴리 덩어리(나무 수관 등): 8면체 변형. sy = 세로 비율
    blob(cx, cy, cz, r, sy, jitter, seedv) {
      sy = sy || 1; jitter = jitter || 0;
      const P = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, -1, 0], [0.7, 0.55, 0.7], [-0.7, 0.55, 0.7], [-0.7, 0.55, -0.7], [0.7, 0.55, -0.7], [0.75, -0.45, 0.75], [-0.75, -0.45, 0.75], [-0.75, -0.45, -0.75], [0.75, -0.45, -0.75]];
      const F = [[0, 6, 9], [0, 7, 6], [0, 8, 7], [0, 9, 8], [1, 9, 6], [2, 6, 7], [3, 7, 8], [4, 8, 9], [1, 6, 10], [2, 10, 6], [2, 7, 11], [3, 11, 7], [3, 8, 12], [4, 12, 8], [4, 9, 13], [1, 13, 9], [1, 10, 13], [2, 11, 10], [3, 12, 11], [4, 13, 12], [5, 10, 11], [5, 11, 12], [5, 12, 13], [5, 13, 10]];
      const V = P.map((p, i) => { const j = 1 + (SG.hash(i * 7 + (seedv | 0), 31) - 0.5) * jitter; return [cx + p[0] * r * j, cy + p[1] * r * sy * j, cz + p[2] * r * j]; });
      for (const t of F) {
        let a = V[t[0]], b = V[t[1]], c = V[t[2]];
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const ox = (a[0] + b[0] + c[0]) / 3 - cx, oy = (a[1] + b[1] + c[1]) / 3 - cy, oz = (a[2] + b[2] + c[2]) / 3 - cz;
        if (nx * ox + ny * oy + nz * oz < 0) { const s = b; b = c; c = s; }
        this.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      }
      return this;
    }
    // 가벼운 덩어리: 정점 14개 공유 (셰이더의 FLAT 모드로 면 노멀을 만든다)
    blobS(cx, cy, cz, r, sy, jitter, seedv) {
      sy = sy || 1; jitter = jitter || 0; const base = this.n;
      for (let i = 0; i < 14; i++) {
        const p = BP[i], j = 1 + (SG.hash(i * 7 + (seedv | 0), 31) - 0.5) * jitter, l = Math.hypot(p[0], p[1], p[2]);
        this.v(cx + p[0] * r * j, cy + p[1] * r * sy * j, cz + p[2] * r * j, p[0] / l, p[1] / l, p[2] / l, 0, 0);
      }
      for (let k = 0; k < BF.length; k++) { const t = BF[k]; this.I.push(base + t[0], base + t[1], base + t[2]); }
      return this;
    }
    // 지붕: 박공(맞배) 지붕. 용마루가 x방향(axis=0) 또는 z방향(axis=1)
    gable(x0, z0, x1, z1, y, h, axis, uvs) {
      const s = uvs || 2;
      if (!axis) {
        const zm = (z0 + z1) / 2, sl = Math.hypot(zm - z0, h);
        this.quad(x0, y, z1, x1, y, z1, x1, y + h, zm, x0, y + h, zm, x0 / s, 0, x1 / s, sl / s);
        this.quad(x1, y, z0, x0, y, z0, x0, y + h, zm, x1, y + h, zm, x1 / s, 0, x0 / s, sl / s);
        this.tri(x0, y, z0, x0, y, z1, x0, y + h, zm); this.tri(x1, y, z1, x1, y, z0, x1, y + h, zm);
      } else {
        const xm = (x0 + x1) / 2, sl = Math.hypot(xm - x0, h);
        this.quad(x1, y, z1, x1, y, z0, xm, y + h, z0, xm, y + h, z1, z1 / s, 0, z0 / s, sl / s);
        this.quad(x0, y, z0, x0, y, z1, xm, y + h, z1, xm, y + h, z0, z0 / s, 0, z1 / s, sl / s);
        this.tri(x0, y, z1, x1, y, z1, xm, y + h, z1); this.tri(x1, y, z0, x0, y, z0, xm, y + h, z0);
      }
      return this;
    }
    // 완성: 인터리브 버퍼
    bake() {
      const n = this.n, buf = new ArrayBuffer(n * 32), F = new Float32Array(buf), B = new Uint8Array(buf), f = this.f, b = this.b;
      for (let i = 0; i < n; i++) {
        const o = i * 8, fi = i * 5, bo = i * 32, bi = i * 12;
        F[o] = f[fi]; F[o + 1] = f[fi + 1]; F[o + 2] = f[fi + 2];
        B[bo + 12] = b[bi]; B[bo + 13] = b[bi + 1]; B[bo + 14] = b[bi + 2]; B[bo + 15] = 0;
        F[o + 4] = f[fi + 3]; F[o + 5] = f[fi + 4];
        B[bo + 24] = b[bi + 4]; B[bo + 25] = b[bi + 5]; B[bo + 26] = b[bi + 6]; B[bo + 27] = b[bi + 7];
        B[bo + 28] = b[bi + 8]; B[bo + 29] = b[bi + 9]; B[bo + 30] = b[bi + 10]; B[bo + 31] = b[bi + 11];
      }
      const idx = new Uint32Array(this.io.length + this.id.length + this.ia.length);
      idx.set(this.io, 0); idx.set(this.id, this.io.length); idx.set(this.ia, this.io.length + this.id.length);
      return { n, buf, idx, nO: this.io.length, nD: this.id.length, nA: this.ia.length, min: this.min, max: this.max };
    }
  }
  SG.GB = GB;

  // 텍스처 레이어 모드
  SG.MODE = { PLAIN: 0, FACADE: 1, SIGN: 2, LED: 3, SHOP: 5, HEAD: 6, TAIL: 7, SIRA: 8, SIRB: 9, NIGHT: 10, LAMP: 11, FLAT: 12 };
})();
