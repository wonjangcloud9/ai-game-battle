/* 솔솔 카드놀이 — 카드 그림. 무늬, 숫자 배치, 그림 카드(여우·부엉이·곰), 뒷면, 아이콘까지 전부 여기서 직접 그려요. */
(function (root) {
  'use strict';

  const RED = '#cf3d33', INK = '#23313b', CREAM = '#fdf9ef', GOLD = '#e3b341', DARK = '#2b2320', BACK = '#bf4b3a';
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  /* 32×32 칸에 그린 네 무늬: 스페이드, 하트, 다이아, 클로버 */
  const SUIT_D = [
    'M16 2C16 2 29 11.5 29 19.6c0 3.9-3 6.4-6.2 6.4-2.4 0-4.4-1.2-5.5-3 .3 3 1.3 5.4 3.7 7H11c2.4-1.600 3.400-4 3.700-7-1.100 1.800-3.100 3-5.500 3C6 26 3 23.500 3 19.600 3 11.500 16 2 16 2z',
    'M16 29S3 20.5 3 11c0-4.500 3.500-8 7.500-8 2.500 0 4.500 1.300 5.500 3.500C17 4.300 19 3 21.500 3c4 0 7.500 3.500 7.500 8 0 9.500-13 18-13 18z',
    'M16 2q4.500 8 12 14-7.500 6-12 14-4.500-8-12-14 7.500-6 12-14z'
  ];
  const SUIT = [
    '<path d="' + SUIT_D[0] + '"/>',
    '<path d="' + SUIT_D[1] + '"/>',
    '<path d="' + SUIT_D[2] + '"/>',
    '<circle cx="16" cy="8.800" r="6.500"/><circle cx="8.900" cy="18.600" r="6.500"/><circle cx="23.100" cy="18.600" r="6.500"/><path d="M16 12l5 6-3.400 3.500c.300 3.300 1.300 6 3.600 8H10.800c2.300-2 3.300-4.700 3.600-8L11 18z"/>'
  ];

  const ICON = {
    'new': '<rect x="5" y="3" width="14" height="18" rx="2.500"/><path d="M12 8.500v7M8.500 12h7"/>',
    'undo': '<path d="M8.500 5L4 9.500 8.500 14"/><path d="M4.500 9.500H14a5.500 5.500 0 0 1 0 11h-3.500"/>',
    'hint': '<path d="M9.500 19h5M10.500 22h3"/><path d="M12 3a6 6 0 0 0-3.600 10.800c.700.600 1.100 1.300 1.100 2.200h5c0-.900.400-1.600 1.100-2.200A6 6 0 0 0 12 3z"/>',
    'set': '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    'snd': '<path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4z"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"/>',
    'mute': '<path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4z"/><path d="M16 9.500l5 5M21 9.500l-5 5"/>',
    'play': '<path d="M7 4.500l12 7.500-12 7.500z" fill="currentColor"/>',
    'again': '<path d="M18.400 12a6.400 6.400 0 1 1-2-4.600"/><path d="M17 3.700v4h-4"/>'
  };

  function defs() {
    let s = '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden"><defs>';
    for (let i = 0; i < 4; i++) s += '<symbol id="su' + i + '" viewBox="0 0 32 32">' + SUIT[i] + '</symbol>';
    for (const k in ICON) s += '<symbol id="i-' + k + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICON[k] + '</symbol>';
    // 솔방울
    s += '<symbol id="cone" viewBox="0 0 32 32"><path d="M16 3c7 5 10 12 8 19-1.500 5-5 7.500-8 7.500s-6.500-2.500-8-7.500c-2-7 1-14 8-19z" fill="currentColor"/>' +
      '<path d="M10.800 10.500L16 14.500l5.200-4M8.600 16.500L16 21.500l7.400-5M10 23l6 3.800 6-3.800" fill="none" style="stroke:var(--cone-line,#fdf9ef)" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"/></symbol>';
    // 뒷면: 솔잎 무늬
    s += '<pattern id="bp" width="12" height="20" patternUnits="userSpaceOnUse"><g stroke="#fde6cc" stroke-opacity=".55" stroke-width=".9" stroke-linecap="round" fill="none">' +
      '<path d="M6 9V2M6 9L2.600 3.600M6 9l3.400-5.400M0 19v-7M0 19l3.400-5.400M12 19v-7M12 19l-3.400-5.400"/></g></pattern>';
    s += '<clipPath id="fclip"><rect x="20.500" y="20.500" width="59" height="99" rx="4.500"/></clipPath>';
    s += '<symbol id="back" viewBox="0 0 100 140"><rect x=".5" y=".5" width="99" height="139" rx="7.500" fill="' + CREAM + '" stroke="#cfc6b2"/>' +
      '<rect x="5" y="5" width="90" height="130" rx="4.500" fill="' + BACK + '"/><rect x="5" y="5" width="90" height="130" rx="4.500" fill="url(#bp)"/>' +
      '<rect x="8.500" y="8.500" width="83" height="123" rx="3" fill="none" stroke="#fde6cc" stroke-opacity=".75" stroke-width=".8"/>' +
      '<circle cx="50" cy="70" r="15.500" fill="' + CREAM + '"/><circle cx="50" cy="70" r="12.800" fill="none" stroke="' + BACK + '" stroke-width=".8"/>' +
      '<use href="#cone" x="41" y="61" width="18" height="18" style="color:' + BACK + '"/></symbol>';
    return s + '</defs></svg>';
  }

  function pip(s, x, y, sz, flip, extra) {
    const h = sz / 2;
    return '<use href="#su' + s + '" x="' + (x - h) + '" y="' + (y - h) + '" width="' + sz + '" height="' + sz + '"' +
      (flip ? ' transform="rotate(180 ' + x + ' ' + y + ')"' : '') + (extra || '') + '/>';
  }

  /* 숫자 카드의 무늬 자리 [x, y, 뒤집기] */
  const A = 33, B = 67, C = 50;
  const SIX = [[A, 34], [B, 34], [A, 70], [B, 70], [A, 106, 1], [B, 106, 1]];
  const EIGHT = [[A, 31], [B, 31], [A, 57], [B, 57], [A, 83, 1], [B, 83, 1], [A, 109, 1], [B, 109, 1]];
  const SPOTS = {
    1: [[C, 34], [C, 106, 1]],
    2: [[C, 34], [C, 70], [C, 106, 1]],
    3: [[A, 34], [B, 34], [A, 106, 1], [B, 106, 1]],
    4: [[A, 34], [B, 34], [A, 106, 1], [B, 106, 1], [C, 70]],
    5: SIX,
    6: SIX.concat([[C, 52]]),
    7: SIX.concat([[C, 52], [C, 88, 1]]),
    8: EIGHT.concat([[C, 70]]),
    9: EIGHT.concat([[C, 44], [C, 96, 1]])
  };

  function spots(s, r) {
    const sz = r >= 8 ? 17 : 19;
    return SPOTS[r].map(p => pip(s, p[0], p[1], sz, p[2])).join('');
  }

  /* 에이스: 솔잎 고리 안에 큰 무늬 */
  function ace(s) {
    let o = '<g stroke="#5d8a6c" stroke-width="1.100" stroke-linecap="round" opacity=".8">';
    for (let i = 0; i < 24; i++) {
      const a = i * Math.PI / 12, x = 50 + 31 * Math.cos(a), y = 70 + 31 * Math.sin(a);
      for (const d of [0.75, 2.4]) o += '<path d="M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'l' + (7 * Math.cos(a + d)).toFixed(1) + ' ' + (7 * Math.sin(a + d)).toFixed(1) + '"/>';
    }
    return o + '</g><circle cx="50" cy="70" r="31" fill="none" stroke="#5d8a6c" stroke-width=".9" opacity=".55"/>' + pip(s, 50, 70, 38);
  }

  function eyes(x1, x2, y) {
    return '<ellipse cx="' + x1 + '" cy="' + y + '" rx="2.700" ry="3.100" fill="' + DARK + '"/><ellipse cx="' + x2 + '" cy="' + y + '" rx="2.700" ry="3.100" fill="' + DARK + '"/>' +
      '<circle cx="' + (x1 + 0.9) + '" cy="' + (y - 1.1) + '" r=".9" fill="#fff"/><circle cx="' + (x2 + 0.9) + '" cy="' + (y - 1.1) + '" r=".9" fill="#fff"/>';
  }

  /* J — 깃털 모자를 쓴 여우 */
  function fox(col) {
    const fur = '#e8873d', wh = '#fff5e4';
    return '<path d="M29 53l2-26 16 17zM71 53l-2-26-16 17z" fill="' + fur + '"/>' +
      '<path d="M33 46l.6-12L42 43zM67 46l-.6-12L58 43z" fill="#7a3f1c"/>' +
      '<path d="M25 56q5-14 25-15 20 1 25 15-3 16-25 34-22-18-25-34z" fill="' + fur + '"/>' +
      '<path d="M25 56q11 4 19 14 4 8 6 20-22-18-25-34zM75 56q-11 4-19 14-4 8-6 20 22-18 25-34z" fill="' + wh + '"/>' +
      eyes(40, 60, 59) +
      '<path d="M46 84q4-2 8 0-2 5-4 6-2-1-4-6z" fill="' + DARK + '"/>' +
      '<path d="M34 44q16-17 32 0-16-6-32 0z" fill="' + col + '"/>' +
      '<path d="M59 38q9-16 17-14-3 12-14 17z" fill="' + GOLD + '" stroke="#b98a1e" stroke-width=".6"/>';
  }

  /* Q — 작은 관을 쓴 부엉이 */
  function owl(col) {
    const fe = '#8f6b4e', dk = '#6c4d37', disc = '#f8ead0';
    return '<path d="M27 52l1-23 15 12zM73 52l-1-23-15 12z" fill="' + dk + '"/>' +
      '<ellipse cx="50" cy="65" rx="25" ry="26" fill="' + fe + '"/>' +
      '<path d="M41 81q3 4 6 0M47 81q3 4 6 0M53 81q3 4 6 0M44 86q3 4 6 0M50 86q3 4 6 0" fill="none" stroke="' + dk + '" stroke-width="1.400" stroke-linecap="round"/>' +
      '<circle cx="39.500" cy="61" r="11.500" fill="' + disc + '"/><circle cx="60.500" cy="61" r="11.500" fill="' + disc + '"/>' +
      '<circle cx="39.500" cy="61" r="5.400" fill="' + DARK + '"/><circle cx="60.500" cy="61" r="5.400" fill="' + DARK + '"/>' +
      '<circle cx="41.300" cy="59.200" r="1.700" fill="#fff"/><circle cx="62.300" cy="59.200" r="1.700" fill="#fff"/>' +
      '<path d="M46.600 68h6.800L50 76z" fill="#e6a23c"/>' +
      '<path d="M37 42l2-11 5.500 6L50 27l5.500 10 5.500-6 2 11q-13-4-26 0z" fill="' + GOLD + '" stroke="#b98a1e" stroke-width=".7" stroke-linejoin="round"/>' +
      '<circle cx="50" cy="27.500" r="2.100" fill="' + col + '"/><circle cx="39" cy="31.500" r="1.600" fill="' + col + '"/><circle cx="61" cy="31.500" r="1.600" fill="' + col + '"/>';
  }

  /* K — 왕관을 쓴 곰 */
  function bear(col) {
    const fur = '#80583f', dk = '#5d3f2d', mz = '#ecd6b4';
    return '<circle cx="31" cy="47" r="8.500" fill="' + fur + '"/><circle cx="69" cy="47" r="8.500" fill="' + fur + '"/>' +
      '<circle cx="31" cy="47" r="4.400" fill="' + dk + '"/><circle cx="69" cy="47" r="4.400" fill="' + dk + '"/>' +
      '<ellipse cx="50" cy="65" rx="25" ry="24" fill="' + fur + '"/>' +
      '<ellipse cx="50" cy="74" rx="11.500" ry="8.600" fill="' + mz + '"/>' +
      '<ellipse cx="50" cy="70" rx="4.400" ry="3.100" fill="' + DARK + '"/>' +
      '<path d="M50 73v3.200M46 76.200q2 2.600 4 0 2 2.600 4 0" fill="none" stroke="' + DARK + '" stroke-width="1.300" stroke-linecap="round"/>' +
      eyes(40.5, 59.5, 61) +
      '<path d="M35 44l-2-18 9 8 8-11 8 11 9-8-2 18q-15-5-30 0z" fill="' + GOLD + '" stroke="#b98a1e" stroke-width=".7" stroke-linejoin="round"/>' +
      '<circle cx="33" cy="26" r="2.100" fill="' + col + '"/><circle cx="50" cy="23" r="2.100" fill="' + col + '"/><circle cx="67" cy="26" r="2.100" fill="' + col + '"/>';
  }

  function court(s, r, col) {
    const tint = (s === 1 || s === 2) ? '#fbe7dd' : '#e4ece7';
    let o = '<rect x="20" y="20" width="60" height="100" rx="5" fill="' + tint + '" stroke="' + col + '" stroke-opacity=".4"/><g clip-path="url(#fclip)">' +
      '<g opacity=".16">' + pip(s, 28.5, 29, 10) + pip(s, 71.5, 29, 10) + '</g>' +
      '<path d="M20 120v-14q4-14 19-18l11 6 11-6q15 4 19 18v14z" fill="' + col + '"/>';
    o += r === 12
      ? '<path d="M27 93q23 12 46 0l2 7q-25 13-50 0z" fill="' + CREAM + '"/><path d="M36 99.500v2.400M44 102.400v2.400M56 102.400v2.400M64 99.500v2.400" stroke="' + DARK + '" stroke-width="1.400" stroke-linecap="round"/>'
      : '<path d="M39 88l11 12 11-12-3.500-2.500L50 94l-7.500-8.500z" fill="' + CREAM + '"/>';
    o += pip(s, 50, r === 12 ? 113 : 110, 10, 0, ' fill="' + CREAM + '"');
    return o + (r === 10 ? fox(col) : r === 11 ? owl(col) : bear(col)) + '</g>';
  }

  function face(id) {
    const s = (id / 13) | 0, r = id % 13, col = (s === 1 || s === 2) ? RED : INK, ten = r === 9;
    const ix = '<text x="12" y="21.500" text-anchor="middle" font-size="' + (ten ? 16 : 18) + '"' + (ten ? ' letter-spacing="-1.500"' : '') + '>' + RANKS[r] + '</text>' + pip(s, 12, 31, 11);
    let o = '<svg viewBox="0 0 100 140" class="cf" fill="' + col + '"><rect x=".5" y=".5" width="99" height="139" rx="7.500" fill="' + CREAM + '" stroke="#cfc6b2"/>';
    // 넓은 화면용: 모서리 숫자 + 전통 배치
    o += '<g class="std">' + ix + '<g transform="rotate(180 50 70)">' + ix + '</g>' + (r === 0 ? ace(s) : r < 10 ? spots(s, r) : '') + '</g>';
    // 작은 화면용: 큰 숫자 + 큰 무늬
    o += '<g class="cmp"><text x="7" y="35" font-size="' + (ten ? 31 : 34) + '"' + (ten ? ' letter-spacing="-3.500"' : '') + '>' + RANKS[r] + '</text>' + pip(s, 79, 23, 25) + (r < 10 ? pip(s, 50, 93, 56) : '') + '</g>';
    if (r >= 10) o += '<g class="pt">' + court(s, r, col) + '</g>';
    return o + '</svg>';
  }

  const back = () => '<svg viewBox="0 0 100 140"><use href="#back"/></svg>';

  (root.SS = root.SS || {}).Art = { defs, face, back, SUIT_D, RED, INK, GOLD, CREAM };
})(window);
