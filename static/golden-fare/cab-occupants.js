import * as T from 'three';
import {clone as cloneRig} from '../castle-siege/vendor/SkeletonUtils.js';
import {mergeGeometries} from '../destructable-meshes/vendor/BufferGeometryUtils.js';

const clothing=['#5b716e','#9e5944','#4d6173','#805a57','#52644f','#8a7156'];
export const passengerCast=[1,0,2,0,1,2];
export function wardrobe(mesh,index){
  if(mesh.name==='hair_long_wavy')return index%2?'#504036':'#86503a';
  if(mesh.name==='pants_long')return ['#3d515c','#454746','#675247'][index%3];
  if(['hoodie','coverall','jacket'].includes(mesh.name))return clothing[index%clothing.length];
  return null;
}
// Bake the rig once in its authored seated pose. Only one draw call is needed per occupant.
export function seatModels(rigs){
  const paint=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  return rigs.map((src,id)=>{
    const model=cloneRig(src.scene),clip=src.animations.find(a=>a.name==='sit_idle')??rigs[1].animations.find(a=>a.name==='sit_idle');
    const mixer=new T.AnimationMixer(model);mixer.clipAction(clip).play();mixer.setTime(.26);
    model.updateMatrixWorld(true);
    const parts=[],v=new T.Vector3(),hip=model.getObjectByName('mixamorigHips').getWorldPosition(new T.Vector3());
    model.traverse(o=>{
      if(!o.isSkinnedMesh||/toolbox|wrench|clipboard/i.test(o.name))return;
      o.skeleton.update();
      const src=o.geometry,g=new T.BufferGeometry(),positions=new Float32Array(3*src.attributes.position.count);
      const colors=new Float32Array(positions.length),tint=wardrobe(o,id),color=tint?new T.Color(tint):o.material.color;
      for(let i=0;i<src.attributes.position.count;i++){
        o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld).sub(hip);
        positions.set([v.x,v.y,v.z],3*i);colors.set([color.r,color.g,color.b],3*i);
      }
      g.setAttribute('position',new T.BufferAttribute(positions,3));g.setAttribute('color',new T.BufferAttribute(colors,3));
      if(src.index)g.setIndex(src.index.clone());
      g.computeVertexNormals();const complete=g.index?g.toNonIndexed():g;parts.push(complete);
      if(complete!==g)g.dispose();
    });
    const geometry=mergeGeometries(parts);parts.forEach(g=>g.dispose());mixer.stopAllAction();mixer.uncacheRoot(model);
    const seated=new T.Mesh(geometry,paint);seated.name='Seated '+id;seated.rotation.y=Math.PI;
    seated.castShadow=true;seated.receiveShadow=true;return seated;
  });
}
