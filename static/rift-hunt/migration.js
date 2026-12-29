// A circuit with two straight feeding runs and gently rounded ends.
// Distances along the path drive both the walk animation and collision.
const radius=9,run=20,bend=radius*Math.PI;
const half=run+bend,rest=13,speed=1.32;
const lap=2*(half/speed+rest);
const smooth=t=>Math.min(1,Math.max(0,t))**2*(3-2*Math.min(1,Math.max(0,t)));
export function migration(level){
  if(!level.pasture)return [];
  return [
    {scale:1.39,offset:lap-13.6},
    {scale:1.29,offset:lap*.5+1.1},
    {scale:.83,offset:17.9}
  ].map(a=>({...a,x:0,z:0,yaw:0,feed:0,travel:0,stop:-1}));
}
export function graze(animals,t){
  for(const a of animals){
    const u=(t+a.offset)%lap,east=u>=lap/2;
    const phase=u%(lap/2);
    // Decelerate into each halt and ease into the next stride.
    const duration=half/speed,ramp=1.4;
    const v=Math.max(0,phase-rest);
    const distance=half/(duration-ramp)*(v<ramp?v*v/(2*ramp):
      v>duration-ramp?duration-ramp-(duration-v)**2/(2*ramp):v-ramp*.5);
    const angle=Math.min(Math.PI,distance/radius),sign=east?1:-1;
    a.x=-85+sign*(10+radius*Math.sin(angle)-Math.max(0,distance-bend));
    a.z=60-sign*radius*Math.cos(angle);
    a.yaw=sign*Math.PI*.5-angle;
    a.walk=smooth(v/ramp)*smooth((duration-v)/ramp);
    a.feed=smooth(phase/1.9)*smooth((rest-phase)/1.8);
    a.stop=phase<rest?Number(east):-1;
    a.travel=distance+(east?half:0)+Math.floor((t+a.offset)/lap)*2*half;
  }
}

// A capsule covers the legs and low belly, leaving the neck free to walk under.
export function avoidHerd(p,animals,trees){
  function outside(x,z,r){
    const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz);
    if(d<r){
      p.x=x+(d?dx/d:1)*r;p.z=z+(d?dz/d:0)*r;
    }
  }
  for(const a of animals){
    if(Math.abs(a.x-p.x)>6||Math.abs(a.z-p.z)>6)continue;
    const u=Math.sin(a.yaw)*a.scale,v=Math.cos(a.yaw)*a.scale;
    const along=((p.x-a.x)*u+(p.z-a.z)*v)/(a.scale*a.scale);
    const end=Math.max(-1.59,Math.min(1.67,along));
    outside(a.x+end*u,a.z+end*v,.43+1.16*a.scale);
  }
  for(const [x,z] of trees)outside(x,z,1.36);
}
