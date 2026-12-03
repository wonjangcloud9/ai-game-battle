/* 동대문역 7번 출구에서 흥인지문의 세 판을 한 장의 탁본으로 모은다. */
(function(){
  'use strict';
  const SG=window.SG,W=SG.gateWalk={},stops=SG.heungin.stops,print=SG.gatePrint;
  const title='흥인지문 탁본 산책',ink='#cea377',railStop='동대문역';
  const won=n=>'₩'+n.toLocaleString('ko-KR');
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const reward=log=>log.completed?12000:24000;
  const ledger=()=>SG.missions.stats.gateprint;
  W.destination=()=>stops[ledger().index];
  // 각 판에 새긴 부분을 보행자의 눈높이에서 본다. 걷거나 마우스를 돌리면 평소 시점으로 돌아온다.
  const sights=[
    {aim:[2788.9,6.8,-568.9],name:'돌 홍예',note:'쐐기 모양의 돌들이 아치 꼭대기에서 맞물립니다.'},
    {aim:[2788.9,15.7,-568.9],name:'겹처마와 문루',note:'붉은 기둥 위로 두 층의 처마가 포개집니다.'},
    {aim:[2818,3.7,-575],name:'반달 모양 옹성',note:'성문 앞을 감싼 돌담의 안쪽입니다.'}
  ];
  function look(i){
    const p=stops[i],s=sights[i],pl=SG.player;
    W.view={p,aim:s.aim,at:SG.app.t};
    pl.camYaw=pl.yaw=Math.atan2(s.aim[0]-pl.x,s.aim[2]-pl.z);
    SG.hud.sub(s.name,s.note,4.2);
  }
  W.toggleVault=function(pl){
    if(W.view?.vault){W.view=null;return;}
    // 통로의 긴 축을 화면 가로에 놓아 두 마리 용을 함께 감상한다.
    W.view={p:{x:pl.x,z:pl.z},aim:[2788.1,5.95,-569.02],vault:true,at:SG.app.t};
    SG.hud.sub('홍예 천장의 쌍룡', '두 마리 용이 구름 사이에서 여의주를 마주 봅니다.',4.2);
  };
  W.camera=function(c){
    const v=W.view;if(!v)return false;
    const pl=SG.player,I=SG.input;
    if(pl.veh||pl.tp||dist(pl,v.p)>3||SG.app.t-v.at>.15 &&
      (pl.spd>.15 || I.hit('KeyC') || I.hit('KeyE') || I.hit('Space') || ((I.drag||I.locked)&&(I.mx||I.my)))){
      W.view=null;return false;
    }
    const ground=SG.city.terrainY(2788.9,-568.9);
    c.x=v.vault?2788.32:pl.x;c.y=v.vault?ground+1.2:pl.y+1.67;c.z=v.vault?-567.8:pl.z;
    c.tx=v.aim[0];c.ty=ground+v.aim[1];c.tz=v.aim[2];
    c.fov=v.vault?79:71;c.focus=null;return true;
  };
  function begin(endJob,lastStand){
    const m=SG.missions;
    return m.job={type:'gateprint',index:ledger().index,lastStand,endJob};
  }
  W.restore=function(endJob,i){
    if(!Number.isInteger(i)||!stops[i])return;
    const p=stops[i];SG.player.place(p.x,p.z,p.yaw,p.y);begin(endJob,i);
  };
  function openPlate(j){
    const log=ledger(),m=SG.missions,i=j.index;
    if(m.job!==j||log.index!==i||SG.player.veh||dist(SG.player,stops[i])>2.8)return;
    j.lastStand=i;W.view=null;
    print.open(i,()=>{
      if(m.job!==j||j.index!==i||log.index!==i)return;
      log.marks='';
      if(i+1<stops.length){
        j.index=++log.index;m.save();SG.audio.sfx('cp');
        look(i);SG.hud.tip('다음 판 · '+stops[j.index].name,3);return;
      }
      const paid=reward(log);log.completed++;log.index=0;
      m.pay(paid,'흥인지문 탁본 완성',true);j.endJob();
      SG.hud.menu({theme:'gateprint',title:'흥인지문 탁본 완성',desc:'돌 홍예와 두 층 기와지붕, 반달 모양 옹성을 한지 한 장에 담았습니다.',
        items:[{label:'완성한 탁본 펼치기',right:won(paid),sub:'지도에서 보관한 탁본을 다시 볼 수 있어요.',
          fn:()=>{SG.hud.closeMenu();print.view(()=>look(i));}},{label:'산책 계속하기',fn:()=>look(i)}]});
    },()=>{if(m.job===j)SG.hud.tip('같은 탁본대에서 E로 이어서 문지르세요.',2);},{
      marks:log.marks,onProgress:(index,marks)=>{
        if(m.job===j && log.index===index && log.marks!==marks){log.marks=marks;m.save();}
      }
    });
    m.save();
  }
  W.offer=function(p,endJob){
    const log=ledger(),target=stops[log.index],m=SG.missions;
    if(m.job||SG.player.veh||SG.police.level)return;
    const started=log.index>0||!!log.marks, right=won(reward(log));
    const items=[{label:started?'탁본 이어서 찍기':'한지 받아 시작하기',right,
      sub:p===target?'이 판의 무늬를 문질러 한지에 옮기세요.':target.name+'에서 이어갑니다.',
      fn:()=>{
        if(m.job||SG.player.veh)return;
        SG.hud.closeMenu();const j=begin(endJob,stops.indexOf(p));
        m.tut.job=1;m.way=null;m.save();if(p===target)openPlate(j);
      }}];
    const i=stops.indexOf(p);
    items.push({label:'성문 둘러보기',right:sights[i].name,sub:'이 자리에서 탁본의 원형을 바라봅니다. 걸으면 시점이 돌아옵니다.',fn:()=>look(i)});
    if(log.completed)items.push({label:'보관한 탁본 보기',fn:()=>{SG.hud.closeMenu();print.view();}});
    items.push({label:'나가기'});
    SG.hud.menu({theme:'gateprint',title,desc:'홍예 → 기와 → 옹성\n성문을 걸어서 둘러보고 세 탁본대의 무늬를 겹쳐 찍으세요.',items});
  };
  W.cancel=function(j){
    if(SG.missions.job!==j)return;
    print.close();j.endJob();SG.hud.toast('탁본을 접었습니다. 찍은 무늬는 보관됩니다.');
  };
  W.update=function(j){
    const m=SG.missions,to=stops[j.index],pl=SG.player;
    if(pl.veh||SG.input.hit('KeyX')){W.cancel(j);return;}
    const near=dist(pl,to)<2.6&&Math.abs(pl.y-to.y)<2;
    pl.frozen=!!SG.police.busting;
    m.target=to;m.blips.push({t:'dest',x:to.x,z:to.z,c:ink,edge:true});
    m.lockedNear='';m.prompt=near?'한지 펴고 '+to.name.split(' ')[0]+' 문지르기':'';
    SG.hud.obj(title,(j.index+1)+' / 3   '+to.name+'\n'+(near?'E 한지 펴기':'미니맵의 보행로를 따라가세요')+' · X 접기');
    if(near&&!pl.frozen&&SG.input.hit('KeyE'))openPlate(j);
  };
  W.guide=function(target,gpsRoute){
    const m=SG.missions,pl=SG.player,idx=stops.findIndex(s=>s.name===target.name);
    const index=target.name==='흥인지문'?0:idx,exit=target.name===railStop+' 출입구';
    if(index===-1&&!exit)return false;
    const site=exit?SG.heungin.station:stops[index];
    if(!pl.veh){
      const path=SG.heungin.walkFrom(pl.x,pl.z,exit?-1:index);
      if(path.length){m.gps=path;return true;}
    }
    if(exit)return false;
    const station=SG.city.pois.stations.find(s=>s.name===railStop);
    if(!m.job && !pl.veh && dist(pl,site)>650 && m.money>=SG.rail.fare){
      const closest=SG.city.pois.stations.reduce((a,b)=>dist(pl,a)<dist(pl,b)?a:b);
      if(closest!==station){
        const route=SG.metroExits.approach(pl.x,pl.z,closest);
        m.gps=route.length?route:gpsRoute(closest.x,closest.z,closest.y);
        m.gpsGuide={kind:'subway',station:railStop,area:'흥인지문',icon:'station',x:closest.x,z:closest.z,
          label:closest.name+' · E → '+railStop,note:'동대문역 7번 출구 · 게임 운임 '+won(SG.rail.fare)};
        return true;
      }
    }
    const a=pl.veh?{x:station.rx,z:station.rz,y:station.ry}:station;
    m.gps=gpsRoute(a.x,a.z,a.y);
    if(!m.gpsGuide)m.gpsGuide={x:a.x,z:a.z,icon:'station',label:'동대문역 7번 출구',note:pl.veh?'차를 세우고 탁본대로 걸어가세요':'출구 앞에서 탁본 산책길로 합류하세요'};
    return true;
  };
})();
