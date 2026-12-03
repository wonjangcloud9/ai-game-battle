/* 빨리빨리 서울 — missions: 돈·저장, 번개택배·까치택시·한강 다리 경주·남대문시장 장보기, 생활 시설, 길 안내와 표식 */
(function () {
  'use strict';
  const SG = window.SG, G = SG.gfx, C = SG.city, D = SG.data, E = SG.env, V = SG.veh, W = SG.world, T = SG.tex;
  const clamp = SG.clamp, lerp = SG.lerp, wrapPi = SG.wrapPi;
  const initialStats = () => ({deliv:0, filmRuns:0, filmClean:0, taxi:0, safeTaxi:0, nightTaxi:{}, fountain:{}, wins:0, races:0, market:0, marketTips:0, hotteok:{shifts:0,served:0,perfect:0,best:0}, gateprint:{completed:0,index:0,marks:''}, bus:{runs:0,stops:0,passengers:0,best:0}, streamRecordings:[], streamComplete:false, postcards:{}, earned:0, best:{}, splits:{}});
  const Ms = SG.missions = {
    money: 20000, job: null, blips: [], pois: [], gps: [], gpsCol: '#ffe04a', target: null, way: null, prompt: '', lockedNear: '', lock: 0, coffee: false,
    homes: {}, home: null, badges: {}, nBadge: 0, car: null, myCar: null, stats: initialStats(), tut: {}, badgeList: [], places: []
  };
  let I = null, Pl = null, H = null, P = null, Po = null, TR = null;
  const KEY = 'ppalli-seoul-save-v1', START_MONEY = 20000;
  const won = v => '₩' + Math.round(v).toLocaleString('ko-KR');
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  const sfx = (n, x, z, k) => { if (SG.audio && SG.audio.sfx) SG.audio.sfx(n, x, z, k); };
  const hyp = Math.hypot, _d = [0, 0];
  const CAR_PRICE = { compact: 300000, sedan: 700000, suv: 1100000, sports: 3200000, taxi: 500000, evTaxi: 850000, truck: 600000, scooter: 120000 };
  const marketRules = Ms.marketRules = Object.freeze({baseReward:18000, tip:4000, tipSeconds:165});
  const marketColor = '#67e3bf';
  const streamColor = '#83d7e1', streamReward = 24000, clipSeconds = 2.4;
  const streamNotes = {
    water:{sound:'streamWater',caption:'돌턱을 넘는 물살 사이로 작은 물방울이 튄다.'},
    stone:{sound:'streamStone',caption:'판석 위 발소리가 다리 아래에서 짧게 되울린다.'},
    birds:{sound:'streamBirds',caption:'버들가지 사이에서 두 새가 번갈아 지저귄다.'}
  };

  // ---------- 저장 ----------
  Ms.hasSave = function () { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } };
  Ms.save = function () {
    if (SG.app.state !== 'play') return;
    const station=Ms.metroArrival && C.pois.stations.find(s=>s.name===Ms.metroArrival);
    if(station && !Pl.metroRide && !Pl.tp && hyp(Pl.x-station.x,Pl.z-station.z)>28)Ms.metroArrival=null;
    // 이동 시간은 승차 때 확정되며 하늘과 시계는 암전 중에 따라잡는다.
    const hour = Pl.metroRide ? Pl.metroRide.arrivalHour-E.day*24 : E.tod + E.skip;
    const s = { v: 1, printStand:Ms.job?.type==='gateprint'?Ms.job.lastStand:undefined, money: Ms.money, day: E.day + Math.floor(hour / 24), tod: hour % 24, homes: Ms.homes, home: Ms.home, cableArrival: Ms.cableArrival || undefined, metroArrival:Ms.metroArrival || undefined, badges: Object.keys(Ms.badges), car: Ms.car, stats: Ms.stats, tut: Ms.tut, coffee: Ms.coffee, boost: Pl.boost };
    try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; }
  };
  Ms.reset = function () { try { localStorage.removeItem(KEY); } catch (e) { } };
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (!s || s.v !== 1) return false;
      Ms.money = Math.max(0, +s.money || 0); E.day = s.day || 1; E.tod = typeof s.tod === 'number' ? s.tod : 8; Ms.homes = s.homes || {}; Ms.home = s.home || null;
      Ms.cableArrival=['up','lo'].includes(s.cableArrival)?s.cableArrival:null;
      Ms.metroArrival=C.pois.stations.some(p=>p.name===s.metroArrival)?s.metroArrival:null;
      Ms.coffee = s.coffee === true;Ms.printStand=s.printStand;
      Pl.boost = Number.isFinite(s.boost) ? clamp(s.boost, 0, 180) : 0;
      Ms.badges = {}; for (const k of s.badges || []) Ms.badges[k] = 1; Ms.nBadge = Object.keys(Ms.badges).length; Ms.car = s.car || null; Ms.stats = Object.assign(initialStats(), s.stats); Ms.tut = s.tut || {};
      return true;
    } catch (e) { return false; }
  }
  // amount > 0 수입, < 0 지출
  Ms.pay = function (amount, label, quiet) {
    amount = Math.round(amount); if (!amount) return;
    if (amount < 0) amount = -Math.min(Ms.money, -amount);
    Ms.money += amount; if (amount > 0) Ms.stats.earned += amount;
    if (!quiet && H && amount) H.toast((amount > 0 ? '+' : '−') + won(Math.abs(amount)) + (label ? '  ' + label : ''), amount > 0 ? 'gold' : 'bad');
    if (amount > 0) sfx('cash');
  };

  // ---------- 표식 ----------
  const STY = {
    gateprint:{c:[.83,.64,.45],r:.65,h:2.4}, bus:{c:[.49,.89,.71],r:1.08,h:3.4},
    hotteok:{c:[1,.68,.35],r:.85,h:2.9}, fountain:{c:[.45,.89,.86],r:1.15,h:3.2}, postcard: {c:[1,.80,.59],r:1.15,h:3.4}, market: { c:[.33,.87,.70], r:1.3, h:4 }, soundwalk:{c:[.51,.84,.88], r:1.25, h:3.7},
    depot: { c: [1, 0.80, 0.10], r: 1.6, h: 5.5 }, taxi: { c: [1, 0.52, 0.10], r: 1.3, h: 4.5 }, race: { c: [1, 0.30, 0.60], r: 3.4, h: 8 }, station: { c: [0.55, 0.82, 1], r: 0.9, h: 3.4 },
    store: { c: [0.56, 0.46, 1], r: 0.7, h: 2.6 }, home: { c: [0.22, 0.90, 0.70], r: 0.9, h: 4.2 }, cable: { c: [1, 0.40, 0.32], r: 1.0, h: 3.6 }
  };
  function mkMeshes() {
    let g = new SG.GB(128); g.lay(T.L.white, 0, 0).c(0xffffff, 255);
    for (let i = 0; i < 20; i++) { const a0 = i / 20 * 6.2832, a1 = (i + 1) / 20 * 6.2832; g.quad(Math.cos(a1), 0, Math.sin(a1), Math.cos(a0), 0, Math.sin(a0), Math.cos(a0), 1, Math.sin(a0), Math.cos(a1), 1, Math.sin(a1), 0, 0, 1, 1); }
    Ms.mPillar = G.mesh('m_pillar', g.bake(), { cap: 96, transparent: true, cast: false });
    g = new SG.GB(16); const rc = T.fxCell(2, 0); g.lay(T.L.fx, 0, 0).c(0xffffff, 255).topUV(-1, -1, 1, 1, 0, rc[0], rc[1], rc[2], rc[3]);
    Ms.mRing = G.mesh('m_ring', g.bake(), { cap: 96, transparent: true, additive: true, cast: false });
    g = new SG.GB(64); g.lay(T.L.white, 0, 0).c(0xffffff, 255).cyl(0, 0, 0, 0.02, 1, 4, 0.62, 1);
    Ms.mArrow = G.mesh('m_arrow', g.bake(), { cap: 32, transparent: true, cast: false });
    g = new SG.GB(4); g.lay(T.L.white,0,0).c(0xffffff,255).top(-1,-.22,1,.22,0);
    Ms.mGateLine = G.mesh('race gate line',g.bake(),{cap:2,transparent:true,cast:false});
    g = new SG.GB(128); g.lay(0, 0, 120).c(0xffc93a, 0).cyl(0, -0.05, 0, 0.42, 0.1, 14, 0.42, 3); g.c(0xfff0b0, 0).cyl(0, -0.06, 0, 0.26, 0.12, 5, 0.26, 3);
    Ms.mCoin = G.mesh('m_coin', g.bake(), { cap: 48 });
  }
  const pillar = (x, y, z, r, h, c, a, glow) => G.draw(Ms.mPillar, x, y, z, 0, 0, 0, r, h, r, c[0], c[1], c[2], a, glow === undefined ? 1.3 : glow, 1, 0, 0);
  const ring = (x, y, z, r, c, a) => G.draw(Ms.mRing, x, y + 0.09, z, SG.app.t * 0.7, 0, 0, r, 1, r, c[0], c[1], c[2], a, 1.4, 0, 0, 0);
  const arrow = (x, y, z, s, c) => G.draw(Ms.mArrow, x, y + Math.sin(SG.app.t * 3.2) * 0.35, z, SG.app.t * 1.8, 0, 0, s, s * 1.5, s, c[0], c[1], c[2], 0.92, 1.6, 0, 0, 0);
  const GOLD = [1, 0.86, 0.22], ORANGE = [1, 0.52, 0.10], PINK = [1, 0.30, 0.60], MINT = [0.22, 0.90, 0.70], WHITE = [1, 1, 1];

  // 실제 도로 중심선에 정차할 차로와 바로 옆 보행 지점을 함께 배치한다.
  const landmarks = new Map(window.SEOUL_MAP.landmarks.map(l => [l.n, { x: l.p[0], z: -l.p[1] }]));
  const RACES = [], STEP = 5;
  const occupied = [];
  function curbAt(x, z, space = 0) {
    const eligible = s => s.component === C.mainComponent && !s.road.bridge && !s.tunnel && s.road.t !== 'trunk' && !/터널/.test(s.name) && s.len >= 14;
    const candidates = [];
    for (const s of C.segments) {
      if (!eligible(s)) continue;
      const a = C.nodes[s.a], u = clamp((x - a.x) * s.dx + (z - a.z) * s.dz, 6, s.len - 6);
      const px = a.x + s.dx * u, pz = a.z + s.dz * u;
      candidates.push({ s, u, d: (px - x) ** 2 + (pz - z) ** 2 });
    }
    candidates.sort((a, b) => a.d - b.d);
    for (const {s, u} of candidates.slice(0, 36)) {
      const a = C.nodes[s.a], rightX = -s.dz, rightZ = s.dx;
      const preference = (x - a.x) * rightX + (z - a.z) * rightZ >= 0 ? 1 : -1;
      for (const offset of [0, 8, -8, 18, -18, 33, -33, 55, -55]) {
        const at = clamp(u + offset, 6, s.len - 6), cx = a.x + s.dx * at, cz = a.z + s.dz * at;
        for (const side of [preference, -preference]) {
          const ex = rightX * side, ez = rightZ * side, wx = cx + ex * (s.hw + 1.25), wz = cz + ez * (s.hw + 1.25);
          const rx = cx + ex * (s.hw - 1.55), rz = cz + ez * (s.hw - 1.55);
          if (space && occupied.some(p => hyp(p.x - wx, p.z - wz) < space)) continue;
          const y = C.groundY(wx, wz), ry = C.groundY(rx, rz);
          if (C.isWater(wx, wz) || C.isWater(rx, rz) || Math.abs(y - ry) > 1.55 || C.pushOut(wx, wz, .42, y + .15, y + 1.8)) continue;
          if ([-2, 0, 2].some(v => C.pushOut(rx + s.dx * v, rz + s.dz * v, 1.1, ry + .15, ry + 2))) continue;
          return { x: wx, z: wz, y, rx, rz, rr: 5.5, nx: -ex, nz: -ez, tx: s.dx * side, tz: s.dz * side, yaw: Math.atan2(s.dx * side, s.dz * side), road: s.name };
        }
      }
    }
    return null;
  }

  function bridgeRace(br, k) {
    const l = landmarks.get(br.name);
    // 중복된 OSM 차선 가운데 랜드마크와 가장 가까운 실제 교량의 긴 연속 중심선을 택한다.
    const roads = new Set(C.segments.filter(s => s.component === C.mainComponent && s.road.bridge && s.name === br.road).map(s => s.road));
    let course = null, longest = 0;
    for (const r of roads) {
      let length = 0, closest = Infinity;
      for (let i = 1; i < r.p.length; i++) {
        const a = r.p[i - 1], b = r.p[i], dx = b[0] - a[0], dz = a[1] - b[1], len = hyp(dx, dz);
        if (!len) continue;
        const u = clamp(((l.x - a[0]) * dx + (l.z + a[1]) * dz) / (len * len), 0, 1);
        closest = Math.min(closest, hyp(l.x - a[0] - u * dx, l.z + a[1] - u * dz)); length += len;
      }
      if (closest < 175 && length > longest) { course = r; longest = length; }
    }
    if (!course || longest < 250) return;
    const path = course.p.map(p => [p[0], -p[1]]);
    const directional = C.segments.some(s => s.road === course && s.oneWay);
    if (!directional && path[0][1] > path[path.length - 1][1]) path.reverse();
    const banpo = br.name === '반포대교';
    if (banpo) {
      // 한강 위에서 남행 상판의 도로명이 바뀐다. 북단 녹사평대로의 육상 정점부터 연결한다.
      const north = C.routePoints(1427.9,5154.5,path[0][0],path[0][1],undefined,undefined,true);
      if (north.length < 2) return;
      for (let i=1;i<north.length;i++) longest+=hyp(north[i][0]-north[i-1][0],north[i][1]-north[i-1][1]);
      path.unshift(...north.slice(0,-1));
    }
    const northbound = path[0][1] > path[path.length-1][1];
    makeRace({id:banpo?'banpo-crossing':'seoul-'+k, name:br.name+' 스프린트',
      desc:banpo?'녹사평대로 북단 출발 → 반포대교 → 반포대로 남단 결승':br.name+(northbound?' 남단 방면 출발 · 북단 방면 결승':' 북단 방면 출발 · 남단 방면 결승'),
      fee:[5000,12000,20000][k], prize:[[45000,24000,12000],[90000,45000,20000],[140000,65000,30000]][k]},
      path,course.w/2,longest);
  }

  function nodeulRace() {
    // 양녕로 남단 진입로에서 출발해 북행 상판 두 개와 섬 위의 일반도로를 실제 연결 순서로 지난다.
    const path=C.routePoints(-1980.4,5844.7,-1433.3,4847.3,undefined,undefined,true);
    if(path.length<2)return null;
    const length=path.reduce((sum,p,i)=>sum+(i?hyp(p[0]-path[i-1][0],p[1]-path[i-1][1]):0),0);
    const gates=[{s:170,name:'남단 교량 진입'},{s:350,name:'노들섬 방면'},
      {s:570,name:'노들섬 구간 기록선',split:true},{s:740,name:'북단 교량 진입'},{s:920,name:'이촌 방면'}];
    const last=path[path.length-1];
    const runoff=C.routePoints(last[0],last[1],-1398.7,4781.5,undefined,undefined,true);
    return makeRace({id:'nodeul-crossing',name:'한강대교 노들섬 횡단',desc:'남단 양녕로 → 노들섬 → 북단 한강대로',
      fee:6000,prize:[65000,32000,15000],splitBonus:4000,finishName:'한강대로 북단 결승'},path,7,length,gates,runoff);
  }

  function makeRace(race,path,hw,courseLength,gates,runoff) {
    const pts = [], cps = [], lo = -hw + 1.6, hi = hw - 1.6;
    let length = 0, nextGate = gates ? gates[0].s : 170;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], len = hyp(b[0] - a[0], b[1] - a[1]);
      if (!len) continue;
      const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
      const sections = Math.ceil(len / STEP);
      for (let j = 0; j < sections; j++) {
        const d = j * len / sections, x = a[0] + dx * d, z = a[1] + dz * d;
        pts.push({ x, z, tx: dx, tz: dz, lo, hi, rad: 0 });
        if (length + d >= nextGate && courseLength - length - d > 65) {
          const gate = gates && gates[cps.length];
          cps.push({x,z,idx:pts.length-1,s:length+d,dx,dz,hw,y:C.groundY(x,z),name:gate?.name,split:gate?.split});
          nextGate = gates ? (gates[cps.length]?.s ?? Infinity) : nextGate+150;
        }
      }
      length += len;
    }
    const last = path[path.length - 1], lp = pts[pts.length - 1];
    cps.push({x:last[0], z:last[1], idx:pts.length, s:length, dx:lp.tx, dz:lp.tz, hw, y:C.groundY(last[0],last[1]), name:race.finishName});
    if (runoff && runoff.length>1) {
      for(let i=1;i<runoff.length;i++) {
        const a=runoff[i-1], b=runoff[i], dx=b[0]-a[0], dz=b[1]-a[1], len=hyp(dx,dz);
        for(let d=0;d<len;d+=STEP)pts.push({...lp,x:a[0]+dx*d/len,z:a[1]+dz*d/len,tx:dx/len,tz:dz/len});
      }
      pts.push({...pts[pts.length-1],x:runoff.at(-1)[0],z:runoff.at(-1)[1]});
    } else for (let d = 0; d <= 55; d += STEP) pts.push({...lp, x:last[0] + lp.tx * d, z:last[1] + lp.tz * d});
    const p = pts[0], rx = -p.tz, rz = p.tx;
    race.g={ox:p.x,oz:p.z,dx:p.tx,dz:p.tz,rx,rz,s:15,yaw:Math.atan2(p.tx,p.tz),hw};
    race.rt={pts,cps,len:length,n:pts.length};
    RACES.push(race);
    const x = p.x + p.tx * 15 + rx * (hi - .4), z = p.z + p.tz * 15 + rz * (hi - .4);
    C.pois.races.push({x, z, y:C.groundY(x,z), nx:-rx, nz:-rz, name:race.name, ref:race});
    return race;
  }
  Ms.planCity = function () {
    if (C.pois.dropoffs) return;
    const ps = C.pois;
    ps.dropoffs = [];
    function site(group, at, name, east = 0, south = 0, extra = {}) {
      const l = landmarks.get(at);
      const p = curbAt(l.x + east, l.z + south, 10);
      if (!p) throw new Error(name + '의 도로변 정차 지점을 찾을 수 없습니다');
      Object.assign(p, { at, name }, extra); ps[group].push(p); occupied.push(p); return p;
    }
    function park(p, type, extra) {
      const spot={x:p.rx,z:p.rz,yaw:p.yaw,type,...extra};
      ps.parking.push(spot);return spot;
    }
    function parkNear(p, type, distance, extra) {
      const anchor = curbAt(p.x + distance * p.tx, p.z + distance * p.tz, 6);
      if (anchor) {
        const car=park(anchor,type,extra);
        if(extra?.taxiStand)car.boarding={...anchor,at:extra.taxiStand,name:extra.taxiStand+' 전기택시 승강장'};
        occupied.push(anchor);
      }
    }
    // 역 동쪽 한강대로의 역전에서 출발하면 철도 부지를 우회하지 않고 도심으로 진입한다.
    const depot = site('depots', '서울역', '번개택배 서울역 집하장', 155);
    park(depot, 'truck', {livery:true});
    W.starter = {
      x:depot.rx - depot.nx * 2.05 + depot.tx, z:depot.rz - depot.nz * 2.05 + depot.tz,
      yaw:Math.atan2(-depot.tx + depot.nx * .48, -depot.tz + depot.nz * .48)
    };
    const seoul = landmarks.get('서울역');
    for (const [at, name, dx, dz] of [['서울역','서울역 택시 승강장',depot.x-seoul.x+depot.tx*20,depot.z-seoul.z+depot.tz*20], ['강남역','강남역 택시 승강장',14,10], ['용산역','용산역 택시 승강장',0,0], ['신사역','신사역 택시 승강장',0,0]]) {
      const p = site('taxiStands', at, name, dx, dz); park(p, 'taxi');
      if(at==='서울역'||at==='용산역')parkNear(p,'evTaxi',17,{taxiStand:at});
      else parkNear(p,'sedan',17);
    }
    for (const at of ['용산역','강남역']) { const p = site('depots', at, '번개택배 ' + at + ' 집하장', -32, -28); park(p, 'truck', {livery:true}); }
    for (const s of D.stations) {
      const l = landmarks.get(s.at);
      const entrance=site('stations', s.at, s.name, s.x === undefined ? 0 : s.x - l.x, s.z === undefined ? 0 : s.z - l.z, {st:s});
      // 기존 부지 예약을 보존해 뒤이어 놓이는 상점과 주차 차량의 위치를 유지한다.
      ps.stations[ps.stations.length-1]=SG.metroExits.place(entrance,curbAt);
    }
    for (const at of ['명동','서울역','강남역','이태원역','광화문','압구정역','신사역','용산역']) {
      const p = site('stores', at, '모아24 ' + at + '점', 16, -12);
      ps.dropoffs.push({...p, name:at + ' 편의점', kind:'comm'});
      if (at !== '서울역') parkNear(p, 'compact', -16);
    }
    for (const at of ['서울시청','청계광장','동대문디자인플라자','숭례문(남대문)','경복궁 근정전']) {
      ps.dropoffs.push(site('doors', at, at + ' 안내소', 0, 0, {kind:'comm'}));
    }
    for (const hm of D.homes) {
      const p = site('homes', hm.at, hm.name, -45, 22, {ref:hm});
      Object.assign(hm, {x:p.x, z:p.z, nx:p.nx, nz:p.nz}); ps.dropoffs.push(p);
    }
    const dealer = site('landmarks', '용산역', '으뜸 중고차', 66, 30);
    park(dealer, 'sports', {sale:true}); parkNear(dealer, 'suv', 12, {sale:true});
    parkNear(dealer, 'evTaxi', -14, {sale:true});
    const tower = landmarks.get('N서울타워');
    const p = curbAt(tower.x, tower.z);
    if (p) ps.dropoffs.push({...p, at:'N서울타워', name:'남산 기슭'});
    // 원자료에 있는 두 삭도 정거장의 실제 외벽 바깥에 승강장 입구를 둔다.
    const cable = [];
    for (const b of window.SEOUL_MAP.buildings.filter(b => b.n === '남산케이블카')) {
      const polygon = b.p;
      for (let i = 0; i < polygon.length; i++) {
        const a = polygon[i], q = polygon[(i + 1) % polygon.length], dx = q[0]-a[0], dz = a[1]-q[1], len = hyp(dx,dz);
        if (len < 3) continue;
        let door = null;
        for (const side of [1,-1]) {
          const nx = -dz * side / len, nz = dx * side / len, x = (a[0]+q[0])/2+nx*2, z = -(a[1]+q[1])/2+nz*2, y = C.groundY(x,z);
          if (!C.pushOut(x,z,.5,y+.1,y+1.8)) { door = {x,z,y,nx,nz,name:'남산 케이블카'}; break; }
        }
        if (door) { cable.push(door); break; }
      }
    }
    cable.sort((a,b) => a.y-b.y);
    if (cable.length >= 2) {
      ps.cable = {lo:cable[0], up:cable[cable.length-1]};
      SG.namsan.plan(ps.cable,ps.stations.find(s=>s.name==='명동역'));
    }
    D.bridges.slice(0, 3).forEach(bridgeRace);
    const crossing=nodeulRace();
    if (crossing) {
      const g=crossing.g;
      const curb=curbAt(g.ox+g.dx*7+g.rx*8,g.oz+g.dz*7+g.rz*8);
      if(curb)crossing.publicCar=park(curb,'sedan',{paint:0xb9c9cb});
    }
    SG.busLine.plan();
  };

  Ms.pre = function () { };
  Ms.init = function () {
    I = SG.input; Pl = SG.player; H = SG.hud; P = SG.people; Po = SG.police; TR = SG.traffic;
    mkMeshes();
    const add = (t, p, r, veh, ref) => {
      const poi = {t, x:p.x, z:p.z, y:p.y, name:p.name, r, veh, ref:ref || p};
      Ms.pois.push(poi); return poi;
    };
    for (const p of C.pois.depots) add('depot', p, 4.5, 2);
    SG.postcards.init();
    SG.fountainGame.init();add('fountain',SG.banpo.site,2.8,0);
    for (const spot of SG.postcards.spots) add('postcard',spot,3.1,0);
    add('market',SG.market.entry,2.6,0);
    SG.busDuty.init();add('bus',{...SG.busLine.start,name:'서울역 도심 마을버스'},3.1,0);
    SG.hotteokGame.init();add('hotteok',SG.hotteokStall.site,2.6,0);
    for(const p of SG.heungin.stops)add('gateprint',p,2.6,0);
    add('soundwalk',SG.stream.entry,2.6,0);
    for (const p of C.pois.taxiStands) add('taxi', p, 4.5, 2);
    for (const p of C.pois.races) add('race', p, 10, 1, p.ref);
    for (const p of C.pois.stations) add('station', p, 2.6, 0);
    for (const p of C.pois.stores) add('store', p, 2.6, 0);
    for (const p of C.pois.homes) p.ref.poi = add('home', p, 2.6, 0, p.ref);
    if (C.pois.cable) for (const key of ['lo','up']) add('cable',C.pois.cable[key],3,0,key);
    for (const p of C.pois.landmarks) if (p.name === '으뜸 중고차') add('dealer',p,0,2);
    Ms.places = [...C.pois.dropoffs, ...C.pois.stations, ...C.pois.taxiStands];
    C.pois.stores.concat(C.pois.stations).forEach((p, k) => {
      if(p.st?.souvenir)return;
      const x = p.x + p.tx * 4.2, z = p.z + p.tz * 4.2, y = C.groundY(x,z);
      if (!C.pushOut(x,z,.4,y+.15,y+1.7)) Ms.badgeList.push({id:'seoul-'+k,x,z,y,got:false});
    });
    V.onHit.push(onHit);
  };
  Ms.begin = function (cont) {
    const ok = cont && load();SG.gatePrint.reset();
    if (!ok) { Ms.coffee = false; Pl.boost = 0; Ms.metroArrival=null; Ms.cableArrival=null; }
    if (!ok) { Ms.reset(); Ms.money = START_MONEY; Ms.homes = {}; Ms.home = null; Ms.badges = {}; Ms.nBadge = 0; Ms.car = null; Ms.tut = {}; Ms.stats = initialStats(); }
    const legacyBadges = Object.keys(Ms.badges).filter(k => /^b\d+$/.test(k)).length;
    if (legacyBadges) {
      Ms.badges = Object.fromEntries(Ms.badgeList.slice(0, legacyBadges).map(b => [b.id, 1]));
      Ms.nBadge = Object.keys(Ms.badges).length;
    }
    for (const b of Ms.badgeList) b.got = !!Ms.badges[b.id];
    const hm = Ms.home && D.homes.find(h => h.id === Ms.home);
    const station=ok && C.pois.stations.find(s=>s.name===Ms.metroArrival);
    const arrival=ok && C.pois.cable?.[Ms.cableArrival];
    if(station){
      const exit=metroExit(station);
      Pl.place(exit.x,exit.z,exit.yaw,exit.y);
    }else if(arrival){
      Pl.place(arrival.x,arrival.z,Math.atan2(arrival.nx,arrival.nz),arrival.y);
      Ms.cableArrival=null;Ms.save();
    }else if (hm) Pl.place(hm.x + hm.nx * 1.2, hm.z + hm.nz * 1.2, Math.atan2(hm.nx, hm.nz));
    E.apply(); SG.app.fadeIn = 1; Ms.job = null; Ms.way = null; Ms.target = null;
    if(ok)SG.gateWalk.restore(endJob,Ms.printStand);
    if (Ms.car) spawnMyCar();
    if (ok) H.banner('다시 오셨군요!', E.day + '일차 · 보유 ' + won(Ms.money), 3.2);
    else { H.banner('서울역에 도착했습니다', 'E 명동행 택배 접수 · F 옆의 택배차에 타기', 4); Ms.intro = 6; }
    if (TR && TR.refill) TR.refill();
  };
  function spawnMyCar() {
    const p = curbAt(Pl.x + 12,Pl.z + 12, 5);
    if (!p) return;
    const v = V.spawn(Ms.car.type,p.rx,p.rz,p.yaw,{paint:Ms.car.paint});
    if (v) { v.owned = true; v.keep = true; Ms.myCar = v; }
  }

  // ---------- 길 안내 ----------
  Ms.setWaypoint = function (x, z, name, radius) {
    const mountain = x != null && SG.namsan.site(name);
    if (mountain) { x=mountain.x; z=mountain.z; radius=mountain.id==='station'?1.6:2.2; }
    // 랜드마크의 원자료 좌표가 건물 중심이면 가장 가까운 바깥쪽 보행 지점을 안내한다.
    if (x != null && name && !mountain && landmarks.has(name)) {
      const bridge = D.bridges.find(b => b.name === name);
      if (bridge) {
        const deck = C.nearestRoadPoint(x,z,s => s.road.bridge && s.name === bridge.road);
        if (deck) { x = deck.x - deck.dz * deck.hw * .5; z = deck.z + deck.dx * deck.hw * .5; }
      }
      for (let i = 0; i < 5; i++) {
        const y = C.groundY(x,z);
        if (!C.pushOut(x,z,.6,y+.2,y+1.7)) break;
        x += C.push[0]; z += C.push[1];
      }
      const ground = C.groundY(x,z);
      if (C.pushOut(x,z,.4,ground+.2,ground+1.7)) {
        const entry = C.pois.stations.find(s => s.name === name) || curbAt(x,z);
        if (entry) { x = entry.x; z = entry.z; }
      }
    }
    Ms.way = x == null ? null : { x, z, name: name || '목적지', radius: radius ?? (name ? 4 : 22) };
    if (!Ms.job && Pl) {
      Ms.target = Ms.way;
      updateGps(true);
    }
  };
  let gpsT = -Infinity, gpsX, gpsZ, gpsDriving;
  function gpsRoute(tx, tz, endY) {
    const start = [Pl.x,Pl.z], end = [tx,tz];
    if (hyp(tx-Pl.x,tz-Pl.z) < 30 && !(Pl.veh && (C.roadAt(Pl.x,Pl.z,Pl.y)?.seg.oneWay || C.roadAt(tx,tz,endY)?.seg.oneWay)) &&
        C.rayHit(Pl.x,Pl.y+1,Pl.z,tx,C.groundY(tx,tz,endY)+1,tz) === 1) return [start,end];
    if (Pl.veh) {
      const route = C.drivingDirections(Pl.x, Pl.z, tx, tz, Pl.y,endY);
      if (route.kind === 'complete') return [start, ...route.points, end];
      const labels = { opposite:'목적지 맞은편 차도', exit:'교량 출구', end:'도로 자료 끝', unavailable:'차량 경로 미확인' };
      const last = route.points[route.points.length-1];
      Ms.gpsGuide = { kind:route.kind, label:labels[route.kind], x:last?.[0], z:last?.[1] };
      return last ? [start, ...route.points] : [];
    }
    const path = C.routePoints(Pl.x, Pl.z, tx, tz, Pl.y,endY);
    return path.length ? [start, ...path, end] : [];
  }
  function roadLen(ax,az,bx,bz) {
    const pts = [[ax,az], ...C.routePoints(ax,az,bx,bz), [bx,bz]];
    let length = 0;
    for (let k = 1; k < pts.length; k++) length += hyp(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]);
    return length;
  }
  function updateGps(force) {
    const tg = Ms.target, t = SG.app.t, job = Ms.job;
    if (job && job.type === 'market') {
      Ms.gpsGuide = null;
      Ms.gps = job.path;
      Ms.gpsCol = marketColor;
      return;
    }
    Ms.gpsCol = !job ? '#ffffff' : job.type==='film' ? SG.filmErrand.color : job.type === 'soundwalk' ? streamColor : job.type === 'taxi' ? '#ff9a3a' : job.type === 'race' ? '#ff5a9e' : '#ffe04a';
    if (!tg) { Ms.gpsGuide = null; gpsT = -Infinity; if (Ms.gps.length) Ms.gps = []; return; }
    if (!force && tg.x === gpsX && tg.z === gpsZ && gpsDriving === !!Pl.veh && t - gpsT < (Pl.veh ? 0.5 : 0.9)) return;
    gpsT = t; gpsX = tg.x; gpsZ = tg.z; gpsDriving = !!Pl.veh; Ms.gpsGuide = null;
    if((!job||job.type==='gateprint') && SG.gateWalk.guide(tg,gpsRoute))return;
    if(!job&&!Pl.veh){
      const plazaWalk=SG.stream.plazaPath(Pl.x,Pl.z,tg);
      if(plazaWalk.length){Ms.gps=plazaWalk;return;}
    }
    if(!job && !Pl.veh && tg.name==='서울역 도심 마을버스'){
      const walk=SG.busLine.walkFrom(Pl.x,Pl.z);
      if(walk.length){Ms.gps=walk;return;}
    }
    if(!job && !Pl.veh && tg.name==='서울역 출입구'){
      const path=SG.metroExits.approach(Pl.x,Pl.z,tg);
      if(path.length){Ms.gps=path;return;}
    }
    if(job?.type==='film'){
      const lane=SG.myeong,to=job.stage==='out'?'photo':'store';
      Ms.gps=lane.path(Pl.x,Pl.z,to);
      if(!Ms.gps.length){
        const access=lane.access;
        Ms.gps=gpsRoute(access.x,access.z,access.y);
        Ms.gpsGuide={x:access.x,z:access.z,label:'모아24 명동점',note:'편의점 앞에서 골목길에 다시 합류하세요'};
      }
      return;
    }
    if(!job && tg.name===SG.banpo.site.name){
      const park=SG.banpo;
      if(!Pl.veh){
        const walk=park.walkFrom(Pl);
        if(walk.length){Ms.gps=[[Pl.x,Pl.z],...walk];return;}
      }
      const a=park.access;
      Ms.gps=Pl.veh?gpsRoute(a.rx,a.rz,a.ry):gpsRoute(a.x,a.z,a.y);
      if(!Ms.gpsGuide)Ms.gpsGuide={x:park.access.x,z:park.access.z,icon:'fountain',label:'반포 강변길 입구',note:Pl.veh?'차를 세운 뒤 물빛마루까지 걸으세요':'입구에서 강변길을 따라가세요'};
      return;
    }
    const mountain=SG.namsan, destination=!job&&mountain.site(tg.name);
    if(destination){
      if(!Pl.veh){
        const path=mountain.path(Pl.x,Pl.z,destination.id);
        if(path.length){Ms.gps=path;return;}
        const terminal=destination.summit?mountain.lower:mountain.upper;
        const transfer=mountain.path(Pl.x,Pl.z,terminal.id);
        if(transfer.length){
          Ms.gps=transfer;
          const fare=Ms.money<2000?'요금 부족 · ₩2,000':'₩2,000';
          Ms.gpsGuide={kind:'cable',label:(destination.summit?'하부승강장 · E 정상행':'상부승강장 · E 하행')+' ('+fare+')',
            note:'남산 케이블카 환승',icon:'cable',x:terminal.x,z:terminal.z};
          return;
        }
      }
      if(destination.id!=='station'){
        const leg=mountain.cityTransfer(Pl,destination,Ms.money,gpsRoute);
        Ms.gps=leg.path;
        if(!Ms.gpsGuide)Ms.gpsGuide=leg.guide;
        else Ms.gpsGuide.note='명동역 도로변 방면 · 목적지까지 연결로 미수록';
        return;
      }
    }
    const cathedral=W.cathedralEntry;
    if(!job && !Pl.veh && cathedral && tg.name===cathedral.name){
      Ms.gps=cathedral.walkFrom(Pl.x,Pl.z,gpsRoute);return;
    }
    if(!job && !Pl.veh && tg.name===SG.hotteokStall.site.name){
      const entry=SG.market.entry, route=SG.hotteokStall.path, d=hyp(Pl.x-tg.x,Pl.z-tg.z);
      if(d<13 && C.rayHit(Pl.x,Pl.y+1,Pl.z,tg.x,C.groundY(tg.x,tg.z)+1,tg.z)===1){Ms.gps=[[Pl.x,Pl.z],[tg.x,tg.z]];return;}
      const local=SG.market.path(Pl.x,Pl.z,'entry');
      const approach=local.length?local:gpsRoute(entry.x,entry.z,entry.y);
      Ms.gps=approach.length?approach.concat(route.slice(1)):[];return;
    }
    if (!job && !Pl.veh && (tg.name === SG.market.entry.name || tg.name === '남대문시장')) {
      const path = SG.market.path(Pl.x, Pl.z, 'entry');
      if (path.length) { Ms.gps = path; return; }
    }
    if (!Pl.veh && (!job || job.type === 'soundwalk')) {
      const stream = SG.stream;
      const site = [stream.entry, stream.bridge, ...stream.spots].find(p => p.name === tg.name);
      if (site) {
        const local = stream.path(Pl.x,Pl.z,site.id);
        if (local.length) { Ms.gps=local; return; }
        const sidewalk = stream.approachPath(Pl.x,Pl.z,site.id);
        if (sidewalk.length) { Ms.gps=sidewalk; return; }
        const approach = gpsRoute(stream.access.x,stream.access.z);
        if (approach.length) {
          Ms.gps = approach.concat(stream.path(stream.access.x,stream.access.z,site.id).slice(1));
          return;
        }
      }
    }
    Ms.gps = job && job.type === 'race' ? [[Pl.x, Pl.z], [tg.x, tg.z]] : gpsRoute(tg.x, tg.z);
  }

  // ---------- 청계천 소리수첩 ----------
  function openStreamBook() {
    const pages=Ms.stats.streamRecordings, spots=SG.stream.spots;
    const items=spots.map(p=>{
      const have=pages.includes(p.id), note=streamNotes[p.id];
      return {track:p.id,label:p.name, sub:have?note.caption:undefined, right:have?'다시 듣기':'미채집', off:!have,
        fn:()=>{ sfx(note.sound); return true; }};
    });
    if (!Ms.stats.streamComplete && !Ms.job) items.unshift({
      label:pages.length?'이어서 채집':'소리 채집 시작', right:won(streamReward),
      sub:'표지 앞에 멈춰 E를 누르고 현장의 소리를 들어보세요.',
      fn:()=>{
        if(Pl.veh || Ms.job)return;
        Ms.job={type:'soundwalk',recording:null};
        Ms.tut.job=1;
        H.tip('물가 표지에서 E · 채집한 소리는 안내대 수첩에 남아요',4);
      }
    });
    items.push({label:'수첩 덮기'});
    H.menu({theme:'stream',title:'청계천 소리수첩',desc:Ms.stats.streamComplete?
      '세 곳의 소리를 모두 담았습니다. 듣고 싶은 장소를 고르세요.':
      '모전교에서 광교까지 · 현장 기록 '+pages.length+' / '+spots.length, items,
      onClose:()=>SG.audio.stopStream()});
  }
  function listenAt(j,spot) {
    if(j.recording || Ms.stats.streamRecordings.includes(spot.id))return;
    if(Pl.spd>.7 || !Pl.ground){H.tip('잠시 멈춘 뒤 E를 눌러 주세요.',2);return;}
    j.recording={id:spot.id,spot,elapsed:0,x:Pl.x,z:Pl.z};
    const note=streamNotes[spot.id];
    sfx(note.sound,spot.x,spot.z);
    H.sub(spot.name,note.caption,clipSeconds);
  }
  function updateSoundwalk(j,dt,last) {
    const rec=j.recording, pages=Ms.stats.streamRecordings;
    if(rec) {
      if(!Pl.ground || Pl.tp || hyp(Pl.x-rec.x,Pl.z-rec.z)>.65 || Pl.spd>1.2) {
        j.recording=null;
        SG.audio.stopStream();
        H.tip('움직여서 채집을 멈췄어요. 표지 앞에서 다시 들을 수 있어요.',3);
      } else if((rec.elapsed+=dt)>=clipSeconds) {
        j.recording=null;
        pages.push(rec.id);
        if(pages.length===SG.stream.spots.length) {
          Ms.stats.streamComplete=true;
          Ms.pay(streamReward,'청계천 현장 기록',true);
          H.banner('소리수첩 완성',won(streamReward)+' · 안내대에서 세 소리를 다시 들을 수 있어요',4,streamColor);
          endJob();return;
        }
        H.toast(rec.spot.name+' 기록 · '+pages.length+' / '+SG.stream.spots.length);
        Ms.save();
      }
    }
    if(!last)return;
    const remaining=SG.stream.spots.filter(p=>!pages.includes(p.id));
    Ms.target=j.recording?.spot || remaining[0];
    for(const p of remaining)Ms.blips.push({t:'dest',x:p.x,z:p.z,c:streamColor,edge:p===Ms.target});
    const instruction=j.recording?
      '채집 중 · '+(clipSeconds-j.recording.elapsed).toFixed(1)+'초 남음':
      Ms.target.name+' · 표지 앞에서 E';
    H.obj('청계천 소리수첩',instruction+'\n현장 기록 '+pages.length+' / '+SG.stream.spots.length+' · X 그만두기');
  }

  // ---------- 남대문시장 장보기 ----------
  const hosts = [
    ['국숫집 선옥', '점심상 낼 반찬하고 채소 좀 부탁해요. 옆집에 돌릴 떡도 한 봉지요!'],
    ['수선집 영재', '오늘은 우리 골목이 같이 밥 먹는 날이에요. 주문표에 세 곳 적어 뒀어요.'],
    ['발주대 연두', '새벽 장사 마친 분들 찬거리예요. 골목 한 바퀴 돌고 여기로 와 주세요.']
  ];
  const vendorLines = {
    banchan:['오늘 무친 나물이에요. 국물 안 새게 꼭 눌러 담았어요.', '반찬 한 통 나왔어요. 발주대에 안부도 전해 줘요.'],
    tteok:['방금 시루에서 꺼냈어요. 아직 따끈하니 조심해요.', '떡은 맨 위에 얹어 가요. 눌리면 서로 붙거든.'],
    greens:['오늘 들어온 채소예요. 대파 한 줄기도 같이 묶었어요.', '잎이 보들보들하죠? 씻어서 바로 상에 올리면 돼요.']
  };
  function startMarket() {
    if (Ms.job || Pl.veh) return;
    const host=rnd(hosts);
    const j=Ms.job={type:'market',host:host[0],basket:new Set(),elapsed:0,path:[],nextGuide:0,guide:null};
    Ms.tut.job=1;
    H.banner('남대문시장 장보기','반찬 · 떡 · 채소를 원하는 순서로 받아 발주대에 가져오세요',3.5,marketColor);
    H.sub(host[0],host[1],4); sfx('start');
    updateMarket(j,0,true);
  }
  function updateMarket(j,dt,last) {
    j.elapsed+=dt;
    if (!last) return;
    const market=SG.market, count=j.basket.size;
    const pending=market.stalls.filter(s=>!j.basket.has(s.id));
    const stops=pending.length ? pending : [market.entry];
    if (SG.app.t >= j.nextGuide) {
      // 가까워 보여도 담 너머일 수 있어, 실제로 걸을 수 있는 골목 길이로 다음 점포를 정한다.
      let best=Infinity; j.guide=market.entry; j.path=[];
      for (const s of stops) {
        const path=market.path(Pl.x,Pl.z,s.id);
        if (!path.length) break;
        let len=0;
        for (let i=1;i<path.length;i++) len+=hyp(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);
        if (len<best) { best=len; j.guide=s; j.path=path; }
      }
      j.nextGuide=SG.app.t+.6;
    }
    Pl.carry=count>0 ? 'basket' : false;
    Ms.target=j.guide;
    for (const s of stops) Ms.blips.push({t:s===j.guide?'dest':'parcel',x:s.x,z:s.z,c:marketColor,edge:s===j.guide});
    if (!j.path.length && pending.length) Ms.blips.push({t:'dest',x:market.entry.x,z:market.entry.z,c:marketColor});
    const remaining = marketRules.tipSeconds-j.elapsed;
    const order = market.stalls.map(s=>(j.basket.has(s.id)?'✓ ':'')+s.item).join(' · ');
    const guide = !j.path.length ? '시장 골목이나 발주대로 돌아오세요' : pending.length ? j.guide.name+'에서 E로 '+j.guide.item+' 받기' : '발주대에서 E로 장바구니 건네기';
    H.obj('남대문시장 장보기',order+'  '+count+'/'+market.stalls.length+'\n'+guide+'\n'+(remaining>0?'빠른 심부름 팁 '+won(marketRules.tip):'기본 심부름값 '+won(marketRules.baseReward))+' · X 취소',remaining>0?remaining:null,remaining>0&&remaining<20);
  }
  function marketAction(j,site) {
    if (site.id==='entry') {
      if (j.basket.size!==SG.market.stalls.length) {
        const missing=SG.market.stalls.filter(s=>!j.basket.has(s.id)).map(s=>s.item);
        H.sub(j.host,missing.join(' · ')+'도 부탁해요. 순서는 편한 대로 다녀와요.',3);
        return;
      }
      const tip=j.elapsed<=marketRules.tipSeconds ? marketRules.tip : 0;
      const total=marketRules.baseReward+tip;
      Ms.stats.market++; if (tip) Ms.stats.marketTips++;
      Ms.pay(total,'시장 심부름값',true); endJob();
      H.banner('장바구니 전달 완료',won(total)+(tip?' · 빠른 심부름 팁 '+won(tip)+' 포함':''),4,marketColor);
      H.sub(j.host,tip?'딱 상 차릴 때 왔네요! 오는 길 수고비도 더 얹었어요.':'고마워요. 덕분에 오늘 상이 푸짐하겠어요.',3); sfx('win');
      return;
    }
    if (j.basket.has(site.id)) { H.tip(site.item+'은 이미 장바구니에 담았어요.',2); return; }
    j.basket.add(site.id); j.nextGuide=0; Pl.carry='basket';
    H.sub(site.name,rnd(vendorLines[site.id]),3);
    H.toast(site.item+' 수령 · '+j.basket.size+'/'+SG.market.stalls.length); sfx('drop');
  }
  function cancelMarket(reason) {
    H.toast(reason || '시장 심부름을 취소했습니다. 발주대에서 다시 접수할 수 있어요.');
    endJob();
  }

  // ---------- 번개택배 ----------
  function nearestDepot() {
    return C.pois.depots.reduce((a,b) => hyp(a.x-Pl.x,a.z-Pl.z) < hyp(b.x-Pl.x,b.z-Pl.z) ? a : b);
  }
  function startDelivery(depot) {
    if (Ms.job || (Pl.veh && Math.abs(Pl.veh.spd) > .5)) return;
    const px = Pl.x, pz = Pl.z;
    const areas = depot.at === '서울역' ? ['명동','청계광장'] : depot.at === '강남역' ? ['신사역','압구정역'] : ['이태원역','서울역'];
    const list = areas.map(at => C.pois.dropoffs.find(p => p.at === at));
    const stops = Ms.stats.deliv === 0 ? list.slice(0,1) : list;
    let x = px, z = pz, length = 0;
    const parcels = stops.map(p => {
      length += roadLen(x,z,p.rx,p.rz); x = p.rx; z = p.rz;
      return {...p, done:false, d0:hyp(p.x-px,p.z-pz)};
    });
    const par = (length / 8 + stops.length * 45 + 30) * useCoffee();
    Ms.job = {type:'delivery', parcels, t:par, left:stops.length, n:stops.length, earned:0, combo:0, lastT:-99};
    H.banner('번개택배 배달 시작', depot.at + ' → ' + areas[0] + ' · 도착하면 차에서 내려 노란 표식까지 걸어가세요', 4, '#ffd21f'); sfx('start');
    Ms.tut.job = 1;
  }
  function updDelivery(j, dt, last) {
    j.t -= dt;
    if (j.t <= 0) { H.banner('시간 초과', '남은 택배는 집하장에서 회수합니다 · 번 돈 ' + won(j.earned), 3.6, '#ff8a8a'); sfx('fail'); endJob(); return; }
    let near = null, nd = 1e9;
    for (const p of j.parcels) { if (p.done) continue; const d = hyp(p.x - Pl.x, p.z - Pl.z); if (d < nd) { nd = d; near = p; } }
    j.near = near; j.nd = nd;
    if (near && !Pl.veh && nd < 1.9 && Math.abs(Pl.y - near.y) < 2.5) {
      near.done = true; j.left--; Ms.stats.deliv++;
      const quick = SG.app.t - j.lastT < 55; j.combo = quick ? j.combo + 1 : 0; j.lastT = SG.app.t;
      const pay = Math.round((9000 + 16 * near.d0) * (1 + 0.15 * j.combo) / 100) * 100; j.earned += pay;
      Ms.pay(pay, '배달 완료' + (j.combo ? ' · 연속 ×' + (1 + 0.15 * j.combo).toFixed(2) : ''));
      H.bubble(near.x, near.y + 2.1, near.z, rnd(D.deliverDone), 2.2); sfx('drop');
      if (!j.left) {
        const bonus = Math.round((15000 + Math.max(0, j.t) * 250) / 100) * 100; j.earned += bonus; Ms.pay(bonus, '시간 보너스', true);
        H.banner('배달 완료!', '오늘 번 돈 ' + won(j.earned) + ' (보너스 ' + won(bonus) + ' 포함)', 4, '#ffd21f');
        if(near.at==='명동')H.tip('모아24 명동점에서 E · 사진관 필름 심부름도 맡을 수 있어요',6);
        sfx('win'); endJob(); return;
      }
      Ms.save();
    }
    if (!last) return;
    Pl.carry = !Pl.veh && !!near && nd < 70;
    for (const p of j.parcels) if (!p.done) Ms.blips.push({ t: p === near ? 'dest' : 'parcel', x: p.x, z: p.z });
    if (near) Ms.target = { x: near.x, z: near.z, name: near.name };
    H.obj('번개택배 배달', '남은 택배 ' + j.left + '/' + j.n + (j.combo ? ' · 연속 ×' + (1 + 0.15 * j.combo).toFixed(2) : '') + '\n' + (Pl.veh ? (nd < 45 ? '근처에 차를 세우고 내리세요 (F)' : '노란 표시까지 운전하세요') : (near ? near.name + ' 앞까지 걸어가세요' : '문 앞으로 가세요')) + ' · X 그만두기', j.t, j.t < 20);
  }

  // ---------- 까치택시 ----------
  const safeBonus=6000, speedMargin=12, speedingSeconds=2.5;
  let signalCorners;
  function taxiQuote(x,z,y,dest) {
    const path=C.routePoints(x,z,dest.rx,dest.rz,y,dest.y,true);
    if(!path.length)return null;
    if(!signalCorners)signalCorners=new Set(C.signals.map(s=>s.x+','+s.z));
    const streets=Ms.job?.safe?new Map():null;
    let px=x,pz=z,length=0,legalSeconds=0,signals=0,mainRoad='',longest=0;
    for(const [qx,qz] of [...path,[dest.rx,dest.rz]]) {
      const step=hyp(qx-px,qz-pz);
      if(step>.01) {
        const road=C.roadAt((px+qx)/2,(pz+qz)/2);
        legalSeconds+=step*3.6/(road?.limit||40);
        if(streets && road?.name){
          const covered=(streets.get(road.name)||0)+step;
          streets.set(road.name,covered);
          if(covered>longest){longest=covered;mainRoad=road.name;}
        }
        if(signalCorners.has(qx+','+qz))signals++;
        length+=step;
      }
      px=qx;pz=qz;
    }
    const fare=Math.round((4800+20*length)/100)*100;
    return {dest,length,fare,seconds:Math.max(length/12.5,legalSeconds+signals*3)+24,mainRoad};
  }
  function taxiDestination(x,z,y) {
    const nearby=[],alternatives=[];
    for(const dest of Ms.places) {
      const distance=hyp(dest.x-x,dest.z-z);
      if(distance>450&&distance<4200)nearby.push(dest);
      else if(distance>300)alternatives.push({dest,distance});
    }
    const offset=Math.floor(Math.random()*nearby.length);
    for(let k=0;k<nearby.length;k++) {
      const quote=taxiQuote(x,z,y,nearby[(offset+k)%nearby.length]);
      if(quote)return quote;
    }
    alternatives.sort((a,b)=>a.distance-b.distance);
    for(const {dest} of alternatives) {
      const quote=taxiQuote(x,z,y,dest);
      if(quote)return quote;
    }
    return null;
  }
  function waitForConnectedRoad(j) {
    taxiClear(j);
    j.st='relocate';j.fromX=j.veh.x;j.fromZ=j.veh.z;j.t=2;
    H.sub('배차실','이 차도에서 연결되는 운행이 없어요. 다른 진입로나 승강장 쪽으로 이동해 주세요.',4);
  }
  function assignPassenger(j) {
    const v=j.veh, local=curbSpot(70,240);
    const stands=C.pois.taxiStands.filter(s=>s!==local).sort((a,b)=>hyp(a.rx-v.x,a.rz-v.z)-hyp(b.rx-v.x,b.rz-v.z));
    for(const s of [local,...stands]) {
      if(!s||!C.routePoints(v.x,v.z,s.rx,s.rz,v.y,s.y,true).length)continue;
      const quote=taxiDestination(s.rx,s.rz,s.y);
      if(!quote)continue;
      j.spot=s;j.quote=quote;j.st='seek';
      j.pax=P.addActor({x:s.x,z:s.z,yaw:s.yaw,pose:2});
      return;
    }
    waitForConnectedRoad(j);
  }
  function curbSpot(minD, maxD) {
    const boarding=Pl.veh?.poi?.boarding;
    if(boarding && !Ms.job.rides && hyp(Pl.x-boarding.rx,Pl.z-boarding.rz)<14)return boarding;
    const stands = C.pois.taxiStands.filter(p => hyp(p.x-Pl.x,p.z-Pl.z) < 95);
    if (stands.length && (!Ms.job.rides || Math.random() < .3)) return stands[0];
    for (let k = 0; k < 8; k++) {
      const angle = Math.random() * 2 * Math.PI, d = lerp(minD,maxD,Math.random());
      const p = curbAt(Pl.x + Math.cos(angle)*d,Pl.z + Math.sin(angle)*d);
      if (p && hyp(p.x-Pl.x,p.z-Pl.z) > 40 && hyp(p.x-Pl.x,p.z-Pl.z) < 420) return p;
    }
    return C.pois.taxiStands.reduce((a,b) => hyp(a.x-Pl.x,a.z-Pl.z) < hyp(b.x-Pl.x,b.z-Pl.z) ? a : b);
  }
  function doorPoint(v, tx, tz, o) { const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), rx = -fz, rz = fx, sd = ((tx - v.x) * rx + (tz - v.z) * rz) >= 0 ? 1 : -1, w = v.spec.wid / 2 + 0.55; o[0] = v.x + rx * sd * w - fx * 0.5; o[1] = v.z + rz * sd * w - fz * 0.5; return o; }
  function acceptNightTaxi(v,spot,call,quote) {
    if(Ms.job || Pl.veh!==v || Math.abs(v.spd)>.5)return;
    const pax=P.addActor({x:spot.x,z:spot.z,yaw:spot.yaw,pose:2});
    Ms.job={type:'taxi',veh:v,st:'seek',spot,pax,quote,call,rides:0,earned:0};
    H.banner(call.title,call.client+' · '+spot.at+' → '+call.to,4,'#ffd794');
    sfx('start');Ms.tut.job=1;
  }
  function startTaxi(v,safe=false) {
    if (Ms.job || !v?.spec.taxi) return;
    if(safe && Math.abs(v.spd)>.5){H.tip('차를 세운 뒤 Shift+E로 안심콜을 시작하세요',3);return;}
    Ms.job = { type:'taxi', veh:v, safe, st:'wait', t:.8, rides:0, earned:0, pax:null };
    H.banner(safe?v.name+' 안심콜':v.name+' 영업 시작',safe?'과속과 충돌 없이 목적지에 정차하면 +'+won(safeBonus):
      '손 흔드는 손님 옆에 차를 세우세요',3.5,safe?'#67e3bf':'#ff8a1f'); sfx('start'); Ms.tut.job = 1;
    if(safe)H.tip('제한속도보다 '+speedMargin+'km/h 넘게 '+speedingSeconds+'초간 달리면 과속 1회 · 차나 시설물과의 충돌도 기록돼요',6);
  }
  function taxiClear(j) { if (j.pax) { P.removeActor(j.pax); j.pax = null; } }
  function taxiLeave(j, tx, tz) {  // 손님이 내려서 걸어감
    const a = j.pax; if (!a) return; j.pax = null;
    doorPoint(j.veh, tx, tz, _d); a.x = _d[0]; a.z = _d[1]; a.y = C.groundY(a.x, a.z, j.veh.y + 0.8); a.hide = false; a.pose = 0;
    P.walkTo(a, tx, tz, () => P.removeActor(a), 2.6); setTimeout(() => P.removeActor(a), 14000);
  }
  function beginCare(j,quote) {
    const v=j.veh, from=j.spot.at||j.spot.name||j.spot.road;
    const road=quote.mainRoad||j.spot.road;
    j.care={from,to:quote.dest.name,road,x:v.x,z:v.z,meters:0,
      minimum:hyp(v.x-j.dest.rx,v.z-j.dest.rz)*.75, speedings:0,impacts:0,over:0,settled:0,speeding:false,contacts:new Map()};
    if(j.call){SG.nightTaxi.begin(j);return;}
    H.sub('안심콜 손님',road+' 따라 '+j.dest.name+'까지 부탁드려요. 신호 기다려도 괜찮아요.',4.5);
  }
  function trackCare(j,dt) {
    const c=j.care,v=j.veh, step=hyp(v.x-c.x,v.z-c.z);
    // 구조 이동·순간이동은 실제 승객 운행 거리에 합산하지 않는다.
    if(step<=v.spec.maxSpd*dt*1.6+.45)c.meters+=step;
    c.x=v.x;c.z=v.z;
    const limit=C.roadAt(v.x,v.z,v.y)?.limit, kmh=Math.abs(v.spd)*3.6;
    if(limit && kmh>limit+speedMargin) {
      c.over+=dt;c.settled=0;
      if(!c.speeding && c.over>=speedingSeconds){c.speeding=true;c.speedings++;H.tip((j.call?'심야 예약':'안심콜')+' · 지속 과속 '+c.speedings+'회',2.5);}
    }else {
      c.over=0;
      if(limit && kmh<=limit+5){
        c.settled+=dt;
        if(c.settled>=1.5)c.speeding=false;
      }else c.settled=0;
    }
  }
  function finishCare(j,tip) {
    const c=j.care,realRide=c.meters>=c.minimum;
    const bonus=realRide && !c.impacts && !c.speedings?safeBonus:0;
    if(bonus)Ms.stats.safeTaxi++;
    j.receipt={from:c.from,to:c.to,road:c.road,meters:Math.round(c.meters),speedings:c.speedings,impacts:c.impacts,fare:j.fare,tip,safeBonus:bonus};
    const feedback=(c.meters/1000).toFixed(1)+'km · 과속 '+c.speedings+'회 · 충돌 '+c.impacts+'회'+(!realRide?' · 실제 주행거리 부족':'');
    H.banner(bonus?'안심 운행 완료':'안심콜 도착','기본 '+won(j.fare)+' · 팁 '+won(tip)+' · 안심 '+won(bonus),5.5,bonus?'#67e3bf':'#ffffff');
    H.sub('운행 기록',c.from+' → '+c.to+' · '+feedback,5.5);
    return bonus;
  }
  function updTaxi(j, dt, last) {
    const v = j.veh, sp = Math.abs(v.spd);
    const stopped=sp<(j.safe || j.call ? .5 : 1.6);
    if (v.dead || v.sunk && SG.app.t - v.sunkT > 3) { endTaxi(j, '영업 종료'); return; }
    if (j.st === 'wait') { j.t-=dt; if(j.t<=0)assignPassenger(j); }
    else if(j.st==='relocate') {
      j.t-=dt;
      if(j.t<=0&&hyp(v.x-j.fromX,v.z-j.fromZ)>10){j.st='wait';j.t=.1;}
    }
    else if (j.st === 'seek') {
      const s = j.spot, d = hyp(v.x - s.rx, v.z - s.rz);
      if (d > 650 && !C.pois.taxiStands.includes(s)) { taxiClear(j); j.st = 'wait'; j.t = 0.5; }
      else if (d < s.rr && Math.abs(v.y-s.y)<2.5 && stopped) { j.st = 'board'; j.t = 0; j.pax.pose = 0; doorPoint(v, j.pax.x, j.pax.z, _d); P.walkTo(j.pax, _d[0], _d[1], null, 3.4); }
    } else if (j.st === 'board') {
      const a = j.pax; j.t += dt; doorPoint(v, a.x, a.z, _d); a.tx = _d[0]; a.tz = _d[1];
      if (hyp(v.x - j.spot.x, v.z - j.spot.z) > j.spot.rr + 16 || j.t > 14) { a.tx = undefined; a.pose = 2; a.x = j.spot.x; a.z = j.spot.z; a.y = C.groundY(a.x, a.z); j.st = 'seek'; }
      else if (hyp(a.x - _d[0], a.z - _d[1]) < 0.5) {
        const atQuotedPickup=!!j.call || hyp(v.x-j.spot.rx,v.z-j.spot.rz)<.05;
        const quote=atQuotedPickup ? j.quote :
          taxiQuote(v.x,v.z,v.y,j.quote.dest)||taxiDestination(v.x,v.z,v.y);
        if(!quote){waitForConnectedRoad(j);return;}
        a.tx = undefined; a.hide = true; sfx('door');
        j.dest=quote.dest;j.len=quote.length;j.fare=quote.fare;
        j.par=quote.seconds*(j.safe||j.call?1.6:1)*useCoffee();j.rt=0;j.sat=5;j.st='ride';
        if(j.safe||j.call)beginCare(j,quote);
        else H.sub('손님',rnd(D.taxiHail).replace('{d}',j.dest.name),4.2);
      }
    } else if (j.st === 'ride') {
      j.rt += dt; const ds = j.dest, d = hyp(v.x - ds.rx, v.z - ds.rz);
      if(j.safe||j.call)trackCare(j,dt);
      if(j.call)SG.nightTaxi.update(j);
      if (j.rt > j.par) j.sat = Math.max(0, j.sat - dt * 0.05);
      if (j.rt > j.par * 2.2 + 30) { H.sub('손님', '너무 늦었어요. 여기서 내릴게요!', 3.5); sfx('fail'); taxiLeave(j, v.x + 6, v.z + 6); if(j.call){endJob();return;} j.st = 'wait'; j.t = 2.5; }
      else if (d < ds.rr + 2 && Math.abs(v.y-ds.y)<2.5 && stopped) {
        const tip = j.sat >= 3 ? Math.round(j.fare * 0.3 * (j.sat / 5) * (j.rt < j.par ? 1 : 0.4) / 100) * 100 : 0;
        if(j.call){
          taxiLeave(j,ds.x,ds.z);sfx('door');
          if(j.care.meters>=j.care.minimum)SG.nightTaxi.finish(j,tip);
          else H.banner('심야 예약 취소','실제 운행거리가 짧아 요금을 정산할 수 없습니다',4);
          endJob();return;
        }
        const bonus=j.safe?finishCare(j,tip):0, total=j.fare+tip+bonus;
        j.rides++; j.earned += total; Ms.stats.taxi++;
        Ms.pay(total, '택시 요금' + (tip ? ' (팁 ' + won(tip) + ')' : ''),j.safe);
        if(!j.safe)H.sub('손님',j.sat<2.5?'다음엔 좀 살살 가 주세요…':rnd(D.taxiThanks).replace('{taxi}',v.name),3.2);
        taxiLeave(j, ds.x, ds.z); sfx('door');
        if (j.rides % 3 === 0) { const b = 12000 * (j.rides / 3); Ms.pay(b, '연속 운행 보너스'); j.earned += b; }
        j.st = 'wait'; j.t = 1.6;
        Ms.save();
      }
    }
    if (!last) return;
    let line = j.st==='relocate'?'이 차도에서는 배차가 어려워요. 연결된 도로나 택시 승강장으로 이동하세요.':'손님을 찾는 중…', tm;
    if (j.st === 'seek' || j.st === 'board') { Ms.blips.push({ t: 'pax', x: j.spot.x, z: j.spot.z }); Ms.target = { x: j.spot.rx, z: j.spot.rz, name: '손님' }; line = j.st === 'board' ? '손님이 타는 중…' : '손님 옆에 차를 세우세요'; }
    else if (j.st === 'ride') { const ds = j.dest; Ms.blips.push({ t: 'dest', x: ds.rx, z: ds.rz, c: '#ff8a1f' }); Ms.target = { x: ds.rx, z: ds.rz, name: ds.name, hill: ds.hill }; line = ds.name + '까지 · 요금 ' + won(j.fare) + '\n만족도 ' + '★'.repeat(Math.round(j.sat)) + '☆'.repeat(5 - Math.round(j.sat)); tm = Math.max(0, j.par - j.rt); }
    if(j.safe && j.st==='ride') {
      const c=j.care;
      line=c.from+' → '+c.to+' · '+c.road+'\n기본 '+won(j.fare)+' · 만족도 '+Math.round(j.sat)+'/5'+
        '\n과속 '+c.speedings+'회 · 충돌 '+c.impacts+'회 · 안심 '+won(c.speedings||c.impacts?0:safeBonus);
    }else if(j.safe && j.st==='seek')line+=' · '+(j.spot.at||j.spot.road||j.spot.name);
    if(j.call) {
      const c=j.call;
      if(j.st==='ride')line=c.from+' → '+c.to+' · 기본 '+won(j.fare)+'\n'+c.condition+' · 요청 수당 '+won(j.care[c.fault]?0:c.bonus);
      const remaining=j.st==='ride'?Math.max(0,j.par*2.2+30-j.rt):undefined;
      H.obj(c.title,line+'\n'+c.client+' · X 예약 취소',remaining,remaining<30);return;
    }
    H.obj(v.name+(j.safe?' 안심콜':' 영업 중'),line+'\n오늘 '+j.rides+'명 · '+won(j.earned)+' · X 영업 종료',tm,tm!==undefined&&tm<12);
  }
  function endTaxi(j, msg) {
    if (j.st === 'ride' && j.pax) { H.sub('손님', '어? 기사님 어디 가세요?', 3); taxiLeave(j, j.veh.x + 5, j.veh.z + 5); } else taxiClear(j);
    if(j.call){H.toast(j.call.title+' 예약 취소 · 운임 미정산');endJob();return;}
    H.toast((msg || '영업 종료')+' · 오늘 '+j.rides+'명 · '+won(j.earned)+(j.safe&&j.st==='ride'?' · 중도 하차 건 미정산':'')); endJob();
  }
  function onHit(a,b,imp,nx,nz) {
    const j = Ms.job; if (!j || j.type !== 'taxi' || j.st !== 'ride' || (a !== j.veh && b !== j.veh) || imp < 2.4) return;
    if((j.safe||j.call) && (b || nx || nz)) {
      const other=a===j.veh?b:a, contacts=j.care.contacts, t=SG.app.t;
      if(t-(contacts.get(other)??-Infinity)>1.2)j.care.impacts++;
      contacts.set(other,t);
    }
    if (SG.app.t - (j.hitT || -9) < 1.2) return; j.hitT = SG.app.t; j.sat = Math.max(0, j.sat - (imp > 7 ? 1.5 : 0.8)); H.sub('손님', rnd(D.taxiAngry), 2.4);
  }

  // ---------- 한강 다리 경주 ----------
  function raceMenu(R) {
    const best = Ms.stats.best[R.id];
    const bestSplit=Ms.stats.splits[R.id];
    const splitInfo=R.splitBonus?'\n노들섬 구간 '+(bestSplit?'최고 '+bestSplit.toFixed(1)+'초':'첫 기록에 도전')+
      ' · 구간 기록을 세우고 완주하면 +'+won(R.splitBonus):'';
    H.menu({
      title: '🏁 ' + R.name, desc: R.desc + '\n코스 길이 ' + (R.rt.len / 1000).toFixed(1) + ' km · 상대 3명' + (best ? '\n내 최고 기록 ' + H.fmtTime(best) : '')+splitInfo,
      items: [
        { label: '참가하기', sub: '1위 ' + won(R.prize[0]) + ' · 2위 ' + won(R.prize[1]) + ' · 3위 ' + won(R.prize[2]), right: '참가비 ' + won(R.fee), off: Ms.money < R.fee, fn: () => startRace(R) },
        { label: '다음에 할게요' }
      ]
    });
  }
  function startRace(R) {
    const v = Pl.veh; if (!v || Ms.job) return;
    Ms.pay(-R.fee, '경주 참가비'); Ms.stats.races++;
    const g = R.g, lanes = [-Math.min(2.3,g.hw/2), Math.min(2.3,g.hw/2)];
    const slot = (row, ln) => [g.ox + g.dx * (g.s + 9 - row * 9) + g.rx * lanes[ln], g.oz + g.dz * (g.s + 9 - row * 9) + g.rz * lanes[ln]];
    const me = slot(1, 1), j = Ms.job = { type: 'race', R, rt: R.rt, st: 'grid', t: 0, cp: 0, veh: v, racers: [], fin: 0, time: 0, done: false, away: 0 };
    if (Po) Po.suspend(true); if (TR) TR.scale = 0.4;
    Pl.teleport(me[0], me[1], g.yaw, () => {
      for (const o of V.list.slice()) if (o !== v && o.ctrl !== 'parked' && Math.abs((o.x - g.ox) * g.dx + (o.z - g.oz) * g.dz - g.s) < 70 && Math.abs((o.x - g.ox) * g.rx + (o.z - g.oz) * g.rz) < 20) V.remove(o);
      const names = D.racerNames.slice().sort(() => Math.random() - 0.5), sl = [slot(0, 0), slot(0, 1), slot(1, 0)], base = [0.985, 0.94, 0.895];
      for (let k = 0; k < 3; k++) {
        const rv = V.spawn('racer', sl[k][0], sl[k][1], g.yaw, { ctrl: 'racer', paint: D.racerPaints[(k * 2 + Math.floor(Math.random() * 6)) % D.racerPaints.length] });
        rv.keep = true; rv.in.brk = 1; j.racers.push({ v: rv, name: names[k], i: 0, cp: 0, off: lanes[k % 2], base: base[k], stuck: 0, rev: 0, fin: 0, prog: 0, offT: 0 });
      }
      j.st = 'count'; j.t = 3.6; Pl.camYaw = g.yaw;
    }, true);
  }
  function prog(rt, cp, x, z) { const c = rt.cps[Math.min(cp, rt.cps.length - 1)], s0 = cp > 0 ? rt.cps[cp - 1].s : 0, seg = c.s - s0; return cp >= rt.cps.length ? rt.len + 1 : s0 + clamp(seg - hyp(c.x - x, c.z - z), 0, seg); }

  // 차체 중심이 전 프레임과 이번 프레임 사이에 통과선을 정방향으로 넘은 시점(0~1).
  function gateFraction(driver,v,c,dt) {
    const x=driver.lastX,y=driver.lastY,z=driver.lastZ;
    driver.lastX=v.x;driver.lastY=v.y;driver.lastZ=v.z;
    if(!c || x===undefined || v.dead)return null;
    if(hyp(v.x-x,v.z-z)>v.spec.maxSpd*dt*1.7+1.5)return null; // 구조 이동은 통과가 아니다.
    const from=(x-c.x)*c.dx+(z-c.z)*c.dz, to=(v.x-c.x)*c.dx+(v.z-c.z)*c.dz;
    if(from>=0 || to<0)return null;
    const t=-from/(to-from), ix=lerp(x,v.x,t), iz=lerp(z,v.z,t), iy=lerp(y,v.y,t);
    if(Math.abs((iz-c.z)*c.dx-(ix-c.x)*c.dz)>c.hw || Math.abs(iy-c.y)>2.6)return null;
    const road=C.roadAt(ix,iz,iy);
    if(!road || (road.seg.oneWay && road.dx*c.dx+road.dz*c.dz<0))return null;
    return t;
  }
  function raceGates(j,dt) {
    const gates=j.rt.cps,go=j.st==='run';
    let finishes,playerTime=null;
    function check(driver,v) {
      const fraction=gateFraction(driver,v,go&&gates[driver.cp],dt);
      if(fraction===null)return;
      driver.cp++;
      if(driver===j)playerTime=j.time-dt*(1-fraction);
      if(driver.cp===gates.length){
        if(!finishes)finishes=[];
        finishes.push({driver,fraction});
      }
    }
    check(j,j.veh);
    for(const r of j.racers)check(r,r.v);
    if(finishes){
      finishes.sort((a,b)=>a.fraction-b.fraction);
      let last=-1,rank=0;
      for(const f of finishes){
        j.fin++;
        if(f.fraction-last>1e-7)rank=j.fin;
        if(f.driver===j)j.rank=rank;else f.driver.fin=rank;
        last=f.fraction;
      }
    }
    return playerTime;
  }
  function updRacer(r, j, dt, go, capV, accK, myProg) {
    const v = r.v, rt = j.rt, pts = rt.pts, In = v.in;
    if (v.dead) return;
    let bi = r.i, bd = 1e18; for (let k = r.i; k < Math.min(rt.n, r.i + 14); k++) { const d = (v.x - pts[k].x) * (v.x - pts[k].x) + (v.z - pts[k].z) * (v.z - pts[k].z); if (d < bd) { bd = d; bi = k; } }
    r.i = bi;
    r.prog = prog(rt, r.cp, v.x, v.z);
    if (!go) { In.thr = 0; In.brk = 1; In.steer = 0; return; }
    const sp = Math.abs(v.spd), p0 = pts[bi];
    if (r.fin) { V.driveTo(v, pts[rt.n - 1].x - pts[rt.n - 1].tz * r.off, pts[rt.n - 1].z + pts[rt.n - 1].tx * r.off, bi > rt.n - 8 ? 0 : 9); if (bi > rt.n - 8) { In.thr = 0; In.brk = 1; } return; }
    // 앞차 피하기 (경로 좌표계: 오른쪽 법선 = (-tz, tx))
    r.offT -= dt; let slow = 99;
    const myAl = (v.x - p0.x) * p0.tx + (v.z - p0.z) * p0.tz, look = 12 + sp * 1.1;
    if (p0.rad === 0) for (const o of V.list) {
      if (o === v || Math.abs(o.x - v.x) > 60 || Math.abs(o.z - v.z) > 60 || Math.abs(o.y - v.y) > 3) continue;
      const al = (o.x - p0.x) * p0.tx + (o.z - p0.z) * p0.tz - myAl; if (al < 1 || al > look) continue;
      const la = -(o.x - p0.x) * p0.tz + (o.z - p0.z) * p0.tx; if (Math.abs(la - r.off) > 2.7) continue;
      const os = Math.max(0, o.spd * (Math.sin(o.yaw) * p0.tx + Math.cos(o.yaw) * p0.tz)); if (os > sp - 1.5) continue;
      if (r.offT <= 0) { const c1 = la + 3.4, c2 = la - 3.4, pickv = (c1 <= p0.hi && (c2 < p0.lo || Math.abs(c1 - r.off) <= Math.abs(c2 - r.off))) ? c1 : c2; if (pickv >= p0.lo && pickv <= p0.hi) { r.off = pickv; r.offT = 0.9; } else slow = Math.min(slow, os + Math.max(0, al - 7) * 0.8); }
      else slow = Math.min(slow, os + Math.max(0, al - 7) * 0.8);
    }
    const ti = Math.min(rt.n - 1, bi + Math.max(2, Math.round((7 + sp * 0.42) / STEP))), tp = pts[ti], off = clamp(r.off, tp.lo, tp.hi);
    const tx = tp.x - tp.tz * off, tz = tp.z + tp.tx * off;
    let vt = Math.min(capV * r.base * (1 + clamp((myProg - r.prog) * 0.0011, -0.14, 0.13)), slow);
    for (let k = bi; k < Math.min(rt.n, bi + 44); k++) { const q = pts[k]; if (!q.rad) continue; const rr = q.rad > 0 ? q.rad - clamp(r.off, q.lo, q.hi) : -q.rad + clamp(r.off, q.lo, q.hi), vm = Math.sqrt(8.6 * Math.max(6, rr)), d = Math.max(0, (k - bi) * STEP - 6); vt = Math.min(vt, Math.sqrt(vm * vm + 2 * 8 * d)); }
    // 끼임 처리
    if (r.rev > 0) { r.rev -= dt; In.thr = -0.8; In.brk = 0; In.steer = -clamp(wrapPi(Math.atan2(tx - v.x, tz - v.z) - v.yaw) * 2, -1, 1); In.hand = false; return; }
    if (sp < 1.2) { r.stuck += dt; if (r.stuck > 2.2) { r.stuck = 0; r.nrev = (r.nrev || 0) + 1; if (r.nrev >= 3 || bd > 900) { r.nrev = 0; v.x = p0.x - p0.tz * clamp(r.off, p0.lo, p0.hi); v.z = p0.z + p0.tx * clamp(r.off, p0.lo, p0.hi); v.yaw = Math.atan2(p0.tx, p0.tz); v.vx = v.vz = 0; v.spd = 0; v.yawV = 0; v.y = C.groundY(v.x, v.z, v.y + 2); } else r.rev = 1.1; } } else { r.stuck = 0; if (sp > 8) r.nrev = 0; }
    V.driveTo(v, tx, tz, vt); In.thr = Math.min(In.thr, accK);
  }
  function updRace(j, dt, last) {
    const R = j.R, rt = j.rt, v = j.veh;
    if (j.st === 'grid') return;
    if (j.st === 'count') {
      const pt = j.t; j.t -= dt; Ms.lock = 0.2;
      for (const n of [3, 2, 1]) if (pt > n && j.t <= n) { H.big('' + n, 0.8); sfx('beep'); }
      if (j.t <= 0) { j.st = 'run'; H.big('출발!', 1.0); sfx('go'); Ms.lock = 0; }
    } else if (j.st === 'run' && !j.done) j.time += dt;
    const c=rt.cps[j.cp],crossedAt=raceGates(j,dt);
    const myProg = prog(rt, j.cp, v.x, v.z), spec = v.spec, capV = Math.min(60, spec.maxSpd), accK = clamp(spec.accel / 11 * 1.08, 0.45, 1);
    for (const r of j.racers) updRacer(r, j, dt, j.st !== 'count', capV, accK, myProg);
    if (j.st === 'run' && !j.done) {
      if (crossedAt!==null) {
        sfx('cp');
        if(c.split) {
          j.split=Math.round(crossedAt*10)/10;
          const best=Ms.stats.splits[R.id], diff=Math.round((j.split-best)*10)/10;
          j.splitLine='노들섬 '+j.split.toFixed(1)+'초 · '+(!best?'첫 기록':diff===0?'개인 최고와 동률':Math.abs(diff).toFixed(1)+'초 '+(diff<0?'단축':'느림'));
          H.banner('노들섬 기록선 통과',j.splitLine+' · 북단까지 달리세요',2.8,'#67e3bf');
        }
        if (j.cp >= rt.cps.length) {
          j.done=true;j.time=crossedAt;const rank=j.rank,prize=R.prize[rank-1]||0,best=Ms.stats.best[R.id];
          if (!best || j.time < best) Ms.stats.best[R.id] = Math.round(j.time * 10) / 10;
          if (rank === 1) Ms.stats.wins++;
          const oldSplit=Ms.stats.splits[R.id];
          const bonus=R.splitBonus && j.split>0 && (!oldSplit || j.split<oldSplit) ? R.splitBonus : 0;
          if (bonus) Ms.stats.splits[R.id]=j.split;
          H.banner(rank + '위!', R.name + ' · 기록 ' + H.fmtTime(j.time) + (prize ? ' · 상금 ' + won(prize) : ' · 순위 상금 없음')+
            (bonus?' · 구간 기록 +'+won(bonus):''), 4.5, rank === 1 ? '#ffe27a' : '#ffffff');
          if (prize || bonus) Ms.pay(prize+bonus,R.name+' '+rank+'위'+(bonus?' · 구간 보너스 포함':''));
          Ms.save(); sfx(rank === 1 ? 'win' : 'drop'); j.t = 5;
        }
      }
      if (!j.done && j.time > rt.len / 7 + 90) { H.banner('시간 초과', '경주가 끝났습니다', 3, '#ff8a8a'); sfx('fail'); endRace(j); return; }
    } else if (j.done) { j.t -= dt; if (j.t <= 0) { endRace(j); return; } }
    if (!last) return;
    let pos = 1; for (const r of j.racers) if (r.prog > myProg) pos++;
    if (!j.done) {
      for (let k = j.cp; k < Math.min(rt.cps.length, j.cp + 2); k++) Ms.blips.push({ t: k === j.cp ? 'dest' : 'cp', x: rt.cps[k].x, z: rt.cps[k].z, c: k === rt.cps.length - 1 ? '#ffffff' : rt.cps[k].split ? '#67e3bf' : '#ff5a9e', edge: k === j.cp });
      const c = rt.cps[j.cp]; Ms.target = { x: c.x, z: c.z, name: c.name || (j.cp === rt.cps.length - 1 ? '결승선' : '체크포인트') };
      H.racePos(pos, j.racers.length + 1, j.cp + '/' + rt.cps.length + ' 체크포인트');
      const instruction=j.st==='count'?'준비…':c.name?(c.split?'민트색 기록선 · ':'다음 · ')+c.name:'두 기둥 사이 통과선을 차례로 건너세요';
      H.obj('🏁 ' + R.name, instruction + (j.splitLine?'\n'+j.splitLine:'') + ' · X 포기', j.time, false);
    } else H.racePos(null);
    for (const r of j.racers) Ms.blips.push({ t: 'cp', x: r.v.x, z: r.v.z, c: '#8fd0ff', edge: false });
  }
  function endRace(j) {
    for (const r of j.racers) { const rv = r.v; rv.keep = false; rv.ctrl = 'parked'; rv.stray = true; rv.locked = true; rv.in.thr = 0; setTimeout(() => V.remove(rv), 9000); }
    if (Po) Po.suspend(false); if (TR) TR.scale = undefined; H.racePos(null); endJob();
  }
  function endJob() { Ms.job = null; Ms.target = null; Pl.carry = false; H.obj(null); Ms.save(); }
  function leaveRace(j, message) {
    if (j.st === 'grid') return;
    if (!j.done) H.toast(message, 'bad');
    endRace(j);
  }
  function quitJob() {
    const j = Ms.job; if (!j) return;
    if(j.type==='gateprint')SG.gateWalk.cancel(j);
    else if(j.type==='bus')SG.busDuty.cancel(j);
    else if(j.type==='fountain')SG.fountainGame.cancel(j);
    else if(j.type==='film'){H.toast('필름 주문을 취소했습니다');endJob();}
    else if (j.type === 'taxi') endTaxi(j, '영업 종료');
    else if (j.type === 'race') leaveRace(j, '경주를 포기했습니다');
    else if (j.type === 'market') cancelMarket();
    else if (j.type === 'soundwalk') {
      SG.audio.stopStream();
      H.toast('소리수첩을 덮었어요. 안내대에서 이어서 채집할 수 있어요.');
      endJob();
    }
    else { H.toast('배달을 그만뒀습니다 · 번 돈 ' + won(j.earned)); endJob(); }
  }
  Ms.onEnter = function (v) {
    if(Ms.job?.type==='gateprint'){quitJob();return;}
    if (Ms.job?.type === 'film') {quitJob();return;}
    if (Ms.job?.type === 'soundwalk') {quitJob();return;}
    if (Ms.job && Ms.job.type === 'market') { cancelMarket('차량에 탑승해 도보 심부름을 취소했습니다.'); return; }
    if (!Ms.job) { if(SG.busDuty.canOffer(v))H.tip('E 운행표 · 서울역에서 서울광장까지 운전',5);else if (v.spec.taxi) H.tip('E 일반 영업 · 정차 후 Shift+E 안심콜'+(v.spec.electric?' · 가속 키를 놓으면 회생 제동':''),4); else if (v.livery) H.tip('집하장에 정차한 뒤 E로 택배 접수', 4); else if (!Ms.tut.drive) { Ms.tut.drive = 1; H.tip('W A S D 운전 · Space 사이드브레이크 · F 내리기 · C 카메라', 7); } }
  };
  Ms.onExit = function (v) { const j = Ms.job; if (!j) return; if(j.type==='bus'&&v===j.veh)SG.busDuty.cancel(j);else if (j.type === 'taxi' && v === j.veh) endTaxi(j, '영업 종료'); else if (j.type === 'race') leaveRace(j, '차에서 내려 경주를 포기했습니다'); };

  // ---------- 가게·역·집 ----------
  function metroExit(s) {
    return SG.metroExits.alight(s);
  }
  function subwayMenu(p) {
    SG.metro.open(p.ref,(s,route,quick)=>{
      if(Pl.tp || Pl.veh || Pl.metroRide || Ms.money<SG.rail.fare)return;
      Ms.pay(-SG.rail.fare,'지하철 요금');
      Ms.metroArrival=s.name;Ms.cableArrival=null;
      const exit=metroExit(s);
      const arrive=()=>{
        gpsT=-Infinity;Ms.lock=.24;
        H.banner(s.name+' 도착',route.legs.at(-1).line+' · '+C.districtAt(s.x,s.z),2.6,'#ffffff');
      };
      if(quick){
        E.skipHours(route.minutes/60);Pl.teleport(exit.x,exit.z,exit.yaw,arrive,false,exit.y);
      }else{
        SG.metro.start(route,()=>{
          Pl.place(exit.x,exit.z,exit.yaw,exit.y);Pl.camera(0);
          P.clear();TR.refill();arrive();Ms.save();
          document.getElementById('c').focus({preventScroll:true});
        });
      }
      sfx('subway');
      Ms.save();
    });
  }
  function useCoffee() {
    if (!Ms.coffee) return 1;
    Ms.coffee = false;
    Ms.save();
    return 1.15;
  }
  function storeMenu(p) {
    const buy = (price, label, fn) => () => { Ms.pay(-price, label); sfx('cash'); fn(); Ms.save(); return true; };
    H.menu({
      title: '🏪 ' + p.name, desc: '어서 오세요, 모아24입니다!',
      items: [
        ...(p.ref.at==='명동'&&!Ms.job?[{label:'필름 심부름 맡기',sub:'볕담사진관 왕복 · 첫 선택 정답 팁 ₩4,000'+(Ms.stats.filmRuns?' · 누적 '+Ms.stats.filmRuns+'건':''),right:'₩12,000',fn:SG.filmErrand.accept}]:[]),
        { label: '삼각김밥', sub: '1분 동안 발걸음이 가벼워집니다', right: won(1200), get off() { return Ms.money < 1200; }, fn: buy(1200, '삼각김밥', () => { Pl.boost = Math.max(Pl.boost, 60); H.tip('든든하다! 달리기가 빨라졌어요', 3); }) },
        { label: '컵라면', sub: '3분 동안 발걸음이 가벼워집니다', right: won(1800), get off() { return Ms.money < 1800; }, fn: buy(1800, '컵라면', () => { Pl.boost = Math.max(Pl.boost, 180); H.tip('후루룩! 3분 동안 달리기가 빨라졌어요', 3); }) },
        { label: '캔커피', sub: '다음 배달·택시 운행의 제한 시간 +15%', right: won(2000), get off() { return Ms.money < 2000 || Ms.coffee; }, fn: buy(2000, '캔커피', () => { Ms.coffee = true; H.tip('정신이 번쩍! 다음 일의 제한 시간이 늘어납니다', 3); }) },
        { label: '나가기' }
      ]
    });
  }
  function homeMenu(hm) {
    const own = !!Ms.homes[hm.id], items = [];
    if (!own) items.push({ label: '계약하기', sub: hm.desc, right: won(hm.price), off: Ms.money < hm.price, fn: () => {
      Ms.pay(-hm.price, hm.name + ' 계약'); Ms.homes[hm.id] = 1; Ms.home = hm.id; sfx('win'); Ms.save();
      const all = D.homes.every(h => Ms.homes[h.id]), last = hm.id === 'hangang';
      H.banner(last ? '서울살이 성공!' : '내 집 마련!', hm.name + (last ? ' — 한강이 내려다보이는 집의 주인이 되었습니다' : ' 열쇠를 받았습니다'), last ? 8 : 4.5, '#3fe0b5');
    } });
    else items.push({ label: '쉬었다 가기', sub: '아침 7시까지 푹 잡니다 · 게임 저장', fn: () => {
      Pl.teleport(Pl.x, Pl.z, Pl.yaw, () => { if (E.tod > 7) E.day++; E.tod = 7; E.apply(); Ms.home = hm.id; Ms.save(); H.banner('좋은 아침!', E.day + '일차 · 저장되었습니다', 3, '#ffe27a'); });
    } });
    items.push({ label: '나가기' });
    H.menu({ title: '🏠 ' + hm.name, desc: hm.desc + (own ? '\n내 집입니다.' : '\n보유 ' + won(Ms.money)), items });
  }
  function cableRide(p) {
    if (Ms.money < 2000) { H.toast('요금이 부족해요 (' + won(2000) + ')', 'bad'); sfx('deny'); return; }
    if(Pl.tp || Pl.veh || Pl.cableRide)return;
    const to=p.ref==='lo'?'up':'lo';
    Ms.cableArrival=to;Ms.metroArrival=null;
    Ms.pay(-2000, '케이블카 요금');E.skipHours(.05);Ms.save();
    Pl.boardCable(p.ref,to,()=>{
      Ms.cableArrival=null;Ms.lock=.3;gpsT=-Infinity;Ms.save();
      H.banner(to==='up'?'남산 정상 승강장':'남산 기슭 승강장',
        to==='up'?'N서울타워까지 걸어가 보세요':'명동 쪽 산책을 이어가세요',3,'#e0eedc');
    });
  }
  function buyCar(v) {
    const price = CAR_PRICE[v.type] || 500000;
    H.menu({ title: '🚗 ' + v.name, desc: '으뜸 중고차 · 무사고 · 내 차가 되면 어디에 세워 둬도 사라지지 않습니다.', items: [
      { label: '구입하기', sub: Ms.myCar ? '지금 타는 내 차는 반납됩니다' : '첫 차 마련!', right: won(price), off: Ms.money < price, fn: () => {
        Ms.pay(-price, v.name + ' 구입'); if (Ms.myCar && !Ms.myCar.dead) { Ms.myCar.owned = false; Ms.myCar.keep = false; }
        v.owned = true; v.keep = true; v.locked = false; v.sale = false; Ms.myCar = v; Ms.car = { type: v.type, paint: v.paint }; sfx('win'); Ms.save(); H.banner('내 차가 생겼다!', v.name, 3.5, '#3fe0b5');
      } }, { label: '둘러만 볼게요' }] });
  }
  function interact(p) {
    if (p.t === 'depot') startDelivery(p.ref); else if (p.t === 'race') raceMenu(p.ref); else if (p.t === 'station') subwayMenu(p); else if (p.t === 'store') storeMenu(p);
    else if(p.t==='gateprint')SG.gateWalk.offer(p.ref,endJob);
    else if(p.t==='bus')H.menu({theme:'bus',title:'서울역 마을버스 정류장',desc:'서울역 동쪽광장 → 숭례문 → 서울광장\n정차한 버스 앞문 옆에서 F로 타고 E로 운행표를 여세요.',items:[{label:'버스 타러 가기',right:'F 탑승'}]});
    else if (p.t === 'market') startMarket();
    else if (p.t === 'hotteok') SG.hotteokGame.open(endJob);
    else if (p.t === 'soundwalk') openStreamBook();
    else if (p.t==='fountain') SG.fountainGame.open(endJob);
    else if (p.t === 'postcard') SG.postcards.open(p.ref);
    else if (p.t === 'home') homeMenu(p.ref); else if (p.t === 'cable') cableRide(p);
  }
  const PR = { gateprint:'흥인지문 탁본 산책', bus:'도심 마을버스 운행표 보기', hotteok:'호떡 철판에서 장사하기', fountain:'반포 물빛 합주 · 악보 고르기', postcard:'남산 전망 엽서 촬영', depot: '번개택배 배달 시작', market:'시장 장보기 접수 · 기본 '+won(marketRules.baseReward), soundwalk:'청계천 소리수첩 펼치기', race: '경주 참가', station: '지하철 타기', store: '편의점 들어가기', home: '집 보기', cable: '케이블카 타기 (₩2,000)' };

  // ---------- 매 프레임 ----------
  let saveT = 0;
  Ms.update = function (dt, last) {
    const A = SG.app, j = Ms.job;
    if (A.fadeIn > 0) A.fadeIn = Math.max(0, A.fadeIn - dt * 0.75);
    if (Ms.lock > 0) Ms.lock -= dt;
    if (last) { Ms.blips.length = 0; Ms.target = null; }
    if (j) {
      if(j.type==='gateprint'){
        if(last){SG.gateWalk.update(j);if(Ms.job===j)updateGps(false);}
        return;
      }
      if(j.type==='bus'){
        SG.busDuty.update(j,dt,last);
        if(last && Ms.job===j)SG.busDuty.guide(j,gpsRoute);
        return;
      }
      if(j.type==='hotteok'){
        Ms.prompt=Ms.lockedNear='';Pl.frozen=true;
        SG.hotteokGame.update(j,dt,last);return;
      }
      if(j.type==='fountain'){
        Ms.prompt=Ms.lockedNear='';Pl.frozen=true;
        SG.fountainGame.update(j,dt,last);return;
      }
      if (j.type === 'delivery') updDelivery(j, dt, last);
      else if (j.type === 'film' && last) SG.filmErrand.update(j);
      else if (j.type === 'taxi') updTaxi(j, dt, last);
      else if (j.type === 'race') updRace(j, dt, last);
      else if (j.type === 'market') updateMarket(j,dt,last);
      else if (j.type === 'soundwalk') updateSoundwalk(j,dt,last);
    }
    if (!last) return;
    const v = Pl.veh, t = A.t;
    const ride=Pl.cableRide;
    if(ride){
      const destination=ride.toKey==='up'?'남산 정상':'남산 기슭';
      const seconds=Math.max(0,Math.ceil(ride.depart-t)), moving=ride.stage==='ride';
      const status=moving?'운행 '+Math.round(ride.progress*100)+'% · 해발 '+Math.round(Pl.y)+'m':
        ride.stage==='exit'?'승강장에 내리는 중':ride.stage==='board'?'객차에 타는 중':'승차권 확인 · 출발까지 '+seconds+'초';
      H.obj(destination+'행 케이블카',status+'\n'+(moving?'A/D 둘러보기 · C '+(ride.windowView?'객차 보기':'창가 보기')+' · ':'')+'Space 바로 도착');
      Ms.prompt=Ms.lockedNear='';Pl.frozen=true;
      const to=ride.to;
      Ms.target={x:to.x,z:to.z,name:destination+' 승강장'};
      Ms.gps=[[Pl.x,Pl.z],[to.x,to.z]];Ms.gpsGuide=null;Ms.gpsCol='#9ee2d6';
      Ms.blips.push({t:'dest',x:to.x,z:to.z,c:Ms.gpsCol,edge:true});
      return;
    }
    if (Ms.myCar && !Ms.myCar.dead && v !== Ms.myCar) Ms.blips.push({ t: 'mycar', x: Ms.myCar.x, z: Ms.myCar.z, edge: !j });   // 내 차 위치
    // 상호작용
    let near = null, nd = 1e9; Ms.prompt = ''; Ms.lockedNear = '';
    if (!Pl.tp && !H.menuOpen) {
      const shopping = Ms.job && Ms.job.type === 'market';
      const collecting = Ms.job?.type === 'soundwalk';
      const film = Ms.job?.type === 'film';
      const candidates = film ? [SG.filmErrand.target(Ms.job)] : shopping ? SG.market.points : collecting ? SG.stream.spots : Ms.pois;
      for (const p of candidates) {
        if (Math.abs(p.x - Pl.x) > 12 || Math.abs(p.z - Pl.z) > 12 || Math.abs(p.y - Pl.y) > 4) continue;
        if (shopping || collecting || film) {
          const d = hyp(p.x-Pl.x,p.z-Pl.z);
          if (!v && d < 2.6 && d < nd) { near=p; nd=d; }
          continue;
        }
        if (v && p.t === 'market') Ms.lockedNear = '차에서 내려 발주대에서 심부름을 접수하세요';
        if (!v && !Ms.job && p.t === 'race') Ms.lockedNear = p.ref.publicCar?.v?.ctrl==='parked' ?
          '출발선 뒤 은색 승용차에 F로 타고 E로 경주 참가' : '차를 타고 분홍색 출발 지점으로 오세요';
        if (!v && !Ms.job && p.t === 'taxi') Ms.lockedNear = ['강남역','신사역'].includes(p.ref.at)?'F 택시 탑승 · 정차 중 B 심야 승차일지':'택시 옆에서 F로 탑승하세요';
        if ((p.t==='postcard'||p.t==='fountain'||p.t==='hotteok'||p.t==='bus'||p.t==='gateprint') && (Ms.job||Po.level)) continue;
        if (v ? p.veh === 0 : p.veh === 1) continue;
        if (Ms.job && (p.t === 'depot' || p.t === 'race' || p.t === 'market' || p.t === 'soundwalk') || p.t === 'taxi') continue;
        const d = hyp(p.x - Pl.x, p.z - Pl.z); if (d < p.r + (v ? 2 : 0) && d < nd && (!v || p.t === 'depot' || Math.abs(v.spd) < 4)) { nd = d; near = p; }
      }
      let act = null;
      if(film) {
        if(near){
          Ms.prompt=Ms.job.stage==='out'?'필름 펼쳐서 인화할 컷 고르기':'주문한 인화 사진 건네기';
          act=()=>SG.filmErrand.act(Ms.job,endJob);
        }
      } else if (collecting) {
        if (near && !Ms.job.recording && !Ms.stats.streamRecordings.includes(near.id)) {
          Ms.prompt = near.name+' 채집하기';act=()=>listenAt(Ms.job,near);
        }
      } else if (shopping) {
        if (near) {
          const basket=Ms.job.basket;
          if (near.id==='entry') Ms.prompt=basket.size===SG.market.stalls.length?'발주대에 장바구니 건네기':'남은 주문 확인';
          else Ms.prompt=basket.has(near.id)?near.item+' 수령 확인':near.name+' · '+near.item+' 받기';
          act=()=>marketAction(Ms.job,near);
        }
      }
      else if(!Ms.job && SG.busDuty.canOffer(v)){
        Ms.prompt=Math.abs(v.spd)>.42?'출발 정류장에 버스를 세우세요':'도심 마을버스 운행표';
        act=()=>SG.busDuty.open(endJob);
      }
      else if (!Ms.job && v?.spec.taxi && (I.down('ShiftLeft')||I.down('ShiftRight'))) {
        Ms.prompt=Math.abs(v.spd)>.5?'정차 후 안심콜 접수':'안심콜 접수 · 무과속·무충돌 +'+won(safeBonus);
        act=()=>startTaxi(v,true);
      }
      else if (near?.t === 'depot' && v && Math.abs(v.spd) > .5) { Ms.lockedNear = '집하장에 정차하면 택배를 접수할 수 있어요'; }
      else if (near) { Ms.prompt = PR[near.t] + (near.t === 'home' || near.t === 'race' ? ' — ' + near.name : ''); act = () => interact(near); }
      else if (v && !Ms.job) {
        if (v.spec.taxi) { Ms.prompt='일반 택시 영업 · 정차 후 Shift+E 안심콜'; act=()=>startTaxi(v); }
        else if(v.shuttle){
          Ms.prompt='서울역 출발 정류장 길 안내';
          act=()=>{const stop=SG.busLine.start;Ms.setWaypoint(stop.rx,stop.rz,'서울역 마을버스 정차선',3);};
        }
        else if (v.livery) {
          const depot=nearestDepot();
          Ms.prompt=depot.at+' 집하장 길 안내';
          act=()=>Ms.setWaypoint(depot.rx,depot.rz,depot.name);
        }
      }
      else if (!v) {
        let sv = null, sd = 2.6; for (const o of V.list) { if (!o.sale || o.owned) continue; o.locked = true; const d = hyp(o.x - Pl.x, o.z - Pl.z) - o.spec.rad; if (d < sd) { sd = d; sv = o; } }
        if (sv) { Ms.prompt = sv.name + ' 구입 — ' + won(CAR_PRICE[sv.type] || 500000); act = () => buyCar(sv); }
      }
      const stand=!Ms.job && v?.spec.taxi && !Pl.frozen && SG.nightTaxi.atStand(v);
      if(stand) {
        Ms.prompt+=(Ms.prompt?' · ':'')+'B 심야 승차일지';
        if(I.hit('KeyB')) {
          if(Math.abs(v.spd)>.5)H.tip('승강장에 차를 세운 뒤 B를 누르세요',3);
          else SG.nightTaxi.open(v,stand,taxiQuote,acceptNightTaxi);
        }
      }
      if (act && I.hit('KeyE') && !Pl.frozen && !H.menuOpen) act();
      if (Ms.job && I.hit('KeyX') && !Pl.frozen) quitJob();
    }
    // 까치 배지
    for (const b of Ms.badgeList) {
      if (b.got || Math.abs(b.x - Pl.x) > 5 || Math.abs(b.z - Pl.z) > 5 || Math.abs(b.y - Pl.y) > 4) continue;
      if (hyp(b.x - Pl.x, b.z - Pl.z) < (v ? 3.4 : 1.9)) {
        b.got = true; Ms.badges[b.id] = 1; Ms.nBadge++; sfx('badge'); Ms.pay(3000, '까치 배지 ' + Ms.nBadge + '/' + Ms.badgeList.length);
        if (Ms.nBadge === Ms.badgeList.length) { Ms.pay(500000, '까치 배지 수집 완료!'); H.banner('까치 배지 전부 발견!', '서울 구석구석을 다 돌아봤네요', 5, '#ffd76a'); }
        Ms.save();
      }
    }
    // 길 안내
    const way = Ms.way;
    if (!Ms.job && way && hyp(way.x - Pl.x, way.z - Pl.z) < way.radius) {
      const to = Pl.veh && C.roadAt(way.x, way.z), from = to?.seg.oneWay && C.roadAt(Pl.x, Pl.z, Pl.y);
      const otherDeck = from && from.seg !== to.seg && from.seg.road.bridge && from.dx*to.dx + from.dz*to.dz < -.8;
      if (!otherDeck) { Ms.way = null; H.tip('목적지에 도착했습니다', 3); sfx('cp'); }
    }
    if (!Ms.job && Ms.way) Ms.target = Ms.way;
    updateGps(false);
    // 할 일 안내 (일이 없을 때)
    if (!Ms.job) {
      if (Ms.intro > 0) Ms.intro -= dt;
      const nh = D.homes.find(h => !Ms.homes[h.id]);
      let l2 = '';
      if (!Ms.tut.job) l2 = v && v.spec.taxi ? 'E 키로 택시 영업 시작' : (v ? '' : 'F 차 타기 · ') + 'M 지도에서 일거리 찾기';
      H.obj(nh ? '다음 목표 · ' + nh.name : '서울살이 달인', nh ? won(nh.price) + ' 모으기 (' + Math.min(100, Math.floor(Ms.money / nh.price * 100)) + '%)' + (l2 ? '\n' + l2 : '') : '모든 집을 마련했습니다! 까치 배지 ' + Ms.nBadge + '/' + Ms.badgeList.length);
    }
    if (t - saveT > 25) { saveT = t; Ms.save(); }
    Pl.frozen = !!(H.menuOpen || H.mapOpen || Ms.lock > 0 || (Po && Po.busting));
  };

  // ---------- 그리기 ----------
  Ms.draw = function () {
    if (SG.app.state !== 'play' || SG.postcards.active || SG.banpo.performing || Ms.job?.type==='hotteok') return;
    const cam = G.cam, t = SG.app.t, j = Ms.job, racing = j && j.type === 'race';
    for (const p of Ms.pois) {
      const st = STY[p.t]; if (!st || racing && p.t === 'race') continue;
      const dx = p.x - cam.x, dz = p.z - cam.z, d2 = dx * dx + dz * dz; if (d2 > 44100 || !G.sphereVisible(p.x, p.y + 3, p.z, 7)) continue;
      const own = p.t === 'home' && Ms.homes[p.ref.id], c = own ? WHITE : st.c;
      const distance = Math.sqrt(d2), fade = clamp((distance - 18) / 35, 0, 1);
      if (fade) pillar(p.x,p.y,p.z,st.r * .34,st.h,c,(own ? .09 : .19) * fade);
      ring(p.x,p.y,p.z,st.r * 1.2,c,own ? .32 : .55);
    }
    for (const b of Ms.badgeList) {
      if (b.got) continue; const dx = b.x - cam.x, dz = b.z - cam.z; if (dx * dx + dz * dz > 19600 || !G.sphereVisible(b.x, b.y + 1.2, b.z, 1)) continue;
      G.draw(Ms.mCoin, b.x, b.y + 1.25 + Math.sin(t * 2 + b.x) * 0.12, b.z, t * 2.4, Math.PI / 2, 0, 1, 1, 1, 1, 1, 1, 1); G.glow(b.x, b.y + 1.25, b.z, 1.5, 255, 205, 90, 2);
    }
    if (Ms.way && !j) { const w = Ms.way, y = C.groundY(w.x, w.z); if (hyp(w.x-cam.x,w.z-cam.z)>18) pillar(w.x,y,w.z,.65,26,WHITE,.24); ring(w.x,y,w.z,2.2,WHITE,.60); }
    if (!j) return;
    if (j.type === 'delivery') {
      for (const p of j.parcels) {
        if (p.done) { G.draw(P.mBox, p.x - p.nx * 0.55, p.y, p.z - p.nz * 0.55, 0.3, 0, 0, 0.44, 0.32, 0.34, 1, 1, 1, 1); continue; }
        const big = p === j.near; if (hyp(p.x-cam.x,p.z-cam.z)>15) pillar(p.x,p.y,p.z,big ? .58 : .36,big ? 28 : 15,GOLD,big ? .32 : .22); ring(p.x,p.y,p.z,1.75,GOLD,.73); if (big) arrow(p.x,p.y+3,p.z,.58,GOLD);
      }
    } else if (j.type === 'film') {
      const p=SG.filmErrand.target(j);
      if(G.sphereVisible(p.x,p.y+2,p.z,5)){
        ring(p.x,p.y,p.z,1.2,[1,.66,.4],.75);
        arrow(p.x,p.y+2.65,p.z,.44,[1,.66,.4]);
      }
    } else if (j.type === 'taxi') {
      if ((j.st === 'seek' || j.st === 'board') && j.pax) { const a = j.pax; if (j.st === 'seek') arrow(a.x,a.y+2.4,a.z,.46,ORANGE); ring(j.spot.rx,C.groundY(j.spot.rx,j.spot.rz),j.spot.rz,2.7,ORANGE,.65); if (hyp(a.x-cam.x,a.z-cam.z)>18) pillar(j.spot.x,a.y,j.spot.z,.5,22,ORANGE,.24); }
      else if (j.st === 'ride') { const d = j.dest, y = C.groundY(d.rx,d.rz); ring(d.rx,y,d.rz,d.rr,ORANGE,.62); if (hyp(d.rx-cam.x,d.rz-cam.z)>18) pillar(d.rx,y,d.rz,.7,32,ORANGE,.28); arrow(d.rx,y+4.5,d.rz,.75,ORANGE); }
    } else if (j.type === 'soundwalk') {
      for (const p of SG.stream.spots) {
        if (Ms.stats.streamRecordings.includes(p.id) || !G.sphereVisible(p.x,p.y+1.2,p.z,4))continue;
        ring(p.x,p.y,p.z,1.35,[.51,.84,.88],.68);
        if(p===Ms.target)arrow(p.x,p.y+2.6,p.z,.38,[.51,.84,.88]);
      }
    } else if(j.type==='gateprint'){
      const p=SG.heungin.stops[j.index];
      if(G.sphereVisible(p.x,p.y+1,p.z,4))arrow(p.x,p.y+2.6,p.z,.36,[.83,.64,.45]);
    } else if(j.type==='bus'){
      const s=SG.busLine.stops[j.index];
      if(hyp(s.rx-cam.x,s.rz-cam.z)<210){
        ring(s.rx,s.ry,s.rz,2.05,[.49,.89,.71],.62);
        if(j.phase==='approach' && hyp(s.rx-Pl.x,s.rz-Pl.z)>12)arrow(s.rx,s.ry+3.7,s.rz,.65,[.49,.89,.71]);
      }
    } else if (j.type === 'market') {
      const points=j.basket.size===SG.market.stalls.length?[SG.market.entry]:SG.market.stalls;
      for (const p of points) {
        if (j.basket.has(p.id) || !G.sphereVisible(p.x,p.y+2,p.z,4.5)) continue;
        ring(p.x,p.y,p.z,1.4,MINT,.72);
        if (j.guide===p) arrow(p.x,p.y+2.9,p.z,.4,MINT);
      }
    } else if (j.type === 'race' && !j.done && j.st !== 'grid') {
      const cps = j.rt.cps;
      for (let k = j.cp; k < Math.min(cps.length, j.cp + 2); k++) {
        const c=cps[k],fin=k===cps.length-1,col=fin?WHITE:c.split?MINT:PINK,a=k===j.cp?.75:.28;
        const sideX=-c.dz*c.hw,sideZ=c.dx*c.hw;
        for(const side of [-1,1])pillar(c.x+side*sideX,c.y,c.z+side*sideZ,.3,6,col,a);
        G.draw(Ms.mGateLine,c.x,c.y+.20,c.z,Math.atan2(c.dx,c.dz),0,0,c.hw,1,1,...col,a,1.4);
        if(k===j.cp)arrow(c.x,c.y+8,c.z,1.7,col);
      }
    }
  };
  Ms.dbg = { startDelivery, startTaxi, startRace: k => startRace(RACES[k || 0]), RACES, quitJob, spawnMyCar };
})();
