import {clamp,BLOCK,EDGE,nearest,roadZ,BRIDGE_X,districtZ,onBridge,streetRoute} from './streets.js';
import {segmentBlocked} from './traffic-space.js';
import {onQuay,quayRoad} from './quay-road.js';

export const ESCAPE_SECONDS=5, BUST_SECONDS=3;
export const speedLimitAt=(x,z)=>onBridge(z)?45:districtZ(z)?25:30;
export const mph=speed=>Math.round(Math.abs(speed)/.44704);
const posts=[
  [7.15,85,0],[-76,-7.15,-Math.PI/2],[64.85,-85,Math.PI],
  [7.15,-334,0],[-88,-424.85,Math.PI/2],[136.85,-515,Math.PI]
];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// Clip a finite sight line to a rectangle, in the block or vehicle's frame.
function crossesBox(x,z,dx,dz,w,d){
  let near=0,far=1;
  if(Math.abs(dx)<.0001){if(Math.abs(x)>w)return false;}
  else{
    const a=(-w-x)/dx,b=(w-x)/dx;
    near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
  }
  if(Math.abs(dz)<.0001){if(Math.abs(z)>d)return false;}
  else{
    const a=(-d-z)/dz,b=(d-z)/dz;
    near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
  }
  return near<=far;
}
export function seesCab(unit,cab,walls,tallVehicles=[],isWall){
  const dx=cab.x-unit.x,dz=cab.z-unit.z,range=Math.hypot(dx,dz);
  if(range>(unit.chasing?108:76))return false;
  if(!unit.chasing&&dx*Math.sin(unit.yaw)-dz*Math.cos(unit.yaw)<range*.18)return false;
  if(segmentBlocked(walls,unit,cab,w=>(!isWall||isWall(w))&&
    crossesBox(unit.x-w.x,unit.z-w.z,dx,dz,w.w/2,w.d/2)))return false;
  for(const vehicle of tallVehicles){
    const x=unit.x-vehicle.x,z=unit.z-vehicle.z;
    if(Math.abs(x)>range+7||Math.abs(z)>range+7)continue;
    const co=Math.cos(vehicle.yaw),si=Math.sin(vehicle.yaw);
    if(crossesBox(x*co+z*si,z*co-x*si,dx*co+dz*si,dz*co-dx*si,
      vehicle.line?1.18:1.0,vehicle.line?5.8:2.9))return false;
  }
  return true;
}
function roadPath(unit,target){
  if(onQuay(target.x,target.z)){
    if(onQuay(unit.x,unit.z))return [{x:quayRoad.spine,z:unit.z},{x:quayRoad.spine,z:target.z}];
    return streetRoute(target,unit).reverse();
  }
  return streetRoute(unit,target);
}
function aimAlongRoad(unit,target){
  const path=roadPath(unit,target),look=clamp(5+unit.speed*.42,5,14);
  // The first point is the projection onto the current street centreline.
  // Walk ahead along it so a turn leads into the next street's driving lane.
  let remaining=look;
  // Begin braking on the approach, while the look-ahead point still lies on
  // the straight. Otherwise a fast cruiser sails across the far sidewalk.
  unit.bendSpeed=32;
  if(path.length>2){
    const a=path[0],b=path[1],c=path[2];
    const dot=(b.x-a.x)*(c.x-b.x)+(b.z-a.z)*(c.z-b.z);
    if(dot<.8*distance(a,b)*distance(b,c)){
      unit.bendSpeed=Math.sqrt(7**2+2*8*Math.max(0,distance(unit,b)-6));
    }
  }
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],length=distance(a,b);
    if(length<.05)continue;
    if(length<remaining){remaining-=length;continue;}
    const dx=(b.x-a.x)/length,dz=(b.z-a.z)/length;
    return {x:a.x+dx*remaining-dz*2.45,z:a.z+dz*remaining+dx*2.45};
  }
  return target;
}
function steer(unit,destination,dt,traffic){
  unit.replan-=dt;
  if(unit.replan<=0){
    unit.aim=aimAlongRoad(unit,destination);unit.replan=.16;
  }
  const dx=unit.aim.x-unit.x,dz=unit.aim.z-unit.z,range=distance(unit,destination);
  const heading=Math.atan2(dx,-dz)-unit.yaw;
  const angle=Math.atan2(Math.sin(heading),Math.cos(heading));
  let desired=Math.min(unit.chasing?32:10,unit.bendSpeed,range*.85,4+30/(1+7*angle*angle));
  if(unit.chasing&&range<5)desired=0;
  const fx=Math.sin(unit.yaw),fz=-Math.cos(unit.yaw);
  for(const other of traffic){
    if(other===unit)continue;
    const x=other.x-unit.x,z=other.z-unit.z,front=x*fx+z*fz;
    const gap=front-(other.line?8:4.8);
    if(front>0&&gap<17&&Math.abs(x*fz-z*fx)<1.85)
      desired=Math.min(desired,Math.max(0,gap*1.5)+Math.max(0,(other.vx||0)*fx+(other.vz||0)*fz));
  }
  unit.braking=desired<unit.speed-.4;
  unit.speed+=clamp(desired-unit.speed,-12*dt,7*dt);
  const yawStep=Math.min(2.1,unit.speed*.33)*dt;
  unit.yaw+=clamp(angle,-yawStep,yawStep);
  unit.wheelSteer=clamp(angle,-.5,.5);
  const blend=1-Math.exp(-9*dt);
  unit.vx+=(Math.sin(unit.yaw)*unit.speed-unit.vx)*blend;
  unit.vz+=(-Math.cos(unit.yaw)*unit.speed-unit.vz)*blend;
  unit.x+=unit.vx*dt;unit.z+=unit.vz*dt;unit.travel+=unit.speed*dt;
}
// Once a unit reaches the reported position, continue to a neighboring junction.
// This uses only the report and the unit's approach, even if the taxi turns again.
function searchStreet(unit,report){
  const north=Math.cos(unit.yaw)>=0?-1:1,east=Math.sin(unit.yaw)>=0?1:-1;
  if(onQuay(report.x,report.z))return {x:quayRoad.spine,z:clamp(report.z+north*40,quayRoad.north+5,quayRoad.south-5)};
  if(onBridge(report.z))return {x:BRIDGE_X,z:report.z+north*36};
  const x=nearest(report.x),z=roadZ(report.z),center=districtZ(report.z);
  const vertical=Math.abs(report.x-x)<Math.abs(report.z-z);
  const along=vertical?report.z-center:report.x,sign=vertical?north:east;
  let next=(sign>0?Math.floor(along/BLOCK)+1:Math.ceil(along/BLOCK)-1)*BLOCK;
  if(Math.abs(next)>EDGE)next-=sign*2*BLOCK;
  return vertical?{x,z:center+next}:{x:next,z};
}
export function createPursuit(isWall){
  const units=posts.map(([x,z,yaw])=>({home:{x,z,yaw},police:true,style:5}));
  let active=false,unseen=0,held=0,lastSeen=null;
  function reset(){
    active=false;unseen=0;held=0;lastSeen=null;
    for(const u of units)Object.assign(u,u.home,{chasing:false,search:null,returning:false,speed:0,vx:0,vz:0,spin:0,travel:0,replan:0,wheelSteer:0,roll:0,pitch:0});
  }
  reset();
  function observe(dt,cab,walls,bridgeOpen,tallVehicles=[]){
    const speeding=Math.abs(cab.speed)>speedLimitAt(cab.x,cab.z)*.44704;
    let visible=false,pinned=false;
    for(const u of units){
      if(!bridgeOpen&&districtZ(u.z)!==districtZ(cab.z))continue;
      if((active||speeding)&&seesCab(u,cab,walls,tallVehicles,isWall)){
        if(!u.chasing)u.replan=0;
        u.chasing=true;u.returning=false;u.search=null;visible=true;
        const dx=cab.x-u.x,dz=cab.z-u.z,co=Math.cos(u.yaw),si=Math.sin(u.yaw);
        // A close, slow cruiser must physically cover a side or bumper.
        if(Math.abs(u.speed)<3.5&&Math.abs(dx*co+dz*si)<2.9&&Math.abs(dx*si-dz*co)<5.9)pinned=true;
      }
    }
    if(visible){
      if(unseen>0)for(const u of units){u.search=null;u.replan=0;}
      active=true;unseen=0;lastSeen={x:cab.x,z:cab.z};
    }
    else if(active)unseen+=dt;
    const stopped=Math.max(Math.abs(cab.speed),Math.hypot(cab.vx||0,cab.vz||0))<1.15;
    held=pinned&&stopped?held+dt:0;
    const busted=held>=BUST_SECONDS-1e-8;
    if(busted||unseen>=ESCAPE_SECONDS-1e-8){
      active=false;unseen=0;held=0;lastSeen=null;
      for(const u of units)if(u.chasing){u.chasing=false;u.returning=true;u.replan=0;u.search=null;}
      return busted?'busted':'escaped';
    }
  }
  function move(dt,traffic){
    for(const u of units){
      u.pitch*=Math.exp(-6*dt);u.roll*=Math.exp(-6*dt);u.spin*=Math.exp(-4*dt);
      if(!u.chasing&&!u.returning&&(distance(u,u.home)>1.2||Math.hypot(u.vx,u.vz)>1.5))u.returning=true;
      if(u.chasing||u.returning){
        if(u.returning&&distance(u,u.home)<1.2&&u.speed<2){
          u.returning=false;u.speed=u.vx=u.vz=0;u.yaw=u.home.yaw;u.wheelSteer=0;
        }else{
          if(u.chasing&&unseen>0&&distance(u,u.search??lastSeen)<9){
            u.search=searchStreet(u,u.search??lastSeen);u.replan=0;
          }
          steer(u,u.chasing?(u.search??lastSeen):u.home,dt,traffic);
        }
      }
    }
  }
  function saved(){
    if(!active)return null;
    return {lastSeen,unseen,held,units:units.map(u=>u.chasing?{x:u.x,z:u.z,yaw:u.yaw,speed:u.speed}:null)};
  }
  function restore(data){
    if(!Array.isArray(data?.units)||!Number.isFinite(data.lastSeen?.x)||!Number.isFinite(data.lastSeen?.z))return;
    data.units.forEach((pose,i)=>{
      if(!units[i]||!pose||![pose.x,pose.z,pose.yaw,pose.speed].every(Number.isFinite))return;
      Object.assign(units[i],{x:pose.x,z:pose.z,yaw:pose.yaw,speed:pose.speed,chasing:true,vx:Math.sin(pose.yaw)*pose.speed,vz:-Math.cos(pose.yaw)*pose.speed});
    });
    held=clamp(Number(data.held)||0,0,BUST_SECONDS);active=units.some(u=>u.chasing);lastSeen=data.lastSeen;unseen=clamp(Number(data.unseen)||0,0,ESCAPE_SECONDS);
  }
  return {units,observe,move,reset,saved,restore,get active(){return active;},get unseen(){return unseen;},get held(){return held;},get lastSeen(){return lastSeen;}};
}
