import {BRIDGE_X,DOWNTOWN_Z,EDGE} from './streets.js';

// Two original circuits share Meridian Bridge. At each end drivers use a
// different block to turn back, with ordinary junction signals and turn arcs.
const east=BRIDGE_X+72,west=BRIDGE_X-72;
const routes=[
  [[BRIDGE_X,0],[BRIDGE_X,-360],[west,-360],[west,-432],[BRIDGE_X,-432],[BRIDGE_X,-72],[east,-72],[east,0]],
  [[BRIDGE_X,-72],[BRIDGE_X,-432],[east,-432],[east,-360],[BRIDGE_X,-360],[BRIDGE_X,0],[west,0],[west,-72]],
].map(nodes=>nodes.map(([x,z])=>({x,z})));

// Assign an already moving car to a compatible directed leg. Its current
// position, speed and orientation are preserved when the bridge opens.
export function connectBridge(cars){
  const selected=[];
  for(const center of [0,DOWNTOWN_Z])for(const route of routes){
    let chosen,score=Infinity;
    for(const car of cars){
      if(car.center!==center||car.turn||car.permit||car.line||car.intercity)continue;
      if(selected.some(other=>Math.hypot(car.x-other.x,car.z-other.z)<45))continue;
      const axis=car.axis,across=axis==='x'?'z':'x';
      for(let i=0;i<route.length;i++){
        const from=route[(i+route.length-1)%route.length],to=route[i];
        if(from[across]!==car.road||to[across]!==car.road||
           (car.position-from[axis])*car.dir<0||(to[axis]-car.position)*car.dir<19)continue;
        const towardsBridge=axis==='z'&&car.road===BRIDGE_X&&car.dir===(center?1:-1);
        const approach=center?DOWNTOWN_Z+EDGE:-EDGE;
        const cost=Math.abs(car.z-approach)+(towardsBridge?0:320);
        if(cost<score){score=cost;chosen={car,i};}
      }
    }
    if(chosen){
      const {car,i}=chosen;car.corners=route;car.nextCorner=i;car.intercity=true;selected.push(car);
    }
  }
  return selected;
}
