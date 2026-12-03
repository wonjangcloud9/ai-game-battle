/* 남산에서 직접 찍은 서울 풍경을 게임 저장에 보관한다. */
(function () {
  'use strict';
  const SG = window.SG, G = SG.gfx, E = SG.env, C = SG.city;
  const P = SG.postcards = { spots: [], active: null, albumOpen: false };
  const $ = id => document.getElementById(id), rad = Math.PI / 180;
  const firstPay = 6000, setPay = 12000;
  const text = (el, value) => { if (el.textContent !== value) el.textContent = value; };
  const canvas = () => $('c');
  function landmark(name) {
    const point = window.SEOUL_MAP.landmarks.find(l => l.n === name).p;
    return {x:point[0], z:-point[1]};
  }
  function add(place, title, subject, eye, target, lens) {
    const dx = target.x-eye.x, dz = target.z-eye.z;
    P.spots.push({...place, y:C.groundY(place.x,place.z), title, subject, eye, target, lens,
      bearing:Math.atan2(dx,dz), tilt:Math.atan2(target.y-eye.y, Math.hypot(dx,dz))});
  }
  P.init = function () {
    const mountain = SG.namsan, tower = landmark('N서울타워'), bridge = landmark('한남대교');
    const deck = C.nearestRoadPoint(bridge.x,bridge.z,s => s.road.bridge && s.name === '한남대로');
    const base = C.terrainY(tower.x,tower.z), deckYaw = Math.atan2(deck.x-tower.x,deck.z-tower.z);
    add(mountain.beacon,'봉수대에서 올려다본 타워','N서울타워 전망층',
      {x:mountain.beacon.x,z:mountain.beacon.z,y:mountain.beacon.y+1.75},{...tower,y:base+141},43);
    add(mountain.view,'명동의 붉은 종탑','명동대성당 첨탑',
      {x:926.2,z:1464.4,y:mountain.view.y+1.8},SG.world.cathedralSpire,6.5);
    add(mountain.tower,'한남대교 너머 강남','한강을 가로지르는 한남대교',
      {x:tower.x+16*Math.sin(deckYaw),y:base+141.4,z:tower.z+16*Math.cos(deckYaw)},
      {x:deck.x,y:deck.y+1,z:deck.z},16);

    const finder = $('finder');
    $('finderExit').onclick = P.close;
    $('finderAlbum').onclick = albumFromFinder;
    $('shutter').onclick = () => { if (P.active) P.active.pending = true; canvas().focus(); };
    $('zoomIn').onclick = () => { zoom(-.15); canvas().focus(); };
    $('zoomOut').onclick = () => { zoom(.15); canvas().focus(); };
    finder.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.sign(e.deltaY)*.10); },{passive:false});
    let drag = null;
    finder.onpointerdown = e => {
      if (!P.active || e.button !== 0 || e.target.closest('button')) return;
      finder.setPointerCapture(e.pointerId); drag = {x:e.clientX,y:e.clientY};
    };
    finder.onpointermove = e => {
      const a = P.active;
      if (!drag || !a) return;
      const step = a.fov * rad / Math.max(1,innerHeight);
      a.yaw -= (e.clientX-drag.x)*step;
      a.pitch = SG.clamp(a.pitch-(e.clientY-drag.y)*step,-1.46,1.46);
      drag = {x:e.clientX,y:e.clientY};
    };
    finder.onlostpointercapture = () => { drag = null; };
    $('mapAlbum').onclick = openAlbum;
    $('albumClose').onclick = closeAlbum;
  };
  function zoom(change) {
    const a = P.active;
    if (a && !SG.app.paused) a.fov = SG.clamp(a.fov*Math.exp(change),6,69);
  }
  P.open = function (spot) {
    if (P.active || SG.player.veh || SG.missions.job || SG.police.level) return;
    P.active = {spot, yaw:spot.bearing+spot.lens*.55*rad, pitch:spot.tilt-spot.lens*.22*rad,
      fov:Math.min(69,spot.lens*1.62), pending:false, lastShot:-Infinity};
    $('finder').hidden = false;
    document.body.classList.add('photographing');
    $('finderTitle').textContent = spot.title;
    $('shotResult').textContent = '';
    if (document.pointerLockElement) document.exitPointerLock();
    canvas().focus();
  };
  P.close = function () {
    if (!P.active) return;
    P.active = null; $('finder').hidden = true;
    document.body.classList.remove('photographing');
    E.apply(); SG.player.camera(0); SG.missions.lock = .18;
    canvas().focus({preventScroll:true});
  };
  P.update = function (dt) {
    const a = P.active, I = SG.input, c = G.cam;
    if (I.hit('KeyM')) { delete I.pressed.KeyM; albumFromFinder(); return; }
    if (I.hit('Escape')) { delete I.pressed.Escape; P.close(); return; }
    a.yaw = SG.wrapPi(a.yaw + I.axis('ArrowRight','ArrowLeft','KeyD','KeyA')*a.fov*rad*dt);
    a.pitch = SG.clamp(a.pitch+I.axis('ArrowDown','ArrowUp','KeyS','KeyW')*a.fov*rad*dt,-1.46,1.46);
    const zin = I.down('Equal') || I.down('NumpadAdd'), zout = I.down('Minus') || I.down('NumpadSubtract');
    zoom((Number(zout)-Number(zin))*dt*1.1);
    if (I.hit('Space')) a.pending = true;
    const s = a.spot, eye = s.eye, flat = Math.cos(a.pitch);
    c.x = eye.x; c.y = eye.y; c.z = eye.z;
    c.tx = eye.x + flat*Math.sin(a.yaw); c.ty = eye.y + Math.sin(a.pitch); c.tz = eye.z + flat*Math.cos(a.yaw);
    c.fov = a.fov; c.focus = null;
    G.env.fog *= .45; G.env.fade[3] = 0;
    const yawError = SG.wrapPi(s.bearing-a.yaw)*Math.cos(s.tilt), tiltError = s.tilt-a.pitch;
    const tolerance = a.fov*rad*.105, centered = Math.abs(yawError)<tolerance && Math.abs(tiltError)<tolerance;
    const lensOK = a.fov >= s.lens*.76 && a.fov <= s.lens*1.24;
    a.ready = centered && lensOK;
    let guide = s.subject;
    if (!centered) guide += '  ' + (Math.abs(yawError)>tolerance ? (yawError>0?'←':'→') : '') + (Math.abs(tiltError)>tolerance ? (tiltError>0?'↑':'↓') : '');
    else guide += lensOK ? ' · 촬영 가능' : (a.fov>s.lens ? ' · 확대하세요 +' : ' · 축소하세요 −');
    if ((a.guide !== guide && a.retry) || performance.now() > a.clearMessageAt) {
      $('shotResult').textContent = ''; a.retry = false; a.clearMessageAt = Infinity;
    }
    a.guide = guide;
    text($('lensRead'),(60/a.fov).toFixed(1)+'×');
    text($('shotGuide'),guide);
    $('finder').classList.toggle('ready',a.ready);
  };
  // WebGL 프런트 버퍼는 프레임이 끝나면 비워질 수 있어 셔터는 렌더 직후 처리한다.
  P.afterRender = function () {
    const a = P.active;
    if (!a || !a.pending) return;
    a.pending = false;
    if (performance.now()-a.lastShot < 250) return;
    a.lastShot = performance.now();
    a.retry = !a.ready; a.clearMessageAt = a.lastShot + 4200;
    if (!a.ready) { $('shotResult').textContent='구도를 다시 맞춰 보세요 · '+a.guide; SG.audio.sfx('ui'); return; }
    const source=canvas(), box=source.getBoundingClientRect(), crop=$('photoFrame').getBoundingClientRect();
    const scaleX=source.width/box.width, scaleY=source.height/box.height;
    const photo=document.createElement('canvas');
    photo.width=512; photo.height=320;
    const ctx=photo.getContext('2d');
    ctx.drawImage(source,(crop.left-box.left)*scaleX,(crop.top-box.top)*scaleY,crop.width*scaleX,crop.height*scaleY,0,0,photo.width,photo.height);
    const Ms=SG.missions, pages=Ms.stats.postcards, s=a.spot, old=pages[s.id];
    pages[s.id]={image:photo.toDataURL('image/jpeg',.82),day:E.day,time:E.timeStr(),phase:E.phase()};
    const complete=P.spots.every(p=>pages[p.id]);
    const pay=old ? 0 : firstPay+(complete ? setPay : 0);
    const balance=Ms.money, earned=Ms.stats.earned;
    if (pay) Ms.pay(pay,'남산 전망 엽서',true);
    if (!Ms.save()) {
      if (old) pages[s.id]=old; else delete pages[s.id];
      Ms.money=balance; Ms.stats.earned=earned;
      $('shotResult').textContent='엽서를 저장할 공간이 부족하거나 브라우저 저장이 꺼져 있어요.';
      return;
    }
    SG.audio.sfx('shutter');
    const label=old ? '엽서 사진을 바꿨어요' : complete ? '남산 엽서 세 장 완성' : '새 엽서 수집';
    $('shotResult').textContent=label+(pay?' · +'+SG.hud.won(pay):'')+' · M 엽서첩 보기';
  };
  function albumFromFinder() {
    if (!P.active || SG.app.paused) return;
    P.close(); SG.hud.toggleMap(true); openAlbum();
  }
  function closeAlbum() {
    P.albumOpen=false; $('postAlbum').hidden=true; $('bigmap').inert=false; $('mapAlbum').focus();
  }
  function openAlbum() {
    if (!SG.hud.mapOpen || SG.app.paused) return;
    const Ms=SG.missions, pages=Ms.stats.postcards, cards=$('albumCards');
    const count=P.spots.filter(s=>pages[s.id]).length;
    $('albumCount').textContent=count+' / 3장 · 촬영 지점에서 E로 카메라 열기';
    cards.replaceChildren();
    for (const s of P.spots) {
      const page=pages[s.id], item=document.createElement('article');
      const picture=document.createElement(page?'img':'div');
      if (page) { picture.src=page.image; picture.alt=s.title+' · '+page.phase; }
      else { picture.className='emptyPrint'; picture.textContent='아직 찍지 않은 풍경'; }
      const title=document.createElement('h3'); title.textContent=s.title;
      const caption=document.createElement('p'); caption.textContent=s.name+(page?' · '+page.day+'일차 '+page.time+' '+page.phase:'');
      const route=document.createElement('button'); route.textContent='촬영 지점 길찾기'; route.disabled=!!Ms.job;
      route.onclick=()=>{ closeAlbum(); Ms.setWaypoint(s.x,s.z,s.name,2.2); SG.hud.toggleMap(false); SG.hud.tip(s.name+' · 도착하면 E로 촬영',4); };
      item.append(picture,title,caption,route); cards.append(item);
    }
    P.albumOpen=true; $('bigmap').inert=true; $('postAlbum').hidden=false; $('albumClose').focus();
  }
  P.albumInput = function () {
    if (SG.input.hit('Escape') || SG.input.hit('KeyM')) closeAlbum();
  };
})();
