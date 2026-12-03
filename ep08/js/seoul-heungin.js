/* 동대문역 7번 출구와 흥인지문. 돌로 된 본체와 옹성의 평면은 서울 지도 외곽을 따른다. */
(function(){
  'use strict';
  const SG=window.SG,C=SG.city,W=SG.world,T=SG.tex;
  const gate={x:2788.9,z:-568.9,yaw:1.744}, cs=Math.cos(gate.yaw),sn=Math.sin(gate.yaw);
  const site=SG.heungin={};
  site.station={x:2839.34,z:-542.36,yaw:2.55359005};
  site.stops=[
    {id:'arch',name:'홍예 탁본대',x:2771.75,z:-565.85,yaw:1.55},
    {id:'roof',name:'기와 탁본대',x:2771.65,z:-579.3,yaw:1.0},
    {id:'wall',name:'옹성 탁본대',x:2807.75,z:-573.75,yaw:2.05}
  ];
  const xy=p=>[p.x,p.z],distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const trail=[xy(site.station),[2835,-546],[2823,-539],[2813,-534],[2800,-531],
    [2789,-531],[2781,-537],[2776,-550],xy(site.stops[0]),xy(site.stops[1]),
    [2775.25,-569.9],[2777.4,-566.86],[2797.5,-570.41],xy(site.stops[2])];
  const ends=[8,9,13], lengths=[0];
  for(let i=1;i<trail.length;i++)lengths.push(lengths[i-1]+distance(trail[i],trail[i-1]));
  function clear(a,b){
    const n=Math.max(1,Math.ceil(distance(a,b)/.6));let y=C.groundY(...a);
    for(let i=0;i<=n;i++){
      const x=SG.lerp(a[0],b[0],i/n),z=SG.lerp(a[1],b[1],i/n),ground=C.groundY(x,z,y+.65);
      if(Math.abs(ground-y)>.55||C.isWater(x,z)||C.roadAt(x,z,ground)||C.pushOut(x,z,.36,ground+.2,ground+1.71))return false;
      y=ground;
    }
    return true;
  }
  site.walkFrom=function(x,z,index){
    const end=index===-1?0:ends[index],origin=[x,z];
    if(end===undefined)return [];
    let best=Infinity,route=[];
    for(let i=1;i<trail.length;i++){
      const a=trail[i-1],b=trail[i],dx=b[0]-a[0],dz=b[1]-a[1];
      const u=SG.clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);
      const q=[a[0]+u*dx,a[1]+u*dz],join=distance(origin,q);
      if(join>15)continue;
      const cost=join+Math.abs(lengths[end]-SG.lerp(lengths[i-1],lengths[i],u));
      if(cost>=best||!clear(origin,q))continue;
      const steps=end>=i?trail.slice(i,end+1):trail.slice(end,i).reverse();
      best=cost;route=[origin,q,...steps].filter((p,k,list)=>!k||distance(p,list[k-1])>.045);
    }
    return route;
  };
  function ground(x,z){return C.groundY(x,z);}
  const world=(a,b)=>[gate.x+cs*a+sn*b,gate.z-sn*a+cs*b];
  site.underArch=function(pl){
    const dx=pl.x-gate.x,dz=pl.z-gate.z;
    return !pl.veh && !pl.tp && Math.abs(dx)<8 && Math.abs(dz)<5 &&
      Math.abs(cs*dx-sn*dz)<2.35 && Math.abs(sn*dx+cs*dz)<6.2 &&
      Math.abs(pl.y-site.stops[0].y)<2;
  };
  function localSolid(x0,z0,x1,z1,y0,y1){
    C.addPolygon([[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(p=>world(...p)),y0,y1);
  }
  function ashlar(g,a,b,lo,hi,seed){
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    const nx=-dz/len*.024,nz=dx/len*.024;
    const shades=[0xc4bba7,0xcac3b1,0xbeb6a5,0xd3caba,0xb7afa0,0xc5bdab];
    const rows=Math.max(1,Math.round((hi-lo)/.85));
    for(let r=0;r<rows;r++){
      const y=SG.lerp(lo,hi,r/rows),next=SG.lerp(lo,hi,(r+1)/rows);
      for(let s=-(r%2)*.93;s<len;s+=1.87){
        const u=Math.max(0,s+.018)/len,v=Math.min(s+1.833,len)/len;
        if(v<=u)continue;
        g.solid(shades[Math.floor(SG.hash(seed+Math.floor(s*5),r)*shades.length)]).wall(
          a[0]+dx*u+nx,a[1]+dz*u+nz,a[0]+dx*v+nx,a[1]+dz*v+nz,y+.012,next-.021);
      }
    }
  }
  // 서울시가 기록한 홍예 천장의 쌍룡을 모티프로 만든 게임용 단청.
  function dragonPainting(){
    return T.sign('mural','heungin_vault_dragons',(c,w,h)=>{
      c.scale(w/260,h/128);c.fillStyle='#594e45';c.fillRect(0,0,260,128);
      c.fillStyle='#873f34';c.fillRect(2,2,256,124);
      c.fillStyle='#36675c';c.fillRect(4,4,252,120);
      c.strokeStyle='#e4bb79';c.lineWidth=1.2;c.strokeRect(7,7,246,114);
      c.fillStyle='#364948';c.fillRect(9,9,242,110);
      c.lineJoin='round';c.lineCap='round';
      const line=(d,color,width)=>{
        c.strokeStyle=color;c.lineWidth=width;c.stroke(new Path2D(d));
      };
      const fill=(d,color)=>{c.fillStyle=color;c.fill(new Path2D(d));};
      const dot=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();};
      const cloud='M-12 2 Q-8 -4 -5 -1 C-5 -8 5 -9 7 -2 Q13 -3 15 2 Q10 6 4 3 Q-2 7 -9 5';
      for(const [x,y,k] of [[28,17,.62],[58,20,.75],[113,19,.9],[141,39,.6],[110,100,.72],[22,106,.56],
        [233,110,.75],[205,108,.6],[147,110,.77],[148,15,.5],[237,19,.6],[106,76,.51],[17,53,.52]]){
        c.save();c.translate(x,y);c.scale(k,k);fill(cloud,'#68897d');line(cloud,'#aec1a3',1.12);c.restore();
      }
      const body='M24 28 C44 19 59 32 51 46 C46 56 27 60 32 78 C38 101 67 105 83 91 C100 77 86 67 77 65 C61 62 67 44 87 43 L102 47';
      function dragon(outer,scales,belly,mane){
        line('M14 34 Q18 22 30 24 Q20 26 25 30 Q19 28 14 34',mane,1.5);
        // 무릎을 두 번 굽힌 다리와 갈라지는 세 발톱.
        for(const [x,y,a] of [[40,52,-.8],[63,96,.45],[81,67,-.15]]){
          c.save();c.translate(x,y);c.rotate(a);
          line('M0 0 L-5 7 L-14 5 L-18 10',outer,4.1);
          line('M-17 9 L-23 9 L-24 12 M-17 9 L-21 13 L-21 15 M-17 10 L-18 15',belly,1.4);c.restore();
        }
        line(body,'#302f29',12);line(body,belly,10);line(body,outer,8.2);
        c.setLineDash([1.1,2.6]);line(body,scales,4.4);c.setLineDash([]);
        fill('M94 46 Q91 39 82 36 Q89 36 91 35 L88 31 L99 37 L98 31 L106 38 L110 44 L106 53 L96 60 L98 55 L88 56 L96 50 Z',mane);
        line('M97 43 Q95 31 88 25 M92 30 L85 29 M92 31 L91 23 M103 40 Q107 30 102 23 M105 31 L111 27',belly,1.8);
        const head='M94 45 Q96 39 102 39 Q109 38 112 45 L119 47 Q122 50 117 52 L109 53 L114 56 L117 55 Q111 62 104 55 L99 54 L96 57 Q98 51 93 51 Z';
        fill(head,outer);line(head,'#302f29',1.05);
        fill('M110 52 L115 52 L113 54 L111 56 Z','#fff0bd');
        line('M103 44 Q107 40 111 44',belly,1.65);dot(108.5,45.3,1.95,'#f1db92');dot(109,45.3,.78,'#292d27');
        dot(117.3,48.7,.7,'#262d28');
        line('M114 48 Q124 38 126 45 Q126 49 122 48 M110 54 Q121 62 124 56',scales,1.05);
      }
      dragon('#418b7d','#c6d8ad','#f0d197','#c78245');
      c.save();c.translate(260,128);c.rotate(Math.PI);
      dragon('#c7774c','#ebbf82','#f6dbab','#8faf85');c.restore();
      dot(130,64,6.3,'#573f34');dot(130,64,4.8,'#dea45b');dot(128.5,62.6,1.8,'#ffe7a1');
    });
  }
  function plinth(g,y){
    const r=3.16,spring=2.85,h=8.15,front=7.68,back=-9.15;
    function pier(a,b,z0,z1,top){
      g.solid(0x9e998b).box(a,-.55,z0,b,top,z1);
      ashlar(g,[a,z1],[b,z1],-.42,top,3);ashlar(g,[b,z0],[a,z0],-.42,top,5);
      g.solid(0xddd1b8).box(a-.12,top-.05,z0-.12,b+.12,top+.16,z1+.12);
      localSolid(a,z0,b,z1,y-.6,y+top+.16);
    }
    pier(-16,-r,back,front,h);pier(r,14.3,back,front,h);
    pier(-29.7,-16,back,3.1,4.5);pier(14.3,21.6,back,10.85,4.55);
    g.solid(0xcabfa9).box(-r,h-.04,back,r,h+.16,front);
    const mural=dragonPainting();
    for(let i=0;i<24;i++){
      const a=Math.PI*i/24,b=Math.PI*(i+1)/24;
      const ax=r*Math.cos(a),ay=spring+r*Math.sin(a),bx=r*Math.cos(b),by=spring+r*Math.sin(b);
      const outer=(ang,z)=>[(r+.69)*Math.cos(ang),spring+(r+.69)*Math.sin(ang),z];
      for(const side of [-1,1]){
        const z=side===1?front:back, face=[[bx,by,z],[ax,ay,z],[ax,h,z],[bx,h,z]];
        const stone=[[bx,by,z+side*.054],[ax,ay,z+side*.054],outer(a,z+side*.054),outer(b,z+side*.054)];
        if(side<0){face.reverse();stone.reverse();}
        g.solid(0xc4bba7).quad(...face[0],...face[1],...face[2],...face[3]);
        g.solid(i%3===0?0xe1d6bd:0xd4c8af).quad(...stone[0],...stone[1],...stone[2],...stone[3]);
      }
      g.solid(i%4===0?0x989083:0xaaa08d).quad(ax,ay,front,bx,by,front,bx,by,back,ax,ay,back);
      if(i>=5&&i<19){
        // 같은 24각 홍예면에서 안쪽으로 2cm 떨어뜨린다. U축은 통로, V축은 석궁을 따른다.
        const radius=r-.02,point=(angle,z)=>[radius*Math.cos(angle),spring+radius*Math.sin(angle),z];
        const v0=SG.lerp(mural.v0,mural.v1,(i-5)/14),v1=SG.lerp(mural.v0,mural.v1,(i-4)/14);
        g.lay(mural.l,SG.MODE.PLAIN).c(0xffffff).quad(...point(a,-6.8),...point(a,5.5),...point(b,5.5),...point(b,-6.8),mural.u0,v0,mural.u1,v1);
      }
      localSolid(bx,back,ax,front,y+Math.min(ay,by),y+h+.16);
    }
    for(const z of [back,front])for(const a of [-25,-22,-19,16.3,19.5]){
      const zz=z===front?(a<0?2.7:10.3):back+.38;
      g.solid(0xc4baa5).cbox(a,4.56,zz,2.15,.72,.6).solid(0x56564c).cbox(a,5.28,zz,2.22,.16,.72);
    }
  }
  // 사방으로 내려오는 우진각 지붕. 처마 끝과 추녀마루는 중앙보다 조금 높다.
  function roof(g,w,d,y,h){
    const ridge=w*.285;
    function p(u,side,t){
      return [u*SG.lerp(w/2,ridge,t),y+h*(.67*t+.33*t*t)+.76*(1-t)*Math.pow(Math.abs(u),3.4),side*d*(1-t)/2];
    }
    for(const side of [-1,1]){
      for(let col=0;col<34;col++){
        const u=col/17-1,v=(col+1)/17-1;
        for(let row=0;row<5;row++){
          const t=row/5,next=(row+1)/5;let q=[p(u,side,t),p(v,side,t),p(v,side,next),p(u,side,next)];
          if(side<0)q=q.reverse();
          g.solid([0x424b4c,0x4b5453,0x3b4547,0x455050][col%4]).quad(...q[0],...q[1],...q[2],...q[3]);
        }
        const a=p(u,side,0),b=p(v,side,0);g.solid(0x9c8872).beam(...a,...b,.20);
      }
      for(const end of [-1,1]){
        for(let row=0;row<5;row++)g.solid(0x878575).beam(...p(end,side,row/5),...p(end,side,(row+1)/5),.28);
      }
    }
    for(const end of [-1,1]){
      const a=p(end,-1,0),b=p(end,1,0),peak=p(end,1,1);
      g.solid(0x424c4c).tri(...a,...b,...peak).tri(...b,...a,...peak);
    }
    g.solid(0xa7a394).beam(-ridge,y+h+.06,0,ridge,y+h+.06,0,.38,.28);
    for(const side of [-1,1])g.solid(0x8b8e83).beam(side*(ridge-.25),y+h+.1,0,side*(ridge+.26),y+h+.65,0,.32);
  }
  function pavilion(g){
    for(let floor=0;floor<2;floor++){
      const y=floor?14.1:8.29,w=floor?21.4:25.2,d=floor?7.7:10.5,high=floor?3.12:3.72;
      g.solid(0x6e5845).box(-w*.55,y,-d*.58,w*.55,y+.29,d*.58);
      for(let i=0;i<=5;i++)for(const side of [-1,1]){
        const x=(i/5-.5)*w,z=side*d/2;
        g.solid(0xb6aaa0).cyl(x,y+.28,z,.44,.23,10);
        g.solid(0x9d4334).cyl(x,y+.49,z,.326,high-.45,12,.302);
        for(let k=0;k<3;k++)g.solid(k%2?0xab674b:0x416959).cbox(x,y+high-.29+k*.22,z,.93+k*.19,.21,.78+k*.36);
      }
      for(const side of [-1,1])g.solid(0x843c30).cyl(side*w*.5,y+.3,0,.34,high-.25,10);
      g.solid(0x305345).box(-w*.55,y+high+.15,-d*.59,w*.55,y+high+.57,d*.59);
      g.solid(0xc38160).box(-w*.555,y+high+.55,-d*.598,w*.555,y+high+.71,d*.598);
      if(floor){
        g.solid(0x79554a).box(-w*.46,y+.56,-d*.34,w*.46,y+high,d*.34);
        for(const side of [-1,1])for(let k=0;k<19;k++){
          const x=(k/18-.5)*w*.89;
          g.solid(k%3?0x406055:0xb27554).cbox(x,y+.68,side*d*.347,.13,high-.75,.12);
        }
      }else{
        for(const side of [-1,1]){
          g.solid(0x9e5941).beam(-w*.51,y+1.05,side*d*.49,w*.51,y+1.05,side*d*.49,.14);
          for(let k=0;k<30;k++)g.solid(0x8d4b36).cbox((k/29-.5)*w,y+.31,side*d*.49,.09,.72,.1);
        }
        // 동대문의 편액은 오른쪽 '興仁', 왼쪽 '之門' 두 열이다.
        const sign=T.sign('sq','heungin_gate_tablet',(c,w,h)=>{
          c.fillStyle='#302f2c';c.fillRect(0,0,w,h);
          c.strokeStyle='#855c3d';c.lineWidth=5;c.strokeRect(3,3,w-6,h-6);
          c.strokeStyle='#cfac78';c.lineWidth=1.3;c.strokeRect(7,7,w-14,h-14);
          c.font='700 46px serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#f4eddb';
          for(const [col,pair] of [[.70,'興仁'],[.30,'之門']])
            [...pair].forEach((ch,i)=>c.fillText(ch,w*col,h*(.32+i*.39),w*.34));
        });
        for(const side of [-1,1])W.sign(g,sign,0,y+1.58,side*(d*.527),2.43,2.39,0,side,SG.MODE.PLAIN);
      }
      roof(g,w+6.6,d+6.5,y+high+.67,floor?3.8:2.35);
    }
  }
  function enclosure(y){
    const shape=window.SEOUL_MAP.buildings.find(b=>b.n==='흥인지문').p.map(([x,north])=>[x,-north]);
    const g=W.chunk(gate.x,gate.z,'landmark'), outer=[21,20,19,18,17,16,15,14], inner=[7,8,9,10,11,12,13,13];
    // 곡선 외벽과 내벽을 따로 연결한다. 북쪽 끝에서는 경사로처럼 두 선이 좁아진다.
    const last=inner.length-1, mix=(a,b,t)=>[SG.lerp(a[0],b[0],t),SG.lerp(a[1],b[1],t)];
    for(let k=0;k<last;k++){
      const a=shape[outer[k]],b=shape[outer[k+1]],u=shape[inner[k]],
        v=k===last-1?shape[14]:shape[inner[k+1]];
      const low=y-1.2,top=y+4.68;
      g.solid(0xa69e8e).wall(...a,...b,low,top).wall(...v,...u,low,top);
      ashlar(g,a,b,low,top,230+k);ashlar(g,v,u,low,top,272+k);
      g.solid(0xcabea1).quad(a[0],top,a[1],b[0],top,b[1],v[0],top,v[1],u[0],top,u[1]);
      const polygon=[a,b,v,u].filter((p,i,list)=>i===0||distance(p,list[i-1])>.01);
      C.addPolygon(polygon,low,top+.85);
      const length=distance(a,b),count=Math.max(1,Math.round(length/2.5)),yaw=Math.atan2(a[1]-b[1],b[0]-a[0]);
      for(let i=0;i<count;i++){
        const t=(i+.5)/count,out=mix(a,b,t),inward=mix(u,v,t),center=mix(out,inward,.12);
        g.at(center[0],top,center[1],yaw).solid(0xbeb49c).cbox(0,0,0,length/count*.81,.9,.63);
        g.solid(0x595b51).cbox(0,.9,0,length/count*.83,.17,.75);
        if(i%2===0)g.solid(0x807e70).cbox(0,.41,.327,.21,.29,.045);
      }
      g.reset();
    }
  }
  function paving(){
    const g=W.chunk(gate.x,gate.z,'detail');
    // 낮은 판석과 놋쇠 마름모로 출구에서 탁본대로 가는 보행선의 굽이를 표시한다.
    let next=1;
    for(let i=1;i<trail.length;i++){
      const a=trail[i-1],b=trail[i],len=distance(a,b),dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
      function at(t,w,lift){
        const x=a[0]+dx*t-dz*w,z=a[1]+dz*t+dx*w;
        return [x,Math.max(ground(x,z)+.049,C.terrainY(x,z)+lift),z];
      }
      for(let k=0;k<len;k+=1.85){
        const end=Math.min(len,k+1.824);
        g.solid((k/1.85)%3<1?0xc5ba9e:0xbcb29e).quad(...at(k,-.79,.24),...at(k,.79,.24),...at(end,.79,.24),...at(end,-.79,.24));
      }
      for(;next<lengths[i];next+=5.2){
        const t=next-lengths[i-1];
        if(t<.22||t>len-.22)continue;
        g.solid(0xba8c48).quad(...at(t-.16,0,.26),...at(t,.11,.26),...at(t+.16,0,.26),...at(t,-.11,.26));
      }
    }
  }
  function exhibit(s,i){
    s.y=ground(s.x,s.z);
    const dx=Math.sin(s.yaw),dz=Math.cos(s.yaw),side=i===1?.76:0;
    const x=s.x+dx*1.40+dz*side,z=s.z+dz*1.40-dx*side,y=ground(x,z);
    const g=W.chunk(x,z,'detail').at(x,y,z,s.yaw);
    g.solid(0x7b7668).cbox(0,-.18,0,1.61,.36,.84);
    g.solid(0x805c43).cbox(-.53,.15,0,.18,.83,.48).cbox(.53,.15,0,.18,.83,.48)
      .cbox(0,.37,0,1.16,.15,.13);
    g.solid(0x443c32).cbox(0,.93,0,1.66,.11,.88);
    g.solid(0x9b7952).cbox(0,1.04,0,1.52,.06,.77);
    const art=T.sign('sq','heungin_plate_'+i,(ctx,w,h)=>{
      ctx.fillStyle='#a78955';ctx.fillRect(0,0,w,h);
      ctx.strokeStyle='#57492e';ctx.lineWidth=5;ctx.strokeRect(8,8,w-16,h-16);
      ctx.lineWidth=4;
      if(i===0){
        for(let j=0;j<3;j++){ctx.beginPath();ctx.arc(w*.5,h*.65,w*(.16+j*.085),Math.PI,2*Math.PI);ctx.stroke();}
        for(let k=0;k<=10;k++){const a=k*Math.PI/10;ctx.beginPath();ctx.moveTo(w*.5+w*.24*Math.cos(a),h*.65-w*.24*Math.sin(a));ctx.lineTo(w*.5+w*.33*Math.cos(a),h*.65-w*.33*Math.sin(a));ctx.stroke();}
      }else if(i===1){
        for(let k=0;k<5;k++){const a=h*(.25+k*.105);ctx.beginPath();ctx.moveTo(w*.17,a-h*.05);ctx.quadraticCurveTo(w*.5,a+h*.12,w*.83,a-h*.05);ctx.stroke();}
      }else for(let k=0;k<3;k++){ctx.beginPath();ctx.ellipse(w*.46,h*.49,w*(.34-k*.044),h*(.29-k*.04),0,-Math.PI*.62,Math.PI*.62);ctx.stroke();}
    });
    g.lay(art.l,SG.MODE.PLAIN).c(0xffffff).topUV(-.48,-.315,.26,.32,1.112,art.u0,art.v0,art.u1,art.v1);
    g.solid(0xf5e1b8).cbox(.52,1.11,.02,.24,.08,.43);
    g.solid(0x615448).cyl(.49,1.19,.06,.077,.105,12);
    g.solid(0x34514a).cbox(0,1.10,.39,1.62,.54,.1);
    const sign=T.plain('h','heungin_exhibit_'+i,s.name,'#284a43','#fff0cc');
    W.sign(g,sign,0,1.16,.328,1.50,.40,0,-1);
    C.addCyl(x,z,.53,y-.2,y+1.63);
    W.glow.push(x,y+1.5,z,.45,251,217,143,0);
  }
  function exitSign(){
    const p=site.station,sx=Math.sin(p.yaw),sz=Math.cos(p.yaw);
    const x=p.x+sz*2.07-sx*.95,z=p.z-sx*2.07-sz*.95,y=ground(x,z);
    const g=W.chunk(x,z,'detail').at(x,y,z,p.yaw);
    g.solid(0x304149).cbox(0,-.2,0,.14,3.42,.16).cbox(0,2.10,0,1.32,.98,.105);
    const rec=T.sign('big','heungin_metro_7',(ctx,w,h)=>{
      ctx.fillStyle='#293842';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#f3c441';ctx.fillRect(0,0,w*.25,h);ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillStyle='#1a252a';ctx.font='900 94px system-ui';ctx.fillText('7',w*.123,h*.53,w*.19);
      ctx.fillStyle='#fff8db';ctx.font='800 46px system-ui';ctx.fillText('흥인지문',w*.623,h*.40,w*.69);
      ctx.fillStyle='#dfddbf';ctx.font='600 23px system-ui';ctx.fillText('탁본 산책길',w*.625,h*.76,w*.68);
    });
    g.solid(0x314348).cbox(0,2.08,0,2.04,.91,.13);
    for(const side of [-1,1])W.sign(g,rec,0,2.15,side*.071,1.96,.77,0,side);
    C.addCyl(x,z,.11,y-.2,y+3.22);
    // 처음 지상에 나오면 서쪽 성문은 등 뒤에 있다. 눈앞의 이정표가 보행로의 첫 굽이를 가리킨다.
    const bx=2842,bz=-550,by=ground(bx,bz);
    g.at(bx,by,bz,p.yaw);
    g.solid(0x6b6251).cbox(0,-.12,0,.78,.29,.52);
    g.solid(0x3a4b46).cbox(0,.11,0,.28,1.66,.22).cbox(0,1.24,0,2.12,.89,.16);
    const arrow=T.sign('big','heungin_walk_arrow',(ctx,w,h)=>{
      ctx.fillStyle='#30473d';ctx.fillRect(0,0,w,h);ctx.fillStyle='#edc784';
      ctx.beginPath();ctx.moveTo(w*.05,h*.48);ctx.lineTo(w*.18,h*.22);ctx.lineTo(w*.18,h*.39);
      ctx.lineTo(w*.28,h*.39);ctx.lineTo(w*.28,h*.57);ctx.lineTo(w*.18,h*.57);ctx.lineTo(w*.18,h*.74);ctx.fill();
      ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillStyle='#fff1d1';ctx.font='800 45px system-ui';
      ctx.fillText('탁본 산책길',w*.35,h*.37,w*.61);ctx.font='600 24px system-ui';
      ctx.fillStyle='#d8dbc6';ctx.fillText('홍예 탁본대  95 m',w*.35,h*.75,w*.59);
    });
    W.sign(g,arrow,0,1.28,-.088,2.04,.80,0,-1);
    C.addCyl(bx,bz,.32,by-.18,by+2.15);
    // 출구의 난간만 충돌하며 앞쪽 입구는 통과할 수 있다.
    for(const side of [-1,1]){
      const corner=(a,b)=>[p.x+sz*a+sx*b,p.z-sx*a+sz*b];
      C.addPolygon([[side*1.24,-5.40],[side*1.45,-5.40],[side*1.45,-.64],[side*1.24,-.64]].map(([a,b])=>corner(a,b)),p.y-.2,p.y+1);
    }
  }
  site.build=function(){
    const y=C.terrainY(gate.x,gate.z),g=W.chunk(gate.x,gate.z,'landmark').at(gate.x,y,gate.z,gate.yaw);
    site.station.y=ground(site.station.x,site.station.z);
    plinth(g,y);pavilion(g);enclosure(y);paving();site.stops.forEach(exhibit);exitSign();
    for(const a of [-10,10])for(const b of [-10,7.8]){
      const [x,z]=world(a,b);
      W.glow.push(x,y+8.43,z,2.2,249,199,126,0);
    }
  };
})();
