import {runs,riser,level,upperSolids,balconyZ,balconyHalf} from './upperPlan.js';
import {Box3} from 'three';
import {V,clamp} from '../navidad/mesh.js';

// [left,right,near,far,height]. A player's shoulders clear the same obstacles
// used by the camera boom. Low furniture can pass underneath the camera.
// Kitchen, laundry and garden share the same frame at the end of the passage.
export const rearOffset=-2.88;
export const rearX=x=>x+rearOffset;
const rearWalls=walls=>walls.map(([l,r,...rest])=>[rearX(l),rearX(r),...rest]);
export const yardFlight={left:-7.22,right:-6.08,base:2.35,run:4,count:16,height:level};
export const flight={...yardFlight,left:rearX(yardFlight.left),right:rearX(yardFlight.right)};
const {left,right,base,run,count,height}=yardFlight,top=base+run;
const rail=[left-.05,left,base,top,1];
export const inYard=p=>p.x<flight.right||(p.y>0&&p.x<rearX(-2.48));
const solids=[
  [-2.32,-2.15,-5,.16,3],[2.81,3,-5,.16,3],[-2.4,3,-5,-4.695,3],
  [-2.4,.08,-.04,.18,3],[1.02,3,-.04,.18,3],[1.049,1.124,-1.03,0,2.12],
  [-2.15,-1.21,-4.61,-.663,.93],[-2.11,-.127,-.48,0,1.94],
  [-1.959,-1.56,-.983,-.637,2],[.596,1.633,-3.81,-1.197,1],
  [.24,1.99,-3.18,-1.835,1],[2.21,2.81,-4.8,-3.615,1.04],
  [-2.32,-.58,.16,1.81,3],[1.58,1.8,.16,.59,3],[1.58,1.8,1.55,6,3],
  [-.58,-.098,.16,1.244,1.95],
  [-.54,.059,1.24,2.175,1.11],[1.405,1.58,1.87,2.353,.834],
  [-1.49,-.616,1.81,2.31,1.18],
  // Facing the kitchen (−X), the bathroom is to the left (+Z).
  [-5.2,-3.67,3.68,3.82,3],[-2.93,-.62,3.68,3.82,3],
  [-5.2,-4.26,3.82,5.75,3],[-2.46,-.62,3.82,6,3],[-.62,.15,3.93,6,3],[.15,1.58,3.7,6,3],
  [-4.26,-2.46,5.27,5.75,3],[-2.97,-2.46,4.29,5.01,1.95],
  [-4.26,-3.71,4.69,5.22,.44],[-4.26,-3.67,4.06,4.54,.48],
  // Office on the right (−Z). The workstations face the −X window.
  [-5.2,-3.79,1.69,1.83,3],[-2.93,-2.32,1.69,1.83,3],
  [-5.2,-2.32,-2.8,-2.63,3],[-5.36,-5.2,-2.8,1.81,3],
  [-2.93,-2.86,.81,1.69,2.07],[-2.89,-2.32,-2.63,-.96,2.2],
  [-3.14,-2.32,-.96,-.46,1.6],[-4.97,-2.89,-2.63,-1.72,.55],
  [-3.23,-2.89,-1.7,-1.32,.77],[-5.2,-4.52,-1.4,1.01,1.34],
  [-4.52,-3.96,-.97,-.41,.93],[-4.52,-3.83,.05,.78,1.07],
  ...rearWalls([
    [-2.48,-2.32,1.81,2.81,3],[-2.48,-2.32,3.57,3.7,3],
    [-2.48,-2.32,3.7,7.6,3],
    // Match the kitchen's local axes, with the hall threshold at (0,0).
    ...[
      [-.16,0,-2.3,-.3,3],[-.16,0,.46,5.8,3],[3.6,3.7,-2.3,3.35,3],[3.6,3.7,4.13,5.8,3],
      [0,3.6,-2.3,-2.1,3],[0,3.6,5.6,5.8,3],
      [0,.72,-2.1,-.77,1.93],[0,.53,-.77,-.47,1.69],
      // Include the upper cupboards and the strip light above the stove.
      [.72,3.6,-2.1,-1.43,2.86],[2.96,3.6,-1.43,.4,1.45],
      [2.19,3.6,.4,.86,1.06],[0,.56,.695,2.59,.9],
      [1.29,2.59,1.01,2.31,.79],[1,2.89,1.42,1.9,.92],[1.7,2.18,.71,2.61,.92],
      [3.28,3.6,1.95,2.52,.73],[2.59,3.6,2.36,3.3,1.55],
      [0,1.42,3.18,3.39,3],[2.31,3.6,3.18,3.39,3],
      [0,.61,3.83,4.48,1],[0,3.34,4.62,5.6,2.4],[.29,2.08,4.36,4.62,2.03],
      [2.7,3.6,3.3,3.42,1.56],[3.02,3.6,4.27,4.62,.62]
    ].map(([l,r,a,b,h])=>[-2.48-r,-2.48-l,3.11-b,3.11-a,h]),
    // Laundry screen, vine, table, bench, grill, planters, shed and stairs.
    [-6.93,right,-1.08,-1.02,2.08],[-10,right,-2.7,-2.49,5],
    [-10,-9.75,-2.7,7.7,6],[-9.75,right,7.5,7.7,6],
    [-9.75,-9.21,-1.31,1.96,.93],[-9.75,-9.01,-2.49,-1.32,1.62],
    [-8.64,-7.7,-.99,.84,.75],[-9.13,-8.81,-.92,.81,.47],
    [-6.56,right,-.17,1.26,2.62],[-9.75,-8.64,2.46,7.5,2.7],
    [-8.64,left,6.87,7.5,3],rail,[left,right,base+.42,7.5,0],
    [right-.1,right+.2,5.2,7.5,4],
  ]),
  [.214,.673,3.337,3.7,.17],
  // Front of the house, open door leaf, motorcycle, gate posts and street.
  [2.81,5.27,-8,.16,6],[.63,1.6,.52,.65,2.1],[2.88,4.78,.16,.813,1.22],
  [1.78,5.27,4.26,8,6],[5,6.58,.74,.85,2.05],[5,6.58,3.59,3.7,2.05],
  [5,5.3,.16,.8,2.05],[5,5.3,3.64,4.42,2.05],
  [7.06,7.94,-3.83,-2.95,6],[8.39,10.25,-5.78,-1.56,1.38],
  [5.27,14,-8,-6.2,0],[5.27,14,6.5,8,0],[12.9,14,-8,8,0]
];
// Both stairs join the ground graph at their respective bottom tread.
const terrace=rearWalls([
  [-10,left,-1,8,1],[-10,-2.48,-1,-.19,1],[-10,-2.48,7.5,8,4],
  [right,right+.14,-.19,top,1],
  [left,right,-1,base-.27,0],[-2.9,-2.48,1.39,2.17,1.76]
]).concat(upperSolids);
export const start=[10.94,1.21];
export const outdoors=p=>p.y!==level&&((p.x>1.78&&p.z>.16)||p.x>5.24);
function onFlight(x,z){
  return x>=flight.left&&x<=flight.right&&z>=base&&z<top;
}
export function indoorRise(x,z,smooth=false){
  if(z<=3.7)return x<.15?0:height;
  if(z>=5.04&&x>=runs[1].end)return (runs[2].first-1)*riser;
  const i=z>=5.04?1:x<.15?0:2;
  const {start,end,first,n}=runs[i];
  const t=clamp(((i===1?x:z)-start)/(end-start),0,1)*n;
  const j=Math.floor(t);
  return riser*(first-1+(smooth?t:j+clamp((t-j)*3,0,1)));
}
export const inStairwell=({x,z,y})=>x>-.62&&x<1.58&&z>=3.7&&(y>0||x<.15);
export function elevation(x,z,y=0){
  if(y>0&&y<height&&x>-.62&&x<.15&&z<=3.7)return 0;
  if(inStairwell({x,z,y}))return indoorRise(x,z);
  if(onFlight(x,z)){
    // Smooth only the leading edge of each tread, keeping planted feet level.
    const step=(z-base)*count/run,i=Math.floor(step);
    return height*(i+clamp((step-i)*3,0,1))/count;
  }
  if(y>0)return x<=flight.right&&z<base?0:height;
  if(!outdoors({x,z}))return 0;
  if(x<5.24)return x<2&&z<1.6?0:-.105;
  return x<8.29?-.2:-.32;
}
const margin=.188;
const bounds=walls=>walls.map(([l,r,a,b])=>[l-margin,r+margin,a-margin,b+margin]);

const emptyRoom=bounds(solids),upper=bounds(terrace);
let lower=emptyRoom,ground=solids;
// Leave a narrow way past the guest between the dining chairs and the wall.
export function tableGuest(guest){
  ground=guest?[...solids,guest]:solids;
  lower=guest?[...emptyRoom,...bounds([guest])]:emptyRoom;
}

// The pick volumes include the vertical risers visible from the patio.
const treads=Array.from({length:count},(_,i)=>new Box3(
  V(flight.left,0,base+run*i/count),V(flight.right,height*(i+1)/count,base+run*(i+1)/count)
));
const woodenSteps=[];
for(const {axis,start,end,across,first,n} of runs){
  const point=(v,y,s)=>axis==='x'?V(v,y,across+s):V(across+s,y,v);
  for(let j=0;j<n;j++){
    const t=start+(end-start)*j/n,u=t+(end-start)/n,h=(first+j)*riser;
    woodenSteps.push(new Box3(point(Math.min(t,u),h-.05,-.36),point(Math.max(t,u),h,.36)));
  }
}
for(const [l,r,i] of [[-.62,.16,6],[.75,1.58,10]])woodenSteps.push(new Box3(V(l,i*riser-.06,5.04),V(r,i*riser,5.82)));

export function floorHit(ray,pos){
  const at=y=>ray.at((y-ray.origin.y)/ray.direction.y,V());
  if(!inYard(pos)&&pos.x> -2.4&&pos.z>1){
    let best=null;
    for(const box of woodenSteps){
      const hit=ray.intersectBox(box,V());
      if(hit&&(!best||hit.distanceToSquared(ray.origin)<best.distanceToSquared(ray.origin)))best=hit;
    }
    if(best&&best.y<ray.origin.y+.7)return best;
  }
  if(pos.y>0&&pos.x>=rearX(-2.48)){
    if(ray.direction.y>=0)return null;
    if(pos.y<height&&pos.x<.15&&pos.z>=3.7)return at(0);
    return at(height);
  }
  if(inYard(pos)){
    let hit=null,step=null;
    if(ray.direction.y<0&&ray.origin.y>height){
      const p=at(height);
      if(p.x>=flight.left&&(p.x<=rearX(-2.48)||Math.abs(p.z-balconyZ)<balconyHalf)&&p.z>=-.19&&p.z<=7.5&&(p.x>flight.right||p.z>=top))hit=p;
    }
    for(const tread of treads){
      const p=ray.intersectBox(tread,V());
      if(!p||hit&&ray.origin.distanceToSquared(hit)<ray.origin.distanceToSquared(p))continue;
      hit=p;step=tread;
    }
    if(step){
      hit.z=(step.min.z+step.max.z)/2;
      hit.y=step.max.y;
    }
    if(hit||(pos.y>0&&pos.x>flight.right))return hit;
  }
  return ray.direction.y<0?at(Math.min(pos.y,0)):null;
}

function intersect(x,z,dx,dz,[l,r,a,b],padding=0){
  const u=(l-padding-x)/(dx||1e-12),v=(r+padding-x)/(dx||1e-12);
  const s=(a-padding-z)/(dz||1e-12),t=(b+padding-z)/(dz||1e-12);
  const entry=Math.max(0,Math.min(u,v),Math.min(s,t));
  return Math.min(Math.max(u,v),Math.max(s,t))>entry?entry:Infinity;
}
export function cameraRange(pos,dx,dz,range){
  for(const rect of pos.y>0?terrace:ground){
    if(rect[4]<1.3)continue;
    range=Math.min(range,intersect(pos.x,pos.z,dx,dz,rect,.072));
  }
  // Keep the boom above the steps and out of the canopy on the way down.
  if(pos.y>0&&pos.x<flight.right){
    if(dx<0)range=Math.min(range,(flight.left+.08-pos.x)/dx);
    if(dx>0&&pos.z<top)range=Math.min(range,(flight.right-.08-pos.x)/dx);
  }
  return range;
}
function free(x,z,obstacles){
  return !obstacles.some(([l,r,a,b])=>l<x&&x<r&&a<z&&z<b);
}
export function move(pos,dx,dz){
  const n=Math.ceil(Math.hypot(dx,dz)/.026);
  for(let j=0;j<n;j++){
    const obstacles=pos.y>0?upper:lower;
    if(free(pos.x+dx/n,pos.z,obstacles))pos.x+=dx/n;
    if(free(pos.x,pos.z+dz/n,obstacles))pos.z+=dz/n;
    pos.y=elevation(pos.x,pos.z,pos.y);
  }
}

// A small visibility graph fits the whole house. Use the nearest accessible
// point when the tap is just inside a chair or a wall.
export function path(start,x,z,up=false){
  const above=start.y>0;
  if(above===up)return route(start,x,z,up);
  const outside=(above?start.x:x)<rearX(-2.48);
  const foot=outside?V((flight.left+flight.right)/2,0,base):V(runs[0].across,0,runs[0].start);
  const first=route(start,foot.x,foot.z,above);
  const last=route(foot,x,z,up);
  return first.length&&last.length?first.concat(last):[];
}
function route(start,x,z,up){
  x=clamp(x,up?flight.left+margin:rearX(-9.56),up?4.92:12.7);z=clamp(z,up?-5.34:-6,7.31);
  const obstacles=up?upper:lower;
  const points=[start];
  let target=V(x,0,z),best=free(x,z,obstacles)?0:Infinity;
  function consider(a,b,corner){
    if(!free(a,b,obstacles))return;
    const p=V(a,0,b);
    if(corner)points.push(p);
    const distance=Math.hypot(a-x,b-z);
    if(distance<best){target=p;best=distance}
  }
  for(const [l,r,a,b] of obstacles){
    for(const u of [l-.004,r+.004]){
      consider(u,z,false);
      for(const v of [a-.004,b+.004])consider(u,v,true);
    }
    for(const v of [a-.004,b+.004])consider(x,v,false);
  }
  points.push(target);
  const dist=points.map(()=>Infinity),prev=[],seen=new Set();
  dist[0]=0;
  while(true){
    let i=-1;
    for(let k=0;k<points.length;k++)if(!seen.has(k)&&dist[k]<(dist[i]??Infinity))i=k;
    if(i<0)return [];
    if(i===points.length-1){
      const route=[];
      for(;i;i=prev[i])route.unshift(points[i]);
      if(up)for(const p of route)p.y=elevation(p.x,p.z,height);
      return route;
    }
    seen.add(i);
    const p=points[i];
    points.forEach((q,k)=>{
      if(seen.has(k))return;
      const d=dist[i]+Math.hypot(p.x-q.x,p.z-q.z);
      if(d>=dist[k]||obstacles.some(r=>intersect(p.x,p.z,q.x-p.x,q.z-p.z,r)<1))return;
      prev[k]=i;dist[k]=d;
    });
  }
}
