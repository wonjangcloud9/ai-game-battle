/* 서울역에서 서울광장까지 운전하는 게임 속 도심 마을버스. */
(function(){
  'use strict';
  const SG=window.SG,B=SG.busDuty={}, line=SG.busLine;
  const batches=[[1,2,2],[2,2],[]], perRider=1800, completion=9000, safety=2500;
  const won=n=>'₩'+n.toLocaleString('ko-KR'), $=id=>document.getElementById(id);
  const first=()=>line.stops[0], dist=(a,b)=>Math.hypot(a.x-b.rx,a.z-b.rz);
  let panel, sequence, names, status, detail, count, doorButton, viewButton;
  function setText(el,value){if(el.textContent!==value)el.textContent=value;}
  function doorAt(v,front){
    const f=front?3.8:0,s=v.spec.wid*.5+.1,dx=Math.sin(v.yaw),dz=Math.cos(v.yaw);
    return {x:v.x+dx*f-dz*s,z:v.z+dz*f+dx*s};
  }
  function dock(v,s){
    const dx=v.x-s.rx,dz=v.z-s.rz;
    const along=dx*s.dx+dz*s.dz, side=dx*s.nx+dz*s.nz;
    const direction=Math.cos(v.yaw-s.yaw);
    return {along,side,ok:Math.abs(along)<=3.6 && Math.abs(side)<=1.45 &&
      direction>.92 && Math.abs(v.y-s.ry)<1.9 && Math.abs(v.spd)<.42,
      direction};
  }
  function instructions(j,s){
    if(j.phase==='boarding')return '승하차가 끝날 때까지 기다리세요';
    if(j.phase==='ready')return j.index===line.stops.length-1?'E 문 닫고 운행 마감':'E 문 닫고 출발';
    const v=j.veh,d=dist(v,s);
    if(d>24)return s.name+' 정류장으로 운전하세요';
    const k=dock(v,s);
    if(k.ok)return 'E 앞문·뒷문 열기';
    if(k.direction<=.92)return '진행 방향에 맞춰 정차선과 나란히 서세요';
    if(Math.abs(k.along)>3.6)return (k.along<0?'앞으로 ':'지나온 정차선까지 ')+Math.round(Math.abs(k.along))+'m';
    if(Math.abs(k.side)>1.45)return k.side<0?'오른쪽 정차선에 더 붙이세요':'차도 쪽 정차선에 맞추세요';
    return '속도를 줄이고 정차하세요';
  }
  B.init=function(){
    panel=$('busConsole');sequence=$('busSequence');names=$('busNext');status=$('busStatus');
    detail=$('busDetail');count=$('busCount');doorButton=$('busDoor');viewButton=$('busView');
    sequence.replaceChildren(...line.stops.map(s=>{const li=document.createElement('li');li.textContent=s.name;return li;}));
    doorButton.onclick=()=>{
      const j=SG.missions.job;if(j?.type==='bus')action(j);
      if(!SG.hud.modal()&&!SG.app.paused)$('c').focus({preventScroll:true});
    };
    viewButton.onclick=()=>{
      SG.player.toggleBusView();
      if(!SG.hud.modal()&&!SG.app.paused)$('c').focus({preventScroll:true});
    };
    SG.veh.onHit.push((a,b,impact)=>{
      const j=SG.missions.job;if(j?.type==='bus'&&(a===j.veh||b===j.veh)&&impact>2.8&&Math.abs(j.veh.spd)>1.2)j.clean=false;
    });
  };
  B.inCab=function(v){
    const j=SG.missions.job;
    return !!v?.shuttle && SG.player.veh===v && SG.player.camMode===2 && !SG.app.free &&
      (j?.type!=='bus' || j.phase==='approach');
  };
  B.canOffer=v=>v?.shuttle&&dist(v,first())<13 && Math.abs(v.y-first().ry)<2.5;
  B.open=function(endJob){
    const v=SG.player.veh;
    if(!B.canOffer(v)||SG.missions.job)return;
    if(Math.abs(v.spd)>.42){SG.hud.tip('출발 정류장에 버스를 세우세요',2);return;}
    if(SG.police.level){SG.hud.tip('수배가 풀리면 운행할 수 있어요',2);return;}
    SG.hud.menu({theme:'bus',title:'도심 마을버스',desc:line.stops.map(s=>s.name).join('  →  '),
      items:[{label:'운행 시작',right:'정류장 3곳',sub:'정차선에서 E로 문을 열고 승하차가 끝나면 다시 닫으세요.',fn:()=>{
        if(SG.player.veh!==v||SG.missions.job||!B.canOffer(v))return;
        const j=SG.missions.job={type:'bus',index:0,phase:'approach',veh:v,load:[],waiting:[],actors:[],earned:0,
          delivered:0,clean:true,bell:false,endJob};
        v.busLoad=0;SG.missions.way=null;SG.missions.gpsGuide=null;SG.missions.tut.job=1;
        panel.hidden=false;SG.hud.obj(null);prepare(j);refresh(j);
      }},{label:'나중에 운행하기',right:'Esc',sub:'하차 1명당 '+won(perRider)+' · 완주 '+won(completion)+' · 사고와 수배 없이 완주하면 추가 '+won(safety)}]});
  };
  function prepare(j){
    const s=line.stops[j.index];
    j.waiting=batches[j.index].map((to,i)=>{
      const along=-i*.90, side=.14+i*.13;
      const a=SG.people.addActor({x:s.x+s.dx*along+s.nx*side,z:s.z+s.dz*along+s.nz*side,yaw:s.yaw+Math.PI/2,pose:i?0:2});
      j.actors.push(a);return {actor:a,to};
    });
    j.bell=false;j.navTime=-1;
  }
  function action(j){
    if(SG.missions.job!==j || SG.player.veh!==j.veh || SG.app.paused || SG.hud.modal() || SG.police.busting)return;
    const s=line.stops[j.index];
    if(j.phase==='ready'){closeDoors(j);return;}
    if(j.phase!=='approach')return;
    if(!dock(j.veh,s).ok){SG.hud.tip(instructions(j,s),2);return;}
    j.phase='boarding';j.veh.doorTarget=true;j.veh.vx=j.veh.vz=j.veh.spd=0;
    j.clock=0;j.queue=[];j.boarded=0;j.alighted=0;
    for(const rider of j.load){
      if(rider.to===j.index)j.queue.push({rider,out:true});
    }
    for(const rider of j.waiting)j.queue.push({rider,out:false});
    j.exchange=0;SG.player.frozen=true;SG.audio.sfx('busDoor');refresh(j);
  }
  // One traveller at a time uses each marked door. The next stop keeps the same people and their destinations.
  function exchange(j,dt){
    if((j.veh.doorOpen||0)<.93)return;
    j.clock+=dt;
    const turn=j.queue[j.exchange];
    if(!turn){j.phase='ready';return;}
    const a=turn.rider.actor,s=line.stops[j.index],out=turn.out;
    if(!turn.path){
      const door=doorAt(j.veh,!out), order=out?j.alighted:j.boarded;
      const curb={x:s.x+s.nx*.3-s.dx*(4.4+order*.85),z:s.z+s.nz*.3-s.dz*(4.4+order*.85)};
      const from=out?door:{x:a.x,z:a.z},to=out?curb:door;
      turn.path={from,to,span:Math.max(.65,Math.hypot(to.x-from.x,to.z-from.z)/2.15)};
      a.hide=false;a.pose=0;a.yaw=Math.atan2(to.x-from.x,to.z-from.z);j.clock=0;
    }
    const {from,to,span}=turn.path, u=Math.min(1,j.clock/span);
    a.x=SG.lerp(from.x,to.x,u);a.z=SG.lerp(from.z,to.z,u);a.y=SG.city.groundY(a.x,a.z,s.y+.65);
    a.amp=.74;a.ph+=dt*7;
    if(u<1)return;
    a.amp=0;
    if(out){
      j.alighted++;j.load.splice(j.load.indexOf(turn.rider),1);
      // Clear the rear door along the sidewalk while the next rider gets off.
      SG.people.walkTo(a,a.x-s.dx*3.2,a.z-s.dz*3.2,null,1.4);
    }else{
      j.boarded++;a.hide=true;j.load.push(turn.rider);SG.audio.sfx('busCard');
    }
    j.veh.busLoad=j.load.length;j.exchange++;j.clock=0;
    if(j.exchange===j.queue.length)j.phase='ready';
  }
  function closeDoors(j){
    const m=SG.missions,ledger=m.stats.bus,s=line.stops[j.index],last=j.index===line.stops.length-1;
    j.veh.doorTarget=false;SG.audio.sfx('busDoor');
    const paid=j.alighted*perRider+(last?completion+(j.clean?safety:0):0);
    ledger.stops++;ledger.passengers+=j.alighted;j.delivered+=j.alighted;j.earned+=paid;
    if(last){ledger.runs++;ledger.best=Math.max(ledger.best,j.earned);}
    if(paid)m.pay(paid,s.name+' 운행 정산',true);m.save();
    if(last){
      clear(j);
      SG.hud.menu({theme:'bus',title:'서울광장 종점 · 운행 완료',desc:'승객 '+j.delivered+'명 하차   '+won(j.delivered*perRider)+'\n완주 수당   '+won(completion)+'\n안전운행 수당   '+won(j.clean?safety:0),
        items:[{label:'운전석으로',right:'총 '+won(j.earned),sub:'최고 운행 수입 '+won(ledger.best)}]});return;
    }
    // The off-duty passengers can walk away before this bus moves out of sight.
    j.index++;j.phase='approach';prepare(j);refresh(j);
  }
  function clear(j){
    for(const actor of j.actors)SG.people.removeActor(actor);
    j.veh.doorTarget=false;j.veh.busLoad=0;SG.player.frozen=false;panel.hidden=true;j.endJob();
  }
  B.cancel=function(j){
    if(SG.missions.job!==j)return;
    clear(j);SG.hud.toast('버스 운행 종료 · 정산한 수입 '+won(j.earned));
  };
  function refresh(j){
    const s=line.stops[j.index],v=j.veh,near=dist(v,s)<24, phase=j.phase;
    setText(names,s.name);setText(status,phase==='approach'?(near?'정차 위치':'다음 정류장'):phase==='boarding'?'승하차 중':'승하차 완료');
    setText(count,'차내 '+j.load.length+'명');
    setText(detail,phase==='boarding'?'승차 '+j.boarded+'명 · 하차 '+j.alighted+'명':instructions(j,s));
    const wait=phase==='boarding',disabled=wait || !!SG.police.busting || (phase==='approach'&&!dock(v,s).ok);
    if(doorButton.disabled!==disabled)doorButton.disabled=disabled;
    const viewing=phase==='approach'&&!SG.police.busting;
    if(viewButton.disabled===viewing)viewButton.disabled=!viewing;
    setText(viewButton,viewing?(SG.player.camMode===2?'C 바깥 보기':'C 운전석'):'승하차 보기');
    setText(doorButton,phase==='approach'?'E   문 열기':wait?'문 열림':j.index===2?'E   문 닫고 마감':'E   문 닫고 출발');
    for(let i=0;i<sequence.children.length;i++){
      const li=sequence.children[i],state=i<j.index?'done':i===j.index?'next':'later';
      if(li.dataset.state!==state)li.dataset.state=state;
    }
  }
  B.update=function(j,dt,last){
    const m=SG.missions,v=j.veh;
    if(SG.player.veh!==v||v.sunk){B.cancel(j);return;}
    if(SG.police.level)j.clean=false;
    if(j.phase==='boarding')exchange(j,dt);
    SG.player.frozen=j.phase!=='approach'||!!SG.police.busting;
    if(!last)return;
    if(SG.input.hit('KeyX')){B.cancel(j);return;}
    if(SG.input.hit('KeyE')){action(j);if(m.job!==j)return;}
    const stop=line.stops[j.index];
    if(!j.bell&&j.load.some(r=>r.to===j.index)&&dist(v,stop)<110){
      j.bell=true;SG.audio.sfx('busRequest');SG.hud.sub('하차벨','이번 정류장에 내릴 승객이 있어요.',3);
    }
    m.prompt=m.lockedNear='';m.target={x:stop.rx,z:stop.rz,name:stop.name};
    m.blips.push({t:'dest',x:stop.rx,z:stop.rz,c:'#7bdeb6',edge:true});
    refresh(j);
  };
  B.guide=function(j,genericRoute){
    const m=SG.missions,v=j.veh,s=line.stops[j.index],t=SG.app.t;
    m.gpsCol='#7bdeb6';if(t<j.navTime)return;
    j.navTime=t+.55;m.gpsGuide=null;
    const path=line.path,end=s.index,start=j.index?line.stops[j.index-1].index:0;
    let nearest=Infinity,leg=start;
    for(let i=start;i<end;i++){
      const a=path[i],b=path[i+1],dx=b[0]-a[0],dz=b[1]-a[1],h=dx*dx+dz*dz;
      const f=h?SG.clamp(((v.x-a[0])*dx+(v.z-a[1])*dz)/h,0,1):0;
      const d=Math.hypot(v.x-a[0]-dx*f,v.z-a[1]-dz*f);
      if(d<nearest){nearest=d;leg=i;}
    }
    const d=dist(v,s);
    if(d<12)m.gps=[[v.x,v.z],[s.rx,s.rz]];
    else if(nearest<23)m.gps=[[v.x,v.z],...path.slice(leg+1,end+1)];
    else m.gps=genericRoute(s.rx,s.rz,s.ry);
  };
  B.camera=function(j,cam){
    const v=j.veh,dx=Math.sin(v.yaw),dz=Math.cos(v.yaw),rx=-dz,rz=dx;
    const tx=v.x+rx*.5,tz=v.z+rz*.5,ty=v.y+1.45;
    const ex=tx+rx*11+dx*8,ez=tz+rz*11+dz*8,ey=v.y+4.45;
    const clear=SG.city.rayHit(tx,ty,tz,ex,ey,ez),k=clear<1?Math.max(.15,clear-.025):1;
    cam.x=SG.lerp(tx,ex,k);cam.z=SG.lerp(tz,ez,k);cam.y=Math.max(SG.lerp(ty,ey,k),SG.city.groundY(cam.x,cam.z,ey)+.34);
    cam.tx=tx;cam.tz=tz;cam.ty=ty;cam.fov=62;cam.focus=null;
  };
})();
