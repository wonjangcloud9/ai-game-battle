/* 남대문로 보도 서쪽의 호떡 손수레. 발주대와 철판 앞 사이의 보행로는 비워 둔다. */
(function () {
  'use strict';
  const SG = window.SG, C = SG.city, W = SG.world, T = SG.tex;
  const site = {id:'hotteok', name:'남대문시장 호떡집', x:-150, z:615};
  const stall = SG.hotteokStall = {site, path:[[-140,611], [site.x,site.z]]};
  const nx = -.375, nz = -Math.sqrt(1-nx*nx), yaw = Math.atan2(nx,nz);
  const cx = site.x-2.24*nx, cz = site.z-2.24*nz;
  const worldPoint = (x,z) => [cx+nz*x+nx*z,cz-nx*x+nz*z];
  const [vx,vz] = worldPoint(.25,-.62);
  let vendor;

  function paintedSign() {
    return T.sign('big','hotteok_market_cart',(ctx,w,h)=>{
      ctx.fillStyle='#762d21'; ctx.fillRect(0,0,w,h);
      ctx.strokeStyle='#f2ba71'; ctx.lineWidth=h*.014; ctx.strokeRect(.018*w,.06*h,.964*w,.88*h);
      ctx.save(); ctx.translate(w*.15,h*.53); ctx.scale(h/100,h/100);
      for (const [x,y,r] of [[6,-10,21],[-4,8,24]]) {
        ctx.fillStyle='#e9aa55'; ctx.strokeStyle='#653325'; ctx.lineWidth=2.6;
        ctx.beginPath(); ctx.ellipse(x,y,r,r*.63,-.22,0,2*Math.PI); ctx.fill(); ctx.stroke();
        ctx.fillStyle='#b75e33';
        for (const [dx,dy] of [[-.31,-.1],[.22,-.18],[.07,.22]]) {
          ctx.beginPath(); ctx.ellipse(x+dx*r,y+dy*r,3,1.6,-.27,0,2*Math.PI); ctx.fill();
        }
      }
      ctx.restore();
      T.text(ctx,'남대문시장',.59*w,.26*h,.60*w,.17*h,'#ffd895',700);
      T.text(ctx,'철판 호떡',.59*w,.62*h,.66*w,.48*h,'#fff0d3',900);
    });
  }

  function awning(g) {
    for (let i=0;i<11;i++) {
      const a=-1.52+i*3.04/11,b=a+3.04/11;
      g.solid(i%4===0?0xf0cc8c:i%2?0x99432f:0xba633f);
      for (const edge of [-1.02,.84]) {
        g.quad(a,2.53,-.1,b,2.53,-.1,b,2.31,edge,a,2.31,edge)
          .quad(a,2.305,edge,b,2.305,edge,b,2.52,-.1,a,2.52,-.1)
          .quad(a,2.31,edge,b,2.31,edge,b,2.15,edge,a,2.15,edge)
          .tri(a,2.15,edge,(a+b)/2,2.10,edge,b,2.15,edge);
      }
    }
    for (const x of [-1.39,1.39]) {
      g.solid(0x505853).cyl(x,-.12,-.72,.034,2.49,8);
      g.beam(x,1.79,-.72,x,2.29,.66,.029);
    }
  }

  function cake(g,x,y,z,r,seed) {
    g.solid(0xbc7039).cyl(x,y,z,r*.89,.020,14,r);
    g.solid(0xe1a15a).cyl(x,y+.020,z,r,.023,14,r*.94);
    g.solid(0xe8b168).cyl(x,y+.043,z,r*.94,.013,14,r*.78);
    for (let i=0;i<5;i++) {
      const a=seed*1.61+i*2.4, d=r*(i===0?.06:.46);
      g.solid(i%2?0xb26a30:0xcd8344).cyl(x+Math.sin(a)*d,y+.056,z+Math.cos(a)*d,r*(i%2?.14:.19),.002,7);
    }
  }

  function countertop(g) {
    // 철판, 익어가는 호떡, 손잡이가 꺾인 뒤집개와 호떡 누르개.
    g.solid(0x747b75,135).cbox(-.33,.92,.20,1.54,.098,.75);
    g.solid(0x353b39,90).cbox(-.33,1.018,.20,1.48,.025,.69);
    for (const u of [-.77,-.37,.02]) cake(g,u,1.043,.08,.153,15*u);
    for (const u of [-.64,-.22]) cake(g,u,1.043,.374,.146,8+u);
    g.solid(0x9ca9a4,155).cbox(.19,1.045,.36,.155,.015,.17)
      .beam(.19,1.053,.375,.27,1.12,.55,.024);
    g.solid(0x8c5536).beam(.27,1.12,.55,.368,1.15,.635,.039);
    for (const x of [.145,.19,.235]) g.solid(0x49504a).cbox(x,1.061,.357,.014,.003,.074);
    g.solid(0x978775,160).cyl(-1.15,1.0,.28,.122,.024,12)
      .beam(-1.15,1.02,.28,-1.15,1.13,.28,.026);
    g.solid(0x815031).cyl(-1.15,1.125,.28,.05,.037,8);
    // 대나무 소쿠리에 포개 놓은 호떡과 접어 둔 종이봉투.
    g.solid(0xb18153).cyl(.79,.93,.21,.30,.049,14,.32);
    for (let i=0;i<3;i++) cake(g,.78+i*.012,.979+i*.053,.21-i*.02,.179,8+i);
    g.solid(0x52615c).cbox(1.17,.93,.38,.29,.13,.23);
    for (let i=0;i<5;i++) {
      const x=1.15+(i%2)*.015,z=.31+i*.032;
      g.solid(i%2?0xe3bd82:0xf5d9a6).cbox(x,1.06,z,.205,.15+i*.009,.015);
    }
  }

  stall.build = function () {
    site.y=C.groundY(site.x,site.z);
    const y=C.groundY(cx,cz), g=W.chunk(cx,cz,'detail').at(cx,y,cz,yaw);
    for (const x of [-1.08,1.08]) for (const z of [-.25,.41]) {
      g.solid(0x4b4a42).cyl(x,-.055,z,.084,.21,8,.064);
    }
    g.solid(0x783f2e).cbox(0,.16,.10,2.76,.68,1.03);
    for (let i=0;i<15;i++) g.solid(i%2?0xb35e3d:0xa8583a).cbox(-1.27+i*.181,.21,.621,.165,.55,.028);
    g.solid(0xe9bf84).cbox(0,.23,.642,2.75,.033,.037).cbox(0,.74,.642,2.75,.029,.037);
    g.solid(0xbebcb1,140).cbox(0,.84,.1,2.90,.085,1.12);
    countertop(g); awning(g);
    const sign=paintedSign(), endSign=T.plain('sq','hotteok_market_end','호떡','#7d3326','#fff0ce','철판에 굽는');
    g.solid(0x854d33).cbox(0,2.48,-.19,2.64,.67,.136);
    W.sign(g,sign,0,2.50,-.116,2.57,.62,0,1);
    W.sign(g,sign,0,2.50,-.264,2.57,.62,0,-1);
    g.solid(0x654a35).cbox(-1.48,1.69,.13,.075,.53,.55);
    W.sign(g,endSign,-1.524,1.71,.13,.52,.49,-1,0);
    W.sign(g,endSign,-1.436,1.71,.13,.52,.49,1,0);
    for (const x of [-.95,0,.95]) {
      g.solid(0x494940).cyl(x,2.11,.49,.062,.085,7);
      g.lay(0,SG.MODE.LAMP).c(0xffce7e).cyl(x,2.04,.49,.072,.08,9,.083);
      const [lx,lz]=worldPoint(x,.49); W.glow.push(lx,y+2.08,lz,.69,255,199,126,0);
    }
    g.reset();
    C.addPolygon([[-1.46,-.84],[1.46,-.84],[1.46,.68],[-1.46,.68]].map(p=>worldPoint(...p)),y-.20,y+2.42);
    const col=SG.people.col;
    vendor={y:C.groundY(vx,vz),shirt:col(0xf1be83),pants:col(0x52645b),hair:col(0x42332f)};
  };

  const eye=worldPoint(-1.2,5.05), wideTarget=worldPoint(1.27,0), narrowTarget=worldPoint(0,0);
  stall.camera=function(cam){
    const narrow=innerWidth<=760, target=narrow?narrowTarget:wideTarget;
    cam.x=eye[0];cam.y=site.y+2.18;cam.z=eye[1];
    cam.tx=target[0];cam.ty=site.y+(narrow?.70:1.42);cam.tz=target[1];cam.fov=53;cam.focus=null;
  };

  // 철판 왼쪽으로 줄을 굽혀 남대문로 보도와 발주대 접근로를 비운다.
  const line=[[-.98,1.47],[-1.65,1.38],[-1.96,1.10],[-2.17,-.15],[-3.62,-1.65]];
  const lengths=[0];
  for(let i=1;i<line.length;i++){
    lengths.push(lengths[i-1]+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]));
  }
  const standing=[0,1,3,4], exitTurn=[-3.24,1.70], exitEnd=[-7.25,.54];
  const coats=[0x51a39b,0x725981,0xc66c47,0x417895], trousers=[0x3d454d,0x494244,0x485752,0x51484b];
  let crowd;

  function startQueue(job,t){
    const col=SG.people.col;
    const people=job.orders.map((order,i)=>{
      const stop=standing[i], [u,v]=line[stop];
      return {order,u,v,along:lengths[stop],phase:i*.9,height:[1.00,.94,1.05,.97][i],
        coat:col(coats[i]),pants:col(trousers[i]),hair:col(i%2?0x53433a:0x333438)};
    });
    crowd={job,people,served:0,t,lastOrder:-1};
  }
  function advanceInLine(person,goal,step){
    person.along=Math.max(goal,person.along-step);
    let i=1;
    while(i<line.length-1&&lengths[i]<person.along)i++;
    const k=(person.along-lengths[i-1])/(lengths[i]-lengths[i-1]);
    person.u=SG.lerp(line[i-1][0],line[i][0],k);
    person.v=SG.lerp(line[i-1][1],line[i][1],k);
  }
  function walkOut(person,step){
    const next=person.exit[person.leg];
    const du=next[0]-person.u,dv=next[1]-person.v,d=Math.hypot(du,dv);
    const f=d>0?Math.min(1,step/d):1;
    person.u+=du*f;person.v+=dv*f;
    if(f===1){person.leg++;if(person.leg===person.exit.length)person.gone=true;}
  }
  function drawQueue(t){
    const active=SG.missions.job, sale=active?.type==='hotteok';
    if(sale&&crowd?.job!==active)startQueue(active,t);
    if(!crowd)return;
    const {people,job}=crowd;
    const dt=Math.min(.09,Math.max(0,t-crowd.t));crowd.t=t;
    if(job.served!==crowd.served){
      for(const p of people){
        if(p.exit||p.order.state!=='served')continue;
        p.exit=p.u> -1.68?[[p.u-.1,1.74],exitTurn,exitEnd]:[exitTurn,exitEnd];
        p.leg=0;
      }
      crowd.served=job.served;crowd.lastOrder=t;
    }
    let waiting=0, remaining=0;
    for(const p of people){
      if(p.gone||(!sale&&!p.exit))continue;
      remaining++;
      const u=p.u,v=p.v;
      if(p.exit)walkOut(p,dt*1.55);
      else {
        const goal=lengths[standing[waiting++]];
        if(p.along>goal&&t-crowd.lastOrder>.55)advanceInLine(p,goal,dt*1.15);
      }
      const moved=Math.hypot(p.u-u,p.v-v);
      const du=moved>.001?p.u-u:-.18-p.u,dv=moved>.001?p.v-v:.25-p.v;
      const facing=yaw+Math.atan2(du,dv);
      const x=cx+nz*p.u+nx*p.v,z=cz-nx*p.u+nz*p.v;
      if(p.y===undefined||moved>.001)p.y=C.groundY(x,z);
      p.phase+=moved*5.4;
      if(SG.gfx.sphereVisible(x,p.y+.9,z,1.1)){
        SG.people.figure(x,p.y,z,facing,p.phase,moved>.001?.83:.03,p.exit?8:0,p.coat,p.pants,p.hair,p.height);
      }
    }
    if(!sale&&!remaining)crowd=null;
  }
  stall.draw = function (t,cam) {
    if (!vendor || Math.hypot(cam.x-vx,cam.z-vz)>52) {crowd=null;return;}
    if(SG.gfx.sphereVisible(vx,vendor.y+.9,vz,1.1))
      SG.people.figure(vx,vendor.y,vz,yaw,t*1.5,.075,0,vendor.shirt,vendor.pants,vendor.hair,1.025);
    drawQueue(t);
  };
})();
