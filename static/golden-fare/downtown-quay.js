import * as T from 'three';
import {tramConsist} from './tram-consist.js';
import {harborLaunch} from './harbor-launch.js';
import {eastTender} from './east-tender.js';
import {workingBasin} from './working-basin.js';
import {northlineAlignment} from './north-bank.js';
import {DOWNTOWN_Z} from './streets.js';
import {downtownTexture} from './downtown-batches.js';

// The street grid ends at a working waterfront. The irregular island extends
// beneath the back-row offices, ferry aprons, railway and cargo piers.
export function northQuay(scene,b,tram,transitRiders){
  const rim=[[-205,63],[-192,130],[-157,161],[-99,167],[-68,181],[-13,185],[27,175],[56,158],[85,158],
    [120,165],[157,154],[182,126],[197,74],[194.5,68],[194.5,-42],
    [198.3,-47],[212.6,-50],[212.6,-94],[198.2,-97],[194.5,-101],[194.5,-123],[204,-138],[232,-168],[231,-224],
    [207,-253],[150,-260],[96,-254],[66,-266],[-6,-258],[-45,-270],[-102,-254],[-164,-256],
    [-205,-243],[-222,-210],[-219,-144],[-213,-53]];
  const shape=new T.Shape();rim.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
  const top=new T.ShapeGeometry(shape);top.rotateX(-Math.PI/2);
  const texture=downtownTexture('concrete-walk.webp');texture.repeat.set(.095,.095);
  const ground=new T.Mesh(top,new T.MeshLambertMaterial({map:texture,color:'#99988a'}));
  ground.position.set(0,-.12,DOWNTOWN_Z);ground.receiveShadow=true;scene.add(ground);
  rim.forEach(([x,z],i)=>{
    const [bx,bz]=rim[(i+1)%rim.length],dx=bx-x,dz=bz-z,len=Math.hypot(dx,dz),yaw=Math.atan2(-dz,dx);
    const mx=(x+bx)/2,mz=(z+bz)/2+DOWNTOWN_Z;
    b.part(mx,-1.55,mz,len+.08,2.9,.77,'#817e70',yaw);
    b.part(mx,-.07,mz,len+.18,.19,1.06,'#bcb2a0',yaw);
    if(mz<-598||mx< -161||mx>167){
      const n=Math.ceil(len/6.3);
      for(let j=0;j<n;j++)b.part(x+dx*(j+.32)/n,-.75,DOWNTOWN_Z+z+dz*(j+.32)/n,.48,2.35,.52,'#393f3b',yaw);
    }
  });
  for(let i=0;i<9;i++){
    const x=-181+(i%3)*24,z=DOWNTOWN_Z-210-Math.floor(i/3)*15;
    if(i===2||i===4)continue;
    b.part(x,2.42,z,16+(i%2)*4,4.98,9.2,i%3?'#6e7c76':'#8f7a66');
    b.part(x,4.98,z,17+(i%2)*4,.32,10.1,'#8b9291');
    for(const side of [-1,1])for(const offset of [-5,0,5])
      b.part(x+offset,1.5,z+side*4.65,3.6,3.05,.10,'#4f5c5a');
  }
  // Short cargo piers break up the quayside silhouette at the bridge approach.
  for(const [x,z,yaw,length] of [[-104,175,-.11,27],[-156,157,-.52,29],[114,164,.08,22],[195,86,1.15,31]]){
    const dx=Math.sin(yaw),dz=Math.cos(yaw),px=x+dx*length/2,pz=DOWNTOWN_Z+z+dz*length/2;
    b.part(px,-.22,pz,6.5,.6,length,'#938472',yaw);
    for(let t=1;t<length;t+=6)for(const k of [-2.8,2.8])
      b.part(x+t*dx+k*dz,-.84,DOWNTOWN_Z+z+t*dz-k*dx,.39,3.1,.39,'#5c564c',yaw,{g:b.cylinder});
  }
  for(const [x,z,yaw] of [[-133,157,-.65],[114,160,1.24]]){
    const xx=x+7*Math.cos(yaw),zz=z+DOWNTOWN_Z+7*Math.sin(yaw);
    for(const side of [-1,1]){
      b.part(x+side*2.22,3.12,z+DOWNTOWN_Z, .44,6.25,.49,'#646b5e');
      b.beam(x+side*2.22,1.2,z+DOWNTOWN_Z,x-side*2.22,5.7,z+DOWNTOWN_Z,.18,.19,'#717a69');
    }
    b.part(x,6.65,z+DOWNTOWN_Z,5.35,1.24,2.22,'#a4986f');
    b.beam(x,6.8,z+DOWNTOWN_Z,xx,12.7,zz,.36,.39,'#b7a579');
    b.beam(x,8.5,z+DOWNTOWN_Z,xx,12.7,zz,.18,.22,'#94896c');
    b.beam(xx,7.75,zz,xx,12.65,zz,.044,.044,'#535b54');
  }
  const basin=workingBasin(scene,b),launch=harborLaunch(scene,transitRiders),tender=eastTender(scene,b);
  const rail=new T.CatmullRomCurve3(northlineAlignment.map(([x,z])=>new T.Vector3(x,6.4,DOWNTOWN_Z+z)),false,'centripetal');
  const len=rail.getLength(),segments=Math.ceil(len/5.8),N=new T.Vector3();
  function trackPoint(u,offset,y){
    const p=rail.getPointAt(u),t=rail.getTangentAt(u);return p.add(N.set(t.z*offset,y,-t.x*offset));
  }
  for(let i=0;i<segments;i++){
    const u=i/segments,v=(i+1)/segments;
    const a=rail.getPointAt(u),c=rail.getPointAt(v),yaw=Math.atan2(c.x-a.x,c.z-a.z);
    b.part((a.x+c.x)/2,5.95,(a.z+c.z)/2,7.56,.71,a.distanceTo(c)+.1,'#777d78',yaw);
    for(const offset of [-2.65,-1.11,1.11,2.65]){
      const t=trackPoint(u,offset,0),h=trackPoint(v,offset,0),mid=trackPoint((u+v)*.5,offset,0);
      const bowed=mid.distanceToSquared(t.clone().lerp(h,.5))>.0003;
      if(bowed){b.beam(t.x,6.39,t.z,mid.x,6.39,mid.z,.10,.13,'#938f83');b.beam(mid.x,6.39,mid.z,h.x,6.39,h.z,.10,.13,'#938f83');}
      else b.beam(t.x,6.39,t.z,h.x,6.39,h.z,.10,.13,'#938f83');
    }
    if(i%4===0){
      b.part(a.x,1.56,a.z,1.05,8.34,1.55,'#99958a',yaw);
      b.part(a.x,5.37,a.z,5.33,.81,1.42,'#99958a',yaw);
      const post=trackPoint(u,3.52,0);b.part(post.x,8.42,post.z,.16,4.42,.16,'#586361');
      b.part(a.x,10.55,a.z,7.42,.115,.115,'#727a73',yaw);
    }
  }
  // Marine piles carry the last bent beyond each seawall. Buffer faces finish both rails.
  for(const end of [0,1]){
    const tip=rail.getPointAt(end),tangent=rail.getTangentAt(end),yaw=Math.atan2(tangent.x,tangent.z);
    const lateral=new T.Vector2(tangent.z,-tangent.x),back=end?-1:1;
    for(const along of [.8,5.1])for(const side of [-2.38,2.38]){
      const x=tip.x+back*tangent.x*along+lateral.x*side,z=tip.z+back*tangent.z*along+lateral.y*side;
      b.part(x,1.7,z,.85,7.8,.85,'#778079',yaw,{g:b.cylinder});
      b.part(x,5.47,z,1.31,.35,1.34,'#969d94',yaw);
    }
    for(const side of [-1.88,1.88]){
      const x=tip.x+tangent.x*back*1.13+lateral.x*side,z=tip.z+tangent.z*back*1.13+lateral.y*side;
      b.part(x,6.98,z,2.16,.35,.49,'#a44f3b',yaw);
      for(const offset of [-.74,.74]){
        const px=x+lateral.x*offset,pz=z+lateral.y*offset;
        b.beam(px,6.96,pz,px+tangent.x*back*1.05,6.35,pz+tangent.z*back*1.05,.17,.20,'#464b45');
        b.part(px,7.03,pz,.33,.27,.62,'#353c39',yaw);
      }
    }
  }
  const stationZ=DOWNTOWN_Z-168;
  b.part(-71,6.89,stationZ+5.92,63,.55,4.9,'#acaba2');
  b.part(-71,9.64,stationZ+5.96,61,.33,6.14,'#53776e');
  for(let k=-99;k<=-42;k+=8)b.part(k,8.07,stationZ+6.72,.21,3.12,.21,'#5b6964');
  b.part(-70,8.89,stationZ+8.99,11.2,1.3,.17,'#345951');
  b.part(-70,8.90,stationZ+9.09,11,1.18,1,'white',0,{g:b.flat,m:b.label('NORTHLINE','TERMINAL  •  PLATFORM 2','#214740','#fae6aa')});
  b.part(-71,7.18,stationZ+3.69,62.8,.024,.36,'#c2a65a');
  // The two flights double back between the platform and the street. Keep
  // the first riser and all guardrails entirely behind the public road edge.
  const platformY=7.165,landingY=3.61,entryX=-83.2,turnX=-91.7;
  const firstZ=stationZ+11.67,secondZ=stationZ+9.11,handrail='#53655b';
  const risers=20,run=entryX-turnX,tread=run/risers;
  for(const [from,to,z,direction] of [[.18,landingY,firstZ,-1],[landingY,platformY,secondZ,1]]){
    const start=direction<0?entryX:turnX;
    for(let i=0;i<risers;i++){
      const top=from+(to-from)*(i+1)/risers,x=start+direction*(i+.5)*tread;
      b.part(x,top-.085,z,tread+.013,.17,2.16,'#aaa28f');
      if(i===0||i===risers-1)b.part(x-direction*tread*.4,top+.005,z,.067,.014,2.1,'#cbb267');
    }
    for(const side of [-1,1]){
      const edge=z+side*1.11;
      b.beam(start,from-.23,edge,start+direction*run,to-.23,edge,.16,.39,handrail);
      b.beam(start,from+1.02,edge,start+direction*run,to+1.02,edge,.071,.075,handrail);
      b.beam(start,from+.55,edge,start+direction*run,to+.55,edge,.056,.060,handrail);
      for(let n=0;n<=risers;n+=4)b.part(start+direction*tread*n,from+(to-from)*n/risers+.47,edge,.071,1.12,.071,handrail);
    }
  }
  b.part(turnX-.81,landingY-.14,(firstZ+secondZ)/2,1.82,.28,4.73,'#98a096');
  for(const z of [firstZ+1.08,secondZ-1.08]){
    b.part(turnX-.81,landingY+.98,z,1.74,.075,.077,handrail);
    b.part(turnX-1.64,landingY/2,z,.16,landingY+2,.16,handrail);
  }
  b.part(turnX-1.64,landingY+1.0,(firstZ+secondZ)/2,.08,.08,4.6,handrail);
  b.part(entryX+.95,platformY-.15,stationZ+8.21,2.06,.30,4.41,'#a8a38f');
  for(const x of [-99,-83,-64,-46]){
    b.part(x,3.40,stationZ+5.9,.56,6.68,.65,'#969990');
    b.part(x,6.49,stationZ+5.9,.77,.34,4.12,'#89958b');
  }
  b.part(entryX+1.78,.066,stationZ+12.30,7.51,.22,4.30,'#b9ae98');
  const entrySign=b.label('NORTHLINE','PLATFORM 2   •   NORTH ESPLANADE', '#28534b','#f6e5b9','sans-serif');
  for(const x of [entryX-.83,entryX+4.6])b.part(x,1.94,stationZ+12.0,.18,3.64,.18,handrail);
  b.part(entryX+1.88,3.58,stationZ+11.36,5.98,.25,2.23,'#50756b');
  b.part(entryX+1.88,3.26,stationZ+12.32,5.82,.73,.19,'#36584f');
  b.part(entryX+1.88,3.26,stationZ+12.43,5.71,.68,1,'white',0,{g:b.flat,m:entrySign});
  for(const x of [entryX-.16,entryX+1.72,entryX+3.60])b.part(x,.51,stationZ+14.07,.18,.96,.18,handrail,0,{g:b.cylinder});
  // One train shuttles on the platform track. Ease the last few metres into each stop.
  let closest=0;
  for(let i=1;i<=512;i++){
    const u=i/512;
    if(Math.abs(rail.getPointAt(u).x+71)<Math.abs(rail.getPointAt(closest).x+71))closest=u;
  }
  const stop=closest*len,start=18.3,finish=len-18.3;
  function railDistance(x,z){
    let best=Infinity,result=0;
    for(let i=0;i<=512;i++){
      const p=rail.getPointAt(i/512),gap=(p.x-x)**2+(p.z-z)**2;
      if(gap<best){best=gap;result=len*i/512;}
    }
    return result;
  }
  const east=railDistance(123,stationZ),filmStart=railDistance(195,-552),filmEnd=Math.min(len-18.3,railDistance(198,-383));
  // A second platform faces the same eastbound track from North Esplanade.
  b.part(123,6.89,stationZ+5.9,28,.55,4.9,'#acaba2');
  b.part(123,9.65,stationZ+6,26,.33,5.1,'#53776e');
  for(const x of [112,119,126,134]){
    b.part(x,3.4,stationZ+5.9,.55,6.7,.65,'#969990');
    b.part(x,8.1,stationZ+6.8,.22,3.1,.22,'#5b6964');
  }
  for(let i=0;i<34;i++)b.part(124,7.05-i*.206,stationZ+8+i*.31,2.2,.32,.37,'#a8a397');
  const eastSign=b.label('ESPLANADE EAST','NORTHLINE  •  PLATFORM 1','#28534b','#f6e5b9','sans-serif');
  b.part(124,3.48,stationZ+19,6,.85,.15,'#345951');
  b.part(124,3.48,stationZ+19.1,5.9,.78,1,'white',0,{g:b.flat,m:eastSign});
  for(const x of [121.5,126.5])b.part(x,1.74,stationZ+19,.14,3.48,.14,'#586361');
  function storyRail(skill,t){
    let d,speed=0,terminal=false;
    if(skill==='film'){
      const run=Math.max(0,t-4)*5.8;
      d=Math.min(filmEnd,filmStart+run);terminal=d>=filmEnd;
      speed=t>=4&&!terminal?5.8:0;
    }else{
      // Use smooth arrivals and hold the train at each platform while the doors are open.
      const [a,b,from,to]=t<34?[finish,east,0,26]:[east,stop,34,57];
      const u=Math.min(1,Math.max(0,(t-from)/(to-from)));
      d=a+(b-a)*u*u*(3-2*u);
    }
    const p=trackPoint(d/len,-1.88,.053);
    return {distance:d,x:p.x,y:p.y,z:p.z,speed,terminal};
  }
  const itinerary=[[start,stop,7.5],[stop,finish,4.2],[finish,stop,7.5],[stop,start,4.2]];
  const cruise=8.4,ramp=2.8;
  const times=itinerary.map(([a,b,dwell])=>Math.abs(a-b)/cruise+ramp+dwell);
  const period=times.reduce((a,b)=>a+b,0);
  function distanceAt(time){
    let clock=(time+18.5)%period;
    for(const [i,[a,b,dwell]] of itinerary.entries()){
      if(clock>times[i]){clock-=times[i];continue;}
      const travel=times[i]-dwell,distance=Math.abs(a-b),direction=Math.sign(b-a);
      if(clock>=travel)return b;
      const remaining=travel-clock;
      const advance=clock<ramp?.5*cruise*clock*clock/ramp:remaining<ramp?
        distance-.5*cruise*remaining*remaining/ramp:cruise*(clock-ramp/2);
      return a+direction*advance;
    }
    return start;
  }
  const {train:carriage,coaches:sections,skeleton}=tramConsist(tram);
  scene.add(carriage);
  function update(time,cab,storyTrain){
    basin.update(time,cab);launch.update(time,cab);tender.update(time,cab);
    carriage.visible=Math.abs(cab.z-DOWNTOWN_Z)<310;
    if(!carriage.visible)return;
    const center=storyTrain?.distance??distanceAt(time);
    carriage.position.copy(trackPoint(center/len,-1.88,.053));
    // Each body spans its own two bogies. The outer cars articulate in bank-side curves.
    for(const coach of sections){
      const distance=center-coach.userData.offset,axle=coach.userData.halfAxle;
      const front=trackPoint((distance+axle)/len,-1.88,.053),back=trackPoint((distance-axle)/len,-1.88,.053);
      coach.position.copy(front).lerp(back,.5).sub(carriage.position);
      coach.rotation.y=Math.atan2(front.x-back.x,front.z-back.z)+Math.PI/2;
    }
    carriage.updateMatrixWorld(true);skeleton.update();
  }
  let fraction,lastPose;
  function passengerRail(u){
    if(u===fraction)return lastPose;
    const distance=stop+(east-stop)*u;
    const a=trackPoint((distance+.97)/len,-1.88,.053),b=trackPoint((distance-.97)/len,-1.88,.053);
    fraction=u;
    return lastPose={x:(a.x+b.x)/2,z:(a.z+b.z)/2,y:a.y+.75,yaw:Math.atan2(b.z-a.z,a.x-b.x),distance};
  }
  return {update,storyRail,passengerRail,tenderDuty:tender.duty,ready:Promise.all([basin.ready,launch.ready,tender.ready])};
}
