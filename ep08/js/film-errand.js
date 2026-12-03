/* 명동 삼일대로와 골목 사진관을 왕복하며 손님의 주문에 맞는 필름 컷을 고른다. */
(function () {
  'use strict';
  const SG=window.SG, lane=SG.myeong;
  const subjects=[
    {name:'명동대성당',clue:'붉은 벽돌 시계탑과 그 위의 뾰족한 지붕이 나온 컷이요.',alt:'붉은 벽돌 종탑과 첨탑'},
    {name:'광화문',clue:'돌문 세 개 위에 겹처마가 놓인 궁궐 정문이요.',alt:'석축의 세 아치와 두 층 기와지붕'},
    {name:'N서울타워',clue:'남산 숲 위로 흰 기둥과 전망대가 솟은 사진이요.',alt:'숲 위의 흰 탑과 둥근 전망대'}
  ];
  const base=12000, tip=4000;
  const F=SG.filmErrand={color:'#f3b686'};
  F.accept=function () {
    const m=SG.missions, pl=SG.player;
    if(m.job || pl.veh)return;
    const order=subjects.map((_,i)=>i);
    for(let i=order.length-1;i>0;i--){const k=Math.floor(Math.random()*(i+1));[order[i],order[k]]=[order[k],order[i]];}
    m.job={type:'film',stage:'out',subject:m.stats.filmRuns%subjects.length,order,mistakes:0,rejected:[]};
    pl.carry='film';m.way=null;m.tut.job=1;
    SG.hud.banner('필름 봉투를 받았습니다','볕담사진관에서 주문한 컷을 인화해 오세요',3,F.color);
    SG.audio.sfx('marketPaper');
  };
  function openSheet(j) {
    const m=SG.missions, hud=SG.hud, wanted=subjects[j.subject];
    const menu={
      theme:'film',title:'볕담사진관',desc:'인화 주문서   /   '+wanted.name+' 한 장\n“'+wanted.clue+'”',
      items:j.order.map((frame,k)=>({
        label:(12+k)+'A',frame,alt:subjects[frame].alt,off:j.rejected.includes(frame),
        fn:()=>{
          if(m.job!==j || j.stage!=='out')return;
          if(frame!==j.subject){
            j.mistakes++;j.rejected.push(frame);SG.audio.sfx('deny');openSheet(j);return;
          }
          j.stage='back';SG.player.carry='print';SG.audio.sfx('shutter');
          hud.banner('인화가 끝났습니다',wanted.name+' 한 장 · 삼일대로 모아24에 전해주세요',3,F.color);
        }
      }))
    };
    if(j.mistakes)menu.desc+='\n다른 풍경입니다. 주문서의 모양을 다시 살펴보세요.';
    hud.menu(menu);
  }
  F.target=j=>j.stage==='out'?lane.shop:lane.access;
  F.update=function (j) {
    const m=SG.missions, pl=SG.player, target=F.target(j), to=j.stage==='out'?'photo':'store';
    m.target=target;
    m.blips.push({t:'dest',x:target.x,z:target.z,c:F.color,edge:true});
    const clue=j.stage==='out'?'필름 봉투 → '+target.name+' · '+subjects[j.subject].name:'인화 봉투 → '+target.name;
    SG.hud.obj('명동 필름 심부름',clue+'\n'+lane.guide(pl.x,pl.z,to)+' · X 그만두기');
  };
  F.act=function(j,endJob) {
    const m=SG.missions;
    if(m.job!==j)return;
    if(j.stage==='out'){openSheet(j);return;}
    const clean=j.mistakes===0, pay=base+(clean?tip:0);
    m.stats.filmRuns++;if(clean)m.stats.filmClean++;
    m.pay(pay,'필름 심부름'+(clean?' · 첫 선택 정답':''));
    SG.hud.banner('인화 사진을 전했습니다',subjects[j.subject].name+' · '+pay.toLocaleString('ko-KR')+'원'+(clean?' (인화 팁 4,000원 포함)':''),4,F.color);
    SG.audio.sfx('marketPaper');endJob();
  };
})();
