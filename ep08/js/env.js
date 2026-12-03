/* 빨리빨리 서울 — env: 낮밤 주기, 해·달, 하늘색, 도시 조명 */
(function () {
  'use strict';
  const SG = window.SG, lerp = SG.lerp, clamp = SG.clamp, smooth = SG.smooth;
  const E = SG.env = { tod: 17.4, day: 1, rate: 1 / 60, skip: 0, real: 0 };   // rate: 현실 1초당 게임 시간(시)

  // 시간대별 분위기 (선형 HDR 값)
  const N0 = { zen: [0.010, 0.018, 0.050], hor: [0.050, 0.058, 0.115], sun: [0.075, 0.105, 0.20], sky: [0.040, 0.056, 0.115], gnd: [0.034, 0.034, 0.046], fog: [0.042, 0.050, 0.090], cloud: [0.065, 0.075, 0.13], disc: [0, 0, 0], night: 1, stars: 1, sunset: 0, exp: 1.22, fogD: 0.00030 };
  const KEYS = [
    Object.assign({ t: 0, lit: 0.26 }, N0), Object.assign({ t: 2.5, lit: 0.13 }, N0), Object.assign({ t: 4.9, lit: 0.12 }, N0),
    { t: 5.9, zen: [0.07, 0.12, 0.30], hor: [0.80, 0.45, 0.30], sun: [1.5, 0.72, 0.34], sky: [0.17, 0.19, 0.30], gnd: [0.09, 0.08, 0.09], fog: [0.52, 0.38, 0.35], cloud: [0.95, 0.62, 0.52], disc: [1.0, 0.55, 0.25], night: 0.55, stars: 0.2, sunset: 1, exp: 1.1, fogD: 0.00042, lit: 0.22 },
    { t: 7.3, zen: [0.10, 0.28, 0.62], hor: [0.62, 0.73, 0.88], sun: [2.6, 2.2, 1.7], sky: [0.34, 0.44, 0.62], gnd: [0.20, 0.19, 0.17], fog: [0.60, 0.70, 0.86], cloud: [1.0, 0.97, 0.93], disc: [1.0, 0.86, 0.62], night: 0, stars: 0, sunset: 0.22, exp: 0.95, fogD: 0.00034, lit: 0.18 },
    { t: 12, zen: [0.065, 0.23, 0.66], hor: [0.54, 0.71, 0.93], sun: [3.1, 2.95, 2.7], sky: [0.40, 0.52, 0.74], gnd: [0.24, 0.23, 0.21], fog: [0.56, 0.70, 0.91], cloud: [1, 1, 1], disc: [1.0, 0.95, 0.85], night: 0, stars: 0, sunset: 0, exp: 0.9, fogD: 0.00027, lit: 0.06 },
    { t: 16.4, zen: [0.07, 0.23, 0.63], hor: [0.60, 0.70, 0.86], sun: [3.1, 2.8, 2.3], sky: [0.39, 0.49, 0.68], gnd: [0.24, 0.22, 0.20], fog: [0.60, 0.69, 0.84], cloud: [1, 0.98, 0.94], disc: [1.0, 0.9, 0.7], night: 0, stars: 0, sunset: 0.1, exp: 0.9, fogD: 0.00028, lit: 0.08 },
    { t: 18.2, zen: [0.085, 0.21, 0.52], hor: [0.88, 0.62, 0.40], sun: [3.0, 1.85, 0.95], sky: [0.36, 0.37, 0.50], gnd: [0.22, 0.18, 0.15], fog: [0.72, 0.58, 0.47], cloud: [1.0, 0.80, 0.60], disc: [1.0, 0.68, 0.33], night: 0.1, stars: 0, sunset: 0.85, exp: 0.96, fogD: 0.00031, lit: 0.3 },
    { t: 19.15, zen: [0.065, 0.11, 0.33], hor: [0.98, 0.45, 0.24], sun: [1.7, 0.66, 0.28], sky: [0.22, 0.20, 0.32], gnd: [0.13, 0.10, 0.11], fog: [0.62, 0.36, 0.30], cloud: [0.95, 0.50, 0.40], disc: [1.0, 0.45, 0.2], night: 0.55, stars: 0.15, sunset: 1, exp: 1.08, fogD: 0.00034, lit: 0.5 },
    { t: 19.9, zen: [0.024, 0.04, 0.13], hor: [0.32, 0.20, 0.26], sun: [0.10, 0.12, 0.22], sky: [0.075, 0.085, 0.165], gnd: [0.045, 0.042, 0.055], fog: [0.15, 0.115, 0.175], cloud: [0.26, 0.18, 0.24], disc: [0.5, 0.18, 0.08], night: 0.92, stars: 0.6, sunset: 0.55, exp: 1.18, fogD: 0.00031, lit: 0.62 },
    Object.assign({ t: 20.8, lit: 0.62 }, N0), Object.assign({ t: 22.5, lit: 0.5 }, N0), Object.assign({ t: 24, lit: 0.26 }, N0)
  ];
  const V3 = ['zen', 'hor', 'sun', 'sky', 'gnd', 'fog', 'cloud', 'disc'], S1 = ['night', 'stars', 'sunset', 'exp', 'fogD', 'lit'];
  const cur = {}; for (const k of V3) cur[k] = [0, 0, 0];
  const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; };

  E.sunVec = function (tod, out) {
    const ph = (tod - 6.2) / 13.0 * Math.PI, c = Math.cos(ph), s = Math.sin(ph);
    out[0] = c; out[1] = s * 0.80; out[2] = s * 0.60 + 0.12; return norm(out);
  };
  E.moonVec = function (tod, out) {
    const ph = ((tod - 18.6 + 24) % 24) / 13.2 * Math.PI, c = Math.cos(ph), s = Math.sin(ph);
    out[0] = c * 0.8 - 0.25; out[1] = s * 0.74; out[2] = -s * 0.5 - 0.3; return norm(out);
  };
  const _s = [0, 1, 0], _m = [0, 1, 0];
  E.update = function (dt) {
    E.real += dt;
    let adv = dt * E.rate;
    if (E.skip > 0) { const q = Math.min(E.skip, dt * 2.4); E.skip -= q; adv += q; }
    E.tod += adv; if (E.tod >= 24) { E.tod -= 24; E.day++; }
    E.apply();
  };
  E.apply = function () {
    const e = SG.gfx.env, tod = E.tod;
    let k = 0; while (k < KEYS.length - 2 && KEYS[k + 1].t <= tod) k++;
    const a = KEYS[k], b = KEYS[k + 1], u = smooth(0, 1, clamp((tod - a.t) / (b.t - a.t), 0, 1));
    for (const n of V3) { const o = cur[n], p = a[n], q = b[n]; o[0] = lerp(p[0], q[0], u); o[1] = lerp(p[1], q[1], u); o[2] = lerp(p[2], q[2], u); }
    for (const n of S1) cur[n] = lerp(a[n], b[n], u);
    E.sunVec(tod, _s); E.moonVec(tod, _m);
    const useSun = _s[1] > 0.03, src = useSun ? _s : _m;
    const ld = e.sunDir; ld[0] = src[0]; ld[1] = Math.max(src[1], 0.16); ld[2] = src[2]; norm(ld);
    e.sunPos = _s; e.moonPos = _m;
    e.sunCol = cur.sun; e.skyCol = cur.sky; e.gndCol = cur.gnd; e.zenith = cur.zen; e.horizon = cur.hor; e.fogCol = cur.fog; e.cloudCol = cur.cloud; e.sunDisc = cur.disc;
    const n = cur.night;
    e.night = n; e.stars = cur.stars; e.sunset = cur.sunset; e.fog = cur.fogD; e.lit = cur.lit; e.time = E.real;
    e.exposure = cur.exp * (E.expoMul || 1);
    e.shadowK = useSun ? clamp((_s[1] - 0.02) * 9, 0, 1) : 0;
    e.winGain = 1.25 * smooth(0.2, 0.8, n); e.signGain = 1.2 * smooth(0.2, 0.7, n); e.poolGain = 1.0 * smooth(0.3, 0.9, n);
    e.glowGain = smooth(0.3, 0.8, n); e.shopLit = smooth(0.15, 0.6, n); e.cityGlow = 0.10 * n;
    e.glowCol[0] = 1.0; e.glowCol[1] = 0.62; e.glowCol[2] = 0.32;
    e.bloom = lerp(0.34, 0.95, n); e.bloomTh = lerp(2.7, 0.72, n);   // 낮에는 햇빛 받은 흰 면이 번지지 않게 문턱을 높인다
    e.clouds = 0.44 + 0.08 * Math.sin(E.day * 1.7 + tod * 0.21);
    E.night = n; E.isNight = n > 0.5;
  };
  E.timeStr = function () {
    const h = Math.floor(E.tod), m = Math.floor((E.tod - h) * 60);
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  };
  E.phase = function () { const t = E.tod; return t < 5 ? '밤' : t < 7 ? '새벽' : t < 11 ? '아침' : t < 14 ? '낮' : t < 17.5 ? '오후' : t < 19.6 ? '노을' : t < 22 ? '저녁' : '밤'; };
  E.skipHours = function (h) { E.skip += h; };
})();
