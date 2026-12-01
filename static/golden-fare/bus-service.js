// Vehicle centre at rest. A stop belongs to one directed street, including its
// district offset. Both the driver and street furniture use this survey.
import {ROAD,clamp} from './streets.js';
import {vehiclePolygon} from './vehicle-contacts.js';

export const doorAhead=4.99, berth=ROAD-1.26-.20, dwellSeconds=4.6;
const services=[
  {line:'17',destination:'Foundry Works',stops:[
    ['Foundry Works','z',144,1,34],['Cabrillo Way','x',144,-1,106],['Cypress Avenue','z',-72,-1,37]
  ]},
  {line:'41',destination:'Meridian South',stops:[
    ['Hollis Market','x',-504,1,36],['Meridian South','z',72,1,-469]
  ]},
  {line:'41',destination:'Atlas Arcade',stops:[
    ['Atlas Arcade','x',-504,1,108,1.04],['Commerce East','x',-432,-1,112,1.04]
  ]}
];
export const busStops=services.flatMap(service=>service.stops.map(([name,axis,road,dir,position,shelterDepth=1.82])=>{
  const fx=axis==='x'?dir:0,fz=axis==='z'?dir:0;
  const rx=-fz,rz=fx,x=fx?position:road,z=fz?position:road;
  return {line:service.line,service,name,axis,road,dir,position,shelterDepth,fx,fz,rx,rz,x,z,
    curbX:x+rx*ROAD+fx*doorAhead,curbZ:z+rz*ROAD+fz*doorAhead};
}));

// The service has surveyed terminals at both ends. General traffic volumes
// can change without removing a stop from a coach's posted route.
const downtownServiceLoops=[
  [[72,-504],[72,-288],[0,-288],[0,-504]],
  [[72,-504],[144,-504],[144,-432],[72,-432]]
].map(corners=>corners.map(([x,z])=>({x,z})));
export function setServiceLoop(bus){
  if(bus.line==='41'){bus.corners=downtownServiceLoops[bus.axis==='x'?0:1];bus.nextCorner=0;}
}

// Look up the posted destination from a directed leg of this coach's circuit.
export function busDestination(car){
  const stop=busStops.find(s=>s.line===car.line&&car.corners.some((from,i)=>{
    const to=car.corners[(i+1)%car.corners.length],across=s.axis==='x'?'z':'x';
    return from[across]===s.road&&to[across]===s.road&&
      (s.position-from[s.axis])*s.dir>0&&(to[s.axis]-s.position)*s.dir>0;
  }));
  return stop?.service.destination.toUpperCase()??'LOCAL SERVICE';
}

const halfLength=6.01,parallel=6.12,reach=20,shift=berth-2.45;
function lateralAt(distance){
  const t=clamp((reach-Math.abs(distance))/(reach-parallel),0,1);
  return t*t*(3-2*t);
}
function nearby(a){
  return busStops.find(s=>s.line===a.line&&s.road===a.road&&s.axis===a.axis&&s.dir===a.dir&&Math.abs(s.position-a.position)<reach+halfLength);
}
export function dockPath(a){
  const stop=nearby(a);
  if(!stop)return;
  return berthPose((stop.position-a.position)*a.dir,a.avoid||0);
}
function berthPose(remaining,avoid){
  // Fit a chord through the nose and tail targets. A tangent at the
  // midpoint swings a six-metre overhang across the sidewalk on entry.
  const nose=lateralAt(remaining-halfLength),tail=lateralAt(remaining+halfLength);
  const blend=(nose+tail)/2;
  return {offset:shift*blend+avoid*(1-blend),
    angle:Math.atan2((nose-tail)*shift,2*halfLength)};
}
// Compare the swept coach body with the parked cab's beveled outline. A
// separating axis clears the entire interval, including the small deviation
// of the cubic berth path from its chord. Refine only close passes.
function separated(a,b,cab,padding){
  for(const poly of [cab,a,b])for(let i=0;i<poly.length;i++){
    const p=poly[i],q=poly[(i+1)%poly.length],nx=p[1]-q[1],nz=q[0]-p[0];
    let lo=Infinity,hi=-Infinity,clo=Infinity,chi=-Infinity;
    for(let k=0;k<a.length;k++){
      const start=a[k][0]*nx+a[k][1]*nz,end=b[k][0]*nx+b[k][1]*nz;
      lo=Math.min(lo,start,end);hi=Math.max(hi,start,end);
      const c=cab[k][0]*nx+cab[k][1]*nz;clo=Math.min(clo,c);chi=Math.max(chi,c);
    }
    if(Math.max(clo-hi,lo-chi)>padding*Math.hypot(nx,nz))return true;
  }
  return false;
}
const coachProbe={line:'local',style:7,x:0,z:0,yaw:0};
export function speedPastCab(bus,cab,desired){
  if(Math.abs(cab.x-bus.x)>28||Math.abs(cab.z-bus.z)>28)return desired;
  const stop=nearby(bus);if(!stop)return desired;
  const vertical=bus.axis==='z',heading=vertical?(bus.dir<0?0:Math.PI):bus.dir*Math.PI/2;
  const target=vehiclePolygon(cab),horizon=Math.max(7,bus.speed*1.6+3);
  function bodyAt(distance){
    const position=bus.position+distance*bus.dir;
    const path=berthPose((stop.position-position)*bus.dir,bus.avoid||0);
    const side=(vertical?-bus.dir:bus.dir)*(2.45+path.offset);
    coachProbe.x=vertical?bus.road+side:position;
    coachProbe.z=vertical?position:bus.road+side;
    coachProbe.yaw=heading+path.angle;
    return vehiclePolygon(coachProbe);
  }
  function firstIntersection(start,end,from,to){
    const length=end-start;
    if(separated(from,to,target,.10*length*length+.001))return Infinity;
    if(length<.025)return start;
    const middle=(start+end)*.5,at=bodyAt(middle);
    const first=firstIntersection(start,middle,from,at);
    return Number.isFinite(first)?first:firstIntersection(middle,end,at,to);
  }
  let from=bodyAt(0);
  for(let start=0;start<horizon;start+=1.5){
    const end=Math.min(start+1.5,horizon),to=bodyAt(end);
    const hit=firstIntersection(start,end,from,to);
    if(Number.isFinite(hit))return Math.min(desired,Math.sqrt(9*Math.max(0,hit-.85)));
    from=to;
  }
  return desired;
}
export function serviceSpeed(a,time,speed){
  const stop=nearby(a);
  if(!stop){a.lastStop=null;return speed;}
  const until=(stop.position-a.position)*a.dir;
  if(a.lastStop===stop)return time<a.departure?0:speed;
  if(until<-.1)return speed;
  if(until<.06&&a.speed<.32){
    a.lastStop=stop;a.departure=time+dwellSeconds;
    return 0;
  }
  return Math.min(speed,Math.max(.16,Math.sqrt(4.6*Math.max(0,until-.035))));
}
// A collision can displace a stationary coach from its surveyed berth.
// Release the doors only while the physical sill still meets the landing.
export function boardingPhase(bus,time){
  const s=bus.lastStop;
  if(!s||time>=bus.departure||bus.speed>.09||bus.settle>0)return null;
  const dx=bus.x-s.x,dz=bus.z-s.z;
  if(Math.abs(dx*s.rx+dz*s.rz-berth)>.20||Math.abs(dx*s.fx+dz*s.fz)>.27||
    Math.sin(bus.yaw)*s.fx-Math.cos(bus.yaw)*s.fz<.9998)return null;
  return clamp(time-bus.departure+dwellSeconds,0,dwellSeconds);
}

// Positive is the door side of the coach. Use the same surveyed berth and
// outgoing street as the driver so a coach waiting at a red keeps signalling.
export function coachSignal(bus,time){
  const stop=nearby(bus);
  if(stop&&!bus.turn){
    const ahead=(stop.position-bus.position)*bus.dir;
    // Once the coach's nose and most of its body have rejoined the lane,
    // announce an adjoining corner while the rear axle finishes straightening.
    if(ahead>=-21){
      if(bus.lastStop===stop && time>=bus.departure-.75)return -1;
      return ahead>=-.15?1:-1;
    }
  }
  let nextAxis,nextDir;
  if(bus.turn){nextAxis=bus.turn.axis;nextDir=bus.turn.dir;}
  else{
    const corner=bus.corners[bus.nextCorner],distance=(corner[bus.axis]-bus.position)*bus.dir;
    if(distance<0||distance>22)return 0;
    nextAxis=bus.axis==='x'?'z':'x';
    const next=bus.corners[(bus.nextCorner+1)%bus.corners.length];
    nextDir=Math.sign(next[nextAxis]-corner[nextAxis]);
  }
  return (nextAxis==='x'?-1:1)*bus.dir*nextDir;
}

// Each relay starts its own pulse on the driver's request, including a
// direction change. Simulation owns the clock even when a coach is offscreen.
export function updateCoachSignal(bus,time){
  const direction=coachSignal(bus,time);
  if(direction!==bus.signalSide){bus.signalSide=direction;bus.signalSince=time;}
  const period=.68+(bus.routeSeed%5)*.012;
  bus.litSide=(time-bus.signalSince)%period<period*.5?direction:0;
}
