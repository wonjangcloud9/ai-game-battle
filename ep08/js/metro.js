/* 역 입구에서 게임 승차권과 실제 노선의 정차·환승 구간을 함께 안내한다. */
(function () {
  'use strict';
  const SG=window.SG, rail=SG.rail, M=SG.metro={};
  const won=value=>'₩'+value.toLocaleString('ko-KR');
  function brief(route) {
    return route.transfers ? route.legs.slice(1).map(l=>l.stops[0]).join(' · ')+' 환승' : '환승 없이';
  }
  M.open=function(origin,board) {
    const ms=SG.missions;
    const items=SG.city.pois.stations.filter(s=>s!==origin).map(s=>{
      const route=rail.route(origin.name,s.name);
      const guide=ms.gpsGuide;
      const guided=guide?.kind==='subway' && s.name===(guide.station||'명동역');
      return {label:s.name,sub:(guided?(guide.area||'남산')+' 방면 · ':'')+brief(route)+' · '+route.stops+'정거장',right:route.minutes+'분',
        ink:route.legs[0].color,guided,fn:()=>preview(s,route)};
    });
    items.sort((a,b)=>Number(b.guided)-Number(a.guided));
    items.push({label:'역 밖으로'});
    SG.hud.menu({theme:'metro',title:origin.name,desc:'어디로 가세요?   ·   게임 운임 '+won(rail.fare),items});
    function preview(dest,route) {
      const poor=ms.money<rail.fare;
      const buy=quick=>{if(ms.money>=rail.fare)board(dest,route,quick);};
      SG.hud.menu({theme:'metro',title:origin.name+' → '+dest.name,route,
        desc:route.stops+'정거장   ·   '+brief(route)+'   ·   게임 시간 '+route.minutes+'분',
        items:[{label:'열차 타기',sub:poor?'잔액 '+won(ms.money)+' · 요금이 부족합니다':route.legs[0].line+' 승강장에서 출발',right:won(rail.fare),off:poor,fn:()=>buy(false)},
          {label:'바로 이동',sub:'도착역 출구로 이동합니다',right:won(rail.fare),off:poor,fn:()=>buy(true)},
          {label:'다른 도착역',fn:()=>M.open(origin,board)}]});
    }
  };
  const E=SG.env, $=id=>document.getElementById(id);
  function write(id,value){const el=$(id);if(el.textContent!==value)el.textContent=value;}
  function setTime(hour){
    E.day=Math.floor(hour/24);E.tod=hour%24;E.apply();
  }
  function show(r){
    const leg=r.route.legs[r.leg], transfer=r.phase==='transfer';
    $('metroRide').style.setProperty('--line',r.color);
    write('metroLine',r.line);
    write('metroClock',E.timeStr());
    write('metroPhase',transfer?'환승역':r.phase==='arrival'?'도착':r.phase==='boarding'?'승차':'이번 역');
    write('metroName',r.phase==='boarding'?r.from:r.to);
    const legEnd=leg.stops.at(-1)+(r.nextLine?' 환승':' 하차');
    write('metroNote',transfer?r.nextLine+' · '+r.route.legs[r.leg+1].direction:
      r.phase==='arrival'?'출구로 나갑니다':r.bridge && r.progress<1?r.bridge+' · 한강 횡단':
      r.phase==='boarding'?leg.direction+' · '+legEnd:legEnd);
    $('metroProgress').value=r.completed+(r.phase==='run'?r.progress:0);
    $('metroTransfer').hidden=!transfer;
    write('metroTransfer','E · '+(r.nextLine||'')+' 환승');
  }
  function segment(r){
    const leg=r.route.legs[r.leg];
    r.from=leg.stops[r.edge];r.to=leg.stops[r.edge+1];r.line=leg.line;r.color=leg.color;
    r.bridge=leg.bridges[r.edge];
    r.overWater=r.bridge==='동작대교'||r.bridge==='동호대교';r.river=r.overWater;
    r.nextLine=r.route.legs[r.leg+1]?.line;r.nextColor=r.route.legs[r.leg+1]?.color;
  }
  function change(r,phase){
    r.phase=phase;r.elapsed=0;r.progress=0;r.door=phase==='boarding'?1:0;
    if(phase==='run')segment(r);
    else {r.bridge=null;r.river=false;}
  }
  function finish(r){
    if(SG.player.metroRide!==r)return;
    setTime(r.arrivalHour);
    SG.player.metroRide=null;
    $('metroRide').hidden=true;document.body.classList.remove('on-metro');
    SG.input.mx=SG.input.my=0;r.alight();
  }
  function transfer(r){
    if(r.phase!=='transfer')return;
    r.minutes+=5;r.leg++;r.edge=0;segment(r);change(r,'boarding');
    SG.audio.sfx('subway');show(r);
  }
  M.start=function(route,alight){
    const start=E.day*24+E.tod+E.skip;
    E.skip=0;
    const r=SG.player.metroRide={route,alight,leg:0,edge:0,completed:0,minutes:0,start,arrivalHour:start+route.minutes/60,look:0,t:0};
    segment(r);change(r,'boarding');SG.player.spd=0;SG.player.near=null;SG.gfx.env.fade[3]=0;
    $('metroProgress').max=route.stops;
    $('metroRide').hidden=false;document.body.classList.add('on-metro');
    $('metroTransfer').onclick=()=>{if(!SG.app.paused && SG.player.metroRide===r)transfer(r);};
    $('metroSkip').onclick=()=>{if(!SG.app.paused)finish(r);};
    show(r);SG.metroScene.camera(r,0);
  };
  M.update=function(dt){
    const r=SG.player.metroRide;if(!r || SG.app.paused)return;
    const I=SG.input;
    if(I.hit('Space')){finish(r);return;}
    if(r.phase==='transfer'&&I.hit('KeyE'))transfer(r);
    r.t+=dt;r.elapsed+=dt;E.real+=dt;
    r.look=SG.clamp(r.look+I.axis('KeyA','KeyD','ArrowLeft','ArrowRight')*dt*.9,-1,1);
    let fraction=0;
    if(r.phase==='boarding'){
      r.progress=SG.clamp(r.elapsed/2,0,1);r.door=1-SG.smooth(.48,1,r.progress);
      if(r.progress>=1){if(!r.completed)r.minutes=2;change(r,'run');}
      else if(!r.completed)fraction=2*r.progress;
    }else if(r.phase==='run'){
      const motion=r.overWater?8:2.7,leg=r.route.legs[r.leg],terminal=r.edge===leg.bridges.length-1;
      r.progress=Math.min(1,r.elapsed/motion);fraction=2*r.progress;
      r.river=r.overWater && r.progress<1;
      if(!terminal && r.elapsed>motion)r.door=Math.sin(Math.PI*SG.clamp((r.elapsed-motion)/1.05,0,1));
      if(r.elapsed>=motion+(terminal?0:1.05)){
        r.completed++;r.minutes+=2;fraction=0;
        if(terminal){
          change(r,r.nextLine?'transfer':'arrival');SG.audio.sfx(r.nextLine?'subway':'metroDoors');
        }else{r.edge++;change(r,'run');}
      }
    }else{
      r.progress=Math.min(1,r.elapsed/1.1);r.door=SG.smooth(0,1,r.progress);
      if(r.phase==='arrival'&&r.elapsed>=1.8){finish(r);return;}
    }
    setTime(r.start+(r.minutes+fraction)/60);
    show(r);SG.metroScene.camera(r,dt);
  };
})();
