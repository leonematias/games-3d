import {inHeights} from './heights-road.js';
import {districtZ,ROAD} from './streets.js';
import {crossesBox,segmentBlocked} from './traffic-space.js';

export const description='Wide yellow hat with a white daisy, raspberry-and-cream striped jacket, dark jeans and turquoise shoes.';
export const prize=45;

// Choose a surveyed, curbside walk. Measure to its nearest possible point,
// allowing room for the walker to step aside. Never send a cab past a locked gate.
export function chooseWalk(paths,cab,bridgeOpen,previous,random=Math.random){
  const district=bridgeOpen?districtZ(cab.z):0;
  const full=[],short=[];
  for(const p of paths){
    if(!!p.heights!==inHeights(cab.x,cab.z)||p.curve||p.curb==null||p.span<14||!p.heights&&districtZ(p.z)!==district)continue;
    const across=p.axis==='x'?'z':'x';
    if(Math.abs(p[across]-p.curb)>2.3)continue;
    const along=p[p.axis]-cab[p.axis];
    const cross=Math.max(0,Math.abs(p[across]-cab[across])-p.sideRoom);
    const clearance=Math.sqrt(Math.max(0,175**2-cross**2));
    if(!clearance||Math.abs(along)-p.span/2>=clearance)full.push(p);
    else{
      // Near the district centre, only the far end of a block may qualify.
      const span=Math.abs(along)+p.span/2-clearance;
      if(span>=9)short.push({...p,source:p,span,[p.axis]:p[p.axis]+Math.sign(along)*(p.span-span)/2});
    }
  }
  const candidates=full.length?full:short;
  const fresh=candidates.filter(p=>!previous||Math.hypot(p.x-previous.x,p.z-previous.z)>55);
  const pool=fresh.length?fresh:candidates;
  return pool[Math.floor(random()*pool.length)];
}
export function greeting(cab,walker,solids){
  if(Math.hypot(cab.vx,cab.vz)>1.2||Math.abs(cab.speed)>1.2)return 'Stop beside the walker first.';
  if(Math.abs((walker.y??0)-(cab.y??0))>3||Math.hypot(cab.x-walker.x,cab.z-walker.z)>ROAD+1.8 ||
     segmentBlocked(solids,cab,walker,b=>b.kind==='building'&&
       crossesBox(cab.x-b.x,cab.z-b.z,walker.x-cab.x,walker.z-cab.z,b.w/2,b.d/2)))
    return 'Keep looking for Pippa.';
  return null;
}
