import {onKey,keyLane,onIsland} from './lantern-key.js';
import {inHeights,hillPose,project,width,stepJump,roadHeight,rampSlope} from './heights-road.js';
import {cabSpecs,citySedan,MPS_PER_MPH} from './cab-specs.js';
import {quayRoad,onQuay} from './quay-road.js';
import {streetSolids} from './traffic-space.js';
import {cabReach,postContact,occupiesRecoveryGap,wreckImpactSpeed} from './vehicle-contacts.js';
import {clamp,nearest,EDGE,ROAD,onSidewalk,roadZ,districtZ,drivingBounds,onBridge,BRIDGE_X} from './streets.js';
export const newCab=()=>({x:6.1,z:49,y:0,lift:0,flight:false,upSpeed:0,yaw:0,speed:0,nitroCycle:0,vx:0,vz:0,steer:0,roll:0,pitch:0,reverseWait:0,gripRecovery:.26,scrub:0,shock:0,spin:0,contacts:0,cooldown:0});
const smooth=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
const serviceBrakeAt = speed => 8.95 + Math.min(speed, 12) * .18;
export const MAX_CAB_SPEED = citySedan.topMph*MPS_PER_MPH;
export const NITRO_SECONDS=4, NITRO_RECHARGE=12, NITRO_MAX_SPEED=citySedan.nitroMph*MPS_PER_MPH;
// The cycle counts down through boost, then recharge. Zero is ready for a new press.
export function engageNitro(c,braking=false){
  if(c.nitroCycle>0||braking||c.speed<-.15)return false;
  c.nitroCycle=NITRO_SECONDS+NITRO_RECHARGE;
  return true;
}
const roadDragAt = speed => .44 + .018 * speed
  + .006 * Math.min(speed, 12) ** 2 + .00135 * Math.max(0, speed * speed - 144);
function enginePull(speed,spec,thrust,damage=0){
  const upperGear=clamp((speed-10)/9,0,1);
  const traction=(9.4+2.15*upperGear)/(1+speed*.055)+4.6*upperGear;
  const condition=1-.18*clamp((damage-25)/75,0,1);
  return (traction+(thrust?6.8:0))*spec.engineScale*condition;
}

// Full throttle, no boost, on level asphalt. Use the driving loop's fixed step.
export function accelerationTo60(model){
  const spec=cabSpecs(model),target=60*MPS_PER_MPH,dt=1/60;
  let speed=0,time=0;
  while(speed<target){
    const delta=(enginePull(speed,spec,false)-roadDragAt(speed))*dt;
    if(speed+delta>=target)return time+dt*(target-speed)/delta;
    speed+=delta;time+=dt;
  }
  return time;
}

// Project a straight service stop with the same fixed step and tire grip as
// drive(). Integrating the settling tire velocity adds its geometric tail.
export function serviceStopDistance(speed, forwardVelocity, model) {
  const step = 1 / 60, spec=cabSpecs(model);
  let rolling = Math.max(0, speed), distance = 0;
  while (rolling > .12) {
    rolling = Math.max(0, rolling - (serviceBrakeAt(rolling)*spec.brakeScale + roadDragAt(rolling)) * step);
    distance += rolling * step;
  }
  return distance + Math.max(0, forwardVelocity) * step / Math.expm1(spec.roadGrip * step);
}
export function recover(c,bodies=[],solids=[]){
  if(inHeights(c.x,c.z)){
    const p=project(c.x,c.z,c.y);if(!p)return false;
    Object.assign(c,newCab(),{x:p.x,y:p.y,z:p.z,yaw:p.yaw+(Math.cos(p.yaw-c.yaw)<0?Math.PI:0)});
    return true;
  }
  const current={x:c.x,z:c.z,yaw:c.yaw};
  const center=districtZ(c.z);
  const quay=onQuay(c.x,c.z);
  const studio=onKey(c.x,c.z);
  if(studio){
    const p=keyLane(c.x,c.z);
    c.yaw=p.vertical?(Math.cos(c.yaw)<0?Math.PI:0):(Math.sin(c.yaw)>0?Math.PI/2:-Math.PI/2);
    c.x=p.x+3.6*Math.cos(c.yaw);c.z=p.z+3.6*Math.sin(c.yaw);
  }else if(quay){
    const south=Math.cos(c.yaw)<0;
    c.x=quayRoad.spine+(south?-1.48:1.48);
    c.z=clamp(c.z,quayRoad.north+7,quayRoad.south-7);c.yaw=south?Math.PI:0;
  }else if(onBridge(c.z)){
    const south=Math.cos(c.yaw)<0;c.x=BRIDGE_X+(south?-2.45:2.45);c.yaw=south?Math.PI:0;
  }else if(Math.abs(c.x-nearest(c.x))<Math.abs(c.z-roadZ(c.z))){
    const south=Math.cos(c.yaw)<0;c.x=nearest(c.x)+(south?-5.8:5.8);c.z=clamp(c.z,center-EDGE+6,center+EDGE-6);c.yaw=south?Math.PI:0;
  }else{
    const east=Math.sin(c.yaw)>0;c.z=roadZ(c.z)+(east?5.8:-5.8);c.x=clamp(c.x,-EDGE+6,EDGE-6);c.yaw=east?Math.PI/2:-Math.PI/2;
  }
  const fx=Math.sin(c.yaw),fz=-Math.cos(c.yaw),x=c.x,z=c.z,span=onBridge(current.z);
  const onSameRoad=()=>studio?(onIsland(c.x,c.z)||onKey(c.x,c.z)&&Math.abs(c.z)<7):quay?c.z>quayRoad.north+5.45&&c.z<quayRoad.south-5.45:
    onBridge(c.z)===span&&districtZ(c.z)===center&&
    (span||Math.abs(c.x)<=EDGE+ROAD-2.5&&Math.abs(c.z-center)<=EDGE+ROAD-2.5);
  function clear(){
    // Check the same launch corridor against fixed posts and façades.
    const forward=2.68,back=.60,shift=(forward-back)/2,extra=(forward+back)/2;
    const hw=Math.abs(fx)>0.5?2.65+extra:1.13,hd=Math.abs(fz)>0.5?2.65+extra:1.13;
    const bx=c.x+fx*shift,bz=c.z+fz*shift;
    for(const b of streetSolids(solids,c.x,c.z,3)){
      if(Math.abs(b.x-bx)<hw+(b.postRadius??b.w/2)&&Math.abs(b.z-bz)<hd+(b.postRadius??b.d/2))return false;
    }
    for(const b of bodies)if(occupiesRecoveryGap(c,b,.85))return false;
    return true;
  }
  const candidates=[];
  for(const along of [0,-5,5,-10,10,-16,16,-23,23,-30,30]){
    for(const offset of quay?[0]:[0,span?4.65:-3.35]){
      const px=x+along*fx-offset*fz,pz=z+along*fz+offset*fx;
      candidates.push({x:px,z:pz,distance:(px-current.x)**2+(pz-current.z)**2});
    }
  }
  candidates.sort((a,b)=>a.distance-b.distance);
  const found=candidates.some(p=>{
    c.x=p.x;c.z=p.z;return onSameRoad()&&clear();
  });
  if(!found){Object.assign(c,current);return false;}
  c.nitroCycle=Math.min(c.nitroCycle??0,NITRO_RECHARGE);
  Object.assign(c,{speed:0,vx:0,vz:0,steer:0,reverseWait:0,gripRecovery:.26,scrub:0,shock:0,spin:0,cooldown:1.5});
  return true;
}
export function drive(c,input,dt,world,onContact,onDebris,damage=0){
  const spec=cabSpecs(c.model??c.sport),oldSpeed=c.speed,abs=Math.abs(oldSpeed);
  const turn=Number(input.right)-Number(input.left);
  const boosting=c.nitroCycle>NITRO_RECHARGE+1e-8;
  const thrust=boosting&&!input.brake&&!input.hand&&oldSpeed>=-.15;
  c.nitroCycle=Math.max(0,(c.nitroCycle??0)-dt);
  if(c.nitroCycle<1e-8)c.nitroCycle=0;
  const forward=thrust?1:input.gas,brake=input.brake,slide=input.hand&&abs>4;
  if(brake&&!forward&&!input.curbHold&&c.speed<.15)c.reverseWait+=dt;else c.reverseWait=0;
  const serviceBrake=serviceBrakeAt(abs)*spec.brakeScale;
  // With two pedals held, stop in the current gear. Overlapping inputs are
  // common on a keyboard and on the two touch pedal buttons.
  const stopInGear=brake&&(forward||input.curbHold);
  let force=0;
  if(stopInGear)force=-Math.sign(c.speed)*Math.min(serviceBrake*brake,abs/dt);
  else if(forward)force=forward*(c.speed<-.15?13:enginePull(abs,spec,thrust,damage));
  else if(brake)force=brake*(c.speed>.12?-serviceBrake:c.reverseWait>.32?-4.2:0);
  const resistance=roadDragAt(abs)+(input.hand?6.1:0);
  let slope=inHeights(c.x,c.z)?hillPose(c).pitch:0;
  if(c.lift&&!c.flight)slope=Math.atan(Math.tan(slope)+rampSlope(c.yaw));
  // Hill hold only takes over at walking speed. Braking while rolling
  // still has to work against gravity, including overlapping pedal inputs.
  if(abs>.3)force-=9.81*Math.sin(slope);
  c.speed+=force*dt;
  c.speed=Math.sign(c.speed)*Math.max(0,Math.abs(c.speed)-resistance*dt);
  // Bleed off excess speed when the bottle runs out, even at full throttle.
  const limit=boosting?spec.nitroMph*MPS_PER_MPH:Math.max(spec.topMph*MPS_PER_MPH,oldSpeed-4.5*dt);
  c.speed=clamp(c.speed,-6.8,limit);
  if(brake&&oldSpeed>0&&c.speed<0)c.speed=0;
  if(c.flight)c.speed=oldSpeed;
  c.steer=smooth(c.steer,turn*(.57/(1+.047*abs)),turn?5.1:7.2,dt);
  const demand=c.speed*Math.tan(c.steer)/2.72;
  const cornerLoad=clamp((Math.abs(demand)*abs-spec.cornerGrip)/25,0,1)*clamp((abs-13)/14,0,1);
  const scrub=slide?0:cornerLoad*(.40+.60*Number(forward||0));
  c.scrub=smooth(c.scrub??0,scrub,scrub>(c.scrub??0)?4.8:7,dt);
  const yawRate=c.flight?0:clamp(demand,-1.85,1.85)*(slide?1.27:1-.39*c.scrub);
  c.yaw+=(yawRate+(c.spin||0))*dt;c.spin=(c.spin||0)*Math.exp(-3.5*dt);
  const fx=Math.sin(c.yaw),fz=-Math.cos(c.yaw);
  // Ease the tire force in first. Once the slip is smaller, finish aligning
  // the velocity with the wheels over the rest of the same recovery window.
  const countersteering=turn*(c.vx*-fz+c.vz*fx)>0;
  // An explicit correction takes priority over passive settling. Preserve
  // the driver's established path when steering into the direction of travel.
  c.gripRecovery=slide?0:countersteering?.26:Math.min(.26,(c.gripRecovery??.26)+dt);
  const build=clamp(c.gripRecovery/.10,0,1);
  const settle=clamp((c.gripRecovery-.10)/.16,0,1);
  const rise=build*build*(3-2*build);
  const catchup=.625*Math.sin(Math.PI*settle)**2;
  const grip=2.45+(spec.roadGrip-2.45)*(rise+catchup);
  if(!c.flight){
    const horizontal=c.speed*Math.cos(slope);
    c.vx=smooth(c.vx,fx*horizontal,grip,dt);c.vz=smooth(c.vz,fz*horizontal,grip,dt);
  }
  let x=c.x+c.vx*dt,z=c.z+c.vz*dt;
  c.cooldown=Math.max(0,c.cooldown-dt);
  let wreckSpeed=0;
  function hit(nx,nz,overlap,solid,contactX,contactZ){
    x+=nx*overlap;z+=nz*overlap;
    const inward=-(c.vx*nx+c.vz*nz);
    if(inward<=0)return;
    wreckSpeed ||= wreckImpactSpeed(c.vx,c.vz,inward);
    if(solid&&inward>1.2)onDebris?.({kind:solid.kind==='building'?'building':'fixture',a:c,b:solid,
      strength:inward,x:contactX,z:contactZ,nx,nz});
    c.vx+=nx*inward*1.12;c.vz+=nz*inward*1.12;
    c.speed=c.vx*fx+c.vz*fz;
    if(inward>2.4&&c.cooldown<=0){c.cooldown=1.1;c.contacts++;c.shock=Math.min(inward/12,1);onContact(inward);}
  }
  // Two circular contact patches approximate the ends of a sedan and allow a glancing slide.
  for(const offset of [-1.35,1.35]){
    const px=x+fx*offset,pz=z+fz*offset;
    for(const b of streetSolids(world.solids,px,pz,2)){
      if(b.postRadius){
        if(offset<0){
          const contact=postContact(c,x,z,fx,fz,b);
          if(contact)hit(contact.nx,contact.nz,contact.depth,b,b.x,b.z);
        }
        continue;
      }
      if(Math.abs(px-b.x)>b.w/2+1||Math.abs(pz-b.z)>b.d/2+1)continue;
      const dx=px-clamp(px,b.x-b.w/2,b.x+b.w/2),dz=pz-clamp(pz,b.z-b.d/2,b.z+b.d/2);
      const len=Math.hypot(dx,dz);
      if(len>.0001&&len<.96)hit(dx/len,dz/len,.96-len,b,px-dx,pz-dz);
    }

  }
  let [west,east,north,south]=drivingBounds(x,z,.9);
  // At the two park edges, stop the bumper at the rail even on an oblique approach.
  const rail=EDGE+ROAD+.3;
  if(z>rail-3)south=Math.min(south,rail-.09-cabReach(spec.id,fz));
  if(x>rail-3&&districtZ(z)===0){
    const radius=z>24&&z<48?.21:.09; // wider dealership bollards
    east=Math.min(east,rail-radius-cabReach(spec.id,fx));
  }
  if(world.heightsOpen&&x>137&&x<151){
    if(z<-275)south=Math.max(south,-274);
    if(z>-157)north=Math.min(north,-158);
  }
  if(world.heightsOpen&&inHeights(x,z)){
    const tram=world.trolley;
    if(tram&&Math.abs((c.y??0)-tram.y)<3){
      const nx=Math.cos(tram.yaw),nz=Math.sin(tram.yaw),u=x-tram.x,v=z-tram.z;
      const side=u*nx+v*nz,along=u*nz-v*nx;
      const margin=2.37+1.35*Math.abs(Math.sin(c.yaw-tram.yaw));
      if(Math.abs(along)<6.65&&Math.abs(side)<margin){
        const sign=side<0?-1:1;hit(sign*nx,sign*nz,Math.min(.24,margin-Math.abs(side)));
      }
    }
    for(const off of [-1.35,1.35]){
      const px=x+fx*off,pz=z+fz*off,p=project(px,pz,c.y);
      if(p&&p.dist>width-1)hit((p.x-px)/p.dist,(p.z-pz)/p.dist,p.dist-width+1);
    }
    const oldHeight=c.y;
    c.y=roadHeight(x,z,oldHeight);
    if(world.cup)stepJump(c,project(x,z,c.y),dt,oldHeight,x,z);
  }else{
    c.y=0;
    if(x<west)hit(1,0,west-x);else if(x>east)hit(-1,0,x-east);
    if(z<north)hit(0,1,north-z);else if(z>south)hit(0,-1,z-south);
  }
  c.x=x;c.z=z;
  if(!inHeights(x,z)&&onSidewalk(x,z))c.speed*=Math.exp(-.9*dt);
  c.roll=smooth(c.roll,clamp(yawRate*c.speed*.008,-.085,.085),7,dt);
  c.pitch=smooth(c.pitch,clamp((c.speed-oldSpeed)/dt*.004,-.055,.029),6,dt);
  c.shock*=Math.exp(-8*dt);
  return wreckSpeed;
}
