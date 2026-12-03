/* 서울의 주요 장소들은 같은 지형/좌표 위에 현장별 실루엣을 더한다. */
(function(){
  'use strict';
  const SG=window.SG,W=SG.world,C=SG.city,T=SG.tex,M=SG.MODE,map=window.SEOUL_MAP;
  const sign=(name,sub,bg='#163b47',fg='#fff')=>T.plain('big','local_'+name,name,bg,fg,sub);
  const here=(name)=>{const l=map.landmarks.find(l=>l.n===name);return [l.p[0],-l.p[1]];};
  const base=(x,z)=>C.terrainY(x,z);
  function hanRoof(g,w,d,y,h) {
    const shape=(u,side,t)=>{
      const half=w*(.5-.13*t),x=u*half,z=side*d*.5*(1-t);
      return [x,y+h*(.64*t+.36*t*t)+h*.24*Math.pow(Math.abs(u),4)*(1-t),z];
    };
    for(const side of [-1,1])for(let row=0;row<4;row++)for(let k=0;k<12;k++){
      const a=k/6-1,b=(k+1)/6-1,t=row/4,u=(row+1)/4;
      let q=[shape(a,side,t),shape(b,side,t),shape(b,side,u),shape(a,side,u)];if(side<0)q=q.reverse();
      g.solid((row+k)%3===1?0x45525b:0x35444e).quad(...q[0],...q[1],...q[2],...q[3]);
      if(!row){const l=shape(a,side,t),r=shape(b,side,t);g.solid(0x9d8066).beam(...l,...r,.25);}
    }
    for(const s of [-1,1]){
      const a=shape(s,1,0),b=shape(s,-1,0),ridge=shape(s,1,1);
      g.solid(0x414e54).tri(...a,...ridge,...b).tri(...b,...ridge,...a);
    }
    g.solid(0xafad98).beam(...shape(-1,1,1),...shape(1,1,1),.32);
  }
  function haetae(g,x,z) {
    g.solid(0xb4afa3).cbox(x,0,z,2.55,.48,3.05).cbox(x,.48,z,2.2,.87,2.65);
    g.lay(0,M.FLAT).c(0xd5d1c3).blobS(x,2.18,z-.14,.91,1.18,.13,32)
      .blobS(x,3.08,z+.41,.73,.99,.09,21).blobS(x,2.95,z+.93,.44,.71,.08,10);
    for(const side of [-1,1]){
      g.solid(0xc9c4b5).cyl(x+side*.54,1.34,z+.42,.22,.99,8,.2)
        .cbox(x+side*.54,1.34,z+.64,.5,.22,.69);
      g.lay(0,M.FLAT).c(0xb9b5a8).blobS(x+side*.53,3.36,z+.31,.24,1.19,.15,12);
    }
    g.solid(0xd4cfc0).cyl(x,3.65,z+.24,.16,.51,7,.025);
  }
  function gateStone(g,x,z,y,w,d,wall,yaw,royal) {
    const front=d*.44,r=royal?2.3:3.5,spring=royal?2.7:2.45,extent=w*.53;
    const arches=royal?[-10,0,10]:[0],colors=[0xc5c1b2,0xd3cdbe,0xbcb7ac,0xccc5b6,0xc1bcaf];
    const cc=Math.cos(yaw||0),ss=Math.sin(yaw||0);
    function blocker(left,right,low,high,back=-front,face=front){
      const poly=[[left,back],[right,back],[right,face],[left,face]].map(([a,b])=>[x+a*cc+b*ss,z-a*ss+b*cc]);
      C.addPolygon(poly,y+low,y+high);
    }
    function pier(left,right) {
      if(right<=left)return;
      g.solid(0xb6b1a5).box(left,-.42,-front,right,wall,front,63);
      for(const side of [-1,1])for(let j=0;j<9;j++){
        const h0=j*wall/9,h1=(j+1)*wall/9-.035;
        for(let a=left-(j%2)*.88;a<right;a+=1.9){
          const p=Math.max(a,left)+.017,q=Math.min(a+1.87,right);if(q-p<.04)continue;
          g.solid(colors[(j+Math.floor(Math.abs(a)*7))%5]);
          if(side===1)g.wall(p,front+.025,q,front+.025,h0,h1);else g.wall(q,-front-.025,p,-front-.025,h0,h1);
        }
      }
      blocker(left,right,-.4,wall+1);
    }
    let from=-extent;
    for(const center of arches) {
      pier(from,center-r);from=center+r;
      for(let n=0;n<16;n++) {
        const a=n*Math.PI/16,b=(n+1)*Math.PI/16,xa=center+r*Math.cos(a),xb=center+r*Math.cos(b),
          ya=spring+r*Math.sin(a),yb=spring+r*Math.sin(b),xa2=center+(r+.61)*Math.cos(a),xb2=center+(r+.61)*Math.cos(b),
          ya2=spring+(r+.61)*Math.sin(a),yb2=spring+(r+.61)*Math.sin(b);
        for(const side of [-1,1]){
          const zz=side*front,zo=zz+side*.085;
          const face=[[xb,yb,zz],[xa,ya,zz],[xa,wall,zz],[xb,wall,zz]];
          const voussoir=[[xb,yb,zo],[xa,ya,zo],[xa2,ya2,zo],[xb2,yb2,zo]];
          if(side<0){face.reverse();voussoir.reverse();}
          g.solid(0xc7c2b3).quad(...face[0],...face[1],...face[2],...face[3]);
          g.solid(colors[(n+2)%5]).quad(...voussoir[0],...voussoir[1],...voussoir[2],...voussoir[3]);
        }
        g.solid(0x898579).quad(xa,ya,front,xb,yb,front,xb,yb,-front,xa,ya,-front);
      }
      blocker(center-r,center+r,spring+r,wall+1);
    }
    pier(from,extent);
    g.solid(0xe1dbcc).box(-extent-.17,wall-.16,-front-.16,extent+.17,wall+.25,front+.16,63);
    for(const side of [-1,1]){
      const lo=side<0?-extent-13:extent,hi=side<0?-extent:extent+13;
      g.solid(0xbcb5a6).box(lo,-.37,-front*.59,hi,3.1,front*.3);
      g.solid(0x4d5252).box(lo-.18,3.1,-front*.61,hi+.18,3.45,front*.32);
      blocker(lo,hi,-.4,3.45,-front*.59,front*.3);
      if(royal){
        const px=side*(extent+3.1),pz=front+3.8;
        haetae(g,px,pz);
        C.addCyl(x+px*cc+pz*ss,z-px*ss+pz*cc,1.24,y,y+3.6);
      }
    }
  }
  function palaceHall(x,z,y,w,d,gate,yaw,name) {
    const g=W.chunk(x,z,'landmark').at(x,y,z,yaw||0);
    const wall=gate?7.4:4.7;
    if(gate){
      gateStone(g,x,z,y,w,d,wall,yaw,name==='광화문');
    }else{
      g.solid(0xc5bdae).box(-w*.53,0,-d*.53,w*.53,1.3,d*.53).box(-w*.5,1.3,-d*.5,w*.5,2.65,d*.5);
      g.lay(T.L.f_palace,M.FACADE).c(0xccaca0).wallsRect(-w*.4,-d*.4,w*.4,d*.4,2.65,wall+3.1,3.2,3);
    }
    let floor=wall;for(let level=0;level<2;level++){
      const sc=level?.75:1, height=level?3.45:3.9;
      g.solid(0x315e53).box(-w*.46*sc,floor,-d*.39*sc,w*.46*sc,floor+.42,d*.39*sc);
      for(const side of [-1,1])for(let i=0;i<=6;i++){const px=(i/6-.5)*w*.79*sc;g.solid(0x8a443a).cyl(px,floor+.4,side*d*.31*sc,.34,height,8);}
      g.lay(T.L.f_palace,M.FACADE).c(0xb19d80).wallsRect(-w*.38*sc,-d*.26*sc,w*.38*sc,d*.26*sc,floor+.48,floor+height,2.6,3.3);
      g.solid(0x386d55).box(-w*.46*sc,floor+height,-d*.4*sc,w*.46*sc,floor+height+.56,d*.4*sc);
      if(level===0){
        const text=name==='광화문'?'光化門':name==='숭례문'?'崇禮門':'勤政殿',vertical=name==='숭례문';
        const plaque=T.sign(vertical?'v':'h','heritage_'+name,(ctx,pw,ph)=>{
          ctx.fillStyle='#201f1a';ctx.fillRect(0,0,pw,ph);ctx.strokeStyle='#9d8051';ctx.lineWidth=4;ctx.strokeRect(3,3,pw-6,ph-6);
          if(vertical){[...text].forEach((c,k)=>T.text(ctx,c,pw/2,ph*(.2+.3*k),pw*.76,Math.min(pw*.66,ph*.24),'#ebdfc5',800));}
          else T.text(ctx,text,pw/2,ph*.5,pw*.83,ph*.72,'#e8c881',800);
        });
        W.sign(g,plaque,0,floor+(vertical?.8:2.15),d*.405,vertical?1.25:5.4,vertical?3.05:1.5,0,1,M.PLAIN);
      }
      hanRoof(g,w*sc,d*sc,floor+height+.38,level?3.2:2.27);floor+=height+1.95;
    }
  }
  function cathedral(p,baseY,id){
    // 가장 북쪽의 정면 변이 종탑 입구다. 본당의 장축은 이 변에 수직으로 남남동을 향한다.
    let a=p[0],b=p[1];
    for(let i=0;i<p.length;i++){
      const next=p[(i+1)%p.length];
      if(p[i][1]+next[1]<a[1]+b[1]){a=p[i];b=next;}
    }
    if(a[0]>b[0])[a,b]=[b,a];
    const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,yaw=Math.atan2(a[1]-b[1],b[0]-a[0]);
    const co=Math.cos(yaw),si=Math.sin(yaw),g=W.chunk(x,z,'landmark').at(x,baseY,z,yaw).seed(id&255);
    const plan=p.map(q=>[(q[0]-x)*co-(q[1]-z)*si,(q[0]-x)*si+(q[1]-z)*co]);
    const brick=0xf3e3d7,slate=0x56646b,stone=0x655e58,cap=0xb7a595;
    function wall(ax,az,bx,bz,lo,hi){
      g.lay(T.L.brickwall).c(brick).wall(ax,az,bx,bz,lo,hi,0,Math.hypot(bx-ax,bz-az)/5,lo/5,hi/5);
    }
    function walls(x0,z0,x1,z1,lo,hi){
      wall(x0,z1,x1,z1,lo,hi);wall(x1,z1,x1,z0,lo,hi);wall(x1,z0,x0,z0,lo,hi);wall(x0,z0,x0,z1,lo,hi);
    }
    // 측랑은 OSM의 불규칙한 외벽에서 시작해 높은 신랑과 다각형 후진으로 올라간다.
    const inset=([u,v])=>[u*.39,13.3,v>42?42+(v-42)*.59:v];
    for(let i=0;i<plan.length;i++){
      const [u,v]=plan[i],[u2,v2]=plan[(i+1)%plan.length],l=inset([u,v]),r=inset([u2,v2]);
      wall(u,v,u2,v2,-1,8.2);
      g.solid(slate).quad(u,8.2,v,u2,8.2,v2,...r,...l);
      g.tri(...l,...r,0,13.3,32);
    }
    // 뾰족아치의 벽돌 테두리와 유리를 각각 한 겹씩 그린다. 앞면은 지정된 외벽 법선을 따른다.
    function lancet(cx,cz,nx,nz,bottom,w,h,glass=0x566f79,door=false){
      const at=(u,v,off)=>[cx+nz*u+nx*off,bottom+v,cz-nx*u+nz*off];
      function panel(width,height,off){
        const half=width/2,spring=height*.62;
        const rim=[[-half,0],[half,0],[half,spring],[half*.82,spring+(height-spring)*.50],
          [half*.49,spring+(height-spring)*.80],[0,height],[-half*.49,spring+(height-spring)*.80],[-half*.82,spring+(height-spring)*.50],[-half,spring]];
        const center=at(0,spring*.64,off);
        for(let i=0;i<rim.length;i++)g.tri(...center,...at(...rim[i],off),...at(...rim[(i+1)%rim.length],off));
      }
      g.solid(stone);panel(w+.40,h+.34,.06);
      g.lay(0,door?M.PLAIN:M.NIGHT).c(glass);panel(w,h,.10);
      g.solid(door?0x574334:cap).beam(...at(0,0,.13),...at(0,h*.94,.13),door?.15:.095);
      if(!door)g.beam(...at(-w*.48,h*.49,.13),...at(w*.48,h*.49,.13),.09);
    }
    // 장축 신랑과 직각으로 만나는 익랑. 지붕 양쪽 면의 법선은 항상 위쪽이다.
    function gable(x0,z0,x1,z1,eave,peak,across){
      walls(x0,z0,x1,z1,8.15,eave);
      const mx=(x0+x1)/2,mz=(z0+z1)/2;
      if(across){
        g.solid(slate).quad(x0,eave,z0,x0,peak,mz,x1,peak,mz,x1,eave,z0)
          .quad(x0,peak,mz,x0,eave,z1,x1,eave,z1,x1,peak,mz);
        g.solid(0x965e50).tri(x1,eave,z1,x1,eave,z0,x1,peak,mz).tri(x0,eave,z0,x0,eave,z1,x0,peak,mz);
      }else{
        g.solid(slate).quad(x0,eave,z1,mx,peak,z1,mx,peak,z0,x0,eave,z0)
          .quad(mx,peak,z1,x1,eave,z1,x1,eave,z0,mx,peak,z0);
        g.solid(0x965e50).tri(x0,eave,z1,x1,eave,z1,mx,peak,z1).tri(x1,eave,z0,x0,eave,z0,mx,peak,z0);
      }
    }
    gable(-6.4,9.4,6.4,46.2,17.6,23,false);
    gable(-14.25,34.5,14.25,43.1,14.15,20.8,true);
    g.solid(0xad6b54).prism(0,12.5,46.2,7.05,4.1,8,7.05,Math.PI/8);
    g.solid(slate).prism(0,16.6,46.2,7.22,5.4,8,.04,Math.PI/8);
    for(const side of [-1,1]){
      // 외벽의 측랑 창과 신랑의 고창은 서로 다른 높이에서 지붕 위로 드러난다.
      const sideEdge=plan.findIndex((q,i)=>side*q[0]>13 && side*plan[(i+1)%plan.length][0]>13 && Math.abs(q[1]-plan[(i+1)%plan.length][1])>25);
      if(sideEdge<0)continue;
      const o=plan[sideEdge],e=plan[(sideEdge+1)%plan.length];
      for(const v of [14.1,19.0,23.9,28.8,33.7,39,43.1]){
        const u=o[0]+(e[0]-o[0])*(v-o[1])/(e[1]-o[1]);
        lancet(u,v,side,0,2.05,2.35,5.25);
        g.solid(stone).cbox(u-side*.13,-.2,v+1.91,.54,7.9,.47);
        if(v<34)lancet(side*6.4,v,side,0,13.48,2.24,3.5);
      }
      lancet(side*14.25,38.8,side,0,9.25,3.75,6.7,0x687989);
      lancet(side*10.25,10.93,0,-1,1.8,2.8,5.7);
    }
    const towerZ=5.2;
    walls(-5.52,.17,5.52,10.23,-.64,23.4);
    walls(-4.65,.55,4.65,9.85,23.35,32.9);
    for(const [y,w,h] of [[8.9,11.25,.34],[17.5,11.24,.34],[23.0,11.15,.55],[26.65,9.57,.28],[32.55,9.62,.52]])g.solid(stone).cbox(0,y,towerZ,w,h,w*.94);
    for(const s of [-1,1])for(const end of [-1,1]){
      const u=s*4.95,v=towerZ+end*4.46;
      g.solid(stone).cbox(u,-.42,v,1.24,17.9,1.26).cbox(u,17.48,v,.95,6.05,.95)
        .cbox(s*4.14,23.45,towerZ+end*4.22,.73,9.4,.73);
      g.solid(cap).prism(s*4.14,32.83,towerZ+end*4.22,.68,2.65,4,.03,Math.PI/4);
    }
    lancet(0,.17,0,-1,.16,4.12,7.65,0x3e322a,true);
    for(const [nx,nz] of [[0,-1],[1,0],[0,1],[-1,0]]){
      const towerFace=nz<0?5.03:nz>0?5.03:5.52;
      const cx=nx*towerFace,cz=towerZ+nz*towerFace;
      for(const d of [-1.55,1.55])lancet(cx+nz*d,cz-nx*d,nx,nz,10.5,1.65,5.85);
      const face=4.65;
      for(const d of [-1.46,1.46])lancet(nx*face+nz*d,towerZ+nz*face-nx*d,nx,nz,27.2,1.65,4.65,0x404d54);
      const clock=(u,v,off)=>[cx+nz*u+nx*off,20.55+v,cz-nx*u+nz*off];
      for(let k=0;k<20;k++){
        const t=k*Math.PI/10,q=t+Math.PI/10;
        g.lay(0,M.NIGHT).c(0xd1c5ab).tri(...clock(0,0,.11),...clock(1.27*Math.cos(t),1.27*Math.sin(t),.11),...clock(1.27*Math.cos(q),1.27*Math.sin(q),.11));
      }
      g.solid(stone).beam(...clock(0,0,.15),...clock(.12,.87,.15),.14).beam(...clock(0,0,.15),...clock(.60,-.15,.15),.14);
    }
    g.solid(0x53676b).prism(0,32.98,towerZ,5.08,2.0,8,3.94,Math.PI/8)
      .prism(0,34.98,towerZ,3.94,10.0,8,.085,Math.PI/8);
    g.solid(0xc3b28f).cyl(0,44.96,towerZ,.13,2.10,8,.075).cbox(0,46.28,towerZ,1.25,.15,.14);
    W.cathedralSpire={x:x+si*towerZ,y:baseY+34,z:z+co*towerZ};
    const entry=W.cathedralEntry={name:'명동대성당',x:x-si*3.8,z:z-co*3.8};
    const door=[entry.x,entry.z];
    const approaches=[
      [[756.21,571.85],[767,537],[769,463],[771,459],[757,351],[759,295],[773,287],door],
      [[881.47,238.66],[873,251],[857,261],door]
    ];
    // 좁은 골목의 지면을 따라 검사해야 언덕과 벽 모서리를 가로지르는 지름길이 생기지 않는다.
    entry.walkFrom=function(px,pz,roadRoute){
      let best=null,shortest=Infinity;
      for(const path of approaches){
        let tail=0;
        for(let i=path.length-1;i>=0;i--){
          const [tx,tz]=path[i],length=Math.hypot(tx-px,tz-pz);
          if(i<path.length-1)tail+=Math.hypot(tx-path[i+1][0],tz-path[i+1][1]);
          if(length>122 || length+tail>=shortest)continue;
          let clear=true;
          const count=Math.max(1,Math.ceil(length));
          for(let k=1;k<=count && clear;k++){
            const ax=SG.lerp(px,tx,k/count),az=SG.lerp(pz,tz,k/count),ground=C.groundY(ax,az);
            clear=!C.pushOut(ax,az,.52,ground+.35,ground+1.7);
          }
          if(clear){best=[[px,pz],...path.slice(i)];shortest=length+tail;}
        }
      }
      if(best)return best;
      const street=approaches[1],route=roadRoute(...street[0]);
      return route.length?route.concat(street.slice(1)):[];
    };
    g.reset();
  }
  W.historicFootprint=function(b,id,p,box,y) {
    if(b.n==='흥인지문'||b.n==='동대문역 7번출구')return true;
    if(b.n==='명동대성당 본당'){cathedral(p,y,id);return true;}
    if(id===9635)return true; // 본당 정면의 네 꼭짓점과 일치하는 OSM 종탑 부품(47m).
    if(b.n==='남산공원 남산봉수대')return true; // 정상길의 실측 석축과 연조를 사용한다.
    if(id===4666||id===4667)return true; // 숭례문 석축의 두 실측 기초
    if(b.n!=='광화문' && b.n!=='근정전')return false;
    const x=(box.x0+box.x1)/2,z=(box.z0+box.z1)/2;
    palaceHall(x,z,y+.14,box.x1-box.x0,Math.min(box.z1-box.z0,29),b.n==='광화문',-.035,b.n);
    return true;
  };
  W.decorateBuilding=function(b,p,box,baseY,top) {
    // 주요 건물의 외곽선과 높이는 그대로 사용하고 실제 지붕선을 그 위에 더한다.
    const x=(box.x0+box.x1)/2,z=(box.z0+box.z1)/2,w=box.x1-box.x0,d=box.z1-box.z0;
    if(b.n==='경회루'){
      const g=W.chunk(x,z,'landmark').at(x,top,z,0);hanRoof(g,Math.max(w,d)*1.03,Math.min(w,d),0,4.5);
    }else if(x>-365&&x<135&&z< -1130&&z> -1850&&b.h<15&&w>6&&d>5){
      const g=W.chunk(x,z,'city').at(x,top,z,w>=d?0:Math.PI/2);hanRoof(g,Math.max(w,d)+1.4,Math.min(w,d)+1.4,0,Math.min(3,Math.min(w,d)*.36));
    }
    if(b.n==='용산역'){
      const g=W.chunk(x,z,'landmark');
      W.sign(g,sign('용산역','YONGSAN STATION'),x,top-8,box.z1+.25,32,6,0,1);
    }
    if(b.n==='서울특별시청'){
      const g=W.chunk(x,z,'landmark');
      for(let k=0;k<24;k++){
        const a=k/24,zface=box.z1+.5,xA=box.x0+w*a,xB=xA+w/24,up=top+1+5*Math.sin(a*2.5),bz=zface+4+2*Math.sin(a*4);
        g.lay(T.L.f_glassB,M.FACADE,185,k).c(0xb5d5d9);
        g.quad(xA,baseY+6,zface,xB,baseY+6,zface,xB,up-5,bz,xA,up-5,bz,a*9,0,(a+1/24)*9,2.2);
        g.solid(0xa4c0c2).quad(xA,up-5,bz,xB,up-5,bz,xB,up,bz+1.3,xA,up,bz+1.3);
        g.solid(0xaecad0).beam(xA,baseY+6,zface+.15,xA,up,bz+1.4,.17);
      }
    }
    if(b.n==='문화역서울284'){
      const g=W.chunk(x,z,'landmark');
      g.at(x,baseY,z,Math.PI/2).solid(0x914e42).cbox(0,b.h-.5,0,22,4.8,17);
      g.solid(0xe4d5ba).cbox(0,b.h+4,0,23,1,18);
      g.solid(0x6e9290).cyl(0,b.h+5,0,8.7,5.3,20,7.3).cyl(0,b.h+10.3,0,7.3,4.7,20,2.6).cyl(0,b.h+15,0,2.6,2.8,12,.8);
    }
  };
  function tower(){
    const [x,z]=here('N서울타워'),y=base(x,z),g=W.chunk(x,z,'landmark');
    g.solid(0xc8c0af).cyl(x,y-1,z,17,4.2,28,16.1).cyl(x,y+3,z,10,11,20,7.8);
    g.solid(0xe9e6d8).cyl(x,y+14,z,6.7,115,24,3.9);
    g.solid(0xf0ece1).cyl(x,y+128,z,4.4,9.2,24,15.1);
    g.lay(T.L.f_glassB,M.FACADE,180).c(0xc3d1d4).cyl(x,y+137,z,15.1,8.2,32,13.8);
    g.solid(0xe9e6d9).cyl(x,y+145.2,z,14.5,2.4,32).cyl(x,y+147.6,z,14.1,4.5,32,9.5)
      .cyl(x,y+152,z,9.5,5,28,6.4).cyl(x,y+157,z,3.5,29,16,2.2);
    for(let k=0;k<8;k++)g.solid(k%2?0xdc775b:0xf2eee4).cyl(x,y+186+k*5.8,z,2.2-k*.20,5.8,12,2-k*.20);
    g.solid(0xeee6d5).cyl(x,y+232.4,z,.44,4.3,8,.1);
    for(let i=0;i<20;i++){const a=i*Math.PI/10;W.glow.push(x+Math.cos(a)*14.2,y+140,z+Math.sin(a)*14.2,4,104,212,246,0);}
    W.glow.push(x,y+236.7,z,6,255,84,60,2);C.addCyl(x,z,11,y-.5,y+155);
    C.addCyl(x,z,17,y-1,y+3.2);
  }
  function ddp(){
    const [plazaX,plazaZ]=here('동대문디자인플라자'),x=plazaX+13,z=plazaZ+8,y=base(x,z),g=W.chunk(x,z,'landmark').at(x,y,z,-.54);
    const panels=64, profiles=[[.79,0],[.98,3.8],[1,8],[.96,14],[.78,22],[.55,25.4],[.24,26],[0.001,25.3]];
    const at=(k,row)=>{const a=2*Math.PI*k/panels,[s,h]=profiles[row],v=Math.sin(a),u=Math.cos(a);
      return [u*80*s + 9*(1-s*s),h+(row>2?3.0*v-1.65*u:0),v*(38+8*u)*s+5*Math.sin(2*a)*s];};
    for(let row=0;row<profiles.length-1;row++)for(let k=0;k<panels;k++){
      const a=at(k,row),b=at(k+1,row),c=at(k+1,row+1),d=at(k,row+1);
      if(row===1)g.lay(T.L.f_glassC,M.FACADE,174).c(0x8ba5ad);
      else g.solid(SG.shade(row<2?0x88979c:0xc5c9c7,.92+.08*SG.hash(k,row)),132);
      g.quad(...b,...a,...d,...c,k/24,row*.1,(k+1)/24,(row+1)*.1);
    }
    const p=[];for(let k=0;k<32;k++){const [a,,b]=at(k*2,1),c=Math.cos(-.54),s=Math.sin(-.54);p.push([x+a*c+b*s,z-a*s+b*c]);}
    C.addPolygon(p,y,y+23);
  }
  function modernStation(){
    const [x,z]=here('서울역'),y=base(x,z),g=W.chunk(x,z,'landmark').at(x,y,z,.14);
    g.lay(T.L.f_glassA,M.FACADE,175).c(0xa6c2cd).wallsRect(-42,-16,42,16,0,13.8,3.4,3.8);
    for(let i=0;i<12;i++){const k=i/12,n=(i+1)/12,za=-18+36*k,zb=-18+36*n,ya=13.5+3.8*Math.sin(k*Math.PI),yb=13.5+3.8*Math.sin(n*Math.PI);
      g.solid(i%2?0xc0c9ca:0xd0d9d8).quad(-45,yb,zb,45,yb,zb,45,ya,za,-45,ya,za);
      for(let t=-43;t<=45;t+=11)g.solid(0x809599).beam(t,ya,za,t,yb,zb,.22);
    }
    g.reset();W.sign(g,sign('서울역','SEOUL STATION'),x,y+9.6,z+16.7,14.2,3.6,0,1);
    C.addBox(x-36,z-12,x+36,z+12,y-1,y+13);
  }
  function cheonggye(){
    const [x,z]=here('청계광장'),y=base(x,z),g=W.chunk(x,z,'landmark');
    // 청계천 입구의 원뿔형 조형물과 나선 띠.
    g.solid(0xc4bfb5).cyl(x,y-.1,z,3.7,.3,18);
    for(let k=0;k<26;k++){
      const h=k*.55,r=2.65*Math.pow(1-k/28,.73),r2=2.65*Math.pow(1-(k+1)/28,.73);
      g.solid(k%5<3?0xca5853:0x647fa5).cyl(x,y+.2+h,z,r,.565,20,r2);
    }
    C.addCyl(x,z,2.4,y-.2,y+14);
  }
  function bridges(){
    const cross=[['한강대교',0x8cafa5,48,7,3],['동작대교',0x6696ad,58,11,3],['반포대교',0xa3aba9,40,0,6],['한남대교',0x9aaba0,42,0,4]];
    for(const [name,color,span,rise,num] of cross){
      const [mx,mz]=here(name),r=C.nearestRoadPoint(mx,mz,s=>s.road.bridge);if(!r)continue;
      const {x,z,dx,dz,hw}=r,rx=-dz,rz=dx;
      const point=(s,side)=>{const cx=x+s*dx,cz=z+s*dz,np=C.nearestRoadPoint(cx,cz,t=>t.road.bridge&&t.name===r.name);
        return [cx+side*rx*(hw+1),np?np.y:r.y,cz+side*rz*(hw+1)];};
      for(let j=0;j<num;j++)for(const side of [-1,1]){
        const g=W.chunk(x,z,'landmark'),start=(j-num*.5)*span;
        for(let k=0;k<8;k++){
          const t=k/8,u=(k+1)/8,a=point(start+t*span,side),b=point(start+u*span,side),ya=1+4*t*(1-t)*rise,yb=1+4*u*(1-u)*rise;
          g.solid(color).beam(a[0],a[1]+ya,a[2],b[0],b[1]+yb,b[2],rise?.55:.27);
          if(rise>.1)g.beam(a[0],a[1]+.1,a[2],a[0],a[1]+ya,a[2],.3).beam(a[0],a[1]+ya,a[2],b[0],b[1]+.2,b[2],.15);
        }
      }
    }
  }
  function interactions(){
    for(const p of C.pois.stations||[]){
      const {x,z}=p,y=p.y??base(x,z),nx=p.nx??0,nz=p.nz??1;
      const g=W.chunk(x,z,'detail').at(x,y,z,Math.atan2(nx,nz));
      g.solid(0x919a98).box(-1.45,.03,-5.4,-1.21,.9,-.6).box(1.21,.03,-5.4,1.45,.9,-.6);
      g.solid(0x444c50).top(-1.2,-5.4,1.2,-.6,.13);
      for(let k=0;k<8;k++)g.solid(SG.shade(0x929693,1-k*.07)).top(-1.2,-1.05-k*.52,1.2,-.9-k*.52,.14);
      for(const s of [-1,1])g.solid(0x658383).cbox(1.34*s,0,-1,.1,3.1,.1).cbox(1.34*s,0,-5,.1,3.1,.1);
      g.solid(0x546f73).box(-1.55,3.05,-5.55,1.55,3.19,-.55);
      const services=SG.rail.linesAt(p.name);
      const gate=T.plain('big','metro-gate-'+p.name,p.name,services[0].color,'#ffffff',services.map(l=>l.name).join(' · '));
      g.reset();W.sign(g,gate,x-nx*.4,y+2.45,z-nz*.4,3.15,.65,nx,nz);
    }
    for(const [key,signage] of [['stores','store'],['depots','depot'],['taxiStands','taxi']])for(const p of C.pois[key]||[]){
      if(signage==='taxi'&&p.at==='강남역'){W.gangnamTaxi.build(p);continue;}
      if(signage==='store'&&p.at==='명동'&&SG.myeong){SG.myeong.build(p);continue;}
      const {x,z}=p,y=p.y??base(x,z),nx=p.nx??0,nz=p.nz??1,dx=-nz,dz=nx;
      const sx=x-nx*1.7+dx*1.5,sz=z-nz*1.7+dz*1.5,g=W.chunk(x,z,'detail');
      g.solid(0x657479).cyl(sx,y,sz,.09,3.5,6);
      const rec=signage==='store'?T.storeBand():sign(p.name,signage==='depot'?'택배 접수 · 찾는 곳':'TAXI  승차장',signage==='depot'?'#b75c1e':'#975c20');
      W.sign(g,rec,sx,y+2.7,sz,signage==='store'?4.5:3.35,signage==='store'?.7:.87,nx,nz);
      if(signage==='depot'){
        g.at(sx,y,sz,Math.atan2(nx,nz));g.solid(0xb07841).box(-1.35,0,-1.02,1.35,2.05,-.3);
        for(let j=0;j<3;j++)for(let k=0;k<4;k++)g.solid((k+j)%3===0?0xe0b063:0xf0c98b).box(-1.27+k*.64,.11+j*.62,-.32,-.67+k*.64,.68+j*.62,-.27);
      }
    }
    for(const [nm,sub] of [['동대문디자인플라자','DDP'],['청계광장','CHEONGGYE PLAZA'],['명동','MYEONGDONG']]){
      const [mx,mz]=here(nm),r=C.nearestRoadPoint(mx,mz);if(!r)continue;
      const side=(mx-r.x)*(-r.dz)+(mz-r.z)*r.dx>0?1:-1,nx=r.dz*side,nz=-r.dx*side;
      const x=r.x-nx*(r.hw+1.35),z=r.z-nz*(r.hw+1.35),y=base(x,z),g=W.chunk(x,z,'detail');
      g.solid(0x6e7270).cyl(x,y,z,.095,3.4,6);
      W.sign(g,sign(nm,sub,'#3a625b'),x+nx*.08,y+2.5,z+nz*.08,3.5,.85,nx,nz);
    }
  }
  W.buildCable=function(){
    const cable=C.pois.cable;
    if(!cable)return;
    // 실제 정거장 외벽 앞에 하차 공간과 객차 두 대의 너비를 확보한다.
    const anchor=p=>[p.x+p.nx*4.2,p.z+p.nz*4.2];
    const [ax,az]=anchor(cable.lo),[bx,bz]=anchor(cable.up);
    const dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz),fx=dx/length,fz=dz/length;
    const yaw=Math.atan2(dx,dz),laneOffset=2.1,floorDrop=3.05;
    const supports=[[0,9],[.32,25],[.63,27],[.81,24],[1,10]].map(([t,h])=>{
      const x=ax+dx*t,z=az+dz*t;
      return {t,x,z,y:base(x,z)+h,h};
    });
    function point(t,offset=0){
      t=SG.clamp(t,0,1);
      let i=1;
      while(i<supports.length-1 && supports[i].t<t)i++;
      const a=supports[i-1],b=supports[i],span=b.t-a.t,u=(t-a.t)/span;
      const sag=4*u*(1-u)*length*span*.018;
      return [ax+dx*t-fz*offset,SG.lerp(a.y,b.y,u)-sag,az+dz*t+fx*offset];
    }
    function treeObstructs(x,y,z,size){
      const radius=3.45*size,along=(x-ax)*fx+(z-az)*fz,side=(x-ax)*(-fz)+(z-az)*fx;
      if(along< -radius || along>length+radius || Math.abs(side)>laneOffset+1.25+radius)return false;
      // 이 노선은 경간마다 오르막이다. 수관이 차지하는 범위의 낮은 쪽 객차 바닥과 비교한다.
      const floor=point((along-radius-1.95)/length)[1]-floorDrop;
      return y+8*size+1>floor;
    }
    // 두 객차는 하나의 로프에 묶여 각 정거장에서 동시에 출발한다.
    const dwell=3, travel=21, leg=dwell+travel;
    function cabinAt(k,t){
      const run=Math.floor(t/leg), u=SG.clamp((t-run*leg-dwell)/travel,0,1);
      const progress=.5-.5*Math.cos(Math.PI*u);
      return point((run+k)%2 ? 1-progress:progress,k?laneOffset:-laneOffset);
    }
    function ticket(from,t){
      let run=Math.floor(t/leg);
      if(t-run*leg>dwell-1.1)run++;
      const depart=run*leg+dwell;
      return {cabin:(run+(from==='up'?1:0))%2,boardAt:Math.max(t,run*leg),depart,arrive:depart+travel};
    }
    W.cableCars={point,yaw,length,laneOffset,floorDrop,treeObstructs,cabinAt,ticket};
    for(let i=1;i<supports.length;i++){
      const a=supports[i-1],b=supports[i];
      for(const offset of [-laneOffset,laneOffset]){
        let start=point(a.t,offset);
        for(let k=1;k<=12;k++){
          const end=point(SG.lerp(a.t,b.t,k/12),offset);
          W.chunk(start[0],start[2],'landmark').solid(0x465057).beam(...start,...end,.09);
          start=end;
        }
      }
    }
    for(const p of supports){
      const g=W.chunk(p.x,p.z,'landmark').at(p.x,p.y,p.z,yaw);
      if(p.t===0 || p.t===1){
        for(const side of [-1,1])g.solid(0x667573).cbox(side*4.4,-p.h,0,.35,p.h,.48);
        g.solid(0x81908a).cbox(0,.08,0,9.1,.34,.65);
        const stop=p.t===0?cable.lo:cable.up;
        const sx=stop.x+stop.nz*2.4,sz=stop.z-stop.nx*2.4,sy=base(sx,sz);
        g.reset().solid(0x485855).cyl(sx,sy,sz,.09,2.3,6);
        W.sign(g,sign(p.t===0?'남산 기슭 승강장':'남산 정상 승강장',p.t===0?'정상 방면':'명동 방면','#3d6358'),sx,sy+1.85,sz,3.1,.83,stop.nx,stop.nz);
      }else{
        g.solid(0x87958e).cyl(0,-p.h,0,.55,p.h,10,.34)
          .beam(0,-2.1,0,-laneOffset,-.17,0,.16).beam(0,-2.1,0,laneOffset,-.17,0,.16)
          .cbox(0,-.16,0,laneOffset*2+.75,.28,.68);
        C.addCyl(p.x,p.z,.55,p.y-p.h,p.y-.4);
      }
      g.reset();
    }
  };
  W.landmarks=function(){
    tower();ddp();cheonggye();modernStation();bridges();
    const [x,z]=here('숭례문(남대문)');palaceHall(x,z,base(x,z)+.08,33.2,15.5,true,-.74,'숭례문');
    interactions();
  };
})();
