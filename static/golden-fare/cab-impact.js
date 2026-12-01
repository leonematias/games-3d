// Corner order follows the cab mesh: front left, front right, rear left, rear right.
import {cabSpecs} from './cab-specs.js';

export function bodyCondition(saved){
  const levels=Array.from({length:6},(_,i)=>{
    const n=saved?.levels?.[i];
    return Number.isFinite(n)?Math.max(0,Math.min(1,n)):0;
  });
  const stains=[0,1].map(i=>{
    const n=saved?.stains?.[i];
    return Number.isInteger(n)&&n>=0&&n<=0xffffff?n:null;
  });
  return {levels,stains};
}

export function damageBody(condition,cab,event,dose,paint){
  const dx=event.x-cab.x,dz=event.z-cab.z,co=Math.cos(cab.yaw),si=Math.sin(cab.yaw);
  const x=dx*co+dz*si,z=dz*co-dx*si,side=x<0?0:1;
  const normalX=Math.abs(event.nx*co+event.nz*si);
  const crush=dose*cabSpecs(cab.model).impactWear;
  const levels=condition.levels;
  let changed=false;
  const add=(i,n)=>{
    const next=Math.min(1,levels[i]+n);
    if(next!==levels[i]){levels[i]=next;changed=true;}
  };
  if(normalX>.66&&Math.abs(z)<1.65){
    add(4+side,crush);
    if(paint!=null&&condition.stains[side]!==paint){condition.stains[side]=paint;changed=true;}
    if(Math.abs(z)>.85)add((z>0?2:0)+side,crush*.48);
  }else{
    const offset=z>=0?2:0;
    const bias=Math.min(1,Math.abs(x)/.72);
    add(offset+side,crush);
    add(offset+1-side,crush*(1-bias));
  }
  return changed;
}
