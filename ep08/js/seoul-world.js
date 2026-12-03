/* 서울 실측 지도에서 지형·물·도로·건물을 생성한다. 지도 좌표(x, 북쪽)는 (x, -z)다. */
(function () {
  'use strict';
  const SG = window.SG, map = window.SEOUL_MAP, C = SG.city, T = SG.tex, G = SG.gfx, M = SG.MODE;
  const terrain = map.terrain, W = SG.world = { stats: {}, glow: [], supplementalFootprints: [], starter: { x: -22, z: 54 } };
  const material = T.L, chunks = new Map(), CH = 440;
  const ranges = { earth: [0, Infinity], city: [0, 1050], skyline: [1050, 5100], street: [0, 3100], bridgeView: [3100, 8500], detail: [0, 690], landmark: [0, Infinity], trees: [0, 2200] };
  W.chunk = function (x, z, type) {
    const ix = Math.floor(x / CH), iz = Math.floor(z / CH), key = type + '/' + ix + '/' + iz;
    let item = chunks.get(key);
    if (!item) {
      const r = ranges[type];
      item = { g: new SG.GB(256), lod: { x: (ix + .5) * CH, z: (iz + .5) * CH, half: CH / 2, nearSq: r[0] * r[0], farSq: r[1] * r[1] } };
      chunks.set(key, item);
    }
    return item.g.reset().opaque().seed(0);
  };
  W.sign = function (g, rec, x, y, z, width, height, nx, nz, mode) {
    const hx = nz * width / 2, hz = -nx * width / 2;
    g.lay(rec.l, mode === undefined ? M.SIGN : mode).c(0xffffff)
      .wall(x-hx,z-hz,x+hx,z+hz,y,y+height,rec.u0,rec.u1,rec.v0,rec.v1);
  };
  W.tree = function (x, y, z, size, seed) {
    const g = W.chunk(x,z,'trees');
    g.solid(0x6c5540).cyl(x,y-.3,z,.25*size,3.0*size,5,.17*size,0);
    const tint = [0x49663e,0x668344,0x648950,0x405e43,0x718944,0x527947,0x647d39][Math.trunc(SG.hash(seed,79)*7)];
    g.lay(0,M.FLAT).c(tint).blobS(x,y+4.25*size,z,2.6*size,.9+SG.hash(seed,130)*.24,.47,seed);
  };

  // 그룹별 모든 외곽과 섬을 한 번에 훑는다. 인접한 x에서 변의 순서가 같아 각 물 면은 사다리꼴이다.
  const families = [...new Set(map.water.map(p=>p.n))].map(name => {
    const edges = [];
    for (const ring of map.water.filter(p=>p.n===name)) for (let i=0,j=ring.p.length-1;i<ring.p.length;j=i++) {
      let a=ring.p[j],b=ring.p[i]; if(a[0]===b[0])continue; if(a[0]>b[0]) [a,b]=[b,a];
      edges.push({x0:a[0],x1:b[0],z:-a[1],s:(a[1]-b[1])/(b[0]-a[0])});
    }
    return {name,edges};
  });
  const zAt = (e,x) => e.z + (x-e.x0)*e.s;
  const cuts = (edges,x) => edges.filter(e=>x>=e.x0 && x<e.x1).sort((a,b)=>zAt(a,x)-zAt(b,x));
  const gridHeight = new Float32Array(terrain.nx*terrain.ny);
  const tunnels=new Map(), entranceTiles=new Map();
  function prepareTunnels() {
    if(!C.isTunnelRoad)return;
    for(const r of map.roads.filter(r=>C.isTunnelRoad(r))){
      let total=0;
      const pts=r.p.map(([x,north],i)=>{
        if(i)total+=Math.hypot(x-r.p[i-1][0],north-r.p[i-1][1]);
        return {x,z:-north,y:C.roadY(r,i),s:total};
      });
      const sample=s=>{
        s=SG.clamp(s,0,total);let i=1;while(i<pts.length-1&&pts[i].s<s)i++;
        const a=pts[i-1],b=pts[i],len=b.s-a.s||1,t=(s-a.s)/len;
        return {x:SG.lerp(a.x,b.x,t),z:SG.lerp(a.z,b.z,t),y:SG.lerp(a.y,b.y,t),dx:(b.x-a.x)/len,dz:(b.z-a.z)/len,s};
      };
      const bore={r,pts,total,sample,mouth:[]};tunnels.set(r,bore);
      for(const side of [1,-1]){
        const at=d=>sample(side>0?d:total-d);
        let distance=8;
        while(distance<Math.min(200,total/3)){
          const a=at(distance);if(C.terrainY(a.x,a.z)>a.y+7)break;distance+=2;
        }
        bore.mouth.push(distance);
        for(let d=0;d<distance+8;d+=4){
          const a=at(d),b=at(d+4),hw=r.w/2+1.5,margin=hw+10;
          const seg={a,b,hw,dx:b.x-a.x,dz:b.z-a.z};
          const i0=Math.floor((Math.min(a.x,b.x)-margin-terrain.x0)/terrain.step),i1=Math.floor((Math.max(a.x,b.x)+margin-terrain.x0)/terrain.step);
          const j0=Math.floor((-Math.max(a.z,b.z)-margin-terrain.y0)/terrain.step),j1=Math.floor((-Math.min(a.z,b.z)+margin-terrain.y0)/terrain.step);
          for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
            const key=j*terrain.nx+i;if(!entranceTiles.has(key))entranceTiles.set(key,[]);entranceTiles.get(key).push(seg);
          }
        }
      }
    }
  }
  function cutHeight(x,z,segs) {
    const original=C.terrainY(x,z);let floor=original;
    for(const {a,b,hw,dx,dz} of segs){
      const t=SG.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
      const dist=Math.hypot(x-a.x-dx*t,z-a.z-dz*t);
      if(dist<hw+6)floor=Math.min(floor,SG.lerp(SG.lerp(a.y,b.y,t)-.5,original,SG.smooth(hw-.3,hw+6,dist)));
    }
    return floor;
  }
  const groundNames = new Map();
  const densityKey = (x,z) => Math.floor(x/160)+','+Math.floor(z/160);
  for(const b of map.buildings) {
    if (!C.isSurfaceBuilding(b)) continue;
    const k=densityKey(b.p[0][0],-b.p[0][1]);
    groundNames.set(k,(groundNames.get(k)||0)+1);
  }
  function groundType(x,z,y,slope) {
    const density=groundNames.get(densityKey(x,z))||0;
    const palace=x>-355 && x<125 && z < -1080 && z > -1895;
    const hill=(y>118 || (slope>.22 && y>50)) && density<10;
    if(palace) return material.dirt;
    if(hill || (!density && (y>53 || z>4130)))return material.grass;
    return material.pave;
  }
  W.buildGround = function () {
    const {nx,ny,x0,y0,step} = terrain;
    prepareTunnels();
    const waterVertices=[];
    for(const f of families) {
      const left=map.bbox_m[0]-3,right=map.bbox_m[2]+3;
      const xs = new Set([left,right]); for(const e of f.edges) {if(e.x0>left&&e.x0<right)xs.add(e.x0);if(e.x1>left&&e.x1<right)xs.add(e.x1);}
      for(let x=left;x<right;x+=25)xs.add(x);
      const buckets=[...xs].sort((a,b)=>a-b);
      const wy=(x,z)=>f.name==='한강'?C.waterY:C.terrainY(x,z)-.45;
      for(let i=1;i<buckets.length;i++) {
        const a=buckets[i-1],b=buckets[i],cs=cuts(f.edges,(a+b)/2);
        for(let j=0;j+1<cs.length;j+=2) {
          const lo=cs[j],hi=cs[j+1], amin=Math.max(-map.bbox_m[3]-5,zAt(lo,a)),amax=Math.min(-map.bbox_m[1]+5,zAt(hi,a)),
            bmin=Math.max(-map.bbox_m[3]-5,zAt(lo,b)),bmax=Math.min(-map.bbox_m[1]+5,zAt(hi,b));
          if(amax<=amin && bmax<=bmin)continue;
          waterVertices.push(a,wy(a,amax),amax,b,wy(b,bmax),bmax,b,wy(b,bmin),bmin,a,wy(a,amax),amax,b,wy(b,bmin),bmin,a,wy(a,amin),amin);
        }
      }
    }
    G.setWaterMesh(new Float32Array(waterVertices));
    // 맵의 수면 밑 DEM 오차와 25m 격자가 좁은 하천을 덮지 않도록 바닥만 깎는다.
    for(let i=0;i<nx;i++) {
      const x=x0+i*step;
      const strips=families.flatMap(f=>[-12.5,0,12.5].map(off=>{
        const xx=x+off,cs=cuts(f.edges,xx),s=[];for(let k=0;k+1<cs.length;k+=2)s.push([zAt(cs[k],xx)-13,zAt(cs[k+1],xx)+13]);return {s,han:f.name==='한강'};
      }));
      for(let j=0;j<ny;j++) {
        const z=-y0-j*step;let y=terrain.h[j][i];
        for(const st of strips)if(st.s.some(([a,b])=>z>=a&&z<=b)){y=st.han?Math.min(y,C.waterY-1.5):terrain.h[j][i]-2;break;}
        gridHeight[j*nx+i]=y;
      }
    }
    for(let j=0;j<ny-1;j++) for(let i=0;i<nx-1;i++) {
      const x=x0+i*step,z=-y0-j*step,ii=j*nx+i;
      const a=gridHeight[ii],b=gridHeight[ii+1],c=gridHeight[ii+nx+1],d=gridHeight[ii+nx],y=(a+b+c+d)*.25;
      const x2=i===nx-2?Math.max(x+step,map.bbox_m[2]+2):x+step,z2=j===ny-2?Math.min(z-step,-map.bbox_m[3]-2):z-step;
      const t=groundType(x+12,z-12,y,Math.max(Math.abs(a-c),Math.abs(b-d))/35);
      const mountain=x>-800&&x<2130&&z>910&&z<2660&&y>98;
      let tint=t===material.grass?(mountain?0x809975:0xb8c69e):t===material.dirt?0xd6c7a6:0xbcbcb8;
      const g=W.chunk(x+12,z-12,'earth');g.lay(t).c(SG.shade(tint,.95+.055*SG.vnoise(x*.011,z*.011)));
      const segs=entranceTiles.get(ii);
      if(!segs)g.quad(x,a,z,x2,b,z,x2,c,z2,x,d,z2,x/8,-z/8,x2/8,-z2/8);
      else for(let iz=0;iz<10;iz++)for(let ix=0;ix<10;ix++){
        const xa=x+ix*2.5,za=z-iz*2.5,xb=xa+2.5,zb=za-2.5;
        g.quad(xa,cutHeight(xa,za,segs),za,xb,cutHeight(xb,za,segs),za,xb,cutHeight(xb,zb,segs),zb,xa,cutHeight(xa,zb,segs),zb,xa/8,-za/8,xb/8,-zb/8);
      }
    }
    // 세빛섬처럼 폭이 25m 안팎인 작은 섬도 원자료의 내곽선대로 수면 위에 남긴다.
    for(const ring of map.water.filter(r=>r.role==='inner')){
      const p=clean(ring.p.map(([x,y])=>[x,-y])),box=envelope(p);
      if(box.x1<C.BOUND.x0||box.x0>C.BOUND.x1||box.z1<C.BOUND.z0||box.z0>C.BOUND.z1)continue;
      const g=W.chunk((box.x0+box.x1)/2,(box.z0+box.z1)/2,'earth');
      const top=(x,z)=>Math.max(C.waterY+.32,C.terrainY(x,z)+.025);
      roof(g,p,top,0xc3d0ab,material.grass);
      for(let i=0;i<p.length;i++){
        const a=p[i],b=p[(i+1)%p.length];
        g.lay(material.rock).c(0xb3b8a5).quad(a[0],C.waterY-.5,a[1],b[0],C.waterY-.5,b[1],b[0],top(...b),b[1],a[0],top(...a),a[1]);
      }
    }
  };

  function meshFloor(x,z) {
    const u=SG.clamp((x-terrain.x0)/terrain.step,0,terrain.nx-1),v=SG.clamp((-z-terrain.y0)/terrain.step,0,terrain.ny-1);
    const i=Math.min(terrain.nx-2,Math.floor(u)),j=Math.min(terrain.ny-2,Math.floor(v)),a=j*terrain.nx+i,s=u-i,t=v-j;
    const h0=gridHeight[a],h1=gridHeight[a+1],h2=gridHeight[a+terrain.nx+1],h3=gridHeight[a+terrain.nx];
    return s>=t?h0+(h1-h0)*s+(h2-h1)*t:h0+(h2-h3)*s+(h3-h0)*t;
  }
  const ribbon = (g,a,b,left,right,offset,tex,col,scale,repeat) => {
    const point=(p,s)=>{
      const x=p.x+p.rx*s,z=p.z+p.rz*s;
      const y=(p.bridge||p.tunnel)?p.y:Math.max(meshFloor(x,z),C.terrainY(x,z))+.16;
      return [x,y+offset,z];
    };
    const a0=point(a,left),a1=point(a,right),b0=point(b,left),b1=point(b,right);
    g.lay(tex).c(col).quad(...a0,...a1,...b1,...b0,0,repeat?a.s/scale:.1,(right-left)/scale,repeat?b.s/scale:.29);
  };
  function sharedBore(x,z,r,padding) {
    for(const [other,b] of tunnels){
      if(other===r)continue;
      const width=other.w/2+padding;
      for(let i=1;i<b.pts.length;i++){
        const a=b.pts[i-1],q=b.pts[i],dx=q.x-a.x,dz=q.z-a.z;
        const t=SG.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
        if((x-a.x-t*dx)**2+(z-a.z-t*dz)**2<width*width)return true;
      }
    }
    return false;
  }
  function lining(r,p,q,bore) {
    const mid=(p.s+q.s)/2,roof=mid>=bore.mouth[0]-3&&mid<=bore.total-bore.mouth[1]+3,hw=r.w/2+1.22;
    const g=W.chunk((p.x+q.x)/2,(p.z+q.z)/2,'street'),h=6.2;
    const sidePoint=(t,sg,y,shift=0)=>[t.x+t.rx*sg*(hw+shift),t.y+y,t.z+t.rz*sg*(hw+shift)];
    for(const sg of [-1,1]){
      const a=sidePoint(p,sg,0),b=sidePoint(q,sg,0);
      // 2호터널의 나란한 방향별 선형은 일부 차폭이 겹친다. 두 통로 사이에는 벽을 세우지 않는다.
      if(sharedBore((a[0]+b[0])/2,(a[2]+b[2])/2,r,.35))continue;
      const topA=roof?h:Math.min(h,Math.max(.72,C.terrainY(a[0],a[2])-p.y+.3)),topB=roof?h:Math.min(h,Math.max(.72,C.terrainY(b[0],b[2])-q.y+.3));
      let wall=[a,b,sidePoint(q,sg,topB),sidePoint(p,sg,topA)];
      if(sg>0)wall=wall.reverse();
      g.lay(material.concrete).c(roof?0xb8bcb9:0xd2cabc).quad(...wall[0],...wall[1],...wall[2],...wall[3],0,0,(q.s-p.s)/4,topA/4);
      g.solid(0xb09a68).beam(...sidePoint(p,sg,.9,-.04),...sidePoint(q,sg,.9,-.04),.13);
      if(roof && Math.floor(p.s/13)!==Math.floor(q.s/13)){
        const start=sidePoint(p,sg,h-.68,-.09),end=sidePoint(q,sg,h-.68,-.09);
        g.lay(0,M.LED).c(0xffdeaa).beam(...start,...end,.21,.13);
        W.glow.push(start[0],start[1],start[2],1.6,255,215,155,2);
      }
    }
    if(roof){
      const a=sidePoint(p,-1,h),b=sidePoint(q,-1,h),c=sidePoint(q,1,h),d=sidePoint(p,1,h);
      g.lay(material.concrete).c(0x8a8e8b).quad(...a,...b,...c,...d,0,0,(q.s-p.s)/6,hw/3);
      // 입구 위 지형이 바닥으로 내려간 짧은 구간에는 갱구의 상면도 보인다.
      if(mid<bore.mouth[0]+19||mid>bore.total-bore.mouth[1]-19)g.solid(0x94918a).quad(...d,...c,...b,...a);
    }
  }
  function portalFrames(bore) {
    for(let i=0;i<2;i++){
      const p=bore.sample(i?bore.total-bore.mouth[1]:bore.mouth[0]),{x,y,z}=p,hw=bore.r.w/2+1.35;
      const dx=i?-p.dx:p.dx,dz=i?-p.dz:p.dz;
      const g=W.chunk(x,z,'street').at(x,y,z,Math.atan2(dx,dz));
      g.solid(0xb9b8af).box(-hw,6.18,-1,hw,7.18,2.9,63);
      for(const side of [-1,1]){
        const wx=x+dz*side*hw,wz=z-dx*side*hw;
        if(sharedBore(wx,wz,bore.r,.55))continue;
        g.solid(0xb9b8af).cbox(side*hw,0,.9,.72,7.18,3.8);
      }
      g.reset();const name=bore.r.n==='삼일대로'?'남산1호터널':bore.r.n==='녹사평대로'?'남산3호터널':'남산2호터널';
      W.sign(g,T.plain('h','portal_'+name,name,'#224c6d','#fff'),x-dx*1.05,y+6.22,z-dz*1.05,5.5,.9,-dx,-dz);
    }
  }
  // 위쪽 두 꼭짓점의 순서를 바꾸면 외측 법선이 양쪽 모두 강을 향한다.
  function deckFascia(g,side,ax,az,ay,bx,bz,by,top) {
    if(side>0)g.quad(bx,by+top,bz,ax,ay+top,az,ax,ay-1.45,az,bx,by-1.45,bz);
    else g.quad(ax,ay+top,az,bx,by+top,bz,bx,by-1.45,bz,ax,ay-1.45,az);
    // 차도에서 볼 수 있는 난간 안쪽은 상판 위까지만 막는다.
    if(top<=0)return;
    if(side>0)g.quad(ax,ay+top,az,bx,by+top,bz,bx,by,bz,ax,ay,az);
    else g.quad(bx,by+top,bz,ax,ay+top,az,ax,ay,az,bx,by,bz);
  }
  function bridgeRail(g,p,q,side,hw,riverSpan) {
    const offset=side*(hw+1.13);
    const ax=p.x+p.rx*offset,az=p.z+p.rz*offset,bx=q.x+q.rx*offset,bz=q.z+q.rz*offset;
    const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
    if(len<.01)return;
    const nx=-dz/len*side,nz=dx/len*side;
    const strips=riverSpan?Math.max(1,Math.ceil(len/7),Math.ceil(Math.abs(q.y-p.y)/.35)):1;
    for(let i=0;i<strips;i++){
      const u=i/strips,v=(i+1)/strips,x0=ax+dx*u,z0=az+dz*u,x1=ax+dx*v,z1=az+dz*v;
      const y0=SG.lerp(p.y,q.y,u),y1=SG.lerp(p.y,q.y,v),y=(y0+y1)/2,x=(x0+x1)/2,z=(z0+z1)/2;
      const overRiver=riverSpan&&C.waterName(x,z)==='한강';
      const raised=riverSpan&&(overRiver||y-C.groundY(x+nx*1.5,z+nz*1.5,y+.6)>1.9);
      // 수상 차도 사이 또는 지상 진입로의 실제 평면 합류부는 열린 상태로 둔다.
      const adjoining=riverSpan&&[0,1.8,3.6].some(step=>{
        const road=C.roadAt(x+nx*step,z+nz*step,y);
        return road && Math.abs(y-road.y)<(overRiver?2.8:1.25);
      });
      const top=adjoining?-.04:1.06;
      deckFascia(g.solid(0x737c83),side,x0,z0,y0,x1,z1,y1,top);
      if(adjoining)continue;
      g.solid(0xcdd4ce).beam(x0,y0+1.07,z0,x1,y1+1.07,z1,.2);
      if(raised) {
        const hx=nx*.10,hz=nz*.10;
        C.addPolygon([[x0-hx,z0-hz],[x1-hx,z1-hz],[x1+hx,z1+hz],[x0+hx,z0+hz]],
          Math.min(y0,y1)-.04,Math.max(y0,y1)+1.17).bridgeRail=true;
      }
    }
  }
  W.buildRoads=function () {
    for (let ri=0;ri<map.roads.length;ri++) {
      const r=map.roads[ri],hw=r.w/2,pts=r.p.map(p=>({x:p[0],z:-p[1]}));
      const riverSpan = C.isRiverBridge(r);
      const bore=tunnels.get(r);
      const crossBanpo=!!r.bridge && /반포대로/.test(r.n||'');
      let s0=0;
      for(let i=1;i<pts.length;i++) {
        const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);if(len<.1)continue;
        const roadRX=-dz/len,roadRZ=dx/len,baseA=C.roadY(r,i-1),baseB=C.roadY(r,i);
        const n=Math.ceil(len/(r.bridge?24:9));
        const normal=(k)=>{
          if(!k || k===pts.length-1)return [roadRX,roadRZ];
          const prev=pts[k-1],cur=pts[k],next=pts[k+1],la=Math.hypot(cur.x-prev.x,cur.z-prev.z)||1,lb=Math.hypot(next.x-cur.x,next.z-cur.z)||1;
          const ax=-(cur.z-prev.z)/la,az=(cur.x-prev.x)/la,bx=-(next.z-cur.z)/lb,bz=(next.x-cur.x)/lb;
          const den=Math.max(.55,1+ax*bx+az*bz);return [(ax+bx)/den,(az+bz)/den];
        };
        const na=normal(i-1),nb=normal(i);
        const pAt=k=>{const t=k/n,x=a.x+dx*t,z=a.z+dz*t,nm=k===0?na:k===n?nb:[roadRX,roadRZ];
          return {x,z,s:s0+t*len,bridge:r.bridge,tunnel:!!bore,y:bore?SG.lerp(baseA,baseB,t):r.bridge?Math.max(C.terrainY(x,z)+.12,baseA+(baseB-baseA)*t):C.terrainY(x,z)+.16,rx:nm[0],rz:nm[1]};};
        let p=pAt(0);
        for(let k=1;k<=n;k++){
          const q=pAt(k),x=(p.x+q.x)/2,z=(p.z+q.z)/2;
          if(x<map.bbox_m[0]-50||x>map.bbox_m[2]+50||z< -map.bbox_m[3]-50||z> -map.bbox_m[1]+50){p=q;continue;}
          const g=W.chunk(x,z,'street');
          ribbon(g,p,q,-hw-1.25,hw+1.25,-.015,material.pave,0xd9d7cc,3,true);
          ribbon(g,p,q,-hw,hw,.045,material.asphalt,0xf5f6f6,8,true);
          if (riverSpan) {
            // 동일한 구역 경계에서 상세 도로가 사라지면 얇은 상판과 측면만 이어 그린다.
            const far = W.chunk(x,z,'bridgeView'), edge = hw + 1.15;
            ribbon(far,p,q,-edge,edge,.04,material.asphalt,0xe9ebec,8,true);
            for (const side of [-edge,edge]) {
              const ax=p.x+p.rx*side, az=p.z+p.rz*side, bx=q.x+q.rx*side, bz=q.z+q.rz*side;
              deckFascia(far.solid(0x89979b),side,ax,az,p.y,bx,bz,q.y,.58);
            }
          }
          if(bore)lining(r,p,q,bore);
          p=q;
        }
        // 표시는 가까운 청크에만 두고 동일한 경사면을 따른다.
        for(let k=0;k<n;k++){
          const p=pAt(k),q=pAt(k+1),g=W.chunk((p.x+q.x)/2,(p.z+q.z)/2,'detail');
          g.decal(); ribbon(g,p,q,-.09,.09,.095,material.lines,0xffd14a,1,false);
          if(r.w>=13)for(const sign of [-1,1])ribbon(g,p,q,sign*hw*.51-.07,sign*hw*.51+.07,.095,material.lines,0xfaf8e9,8,true);
          if(r.bridge) {
            const l=W.chunk((p.x+q.x)/2,(p.z+q.z)/2,'street');
            for(const side of [-1,1]){
              const d=side*(hw+1.13), ax=p.x+p.rx*d,az=p.z+p.rz*d;
              bridgeRail(l,p,q,side,hw,riverSpan);
              if(crossBanpo&&Math.floor(p.s/22)!==Math.floor(q.s/22))W.glow.push(ax,p.y+.7,az,3.4,70+Math.floor(SG.hash(k,i)*185),125,245,0);
            }
            if(Math.floor(p.s/53)!==Math.floor(q.s/53)&&C.isWater(q.x,q.z)){const bottom=C.waterY-1;if(q.y>bottom+1)l.solid(0xa6a7a3).cyl(q.x,bottom,q.z,1.6,q.y-bottom,8,2.3);}
          }
        }
        // 버스·택시 영업에 쓰는 간선도로 표지와 가로등
        const count=bore?0:Math.floor((s0+len)/64)-Math.floor(s0/64);
        for(let j=0;j<count;j++) {
          const s=(Math.floor(s0/64)+j+1)*64,t=(s-s0)/len,side=((s/64)|0)%2?1:-1;
          const x=a.x+dx*t+roadRX*(hw+1)*side,z=a.z+dz*t+roadRZ*(hw+1)*side;
          if (x<map.bbox_m[0]||x>map.bbox_m[2]||z< -map.bbox_m[3]||z> -map.bbox_m[1])continue;
          const y=r.bridge?baseA+(baseB-baseA)*t:C.terrainY(x,z),g=W.chunk(x,z,'detail');
          g.solid(0x69747b).cyl(x,y,z,.12,7.6,5,.075,0).beam(x,y+7.52,z,x-roadRX*side*1.9,y+7.85,z-roadRZ*side*1.9,.12);
          g.lay(0,M.LAMP).c(0xffeccd).cbox(x-roadRX*side*1.9,y+7.75,z-roadRZ*side*1.9,.56,.11,.4);
          W.glow.push(x-roadRX*side*1.9,y+7.74,z-roadRZ*side*1.9,2.65,255,229,186,0);
          if(r.n && ((s/64)|0)%5===1)W.sign(g,T.roadSign(r.n),x,y+3.9,z,3.2,.8,-dx/len,-dz/len,M.PLAIN);
        }
        s0+=len;
      }
      if(bore)portalFrames(bore);
    }
  };

  const palette=[0xf4f0e6,0xe0dbd3,0xe9e7e0,0xc9cecf,0xe4d8cd,0xd8d0bd,0xdde2e1];
  function area(points){let a=0;for(let i=0,j=points.length-1;i<points.length;j=i++)a+=points[j][0]*points[i][1]-points[i][0]*points[j][1];return a*.5;}
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  function clean(points) {
    const p=[];for(const q of points){const end=p[p.length-1];if(!end||end[0]!==q[0]||end[1]!==q[1])p.push(q);}
    if(p.length>1&&p[0][0]===p.at(-1)[0]&&p[0][1]===p.at(-1)[1])p.pop();
    for(let i=p.length-1;i>=0&&p.length>3;i--){const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length];if(Math.abs(cross(a,b,c))<.002)p.splice(i,1);}
    if(area(p)>0)p.reverse();return p;
  }
  function roof(g,p,y,color,layer){
    if(layer===undefined)g.solid(color);else g.lay(layer).c(color);
    const indices=p.map((v,i)=>i),base=g.n;
    for(const [x,z] of p)g.v(x,typeof y==='function'?y(x,z):y,z,0,1,0,x*.12,z*.12);
    while(indices.length>2){
      if(indices.length===3){
        const [ia,ib,ic]=indices,turn=cross(p[ia],p[ib],p[ic]);
        if(Math.abs(turn)>.00001)g.I.push(base+ia,base+(turn<0?ib:ic),base+(turn<0?ic:ib));
        break;
      }
      let clipped=false;
      for(let k=0;k<indices.length;k++){
        const ia=indices[(k+indices.length-1)%indices.length],ib=indices[k],ic=indices[(k+1)%indices.length];
        const a=p[ia],b=p[ib],c=p[ic];if(cross(a,b,c)>=-.001)continue;
        if(indices.some(j=>j!==ia&&j!==ib&&j!==ic&&cross(a,b,p[j])<-.0001&&cross(b,c,p[j])<-.0001&&cross(c,a,p[j])<-.0001))continue;
        g.I.push(base+ia,base+ib,base+ic);indices.splice(k,1);clipped=true;break;
      }
      if(!clipped)break;
    }
  }
  const facadeNames=['f_stucco','f_tile','f_brick','f_concrete','f_office','f_glassC','f_glassA','f_glassB','f_apt'];
  function envelope(p) {const x=p.map(q=>q[0]),z=p.map(q=>q[1]);return {x0:Math.min(...x),x1:Math.max(...x),z0:Math.min(...z),z1:Math.max(...z)};}
  W.buildingCount=map.buildings.filter(C.isSurfaceBuilding).length;
  function building(b,id,synthetic){
    const p=clean(b.p.map(q=>[q[0],-q[1]]));if(p.length<3||Math.abs(area(p))<.01)return;
    const box=envelope(p),cx=(box.x0+box.x1)/2,cz=(box.z0+box.z1)/2,base=C.buildingBase(b),top=base+Math.max(1,b.h);
    if(!synthetic && W.historicFootprint && W.historicFootprint(b,id,p,box,base)){
      // 실제 경계는 낮은 지대석으로 유지하며 전용 성문·정전이 모든 거리에서 보인다.
      const foundation=W.chunk(cx,cz,'landmark');
      roof(foundation,p,base+.14,0xb8b3a5);
      for(let i=0;i<p.length;i++){
        const a=p[i],d=p[(i+1)%p.length];
        foundation.solid(0xa9a493).wall(a[0],a[1],d[0],d[1],base-.45,base+.14);
      }
      return;
    }
    const R=SG.rng(id+17591),palace=cx> -355&&cx<145&&cz< -1095&&cz> -1825;
    const typ=palace?'f_palace':b.h>=60?R.pick(['f_glassA','f_glassB','f_glassC','f_office','f_apt']):b.h>=29?R.pick(facadeNames.slice(4)):R.pick(facadeNames.slice(0,5));
    const bodyCol=R.pick(palette),roofCol=palace?0x504e4b:R.pick([0x8d9290,0xa7a6a1,0x98a29c,0x838f8b,0x76958b,0xa7aba8]),floor=Math.max(1,Math.round(b.h/3.55))*.25;
    let bottom=base-.38;
    for(const q of p)bottom=Math.min(bottom,C.terrainY(q[0],q[1])-.35);
    const g=W.chunk(cx,cz,'city'),offset=R.int(0,3)/4;
    g.seed(id&255).lay(material[typ],M.FACADE).c(bodyCol);
    let front=0,longest=0;
    for(let i=0;i<p.length;i++){
      const a=p[i],d=p[(i+1)%p.length],len=Math.hypot(d[0]-a[0],d[1]-a[1]);
      if(len>longest){front=i;longest=len;}
      g.wall(a[0],a[1],d[0],d[1],bottom,top,offset,offset+Math.max(1,Math.round(len/2.8))*.25,offset,offset+floor);
    }
    roof(g,p,top,roofCol);
    // 먼 구역은 낮은 집의 부대 설비를 빼고 주축에 맞춘 단순 체적을 사용한다.
    if(b.h>=5) {
      const a=p[front],d=p[(front+1)%p.length],ux=(d[0]-a[0])/longest,uz=(d[1]-a[1])/longest;
      let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity;
      for(const q of p){const x=q[0]-cx,z=q[1]-cz,u=x*ux+z*uz,v=-x*uz+z*ux;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v);}
      const rect=[[u0,v1],[u1,v1],[u1,v0],[u0,v0]].map(([u,v])=>[cx+u*ux-v*uz,cz+u*uz+v*ux]);
      const far=W.chunk(cx,cz,'skyline');far.seed(id&255).lay(material[typ],M.FACADE).c(bodyCol);
      for(let i=0;i<4;i++){const a=rect[i],d=rect[(i+1)%4];far.wall(a[0],a[1],d[0],d[1],bottom,top,0,Math.max(1,Math.hypot(a[0]-d[0],a[1]-d[1])/12),0,floor);}
      roof(far,rect,top,roofCol);
    }
    if(!palace && b.h>5 && longest>5 && (synthetic||R()<.34)) {
      const a=p[front],d=p[(front+1)%p.length],nx=-(d[1]-a[1])/longest,nz=(d[0]-a[0])/longest,mx=(a[0]+d[0])/2,mz=(a[1]+d[1])/2;
      const det=W.chunk(cx,cz,'detail'),sy=Math.max(C.terrainY(mx,mz),bottom),sh=Math.min(3.35,top-sy-.75);
      if(sh>1.5) {
        det.lay(material.f_shop,M.SHOP).c(0xf2f0eb).wall(a[0]+nx*.05,a[1]+nz*.05,d[0]+nx*.05,d[1]+nz*.05,sy,sy+sh,0,Math.max(.25,Math.round(longest/3)/4),.5,.75);
        W.sign(det,R.pick(R()<.22?T.pool.neon:T.pool.h),mx+nx*.12,sy+sh,mz+nz*.12,Math.min(longest*.84,11),Math.min(1.3,top-sy-sh),nx,nz);
      }
      if(b.h>=12 && b.h<57 && longest>9 && R()<.5){
        const x=cx*.3+a[0]*.7,z=cz*.3+a[1]*.7;
        det.solid(0xa6aea9).cbox(x,top,z,2.4,1.35,1.8);
      }
    }
    if(synthetic){ C.addPolygon(p,bottom,top); W.supplementalFootprints.push(b.p); }
    if(!synthetic && W.decorateBuilding)W.decorateBuilding(b,p,box,base,top,id);
  }
  W.buildBuildings=(begin,end)=>{
    for(let i=begin;i<Math.min(end,map.buildings.length);i++){
      const b=map.buildings[i];
      if(C.isSurfaceBuilding(b))building(b,i,false);
    }
  };
  function fillGaps(){
    let count=0;
    for(let i=0;i<map.roads.length;i++){
      const r=map.roads[i];if(r.bridge||tunnels.has(r)||r.t==='trunk')continue;
      const R=SG.rng(i+8221);let offset=R.range(12,27);
      for(let k=1;k<r.p.length;k++){
        const a=r.p[k-1],b=r.p[k],dx=b[0]-a[0],dz=a[1]-b[1],len=Math.hypot(dx,dz);if(!len)continue;
        const ux=dx/len,uz=dz/len,rx=-uz,rz=ux;
        for(;offset<len;offset+=R.range(23,43)){
          const x=a[0]+ux*offset,z=-a[1]+uz*offset;if(z<2130||z>4780||x< -1770||x>2640)continue;
          for(const sg of [-1,1]){
            const depth=R.range(7.5,15),width=R.range(8,18),off=(r.w/2+3.5+depth/2)*sg,cx=x+rx*off,cz=z+rz*off;
            if((groundNames.get(densityKey(cx,cz))||0)>=7 || C.isWater(cx,cz) || C.terrainY(cx,cz)>156)continue;
            const coords=[[1,1],[1,-1],[-1,-1],[-1,1]].map(([s,t])=>[cx+ux*width/2*s+rx*depth/2*t,cz+uz*width/2*s+rz*depth/2*t]);
            const y=C.terrainY(cx,cz);
            if(C.pushOut(cx,cz,Math.hypot(width,depth)/2+.9,y-1,y+16))continue;
            if(C.pois && ['stores','stations','depots','taxiStands','races','parking','homes','dropoffs'].some(key=>(C.pois[key]||[]).some(p=>Math.abs(p.x-cx)<width*.72+5&&Math.abs(p.z-cz)<depth*.72+5)))continue;
            const other=coords.some(([px,pz])=>{const edge=C.nearestRoadPoint(px,pz);return edge && Math.hypot(px-edge.x,pz-edge.z)<edge.hw+1;});if(other)continue;
            const synthetic={p:coords.map(([px,pz])=>[px,-pz]),h:3.2*R.int(2,5)};
            building(synthetic,40000+count++,true);
          }
        }
        offset-=len;
      }
    }
    W.stats.supplemental=count;
  }
  W.buildDetails=function(){
    fillGaps();
    W.buildCable();
    const random=SG.rng(72811);let treeCount=0;
    for(let gx=-920;gx<2030;gx+=14.4)for(let gz=960;gz<2680;gz+=14.4){
      const x=gx+random.range(-5.3,5.3),z=gz+random.range(-5.3,5.3),y=C.terrainY(x,z);
      if(y<88 || (groundNames.get(densityKey(x,z))||0)>5 || C.isWater(x,z))continue;
      // 공원 외곽은 성기고 능선은 수관이 이어진다. 같은 격자에 작은 계곡과 숲 빈터도 둔다.
      const density=SG.smooth(88,158,y)*.72+.18+.18*SG.vnoise(x*.008,z*.008);
      if(random()>density)continue;
      if(Math.hypot(x-902.7,z-1639.3)<50||C.pushOut(x,z,1.2,y-1,y+6))continue;
      const cable=C.pois.cable;if(cable&&[cable.lo,cable.up].some(p=>Math.hypot(x-p.x,z-p.z)<21))continue;
      const near=C.nearestRoadPoint(x,z);if(near && Math.hypot(near.x-x,near.z-z)<near.hw+3&&(!tunnels.has(near.road)||y<near.y+8))continue;
      const size=random.range(1.9,3.15);
      if(W.cableCars?.treeObstructs(x,y,z,size)||SG.namsan.clearOfTrail(x,z,size))continue;
      W.tree(x,y,z,size,++treeCount);
    }
    W.stats.trees=treeCount;W.stats.tunnelBores=tunnels.size;
    if(W.landmarks)W.landmarks();
    SG.market.build();SG.hotteokStall.build();SG.busLine.build();
    SG.nodeul.build();
    SG.banpo.build();
    SG.stream.build();
    SG.namsan.build();SG.heungin.build();
    W.sigHeads=[];
    for(const sig of C.signals||[])for(const approach of sig.approaches){
      const {dx,dz,hw}=approach,rx=-dz,rz=dx;
      const x=sig.x-dx*(hw+4)+rx*(hw+1),z=sig.z-dz*(hw+4)+rz*(hw+1),y=C.groundY(x,z);
      const tx=x-rx*hw*.65,tz=z-rz*hw*.65,g=W.chunk(x,z,'detail');
      g.solid(0x555e62).cyl(x,y,z,.12,5.95,5,.08,0).beam(x,y+5.86,z,tx,y+5.91,tz,.12);
      g.at(tx,y+5.43,tz,Math.atan2(-dx,-dz)).solid(0x272c30).box(-.82,-.22,-.15,.82,.22,.15,63).reset();
      W.sigHeads.push({x:tx-dx*.17,z:tz-dz*.17,y:y+5.43,id:sig.id,dx,dz,rx,rz});
    }
  };
  W.finalize=function(){
    let vertices=0,triangles=0;
    W.stats.chunks=chunks.size;
    for(const [key,c] of chunks){const b=c.g.bake();vertices+=b.n;triangles+=b.idx.length/3;G.addStatic(b,c.lod);chunks.delete(key);}
    G.setStaticGlow(W.glow);Object.assign(W.stats,{verts:vertices,tris:triangles,glows:W.glow.length/8,buildings:W.buildingCount,roads:map.roads.length});W.glow=[];
  };
  W.initDyn=function(){
    if(!W.cableCars)return;
    const g=new SG.GB(1050);
    g.solid(0x555f61).cbox(0,-.13,0,.17,.21,.83);
    for(const z of [-.62,.62])g.beam(0,-.09,0,0,-.79,z,.10);
    g.solid(0xe4debf).cbox(0,-.97,0,2.5,.20,3.9,63);
    g.solid(0x47545a).cbox(0,-3.05,0,2.48,.11,3.88,63);
    for(const side of [-1,1]){
      const x=side*1.19,z=side*1.89;
      g.solid(0xbf674a).cbox(x,-2.95,0,.10,.70,3.8).cbox(0,-2.95,z,2.44,.70,.10);
      g.solid(0xebdba9).cbox(x,-2.53,0,.12,.07,3.84).cbox(0,-2.53,z,2.46,.07,.12);
      g.solid(0x4f6062).cbox(x,-2.28,0,.10,.065,3.84,63).cbox(0,-2.28,z,2.45,.065,.10,63);
      for(const edge of [-1,1])g.cbox(x,-2.23,edge*1.88,.085,1.28,.09,63);
      for(const door of [-.5,.5])g.cbox(x,-2.94,door,.055,1.98,.048,63);
      // 도시를 바라보는 앞뒤 창은 중앙 기둥 없이 비우고 측벽에 손잡이와 접이식 좌석을 단다.
      g.solid(0x7a888b,100).beam(side*1.06,-1.99,-1.72,side*1.06,-1.99,1.72,.035);
      for(const end of [-1.20,1.20]){
        g.solid(0xa4815d).cbox(side*.98,-2.60,end,.38,.095,.69,63);
        g.solid(0x505e60).cbox(side*1.06,-2.92,end,.09,.32,.10);
      }
    }
    for(const z of [-1.2,1.2])g.solid(0xf7e7bb).cbox(0,-1.01,z,.28,.05,.57,63);
    W.cabin=G.mesh('namsan-cabin',g.bake(),{cap:2});
    const glass=new SG.GB(24);
    glass.solid(0xb7d9df,85).c(0xb7d9df,55).cbox(0,-2.22,0,2.35,1.25,3.74,60);
    W.cabinGlass=G.mesh('namsan-cabin-glass',glass.bake(),{cap:2,transparent:true});
  };
  W.update=function(t,env,cam){
    SG.market.draw(t,cam);SG.hotteokStall.draw(t,cam);
    SG.nodeul.draw(t,cam);
    SG.banpo.draw(t,cam);
    W.gangnamTaxi.draw(cam);
    if(W.cabin)for(let k=0;k<2;k++){
      const line=W.cableCars,at=line.cabinAt(k,t),ride=SG.player.cableRide;
      G.draw(W.cabin,...at,line.yaw,0,0,1,1,1);
      if(!(ride?.cabin===k && ride.windowView && ride.stage==='ride')){
        G.draw(W.cabinGlass,...at,line.yaw,0,0,1,1,1);
      }
    }
    const uv=T.fxCell(1,0);
    for(const h of W.sigHeads) {
      const dx=cam.x-h.x,dz=cam.z-h.z;if(dx*dx+dz*dz>34000||dx*h.dx+dz*h.dz>0)continue;
      const state=C.signalState(h.id,h.dx,h.dz,t),col=state===0?[255,62,44]:state===1?[56,255,112]:[255,198,40];
      const off=state===0?-.49:state===1?.49:0,px=h.x+h.rx*off,pz=h.z+h.rz*off,r=.19,rx=h.rx*r,rz=h.rz*r;
      G.quad(0,px-rx,h.y-r,pz-rz,px+rx,h.y-r,pz+rz,px+rx,h.y+r,pz+rz,px-rx,h.y+r,pz-rz,T.L.fx,...col,255,...uv);
      G.glow(px,h.y,pz,1.15,...col,2);
    }
  };
})();
