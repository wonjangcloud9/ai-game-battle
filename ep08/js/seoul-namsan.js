/* 남산 정상. 승강장과 봉수대·쉼터는 서울 지도 외곽선을 사용한다.
   원자료에서 생략된 보행길과 전망 데크는 지형과 건물 사이로 연결한 게임용 시설이다. */
(function(){
  'use strict';
  const SG=window.SG, C=SG.city, W=SG.world, T=SG.tex, map=window.SEOUL_MAP;
  const N=SG.namsan={}, point=(id,name,x,z)=>({id,name,x,z}), xy=p=>[p.x,p.z];
  N.tower=point('tower','N서울타워',899,1619);
  N.beacon=point('beacon','목멱산 봉수대',852,1534);
  N.view=point('view','시티뷰 전망쉼터',922,1467.8);
  const destinations=new Map(), edges=[], neighbors=new Map(), summits=[];
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  function link(points,summit){
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      for(const p of [a,b])if(!neighbors.has(p))neighbors.set(p,[]);
      neighbors.get(a).push(b); neighbors.get(b).push(a);
      const edge={a,b,summit};edges.push(edge);
      if(summit)summits.push(edge);
    }
  }
  N.plan=function(cable,station){
    N.lower=Object.assign(cable.lo,{id:'lower',name:'남산 케이블카 하부승강장'});
    N.upper=Object.assign(cable.up,{id:'upper',name:'남산 케이블카 상부승강장'});
    N.station=point('station','명동역 출입구',station.x+station.nx*.6,station.z+station.nz*.6);
    const upper=xy(N.upper),lower=xy(N.lower),town=xy(N.station),beacon=xy(N.beacon),tower=xy(N.tower),view=xy(N.view);
    const ridge=[upper,[819,1487],[828,1484],[837,1498],[845,1512],[847,1525],beacon,[854,1548],[866,1558],[879,1575],[889,1596],tower];
    const lookout=[beacon,[867,1525],[881,1507],[900,1491],[913,1478],[913,1470],view];
    const approach=[town,[738.7,605.55],[720.85,661.65],[710.65,687.15],
      [710.65,707.55],[708.1,710.1],[687.7,715.2],[682.6,712.65],[677.5,717.75],[654.55,740.7],
      [618.85,786.6],[608.65,809.55],[590.8,807],[580.6,819.75],[572.95,837.6],[572.95,901.35],
      [575.5,903.9],[578.05,934.5],[578.05,965.1],[560.2,1003.35],lower];
    for(const [site,node,summit] of [[N.beacon,beacon,true],[N.tower,tower,true],[N.upper,upper,true],[N.view,view,true],[N.station,town,false],[N.lower,lower,false]]){
      site.node=node;site.summit=summit;destinations.set(site.name,site);
    }
    N.paths=[ridge,lookout];
    link(ridge,true);link(lookout,true);link(approach,false);
  };
  N.site=name=>destinations.get(name);
  N.cityTransfer=function(player,destination,money,route){
    const town=C.pois.stations.find(s=>s.name==='명동역'), x=player.x,z=player.z;
    if(player.veh){
      const path=route(town.rx,town.rz);
      return {path,guide:{kind:'dropoff',label:'명동역 도로변 · 정차 후 F 하차',note:'남산 방면 도보 환승',x:town.rx,z:town.rz,icon:'station'}};
    }
    const railFare=SG.rail.fare, walk=Math.hypot(x-town.x,z-town.z)<540||money<railFare+(destination.summit?2000:0);
    // 가까운 연결역부터 길을 찾는다. 명동역 생활권에서는 지하철 없이 도보길로 연결한다.
    const stops=walk?[town]:[...C.pois.stations].sort((a,b)=>Math.hypot(x-a.x,z-a.z)-Math.hypot(x-b.x,z-b.z));
    for(const stop of stops){
      const end=[stop.x+stop.nx*.65,stop.z+stop.nz*.65],d=Math.hypot(x-end[0],z-end[1]);
      let path=SG.metroExits.approach(x,z,stop);
      if(!path.length && d<38 && canJoin(x,z,end))path=[[x,z],end];
      if(!path.length)path=route(...end);
      if(!path.length)continue;
      const guide=stop===town?
        {kind:'approach',label:'명동역 출입구 · 하부승강장 방면',note:'남산 케이블카까지 도보'}:
        {kind:'subway',label:stop.name+' · E → 명동역 (₩'+railFare.toLocaleString('ko-KR')+')',note:'명동역에서 내려 남산 방면으로'};
      return {path,guide:{...guide,x:end[0],z:end[1],icon:'station'}};
    }
    return {path:[],guide:{kind:'approach',label:'명동역 출입구에서 남산 방면',note:'가까운 도로에서 길안내 재개',x:N.station.x,z:N.station.z,icon:'station'}};
  };
  function project(x,z,a,b){
    const dx=b[0]-a[0],dz=b[1]-a[1],f=SG.clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);
    return [a[0]+dx*f,a[1]+dz*f];
  }
  function canJoin(x,z,q){
    const d=Math.hypot(q[0]-x,q[1]-z),steps=Math.max(1,Math.ceil(d/.4));let prev=C.groundY(x,z);
    for(let i=1;i<=steps;i++){
      const f=i/steps,xx=x+(q[0]-x)*f,zz=z+(q[1]-z)*f,y=C.groundY(xx,zz,prev+.7);
      if(Math.abs(y-prev)>.7||C.isWater(xx,zz)||C.pushOut(xx,zz,.40,y+.4,y+1.72))return false;
      prev=y;
    }
    return true;
  }
  function onward(node,from,goal){
    if(node===goal)return [node];
    for(const next of neighbors.get(node))if(next!==from){
      const rest=onward(next,node,goal);if(rest)return [node,...rest];
    }
  }
  N.path=function(x,z,id){
    const target=N[id];if(!target?.node)return [];
    if(target.summit?(x<782||x>961||z<1432||z>1654):(x<524||x>784||z<544||z>1049))return [];
    let nearest=null,range=target.summit?30:12;
    for(const {a,b,summit} of edges){
      if(summit!==target.summit)continue;
      const q=project(x,z,a,b),d=Math.hypot(x-q[0],z-q[1]);
      if(d<range&&canJoin(x,z,q)){nearest={q,a,b};range=d;}
    }
    if(!nearest)return [];
    const {q,a,b}=nearest,tail=onward(a,b,target.node)||onward(b,a,target.node);
    const line=[[x,z],q,...tail];
    return line.filter((v,i)=>!i||dist(line[i-1],v)>.015);
  };
  function deckLevel(x,z){
    if(x<913.9||x>927.9||z<1463||z>1470.65)return null;
    const top=C.terrainY(922,1470.55)+.20;
    if(x>=918)return top;
    if(z<1467.2)return null;
    const ground=C.terrainY(x,z)+.10;
    return SG.lerp(ground,top,(x-913.9)/4.1);
  }
  N.surfaceY=function(x,z,ground,yRef){
    const y=deckLevel(x,z);
    return y===null||(yRef!==undefined&&yRef<y-.65)?ground:Math.max(ground,y);
  };
  // 정상에서 실제 도심을 볼 수 있는 작은 틈을 남긴다. 등산로 밖 산림은 그대로 자란다.
  const views=[[N.view,2756.6,-75.1,65],[N.beacon,-2.6,-55.3,82],[N.tower,902.7,1639.3,30]];
  N.clearOfTrail=function(x,z,size){
    if(x<756||x>982||z<1391||z>1655)return false;
    for(const {a,b} of summits){const p=project(x,z,a,b);if(Math.hypot(x-p[0],z-p[1])<2.2+size*2.2)return true;}
    if(Math.hypot(x-922,z-1467.8)<14||Math.hypot(x-841,z-1541)<14)return true;
    for(const [p,tx,tz,reach] of views){
      const len=Math.hypot(tx-p.x,tz-p.z),dx=(tx-p.x)/len,dz=(tz-p.z)/len,ex=x-p.x,ez=z-p.z,t=ex*dx+ez*dz;
      if(t>0&&t<reach&&Math.abs(ex*dz-ez*dx)<size*2.4+1+t*.12)return true;
    }
    return false;
  };
  const land=(x,z)=>C.terrainY(x,z);
  // 25m 격자 지형을 따라 포장·가장자리까지 개별 높이를 맞춘다.
  function paving(a,b){
    const length=dist(a,b),dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length,count=Math.ceil(length/1.65);
    const pt=(s,off)=>{const x=a[0]+dx*s-dz*off,z=a[1]+dz*s+dx*off;return [x,land(x,z)+.13,z];};
    for(let k=0;k<count;k++){
      const lo=k/count*length,hi=(k+1)/count*length;
      const g=W.chunk(a[0]+dx*lo,a[1]+dz*lo,'detail');
      function band(u,v,mat,col){const q=[pt(lo,u),pt(lo,v),pt(hi,v),pt(hi,u)];g.lay(mat).c(col).quad(...q[0],...q[1],...q[2],...q[3],u*.45,lo*.45,v*.45,hi*.45);}
      band(-1.60,-1.39,T.L.concrete,0xaaa69a);band(-1.39,1.39,T.L.pave,k%3?0xc6c3b1:0xc3bfac);band(1.39,1.60,T.L.concrete,0xaaa69a);
      for(const side of [-1.60,1.60]){
        const p=pt(lo,side),q=pt(hi,side);
        g.solid(0x9b9688).quad(p[0],p[1]-.72,p[2],q[0],q[1]-.72,q[2],...q,...p);
      }
    }
  }
  function marker(site,x,z,yaw,kind,sub){
    const y=land(x,z),g=W.chunk(x,z,'detail').at(x,y,z,yaw);
    g.solid(0x384745).cbox(-.74,-.15,0,.12,2.3,.12).cbox(.74,-.15,0,.12,2.3,.12);
    g.solid(0x6a6960).cbox(0,1.02,0,1.80,1.13,.12);
    const sign=T.plain('h','namsan_'+kind,site.name,'#304e42','#fff4de',sub);
    W.sign(g,sign,0,1.12,.075,1.69,.92,0,1,SG.MODE.SIGN);
    g.reset();C.addCyl(x,z,.21,y+.1,y+2.14);
  }
  function lamps(){
    for(const [x,z] of [[832.5,1487],[845.7,1508],[847.2,1529.3],[859.1,1554.7],[880.9,1573.5],[891.7,1597.2],[900.8,1615],
      [864.4,1529],[883.4,1506.4],[906.5,1480.0]]){
      const y=land(x,z),g=W.chunk(x,z,'detail');
      g.solid(0x455451).cyl(x,y-.16,z,.12,.94,8,.10).cyl(x,y+.78,z,.19,.07,8);
      g.lay(0,SG.MODE.LAMP).c(0xffe2a3).cyl(x,y+.84,z,.12,.12,8);
      g.solid(0x5e6258).prism(x,y+.96,z,.20,.10,8,.11);W.glow.push(x,y+.9,z,2.6,255,217,155,0);
    }
  }
  function beaconSite(){
    const b=map.buildings.find(b=>b.n==='남산공원 남산봉수대'),y=C.buildingBase(b),x=841.1,z=1541.0;
    const g=W.chunk(x,z,'landmark').at(x,y,z,-Math.atan2(2.60,16.40));
    // 원자료의 동서로 긴 석단을 따라 자연석 단과 다섯 개의 돌 연조를 쌓는다.
    const stones=[0x9f9c8c,0xc2bdab,0x9a9585,0xb0ad9b,0xbcb9a7];
    g.solid(0x85816f).cbox(0,-3.1,0,16.4,4.7,4.62);
    for(let row=0;row<4;row++)for(const side of [-1,1]){
      const low=-.33+row*.51;
      for(let pos=-8.2-(row%2)*.77,index=0;pos<8.2;pos+=1.54,index++){
        const l=Math.max(-8.2,pos+.017),r=Math.min(8.2,pos+1.51);if(r<=l)continue;
        g.solid(stones[(index+row*3)%stones.length]).box(l,low,side*2.32-.06,r,low+.47,side*2.32+.06);
      }
    }
    g.solid(0xb7b19d).cbox(0,1.68,0,16.7,.24,4.87);
    for(let i=0;i<5;i++){
      const px=(i-2)*3.03;
      g.solid(0x9d9481).prism(px,1.92,0,1.37,.40,14,1.22);
      for(let row=0;row<5;row++){
        const r=1.21-row*.095;
        g.solid(stones[(row+i)%5]).prism(px,2.32+row*.32,0,r,.315,14,r-.083,row*.15);
      }
      g.solid(0x847d6a).cyl(px,3.9,0,.79,.20,16,.74);
      g.solid(0x353831).cyl(px,4.101,0,.49,.008,16);
      g.solid(0x42433b).cbox(px,2.05,1.09,.41,.37,.14);
    }
    g.reset();
  }
  function viewDeck(){
    const x0=918,x1=927.9,z0=1463,z1=1470.65,y=deckLevel(922,1467.8),g=W.chunk(x0,z0,'detail');
    const cols=[0x9e7955,0xb28b63,0xa5815c];
    g.solid(0x716452).box(x0,y-.36,z0,x1,y-.13,z1);
    for(let x=x0,i=0;x<x1;x+=.3,i++)g.solid(cols[i%3]).box(x,y-.13,z0,Math.min(x1,x+.287),y,z1);
    for(let x=913.9,k=0;x<918;x+=.287,k++){
      const end=Math.min(x+.28,918),q=[[x,1467.20],[x,z1],[end,z1],[end,1467.20]].map(([px,pz])=>[px,deckLevel(px,pz)+.01,pz]);
      g.solid(cols[k%3]).quad(...q[0],...q[1],...q[2],...q[3]);
    }
    function rail(ax,az,bx,bz){
      const n=Math.ceil(Math.hypot(bx-ax,bz-az)/1.85);
      for(let i=0;i<=n;i++){
        const x=ax+(bx-ax)*i/n,z=az+(bz-az)*i/n,bottom=land(x,z)-.28;
        g.solid(0x595b51).cbox(x,bottom,z,.14,y+1.13-bottom,.14);
      }
      for(const h of [.35,.66,1.11])g.solid(h>1?0x927e65:0x566360).beam(ax,y+h,az,bx,y+h,bz,h>1?.11:.047);
      C.addBox(Math.min(ax,bx)-.08,Math.min(az,bz)-.08,Math.max(ax,bx)+.08,Math.max(az,bz)+.08,y-.45,y+1.12);
    }
    rail(x0,z0,x1,z0);rail(x1,z0,x1,z1);rail(x0,z0,x0,1466.8);
    const yaw=Math.atan2(2756.6-926,-75.1-1465);
    const instrument=(x,z)=>{
      g.at(x,y,z,yaw).solid(0x687471).cyl(0,0,0,.34,.1,12).cyl(0,.1,0,.082,.98,10);
      for(const s of [-1,1])g.solid(0x506b69).beam(s*.095,1.27,-.20,s*.095,1.305,.29,.10)
        .solid(0x344f54).cbox(s*.095,1.25,-.22,.14,.10,.05);
      g.solid(0x8a9389).cbox(0,1.08,0,.29,.16,.15).reset();
      C.addCyl(x,z,.29,y,y+1.40);
    };
    instrument(925.72,1464.7);
  }
  N.build=function(){
    for(const {a,b} of summits)paving(a,b);
    beaconSite();viewDeck();lamps();
    marker(N.beacon,855.8,1533.7,-1.65,'beacon','NAMSAN  ·  봉수대');
    marker(N.view,915.2,1472,-2.6,'view','CITY VIEW  ·  남산');
    marker({name:'남산 정상길'},818.2,1486.4,.2,'summit','봉수대  ·  N서울타워');
    marker(N.tower,901.9,1619.3,-1.6,'tower','정상 광장  ·  NAMSAN');
    for(const s of [N.tower,N.beacon,N.view])s.y=C.groundY(s.x,s.z);
  };
})();
