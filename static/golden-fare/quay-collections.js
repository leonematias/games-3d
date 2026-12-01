import {DOWNTOWN_Z,clamp} from './streets.js';
import {finishTrafficStep} from './vehicle-contacts.js';

// A depot van serves the two turning heads below the railway viaduct. The
// quay has independent dispatch, so it never reserves a main-grid junction.
export function quayCollections(){
  const knots=[
    [168.6,-362.2],[182.4,-362.2],[190.22,-365.6],[190.22,-543.9],
    [186.4,-553.2],[170.3,-553.2],[164.9,-552.7],[163.3,-550.3],
    [165.2,-548.3],[170.3,-548.3],[182.6,-548.3],[187.22,-543.6],
    [187.22,-368.0],[184.8,-358.0],[167.2,-357.6],[163.5,-358.9],[163.5,-361.0]
  ];
  const path=[],berths=[];let length=0;
  function sample(x,z){
    if(path.length)length+=Math.hypot(x-path.at(-1).x,z-path.at(-1).z);
    path.push({x,z,at:length});
  }
  // Quadratic fillets follow the centerline tangents, including at the wrap.
  const edge=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
  for(let i=0;i<knots.length;i++){
    const p=knots[(i+knots.length-1)%knots.length],k=knots[i],n=knots[(i+1)%knots.length];
    const a=edge(k,p,Math.min(.48,4.15/Math.hypot(p[0]-k[0],p[1]-k[1])));
    const c=edge(k,n,Math.min(.48,4.15/Math.hypot(n[0]-k[0],n[1]-k[1])));
    for(let j=0;j<=12;j++){
      const t=j/12,u=1-t;sample(u*u*a[0]+2*t*u*k[0]+t*t*c[0],u*u*a[1]+2*t*u*k[1]+t*t*c[1]);
      if(j===6&&(i===0||i===9))berths.push(length);
    }
  }
  sample(path[0].x,path[0].z);
  const van={style:8,center:DOWNTOWN_Z,quay:true,x:0,z:0,yaw:0,speed:0,vx:0,vz:0,spin:0};
  let distance=berths[0],stop=1,dwell=7.5;
  function place(){
    let lo=0,hi=path.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(path[mid].at<=distance)lo=mid;else hi=mid;}
    const a=path[lo],c=path[hi],f=(distance-a.at)/(c.at-a.at);
    van.x=a.x+(c.x-a.x)*f;van.z=a.z+(c.z-a.z)*f;van.yaw=Math.atan2(c.x-a.x,a.z-c.z);
  }
  place();
  return {van,update(dt,cab){
    const old={speed:van.speed,x:van.x,z:van.z,yaw:van.yaw,pathX:van.pathX,pathZ:van.pathZ,pathYaw:van.pathYaw};
    const remaining=(berths[stop]-distance+length)%length;
    const onSpine=van.x>186.8&&van.z< -370&&van.z> -541;
    let desired=Math.min(onSpine?6.1:2.75,Math.sqrt(4.8*remaining));
    if(dwell>0){dwell-=dt;desired=0;}
    // Stop at bumper clearance for a taxi crossing or holding our lane.
    const fx=Math.sin(van.yaw),fz=-Math.cos(van.yaw),dx=cab.x-van.x,dz=cab.z-van.z;
    const ahead=dx*fx+dz*fz,side=dx*(-fz)+dz*fx;
    if(ahead>0&&ahead<19&&Math.abs(side)<2.12)
      desired=Math.min(desired,Math.sqrt(7*Math.max(0,ahead-6.15)));
    if(van.settle>0)desired=0;
    van.speed+=clamp(desired-van.speed,-4.8*dt,1.45*dt);
    const advance=Math.max(0,van.speed)*dt;
    if(advance>=remaining-.007&&dwell<=0){
      distance=berths[stop];van.speed=0;dwell=8.25;stop=1-stop;
    }else distance=(distance+advance)%length;
    place();finishTrafficStep(van,old,dt);
  }};
}
