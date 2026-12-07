/* 달그락 토스트 — 설정값. 가게·메뉴·사람 이름은 전부 이 게임을 위해 새로 지은 것. */
(function () {
  'use strict';
  const T = window.T = {};
  T.W = 1600; T.H = 900;
  T.SHOP = '달그락 토스트';

  // 가슴에 단 카메라: 철판 앞 가장자리 위 75cm 에서 50도 아래를 본다 (단위 cm)
  T.CAM = { z: 75, pitch: 50 * Math.PI / 180, f: 900, cx: 800, cy: 450 };

  // 굽는 시간(초): [익는 시간, 딱 좋은 시간, 타기 직전 경고 시간]
  T.COOK = {
    bread: [4.6, 11, 4], egg: [5.0, 10, 4],
    slice: [3.8, 11, 4], thick: [5.2, 10, 4], bacon: [4.4, 10, 4],
    hash: [8.0, 12, 5]
  };

  T.NAMES = {
    slice: '납작햄', thick: '통통햄', bacon: '베이컨', plain: '우유식빵', grain: '곡물식빵',
    sweet: '달콤소스', spicy: '매콤소스', egg: '계란', cheese: '치즈', hash: '바삭 해시', soup: '옥수수 스프'
  };

  // 메뉴: protein 은 올라가는 고기 목록, ham 이 들어가면 '통통햄 변경' 옵션 가능
  T.MENU = {
    classic: { name: '달그락 기본', price: 3500, protein: ['slice'], cheese: false, sauce: 'sweet', lv: 1 },
    cheese:  { name: '치즈 이불',   price: 4000, protein: ['slice'], cheese: true,  sauce: 'sweet', lv: 1 },
    bacon:   { name: '베이컨 바스락', price: 4300, protein: ['bacon'], cheese: false, sauce: 'sweet', lv: 1 },
    hot:     { name: '매콤 불철판', price: 4300, protein: ['slice'], cheese: true,  sauce: 'spicy', lv: 2 },
    king:    { name: '철판왕 곱빼기', price: 5600, protein: ['slice', 'bacon'], cheese: true, sauce: 'sweet', lv: 3 }
  };
  T.OPT = { thick: { label: '햄→통통햄', price: 700 }, grain: { label: '빵→곡물빵', price: 500 } };
  T.SIDES = { hash: { name: '바삭 해시', price: 1800 }, soup: { name: '옥수수 스프', price: 2000 } };

  // ---------- 배치 (세계 좌표 cm: x 오른쪽, y 멀리, z 위) ----------
  T.GR = { x0: -52, x1: 52, y0: 41, y1: 89, zx: [-30, -4] };   // 철판, zx = 구역 경계
  T.SLOTS = {
    ham:   [[-46.3, 53], [-35.7, 53], [-46.3, 76], [-35.7, 76]],
    egg:   [[-23.2, 53], [-10.8, 53], [-23.2, 76], [-10.8, 76]],
    bread: [[3.6, 53], [17.2, 53], [30.8, 53], [44.4, 53], [3.6, 76], [17.2, 76], [30.8, 76], [44.4, 76]]
  };
  T.SIZE = { bread: [12.2, 12.2], egg: [10.2, 10.2], slice: [9.6, 9.6], thick: [9.0, 9.0], bacon: [10.4, 7.6], hash: [10, 6.4], cheese: [9.6, 9.6] };
  T.SHELF = { y0: 91, y1: 106, yc: 98.5 };
  // 재료·도구가 놓인 자리. hand = 만져도 되는 손
  T.SRC = {
    hashBox:    { x: -72,   y: 98.5, hand: 'L', label: '냉동 해시', w: 13.5 },
    hamSlice:   { x: -57,   y: 98.5, hand: 'L', label: '납작햄', w: 13.5 },
    hamThick:   { x: -42.5, y: 98.5, hand: 'L', label: '통통햄', w: 13.5 },
    bacon:      { x: -28,   y: 98.5, hand: 'L', label: '베이컨', w: 13.5 },
    eggBottle:  { x: -15.5, y: 98.5, hand: 'R', label: '계란물', w: 10 },
    cheese:     { x: -3.5,  y: 98.5, hand: 'L', label: '치즈', w: 13 },
    margarine:  { x: 10.5,  y: 98.5, hand: 'R', label: '마가린', w: 13 },
    breadPlain: { x: 25.5,  y: 98.5, hand: 'L', label: '우유식빵', w: 14.5 },
    breadGrain: { x: 41.5,  y: 98.5, hand: 'L', label: '곡물식빵', w: 14.5 },
    sauceSweet: { x: 47,  y: 27,   hand: 'R', label: '달콤소스', w: 8 },
    sauceSpicy: { x: 57,  y: 27,   hand: 'R', label: '매콤소스', w: 8 },
    cups:       { x: 62,  y: 40,   hand: 'R', label: '스프 컵', w: 9 }
  };
  T.BOARD = [[-24, 27.6], [0, 27.6], [24, 27.6]];
  T.PAPER = [20, 17];
  T.FRY = [[-66, 54], [-66, 74]];
  T.POT = { x: 65.5, y: 67, r: 9.4 };
  T.TRASH = { x: -50, y: 27, r: 6.2 };
  T.BAGS = [62, 74, 86, 98];

  // 벽(화면 좌표)
  T.PRINTER = { x: 14, y: 50, w: 172, h: 150 };
  T.RAIL = { x: 200, y: 44, w: 226, gap: 10, n: 4 };
  T.WINDOW = { x: 1160, y: 44, w: 430, h: 164, riders: [1268, 1482] };

  // ---------- 진행 ----------
  T.RULE = {
    firstOrder: 1.2, intervalStart: 17, intervalEnd: 7,
    maxPending: 3, hygieneCooldown: 0.5,
    soupStickTime: 70, soupClean: 7, mismatchMax: 2,
    firstEase: 2,      // 첫 토스트를 내보내기 전(연습)에는 타는 속도가 이만큼 느리다
    doneEase: 1.5      // 양면이 다 익은 재료는 조립 차례를 기다리는 동안 이만큼 더 버틴다
  };

  // 등급: 점수(4분 기준 환산) 가 min 이상이면 그 등급
  T.GRADES = [
    { min: -1e9, name: '알바 1일 차', say: '사장님이 조용히 앞치마를 다시 매 줍니다.' },
    { min: 100,  name: '알바 1주 차', say: '뒤집개 잡는 손이 아직 떨려요.' },
    { min: 220,  name: '알바 1개월 차', say: '이제 영수증 소리에 놀라지 않아요.' },
    { min: 350,  name: '알바 6개월 차', say: '점심 러시쯤은 혼자 버팁니다.' },
    { min: 500,  name: '알바 1년 차', say: '단골이 얼굴을 알아봐요.' },
    { min: 660,  name: '알바 2년 차', say: '신입 교육을 맡겨도 되겠어요.' },
    { min: 830,  name: '알바 3년 차', say: '철판이 손의 일부가 됐네요.' },
    { min: 1000, name: '알바 4년 차', say: '몸에 카메라 달아도 되는 실력!' }
  ];

  // 작은 도구들
  T.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  T.lerp = (a, b, t) => a + (b - a) * t;
  T.rand = (a, b) => a + Math.random() * (b - a);
  T.pick = arr => arr[(Math.random() * arr.length) | 0];
  T.won = n => Math.round(n).toLocaleString('ko-KR');
})();
