/* 삼일대로 편의점에서 가톨릭회관의 북쪽 골목을 돌아 실제 저층 건물의 인화 창구로 간다. */
(function () {
  'use strict';
  const SG=window.SG,C=SG.city,W=SG.world,T=SG.tex,M=SG.MODE;
  const shop={id:'photo',name:'볕담사진관',x:750.98,z:144.85,y:C.terrainY(750.98,144.85)+.1};
  const points=[[849.702,182.334],[838.1,154.2],[829.2,150.9],[820.5,150.9],[811.5,151.9],
    [799,152.6],[784,153.8],[768.7,145.2],[758,141.6],[shop.x,shop.z]];
  SG.myeong={shop,points,build,path,guide,get access(){return C.pois.stores.find(p=>p.at==='명동');}};
  const length=(x,z)=>Math.hypot(x,z);
  function join(x,z) {
    const options=[];
    for(let i=1;i<points.length;i++) {
      const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1];
      const t=SG.clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);
      const px=a[0]+dx*t,pz=a[1]+dz*t,d=length(px-x,pz-z);
      if(d<35)options.push({i,x:px,z:pz,d});
    }
    options.sort((a,b)=>a.d-b.d);
    return options.find(q=>{
      const steps=Math.max(1,Math.ceil(q.d/.55));let previous=C.groundY(x,z);
      for(let k=0;k<=steps;k++) {
        const px=SG.lerp(x,q.x,k/steps),pz=SG.lerp(z,q.z,k/steps),y=C.groundY(px,pz,previous+.6);
        if(C.isWater(px,pz)||Math.abs(y-previous)>.6||C.pushOut(px,pz,.36,y+.18,y+1.68))return false;
        previous=y;
      }
      return true;
    });
  }
  function path(x,z,to='photo') {
    if(to!=='photo'&&to!=='store')return [];
    const q=join(x,z);if(!q)return [];
    const result=[[x,z]];
    const nodes=to==='store'?points.slice(0,q.i).reverse():points.slice(q.i);
    for(const pos of [[q.x,q.z],...nodes]){
      const last=result[result.length-1];
      if(length(last[0]-pos[0],last[1]-pos[1])>.02)result.push(pos);
    }
    return result;
  }
  function guide(x,z,to='photo'){
    if(to==='store')return '삼일대로 쪽 보라색 모아24';
    if(x>835&&z>156)return '편의점에서 북쪽으로 · 회관 모퉁이에서 왼쪽';
    if(x>780)return '가톨릭회관 뒤편 벽돌길을 따라 직진';
    return '파란 차양 아래 볕담사진관 인화 창구';
  }

  function local(x,z,nx,nz) {
    const y=C.groundY(x,z), yaw=Math.atan2(nx,nz);
    const at=(u,v)=>[x+nz*u+nx*v,z-nx*u+nz*v];
    const g=W.chunk(x,z,'detail').at(x,y,z,yaw);
    return {g,y,at,solid(l,r,b,f,lo,hi){
      C.addPolygon([[l,b],[r,b],[r,f],[l,f]].map(([u,v])=>at(u,v)),y+lo,y+hi);
    },glow(u,h,v,r,red,green,blue){
      const [gx,gz]=at(u,v);W.glow.push(gx,y+h,gz,r,red,green,blue,0);
    }};
  }
  function storeFront(p){
    const frame=local(p.x-p.nx*3.35,p.z-p.nz*3.35,p.nx,p.nz),g=frame.g;
    // 도로 쪽 기존 접수 표식과 도로변 정차 공간에서 물러난 독립형 편의점.
    frame.solid(-3.1,3.1,-2.50,.40,-.18,2.91);
    g.solid(0xdfd8c6).box(-3.10,-.18,-2.5,3.10,2.76,.37);
    g.solid(0x423d56).cbox(0,.06,.40,6.13,.28,.11);
    g.solid(0x44375d).box(-3.27,2.71,-2.59,3.27,3.36,.79);
    g.solid(0x72d7b7).cbox(0,2.74,.81,6.51,.09,.06);
    g.solid(0xdedecf).box(-3.29,3.35,-2.64,3.29,3.44,.84);
    W.sign(g,T.storeBand(),0,2.84,.81,6.31,.48,0,1);
    // 유리 뒤의 진열 선반과 우유·음료 병. 북쪽 끝은 배송용 납작한 포장 선반이다.
    g.solid(0x32464a).box(-2.98,.36,.37,1.30,2.53,.42);
    for(let shelf=0;shelf<3;shelf++) {
      const h=.56+shelf*.60;
      g.solid(0xd5dbc7).cbox(-.86,h,.455,3.92,.055,.15);
      for(let k=0;k<15;k++){
        const px=-2.71+k*.26, palette=[0xe7ac5b,0xdbc9a4,0x9ba982,0xc88267,0xe2d469];
        g.solid(palette[(k+shelf*2)%palette.length]).cbox(px,h+.055,.45,.166,.23+(k%3)*.045,.08);
        g.solid(0xe8ded0).cbox(px,h+.124,.496,.15,.068,.012);
      }
    }
    for(const u of [-2.95,-.90,1.28])g.solid(0x849796).cbox(u,.34,.54,.075,2.17,.11);
    g.solid(0x52696b).box(1.43,.09,.42,2.88,2.55,.48);
    g.solid(0x344951).cbox(2.15,.34,.49,1.09,1.82,.042);
    g.solid(0xe8dcb6).cbox(1.80,1.02,.55,.05,.42,.065);
    W.sign(g,T.plain('h','myeong_branch','명동점','#45345d','#ffefd1','삼일대로 택배 접수'),2.17,1.74,.52,1.04,.39,0,1);
    g.solid(0x72563f).cbox(-2.30,.15,.64,1.25,.51,.40);
    for(let k=0;k<4;k++)g.solid(k%2?0xdbbd89:0xd2ac72).cbox(-2.32+k%2*.035,.66+.075*k,.65,.83,.071,.41);
    g.lay(0,M.LAMP).c(0xffeab9).box(-2.95,2.68,.62,2.89,2.71,.66);
    frame.glow(0,2.69,.68,1.1,255,225,173);
    g.reset();
  }
  function print(kind) {
    return T.sign('sq','myeong_print_'+kind,(ctx,w,h)=>{
      const colors=kind===0?['#e0b698','#e7ccae','#6d8991','#36596a']:['#dfabb3','#f2c89a','#758793','#3e6170'];
      ctx.fillStyle='#efe7ce';ctx.fillRect(0,0,w,h);
      ctx.save();ctx.translate(w*.07,h*.07);ctx.scale(w*.86/100,h*.74/80);
      ctx.fillStyle=colors[0];ctx.fillRect(0,0,100,80);
      ctx.fillStyle=colors[1];ctx.beginPath();ctx.arc(kind===0?70:26,24,12,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=colors[2];ctx.beginPath();ctx.moveTo(0,62);ctx.lineTo(0,51);ctx.lineTo(20,42);
      ctx.lineTo(38,47);ctx.lineTo(58,36);ctx.lineTo(76,43);ctx.lineTo(100,30);ctx.lineTo(100,80);ctx.lineTo(0,80);ctx.fill();
      ctx.fillStyle=colors[3];
      if(kind===0) {
        ctx.beginPath();ctx.moveTo(0,74);ctx.lineTo(37,55);ctx.lineTo(48,42);ctx.lineTo(56,43);ctx.lineTo(74,59);ctx.lineTo(100,73);ctx.lineTo(100,80);ctx.lineTo(0,80);ctx.fill();
        ctx.fillRect(49,18,2,28);ctx.fillRect(46,19,8,5);ctx.fillRect(49.6,9,1,12);
      }else{
        ctx.fillRect(0,60,100,20);ctx.fillRect(0,49,100,3);
        for(let n=0;n<4;n++){const x=n*28-4;ctx.fillRect(x,51,3,12);ctx.beginPath();
          ctx.moveTo(x+1,50);ctx.quadraticCurveTo(x+14,31,x+28,50);ctx.strokeStyle=colors[3];ctx.lineWidth=2.4;ctx.stroke();}
        ctx.fillStyle=colors[1];for(let j=0;j<4;j++)ctx.fillRect(15+j*15,65+j%2*3,9-j,1.1);
      }
      ctx.restore();
    });
  }
  function photoFront(){
    // 지도 건물 7756의 북쪽 변 (746.4,147.3)~(755.8,146.7). 원래 외곽에 덧댄 1층 상점.
    const nx=-.6/Math.hypot(9.4,.6),nz=-9.4/Math.hypot(9.4,.6);
    const frame=local(751.10,147,nx,nz),g=frame.g;
    g.solid(0x9d7860).box(-3.68,-.19,-.08,3.68,3.85,.15);
    g.solid(0x375667).box(-3.65,.12,.14,3.65,2.82,.20);
    g.solid(0xddd1af).cbox(0,.10,.21,7.30,.14,.10);
    g.solid(0x253e49).box(-3.48,.72,.21,.59,2.61,.24);
    const drawings=[print(0),print(1)];
    for(let k=0;k<3;k++) {
      const x=-2.79+k*1.12;g.solid(0xb88b6b).cbox(x,1.03,.27,1.05,1.33,.055);
      W.sign(g,drawings[k%2],x,1.07,.31,.97,1.25,0,1,M.FLAT);
    }
    g.solid(0xa98b69).cbox(-1.43,.59,.30,4.22,.13,.27);
    g.solid(0x6c8b91).box(.70,.59,.20,2.14,2.65,.24);
    g.solid(0x203f4b).cbox(1.42,.95,.248,1.26,1.39,.025);
    W.sign(g,T.plain('h','myeong_hatch','인화 접수','#294653','#ffe6b5'),1.42,1.61,.27,1.12,.37,0,1);
    g.solid(0xbc9975).cbox(1.42,.89,.41,1.67,.09,.57);
    g.solid(0xdcaf79).cbox(1.13,.98,.40,.53,.06,.28);
    g.solid(0x344b50).box(2.31,.08,.19,3.44,2.64,.25);
    g.solid(0x638086).cbox(2.88,.62,.26,.89,1.81,.05);
    g.solid(0xf0d5a5).cbox(2.55,1.02,.30,.045,.40,.06);
    // 3.4m 높이의 남색 캔버스 차양과 실제 골목에서 읽히는 벽·돌출 간판.
    g.solid(0x1c3949).box(-3.74,3.21,.05,3.74,3.96,.26);
    W.sign(g,T.plain('h','myeong_photo','볕담사진관','#1e4050','#ffe6b3','명동  ·  필름 현상 · 인화'),0,3.26,.275,7.18,.65,0,1);
    for(let i=0;i<13;i++){
      const a=-3.75+i*7.50/13,b=a+7.50/13;
      g.solid(i%2?0x46677c:0x587d8d).quad(a,2.97,.22,b,2.97,.22,b,2.68,1.12,a,2.68,1.12)
        .quad(a,2.67,1.12,b,2.67,1.12,b,2.96,.22,a,2.96,.22)
        .quad(a,2.51,1.12,b,2.51,1.12,b,2.68,1.12,a,2.68,1.12);
    }
    for(const x of [-3.53,3.53])g.solid(0x5d655f).beam(x,2.40,.24,x,2.72,1.02,.037);
    g.solid(0x474c47).beam(-3.52,3.9,.18,-3.52,3.9,1.34,.065);
    g.solid(0xcaa975).cbox(-3.52,3.10,.88,.16,.71,.88);
    const blade=T.plain('sq','myeong_film','필름','#293e49','#ffe3ac','현상');
    W.sign(g,blade,-3.61,3.14,.88,.77,.61,-1,0);W.sign(g,blade,-3.43,3.14,.88,.77,.61,1,0);
    g.lay(0,M.LAMP).c(0xffdba5).box(-3.27,2.75,.73,3.29,2.79,.79);
    frame.glow(-1.65,2.79,.75,.9,255,205,149);frame.glow(1.56,2.79,.75,.9,255,205,149);
    frame.solid(-3.69,3.69,.03,.34,-.18,2.45);
    frame.solid(.59,2.25,.34,.70,.84,.99);g.reset();
  }
  function lane(){
    const normals=points.slice(1).map((b,i)=>{
      const a=points[i],dx=b[0]-a[0],dz=b[1]-a[1],d=length(dx,dz);return [-dz/d,dx/d];
    });
    const joins=points.map((p,i)=>{
      const a=normals[Math.max(0,i-1)],b=normals[Math.min(i,normals.length-1)],k=1+a[0]*b[0]+a[1]*b[1];
      return [(a[0]+b[0])/k,(a[1]+b[1])/k];
    });
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1],d=length(dx,dz);
      const g=W.chunk(a[0],a[1],'detail'),n=Math.ceil(d/3);
      function corner(t,side){
        const x=a[0]+dx*t+side*SG.lerp(joins[i-1][0],joins[i][0],t);
        const z=a[1]+dz*t+side*SG.lerp(joins[i-1][1],joins[i][1],t);
        return [x,C.terrainY(x,z)+(i===1?.185:.115),z];
      }
      for(let k=0;k<n;k++){
        const t=k/n,u=(k+1)/n;
        // 중앙의 따뜻한 벽돌띠와 좁은 화강석 가장자리가 회관 뒤 꺾이는 길에서도 이어진다.
        for(const [l,r,tint] of [[-1.22,-1.04,0xbcb4a6],[-1.04,1.04,0xba957b],[1.04,1.22,0xbcb4a6]]){
          g.lay(T.L.pave).c(tint).quad(...corner(t,r),...corner(u,r),...corner(u,l),...corner(t,l),
            k*d/n/2.25,0,(k+1)*d/n/2.25,(r-l)/2.25);
        }
      }
    }
  }
  function waypost(x,z,nx,nz,title,sub,back){
    const f=local(x,z,nx,nz),g=f.g;
    g.solid(0x455357).cbox(0,-.09,0,.09,2.65,.09);
    g.solid(0xb79669).cbox(0,1.96,0,1.83,.56,.09);
    W.sign(g,T.plain('h','myeong_way_'+title,title,'#2b4952','#ffe8b7',sub),0,1.985,.051,1.76,.51,0,1);
    W.sign(g,T.plain('h','myeong_back_'+back,back,'#4a425b','#fff1ce','삼일대로 방면'),0,1.985,-.051,1.76,.51,0,-1);
    g.solid(0xcca16b).cbox(0,2.50,0,1.90,.055,.13);
    C.addCyl(x,z,.10,f.y-.12,f.y+2.56);g.reset();
  }
  function build(store){
    points[0]=[store.x,store.z];shop.y=C.groundY(shop.x,shop.z);
    lane();storeFront(store);photoFront();
    waypost(839.5,151.7,.38,.925,'← 볕담사진관','가톨릭회관 뒤편','모아24 →');
    waypost(782.8,156.1,.990,-.141,'볕담사진관 ↗','파란 차양 · 인화 창구','모아24 ←');
  }
})();
