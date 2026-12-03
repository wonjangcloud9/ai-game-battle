/* 남대문시장 호떡 철판. 무쇠의 기름막과 반죽의 익은 면을 게임 안에서 그린다. */
(function () {
  'use strict';
  const SG = window.SG, width = 720, height = 252, radius = 77;
  const surfaces = new WeakMap(), tau = 2 * Math.PI;
  const limit = SG.clamp, mix = SG.lerp;

  function ellipse(g, x, y, rx, ry, angle = 0) {
    g.beginPath(); g.ellipse(x, y, rx, ry, angle, 0, tau); g.fill();
  }
  function gradient(g, x, y, ex, ey, stops) {
    const fill = g.createLinearGradient(x, y, ex, ey);
    stops.forEach(([position, color]) => fill.addColorStop(position, color));
    return fill;
  }
  function curve(g, x, y, cx, cy, ex, ey) {
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(cx, cy, ex, ey); g.stroke();
  }
  function layer(w, h) {
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    return canvas;
  }
  function rivet(g, x, y, r) {
    g.fillStyle = '#333832'; ellipse(g, x, y + .8, r + .7, r + .4);
    g.fillStyle = gradient(g, x, y - r, x + 1, y + r, [[0, '#e0d9c0'], [.43, '#92998b'], [1, '#52554c']]);
    ellipse(g, x, y, r, r); g.strokeStyle = '#57584f'; g.lineWidth = .85;
    curve(g, x - r * .54, y + .35, x, y, x + r * .54, y - .35);
  }
  function spatula(g) {
    g.save(); g.translate(375, 170); g.rotate(-.32);
    g.fillStyle = 'rgba(5,9,8,.4)'; ellipse(g, 3, -19, 22, 36, -.04);
    g.fillStyle = gradient(g, -23, -4, 20, -32, [[0, '#6a7067'], [.25, '#9eaa9d'], [.53, '#d5d2b5'], [.7, '#acafa1'], [1, '#78857c']]);
    g.beginPath(); g.moveTo(-6, 2); g.quadraticCurveTo(-12, -6, -22, -11);
    g.lineTo(-24, -40); g.quadraticCurveTo(-24, -46, -18, -47);
    g.quadraticCurveTo(0, -51, 18, -47); g.quadraticCurveTo(24, -46, 24, -40);
    g.lineTo(22, -11); g.quadraticCurveTo(11, -6, 6, 2); g.closePath(); g.fill();
    g.lineCap = 'round'; g.lineWidth = 2.5; g.strokeStyle = '#525b52';
    for (const x of [-11, 0, 11]) curve(g, x, -36, x, -26, x * .85, -17);
    g.strokeStyle = '#dedcc4'; g.lineWidth = 1.2; curve(g, -20, -44, 0, -49, 20, -44);
    g.fillStyle = gradient(g, -4, 0, 4, 0, [[0, '#889083'], [.6, '#d5d1b7'], [1, '#787f72']]);
    g.fillRect(-3.8, -.5, 7.6, 32);
    g.fillStyle = gradient(g, -7, 0, 7, 0, [[0, '#694534'], [.25, '#aa7351'], [.6, '#a26846'], [1, '#5f3b2b']]);
    g.beginPath(); g.roundRect(-6.8, 22, 13.6, 79, 4); g.fill();
    g.strokeStyle = '#bd865d'; g.lineWidth = .7; curve(g, -3.7, 29, -1, 57, -3, 91);
    rivet(g, .5, 33, 1.7); rivet(g, .5, 78, 1.7); g.restore();
  }
  function cooktop(w, h) {
    const canvas = layer(w, h), g = canvas.getContext('2d'), random = SG.rng(4091);
    g.scale(w / width, h / height);
    g.fillStyle = gradient(g, 0, 0, 0, height, [[0, '#d7cfaa'], [.014, '#777f70'], [.036, '#484d43'], [.06, '#9b9d83'], [.9, '#565b50'], [.94, '#7b8476'], [.969, '#c4c5a7'], [.98, '#7b8473'], [1, '#555f54']]);
    g.fillRect(0, 0, width, height);
    for (let i = 0; i < 270; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,244,205,.14)' : 'rgba(32,46,42,.16)';
      g.fillRect(random() * width, random() * height, 3 + random() * 44, .45);
    }
    g.save(); g.beginPath(); g.roundRect(8, 8, width - 16, height - 22, 12); g.clip();
    const iron = g.createRadialGradient(165, 51, 8, 311, 122, 450);
    iron.addColorStop(0, '#4a4c40'); iron.addColorStop(.45, '#323b34'); iron.addColorStop(1, '#202825');
    g.fillStyle = iron; g.fillRect(0, 0, width, height);
    for (let i = 0; i < 14500; i++) {
      g.fillStyle = i % 3 ? 'rgba(205,201,169,.082)' : 'rgba(12,16,14,.20)';
      const grain = .48 + random() * 1.2; g.fillRect(random() * width, random() * height, grain, grain * .67);
    }
    for (const x of [width * .25, width * .75]) {
      const oily = g.createRadialGradient(x - 8, 115, 9, x, 119, 103);
      oily.addColorStop(0, 'rgba(19,24,19,.52)'); oily.addColorStop(.78, 'rgba(29,28,19,.39)'); oily.addColorStop(1, 'rgba(35,34,24,0)');
      g.fillStyle = oily; ellipse(g, x, 119, 119, 99);
      for (let i = 0; i < 46; i++) {
        const r = 59 + random() * 32, a = random() * tau;
        g.lineWidth = .4 + random() * .65; g.strokeStyle = i % 4 ? 'rgba(173,154,107,.13)' : 'rgba(16,20,14,.35)';
        g.beginPath(); g.ellipse(x, 120, r * 1.09, r, -.1, a, a + .08 + random() * .85); g.stroke();
      }
    }
    for (let i = 0; i < 68; i++) {
      const x = 12 + random() * 692, y = 16 + random() * 211, r = .68 + random() ** 2 * 2.8;
      g.fillStyle = 'rgba(18,22,17,.58)'; ellipse(g, x, y, r * 1.18, r);
      g.fillStyle = 'rgba(212,204,143,.44)'; ellipse(g, x - r * .27, y - r * .36, r * .46, r * .17, -.31);
    }
    g.restore(); rivet(g, 18, 15, 2); rivet(g, 702, 15, 2); rivet(g, 18, 232, 2); rivet(g, 702, 232, 2);
    spatula(g); return canvas;
  }
  function outline(g, seed) {
    g.beginPath();
    for (let i = 0; i <= 96; i++) {
      const a = tau * i / 96, r = radius + 1.6 * Math.sin(a * 3 + seed) + 1.1 * Math.cos(a * 5 - seed) + .85 * Math.cos(a * 7 + .7);
      const x = Math.cos(a) * r * 1.04, y = Math.sin(a) * r * .94;
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.closePath();
  }
  const crust = [[0,[246,224,172]], [.44,[239,205,141]], [.78,[225,166,92]], [1.06,[208,136,65]], [1.3,[164,97,48]], [1.42,[80,56,42]]];
  function crustColor(heat, light) {
    const i = crust.findIndex(([h]) => h >= heat), hi = i < 0 ? crust.length - 1 : Math.max(1, i);
    const [t0, from] = crust[hi - 1], [t1, to] = crust[hi], f = limit((heat - t0) / (t1 - t0), 0, 1);
    return 'rgb(' + from.map((c, k) => Math.round(limit(mix(c, to[k], f) + light, 0, 255))).join(',') + ')';
  }
  const spriteSize = 182;
  function dough(density, heat, vegetable, seed) {
    const size = Math.ceil(spriteSize * density), canvas = layer(size, size), g = canvas.getContext('2d');
    const random = SG.rng(seed), brown = limit((heat - .14) / .94, 0, 1);
    g.translate(size / 2, size / 2); g.scale(size / spriteSize, size / spriteSize);
    outline(g, seed); g.clip();
    const base = g.createRadialGradient(-19, -24, 2, -3, -4, radius * 1.07);
    for (const [t, light] of [[0,19], [.49,10], [.77,-8], [.86,-15], [.94,9], [1,-29]]) base.addColorStop(t, crustColor(heat, light));
    g.fillStyle = base; g.fillRect(-90, -90, 180, 180);
    // 잘 눌린 부분에만 넓은 갈색 얼룩이 번지고 높은 반죽 가장자리는 밝게 남는다.
    for (let i = 0; i < 48; i++) {
      const a = random() * tau, r = Math.sqrt(random()) * radius * .86, x = r * Math.cos(a), y = r * Math.sin(a) * .9;
      const wide = 5 + random() ** 1.3 * 24, flat = .58 + random() * .39;
      const mark = g.createRadialGradient(x, y, .3, x, y, wide);
      mark.addColorStop(0, 'rgba(107,54,28,' + (.04 + brown * .38) + ')');
      mark.addColorStop(.56, 'rgba(137,69,30,' + (.02 + brown * .23) + ')'); mark.addColorStop(1, 'rgba(121,70,33,0)');
      g.save(); g.translate(0, y * (1 - flat)); g.scale(1, flat); g.fillStyle = mark;
      ellipse(g, x, y, wide, wide); g.restore();
    }
    for (let i = 0; i < 460; i++) {
      const a = random() * tau, r = Math.sqrt(random()) * radius * .98, x = Math.cos(a) * r * 1.03, y = Math.sin(a) * r * .91, s = .28 + random() ** 2 * 1.67;
      g.fillStyle = i % 4 === 0 ? 'rgba(255,237,182,.40)' : 'rgba(99,49,26,' + (.05 + brown * .39) + ')';
      ellipse(g, x, y, s * 1.22, s * .71, random() * 2);
    }
    for (let i = 0; i < 25; i++) {
      const a = random() * tau, r = radius * Math.sqrt(random()) * .84, x = Math.cos(a) * r, y = Math.sin(a) * r * .95;
      const long = 1 + random() * (vegetable ? 5 : 2.5);
      g.lineCap = 'round'; g.lineWidth = vegetable ? 1.65 : 1.2;
      g.strokeStyle = vegetable ? (i % 3 ? '#656f3f' : '#859448') : 'rgba(122,62,23,.57)';
      curve(g, x, y, x + long, y - 2.5, x + long * 1.4, y - 1.05);
    }
    g.lineWidth = 1.35; g.strokeStyle = 'rgba(255,232,175,.59)';
    curve(g, -54, -44, -34, -67, -6, -68);
    return canvas;
  }
  function vapour(g, x, y, time, heat, seed, burnt) {
    for (let i = 0; i < 3; i++) {
      const phase = (time * .52 + i * .37 + seed) % 1, sway = Math.sin(time * 2 + i) * 3;
      const px = x + (i - 1) * 28 + sway, py = y - radius * .63 - phase * 27;
      g.lineWidth = burnt ? 1.9 : 1.3; g.lineCap = 'round';
      const opacity = Math.sin(phase * Math.PI) * (burnt ? .42 : .12 + .16 * heat);
      g.strokeStyle = 'rgba(238,233,210,' + opacity + ')';
      g.beginPath(); g.moveTo(px, py); g.bezierCurveTo(px - 6, py - 6, px + 5, py - 9, px + 1 + sway, py - 18); g.stroke();
    }
  }
  function placePan(g, pan, i, time, cache, density) {
    if (!pan || pan.stage === 'empty') return;
    const burnt = pan.stage === 'burnt', second = pan.stage === 'second';
    const heat = limit(Number(pan.heat) || 0, 0, 1.4), first = Number(pan.firstHeat) || 0;
    const toast = burnt ? 1.42 : second ? Math.max(first, mix(first, heat, .5)) : heat;
    const amount = Math.round(toast * 24) / 24, veg = pan.order?.kind === 'vegetable';
    const seed = 143 + i * 23 + (second || burnt ? 211 : 0), key = [seed, amount, veg].join('/');
    if (cache[i]?.key !== key) cache[i] = {key, sprite: dough(density, amount, veg, seed)};
    const x = width * (.25 + i * .5), y = 121 + i * 2;
    const age = time - (pan.touchedAt ?? -5), flip = second && age >= 0 && age < .42 ? age / .42 : 1;
    const arc = Math.sin(Math.PI * flip), radiusX = radius * (1.08 - arc * .06);
    g.fillStyle = 'rgba(12,16,12,.52)'; ellipse(g, x + 2, y + 4 + arc * 3, radiusX, radius * .95);
    for (let j = 0; j < 8; j++) {
      const beat = (time * .69 + j * .31 + i * .24) % 1, a = j * 2.4 + Math.sin(j * 5.1) * .1;
      const px = x + Math.cos(a) * (radius * 1.06 + beat * 3), py = y + Math.sin(a) * (radius * .97 + beat * 3);
      g.strokeStyle = 'rgba(235,208,137,' + Math.sin(Math.PI * beat) * (.15 + heat * .2) + ')'; g.lineWidth = .65;
      g.beginPath(); g.ellipse(px, py, .8 + beat * 1.75, .62 + beat * .8, 0, 0, tau); g.stroke();
    }
    g.save(); g.translate(x, y - arc * 12); g.rotate(arc * (i ? -.09 : .09));
    g.scale(1, flip < 1 ? Math.max(.09, Math.abs(Math.cos(Math.PI * flip))) : 1);
    g.drawImage(cache[i].sprite, -spriteSize / 2, -spriteSize / 2, spriteSize, spriteSize); g.restore();
    if (heat > .12 || second || burnt) vapour(g, x, y, time, heat, i * .12, burnt);
  }
  SG.hotteokArt = {draw(canvas, pans, time) {
    const cssW = canvas.clientWidth || canvas.width || width;
    const cssH = canvas.clientHeight || cssW * height / width;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(cssW * dpr)), h = Math.max(1, Math.round(cssH * dpr));
    let cache = surfaces.get(canvas);
    if (!cache || cache.w !== w || cache.h !== h) {
      canvas.width = w; canvas.height = h;
      cache = {w, h, plate: cooktop(w, h), pans: []}; surfaces.set(canvas, cache);
    }
    const g = canvas.getContext('2d'); g.setTransform(w / width, 0, 0, h / height, 0, 0);
    g.drawImage(cache.plate, 0, 0, width, height);
    for (let i = 0; i < 2; i++) placePan(g, pans[i], i, Math.max(0, time || 0), cache.pans, Math.max(w / width, h / height));
  }};
})();
