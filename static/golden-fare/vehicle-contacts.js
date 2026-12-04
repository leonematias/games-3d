import {inHeights} from './heights-road.js';
import {cabSpecs,citySedan,fleetModels} from './cab-specs.js';
import {streetSolids,trafficPairs} from './traffic-space.js';
// Dimensions exclude mirrors. Convex bumper corners let offset vehicles glance
// past each other while broad door and bumper contacts transfer momentum.
import {clamp,drivingBounds} from './streets.js';
const types=[
  [.93,2.28,citySedan.massKg],[.96,2.23,1810],[.85,1.94,1150],[.99,2.52,1970],[.97,2.32,1510],[1.26,6.01,11700],[1.035,3.012,2740]
];
const byStyle=[1,2,3,1,3,4,1,5,6];
const cabDimensions={sedan:[.93,2.28],parcel:[.935,2.30],marina:[.963,2.11],meridian:[1.015,2.39],gt:[1.06,2.29]};
// Length beyond the standard car on either side of its position in a traffic lane.
export const clearanceAllowance=car=>car.line?3.7:car.style===8?.72:0;
function shape([w,l,m]){
  const bevel=.26;
  return {w,l,inverseMass:1/m,inverseI:3/(m*(w*w+l*l)),points:[
    [-w+bevel,-l],[w-bevel,-l],[w,-l+.42],[w,l-.35],
    [w-bevel,l],[-w+bevel,l],[-w,l-.35],[-w,-l+.42]
  ]};
}
const shapes=types.map(shape);
cabDimensions.ion=cabDimensions.vxr=cabDimensions.gt;
const cabShapes=new Map(fleetModels.map(spec=>{
  const dims=cabDimensions[spec.id];
  return [spec.id,shape([...dims,spec.massKg])];
}));
function settings(car){
  if(car.style==null)return cabShapes.get(cabSpecs(car.model??car.sport).id);
  return shapes[byStyle[car.style]];
}
export function vehiclePolygon(c){
  const co=Math.cos(c.yaw),si=Math.sin(c.yaw);
  return settings(c).points.map(([x,z])=>[c.x+x*co-z*si,c.z+x*si+z*co]);
}
function interval(points,x,z){
  let lo=Infinity,hi=-Infinity;
  for(const p of points){const d=p[0]*x+p[1]*z;lo=Math.min(lo,d);hi=Math.max(hi,d);}
  return [lo,hi];
}
// Sweep each beveled footprint along the traffic vehicle's path. This is
// used only for a requested lane recovery, including on a cross street.
export function occupiesRecoveryGap(cab,car,seconds){
  const vx=car.vx||0,vz=car.vz||0,body=settings(car);
  // A driver may still be holding a pedal when R relocates the cab. Include
  // the acceleration envelope, from a delayed reverse to a full-throttle start.
  const launch=3.7*seconds*seconds,back=2.1*Math.max(0,seconds-.32)**2;
  const fx=Math.sin(cab.yaw),fz=-Math.cos(cab.yaw);
  const otherLaunch=car.parked?0:1.9*seconds*seconds;
  const span=Math.hypot(body.w,body.l)+2.6+launch+otherLaunch;
  if(Math.abs(car.x-cab.x)>span+Math.abs(vx)*seconds||
     Math.abs(car.z-cab.z)>span+Math.abs(vz)*seconds)return false;
  const pa=vehiclePolygon(cab),pb=vehiclePolygon(car);
  // Turning traffic sweeps a wider arc than its current travel tangent.
  const margin=.13+(car.turn?Math.min(body.l,Math.hypot(vx,vz)*seconds*body.l/6):0);
  let enter=0,leave=seconds;
  for(const poly of [pa,pb])for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    const nx=-dz/len,nz=dx/len,v=vx*nx+vz*nz;
    const [al,ah]=interval(pa,nx,nz),[bl,bh]=interval(pb,nx,nz);
    const along=fx*nx+fz*nz,otherAlong=Math.sin(car.yaw)*nx-Math.cos(car.yaw)*nz;
    const start=along*launch,reverse=-along*back,change=otherAlong*otherLaunch;
    const lo=al+Math.min(start,reverse)-bh-Math.max(0,change)-margin;
    const hi=ah+Math.max(start,reverse)-bl-Math.min(0,change)+margin;
    if(Math.abs(v)<1e-7){if(lo>0||hi<0)return false;continue;}
    const t0=lo/v,t1=hi/v;
    enter=Math.max(enter,Math.min(t0,t1));leave=Math.min(leave,Math.max(t0,t1));
    if(enter>leave)return false;
  }
  return true;
}
function supportRange(points,nx,nz,limit,sign){
  const face=points.filter(p=>sign*(p[0]*nx+p[1]*nz-limit)>-.025);
  return interval(face,-nz,nx);
}
export function vehicleContact(a,b){
  const range=(a.line?6.19:a.style===8?3.23:2.8)+(b.line?6.19:b.style===8?3.23:2.8);
  if(Math.abs(b.x-a.x)>range||Math.abs(b.z-a.z)>range)return null;
  const dy=(b.y||0)+(b.lift||0)-(a.y||0)-(a.lift||0);
  const below=dy>0?a:b;
  if(Math.abs(dy)>(below.line||below.style===8?4:1.8))return null;
  const pa=vehiclePolygon(a),pb=vehiclePolygon(b);
  let depth=Infinity,nx=0,nz=0;
  for(const poly of [pa,pb])for(let i=0;i<poly.length;i++){
    const p=poly[i],q=poly[(i+1)%poly.length],dx=q[0]-p[0],dz=q[1]-p[1],len=Math.hypot(dx,dz);
    let x=-dz/len,z=dx/len;
    if((b.x-a.x)*x+(b.z-a.z)*z<0){x=-x;z=-z;}
    const [al,ah]=interval(pa,x,z),[bl,bh]=interval(pb,x,z);
    if(ah<=bl||bh<=al)return null;
    if(ah-bl<depth){depth=ah-bl;nx=x;nz=z;}
  }
  const planeA=interval(pa,nx,nz)[1],planeB=interval(pb,nx,nz)[0];
  const [al,ah]=supportRange(pa,nx,nz,planeA,1),[bl,bh]=supportRange(pb,nx,nz,planeB,-1);
  const tangent=(Math.max(al,bl)+Math.min(ah,bh))*.5,normal=(planeA+planeB)*.5;
  return {nx,nz,depth,x:nx*normal-nz*tangent,z:nz*normal+nx*tangent};
}
const cross=(x,z,nx,nz)=>x*nz-z*nx;
function impulse(c,rx,rz,jx,jz){
  const s=settings(c);c.vx=(c.vx||0)+jx*s.inverseMass;c.vz=(c.vz||0)+jz*s.inverseMass;
  c.spin=clamp((c.spin||0)+cross(rx,rz,jx,jz)*s.inverseI,-3.4,3.4);
  const fx=Math.sin(c.yaw),fz=-Math.cos(c.yaw);
  c.pitch=clamp((c.pitch||0)+(fx*jx+fz*jz)*s.inverseMass*.005,-.065,.045);
  c.roll=clamp((c.roll||0)+(-fz*jx+fx*jz)*s.inverseMass*.009,-.105,.105);
}
// Use actual travel speed and the closing velocity normal to the contact surface.
export function wreckImpactSpeed(vx,vz,closing){
  if(closing<25)return 0;
  const speed=Math.hypot(vx,vz);
  return speed>=90*.44704?speed:0;
}
function impact(a,b,contact){
  const {nx,nz,x,z,depth}=contact,sa=settings(a),sb=settings(b),mass=sa.inverseMass+sb.inverseMass;
  const ax=x-a.x,az=z-a.z,bx=x-b.x,bz=z-b.z;
  const dx=(b.vx||0)-(b.spin||0)*bz-(a.vx||0)+(a.spin||0)*az;
  const dz=(b.vz||0)+(b.spin||0)*bx-(a.vz||0)-(a.spin||0)*ax;
  const closing=-(dx*nx+dz*nz);
  if(closing>1.5){if(a.style!=null)a.settle=.6;if(b.style!=null)b.settle=.6;}
  if(closing>0){
    const ka=cross(ax,az,nx,nz),kb=cross(bx,bz,nx,nz);
    const j=closing*(closing>2?1.095:1)/(mass+ka*ka*sa.inverseI+kb*kb*sb.inverseI);
    const ta=ax*nx+az*nz,tb=bx*nx+bz*nz;
    const inverseTangentMass=mass+ta*ta*sa.inverseI+tb*tb*sb.inverseI;
    const jt=clamp((dx*nz-dz*nx)/inverseTangentMass,-.35*j,.35*j);
    if(closing>1.2){
      // Work lost to friction is the applied impulse times the mean surface
      // slip, including the rotation induced by the off-centre normal impulse.
      const slip=dz*nx-dx*nz+j*(ka*ta*sa.inverseI+kb*tb*sb.inverseI);
      const rubbingWork=Math.max(0,-jt*(slip+.5*jt*inverseTangentMass));
      // Express that work as an equivalent speed for paint wear alone.
      contact.wearSpeed=Math.sqrt(closing*closing+2*mass*rubbingWork);
    }
    const jx=j*nx-jt*nz,jz=j*nz+jt*nx;
    impulse(a,ax,az,-jx,-jz);impulse(b,bx,bz,jx,jz);
  }
  const separate=Math.max(0,depth-.002)*.94/mass;
  a.x-=nx*separate*sa.inverseMass;a.z-=nz*separate*sa.inverseMass;
  b.x+=nx*separate*sb.inverseMass;b.z+=nz*separate*sb.inverseMass;
  return closing;
}
function synchronize(c){
  const heading=c.pathYaw??c.yaw,fx=Math.sin(heading),fz=-Math.cos(heading);
  const velocity=c.vx*fx+c.vz*fz;
  if(c.style==null){c.speed=velocity;return;}
  if(c.parked)return;
  c.speed=Math.max(0,velocity);
  c.slipX=c.vx-fx*c.speed;c.slipZ=c.vz-fz*c.speed;

}
export function stepParked(c,dt){
  c.pitch=(c.pitch||0)*Math.exp(-7*dt);c.roll=(c.roll||0)*Math.exp(-6*dt);
  const speed=Math.hypot(c.vx||0,c.vz||0);
  if(!speed&&!c.spin)return;
  const grip=speed?Math.max(0,1-4.3*dt/speed):0;
  c.vx*=grip;c.vz*=grip;c.travel=(c.travel||0)+(c.vx*Math.sin(c.yaw)-c.vz*Math.cos(c.yaw))*dt;c.x+=c.vx*dt;c.z+=c.vz*dt;
  c.yaw+=(c.spin||0)*dt;c.spin*=Math.exp(-5*dt);if(Math.abs(c.spin)<.001)c.spin=0;
}
// Resume the intended lane progressively. Preserve actual contact displacement
// across route updates, including transitions onto and off the junction curve.
export function finishTrafficStep(c,old,dt){
  c.pitch=(c.pitch||0)*Math.exp(-7*dt);c.roll=(c.roll||0)*Math.exp(-6*dt);
  const dx=old.x-(old.pathX??old.x),dz=old.z-(old.pathZ??old.z);
  const priorSteer=c.rejoinYaw||0,angle=old.yaw-(old.pathYaw??old.yaw)-priorSteer;
  const impactYaw=Math.atan2(Math.sin(angle),Math.cos(angle));
  c.pathX=c.x;c.pathZ=c.z;c.pathYaw=c.yaw;
  // Correct contact displacement by rolling forward. At rest only a real
  // impulse can carry the body sideways. Keep its heading tangent to the merge.
  const travel=c.speed*dt;
  c.x+=dx+(c.slipX||0)*dt;c.z+=dz+(c.slipZ||0)*dt;
  c.rejoinYaw=priorSteer;
  if(travel>0&&(dx||dz||priorSteer)){
    const fx=Math.sin(c.yaw),fz=-Math.cos(c.yaw);
    const lateral=dx*(-fz)+dz*fx,along=dx*fx+dz*fz;
    const steerToLane=clamp(-Math.atan(lateral/6),-.24,.24);
    c.rejoinYaw+=clamp(steerToLane-priorSteer,-travel*.12,travel*.12);
    const forward=travel*(1-clamp(along/6,-.24,.24));
    const across=forward*Math.tan(c.rejoinYaw);
    c.x+=fx*(forward-travel)-fz*across;c.z+=fz*(forward-travel)+fx*across;
  }
  c.yaw+=c.rejoinYaw+impactYaw*Math.exp(-travel*.25)+(c.spin||0)*dt;
  const turn=Math.atan2(Math.sin(c.yaw-old.yaw),Math.cos(c.yaw-old.yaw))/dt;
  c.wheelSteer=clamp(Math.atan(turn*2.65/Math.max(1,c.speed)),-.54,.54);
  c.travel=(c.travel||0)+c.speed*dt;c.braking=c.speed<old.speed-.018||c.speed<.18;
  c.vx=(c.x-old.x)/dt;c.vz=(c.z-old.z)/dt;
  c.slipX=(c.slipX||0)*Math.exp(-3.1*dt);c.slipZ=(c.slipZ||0)*Math.exp(-3.1*dt);
  c.spin=(c.spin||0)*Math.exp(-3.2*dt);c.settle=Math.max(0,(c.settle||0)-dt);
}
// Signed distances to the exterior of each vehicle GLB, sampled from bumper
// height through the mirrors in 22.5-degree increments, front to rear.
// The two sides share a profile. A 9 mm clearance covers the body trim.
const postHulls=[
  [2.310,2.398,2.147,1.582,1.067,1.582,2.111,2.368,2.305],
  [2.258,2.362,2.131,1.593,1.099,1.588,2.095,2.332,2.256],
  [2.057,2.157,1.952,1.466,1.023,1.412,1.819,1.984,1.894],
  [2.558,2.652,2.371,1.745,1.145,1.742,2.335,2.619,2.553],
  [2.390,2.478,2.216,1.630,1.094,1.629,2.179,2.448,2.386],
  Array.from({length:9},(_,i)=>Math.abs(Math.cos(i*Math.PI/8))*6.01+Math.abs(Math.sin(i*Math.PI/8))*1.27),
  [3.022,3.044,2.696,1.995,1.259,2.081,2.811,3.142,3.022]
];
const cabPostHulls={
  gt:[2.306,2.466,2.252,1.697,1.141,1.723,2.259,2.467,2.329],
  parcel:[2.316,2.460,2.242,1.685,1.065,1.705,2.263,2.477,2.325],
  marina:[2.132,2.241,2.043,1.564,1.065,1.558,2.007,2.177,2.103],
  meridian:[2.466,2.584,2.357,1.772,1.123,1.739,2.311,2.532,2.394]
};
cabPostHulls.ion=cabPostHulls.vxr=[2.32,2.48,2.27,1.71,1.14,1.79,2.29,2.51,2.33];
const postNormals=Array.from({length:16},(_,i)=>[Math.sin(i*Math.PI/8),-Math.cos(i*Math.PI/8)]);
// Support distance along a continuous barrier's normal, using the same
// polygon as postContact. Intersect the two neighboring support lines.
export function cabReach(model,forward){
  const hull=cabPostHulls[model]??postHulls[0],step=Math.PI/8;
  const angle=Math.acos(forward),i=Math.min(7,Math.floor(angle/step)),t=angle-i*step;
  return (hull[i]*Math.sin(step-t)+hull[i+1]*Math.sin(t))/Math.sin(step);
}
export function postContact(car,x,z,fx,fz,post){
  const dx=post.x-x,dz=post.z-z;
  const reach=car.line?6.65:car.style===8?3.68:3.4;
  if(Math.abs(dx)>reach||Math.abs(dz)>reach)return null;
  const profile=car.style==null?(cabPostHulls[car.model]??postHulls[0]):postHulls[byStyle[car.style]];
  const localX=dx*(-fz)+dz*fx,localZ=-dx*fx-dz*fz;
  let depth=Infinity,axis=0;
  for(let i=0;i<16;i++){
    const [nx,nz]=postNormals[i];
    const separation=profile[Math.min(i,16-i)]+post.postRadius-localX*nx-localZ*nz;
    if(separation<=0)return null;
    if(separation<depth){depth=separation;axis=i;}
  }
  const [nx,nz]=postNormals[axis];
  return {nx:fz*nx+fx*nz,nz:-fx*nx+fz*nz,depth};
}
function constrain(c,solids,onDebris){
  const s=settings(c),fx=Math.sin(c.yaw),fz=-Math.cos(c.yaw);
  for(const end of [-1,1]){
    const off=(s.l-s.w)*end,px=c.x+fx*off,pz=c.z+fz*off;
    for(const b of streetSolids(solids,px,pz,s.w)){
      if(b.postRadius){
        if(end<0){
          const hit=postContact(c,c.x,c.z,fx,fz,b);
          if(hit){
            c.x+=hit.nx*hit.depth;c.z+=hit.nz*hit.depth;
            const into=Math.min(0,c.vx*hit.nx+c.vz*hit.nz);
            c.vx-=hit.nx*into;c.vz-=hit.nz*into;
          }
        }
        continue;
      }
      const hx=b.w*.5,hz=b.d*.5,rx=px-b.x,rz=pz-b.z;
      if(Math.abs(rx)>hx+s.w||Math.abs(rz)>hz+s.w)continue;
      let dx=rx-clamp(rx,-hx,hx),dz=rz-clamp(rz,-hz,hz),len=Math.hypot(dx,dz),depth=s.w-len;
      if(depth<=0)continue;
      if(len<.00001){
        if(hx-Math.abs(rx)<hz-Math.abs(rz)){dx=Math.sign(rx)||1;dz=0;depth+=hx-Math.abs(rx);}
        else{dz=Math.sign(rz)||1;dx=0;depth+=hz-Math.abs(rz);}
      }else{dx/=len;dz/=len;}
      c.x+=dx*depth;c.z+=dz*depth;
      const into=Math.min(0,c.vx*dx+c.vz*dz);
      if(b.kind==='building'&&into < -1.2)onDebris?.({kind:'building',a:c,b,strength:-into,
        x:px+dx*(depth-s.w),z:pz+dz*(depth-s.w),nx:dx,nz:dz});
      c.vx-=dx*into;c.vz-=dz*into;
    }
  }
  if(inHeights(c.x,c.z))return;
  const [west,east,north,south]=drivingBounds(c.x,c.z,0);
  const hx=Math.abs(fx)*s.l+Math.abs(fz)*s.w,hz=Math.abs(fz)*s.l+Math.abs(fx)*s.w;
  const x=clamp(c.x,west+hx,east-hx),z=clamp(c.z,north+hz,south-hz);
  if(x!==c.x)c.vx=0;if(z!==c.z)c.vz=0;c.x=x;c.z=z;
}
export function solveVehicles(bodies,cab,solids,onImpact,onDebris,onWreck,onPoliceHit){
  // A struck vehicle can reach the curb after it has separated from the other car.
  for(const c of bodies){
    if(c===cab)continue;
    const displaced=c.parked?Math.abs(c.vx)+Math.abs(c.vz)>.001:
      Math.abs(c.x-(c.pathX??c.x))+Math.abs(c.z-(c.pathZ??c.z))>.015;
    if(displaced||c.police){
      const vx=c.vx,vz=c.vz;constrain(c,solids,onDebris);if(vx!==c.vx||vz!==c.vz)synchronize(c);
    }
  }
  const touched=new Set();let peak=0,wreckSpeed=0;
  for(let pass=0;pass<4;pass++){
    let overlap=false;
    const pairs=trafficPairs(bodies);
    for(let i=0;i<pairs.length;i+=2){
      const a=bodies[pairs[i]],b=bodies[pairs[i+1]],c=vehicleContact(a,b);
      if(!c||c.depth<.0021)continue;
      const hitsCab=a===cab||b===cab,oldX=hitsCab?cab.vx:0,oldZ=hitsCab?cab.vz:0;
      const other=a===cab?b:a,sign=a===cab?1:-1;
      // Read the cruiser's approach before the impulse changes its velocity.
      const catching=hitsCab&&other.police&&other.chasing&&!other.grace&&
        sign*(other.vx*c.nx+other.vz*c.nz)<0;
      const closing=impact(a,b,c);
      if(hitsCab&&other.police&&closing>0&&onPoliceHit){
        if(catching){onPoliceHit(other,true);return 0;}
        if(sign*(oldX*c.nx+oldZ*c.nz)>0)onPoliceHit(other,false);
      }
      if(hitsCab&&!wreckSpeed){
        wreckSpeed=wreckImpactSpeed(oldX,oldZ,closing);
        if(wreckSpeed)onWreck?.(a===cab?b:a);
      }
      if(closing>1.2)onDebris?.({kind:'vehicle',a,b,strength:closing,wearSpeed:c.wearSpeed,x:c.x,z:c.z,nx:c.nx,nz:c.nz});
      overlap=true;touched.add(a);touched.add(b);
      if(hitsCab)peak=Math.max(peak,Math.hypot(cab.vx-oldX,cab.vz-oldZ));
    }
    if(!overlap)break;
    for(const c of touched)constrain(c,solids,onDebris);
  }
  for(const c of touched)synchronize(c);
  if(cab&&peak>2.4&&cab.cooldown<=0){cab.cooldown=1.1;cab.contacts++;cab.shock=Math.min(1,peak/12);onImpact(peak);}
  return wreckSpeed;
}
