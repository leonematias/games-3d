import {step} from './patio.js';
import {V,clamp} from './mesh.js';

// Overlapping walkable patches leave room for shoulders and the serving tray.
// Each portal lies inside both neighbouring patches. The stair arc is a
// separate strip so a tap can never take a shortcut through a retaining wall.
const zones=[
  [-.47,.58,1.19,6.32],[-.394,2.59,1.108,2.78],
  [-.35,.339,-1.42,2.3],[-.34,1.681,-1.741,-.438],
  [.156,.827,-2.083,-1.333],
  null,
  // Leave the hedge corner for the terrier and its dish.
  [-2.54,-.554,-5.08,-3.914],[-1.595,-.305,-7.189,-4.235],
  [-1.022,.067,-10.82,-6.72],[-2.98,.042,-11.747,-10.286],
  [-.94,.573,3.951,6.32],[.32,3.232,4.198,4.508],
  [-.066,.566,6.18,7.362],[-.26,2.46,7.04,7.089],
  [1.337,2.865,-1.566,-1.131]
];
const gates=[[0,1.48],[0,1.34],[.049,-.812],[.46,-1.554],[.5,-1.95],[-.762,-4.031],[-1.014,-4.634],[-.648,-6.946],[-.684,-10.566],
  [0,4.25],[.47,4.38],[.25,6.223],[.252,7.057],[1.52,-1.342]];
// Parent of each patch, indexed from 1. Side rooms are dead ends, not
// intermediate waypoints on the route from the kitchen to the grill.
const parents=[-1,0,1,2,3,4,5,6,7,8,0,0,0,12,3];
function ancestors(i){
  const result=[];
  for(;i!==-1;i=parents[i])result.push(i);
  return result;
}
export function height(x,z){
  if(z< -6.305)return 1.17;
  if(z< -3.9||x<-.95&&z< -2.04)return 1;
  if(z>=-1.95)return 0;
  return clamp(Math.ceil(Math.atan2(-z-1.95,x+1.7)/.18)/6,0,1);
}
const point=(x,z)=>V(x,height(x,z),z);
function project(i,x,z){
  if(i===5){
    const n=clamp(Math.atan2(-z-1.95,x+1.7)/.18,0,6),[a,,b]=step(n);
    return point(a,b);
  }
  const [l,r,n,s]=zones[i];
  // The gift landing extends along the inner edge of the curved stairs.
  if(i===6&&x< -1.24)return point(clamp(x,l,r),clamp(z,n,-3.31));
  return point(clamp(x,l,r),clamp(z,n,s));
}
function nearest(x,z){
  let best=Infinity,result;
  for(let i=0;i<zones.length;i++){
    const p=project(i,x,z),d=Math.hypot(p.x-x,p.z-z);
    if(d<best){result={p,i};best=d}
  }
  return result;
}
export function path(start,x,z){
  const a=nearest(start.x,start.z),b=nearest(x,z),out=[];
  for(const zone of zones){
    if(!zone)continue;
    const [l,r,n,s]=zone;
    if([start,b.p].every(p=>p.x>=l&&p.x<=r&&p.z>=n&&p.z<=s))return [b.p];
  }
  const left=ancestors(a.i),right=ancestors(b.i);
  const common=left.find(i=>right.includes(i));
  const chain=[...left.slice(0,left.indexOf(common)+1),...right.slice(0,right.indexOf(common)).reverse()];
  function through(i,target){
    if(i===5){
      const angle=p=>Math.atan2(-p.z-1.95,p.x+1.7)/.18;
      const first=angle(out.at(-1)||start),last=angle(target);
      const count=Math.ceil(Math.abs(last-first)*2);
      for(let j=1;j<count;j++){
        const [x,,z]=step(first+(last-first)*j/count);out.push(point(x,z));
      }
    }
    out.push(target);
  }
  for(let i=1;i<chain.length;i++){
    const child=Math.max(chain[i-1],chain[i]);
    through(chain[i-1],point(...gates[child-1]));
  }
  through(b.i,b.p);
  // Skip superfluous turns on flat ground, keeping all curved stair treads.
  const result=[];
  let prev=start;
  for(let i=0;i<out.length;i++){
    const next=out[i+1];
    if(next&&prev.y===next.y&&prev.y===out[i].y){
      const count=Math.ceil(prev.distanceTo(next)/.07);
      let clear=true;
      for(let j=1;j<count&&clear;j++){
        const {x,z}=prev.clone().lerp(next,j/count);
        clear=zones.some(r=>r&&x>=r[0]&&x<=r[1]&&z>=r[2]&&z<=r[3]);
      }
      if(clear)continue;
    }
    result.push(out[i]);prev=out[i];
  }
  return result;
}
export function ground(ray){
  for(const y of [1.17,1,0]){
    if(ray.origin.y<y)continue;
    const p=ray.at((y-ray.origin.y)/ray.direction.y,V());
    if(Math.abs(height(p.x,p.z)-y)<.02)return p;
  }
  return ray.at((.55-ray.origin.y)/ray.direction.y,V());
}

// Manual movement uses the same clearance as tap-to-walk. Slide along the
// nearest accessible edge instead of snapping across gaps between rooms.
const flats=zones.filter(Boolean).concat([[-2.54,-1.24,-3.914,-3.31]]);
export function steer(pos,dx,dz){
  const was=pos.clone(),amount=Math.hypot(dx,dz);
  // Substeps keep a slow frame from skipping a narrow doorway.
  const count=Math.ceil(amount/.043);
  for(let i=0;i<count;i++){
    const {x,z}=pos;
    const u=dx/count,v=dz/count;
    // Coming down the stairs, guide a forward push past the door frame.
    if(z<=-.438&&z+v>-.438&&x>.339&&x<.86){
      pos.x=Math.max(.32,x-v);continue;
    }
    // Funnel the player onto the curved staircase from either landing.
    // The tangent lets the same held direction follow all six treads.
    const lower=z>=-1.95&&z< -1.69&&x>-.35&&x<.95&&v<0;
    const upper=z<=-3.914&&z> -4.16&&x>=-1.23&&x<=-.45&&v>0;
    const stairs=z< -1.95&&z> -3.914&&x> -1.24;
    if(lower||upper||stairs){
      if(lower&&Math.abs(x-.5)>.045&&z+v< -1.741){
        pos.x+=clamp(.5-x,-Math.abs(v),Math.abs(v));continue;
      }
      if(upper&&Math.abs(x+.663)>.045&&z+v> -3.914){
        pos.x+=clamp(-.663-x,-v,v);continue;
      }
      if(stairs||lower&&z+v< -1.95||upper&&z+v> -3.914){
        const angle=clamp(Math.atan2(-z-1.95,x+1.7),0,1.08);
        const delta=-u*Math.sin(angle)-v*Math.cos(angle);
        const next=angle+delta/2.2;
        if(next>=1.08)pos.set(-.663,1,-3.915);
        else if(next<=0)pos.set(.5,0,-1.95);
        else pos.set(...step(next/.18));
        continue;
      }
    }
    let best=Infinity;
    for(const [l,r,n,s] of flats){
      if(x<l-1e-5||x>r+1e-5||z<n-1e-5||z>s+1e-5)continue;
      const a=clamp(x+u,l,r),b=clamp(z+v,n,s);
      const error=(x+u-a)**2+(z+v-b)**2;
      if(error<best){best=error;pos.x=a;pos.z=b}
    }
  }
  pos.y=was.y;
  return Math.hypot(pos.x-was.x,pos.z-was.z)>.00001;
}
