import * as T from 'three';
import {buildings} from './lantern-key.js';

export function backlotStreet(group,world,{block,tube,sign,strut}){
  const steel='#40575b',stone='#c7bba4',ochre='#ac794f',grass='#738759',plants=[];
  function footprint(x,z,w,d){world.solids.push({x,z,w,d,kind:'fixture'});}
  for(const b of buildings){
    const front=b.z+25.5;
    for(const side of [-1,1]){
      const x=b.x+side*17.4;
      block(x,.23,front,4.6,.42,1.72,stone);block(x,.46,front,4.28,.10,1.48,grass);
      footprint(x,front,4.6,1.72);plants.push([x,front,b.index+side]);
      for(const offset of [-1,1])block(x+side*5.3+offset*.72,.34,front,.15,.62,.59,steel);
      for(const z of [-.22,0,.22])block(x+side*5.3,.64,front+z,2.18,.12,.18,ochre);
      footprint(x+side*5.3,front,2.18,.60);
    }
    tube(b.x-7.4,2.12,front,.085,.13,4.22,steel);
    block(b.x-7.4,4.07,front,.84,.21,.61,steel);
    block(b.x-7.4,3.95,front,.73,.08,.51,'#ffe4ae');
    footprint(b.x-7.4,front,.28,.28);
    for(const side of [-1,1])for(const edge of [-1,1]){
      const dz=b.z+edge*24.5;block(b.x+side*15,.15,dz,18,.27,.18,stone);
    }
  }
  // A false-front street beside the water tower. From behind, the taxi sees its timber braces.
  for(const [i,offset] of [-13,0,13].entries()){
    const x=-396+offset,z=21,h=[6.6,8.8,7.3][i],coat=['#a56951','#b39666','#7d928b'][i];
    block(x,h/2,z,11.9,h,.48,coat);
    footprint(x,z,12,1.0);
    block(x,h,z,12.5,.45,.85,stone);
    for(const s of [-1,1]){
      block(x+s*3.6,2.2,z-.29,2.9,2.45,.14,'#4e6366');
      block(x+s*3.6,3.55,z-.48,3.3,.22,.71,stone);
      strut([x+s*4,h-.6,z+.25],[x+s*4,.12,z+4.3],.12,ochre);
      footprint(x+s*4,z+2,.35,4.5);
    }
    block(x,1.53,z-.31,1.65,3.08,.12,steel);
    const board=sign(['PALOMA PRINT','CINEMA','TELEGRAPH'][i],x,h-1.05,z-.28,8.3,1.29,coat);
    board.rotation.y=Math.PI;
  }
  const matrix=new T.Object3D(),grove=new T.Group();grove.name='Studio street trees';
  for(const {g,m} of world.streetTrees[0]){
    const crowns=new T.InstancedMesh(g,m,plants.length);
    plants.forEach(([x,z,seed],i)=>{
      matrix.position.set(x,.48,z);matrix.rotation.y=seed*1.6;matrix.scale.setScalar(5.15+(i%3)*.48);matrix.updateMatrix();
      crowns.setMatrixAt(i,matrix.matrix);
    });
    crowns.castShadow=crowns.receiveShadow=true;grove.add(crowns);
  }
  return grove;
}
