/* 남대문로에서 대도종합상가 D동, 서울원아동복, 메사 사이로 드나드는 보행 시장. */
(function () {
  'use strict';
  const SG=window.SG, C=SG.city, W=SG.world, T=SG.tex, M=SG.MODE;
  const entry={id:'entry',name:'남대문시장 발주대',x:-140,z:611,sx:-139.1,sz:613.22,nx:-.375,nz:-.927};
  const stalls=[
    {id:'banchan',item:'반찬',name:'새벽찬 반찬',sound:'marketDish',x:-17,z:676.7,sx:-17,sz:679.1,nx:0,nz:-1},
    {id:'tteok',item:'떡',name:'달보름 떡집',sound:'marketSteam',x:68.25,z:649,sx:70.65,sz:649,nx:-1,nz:0},
    {id:'greens',item:'채소',name:'아침잎 채소',sound:'marketPaper',x:110.25,z:621,sx:112.65,sz:621,nx:-1,nz:0}
  ];
  const points=[entry,...stalls], paths=[
    [[-140,611],[-100,602],[-92,611],[-83,631],[-79,640],[-64,648],[-63,659],[-54,671],[-17,676.7]],
    [[-17,676.7],[0,674],[19,676],[53,678],[68.25,649]],
    [[68.25,649],[73,624],[110.25,621]],
    [[110.25,621],[77,598],[64,606],[59,607],[53,604],[12,556],[-140,611]]
  ];
  const market=SG.market={entry,stalls,points,paths,background:[],vendors:[],path:createMarketRouter(points,paths,C)};

  function createMarketRouter(points, paths, C) {
    // 검증된 네 골목을 하나의 순환로로 연결하고 누적 도보 거리를 한 번만 구한다.
    const ring = paths.flatMap(path => path.slice(0, -1));
    const length = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
    const ends = new Map(points.map(p => [p.id,ring.findIndex(([x,z]) => x===p.x && z===p.z)]));
    let perimeter = 0;
    const edges = ring.map((a,i) => {
      const b=ring[(i+1)%ring.length], len=length(a,b), offset=perimeter;
      perimeter+=len;
      return {i,a,b,len,offset,dx:(b[0]-a[0])/len,dz:(b[1]-a[1])/len};
    });
    function canJoin(x,z,end,dist) {
      const steps=Math.max(1,Math.ceil(dist/.5));
      let y=C.groundY(x,z);
      for(let i=0;i<=steps;i++) {
        const px=x+(end[0]-x)*i/steps, pz=z+(end[1]-z)*i/steps;
        const next=C.groundY(px,pz,y+.7);
        if(Math.abs(next-y)>.7 || C.isWater(px,pz) || C.pushOut(px,pz,.34,next+.35,next+1.7))return false;
        y=next;
      }
      return true;
    }
    return function path(fromX,fromZ,toId) {
      const dest=ends.get(toId);
      if(dest==null||dest<0)return [];
      const starts=[];
      for(const e of edges) {
        const u=Math.max(0,Math.min(e.len,(fromX-e.a[0])*e.dx+(fromZ-e.a[1])*e.dz));
        const pos=[e.a[0]+u*e.dx,e.a[1]+u*e.dz], dist=Math.hypot(fromX-pos[0],fromZ-pos[1]);
        if(dist<=26)starts.push({edge:e,u,pos,dist});
      }
      starts.sort((a,b)=>a.dist-b.dist);
      const join=starts.find(s=>canJoin(fromX,fromZ,s.pos,s.dist));if(!join)return [];
      const path=[[fromX,fromZ]];
      function add(p) { if(length(path.at(-1),p)>.001)path.push(p); }
      add(join.pos);
      if(length(join.pos,ring[dest])<.001)return path;
      const ahead=(edges[dest].offset-join.edge.offset-join.u+perimeter)%perimeter;
      const step=ahead<=perimeter/2?1:-1;
      let i=(join.edge.i+(step===1?1:0))%ring.length;
      while(i!==dest){add(ring[i]);i=(i+step+ring.length)%ring.length;}
      add(ring[dest]);return path;
    };
  }

  const styles=[
    {fascia:'NAMDAEMUN MARKET', cloth:0x176f75, stripe:0xffd682, board:'#104c50', shirt:0xe8a147, hair:0x333436},
    {fascia:'대도종합상가 D동', cloth:0xc54733, stripe:0xf8ce99, board:'#8d3028', shirt:0x44656c, hair:0x6b5c53},
    {fascia:'서울원아동복 골목', cloth:0x674d88, stripe:0xf1cfdd, board:'#503c65', shirt:0xea9987, hair:0x30272b},
    {fascia:'메사 서편 골목', cloth:0x46815b, stripe:0xffdb87, board:'#315c42', shirt:0xf0c461, hair:0x322d29}
  ];
  const trades=[
    ['건어물',0x486e9e,0xf3dec0,'#355978'],['포목',0xbb5b6b,0xffddd0,'#863e54'],
    ['생활잡화',0x847449,0xf7ce77,'#5c5136'],['제철과일',0x427568,0xf0caa0,'#305e4e'],
    ['양말',0x705982,0xf1d8a8,'#544460']
  ];
  const sign=(key,label,bg,sub)=>T.plain('h','market_'+key,label,bg,'#fff6db',sub);
  function corner(p,x,z){return [p.sx+p.nz*x+p.nx*z,p.sz-p.nx*x+p.nz*z];}
  function footprint(p,w,d){
    return [[-w,-d],[w,-d],[w,d],[-w,d]].map(([x,z])=>corner(p,x,z));
  }
  function bulb(g,p,x,y,z,r) {
    g.solid(0x352e2a).cyl(x,y+.055,z,.04,.08,6);
    g.lay(0,M.LAMP).c(0xffdf9a).cyl(x,y-.05,z,.065,.12,8);
    const [wx,wz]=corner(p,x,z);W.glow.push(wx,p.base+y,wz,r,255,214,149,0);
  }
  function canopy(g,hw,d,cloth,stripe) {
    const count=8;
    for(let i=0;i<count;i++){
      const a=-hw+2*hw*i/count,b=-hw+2*hw*(i+1)/count,tone=i%2?stripe:cloth;
      g.solid(tone).quad(a,2.12,d,b,2.12,d,b,2.56,-d,a,2.56,-d)
        .quad(a,2.545,-d,b,2.545,-d,b,2.105,d,a,2.105,d);
      g.quad(a,1.99,d,b,1.99,d,b,2.12,d,a,2.12,d)
        .tri(a,1.99,d,(a+b)/2,1.93,d,b,1.99,d);
    }
  }
  function bowls(g) {
    const food=[0xbf4230,0xdc8336,0x597d3d,0x9e3726,0x899a48,0xd6af65];
    for(let i=0;i<6;i++){
      const x=(i-2.5)*.37;
      g.solid(0xb0bdb6,145).cyl(x,.83,.36,.105,.12,10,.174);
      g.solid(food[i]).cyl(x,.936,.36,.152,.028,10,.142);
      for(let k=0;k<3;k++)g.solid(k%2?food[i]:SG.shade(food[i],1.15)).cbox(x-.08+.065*k,.96,.39-.055*(k%2),.09,.055,.061);
    }
  }
  function rice(g) {
    for(let k=0;k<3;k++){
      const x=(k-1)*.70,h=k===0?2:1;
      for(let j=0;j<h;j++)g.solid(0xbd8a54).cyl(x,.83+j*.125,.33,.282,.116,12,.298);
      const y=.83+h*.125;g.solid(0xf1dfb4).cyl(x,y-.015,.33,.26,.025,12);
      for(let j=0;j<7;j++){const a=j*1.047;
        g.solid([0xfbf0d8,0xe8b8b5,0xaecc9a][k]).cyl(x+(j<6?Math.cos(a)*.155:0),y+.01,.33+(j<6?Math.sin(a)*.132:0),.063,.07,8,.055);
      }
    }
  }
  function produce(g) {
    for(let k=0;k<3;k++){
      const x=(k-1)*.71;g.solid(0xa86f40).cbox(x,.83,.33,.64,.15,.46);
      for(let row=0;row<2;row++)for(let j=0;j<3;j++){
        const ax=x+(j-1)*.175,az=.24+row*.18;
        if(k===0)g.solid(row?0x76a653:0x689b42).blobS(ax,.995,az,.105,.8,.25,j);
        else if(k===1){
          g.solid(0xd7dbb2).beam(ax-.04,.98,az-.07,ax+.015,1.05,az+.04,.071);
          g.solid(0x438549).beam(ax+.015,1.05,az+.04,ax+.05,1.15,az+.12,.044);
        }else g.solid(0xe38837).beam(ax,.99,az-.07,ax+.055,1.02,az+.05,.078,.038);
      }
      g.solid(0xd6aa71).cbox(x,.93,.575,.66,.065,.034);
    }
  }
  function desk(g) {
    for(let j=0;j<2;j++){
      g.solid(0xc69762).cbox(-.73,.83+j*.23,.34,.55,.222,.42);
      g.solid(0xe6c895).cbox(-.73,1.045+j*.23,.34,.08,.015,.43);
    }
    g.solid(0x36383b).cbox(.19,.83,.39,.45,.055,.33);
    g.solid(0xf6e6bd).cbox(.19,.891,.39,.37,.012,.25);
    for(let n=0;n<3;n++)g.solid(0x626257).cbox(.19,.904,.33+n*.041,.24,.006,.01);
    g.solid(0x2b5450).cyl(.85,.84,.32,.11,.17,8);
    for(let i=0;i<3;i++)g.solid(0xe3b155).beam(.81+i*.04,.92,.32,.78+i*.06,1.14,.32,.018);
  }
  function mainBooth(p,i) {
    const s=styles[i],y=p.base=C.groundY(p.sx,p.sz),yaw=Math.atan2(p.nx,p.nz);
    p.y=C.groundY(p.x,p.z);
    const g=W.chunk(p.sx,p.sz,'detail').at(p.sx,y,p.sz,yaw);
    for(const x of [-1.18,1.18])for(const z of [-.56,.55]){
      g.solid(0x63594c).cyl(x,-.2,z,.043,z>0?2.39:2.72,6);
    }
    g.solid(0x875f42).cbox(0,.06,.35,2.42,.70,.59);
    g.solid(0xe6bb85).cbox(0,.76,.33,2.55,.075,.72);
    g.solid(s.cloth).cbox(0,.1,.67,2.32,.60,.025);
    for(const x of [-1.08,1.08])g.solid(s.stripe).cbox(x,.11,.69,.047,.57,.022);
    canopy(g,1.43,.84,s.cloth,s.stripe);
    [desk,bowls,rice,produce][i](g);
    const front=sign(i,p.name,s.board),plate=sign('area'+i,s.fascia,s.board);
    g.solid(s.cloth).cbox(0,2.50,-.44,2.58,.56,.12);
    W.sign(g,front,0,2.51,-.371,2.50,.53,0,1);
    W.sign(g,front,0,2.51,-.512,2.50,.53,0,-1);
    W.sign(g,plate,0,.22,.709,2.02,.36,0,1);
    for(const x of [-.95,.95])bulb(g,p,x,1.95,.51,.56);
    if(i===0){
      g.solid(0x29494a).cbox(-1.12,2.48,-.52,.09,1.20,.09).cbox(1.12,2.48,-.52,.09,1.20,.09);
      g.solid(0x9d6946).cbox(0,3.10,-.51,4.2,.87,.20);
      const street=sign('gate','남대문시장','#20514c','NAMDAEMUN MARKET');
      W.sign(g,street,0,3.14,-.40,4.07,.78,0,1);
      W.sign(g,street,0,3.14,-.62,4.07,.78,0,-1);
    }
    C.addPolygon(footprint(p,1.3,.70),y-.35,y+2.58);
    const [x,z]=corner(p,.20,-.23);
    market.vendors.push({x,z,y,yaw,shirt:s.shirt,hair:s.hair,pose:i===0?2:0,h:1+i%2*.025});
  }

  function distanceToPaths(x,z){
    let nearest=Infinity;
    for(const path of paths)for(let i=1;i<path.length;i++){
      const [ax,az]=path[i-1],[bx,bz]=path[i],dx=bx-ax,dz=bz-az;
      const t=SG.clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);
      nearest=Math.min(nearest,Math.hypot(x-ax-dx*t,z-az-dz*t));
    }
    return nearest;
  }
  function addCart(p,i) {
    const look=trades[i%trades.length],y=p.base=C.groundY(p.sx,p.sz),yaw=Math.atan2(p.nx,p.nz);
    const g=W.chunk(p.sx,p.sz,'detail').at(p.sx,y,p.sz,yaw);
    for(const x of [-.97,.97])for(const z of [-.44,.44])g.solid(0x695844).cbox(x,-.17,z,.06,2.6,.06);
    g.solid(0xae8555).cbox(0,.17,.05,1.99,.54,.92);
    g.solid(0xe3c29b).cbox(0,.71,.04,2.11,.08,1.01);
    canopy(g,1.13,.62,look[1],look[2]);
    const colors=i%trades.length===3?[0xc59137,0xd9794a,0x709450]:[look[1],look[2],0xcab58f];
    for(let j=0;j<6;j++){
      const x=(j%3-1)*.54,z=.02+.22*(j%2);
      if(i%trades.length===3)g.solid(colors[j%3]).blobS(x,.89,z,.143,.82,.15,j);
      else g.solid(colors[j%3]).cbox(x,.80+(j>2?.095:0),z,.41,.094,.235);
    }
    W.sign(g,sign('trade'+i%trades.length,look[0],look[3]),0,1.96,.629,1.38,.22,0,1);
    bulb(g,p,.72,1.93,.20,.44);
    C.addPolygon(footprint(p,1.04,.51),y-.3,y+2.5);
    market.background.push(p);
    if(i%3===0){
      const [x,z]=corner(p,.32,-.29);
      market.vendors.push({x,z,y,yaw,shirt:look[1],hair:0x4e3a2f,h:.96,pose:0});
    }
  }
  function lineMarket(){
    let count=0;
    for(const path of paths.slice(0,3))for(let i=1;i<path.length;i++){
      const [ax,az]=path[i-1],[bx,bz]=path[i],len=Math.hypot(bx-ax,bz-az);
      const dx=(bx-ax)/len,dz=(bz-az)/len;
      for(let t=4;t<len-2;t+=6.8){
        for(const side of [1,-1]){
          const nx=-dz*side,nz=dx*side,sx=ax+dx*t-nx*3.22,sz=az+dz*t-nz*3.22;
          if(points.some(p=>Math.hypot(p.sx-sx,p.sz-sz)<5.6)||
              market.background.some(p=>Math.hypot(p.sx-sx,p.sz-sz)<4.5))continue;
          const p={sx,sz,nx,nz};
          const clear=footprint(p,1.14,.64).concat([[sx,sz]]).every(([x,z])=>{
            const y=C.groundY(x,z);
            return distanceToPaths(x,z)>1.18&&!C.roadAt(x,z,y)&&!C.pushOut(x,z,.35,y+.2,y+2.5);
          });
          if(clear)addCart(p,count++);
        }
      }
    }
  }
  market.build=function(){
    points.forEach(mainBooth);lineMarket();
    const rgb=SG.people.col;
    for(const v of market.vendors){
      v.cs=rgb(v.shirt);v.cp=rgb(0x363c49);v.ch=rgb(v.hair);
    }
    W.stats.marketStalls=points.length+market.background.length;
  };
  market.draw=function(t,cam){
    if(cam.x < -245 || cam.x > 218 || cam.z < 495 || cam.z > 784)return;
    for(const v of market.vendors){
      if(Math.hypot(v.x-cam.x,v.z-cam.z)>52 || !SG.gfx.sphereVisible(v.x,v.y+1,v.z,1.1))continue;
      const pose=v.pose&&Math.hypot(v.x-SG.player.x,v.z-SG.player.z)<9?2:0;
      SG.people.figure(v.x,v.y,v.z,v.yaw,t*.9+v.x,.02,pose,v.cs,v.cp,v.ch,v.h);
    }
  };
})();
