import * as T from 'three';

const world=bone=>bone.getWorldPosition(new T.Vector3());
function turn(bone,from,to,weight){
  const inv=bone.parent.getWorldQuaternion(new T.Quaternion()).invert();
  const rotation=new T.Quaternion().setFromUnitVectors(
    from.normalize().applyQuaternion(inv),to.normalize().applyQuaternion(inv));
  bone.quaternion.slerp(rotation.multiply(bone.quaternion),weight);
  bone.updateWorldMatrix(true,true);
}

// Solve in world coordinates so a mark can be attached to a rolling deck.
// Rotate bones only. A goal outside the reach sphere is reported, never stretched.
export function reach(end,goal,pole,weight=1,aim=null){
  if(!end?.parent?.parent||!goal?.isVector3||!pole?.isVector3)throw Error('Missing contact mark');
  const mid=end.parent,start=mid.parent;
  const a=world(start),b=world(mid),c=world(end);
  const upper=a.distanceTo(b),lower=b.distanceTo(c);
  const axis=goal.clone().sub(a);
  const d=T.MathUtils.clamp(axis.length(),Math.abs(upper-lower)+.0001,upper+lower-.0001);
  if(axis.length()<1e-6)axis.subVectors(c,a);
  axis.normalize();
  const bend=pole.clone().sub(a).projectOnPlane(axis);
  if(bend.length()<.0001)bend.copy(b).sub(a).projectOnPlane(axis);
  if(bend.length()<.0001)bend.set(Math.abs(axis.x)<.8?1:0,Math.abs(axis.x)<.8?0:1,0).projectOnPlane(axis);
  const along=(upper*upper-lower*lower+d*d)/(2*d);
  const elbow=axis.clone().multiplyScalar(along).addScaledVector(bend.normalize(),Math.sqrt(Math.max(0,upper*upper-along*along)));
  const mix=T.MathUtils.clamp(weight,0,1);
  turn(start,b.sub(a),elbow,mix);
  const newB=world(mid);
  turn(mid,world(end).sub(newB),axis.multiplyScalar(d).add(a).sub(newB),mix);
  if(aim){
    const finger=end.children.find(n=>n.name.includes('Middle1'));
    if(finger)turn(end,world(finger).sub(world(end)),aim.clone(),mix);
  }
  return world(end).distanceTo(goal);
}

export function attachProp(prop,socket){
  if(!prop?.isObject3D||!socket?.isObject3D)throw Error('Missing prop or socket');
  socket.attach(prop);
  return prop.matrixWorld.clone();
}
