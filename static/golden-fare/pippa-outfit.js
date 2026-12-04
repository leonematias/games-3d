import * as T from 'three';
import {batch,mesh} from './mesh-parts.js';

// Dress just this rig. UVs follow the jacket's bind pose, so its broad bands
// bend with the arms. The other residents keep their shared meshes and materials.
export function dressPippa(actor){
  const root=actor.pivot;
  root.name='Pippa';root.visible=false;
  const cloth=color=>new T.MeshStandardMaterial({color,roughness:.82,side:T.DoubleSide});
  const stripes=new T.DataTexture(new Uint8Array([197,20,80,255,255,244,210,255]),1,2);
  stripes.colorSpace=T.SRGBColorSpace;stripes.wrapT=T.RepeatWrapping;
  stripes.minFilter=T.NearestMipmapLinearFilter;stripes.generateMipmaps=true;stripes.needsUpdate=true;
  const jacket=cloth('#ffffff');jacket.map=stripes;
  root.traverse(o=>{
    if(!o.isMesh)return;
    if(['jacket','shirt_short'].includes(o.name)){
      o.material=jacket;o.geometry=o.geometry.clone();
      const p=o.geometry.getAttribute('position'),uv=new Float32Array(p.count*2);
      for(let i=0;i<p.count;i++)uv[i*2+1]=(p.getY(i)-.89)/.142;
      o.geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
    }
    if(o.name==='pants_long')o.material=cloth('#243454');
    if(o.name==='boots_low')o.material=cloth('#05dace');
    if(o.name==='boots_low_sole')o.material=cloth('#fff5df');
  });
  const hat=new T.Group(),sun=cloth('#ffca16'),band=cloth('#c51450'),white=cloth('#fffbee');
  const profile=[[.13,0],[.203,-.019],[.246,-.012],[.249,-.004],[.201,-.009],
    [.137,.014],[.13,.115],[.119,.137],[.093,.147],[0,.149]];
  mesh(hat,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),48),sun);
  mesh(hat,new T.CylinderGeometry(.136,.139,.039,48,1,true),band,0,.042,0);
  const bloom=new T.Group();hat.add(bloom);bloom.rotation.y=.72;bloom.position.set(.094,.056,.108);
  for(let i=0;i<9;i++){
    const a=i*2*Math.PI/9;
    const petal=mesh(bloom,new T.SphereGeometry(1,10,6),white,.026*Math.sin(a),.026*Math.cos(a),.002);
    petal.scale.set(.011,.023,.005);petal.rotation.z=-a;
  }
  mesh(bloom,new T.SphereGeometry(.014,14,8),sun,0,0,.009);
  batch(hat);hat.position.set(0,1.614,.037);hat.rotation.z=-.055;
  const head=root.getObjectByName('mixamorigHead'),skin=root.getObjectByName('hair_long_wavy').skeleton;
  hat.applyMatrix4(skin.boneInverses[skin.bones.indexOf(head)]);
  head.add(hat);
}
