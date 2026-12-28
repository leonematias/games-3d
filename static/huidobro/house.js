import {upstairs} from './upstairs.js';
import * as T from 'three';
import {box,group,cyl,mesh,oval,rod,tube,pi,maps,bake,white,iron,brass,V} from '../navidad/mesh.js';
import {living} from './living.js';
import {kitchen} from './kitchen.js';
import {bathroom} from './bathroom.js';
import {office} from './office.js';
import {rearOffset} from './walk.js';
import {hall} from './hall.js';

// Draw the joints into the tile before upload. They share the floor's depth
// and mipmaps, including at crossings and at grazing angles.
export function grout(map,color,xs,ys,dx,dy=dx){
  const {width,height}=map.image;
  const tile=document.createElement('canvas');
  tile.width=width;tile.height=height;
  const ctx=tile.getContext('2d');
  ctx.drawImage(map.image,0,0);
  ctx.scale(width,height);
  ctx.fillStyle=color;
  for(const x of xs)ctx.fillRect(x-dx/2,0,dx,1);
  for(const y of ys)ctx.fillRect(0,y-dy/2,1,dy);
  map.image=tile;
  map.needsUpdate=true;
}

async function materials(path) {
  const loader=new T.TextureLoader();
  const names=await (await fetch(path+'index.json')).json();
  await Promise.all(names.map(async key=>{
    const map=await loader.loadAsync(path+key+'.jpg');
    map.colorSpace=T.SRGBColorSpace;
    map.wrapS=map.wrapT=key==='tile'?T.RepeatWrapping:T.MirroredRepeatWrapping;
    map.anisotropy=4;
    maps[key]=map;
  }));
}

export async function build(scene) {
  const path='/games-3d/static/huidobro/maps/';
  await Promise.all([materials(path),materials(path+'kitchen/'),materials(path+'yard/'),materials(path+'rooms/'),materials(path+'upstairs/'),materials(path+'suite/')]);
  grout(maps.slate,'#96897c',[0,.5,1],[.25,.75],.004/.8);
  grout(maps.sanded,'#ede4d7',[0,1],[0,1],.004/.45,.004/.9);
  grout(maps.pearl,'#aa9e91',[0,1],[0,1],.009);
  const rooms=Array.from({length:6},()=>group(scene));
  living(rooms[0]);
  hall(rooms[1]);
  kitchen(group(rooms[2],rearOffset));
  bathroom(rooms[3]);
  office(rooms[4]);
  upstairs(rooms[5]);
  rooms.forEach(bake);
  return rooms;
}

// Regular sampling on large surfaces gives the offline lights enough resolution
// for chair legs and trim. Furniture uses its own, coarser bevel topology.
export function sheet(g,c,x,y,z,w,h,yaw=0,pitch=0,u=1,v=1,step=.078){
  const geo=new T.PlaneGeometry(w,h,Math.ceil(w/step),c.isMeshBasicMaterial?3:Math.ceil(h/step));
  const uv=geo.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,u*uv.getX(i),v*uv.getY(i));
  const o=mesh(g,geo,c,x,y,z);
  o.rotation.set(pitch,yaw,0,'YXZ');
  return o;
}

export function soft(g,c,x,y,z,w,h,d,r=.015,puff=0){
  const n=s=>Math.max(3,Math.ceil(s/.11)+2);
  const geo=new T.BoxGeometry(w,h,d,n(w),n(h),n(d)),p=geo.attributes.position;
  const limit=V(w/2-r,h/2-r,d/2-r),lo=limit.clone().negate();
  for(let i=0;i<p.count;i++){
    const v=V().fromBufferAttribute(p,i),q=v.clone().clamp(lo,limit);
    const normal=v.clone().sub(q).normalize();
    const bulge=puff*(1-(q.x/limit.x)**2)*(1-(q.y/limit.y)**2);
    v.copy(q).addScaledVector(normal,r+bulge);
    p.setXYZ(i,v.x,v.y,v.z);
  }
  geo.computeVertexNormals();
  return mesh(g,geo,c,x,y,z);
}

export function curtain(g,key,x,y,z,w,h,yaw){
  const mat=new T.MeshBasicMaterial({map:maps[key],color:new T.Color().setScalar(1.31)});
  const fabric=sheet(g,mat,x,y,z,w,h,yaw,0,1,1,.018);
  const p=fabric.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const t=p.getX(i)*46;
    p.setXYZ(i,p.getX(i),p.getY(i)+.011*Math.sin(t*.5),.027*Math.sin(t)+.01*Math.cos(t*1.7));
  }
  fabric.geometry.computeVertexNormals();
  box(g,white,x, y+h/2+.095,z,Math.abs(yaw)<.01?w+.04:.13,.19,Math.abs(yaw)<.01?.13:w+.04);
}

export function fan(g,x,z,pale=false){
  const a=group(g,x,2.67,z),c=pale?white:iron;
  cyl(a,c,0,.302,0,.065,.05);
  cyl(a,c,0,.16,0,.013,.29);
  cyl(a,c,0,0,0,.125,.106);
  cyl(a,pale?white:brass,0,-.035,0,.129,.016);
  oval(a,new T.MeshBasicMaterial({color:pale?0xdad6c9:0xfffdf5}),0,-.131,0,.094,.104,.094);
  for(let i=0;i<4;i++){
    const blade=group(a);
    blade.rotation.y=pi*i/2+.46;
    rod(blade,c,[.1,0,0],[.235,0,0],.018);
    soft(blade,pale?white:'oak',.437,0,0,.52,.022,.133,.01);
    if(!pale)box(blade,0xe4c699,.477,-.012,0,.364,.004,.075);
  }
  if(!pale)for(const s of [-1,1]){
    cyl(a,brass,s*.099,-.36,0,.002,.68);
    oval(a,0x63331e,s*.099,-.7,0,.01,.027,.01);
  }
}

export function hat(g,x,y,z){
  const h=group(g,x,y,z);
  oval(h,white,0,0,0,.139,.037,.098);
  const red=0xd00c28;
  rod(h,red,[0,.015,0],[.044,.164,-.026],.114,.066);
  oval(h,red,.05,.154,-.026,.075,.061,.062);
  rod(h,red,[.055,.154,-.026],[.145,.078,-.041],.061,.012);
  oval(h,white,.148,.073,-.041,.041,.044,.042);
}

export function bag(g,x,y,z,c){
  const a=group(g,x,y,z);
  box(a,c,0,.15,0,.31,.3,.138);
  box(a,0x463121,0,.302,0,.301,.004,.13);
  for(const s of [-1,1])tube(a,c,[[-.09,.296,.057*s],[-.06,.37,.057*s],[.06,.37,.057*s],[.09,.296,.057*s]],.006);
  return a;
}

export function picture(g,key,x,y,z,w,h,yaw){
  const a=group(g,x,y,z);a.rotation.y=yaw;
  box(a,'oak',0,0,0,w+.054,h+.054,.036);
  sheet(a,key,0,0,.023,w,h);
}
