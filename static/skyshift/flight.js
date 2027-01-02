import {levels} from './lanes.js';
import * as T from 'three';
import {brakingDistance} from '../solar-system/flight.js';
import {berth,docks,fleet} from './world.js';
const clamp=T.MathUtils.clamp;
const approach=(a,b,d)=>a+clamp(b-a,-d,d);
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const horizontal=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const floor=16,ceiling=535;
// Outward normals also orient the four visible perimeter fields.
export const perimeter=[
  {x:1,z:0,offset:365},{x:-1,z:0,offset:365},
  {x:0,z:1,offset:165},{x:0,z:-1,offset:1065}
];
export const gap=(wall,p)=>wall.offset-wall.x*p.x-wall.z*p.z;
// Reserve a tick of travel and bleed off speed over the stopping distance.
function safeSpeed(clearance,decel,dt){
  return Math.sqrt(Math.max(0,2*decel*clearance)+(decel*dt)**2)-decel*dt;
}
function protect(s,dt){
  const p=s.pos,dir=Math.sign(s.speed),dx=dir*Math.sin(s.yaw),dz=-dir*Math.cos(s.yaw);
  let range=Infinity;
  for(const wall of perimeter){
    const outward=dx*wall.x+dz*wall.z;
    if(outward>0)range=Math.min(range,gap(wall,p)/outward);
  }
  s.boundary=range<brakingDistance(s.speed,48)+10;
  s.speed=dir*Math.min(Math.abs(s.speed),safeSpeed(range,48,dt));
  s.vy=clamp(s.vy,-safeSpeed(p.y-floor,34,dt),safeSpeed(ceiling-p.y,34,dt));
}
export function launch(index,port){
  const pos=berth(port,index);
  // Lift clear of the pad before accepting a dive command.
  return {pos,lift:0,yaw:docks[port].sign<0?Math.PI:0,index,speed:0,vy:0,bank:0,pitch:0,cool:0,clear:false,thrust:0};
}
export function arrival(ship,port){
  const point=berth(port,ship.index);point.y+=2;
  const range=horizontal(ship.pos,point),dy=point.y-ship.pos.y;
  const dock=docks[port],out=(dock.z-ship.pos.z)*dock.sign;
  // Only capture from the open side, between the sill and the lintel.
  const linedUp=out>=18||Math.abs(ship.pos.x-point.x)<2.6;
  const near=linedUp&&range<39&&out>2&&Math.abs(ship.pos.x-dock.x)<15&&dy<2.28&&dy>-7;
  const ready=near&&Math.hypot(ship.speed,ship.vy)<18;
  return {range,dy,point,near,ready,brake:range<brakingDistance(Math.max(0,ship.speed),48)+48&&ship.speed>16};
}
export function fly(s,target,keys,dt,solids,traffic,note){
  const spec=fleet[s.index],a=arrival(s,target),p=s.pos;
  if(s.lift<1){
    s.lift=Math.min(1,s.lift+dt/.56);
    const pad=berth(1-target,s.index),t=T.MathUtils.smoothstep(s.lift,0,1);
    p.y=pad.y+2*t;
    if(!s.junction)p.z=pad.z-docks[1-target].sign*14*t;
    return;
  }
  const angle=Math.atan2(a.point.x-p.x,p.z-a.point.z);
  const guide=keys.has('KeyG'),brake=keys.has('Space');
  let turn=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
  let climb=Number(keys.has('KeyE'))-Number(keys.has('KeyQ'));
  let wanted=keys.has('KeyW')?spec.max:keys.has('KeyS')?-16:0;
  if(keys.has('ShiftLeft')&&wanted>0)wanted=spec.max+29;
  if(guide){
    const delta=wrap(angle-s.yaw);
    turn=clamp(delta*2.7,-1,1);
    wanted=a.range<14?0:Math.max(0,Math.cos(delta))*Math.min(spec.max,(a.range-12)*.89);
    climb=clamp(a.dy/Math.max(20,a.range)*Math.max(32,wanted)/42,-1,1);
    if(a.range<60)climb=clamp(a.dy/43,-1,1);
  }
  if(brake||guide||climb)delete s.level;
  if(s.level!=null){
    const dy=levels[s.level]-p.y;
    climb=clamp(Math.sign(dy)*safeSpeed(Math.abs(dy),56,dt)/42,-1,1);
    if(Math.abs(dy)<.02&&Math.abs(s.vy)<1){p.y=levels[s.level];climb=0;delete s.level;}
  }
  if(brake){wanted=0;climb=0;}
  if(!s.clear&&Math.abs(p.z-berth(1-target,s.index).z)<10&&climb<0)climb=0;
  const tilt=clamp(Math.abs(s.speed)/100,0,1);
  s.yaw+=turn*spec.turn*(1-.52*tilt)*dt;
  s.vy=approach(s.vy,42*climb,(brake?88:56)*dt);
  if(s.vy<0&&wanted>0&&!guide)wanted=Math.min(108,wanted-.58*s.vy);
  // The approach assist sheds excess speed but leaves yaw and altitude manual.
  if(a.brake&&Math.abs(a.dy)<45&&Math.abs(wrap(angle-s.yaw))<.58)
    wanted=Math.min(wanted,Math.max(9,(a.range-12)*.72));
  const lastSpeed=s.speed;
  s.speed=approach(s.speed,wanted,(brake?86:wanted<s.speed?48:30)*dt);
  protect(s,dt);
  s.bank=T.MathUtils.damp(s.bank,-turn*(.1+.36*tilt),6,dt);
  s.pitch=T.MathUtils.damp(s.pitch,s.vy*.009,6,dt);
  s.cool=Math.max(0,s.cool-dt);
  // At 120 Hz even opposing traffic advances less than two metres per tick.
  function solid(){
    return solids.some(b=>p.y>b.low&&p.y<b.top&&Math.abs(p.x-b.x)<b.w&&Math.abs(p.z-b.z)<b.d);
  }
  const start=p.clone();
  p.x+=Math.sin(s.yaw)*s.speed*dt;
  if(solid())p.x=start.x;
  p.z-=Math.cos(s.yaw)*s.speed*dt;
  if(solid())p.z=start.z;
  p.y+=s.vy*dt;
  if(solid()){p.y=start.y;s.vy=0;}
  const stuck=p.distanceToSquared(start)<1e-8&&Math.abs(s.speed)>1;
  if(stuck)s.speed=0;
  const boost=!guide&&keys.has('ShiftLeft');
  const burn=wanted>0&&s.speed>0&&!s.boundary&&s.speed>=lastSpeed
    ? (boost?1.35:s.speed>lastSpeed?1:.48):0;
  s.thrust=T.MathUtils.damp(s.thrust,burn,burn>s.thrust?13:8,dt);
  const collision=traffic.hit(p);
  if((stuck||collision)&&s.cool<=0){
    s.cool=1.2;
    if(collision){s.speed*=.45;s.vy*=.6;}
    note(collision?'Traffic contact · speed lost':'Blocked · turn or climb');
  }
  if(!s.clear&&horizontal(p,berth(1-target,s.index))>50)s.clear=true;
}
