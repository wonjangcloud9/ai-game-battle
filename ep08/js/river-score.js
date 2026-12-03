/* 반포 물빛마루의 세 줄 분수 악보 */
(function(){
  'use strict';
  const SG=window.SG, F=SG.fountainGame={}, keys=['KeyA','KeyS','KeyD'];
  const charts=[
    {id:'ripple',name:'잔물결',bpm:72,pass:8,pay:4500,notes:[[0,0],[1,1],[2,2],[3,1],[5,0],[6,2],[7,1],[8,0],[10,2],[11,1],[12,0],[13,2]]},
    {id:'spray',name:'물보라',bpm:90,pass:12,pay:8000,notes:[[0,1],[1,0],[2,2],[3,1],[4.5,0],[5.5,1],[6.5,2],[8,0],[9,2],[10,1],[11,2],[12.5,0],[13.5,2],[14.5,1],[16,0],[17,1]]}
  ];
  const approach=1.65,lead=2.2,windowSec=.27,perfectSec=.12,firstPerfect=5000;
  const cash=n=>'₩'+n.toLocaleString('ko-KR'), $=id=>document.getElementById(id);
  const timeFor=(chart,note)=>lead+note[0]*60/chart.bpm;
  let rack,lanes,feedback,progress,beatLights,dots=[];
  F.init=function(){
    rack=$('riverScore');lanes=[...rack.querySelectorAll('.waterLane')];
    feedback=$('riverFeedback');progress=$('riverProgress');beatLights=[...$('riverBeat').children];
    lanes.forEach((pad,i)=>{pad.addEventListener('pointerdown',ev=>{
      ev.preventDefault();
      if(SG.missions.job?.type==='fountain'&&!SG.app.paused&&!SG.hud.modal())strike(SG.missions.job,i);
    });});
  };
  const ready=()=>!SG.missions.job && !SG.player.veh && !SG.police.level &&
    Math.hypot(SG.player.x-SG.banpo.site.x,SG.player.z-SG.banpo.site.z)<4;
  F.open=function(end){
    if(!ready())return;
    const log=SG.missions.stats.fountain;
    const items=charts.map(c=>({label:c.name,sub:c.bpm+' BPM · '+c.notes.length+'음 중 '+c.pass+'음 성공 · '+cash(c.pay),
      right:log[c.id]?.clears?'최고 '+log[c.id].best+'점':'연주하기',fn:()=>start(c,end)}));
    const E=SG.env,t=(E.tod+E.skip)%24;
    if(t>=5&&t<20)items.push({label:'20시 물빛 야경까지 기다리기',sub:'해가 진 강변에서 악보를 고릅니다.',fn:()=>{
      if(!ready())return;
      const total=E.tod+E.skip+20-t;E.day+=Math.floor(total/24);E.tod=20;E.skip=0;E.apply();SG.missions.save();F.open(end);return true;
    }});
    items.push({label:'나가기',right:'Esc'});
    SG.hud.menu({theme:'fountain',title:'반포 물빛 합주',desc:'A · S · D로 왼쪽, 가운데, 오른쪽 분수를 연주하세요. 음표가 흰 선에 닿을 때 누르면 됩니다.\n모든 음을 정박에 맞추면 악보별로 처음 한 번 +'+cash(firstPerfect),items});
  };
  function start(chart,end){
    if(!ready())return;
    SG.missions.gps=[];SG.missions.gpsGuide=null;
    SG.missions.job={type:'fountain',chart,time:0,index:0,perfect:0,good:0,miss:0,combo:0,beat:Math.floor(-lead*chart.bpm/60),lastStrike:-1,end};
    SG.player.frozen=true;SG.banpo.performing=true;
    $('riverTitle').textContent=chart.name;progress.textContent='0 / '+chart.notes.length;feedback.textContent='흰 선에 맞춰 A · S · D';
    beatLights.forEach(light=>light.classList.remove('lit'));rack.hidden=false;
    // Each note belongs to its pad, so the same score supports both keys and touch.
    dots=chart.notes.map(note=>{
      const dot=document.createElement('i');dot.className='waterNote';dot.hidden=true;
      dot.textContent=['A','S','D'][note[1]];dot.setAttribute('aria-hidden','true');lanes[note[1]].appendChild(dot);return dot;
    });
    SG.hud.obj(null);
  }
  function mark(j,grade){
    j[grade]++;j.combo=grade==='miss'?0:j.combo+1;
    dots[j.index].hidden=true;j.index++;
    progress.textContent=j.index+' / '+j.chart.notes.length;
    feedback.textContent=grade==='miss'?'한 음 놓침':(grade==='perfect'?'정박':'좋아요')+(j.combo>1?' · '+j.combo+'연속':'');
  }
  function strike(j,lane){
    const next=j.chart.notes[j.index];
    if(!next||j.time-j.lastStrike<.085)return;
    j.lastStrike=j.time;
    const err=j.time-timeFor(j.chart,next);
    const hit=Math.abs(err)<=windowSec && next[1]===lane;
    SG.banpo.pulse(lane,hit?1:.4);SG.audio.waterNote(lane,hit);
    if(Math.abs(err)>windowSec){feedback.textContent=err<0?'조금 더 기다려요':'다음 음표를 보세요';return;}
    mark(j,!hit?'miss':Math.abs(err)<=perfectSec?'perfect':'good');
  }
  function close(j){
    rack.hidden=true;dots.forEach(dot=>dot.remove());dots=[];
    SG.banpo.performing=false;SG.player.frozen=false;j.end();
  }
  F.cancel=function(j){
    close(j);SG.hud.toast('물빛 합주를 마쳤습니다 · 중도 종료');
  };
  function finish(j){
    const M=SG.missions,c=j.chart,hits=j.perfect+j.good,score=j.perfect*2+j.good;
    const record=M.stats.fountain[c.id]||{clears:0,best:0,perfectAward:false};
    const clear=hits>=c.pass, bonus=j.perfect===c.notes.length&&!record.perfectAward?firstPerfect:0;
    if(clear){
      M.stats.fountain[c.id]={clears:record.clears+1,best:Math.max(score,record.best),perfectAward:record.perfectAward||!!bonus};
      M.pay(c.pay+bonus,'반포 물빛 합주',true);
    }
    close(j);
    const report='정박 '+j.perfect+' · 좋음 '+j.good+' · 놓침 '+j.miss;
    SG.hud.menu({theme:'fountain',title:c.name+' · '+(clear?'연주 성공':'연주 종료'),
      desc:report+'\n'+score+' / '+c.notes.length*2+'점 · '+(clear?'사례비 '+cash(c.pay)+(bonus?' + 첫 정박 완주 '+cash(bonus):''):c.pass+'음 이상 성공하면 사례비 '+cash(c.pay)),
      items:[{label:'다시 연주하기',right:c.name,fn:()=>start(c,j.end)},{label:'다른 악보 고르기',fn:()=>F.open(j.end)},{label:'강변으로 돌아가기',right:'Esc'}]});
  }
  F.update=function(j,dt,last){
    j.time+=dt;
    if(!last)return;
    if(SG.input.hit('KeyX')){F.cancel(j);return;}
    const notes=j.chart.notes,beat=Math.floor((j.time-lead)*j.chart.bpm/60);
    if(beat!==j.beat && j.index<notes.length){
      j.beat=beat;const phase=(beat%4+4)%4;
      beatLights.forEach((light,k)=>light.classList.toggle('lit',k===phase));
      SG.audio.waterBeat(phase===0);
      if(beat<0)feedback.textContent=(-beat)+'박 뒤 시작';
    }
    while(j.index<notes.length&&j.time>timeFor(j.chart,notes[j.index])+windowSec)mark(j,'miss');
    for(let k=0;k<keys.length;k++)if(SG.input.hit(keys[k]))strike(j,k);
    if(j.index===notes.length){
      if(j.time>timeFor(j.chart,notes[notes.length-1])+.8)finish(j);
      return;
    }
    for(let i=j.index;i<notes.length;i++){
      const delta=timeFor(j.chart,notes[i])-j.time;
      if(delta>approach)break;
      const dot=dots[i];dot.hidden=false;dot.style.top=(77-64*delta/approach)+'%';
    }
  };
})();
