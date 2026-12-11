/* 솔솔 카드놀이 — 소리. 녹음 파일 없이 Web Audio로 그 자리에서 만들어요. */
(function (root) {
  'use strict';

  let ctx = null, out = null, echo = null, nbuf = null, on = true, armed = false;

  function boot() {
    if (!armed || !on) return null;
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.connect(ctx.destination);
    out = ctx.createGain(); out.gain.value = 0.85; out.connect(comp);
    // 종소리에 쓰는 짧은 메아리
    const d = ctx.createDelay(1), fb = ctx.createGain(), lp = ctx.createBiquadFilter();
    d.delayTime.value = 0.21; fb.gain.value = 0.32; lp.type = 'lowpass'; lp.frequency.value = 2600;
    echo = ctx.createGain(); echo.gain.value = 0.3;
    echo.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(out);
    const n = ctx.sampleRate, b = ctx.createBuffer(1, n, n), ch = b.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = Math.random() * 2 - 1;
    nbuf = b;
    return ctx;
  }

  /* 종이 스치는 소리: 걸러 낸 잡음 */
  function hiss(o) {
    const c = boot();
    if (!c) return;
    const t = c.currentTime + (o.t || 0), src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = nbuf; f.type = 'bandpass'; f.Q.value = o.q || 1.2;
    f.frequency.setValueAtTime(o.f, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(f); f.connect(g); g.connect(out);
    src.start(t, Math.random() * 0.5, o.dur + 0.05);
  }

  /* 음이 있는 소리 */
  function ping(o) {
    const c = boot();
    if (!c) return;
    const t = c.currentTime + (o.t || 0), osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.gain, t + (o.a || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    osc.connect(g); g.connect(out);
    if (o.wet) g.connect(echo);
    osc.start(t); osc.stop(t + o.dur + 0.05);
  }

  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const STEP = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];   // A부터 K까지 올라가는 5음 음계

  const api = {
    unlock() { armed = true; boot(); },
    setEnabled(v) { on = !!v; },
    pick() { hiss({ dur: 0.035, f: 3400, gain: 0.1, q: 0.8 }); },
    place() { hiss({ dur: 0.06, f: 2600, f1: 900, gain: 0.3 }); ping({ f: 150, f1: 70, dur: 0.07, gain: 0.26 }); },
    flip() { hiss({ dur: 0.1, f: 800, f1: 3600, gain: 0.2, q: 1.5 }); },
    draw() { hiss({ dur: 0.08, f: 1500, f1: 3200, gain: 0.2 }); ping({ f: 190, f1: 90, dur: 0.05, gain: 0.12 }); },
    recycle() { for (let i = 0; i < 4; i++) hiss({ t: i * 0.045, dur: 0.06, f: 2800 - i * 400, f1: 1200, gain: 0.16 }); },
    deal() { hiss({ dur: 0.045, f: 2200, f1: 1200, gain: 0.15 }); },
    undo() { hiss({ dur: 0.11, f: 3000, f1: 700, gain: 0.2 }); ping({ f: 420, f1: 260, dur: 0.1, gain: 0.08, type: 'triangle' }); },
    invalid() { ping({ f: 140, f1: 95, dur: 0.12, gain: 0.22, type: 'triangle' }); ping({ t: 0.07, f: 110, f1: 80, dur: 0.12, gain: 0.18, type: 'triangle' }); },
    found(rank) {
      const m = 67 + STEP[rank];
      hiss({ dur: 0.05, f: 2400, f1: 1000, gain: 0.16 });
      ping({ f: hz(m), dur: 0.5, gain: 0.2, type: 'triangle', wet: 1 });
      ping({ f: hz(m + 12), dur: 0.3, gain: 0.06, wet: 1 });
    },
    hint() { ping({ f: hz(79), dur: 0.3, gain: 0.13, wet: 1 }); ping({ t: 0.11, f: hz(86), dur: 0.4, gain: 0.13, wet: 1 }); },
    click() { ping({ f: 660, f1: 520, dur: 0.04, gain: 0.08, type: 'triangle' }); },
    /* 승리 팡파르: 직접 지은 짧은 가락 (사장조) */
    win() {
      const B = 0.15;
      const lead = [[67, 0, 1], [71, 1, 1], [74, 2, 1], [79, 3, 1], [76, 4, 1], [79, 5, 1], [84, 6, 2], [83, 8, 1], [81, 9, 1], [79, 10, 1], [81, 11, 1], [83, 12, 1], [86, 13, 1], [91, 14, 7]];
      const pad = [[55, 0, 4], [62, 0, 4], [60, 4, 4], [64, 4, 4], [62, 8, 4], [66, 8, 4], [62, 12, 2], [69, 12, 2], [43, 14, 8], [55, 14, 8], [62, 14, 8], [67, 14, 8], [71, 14, 8], [74, 14, 8]];
      lead.forEach(n => {
        ping({ t: n[1] * B, f: hz(n[0]), dur: n[2] * B + 0.28, gain: 0.19, type: 'triangle', wet: 1 });
        ping({ t: n[1] * B, f: hz(n[0] + 12), dur: n[2] * B + 0.12, gain: 0.05, wet: 1 });
      });
      pad.forEach(n => ping({ t: n[1] * B, f: hz(n[0]), dur: n[2] * B + 0.4, gain: 0.085, a: 0.03 }));
      const sparkle = [79, 83, 86, 91, 95, 98];
      for (let i = 0; i < 14; i++) ping({ t: 14 * B + 0.1 + i * 0.11, f: hz(sparkle[(Math.random() * 6) | 0]), dur: 0.35, gain: 0.05, wet: 1 });
    }
  };

  (root.SS = root.SS || {}).Audio = api;
})(window);
