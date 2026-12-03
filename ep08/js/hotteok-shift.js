/* 남대문시장 철판 두 자리에서 앞뒤로 굽고, 봉투에 담은 주문만 정산한다. */
(function () {
  'use strict';
  const SG=window.SG, game=SG.hotteokGame={};
  const recipes={
    vegetable:{name:'야채호떡',first:3.8,second:3.1},
    honey:{name:'꿀호떡',first:3.2,second:2.6}
  };
  const orderKinds=['vegetable','honey','honey','vegetable'];
  const seconds=45, ready=.78, golden=.95, deep=1.16, burnt=1.38, price=1800, tip=650;
  const won=n=>'₩'+n.toLocaleString('ko-KR'), $=id=>document.getElementById(id);
  let root, canvas, slots, status, tickets, counter, clock;
  function put(el,value){if(el.textContent!==value)el.textContent=value;}
  const empty=()=>({stage:'empty',heat:0,firstHeat:0,order:null,touchedAt:-1});
  const isGolden=h=>h>=golden&&h<=deep;
  const working=()=>SG.missions.job?.type==='hotteok' && !SG.app.paused && !SG.hud.modal();
  function canStart(){
    const pl=SG.player,p=SG.hotteokStall.site;
    return !SG.missions.job && !pl.veh && !SG.police.level && Math.hypot(pl.x-p.x,pl.z-p.z)<3.1 && Math.abs(pl.y-p.y)<3;
  }
  game.init=function(){
    root=$('hotteokShift');canvas=$('hotteokIron');clock=$('hotteokClock');status=$('hotteokStatus');
    tickets=$('hotteokOrders');counter=$('hotteokCount');
    slots=[...root.querySelectorAll('[data-pan]')].map((button,i)=>{
      button.onclick=()=>{if(working())act(SG.missions.job,i);};
      return {button,label:button.querySelector('strong'),state:button.querySelector('small'),meter:button.querySelector('.heat i')};
    });
    $('hotteokClose').onclick=()=>{if(working())finish(SG.missions.job);};
  };
  game.open=function(endJob){
    if(!canStart())return;
    const record=SG.missions.stats.hotteok;
    SG.hud.menu({theme:'hotteok',title:'남대문시장 호떡 철판',
      desc:'45초 동안 두 자리에서 호떡 네 장을 구워주세요. 숫자 1·2 또는 철판 버튼으로 반죽을 올리고, 뒤집고, 봉투에 담습니다.',
      items:[{label:'철판 잡기',right:'45초',sub:'한 장 '+won(price)+' · 양면을 노릇하게 구우면 장당 팁 '+won(tip),fn:()=>start(endJob)},
        {label:'골목으로 돌아가기',right:'Esc',sub:record.shifts?'최고 매출 '+won(record.best)+' · 누적 '+record.served+'장':undefined}]});
  };
  function start(endJob){
    if(!canStart())return;
    const orders=orderKinds.map(kind=>({kind,state:'waiting'}));
    const j=SG.missions.job={type:'hotteok',elapsed:0,served:0,perfect:0,orders,pans:[empty(),empty()],endJob,nextArt:0,nextHiss:1};
    SG.missions.way=null;SG.missions.gps=[];SG.missions.gpsGuide=null;SG.missions.tut.job=1;
    SG.player.frozen=true;SG.player.carry=false;SG.hud.obj(null);
    tickets.replaceChildren(...orders.map(o=>{const li=document.createElement('li');li.textContent=recipes[o.kind].name;return li;}));
    put(status,'반죽을 올리고, 양면 모두 ‘노릇!’할 때 누르면 팁을 받아요.');root.hidden=false;render(j);
  }
  function act(j,i){
    if(SG.missions.job!==j)return;
    const p=j.pans[i];
    if(p.stage==='empty'){
      const next=j.orders.find(o=>o.state==='waiting');
      if(!next)return;
      next.state='cooking';p.order=next;p.stage='first';p.touchedAt=j.elapsed;
      put(status,recipes[next.kind].name+' 반죽을 철판에 올렸어요.');SG.audio.sfx('griddleFry');
    }else if(p.stage==='burnt'){
      p.order.state='waiting';j.pans[i]=empty();put(status,'탄 호떡을 걷었어요. 새 반죽으로 다시 구워요.');SG.audio.sfx('griddleFlip');
    }else if(p.heat<ready){
      put(status,'가장자리가 아직 하얘요. 조금 더 기다리세요.');
    }else if(p.stage==='first'){
      p.firstHeat=p.heat;p.heat=0;p.stage='second';p.touchedAt=j.elapsed;
      put(status,'뒤집었어요. 뒷면도 노릇해지면 봉투에 담으세요.');SG.audio.sfx('griddleFlip');
    }else{
      const nice=isGolden(p.heat)&&isGolden(p.firstHeat);
      p.order.state='served';j.served++;if(nice)j.perfect++;
      const m=SG.missions, ledger=m.stats.hotteok;
      if(j.served===1)ledger.shifts++;
      ledger.served++;if(nice)ledger.perfect++;
      ledger.best=Math.max(ledger.best,j.served*price+j.perfect*tip);
      m.pay(price+(nice?tip:0),'호떡 판매',true);m.save();
      put(status,recipes[p.order.kind].name+' 한 장 나왔습니다!'+(nice?' 양면 노릇 · 팁 '+won(tip):''));
      SG.audio.sfx('marketPaper');j.pans[i]=empty();
      if(j.served===j.orders.length)j.closeAt=j.elapsed+1.35;
    }
    render(j);
  }
  function finish(j){
    if(SG.missions.job!==j)return;
    const pay=j.served*price, extra=j.perfect*tip, total=pay+extra, stats=SG.missions.stats.hotteok;
    root.hidden=true;SG.player.frozen=false;j.endJob();
    SG.hud.menu({theme:'hotteok',title:'호떡 장사 마감',desc:'봉투에 담은 호떡 '+j.served+' / '+j.orders.length+'장   '+won(pay)+'\n양면 노릇 팁 '+j.perfect+'장   '+won(extra)+'\n받은 돈   '+won(total),
      items:[{label:'골목으로 돌아가기',right:'Esc'},{label:'다음 주문 받기',sub:'지금까지 최고 매출 '+won(stats.best),fn:()=>start(j.endJob)}]});
  }
  function render(j){
    put(clock,j.closeAt?'완판':Math.ceil(Math.max(0,seconds-j.elapsed))+'초');put(counter,j.served+' / '+j.orders.length+'장');
    j.orders.forEach((o,i)=>{const li=tickets.children[i];if(li.dataset.state!==o.state){li.dataset.state=o.state;li.setAttribute('aria-label',recipes[o.kind].name+' '+({waiting:'대기',cooking:'굽는 중',served:'전달 완료'}[o.state]));}});
    j.pans.forEach((p,i)=>{
      const slot=slots[i], idle=p.stage==='empty', waiting=j.orders.find(o=>o.state==='waiting'), cooking=!idle&&p.stage!=='burnt';
      const done=p.heat>=ready, color=isGolden(p.heat)?'golden':p.heat>deep?'dark':done?'ready':'raw';
      const action=idle?(waiting?'반죽 올리기':'주문 대기'):p.stage==='burnt'?'탄 호떡 걷기':p.stage==='first'?'뒤집기':'봉투에 담기';
      const stage=idle?(waiting?recipes[waiting.kind].name:'남은 반죽 없음'):recipes[p.order.kind].name+' · '+(p.stage==='burnt'?'탔어요':(p.stage==='first'?'앞면':'뒷면')+' '+(color==='golden'?'노릇!':color==='dark'?'짙어요!':done?'익음':'굽는 중'));
      put(slot.label,action);put(slot.state,stage);
      slot.button.disabled=idle&&!waiting;
      const aria=(i+1)+'번 철판 · '+stage+' · '+action;
      if(slot.button.getAttribute('aria-label')!==aria)slot.button.setAttribute('aria-label',aria);
      const tone=cooking?color:p.stage;
      if(slot.button.dataset.tone!==tone)slot.button.dataset.tone=tone;
      const percent=Math.round(Math.min(1,p.heat/burnt)*100);
      if(slot.meter._value!==percent){slot.meter._value=percent;slot.meter.style.width=percent+'%';}
    });
    if(j.elapsed>=j.nextArt){
      SG.hotteokArt.draw(canvas,j.pans,j.elapsed);j.nextArt=j.elapsed+1/32;
    }
  }
  game.update=function(j,dt,last){
    j.elapsed+=dt;
    for(const p of j.pans){
      if(p.stage!=='first'&&p.stage!=='second')continue;
      p.heat+=dt/recipes[p.order.kind][p.stage];
      if(p.heat>=burnt){p.stage='burnt';put(status,'탄 호떡은 걷고 새 반죽을 올려주세요.');}
    }
    if(!last)return;
    if(SG.input.hit('KeyX') || j.elapsed>=(j.closeAt??seconds)){finish(j);return;}
    if(j.closeAt){render(j);return;}
    if(j.elapsed>=j.nextHiss){
      const frying=j.pans.filter(p=>p.stage==='first'||p.stage==='second').length;
      if(frying)SG.audio.sfx('griddleHiss',undefined,undefined,frying);
      j.nextHiss=j.elapsed+(frying===2?.8:1.1);
    }
    for(let i=0;i<slots.length;i++){
      if(SG.input.hit('Digit'+(i+1))||SG.input.hit('Numpad'+(i+1)))act(j,i);
    }
    if(SG.missions.job===j)render(j);
  };
})();
