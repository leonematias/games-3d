import * as T from 'three';

const vec=()=>new T.Vector3();
const scratch=new T.Box3(),segment=new T.Box3();
const ray=new T.Ray(),a=vec(),b=vec(),c=vec(),local=vec(),temp=vec(),hit=vec(),weights=vec();

// The model faces +Z in its bind pose. Use the actual surface that stopped
// the arrow, so a thigh can shield the lungs and a closed jaw shields the throat.
function region(part,p,open){
  if(part==='torso'){
    const ribs=((p.y-1.88)/.44)**2+((p.z-.87)/.63)**2;
    return ribs<1&&Math.abs(p.x)>.2?'lungs':'body';
  }
  if(part==='eye')return p.z<2.7?'eye':'skull'; // nostrils share the dark iris material
  if(part==='mouth')return open&&Math.abs(p.x)<.185?'mouth':'skull';
  return part;
}

// Only inspect triangles close to a bolt. Blocks store their rest bounds and
// influencing joints. The union of the transformed boxes encloses every blend
// of the vertices. No per-frame collision mesh or second animation pass.
export function anatomy(rig){
  const blocks=[];
  let skeleton;
  rig.model.traverse(mesh=>{
    if(!mesh.visible||!mesh.isSkinnedMesh||!mesh.userData.region)return;
    skeleton=mesh.skeleton;
    const {attributes,index}=mesh.geometry;
    const {position,skinWeight,skinIndex}=attributes;
    const count=index?.count??position.count;
    for(let start=0;start<count;start+=288){
      const end=Math.min(count,start+288),bounds=new T.Box3(),joints=new Set();
      for(let i=start;i<end;i++){
        const vertex=index?index.getX(i):i;
        bounds.expandByPoint(local.fromBufferAttribute(position,vertex));
        for(let j=0;j<4;j++)if(skinWeight.getComponent(vertex,j)>0)joints.add(skinIndex.getComponent(vertex,j));
      }
      blocks.push({mesh,start,end,box:new T.Box3(),bounds:bounds.applyMatrix4(mesh.bindMatrix),joints:[...joints]});
    }
  });
  const matrices=skeleton.bones.map(()=>new T.Matrix4());
  const joint=name=>skeleton.bones.indexOf(rig.bones.get(name));
  const head=joint('Head'),jaw=joint('Jaw');
  function vertex(mesh,id,out){
    const {position,skinWeight,skinIndex}=mesh.geometry.attributes;
    local.fromBufferAttribute(position,id).applyMatrix4(mesh.bindMatrix);
    out.set(0,0,0);
    for(let j=0;j<4;j++){
      const w=skinWeight.getComponent(id,j);
      if(w)out.addScaledVector(temp.copy(local).applyMatrix4(matrices[skinIndex.getComponent(id,j)]),w);
    }
  }
  // Multiple flight substeps share a single rendered pose. Only refit
  // these bounds if a precision bolt gets within reach of this animal.
  let pose=-1,open;
  return (bolt,step)=>{
    if(!rig.model.visible)return;
    // Attached skinning cancels modelWorld * bindMatrixInverse. Use the
    // palette submitted to the GPU, including the additive gape and flinch.
    if(pose!==rig.poseFrame){
      pose=rig.poseFrame;
      matrices.forEach((m,i)=>m.fromArray(skeleton.boneMatrices,i*16));
      open=a.set(0,0,1).transformDirection(matrices[head]).dot(
        b.set(0,0,1).transformDirection(matrices[jaw]))<Math.cos(.2);
      for(const {box,bounds,joints} of blocks){
        box.makeEmpty();
        for(const i of joints)box.union(scratch.copy(bounds).applyMatrix4(matrices[i]));
      }
    }
    ray.direction.set(Math.sin(bolt.yaw),Math.tan(bolt.pitch),-Math.cos(bolt.yaw));
    ray.origin.copy(bolt).addScaledVector(ray.direction,-step);
    segment.makeEmpty().expandByPoint(ray.origin).expandByPoint(temp.copy(bolt));
    let nearest=step*ray.direction.length()+1e-6,result;
    ray.direction.normalize();
    for(const {mesh,start,end,box} of blocks){
      if(!box.intersectsBox(segment)||!ray.intersectsBox(box))continue;
      const {index,attributes:{position,skinIndex,skinWeight}}=mesh.geometry;
      for(let i=start;i<end;i+=3){
        const x=index?index.getX(i):i,y=index?index.getX(i+1):i+1,z=index?index.getX(i+2):i+2;
        vertex(mesh,x,a);vertex(mesh,y,b);vertex(mesh,z,c);
        if(!ray.intersectTriangle(a,b,c,false,hit))continue;
        const distance=hit.distanceTo(ray.origin);
        if(distance>nearest)continue;
        nearest=distance;
        T.Triangle.getBarycoord(hit,a,b,c,weights);
        const bind=vec().fromBufferAttribute(position,x).multiplyScalar(weights.x)
          .addScaledVector(temp.fromBufferAttribute(position,y),weights.y)
          .addScaledVector(temp.fromBufferAttribute(position,z),weights.z);
        const id=weights.x>weights.y&&weights.x>weights.z?x:weights.y>weights.z?y:z;
        let best=0;
        for(let j=1;j<4;j++)if(skinWeight.getComponent(id,j)>skinWeight.getComponent(id,best))best=j;
        const bone=skinIndex.getComponent(id,best);
        result={zone:region(mesh.userData.region,bind,open),world:hit.clone(),bind,bone};
      }
    }
    return result;
  };
}
