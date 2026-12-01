import {mergeGeometries} from '../destructable-meshes/vendor/BufferGeometryUtils.js';

// glTF may clone a texture for each material even when the sampled image
// and the entire UV transform are identical.
function sameMap(a,b){
  if(a===b)return true;
  return !!a&&!!b&&a.source===b.source&&a.channel===b.channel&&a.mapping===b.mapping&&
    a.colorSpace===b.colorSpace&&a.flipY===b.flipY&&a.wrapS===b.wrapS&&a.wrapT===b.wrapT&&
    a.magFilter===b.magFilter&&a.minFilter===b.minFilter&&a.anisotropy===b.anisotropy&&
    a.offset.equals(b.offset)&&a.repeat.equals(b.repeat)&&a.center.equals(b.center)&&a.rotation===b.rotation;
}

// The character library exports the skin as anatomical regions that can be dressed
// separately. This game keeps each resident's outfit assembled throughout the shift.
export function prepareResident(asset){
  const palettes=[],skin=[];
  asset.scene.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    const s=o.skeleton;
    let group=palettes.findIndex(other=>s.bones.length===other.bones.length&&
      s.bones.every((bone,i)=>bone===other.bones[i]&&s.boneInverses[i].equals(other.boneInverses[i])));
    if(group<0){group=palettes.length;palettes.push(s);}
    o.userData.posePalette=group;
    if(/^BodyLow(?:_\d+)?$/.test(o.name))skin.push(o);
  });
  if(skin.length<2)return asset;
  const first=skin[0],m=first.material;
  // Keep exact authored shading, including skin color, texture and UVs. Nodes
  // with a different bind pose, parent or finish retain their original draw.
  const matching=skin.filter(o=>o.parent===first.parent&&o.userData.posePalette===first.userData.posePalette&&
    o.matrix.equals(first.matrix)&&o.bindMatrix.equals(first.bindMatrix)&&sameMap(o.material.map,m.map)&&
    o.material.color.equals(m.color)&&o.material.roughness===m.roughness&&o.material.metalness===m.metalness&&
    o.material.vertexColors===m.vertexColors&&o.material.side===m.side&&o.material.normalMap===m.normalMap);
  if(matching.length>1){
    const geometry=mergeGeometries(matching.map(o=>o.geometry));
    if(geometry){
      first.geometry=geometry;
      for(const part of matching.slice(1))part.removeFromParent();
    }
  }
  return asset;
}
