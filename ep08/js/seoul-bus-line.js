/* 서울역 동쪽 광장에서 숭례문을 지나 서울광장으로 가는 게임 속 도심 마을버스. */
(function(){
  'use strict';
  const SG=window.SG, C=SG.city, W=SG.world, T=SG.tex;
  const line=SG.busLine={name:'도심 마을버스',stops:[],path:[],approach:[],length:0};
  // 동쪽 북행 차도의 OSM 선형에서 재는 거리. 각 정류장에서 앞문까지 3.25m, 보도까지 2.2m.
  const calls=[
    {name:'서울역 동쪽광장',short:'서울역',road:'한강대로',at:45},
    {name:'숭례문',short:'숭례문',road:'세종대로',at:589},
    {name:'서울광장',short:'서울광장',road:'세종대로',at:1237}
  ];
  const cruising=3.45, bay=6.8;
  function basis(a,b){
    const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
    return {dx:dx/length,dz:dz/length,length};
  }
  const along=(p,a,b)=>[p.rx+p.dx*a+p.nx*b,p.rz+p.dz*a+p.nz*b];
  line.plan=function(){
    if(line.path.length)return;
    const centers=C.drivingDirections(-432,1226,-69,35).points;
    let end=0;
    const legs=centers.slice(1).map((b,k)=>{
      const seg=basis(centers[k],b);
      const leg={...seg,start:end,point:centers[k]};
      end+=seg.length;return leg;
    });
    const positions=new Set(calls.map(s=>s.at));
    for(let s=calls[0].at;s<calls[2].at;s+=8)positions.add(s);
    for(const leg of legs)if(leg.start>calls[0].at&&leg.start<calls[2].at)positions.add(leg.start);
    const sorted=[...positions].sort((a,b)=>a-b);
    let k=0;
    for(const s of sorted){
      while(k<legs.length-1&&legs[k+1].start<=s)k++;
      const seg=legs[k], t=s-seg.start;
      const x=seg.point[0]+seg.dx*t,z=seg.point[1]+seg.dz*t;
      let nx=-seg.dz,nz=seg.dx;
      if(t===0&&k){
        // 두 선분의 우측 평행선이 만나는 점을 지나도록 꺾임에서만 법선을 보정한다.
        const prev=legs[k-1],den=1+seg.dx*prev.dx+seg.dz*prev.dz;
        nx=(-seg.dz-prev.dz)/den;nz=(seg.dx+prev.dx)/den;
      }
      const d=Math.min(...calls.map(stop=>Math.abs(stop.at-s)));
      const offset=SG.lerp(bay,cruising,SG.smooth(6,32,d));
      const xy=[x+nx*offset,z+nz*offset],last=line.path.at(-1);
      if(last)line.length+=Math.hypot(xy[0]-last[0],xy[1]-last[1]);
      const index=line.path.push(xy)-1,call=calls.find(c=>c.at===s);
      if(!call)continue;
      const stop={name:call.name,short:call.short,road:call.road,rx:xy[0],rz:xy[1],dx:seg.dx,dz:seg.dz,nx,nz,
        yaw:Math.atan2(seg.dx,seg.dz),index,s:line.length};
      [stop.x,stop.z]=along(stop,3.25,2.20);stop.y=C.groundY(stop.x,stop.z);stop.ry=C.groundY(stop.rx,stop.rz);
      line.stops.push(stop);
    }
    const first=line.start=line.stops[0];
    line.parking={type:'bus',variant:2,job:'shuttle',paint:0x338c7d,x:first.rx,z:first.rz,yaw:first.yaw};
    C.pois.parking.push(line.parking);
    line.approach=[[W.starter.x,W.starter.z],[-500.8,1252],[-500.8,1236],[-423,1236],[first.x,first.z]];
  };
  line.walkFrom=function(x,z){
    let nearest=null,best=16;
    for(let i=1;i<line.approach.length;i++){
      const a=line.approach[i-1],b=line.approach[i],dx=b[0]-a[0],dz=b[1]-a[1];
      const u=SG.clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);
      const q=[a[0]+dx*u,a[1]+dz*u],d=Math.hypot(q[0]-x,q[1]-z);
      if(d>=best)continue;
      let clear=true;const n=Math.max(1,Math.ceil(d/.65));
      for(let k=0;k<=n;k++){
        const px=SG.lerp(x,q[0],k/n),pz=SG.lerp(z,q[1],k/n),y=C.groundY(px,pz);
        if(C.pushOut(px,pz,.35,y+.18,y+1.72)){clear=false;break;}
      }
      if(clear){nearest=[[x,z],q,...line.approach.slice(i)];best=d;}
    }
    return nearest||[];
  };

  function nameBoard(p,i){
    return T.sign('big','shuttle_stop_'+i,(ctx,w,h)=>{
      ctx.fillStyle='#19564e';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#e7b45e';ctx.fillRect(0,0,w*.019,h);
      ctx.textAlign='left';ctx.textBaseline='middle';
      ctx.fillStyle='#f7e7bb';ctx.font='700 21px system-ui';ctx.fillText('도심 마을버스  /  '+p.road,22,23);
      ctx.fillStyle='#fff8e7';ctx.font='900 50px system-ui';ctx.fillText(p.name,20,65,w-39);
      const names=calls.map(c=>c.short),gap=(w-62)/3;
      for(let k=0;k<names.length;k++){
        const x=22+gap*k;
        ctx.fillStyle=k===i?'#ffcb6c':'#c2d9cf';ctx.beginPath();ctx.arc(x+5,105,5,0,Math.PI*2);ctx.fill();
        ctx.font=(k===i?'800':'600')+' 18px system-ui';ctx.fillText(names[k],x+17,106,gap-20);
      }
    });
  }
  function stopSurface(p,g,a,b,c,d,color,lift){
    const point=(u,v)=>{
      const [x,z]=along(p,u,v);
      return [x,C.terrainY(x,z)+lift,z];
    };
    g.solid(color).quad(...point(a,b),...point(a,d),...point(c,d),...point(c,b));
  }
  function buildStop(p,i){
    const g=W.chunk(p.x,p.z,'detail');
    // 정차 공간을 우측으로 넓히고 흰 괄호에 버스 앞뒤를 맞추도록 한다.
    stopSurface(p,g,-7.4,-1.56,7.4,1.55,0x586564,.22);
    for(const a of [-5.95,5.72]){
      stopSurface(p,g,a,-1.40,a+.16,-.62,0xffe9b0,.257);
      stopSurface(p,g,a,.62,a+.16,1.40,0xffe9b0,.257);
    }
    for(const b of [-1.38,1.23]){
      stopSurface(p,g,-5.95,b,-4.22,b+.15,0xffe9b0,.257);
      stopSurface(p,g,4.15,b,5.88,b+.15,0xffe9b0,.257);
    }
    stopSurface(p,g,-6.3,1.62,6.4,5.94,0xc5bba1,.17);
    stopSurface(p,g,-6.2,1.71,6.2,1.98,0xe9bd57,.187);
    for(let a=-6.05;a<6;a+=.46)stopSurface(p,g,a,1.80,a+.16,1.90,0xb78f47,.201);
    const y=C.groundY(...along(p,-1.2,4.78)),angle=Math.atan2(-p.dz,p.dx);
    g.at(p.rx,y,p.rz,angle);
    for(const a of [-5,1.35]){
      g.solid(0x466561).cbox(a,-.31,5.76,.16,3.47,.16);
      const [x,z]=along(p,a,5.76);C.addCyl(x,z,.13,C.groundY(x,z)-.2,y+3.2);
    }
    g.solid(0x2e615a).cbox(-1.83,3.05,4.58,7.2,.15,2.92);
    for(let k=0;k<5;k++)g.solid(k%2?0x96b6ad:0xabc3b5).cbox(-4.66+k*1.42,3.20,4.58,1.38,.065,2.75);
    g.solid(0xffdb9a).cbox(-1.83,3.01,3.38,6.8,.035,.065);
    for(const a of [-3.94,-.70])g.solid(0x4a5e59).cbox(a,-.15,5.15,.19,.6,.57);
    for(const b of [4.93,5.12,5.31])g.solid(0xb88a56).cbox(-2.32,.445,b,4.22,.096,.165);
    g.solid(0x5a6a5c).cbox(-2.32,.70,5.58,4.25,.19,.095);
    C.addPolygon([[-4.45,4.82],[-.17,4.82],[-.17,5.66],[-4.45,5.66]].map(([a,b])=>along(p,a,b)),y-.18,y+.93);
    const title=nameBoard(p,i);
    g.solid(0x254b45).cbox(-1.84,2.30,3.29,5.02,.77,.13);
    W.sign(g,title,-1.84,2.32,3.219,4.91,.72,0,-1);
    W.sign(g,title,-1.84,2.32,3.361,4.91,.72,0,1);
    // 차도 진행 방향에서도 보이는 세로 정류장 깃대와 측면 번호판.
    g.solid(0x284d49).cbox(5.55,-.22,4.35,.16,3.55,.16);
    g.solid(0x286a60).cbox(5.55,2.39,4.35,.13,1.25,.96);
    const blade=T.plain('sq','shuttle_flag_'+i,'마을','#27655b','#ffe5ab',['서울역','숭례문','서울광장'][i]);
    W.sign(g,blade,5.477,2.56,4.35,.92,.94,-1,0);
    W.sign(g,blade,5.623,2.56,4.35,.92,.94,1,0);
    g.reset();
    const [x,z]=along(p,5.55,4.35);C.addCyl(x,z,.13,C.groundY(x,z)-.2,y+3.63);
    const [lx,lz]=along(p,-1.83,3.38);W.glow.push(lx,y+2.99,lz,.8,255,224,174,0);
  }
  line.build=function(){
    line.stops.forEach(buildStop);
    // 역전 광장의 두 차도는 횡단하고 가운데 보행섬을 지난다.
    const g=W.chunk(-461,1236,'detail');
    for(const [lo,hi] of [[-497,-476.8],[-440.2,-426.4]]){
      for(let x=lo+.40;x<hi-.75;x+=1.34){
        const y=(a,z)=>C.terrainY(a,z)+.274,b=x+.63;
        g.solid(0xe7e3ce).quad(x,y(x,1234.4),1234.4,x,y(x,1237.6),1237.6,b,y(b,1237.6),1237.6,b,y(b,1234.4),1234.4);
      }
    }
  };
})();
