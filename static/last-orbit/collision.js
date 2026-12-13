import * as T from 'three';

const axes=['x','y','z'];
const EPS=1e-7,skin=.0001;
const zero=new T.Vector3();

export function cast(solids,p,dir,limit=140,skipTrim=false){
  const ray=new T.Ray(p,dir),point=new T.Vector3();
  let result=null;
  for(const b of solids){
    if(b.disabled||(skipTrim&&b.kind==='trim')||!ray.intersectBox(b,point))continue;
    const d=p.distanceTo(point);
    if(d>limit)continue;
    // At a seam several faces share a point. A face parallel to the ray
    // cannot be the one the visor is pointing at.
    let best=0;
    const n=new T.Vector3();
    for(const k of axes){
      if(Math.abs(dir[k])<=best)continue;
      const sign=Math.abs(point[k]-b.min[k])<EPS?-1:Math.abs(point[k]-b.max[k])<EPS?1:0;
      if(!sign)continue;
      const score=-sign*dir[k];
      if(score>best){best=score;n.setScalar(0);n[k]=sign;}
    }
    if(!best)continue;
    result={b,d,n,point:point.clone()};limit=d;
  }
  return result;
}

// Expand obstacles into eye space. A standing suit extends toward its soles.
// Shallow hull trim blocks the helmet but won't catch boots on the walking plane.
function expand(out,b,r,up,height){
  out.copy(b).expandByScalar(r);
  if(height>r&&b.kind!=='trim'){
    for(const k of axes){
      const extra=up[k]*(height-r);
      if(extra>0)out.max[k]+=extra;
      else out.min[k]+=extra;
    }
  }
  return out;
}
function inside(p,{min,max}){
  return p.x>min.x+EPS&&p.x<max.x-EPS&&p.y>min.y+EPS&&p.y<max.y-EPS&&p.z>min.z+EPS&&p.z<max.z-EPS;
}
export function fits(solids,p,r,up=zero,height=r){
  const box=new T.Box3();
  return !solids.some(b=>!b.disabled&&inside(p,expand(box,b,r,up,height)));
}

// Sweep all three coordinates together. Touching a surface while travelling
// tangent to it is legal, including at a join between coplanar panels.
function firstHit(solids,p,v,dt,r,up,height){
  const box=new T.Box3();
  let first=null;
  obstacles: for(const b of solids){
    if(b.disabled)continue;
    const {min,max}=expand(box,b,r,up,height);
    let entry=-Infinity,exit=Infinity,axis;
    for(const k of axes){
      if(Math.abs(v[k])<EPS){
        if(p[k]<=min[k]+EPS||p[k]>=max[k]-EPS)continue obstacles;
      }else{
        const a=(min[k]-p[k])/v[k],z=(max[k]-p[k])/v[k];
        const near=Math.min(a,z);
        if(near>entry){entry=near;axis=k;}
        exit=Math.min(exit,Math.max(a,z));
        if(entry>=exit||entry>dt||exit<=0)continue obstacles;
      }
    }
    if(!axis||entry< -EPS)continue;
    dt=Math.max(0,entry);
    first={time:dt,axis,sign:-Math.sign(v[axis])};
  }
  return first;
}
export function clearPath(solids,start,end,r){
  return !firstHit(solids,start,end.clone().sub(start),1,r,zero,r);
}

// A stance change or a moving obstacle can begin a tick with an overlap.
// Find the nearest clear face across the union, never push into a neighbour.
function separate(p,v,solids,r,up,height){
  const box=new T.Box3(),candidate=p.clone();
  let best=Infinity,axis,position;
  for(const k of axes)for(const sign of [-1,1]){
    candidate.copy(p);
    for(let i=0;i<=solids.length;i++){
      let blocked=false;
      for(const b of solids){
        if(b.disabled||!inside(candidate,expand(box,b,r,up,height)))continue;
        candidate[k]=sign>0?box.max[k]+skin:box.min[k]-skin;
        blocked=true;
      }
      const distance=Math.abs(candidate[k]-p[k]);
      if(distance>=best)break;
      if(!blocked){
        axis=k;position=candidate[k];best=distance;break;
      }
    }
  }
  if(axis){
    if((position-p[axis])*v[axis]<0)v[axis]=0;
    p[axis]=position;
  }
}

export function collide(p,v,dt,solids,r,up=zero,height=r){
  const contact=new T.Vector3();
  if(!fits(solids,p,r,up,height))separate(p,v,solids,r,up,height);
  // Every hit removes one component. Spend the remaining time sliding.
  for(let i=0;i<3&&dt>0&&v.lengthSq()>0;i++){
    const hit=firstHit(solids,p,v,dt,r,up,height);
    if(!hit){p.addScaledVector(v,dt);break;}
    const {time,axis,sign}=hit;
    p.addScaledVector(v,time);
    p[axis]+=sign*skin;
    v[axis]=0;contact[axis]=sign;
    dt-=time;
  }
  return contact;
}
