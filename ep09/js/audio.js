/* 효과음: 전부 Web Audio 로 그 자리에서 합성한다 (음원 파일 없음). */
(function () {
  'use strict';
  const T = window.T;
  let ac = null, master = null, noiseBuf = null, muted = false;
  const loops = {};

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.9;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 5;
    master.connect(comp); comp.connect(ac.destination);
    // 흰 소음 2초
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // 계속 깔리는 소리: 지글지글 / 튀김 / 스프 / 후드 팬
    loops.sizzle = makeLoop([['highpass', 2600, 0.5], ['bandpass', 5600, 0.6]], 22, 0.75);
    loops.fry = makeLoop([['bandpass', 1300, 0.7], ['highpass', 500, 0.5]], 34, 0.9);
    loops.soup = makeLoop([['lowpass', 420, 2.5]], 7, 1.0);
    loops.hood = makeLoop([['lowpass', 140, 0.7]], 0, 0);
    loops.hood.target = 0.10;
  }

  // 소음 → 필터들 → (느린 소음으로 흔들리는) 볼륨. 지글거림의 불규칙함을 만든다.
  function makeLoop(filters, wobbleHz, wobbleDepth) {
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    let node = src;
    for (const [type, f, q] of filters) {
      const bq = ac.createBiquadFilter(); bq.type = type; bq.frequency.value = f; bq.Q.value = q;
      node.connect(bq); node = bq;
    }
    const am = ac.createGain(); am.gain.value = 1;
    const out = ac.createGain(); out.gain.value = 0;
    node.connect(am); am.connect(out); out.connect(master);
    if (wobbleHz > 0) {
      const w = ac.createBufferSource(); w.buffer = noiseBuf; w.loop = true; w.playbackRate.value = 0.37;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = wobbleHz;
      const depth = ac.createGain(); depth.gain.value = wobbleDepth * 18;
      w.connect(lp); lp.connect(depth); depth.connect(am.gain); w.start();
    }
    src.start();
    return { out, target: 0 };
  }

  function setLoop(name, level) { if (loops[name]) loops[name].target = level; }
  function update() {
    if (!ac) return;
    for (const k in loops) {
      const l = loops[k];
      l.out.gain.setTargetAtTime(l.target, ac.currentTime, 0.12);
    }
  }

  function tone(freq, dur, o) {
    if (!ac) return;
    o = o || {};
    const t0 = ac.currentTime + (o.delay || 0);
    const osc = ac.createOscillator(); osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    const g = ac.createGain(); const v = o.vol == null ? 0.2 : o.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + (o.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.03);
  }

  function noise(dur, o) {
    if (!ac) return;
    o = o || {};
    const t0 = ac.currentTime + (o.delay || 0);
    const src = ac.createBufferSource(); src.buffer = noiseBuf;
    src.playbackRate.value = o.rate || 1;
    const bq = ac.createBiquadFilter(); bq.type = o.type || 'bandpass';
    bq.frequency.setValueAtTime(o.f || 3000, t0);
    if (o.to) bq.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    bq.Q.value = o.q == null ? 1 : o.q;
    const g = ac.createGain(); const v = o.vol == null ? 0.25 : o.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + (o.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bq); bq.connect(g); g.connect(master);
    src.start(t0, Math.random() * 1.2); src.stop(t0 + dur + 0.03);
  }

  const bell = (f, vol, delay) => {
    tone(f, 0.7, { vol, delay }); tone(f * 2.76, 0.35, { vol: vol * 0.35, delay }); tone(f * 5.4, 0.18, { vol: vol * 0.15, delay });
  };

  const sfx = {
    click() { tone(660, 0.06, { type: 'triangle', vol: 0.12 }); },
    pick() { noise(0.07, { f: 1800, q: 0.8, vol: 0.12 }); },
    // 철판에 올릴 때: 툭 + 치이익
    place() { tone(150, 0.09, { to: 70, vol: 0.2 }); noise(0.5, { type: 'highpass', f: 3800, vol: 0.2, attack: 0.02 }); },
    drop() { tone(190, 0.08, { to: 90, vol: 0.16 }); noise(0.06, { f: 900, vol: 0.1 }); },
    flip() {
      noise(0.13, { f: 900, to: 3600, q: 1.2, vol: 0.16 });
      tone(2100, 0.05, { type: 'square', vol: 0.04, delay: 0.02 });
      noise(0.55, { type: 'highpass', f: 4200, vol: 0.24, delay: 0.1, attack: 0.02 });
    },
    scrape() { noise(0.28, { f: 2600, to: 900, q: 4, vol: 0.22 }); tone(1500, 0.2, { type: 'sawtooth', to: 700, vol: 0.03 }); },
    pour() { noise(0.4, { f: 700, to: 300, q: 2.5, vol: 0.2 }); noise(0.9, { type: 'highpass', f: 3400, vol: 0.3, delay: 0.08, attack: 0.05 }); },
    squirt() { noise(0.2, { f: 500, to: 1500, q: 5, vol: 0.3 }); tone(210, 0.16, { type: 'sawtooth', to: 120, vol: 0.05 }); },
    butter() { noise(0.22, { f: 1500, to: 2600, q: 0.9, vol: 0.1 }); noise(0.5, { type: 'highpass', f: 4500, vol: 0.14, delay: 0.05, attack: 0.04 }); },
    wrap() { for (let i = 0; i < 5; i++) noise(0.05, { type: 'highpass', f: 3000 + Math.random() * 3000, vol: 0.16, delay: i * 0.045 }); },
    print() { for (let i = 0; i < 9; i++) tone(1250 + (i % 2) * 180, 0.03, { type: 'square', vol: 0.05, delay: i * 0.05 }); noise(0.5, { f: 2400, q: 3, vol: 0.05 }); },
    tear() { noise(0.16, { type: 'highpass', f: 2500, to: 6000, vol: 0.28 }); },
    order() { bell(1318, 0.16, 0); bell(1046, 0.16, 0.14); },
    cash() { bell(1568, 0.18, 0); bell(2093, 0.2, 0.09); noise(0.12, { type: 'highpass', f: 6000, vol: 0.1, delay: 0.02 }); },
    perfect() { [1046, 1318, 1568, 2093].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.13, delay: i * 0.06 })); },
    buzz() { tone(150, 0.26, { type: 'square', vol: 0.16 }); tone(111, 0.26, { type: 'square', vol: 0.14, delay: 0.02 }); },
    nope() { tone(300, 0.07, { type: 'triangle', vol: 0.13 }); tone(240, 0.1, { type: 'triangle', vol: 0.13, delay: 0.07 }); },
    burn() { noise(0.7, { type: 'highpass', f: 2000, to: 800, vol: 0.2 }); tone(880, 0.09, { type: 'square', vol: 0.07 }); tone(880, 0.09, { type: 'square', vol: 0.07, delay: 0.15 }); },
    // 타기 직전 경고: 굽는 소리 위로 또렷이 들려야 한다 (삑삑)
    warn() { tone(1180, 0.13, { type: 'square', vol: 0.13 }); tone(1180, 0.13, { type: 'square', vol: 0.13, delay: 0.15 }); },
    splash() { noise(0.6, { f: 1500, to: 600, q: 0.8, vol: 0.3, attack: 0.02 }); },
    basket() { tone(1700, 0.06, { type: 'triangle', vol: 0.1 }); tone(2300, 0.08, { type: 'triangle', vol: 0.07, delay: 0.04 }); noise(0.3, { f: 2000, vol: 0.14, delay: 0.03 }); },
    stir() { noise(0.12, { f: 420, q: 3, vol: 0.14 }); tone(520, 0.03, { type: 'triangle', vol: 0.05 }); },
    ladle() { noise(0.35, { f: 600, to: 320, q: 3, vol: 0.22 }); },
    trash() { noise(0.18, { f: 300, q: 1, vol: 0.3 }); tone(90, 0.14, { to: 55, vol: 0.2 }); },
    rider() {
      tone(72, 0.5, { type: 'sawtooth', to: 46, vol: 0.09 }); tone(145, 0.5, { type: 'square', to: 92, vol: 0.03 });
      bell(1760, 0.1, 0.42); bell(1396, 0.1, 0.58);
    },
    fail() { tone(392, 0.2, { type: 'triangle', vol: 0.16 }); tone(311, 0.2, { type: 'triangle', vol: 0.16, delay: 0.17 }); tone(233, 0.4, { type: 'triangle', vol: 0.16, delay: 0.34 }); },
    tick() { tone(1400, 0.035, { type: 'square', vol: 0.05 }); },
    rush() { [523, 659, 784].forEach((f, i) => tone(f, 0.12, { type: 'square', vol: 0.06, delay: i * 0.08 })); },
    start() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, { type: 'triangle', vol: 0.14, delay: i * 0.09 })); },
    end() { tone(2300, 0.5, { type: 'square', vol: 0.07 }); tone(2380, 0.5, { type: 'square', vol: 0.07 }); noise(0.5, { type: 'highpass', f: 5000, vol: 0.05 }); },
    grade(n) { for (let i = 0; i <= n; i++) tone(392 * Math.pow(1.122, i * 2), 0.2, { type: 'triangle', vol: 0.13, delay: 0.5 + i * 0.09 }); },
    crackle() { noise(0.03, { type: 'highpass', f: 3000 + Math.random() * 4000, vol: 0.05 + Math.random() * 0.08 }); }
  };

  T.audio = {
    init, update, setLoop, sfx,
    play(name, a) { if (ac && !muted && sfx[name]) sfx[name](a); },
    get muted() { return muted; },
    setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, ac.currentTime, 0.03); },
    suspend() { if (ac && ac.state === 'running') ac.suspend(); },
    resume() { if (ac && ac.state === 'suspended') ac.resume(); }
  };
})();
