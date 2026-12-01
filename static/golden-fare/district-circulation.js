import {BLOCK,coordinates} from './streets.js';

// Assign permanent circulators proportionally to under-served directed street segments.
export function planDistrictLoops(cars){
  const demand=new Map();
  function linkIndex(x,z,to){
    const direction=to.x>x?0:to.x<x?1:to.z>z?2:3;
    return x/BLOCK+2+5*(z/BLOCK+2)+25*direction;
  }
  for(const car of cars){
    if(!car.center)continue;
    const vertical=car.axis==='z',line=car.road-(vertical?0:car.center);
    const place=car.position-(vertical?car.center:0),direction=car.dir;
    const corner=(a,b)=>vertical?{x:b,z:a}:{x:a,z:b};
    let ahead=coordinates.filter(v=>(v-place)*direction>12);
    if(!ahead.length)ahead=[coordinates[direction>0?4:0]];
    let best,cost=Infinity;
    for(const a of ahead)for(const b of coordinates)for(const parallel of coordinates){
      if((a-b)*direction<BLOCK||Math.abs(parallel-line)<BLOCK)continue;
      const right=(parallel-line)*(vertical?-direction:direction)>0;
      const nodes=[corner(a,line),corner(a,parallel),corner(b,parallel),corner(b,line)],links=[];
      for(let k=0;k<4;k++){
        const from=nodes[k],to=nodes[(k+1)%4],dx=Math.sign(to.x-from.x)*BLOCK,dz=Math.sign(to.z-from.z)*BLOCK;
        for(let x=from.x,z=from.z;x!==to.x||z!==to.z;x+=dx,z+=dz)links.push(linkIndex(x,z,to));
      }
      const length=links.length,weight=(car.line?1.8:1)/length;
      let loss=0,largest=0;
      for(const link of links){const demandHere=demand.get(link)||0;loss+=demandHere;largest=Math.max(largest,demandHere);}
      const jitter=((car.routeSeed*19+(a/BLOCK+4)*127+(b/BLOCK+4)*47+(parallel/BLOCK+4)*71)%101)/101;
      const score=loss/length + .28*largest + (right?0:.16) - .5/length + .08*jitter;
      if(score<cost){cost=score;best={nodes,links,weight};}
    }
    if(!best)continue;
    car.corners=best.nodes.map(v=>({x:v.x,z:v.z+car.center}));
    for(const key of best.links)demand.set(key,(demand.get(key)||0)+best.weight);
  }
}
