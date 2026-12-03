/* 지하철 객실·승강장. 동작대교 구간에는 같은 객실을 실제 한강 상판 사이로 옮긴다. */
(function () {
  'use strict';
  const SG=window.SG,G=SG.gfx,T=SG.tex,W=SG.world,M=SG.MODE;
  const scene=SG.metroScene={pre,init,camera,draw};
  const signs=new Map(), transferLines=new Map(), mesh={};
  const defaultInk=0x307f8e;
  const tint=(color,fallback)=>{const n=typeof color==='string'?Number.parseInt(color.replace('#',''),16):color;return Number.isFinite(n)?n:fallback;};
  const stationName=s=>typeof s==='string'?s:(s?.name||s?.n||'');
  const bare=s=>s==='서울역'?'서울역':s.replace(/역$/,'');
  const paint=(g,color,gloss=0)=>g.lay(0,M.HEAD,gloss).c(color);
  const lamp=(g,color)=>g.lay(0,M.LED).c(color);
  const batch=(name,g,cap=1)=>G.mesh('metro-'+name,g.bake(),{cap,cast:false});
  let routeMap,exitSign,transferSign;

  function pre(names=SG.rail?.stationNames||[]) {
    // 출입구와 선로 중간역의 이름도 기존 간판 아틀라스에 굽는다.
    for(const s of [...SG.data.stations,...names]){
      const name=bare(stationName(s));if(!name||signs.has(name))continue;
      const rec=T.plain('h','metro-station-'+name,name,'#f3eee0','#17373e');
      signs.set(name,{rec});
      for(const line of SG.rail?.linesAt(stationName(s))||[]){
        if(transferLines.has(line.name))continue;
        const rec=T.sign('h','metro-transfer-'+line.name,(ctx,w,h)=>{
          ctx.fillStyle='#213636';ctx.fillRect(0,0,w,h);
          ctx.fillStyle=line.color;ctx.fillRect(0,0,8,h);
          ctx.fillStyle='#ffefca';ctx.font='800 26px '+T.FONT;
          ctx.fillText(line.name+'  →',19,32);
          ctx.fillStyle='#d5e6dc';ctx.font='bold 16px '+T.FONT;ctx.fillText('갈아타는 곳',20,54);
        });
        transferLines.set(line.name,{rec});
      }
    }
    exitSign=T.plain('h','metro-wayout','나가는 곳  ↑','#182d32','#ffde89','WAY OUT');
    transferSign=T.plain('h','metro-change','갈아타는 곳  →','#155258','#eef7e8','TRANSFER');
    routeMap=T.sign('h','metro-handdrawn-map',(ctx,w,h)=>{
      ctx.fillStyle='#eeeade';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#344c53';ctx.font='bold 13px '+T.FONT;ctx.fillText('객실 이용 안내',8,15);
      ctx.lineWidth=3;ctx.strokeStyle='#32889a';ctx.beginPath();ctx.moveTo(10,43);ctx.lineTo(95,43);ctx.lineTo(113,31);ctx.lineTo(242,31);ctx.stroke();
      ctx.strokeStyle='#ba704e';ctx.beginPath();ctx.moveTo(63,60);ctx.lineTo(93,37);ctx.lineTo(150,37);ctx.lineTo(179,53);ctx.lineTo(244,53);ctx.stroke();
      for(const [x,y] of [[18,43],[52,43],[90,43],[132,31],[166,31],[207,31],[238,31],[197,53],[233,53]]){
        ctx.fillStyle='#fff9df';ctx.strokeStyle='#344c53';ctx.beginPath();ctx.arc(x,y,3.2,0,2*Math.PI);ctx.fill();ctx.stroke();
      }
    });
  }
  function signMesh(name,rec){
    const g=new SG.GB(4);
    W.sign(g,rec,0,0,0,1,1,-1,0,M.HEAD);
    return batch(name,g,6);
  }
  function stationMesh(name){
    const record=signs.get(bare(stationName(name)));if(!record)return null;
    return record.mesh||(record.mesh=signMesh('name-'+bare(stationName(name)),record.rec));
  }
  function seat(g,side,mid,end){
    const x=side*1.10;
    paint(g,0x637879,100).cbox(x,.435,mid,.54,.085,end);
    const count=Math.round(end/.49);
    for(let i=0;i<count;i++){
      const z=mid+((i+.5)/count-.5)*end;
      const color=Math.abs(z)>4.4?0xae7c89:(i%2?0x51899b:0x639bac);
      paint(g,color).cbox(x,.485,z,.54,.135,end/count-.028);
      g.cbox(side*1.36,.59,z,.095,.43,end/count-.028);
    }
    for(const e of [-1,1]){
      const z=mid+e*end*.5;
      paint(g,0xc6cac1,130).beam(side*1.36,.85,z,side*.89,.73,z,.035);
      g.beam(side*.89,.73,z,side*.89,.49,z,.035);
    }
  }
  function reader(g,side,z,coat){
    const x=1.03*side;
    paint(g,0x343f4b).cbox(x-.13*side,.55,z,.35,.15,.34);
    for(const leg of [-.095,.095]){
      paint(g,0x394551).cbox(x-.28*side,.14,z+leg,.14,.42,.14);
      paint(g,0x303239).cbox(x-.34*side,.065,z+leg,.24,.10,.145);
    }
    paint(g,coat).cbox(x,.65,z,.26,.43,.38);
    paint(g,0xd3a782).cbox(x,1.10,z,.19,.22,.20);
    paint(g,0x3c3834).cbox(x,1.28,z,.21,.095,.215);
    for(const sign of [-1,1]){
      paint(g,coat).beam(x,.98,z+.215*sign,x-.20*side,.75,z+.19*sign,.095);
      paint(g,0xd3a782).beam(x-.2*side,.75,z+.19*sign,x-.27*side,.86,z+.1*sign,.063);
    }
    paint(g,0xecd6a2).cbox(x-.28*side,.85,z,.04,.18,.23);
  }
  function buildCar(){
    const g=new SG.GB(4096), end=6.85;
    paint(g,0x617478).box(-1.52,-.17,-end,1.52,-.015,end);
    paint(g,0x91a09b).box(-1.50,-.025,-end,1.50,0,end);
    for(const z of [-4.5,-2.25,0,2.25,4.5])paint(g,0x798883).cbox(0,.001,z,2.9,.005,.016);
    paint(g,0xe6e4d4).box(-1.53,2.36,-end,1.53,2.47,end,63);
    for(const s of [-1,1]){
      const x=s*1.48;
      for(const [a,b] of [[-end,-.86],[.86,end]]){
        paint(g,0xe9e5d4).box(x-.042,0,a,x+.042,.99,b);
        g.box(x-.042,1.93,a,x+.042,2.38,b);
        for(const z of [a+.04,(a+b)/2,b-.04]){
          paint(g,0xe2e0cf).cbox(x,.96,z,.087,1.02,.135);
        }
        for(const y of [.97,1.91])paint(g,0x414f50).cbox(x,y,a+(b-a)/2,.08,.045,b-a);
        for(const z of [a+.12,(a+b)/2-.09,(a+b)/2+.09,b-.12])
          paint(g,0x435554).cbox(x,.98,z,.075,.95,.035);
      }
      // 1.72m 쌍미닫이문 위에 남는 전광판과 양쪽 세로 문틀.
      paint(g,0xdfddcb).cbox(x,2.03,0,.10,.35,1.72);
      paint(g,0x273f40).cbox(s*1.422,2.055,0,.015,.26,1.30);
      for(const z of [-.86,.86])paint(g,0x9baba6,120).cbox(x,0,z,.12,2.04,.055);
      for(const z of [-3.83,3.83]){
        seat(g,s,z,5.32);
        for(const pillar of [z-1.86,z+1.86]){
          paint(g,0xbecbc6,125).beam(s*.86,.04,pillar,s*.86,2.34,pillar,.034);
        }
      }
      paint(g,0xb8c9c4,130).beam(s*.85,2.13,-6.45,s*.85,2.13,6.45,.035);
      for(let k=-6;k<=6;k++){
        const z=k*.93;
        paint(g,0x687877).beam(s*.85,2.13,z,s*.85,1.99,z,.019);
        const grip=Math.abs(k)>4?0xe6b575:0xd2d8c8;
        paint(g,grip).beam(s*.85,1.99,z,s*.85,1.86,z-.064,.021)
          .beam(s*.85,1.86,z-.064,s*.85,1.86,z+.064,.022)
          .beam(s*.85,1.86,z+.064,s*.85,1.99,z,.021);
      }
      for(const z of [-5.5,-2.75,0,2.75,5.5]) {
        paint(g,0x95a09c).cbox(s*.65,2.337,z,.25,.022,2.48);
        lamp(g,0xffefcd).cbox(s*.65,2.314,z,.184,.025,2.38,63);
      }
    }
    for(const s of [-1,1]){
      const z=s*end;
      paint(g,0xd5d6c7).cbox(0,0,z,3.0,2.38,.08);
      paint(g,0x8c9a99).cbox(0,.025,z-s*.06,1.05,2.01,.05);
      paint(g,0x344d54).cbox(0,1.02,z-s*.10,.72,.83,.04);
    }
    W.sign(g,routeMap,-1.423,2.045,-3.6,1.05,.265,1,0,M.HEAD);
    W.sign(g,routeMap,1.423,2.045,3.6,1.05,.265,-1,0,M.HEAD);
    reader(g,-1,-4.6,0xb86d48);reader(g,1,4.5,0x526e85);
    mesh.car=batch('carriage',g);
    const band=new SG.GB(96);
    for(const side of [-1,1])for(const z of [-3.85,3.85]){
      paint(band,0xffffff).cbox(side*1.532,.77,z,.034,.138,5.96);
    }
    mesh.carBand=batch('car-stripe',band);
    const door=new SG.GB(240);
    paint(door,0x9caaa6,100).cbox(0,.012,0,.055,.89,.835);
    paint(door,0xd2d4c6).cbox(0,.918,0,.047,.10,.82).cbox(0,1.83,0,.05,.197,.83);
    for(const s of [-1,1]){
      paint(door,0xafbcb6,115).cbox(0,.92,s*.396,.056,.98,.048);
      paint(door,0x445453).cbox(0,1.03,s*.365,.057,.78,.018);
    }
    for(const y of [1.0,1.81])paint(door,0x445453).cbox(0,y,0,.06,.023,.73);
    paint(door,0xd9b864).cbox(0,1.255,0,.059,.025,.74);
    mesh.door=batch('sliding-door',door,4);
  }
  function buildStation(){
    const g=new SG.GB(4096);
    paint(g,0xb5b3a7).box(1.65,-.55,-22,8.64,-.015,22);
    paint(g,0xe0decf).box(8.45,-.02,-22,8.63,3.46,22);
    paint(g,0xc9c9bc).box(-2.5,3.46,-22,8.65,3.55,22,63);
    for(let z=-21;z<=21;z+=1.2){
      paint(g,0xa4a69d).cbox(8.43,0,z,.025,3.46,.016);
      g.cbox(5.2,-.006,z,6.9,.009,.017);
      for(const y of [.75,1.51,2.27,3.03])g.cbox(8.43,y,z,.025,.015,1.18);
    }
    paint(g,0xc7a14c).box(2.30,-.006,-22,2.68,.018,22);
    for(let z=-21;z<=21;z+=.65)paint(g,0xe4c669).cbox(2.49,.019,z,.29,.011,.28);
    for(let z=-18;z<=18;z+=6){
      paint(g,0xc5c7ba).cbox(5.8,.0,z,.33,3.48,.44);
      paint(g,0x616f71).cbox(5.8,0,z,.355,.44,.46);
      lamp(g,0xffeacc).cbox(4.28,3.36,z,.19,.07,4.55,63);
      // 승강장 안전문의 틀을 남겨 표지와 플랫폼이 차창 너머로 보이게 한다.
      for(const p of [-1.44,1.44])paint(g,0x81908e,100).cbox(2.23,-.01,z+p,.072,2.43,.08);
      paint(g,0x4e6262).cbox(2.23,.105,z,.074,.105,3);
      g.cbox(2.23,2.25,z,.14,.18,3);
      paint(g,0xe4e1ca).cbox(8.36,1.06,z,.09,1.06,3.72);
    }
    // 2개 표지판을 한 프레임에 걸어 역명과 환승 노선이 객실 밖에서도 함께 읽힌다.
    paint(g,0x32464a).cbox(4.42,2.10,-1.0,4.42,.77,.12,63);
    for(const x of [2.58,6.28])g.cbox(x,2.85,-1.0,.045,.63,.045);
    for(const z of [-11,7,15]){
      paint(g,0x768581,90).cbox(7.4,.39,z,.59,.10,2.67);
      paint(g,0x8f9d96).cbox(7.68,.56,z,.08,.415,2.67);
      for(const e of [-1,1])g.cbox(7.41,.0,z+e, .15,.4,.12);
    }
    mesh.platform=batch('platform',g);
    const tab=new SG.GB(24);
    paint(tab,0xffffff).cbox(0,0,0,2.56,.064,.031);
    mesh.nextStripe=batch('change-line-stripe',tab);
    const stripe=new SG.GB(128);
    paint(stripe,0xffffff).cbox(8.32,1.01,0,.045,.115,44);
    for(let z=-18;z<=18;z+=6)stripe.cbox(5.8,1.33,z,.342,.215,.453);
    mesh.line=batch('line-stripe',stripe);
    const tunnel=new SG.GB(128);
    paint(tunnel,0x29343a).box(-9.65,-1.25,-82,-9.53,4.2,82).box(9.53,-1.25,-82,9.65,4.2,82)
      .box(-9.65,4.18,-82,9.65,4.34,82,63).box(-9.65,-1.3,-82,9.65,-1.15,82);
    for(const x of [-8.64,8.64])for(const y of [.35,.54,1.18])paint(tunnel,0x3b4243).cbox(x,y,0,.10,.065,162);
    mesh.tunnel=batch('tunnel',tunnel);
    const rib=new SG.GB(160);
    for(const side of [-1,1]){
      paint(rib,0x505c5e).cbox(side*9.27,-1.0,0,.36,4.9,.31);
      paint(rib,0x586163).cbox(side*9.05,1.42,0,.17,.34,.60);
      lamp(rib,0xd6d9b4).cbox(side*8.93,1.50,0,.07,.16,.43);
    }
    mesh.rib=batch('tunnel-lights',rib,14);
    const mast=new SG.GB(200);
    for(const side of [-1,1])paint(mast,0x798c89,90).cbox(side*3.17,-1.1,0,.14,5.35,.14);
    paint(mast,0x83918a,95).beam(-3.18,4.20,0,3.18,4.20,0,.12);
    mesh.mast=batch('river-wire',mast,9);
    mesh.exit=signMesh('way-out',exitSign);
    mesh.transfer=signMesh('change',transferSign);
  }
  function init(){if(!mesh.car){buildCar();buildStation();}}

  // 실측 다리 양쪽 OSM 차도의 대응 정점. 선로는 두 상판 사이에 놓인다.
  const dongjak={north:'이촌',south:'동작',west:[422.2,5677.1,226.1,6589.3],east:[445.5,5678.8,254.5,6566.9]};
  const dongho={north:'옥수',south:'압구정',west:[3512.3,2798.3,3966.5,3600.4],east:[3520.2,2759.1,3959.5,3539.9]};
  const origin={x:0,y:0,z:0,yaw:0,s:0,c:1,river:false,track:0};
  function frame(r){
    const from=bare(stationName(r.from)),to=bare(stationName(r.to));
    const bridge=from===dongho.north||from===dongho.south?dongho:dongjak;
    const crossing=r.phase==='run' && r.river &&
      (from===bridge.north&&to===bridge.south || from===bridge.south&&to===bridge.north);
    origin.river=crossing;
    if(crossing){
      const u=from===bridge.south?1-r.progress:r.progress,w=bridge.west,e=bridge.east;
      const wx=SG.lerp(w[0],w[2],u),wz=SG.lerp(w[1],w[3],u);
      const dx=(w[2]-w[0]+e[2]-e[0])*.5,dz=(w[3]-w[1]+e[3]-e[1])*.5;
      origin.x=(wx+SG.lerp(e[0],e[2],u))*.5;origin.z=(wz+SG.lerp(e[1],e[3],u))*.5;
      origin.y=Math.max(16,SG.city.groundY(wx,wz))+1.55;
      origin.yaw=Math.atan2(dx,dz)+(from===bridge.south?Math.PI:0);
      origin.track=(from===bridge.south?-u:u)*Math.hypot(dx,dz);
    }else{origin.x=21000;origin.y=45;origin.z=21000;origin.yaw=0;}
    origin.s=Math.sin(origin.yaw);origin.c=Math.cos(origin.yaw);
    return origin;
  }
  let lastRide=null,lastPhase='',boardingWalk=2;
  function camera(r,dt=0){
    const f=frame(r),look=SG.clamp(r.look||0,-1,1),run=r.phase==='run';
    const t=r.t||0;
    if(lastRide!==r){boardingWalk=2;lastRide=r;lastPhase='';}
    if(lastPhase==='transfer' && r.phase==='boarding')boardingWalk=0;
    lastPhase=r.phase;boardingWalk+=Math.max(0,dt);
    let x=-.53+(run?Math.sin(t*3.6)*.012:0),z=-2.93,tilt=f.river?.002:-.047;
    let angle=(f.river?1.34:.78)+look*1.9;
    if(r.phase==='transfer'){
      x=4.7;z=-4.35;angle=-.235+look*1.55;tilt=.045;
    }else if(r.phase==='boarding'&&boardingWalk<1.65){
      // 열린 문 중심을 지나 통로로 들어간다. 창이나 안전문 기둥을 뚫지 않는다.
      const u=SG.clamp(boardingWalk/1.65,0,1);
      if(u<.46){
        const a=SG.smooth(0,.46,u);
        x=SG.lerp(4.7,2.42,a);z=SG.lerp(-4.35,0,a);
      }else if(u<.74){
        const a=SG.smooth(.46,.74,u);
        x=SG.lerp(2.42,.48,a);z=0;
      }else{
        const a=SG.smooth(.74,1,u);
        x=SG.lerp(.48,x,a);z=SG.lerp(0,z,a);
      }
      angle=SG.lerp(-.235,angle,SG.smooth(0,1,u));tilt=SG.lerp(.045,tilt,u);
    }
    angle+=f.yaw;
    const c=G.cam;
    c.x=f.x+x*f.c+z*f.s;c.y=f.y+1.56+(run?.012*Math.sin(t*4.4):0);c.z=f.z-x*f.s+z*f.c;
    c.tx=c.x+Math.sin(angle);c.tz=c.z+Math.cos(angle);c.ty=c.y+tilt;
    c.fov=67;c.focus=null;
  }
  function draw(r){
    if(!r||!mesh.car)return;
    const f=frame(r),fill=.074+.15*(G.env.night||0);
    function put(m,x=0,y=0,z=0,sy=1,sz=1,color=0xffffff,yaw=0) {
      if(!m)return;
      G.draw(m,f.x+x*f.c+z*f.s,f.y+y,f.z-x*f.s+z*f.c,f.yaw+yaw,0,0,1,sy,sz,
        ((color>>16)&255)/255,((color>>8)&255)/255,(color&255)/255,1,fill,0,0,0);
    }
    const ink=tint(r.color,defaultInk);
    put(mesh.car);put(mesh.carBand,0,0,0,1,1,ink);
    for(const side of [-1,1])for(const half of [-1,1]){
      const opened=side===1?(r.door||0):0;
      put(mesh.door,side*1.48,0,half*(.424+opened*.81));
    }
    const station=r.phase==='boarding'?r.from:r.to;
    put(stationMesh(station),1.403,2.07,0,.222,1.24);
    if(f.river){
      for(let i=-4;i<=4;i++)put(mesh.mast,0,0,i*23-f.track%23);
      return;
    }
    put(mesh.tunnel);
    const moving=r.phase==='run',progress=SG.clamp(r.progress||0,0,1);
    const along=moving?progress*105:0;
    for(let i=-6;i<=6;i++)put(mesh.rib,0,0,i*10-along%10);
    let stationZ=0,label=station;
    if(moving){
      if(progress<.39){stationZ=-along;label=r.from;}
      else if(progress>.61)stationZ=105-along;
      else return;
    }
    put(mesh.platform,0,0,stationZ);
    put(mesh.line,0,0,stationZ,1,1,ink);
    const name=stationMesh(label);
    for(let i=-3;i<=3;i++)put(name,8.30,1.20,stationZ+i*6,.70,3.12);
    const transfer=r.phase==='transfer',line=transferLines.get(stationName(r.nextLine));
    if(transfer && line && !line.mesh)line.mesh=signMesh('next-'+stationName(r.nextLine),line.rec);
    const way=transfer?(line?.mesh||mesh.transfer):mesh.exit;
    put(name,3.075,2.27,stationZ-1.069,.42,1.55,0xffffff,-Math.PI/2);
    put(way,5.285,2.20,stationZ-1.069,.54,2.54,0xffffff,-Math.PI/2);
    put(mesh.nextStripe,5.285,2.11,stationZ-1.079,1,1,transfer?tint(r.nextColor,ink):ink);
    put(way,5.56,2.05,stationZ+.92,.35,1.39);
    put(way,5.56,2.05,stationZ-8,.35,1.39);
  }
})();
