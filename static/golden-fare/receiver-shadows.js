import * as T from 'three';
import {BLOCK,EDGE} from './streets.js';
import {carShadow} from './contact-shadows.js';

// Fit the underbody decal directly to the receiving sidewalk triangles. The
// broad mask can span the gutter even when all four wheels are on level ground.
export function makeReceiverShadows(scene) {
  const geometry=new T.BufferGeometry(),mesh=new T.Mesh(geometry,carShadow);
  mesh.name='Curb underbody shadows';mesh.frustumCulled=false;mesh.renderOrder=-1;scene.add(mesh);
  geometry.boundingSphere=new T.Sphere(new T.Vector3(),EDGE*1.6);
  const bins=new Map(),a=[],b=[],floor=[[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]];
  let positions,uvs,count=0,visit=0;
  function reserve(size) {
    if(positions?.count>=size)return;
    const n=Math.max(768,size,2*(positions?.count||0));
    const p=new T.Float32BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
    const t=new T.Float32BufferAttribute(new Float32Array(n*2),2).setUsage(T.DynamicDrawUsage);
    if(count){p.array.set(positions.array.subarray(0,count*3));t.array.set(uvs.array.subarray(0,count*2));}
    positions=p;uvs=t;geometry.setAttribute('position',p);geometry.setAttribute('uv',t);
  }
  reserve(768);
  for(let i=0;i<9;i++){a.push(new T.Vector3());b.push(new T.Vector3());}
  function initialize(){
    const receiver=scene.getObjectByName('Sidewalks and curb returns');
    if(!receiver)return;
    const geo=receiver.geometry,p=geo.attributes.position,id=geo.index.array;
    for(let k=0;k<id.length;k+=3){
      const points=[0,1,2].map(i=>new T.Vector3().fromBufferAttribute(p,id[k+i]));
      const [v,w,t]=points;
      if((w.z-v.z)*(t.x-v.x)-(w.x-v.x)*(t.z-v.z)<1e-8)continue;
      const low=new T.Vector3().copy(v).min(w).min(t),high=new T.Vector3().copy(v).max(w).max(t);
      const face={points,visit:0};
      for(let x=Math.floor(low.x/4);x<=Math.floor(high.x/4);x++)for(let z=Math.floor(low.z/4);z<=Math.floor(high.z/4);z++){
        const key=x*32+z;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(face);
      }
    }
  }
  function clip(src,dst,n,axis,bound,sign){
    let used=0,last=src[n-1],ld=(last[axis]-bound)*sign;
    for(let i=0;i<n;i++){
      const next=src[i],d=(next[axis]-bound)*sign;
      if((ld<0)!==(d<0))dst[used++].copy(last).lerp(next,ld/(ld-d));
      if(d>=0)dst[used++].copy(next);
      last=next;ld=d;
    }
    return used;
  }
  return {
    begin(){count=0;},
    add(frame,footprint,yaw){
      if(!bins.size)initialize();
      const f=footprint.elements,cs=Math.cos(yaw),sn=Math.sin(yaw);
      const cx=frame.elements[12]+cs*f[12]-sn*f[14],cz=frame.elements[14]+sn*f[12]+cs*f[14];
      const width=f[0],length=f[10],rx=(Math.abs(cs)*width+Math.abs(sn)*length)/2,rz=(Math.abs(sn)*width+Math.abs(cs)*length)/2;
      function vertex(u,h,v){
        const x=(u-.5)*width,z=(.5-v)*length;
        positions.setXYZ(count,cx+cs*x-sn*z,h,cz+sn*x+cs*z);uvs.setXY(count++,u,v);
      }
      reserve(count+6);
      for(const [u,v] of floor)vertex(u,.006,v);
      for(let i=Math.floor((cx-rx)/BLOCK);i<=Math.floor((cx+rx)/BLOCK);i++)
        for(let j=Math.floor((cz-rz)/BLOCK);j<=Math.floor((cz+rz)/BLOCK);j++){
          const ox=(i+.5)*BLOCK,oz=(j+.5)*BLOCK,stamp=++visit;
          if(Math.abs(ox)>=EDGE||Math.abs(oz)>=EDGE)continue;
          for(let ix=Math.floor((cx-rx-ox)/4);ix<=Math.floor((cx+rx-ox)/4);ix++)
            for(let iz=Math.floor((cz-rz-oz)/4);iz<=Math.floor((cz+rz-oz)/4);iz++){
              for(const face of bins.get(ix*32+iz)||[]){
                if(face.visit===stamp)continue;face.visit=stamp;
                for(let k=0;k<3;k++){
                  const p=face.points[k],dx=p.x+ox-cx,dz=p.z+oz-cz;
                  a[k].set(.5+(dx*cs+dz*sn)/width,p.y+.008,.5-(-dx*sn+dz*cs)/length);
                }
                let n=clip(a,b,3,'x',0,1);if(n<3)continue;
                n=clip(b,a,n,'x',1,-1);if(n<3)continue;
                n=clip(a,b,n,'z',0,1);if(n<3)continue;
                n=clip(b,a,n,'z',1,-1);if(n<3)continue;
                reserve(count+(n-2)*3);
                for(let k=1;k<n-1;k++){
                  vertex(a[0].x,a[0].y,a[0].z);vertex(a[k].x,a[k].y,a[k].z);vertex(a[k+1].x,a[k+1].y,a[k+1].z);
                }
              }
            }
        }
    },
    end(){
      geometry.setDrawRange(0,count);mesh.visible=count>0;
      if(count){positions.updateRange.count=count*3;uvs.updateRange.count=count*2;positions.needsUpdate=true;uvs.needsUpdate=true;}
    }
  };
}
