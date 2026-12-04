import {inHeights} from './heights-road.js';
import {clamp,BLOCK,EDGE,nearest,roadZ,BRIDGE_X,districtZ,onBridge,streetRoute} from './streets.js';
import {seesCab} from './police-sight.js';
export {seesCab};
import {onQuay,quayRoad} from './quay-road.js';

export const ESCAPE_SECONDS=5;
const bumpGrace=1.5;
export const speedLimitAt=(x,z)=>inHeights(x,z)?30:onBridge(z)?45:districtZ(z)?25:30;
export const mph=speed=>Math.round(Math.abs(speed)/.44704);
const posts=[
  [7.15,85,0],[-76,-7.15,-Math.PI/2],[64.85,-85,Math.PI],
  [7.15,-334,0],[-88,-424.85,Math.PI/2],[136.85,-515,Math.PI]
];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

function roadPath(unit,target){
  if(onQuay(target.x,target.z)){
    if(onQuay(unit.x,unit.z))return [{x:quayRoad.spine,z:unit.z},{x:quayRoad.spine,z:target.z}];
    return streetRoute(target,unit).reverse();
  }
  return streetRoute(unit,target);
}
function aimAlongRoad(unit,target){
  if(unit.chasing&&distance(unit,target)<10){
    unit.bendSpeed=32;
    return target;
  }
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
function steer(unit,destination,dt,traffic,velocity){
  unit.replan-=dt;
  if(unit.replan<=0){
    unit.aim=aimAlongRoad(unit,destination);unit.replan=.16;
  }
  const dx=unit.aim.x-unit.x,dz=unit.aim.z-unit.z,range=distance(unit,destination);
  const heading=Math.atan2(dx,-dz)-unit.yaw;
  const angle=Math.atan2(Math.sin(heading),Math.cos(heading));
  const fx=Math.sin(unit.yaw),fz=-Math.cos(unit.yaw);
  // Close the gap to a moving taxi without overshooting a stationary target.
  const lead=velocity?Math.max(0,velocity.vx*fx+velocity.vz*fz):0;
  let desired=Math.min(unit.chasing?32:10,unit.bendSpeed,lead+range*.85,4+30/(1+7*angle*angle));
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
  let active=false,unseen=0,lastSeen=null;
  function reset(){
    active=false;unseen=0;lastSeen=null;
    for(const u of units)Object.assign(u,u.home,{chasing:false,grace:0,search:null,returning:false,speed:0,vx:0,vz:0,spin:0,travel:0,replan:0,wheelSteer:0,roll:0,pitch:0});
  }
  reset();
  function observe(dt,cab,walls,bridgeOpen,tallVehicles=[],struck=null){
    const speeding=Math.abs(cab.speed)>speedLimitAt(cab.x,cab.z)*.44704;
    let visible=false;
    for(const u of units){
      if(!bridgeOpen&&districtZ(u.z)!==districtZ(cab.z))continue;
      // Give the driver room to pull away from the bump that started the chase.
      if(u.grace)u.grace=distance(u,cab)>6?0:Math.max(0,u.grace-dt);
      if(u===struck&&!u.chasing)u.grace=bumpGrace;
      if(u===struck||(active||struck||speeding)&&seesCab(u,cab,walls,tallVehicles,isWall)){
        if(!u.chasing)u.replan=0;
        u.chasing=true;u.returning=false;u.search=null;visible=true;
      }
    }
    if(visible){
      if(unseen>0)for(const u of units){u.search=null;u.replan=0;}
      active=true;unseen=0;lastSeen={x:cab.x,z:cab.z};
    }
    else if(active)unseen+=dt;
    if(unseen>=ESCAPE_SECONDS-1e-8){end();return 'escaped';}
  }
  function end(){
    active=false;unseen=0;lastSeen=null;
    for(const u of units)if(u.chasing){u.chasing=false;u.grace=0;u.returning=true;u.replan=0;u.search=null;}
  }
  function move(dt,traffic,cab=null){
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
          steer(u,u.chasing?(u.search??lastSeen):u.home,dt,traffic,u.chasing&&!unseen?cab:null);
        }
      }
    }
  }
  function saved(){
    if(!active)return null;
    return {lastSeen,unseen,units:units.map(u=>u.chasing?{x:u.x,z:u.z,yaw:u.yaw,speed:u.speed,grace:u.grace}:null)};
  }
  function restore(data){
    if(!Array.isArray(data?.units)||!Number.isFinite(data.lastSeen?.x)||!Number.isFinite(data.lastSeen?.z))return;
    data.units.forEach((pose,i)=>{
      if(!units[i]||!pose||![pose.x,pose.z,pose.yaw,pose.speed].every(Number.isFinite))return;
      Object.assign(units[i],{x:pose.x,z:pose.z,yaw:pose.yaw,speed:pose.speed,grace:clamp(Number(pose.grace)||0,0,bumpGrace),chasing:true,vx:Math.sin(pose.yaw)*pose.speed,vz:-Math.cos(pose.yaw)*pose.speed});
    });
    active=units.some(u=>u.chasing);lastSeen=data.lastSeen;unseen=clamp(Number(data.unseen)||0,0,ESCAPE_SECONDS);
  }
  return {units,observe,move,end,reset,saved,restore,get active(){return active;},get unseen(){return unseen;},get lastSeen(){return lastSeen;}};
}
