import * as T from 'three';
import {handFrames} from '../../relay/tailoring.js';
import {V} from './craft.js';

const at=node=>node.getWorldPosition(V());
const quat=()=>new T.Quaternion();
function basis(forward,back){
  const y=forward.clone().normalize(),x=y.clone().cross(back).normalize();
  return quat().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,x.clone().cross(y)));
}

// Work in a palm frame so the same targets apply to either character rig.
// Forward follows the middle metacarpal. Back points away from the palm.
export function manual(actor,side){
  const joint=name=>actor.root.getObjectByName('mixamorig'+side+'Hand'+name);
  const wrist=joint(''),tip=joint('Index3');
  const {fingers,sign}=handFrames(k=>actor.root.getObjectByName('mixamorig'+k)).find(f=>f.side===side);
  const forward=at(joint('Middle1')).sub(at(wrist));
  const back=at(joint('Index1')).sub(at(joint('Pinky1'))).cross(forward).multiplyScalar(sign);
  const bind=basis(forward,back).invert().multiply(wrist.getWorldQuaternion(quat()));
  function shape(curl,spread=1,index=curl){
    for(const f of fingers){
      const {joint,rest,tuck,axis,angle,digit}=f;
      joint.quaternion.copy(rest);
      if(tuck)joint.rotateOnAxis(f.spread,tuck*spread);
      const flex=digit==='Index'?index:curl;
      joint.rotateOnAxis(axis,angle*(flex-.78));
    }
  }
  function orient(dir,normal,weight=1){
    const world=basis(dir,normal).multiply(bind);
    wrist.quaternion.slerp(wrist.parent.getWorldQuaternion(quat()).invert().multiply(world),weight);
    wrist.updateMatrixWorld(true);
  }
  function press(point,dir,weight){
    if(weight<=0)return;
    shape(2.6*weight,.7,.48);
    const target=point.clone().addScaledVector(dir.clone().normalize(),-.176);
    actor.grip(side,target.clone(),weight);
    orient(dir,V(0,1,0),weight);
    // Correct for finger length and any change of angle at the last joint.
    if(weight>.99){
      const pad=tip.localToWorld(V(0,.018,0)).add(V(0,-.008,0));
      actor.grip(side,at(wrist).add(point.clone().sub(pad)));
      orient(dir,V(0,1,0));
    }
  }
  return {shape,orient,press,wrist};
}
