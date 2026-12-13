import {island,onKey,keyLane,keyGate,keyRoute} from './lantern-key.js';
import {inHeights,hillRoute,project} from './heights-road.js';
import {curbRoute} from './curb-route.js';
import {quayRoad,onQuay,quayMouth} from './quay-road.js';
import {harborJobs as fares,downtownJobs as downtownFares} from './campaign.js';
export {fares,downtownFares};
export const BLOCK = 72, EDGE = BLOCK * 2, ROAD = 9.2;
export const coordinates = [-144,-72,0,72,144];
export const avenues = ['Ocean Drive','Cypress Avenue','Palm Avenue','Mercer Street','Foundry Road'];
export const streets = ['Quay Street','Pacific Street','Market Street','Mission Street','Cabrillo Way'];
export const DOWNTOWN_Z=-6*BLOCK, BRIDGE_X=BLOCK;
export const districtZ=z=>z<DOWNTOWN_Z/2?DOWNTOWN_Z:0;
export const onBridge=z=>z < -EDGE-ROAD && z > DOWNTOWN_Z+EDGE+ROAD;
export const roadZ=z=>districtZ(z)+nearest(z-districtZ(z));
export const downtownAvenues=['Pier Avenue','Archive Street','Exchange Avenue','Meridian Boulevard','Atlas Way'];
export const downtownStreets=['North Esplanade','Hollis Street','Commerce Street','Union Street','South Esplanade'];
export const SERVICE_RADIUS = 4.9;
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const nearest=v=>clamp(Math.round(v/BLOCK)*BLOCK,-EDGE,EDGE);
// Radius in metres shared by the modeled curb return and the driving surface.
export const CURB_RETURN = 2.3;
export function onSidewalk(x, z) {
  if(onKey(x,z)){const lane=keyLane(x,z);return Math.hypot(x-lane.x,z-lane.z)>8.7;}
  if(onQuay(x,z))return Math.abs(x-quayRoad.spine)>3.5&&quayMouth(z)===undefined;
  if(onBridge(z))return false;
  z-=districtZ(z);
  const dx = Math.abs(x - nearest(x)) - ROAD, dz = Math.abs(z - nearest(z)) - ROAD;
  if (dx <= 0 || dz <= 0) return false;
  if (Math.abs(x) > EDGE || Math.abs(z) > EDGE) return true;
  const cx = Math.max(0, CURB_RETURN - dx), cz = Math.max(0, CURB_RETURN - dz);
  return cx * cx + cz * cz <= CURB_RETURN * CURB_RETURN;
}
export function streetAt(x,z){
  if(onKey(x,z))return keyLane(x,z).name;
  if(inHeights(x,z))return project(x,z)?.road.name??'Paloma Heights';
  if(onQuay(x,z))return 'East Basin Road';
  if(onBridge(z))return 'Meridian Bridge';
  const center=districtZ(z),local=z-center;
  return Math.abs(x-nearest(x))<Math.abs(local-nearest(local))
    ? (center?downtownAvenues:avenues)[nearest(x)/BLOCK+2]
    : (center?downtownStreets:streets)[nearest(local)/BLOCK+2];
}
// The two grids meet only at the bridge; the quay remains a solid boundary elsewhere.
export function drivingBounds(x,z,inset){
  const extent=EDGE+ROAD-inset;
  if(x<island.east+inset && Math.abs(z)<100){
    return [island.west+inset,Math.abs(z)<8.7-inset?extent:island.east-inset,island.north+inset,island.south-inset];
  }
  if(x>=island.east-inset && x< -extent && Math.abs(z)<16)
    return [island.west+inset,extent,-9+inset,9-inset];
  if(x>=-extent && x< -EDGE && Math.abs(z)<9-inset)
    return [island.west+inset,extent,-extent,extent];
  const center=districtZ(z);
  if(x>quayRoad.front && center && z>quayRoad.north-8 && z<quayRoad.south+8)
    return [-extent,quayRoad.water-inset,quayRoad.north+inset,quayRoad.south-inset];
  if(center && z>=quayRoad.north && z<=quayRoad.south)
    return [-extent,quayRoad.water-inset,center-extent,center+extent];
  if(onBridge(z))return [BRIDGE_X-ROAD+inset,BRIDGE_X+ROAD-inset,DOWNTOWN_Z-extent,extent];
  if(Math.abs(x-BRIDGE_X)<ROAD-inset)return [-extent,extent,DOWNTOWN_Z-extent,extent];
  return [-extent,extent,center-extent,center+extent];
}
export function lightState(x,z,axis,time){
  const t=((time + (x/BLOCK+z/BLOCK)*2.15 + 32)%16+16)%16;
  const phase=(t+(axis==='x'?8:0))%16;
  return phase<6.2?'green':phase<7.6?'amber':'red';
}
const point=(x,z)=>({x,z});
function gridRoute(start, goal){
  const vertical=p=>{
    const x=Math.abs(p.x-nearest(p.x)),z=Math.abs(p.z-nearest(p.z));
    if(Number.isFinite(p.yaw)&&x<ROAD&&z<ROAD)return Math.abs(Math.cos(p.yaw))>=Math.abs(Math.sin(p.yaw));
    return x<=z;
  };
  const project=p=>vertical(p)?point(nearest(p.x),p.z):point(p.x,nearest(p.z));
  const a=project(start),b=project(goal),candidates=[];
  if(vertical(start)===vertical(goal)&&(vertical(start)?a.x===b.x:a.z===b.z))candidates.push([a,b]);
  if(vertical(start)!==vertical(goal)) candidates.push([a,vertical(start)?point(a.x,b.z):point(b.x,a.z),b]);
  else for(const v of coordinates) candidates.push(vertical(start)?[a,point(a.x,v),point(b.x,v),b]:[a,point(v,a.z),point(v,b.z),b]);
  const length=path=>path.reduce((sum,p,i)=>i?sum+Math.hypot(p.x-path[i-1].x,p.z-path[i-1].z):0,0);
  const path=candidates.sort((u,v)=>length(u)-length(v))[0];
  return path.filter((p,i,list)=>i===0||Math.hypot(p.x-list[i-1].x,p.z-list[i-1].z)>.05);
}
export function streetRoute(start,goal){
  const a=onKey(start.x,start.z),b=onKey(goal.x,goal.z);
  if(a&&b)return keyRoute(start,goal);
  if(a)return [...keyRoute(start,keyGate),...streetRoute(keyGate,goal)];
  if(b)return [...streetRoute(start,keyGate),...keyRoute(keyGate,goal)];
  if(inHeights(start.x,start.z)||inHeights(goal.x,goal.z))return hillRoute(start,goal,streetRoute);
  if(onQuay(goal.x,goal.z)){
    if(!onQuay(start.x,start.z))return streetRoute(goal,start).reverse();
    const from=quayMouth(start.z),to=quayMouth(goal.z);
    if(from!==undefined&&from===to)return [point(start.x,from),point(goal.x,to)];
    return [point(quayRoad.spine,from??start.z),point(quayRoad.spine,to??goal.z)];
  }
  if(onQuay(start.x,start.z)){
    // A cab inside a transverse drive can head straight to Atlas Way.
    // On the longitudinal road, compare exits with the cost of reaching
    // the actual fare, so the route stays on asphalt behind the offices.
    const mouth=quayMouth(start.z),atGate=mouth!==undefined&&start.x<quayRoad.spine-2;
    const eligible=atGate?[mouth]:quayRoad.gates;
    let bestRoute,bestLength=Infinity;
    for(const gate of eligible){
      const intersection=point(EDGE,gate),prefix=atGate?[point(start.x,gate)]:
        [point(quayRoad.spine,start.z),point(quayRoad.spine,gate)];
      const path=[...prefix,...streetRoute(intersection,goal)];
      let prev=start,length=0;
      for(const next of path){length+=Math.hypot(next.x-prev.x,next.z-prev.z);prev=next;}
      if(length<bestLength){bestRoute=path;bestLength=length;}
    }
    return bestRoute.filter((p,i,a)=>!i||Math.hypot(p.x-a[i-1].x,p.z-a[i-1].z)>.05);
  }

  const startArea=districtZ(start.z),endArea=districtZ(goal.z);
  function grid(a,b,offset){
    return gridRoute({x:a.x,z:a.z-offset,yaw:a.yaw},{x:b.x,z:b.z-offset}).map(p=>point(p.x,p.z+offset));
  }
  if(startArea===endArea&&!onBridge(start.z)&&!onBridge(goal.z)){
    const standard=grid(start,goal,startArea);
    if(!startArea||!Number.isFinite(start.yaw)||!downtownFares.some(f=>[f.pickup,f.drop].some(p=>p.x===goal.x&&p.z===goal.z)))return standard;
    return curbRoute(start,goal,standard,startArea,coordinates)??standard;
  }
  const landing=center=>point(BRIDGE_X,center?DOWNTOWN_Z+EDGE:-EDGE);
  const route=onBridge(start.z)?[point(BRIDGE_X,start.z)]:grid(start,landing(startArea),startArea);
  if(onBridge(goal.z))route.push(point(BRIDGE_X,goal.z));
  else route.push(...grid(landing(endArea),goal,endArea));
  return route.filter((p,i,a)=>!i||Math.hypot(p.x-a[i-1].x,p.z-a[i-1].z)>.05);
}
export function routeFrom(start,goal,road=streetRoute(start,goal)){
  return [start,...road,goal].filter((p,i,list)=>i===0||Math.hypot(p.x-list[i-1].x,p.z-list[i-1].z)>.05);
}
