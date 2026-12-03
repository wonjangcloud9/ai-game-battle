/* 세 겹의 판에서 한 장의 흥인지문 탁본을 떠낸다. 무늬에 닿은 먹의 면적으로 진행을 잰다. */
(function(){
  'use strict';
  const SG=window.SG,B=SG.gatePrint={};
  const W=700,H=420,cell=4,cols=W/cell,rows=H/cell,threshold=.90,radius=32;
  const names=['홍예와 석축','겹처마와 문루','옹성과 낙관'];
  const notes=['아치와 돌 틈','지붕과 기둥','둥근 성벽과 붉은 낙관'];
  const states=[null,null,null],keys=new Set();
  let paper,plates,root,cv,ctx,bar,readout,confirm,stamp,hint,title,tag,speak,raf=0,last=0,drag=null,game=null;
  function sheet(){const c=document.createElement('canvas');c.width=W;c.height=H;return c;}
  function path(g,d,color,fill=false,width=2){
    const p=new Path2D(d);
    if(fill){g.fillStyle=color;g.fill(p,'evenodd');}
    else{g.strokeStyle=color;g.lineWidth=width;g.lineJoin='round';g.lineCap='round';g.stroke(p);}
  }
  const stone='#50594d',wood='#863d30',roof='#284a41',ochre='#ab7651',green='#396557',seal='#a64533';
  function profile(x,ax,ay,bx,by,cx,cy){
    let lo=0,hi=1;
    for(let i=0;i<15;i++){
      const t=(lo+hi)*.5,u=1-t;
      if(u*u*ax+2*t*u*bx+t*t*cx<x)lo=t;else hi=t;
    }
    const t=(lo+hi)*.5,u=1-t;
    return {y:u*u*ay+2*t*u*by+t*t*cy,angle:Math.atan2(u*(by-ay)+t*(cy-by),u*(bx-ax)+t*(cx-bx))};
  }
  function basePrint(g){
    const block='M175 263 Q348 254 526 262 L529 314 Q348 323 170 314 Z M317 318 L317 297 C318 254 380 254 384 296 L384 320 Z';
    // Shallow squared joints curve with the face of the masonry.
    g.save();g.clip(new Path2D(block),'evenodd');g.fillStyle='#b2ac94';g.fillRect(160,254,375,69);
    for(let i=0;i<5;i++){
      const y=262+i*12;
      path(g,'M164 '+(y+3)+' Q348 '+(y-6)+' 538 '+y,stone,false,1.8);
      for(let x=164+(i%2)*15;x<532;x+=29+((x|0)%5)){
        const bend=5*(1-Math.pow((x-347)/188,2));
        path(g,'M'+x+' '+(y-bend)+' l-1.2 11',stone,false,1.2);
      }
    }
    g.restore();path(g,block,stone,false,3.4);
    path(g,'M306 317 L306 297 C306 241 394 240 395 297 L395 317 L383 317 L383 297 C380 256 318 257 318 297 L318 317 Z','#aaa490',true);
    path(g,'M306 317 L306 297 C306 241 394 240 395 297 L395 317 M317 317 L317 297 C319 257 382 257 383 297 L383 317',stone,false,2.9);
    for(let i=0;i<=12;i++){
      const a=Math.PI+i*Math.PI/12;path(g,'M'+(350+44*Math.cos(a))+' '+(296+43*Math.sin(a))+' L'+(350+33*Math.cos(a))+' '+(296+32*Math.sin(a)),stone,false,1.65);
    }
    path(g,'M161 260 Q348 249 537 259 L533 265 Q350 255 166 267 Z',stone,true);
    for(let i=0;i<12;i++){
      const x=178+i*29,bend=4*(1-Math.pow((x-346)/185,2));
      path(g,'M'+x+' '+(259-bend)+' l1 -8 15 0 1 8',stone,false,2.1);
    }
    path(g,'M317 314 Q351 308 384 313 M177 320 Q243 324 299 320 M404 322 Q468 321 524 317',stone,false,1.5);
  }
  function pavilion(g){
    function level(x1,x2,y,h,posts){
      g.fillStyle='#bb7955';g.fillRect(x1,y,x2-x1,h);
      g.fillStyle='#e8c698';g.fillRect(x1+4,y+5,x2-x1-8,h-7);
      for(let i=0;i<posts;i++){
        const x=x1+4+i*(x2-x1-8)/(posts-1);
        if(i<posts-1){const gap=(x2-x1-8)/(posts-1);g.fillStyle='#536457';g.fillRect(x+5,y+9,gap-8,h-12);
          g.fillStyle='#c0b495';for(let j=1;j<=3;j++)g.fillRect(x+5+j*(gap-8)/4,y+9,1,h-12);}
        g.fillStyle=wood;g.fillRect(x-2,y,4.8,h);
        g.fillStyle=green;g.fillRect(x-4.5,y+2,9,4.5);
      }
      g.fillStyle=wood;g.fillRect(x1-4,y+h-3,x2-x1+8,4);
    }
    function tile(tipY,ridgeY,left,right,center,crest){
      const mid=350;
      const d='M'+left+' '+tipY+' Q'+(left+37)+' '+(tipY+13)+' '+(mid-center)+' '+(ridgeY+4)+' Q350 '+(ridgeY+8)+' '+(mid+center)+' '+(ridgeY+4)+' Q'+(right-33)+' '+(tipY+12)+' '+right+' '+tipY+' Q'+(right-20)+' '+(tipY+14)+' 350 '+(tipY+19)+' Q'+(left+24)+' '+(tipY+16)+' '+left+' '+tipY+' Z';
      path(g,d,roof,true);
      g.save();g.clip(new Path2D(d));
      for(let j=-16;j<=16;j++){
        const a=j/16,xa=350+a*center,xb=350+a*(right-mid-5),bend=Math.abs(a);
        path(g,'M'+xa+' '+(ridgeY+5)+' Q'+((xa+xb)/2)+' '+(tipY+6-bend*8)+' '+xb+' '+(tipY+18-bend*7),'#9aab90',false,1.2);
      }
      g.restore();path(g,'M'+left+' '+(tipY+1)+' Q'+(left+18)+' '+(tipY+17)+' 350 '+(tipY+20)+' Q'+(right-18)+' '+(tipY+15)+' '+right+' '+(tipY+1),wood,false,3.3);
      path(g,'M'+(350-center-7)+' '+(ridgeY-2)+' Q348 '+(ridgeY+5)+' '+(350+center+7)+' '+(ridgeY-2),'#3c554b',false,4);
      if(crest)for(const s of [-1,1]){
        const x=350+s*(center+5);path(g,'M'+x+' '+ridgeY+' q'+(s*7)+' -3 '+(s*5)+' -10 q'+(-s*8)+' 1 '+(-s*8)+' 6',roof,false,2);
      }
    }
    level(226,474,220,31,9);
    level(264,436,160,38,7);
    tile(204,184,172,530,84,false);
    tile(145,97,216,484,69,true);
    for(const s of [-1,1])for(let j=0;j<4;j++){
      const x=267-j*11,y=profile(x,216,145,253,158,281,101).y;
      g.save();g.translate(s<0?x:W-x,y+.5);g.scale(s<0?1:-1,1);
      path(g,'M-2 0 l.8 -3 2 -1.2 .6 2.5 1.6 1.7',roof,false,1.6);g.restore();
    }
    g.fillStyle=roof;g.fillRect(334,224,32,26);g.strokeStyle='#b99360';g.lineWidth=1;g.strokeRect(335.5,225.5,29,23);
    g.save();g.fillStyle='#e9d7a6';g.textAlign='center';g.font='bold 8px serif';g.fillText('之興',350,235);g.fillText('門仁',350,244);g.restore();
    for(let x=227;x<475;x+=9){g.fillStyle=(x%2)?green:ochre;g.fillRect(x,219,5,2.7);}
  }
  function curtain(g){
    const d='M86 276 Q84 327 228 347 Q357 366 501 338 Q560 326 600 293 L601 320 Q566 354 499 368 Q349 398 216 374 Q78 351 76 296 Z';
    g.save();g.clip(new Path2D(d));g.fillStyle='#879283';g.fillRect(70,273,537,125);
    for(let k=0;k<5;k++)path(g,'M73 '+(281+k*8)+' Q76 '+(340+k*6)+' 246 '+(353+k*6)+' Q399 '+(376+k*6)+' 526 '+(334+k*7)+' Q580 '+(318+k*8)+' 611 '+(281+k*8),stone,false,1.4);
    for(let i=0;i<34;i++){
      const x=73+16*i,u=(x-344)/270,base=369-56*u*u-19*Math.pow(u,8);
      path(g,'M'+x+' '+(base-10)+' l.8 6 m6 1 l.4 7',stone,false,1.1);
    }
    g.restore();path(g,d,stone,false,2.6);
    for(let i=0;i<22;i++){
      const x=92+501*i/21,top=x<228?profile(x,86,276,84,327,228,347):
        x<501?profile(x,228,347,357,366,501,338):profile(x,501,338,560,326,600,293);
      g.save();g.translate(x,top.y+1);g.rotate(top.angle);g.fillStyle='#8a9380';g.strokeStyle=stone;g.lineWidth=1.8;g.beginPath();g.rect(-8,-10,15,10);g.fill();g.stroke();g.fillStyle=roof;g.fillRect(-2,-7,3.5,3.2);g.restore();
    }
    const sx=593,sy=107;
    g.save();g.translate(sx,sy);g.rotate(-.04);
    g.fillStyle=seal;g.fillRect(-20,-21,40,42);
    g.strokeStyle='#ecd2ae';g.lineWidth=1.3;g.strokeRect(-17.4,-18.4,34.8,36.8);
    g.font='bold 13px serif';g.fillStyle='#f2dbb9';g.textAlign='center';g.fillText('興 仁',0,-2);g.fillText('之 門',0,13);g.restore();
    g.save();g.textAlign='center';g.fillStyle='#605c49';g.font='14px serif';
    for(const [i,c] of [...'흥인지문'].entries())g.fillText(c,594,163+i*17);g.restore();
  }
  function make(){
    if(plates)return;
    paper=sheet();const pg=paper.getContext('2d'),rng=SG.rng(417201);
    const tint=pg.createLinearGradient(0,0,W,H);tint.addColorStop(0,'#e3d4b4');tint.addColorStop(.38,'#f4e9ce');tint.addColorStop(1,'#ecddbd');pg.fillStyle=tint;pg.fillRect(0,0,W,H);
    for(let i=0;i<11000;i++){pg.fillStyle=i%3?'rgba(112,90,53,.09)':'rgba(255,251,229,.41)';pg.fillRect(rng()*W,rng()*H,rng()*1.4+.4,1);}
    for(let i=0;i<700;i++){const x=rng()*W,y=rng()*H;pg.strokeStyle='rgba(155,133,89,.145)';pg.lineWidth=.55;pg.beginPath();pg.moveTo(x,y);pg.quadraticCurveTo(x+2,y+2,x+1+rng()*7,y+rng()*3-1);pg.stroke();}
    plates=[basePrint,pavilion,curtain].map(draw=>{
      const img=sheet(),g=img.getContext('2d');draw(g);
      const data=g.getImageData(0,0,W,H),px=data.data,weights=new Uint16Array(cols*rows);let total=0;
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const p=(y*W+x)*4+3;
        if(!px[p])continue;
        const grain=rng();px[p]=grain<.047?0:px[p]*(.76+.24*rng());
        const weight=px[p];weights[(y>>2)*cols+(x>>2)]+=weight;total+=weight;
      }
      g.putImageData(data,0,0);return {img,weights,total};
    });
  }
  const bit=(a,i)=>a[i>>3]&(1<<(i&7));
  function blank(){return new Uint8Array(Math.ceil(cols*rows/8));}
  function encode(bits){return btoa(String.fromCharCode(...bits));}
  function decode(value){
    const out=blank();if(typeof value!=='string'||value.length>out.length*1.4)return out;
    try{const str=atob(value);if(str.length===out.length)for(let i=0;i<out.length;i++)out[i]=str.charCodeAt(i);}catch(_){}
    return out;
  }
  function record(){
    if(!game||game.gallery||!game.modified)return;
    game.modified=false;states[game.index]=encode(game.bits);
    game.onProgress?.(game.index,states[game.index]);
  }
  function nextMark(){
    // Choose the freest remaining patch in reading order. A single press reveals only this patch.
    const r=game,weights=r.plate.weights;
    let best=-1,bestScore=0;
    for(let y=0;y<rows;y+=4)for(let x=0;x<cols;x+=4){
      let score=0;
      for(let j=Math.max(0,y-4);j<=Math.min(rows-1,y+4);j+=2)
        for(let i=Math.max(0,x-4);i<=Math.min(cols-1,x+4);i+=2){
          const k=j*cols+i;if(!bit(r.bits,k))score+=weights[k];
        }
      if(score>bestScore){bestScore=score;best=y*cols+x;}
    }
    if(best>=0){r.x=((best%cols)+.5)*cell;r.y=(Math.floor(best/cols)+.5)*cell;}
  }
  function rub(x,y){
    const r=game;if(!r||r.ready)return;
    const x0=Math.max(0,Math.floor((x-radius)/cell)),y0=Math.max(0,Math.floor((y-radius)/cell));
    const x1=Math.min(cols-1,Math.ceil((x+radius)/cell)),y1=Math.min(rows-1,Math.ceil((y+radius)/cell));
    const weights=r.plate.weights;let changed=false;
    for(let b=y0;b<=y1;b++)for(let a=x0;a<=x1;a++){
      const i=b*cols+a,ink=weights[i],dx=(a+.5)*cell-x,dy=(b+.5)*cell-y;
      if(!ink||bit(r.bits,i)||dx*dx+dy*dy>radius*radius)continue;
      r.bits[i>>3]|=1<<(i&7);r.covered+=ink;r.mask.fillRect(a*cell,b*cell,cell,cell);changed=true;
    }
    if(changed){
      r.modified=true;r.dirty=true;r.ready=r.covered/r.plate.total>=threshold;
      const now=performance.now();
      if(now>=(r.nextRustle||0)){SG.audio?.sfx('paperRub');r.nextRustle=now+115;}
    }
  }
  function stroke(x,y){
    const r=game,dx=x-r.x,dy=y-r.y,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/8));
    for(let k=1;k<=n;k++)rub(r.x+dx*k/n,r.y+dy*k/n);
    r.x=x;r.y=y;
  }
  function render(){
    const r=game;if(!r)return;
    if(r.dirty){
      const g=r.ink.getContext('2d');g.clearRect(0,0,W,H);g.drawImage(r.plate.img,0,0);
      g.globalCompositeOperation='destination-in';g.drawImage(r.mask.canvas,0,0);g.globalCompositeOperation='source-over';
      r.dirty=false;
    }
    ctx.drawImage(paper,0,0);
    for(let i=0;i<r.index;i++)ctx.drawImage(plates[i].img,0,0);
    if(!r.ready){ctx.globalAlpha=.18;ctx.drawImage(r.plate.img,0,0);ctx.globalAlpha=1;ctx.drawImage(r.ink,0,0);
      ctx.save();ctx.lineWidth=1.4;ctx.strokeStyle='#6d695d';ctx.setLineDash([3,4]);ctx.beginPath();ctx.arc(r.x,r.y,radius,0,Math.PI*2);ctx.stroke();ctx.restore();
    }else ctx.drawImage(r.plate.img,0,0);
    const percent=Math.min(100,Math.floor(100*r.covered/r.plate.total));
    if(r.percent!==percent){
      r.percent=percent;bar.value=percent;
      readout.textContent=r.ready?'무늬 완성 · '+percent+'% 탁본':'찍힌 무늬 '+percent+'% / 목표 90%';
      if(r.ready)speak.textContent=names[r.index]+' 완성. '+confirm.textContent+' 버튼을 누르세요.';
    }
    confirm.disabled=!r.ready;stamp.disabled=r.ready;
  }
  function stop(){
    keys.clear();drag=null;cancelAnimationFrame(raf);raf=0;last=0;record();
  }
  function update(now){
    raf=0;if(!game||!keys.size||SG.app?.paused)return;
    const r=game,dt=last?Math.min(.05,(now-last)/1000):1/60;last=now;
    const dx=(keys.has('ArrowRight')?1:0)-(keys.has('ArrowLeft')?1:0);
    const dy=(keys.has('ArrowDown')?1:0)-(keys.has('ArrowUp')?1:0);
    const travel=200*dt/Math.max(1,Math.hypot(dx,dy));
    const x=SG.clamp(r.x+travel*dx,0,W),y=SG.clamp(r.y+travel*dy,0,H);
    if(keys.has('Space'))stroke(x,y);else{r.x=x;r.y=y;}
    render();if(dx||dy)raf=requestAnimationFrame(update);else last=0;
  }
  function keyboard(e){
    if(!game||SG.app?.paused)return;
    const down=e.type==='keydown',code=e.code;
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    if(code==='Tab' && down){
      const list=[...root.querySelectorAll('button:not(:disabled),canvas[tabindex="0"]')].filter(el=>!el.closest('[hidden]')),i=list.indexOf(document.activeElement);
      if(e.shiftKey&&i===0){e.preventDefault();list.at(-1).focus();}
      else if(!e.shiftKey&&i===list.length-1){e.preventDefault();list[0].focus();}
    }
    if(code==='Escape'){
      e.stopImmediatePropagation();e.preventDefault();if(down&&!e.repeat)cancel();return;
    }
    if(document.activeElement?.tagName==='BUTTON'&&(code==='Space'||code==='Enter') && (down||!keys.has(code)))return;
    if(game.gallery){e.stopImmediatePropagation();return;}
    if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(code)){e.stopImmediatePropagation();return;}
    e.preventDefault();e.stopImmediatePropagation();
    if(down){
      if(!e.repeat){
        keys.add(code);if(code==='Space'){rub(game.x,game.y);render();}
        if(!raf)raf=requestAnimationFrame(update);
      }
    }else{
      keys.delete(code);if(!keys.size){last=0;record();}
      else if(!raf)raf=requestAnimationFrame(update);
    }
  }
  function point(e){
    const box=cv.getBoundingClientRect(),scale=Math.min(box.width/W,box.height/H);
    return [SG.clamp((e.clientX-box.left-(box.width-W*scale)*.5)/scale,0,W),
      SG.clamp((e.clientY-box.top-(box.height-H*scale)*.5)/scale,0,H)];
  }
  function endPointer(e){if(drag===null||e.pointerId!==drag)return;drag=null;record();}
  function settle(){
    stop();root.hidden=true;const prev=game;game=null;
    window.removeEventListener('keydown',keyboard,true);window.removeEventListener('keyup',keyboard,true);
    if(SG.input){SG.input.keys={};SG.input.pressed={};SG.input.drag=false;}
    const target=prev.returnFocus?.getClientRects().length?prev.returnFocus:document.getElementById('c');
    target?.focus({preventScroll:true});return prev;
  }
  function cancel(){if(!game)return;const r=settle();if(r.gallery)r.onClose?.();else r.onCancel?.(r.index,states[r.index]);}
  function init(){
    if(root)return;root=document.getElementById('gatePrint');
    root.innerHTML='<div class="gp-board"><header class="gp-header"><div><small class="gp-tag"></small><h2 id="gatePrintTitle"></h2></div><button type="button" class="gp-leave">접기 · Esc</button></header><div class="gp-sheet"><canvas width="700" height="420" tabindex="0"></canvas></div><div class="gp-tools"><p></p><button type="button" class="gp-stamp">다음 무늬 문지르기</button></div><footer class="gp-foot"><div class="gp-meter"><span></span><progress max="100" aria-label="찍힌 무늬의 면적"></progress></div><button type="button" class="gp-take"></button></footer><div aria-live="polite" class="gp-sr"></div></div>';
    root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby','gatePrintTitle');
    cv=root.querySelector('canvas');ctx=cv.getContext('2d');bar=root.querySelector('progress');readout=root.querySelector('.gp-meter span');
    confirm=root.querySelector('.gp-take');stamp=root.querySelector('.gp-stamp');hint=root.querySelector('.gp-tools p');speak=root.querySelector('.gp-sr');
    title=root.querySelector('h2');tag=root.querySelector('.gp-tag');root.querySelector('.gp-leave').onclick=cancel;
    cv.onpointerdown=e=>{
      if(drag!==null||e.button!==0||!game||game.gallery||game.ready||SG.app?.paused)return;e.preventDefault();cv.focus({preventScroll:true});
      drag=e.pointerId;cv.setPointerCapture(drag);[game.x,game.y]=point(e);rub(game.x,game.y);render();
    };
    cv.onpointermove=e=>{
      if(!game||drag!==e.pointerId)return;
      const events=e.getCoalescedEvents?.();for(const p of events?.length?events:[e])stroke(...point(p));render();
    };
    cv.onpointerup=endPointer;cv.onpointercancel=endPointer;cv.onlostpointercapture=endPointer;
    stamp.onclick=()=>{if(!game||game.gallery||game.ready||SG.app?.paused)return;nextMark();rub(game.x,game.y);render();record();speak.textContent=readout.textContent;};
    confirm.onclick=()=>{if(!game?.ready||SG.app?.paused)return;const r=settle();r.onFinish?.(r.index);};
    window.addEventListener('blur',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  }
  function expose(gallery){
    root.classList.toggle('gp-gallery',gallery);
    root.querySelector('.gp-foot').hidden=gallery;root.querySelector('.gp-tools').hidden=gallery;
    root.querySelector('.gp-leave').textContent=gallery?'닫기 · Esc':'접기 · Esc';
    cv.tabIndex=gallery?-1:0;root.hidden=false;
    if(SG.input){SG.input.keys={};SG.input.pressed={};SG.input.drag=false;}
    if(document.pointerLockElement)document.exitPointerLock();
    window.addEventListener('keydown',keyboard,true);window.addEventListener('keyup',keyboard,true);
  }
  B.open=function(index,onFinish,onCancel,options={}){
    if(!Number.isInteger(index)||index<0||index>=names.length)return;
    if(game)settle();init();make();
    const plate=plates[index],bits=decode(options.marks??states[index]),mask=sheet().getContext('2d');
    game={index,plate,bits,mask,ink:sheet(),dirty:true,modified:false,covered:0,ready:false,percent:-1,onFinish,onCancel,onProgress:options.onProgress};
    states[index]=encode(bits);for(let i=0;i<plate.weights.length;i++)if(bit(bits,i)){
      game.covered+=plate.weights[i];mask.fillRect((i%cols)*cell,Math.floor(i/cols)*cell,cell,cell);
    }
    game.ready=game.covered/plate.total>=threshold;nextMark();if(game.x===undefined){game.x=W/2;game.y=H/2;}
    title.textContent=names[index];tag.textContent='흥인지문 탁본  /  '+(index+1)+'번째 판';
    hint.textContent='옅은 무늬를 드래그하세요. 키보드는 방향키로 움직이며 Space로 문지릅니다.';
    cv.setAttribute('aria-label',names[index]+'. 한지에 옮길 무늬는 '+notes[index]+'입니다. 다음 무늬 문지르기 버튼으로도 찍을 수 있습니다.');
    stamp.title=notes[index]+'의 빈 부분 한 곳을 찍습니다';confirm.textContent=index===2?'완성 탁본 받기':'이 판 보관하기';
    speak.textContent='';expose(false);render();cv.focus({preventScroll:true});
  };
  B.view=function(onClose){
    if(game)settle();init();make();game={gallery:true,onClose,returnFocus:document.activeElement};
    title.textContent='흥인지문';tag.textContent='탁본 보관함';speak.textContent='';
    cv.setAttribute('aria-label','완성된 흥인지문 탁본. 두 층의 기와 문루와 돌 홍예 앞을 반달 모양 옹성이 두르고, 오른쪽에 붉은 낙관이 찍혀 있습니다.');
    expose(true);ctx.drawImage(paper,0,0);for(const p of plates)ctx.drawImage(p.img,0,0);
    root.querySelector('.gp-leave').focus({preventScroll:true});
  };
  B.close=function(){if(game)settle();};
  B.reset=function(){B.close();states.fill(null);};
  B.progress=()=>game&&!game.gallery?{index:game.index,marks:encode(game.bits)}:null;
  Object.defineProperty(B,'active',{get:()=>!!game});
})();
