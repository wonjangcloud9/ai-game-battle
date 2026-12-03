/* 서울 심야 택시 — 두 승강장에서 이어지는 예약 승객과 운행 일지 */
(function () {
  'use strict';
  const SG=window.SG, N=SG.nightTaxi={}, won=n=>'₩'+n.toLocaleString('ko-KR');
  const calls=[
    {id:'flowers',from:'강남역',to:'신사역',title:'마지막 꽃다발',client:'꽃집 주인',condition:'충돌 없이 도착',fault:'impacts',bonus:7000,
      hail:'신사역까지요. 뒷자리에 꽃다발을 눕혀 두었어요.',
      halfway:'졸업식에 쓸 꽃이에요. 리본만 묶으면 오늘 일도 끝나요.',thanks:'리본도 꽃잎도 그대로네요. 고맙습니다!'},
    {id:'proofs',from:'신사역',to:'압구정역',title:'첫 장이 나오기 전에',client:'제본사',condition:'지속 과속 없이 도착',fault:'speedings',bonus:8500,
      hail:'압구정역에서 동료가 교정지를 기다려요. 천천히 가도 돼요.',
      halfway:'표지에 찍힐 첫 색이 이 남색이에요. 도산대로 밤하늘 같죠?',thanks:'첫 책을 펼쳐 보는 건 늘 설레네요. 편하게 왔어요.'}
  ];
  const pairAward=12000;
  N.atStand=function(v) {
    if(!v?.spec.taxi)return null;
    return SG.city.pois.taxiStands.find(s=>calls.some(c=>c.from===s.at)
      && Math.abs(v.y-s.y)<2.5 && Math.hypot(v.x-s.rx,v.z-s.rz)<14);
  };
  function waitingHours(){const t=(SG.env.tod+SG.env.skip)%24;return t>=5&&t<20?20-t:0;}
  const km=m=>(m/1000).toFixed(1)+' km';
  N.open=function(v,stand,quoteRide,accept) {
    const M=SG.missions,H=SG.hud,log=M.stats.nightTaxi;
    if(M.job||SG.player.veh!==v||Math.abs(v.spd)>.5)return;
    const call=calls.find(c=>c.from===stand.at),dest=SG.city.pois.stations.find(s=>s.name===call.to);
    const quote=dest&&quoteRide(stand.rx,stand.rz,stand.y,dest);
    const wait=waitingHours(), fare=quote?.fare||0, count=calls.filter(c=>log[c.id]?.count).length;
    const items=[{label:wait?'20:00까지 승강장에서 대기':call.title+' · 예약 받기',
      sub:wait?'시간을 앞당겨 심야 배차를 엽니다.':call.client+' 탑승 · '+call.condition+' +'+won(call.bonus),
      right:wait?'근무 준비':won(fare),off:!quote,
      fn:()=>{
        if(wait){
          const E=SG.env, hour=E.tod+E.skip+wait;
          E.day+=Math.floor(hour/24);E.tod=20;E.skip=0;E.apply();M.save();
          N.open(v,stand,quoteRide,accept);return true;
        }
        accept(v,stand,call,quote);
      }}];
    const other=calls.find(c=>c!==call),next=SG.city.pois.taxiStands.find(s=>s.at===other.from);
    if(next)items.push({label:other.from+' 승강장 길찾기',sub:other.title+' · '+other.from+' → '+other.to,right:'지도',fn:()=>M.setWaypoint(next.rx,next.rz,next.name,8)});
    for(const c of calls){
      const entry=log[c.id];if(!entry?.count)continue;
      const lastAward=Number.isFinite(entry.lastBonus)?' · 요청 수당 '+won(entry.lastBonus):'';
      items.push({label:c.title+' · '+entry.count+'회 운행',sub:c.from+' → '+c.to+' · 최근 '+km(entry.meters)+' · '+won(entry.total)+lastAward,right:entry.bestBonus?'요청 달성 기록':'운행 기록',off:true});
    }
    items.push({label:'수첩 덮기',right:'Esc'});
    H.menu({theme:'night-taxi',title:'심야 승차일지',desc:stand.at+' → '+call.to+'  ·  '+(quote?km(quote.length)+' / 기본 '+won(fare):'연결된 도로를 찾는 중')+
      '\n'+call.client+'의 예약 · '+call.condition+' +'+won(call.bonus)+'\n20:00–05:00 접수 · 두 노선 첫 완주 '+won(pairAward)+' ('+count+'/2)',items});
  };
  N.begin=function(j){SG.hud.sub(j.call.client,j.call.hail,5);};
  N.update=function(j){
    if(!j.heardStory&&j.care.meters>=j.len*.45){j.heardStory=true;SG.hud.sub(j.call.client,j.call.halfway,5);}
  };
  N.finish=function(j,tip){
    const M=SG.missions,H=SG.hud,c=j.call,log=M.stats.nightTaxi,history=log[c.id];
    const bonus=j.care[c.fault]===0?c.bonus:0;
    const firstPair=!history?.count&&calls.every(k=>k===c||log[k.id]?.count>0);
    const total=j.fare+tip+bonus+(firstPair?pairAward:0),meters=Math.round(j.care.meters);
    j.receipt={from:c.from,to:c.to,meters,impacts:j.care.impacts,speedings:j.care.speedings,fare:j.fare,tip,requestBonus:bonus,pairBonus:firstPair?pairAward:0,total};
    j.rides=1;j.earned=total;
    log[c.id]={count:(history?.count||0)+1,bestBonus:Math.max(history?.bestBonus||0,bonus),lastBonus:bonus,total,meters};
    M.stats.taxi++;M.pay(total,'심야 예약 운임',true);
    H.banner(c.to+' · '+won(total),'기본 '+won(j.fare)+' · 팁 '+won(tip)+' · 요청 '+won(bonus)+(firstPair?' · 두 노선 +'+won(pairAward):''),7,'#ffd794');
    H.sub(c.client,bonus?c.thanks:'여기서 내릴게요. 늦은 시간까지 고생하세요.',4.5);
    const remaining=calls.find(k=>!log[k.id]?.count);
    if(remaining) {
      const stand=SG.city.pois.taxiStands.find(s=>s.at===remaining.from);
      if(stand&&!M.way)M.setWaypoint(stand.rx,stand.rz,stand.name,8);
      H.tip('다음 예약은 '+remaining.from+' 택시 승강장에서 B',6);
    }
    return total;
  };
})();
