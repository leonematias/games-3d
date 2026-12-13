import * as T from 'three';
import {canvasTexture} from './city.js';

// Local contact under furniture and shoes keeps the floor grounded without rendering a second scene.
export function studioShadows(scene,obstacles){
  const map=canvasTexture(64,64,c=>{
    const gradient=c.createRadialGradient(32,32,3,32,32,31);
    gradient.addColorStop(0,'rgba(21,27,31,.52)');gradient.addColorStop(.6,'rgba(21,27,31,.24)');
    gradient.addColorStop(1,'rgba(21,27,31,0)');c.fillStyle=gradient;c.fillRect(0,0,64,64);
  });
  const geo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
  const pads=new T.InstancedMesh(geo,mat,obstacles.length+3),matrix=new T.Matrix4();
  function place(i,x,z,w,d){pads.setMatrixAt(i,matrix.makeScale(w,1,d).setPosition(x,.012,z));}
  obstacles.forEach((b,i)=>place(i,b.x,b.z,b.w+1.05,b.d+.85));
  pads.frustumCulled=false;pads.renderOrder=1;scene.add(pads);
  return (p,guards)=>{
    place(obstacles.length,p.x,p.z,1.11,.83);
    guards.forEach((g,i)=>place(obstacles.length+i+1,g.pose.x,g.pose.z,.98,.76));
    pads.instanceMatrix.needsUpdate=true;
  };
}
