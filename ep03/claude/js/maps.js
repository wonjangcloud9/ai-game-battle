/* SUNDRIFT GP 2 — the ten circuits: layout, heights, gimmicks, colours, light and weather. Pure data. */
(function (root) {
  'use strict';
  var SD = root.SD, hex = SD.hex;
  function norm3(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function L(h, k) { return SD.lin(hex(h)).map(function (v) { return v * (k === undefined ? 1 : k); }); }
  function env(o) {
    return {
      sunDir: norm3(o.sun), sunCol: L(o.sunCol[0], o.sunCol[1]), skyTop: L(o.top), skyHor: L(o.hor), skyLow: L(o.low),
      ambSky: L(o.ambSky[0], o.ambSky[1]), ambGnd: L(o.ambGnd[0], o.ambGnd[1]), fog: [o.fog, 0.92, o.exp || 1.45, 0],
      cloudA: L(o.cloud[0]), cloudB: L(o.cloud[1]), skyP: [o.cloud[2], o.stars || 0, o.aurora || 0, o.disc === undefined ? 4 : o.disc],
      sea: [L(o.sea[0]), L(o.sea[1]), L(o.sea[2]), L(o.sea[3])], seaP: [o.lava ? 1 : 0, o.foam === undefined ? 1 : o.foam, 0, 0],
      road: L(o.road), line: L(o.line || 0xe8e8e4), night: o.night || [18, 0, 0, 0], lamp: L(o.lamp || 0xffd9a0), wet: o.wet || 0
    };
  }
  var hexes = function (a) { return a.map(hex); };

  SD.MAPS = [
    {
      id: 'cape', medals: [115, 103.5, 94.5, 90], name: '써니 곶', en: 'SUNNY CAPE', level: 1, desc: '바닷바람 부는 섬 한 바퀴. 처음이면 여기부터!', feature: '기본 코스',
      ui: ['#19a7ff', '#ffd45e'], song: 'cape', weather: null,
      env: env({ sun: [-0.46, 0.74, 0.5], sunCol: [0xfff5db, 1.18], top: 0x2d7fe6, hor: 0xc4e8ff, low: 0x2a7bb0, ambSky: [0x9fc3ee, 0.78], ambGnd: [0xa89a7a, 0.62], fog: 0.00125,
        cloud: [0xbcced9, 0xfffdf6, 1], sea: [0x4cdcd6, 0x22a1be, 0x1c659f, 0xdccfa0], road: 0x464951 }),
      ramps: [['s5', 0.36, -0.4]], ice: [], rows: [['s2', 0.6], ['s4b', 0.5], ['s5', 0.75], ['main', 0.25]]
    },
    {
      id: 'neon', medals: [131, 118, 107.5, 102.5], name: '네온 항구', en: 'NEON HARBOR', level: 2, desc: '밤의 도시를 가르는 네온 터널. 직선이 길어 부스터가 터져요.', feature: '네온 터널 · 부스터 발판 9개',
      ui: ['#ff2fa8', '#29e0ff'], song: 'neon', weather: null,
      poly: [[-90, 0, 34], [230, 0, 30], [230, 95, 24], [150, 95, 22], [150, 165, 22], [262, 235, 26], [190, 300, 30], [20, 300, 40], [60, 190, 30], [-10, 120, 28], [-90, 120, 28]],
      elev: [['main', 0, 3.5], ['main', 1, 3.5], ['s1', 0.5, 4], ['s3', 0.5, 5], ['s4', 0.5, 9], ['t5', 0.5, 12.5], ['s6', 0.1, 13], ['s6', 1, 12], ['s7', 0.5, 9.5], ['s8', 0.6, 6], ['s9', 0.5, 4], ['s10', 0.5, 3.5]],
      pads: [['main', 0.34, -3.2, 9], ['main', 0.34, 3.2, 9], ['main', 0.9, 0, 10], ['s3', 0.2, -3, 8], ['s4', 0.75, 3, 9], ['s6', 0.12, 0, 9], ['s6', 0.5, 0, 9], ['s6', 0.88, 0, 9], ['s8', 0.7, -2.6, 9]],
      ramps: [['s8', 0.16, 0]], ice: [], rows: [['s1', 0.5], ['s4', 0.3], ['s6', 0.3], ['s10', 0.5]],
      env: env({ sun: [-0.35, 0.72, -0.5], sunCol: [0x9db4ff, 0.42], top: 0x060a20, hor: 0x4a2270, low: 0x120a2a, ambSky: [0x6a74d0, 0.6], ambGnd: [0x7a3a86, 0.5], fog: 0.0021, exp: 1.7,
        cloud: [0x120c2c, 0x5b3486, 0.55], stars: 1, disc: 2.2, sea: [0x1a3f78, 0x10234f, 0x070f2c, 0x35406a], foam: 0.25, road: 0x3a3c4c, line: 0x63f2ff, night: [18, 0.62, 1.1, 1], lamp: 0xffc890, wet: 0.5 }),
      land: { reach: 74, hills: 0, waste: 26 },
      col: { grass: hexes([0x3c4054, 0x383c50, 0x414660, 0x35394c]), verge: hex(0x454a62), verge2: hex(0x3a3f55), sand: hex(0x565b72), sandB: hex(0x4f546a), sandWet: hex(0x343950), trap: hex(0x5a5f78),
        rock: hex(0x4a4e60), rockB: hex(0x3e4254), rockC: hex(0x5a5f74), red: hex(0xff2fa8), blue: hex(0x2440c8), white: hex(0xd8dcf0), yellow: hex(0x29e0ff), concrete: hex(0x565b70), concreteB: hex(0x4a4f64) },
      rail: [0x29e0ff, 0xff2fa8]
    },
    {
      id: 'snow', medals: [128.5, 116, 105.5, 101], name: '눈꽃 고개', en: 'SNOWFLAKE PASS', level: 3, desc: '굽이굽이 설산 고갯길. 파란 얼음을 밟으면 미끄러져요!', feature: '얼음길 · 점프대 2개',
      ui: ['#4aa8ff', '#eaf6ff'], song: 'snow', weather: 'snow',
      poly: [[-70, 0, 46], [120, 0, 40], [235, 60, 34], [105, 118, 23], [250, 190, 30], [175, 285, 44], [55, 235, 40], [0, 130, 34], [-95, 205, 28], [-190, 90, 48]],
      elev: [['main', 0, 6], ['main', 1, 6.5], ['t2', 0.3, 11], ['t3', 0.5, 17], ['t4', 0.3, 25], ['t5', 0.5, 33], ['s5', 0.6, 35], ['s6', 0.5, 29], ['t7', 0.5, 24], ['t8', 0.4, 22], ['s8', 0.5, 16], ['t9', 0.6, 10], ['s9', 0.7, 7]],
      pads: [['main', 0.95, 0, 9], ['s3', 0.5, 3, 9], ['s5', 0.12, -3, 9], ['s8', 0.05, 3, 8], ['s9', 0.8, 0, 9]],
      ramps: [['s5', 0.5, 0], ['s8', 0.45, 0]],
      ice: [['s1', 0.35, 3.6, 20, 3.4], ['s3', 0.05, -3.8, 20, 3.2], ['s4', 0.3, 3.4, 20, 3.4], ['s6', 0.35, -3.4, 22, 3.6], ['s9', 0.2, 3.6, 26, 3.4]],
      rows: [['s1', 0.1], ['s4', 0.1], ['s6', 0.1], ['s9', 0.05]],
      env: env({ sun: [0.5, 0.6, 0.45], sunCol: [0xfff0d8, 1.12], top: 0x3a86d8, hor: 0xcfe6ff, low: 0xa8cbe6, ambSky: [0xb4cdf0, 0.66], ambGnd: [0xa8b8d6, 0.5], fog: 0.0011, exp: 1.42,
        cloud: [0xc3d2e4, 0xffffff, 1.15], sea: [0xcdeefa, 0x9fd6ee, 0x5fa6cf, 0xe9f4fa], foam: 0.35, road: 0x5a6474, line: 0xffd65a }),
      land: { reach: 90, hills: 26, waste: 60 },
      col: { grass: hexes([0xeef4fb, 0xe4edf7, 0xf7fafd, 0xdde8f4]), verge: hex(0xeaf1f9), verge2: hex(0xd9e5f1), sand: hex(0xdfeaf4), sandB: hex(0xe8f0f8), sandWet: hex(0xb9d3e6), trap: hex(0xffffff),
        rock: hex(0x8d99ac), rockB: hex(0x77849a), rockC: hex(0xaeb9c9), red: hex(0xe2434f), blue: hex(0x2c78d4), leaf: hexes([0xe8f1f8, 0xf4f8fc, 0xdbe7f2, 0xffffff]) }
    },
    {
      id: 'volcano', medals: [145, 130.5, 119, 113.5], name: '불뫼 화산', en: 'FIRE MOUNTAIN', level: 4, desc: '용암 바다 위를 나는 점프 코스. 공중에서 SPACE로 묘기!', feature: '점프대 4개',
      ui: ['#ff4a1c', '#ffb02e'], song: 'volcano', weather: 'ember',
      poly: [[-120, 0, 60], [180, 0, 70], [285, 120, 40], [140, 165, 26], [250, 275, 38], [70, 330, 60], [15, 190, 34], [-120, 270, 42], [-215, 110, 70]],
      elev: [['main', 0, 8], ['main', 1, 9], ['t2', 0.4, 15], ['t3', 0.5, 19], ['s3', 0.7, 24], ['s4', 0.4, 32], ['t5', 0.5, 35], ['s5', 0.8, 29], ['t6', 0.6, 25], ['s6', 0.6, 27], ['t7', 0.5, 26], ['s7', 0.8, 17], ['t8', 0.7, 11], ['s8', 0.8, 8.5]],
      pads: [['main', 0.08, 0, 9], ['main', 0.66, -3.2, 9], ['s1', 0.1, 3, 9], ['s4', 0.1, 0, 9], ['s7', 0.06, 0, 9], ['s8', 0.3, -3, 9]],
      ramps: [['main', 0.22, 0], ['s4', 0.42, 0], ['s6', 0.3, 0], ['s7', 0.34, 0]], ice: [],
      rows: [['s1', 0.6], ['s3', 0.3], ['s5', 0.4], ['s8', 0.7]],
      env: env({ sun: [-0.5, 0.62, 0.42], sunCol: [0xffb27a, 0.72], top: 0x1d1022, hor: 0xa83c1a, low: 0x5a1a0c, ambSky: [0xa8707a, 0.62], ambGnd: [0xff7a3a, 0.5], fog: 0.0019, exp: 1.6,
        cloud: [0x1e1016, 0x8a3a26, 0.95], stars: 0.25, disc: 1.5, sea: [0xffd23a, 0xff6a12, 0xc22a06, 0x3a1410], lava: true, road: 0x4a4348, line: 0xffc24a, night: [18, 0, 0.45, 0] }),
      land: { reach: 66, hills: 24, waste: 44 },
      col: { grass: hexes([0x4a3e42, 0x40363b, 0x54474a, 0x3a3136]), verge: hex(0x54474b), verge2: hex(0x463b40), sand: hex(0x5a3a30), sandB: hex(0x4a3430), sandWet: hex(0xa03c14), trap: hex(0x6a5048),
        rock: hex(0x4c4246), rockB: hex(0x3a3236), rockC: hex(0x5f5256), red: hex(0xff5a1e), blue: hex(0x3a3034), white: hex(0xf0dcc0), leaf: hexes([0x5a4a3a, 0x4a3c32, 0x66543e, 0x3e342c]), concrete: hex(0x7a6c6a), concreteB: hex(0x665a58) }
    },
    {
      id: 'palace', medals: [120, 108, 98.5, 94], name: '단풍 궁궐', en: 'MAPLE PALACE', level: 5, desc: '기와지붕 사이를 누비는 골목 코스. 코너가 쉴 틈 없이 와요.', feature: '연속 코너 12개',
      ui: ['#e0482c', '#ffc44d'], song: 'palace', weather: 'leaf',
      poly: [[-165, 0, 34], [120, 0, 24], [120, 72, 22], [205, 72, 24], [205, 185, 26], [110, 185, 22], [85, 125, 24], [15, 125, 24], [15, 215, 28], [-95, 215, 30], [-95, 130, 22], [-165, 105, 30]],
      elev: [['main', 0, 5], ['main', 1, 5], ['s2', 0.5, 7], ['s3', 0.5, 10], ['s4', 0.5, 13], ['s6', 0.5, 11], ['s7', 0.6, 14], ['s8', 0.5, 17], ['s9', 0.5, 13], ['s10', 0.5, 9], ['s11', 0.5, 6]],
      pads: [['main', 0.32, 0, 9], ['main', 0.92, 3, 9], ['s3', 0.3, -3, 8], ['s7', 0.1, 3, 8], ['s11', 0.4, 0, 8]],
      ramps: [['s8', 0.3, 0]], ice: [], rows: [['main', 0.2], ['s3', 0.7], ['s6', 0.5], ['s9', 0.5]],
      env: env({ sun: [0.6, 0.5, -0.42], sunCol: [0xffcf90, 1.2], top: 0x4a78c4, hor: 0xffdcae, low: 0xc99a6a, ambSky: [0xc4bcd4, 0.66], ambGnd: [0xb8906a, 0.56], fog: 0.0016,
        cloud: [0xd9a890, 0xfff0d8, 0.9], sea: [0x7fc0b0, 0x3f8f90, 0x2a6474, 0xcdb890], foam: 0.4, road: 0x565050 }),
      land: { reach: 84, hills: 15, waste: 60 },
      col: { grass: hexes([0xc9b45a, 0xb8a54e, 0xd6bf66, 0xa8a04c]), verge: hex(0xbfae58), verge2: hex(0xaa9a4c), trap: hex(0xe2cc98), red: hex(0xc8402c), blue: hex(0x5e6268), white: hex(0xe9e2d2), yellow: hex(0x2f8f6f),
        leaf: hexes([0xe5532a, 0xf08a24, 0xd63a26, 0xf6b732]), concrete: hex(0xcfc7ba), concreteB: hex(0xbdb4a6) }
    },
    {
      id: 'desert', medals: [127.5, 114.5, 104.5, 100], name: '모래 왕국', en: 'SAND KINGDOM', level: 2, desc: '피라미드 사이를 달리는 사막. 회오리에 올라타면 하늘로 날아요!', feature: '회오리 3개 · 모래 늪',
      ui: ['#f2a03a', '#7a3fd0'], song: 'desert', weather: 'sand',
      poly: [[-140, 0, 56], [170, 0, 54], [245, 95, 34], [140, 150, 30], [185, 255, 40], [40, 250, 46], [-15, 145, 32], [-110, 225, 38], [-215, 130, 56]],
      elev: [['main', 0, 5], ['main', 1, 6], ['s1', 0.5, 9], ['s2', 0.5, 14], ['s3', 0.5, 17], ['s4', 0.5, 14], ['s5', 0.5, 9], ['s6', 0.5, 12], ['s7', 0.5, 9], ['s8', 0.5, 6]],
      pads: [['main', 0.3, 0, 9], ['main', 0.92, -3, 9], ['s2', 0.15, 3, 8], ['s4', 0.2, 0, 9], ['s7', 0.3, 0, 9]],
      ramps: [['s4', 0.55, 0]], ice: [], mud: [['main', 0.5, 4.2, 16, 2.3], ['s3', 0.3, -4.2, 14, 2.3], ['s5', 0.35, 4.2, 14, 2.3], ['s8', 0.3, -4.2, 14, 2.3]],
      haz: [['twister', 'main', 0.72, 4.4, 5.2, 0], ['twister', 's2', 0.6, 4, 4.6, 0.4], ['twister', 's7', 0.7, 4.2, 5.6, 0.7]],
      rows: [['s1', 0.5], ['s3', 0.75], ['s6', 0.4], ['main', 0.12]],
      env: env({ sun: [-0.62, 0.42, 0.5], sunCol: [0xffc27a, 1.3], top: 0x3a5cb4, hor: 0xffc890, low: 0xd98a4e, ambSky: [0xb4a8d8, 0.66], ambGnd: [0xd09058, 0.6], fog: 0.0015, exp: 1.5,
        cloud: [0xe8a878, 0xffe8c8, 0.62], disc: 6, sea: [0xe6b066, 0xdda257, 0xcf8f48, 0xe9bd78], foam: 0, road: 0x6a5a4c, line: 0xfff0cc }),
      land: { reach: 96, hills: 20, waste: 60 },
      col: { grass: hexes([0xe8b565, 0xdfa856, 0xf0c278, 0xd99d4c]), verge: hex(0xe2ae60), verge2: hex(0xd49e52), sand: hex(0xeec07a), sandB: hex(0xe6b46a), sandWet: hex(0xd6a058), trap: hex(0xf2cc8c),
        rock: hex(0xb8764a), rockB: hex(0xa0633c), rockC: hex(0xcf8f5e), red: hex(0x7a3fd0), blue: hex(0x1fa89a), white: hex(0xfff0d2), leaf: hexes([0x5a9a4a, 0x4a8a44, 0x6aa850, 0x3f7a3c]), concrete: hex(0xd9b98a), concreteB: hex(0xc6a474) }
    },
    {
      id: 'candy', medals: [115, 103.5, 94, 90], name: '과자 나라', en: 'CANDY LAND', level: 2, desc: '딸기우유 바다 옆 달콤한 코스. 젤리를 밟으면 통통 튀어요!', feature: '젤리 트램펄린 5개',
      ui: ['#ff6fb0', '#5fd8d0'], song: 'candy', weather: 'sprinkle',
      poly: [[-80, 0, 36], [130, 0, 40], [215, 85, 36], [130, 165, 32], [185, 262, 38], [50, 305, 42], [-10, 190, 32], [-118, 232, 36], [-190, 110, 50]],
      elev: [['main', 0, 5], ['main', 1, 5], ['s1', 0.5, 8], ['s2', 0.5, 12], ['s3', 0.5, 15], ['s4', 0.5, 13], ['s5', 0.5, 9], ['s6', 0.5, 10], ['s7', 0.5, 7], ['s8', 0.5, 5]],
      pads: [['main', 0.88, 0, 9], ['s2', 0.1, 0, 9], ['s4', 0.12, 3, 9], ['s7', 0.1, 0, 9]],
      ramps: [['main', 0.32, 0, 'jelly'], ['s1', 0.15, 0, 'jelly'], ['s4', 0.4, 0, 'jelly'], ['s5', 0.2, 0, 'jelly'], ['s7', 0.4, 0, 'jelly']], ice: [],
      mud: [['s3', 0.3, 4.2, 14, 2.3], ['s6', 0.3, -4.2, 14, 2.3]],
      rows: [['s2', 0.6], ['s3', 0.75], ['s6', 0.75], ['s8', 0.4]],
      env: env({ sun: [-0.4, 0.78, 0.45], sunCol: [0xfff0e8, 1.1], top: 0x6fb4ff, hor: 0xffd9ee, low: 0xf0a8cc, ambSky: [0xd4c0f4, 0.8], ambGnd: [0xf0a8c4, 0.62], fog: 0.0012, exp: 1.4,
        cloud: [0xf4b8dc, 0xffffff, 1.15], sea: [0xffc4dc, 0xffa4c8, 0xf088b4, 0xfff0f6], foam: 0.9, road: 0x7a5648, line: 0xfff4e4 }),
      land: { reach: 84, hills: 17, waste: 60 },
      col: { grass: hexes([0xa8ecc8, 0x98e4bc, 0xb8f4d4, 0x8edcb4]), verge: hex(0xffe4a8), verge2: hex(0xffd68c), sand: hex(0xfff0d8), sandB: hex(0xffe8c8), sandWet: hex(0xffc8dc), trap: hex(0xffe0ec),
        rock: hex(0xb07858), rockB: hex(0x9a6446), rockC: hex(0xc88e6c), red: hex(0xff5f9e), blue: hex(0x4fc8e8), white: hex(0xfffaf4), yellow: hex(0xffd84a), leaf: hexes([0xff9ccc, 0xffb4d8, 0xff88bc, 0xffd0e6]), concrete: hex(0xf4e0d0), concreteB: hex(0xe8ccb8) }
    },
    {
      id: 'dino', medals: [141, 127, 115.5, 110.5], name: '공룡 정글', en: 'DINO JUNGLE', level: 3, desc: '길 건너는 공룡을 조심하세요. 부딪히면 빙글빙글 돌아요!', feature: '공룡 건널목 4곳 · 진흙탕',
      ui: ['#3fae4a', '#ffc53a'], song: 'dino', weather: 'firefly',
      poly: [[-130, 0, 40], [90, 0, 30], [132, 82, 26], [232, 62, 30], [285, 172, 38], [190, 245, 30], [108, 180, 26], [28, 262, 32], [-70, 178, 30], [-172, 205, 38], [-212, 80, 44]],
      elev: [['main', 0, 6], ['main', 1, 6], ['s1', 0.5, 8], ['s2', 0.5, 11], ['s3', 0.5, 16], ['s4', 0.5, 20], ['s5', 0.5, 17], ['s6', 0.5, 13], ['s7', 0.5, 16], ['s8', 0.5, 13], ['s9', 0.5, 10], ['s10', 0.5, 7]],
      pads: [['main', 0.2, 0, 9], ['main', 0.94, 3, 9], ['s3', 0.1, 0, 9], ['s6', 0.12, -3, 9], ['s9', 0.15, 0, 9]],
      ramps: [['s3', 0.4, 0], ['s9', 0.5, 0]], ice: [], mud: [['s2', 0.3, -4.2, 14, 2.3], ['s4', 0.5, 4.2, 14, 2.3], ['s7', 0.6, 4.2, 14, 2.3], ['s10', 0.3, -4.2, 14, 2.3]],
      haz: [['dino', 'main', 0.32, 17, 9, 0], ['dino', 's4', 0.2, 17, 8.4, 0.3], ['dino', 's6', 0.7, 17, 8, 0.6], ['dino', 's8', 0.5, 17, 9.4, 0.15]],
      rows: [['main', 0.4], ['s2', 0.8], ['s5', 0.5], ['s7', 0.25]],
      env: env({ sun: [0.42, 0.7, 0.5], sunCol: [0xfff0b8, 1.05], top: 0x2f86b8, hor: 0xd4f0c0, low: 0x4a8a5a, ambSky: [0x98ccb0, 0.7], ambGnd: [0x6a8a44, 0.6], fog: 0.0026, exp: 1.5,
        cloud: [0xb4d4b4, 0xfcfff0, 0.9], sea: [0x5cc890, 0x2f9a74, 0x1c6a58, 0xc4b878], foam: 0.5, road: 0x5c5444, line: 0xffe08a }),
      land: { reach: 84, hills: 25, waste: 60 },
      col: { grass: hexes([0x4a9a38, 0x3f8c32, 0x58a840, 0x357c2c]), verge: hex(0x5a9a3c), verge2: hex(0x4a8834), sand: hex(0xb89a5c), sandB: hex(0xa88a50), sandWet: hex(0x8a7444), trap: hex(0x9a8450),
        rock: hex(0x6a6a58), rockB: hex(0x585a4a), rockC: hex(0x7e7e68), red: hex(0xf07a1e), blue: hex(0x2c7a4a), white: hex(0xf4ecd0), leaf: hexes([0x3c9a3a, 0x2f8434, 0x54b03e, 0x267030]) }
    },
    {
      id: 'ghost', medals: [130, 117, 106.5, 102], name: '유령 마을', en: 'GHOST TOWN', level: 4, desc: '달빛만 비추는 으스스한 마을. 유령이 부스터를 훔쳐 가요. 부스터로 들이받으면 되찾아요!', feature: '부스터 도둑 유령 8마리',
      ui: ['#8a5bff', '#7dffb0'], song: 'ghost', weather: 'wisp',
      poly: [[-100, 0, 30], [150, 0, 26], [172, 88, 23], [262, 112, 26], [228, 226, 30], [122, 200, 23], [90, 285, 28], [-40, 285, 30], [-22, 178, 24], [-125, 168, 26], [-165, 78, 28]],
      elev: [['main', 0, 5], ['main', 1, 5], ['s1', 0.5, 7], ['s2', 0.5, 11], ['s3', 0.5, 15], ['s4', 0.5, 13], ['s5', 0.5, 10], ['s6', 0.5, 8], ['s7', 0.5, 11], ['s8', 0.5, 13], ['s9', 0.5, 9], ['s10', 0.5, 6]],
      pads: [['main', 0.3, 0, 9], ['main', 0.92, -3, 9], ['s3', 0.12, 3, 9], ['s6', 0.12, 0, 9], ['s8', 0.12, 0, 9]],
      ramps: [['s6', 0.42, 0]], ice: [], mud: [],
      haz: [['ghost', 'main', 0.2, 5, 4.4, 0], ['ghost', 'main', 0.42, 5, 4.4, 0.5], ['ghost', 's3', 0.55, 5, 3.8, 0.2], ['ghost', 's4', 0.6, 5, 4.2, 0.7], ['ghost', 's5', 0.5, 5, 4, 0.1], ['ghost', 's7', 0.5, 5, 3.8, 0.6], ['ghost', 's8', 0.65, 5, 4.4, 0.3], ['ghost', 's10', 0.5, 5, 4, 0.8]],
      rows: [['s1', 0.5], ['s3', 0.8], ['s6', 0.9], ['s9', 0.5]],
      env: env({ sun: [-0.5, 0.62, -0.45], sunCol: [0xa8c8ff, 0.55], top: 0x0a1030, hor: 0x3a4a78, low: 0x141c30, ambSky: [0x6a80c0, 0.55], ambGnd: [0x4a5a6a, 0.5], fog: 0.0032, exp: 1.75,
        cloud: [0x161c34, 0x56689a, 0.8], stars: 0.7, disc: 9, sea: [0x2c5a58, 0x1c3c48, 0x101c30, 0x3a4a48], foam: 0.2, road: 0x3e4250, line: 0xa8ffc8, night: [18, 0.42, 1.5, 0.35], lamp: 0xa4ffb8 }),
      land: { reach: 78, hills: 16, waste: 50 },
      col: { grass: hexes([0x3c4e44, 0x34463e, 0x46584a, 0x2e3e38]), verge: hex(0x44564a), verge2: hex(0x384a40), sand: hex(0x4a4c48), sandB: hex(0x424440), sandWet: hex(0x30383a), trap: hex(0x54524a),
        rock: hex(0x565a66), rockB: hex(0x464a56), rockC: hex(0x686c78), red: hex(0x7a48d8), blue: hex(0x2a3048), white: hex(0xc4cce0), yellow: hex(0x8affb0), leaf: hexes([0x4a3a5c, 0x3c3050, 0x584468, 0x32283f]), concrete: hex(0x6a6e7c), concreteB: hex(0x5a5e6c) }
    },
    {
      id: 'moon', medals: [134.5, 121, 110, 105], name: '달 기지', en: 'MOON BASE', level: 5, desc: '중력이 약한 달 위의 코스. 한 번 뛰면 한참을 날아요!', feature: '약한 중력 · 초대형 점프 4개',
      ui: ['#5fa8ff', '#e8ecff'], song: 'moon', weather: null, gravity: 12.5,
      poly: [[-170, 0, 58], [200, 0, 58], [285, 110, 42], [155, 178, 36], [195, 288, 44], [-25, 305, 58], [-78, 182, 40], [-215, 175, 52]],
      elev: [['main', 0, 5], ['main', 1, 5], ['s1', 0.5, 6], ['s2', 0.5, 8], ['s3', 0.5, 10], ['s4', 0.5, 11], ['s5', 0.5, 9], ['s6', 0.5, 7], ['s7', 0.5, 5]],
      pads: [['main', 0.1, 0, 9], ['main', 0.95, 0, 9], ['s2', 0.05, 0, 8], ['s4', 0.04, 0, 9], ['s6', 0.6, 0, 9]],
      ramps: [['main', 0.26, 0], ['s4', 0.14, 0], ['s5', 0.08, 0], ['s7', 0.1, 0]], ice: [], mud: [],
      rows: [['main', 0.75], ['s1', 0.5], ['s3', 0.5], ['s5', 0.5]],
      env: env({ sun: [0.6, 0.55, 0.4], sunCol: [0xfffaf0, 1.35], top: 0x02030a, hor: 0x0c1430, low: 0x05070f, ambSky: [0x7c8cc0, 0.42], ambGnd: [0x7a8098, 0.42], fog: 0.00035, exp: 1.4,
        cloud: [0x04050c, 0x141a38, 0.25], stars: 1, disc: 3, sea: [0x141a34, 0x0a0e20, 0x04060e, 0x2a3048], foam: 0, road: 0x3c4254, line: 0x6ad4ff, night: [18, 0, 0.3, 0.8] }),
      land: { reach: 80, hills: 14, waste: 44 },
      col: { grass: hexes([0xa4a8b4, 0x989ca8, 0xb0b4c0, 0x8e929e]), verge: hex(0xb4b8c4), verge2: hex(0xa2a6b2), sand: hex(0x8e929e), sandB: hex(0x868a96), sandWet: hex(0x5a5e6c), trap: hex(0xc0c4d0),
        rock: hex(0x7e8290), rockB: hex(0x6a6e7c), rockC: hex(0x989caa), red: hex(0xff7a2e), blue: hex(0x2f6fe0), white: hex(0xeef2ff), yellow: hex(0x6ad4ff), concrete: hex(0xc4cad8), concreteB: hex(0xb0b6c6) },
      rail: [0x6ad4ff, 0xff9a4a]
    }
  ];
  SD.MAPS[0].spec = SD.TRACK_SPEC;
  SD.MAPS[0].land = { reach: 82, hills: 17, waste: 60 };
  SD.MAPS[0].col = {};

  /** Rounded polygon [[u, v, radius], …] -> straight / arc segments that always close. */
  SD.polySegs = function (P) {
    var n = P.length, T = [], A = [], out = [], i;
    for (i = 0; i < n; i++) {
      var a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n];
      A[i] = SD.wrapAngle(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]));
      T[i] = b[2] * Math.tan(Math.abs(A[i]) / 2);
    }
    for (i = 0; i < n; i++) {
      var j = (i + 1) % n;
      out.push({ t: 'S', len: Math.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1]) - T[i] - T[j], id: i ? 's' + i : 'main' });
      out.push({ t: 'A', ang: A[j] * 180 / Math.PI, r: P[j][2], id: 't' + (i + 1) });
    }
    return out;
  };
  SD.MAPS.forEach(function (m, i) {
    m.index = i;
    if (m.poly) {
      var segs = SD.polySegs(m.poly);
      m.spec = { name: m.en, halfWidth: 7.5, runoff: 3.6, startAt: segs[0].len * 0.6, segs: segs, elev: m.elev, pads: m.pads };
    }
  });
  /** Track for map i (cached: the lobby cards, the minimap and the race share it). */
  var cache = [];
  SD.trackFor = function (i) { return cache[i] || (cache[i] = new SD.Track(SD.MAPS[i].spec, SD.MAPS[i])); };
})(typeof window !== 'undefined' ? window : globalThis);
