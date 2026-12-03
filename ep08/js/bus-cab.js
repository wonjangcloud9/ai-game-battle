/* 전용 마을버스의 운전석. 차량과 같은 좌표계에서 +z는 앞, +x는 운전석 왼쪽이다. */
(function(){
  'use strict';
  const SG=window.SG,G=SG.gfx,M=SG.MODE;
  const cab=SG.busCab={},pose=new Float32Array(12),focus=[0,0,0];
  const wheelAt=[.54,1.66,4.52], gauge=[.49,1.80,4.984], eye=[.54,2.12,3.54];
  const sweep=2.27;
  let shell,wheel,needle;

  // 운전석을 보는 쪽(차량 -z)에 그리는 계기판의 원판.
  function disk(g,x,y,z,r,ink,n=40){
    g.solid(ink);
    for(let i=0;i<n;i++){
      const a=2*Math.PI*i/n,b=2*Math.PI*(i+1)/n;
      g.tri(x,y,z,x+Math.cos(b)*r,y+Math.sin(b)*r,z,x+Math.cos(a)*r,y+Math.sin(a)*r,z);
    }
  }
  // Low-profile folded dash, with an instrument hood that rises only behind the wheel.
  function dashboard(g){
    const rubber=0x263436;
    g.solid(0x324347).cbox(0,1.03,5.02,2.39,.43,.63);
    g.solid(0x46534f).quad(-1.19,1.46,4.69,-1.19,1.58,5.27,1.19,1.58,5.27,1.19,1.46,4.69);
    g.solid(0x263431).cbox(0,1.38,4.70,2.37,.079,.028);
    for(let i=0;i<20;i++)g.solid(0x263831).cbox(-1.05+i*.064,1.550,5.18,.038,.022,.076);
    g.solid(0x243135).cbox(.49,1.49,5.064,.78,.484,.140);
    g.solid(0x374744).cbox(.49,1.953,5.06,.82,.031,.25);
    for(const x of [.097,.883])g.solid(rubber).cbox(x,1.535,5.02,.032,.435,.155);
    // Ribs along the two banks of switches, with amber and green indicator lamps.
    g.solid(0x303c39).cbox(.01,1.57,4.985,.128,.205,.040);
    for(let i=0;i<3;i++){
      g.solid(0x44534e).cbox(.010,1.591+i*.055,4.958,.079,.034,.020);
      g.lay(0,M.LAMP).c(i===2?0x5eae92:0xc8a35b).cbox(.034,1.604+i*.055,4.945,.011,.010,.006);
    }
    g.solid(0x4b5350).beam(.54,1.16,4.79,.54,1.66,4.56,.097);
    g.solid(0x384543).beam(.73,1.47,4.62,.83,1.56,4.60,.023);
    g.solid(rubber).cbox(.85,1.54,4.60,.071,.039,.042);
    const [x,y,z]=gauge;
    disk(g,x,y,z+.010,.147,0x727d74);disk(g,x,y,z+.007,.138,0x162526);
    for(let i=0;i<=20;i++){
      const a=-sweep+2*sweep*i/20,dx=-Math.sin(a),dy=Math.cos(a),major=i%4===0;
      g.lay(0,M.LAMP).c(i>16?0xc78362:0xa7c2ac);
      g.beam(x+dx*(major?.108:.120),y+dy*(major?.108:.120),z+.002,x+dx*.131,y+dy*.131,z+.002,major?.005:.0028);
    }
    // The adjacent air pressure dial has its own fixed working-range mark.
    disk(g,.249,1.76,z+.011,.066,0x728078,28);disk(g,.249,1.76,z+.008,.060,0x1b2c2a,28);
    for(let i=0;i<8;i++){
      const a=-1.95+i*.54,dx=-Math.sin(a),dy=Math.cos(a);
      g.lay(0,M.LAMP).c(0x96b7a4).beam(.249+dx*.046,1.76+dy*.046,z+.005,.249+dx*.054,1.76+dy*.054,z+.005,.0027);
    }
    g.lay(0,M.LAMP).c(0xbbcba0).beam(.249,1.76,z+.001,.230,1.802,z+.001,.0037);
    for(let i=0;i<4;i++){
      g.solid(0x24332e).cbox(.746,1.691+i*.036,4.988,.115,.023,.017);
      g.lay(0,M.LAMP).c(i===3?0xc9a563:0x6caa8e).cbox(.719,1.699+i*.036,4.977,.039,.007,.005);
    }
  }
  function frame(g){
    const trim=0x293431,skin=0x65726b;
    for(const side of [-1,1]){
      // Tapered A pillar and a compressed rubber seal; the glass opening stays clear.
      g.solid(skin).beam(side*1.181,1.38,5.24,side*1.123,2.94,4.98,.098,.109);
      g.solid(trim).beam(side*1.127,1.48,5.215,side*1.067,2.86,4.97,.038,.039);
      g.solid(0x485852).cbox(side*1.189,1.36,4.27,.074,.105,2.11);
      g.solid(trim).cbox(side*1.17,2.86,4.26,.09,.085,1.74);
    }
    g.solid(0x7c8170).cbox(0,2.86,5.02,2.28,.23,.24);
    g.solid(trim).cbox(0,2.832,5.018,2.27,.030,.15);
    g.solid(0x505b51).cbox(.60,2.833,4.894,.70,.10,.042);
    g.solid(0x263431).beam(-1.12,1.57,5.23,1.12,1.57,5.23,.051,.053);
    for(const x of [-.68,.55]){
      g.solid(0x495452).beam(x-.23,1.59,5.255,x+.075,1.63,5.27,.019);
      g.solid(0x263731).beam(x-.20,1.638,5.268,x+.31,1.638,5.268,.014,.014);
    }
    // Mirror casing/hinge at the roof; no extra scene render per frame.
    g.solid(trim).beam(-.38,2.89,4.88,-.33,2.73,4.84,.033);
    g.cbox(-.32,2.61,4.85,.35,.133,.05);
    g.solid(0x718681,160).cbox(-.32,2.624,4.820,.326,.106,.01);
    g.solid(0x5c716c).cbox(-.32,2.624,4.812,.325,.032,.004);
  }
  function fareReader(g){
    const gold=0xd4a54e;
    g.at(.17,0,.18,0);
    g.solid(gold).cyl(-.72,.54,4.74,.032,1.61,12);
    g.beam(-.72,2.15,4.74,-.86,2.30,4.74,.064).beam(-.86,2.30,4.74,-1.35,2.30,4.74,.063);
    for(const y of [1.18,1.95])g.solid(0x50625a).cyl(-.72,y,4.74,.041,.035,12);
    g.solid(0x374945).cbox(-.71,1.48,4.68,.085,.14,.17);
    g.solid(0x324744).cbox(-.67,1.56,4.61,.279,.322,.163);
    g.solid(0x213336).cbox(-.67,1.584,4.519,.242,.270,.028);
    g.lay(0,M.LED).c(0x559d97).cbox(-.67,1.706,4.501,.188,.105,.009);
    g.solid(0x244f4e).cbox(-.67,1.729,4.491,.123,.013,.003).cbox(-.658,1.756,4.491,.097,.009,.003);
    g.solid(0x536763).cbox(-.67,1.600,4.504,.159,.075,.008);
    // Printed contactless arcs on the fare pad.
    for(let k=0;k<3;k++){
      const r=.017+k*.010;
      for(let i=0;i<5;i++){
        const a=-.75+i*.30,b=a+.30;
        g.lay(0,M.LAMP).c(0xb5c3a5).beam(-.686+Math.cos(a)*r,1.637+Math.sin(a)*r,4.498,-.686+Math.cos(b)*r,1.637+Math.sin(b)*r,4.498,.003);
      }
    }
    g.reset();
  }
  function steering(g){
    // Rounded wheel rim in its own XY plane; steering rotates the entire rim/spoke assembly.
    const rings=40,sides=8,radius=.263,thick=.021;
    const vertex=(a,b)=>{
      const r=radius+Math.cos(b)*thick;
      return [Math.cos(a)*r,Math.sin(a)*r,Math.sin(b)*thick];
    };
    for(let i=0;i<rings;i++)for(let k=0;k<sides;k++){
      const a=i*2*Math.PI/rings,a1=(i+1)*2*Math.PI/rings,b=k*2*Math.PI/sides,b1=(k+1)*2*Math.PI/sides;
      g.solid(i===10?0xd8b36c:(i>=15&&i<=20||i>=0&&i<=4)?0x39433f:0x262f2d,75)
        .quad(...vertex(a,b),...vertex(a1,b),...vertex(a1,b1),...vertex(a,b1));
    }
    for(const a of [-Math.PI/2,.23,Math.PI-.23]){
      const dx=Math.cos(a),dy=Math.sin(a);
      g.solid(0x59635c).beam(dx*.073,dy*.052,0,dx*.242,dy*.242,.004,.041,.026);
      g.solid(0x394540).beam(dx*.062,dy*.052,-.009,dx*.160,dy*.13,-.008,.052,.024);
    }
    g.solid(0x313b37).cbox(0,-.049,-.015,.16,.09,.055);
    g.solid(0x647068).cbox(0,-.035,-.045,.108,.007,.006);
  }
  cab.init=function(){
    const g=new SG.GB(3600);frame(g);dashboard(g);fareReader(g);
    shell=G.mesh('도심버스 운전석',g.bake(),{cap:1,cast:false});
    const rim=new SG.GB(2400);steering(rim);
    wheel=G.mesh('도심버스 핸들',rim.bake(),{cap:1,cast:false});
    const tip=new SG.GB(160);
    tip.lay(0,M.LED).c(0xcb7251).tri(-.005,-.021,0,.001,.111,0,.005,-.021,0);
    disk(tip,0,0,-.002,.011,0xafaa83,12);
    needle=G.mesh('도심버스 속도 바늘',tip.bake(),{cap:1,cast:false});
  };
  cab.camera=function(v,c){
    SG.trs(pose,0,v.x,v.y,v.z,v.yaw,v.pitch,v.roll,1,1,1);
    const [x,y,z]=eye;
    c.x=pose[0]*x+pose[1]*y+pose[2]*z+pose[3];
    c.y=pose[4]*x+pose[5]*y+pose[6]*z+pose[7];
    c.z=pose[8]*x+pose[9]*y+pose[10]*z+pose[11];
    // Near plane remains the world's normal 0.5m; all controls lie beyond it.
    c.tx=c.x+pose[2]*12-pose[0]*.42-pose[1]*1.32;
    c.ty=c.y+pose[6]*12-pose[4]*.42-pose[5]*1.32;
    c.tz=c.z+pose[10]*12-pose[8]*.42-pose[9]*1.32;
    c.fov=66;focus[0]=v.x;focus[1]=v.y+1;focus[2]=v.z;c.focus=focus;
  };
  function part(mesh,at,parent,offset,pitch,roll){
    const i=G.put(mesh),o=mesh.inst;
    SG.trsMul(o,i,parent,offset,at[0],at[1],at[2],0,pitch,roll,1,1,1);
    o[i+12]=o[i+13]=o[i+14]=o[i+15]=1;
  }
  cab.draw=function(v){
    const i=G.draw(shell,v.x,v.y,v.z,v.yaw,v.pitch,v.roll);
    part(wheel,wheelAt,shell.inst,i,.52,-v.steer*5.4);
    const kmh=Math.abs(v.spd)*3.6;
    part(needle,gauge,shell.inst,i,0,SG.lerp(-sweep,sweep,SG.clamp(kmh/100,0,1)));
  };
})();
