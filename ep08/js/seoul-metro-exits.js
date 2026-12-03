/* 출입구의 보행 지점과 택시가 설 도로변 지점은 따로 둔다. 각 차양은 실측 차도와 건물 외곽 밖에 있다. */
(function(){
  'use strict';
  const SG=window.SG,C=SG.city;
  // 서울시청 기준 미터와 출입구에서 나오는 방향. 실제 지번·출구 번호를 부여하지 않은 게임 입구다.
  const portals={
    '서울역':[-510,1183,.2218], '시청역':[-2.46,-103.06,4.7095],
    '광화문역':[-82.58,-625.87,1.5935], '명동역':[738.65,576.24,-3.0071],
    '이태원역':[1449.38,3475.70,.0781], '용산역':[-1023.67,3861.25,-.8289],
    '신사역':[3719.87,5486.54,2.0451], '압구정역':[4430.81,4319.06,1.8965],
    '강남역':[4364.54,7548.90,-2.792]
  };
  const metro=SG.metroExits={};
  metro.place=function(station,curbAt){
    const data=station.st;
    const site=portals[station.name] || (data?.entranceYaw!==undefined && [data.x,data.z,data.entranceYaw]);
    if(!site)return station;
    const [x,z,yaw]=site;
    // 면적을 확보한 출입구에 맞춰 도로변 승하차 지점을 다시 찾는다.
    const curb=curbAt(x,z);
    return {...station,...curb,x,z,y:C.groundY(x,z),nx:Math.sin(yaw),nz:Math.cos(yaw)};
  };
  metro.alight=function(station){
    const x=station.x+.7*station.nx,z=station.z+.7*station.nz;
    return {x,z,y:C.groundY(x,z,station.y),yaw:Math.atan2(station.nx,station.nz)};
  };
  // 문화역서울284 남동쪽 광장. 도로로 내려가지 않고 집하장과 동쪽 출입구 사이를 잇는다.
  metro.approach=function(x,z,station){
    if(station?.name!=='서울역' && station?.name!=='서울역 출입구')return [];
    if(x< -541||x> -478||z<1155||z>1279)return [];
    const start=SG.world.starter,door=portals['서울역'];
    const line=[[start.x,start.z],[-502.3,1253],[-505.2,1228.3],[door[0],door[1]]];
    let best=null,bestDistance=25;
    for(let i=0;i<line.length-1;i++){
      const a=line[i],b=line[i+1],dx=b[0]-a[0],dz=b[1]-a[1];
      const u=SG.clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);
      const px=a[0]+u*dx,pz=a[1]+u*dz,d=Math.hypot(x-px,z-pz);
      if(d>=bestDistance)continue;
      let clear=true,previous=C.groundY(x,z);
      const steps=Math.max(1,Math.ceil(d/.65));
      for(let j=0;j<=steps;j++){
        const wx=SG.lerp(x,px,j/steps),wz=SG.lerp(z,pz,j/steps),y=C.groundY(wx,wz,previous+.6);
        if(Math.abs(y-previous)>.55||C.isWater(wx,wz)||C.roadAt(wx,wz,y)||C.pushOut(wx,wz,.34,y+.26,y+1.72)){clear=false;break;}
        previous=y;
      }
      if(clear){bestDistance=d;best=[[px,pz],...line.slice(i+1)];}
    }
    if(!best)return [];
    const path=[[x,z]];
    for(const p of best){const a=path[path.length-1];if(Math.hypot(p[0]-a[0],p[1]-a[1])>.04)path.push(p);}
    return path;
  };
})();
