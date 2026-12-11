'use strict';
/*
 * 달빛 카드놀이 — 클론다이크 규칙 솔리테어
 * 그림은 모두 이 파일과 index.html 안의 SVG로 직접 그렸고,
 * 소리는 Web Audio로 그때그때 합성해요. 외부 파일·네트워크·광고 없음.
 */

/* ================= 기본 데이터 ================= */
const SUITS = ['spade', 'heart', 'diamond', 'club'];
const RED = { spade: false, heart: true, diamond: true, club: false };
const LABEL = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUIT_NAME = { spade: '스페이드', heart: '하트', diamond: '다이아몬드', club: '클로버' };
const GOLD = '#d4a53a';
const IVORY = '#fbf8f0';
const CARD_FONT = "'Avenir Next','Segoe UI','Helvetica Neue',Arial,sans-serif";
const STORE = 'moonlit-patience';

// 직접 그린 무늬 모양 (100×100 좌표)
const SUIT_PATH = {
  heart: 'M50 91C46 86 6 63 6 34C6 18 17 7 31 7C41 7 47 13 50 21C53 13 59 7 69 7C83 7 94 18 94 34C94 63 54 86 50 91Z',
  diamond: 'M50 3C58 22 71 37 89 50C71 63 58 78 50 97C42 78 29 63 11 50C29 37 42 22 50 3Z',
  spade: 'M50 4C57 19 92 36 92 60C92 74 82 82 70 82C62 82 56 78 53 72C54 83 58 90 67 96H33C42 90 46 83 47 72C44 78 38 82 30 82C18 82 8 74 8 60C8 36 43 19 50 4Z',
};
const SUIT_SYMBOLS = {
  heart: `<path fill="currentColor" d="${SUIT_PATH.heart}"/><ellipse cx="29" cy="27" rx="10" ry="5.5" transform="rotate(-38 29 27)" fill="#fff" opacity=".28"/>`,
  diamond: `<path fill="currentColor" d="${SUIT_PATH.diamond}"/><path d="M50 14C55 27 63 37 72 44C62 42 55 36 50 28Z" fill="#fff" opacity=".25"/>`,
  spade: `<path fill="currentColor" d="${SUIT_PATH.spade}"/><ellipse cx="30" cy="55" rx="8" ry="4.5" transform="rotate(-50 30 55)" fill="#fff" opacity=".22"/>`,
  club: `<g fill="currentColor"><circle cx="50" cy="29" r="19"/><circle cx="29" cy="60" r="19"/><circle cx="71" cy="60" r="19"/><circle cx="50" cy="52" r="11"/><path d="M47 58C47 76 43 88 33 96H67C57 88 53 76 53 58Z"/></g><circle cx="43" cy="21" r="5" fill="#fff" opacity=".25"/>`,
};

const $ = (id) => document.getElementById(id);
const board = $('board');

/* ================= 저장 ================= */
function load(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(`${STORE}:${key}`));
    return v && typeof v === 'object' ? { ...fallback, ...v } : { ...fallback };
  } catch (_) {
    return { ...fallback };
  }
}
function save(key, value) {
  try { localStorage.setItem(`${STORE}:${key}`, JSON.stringify(value)); } catch (_) { /* 저장 불가 환경 */ }
}

const settings = load('settings', { draw: 1, sound: true });
const stats = load('stats', { played: 0, won: 0, bestScore: 0, bestTime: 0 });

/* ================= 소리 (Web Audio 합성) ================= */
const Sound = {
  ctx: null,
  out: null,
  noiseBuf: null,

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const comp = this.ctx.createDynamicsCompressor();
      comp.connect(this.ctx.destination);
      this.out = this.ctx.createGain();
      this.out.gain.value = 0.6;
      this.out.connect(comp);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  },

  envelope(param, t, peak, attack, dur) {
    param.setValueAtTime(0.0001, t);
    param.exponentialRampToValueAtTime(peak, t + attack);
    param.exponentialRampToValueAtTime(0.0001, t + dur);
  },

  tone(freq, at, dur, { type = 'sine', gain = 0.2, attack = 0.006, to = 0 } = {}) {
    const c = this.ctx;
    const t = c.currentTime + at;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    this.envelope(g.gain, t, gain, attack, dur);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + dur + 0.03);
  },

  noise(at, dur, { type = 'bandpass', freq = 2000, to = 0, q = 1, gain = 0.2, attack = 0.003 } = {}) {
    const c = this.ctx;
    const t = c.currentTime + at;
    const s = c.createBufferSource();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    s.buffer = this.noiseBuf;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    this.envelope(g.gain, t, gain, attack, dur);
    s.connect(f).connect(g).connect(this.out);
    s.start(t, Math.random() * 0.6);
    s.stop(t + dur + 0.03);
  },

  play(name, arg) {
    if (!settings.sound || !this.ctx) return;
    switch (name) {
      case 'pick':
        this.noise(0, 0.05, { freq: 3400, q: 0.8, gain: 0.12 });
        break;
      case 'place':
        this.noise(0, 0.07, { type: 'lowpass', freq: 1900, gain: 0.32 });
        this.tone(180, 0, 0.09, { gain: 0.1, to: 90 });
        break;
      case 'flip':
        this.noise(0, 0.1, { freq: 1300, to: 5200, q: 1.4, gain: 0.15 });
        break;
      case 'draw':
        this.noise(0, 0.07, { freq: 2300, to: 4600, q: 1.2, gain: 0.14 });
        break;
      case 'found': {
        // 랭크가 오를수록 음이 올라가요 (5음 음계)
        const steps = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
        const f = 440 * Math.pow(2, steps[(arg || 1) - 1] / 12);
        this.noise(0, 0.05, { type: 'lowpass', freq: 1600, gain: 0.2 });
        this.tone(f, 0, 0.3, { type: 'triangle', gain: 0.15 });
        this.tone(f * 2, 0.012, 0.22, { gain: 0.045 });
        break;
      }
      case 'invalid':
        this.tone(220, 0, 0.08, { type: 'triangle', gain: 0.12 });
        this.tone(165, 0.08, 0.12, { type: 'triangle', gain: 0.12 });
        break;
      case 'undo':
        this.noise(0, 0.15, { freq: 4200, to: 700, q: 1.2, gain: 0.14 });
        this.tone(700, 0, 0.13, { gain: 0.04, to: 460 });
        break;
      case 'deal':
        for (let i = 0; i < (arg || 28); i++) {
          this.noise(i * 0.03, 0.04, { freq: 2200 + Math.random() * 1600, q: 1, gain: 0.09 });
        }
        break;
      case 'recycle':
        for (let i = 0; i < 9; i++) {
          this.noise(i * 0.026, 0.045, { freq: 1800 + Math.random() * 2400, q: 0.9, gain: 0.1 });
        }
        break;
      case 'hint':
        this.tone(1318.5, 0, 0.28, { gain: 0.07 });
        this.tone(1760, 0.09, 0.32, { gain: 0.055 });
        break;
      case 'win': {
        const run = [392, 523.25, 659.25, 783.99, 1046.5, 1318.5];
        run.forEach((f, i) => this.tone(f, i * 0.1, 0.45, { type: 'triangle', gain: 0.13 }));
        [523.25, 659.25, 783.99, 1046.5].forEach((f) => this.tone(f, 0.65, 1.6, { gain: 0.06, attack: 0.04 }));
        for (let i = 0; i < 14; i++) {
          this.tone(1500 + Math.random() * 2200, 0.7 + i * 0.09, 0.18, { gain: 0.025 });
        }
        break;
      }
      default:
        break;
    }
  },
};

/* ================= 카드 그림 ================= */
function pip(suit, cx, cy, size, flip) {
  const h = size / 2;
  const rot = flip ? ` transform="rotate(180 ${cx} ${cy})"` : '';
  return `<use href="#s-${suit}" x="${cx - h}" y="${cy - h}" width="${size}" height="${size}"${rot}/>`;
}

function sparkle(cx, cy, r, fill, extra = '') {
  return `<path d="M${cx} ${cy - r}Q${cx} ${cy} ${cx + r} ${cy}Q${cx} ${cy} ${cx} ${cy + r}Q${cx} ${cy} ${cx - r} ${cy}Q${cx} ${cy} ${cx} ${cy - r}Z" fill="${fill}"${extra}/>`;
}

function corner(label, suit) {
  const ten = label === '10' ? ' textLength="24" lengthAdjust="spacingAndGlyphs"' : '';
  return `<text x="15.5" y="27" text-anchor="middle" font-size="25" font-weight="700" fill="currentColor" font-family="${CARD_FONT}"${ten}>${label}</text>` +
    pip(suit, 15.5, 39, 13);
}

const PIPS = (() => {
  const L = 31, M = 50, R = 69, T = 47, B = 107, C = 77;
  const r1 = T + (B - T) / 3;
  const r2 = T + (2 * (B - T)) / 3;
  return {
    center: C,
    2: [[M, T], [M, B]],
    3: [[M, T], [M, C], [M, B]],
    4: [[L, T], [R, T], [L, B], [R, B]],
    5: [[L, T], [R, T], [M, C], [L, B], [R, B]],
    6: [[L, T], [R, T], [L, C], [R, C], [L, B], [R, B]],
    7: [[L, T], [R, T], [M, (T + C) / 2], [L, C], [R, C], [L, B], [R, B]],
    8: [[L, T], [R, T], [M, (T + C) / 2], [L, C], [R, C], [M, (C + B) / 2], [L, B], [R, B]],
    9: [[L, T], [R, T], [L, r1], [R, r1], [M, C], [L, r2], [R, r2], [L, B], [R, B]],
    10: [[L, T], [R, T], [M, (T + r1) / 2], [L, r1], [R, r1], [L, r2], [R, r2], [M, (r2 + B) / 2], [L, B], [R, B]],
  };
})();

function courtArt(suit, rank) {
  let s = `<rect x="21" y="38" width="58" height="76" rx="5" fill="currentColor" fill-opacity=".07" stroke="currentColor" stroke-width="1.3"/>`;
  s += `<rect x="24.5" y="41.5" width="51" height="69" rx="3" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width=".7"/>`;
  if (rank === 13) {
    // K: 왕관
    s += `<path d="M33 86L30 62L41 72L50 55L59 72L70 62L67 86Z" fill="${GOLD}" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>`;
    s += `<rect x="32" y="85" width="36" height="7.5" rx="1.5" fill="currentColor"/>`;
    s += `<circle cx="30" cy="60" r="3" fill="currentColor"/><circle cx="50" cy="53" r="3.6" fill="currentColor"/><circle cx="70" cy="60" r="3" fill="currentColor"/>`;
    s += `<circle cx="41" cy="88.8" r="1.6" fill="${IVORY}"/><circle cx="50" cy="88.8" r="1.6" fill="${IVORY}"/><circle cx="59" cy="88.8" r="1.6" fill="${IVORY}"/>`;
    s += pip(suit, 50, 76, 11);
    s += pip(suit, 50, 103, 11);
  } else if (rank === 12) {
    // Q: 초승달
    s += `<path d="M50 56A20 20 0 0 0 50 96A26 26 0 0 1 50 56Z" fill="${GOLD}" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>`;
    s += pip(suit, 58, 76, 17);
    s += sparkle(65, 54, 4.5, 'currentColor', ' opacity=".75"');
    s += sparkle(69, 97, 3.2, 'currentColor', ' opacity=".6"');
    s += sparkle(36, 104, 2.6, 'currentColor', ' opacity=".5"');
  } else {
    // J: 여덟 갈래 별
    const pts = [];
    for (let k = 0; k < 16; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 8;
      const r = k % 2 ? 11 : 25;
      pts.push(`${(50 + r * Math.cos(a)).toFixed(1)},${(76 + r * Math.sin(a)).toFixed(1)}`);
    }
    s += `<polygon points="${pts.join(' ')}" fill="${GOLD}" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>`;
    s += `<circle cx="50" cy="76" r="10.5" fill="${IVORY}" stroke="currentColor" stroke-width="1"/>`;
    s += pip(suit, 50, 76, 12);
  }
  return s;
}

function faceSVG(suit, rank) {
  const color = RED[suit] ? 'var(--red)' : 'var(--ink)';
  const label = LABEL[rank];
  let s = `<svg viewBox="0 0 100 140" style="color:${color}" aria-hidden="true">`;
  s += `<rect x=".6" y=".6" width="98.8" height="138.8" rx="8" fill="${IVORY}" stroke="#cdc3ae" stroke-width="1.2"/>`;
  s += `<rect x="4" y="4" width="92" height="132" rx="5.5" fill="none" stroke="currentColor" stroke-opacity=".1"/>`;
  s += corner(label, suit);
  s += `<g transform="rotate(180 50 70)">${corner(label, suit)}</g>`;
  s += pip(suit, 84, 16, 17);
  s += pip(suit, 16, 124, 17, true);

  if (rank === 1) {
    s += `<circle cx="50" cy="77" r="29" fill="none" stroke="currentColor" stroke-opacity=".22"/>`;
    s += `<circle cx="50" cy="77" r="24" fill="none" stroke="currentColor" stroke-opacity=".1" stroke-width="4"/>`;
    s += sparkle(70.5, 56.5, 3, 'currentColor', ' opacity=".5"');
    s += sparkle(29.5, 56.5, 3, 'currentColor', ' opacity=".5"');
    s += sparkle(29.5, 97.5, 3, 'currentColor', ' opacity=".5"');
    s += sparkle(70.5, 97.5, 3, 'currentColor', ' opacity=".5"');
    s += pip(suit, 50, 77, 36);
  } else if (rank <= 10) {
    const size = rank <= 3 ? 18 : rank <= 8 ? 16 : 15;
    for (const [x, y] of PIPS[rank]) s += pip(suit, x, y, size, y > PIPS.center + 0.1);
  } else {
    s += courtArt(suit, rank);
  }
  return s + '</svg>';
}

function installSuitSymbols() {
  const defs = $('defs');
  let html = '';
  for (const suit of SUITS) html += `<symbol id="s-${suit}" viewBox="0 0 100 100">${SUIT_SYMBOLS[suit]}</symbol>`;
  defs.insertAdjacentHTML('beforeend', html);
}

/* ================= 게임 상태 ================= */
const cards = [];
const slots = {};
let state = null;
let undoStack = [];
let layout = null;
let busy = false;
let press = null;
const timer = { elapsed: 0, handle: null };

function createCards() {
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) {
      const el = document.createElement('div');
      el.className = 'card';
      el.setAttribute('aria-label', `${SUIT_NAME[suit]} ${LABEL[rank]}`);
      el.innerHTML =
        `<div class="inner"><div class="face front">${faceSVG(suit, rank)}</div>` +
        `<div class="face back"><svg viewBox="0 0 100 140" aria-hidden="true"><use href="#card-back"/></svg></div></div>`;
      const card = { id: cards.length, suit, rank, red: RED[suit], up: false, el, inner: el.firstChild, x: 0, y: 0, loc: null, delay: 0, zt: 0 };
      el.dataset.id = card.id;
      board.appendChild(el);
      cards.push(card);
    }
  }
}

function createSlots() {
  const make = (cls, inner) => {
    const d = document.createElement('div');
    d.className = `slot ${cls}`;
    d.innerHTML = inner;
    board.appendChild(d);
    return d;
  };
  slots.stock = make('stock', '<svg viewBox="0 0 24 24"><use href="#i-recycle"/></svg>');
  slots.waste = make('waste', '');
  slots.found = [0, 1, 2, 3].map(() => make('found', 'A'));
  slots.tab = [0, 1, 2, 3, 4, 5, 6].map(() => make('tab', 'K'));
}

function pileOf(type, i) {
  if (type === 'stock') return state.stock;
  if (type === 'waste') return state.waste;
  if (type === 'found') return state.found[i];
  return state.tab[i];
}

const last = (pile) => pile[pile.length - 1];

function canFound(card, pile) {
  if (!pile.length) return card.rank === 1;
  const t = last(pile);
  return t.suit === card.suit && t.rank + 1 === card.rank;
}

function canTab(card, pile) {
  if (!pile.length) return card.rank === 13;
  const t = last(pile);
  return t.up && t.red !== card.red && t.rank === card.rank + 1;
}

function foundationFor(card) {
  for (let f = 0; f < 4; f++) if (state.found[f].length && canFound(card, state.found[f])) return f;
  for (let f = 0; f < 4; f++) if (canFound(card, state.found[f])) return f;
  return -1;
}

/* ================= 배치 계산과 그리기 ================= */
function computeLayout() {
  const bw = board.clientWidth;
  const bh = board.clientHeight;
  const pad = Math.round(Math.max(8, Math.min(22, bw * 0.02)));
  const gap = Math.max(5, Math.min(16, bw * 0.014));
  let cw = (bw - pad * 2 - gap * 6) / 7;
  cw = Math.min(cw, 124, (bh - pad * 2 - gap * 1.5) / (1.4 * 2.9));
  cw = Math.floor(Math.max(cw, 34));
  const ch = Math.round(cw * 1.4);
  const left = (bw - (cw * 7 + gap * 6)) / 2;
  layout = { bw, bh, cw, ch, gap, pad, left, top: pad, tabTop: pad + ch + Math.max(gap * 1.4, 12) };
  board.style.setProperty('--cw', `${cw}px`);
  board.style.setProperty('--ch', `${ch}px`);
}

const colX = (i) => layout.left + i * (layout.cw + layout.gap);

function setXY(el, x, y) {
  el.style.transform = `translate(${x}px, ${y}px)`;
}

function place(card, x, y, z, loc, instant) {
  card.loc = loc;
  card.x = x;
  card.y = y;
  card.el.classList.toggle('up', card.up);
  card.el.classList.remove('dragging');
  const t = `translate(${x}px, ${y}px)`;
  const moved = card.t !== t;
  card.t = t;
  card.el.style.transform = t;
  clearTimeout(card.zt);
  if (moved && !instant) {
    // 이동 중에는 다른 카드 위로 날아가게 해요
    card.el.style.zIndex = 1000 + z;
    card.zt = setTimeout(() => { card.el.style.zIndex = z; }, card.delay + 340);
  } else {
    card.el.style.zIndex = z;
  }
}

function render(instant = false) {
  const L = layout;
  setXY(slots.stock, colX(0), L.top);
  setXY(slots.waste, colX(1), L.top);
  slots.found.forEach((s, i) => setXY(s, colX(3 + i), L.top));
  slots.tab.forEach((s, i) => setXY(s, colX(i), L.tabTop));
  slots.stock.classList.toggle('can-recycle', !state.stock.length && state.waste.length > 0);

  state.stock.forEach((c, i) => {
    const d = Math.floor(i / 12) * 1.5;
    place(c, colX(0) - d, L.top - d, 1 + i, { pile: 'stock', i: 0, idx: i }, instant);
  });

  const w = state.waste;
  const fanFrom = state.drawMode === 3 ? Math.max(0, w.length - 3) : w.length;
  w.forEach((c, i) => {
    const k = i >= fanFrom ? i - fanFrom : 0;
    place(c, colX(1) + k * L.cw * 0.26, L.top, 100 + i, { pile: 'waste', i: 0, idx: i }, instant);
  });

  state.found.forEach((pile, f) => {
    pile.forEach((c, i) => place(c, colX(3 + f), L.top, 200 + i, { pile: 'found', i: f, idx: i }, instant));
  });

  const down = L.ch * 0.11;
  const up = L.ch * 0.27;
  state.tab.forEach((pile, t) => {
    let need = 0;
    for (let i = 0; i < pile.length - 1; i++) need += pile[i].up ? up : down;
    const avail = L.bh - L.tabTop - L.pad - L.ch;
    const squeeze = need > avail && need > 0 ? Math.max(avail, 0) / need : 1;
    let y = L.tabTop;
    pile.forEach((c, i) => {
      place(c, colX(t), y, 300 + i, { pile: 'tab', i: t, idx: i }, instant);
      y += (c.up ? up : down) * squeeze;
    });
  });

  updateHud();
}

function renderInstant() {
  computeLayout();
  board.classList.add('no-anim');
  render(true);
  void board.offsetWidth;
  board.classList.remove('no-anim');
}

/* ================= 되돌리기 ================= */
function snapshot() {
  const ids = (pile) => pile.map((c) => c.id);
  return {
    stock: ids(state.stock),
    waste: ids(state.waste),
    found: state.found.map(ids),
    tab: state.tab.map(ids),
    up: cards.map((c) => c.up),
    score: state.score,
    moves: state.moves,
  };
}

function pushHistory() {
  undoStack.push(snapshot());
  if (undoStack.length > 2000) undoStack.shift();
}

function undo() {
  if (busy || press || !state || state.won || !undoStack.length) return;
  clearHints();
  const s = undoStack.pop();
  const back = (ids) => ids.map((id) => cards[id]);
  state.stock = back(s.stock);
  state.waste = back(s.waste);
  state.found = s.found.map(back);
  state.tab = s.tab.map(back);
  cards.forEach((c, i) => { c.up = s.up[i]; });
  state.score = s.score;
  state.moves = s.moves;
  Sound.play('undo');
  render();
}

/* ================= 동작 ================= */
function addScore(points) {
  state.score = Math.max(0, state.score + points);
}

function startClock() {
  if (timer.handle || state.won) return;
  if (!state.started) {
    state.started = true;
    stats.played++;
    save('stats', stats);
  }
  timer.handle = setInterval(() => {
    if (document.hidden) return;
    timer.elapsed++;
    updateHud();
  }, 1000);
}

function stopClock() {
  clearInterval(timer.handle);
  timer.handle = null;
}

function moveCards(fromType, fromI, idx, toType, toI) {
  const src = pileOf(fromType, fromI);
  const dst = pileOf(toType, toI);
  const moving = src.slice(idx);
  if (!moving.length) return;
  pushHistory();
  clearHints();
  src.length = idx;
  dst.push(...moving);

  let points = 0;
  if (toType === 'found') points += 10;
  if (fromType === 'waste' && toType === 'tab') points += 5;
  if (fromType === 'found' && toType === 'tab') points -= 15;

  let flipped = false;
  if (fromType === 'tab' && src.length && !last(src).up) {
    last(src).up = true;
    points += 5;
    flipped = true;
  }
  addScore(points);
  state.moves++;
  startClock();

  if (toType === 'found') Sound.play('found', moving[0].rank);
  else Sound.play('place');
  if (flipped) setTimeout(() => Sound.play('flip'), 120);

  render();
  checkWin();
}

function drawStock() {
  if (busy || press || state.won) return;
  clearHints();
  if (!state.stock.length) {
    if (!state.waste.length) {
      Sound.play('invalid');
      return;
    }
    pushHistory();
    state.stock = state.waste.reverse();
    state.stock.forEach((c) => { c.up = false; });
    state.waste = [];
    addScore(-20);
    state.moves++;
    startClock();
    Sound.play('recycle');
    render();
    return;
  }
  pushHistory();
  const n = Math.min(state.drawMode, state.stock.length);
  for (let k = 0; k < n; k++) {
    const c = state.stock.pop();
    c.up = true;
    state.waste.push(c);
  }
  state.moves++;
  startClock();
  Sound.play('draw');
  render();
}

function flipTop(t) {
  pushHistory();
  last(state.tab[t]).up = true;
  addScore(5);
  state.moves++;
  startClock();
  Sound.play('flip');
  render();
}

// 카드를 한 번 누르면 갈 수 있는 곳으로 보내요
function smartMove(card) {
  const { pile: type, i, idx } = card.loc;
  const pile = pileOf(type, i);
  const isTop = idx === pile.length - 1;

  if (isTop && type !== 'found') {
    const f = foundationFor(card);
    if (f >= 0) return moveCards(type, i, idx, 'found', f);
  }

  let empty = -1;
  for (let t = 0; t < 7; t++) {
    if (type === 'tab' && t === i) continue;
    const target = state.tab[t];
    if (!canTab(card, target)) continue;
    if (target.length) return moveCards(type, i, idx, 'tab', t);
    // 이미 맨 밑에 있는 K를 빈 줄로 옮기는 건 의미가 없어요
    if (empty < 0 && !(type === 'tab' && idx === 0)) empty = t;
  }
  if (empty >= 0) return moveCards(type, i, idx, 'tab', empty);

  reject(pile.slice(idx));
}

function reject(group) {
  Sound.play('invalid');
  render();
  group.forEach((c) => {
    c.el.classList.remove('shake');
    void c.el.offsetWidth;
    c.el.classList.add('shake');
    setTimeout(() => c.el.classList.remove('shake'), 340);
  });
}

/* ================= 끌어다 놓기 ================= */
function overlap(a, b) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

function findDrop(p, dx, dy) {
  const L = layout;
  const lead = p.group[0];
  const rect = { x: lead.x + dx, y: lead.y + dy, w: L.cw, h: L.ch };
  let best = null;
  let bestArea = 0;
  const consider = (type, i, r) => {
    const a = overlap(rect, r);
    if (a > bestArea) { bestArea = a; best = { type, i }; }
  };

  for (let t = 0; t < 7; t++) {
    if (p.loc.pile === 'tab' && p.loc.i === t) continue;
    const pile = state.tab[t];
    if (!canTab(lead, pile)) continue;
    const bottom = (pile.length ? last(pile).y : L.tabTop) + L.ch;
    consider('tab', t, { x: colX(t), y: L.tabTop, w: L.cw, h: bottom - L.tabTop });
  }
  if (p.group.length === 1) {
    for (let f = 0; f < 4; f++) {
      if (p.loc.pile === 'found' && p.loc.i === f) continue;
      if (!canFound(lead, state.found[f])) continue;
      consider('found', f, { x: colX(3 + f), y: L.top, w: L.cw, h: L.ch });
    }
  }
  return best;
}

function onPointerDown(e) {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (press || busy || !state || state.won) return;
  const el = e.target.closest('.card');

  if (!el) {
    if (e.target.closest('.slot.stock')) drawStock();
    return;
  }
  const card = cards[+el.dataset.id];
  const { pile: type, i, idx } = card.loc;
  const pile = pileOf(type, i);
  e.preventDefault();

  if (type === 'stock') { drawStock(); return; }
  if (!card.up) {
    if (type === 'tab' && idx === pile.length - 1) flipTop(i);
    return;
  }
  if ((type === 'waste' || type === 'found') && idx !== pile.length - 1) return;

  clearHints();
  press = {
    id: e.pointerId,
    card,
    loc: { ...card.loc },
    group: pile.slice(idx),
    x0: e.clientX,
    y0: e.clientY,
    started: false,
  };
  try { board.setPointerCapture(e.pointerId); } catch (_) { /* 무시 */ }
}

function onPointerMove(e) {
  if (!press || e.pointerId !== press.id) return;
  const dx = e.clientX - press.x0;
  const dy = e.clientY - press.y0;
  if (!press.started) {
    if (Math.hypot(dx, dy) < 6) return;
    press.started = true;
    press.group.forEach((c, k) => {
      clearTimeout(c.zt);
      c.t = '';
      c.el.classList.add('dragging');
      c.el.style.zIndex = 5000 + k;
    });
    Sound.play('pick');
  }
  press.group.forEach((c) => setXY(c.el, c.x + dx, c.y + dy));
}

function onPointerUp(e) {
  if (!press || e.pointerId !== press.id) return;
  const p = press;
  press = null;
  if (!p.started) {
    smartMove(p.card);
    return;
  }
  const dx = e.clientX - p.x0;
  const dy = e.clientY - p.y0;
  const target = findDrop(p, dx, dy);
  if (target) {
    moveCards(p.loc.pile, p.loc.i, p.loc.idx, target.type, target.i);
  } else {
    if (Math.hypot(dx, dy) > 40) Sound.play('invalid');
    render();
  }
}

function onPointerCancel(e) {
  if (!press || e.pointerId !== press.id) return;
  press = null;
  render();
}

/* ================= 힌트 ================= */
let hintTimer = 0;

function clearHints() {
  clearTimeout(hintTimer);
  document.querySelectorAll('.hint').forEach((el) => el.classList.remove('hint'));
}

function targetEl(type, i) {
  const pile = pileOf(type, i);
  if (pile.length) return last(pile).el;
  return type === 'found' ? slots.found[i] : slots.tab[i];
}

function findHint() {
  const sources = [];
  state.tab.forEach((pile, t) => { if (pile.length && last(pile).up) sources.push(['tab', t, pile.length - 1]); });
  if (state.waste.length) sources.push(['waste', 0, state.waste.length - 1]);

  // 1) 위 네 칸으로 올릴 수 있는 카드
  for (const [type, i, idx] of sources) {
    const c = pileOf(type, i)[idx];
    const f = foundationFor(c);
    if (f >= 0) return { group: [c], target: targetEl('found', f) };
  }
  // 2) 뒤집힌 카드를 열어 주는 줄 옮기기
  for (let t = 0; t < 7; t++) {
    const pile = state.tab[t];
    const k = pile.findIndex((c) => c.up);
    if (k < 0) continue;
    for (let u = 0; u < 7; u++) {
      if (u === t || !canTab(pile[k], state.tab[u])) continue;
      if (!state.tab[u].length && k === 0) continue;
      return { group: pile.slice(k), target: targetEl('tab', u) };
    }
  }
  // 3) 뽑은 카드를 줄로
  if (state.waste.length) {
    const c = last(state.waste);
    for (let u = 0; u < 7; u++) {
      if (canTab(c, state.tab[u])) return { group: [c], target: targetEl('tab', u) };
    }
  }
  // 4) 더미에서 쓸 만한 카드가 남았는지
  const reserve = state.stock.concat(state.waste);
  const usable = reserve.some((c) => foundationFor(c) >= 0 || state.tab.some((p) => canTab(c, p)));
  if (usable) return { stock: true };
  return null;
}

function showHint() {
  if (busy || press || state.won) return;
  clearHints();
  const h = findHint();
  if (!h) {
    toast('더 둘 수 있는 곳이 없어요. 되돌리거나 새 게임을 시작해 보세요.');
    Sound.play('invalid');
    return;
  }
  const els = h.stock ? [state.stock.length ? last(state.stock).el : slots.stock] : [...h.group.map((c) => c.el), h.target];
  els.forEach((el) => el.classList.add('hint'));
  if (h.stock) toast(state.stock.length ? '더미에서 카드를 뽑아 보세요.' : '더미를 다시 뒤집어 보세요.');
  Sound.play('hint');
  hintTimer = setTimeout(clearHints, 1600);
}

/* ================= 자동 정리 ================= */
function canAutoFinish() {
  return !!state && !state.won && !busy && !press &&
    !state.stock.length && !state.waste.length &&
    state.tab.some((p) => p.length) &&
    state.tab.every((p) => p.every((c) => c.up));
}

function autoFinish() {
  if (!canAutoFinish()) return;
  busy = true;
  clearHints();
  const step = () => {
    let best = null;
    state.tab.forEach((pile, t) => {
      if (!pile.length) return;
      const c = last(pile);
      const f = foundationFor(c);
      if (f >= 0 && (!best || c.rank < best.c.rank)) best = { c, t, f };
    });
    if (!best) { busy = false; updateHud(); return; }
    moveCards('tab', best.t, state.tab[best.t].length - 1, 'found', best.f);
    if (state.won) { busy = false; return; }
    setTimeout(step, 95);
  };
  step();
}

/* ================= 승리 ================= */
function checkWin() {
  if (!state.found.every((p) => p.length === 13)) return;
  state.won = true;
  stopClock();
  const bonus = Math.max(0, 600 - timer.elapsed) * 2;
  const final = state.score + bonus;
  const records = [];
  stats.won++;
  if (final > stats.bestScore) { stats.bestScore = final; records.push('최고 점수'); }
  if (!stats.bestTime || timer.elapsed < stats.bestTime) { stats.bestTime = timer.elapsed; records.push('최단 시간'); }
  save('stats', stats);
  updateHud();
  winTimer = setTimeout(() => showWin({ bonus, final, records }), 650);
}
let winTimer = 0;

function showWin({ bonus, final, records }) {
  $('w-time').textContent = fmtTime(timer.elapsed);
  $('w-moves').textContent = state.moves;
  $('w-score').textContent = state.score;
  $('w-bonus').textContent = `+${bonus}`;
  $('w-final').textContent = '0';
  $('w-record').textContent = records.length ? `새 기록! ${records.join(' · ')}` : '';
  $('w-totals').textContent = `지금까지 ${stats.played}판 중 ${stats.won}번 이겼어요 · 최고 ${stats.bestScore}점 · 최단 ${fmtTime(stats.bestTime)}`;
  $('win').hidden = false;
  Sound.play('win');
  countUp($('w-final'), final, 1200);
  Confetti.start($('confetti'));
  setTimeout(() => $('btn-again').focus(), 400);
}

function hideWin() {
  $('win').hidden = true;
  Confetti.stop();
}

function countUp(el, value, ms) {
  const t0 = performance.now();
  const tick = (now) => {
    const k = Math.min(1, Math.max(0, (now - t0) / ms));
    el.textContent = Math.round(value * (1 - Math.pow(1 - k, 3)));
    if (k < 1 && !$('win').hidden) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

const Confetti = {
  running: false,
  parts: [],
  start(canvas) {
    this.stop();
    this.running = true;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = innerWidth * dpr;
      canvas.height = innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    this.onResize = resize;
    window.addEventListener('resize', resize);

    const colors = ['#f3d98d', '#e5c372', '#fff4d6', '#c22f3b', '#ff8a8a', '#8fd9cf', '#9fb7ff'];
    const shapes = ['rect', 'rect', 'heart', 'diamond', 'spade', 'star'];
    const paths = {
      heart: new Path2D(SUIT_PATH.heart),
      diamond: new Path2D(SUIT_PATH.diamond),
      spade: new Path2D(SUIT_PATH.spade),
    };
    const parts = (this.parts = []);
    const burst = (x, y, n, spread, power) => {
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * spread;
        const v = power * (0.55 + Math.random() * 0.6);
        parts.push({
          x, y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          r: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.3,
          s: 7 + Math.random() * 9,
          c: colors[(Math.random() * colors.length) | 0],
          k: shapes[(Math.random() * shapes.length) | 0],
          wob: Math.random() * 10,
        });
      }
    };
    const W = () => innerWidth;
    const H = () => innerHeight;
    const plan = [
      [0, () => { burst(W() * 0.15, H(), 70, 1.0, 17); burst(W() * 0.85, H(), 70, 1.0, 17); }],
      [450, () => burst(W() * 0.5, H(), 90, 0.8, 19)],
      [1100, () => { burst(W() * 0.3, H(), 50, 0.9, 16); burst(W() * 0.7, H(), 50, 0.9, 16); }],
      [1900, () => burst(W() * 0.5, H(), 80, 1.2, 18)],
    ];
    const t0 = performance.now();
    let next = 0;
    const frame = (now) => {
      if (!this.running) return;
      const el = now - t0;
      while (next < plan.length && plan[next][0] <= el) plan[next++][1]();
      if (el < 4500 && Math.random() < 0.5) {
        parts.push({
          x: Math.random() * W(), y: -20, vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random() * 2,
          r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.2, s: 6 + Math.random() * 7,
          c: colors[(Math.random() * colors.length) | 0], k: shapes[(Math.random() * shapes.length) | 0], wob: Math.random() * 10,
        });
      }
      ctx.clearRect(0, 0, W(), H());
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.vy += 0.28;
        p.vx *= 0.985;
        p.vy *= 0.985;
        p.x += p.vx + Math.sin((el / 300) + p.wob) * 0.6;
        p.y += p.vy;
        p.r += p.vr;
        if (p.y > H() + 40 && p.vy > 0) { parts.splice(i, 1); continue; }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        if (p.k === 'rect') {
          ctx.scale(1, Math.abs(Math.cos(el / 200 + p.wob)) + 0.2);
          ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        } else if (p.k === 'star') {
          const r = p.s * 0.7;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.quadraticCurveTo(0, 0, r, 0);
          ctx.quadraticCurveTo(0, 0, 0, r);
          ctx.quadraticCurveTo(0, 0, -r, 0);
          ctx.quadraticCurveTo(0, 0, 0, -r);
          ctx.fill();
        } else {
          const k = p.s / 100;
          ctx.scale(k, k);
          ctx.translate(-50, -50);
          ctx.fill(paths[p.k]);
        }
        ctx.restore();
      }
      if (el < 5000 || parts.length) this.raf = requestAnimationFrame(frame);
      else this.running = false;
    };
    this.raf = requestAnimationFrame(frame);
  },
  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    if (this.onResize) window.removeEventListener('resize', this.onResize);
    this.onResize = null;
    this.parts = [];
  },
};

/* ================= 새 게임 ================= */
function shuffle(arr) {
  const rnd = (n) => {
    if (window.crypto && crypto.getRandomValues) {
      const u = new Uint32Array(1);
      crypto.getRandomValues(u);
      return u[0] % n;
    }
    return Math.floor(Math.random() * n);
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

let dealTimer = 0;

function newGame() {
  stopClock();
  clearTimeout(dealTimer);
  clearTimeout(winTimer);
  hideWin();
  clearHints();
  press = null;
  timer.elapsed = 0;
  undoStack = [];
  busy = true;

  const deck = shuffle(cards.slice());
  deck.forEach((c) => {
    c.up = false;
    c.delay = 0;
    c.el.style.transitionDelay = '';
    c.inner.style.transitionDelay = '';
  });
  state = {
    stock: deck,
    waste: [],
    found: [[], [], [], []],
    tab: [[], [], [], [], [], [], []],
    score: 0,
    moves: 0,
    drawMode: settings.draw,
    started: false,
    won: false,
  };
  renderInstant();

  // 한 줄씩 돌아가며 나눠 줘요
  let order = 0;
  const step = 30;
  for (let r = 0; r < 7; r++) {
    for (let t = r; t < 7; t++) {
      const c = state.stock.pop();
      c.up = t === r;
      c.delay = order * step;
      c.el.style.transitionDelay = `${c.delay}ms`;
      c.inner.style.transitionDelay = `${c.delay + 140}ms`;
      state.tab[t].push(c);
      order++;
    }
  }
  render();
  Sound.play('deal', order);

  dealTimer = setTimeout(() => {
    cards.forEach((c) => {
      c.delay = 0;
      c.el.style.transitionDelay = '';
      c.inner.style.transitionDelay = '';
    });
    busy = false;
    updateHud();
  }, order * step + 480);
}

/* ================= 화면 정보 ================= */
function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function updateHud() {
  if (!state) return;
  $('score').textContent = state.score;
  $('time').textContent = fmtTime(timer.elapsed);
  $('moves').textContent = state.moves;
  $('btn-undo').disabled = !undoStack.length || state.won;
  $('btn-auto').classList.toggle('show', canAutoFinish());
}

let toastTimer = 0;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
}

function updateDrawLabel() {
  $('draw-label').textContent = `${settings.draw}장 뽑기`;
  $('btn-draw').title = `한 번에 ${settings.draw}장씩 뽑아요 (눌러서 바꾸기)`;
}

function updateSoundIcon() {
  $('sound-icon').setAttribute('href', settings.sound ? '#i-sound' : '#i-mute');
  $('btn-sound').setAttribute('aria-label', settings.sound ? '소리 끄기' : '소리 켜기');
}

/* ================= 버튼과 키 ================= */
let confirmTimer = 0;
function requestNewGame() {
  const btn = $('btn-new');
  const inProgress = state && state.started && !state.won;
  if (inProgress && !btn.classList.contains('confirm')) {
    btn.classList.add('confirm');
    btn.querySelector('.lbl').textContent = '한 번 더 누르면 새 판';
    toast('진행 중인 판이 있어요. 한 번 더 누르면 새로 시작해요.');
    clearTimeout(confirmTimer);
    confirmTimer = setTimeout(resetConfirm, 2600);
    return;
  }
  resetConfirm();
  newGame();
}
function resetConfirm() {
  clearTimeout(confirmTimer);
  const btn = $('btn-new');
  btn.classList.remove('confirm');
  btn.querySelector('.lbl').textContent = '새 게임';
}

function toggleDraw() {
  settings.draw = settings.draw === 1 ? 3 : 1;
  save('settings', settings);
  updateDrawLabel();
  if (!state.started || state.won) {
    newGame();
    toast(`이제 ${settings.draw}장씩 뽑아요.`);
  } else {
    toast(`다음 판부터 ${settings.draw}장씩 뽑아요.`);
  }
}

function toggleSound() {
  settings.sound = !settings.sound;
  save('settings', settings);
  updateSoundIcon();
  if (settings.sound) Sound.play('hint');
}

function openHelp() {
  $('help-stats').textContent = stats.played
    ? `기록: ${stats.played}판 중 ${stats.won}승 · 최고 ${stats.bestScore}점${stats.bestTime ? ` · 최단 ${fmtTime(stats.bestTime)}` : ''}`
    : '';
  $('help').hidden = false;
  $('btn-help-close').focus();
}

function bindUi() {
  const on = (id, fn) => $(id).addEventListener('click', (e) => { e.currentTarget.blur(); fn(); });
  on('btn-new', requestNewGame);
  on('btn-undo', undo);
  on('btn-hint', showHint);
  on('btn-draw', toggleDraw);
  on('btn-sound', toggleSound);
  on('btn-help', openHelp);
  on('btn-help-close', () => { $('help').hidden = true; });
  on('btn-again', newGame);
  on('btn-auto', autoFinish);
  $('help').addEventListener('click', (e) => { if (e.target.id === 'help') $('help').hidden = true; });

  board.addEventListener('pointerdown', onPointerDown);
  board.addEventListener('pointermove', onPointerMove);
  board.addEventListener('pointerup', onPointerUp);
  board.addEventListener('pointercancel', onPointerCancel);
  board.addEventListener('lostpointercapture', onPointerCancel);
  board.addEventListener('contextmenu', (e) => e.preventDefault());

  // 브라우저는 사용자가 처음 누른 뒤에만 소리를 허락해요
  const unlock = () => Sound.unlock();
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);

  document.addEventListener('keydown', (e) => {
    if (!$('help').hidden) {
      if (e.key === 'Escape') $('help').hidden = true;
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      undo();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!$('win').hidden) {
      if (e.key === 'Enter' || e.key.toLowerCase() === 'n') { e.preventDefault(); newGame(); }
      return;
    }
    switch (e.key.toLowerCase()) {
      case 'z': case 'u': undo(); break;
      case 'h': showHint(); break;
      case 'n': requestNewGame(); break;
      case 'm': toggleSound(); break;
      case ' ': case 'd': e.preventDefault(); drawStock(); break;
      case 'a': autoFinish(); break;
      default: break;
    }
  });

  let raf = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      if (!state || press || !layout) return;
      if (board.clientWidth === layout.bw && board.clientHeight === layout.bh) return;
      renderInstant();
    });
  }).observe(board);
}

/* ================= 시작 ================= */
installSuitSymbols();
createSlots();
createCards();
bindUi();
updateDrawLabel();
updateSoundIcon();
computeLayout();
newGame();
