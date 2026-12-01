import {nearest,roadZ,onSidewalk} from './streets.js';

// Remember the approach to one intersection. Pay only after a braked entry,
// a genuine change of street heading and forward acceleration out of the turn.
export function cornerTip(job,cab,input,dt,contact){
  if(job.turns.length>=3)return 0;
  const x=nearest(cab.x),z=roadZ(cab.z),distance=Math.hypot(cab.x-x,cab.z-z);
  const id=x+','+z;
  if(contact||input.hand||cab.speed<1||cab.scrub>.65||onSidewalk(cab.x,cab.z)){
    job.corner=null;return 0;
  }
  if(job.turns.includes(id)){job.corner=null;return 0;}
  let c=job.corner;
  if(c&&(c.id!==id||distance>36||c.age>9))job.corner=c=null;
  if(!c&&distance<28&&cab.speed>=4&&input.brake){
    const toward=(x-cab.x)*Math.sin(cab.yaw)-(z-cab.z)*Math.cos(cab.yaw);
    if(toward>3)job.corner=c={id,heading:cab.yaw,entry:cab.speed,low:cab.speed,age:0,inside:false};
  }
  if(!c)return 0;
  c.age+=dt;c.low=Math.min(c.low,cab.speed);
  if(distance<13)c.inside=true;
  const angle=Math.abs(Math.atan2(Math.sin(cab.yaw-c.heading),Math.cos(cab.yaw-c.heading)));
  const exiting=(cab.x-x)*Math.sin(cab.yaw)-(cab.z-z)*Math.cos(cab.yaw)>6;
  if(c.inside&&exiting&&angle>1.05&&angle<2.13&&c.entry-c.low>=.75&&input.gas&&cab.speed>c.low+.65){
    job.turns.push(id);job.corner=null;return job.turns.length;
  }
  return 0;
}
export const cornerPay=job=>[0,1,3,6][job.turns.length];
