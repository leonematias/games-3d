// Sample the same triangles the renderer draws. All four corners of a block
// share one profile, so only a small patch of the first corner is needed.
import {BLOCK, EDGE, ROAD, nearest, districtZ, roadZ} from './streets.js';
const level = .2325, reach = 4.45, shoulder = .42;
const faces = [];
const bins = new Map();
const binId=(x,z)=>Math.floor((x+1)*3)*32+Math.floor((z+1)*3);
export function readCornerProfile(positions, groups) {
  faces.length = 0;bins.clear();
  const half = (BLOCK - 2 * ROAD) / 2;
  for (const indices of groups) for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    const x = positions[a] + half, z = positions[a + 2] + half;
    const bx = positions[b] - positions[a], bz = positions[b + 2] - positions[a + 2];
    const cx = positions[c] - positions[a], cz = positions[c + 2] - positions[a + 2];
    const determinant = bx * cz - bz * cx;
    const x0 = x + Math.min(0, bx, cx), x1 = x + Math.max(0, bx, cx);
    const z0 = z + Math.min(0, bz, cz), z1 = z + Math.max(0, bz, cz);
    if (Math.abs(determinant) < 1e-7 || x0 > reach || z0 > reach || x1 < -shoulder || z1 < -shoulder) continue;
    faces.push({x,z,x0,x1,z0,z1,y:positions[a+1],by:positions[b+1]-positions[a+1],cy:positions[c+1]-positions[a+1],
      ux:cz/determinant,uz:-cx/determinant,vx:-bz/determinant,vz:bx/determinant});
  }
  for(const f of faces){
    const xmin=Math.max(-shoulder,f.x0),xmax=Math.min(reach,f.x1),zmin=Math.max(-shoulder,f.z0),zmax=Math.min(reach,f.z1);
    for(let i=Math.floor((xmin+1)*3);i<=Math.floor((xmax+1)*3);i++)
      for(let j=Math.floor((zmin+1)*3);j<=Math.floor((zmax+1)*3);j++){
        const key=i*32+j;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(f);
      }
  }
}
const bevelWidth=2.65*.045, bevelRise=.016, rim=level-bevelRise;
function straightHeight(d){
  if(d<-.418)return 0;
  if(d<-.405)return .012*(d+.418)/.013;
  if(d<0)return .012;
  return rim+bevelRise*Math.min(1,d/bevelWidth);
}
export function groundHeight(x, z) {
  z-=districtZ(z);
  const dx=x-nearest(x), dz=z-nearest(z);
  let a=Math.abs(dx)-ROAD, b=Math.abs(dz)-ROAD;
  if(dx*dz<0)[a,b]=[b,a];
  if (Math.abs(x) > EDGE || Math.abs(z) > EDGE || a < -shoulder || b < -shoulder) return 0;
  if (Math.max(a,b) > reach) return straightHeight(Math.min(a,b));
  let height = 0;
  const local=bins.get(binId(a,b));if(!local)return 0;
  for (const f of local) {
    if (a < f.x0 || a > f.x1 || b < f.z0 || b > f.z1) continue;
    const dx = a - f.x, dz = b - f.z;
    const u = dx * f.ux + dz * f.uz, v = dx * f.vx + dz * f.vz;
    if (u >= -1e-6 && v >= -1e-6 && u + v <= 1.000001) height = Math.max(height, f.y + f.by*u + f.cy*v);
  }
  return height;
}
// A tire is a surface of revolution. Retain its crown and both shoulders,
// including the mirrored wheel profile on the far side of civilian cars.
export function tireProfile(geometry){
  const pos=geometry.attributes.position,bands=new Map();let widest=0;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),r=Math.hypot(pos.getY(i),pos.getZ(i));
    const k=Math.floor(x/.014),band=bands.get(k);
    if(band){band.lo=Math.min(band.lo,x);band.hi=Math.max(band.hi,x);band.r=Math.max(band.r,r);}
    else bands.set(k,{lo:x,hi:x,r});
    widest=Math.max(widest,r);
  }
  const rows=[];
  for(const b of bands.values())if(b.r>widest*.58){rows.push([b.lo,b.r]);if(b.hi-b.lo>.0001)rows.push([b.hi,b.r]);}
  return {rows,radius:widest};
}
const sections=[[-.418,-.405,.012/.013,.012/.013*.418],[-.405,0,0,.012],[0,bevelWidth,bevelRise/bevelWidth,rim],[bevelWidth,Infinity,0,level]];
let visit = 0;
// Intersect one circular tread section with the corner triangles. A raised
// curb has a discontinuous lip, so evenly spaced samples can miss contact.
function cornerSupport(x,z,s,c,r,base,contact,dx,dz){
  let a=Math.abs(dx)-ROAD, b=Math.abs(dz)-ROAD;
  let da=s*Math.sign(dx), db=-c*Math.sign(dz);
  if(dx*dz<0){[a,b]=[b,a];[da,db]=[db,da];}
  const ar=Math.abs(da)*r, br=Math.abs(db)*r, mark=++visit;
  const imin=Math.floor((a-ar+1)*3),imax=Math.floor((a+ar+1)*3);
  const jmin=Math.floor((b-br+1)*3),jmax=Math.floor((b+br+1)*3);
  for(let i=imin;i<=imax;i++)for(let j=jmin;j<=jmax;j++){
    const cell=bins.get(i*32+j);
    if(!cell)continue;
    for(const f of cell){
      if(f.visit===mark)continue;
      f.visit=mark;
      const u=(a-f.x)*f.ux+(b-f.z)*f.uz, v=(a-f.x)*f.vx+(b-f.z)*f.vz;
      const du=da*f.ux+db*f.uz, dv=da*f.vx+db*f.vz;
      let lo=-r,hi=r;
      // Clip the line in barycentric coordinates: u, v and 1-u-v >= 0.
      if(Math.abs(du)<1e-10){if(u<0)continue;}
      else if(du>0)lo=Math.max(lo,-u/du);else hi=Math.min(hi,-u/du);
      if(Math.abs(dv)<1e-10){if(v<0)continue;}
      else if(dv>0)lo=Math.max(lo,-v/dv);else hi=Math.min(hi,-v/dv);
      const w=1-u-v,dw=-du-dv;
      if(Math.abs(dw)<1e-10){if(w<0)continue;}
      else if(dw>0)lo=Math.max(lo,-w/dw);else hi=Math.min(hi,-w/dw);
      if(lo>hi)continue;
      const grade=du*f.by+dv*f.cy;
      const d=Math.min(hi,Math.max(lo,r*grade/Math.hypot(1,grade)));
      const height=f.y+(u+du*d)*f.by+(v+dv*d)*f.cy;
      const lift=height+Math.sqrt(Math.max(0,r*r-d*d))-base;
      if(lift>contact.lift){
        contact.lift=lift;contact.x=x+s*d;contact.z=z-c*d;contact.y=height;
      }
    }
  }
}
function supportBand(x,z,s,c,r,base,contact){
  const worldZ=z;z-=districtZ(z);
  const roadX=x-nearest(x),roadZ=z-nearest(z),a=Math.abs(roadX)-ROAD,b=Math.abs(roadZ)-ROAD;
  if(Math.min(a,b)<-shoulder-r)return;
  if(Math.max(a,b)>reach+r && Math.abs(x)<EDGE && Math.abs(z)<EDGE){
    const across=Math.min(a,b),dir=a<b?Math.sign(roadX)*s:-Math.sign(roadZ)*c;
    for(const [lo,hi,grade,intercept] of sections){
      let min=-r,max=r;
      if(Math.abs(dir)<1e-8){if(across<lo||across>hi)continue;}
      else{
        const u=(lo-across)/dir,v=(hi-across)/dir;
        min=Math.max(min,Math.min(u,v));max=Math.min(max,Math.max(u,v));
        if(min>max)continue;
      }
      const k=grade*dir;
      const d=Math.min(max,Math.max(min,r*k/Math.sqrt(1+k*k)));
      const surface=grade*(across+dir*d)+intercept;
      const lift=surface+Math.sqrt(Math.max(0,r*r-d*d))-base;
      if(lift>contact.lift){
        contact.lift=lift;contact.x=x+s*d;contact.z=worldZ-c*d;contact.y=surface;
      }
    }
    return;
  }
  if(Math.abs(x)<=EDGE && Math.abs(z)<=EDGE)cornerSupport(x,worldZ,s,c,r,base,contact,roadX,roadZ);
}
const treadContact={lift:0,x:0,z:0,y:0};
export function wheelSupport(x,z,yaw,pivots,result,profiles,steer=0){
  result.height=result.pitch=result.roll=result.range=0;
  if(Math.abs(x-nearest(x))<ROAD-3||Math.abs(z-roadZ(z))<ROAD-3){
    result.wheels.fill(0);return;
  }
  const c=Math.cos(yaw),s=Math.sin(yaw);
  let front=0,rear=0,left=0,right=0,wheelbase=0,track=0;
  for(let i=0;i<pivots.length;i++){
    const p=pivots[i],wx=x+p.x*c-p.z*s,wz=z+p.x*s+p.z*c;
    const heading=yaw+(p.z<0?steer:0),sc=Math.cos(heading),ss=Math.sin(heading);
    const profile=profiles?.[i],base=profile?.radius??p.y;
    treadContact.lift=0;treadContact.x=wx;treadContact.z=wz;treadContact.y=0;
    if(profile){
      for(const [u,r] of profile.rows)supportBand(wx+sc*u,wz+ss*u,ss,sc,r,base,treadContact);
    }else supportBand(wx,wz,ss,sc,p.y,p.y,treadContact);
    const h=treadContact.lift;
    result.contacts[2*i]=treadContact.x;result.contacts[2*i+1]=treadContact.z;
    result.surface[i]=treadContact.y;result.wheels[i]=h;result.height+=h;
    if(p.z<0)front+=h;else rear+=h;
    if(p.x<0)left+=h;else right+=h;
    wheelbase+=Math.abs(p.z);track+=Math.abs(p.x);
  }
  result.range=Math.max(...result.wheels)-Math.min(...result.wheels);
  result.height/=4;result.pitch=Math.atan2(front-rear,wheelbase);result.roll=Math.atan2(right-left,track);
}
