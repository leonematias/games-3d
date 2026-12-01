import {BLOCK,DOWNTOWN_Z,ROAD,lightState} from './streets.js';

// Both routes use existing zebra paint and the lowered corners at its ends.
// "axis" is the walking direction; the stripe is on the positive side of the junction.
export const crossingSites=[
  {x:BLOCK,z:DOWNTOWN_Z+BLOCK,axis:'x'},
  {x:-BLOCK,z:DOWNTOWN_Z-BLOCK,axis:'z'}
];
const stripe=10.25,landing=ROAD+1.8,end=46;
const other=axis=>axis==='x'?'z':'x';

function pose(w,site){
  const across=other(site.axis);
  w[site.axis]=site[site.axis]+w.distance;
  w[across]=site[across]+stripe+w.lane;
  w.yaw=site.axis==='x'?w.dir*Math.PI/2:w.dir>0?0:Math.PI;
}

// A reservation covers only trajectories which enter or leave by the striped arm.
export function usesStripe(site,axis,dir,ex,ez){
  const across=other(site.axis);
  return (axis===across&&dir<0)||(across==='z'?ez:ex)>0;
}

// Once the last resident has passed this lane, its queued driver can use
// the rest of the green. Turning buses need room for their rear overhang.
export function blocksMovement(site,car,ex,ez){
  if(!site.occupied||!usesStripe(site,car.axis,car.dir,ex,ez))return false;
  const enters=site.axis!==car.axis&&car.dir<0;
  const lane=(site.axis==='x'?1:-1)*(enters?2.45:-2.45);
  const clearance=car.line?4.8:2.8;
  return site.walkers.some(w=>w.state==='cross'&&w.dir*(w.distance-lane)<clearance);
}

function clearToEnter(site,cars,cab){
  const across=other(site.axis);
  for(const car of cars){
    const p=car.permit;
    if(p&&p.x===site.x&&p.z===site.z&&usesStripe(site,p.axis,p.dir,p.ex,p.ez))return false;
    const delta=car[across]-site[across]-stripe;
    const half=car.line?6.1:2.55;
    if(Math.abs(car[site.axis]-site[site.axis])>ROAD+half)continue;
    // Include displaced vehicles, long rear overhangs, and a car that cannot
    // stop before the line even if its junction permit has just expired.
    if(Math.abs(delta)<1.2+half)return false;
    if(car.axis===across&&delta*car.dir<0&&Math.abs(delta)<half+1.6+car.speed**2/14)return false;
  }
  const lane=cab[site.axis]-site[site.axis],gap=cab[across]-site[across]-stripe;
  const rate=across==='z'?cab.vz:cab.vx;
  return Math.abs(lane)>ROAD+3||Math.abs(gap)>3.7+(gap*rate<0?Math.abs(rate)*1.8:0);
}

// Time interval during which a moving point is inside one slab of the cab.
function slab(offset,velocity,extent){
  if(Math.abs(velocity)<1e-6)return Math.abs(offset)<=extent?[-Infinity,Infinity]:[Infinity,-Infinity];
  const center=-offset/velocity,span=extent/Math.abs(velocity);
  return [center-span,center+span];
}

function cabInPath(w,site,cab){
  const dx=w.x-cab.x,dz=w.z-cab.z;
  if(Math.abs(dx)>46||Math.abs(dz)>46)return false;
  const sin=Math.sin(cab.yaw),cos=Math.cos(cab.yaw);
  const walkX=site.axis==='x'?w.dir*w.speed:0,walkZ=site.axis==='z'?w.dir*w.speed:0;
  // Look half a stride ahead. Reserve shoulder room around the cab's
  // 0.93 x 2.28 m half-extents and the ground it is about to drive over.
  const px=dx+.5*walkX,pz=dz+.5*walkZ;
  const [s0,s1]=slab(px*cos+pz*sin,-cab.vx*cos-cab.vz*sin,1.29);
  const [a0,a1]=slab(px*sin-pz*cos,-cab.vx*sin+cab.vz*cos,2.64);
  if(Math.max(0,s0,a0)>Math.min(3,s1,a1))return false;
  // When a driver encroaches from behind, keep walking away.
  return w.dir*(cab[site.axis]-w[site.axis])>0;
}

export function createCrossings(){
  const sites=crossingSites.map((site,index)=>{
    const walkers=[1,-1].map((dir,i)=>{
      const w={dir,lane:dir*.46,distance:-dir*(landing+(index?6:13)+i*1.4),
        speed:i?1.55:1.67,state:'approach',rest:0};
      pose(w,site);return w;
    });
    return {...site,walkers,occupied:false,walk:false};
  });
  function update(dt,time,cars,cab){
    for(const site of sites){
      // Distant traffic is dormant too. Never begin a crossing among frozen cars.
      if(Math.abs(cab.z-DOWNTOWN_Z)>BLOCK*2+115)continue;
      const green=lightState(site.x,site.z,site.axis,time)==='green';
      const wants=site.walkers.some(w=>w.state==='wait');
      site.walk=green&&(site.occupied||wants)&&clearToEnter(site,cars,cab);
      for(const w of site.walkers){
        if(w.state==='wait'&&site.walk)w.state='cross';
        w.yielding=w.state==='cross'&&cabInPath(w,site,cab);
        if(w.state==='rest'){
          w.rest-=dt;
          if(w.rest<=0){w.dir*=-1;w.state='approach';}
        }else if(w.state!=='wait'&&!w.yielding){
          const goal=w.dir*(w.state==='approach'?-landing:w.state==='cross'?landing:end);
          const step=Math.min(dt*w.speed,Math.abs(goal-w.distance));
          w.distance+=w.dir*step;
          if(Math.abs(goal-w.distance)<1e-6){
            if(w.state==='approach')w.state='wait';
            else if(w.state==='cross')w.state='leave';
            else {w.state='rest';w.rest=4+w.speed*3;}
          }
        }
        pose(w,site);
      }
      site.occupied=site.walkers.some(w=>w.state==='cross');
    }
  }
  return {sites,update};
}
