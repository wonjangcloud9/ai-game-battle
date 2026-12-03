/* 빨리빨리 서울 — audio: 모든 소리를 WebAudio로 즉석 합성한다 (효과음·엔진·사이렌·환경음·라디오 음악). 음원 파일은 하나도 없다 */
(function () {
  'use strict';
  const SG = window.SG, G = SG.gfx, C = SG.city, E = SG.env, V = SG.veh, clamp = SG.clamp;
  const Au = SG.audio = { ctx: null, vol: 0.7, station: 1, paused: false, on: false };
  let ctx = null, I = null, Pl = null;
  let master, busSfx, busMus, busEng, busAmb, revIn, noiseBuf, dly, musLP, instBus, drumBus, padBus, leadBus, ana = null;
  let L = {};
  const N2F = n => 440 * Math.pow(2, (n - 69) / 12);

  // ---------- 그래프 ----------
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const biq = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 0.7; if (to) b.connect(to); return b; };
  const panner = to => { if (!ctx.createStereoPanner) { const g = gain(1, to); g.pan = { setTargetAtTime() { }, value: 0 }; return g; } const p = ctx.createStereoPanner(); p.connect(to); return p; };
  function build(c) {
    ctx = c; L = {};
    master = gain(Au.vol);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 20; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.22;
    master.connect(comp); comp.connect(ctx.destination);
    busSfx = gain(0.85, master); busEng = gain(0.75, master); busAmb = gain(0.7, master); busMus = gain(0, master);
    // 잡음 버퍼 (2초)
    const n = Math.floor(ctx.sampleRate * 2); noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
    { const d = noiseBuf.getChannelData(0); let s = 22222; for (let i = 0; i < n; i++) { s = (Math.imul(s, 1103515245) + 12345) | 0; d[i] = ((s >>> 8) & 0xffff) / 32768 - 1; } }
    // 잔향 (합성 임펄스)
    { const len = Math.floor(ctx.sampleRate * 1.7), ir = ctx.createBuffer(2, len, ctx.sampleRate); let s = 777;
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) { s = (Math.imul(s, 1664525) + 1013904223) | 0; d[i] = (((s >>> 8) & 0xffff) / 32768 - 1) * Math.pow(1 - i / len, 2.8); } }
      const cv = ctx.createConvolver(); cv.buffer = ir; revIn = gain(1, cv); cv.connect(gain(0.32, master)); }
    // 음악 버스
    musLP = biq('lowpass', 16000, 0.5, busMus);
    instBus = gain(1, musLP); drumBus = gain(1, musLP); padBus = gain(1, musLP); leadBus = gain(1, musLP);
    { const s = gain(0.22, revIn); instBus.connect(s); padBus.connect(s); const s2 = gain(0.3, revIn); leadBus.connect(s2); const s3 = gain(0.06, revIn); drumBus.connect(s3); }
    dly = ctx.createDelay(1.2); dly.delayTime.value = 0.4; { const fb = gain(0.3, dly), snd = gain(0.3, dly); dly.connect(fb); leadBus.connect(snd); dly.connect(biq('lowpass', 2600, 0.5, musLP)); }
  }
  function loops() {
    const n = L.noise = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true; n.start();
    // 엔진: 톱니파 + 한 옥타브 아래 사각파 → 저역 필터
    L.eG = gain(0, busEng); L.eF = biq('lowpass', 400, 1.4, L.eG); L.eRev = gain(0.03, revIn); L.eG.connect(L.eRev);
    L.e1 = ctx.createOscillator(); L.e1.type = 'sawtooth'; L.e1.frequency.value = 50; L.e1.connect(L.eF);
    L.e2 = ctx.createOscillator(); L.e2.type = 'square'; L.e2.frequency.value = 25; L.e2.connect(gain(0.45, L.eF));
    L.e3 = ctx.createOscillator(); L.e3.type = 'sawtooth'; L.e3.frequency.value = 75.4; L.e3.connect(gain(0.3, L.eF));
    L.e1.start(); L.e2.start(); L.e3.start();
    L.rG = gain(0, busEng); L.rF = biq('bandpass', 700, 0.5, L.rG); n.connect(L.rF);          // 노면·바람
    L.sG = gain(0, busEng); L.sF = biq('bandpass', 1500, 3.2, L.sG); n.connect(L.sF);         // 타이어 미끄러짐
    // 사이렌
    L.siP = panner(busSfx); L.siG = gain(0, L.siP); L.siF = biq('lowpass', 1700, 0.8, L.siG);
    L.si = ctx.createOscillator(); L.si.type = 'sawtooth'; L.si.frequency.value = 780; L.si.connect(L.siF);
    L.siL = ctx.createOscillator(); L.siL.type = 'triangle'; L.siL.frequency.value = 0.66; L.siLG = gain(190); L.siL.connect(L.siLG); L.siLG.connect(L.si.frequency);
    L.si.start(); L.siL.start(); L.siG.connect(gain(0.25, revIn));
    // 헬리콥터
    L.hP = panner(busSfx); L.hG = gain(0, L.hP); L.hA = gain(0.5, L.hG); L.hF = biq('lowpass', 240, 0.8, L.hA); n.connect(L.hF);
    L.hL = ctx.createOscillator(); L.hL.type = 'sawtooth'; L.hL.frequency.value = 13; L.hL.connect(gain(0.5, L.hA.gain)); L.hL.start();
    // 객차 주행륜의 저음과 와이어의 마찰음.
    L.cableG=gain(0,busAmb);L.cableMotor=ctx.createOscillator();
    L.cableMotor.type='triangle';L.cableMotor.frequency.value=64;
    L.cableMotor.connect(L.cableG);L.cableMotor.start();
    n.connect(biq('bandpass',720,.85,gain(.48,L.cableG)));
    // 환경: 도시 웅성임 / 강물 / 주변 차 소리
    L.cG = gain(0, busAmb); n.connect(biq('lowpass', 300, 0.6, L.cG));
    L.wG = gain(0, busAmb); L.wF = biq('bandpass', 520, 0.9, L.wG); n.connect(L.wF);
    L.wL = ctx.createOscillator(); L.wL.frequency.value = 0.17; L.wL.connect(gain(160, L.wF.frequency)); L.wL.start();
    L.tG = gain(0, busAmb); n.connect(biq('bandpass', 230, 0.6, L.tG));
    if (ctx.createAnalyser) { ana = ctx.createAnalyser(); ana.fftSize = 1024; master.connect(ana); }
  }
  function create() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC || ctx) return;
    try { build(new AC()); loops(); Au.ctx = ctx; } catch (e) { ctx = null; Au.ctx = null; if (window.console) console.warn('audio off', e); }
  }
  function unlock() {
    if (!ctx) create();
    if (ctx && ctx.state === 'suspended' && !Au.paused && !document.hidden) { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => { }); } catch (e) { } }
  }

  // ---------- 기본 음원 ----------
  function osc(dest, type, f0, t, dur, vol, o) {
    o = o || {};
    const ac = dest.context;
    const os = ac.createOscillator(), g = ac.createGain(); os.type = type; os.frequency.setValueAtTime(f0, t);
    if (o.f1) os.frequency.exponentialRampToValueAtTime(o.f1, t + (o.ft || dur));
    if (o.det) os.detune.value = o.det;
    const a = o.a || 0.004, r = o.r || 0.05, d = Math.max(dur, a + 0.004);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a);
    if (o.dec !== undefined) g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * o.dec), t + d); else g.gain.setValueAtTime(vol, t + d);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + r);
    let nd = os;
    if (o.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.lp, t); if (o.lp1) f.frequency.exponentialRampToValueAtTime(o.lp1, t + (o.lpt || d)); f.Q.value = o.q || 0.7; os.connect(f); nd = f; }
    nd.connect(g); g.connect(dest); os.start(t); os.stop(t + d + r + 0.03);
    if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = o.vibF || 5.4; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(o.vib, t + Math.min(0.25, d)); l.connect(lg); lg.connect(os.detune); l.start(t); l.stop(t + d + r + 0.03); }
    return os;
  }
  function noise(dest, t, dur, vol, type, f0, q, f1, a) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; s.loop = true;
    f.type = type; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur); f.Q.value = q || 0.7;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (a || 0.003)); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, (a || 0.003) + 0.01));
    s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  function bell(dest, t, f, vol, dur) {
    osc(dest, 'sine', f, t, 0.01, vol, { a: 0.003, r: dur });
    osc(dest, 'sine', f * 2.76, t, 0.01, vol * 0.22, { a: 0.003, r: dur * 0.45 });
  }

  // ---------- 효과음 ----------
  const SFX = {
    ui(t, o) { osc(o, 'triangle', 990, t, 0.03, 0.2, { r: 0.05 }); },
    deny(t, o) { osc(o, 'square', 196, t, 0.07, 0.12, { lp: 900 }); osc(o, 'square', 156, t + 0.1, 0.11, 0.12, { lp: 900 }); },
    door(t, o) { noise(o, t, 0.09, 0.5, 'lowpass', 420, 0.7); osc(o, 'sine', 110, t, 0.03, 0.4, { f1: 60, ft: 0.08, r: 0.09 }); },
    jump(t, o) { osc(o, 'sine', 260, t, 0.06, 0.1, { f1: 430, r: 0.06 }); },
    step(t, o) { noise(o, t, 0.05, 0.16, 'bandpass', 620 + Math.random() * 520, 1.3); },
    paperRub(t,o) {
      const edge=1240+Math.random()*510;
      noise(o,t,.105,.14,'bandpass',edge,.86,edge*.68,.014);
      noise(o,t+.016,.06,.045,'highpass',3200,1.3,2100,.025);
    },
    splash(t, o) { noise(o, t, 0.9, 0.7, 'bandpass', 1900, 0.6, 320, 0.01); noise(o, t + 0.05, 0.5, 0.3, 'highpass', 3000, 0.7); },
    horn(t, o) { osc(o, 'sawtooth', 392, t, 0.36, 0.15, { lp: 1900, a: 0.012, r: 0.06 }); osc(o, 'sawtooth', 494, t, 0.36, 0.13, { lp: 1900, a: 0.012, r: 0.06 }); },
    honk(t, o) { const f = 330 + Math.random() * 120; osc(o, 'sawtooth', f, t, 0.26, 0.2, { lp: 1700, a: 0.01, r: 0.05 }); osc(o, 'sawtooth', f * 1.26, t, 0.26, 0.17, { lp: 1700, a: 0.01, r: 0.05 }); },
    yelp(t, o) { const f = 380 + Math.random() * 200; osc(o, 'sawtooth', f, t, 0.1, 0.16, { f1: f * 1.35, lp: 1500, a: 0.01, r: 0.08 }); },
    cash(t, o) { noise(o, t, 0.04, 0.18, 'highpass', 5000, 0.7); bell(o, t + 0.02, 1568, 0.2, 0.3); bell(o, t + 0.1, 2093, 0.22, 0.5); },
    start(t, o) { [523, 659, 784].forEach((f, k) => osc(o, 'triangle', f, t + k * 0.08, 0.07, 0.2, { r: 0.12 })); },
    drop(t, o) { noise(o, t, 0.08, 0.4, 'lowpass', 500, 0.7); bell(o, t + 0.06, 880, 0.2, 0.3); bell(o, t + 0.16, 1175, 0.2, 0.45); },
    win(t, o) { [523, 659, 784, 1047, 1319].forEach((f, k) => { bell(o, t + k * 0.1, f, 0.2, k === 4 ? 0.9 : 0.3); osc(o, 'triangle', f / 2, t + k * 0.1, 0.09, 0.12, { r: 0.15 }); }); },
    fail(t, o) { osc(o, 'triangle', 392, t, 0.16, 0.2, { r: 0.1 }); osc(o, 'triangle', 311, t + 0.19, 0.16, 0.2, { r: 0.1 }); osc(o, 'triangle', 233, t + 0.38, 0.3, 0.22, { r: 0.25 }); },
    beep(t, o) { osc(o, 'square', 660, t, 0.1, 0.11, { lp: 2400, r: 0.06 }); },
    go(t, o) { osc(o, 'square', 1320, t, 0.36, 0.12, { lp: 3600, r: 0.2 }); osc(o, 'square', 660, t, 0.36, 0.08, { lp: 2400, r: 0.2 }); },
    cp(t, o) { bell(o, t, 988, 0.18, 0.2); bell(o, t + 0.07, 1319, 0.2, 0.4); },
    badge(t, o) { [1175, 1480, 1760, 2349].forEach((f, k) => bell(o, t + k * 0.06, f, 0.15, 0.5)); },
    cableBell(t,o){ bell(o,t,782,.16,.55); bell(o,t+.22,983,.13,.65); },
    subway(t, o) { [659, 880, 784, 1047].forEach((f, k) => bell(o, t + k * 0.17, f, 0.2, 0.7)); },
    metroDoors(t,o) { noise(o,t,.29,.21,'bandpass',1750,.8,560,.045);noise(o,t+.24,.085,.25,'lowpass',410); },
    alert(t, o) { osc(o, 'square', 740, t, 0.08, 0.09, { lp: 2600 }); osc(o, 'square', 587, t + 0.11, 0.12, 0.09, { lp: 2600 }); },
    wanted(t, o) { const os = osc(o, 'sawtooth', 520, t, 0.62, 0.12, { lp: 2200, a: 0.02, r: 0.1 }); os.frequency.exponentialRampToValueAtTime(1150, t + 0.3); os.frequency.exponentialRampToValueAtTime(560, t + 0.62); },
    escape(t, o) { [392, 494, 587, 784].forEach((f, k) => bell(o, t + k * 0.09, f, 0.16, 0.5)); },
    bust(t, o) { for (let k = 0; k < 2; k++) { osc(o, 'sine', 2850, t + k * 0.36, 0.24, 0.09, { a: 0.01, r: 0.05 }); osc(o, 'sine', 2879, t + k * 0.36, 0.24, 0.09, { a: 0.01, r: 0.05 }); } },
    shutter(t, o) { noise(o, t, 0.03, 0.5, 'highpass', 2500, 0.7); noise(o, t + 0.07, 0.04, 0.4, 'bandpass', 1800, 2); },
    marketDish(t, o) {
      const rim = 1240 + Math.random() * 190;
      for (const [delay, gain] of [[0,.15],[.17,.085]]) {
        bell(o, t + delay, rim, gain, .12);
        noise(o, t + delay, .028, gain, 'bandpass', 2200, 1.5);
      }
    },
    marketSteam(t, o) {
      noise(o, t, .72, .25, 'bandpass', 2600, .8, 1350, .14);
      noise(o, t + .045, .17, .17, 'highpass', 3900, .7, 2300, .04);
    },
    busDoor(t,o) {
      noise(o,t,.43,.23,'bandpass',1250,.7,470,.05);noise(o,t+.35,.09,.20,'lowpass',360,.8);
    },
    busCard(t,o) {
      osc(o,'sine',1160,t,.055,.18,{r:.025});osc(o,'sine',1535,t+.078,.095,.20,{r:.045});
    },
    busRequest(t,o) {
      bell(o,t,985,.18,.32);bell(o,t+.21,1370,.24,.41);
    },
    griddleFry(t,o) {
      noise(o,t,.36,.23,'highpass',3100,.7,1750,.013);
      for(const d of [.05,.17,.24])noise(o,t+d,.03,.15,'bandpass',3900,1.1);
    },
    griddleHiss(t,o,intensity) {
      noise(o,t,.72,.09+.035*intensity,'bandpass',2050,.85,3200,.10);
      noise(o,t+.16,.029,.09,'highpass',3900,.8);
    },
    griddleFlip(t,o) {
      noise(o,t,.13,.24,'bandpass',1350,1.3,3300,.025);
      bell(o,t+.09,1740,.08,.11);noise(o,t+.14,.23,.20,'highpass',2700,.7);
    },
    marketPaper(t, o) {
      for (const [delay, duration, freq] of [[0,.075,3200],[.09,.12,3950],[.26,.065,2700]]) {
        noise(o, t + delay, duration, .25, 'bandpass', freq, 1.2, freq*.55, .011);
      }
    },
    crash(t, o, k) { k = k || 0.5; noise(o, t, 0.16 + k * 0.3, 0.9, 'lowpass', 1400, 0.7, 180); noise(o, t, 0.07, 0.5 * k, 'bandpass', 2300 + Math.random() * 900, 3.5); osc(o, 'sine', 95, t, 0.03, 0.7, { f1: 42, ft: 0.12, r: 0.14 }); },
    cricket(t, o) { const f = 4300 + Math.random() * 500; for (let k = 0; k < 3; k++) osc(o, 'sine', f, t + k * 0.075, 0.03, 0.05, { a: 0.008, r: 0.02 }); }
  };
  const REV = { horn: 0.25, honk: 0.3, win: 0.3, badge: 0.4, subway: 0.5, splash: 0.25, crash: 0.2, cash: 0.2, escape: 0.3, bust: 0.25, yelp: 0.2 };
  const lastT = {};
  const _sp = [1, 0];
  function spatial(x, z, k, range, falloff = 16) {
    const kk = k === undefined ? 1 : k;
    if (x === undefined || x === null) { _sp[0] = kk; _sp[1] = 0; return _sp; }
    const c = G.cam, me = Pl && SG.app.state === 'play' && !SG.app.free, lx = me ? Pl.x : c.x, lz = me ? Pl.z : c.z;
    const dx = x - lx, dz = z - lz, d = Math.hypot(dx, dz), R = range || 110; if (d > R) return null;
    let fx = c.tx - c.x, fz = c.tz - c.z; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
    _sp[0] = kk / (1 + (d / falloff) * (d / falloff)) * (1 - d / R); _sp[1] = d < 1 ? 0 : clamp((dx * -fz + dz * fx) / d, -1, 1) * 0.75;
    return _sp;
  }
  function outNode(g, pan, send) {
    const n = ctx.createGain(); n.gain.value = g; let tail = n;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; n.connect(p); tail = p; }
    tail.connect(busSfx); if (send) { const s = ctx.createGain(); s.gain.value = send; tail.connect(s); s.connect(revIn); }
    return n;
  }
  // 청계천 소리수첩. 물살의 층, 돌을 밟는 짧은 충격과 반사음, 두 새의 휘파람을 각각 합성한다.
  const streamNames=['streamWater','streamStone','streamBirds'];
  const streamBuffers=new Map(), sampleRate=22050, sampleSeconds=2.4, tau=2*Math.PI;
  function streamBuffer(name){
    if(streamBuffers.has(name))return streamBuffers.get(name);
    const buf=ctx.createBuffer(1,Math.round(sampleRate*sampleSeconds),sampleRate),d=buf.getChannelData(0);
    const random=SG.rng(14189+streamNames.indexOf(name)*477),n=d.length;
    function mix(start,duration,sample){
      const offset=Math.round(start*sampleRate),count=Math.min(n-offset,Math.ceil(duration*sampleRate));
      for(let i=0;i<count;i++)d[offset+i]+=sample(i/sampleRate);
    }
    if(name==='streamWater'){
      let current=0,foam=0;
      for(let i=0;i<n;i++){
        const t=i/sampleRate,white=random()*2-1;
        current+=.08*(white-current);foam+=.58*(white-foam);
        d[i]=current*(.44+.08*Math.sin(tau*.69*t))+(foam-current)*(.135+.042*Math.sin(tau*1.36*t+.6));
      }
      for(let t=.07;t<2.3;t+=random.range(.05,.13)){
        const f=random.range(430,1130),a=random.range(.035,.083);
        mix(t,.105,s=>a*Math.sin(tau*f*(s+2.4*s*s))*Math.exp(-s*52)*Math.min(1,s*390));
      }
    }else if(name==='streamStone'){
      for(const [t,f,volume] of [[.17,183,.43],[.81,157,.33],[1.48,194,.40]]){
        const count=Math.ceil(.31*sampleRate),tap=new Float32Array(count);
        for(let i=0;i<count;i++){
          const s=i/sampleRate,impact=(random()*2-1)*Math.exp(-s*198);
          tap[i]=volume*Math.min(1,s*660)*(.73*impact+Math.exp(-s*29)*(.62*Math.sin(tau*f*s)+.24*Math.sin(tau*f*2.67*s))+.09*Math.sin(3720*s)*Math.exp(-s*13));
        }
        for(const [delay,level] of [[0,1],[.084,.35],[.146,.20],[.249,.105],[.337,.054]]){
          const start=Math.round((t+delay)*sampleRate);
          for(let i=0;i<count && start+i<n;i++)d[start+i]+=tap[i]*level;
        }
      }
    }else{
      for(const [start,duration,from,to,volume] of [[.12,.21,2150,3430,.21],[.41,.13,3100,2530,.17],
        [.76,.23,1810,2610,.11],[1.22,.19,2220,3310,.20],[1.47,.16,3180,2460,.17],[1.85,.24,1850,2720,.12]]){
        let phase=0;
        mix(start,duration,s=>{
          const u=s/duration,env=Math.sin(Math.PI*u)**1.5;
          phase+=tau*(from+(to-from)*u+74*Math.sin(tau*s*24))/sampleRate;
          return volume*env*(Math.sin(phase)+.11*Math.sin(2*phase));
        });
      }
    }
    // 녹음 양끝의 페이드까지 버퍼에 보관해 현장과 수첩에서 동일한 소리를 듣는다.
    for(let i=0;i<n;i++)d[i]*=Math.min(1,i/(.065*sampleRate),(n-1-i)/(.12*sampleRate));
    streamBuffers.set(name,buf);return buf;
  }
  let streamVoice=null,nextStreamAmb=0;
  function stopStream(now){
    if(!streamVoice)return;
    const {source,fader}=streamVoice;
    fader.gain.cancelScheduledValues(now);fader.gain.setTargetAtTime(0,now,.005);
    source.stop(now+.025);streamVoice=null;
  }
  Au.stopStream=function(){
    if(!ctx)return;
    stopStream(ctx.currentTime);nextStreamAmb=ctx.currentTime+3;
  };
  function playStream(name,x,z,volume,ambient){
    const now=ctx.currentTime,sp=spatial(x,z,volume,ambient?24:85);
    if(!sp||sp[0]<.002)return;
    // 실제 버퍼는 한 번만 계산한다. 교체할 때는 이전 음의 꼬리가 끝난 직후 새 음을 시작한다.
    const buffer=streamBuffer(name),start=now+(streamVoice?.03:.004);
    stopStream(now);
    const pan=panner(ambient?busAmb:busSfx),fader=gain(sp[0],pan),source=ctx.createBufferSource();
    pan.pan.value=sp[1];source.buffer=buffer;source.connect(fader);
    const voice={source,fader,pan,x,z,volume,ambient};
    streamVoice=voice;
    source.onended=()=>{source.disconnect();fader.disconnect();pan.disconnect();if(streamVoice===voice)streamVoice=null;};
    source.start(start);
    nextStreamAmb=start+sampleSeconds+(ambient?4.7:2.5);
  }
  function streamTick(now){
    const listener=SG.app.free?G.cam:Pl;
    if(streamVoice?.ambient){
      const {x,z,volume,fader,pan}=streamVoice,sp=spatial(x,z,volume,24);
      if(!sp || !Au.vol || Pl.veh || !SG.stream.contains(listener.x,listener.z)){stopStream(now);return;}
      fader.gain.setTargetAtTime(sp[0],now,.12);pan.pan.setTargetAtTime(sp[1],now,.12);return;
    }
    if(streamVoice || now<nextStreamAmb || Pl.veh || !Au.vol || !SG.stream.contains(listener.x,listener.z))return;
    // 버들쉼터 새는 낮에만 지저귄다. 수첩에 담은 소리는 밤에도 들을 수 있다.
    for(const [i,spot] of SG.stream.spots.entries()){
      if(i===2&&(E.tod<5.5||E.tod>=19.5))continue;
      if(Math.hypot(listener.x-spot.x,listener.z-spot.z)<20){
        playStream(streamNames[i],spot.x,spot.z,i===0?.31:.23,true);break;
      }
    }
  }
  // 세 분수에 각각 다른 음높이와 좌우 위치를 준다.
  Au.waterBeat=function(downbeat){
    if(!ctx||ctx.state!=='running'||Au.paused)return;
    const out=outNode(.30,0,.06),t=ctx.currentTime+.003;
    osc(out,'sine',downbeat?128:680,t,.045,downbeat ? .18 : .065,{f1:downbeat?75:450,dec:.07,r:.04});
  };
  Au.waterNote=function(lane,accent){
    if(!ctx||ctx.state!=='running'||Au.paused)return;
    const hz=[293.66,369.99,440][lane],t=ctx.currentTime+.003;
    const out=outNode(accent ? .55 : .27,(lane-1)*.6,.19);
    osc(out,'sine',hz,t,.27,.22,{dec:.08,r:.18});
    osc(out,'sine',hz*2.01,t,.09,.06,{dec:.02,r:.08});
    noise(out,t,.13,.052,'bandpass',1500+lane*240,1.4,640,.012);
  };
  Au.sfx = function (name, x, z, k) {
    if (!ctx || ctx.state !== 'running') return;
    if(streamNames.includes(name)){playStream(name,x,z,k===undefined?1:k,false);return;}
    if (!SFX[name]) return;
    const now = ctx.currentTime; if (now - (lastT[name] || -1) < 0.035) return;
    const sp = spatial(x, z, name === 'crash' ? clamp(0.35 + (k || 0.5), 0, 1.2) : k); if (!sp || sp[0] < 0.004) return;
    lastT[name] = now;
    try { SFX[name](now + 0.004, outNode(sp[0], sp[1], REV[name] || 0), k); } catch (e) { }
  };
  let lastCrash = -1;
  function onHit(a, b, imp) {
    if (!ctx || imp < 1.3 || SG.app.state !== 'play') return;
    const pv = Pl && Pl.veh, mine = a === pv || b === pv, now = ctx.currentTime;
    if (now - lastCrash < (mine ? 0.1 : 0.3)) return; lastCrash = now;
    Au.sfx('crash', mine ? undefined : a.x, mine ? undefined : a.z, clamp(imp / 14, 0.12, 1));
  }

  // ---------- 라디오: 직접 지은 곡을 즉석에서 연주 ----------
  const CH = { M7: [0, 4, 7, 11], m7: [0, 3, 7, 10], d7: [0, 4, 7, 10], m9: [0, 3, 7, 10, 14], M9: [0, 4, 7, 11, 14], m: [0, 3, 7, 12], M: [0, 4, 7, 12] };
  const ST = Au.stations = [
    { id: 0, name: '한강 FM 96.3', sub: '시티팝 드라이브', bpm: 108, sw: 0, key: 65, scale: [0, 2, 4, 7, 9],
      prog: [[58, 'M7'], [60, 'd7'], [57, 'm7'], [62, 'm7'], [55, 'm7'], [60, 'd7'], [53, 'M9'], [53, 'd7']],
      kick: 'x......x..x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.o.', fill: true,
      bass: [[0, 0, 3], [3, 0, 1], [6, 12, 1], [8, 0, 2], [11, 7, 1], [14, 12, 2]], comp: [0, 6, 10], compL: [5, 2, 3], keys: 'ep', pad: 0.5, lead: 'brass', lens: [2, 2, 3, 4, 1, 2], rest: 0.35, dly: 0.75 },
    { id: 1, name: '남산 라운지 88.1', sub: '로파이 밤공기', bpm: 76, sw: 0.16, key: 62, scale: [0, 3, 5, 7, 10],
      prog: [[50, 'm9'], [55, 'm7'], [58, 'M7'], [57, 'd7']],
      kick: 'x......x..x.....', snare: '....x.......x...', hat: 'x.xxx.x.x.xxx.x.', soft: true, crackle: true,
      bass: [[0, 0, 5], [10, 0, 2], [13, 7, 2]], comp: [0, 10], compL: [9, 4], keys: 'ep', pad: 0.8, lead: 'flute', lens: [4, 4, 6, 2, 8], rest: 0.5, dly: 0.5 },
    { id: 2, name: '빨리빨리 댄스 104.5', sub: '일렉트로 러시', bpm: 126, sw: 0, key: 69, scale: [0, 3, 5, 7, 10],
      prog: [[57, 'm'], [53, 'M'], [60, 'M'], [55, 'M']],
      kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..o...o...o...o.', clap: true, fill: true, pump: true, arp: true,
      bass: [[2, 0, 2], [6, 0, 2], [10, 0, 2], [14, 12, 2]], comp: [], compL: [], pad: 1, lead: 'saw', lens: [2, 2, 2, 4, 3, 1], rest: 0.3, dly: 0.75 }
  ];
  function genPhrase(st, idx) {
    const R = SG.rng(4242 + st.id * 977 + idx * 131), sc = st.scale, P = st.prog.length, out = [];
    const pit = i => st.key + sc[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5);
    const snap = (p, tones) => { for (const o of [0, 1, -1, 2, -2, 3]) if (tones.indexOf((((p + o) % 12) + 12) % 12) >= 0) return p + o; return p; };
    const rhythm = () => { const m = []; let s = R.pick([0, 0, 2, 4]); while (s < 15) { const len = R.pick(st.lens); m.push([s, Math.min(len, 16 - s)]); s += len + (R() < st.rest ? 2 : 0); } return m; };
    const walk = (m, d0) => { let d = d0; return m.map(() => { d = clamp(d + R.pick([-2, -1, -1, 0, 1, 1, 2]), 0, 9); return d; }); };
    const rA = rhythm(), rB = rhythm(), rC = rhythm();
    const dA = walk(rA, R.int(3, 6)), dB = walk(rB, dA[dA.length - 1]), dC = walk(rC, R.int(5, 8));
    const plan = [[rA, dA, 0], [rB, dB, 0], [rA, dA, R.pick([-1, 1])], [rB, dB, R.pick([-1, 0])], [rC, dC, 0], [rA, dA, 1], [rA, dA, 0], [rB, dB, 0]];
    for (let b = 0; b < 8; b++) {
      const r = plan[b][0], d = plan[b][1], sh = plan[b][2], ch = st.prog[b % P], tones = CH[ch[1]].map(x => (ch[0] + x) % 12);
      for (let k = 0; k < r.length; k++) {
        let p = pit(d[k] + sh); const step = r[k][0];
        if (step % 8 === 0 || k === r.length - 1) p = snap(p, tones);
        out.push([b * 16 + step, p, r[k][1]]);
      }
    }
    const last = out[out.length - 1]; if (last) last[2] = Math.max(last[2], Math.min(6, 128 - last[0]));
    return out;
  }
  // 악기들
  function kick(t, v) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(155, t); o.frequency.exponentialRampToValueAtTime(47, t + 0.11); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.27); o.connect(g); g.connect(drumBus); o.start(t); o.stop(t + 0.3); }
  function snare(t, v, soft) { noise(drumBus, t, soft ? 0.09 : 0.16, v, 'highpass', soft ? 2200 : 1500, 0.7); osc(drumBus, 'triangle', soft ? 330 : 190, t, 0.02, v * 0.7, { r: 0.07 }); }
  function clap(t, v) { for (let k = 0; k < 3; k++) noise(drumBus, t + k * 0.011, 0.03, v * 0.7, 'bandpass', 1500, 1.2); noise(drumBus, t + 0.03, 0.16, v, 'bandpass', 1400, 0.9); }
  function hat(t, open, v) { noise(drumBus, t, open ? 0.2 : 0.035, v, 'highpass', 7600, 0.7); }
  function bass(t, f, dur, v, st) {
    if (st.pump) { osc(padBus, 'sawtooth', f, t, dur, v, { lp: 900, lp1: 300, q: 2, a: 0.006, r: 0.06 }); osc(padBus, 'square', f / 2, t, dur, v * 0.5, { lp: 400, a: 0.006, r: 0.06 }); }
    else { osc(instBus, 'triangle', f, t, dur, v * 1.25, { a: 0.006, r: 0.08, dec: 0.55 }); osc(instBus, 'sawtooth', f, t, dur, v * 0.5, { lp: 700, lp1: 260, a: 0.006, r: 0.08, dec: 0.4 }); }
  }
  function ep(t, f, dur, v) {
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), g2 = ctx.createGain(), d = Math.max(dur, 0.32);
    o1.type = 'triangle'; o1.frequency.value = f; o2.frequency.value = f * 2.004;
    g2.gain.setValueAtTime(0.4, t); g2.gain.exponentialRampToValueAtTime(0.02, t + 0.28);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(v * 0.4, t + 0.3); g.gain.setValueAtTime(v * 0.4, t + d); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.28);
    o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(instBus); o1.start(t); o2.start(t); o1.stop(t + d + 0.32); o2.stop(t + d + 0.32);
  }
  function pad(t, f, dur, v) { for (const det of [-7, 7]) osc(padBus, 'sawtooth', f, t, dur, v, { det, lp: 650, lp1: 1250, lpt: dur * 0.6, a: 0.28, r: 0.5 }); }
  function lead(t, f, dur, kind) {
    if (kind === 'brass') { osc(leadBus, 'sawtooth', f, t, dur, 0.085, { lp: 900, lp1: 2700, lpt: 0.07, q: 1.5, a: 0.018, r: 0.12, vib: 9 }); osc(leadBus, 'square', f, t, dur, 0.03, { lp: 1800, a: 0.018, r: 0.12 }); }
    else if (kind === 'flute') { osc(leadBus, 'triangle', f, t, dur, 0.13, { a: 0.045, r: 0.22, vib: 11, vibF: 4.8 }); osc(leadBus, 'sine', f * 2, t, dur, 0.022, { a: 0.045, r: 0.2 }); }
    else { for (const det of [-9, 9]) osc(leadBus, 'sawtooth', f, t, dur, 0.055, { det, lp: 3400, lp1: 1500, q: 1.2, a: 0.008, r: 0.1 }); }
  }
  function pluck(t, f, v) { osc(padBus, 'sawtooth', f, t, 0.05, v, { lp: 3000, lp1: 500, lpt: 0.11, q: 2.5, a: 0.004, r: 0.09 }); }

  const mus = { st: null, step: 0, t: 0, mel: null, melI: 0, wasOn: false };
  function playStep(st, t, s, spb) {
    const s16 = s % 16, bar = (s / 16) | 0, b8 = bar % 8, ph = (bar / 8) | 0, sec = ph % 4;
    const ch = st.prog[bar % st.prog.length], root = ch[0], tones = CH[ch[1]];
    const drums = !(sec === 3 && b8 < 2) && !(ph === 0 && b8 < 1), full = sec !== 0 || b8 >= 4, v = st.soft ? 0.6 : 1;
    if (drums) {
      if (st.kick[s16] === 'x') kick(t, 0.75 * v);
      if (st.snare[s16] === 'x') { if (st.clap) clap(t, 0.3); else snare(t, 0.34 * v, st.soft); }
      const h = st.hat[s16]; if (h !== '.' && (full || s16 % 4 === 0)) hat(t, h === 'o', (s16 % 4 === 0 ? 0.11 : 0.07) * v);
      if (st.fill && b8 === 7 && s16 >= 12) snare(t, 0.14 + (s16 - 12) * 0.06, false);
    }
    if (st.crackle && (s * 7 + bar * 3) % 5 < 2) noise(instBus, t + ((s * 13) % 7) * 0.011, 0.007, 0.035, 'highpass', 3800, 0.7);
    if (st.pump && s16 % 4 === 0 && drums) { padBus.gain.cancelScheduledValues(t); padBus.gain.setValueAtTime(0.28, t); padBus.gain.linearRampToValueAtTime(1, t + spb * 3.3); }
    for (const b of st.bass) if (b[0] === s16) bass(t, N2F(root - 12 + b[1]), b[2] * spb * 0.92, 0.2, st);
    const ci = st.comp.indexOf(s16);
    if (ci >= 0 && (full || ci === 0)) for (let k = 0; k < tones.length; k++) ep(t + k * 0.009, N2F(root + 12 + tones[k]), st.compL[ci] * spb, st.soft ? 0.062 : 0.05);
    if (st.pad && s16 === 0) for (let k = 0; k < 3; k++) pad(t, N2F(root + 12 + tones[k === 2 ? tones.length - 1 : k]), spb * 15.2, 0.016 * st.pad);
    if (st.arp && full) { const n = tones.length - 1, q = [0, 1, 2, 3, 2, 1][s16 % 6], o = q >= n ? 12 : 0; pluck(t, N2F(root + 12 + tones[q % n] + o + (s16 >= 8 && sec === 2 ? 12 : 0)), s16 % 2 ? 0.035 : 0.05); }
    if (sec !== 0 && mus.mel) { const at = s % 128; while (mus.melI < mus.mel.length && mus.mel[mus.melI][0] <= at) { const m = mus.mel[mus.melI++]; if (m[0] === at) lead(t, N2F(m[1]), m[2] * spb * 0.9, st.lead); } }
  }
  function musTick(now) {
    const st = Au.station ? ST[Au.station - 1] : null;
    if (!st) { if (mus.st) { mus.st = null; busMus.gain.setTargetAtTime(0, now, 0.1); } return; }
    if (mus.st !== st) {
      mus.st = st; mus.step = 0; mus.t = now + 0.15; mus.mel = null;
      dly.delayTime.setValueAtTime(60 / st.bpm * st.dly, now); padBus.gain.cancelScheduledValues(now); padBus.gain.setValueAtTime(1, now);
    }
    if (mus.t < now - 0.25) mus.t = now + 0.06;                 // 탭이 쉬다가 돌아온 경우
    const spb = 60 / st.bpm / 4;
    let guard = 0;
    while (mus.t < now + 0.24 && guard++ < 24) {
      const s = mus.step;
      if (s % 128 === 0) { mus.mel = genPhrase(st, ((s / 128) | 0) % 6); mus.melI = 0; }
      playStep(st, mus.t + ((s & 1) ? spb * st.sw : 0), s, spb);
      mus.step++; mus.t += spb;
    }
  }
  function tune(dir) {
    Au.station = (Au.station + (dir || 1) + ST.length + 1) % (ST.length + 1);
    try { localStorage.setItem('ppalli-seoul-radio', String(Au.station)); } catch (e) { }
    const st = Au.station ? ST[Au.station - 1] : null;
    if (SG.hud && SG.hud.toast) SG.hud.toast(st ? '♪ ' + st.name + ' · ' + st.sub : '라디오 꺼짐');
    if (ctx && ctx.state === 'running') { const t = ctx.currentTime; noise(outNode(0.5, 0, 0), t, 0.12, 0.2, 'bandpass', 2400, 1.5, 700); }
  }

  // 노들섬 물결무대. 건반, 저음 현, 나무 타악기를 위한 네 마디의 창작 악절.
  const stageSeconds = 8, stageRadius = 90;
  const stageScore = [
    { bass: 50, keys: [54, 57, 61], melody: [[.125,69,.28],[.625,73,.14],[1,76,.36],[1.625,71,.17]] },
    { bass: 43, keys: [55, 59, 62], melody: [[.25,74,.33],[.875,69,.18],[1.375,71,.36]] },
    { bass: 47, keys: [54, 57, 62], melody: [[.125,66,.18],[.5,69,.30],[1.125,74,.21],[1.625,73,.18]] },
    { bass: 45, keys: [52, 59, 62], melody: [[.25,71,.22],[.75,64,.33],[1.375,69,.26]] }
  ];
  function stagePhrase(dest, offset) {
    for (let i = 0; i < stageScore.length; i++) {
      const bar = stageScore[i], t = offset + i * 2 + .012;
      for (const [at, note, duration] of bar.melody) {
        const f = N2F(note);
        osc(dest, 'triangle', f, t + at, duration, .19, { a:.012, dec:.46, r:.13, lp:2100 });
        osc(dest, 'sine', f * 2.003, t + at, .07, .065, { dec:.17, r:.11 });
      }
      for (const at of [0, 1.125]) {
        osc(dest, 'triangle', N2F(bar.bass + (at ? 7 : 0)), t + at, .22, .16, { lp:500, dec:.32, r:.18 });
      }
      for (const at of [.375, 1.375]) bar.keys.forEach((n, j) => {
        osc(dest, 'sine', N2F(n), t + at + .023*j, .19, .076, { a:.017, dec:.55, r:.22 });
      });
      for (const at of [.5, 1.5, 1.76]) {
        osc(dest, 'sine', at===1.76?590:430, t+at, .025, at===1.76?.045:.085, { f1:210, dec:.2, r:.055 });
        osc(dest, 'triangle', 1870, t+at, .010, .028, { dec:.13, r:.028, lp:2200 });
      }
    }
  }
  function renderStage(rate, sec) {
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const recording = new OC(1, Math.ceil(rate * sec), rate);
    for (let t=0; t<sec; t+=stageSeconds) stagePhrase(recording.destination,t);
    return recording.startRendering();
  }
  let stageBuffer = null, stageLoad = null, playingStage = null, retryStageAt = 0;
  Au.nodeulBeat = () => playingStage && ctx ? (ctx.currentTime % stageSeconds) * 2 : null;
  function stageTick(now) {
    const stage = SG.nodeul.stage, listener = SG.app.free ? G.cam : Pl;
    const dx = stage.x-listener.x, dz = stage.z-listener.z;
    const nearby = dx*dx+dz*dz < stageRadius*stageRadius && SG.nodeul.contains(listener.x,listener.z);
    if (!nearby || !Au.vol) {
      if (playingStage) {
        const last = playingStage;
        last.fader.gain.setTargetAtTime(0,now,.035);
        last.source.stop(now+.19);
        playingStage = null;
      }
      return 0;
    }
    if (!stageBuffer) {
      if (!stageLoad && now >= retryStageAt && (window.OfflineAudioContext || window.webkitOfflineAudioContext)) {
        retryStageAt = now + 10;
        stageLoad = Promise.resolve().then(() => renderStage(ctx.sampleRate,stageSeconds)).then(buffer => { stageBuffer=buffer; })
          .catch(() => { stageLoad=null; });
      }
      return 0;
    }
    const sp = spatial(stage.x,stage.z,Pl.veh ? .59 : 1,stageRadius,45);
    if (!sp) return 0;
    if (!playingStage) {
      const pan = panner(busAmb), fader = gain(0,pan), source = ctx.createBufferSource();
      source.buffer = stageBuffer; source.loop = true; source.connect(fader);
      source.onended = () => { source.disconnect(); fader.disconnect(); pan.disconnect(); };
      source.start(now,now % stageSeconds);
      playingStage = {source,fader,pan};
    }
    playingStage.fader.gain.setTargetAtTime(sp[0],now,.10);
    playingStage.pan.pan.setTargetAtTime(sp[1],now,.085);
    return sp[0];
  }

  // ---------- 수명 주기 ----------
  Au.init = function () {
    I = SG.input; Pl = SG.player;
    for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, unlock, { passive: true });
    document.addEventListener('visibilitychange', () => { if (!ctx) return; try { if (document.hidden) ctx.suspend(); else if (!Au.paused) ctx.resume(); } catch (e) { } });
    if (V && V.onHit) V.onHit.push(onHit);
    try { const s = localStorage.getItem('ppalli-seoul-radio'); if (s !== null && s !== '') Au.station = clamp(parseInt(s, 10) || 0, 0, ST.length); } catch (e) { }
  };
  Au.start = function () { Au.on = true; unlock(); };
  Au.pause = function (p) { Au.paused = !!p; if (!ctx) return; try { if (p) ctx.suspend(); else if (!document.hidden) ctx.resume(); } catch (e) { } };
  Au.setVol = function (v) { Au.vol = v; if (ctx && master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.03); };
  Au.level = function () { if (!ana) return 0; const d = new Float32Array(ana.fftSize); ana.getFloatTimeDomainData(d); let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i]; return Math.sqrt(s / d.length); };

  let stepN = 0, scanT = 0, nearN = 0, riverLevel = 0, crT = 3, sirD = 1e9, sirX = 0, sirZ = 0;
  let marketSoundT = 0;
  function electricMotor(v, speed, load, set) {
    if(!L.motor) {
      L.motor = gain(0,busEng);
      L.rotor = ctx.createOscillator(); L.rotor.type='sine'; L.rotor.connect(L.motor);
      L.inverter = ctx.createOscillator(); L.inverter.type='triangle';
      L.harmonics = gain(.12,L.motor); L.inverter.connect(L.harmonics);
      L.pedTone = ctx.createOscillator(); L.pedTone.type='sine';
      L.pedGain = gain(0,L.motor); L.pedTone.connect(L.pedGain);
      L.rotor.start(); L.inverter.start(); L.pedTone.start();
    }
    const recovery=clamp(v.regen/v.spec.regen,0,1);
    const fundamental=86+speed*7.1+load*16;
    set(L.rotor.frequency,fundamental,.065);
    set(L.inverter.frequency,fundamental*(2.02+.05*recovery),.07);
    set(L.harmonics.gain,.14+.19*load+.18*recovery,.085);
    set(L.pedTone.frequency,462+speed*8,.12);
    set(L.pedGain.gain,.42*clamp(1-speed/7,0,1),.12);
    set(L.motor.gain,(.020+.042*load+Math.min(speed/22,1)*.040+.022*recovery)*(v.air>.15 ? .55 : 1),.075);
  }
  Au.update = function (dt) {
    if (I && I.hit('KeyN') && !Pl.metroRide && !(SG.hud && SG.hud.modal && SG.hud.modal())) tune(1);
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime, v = Pl.veh, set = (p, val, tc) => p.setTargetAtTime(val, now, tc || 0.07);
    if(Pl.metroRide){
      const r=Pl.metroRide,rolling=r.phase==='run'?Math.sin(Math.PI*r.progress):0;
      set(busMus.gain,0);set(L.cableMotor.frequency,52+rolling*64);
      set(L.cableG.gain,.026+.105*rolling);set(L.rF.frequency,(r.river?290:440)+rolling*490);
      set(L.rG.gain,.022+rolling*.17);
      for(const key of ['siG','hG','eG','sG','tG','wG','cG'])set(L[key].gain,0);
      if(L.motor)set(L.motor.gain,0);
      return;
    }
    const night = E.night || 0, tun = C.inTunnel(Pl.x, Pl.z, Pl.y);
    // --- 엔진 ---
    if (v && !v.sunk) {
      const s = v.spec, sp = Math.abs(v.spd), thr = Math.abs(v.in.thr);
      if(s.electric){
        electricMotor(v,sp,thr,set);
        set(L.eG.gain,0,.065);
      } else {
        const ng=5, gs=s.maxSpd*1.04/ng, gi=Math.min(ng-1,Math.floor(sp/gs)), r=clamp((sp-gi*gs)/gs,0,1);
        const rpm = sp < 1.2 ? 0.07 + thr * 0.3 : 0.2 + 0.72 * r + thr * 0.08, base = s.bike ? 82 : (s.key === 'bus' || s.key === 'truck') ? 33 : 45, f = base * (1 + 1.55 * rpm) * (1 + gi * 0.035);
        set(L.e1.frequency, f, 0.08); set(L.e2.frequency, f * 0.5, 0.08); set(L.e3.frequency, f * 1.503, 0.08);
        set(L.eF.frequency, 240 + rpm * 800 + thr * 620, 0.09); set(L.eG.gain, (0.085 + thr * 0.1 + rpm * 0.05) * (v.air > 0.15 ? 0.6 : 1), 0.09);
      }
      set(L.rG.gain, Math.min(0.2, sp * 0.0042)); set(L.rF.frequency, 480 + sp * 16);
      set(L.sG.gain, v.air < 0.05 && sp > 3 ? clamp((v.slip - 2.2) / 7, 0, 1) * 0.2 : 0, 0.05); set(L.sF.frequency, 1250 + Math.min(600, v.slip * 60));
      set(L.eRev.gain, tun ? 0.75 : 0.04, 0.3);
    } else { set(L.eG.gain, 0, 0.12); set(L.rG.gain, 0, 0.15); set(L.sG.gain, 0, 0.05); }
    if(L.motor && (!v || !v.spec.electric || v.sunk))set(L.motor.gain,0,.065);
    const ride=Pl.cableRide, rope=ride?.stage==='ride'?Math.sin(Math.PI*ride.progress):0;
    set(L.cableG.gain,rope*.13,.15);set(L.cableMotor.frequency,55+rope*29,.12);
    // --- 발소리 ---
    if (!v) { const n = Math.floor(Pl.ph / Math.PI); if (n !== stepN) { stepN = n; if (Pl.spd > 0.8 && Pl.ground && SG.app.state === 'play') Au.sfx('step', undefined, undefined, 0.45 + Pl.spd * 0.06); } }
    // --- 사이렌·헬기·주변 차량 ---
    scanT -= dt;
    if (scanT <= 0) {
      scanT = 0.2; sirD = 1e9; nearN = 0;
      riverLevel = C.isWater(Pl.x, Pl.z) ? 1 : 0;
      if (!riverLevel) {
        for (const [dx,dz] of [[45,0],[-45,0],[0,45],[0,-45]]) {
          if (C.isWater(Pl.x+dx, Pl.z+dz)) { riverLevel = 0.55; break; }
        }
      }
      for (const o of V.list) {
        const d = Math.hypot(o.x - Pl.x, o.z - Pl.z);
        if (o.siren && d < sirD) { sirD = d; sirX = o.x; sirZ = o.z; }
        if (o !== v && !o.sleep && d < 75 && Math.abs(o.spd) > 2) nearN += 1 - d / 75;
      }
    }
    if (sirD < 320) { const sp = spatial(sirX, sirZ, 1, 320); set(L.siG.gain, sp ? Math.min(0.13, 0.02 + sp[0] * 1.6) * (1 - sirD / 320) : 0, 0.15); set(L.siP.pan, sp ? sp[1] : 0, 0.1); } else set(L.siG.gain, 0, 0.3);
    const hl = SG.police && SG.police.heli;
    if (hl) { const d = Math.hypot(hl.x - Pl.x, hl.z - Pl.z, hl.y - Pl.y), sp = spatial(hl.x, hl.z, 1, 600); set(L.hG.gain, 0.5 / (1 + (d / 90) * (d / 90)), 0.2); set(L.hP.pan, sp ? sp[1] : 0, 0.15); } else set(L.hG.gain, 0, 0.4);
    set(L.tG.gain, Math.min(0.11, nearN * 0.02) * (v ? 0.6 : 1), 0.3);
    // --- 환경음 ---
    set(L.cG.gain, (0.05 - night * 0.02) * (v ? 0.6 : 1) * (tun ? 0.3 : 1), 0.5);
    const riv = riverLevel;
    streamTick(now);
    const listening=streamVoice && !streamVoice.ambient;
    set(L.wG.gain, riv * (v ? 0.02 : listening ? 0.012 : 0.055), 0.6);
    marketSoundT -= dt;
    if (marketSoundT <= 0) {
      marketSoundT = .75;
      if (!v && !tun && Au.vol > 0 && E.tod >= 6 && E.tod < 22) {
        for (const shop of SG.market.stalls) {
          const distance = Math.hypot(Pl.x-shop.sx, Pl.z-shop.sz);
          if (distance >= 17) continue;
          Au.sfx(shop.sound, shop.sx, shop.sz, .88 * (1 - distance/17));
          marketSoundT = 4 + Math.random() * 3;
          break;
        }
      }
    }
    crT -= dt;
    if (crT <= 0) { crT = 1.6 + Math.random() * 3.5; if (night > 0.6 && !v && !tun) Au.sfx('cricket', Pl.x + (Math.random() - 0.5) * 30, Pl.z + (Math.random() - 0.5) * 30, 0.8); }
    const stageLevel = stageTick(now);
    // 무대 바로 앞에서는 공연이 라디오보다 선명하게 들린다.
    if (Au.station) { set(busMus.gain, (v ? 0.5 : 0.2) * (1 - .62 * stageLevel) * (listening ? .22 : 1), 0.25); set(musLP.frequency, v ? 15000 : 1700, 0.25); }
    musTick(now);
  };

  // 시험용: 오프라인으로 몇 초를 합성해 소리 크기를 잰다 (콘솔: await SG.audio.probe(1, 6))
  function levels(buf, sec) {
    const out = { peak: 0, rms: 0, sec, win: [] }; const d = buf.getChannelData(0), w = Math.floor(44100 * 0.5); let s = 0, ws = 0;
    for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > out.peak) out.peak = a; s += a * a; ws += a * a; if ((i + 1) % w === 0) { out.win.push(+Math.sqrt(ws / w).toFixed(3)); ws = 0; } }
    out.rms = +Math.sqrt(s / d.length).toFixed(4); out.peak = +out.peak.toFixed(3); return out;
  }
  Au.probe = function (station, sec) {
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OC) return Promise.resolve(null);
    if (station === 'nodeul') return renderStage(44100, sec).then(buf => levels(buf, sec));
    const keep = [ctx, master, busSfx, busMus, busEng, busAmb, revIn, noiseBuf, dly, musLP, instBus, drumBus, padBus, leadBus, L, mus.st, mus.step, mus.t, mus.mel, mus.melI, Au.station];
    const oc = new OC(2, Math.floor(44100 * sec), 44100);
    build(oc); busMus.gain.value = 0.5;
    if (station) { Au.station = station; mus.st = null; let t = 0; while (t < sec) { musTick(t); t += 0.2; } }
    else { let t = 0.05; for (const k in SFX) { SFX[k](t, outNode(1, 0, REV[k] || 0), 0.6); t += 0.45; } }
    [ctx, master, busSfx, busMus, busEng, busAmb, revIn, noiseBuf, dly, musLP, instBus, drumBus, padBus, leadBus, L, mus.st, mus.step, mus.t, mus.mel, mus.melI, Au.station] = keep;
    return oc.startRendering().then(buf => levels(buf, sec));
  };
})();
