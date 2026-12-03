/* 반포대교 분수와 남안 물빛마루. 공연의 파형과 색 순서는 게임용 창작 연출이다. */
(function(){
  'use strict';
  const SG=window.SG,C=SG.city,G=SG.gfx,T=SG.tex,W=SG.world,M=SG.MODE;
  const site={id:'banpo-light',name:'반포 물빛마루',x:1858.7,z:5870.6};
  site.y=C.terrainY(site.x,site.z)+.1;
  const access={id:'banpo-entry',name:'반포 물빛마루 입구',x:1813.5,z:6105.5,rx:1810.88676,rz:6107.72965};
  access.y=C.terrainY(access.x,access.z)+.1;
  access.ry=C.terrainY(access.rx,access.rz)+.12;
  const path=[[access.x,access.z],[1824,6075],[1832,6034],[1835,5977],[1844,5932],[1850,5894],[site.x,site.z]];
  const B=SG.banpo={site,access,path,performing:false};
  const banks=[],strike=[-10,-10,-10],strength=[0,0,0];
  const colors=[[1,.54,.43],[.36,.88,.87],[.69,.58,1]];
  let stream,mist;
  // 마루로 들어가는 차량용 상판과 그 아래 공원 산책길을 높이로 구분한다.
  B.walkFrom=function(player){
    if(player.veh||Math.abs(player.y-C.terrainY(player.x,player.z)-.1)>1.5)return [];
    let best=32*32,at,segment=-1;
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],dx=b[0]-a[0],dz=b[1]-a[1];
      const t=SG.clamp(((player.x-a[0])*dx+(player.z-a[1])*dz)/(dx*dx+dz*dz),0,1);
      const x=a[0]+t*dx,z=a[1]+t*dz,d=(x-player.x)**2+(z-player.z)**2;
      if(d<best){best=d;at=[x,z];segment=i;}
    }
    if(!at)return [];
    const steps=Math.ceil(Math.sqrt(best));
    for(let k=1;k<=steps;k++){
      const x=SG.lerp(player.x,at[0],k/steps),z=SG.lerp(player.z,at[1],k/steps),y=C.terrainY(x,z)+.1;
      if(C.isWater(x,z)||C.pushOut(x,z,.32,y+.2,y+1.65))return [];
    }
    return [at,...path.slice(segment)];
  };
  B.pulse=function(lane,power=1){
    if(!Number.isInteger(lane)||lane<0||lane>=3)return;
    strike[lane]=SG.app.t;strength[lane]=SG.clamp(power,0,1);
  };
  B.camera=function(){
    const cam=G.cam;
    cam.x=site.x;cam.y=site.y+1.68;cam.z=site.z;
    cam.tx=1652;cam.ty=-5;cam.tz=5757;
    cam.fov=SG.clamp(2*Math.atan(Math.tan(.68)*G.h/G.w)*180/Math.PI,30,98);
    cam.focus=[cam.tx,8,cam.tz];
  };
  function promenade(){
    const yaw=Math.atan2(1652-site.x,5757-site.z),sy=Math.sin(yaw),cy=Math.cos(yaw);
    const world=(x,z)=>[site.x+cy*x+sy*z,site.z-sy*x+cy*z];
    const floor=(x,z)=>{const at=world(x,z);return C.terrainY(...at)+.13;};
    const g=W.chunk(site.x,site.z,'detail'), y=site.y;
    for(let i=-21;i<=21;i++){
      const l=i*.34,r=l+.327,coords=[[l,2.2],[r,2.2],[r,-2.4],[l,-2.4]];
      const quad=coords.flatMap(([x,z])=>{const at=world(x,z);return [at[0],floor(x,z),at[1]];});
      g.solid(i%3?0x9d8366:0x927a63).quad(...quad);
    }
    g.at(site.x,y,site.z,yaw);
    for(const x of [-4.7,4.7]){
      for(const p of [-1.06,1.06])g.solid(0x495555).cbox(x+p,0,-1.66,.10,.49,.61);
      for(const z of [-1.9,-1.74,-1.58,-1.42])g.solid(0xb6976d).cbox(x,.47,z,2.62,.09,.13);
      const polygon=[[x-1.33,-2.04],[x+1.33,-2.04],[x+1.33,-1.34],[x-1.33,-1.34]].map(p=>world(...p));
      C.addPolygon(polygon,y-.18,y+.64);
    }
    for(const x of [-7.12,7.12]){
      g.solid(0x24464c).cbox(x,-.15,.10,.23,2.01,.20);
      g.solid(0x22414b).cbox(x,1.17,.10,1.48,.65,.22);
      const sign=T.plain('big','banpo_prom','물빛마루','#234657','#ffe6b6','반포대교  ·  강변 공연');
      W.sign(g,sign,x,1.2,-.018,1.38,.58,0,-1);
      W.sign(g,sign,x,1.2,.218,1.38,.58,0,1);
      const pos=world(x,.1);C.addCyl(...pos,.19,y-.2,y+2.1);
    }
    for(const x of [-7,-3,3,7]){
      g.lay(0,M.LAMP).c(0xffcd86).box(x-.37,.10,2.05,x+.37,.13,2.13);
      const pos=world(x,2.1);W.glow.push(pos[0],y+.16,pos[1],.74,255,199,133,0);
    }
    g.reset();
    // 남단 접속로의 육지 쪽에서 강변 마루까지 이어지는 보행로.
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),nx=-dz/len,nz=dx/len;
      const count=Math.ceil(len/6);
      for(let j=0;j<count;j++){
        const quad=[[j,1],[j+1,1],[j+1,-1],[j,-1]].flatMap(([k,s])=>{
          const x=a[0]+dx*k/count+nx*s*1.4,z=a[1]+dz*k/count+nz*s*1.4;
          return [x,C.terrainY(x,z)+.065,z];
        });g.solid(j%2?0xbab6a4:0xb8b3a1).quad(...quad);
      }
    }
    // 측도에 내리면 보이는 이정표. 안내판과 등은 보행로 오른쪽에 놓는다.
    for(let i=0;i<path.length-1;i++){
      const [x,z]=path[i],q=path[i+1],dx=q[0]-x,dz=q[1]-z,len=Math.hypot(dx,dz);
      const px=x-dz/len*2.1,pz=z+dx/len*2.1,py=C.terrainY(px,pz)+.1;
      const post=W.chunk(px,pz,'detail').at(px,py,pz,Math.atan2(dx,dz));
      post.solid(0x45565a).cbox(0,-.08,0,.12,i===0?2.48:.86,.12);
      if(i===0){
        const plaque=T.plain('big','banpo_gate','반포 물빛마루','#214653','#ffebbd','강변 산책로   240 m');
        post.solid(0x22414b).cbox(0,1.43,0,2.40,.77,.14);
        for(const side of [-1,1])W.sign(post,plaque,0,1.46,.075*side,2.32,.71,0,side);
      }else post.lay(0,M.LAMP).c(0xffdaa2).cbox(0,.72,0,.17,.10,.17);
      C.addCyl(px,pz,.10,py-.13,py+(i===0?2.45:.84));
      W.glow.push(px,py+(i===0?1.65:.76),pz,i===0?1.6:.9,255,221,174,0);post.reset();
    }
  }
  function nozzleBanks(){
    const marker=window.SEOUL_MAP.landmarks.find(l=>l.n==='반포대교');
    const axis=C.nearestRoadPoint(marker.p[0],-marker.p[1],s=>s.road.bridge&&s.name==='반포대로');
    const dx=axis.dx,dz=axis.dz,nx=-dz,nz=dx;
    // 남단은 반포대로, 북단은 녹사평대로다. 양방향의 진짜 바깥 난간을 단면별로 찾는다.
    const roads=C.segments.filter(s=>s.road.bridge&&(s.name==='반포대로'||s.name==='녹사평대로'));
    for(let along=-435;along<=155;along+=7.3){
      const cx=axis.x+dx*along,cz=axis.z+dz*along;
      let left,right;
      for(const s of roads){
        const a=C.nodes[s.a],b=C.nodes[s.b],u=(a.x-cx)*dx+(a.z-cz)*dz,v=(b.x-cx)*dx+(b.z-cz)*dz;
        if(u*v>0||Math.abs(v-u)<1)continue;
        const t=-u/(v-u),x=SG.lerp(a.x,b.x,t),z=SG.lerp(a.z,b.z,t),k=(x-cx)*nx+(z-cz)*nz;
        if(Math.abs(k)>35)continue;
        const y=C.segmentY(s,t)+.55,edge=s.hw+1.43;
        if(!left||k-edge<left.k)left={k:k-edge,y};
        if(!right||k+edge>right.k)right={k:k+edge,y};
      }
      if(!left||!right)continue;
      for(const side of [-1,1]){
        const e=side<0?left:right,x=cx+e.k*nx,z=cz+e.k*nz;
        if(!C.isWater(x+nx*side*31,z+nz*side*31)||e.y<C.waterY+2)continue;
        const lane=along>90?0:along>-45?1:2;
        banks.push({x,y:e.y,z,nx:nx*side,nz:nz*side,along,side,lane});
      }
    }
  }
  function waterMeshes(){
    // x가 0에서 1로 갈 때 4x(1-x)만큼 솟는 곡면을 높이·거리·낙차에 맞춰 변환한다.
    const g=new SG.GB(400);
    for(let i=0;i<14;i++){
      const a=i/14,b=(i+1)/14,ya=4*a*(1-a),yb=4*b*(1-b);
      const wa=.14+.49*a*a,wb=.14+.49*b*b;
      g.solid(0xf1f9ff).quad(a,ya,-wa,b,yb,-wb,b,yb,wb,a,ya,wa);
      g.solid(0xe1f8ff).quad(a,ya-.025,0,b,yb-.025,0,b,yb+.025,0,a,ya+.025,0);
      // 한 가닥이 떨어지면서 두 갈래의 고운 물보라로 풀어진다.
      if(i>=5)for(const side of [-1,1]){
        const qa=side*(a-.28)*(a-.28)*2.9,qb=side*(b-.28)*(b-.28)*2.9;
        g.solid(0xacc9d1).quad(a,ya*.91,qa-wa*.35,b,yb*.91,qb-wb*.35,b,yb*.91,qb+wb*.35,a,ya*.91,qa+wa*.35);
      }
    }
    stream=G.mesh('banpo-fountain-water',g.bake(),{cap:banks.length,transparent:true,cast:false});
    const fog=new SG.GB(16),uv=T.fxCell(1,0);
    fog.lay(T.L.fx).c(0xeefbff).quad(-1,.06,1,1,.06,1,1,.06,-1,-1,.06,-1,...uv)
      .quad(-1,0,0,1,0,0,1,1.3,0,-1,1.3,0,...uv).quad(0,0,-1,0,0,1,0,1.3,1,0,1.3,-1,...uv);
    mist=G.mesh('banpo-fountain-spray',fog.bake(),{cap:banks.length,transparent:true,cast:false});
  }
  B.build=function(){promenade();nozzleBanks();waterMeshes();};
  B.draw=function(t,cam){
    const cx=1593,cz=5600;
    if(!stream||Math.hypot(cam.x-cx,cam.z-cz)>1750||!G.sphereVisible(cx,14,cz,390))return;
    const night=SG.env.night||0,show=B.performing?1:night;
    const pattern=Math.floor(t/13)%3;
    for(let i=0;i<banks.length;i++){
      const n=banks[i],dist=Math.hypot(cam.x-n.x,cam.z-n.z);
      if(dist>1350||dist>700&&Math.floor(i/2)%2||!G.sphereVisible(n.x,n.y,n.z,43))continue;
      const age=t-strike[n.lane],beat=age>=0&&age<1.4?strength[n.lane]*(1-SG.smooth(.12,1.4,age)):0;
      const phase=n.along*.036-t*.9;
      const wave=.5+.5*(pattern===0?Math.sin(phase):pattern===1?Math.cos(n.along*.07)*Math.sin(t*1.12):Math.sin(phase*.57-n.side*Math.cos(t*.65)));
      const reach=8+show*8+wave*(6+show*9)+beat*7, height=4+wave*(3+show*11)+beat*11;
      const color=colors[n.lane],saturation=show*(.62+wave*.3),warm=.11*Math.sin(phase*.41+pattern);
      const r=SG.lerp(.69,SG.clamp(color[0]+warm,0,1),saturation),g=SG.lerp(.83,color[1],saturation),b=SG.lerp(.89,SG.clamp(color[2]-warm,0,1),saturation);
      const offset=G.draw(stream,n.x,n.y,n.z,0,0,0,1,1,1,r,g,b,.60+show*.24+beat*.12,.3+show*.65+beat*.95);
      const row=stream.inst;
      row[offset]=n.nx*reach;row[offset+2]=-n.nz;row[offset+4]=C.waterY+.2-n.y;
      row[offset+5]=height;row[offset+8]=n.nz*reach;row[offset+10]=n.nx;
      const x=n.x+n.nx*reach,z=n.z+n.nz*reach;
      if(dist<700){
        const size=2.3+wave*1.6+beat;
        G.draw(mist,x,C.waterY+.04,z,Math.atan2(n.nx,n.nz),0,0,size*1.3,size*.78,size,r,g,b,.30+show*.17,.45+beat);
        if(show>.2&&i%3===0)G.glow(x,C.waterY+.5,z,3.6+beat*2,r*250,g*250,b*250,2);
      }
    }
  };
})();
