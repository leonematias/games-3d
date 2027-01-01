import * as THREE from 'three';
import {SITES,TUNE} from './data.js';
const clamp = THREE.MathUtils.clamp;
const v = () => new THREE.Vector3();
export function newShip(){
  const coupling=SITES.find(site=>site.id==='relay-power');
  const position=new THREE.Vector3(...coupling.p);
  // The resting ship faces -Z, with the service port straight ahead.
  position.z+=coupling.radius+TUNE.toolRange*.75;
  return {position,previous:position.clone(),velocity:v(),quaternion:new THREE.Quaternion(),angular:v(),fuel:100,hull:100,heat:0,cargo:{ice:0,metal:0,components:0},storage:{ice:0,metal:0,components:0},upgrades:{},assist:true,drive:'local',charge:0,target:'ice',lastStation:'luna-station',docked:false,discovered:['luna-station','moon','earth','wreck','ice','rocks','beacon']};
}
export function capacity(s){return 18+(s.upgrades.cargo?12:0);}
export function fuelCapacity(s){return 100+(s.upgrades.tanks?50:0);}
export function cargoUsed(s){return Object.values(s.cargo).reduce((a,b)=>a+b,0);}
export function brakingDistance(speed,accel){return speed*speed/(2*Math.max(.01,accel));}
export function stepFlight(s,input,dt,target,obstacles){
  s.previous.copy(s.position);
  if(s.docked)return;
  if(input.brake&&(s.drive==='cruise'||s.drive==='charging')){s.drive='deceleration';input.notice('Braking · cruise disengaged');}
  const up=s.upgrades.thrusters?1.3:1;
  const forward=new THREE.Vector3(0,0,-1).applyQuaternion(s.quaternion);
  const right=new THREE.Vector3(1,0,0).applyQuaternion(s.quaternion);
  const vertical=new THREE.Vector3(0,1,0).applyQuaternion(s.quaternion);
  const clearance=obstacles.reduce((m,o)=>Math.min(m,s.position.distanceTo(o.p)-o.radius),Infinity);
  if(s.drive==='charging'){
    if(s.fuel<=0||clearance<TUNE.safeClearance){s.drive='local';s.charge=0;input.notice('Drive charge interrupted: fuel or clearance');}
    else if((s.charge+=dt)>=TUNE.chargeSeconds){s.drive='cruise';input.notice('Cruise drive engaged');}
  }
  if(s.drive==='deceleration'&&s.velocity.length()<TUNE.localMax*.7){s.drive='local';input.notice('Local flight restored');}
  const cruise=s.drive==='cruise', decel=s.drive==='deceleration';
  const agility=cruise?TUNE.cruiseTurnFactor:1;
  const desired=new THREE.Vector3((input.pitch||0)*TUNE.angularMax*agility,
    -(input.yaw||0)*TUNE.angularMax*agility,
    (input.roll||0)*TUNE.angularMax*agility);
  s.angular.addScaledVector(desired.clone().sub(s.angular),Math.min(1,dt*TUNE.angularDamping));
  const dq=new THREE.Quaternion().setFromEuler(new THREE.Euler(s.angular.x*dt,s.angular.y*dt,s.angular.z*dt,'YXZ'));
  s.quaternion.multiply(dq).normalize();
  let force=v();
  if(s.fuel>0){
    const thrust=input.brake?0:(input.forward||0),strafe=(input.strafe||0),lift=(input.lift||0);
    const boost=input.boost&&s.drive==='local'?TUNE.boostMultiplier:1;
    const drivePower=cruise?TUNE.cruiseAccel:TUNE.localAccel;
    force.addScaledVector(forward,thrust*(thrust<0?TUNE.reverseAccel:drivePower)*boost);
    force.addScaledVector(right,strafe*TUNE.strafeAccel*up);
    force.addScaledVector(vertical,lift*TUNE.strafeAccel*up);
    const effort=Math.abs(thrust)+(Math.abs(strafe)+Math.abs(lift))*.5;
    s.fuel=Math.max(0,s.fuel-dt*effort*(cruise?.28*(s.upgrades.drive?.75:1):.045)*boost);
    s.heat=clamp(s.heat+dt*effort*(cruise?11.5:boost>1?10:0),0,100);
  }
  if(input.brake||decel){
    const relative=s.velocity.clone().sub(target?.velocity||v());
    const amount=Math.min(relative.length(),TUNE.brakeAccel*up*(decel?2.3:1)*dt);
    if(relative.length()>0)force.addScaledVector(relative.normalize(),-amount/dt);
    if(decel&&s.fuel>0)s.fuel=Math.max(0,s.fuel-dt*.11);
  }else if(s.assist&&!cruise){
    const f=forward.clone().multiplyScalar(s.velocity.dot(forward));
    const lateral=s.velocity.clone().sub(f);
    force.addScaledVector(lateral,-Math.min(TUNE.assistDamping,1/dt));
  }
  if(s.heat>88&&cruise){s.drive='deceleration';input.notice('Heat limit: emergency deceleration');}
  if(s.heat>96)s.hull=Math.max(0,s.hull-dt*3);
  s.heat=Math.max(0,s.heat-dt*TUNE.heatCool*(s.upgrades.cooling?1.35:1));
  s.velocity.addScaledVector(force,dt);
  const max=cruise?TUNE.cruiseMax:decel?TUNE.cruiseMax:TUNE.localMax*(input.boost?1.45:1);
  if(s.velocity.length()>max)s.velocity.setLength(max);
  const next=s.position.clone().addScaledVector(s.velocity,dt);
  for(const o of obstacles){
    const near=next.clone().sub(o.p);
    const from=s.position.clone().sub(o.p);
    const segment=next.clone().sub(s.position);
    const t=clamp(-from.dot(segment)/Math.max(segment.lengthSq(),1e-9),0,1);
    const closest=from.addScaledVector(segment,t);
    const safe=o.radius+5;
    if(closest.length()<safe || near.length()<safe){
      const normal=(near.lengthSq()>1e-9?near:closest).normalize();
      next.copy(o.p).addScaledVector(normal,safe);
      const impact=Math.max(0,-s.velocity.dot(normal));
      s.velocity.addScaledVector(normal,impact*1.25);
      s.hull=Math.max(0,s.hull-Math.max(0,impact-9)*.12);
      if(cruise||s.drive==='charging')s.drive='deceleration';
      input.notice(`Safety boundary: ${o.name}`);
    }
  }
  s.position.copy(next);
}
