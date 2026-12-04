import {inHeights} from './heights-road.js';
import {boxEntry,segmentBlocked,solidsInBounds} from './traffic-space.js';

export const chaseRange=108;
const patrolRange=76,closeRange=8,forwardDot=.18;
const half=Math.acos(forwardDot),tau=2*Math.PI;
export const blocksPatrol=b=>b.kind==='building';
const radius=unit=>unit.chasing?chaseRange:patrolRange;
const screen=vehicle=>({x:vehicle.x,z:vehicle.z,w:vehicle.line?2.36:2,d:vehicle.line?11.6:5.8,
  co:Math.cos(vehicle.yaw),si:Math.sin(vehicle.yaw)});
function entry(unit,dx,dz,b){
  const x=unit.x-b.x,z=unit.z-b.z;
  if(b.co===undefined)return boxEntry(x,z,dx,dz,b.w/2,b.d/2);
  return boxEntry(x*b.co+z*b.si,z*b.co-x*b.si,dx*b.co+dz*b.si,dz*b.co-dx*b.si,b.w/2,b.d/2);
}
export function seesCab(unit,cab,walls,tallVehicles=[],isWall){
  const dx=cab.x-unit.x,dz=cab.z-unit.z,range=Math.hypot(dx,dz);
  if(inHeights(cab.x,cab.z)||range>radius(unit))return false;
  // City Stories uses this occlusion check for a tail, with no field-of-view limit.
  const directional=!unit.chasing||unit.police&&range>closeRange;
  if(directional&&dx*Math.sin(unit.yaw)-dz*Math.cos(unit.yaw)<range*forwardDot)return false;
  if(segmentBlocked(walls,unit,cab,b=>(!isWall||isWall(b))&&entry(unit,dx,dz,b)<=1))return false;
  for(const v of tallVehicles){
    if(Math.abs(unit.x-v.x)>range+7||Math.abs(unit.z-v.z)>range+7)continue;
    if(entry(unit,dx,dz,screen(v))<=1)return false;
  }
  return true;
}

// Trace the same boxes used by the sight test. Rays on both sides of each
// corner preserve narrow gaps even when a bus passes across a side street.
export function sightOutline(unit,walls,vehicles){
  const r=radius(unit),{x,z,yaw}=unit;
  const boxes=solidsInBounds(walls,x-r,z-r,x+r,z+r).filter(blocksPatrol);
  for(const v of vehicles)if(Math.hypot(x-v.x,z-v.z)<r+7)boxes.push(screen(v));
  const angles=[-half,half];
  if(unit.chasing)angles.push(-half-.00001,half+.00001);
  for(let i=-36;i<36;i++)angles.push(i*tau/72);
  for(const b of boxes){
    const co=b.co??1,si=b.si??0;
    for(const a of [-b.w/2,b.w/2])for(const d of [-b.d/2,b.d/2]){
      const angle=Math.atan2(b.x+co*a-si*d-x,z-b.z-si*a-co*d)-yaw;
      const relative=Math.atan2(Math.sin(angle),Math.cos(angle));
      angles.push(relative-.00001,relative+.00001);
    }
  }
  const points=[];
  if(!unit.chasing)points.push({x,z});
  for(const a of angles.sort((a,b)=>a-b)){
    const rear=Math.abs(a)>half;
    if(rear&&!unit.chasing)continue;
    const len=rear?closeRange:r,dx=len*Math.sin(yaw+a),dz=-len*Math.cos(yaw+a);
    let fraction=1;
    for(const b of boxes)fraction=Math.min(fraction,entry(unit,dx,dz,b));
    points.push({x:x+dx*fraction,z:z+dz*fraction});
  }
  return points;
}
