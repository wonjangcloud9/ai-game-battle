/* 노들섬의 실측 물가·양녕로 위에 조성한 공연마당과 숲길. 내부 시설은 게임용 창작 조경이다. */
(function () {
  'use strict';
  const SG=window.SG,C=SG.city,W=SG.world,T=SG.tex,M=SG.MODE;
  const border=window.SEOUL_MAP.water.find(r=>r.role==='inner' && r.p.some(p=>p[0]<-2000)).p.map(([x,y])=>[x,-y]);
  const N=SG.nodeul={};
  function spot(name,x,z) {return {name,x,z};}
  N.entry=spot('노들섬 서문',-1713.62,5345.48);
  N.plaza=spot('노들마당',-1741.16,5331.45);
  N.stage=spot('물결무대',-1781.84,5300.01);
  N.lawn=spot('잔디마당',-1851.87,5294.83);
  N.steps=spot('강바람 관람석',-1833.61,5249.33);
  N.lookout=spot('북안 전망 쉼터',-1863.25,5225.04);
  N.westTip=spot('버드나무 쉼터',-1966.65,5235.56);
  N.eastEntry=spot('노들숲 입구',-1668.37,5369.40);
  N.eastGrove=spot('노들숲',-1596.70,5405.17);
  N.eastLookout=spot('동쪽 강변 쉼터',-1431.40,5474);
  N.walks=[['entry','plaza','lawn','steps','lookout','westTip','plaza','entry'],['eastEntry','eastGrove','eastLookout','eastEntry']];
  const xy=p=>[p.x,p.z];
  N.paths=[
    [N.entry,N.plaza,N.lawn,N.steps,N.lookout,N.westTip].map(xy),[N.westTip,N.plaza].map(xy),
    [N.eastEntry,N.eastGrove,N.eastLookout].map(xy),
    [xy(N.eastLookout),[-1480,5484],[-1526,5473],[-1579,5454],[-1623,5429],xy(N.eastEntry)]
  ];
  N.contains=function(x,z) {
    if(x<-2043||x>-1364||z<5177||z>5524)return false;
    let yes=false;
    for(let i=0,j=border.length-1;i<border.length;j=i++){
      const a=border[i],b=border[j];
      if((a[1]>z)!==(b[1]>z) && x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;
    }
    return yes;
  };
  const stats=N.stats={meshes:0,vertices:0,trees:0,lights:0,benches:0,performers:0,walkers:0};
  const parts=new Map(),actors=[],walkers=[],surfaces=[];
  const stageYaw=Math.atan2(N.lawn.x-N.stage.x,N.lawn.z-N.stage.z), stepYaw=Math.atan2(N.steps.x-N.lawn.x,N.steps.z-N.lawn.z);
  const base=(x,z)=>C.terrainY(x,z)+.1;
  function mesh(x,z,kind='detail'){
    const g=W.chunk(x,z,kind);
    if(!parts.has(g))parts.set(g,g.n);
    return g;
  }
  function local(p,yaw,x,z){return [p.x+Math.cos(yaw)*x+Math.sin(yaw)*z,p.z-Math.sin(yaw)*x+Math.cos(yaw)*z];}
  function frame(p,yaw,kind='detail'){return mesh(p.x,p.z,kind).at(p.x,base(p.x,p.z),p.z,yaw);}
  function shellSurface(p,yaw,x0,z0,x1,z1,top){
    surfaces.push({x:p.x,z:p.z,c:Math.cos(yaw),s:Math.sin(yaw),x0,z0,x1,z1,top:base(p.x,p.z)+top});
  }
  N.surfaceY=function(x,z,ground){
    if(x < -1850 || x > -1765 || z < 5230 || z > 5325)return ground;
    for(const s of surfaces){
      const dx=x-s.x,dz=z-s.z,lx=dx*s.c-dz*s.s,lz=dx*s.s+dz*s.c;
      if(lx>=s.x0&&lx<=s.x1&&lz>=s.z0&&lz<=s.z1)return Math.max(ground,s.top);
    }
    return ground;
  };
  function solid(p,yaw,x0,z0,x1,z1,y0,y1){
    const corners=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(a=>local(p,yaw,...a));
    C.addPolygon(corners,base(p.x,p.z)+y0,base(p.x,p.z)+y1);
  }
  function pathDist(x,z){
    let best=Infinity;
    for(const path of N.paths)for(let i=1;i<path.length;i++){
      const [a,b]=[path[i-1],path[i]],dx=b[0]-a[0],dz=b[1]-a[1],t=SG.clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);
      best=Math.min(best,Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz));
    }return best;
  }
  function bulb(g,p,yaw,x,y,z,tint,r){
    g.lay(0,M.LAMP).c(tint).cyl(x,y-.10,z,.14,.20,8);
    const [wx,wz]=local(p,yaw,x,z);W.glow.push(wx,base(p.x,p.z)+y,wz,r,tint>>16,(tint>>8)&255,tint&255,0);stats.lights++;
  }
  function board(g,key,title,sub,x,y,z,w,h,nx,nz,bg='#21514c'){
    W.sign(g,T.plain('big','nodeul_'+key,title,bg,'#fff0cf',sub),x,y,z,w,h,nx,nz);
  }
  function paving(p,yaw,w,d,tint,layer,dy=.10){
    const nx=Math.ceil(w/4),nz=Math.ceil(d/4);
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
      const x0=-w/2+i*w/nx,x1=x0+w/nx,z0=-d/2+j*d/nz,z1=z0+d/nz;
      const a=local(p,yaw,x0,z1),b=local(p,yaw,x1,z1),c=local(p,yaw,x1,z0),e=local(p,yaw,x0,z0);
      const g=mesh(...a);g.lay(layer).c(tint).quad(a[0],base(...a)+dy,a[1],b[0],base(...b)+dy,b[1],c[0],base(...c)+dy,c[1],e[0],base(...e)+dy,e[1],x0/5,z0/5,x1/5,z1/5);
    }
  }
  function trail(path,half,it){
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),steps=Math.ceil(len/4);
      const edge=(t,off)=>[a[0]+dx*t+dz/len*off,a[1]+dz*t-dx/len*off];
      const raised=.18+it*.012;
      for(let k=0;k<steps;k++){
        for(let lane=-1;lane<=1;lane++){
          const lo=lane===-1?-half-.22:lane===0?-half:half,hi=lane===-1?-half:lane===0?half:half+.22;
          const p=edge(k/steps,lo),q=edge((k+1)/steps,lo),r=edge((k+1)/steps,hi),s=edge(k/steps,hi);
          mesh(...p).lay(lane===0?(it<2?T.L.pave:T.L.dirt):0).c(lane===0?(it<2?0xd9d0ad:0xd9bb8d):0xb39e7c)
            .quad(p[0],base(...p)+raised,p[1],q[0],base(...q)+raised,q[1],r[0],base(...r)+raised,r[1],s[0],base(...s)+raised,s[1],lo*.4,k*.72,hi*.4,(k+1)*.72);
        }
      }
    }
  }

  function buildStage(){
    const p=N.stage,yaw=stageYaw,g=frame(p,yaw,'city');
    // 무대 앞쪽 3단을 오르면 공연자와 같은 마루를 직접 걸을 수 있다.
    g.solid(0x735744).box(-13.5,-.28,-7.4,13.5,.86,6.7);
    g.solid(0xb58255).box(-13.5,.86,-7.4,13.5,1.0,6.7);
    shellSurface(p,yaw,-13.5,-7.4,13.5,6.7,1);
    for(let i=0;i<3;i++){
      const z=6.7+i*.82,y=.75-i*.25;
      g.solid(0xa68263).box(-13.5,-.12,z,13.5,y,z+.82);
      g.solid(0xe7c29a).cbox(0,y-.07,z+.80,27,.07,.05);
      shellSurface(p,yaw,-13.5,z,13.5,z+.82,y);
    }
    for(let x=-13.2;x<13.4;x+=.58)g.solid(0x97724c).cbox(x,1,.02,.014,.006,13.25);
    const backZ=-6.45;
    g.solid(0x224a49).box(-10.8,1,backZ-.3,10.8,6.85,backZ);
    solid(p,yaw,-10.8,backZ-.3,10.8,backZ,1,6.85);
    for(let x=-10.5;x<=10.6;x+=.55)g.solid(0x9b694b).cbox(x,1.1,backZ+.09,.21,5.67,.18);
    const banner=T.sign('big','nodeul_stage_back',(c,w,h)=>{
      c.fillStyle='#124b4e';c.fillRect(0,0,w,h);
      c.fillStyle='#f6ac6b';c.beginPath();c.arc(w*.2,h*.42,h*.24,0,Math.PI*2);c.fill();
      for(let row=0;row<4;row++){c.beginPath();c.lineWidth=3;c.strokeStyle=['#70a9a3','#abc3a4','#efa876','#d3bc88'][row];
        for(let i=0;i<=64;i++){const x=i*w/64,y=h*(.69+row*.057)+Math.sin(i*.18+row*.4)*h*.041;if(!i)c.moveTo(x,y);else c.lineTo(x,y);}c.stroke();}
      c.fillStyle='#fff3ce';c.textAlign='center';c.textBaseline='middle';c.font='bold 42px sans-serif';c.fillText('물결무대',w*.62,h*.33);
      c.font='bold 13px sans-serif';c.fillText('NODEUL  ·  RIVERSIDE STAGE',w*.62,h*.57);
    });
    W.sign(g,banner,0,1.95,backZ+.24,14.4,4.12,0,1,M.SIGN);
    // 종방향으로 갈수록 벌어지는 세 장의 부채꼴 목조 지붕. 치켜든 처마가 다리에서도 보인다.
    const beamTone=0x875b3a;
    for(const side of [-1,1]){
      g.solid(0x55453a).beam(side*10.4,.15,-6.55,side*12.75,7.4,-4.8,.40)
        .beam(side*10.4,.15,-6.55,side*14.1,8.0,3.15,.39);
      const [cx,cz]=local(p,yaw,side*10.4,-6.55);C.addCyl(cx,cz,.32,base(cx,cz),base(cx,cz)+6.7);
    }
    const rings=(slice,t)=>{
      const u=-1+slice*2/12,w=12.5+5.8*t,feel=1-u*u;
      return [u*w,6.95+feel*1.15+t*(1.5+3.9*feel)+.58*Math.abs(Math.sin((slice/12)*Math.PI*3)), -8.1+t*(15.3+2.9*feel)];
    };
    for(let i=0;i<12;i++)for(let j=0;j<5;j++){
      const a=rings(i,j/5),b=rings(i+1,j/5),c=rings(i+1,(j+1)/5),d=rings(i,(j+1)/5);
      g.solid([0xf1d6a6,0xffeac6,0xe9cc9d][Math.floor(i/4)]).quad(...d,...c,...b,...a);
      const under=o=>[o[0],o[1]-.18,o[2]];
      g.solid((i%4===0)?0xa27145:0xd5ab75).quad(...under(a),...under(b),...under(c),...under(d));
      if(i%2===0)g.solid(beamTone).beam(...under(a),...under(d),.13);
      if(j===4)g.solid(beamTone).beam(...c,...d,.22);
    }
    for(const x of [-9.7,9.7]){
      g.solid(0x303638).box(x-.65,1.0,.8,x+.65,3.25,2.0);
      for(const y of [1.55,2.47])g.solid(0x424950).cbox(x,y,2.025,.99,.49,.03);
      solid(p,yaw,x-.65,.8,x+.65,2,1,3.25);
    }
    for(let i=0;i<7;i++){
      const x=(i-3)*3.7;
      g.solid(0x363d3c).cyl(x,8.66,3.45,.17,.38,8);
      bulb(g,p,yaw,x,8.63,3.45,i%2?0xffbf83:0xa9e2d0,2.7);
    }
    const micX=-2.2;
    g.solid(0x4b4c4a).cyl(micX,1.02,2.3,.21,.09,9).beam(micX,1.08,2.3,micX,2.42,2.3,.038).beam(micX,2.42,2.3,micX-.31,2.57,2.24,.042);
    g.solid(0x282c32).cbox(3.5,1.92,-.25,2.04,.19,.48);
    g.solid(0x615745).cyl(3.5,1.02,-.78,.10,.65,7).cyl(3.5,1.67,-.78,.26,.07,9);
    for(let j=0;j<17;j++)g.solid(j%3?0xd9d8ca:0x6f7574).cbox(2.59+j*.112,2.105,-.15,.103,.02,.25);
    for(const x of [2.85,4.15])g.solid(0x3b4546).beam(x,1,-.21,7-x,1.92,-.21,.06);
  }

  function lawn(){
    // 번갈아 깎은 잔디결을 맨땅에 같은 고도로 붙인다. 가장자리 폭이 줄어 타원형으로 끝난다.
    const p=N.stage,yaw=stageYaw;
    for(let i=0;i<12;i++){
      const z=11+i*6,w=51*Math.sqrt(Math.max(.12,1-((i-5.5)/7.0)**2)),q=local(p,yaw,0,z+3);
      paving({x:q[0],z:q[1]},yaw,w,6,i%2?0xccddaa:0xb9d49e,T.L.grass,.072);
    }
  }
  function bench(x,z,yaw,w=2.45){
    if(pathDist(x,z)<w*.5+.85)return;
    const p={x,z},g=frame(p,yaw);
    for(const u of [-.34,.34]){
      g.solid(0x45534e).cbox(u*w,.015,0,.095,.47,.55).cbox(u*w,.44,-.23,.08,.44,.08);
    }
    for(let i=0;i<4;i++)g.solid(i%2?0xb48e61:0xbd9a70).cbox(0,.46,-.24+i*.155,w,.085,.146);
    g.solid(0xae8557).cbox(0,.72,-.26,w,.15,.065).cbox(0,.91,-.26,w,.13,.065);
    solid(p,yaw,-w/2,-.33,w/2,.31,0,1.03);stats.benches++;
  }
  function viewingSteps(){
    const p=N.steps,yaw=stepYaw,g=frame(p,yaw);
    for(const side of [-1,1])for(let j=0;j<4;j++){
      const mid=side*7.7,w=11,z=4-j*1.85,top=.24+j*.24;
      g.solid(0x9d9f8b).box(mid-w/2,-.15,z-1.85,mid+w/2,top,z);
      g.solid(0xb99268).box(mid-w/2,top-.04,z-1.82,mid+w/2,top+.01,z-.17);
      shellSurface(p,yaw,mid-w/2,z-1.85,mid+w/2,z,top+.01);
    }
    for(const side of [-1,1])for(const z of [-2.85,2.65]){
      const at=local(p,yaw,side*13.17,z);g.solid(0x61746a).cyl(side*13.17,.18,z,.055,1.43,6);
      C.addCyl(...at,.10,base(...at),base(...at)+1.6);
    }
    for(const side of [-1,1])g.solid(0x796b54).beam(side*13.17,1.59,-2.85,side*13.17,1.59,2.65,.09);
    const l=N.lookout;paving(l,yaw,23,11,0xe4cda7,T.L.pave,.09);
    const deck=frame(l,yaw);
    for(let x=-11.2;x<11;x+=2.8){
      const [a,b]=local(l,yaw,x+1.4,5.42);
      if(pathDist(a,b)<2.8)continue;
      deck.solid(0x52665f).cyl(x,0,5.42,.07,1.14,8)
        .beam(x,.62,5.42,x+2.8,.62,5.42,.043).beam(x,1.10,5.42,x+2.8,1.10,5.42,.10);
      solid(l,yaw,x,5.36,x+2.8,5.48,0,1.1);
    }
    for(const side of [-1,1]){
      const [x,z]=local(l,yaw,side*7.6,-2.25);bench(x,z,yaw,3.25);
    }
  }
  function trailFurniture(){
    for(const [i,path] of N.paths.entries()){
      let along=12;
      for(let k=1;k<path.length;k++){
        const [a,b]=[path[k-1],path[k]],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len;
        while(along<len){
          const side=(Math.floor(along/18)+k)%2?1:-1;
          const x=a[0]+ux*along+uz*side*3.65,z=a[1]+uz*along-ux*side*3.65;
          const y=base(x,z);
          if(pathDist(x,z)>2.0&& !C.roadAt(x,z,y) && !C.isWater(x,z)){
            const p={x,z},g=frame(p,0);
            g.solid(0x475c54).cbox(0,-.04,0,.20,1.16,.20);
            g.lay(0,M.LAMP).c(0xffdb98).cbox(0,.94,0,.235,.15,.235);
            W.glow.push(x,y+1.01,z,1.38,255,218,151,0);stats.lights++;
            C.addCyl(x,z,.12,y,y+1.14);
            if((k+Math.floor(along/18))%3===1)bench(x+uz*side*1.45,z-ux*side*1.45,Math.atan2(-uz*side,ux*side));
          }
          along+=18;
        }along-=len;
      }
    }
  }
  function signpost(p,title,sub,yaw,big){
    const g=frame(p,yaw),w=big?6.1:3.5,h=big?2.05:1.05;
    for(const side of [-1,1])g.solid(0x976b48).cbox(side*w*.44,-.1,0,.16,h+.84,.17);
    g.solid(0x34584e).cbox(0,.83,0,w,h,.23);
    board(g,title,title,sub,0,.88,.121,w-.14,h-.10,0,1);
    board(g,title,title,sub,0,.88,-.121,w-.14,h-.10,0,-1);
    solid(p,yaw,-w/2,-.13,w/2,.13,0,h+.83);
    for(const side of [-1,1])bulb(g,p,yaw,side*w*.42,h+.62,.21,0xffd8a0,1.55);
  }
  function planting(){
    const R=SG.rng(556741);
    for(let gx=-2003;gx<-1380;gx+=11)for(let gz=5195;gz<5510;gz+=11){
      const x=gx+R.range(-3.1,3.1),z=gz+R.range(-3.1,3.1);
      if(!N.contains(x,z)||pathDist(x,z)<4.35)continue;
      const y=base(x,z);
      if(C.isWater(x+6,z)||C.isWater(x-6,z)||C.isWater(x,z+6)||C.isWater(x,z-6))continue;
      const along=(x+1691)*.912+(z-5354)*.41;
      if(Math.abs(along)<25 || Math.hypot(x-N.stage.x,z-N.stage.z)<31)continue;
      const sx=x-N.stage.x,sz=z-N.stage.z,lat=sx*Math.cos(stageYaw)-sz*Math.sin(stageYaw),front=sx*Math.sin(stageYaw)+sz*Math.cos(stageYaw);
      if(Math.abs(lat)<32 && front> -12 && front<94)continue;
      if((x> -1905 && x< -1792 && z<5259) || Math.hypot(x-N.plaza.x,z-N.plaza.z)<13)continue;
      if(R()>(along>0?.67:.30) || C.pushOut(x,z,1.5,y,y+6))continue;
      const size=R.range(.76,1.52),seed=Math.floor(R()*100000),g=mesh(x,z,'trees');
      const tone=R.pick([0x547c4f,0x6f9259,0x588054,0x84955b,0x39775d,0x809c61]);
      g.solid(0x816b50).cyl(x,y-.12,z,.31*size,3.24*size,7,.17*size)
        .beam(x,y+1.75*size,z,x+1.06*size,y+3*size,z,.14*size);
      g.lay(0,M.FLAT).c(tone).blobS(x,y+4.12*size,z,2.15*size,R.range(.85,1.15),.22,seed);
      g.c(SG.shade(tone,.9)).blobS(x+1.09*size,y+3.52*size,z+.5*size,1.52*size,.93,.19,seed+37);
      C.addCyl(x,z,.27*size,y-.14,y+3.4*size);stats.trees++;
    }
  }
  function people(){
    const paint=SG.people.col;
    function person(x,y,z,yaw,shirt,pants,hair,s,pose){
      return {x,y,z,yaw,cs:paint(shirt),cp:paint(pants),ch:paint(hair),s,pose};
    }
    for(const [u,v,shirt,pose] of [[-2.0,1.82,0xecad61,2],[3.5,-.72,0x658d8b,0]]){
      const p=local(N.stage,stageYaw,u,v);
      actors.push(person(p[0],base(N.stage.x,N.stage.z)+1,p[1],stageYaw,shirt,0x38465a,0x402f28,1,pose));stats.performers++;
    }
    for(const [u,v,s] of [[-8,26,0xab6556],[7,24,0x848f66],[-6,27,0x488a95],[9,36,0xc9ac74],[-2,39,0x83759a],[-15,35,0xb49e5b],[12,48,0x445f7d]]){
      const p=local(N.stage,stageYaw,u,v);actors.push(person(p[0],base(...p),p[1],stageYaw+Math.PI,s,0x43505b,0x342c28,.98,0));
    }
    for(const [i,side] of [[0,1],[2,-1],[3,1],[1,-1]]){
      const path=N.paths[i],a=path[0],b=path[1],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),span=Math.min(42,len-3);
      walkers.push({a,b,dx:dx/len,dz:dz/len,span,offset:.48*side,phase:i*12.65,
        person:person(a[0],base(...a),a[1],0,[0x9a6a58,0xba9c68,0x5b7886,0x817d9d][i],0x484951,0x46362f,.98,0)});
    }stats.walkers=walkers.length;
  }
  N.build=function(){
    lawn();paving(N.plaza,stageYaw,19,18,0xcbc3a2,T.L.pave,.088);
    N.paths.forEach((path,i)=>trail(path,i<2?1.85:1.52,i));
    buildStage();viewingSteps();trailFurniture();
    signpost({x:-1723.5,z:5347.7},'노들섬','물결무대 · 잔디마당',1.09,true);
    signpost({x:-1664.4,z:5377.5},'노들숲','동쪽 강변 산책로',-1.95,false);
    signpost({x:-1873.5,z:5225.6},'북안 전망 쉼터','한강 · 용산 방면',.36,false);
    planting();people();
    stats.meshes=parts.size;
    for(const [g,n] of parts)stats.vertices+=g.n-n;
    parts.clear();Object.assign(W.stats,{nodeulVertices:stats.vertices,nodeulTrees:stats.trees});
  };
  N.draw=function(t,cam){
    if(cam.x< -2080 || cam.x> -1300 || cam.z<5080 || cam.z>5640)return;
    const visible=(x,y,z)=>Math.hypot(cam.x-x,cam.z-z)<92 && SG.gfx.sphereVisible(x,y+1,z,1.7);
    const beat=SG.audio?.nodeulBeat?.() ?? (t*2)%16;
    for(let i=0;i<actors.length;i++){
      const a=actors[i];if(!visible(a.x,a.y,a.z))continue;
      if(i<stats.performers){
        const accent=Math.cos(beat*Math.PI*2);
        const pose=i===1?1:beat%4<.78?2:0;
        SG.people.figure(a.x,a.y,a.z,a.yaw,beat*Math.PI,.095,pose,a.cs,a.cp,a.ch,a.s,
          (i===1 ? .095 : .02)+.033*accent,.022*Math.sin(beat*Math.PI));
      }else SG.people.figure(a.x,a.y,a.z,a.yaw,t+a.x,.02,a.pose,a.cs,a.cp,a.ch,a.s);
    }
    for(const w of walkers){
      const a=w.person,cycle=(t*1.17+w.phase)%(w.span*2),f=cycle<=w.span?1:-1,d=2+(f>0?cycle:w.span*2-cycle);
      const x=w.a[0]+w.dx*d+w.dz*w.offset,z=w.a[1]+w.dz*d-w.dx*w.offset;
      if(visible(x,a.y,z))SG.people.figure(x,base(x,z),z,Math.atan2(w.dx*f,w.dz*f),t*5.7+w.phase,.72,0,a.cs,a.cp,a.ch,a.s);
    }
  };
})();
