/* 청계천 실측 물길 위의 산책로. 두 도로교 사이의 보행교 위치는 공단의 모전교~광통교 거리로 보간했다. */
(function () {
  'use strict';
  const SG=window.SG,C=SG.city,W=SG.world,T=SG.tex;
  const S=SG.stream={}, ring=window.SEOUL_MAP.water.find(r=>r.n==='청계천' && r.role==='outer').p;
  const base=(x,z)=>C.terrainY(x,z)+.1;
  function banks(x) {
    const z=[];
    for(let i=1;i<ring.length;i++){
      const a=ring[i-1],b=ring[i];
      if((a[0]<x)!==(b[0]<x))z.push(-a[1]-(x-a[0])*(b[1]-a[1])/(b[0]-a[0]));
    }
    return z.sort((a,b)=>a-b);
  }
  const bank=(x,side=0)=>banks(x)[side]+(side?2.8:-2.8);
  const site=(id,name,x,side=0)=>({id,name,x,z:bank(x,side)});
  S.access=site('access','모전교 북안 입구',132);
  S.entry=site('entry','청계천 소리수첩 안내대',140);
  S.spots=[site('water','모전교 물소리',180),site('stone','광통교 돌울림',268,1),site('birds','광교 버들쉼터',390)];
  const [north,south]=banks(268);
  const bridge=S.bridge={id:'bridge',name:'광통교',x:268,z:(north+south)/2};
  const deck=base(bridge.x,bridge.z)+.82, halfWidth=6.4, stoneHeight=.18;
  // 물가의 돌다리는 일정한 높이의 판석과 양단 네 단으로 이어진다.
  const stairStart=2.48,stairRun=.58, bridgeEnd=stairStart+stairRun*4;
  // 다리 중심선은 물길의 양안을 직각으로 잇는다.
  const yaw=-Math.atan((bank(269)-bank(267))/2),co=Math.cos(yaw),si=Math.sin(yaw);
  const local=(x,z)=>{const dx=x-bridge.x,dz=z-bridge.z;return [dx*co-dz*si,dx*si+dz*co];};
  const world=(x,z)=>[bridge.x+x*co+z*si,bridge.z-x*si+z*co];
  function bridgeLevel(z){return deck-Math.max(0,Math.ceil((Math.abs(z)-stairStart)/stairRun))*stoneHeight;}
  S.deckY=function(x,z,yRef){
    if(Math.abs(x-bridge.x)>8||Math.abs(z-bridge.z)>6)return null;
    const [lx,lz]=local(x,z);
    if(Math.abs(lx)>halfWidth||Math.abs(lz)>bridgeEnd)return null;
    const y=bridgeLevel(lz);
    // 구조대와 물속 물체는 상판 바로 아래를 통과할 수 있다.
    return yRef!==undefined && yRef<y-.63 ? null:y;
  };
  S.contains=(x,z)=>{
    if(x<130||x>403||z> -305||z< -357)return false;
    const [a,b]=banks(x);return z>=a-8 && z<=b+5;
  };
  const xy=p=>[p.x,p.z], sites=[S.access,S.entry,...S.spots,bridge];
  const n=site('north','광통교 북단',268), s=S.spots[1];
  const routes=[
    [xy(S.access),xy(S.entry),xy(S.spots[0]),[229,bank(229)],xy(n),[279.4,bank(279.4)],xy(S.spots[2]),[398,bank(398)]],
    [[244,bank(244,1)],xy(s),[281,bank(281,1)]],
    [xy(n),xy(bridge),xy(s)]
  ];
  S.paths=routes;
  // 산책로 좌표를 그래프로 공유해 수면을 가로지르는 지름길 대신 다리를 통과한다.
  const edges=[],nodes=new Map(),graph=new Map();
  const nodeFor=p=>{const key=p.join(',');if(!nodes.has(key)){nodes.set(key,p);graph.set(p,[]);}return nodes.get(key);};
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  for(const route of routes)for(let i=1;i<route.length;i++){
    const a=nodeFor(route[i-1]),b=nodeFor(route[i]);edges.push([a,b]);graph.get(a).push(b);graph.get(b).push(a);
  }
  function walkableJoin(a,b){
    const steps=Math.max(1,Math.ceil(dist(a,b)/.45));let y=C.groundY(...a);
    for(let i=0;i<=steps;i++){
      const t=i/steps,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t,ground=C.groundY(x,z,y+.7);
      if(Math.abs(ground-y)>.77 || (C.isWater(x,z)&&ground<C.waterHeight(x,z)) || C.pushOut(x,z,.42,ground+.2,ground+1.72))return false;
      y=ground;
    }
    return C.rayHit(a[0],C.groundY(...a)+.9,a[1],b[0],y+.9,b[1])===1;
  }
  function project(a,b,x,z){
    const dx=b[0]-a[0],dz=b[1]-a[1],t=SG.clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);
    return [a[0]+dx*t,a[1]+dz*t];
  }
  S.path=function(x,z,id){
    const target=sites.find(p=>p.id===id||p.name===id);if(!target)return [];
    if(x<110||x>421||z< -370||z> -290)return [];
    const src=[x,z],dst=nodes.get(xy(target).join(','));
    let nearest=null,gap=15;
    for(const [a,b] of edges){
      const p=project(a,b,x,z),d=dist(src,p);
      if(d<gap && walkableJoin(src,p)){
        nearest={p,a,b}; gap=d;
      }
    }
    if(!nearest)return [];
    // 교차점과 두 강변길이 이루는 트리에서는 목적지까지 한 가지 길만 있다.
    function routeFrom(node,prev){
      if(node===dst)return [node];
      for(const next of graph.get(node))if(next!==prev){const path=routeFrom(next,node);if(path)return [node,...path];}
    }
    const options=[routeFrom(nearest.a,nearest.b),routeFrom(nearest.b,nearest.a)].filter(Boolean);
    const path=[src,nearest.p,...options[0]];
    return path.filter((p,i)=>!i||dist(p,path[i-1])>.02);
  };
  const access=xy(S.access);
  const approaches=[
    // 시청역: 세종대로20길 남측 보도, 무교로 교차로, 모전교 동측 보도, 북안 입구.
    [[-2.46,-105.06],[101,-104],[111.8,-104],[112,-118],[114.93,-176],[102.33,-176],
      [104,-207.9],[106.4,-321],[119.8,-321],[119.9,-335.3],[120.9,-352],access],
    // 광화문역: 세종대로 서측 보도에서 광화문사거리 남쪽으로 건너 청계광장을 거친다.
    [[-80.58,-625.92],[-81.6,-622],[-81.7,-598],[-89.9,-480],[-90.7,-446],[-61,-446],[-61,-408],
      [-52.2,-395],[-45,-384],[-22,-379],[-22,-366.9],[19,-364.2],[48,-360],
      [76,-356.6],[100,-353.5],[123,-351.25],access]
  ];
  // 청계광장 서단의 나선 조형물 옆. 시청에서는 세종대로 동쪽 보도를 따라 북상한다.
  const plaza=[-24.39,-359.3];
  const plazaWalks=[
    {station:'시청역 출입구',points:[[-2.46,-103.06],[-4,-104],[-25,-104],[-25,-116],[-31,-131],
      [-34,-227],[-34,-233],[-28,-332],[-25,-335],[-25,-344],[-22,-356],plaza]},
    {station:'광화문역 출입구',points:[[-82.58,-625.87],...approaches[1].slice(0,11),[-22,-360],plaza]}
  ];
  S.plazaPath=function(x,z,target){
    const toPlaza=target.name==='청계광장';
    if(!toPlaza && !plazaWalks.some(route=>route.station===target.name))return [];
    if(x< -106||x>12||z< -641||z> -90)return [];
    const src=[x,z];let best=null,gap=8;
    for(const {station,points} of plazaWalks){
      if(!toPlaza && target.name!==station)continue;
      for(let i=1;i<points.length;i++){
        const p=project(points[i-1],points[i],x,z),d=dist(src,p);
        if(d>=gap||!walkableJoin(src,p))continue;
        gap=d;best=[src,p,...(toPlaza?points.slice(i):points.slice(0,i).reverse())];
      }
    }
    if(!best)return [];
    best[best.length-1]=[target.x,target.z];
    return best.filter((p,i)=>!i||dist(p,best[i-1])>.04);
  };
  S.approachPath=function(x,z,targetId){
    if(x< -103||x>142||z< -639||z> -94)return [];
    if(S.contains(x,z)){
      const promenade=S.path(x,z,targetId);
      if(promenade.length)return promenade;
    }
    const src=[x,z];let nearest=null,gap=6;
    for(const route of approaches)for(let i=1;i<route.length;i++){
      const join=project(route[i-1],route[i],x,z),d=dist(src,join);
      if(d<gap && walkableJoin(src,join)){gap=d;nearest={route,i,join};}
    }
    if(!nearest)return [];
    const tail=S.path(...access,targetId);
    if(!tail.length)return [];
    const path=[src,nearest.join,...nearest.route.slice(nearest.i),...tail.slice(1)];
    return path.filter((p,i)=>!i||dist(p,path[i-1])>.02);
  };

  function pave(side,begin,end){
    const outward=side?1:-1;
    const edge=(x,offset)=>{const z=banks(x)[side]+outward*offset;return [x,base(x,z)+.025,z];};
    const xs=[begin,end,...ring.map(p=>p[0]).filter(x=>x>begin&&x<end)];
    for(let x=begin+3;x<end;x+=3)xs.push(x);xs.sort((a,b)=>a-b);
    for(let i=1;i<xs.length;i++){
      const a=xs[i-1],b=xs[i];if(b-a<.01)continue;
      const g=W.chunk(a,bank(a,side),'detail');
      function band(inner,outer,layer,col,uv){
        const q=[edge(a,inner),edge(b,inner),edge(b,outer),edge(a,outer)];
        if(side)q.reverse();
        g.lay(layer).c(col).quad(...q[0],...q[1],...q[2],...q[3],a/uv,inner/uv,b/uv,outer/uv);
      }
      band(.05,1.05,T.L.concrete,0xa89b82,2.1);
      band(1.05,1.3,T.L.concrete,0xe4ceb0,2.1);
      band(1.3,side?4.15:5.1,T.L.pave,0xcac1ac,3.5);
      band(side?4.15:5.1,side?4.35:5.4,T.L.concrete,0x998e79,2.1);
      const p=edge(a,.05),q=edge(b,.05);
      g.lay(T.L.rock).c(0x9a927e).wall2(p[0],p[2],q[0],q[2],Math.min(p[1],q[1])-1.1,Math.max(p[1],q[1]),0,(b-a)/1.4,0,1);
      const r=edge(a,side?4.35:5.4),s=edge(b,side?4.35:5.4);
      g.lay(T.L.rock).c(0x948b75).wall2(r[0],r[2],s[0],s[2],Math.min(r[1],s[1])-2.35,Math.max(r[1],s[1]),0,(b-a)/1.4,0,2);
    }
  }
  function railing(begin,end){
    for(let x=begin;x<end;x+=2.5){
      const x2=Math.min(end,x+2.5),z=banks(x)[0]-.65,z2=banks(x2)[0]-.65;
      const y=base(x,z),y2=base(x2,z2),g=W.chunk(x,z,'detail');
      g.solid(0x425b55).cyl(x,y,z,.052,.91,7).beam(x,y+.46,z,x2,y2+.46,z2,.046);
      g.solid(0xa98865).beam(x,y+.9,z,x2,y2+.9,z2,.105);
      C.addPolygon([[x,z-.06],[x2,z2-.06],[x2,z2+.06],[x,z+.06]],Math.min(y,y2)-.1,Math.max(y,y2)+.94);
      if(x2===end)g.solid(0x425b55).cyl(x2,y2,z2,.052,.91,7);
    }
  }
  function bridgeBuild(){
    const g=W.chunk(bridge.x,bridge.z,'city').at(bridge.x,deck,bridge.z,yaw);
    for(const sign of [-1,1]){
      for(let k=0;k<4;k++){
        const a=stairStart+k*stairRun,b=a+stairRun,h=-(k+1)*stoneHeight;
        g.lay(T.L.concrete).c(k%2?0xb0a48d:0xc3b69e).box(-halfWidth,h-.25,Math.min(sign*a,sign*b),halfWidth,h,Math.max(sign*a,sign*b));
      }
    }
    // 편평한 장대석·귀틀석과 판석을 직접 그린다. 교대와 교각은 물살 방향으로 길다.
    for(const z of [-2.25,0,2.25]){
      g.lay(T.L.rock).c(0x91856e).box(-halfWidth+.1,-2.4,z-.29,halfWidth-.1,-.35,z+.29);
      g.lay(T.L.concrete).c(0xb3a48b).box(-halfWidth-.05,-.64,z-.43,halfWidth+.05,-.36,z+.43);
    }
    g.lay(T.L.rock).c(0xa79b83).box(-halfWidth,-.40,-stairStart,halfWidth,-.09,stairStart);
    const cols=8,rows=4;
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const x=-halfWidth+i*2*halfWidth/cols,z=-stairStart+j*2*stairStart/rows;
      g.lay(T.L.concrete).c([0xc1b69e,0xcfc3aa,0xb6aa91][(i*7+j)%3]).box(x,-.10,z,x+2*halfWidth/cols-.018,0,z+2*stairStart/rows-.018);
    }
    for(const side of [-1,1]){
      const x=side*(halfWidth-.16);
      for(const z of [-2.4,-.8,.8,2.4]){
        g.lay(T.L.rock).c(0xb5a992).cbox(x,-.03,z,.36,.93,.38);
        g.solid(0xcac0ab).prism(x,.9,z,.244,.11,8,.16);
      }
      g.lay(T.L.concrete).c(0xbbaf99).cbox(x,.56,0,.24,.19,4.8);
      const poly=[[x-.19,-2.55],[x+.19,-2.55],[x+.19,2.55],[x-.19,2.55]].map(p=>world(...p));
      C.addPolygon(poly,deck-.4,deck+1);
      // 돌난간 아래에 설치한 은은한 수면 조명.
      const [wx,wz]=world(x+side*.12,0);
      g.lay(0,SG.MODE.LAMP).c(0xffcd82).cbox(x+side*.16,-.12,0,.08,.055,2.5);
      W.glow.push(wx,deck-.14,wz,2.5,255,201,124,0);
    }
    g.reset();
  }
  function board(p,offset,w,sub){
    const isSouth=p===S.spots[1],z=p.z+(isSouth?1:-1)*offset,x=p.x+(isSouth?8:0),y=base(x,z);
    const g=W.chunk(x,z,'detail');
    g.solid(0x344942).cbox(x,y-.12,z,.11,2.02,.13);
    g.solid(0x1d514e).cbox(x,y+1.35,z,w,.70,.12);
    const rec=T.plain('h','stream_'+p.id,p.name,'#174941','#fff1cf',sub);
    W.sign(g,rec,x,y+1.38,z+.065,w-.06,.63,0,1);W.sign(g,rec,x,y+1.38,z-.065,w-.06,.63,0,-1);
    C.addCyl(x,z,.15,y-.15,y+2);
  }
  function lamp(x){
    const z=bank(x)-2.12,y=base(x,z),g=W.chunk(x,z,'detail');
    g.solid(0x405249).cyl(x,y,z,.115,.82,7,.10);
    g.lay(0,SG.MODE.LAMP).c(0xffdc96).cyl(x,y+.63,z,.121,.107,8);
    g.solid(0x536359).cyl(x,y+.82,z,.15,.07,8);
    W.glow.push(x,y+.7,z,1.85,255,214,148,0);C.addCyl(x,z,.13,y,y+.9);
  }
  function bench(x){
    const z=bank(x)-2.0,y=base(x,z),g=W.chunk(x,z,'detail').at(x,y,z,yaw);
    for(const k of [-.67,.67])g.solid(0x45514b).cbox(k,-.1,0,.12,.51,.45);
    for(const k of [-.18,0,.18])g.solid(0xaa8154).cbox(0,.4,k,1.92,.09,.146);
    for(const k of [.65,.81])g.solid(0x95754f).cbox(0,k,-.25,1.92,.12,.07);
    g.reset();C.addBox(x-.96,z-.32,x+.96,z+.32,y-.1,y+.93);
  }
  function willow(x,seed){
    const z=bank(x)-4.2,y=base(x,z),g=W.chunk(x,z,'trees').at(x,y,z,0),rng=SG.rng(seed);
    g.solid(0x665f44).prism(0,-.25,0,.31,4.92,7,.16);
    for(let j=0;j<10;j++){
      const a=2*Math.PI*j/10+rng.range(-.18,.18),l=rng.range(1.2,2.4),ex=l*Math.cos(a),ez=l*Math.sin(a),h=rng.range(4.0,5.8);
      g.solid(0x686648).beam(0,2.9,0,ex,h,ez,.13);
      g.solid(j%2?0x72915a:0x88a462).blobS(ex,h+.32,ez,1.25,.70,.22,j+seed);
      for(let k=0;k<3;k++){
        const bx=ex+rng.range(-.4,.4),bz=ez+rng.range(-.4,.4);
        g.solid(k%2?0x819d57:0x5e804d).beam(bx,h+.15,bz,bx*1.10,h-rng.range(1.4,2.6),bz*1.14,.085,.14);
      }
    }
    g.reset();C.addCyl(x,z,.29,y-.1,y+3.8);
  }
  function reeds(x){
    const z=banks(x)[0]+.34,y=C.waterHeight(x,z),g=W.chunk(x,z,'detail'),rng=SG.rng(x*701);
    for(let j=0;j<12;j++){
      const rx=x+rng.range(-1.5,1.5),rz=z+rng.range(-.28,.28),h=rng.range(.45,1);
      g.solid(j%3?0x93975d:0x7f9062).beam(rx,y-.22,rz,rx+.17,y+h,rz+.11,.038);
      if(j%3===0)g.solid(0xb69b64).prism(rx+.17,y+h-.11,rz+.11,.038,.18,5,.02);
    }
  }
  function riffle(){
    const g=W.chunk(180,bank(180),'detail');
    for(let i=0;i<9;i++){
      const x=179+i*.58,[a,b]=banks(x),z=a+(b-a)*(.14+.073*i);
      const y=C.waterHeight(x,z);g.solid(i%2?0x8a8979:0x959384).prism(x,y-.36,z,.42,.51,7,.29,.36*i);
      g.solid(0xc1ddd4).beam(x+.29,y+.044,z-.26,x+.66,y+.041,z-.1,.042);
    }
  }
  S.build=function(){
    pave(0,132,398);pave(1,244,281);bridgeBuild();riffle();
    railing(133,150);railing(371,393);
    for(const x of [148,171,197,224,248,285,311,339,364,386])lamp(x);
    for(const x of [162,213,322,381])bench(x);
    for(const x of [195,235,308,365,394])willow(x,x*31);
    for(const x of [154,164,201,229,302,337,354,376])reeds(x);
    board(S.entry,2.15,3.50,'CHEONGGYECHEON'); board(S.spots[0],2,2.44,'MOJEONGYO');
    board(S.spots[1],.54,2.44,'GWANGTONGGYO'); board(S.spots[2],2,2.48,'GWANGGYO');
    for(const p of sites)p.y=C.groundY(p.x,p.z);
  };
})();
