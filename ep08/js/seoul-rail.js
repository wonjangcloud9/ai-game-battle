/* 서울 도심 역 사이의 실제 정차 순서와 환승. 운임과 소요 분은 게임 안에서 사용한다. */
(function () {
  'use strict';
  const SG=window.SG;
  // 서울시 공개 노선도 https://english.seoul.go.kr/wp-content/uploads/2025/09/route-map.pdf
  // 지상 출구가 있는 역들을 연결하는 구간. 같은 이름의 역에서만 갈아탈 수 있다.
  const corridors=[
    ['1호선','#25519a','노량진 용산 남영 서울 시청 종각 종로3가 종로5가 동대문 동묘앞'],
    ['2호선','#1aa05a','시청 을지로입구 을지로3가 을지로4가 동대문역사문화공원 신당 상왕십리 왕십리 한양대 뚝섬 성수 건대입구 구의 강변 잠실나루 잠실 잠실새내 종합운동장 삼성 선릉 역삼 강남 교대 서초 방배 사당 낙성대 서울대입구 봉천 신림 신대방 구로디지털단지 대림 신도림 문래 영등포구청 당산 합정 홍대입구 신촌 이대 아현 충정로 시청'],
    ['3호선','#ee913d','경복궁 안국 종로3가 을지로3가 충무로 동대입구 약수 금호 옥수 압구정 신사 잠원 고속터미널 교대'],
    ['4호선','#36a5d4','동대문 동대문역사문화공원 충무로 명동 회현 서울 숙대입구 삼각지 신용산 이촌 동작 총신대입구(이수) 사당'],
    ['5호선','#9066ae','공덕 애오개 충정로 서대문 광화문 종로3가 을지로4가 동대문역사문화공원 청구 신금호 행당 왕십리'],
    ['6호선','#af794d','합정 상수 광흥창 대흥 공덕 효창공원앞 삼각지 녹사평 이태원 한강진 버티고개 약수 청구 신당 동묘앞'],
    ['경의중앙선','#77bba8','공덕 효창공원앞 용산 이촌 서빙고 한남 옥수 응봉 왕십리'],
    ['신분당선','#bc4051','신사 논현 신논현 강남']
  ];
  const bridgeSections=[
    ['용산역','노량진역','한강철교'],['이촌역','동작역','동작대교'],['옥수역','압구정역','동호대교'],
    ['강변역','잠실나루역','잠실철교'],['당산역','합정역','당산철교']
  ];
  const network=new Map();
  function link(from,to,service,bridge) {
    if(!network.has(from))network.set(from,[]);
    network.get(from).push({to,service,bridge});
  }
  for(const [name,color,sequence] of corridors){
    const service={name,color};
    const stations=sequence.split(' ').map(s=>s+'역');
    for(let i=1;i<stations.length;i++){
      const a=stations[i-1],b=stations[i];
      const section=bridgeSections.find(([p,q])=>(a===p&&b===q)||(a===q&&b===p));
      const bridge=section?section[2]:null;
      link(a,b,service,bridge);link(b,a,service,bridge);
    }
  }
  function linesAt(station) {
    return [...new Set((network.get(station)||[]).map(edge=>edge.service))];
  }
  function itinerary(last) {
    const steps=[];
    for(let p=last;p.prev;p=p.prev)steps.push(p);
    steps.reverse();
    const legs=[];
    for(const step of steps){
      let leg=legs.at(-1);
      if(!leg || leg.line!==step.edge.service.name){
        const {name,color}=step.edge.service;
        leg={line:name,color,stops:[step.prev.at],direction:step.at+' 방면',bridges:[]};
        legs.push(leg);
      }
      leg.stops.push(step.at);leg.bridges.push(step.edge.bridge);
    }
    return {legs,stops:steps.length,transfers:legs.length-1,minutes:last.cost+2};
  }
  function route(from,to) {
    if(!network.has(from)||!network.has(to)||from===to)return null;
    // 같은 역이라도 도착한 노선에 따라 다음 구간의 환승 시간이 달라진다.
    const start={at:from,edge:null,prev:null,cost:0};
    const queue=[start], best=new Map();
    while(queue.length){
      queue.sort((a,b)=>b.cost-a.cost);
      const here=queue.pop();
      if(here.at===to)return itinerary(here);
      if(here.edge && here.cost!==best.get(here.at+'|'+here.edge.service.name))continue;
      for(const edge of network.get(here.at)){
        const changing=here.edge && here.edge.service!==edge.service;
        const cost=here.cost+2+(changing?5:0);
        const key=edge.to+'|'+edge.service.name;
        if(cost>=(best.get(key)??Infinity))continue;
        best.set(key,cost);queue.push({at:edge.to,edge,prev:here,cost});
      }
    }
    return null;
  }
  SG.rail={fare:1400,route,linesAt,stationNames:[...network.keys()]};
})();
