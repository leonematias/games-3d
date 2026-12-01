import * as T from 'three';

// Real car bodies remain rigid on their bogies. Only the original ribbed bellows
// interpolate the neighboring car transforms, keeping both folds closed in curves.
export function tramConsist(model){
  const train=new T.Group();train.name='Northline elevated train';
  // The asynchronously loaded train has no track pose until the first district update.
  train.visible=false;
  const coaches=[-1,0,1].map((side,i)=>{
    const bone=new T.Bone();bone.name='Northline coach '+(i+1);
    // Measured at the six wheelsets in the shared CityTram model.
    bone.userData.offset=side*11.08;bone.userData.halfAxle=.97;
    bone.position.x=bone.userData.offset;train.add(bone);return bone;
  });
  train.updateMatrixWorld(true);const skeleton=new T.Skeleton(coaches);
  model.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(model),mid=bounds.getCenter(new T.Vector3());
  const scale=32/(bounds.max.x-bounds.min.x);
  model.traverse(source=>{
    if(!source.isMesh)return;
    const geometry=source.geometry.clone().applyMatrix4(source.matrixWorld);
    geometry.translate(-mid.x,-bounds.min.y,-mid.z);geometry.scale(scale,scale,scale);
    const position=geometry.getAttribute('position');
    const index=new Uint16Array(position.count*4),weight=new Float32Array(position.count*4);
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),outer=T.MathUtils.clamp((Math.abs(x)-4.59)/1.60,0,1);
      index[i*4]=1;index[i*4+1]=x<0?0:2;weight[i*4]=1-outer;weight[i*4+1]=outer;
    }
    geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(index,4));
    geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weight,4));
    const skin=new T.SkinnedMesh(geometry,source.material);skin.castShadow=true;skin.receiveShadow=true;
    skin.boundingSphere=new T.Sphere(new T.Vector3(0,2.0,0),18.5);
    train.add(skin);skin.bind(skeleton,new T.Matrix4());
  });
  return {train,coaches,skeleton};
}
