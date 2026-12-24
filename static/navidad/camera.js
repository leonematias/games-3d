import {V,clamp} from './mesh.js';

// Shorten the boom before the eye would go through a wall or a tall cabinet.
// Tables and chairs stay below the line of sight.
const solids=[
  [-2,-1.83,0,10],[3.59,3.77,0,10],[-2,4,9.67,10],
  [-2,-.79,1.53,3.51],[-2,-1.35,3.5,6.32],[3.05,3.8,.62,3.49],
  [-2,-.32,6.32,8.18],[.72,3.71,7.43,8.19],
  [-3.75,-.58,-.04,.164],[.574,5.53,-.065,.154],
  [-3.8,-3.53,-13.3,.04],[5.33,5.61,-13.3,.04],[-4,6,-13.25,-13.02],
  [-3.63,-1.47,-13.26,-12.085],[-2.44,-1.12,-1.55,-.037],
  [.49,1.34,-6.13,-4.91],[-3.78,-2.795,-6.13,-2.34]
];
export function follow(pos,yaw,portrait,swimming){
  const {x,y,z}=pos;
  const sx=Math.sin(yaw),sz=Math.cos(yaw);
  const high=z< -4.01;
  let distance=portrait?2.26:2.91;
  for(const [l,r,n,s] of solids){
    const ax=(x-l)/(sx||1e-7),bx=(x-r)/(sx||1e-7);
    const az=(z-n)/(sz||1e-7),bz=(z-s)/(sz||1e-7);
    const start=Math.max(Math.min(ax,bx),Math.min(az,bz));
    const end=Math.min(Math.max(ax,bx),Math.max(az,bz));
    if(end>0&&start<end&&start>=0)distance=Math.min(distance,Math.max(.05,start-.105));
  }
  const span=clamp(distance/2.26,0,1),base=swimming?1.15:y;
  const eye=V(x-sx*distance,base+(swimming?.5:1.36)+span*(high?.88:.655),z-sz*distance);
  // Avoid the underside of the umbrella and the fabric over the red stairs.
  if(Math.hypot(eye.x+2.09,eye.z+8.88)<1.53)eye.y=Math.min(eye.y,3.071);
  if(eye.z> -2.77&&eye.z<0)eye.y=Math.min(eye.y,2.433);
  const look=V(x+sx*.78,base+(swimming?.014:1.138-.351*span),z+sz*.78);
  return {eye,look,distance};
}
