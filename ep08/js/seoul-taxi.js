/* 강남대로 지도상의 택시 승차 위치를 따라 세운 창작 승차대. */
(function () {
  'use strict';
  const SG=window.SG,W=SG.world,C=SG.city,T=SG.tex,G=SG.gfx,M=SG.MODE;
  let stand,display;
  const boards={};
  function place(a,b){
    return [stand.x+stand.tx*a-stand.nx*b,stand.z+stand.tz*a-stand.nz*b];
  }
  function floor(a,b){const [x,z]=place(a,b);return C.terrainY(x,z)+.12;}
  function surface(g,a0,b0,a1,b1,tint,lift){
    const corners=[[a0,b1],[a1,b1],[a1,b0],[a0,b0]];
    const pts=corners.map(([a,b])=>{const [x,z]=place(a,b);return [x,floor(a,b)+lift,z];});
    g.solid(tint).quad(...pts[0],...pts[1],...pts[2],...pts[3]);
  }
  function footprint(a0,b0,a1,b1,low,high){
    C.addPolygon([[a0,b0],[a1,b0],[a1,b1],[a0,b1]].map(([a,b])=>place(a,b)),low,high);
  }
  function panel(key,title,bg,ink,sub){
    return T.plain('h','gangnam_stand_'+key,title,bg,ink,sub);
  }
  function boardState(){
    const job=SG.missions.job;
    if(job?.type==='taxi'&&job.spot===stand&&job.st==='board')return 'boarding';
    const available=SG.veh.list.some(v=>v.spec.taxi && !v.dead && !v.sunk && !v.locked && !v.sale &&
      (v.ctrl==='parked'||v.ctrl==='player') && Math.abs(v.spd)<1.45 &&
      Math.abs(v.y-stand.y)<1.6 && Math.hypot(v.x-stand.rx,v.z-stand.rz)<7 &&
      !(job?.veh===v&&job.st==='ride'));
    return available?'available':'waiting';
  }
  function build(p){
    stand=p;
    const yaw=Math.atan2(-p.nx,-p.nz),y=floor(7,.8),g=W.chunk(p.x,p.z,'detail');
    // 보행대의 중심에서 택시 문까지 비워 두고, 대기 줄을 캐노피 안쪽으로 유도한다.
    surface(g,-2.6,-.47,14.2,2.72,0xb8b3a2,.015);
    surface(g,-2.3,-.37,14.0,-.23,0xe3b747,.034);
    for(let a=-2.3;a<13.9;a+=.46)surface(g,a,-.35,a+.18,-.27,0x967b50,.039);
    for(const a of [2.2,4.5,6.8,9.1,11.4]){
      surface(g,a-.19,.72,a-.115,1.03,0xecdbaf,.039);surface(g,a-.19,.72,a+.20,.785,0xecdbaf,.039);
    }
    // 서측 출구에서 분리대 승차장으로 차도 하나만 직각으로 건너는 짧은 보행 횡단부.
    for(let b=3.7;b<17.1;b+=1.12)surface(g,-2.9,b,-.4,b+.47,0xdbd6c6,.13);
    const posts=[3.65,7.9,12.15];
    g.at(p.x,y,p.z,yaw);
    for(const a of posts){
      g.solid(0x304d4c).cbox(a,-.28,2.21,.13,3.39,.14);
      g.solid(0x829a92).beam(a,2.45,2.19,a,3.15,.14,.12,.13);
      const [x,z]=place(a,2.21);
      C.addCyl(x,z,.11,floor(a,2.21)-.12,y+3.22);
    }
    g.solid(0x234c4c).box(3.12,3.14,-.11,12.68,3.30,2.63);
    g.solid(0x68a499).box(3.12,3.16,-.18,12.68,3.44,-.06);
    g.solid(0xa5b7a7).box(3.12,3.18,2.48,12.68,3.49,2.61);
    for(let a=3.29;a<12.60;a+=.46)g.solid(0x7b9589).beam(a,3.32,-.05,a,3.40,2.49,.036);
    g.lay(0,M.LAMP).c(0xffe7b3).box(3.42,3.105,.02,12.4,3.13,.072);
    for(const a of [4.15,11.58]){
      const [x,z]=place(a,.08);W.glow.push(x,y+3.11,z,1.5,255,225,167,0);
    }
    // 갓길을 향한 긴 의자와 앉았다 일어날 때 쓰는 손잡이. 도보 통로는 전면을 따른다.
    for(const a of [5.28,7.86,10.44])g.solid(0x435650).cbox(a,-.15,1.88,.13,.59,.46);
    for(const b of [1.63,1.79,1.95])g.solid(0xaf895a).cbox(7.86,.44,b,5.9,.095,.139);
    for(const a of [5.04,7.86,10.69])g.solid(0x586b61).beam(a,.49,1.78,a,.72,1.78,.06).beam(a,.72,1.78,a,.72,2.03,.058);
    for(const h of [.76,.94])g.solid(0x9b784f).cbox(7.86,h,2.11,5.9,.137,.09);
    footprint(4.89,1.54,10.83,2.18,y-.24,y+1.07);
    // 두 방향에서 강남역 표지를 읽을 수 있다. 기둥과 화면은 실제 대기 위치에서 뒤쪽이다.
    g.solid(0x234542).box(3.2,2.51,1.93,12.58,3.17,2.23);
    const title=panel('title','강남역 택시승강장','#195852','#fff1cd','GANGNAM STATION  ·  TAXI');
    W.sign(g,title,7.87,2.55,1.92,8.75,.55,0,-1);
    W.sign(g,title,7.87,2.55,2.24,8.75,.55,0,1);
    // 대기 줄 한쪽에는 보행자 머리 위로 양면 차량 상태 안내판을 올린다.
    const ax=2.78,b=1.92;
    g.solid(0x344e4b).cbox(ax,-.30,b,.18,3.60,.16);
    g.solid(0x243b3b).cbox(ax,2.02,b,2.62,.87,.16);
    g.solid(0xe1ad4a).cbox(ax,2.80,b,2.68,.10,.19);
    const [sx,sz]=place(ax,b);C.addCyl(sx,sz,.15,floor(ax,b)-.12,y+3.55);
    display={x:sx,y:y+2.06,z:sz,yaw};
    for(const [key,text,bg,ink] of [['available','빈차 도착','#153b32','#a2efb7'],['boarding','손님 탑승 중','#393021','#ffdd91'],['waiting','택시 대기','#20313a','#c4d6dd']]){
      const face=new SG.GB(12),rec=panel(key,text,bg,ink,'강남대로  ·  TAXI');
      W.sign(face,rec,0,0,-.091,2.50,.68,0,-1,M.LED);W.sign(face,rec,0,0,.091,2.50,.68,0,1,M.LED);
      boards[key]=G.mesh('강남역 승차 '+key,face.bake(),{cap:1,cast:false});
    }
    g.reset();
  }
  function draw(cam){
    if(!display || Math.hypot(display.x-cam.x,display.z-cam.z)>120||!G.sphereVisible(display.x,display.y+.4,display.z,2))return;
    G.draw(boards[boardState()],display.x,display.y,display.z,display.yaw,0,0,1,1,1);
  }
  W.gangnamTaxi={build,draw,boardState};
})();
