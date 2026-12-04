import {inHeights} from './heights-road.js';
import {streetAt,streetRoute,SERVICE_RADIUS,nearest,EDGE,BLOCK,streets,avenues,districtZ,downtownStreets,downtownAvenues,onBridge} from './streets.js';
import {serviceStopDistance} from './driving.js';

function serviceApproach(cab, goal, path) {
  if (cab.speed <= 2) return null;
  const fx = Math.sin(cab.yaw), fz = -Math.cos(cab.yaw);
  const dx = goal.x - cab.x, dz = goal.z - cab.z;
  const along = dx * fx + dz * fz;
  const across = dx * -fz + dz * fx;
  const lateral = Math.abs(across);
  const velocity = cab.vx * fx + cab.vz * fz;
  if (velocity <= 1 || along <= 0 || along > 60) return null;

  // On the final straight, allow time to steer inside the bay before
  // asking for a stop. A tangent path leaves almost no stopping margin.
  const onApproach = path.length === 2 && along < 36 && lateral <= 8;
  if (lateral >= SERVICE_RADIUS) {
    return onApproach ? alignWithCurb(across) : null;
  }
  const halfChord = Math.sqrt(SERVICE_RADIUS * SERVICE_RADIUS - across * across);
  const entry = along - Math.max(0, halfChord - 1.2);
  if (serviceStopDistance(cab.speed, velocity, cab.model??cab.sport) >= entry) return ['↓', 'Brake for the curb'];
  return onApproach && lateral > SERVICE_RADIUS - .4 ? alignWithCurb(across) : null;
}

function alignWithCurb(across) {
  return across > 0 ? ['↗', 'Ease right to curb'] : ['↖', 'Ease left to curb'];
}

function crossingName(cab,origin,next) {
  // Follow the street segment even while the driver countersteers or changes lanes.
  const vertical=origin.x===next.x;
  if(onBridge(cab.z))return null;
  const center=districtZ(cab.z);
  const position=vertical?cab.z-center:cab.x, line=nearest(position);
  const ahead=(line-position)*Math.sign(vertical?next.z-origin.z:next.x-origin.x);
  if(ahead< -2||ahead>29)return null;
  const name=(vertical?(center?downtownStreets:streets):(center?downtownAvenues:avenues))[Math.round((line+EDGE)/BLOCK)];
  return name?.replace(' Avenue',' Ave').replace(' Street',' St').replace(' Drive',' Dr').replace(' Road',' Rd');
}
export function guidance(cab,goal,path=streetRoute(cab,goal)){
  const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  const heading=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const dir=d=>Math.abs(d)>2.45?['↶','Turn around']:d>0?['↱','Turn right']:['↰','Turn left'];
  const near=distance(cab,goal);
  if(goal.rolling&&near<100)return [Math.abs(delta(heading(cab,goal),cab.yaw))>2.4&&near>9?'↶':'↑','Pass bridge mast · '+Math.round(near)+' m'];
  if(near<SERVICE_RADIUS)return ['P','Stop at the curb'];
  const approach=serviceApproach(cab,goal,path);
  if(approach&&path.length<=2){
    const course=path.length===2?heading(path[0],path[1]):cab.yaw;
    if(approach[1]==='Brake for the curb'||Math.abs(delta(course,cab.yaw))<.30)return approach;
  }
  if(inHeights(cab.x,cab.z)&&path.length){
    const next=path.find(p=>distance(cab,p)>17)??goal,angle=delta(heading(cab,next),cab.yaw);
    return Math.abs(angle)>.58?dir(angle):['↑',streetAt(next.x,next.z)];
  }
  if(onBridge(cab.z)&&near>45){
    const intended=goal.z<cab.z?0:Math.PI;
    return Math.abs(delta(intended,cab.yaw))>Math.PI*.58?['↶','Turn around']:['↑','Cross Meridian Bridge'];
  }
  if(path.length<2)return ['↑','Curb ahead · '+Math.round(near)+' m'];
  const origin=path[0],next=path[1],course=heading(origin,next),d=distance(origin,next);
  const ahead=delta(course,cab.yaw);
  if(Math.abs(ahead)>.83&&d>4)return dir(ahead);
  if(path.length>2){
    const bend=delta(heading(next,path[2]),course);
    if(Math.abs(bend)>.65){
      const [arrow,text]=dir(bend);
      const onSameRoad=streetAt(cab.x,cab.z)===streetAt(goal.x,goal.z);
      const final=path.at(-1),previous=path.at(-2);
      const finalHeading=heading(previous,final);
      const oppositeCurb=near<58 && onSameRoad && Math.abs(delta(finalHeading,cab.yaw))>2.55 && (goal.x-cab.x)*Math.cos(cab.yaw)+(goal.z-cab.z)*Math.sin(cab.yaw)<-5;
      return [arrow,oppositeCurb?'Bay opposite · '+(text==='Turn right'?'right':text==='Turn left'?'left':'turn back')+' in '+Math.round(d)+' m':text+' · '+Math.round(d)+' m'];
    }
  }
  const cross=near>(path.length===2?45:32)&&crossingName(cab,origin,next);
  return cross ? ['↑','Cross '+cross] : ['↑','Curb ahead · '+Math.round(near)+' m'];
}
