import * as THREE from 'three';
import {lanePoint} from './spaceport.js';

export function startRun(s,fort){
  const point=(x,z)=>new THREE.Vector3(x,fort.surface(x,z),z);
  const south=s.index===1||s.index===2;
  const locker=south?[6,11]:[-6,-11];
  const path=[point(...lanePoint(s.index,0,19)),point(...lanePoint(s.index,0,8))];
  // Follow the pad's perimeter from a side ramp to the nearest supply locker.
  if(s.index%2===1)path.push(point(south?8:-8,south?10:-10));
  path.push(point(...locker));
  s.route=[...path,...path.slice(0,-1).reverse(),s.home.clone()];s.lockerStop=path.length-1;
  s.stop=0;s.loading=0;s.returning=false;s.trips++;s.runClip?.reset().fadeIn(.12).play();s.idleClip?.fadeOut(.12);
}
export function advanceRun(s,fort,dt){
  if(s.loading>0){
    s.loading-=dt;if(s.loading<=0){s.cargo.visible=true;s.returning=true;if(s.runClip)s.runClip.paused=false;}
    return;
  }
  const target=s.route[s.stop],p=s.soldier.position,dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz),stride=Math.min(d,dt*7.2);
  if(d>.001){p.x+=dx/d*stride;p.z+=dz/d*stride;s.soldier.rotation.y=Math.atan2(dx,dz);}
  p.y=fort.surface(p.x,p.z);
  if(stride<d)return;
  if(s.stop===s.lockerStop){s.loading=1.1;if(s.runClip)s.runClip.paused=true;}
  if(++s.stop===s.route.length){
    s.route=null;s.soldier.position.copy(s.home);s.soldier.rotation.y=s.homeYaw;s.cargo.visible=false;
    s.runClip?.fadeOut(.12);s.idleClip?.reset().fadeIn(.12).play();s.stock=s.capacity;s.cooldown=.35;
  }
}
