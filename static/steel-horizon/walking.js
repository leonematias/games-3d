import {V} from './art.js';

export const walkKeys='↑↓ Walk   ←→ Turn';

// Integrate the character heading, never the trailing camera or auto-aim.
// Turning in place, backing up and side-stepping keep the same frame of reference.
export function walkDirection(s,keys,dt,forward,turn){
  const yaw=s.yaw+turn*dt*Math.PI*.75;
  const x=Math.sin(yaw),z=Math.cos(yaw);
  s.yaw=Math.atan2(x,z);
  const side=Number(keys.has('KeyX'))-Number(keys.has('KeyZ'));
  return new V(x*forward+z*side,0,-z*forward+x*side).normalize();
}

// Prefer either door, then diagonals and finally the rear or front.
// A fixed map offset can put the vehicle between Leon and the camera.
export function stepOutside(s,side,clear){
  for(const quarter of [0,4,1,3,-1,-3,2,-2]){
    const a=s.yaw+quarter*Math.PI/4;
    const x=s.p.x+side*Math.cos(a),z=s.p.z+side*Math.sin(a);
    if(clear(x,z)){
      s.p.x=x;s.p.z=z;
      return;
    }
  }
}
