import * as T from 'three';
import {GLTFLoader} from '../castle-siege/vendor/GLTFLoader.js';

const loader=new GLTFLoader();
export async function coastalModel(name){
  const {scene}=await loader.loadAsync('/games-3d/static/golden-fare/assets/'+name+'.glb');
  scene.traverse(part=>{
    if(!part.isMesh)return;
    // Preserve the source library's matte paint and paint-map filtering.
    const original=part.material;
    const material=new T.MeshLambertMaterial({map:original.map});
    material.name=original.name;material.userData.tgc={name:original.name};
    material.map.anisotropy=6;part.material=material;part.castShadow=true;part.receiveShadow=true;
    original.dispose();
  });
  return scene;
}
