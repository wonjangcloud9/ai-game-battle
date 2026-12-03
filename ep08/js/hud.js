/* 빨리빨리 서울 — hud: 미니맵·전체 지도, 돈·시계·수배·속도계, 안내 문구, 메뉴, 타이틀·일시정지 화면 */
(function () {
  'use strict';
  const SG = window.SG, G = SG.gfx, C = SG.city, D = SG.data, E = SG.env, clamp = SG.clamp, wrapPi = SG.wrapPi;
  const H = SG.hud = { on: false, menuOpen: false, mapOpen: false, limit: 50, zoomR: 110 };
  const $ = id => document.getElementById(id), el = {};
  // 서울시청 기준 미터. 북쪽이 캔버스의 위쪽이다.
  const map = window.SEOUL_MAP, bounds = map.bbox_m;
  const market = SG.market;
  const island = SG.nodeul;
  const places = [...map.landmarks,
    { n: '남대문시장', p: [market.entry.x, -market.entry.z] },
    { n:'흥인지문',p:[SG.heungin.stops[0].x,-SG.heungin.stops[0].z],zoom:12,radius:2 },
    { n: '노들섬', p: [island.entry.x, -island.entry.z] }
  ];
  const destinations = new Map();
  const MS = 0.25, MX0 = bounds[0], MZ0 = -bounds[3];
  const MW = Math.ceil((bounds[2] - MX0) * MS), MH = Math.ceil((-bounds[1] - MZ0) * MS);
  const mX = x => (x - MX0) * MS, mZ = z => (z - MZ0) * MS;
  const atlas = { zoom: 1, x: MW / 2, z: MH / 2, drag: null };
  const roadNames = [];
  let I = null, base = null, mctx = null, bctx = null, dpr = 1, menu = null, sel = 0, fresh = false, labels = [], frame = 0;
  const won = H.won = v => '₩' + Math.round(v).toLocaleString('ko-KR');
  { const lt = $('loadtip'); if (lt && D.tips) lt.textContent = 'TIP · ' + D.tips[Math.floor(Math.random() * D.tips.length)]; }

  // ---------- 설정 ----------
  const SET = H.set = { q: 0, vol: 1 }, QN = ['자동', '높음', '보통', '낮음'], VN = ['끔', '보통', '크게'];
  const QV = [null, { scale: 1, shadows: 2, bloom: true, msaa: 4 }, { scale: 0.85, shadows: 1, bloom: true, msaa: 2 }, { scale: 0.7, shadows: 0, bloom: false, msaa: 0 }];
  function loadSet() { try { const s = JSON.parse(localStorage.getItem('ppalli-seoul-set') || 'null'); if (s) { SET.q = clamp(s.q | 0, 0, 3); SET.vol = s.vol === undefined ? 1 : clamp(s.vol | 0, 0, 2); } } catch (e) { } }
  function saveSet() { try { localStorage.setItem('ppalli-seoul-set', JSON.stringify(SET)); } catch (e) { } }
  function applySet() {
    SG.app.lockQuality = SET.q !== 0;
    if (SET.q) Object.assign(G.quality, QV[SET.q]);
    el.pQual.textContent = '화질: ' + QN[SET.q]; el.pVol.textContent = '소리: ' + VN[SET.vol];
    if (SG.audio && SG.audio.setVol) SG.audio.setVol([0, 0.7, 1.15][SET.vol]);
  }

  // ---------- 지도 바탕 그림 ----------
  function mapPath(ctx, points, closed) {
    for (let i = 0; i < points.length; i++) {
      const px = mX(points[i][0]), pz = mZ(-points[i][1]);
      if (i === 0) ctx.moveTo(px, pz); else ctx.lineTo(px, pz);
    }
    if (closed) ctx.closePath();
  }
  function drawBase() {
    const cv = document.createElement('canvas'); cv.width = MW; cv.height = MH;
    const ctx = cv.getContext('2d'), grid = map.terrain;
    const hills = document.createElement('canvas'); hills.width = grid.nx; hills.height = grid.ny;
    const hc = hills.getContext('2d'), im = hc.createImageData(grid.nx, grid.ny);
    for (let j = 0; j < grid.ny; j++) for (let i = 0; i < grid.nx; i++) {
      const z = grid.h[j][i], high = clamp((z - 55) / 160, 0, 1);
      const slope = clamp((z - grid.h[j][Math.max(0,i-1)]) * 0.7, -12, 12);
      const k = ((grid.ny - j - 1) * grid.nx + i) * 4;
      im.data[k] = 35 + high * 19 + slope;
      im.data[k+1] = 44 + high * 44 + slope;
      im.data[k+2] = 54 + high * 18 + slope;
      im.data[k+3] = 255;
    }
    hc.putImageData(im, 0, 0); ctx.drawImage(hills, 0, 0, MW, MH);
    ctx.fillStyle = '#465463'; ctx.beginPath();
    for (const b of map.buildings) if (C.isSurfaceBuilding(b)) mapPath(ctx, b.p, true);
    ctx.fill();
    ctx.fillStyle = '#404e5c'; ctx.beginPath();
    for (const footprint of SG.world.supplementalFootprints) mapPath(ctx, footprint, true);
    ctx.fill();
    for (const name of new Set(map.water.map(w => w.n))) {
      ctx.beginPath();
      for (const w of map.water) if (w.n === name) mapPath(ctx, w.p, true);
      ctx.fillStyle = name === '한강' ? '#246a94' : '#3996ab';
      ctx.fill('evenodd');
    }
    ctx.lineJoin = ctx.lineCap = 'round';
    const colors = { tertiary: '#798996', secondary: '#9babb4', primary: '#d1d6d4', trunk: '#e5c58e' };
    for (const bridge of [false, true]) for (const type of Object.keys(colors)) {
      const roads = map.roads.filter(r => !!r.bridge === bridge && r.t === type);
      for (const width of new Set(roads.map(r => r.w))) {
        ctx.beginPath();
        for (const r of roads) if (r.w === width) mapPath(ctx, r.p, false);
        ctx.strokeStyle = bridge ? '#f3d294' : colors[type];
        ctx.lineWidth = Math.max(1.15, width * MS);
        ctx.stroke();
      }
    }
    for (const [paths, color] of [[market.paths, '#a7997f'], [island.paths, '#c8b995'], [SG.stream.paths, '#a6d7c9'], [SG.namsan.paths,'#d0c593'], [[SG.banpo.path],'#a0d2c2']]) {
      ctx.beginPath();
      for (const path of paths) {
        path.forEach(([x, z], i) => {
          if (i) ctx.lineTo(mX(x), mZ(z)); else ctx.moveTo(mX(x), mZ(z));
        });
      }
      ctx.lineWidth = 1; ctx.strokeStyle = color; ctx.stroke();
    }
    return cv;
  }
  function mkLabels() {
    labels = places.map(l => ({
      t: l.n.replace('동대문디자인플라자', 'DDP').replace('숭례문(남대문)', '숭례문'),
      x: l.p[0], z: -l.p[1], s: l.n.endsWith('대교') ? 1 : 2
    }));
    for (const p of [island.stage, island.lookout, island.eastGrove])
      labels.push({t:p.name, x:p.x, z:p.z, s:0, minZoom:6});
    for (const p of [SG.stream.bridge, SG.stream.spots[2]])
      labels.push({t:p.name, x:p.x, z:p.z, s:0, minZoom:9});
    for (const p of [SG.namsan.beacon,SG.namsan.view])
      labels.push({t:p.name,x:p.x,z:p.z,s:0,minZoom:6});
    labels.push({ t: '한   강', x: 1120, z: 5570, s: 3 });
    const select = $('mapplace');
    const addOption = (group, place) => {
      destinations.set(place.n, place);
      const opt = document.createElement('option');
      opt.value = opt.textContent = place.n;
      group.appendChild(opt);
    };
    const races = document.createElement('optgroup'); races.label = '경주 출발지';
    for (const r of SG.missions.pois.filter(p => p.t === 'race')) addOption(races, {n:r.name, p:[r.x, -r.z]});
    select.appendChild(races);
    const sites = document.createElement('optgroup'); sites.label = '서울 명소';
    const cathedral=SG.world.cathedralEntry;
    if(cathedral){
      labels.push({t:cathedral.name,x:cathedral.x,z:cathedral.z,s:0,minZoom:6});
      addOption(sites,{n:cathedral.name,p:[cathedral.x,-cathedral.z],radius:2.2,zoom:10});
    }
    for (const place of places) {
      const p=SG.namsan.site(place.n);
      addOption(sites,p?{n:p.name,p:[p.x,-p.z],radius:2.2,zoom:10}:place);
    }
    select.appendChild(sites);
    const food=document.createElement('optgroup'), stall=SG.hotteokStall.site;food.label='남대문시장 골목';
    addOption(food,{n:stall.name,p:[stall.x,-stall.z],radius:2.2,zoom:12});select.appendChild(food);
    const river=document.createElement('optgroup');river.label='한강 강변';
    for(const p of [SG.banpo.access,SG.banpo.site])addOption(river,{n:p.name,p:[p.x,-p.z],radius:2.2,zoom:9});
    select.appendChild(river);
    const summit=document.createElement('optgroup'); summit.label='남산 정상길';
    for(const p of [SG.namsan.lower,SG.namsan.upper,SG.namsan.beacon,SG.namsan.view])
      addOption(summit,{n:p.name,p:[p.x,-p.z],radius:2.2,zoom:10});
    select.appendChild(summit);
    const gates = document.createElement('optgroup');
    gates.label = '지하철 출입구';
    for (const station of C.pois.stations)
      addOption(gates, {n:station.name+' 출입구', p:[station.x,-station.z], radius:2.2});
    select.appendChild(gates);
    const streamWalk = document.createElement('optgroup');
    streamWalk.label = '청계천 산책길';
    for (const site of [SG.stream.entry, SG.stream.bridge, ...SG.stream.spots])
      addOption(streamWalk, {n:site.name, p:[site.x,-site.z], radius:2.2, zoom:14});
    select.appendChild(streamWalk);
    const stands = document.createElement('optgroup'); stands.label = '전기택시 승강장';
    for (const car of C.pois.parking) {
      if (car.taxiStand) addOption(stands, {n:car.taxiStand + ' 전기택시 승강장', p:[car.x, -car.z]});
    }
    select.appendChild(stands);
    const night=document.createElement('optgroup');night.label='심야 예약 택시';
    for(const s of C.pois.taxiStands.filter(p=>['강남역','신사역'].includes(p.at)))
      addOption(night,{n:s.at+' 심야 택시 승강장',p:[s.rx,-s.rz],radius:8,zoom:12});
    select.appendChild(night);
    for (const road of map.roads) {
      if (!road.n) continue;
      let length = 0, anchor;
      for (let i = 1; i < road.p.length; i++) {
        const a = road.p[i-1], b = road.p[i], d = Math.hypot(b[0]-a[0], b[1]-a[1]);
        if (d > length) { length = d; anchor = [(a[0]+b[0])/2, -(a[1]+b[1])/2]; }
      }
      if (length > 40) roadNames.push({name:road.n, x:anchor[0], z:anchor[1], priority:road.w * Math.min(400,length)});
    }
    roadNames.sort((a,b) => b.priority-a.priority);
  }
  function mapLayout() {
    const top = $('maphead').offsetTop + $('maphead').offsetHeight + 8, bottom = $('maphelp').offsetTop - 8;
    const roomW = Math.max(1, window.innerWidth * .94), roomH = Math.max(1, bottom - top);
    const scale = Math.min(roomW / MW, roomH / MH) * atlas.zoom;
    const w = Math.max(1, Math.floor(Math.min(roomW, MW * scale))), h = Math.max(1, Math.floor(Math.min(roomH, MH * scale)));
    return {w, h, scale, sw:w/scale, sh:h/scale, top, bottom};
  }
  function boundMap() {
    const view = mapLayout(), hw = view.sw / 2, hh = view.sh / 2;
    atlas.x = clamp(atlas.x, hw, MW - hw);
    atlas.z = clamp(atlas.z, hh, MH - hh);
  }
  function atlasPoint(e) {
    const rect = el.mapc.getBoundingClientRect();
    const u = (e.clientX - rect.left) / rect.width - 0.5, v = (e.clientY - rect.top) / rect.height - 0.5;
    const view = mapLayout();
    return [atlas.x + u * view.sw, atlas.z + v * view.sh];
  }
  function zoomMap(factor, point) {
    const next = clamp(atlas.zoom * factor, 1, 14);
    if (point) {
      const k = atlas.zoom / next;
      atlas.x = point[0] + (atlas.x - point[0]) * k;
      atlas.z = point[1] + (atlas.z - point[1]) * k;
    }
    atlas.zoom = next; boundMap(); drawBig(SG.player);
  }

  // ---------- 초기화 ----------
  H.init = function () {
    I = SG.input;
    for (const id of ['hud', 'money', 'ctime', 'cphase', 'cday', 'wanted', 'wlabel', 'obj', 'objt', 'objl', 'objtimer', 'racepos', 'mini', 'dist', 'road', 'speedo', 'lim', 'kmh', 'vname', 'sub', 'prompt', 'tipbox', 'toasts', 'banner', 'bt', 'bs', 'big', 'bubbles', 'bigmap', 'mapc', 'menu', 'menut', 'menud', 'menul', 'pause', 'title', 'tStart', 'tCont', 'pResume', 'pQual', 'pVol', 'pReset']) el[id] = $(id);
    for (let k = 0; k < 5; k++) el.wanted.appendChild(document.createElement('i'));
    el.mapguide = $('maphelp').querySelector('.mapactions span');
    el.regen = $('regen');
    // 지도 범례 (지도 바깥 위쪽: 아이콘을 가리지 않게)
    const lg = $('maplegend');
    if (lg) lg.innerHTML = [['depot', '택배 집하장'], ['taxi', '택시 승강장'], ['race', '한강 다리 경주'], ['bus','도심 마을버스'], ['gateprint','흥인지문 탁본대'], ['market', '시장 발주대'], ['hotteok','호떡 철판'], ['soundwalk', '소리수첩 안내대'], ['postcard','전망 엽서'], ['fountain','반포 물빛 합주'], ['station', '지하철역'], ['store', '편의점'], ['home', '내 집 마련'], ['cable', '케이블카'], ['dealer', '중고차'], ['mycar', '내 차']].filter(([type]) => type === 'mycar' || SG.missions.pois.some(p => p.t === type)).map(g => '<span><i style="background:' + BL[g[0]][0] + '">' + BL[g[0]][1] + '</i>' + g[1] + '</span>').join('');
    dpr = Math.min(2, window.devicePixelRatio || 1);
    base = drawBase(); mkLabels();
    el.mini.width = el.mini.height = Math.round(196 * dpr); mctx = el.mini.getContext('2d'); bctx = el.mapc.getContext('2d');
    loadSet(); applySet();
    const click = () => { if (SG.audio && SG.audio.sfx) SG.audio.sfx('ui'); };
    el.tStart.onclick = () => SG.app.start(false); el.tCont.onclick = () => SG.app.start(true);
    el.pResume.onclick = () => { click(); SG.app.setPause(false); };
    el.pQual.onclick = () => { click(); SET.q = (SET.q + 1) % 4; if (!SET.q) Object.assign(G.quality, SG.app.autoPreset()); applySet(); saveSet(); };
    el.pVol.onclick = () => { SET.vol = (SET.vol + 1) % 3; applySet(); saveSet(); click(); };
    $('minibtn').onclick = () => { if (!SG.app.paused && !H.modal()) H.toggleMap(true); };
    $('mapGatePrint').onclick=()=>{if(SG.missions.stats.gateprint.completed)SG.gatePrint.view(()=>$('mapGatePrint').focus({preventScroll:true}));};
    $('mapclose').onclick = () => H.toggleMap(false);
    for (const button of $('jobnav').querySelectorAll('button')) {
      button.onclick = () => {
        const site = jobSite(button.dataset.job);
        if (!site || SG.missions.job) return;
        SG.missions.setWaypoint(site.x, site.z, site.name, (site.t==='soundwalk'||site.t==='fountain'||site.t==='hotteok'||site.t==='bus'||site.t==='gateprint') ? 2.2 : undefined);
        click(); H.toggleMap(false);
        H.tip(site.name + '까지 길을 안내합니다', 3);
      };
    }
    let arm = -Infinity;
    el.pReset.onclick = () => {
      if (performance.now() - arm < 4000) { if (SG.missions && SG.missions.reset) SG.missions.reset(); location.reload(); return; }
      arm = performance.now(); el.pReset.textContent = '정말 지울까요? 한 번 더 누르면 지워집니다'; setTimeout(() => { el.pReset.textContent = '저장 지우고 처음부터'; }, 4000);
    };
    $('mapplus').onclick = () => zoomMap(1.6);
    $('mapminus').onclick = () => zoomMap(1 / 1.6);
    $('mapplace').onchange = e => {
      const l = destinations.get(e.target.value);
      if (!l) return;
      atlas.zoom = l.zoom ?? (l.n === '노들섬' ? 8 : 3.2); atlas.x = mX(l.p[0]); atlas.z = mZ(-l.p[1]); boundMap();
      SG.missions.setWaypoint(l.p[0], -l.p[1], l.n, l.radius);
      drawBig(SG.player);
    };
    el.mapc.addEventListener('wheel', e => {
      e.preventDefault();
      zoomMap(Math.exp(-clamp(e.deltaY,-150,150) * .004), atlasPoint(e));
    }, { passive: false });
    el.mapc.addEventListener('pointerdown', e => {
      if (e.button === 2) { SG.missions.setWaypoint(null); $('mapplace').value = ''; return; }
      if (e.button !== 0) return;
      atlas.drag = { px:e.clientX, py:e.clientY, x:atlas.x, z:atlas.z, moved:false };
      el.mapc.setPointerCapture(e.pointerId);
    });
    el.mapc.addEventListener('pointermove', e => {
      const d = atlas.drag; if (!d) return;
      const dx = e.clientX - d.px, dy = e.clientY - d.py;
      if (!d.moved && Math.hypot(dx, dy) < 4) return;
      d.moved = true;
      const scale = 1 / mapLayout().scale;
      atlas.x = d.x - dx * scale; atlas.z = d.z - dy * scale; boundMap(); drawBig(SG.player);
    });
    el.mapc.addEventListener('pointercancel', () => { atlas.drag = null; });
    el.mapc.addEventListener('pointerup', e => {
      const d = atlas.drag; atlas.drag = null;
      if (!d || d.moved || e.button !== 0) return;
      const [mx,mz] = atlasPoint(e), wx = mx / MS + MX0, wz = mz / MS + MZ0, Ms = SG.missions;
      let closest = null, distance = 9 / (mapLayout().scale * MS);
      for (const p of Ms.pois) {
        if (p.hide) continue;
        const dist = Math.hypot(p.x - wx, p.z - wz);
        if (dist < distance) { closest = p; distance = dist; }
      }
      if (closest?.t === 'station') Ms.setWaypoint(closest.x, closest.z, closest.name+' 출입구', 2.2);
      else if (closest) Ms.setWaypoint(closest.x, closest.z, closest.name, (closest.t==='soundwalk'||closest.t==='fountain'||closest.t==='hotteok'||closest.t==='bus'||closest.t==='gateprint') ? 2.2 : undefined);
      else Ms.setWaypoint(wx,wz);
      $('mapplace').value = ''; click();
    });
    el.mapc.addEventListener('contextmenu', e => e.preventDefault());
    el.bigmap.addEventListener('mousedown', e => { if (e.target === el.bigmap) H.toggleMap(false); });
  };
  H.titleReady = function () {
    const has = SG.missions && SG.missions.hasSave && SG.missions.hasSave();
    el.tCont.classList.toggle('hide', !has);
    if (has) { el.tCont.classList.add('pri'); el.tStart.classList.remove('pri'); el.tStart.textContent = '새로 시작 (저장 덮어쓰기)'; }
  };
  H.show = function (on) { H.on = on; el.hud.classList.toggle('hide', !on); };
  H.modal = () => H.menuOpen || H.mapOpen || !!SG.postcards.active || SG.gatePrint.active;

  function jobSite(type) {
    const pl = SG.player, ms = SG.missions;
    if(type==='gateprint')return ms.pois.find(p=>p.ref===SG.gateWalk.destination());
    if(type==='film')return SG.myeong.access;
    let sites = ms.pois.filter(p => p.t === type);
    if (type === 'race') {
      const affordable = sites.filter(p => p.ref.fee <= ms.money);
      if (affordable.length) sites = affordable;
    } else if (type === 'taxi') {
      const taxis = SG.veh.list.filter(v => v.spec.taxi && v.ctrl === 'parked' && !v.locked && !v.sunk && (!v.sale || v.owned));
      sites = sites.concat(taxis);
    }
    const dist = p => Math.hypot(p.x - pl.x, p.z - pl.z);
    return sites.reduce((best, p) => !best || dist(p) < dist(best) ? p : best, null);
  }

  // ---------- 알림 ----------
  H.toast = function (text, cls) {
    const d = document.createElement('div'); d.className = 'toast' + (cls ? ' ' + cls : ''); d.textContent = text; el.toasts.appendChild(d);
    while (el.toasts.children.length > 5) el.toasts.removeChild(el.toasts.firstChild);
    setTimeout(() => d.classList.add('out'), 3400); setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 3900);
  };
  let tipT = 0, subT = 0, banT = 0, bigT = 0;
  H.tip = function (text, dur) { el.tipbox.textContent = text; tipT = dur || 3; };
  H.sub = function (who, text, dur) { el.sub.innerHTML = ''; if (who) { const b = document.createElement('b'); b.textContent = who; el.sub.appendChild(b); } el.sub.appendChild(document.createTextNode(text)); el.sub.classList.remove('hide'); subT = dur || 3.5; };
  H.banner = function (title, sub, dur, color) {
    el.bt.textContent = title; el.bs.textContent = sub || ''; el.bt.style.color = color || '#ffe27a';
    el.banner.classList.remove('hide', 'pop'); void el.banner.offsetWidth; el.banner.classList.add('pop'); banT = dur || 3.2;
  };
  H.big = function (text, dur) { el.big.textContent = text; el.big.classList.remove('hide'); bigT = dur || 0.9; };
  const bubs = [];
  H.bubble = function (x, y, z, text, dur) {
    let b = null; for (const q of bubs) if (q.t <= 0) { b = q; break; }
    if (!b) { if (bubs.length >= 10) return; b = { el: document.createElement('div'), t: 0 }; b.el.className = 'bub'; el.bubbles.appendChild(b.el); bubs.push(b); }
    b.x = x; b.y = y; b.z = z; b.t = dur || 1.6; b.el.textContent = text; b.el.style.display = 'none';
  };
  H.vehName = function (v) { vnameT = 4; };
  let vnameT = 0;
  // 목표 패널: title 없으면 숨김. timer = 남은 초(없으면 생략)
  const oc = { t: null, l: null, tm: null, low: null };
  H.obj = function (title, lines, timer, low) {
    if (!title) { if (oc.t !== null) { oc.t = null; oc.l = null; oc.tm = null; el.obj.classList.add('hide'); } return; }
    if (oc.t === null) el.obj.classList.remove('hide');
    if (oc.t !== title) { oc.t = title; el.objt.textContent = title; }
    if (oc.l !== lines) { oc.l = lines; el.objl.textContent = lines || ''; }
    const ts = timer === undefined || timer === null ? '' : fmtTime(timer);
    if (oc.tm !== ts) { oc.tm = ts; el.objtimer.textContent = ts; }
    if (oc.low !== !!low) { oc.low = !!low; el.objtimer.classList.toggle('low', !!low); }
  };
  const fmtTime = H.fmtTime = s => { s = Math.max(0, s); const m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + (r < 10 ? '0' : '') + r; };
  let rp = null;
  H.racePos = function (pos, total, sub) {
    const s = pos ? pos + '|' + total + '|' + (sub || '') : null; if (s === rp) return; rp = s;
    if (!pos) { el.racepos.classList.add('hide'); return; }
    el.racepos.classList.remove('hide'); el.racepos.innerHTML = pos + '<small>/ ' + total + '위</small><div></div>'; el.racepos.lastChild.textContent = sub || '';
  };

  // ---------- 메뉴 ----------
  let playingTrack = null, playbackEnds = 0;
  const playbackClock = () => SG.audio.ctx?.currentTime ?? performance.now() / 1000;
  function stopAlbum() {
    if (playingTrack) SG.audio.stopStream?.();
    playingTrack = null;
  }
  // o = { title, desc, items: [{ label, sub, right, off, fn }], onClose }.  fn이 true를 돌려주면 메뉴를 닫지 않는다
  H.menu = function (o) {
    stopAlbum();
    menu = o; H.menuOpen = true; fresh = true; sel = 0; for (let k = 0; k < o.items.length; k++) if (!o.items[k].off) { sel = k; break; }
    el.menu.classList.toggle('stream-book', o.theme === 'stream');
    el.menu.classList.toggle('night-taxi',o.theme==='night-taxi');
    el.menu.classList.toggle('water-menu',o.theme==='fountain');
    el.menu.classList.toggle('hotteok-menu',o.theme==='hotteok');
    el.menu.classList.toggle('gate-menu',o.theme==='gateprint');
    el.menu.classList.toggle('bus-menu',o.theme==='bus');
    el.menu.classList.toggle('film-sheet',o.theme==='film');
    el.menu.classList.toggle('metro-menu',o.theme==='metro');
    const routeList=$('metroRoute');routeList.replaceChildren();
    for(const leg of o.route?.legs||[]){
      const li=document.createElement('li'), heading=document.createElement('b'),detail=document.createElement('small');
      li.style.setProperty('--line',leg.color);heading.textContent=leg.line+' · '+leg.direction;
      detail.textContent=leg.stops.join(' → ');li.append(heading,detail);routeList.append(li);
    }
    el.menu.querySelector('.hint').textContent=o.theme==='film'?'← → 컷 선택 · Enter 인화 · Esc 봉투 닫기':'↑↓ 선택 · Enter 결정 · Esc 닫기';
    renderMenu(); el.menu.classList.add('show');
    SG.audio.pause(o.theme !== 'stream' || SG.app.paused || H.mapOpen);
    if (document.exitPointerLock && I && I.locked) document.exitPointerLock();
  };
  H.closeMenu = function () {
    if (!menu) return;
    stopAlbum();
    const m = menu; menu = null; H.menuOpen = false;
    el.menu.classList.remove('show'); $('c').focus({ preventScroll: true });
    SG.audio.pause(SG.app.paused || H.mapOpen);
    if (m.onClose) m.onClose();
  };
  function renderMenu() {
    el.menut.textContent = menu.title || ''; el.menud.textContent = menu.desc || ''; el.menul.innerHTML = '';
    menu.items.forEach((it, k) => {
      const d = document.createElement('div'); d.className = 'mi' + (k === sel ? ' sel' : '') + (it.off ? ' off' : '');
      if (menu.theme === 'stream' || menu.theme === 'night-taxi' || menu.theme === 'fountain' || menu.theme==='film' || menu.theme==='metro' || menu.theme==='hotteok' || menu.theme==='bus' || menu.theme==='gateprint') {
        d.setAttribute('role','button');
        d.setAttribute('aria-disabled',String(!!it.off));
        if (it.track) { d.dataset.track = it.track; d.classList.toggle('listening', playingTrack === it.track); }
      }
      const a = document.createElement('span'); a.textContent = it.label; if (it.sub) { const s = document.createElement('small'); s.textContent = it.sub; a.appendChild(s); }
      if(it.ink){d.dataset.line='';d.style.setProperty('--line',it.ink);}
      const b = document.createElement('span'); b.textContent = d.classList.contains('listening') ? '재생 중' : it.right || ''; d.appendChild(a); d.appendChild(b);
      if(menu.theme==='film'){
        d.dataset.frame=it.frame;
        d.setAttribute('aria-label',it.label+' · '+it.alt);
        const photo=document.createElement('i');photo.className='proof-frame';photo.style.backgroundPosition=(it.frame*50)+'% center';
        d.prepend(photo);
      }
      d.onmouseenter = () => { if (sel !== k) { sel = k; markSel(); } }; d.onclick = () => choose(k);
      el.menul.appendChild(d);
    });
  }
  function markSel() { const ch = el.menul.children; for (let k = 0; k < ch.length; k++) ch[k].classList.toggle('sel', k === sel); if (ch[sel] && ch[sel].scrollIntoView) ch[sel].scrollIntoView({ block: 'nearest' }); }
  function choose(k) {
    const it = menu && menu.items[k]; if (!it) return;
    if (it.off) { if (SG.audio && SG.audio.sfx) SG.audio.sfx('deny'); return; }
    if (menu.theme === 'stream' && it.track) {
      it.fn();
      playingTrack = it.track;
      playbackEnds = playbackClock() + 2.43;
      sel = k; renderMenu(); return;
    }
    if (SG.audio && SG.audio.sfx) SG.audio.sfx('ui');
    const m = menu, keep = it.fn ? it.fn() : false;
    if (!keep && menu === m) H.closeMenu(); else if (menu === m) renderMenu();
  }
  H.toggleMap = function (on) {
    H.mapOpen = on === undefined ? !H.mapOpen : on; el.bigmap.classList.toggle('show', H.mapOpen);
    SG.audio.pause(SG.app.paused || H.modal());
    if (H.mapOpen) {
      $('mapGatePrint').hidden=!SG.missions.stats.gateprint.completed;
      for (const button of $('jobnav').querySelectorAll('button')) button.disabled = !!SG.missions.job;
      drawBig(SG.player);
      if (document.exitPointerLock && I.locked) document.exitPointerLock();
    } else $('c').focus({ preventScroll: true });
  };

  // ---------- 지도 아이콘 ----------
  const BL = { gateprint:['#cea377','탁'], bus:['#77cba6','버'], fountain:['#82e4d8','물'], postcard:['#ffca91','엽'], depot: ['#ffd21f', '배'], taxi: ['#ff8a1f', '택'], race: ['#ff5a9e', '경'], market: ['#8cddaa', '장'], hotteok:['#e6aa66','호'], soundwalk:['#74ddcb','♪'], station: ['#f4f6fb', '역'], store: ['#8f7bff', '편'], home: ['#3fe0b5', '집'], cable: ['#ff6a5a', '케'], dealer: ['#e9a13a', '차'], mycar: ['#3fe0b5', '내'] };
  function icon(x, px, py, b, big) {
    const t = b.t;
    if (t === 'dest' || t === 'parcel') {
      const r = t === 'dest' ? 7 : 5.5; x.fillStyle = b.c || '#ffe04a'; x.strokeStyle = '#151821'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(px, py - r); x.lineTo(px + r, py); x.lineTo(px, py + r); x.lineTo(px - r, py); x.closePath(); x.fill(); x.stroke();
    } else if (t === 'pax' || t === 'cp' || t === 'way' || t === 'badge') {
      const r = t === 'badge' ? 3 : 6; x.strokeStyle = '#151821'; x.lineWidth = 2; x.fillStyle = b.c || (t === 'pax' ? '#ff8a1f' : t === 'cp' ? '#ff5a9e' : t === 'badge' ? '#ffd76a' : '#ffffff');
      x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); x.stroke();
      if (t === 'way') { x.fillStyle = '#151821'; x.beginPath(); x.arc(px, py, 2.2, 0, 7); x.fill(); }
    } else if (t === 'police') {
      x.fillStyle = (Math.floor(performance.now() / 180) + (b.id | 0)) & 1 ? '#ff3b4e' : '#3b7bff'; x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.beginPath(); x.arc(px, py, 5, 0, 7); x.fill(); x.stroke();
    } else {
      const d = BL[t]; if (!d) return; const s = big ? 8.5 : 7.5;
      x.fillStyle = b.c || d[0]; x.strokeStyle = '#151821'; x.lineWidth = 1.5; x.beginPath(); x.roundRect(px - s, py - s, s * 2, s * 2, 4); x.fill(); x.stroke();
      x.fillStyle = '#151821'; x.font = '900 ' + (big ? 11 : 10) + 'px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(d[1], px, py + 0.5);
    }
  }
  const _pt = [0, 0];
  function drawMini(Pl) {
    const x = mctx, S = 196, c = S / 2, Ms = SG.missions, Po = SG.police, cam = G.cam, free = SG.app.free;
    const px = free ? cam.x : Pl.x, pz = free ? cam.z : Pl.z, yawC = free ? Math.atan2(cam.tx - cam.x, cam.tz - cam.z) : Pl.camYaw;
    const R = H.zoomR = SG.damp(H.zoomR, Pl.veh ? 150 + Math.min(130, Math.abs(Pl.veh.spd) * 4) : 105, 2.5, 0.033);
    const k = (c / R) / MS, th = yawC - Math.PI, cs = Math.cos(th), sn = Math.sin(th), pmx = mX(px), pmz = mZ(pz);
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, S, S);
    x.save(); x.beginPath(); x.arc(c, c, c, 0, 7); x.clip();
    x.fillStyle = '#1a2130'; x.fillRect(0, 0, S, S);
    x.translate(c, c); x.rotate(th); x.scale(k, k);
    const h = c / k * 1.02 + 2, sx0 = clamp(pmx - h, 0, MW), sx1 = clamp(pmx + h, 0, MW), sy0 = clamp(pmz - h, 0, MH), sy1 = clamp(pmz + h, 0, MH);
    if (sx1 > sx0 + 1 && sy1 > sy0 + 1) x.drawImage(base, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 - pmx, sy0 - pmz, sx1 - sx0, sy1 - sy0);
    const gp = Ms && Ms.gps;
    if (gp && gp.length > 1) {
      x.strokeStyle = Ms.gpsCol || '#ffe04a'; x.lineWidth = 4.4 / k; x.lineJoin = x.lineCap = 'round'; x.beginPath();
      for (let i = 0; i < gp.length; i++) { const qx = mX(gp[i][0]) - pmx, qz = mZ(gp[i][1]) - pmz; if (i) x.lineTo(qx, qz); else x.moveTo(qx, qz); }
      x.stroke();
    }
    x.restore();
    const put = (bx, bz, edge) => {
      const dx = (bx - px) * MS * k, dz = (bz - pz) * MS * k; let sx = dx * cs - dz * sn, sy = dx * sn + dz * cs; const l = Math.hypot(sx, sy), lim = c - 9;
      if (l > lim) { if (!edge) return null; sx *= lim / l; sy *= lim / l; }
      _pt[0] = c + sx; _pt[1] = c + sy; return _pt;
    };
    if (Ms) {
      const ps = Ms.pois; if (ps) for (let i = 0; i < ps.length; i++) { const b = ps[i]; if (b.hide || Math.abs(b.x - px) > R || Math.abs(b.z - pz) > R) continue; const p = put(b.x, b.z, false); if (p) icon(x, p[0], p[1], b, false); }
      const bl = Ms.blips; if (bl) for (let i = 0; i < bl.length; i++) { const b = bl[i], p = put(b.x, b.z, b.edge !== false); if (p) icon(x, p[0], p[1], b, false); }
      if (Ms.way) {
        const next=Ms.gpsGuide?.icon?Ms.gpsGuide:Ms.way,p=put(next.x,next.z,true);
        if(p)icon(x,p[0],p[1],{t:next.icon||'way'},false);
      }
    }
    if (Po && Po.level > 0 && Po.cars) for (const v of Po.cars) { const p = put(v.x, v.z, false); if (p) icon(x, p[0], p[1], { t: 'police', id: v.id }, false); }
    // 북쪽 표시
    x.fillStyle = '#ff5a6e'; x.font = '900 11px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('N', c + sn * (c - 9), c - cs * (c - 9));
    // 나
    const yawP = free ? yawC : (Pl.veh ? Pl.veh.yaw : Pl.yaw);
    x.save(); x.translate(c, c); x.rotate(-wrapPi(yawP - yawC)); x.fillStyle = '#ffffff'; x.strokeStyle = '#151821'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -8.5); x.lineTo(6, 6.5); x.lineTo(0, 3.4); x.lineTo(-6, 6.5); x.closePath(); x.fill(); x.stroke(); x.restore();
  }
  function drawBig(Pl) {
    const {w,h,scale:s,sw,sh,top,bottom} = mapLayout();
    const cv = el.mapc, Ms = SG.missions, Po = SG.police;
    cv.style.transform = 'translateY(' + Math.round((top + bottom - window.innerHeight) / 2) + 'px)';
    if (cv._w !== w || cv._h !== h) { cv._w = w; cv._h = h; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
    atlas.x = clamp(atlas.x,sw/2,MW-sw/2); atlas.z = clamp(atlas.z,sh/2,MH-sh/2);
    const x = bctx, mapLeft = atlas.x - sw/2, mapTop = atlas.z - sh/2;
    const PX = wx => (mX(wx) - mapLeft) * s, PZ = wz => (mZ(wz) - mapTop) * s;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.drawImage(base, mapLeft, mapTop, sw, sh, 0, 0, w, h);
    const gp = Ms && Ms.gps;
    if (gp && gp.length > 1) { x.strokeStyle = Ms.gpsCol || '#ffe04a'; x.lineWidth = 3.5; x.lineJoin = x.lineCap = 'round'; x.beginPath(); for (let i = 0; i < gp.length; i++) { if (i) x.lineTo(PX(gp[i][0]), PZ(gp[i][1])); else x.moveTo(PX(gp[i][0]), PZ(gp[i][1])); } x.stroke(); }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    if (atlas.zoom >= 3) {
      x.font = '600 11px sans-serif'; x.lineWidth = 3; x.strokeStyle = '#2b3644'; x.fillStyle = '#e8edf0';
      const drawn = new Set(), used = [];
      for (const road of roadNames) {
        const px = PX(road.x), py = PZ(road.z);
        if (px < 35 || py < 12 || px > w-35 || py > h-12 || drawn.has(road.name)) continue;
        if (used.some(p => Math.abs(p[0]-px)<90 && Math.abs(p[1]-py)<32)) continue;
        if (labels.some(l => Math.abs(PX(l.x)-px)<65 && Math.abs(PZ(l.z)-10-py)<19)) continue;
        drawn.add(road.name); used.push([px,py]); x.strokeText(road.name,px,py); x.fillText(road.name,px,py);
      }
    }
    const drawLabels = top => {
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      for (const l of labels) {
        if ((l.s === 2) !== top || (l.minZoom && atlas.zoom < l.minZoom)) continue;
        x.font = (l.s === 3 ? 'italic 700 15px' : l.s === 2 ? '900 12.5px' : l.s === 1 ? '700 10.5px' : '800 12.5px') + ' sans-serif';
        x.lineWidth = 3.4; x.strokeStyle = 'rgba(12,16,28,0.9)'; x.fillStyle = l.s === 3 ? '#9fd0ff' : l.s === 2 ? '#ffe27a' : l.s === 1 ? '#d7dbea' : 'rgba(255,255,255,0.82)';
        const ly = clamp(PZ(l.z) - 12, 9, h - 9);
        const px = PX(l.x), pz = PZ(l.z);
        if (px < 0 || px > w || pz < 0 || pz > h) continue;
        if (atlas.zoom < 1.5 && ['청계광장','경복궁 근정전','서울시청','남대문시장','노들섬'].includes(l.t)) continue;
        const margin = x.measureText(l.t).width / 2 + 2, lx = clamp(px, margin, w - margin);
        x.strokeText(l.t, lx, ly); x.fillText(l.t, lx, ly);
      }
    };
    drawLabels(false);
    if (Ms) {
      if (Ms.pois) for (const b of Ms.pois) { if (b.hide || (atlas.zoom < 1.6 && ['store','station','home'].includes(b.t))) continue; icon(x, PX(b.x), PZ(b.z), b, true); }
      if (Ms.blips) for (const b of Ms.blips) icon(x, PX(b.x), PZ(b.z), b, true);
      if (Ms.way) icon(x, PX(Ms.way.x), PZ(Ms.way.z), { t: 'way' }, true);
    }
    if (Po && Po.level > 0 && Po.cars) for (const v of Po.cars) icon(x, PX(v.x), PZ(v.z), { t: 'police', id: v.id }, true);
    drawLabels(true);   // 명소 이름은 아이콘 위에
    const yawP = Pl.veh ? Pl.veh.yaw : Pl.yaw;
    x.save(); x.translate(PX(Pl.x), PZ(Pl.z)); x.rotate(Math.PI - yawP); x.fillStyle = '#ffffff'; x.strokeStyle = '#151821'; x.lineWidth = 2.2; x.beginPath(); x.moveTo(0, -11); x.lineTo(8, 8); x.lineTo(0, 4.2); x.lineTo(-8, 8); x.closePath(); x.fill(); x.stroke(); x.restore();
  }

  // ---------- 매 프레임 ----------
  const last = {};
  const setT = (k, v) => { if (last[k] !== v) { last[k] = v; el[k].textContent = v; } };
  const setC = (k, cls, on) => { const kk = k + '.' + cls; if (last[kk] !== on) { last[kk] = on; el[k].classList.toggle(cls, on); } };
  let shown = -1, target = 0, flashT = 0;
  H.update = function (dt) {
    frame++;
    const A = SG.app, Pl = SG.player, Ms = SG.missions, Po = SG.police, env = G.env;
    if (env.flash > 0) env.flash = Math.max(0, env.flash - dt * 2.8);
    if (A.state !== 'play' || !Pl) return;
    if(!A.paused && SG.gatePrint.active)return;
    if (!A.paused && SG.postcards.albumOpen) { SG.postcards.albumInput(); return; }
    if (!A.paused && SG.postcards.active) return;
    // 메뉴·지도 입력
    if (!A.paused && menu) {
      if (menu.theme === 'stream' && !H.mapOpen && SG.audio.paused) SG.audio.pause(false);
      if (playingTrack && playbackClock() >= playbackEnds) { playingTrack = null; renderMenu(); }
      if (!fresh) {
        const n = menu.items.length;
        if (I.hit('ArrowUp') || I.hit('KeyW') || menu.theme==='film' && (I.hit('ArrowLeft') || I.hit('KeyA'))) { sel = (sel + n - 1) % n; markSel(); }
        if (I.hit('ArrowDown') || I.hit('KeyS') || menu.theme==='film' && (I.hit('ArrowRight') || I.hit('KeyD'))) { sel = (sel + 1) % n; markSel(); }
        if (I.hit('Enter') || I.hit('KeyE') || I.hit('Space')) choose(sel);
        else if (I.hit('Escape') || I.hit('KeyF') || I.hit('Backspace')) H.closeMenu();
      }
      fresh = false;
    } else if (!A.paused && !Pl.metroRide) {
      if (I.hit('KeyM')) H.toggleMap(); else if (H.mapOpen && I.hit('Escape')) H.toggleMap(false);
    }
    if (A.paused) setT('pQual', '화질 · ' + QN[SET.q] + '  (' + Math.round(A.fps) + ' FPS)');
    if (Pl.metroRide) return;
    if (!H.on) return;
    // 돈
    target = Ms ? Ms.money : 0;
    if (shown < 0) shown = target;
    if (shown !== target) {
      const d = target - shown, stp = Math.max(1, Math.abs(d) * Math.min(1, dt * 7)); if (flashT <= 0) { setC('money', 'up', d > 0); setC('money', 'down', d < 0); } flashT = 0.35;
      shown = Math.abs(d) <= stp ? target : shown + Math.sign(d) * stp;
    } else if (flashT > 0) { flashT -= dt; if (flashT <= 0) { setC('money', 'up', false); setC('money', 'down', false); } }
    setT('money', won(shown));
    // 시계
    setT('ctime', E.timeStr()); setT('cphase', E.phase()); setT('cday', E.day + '일차');
    // 수배
    const lv = Po ? Po.level : 0, st = el.wanted.children, bl = (Math.floor(A.t * 3.2) & 1) === 1;
    for (let k = 0; k < 5; k++) { const on = k < lv, key = 'w' + k, val = on ? (bl ? 2 : 1) : 0; if (last[key] !== val) { last[key] = val; st[k].className = on ? (bl === (k % 2 === 0) ? 'on' : 'on b') : ''; } }
    setC('wanted', 'dim', lv > 0 && Po && !Po.seen);
    setT('wlabel', Po && Po.busting ? '정차 단속 중' : lv > 0 ? ('수배 ' + lv + '단계 · ' + (Po.dispatch ? '출동 중' : Po.seen ? '추격 중' : '수색 ' + Math.round((Po.evadeK || 0) * 100) + '%')) : (Po && Po.heat > 4 ? '경찰이 주시하고 있습니다' : ''));
    // 속도계·위치
    const v = Pl.veh, rd = C.roadAt(Pl.x, Pl.z, Pl.y);
    H.limit = rd ? rd.limit : 30; H.onRoad = !!rd;
    setC('speedo', 'hide', !v);
    setC('regen', 'hide', !v?.spec.electric || !(v.regen > .15));
    if (v) { const kmh = Math.round(Math.abs(v.spd) * 3.6); setT('kmh', '' + kmh); setT('lim', '' + H.limit); setC('lim', 'over', kmh > H.limit + 12); setT('vname', v.owned ? v.name + ' (내 차)' : v.name); }
    const guide = Ms?.gpsGuide;
    const note = guide?.note || '목적지까지 연결로 미수록';
    if ((frame & 7) === 0) { const dn = C.districtAt(Pl.x, Pl.z), rn = rd ? rd.name : ''; setT('road', guide ? note : dn + (rn ? ' · ' + rn : '')); }
    const tg = guide ? {x:guide.x, z:guide.z, name:guide.label} : Ms?.target;
    if (tg && Number.isFinite(tg.x)) { const d = Math.hypot(tg.x - Pl.x, tg.z - Pl.z); setT('dist', (d >= 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d / 5) * 5 + ' m') + (tg.name ? ' · ' + tg.name : '')); } else setT('dist', guide?.label || '');
    setT('mapguide', guide ? guide.label + ' · ' + note : '클릭 길안내 · 드래그 이동 · 우클릭 해제');
    // 안내 문구
    let pr = '';
    if (!H.menuOpen && !Pl.tp) {
      if (Ms && Ms.prompt) pr = 'E|' + Ms.prompt;
      else if (!v && Pl.near) pr = 'F|' + Pl.near.name + ' 타기';
      else if (Ms && Ms.lockedNear) pr = '|' + Ms.lockedNear;
      else if (SG.heungin.underArch(Pl)) pr = 'C|' + (SG.gateWalk.view?.vault?'거리로 시선 돌리기':'홍예 천장의 쌍룡 보기');
    }
    if (last.prompt !== pr) {
      last.prompt = pr; el.prompt.classList.toggle('hide', !pr);
      if (pr) { const i = pr.indexOf('|'), key = pr.slice(0, i); el.prompt.innerHTML = key ? '<kbd>' + key + '</kbd>' : ''; el.prompt.appendChild(document.createTextNode(pr.slice(i + 1))); }
    }
    if (tipT > 0) { tipT -= dt; if (tipT <= 0) el.tipbox.textContent = ''; }
    if (subT > 0) { subT -= dt; if (subT <= 0) el.sub.classList.add('hide'); }
    if (banT > 0) { banT -= dt; if (banT <= 0) el.banner.classList.add('hide'); }
    if (bigT > 0) { bigT -= dt; if (bigT <= 0) el.big.classList.add('hide'); }
    // 말풍선
    for (const b of bubs) {
      if (b.t <= 0) continue; b.t -= dt;
      const p = b.t > 0 ? G.project(b.x, b.y, b.z) : null;
      if (!p || p[2] > 75) { b.el.style.display = 'none'; continue; }
      b.el.style.display = 'block'; b.el.style.left = p[0].toFixed(1) + 'px'; b.el.style.top = p[1].toFixed(1) + 'px'; b.el.style.opacity = Math.min(1, b.t * 4).toFixed(2);
    }
    // 지도
    if (H.mapOpen) { if ((frame & 3) === 0) drawBig(Pl); } else if ((frame & 1) === 0) drawMini(Pl);
  };
})();
