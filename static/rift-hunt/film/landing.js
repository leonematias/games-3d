import * as T from 'three';
import {createBody} from '../../relay/body.js';
import {V,group,plane,canvas,ease,windowed} from './craft.js';
import {reach} from './cast.js';
import {manual} from './hands.js';
import {aperture} from './transit.js';

const point=o=>o.getWorldPosition(V());

// Keep a single Dante skeleton across the cut. Only triangles attached to
// the left forearm and fingers are submitted for the first-person insert.
export async function landing(scene,hands){
  const leo=await createBody('dante',{outfit:'trunks',lod:0});
  const actor=leo.root,root=group(scene),gate=aperture(root);
  const bounce=new T.PointLight(0xffdeb4,1.42,3.6);
  bounce.position.set(-1.32,1.88,1.42);root.add(bounce);
  const joint=k=>actor.getObjectByName('mixamorig'+k);
  leo.joint=joint;
  const hand=manual(leo,'Left'),elbow=joint('LeftForeArm');
  let skin;
  actor.traverse(o=>{if(o.isSkinnedMesh&&o.geometry.attributes.nail)skin=o;});
  const tone=skin.material.color.clone();
  const geo=skin.geometry,all=geo.index,idx=[];
  const limb=skin.skeleton.bones.map(b=>/Left(Hand|ForeArm)/.test(b.name));
  const part=i=>limb[geo.attributes.skinIndex.getX(i)];
  for(let i=0;i<all.count;i+=3){
    const a=all.getX(i),b=all.getX(i+1),c=all.getX(i+2);
    if(part(a)||part(b)||part(c))idx.push(a,b,c);
  }
  const arm=new T.BufferAttribute(new Uint32Array(idx),1);
  const other=[];
  actor.traverse(o=>{if(o.isMesh&&o!==skin&&o.visible)other.push(o);});
  const map=canvas(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#030305fa');g.addColorStop(1,'#03030500');c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const contact=plane(root,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),0,.034,0,1.6,1);
  contact.rotation.x=-Math.PI/2;
  const pivot=group(hands);
  function view(first){
    const parent=first?pivot:root;
    if(parent!==actor.parent){
      skin.material.color.copy(tone).multiplyScalar(first?.56:1);
      parent.add(actor);geo.setIndex(first?arm:all);
      for(const mesh of other)mesh.visible=!first;
    }
    actor.rotation.set(0,0,0);actor.position.set(0,0,0);
    root.visible=!first;pivot.visible=first;
  }
  function place(t,camera,p,ground){
    view(false);
    const z=p.z-3.75;
    root.position.set(p.x,ground(p.x,z),z);
    gate.update(t);
    actor.visible=contact.visible=t>4.22;
    const fall=ease(t,4.25,4.86),look=ease(t,5.26,6.29);
    if(actor.visible){
      leo.sample('idle',t);
      const sway=ease(t,8.19,9.03);
      const bend=.25+.71*fall-.48*look+.59*sway;
      actor.position.y=.28*(1-fall)-.24*sway;
      actor.rotation.y=-.45+.81*ease(t,5.32,7.45)-.51*ease(t,7.69,8.8);
      for(const k of ['Spine','Spine1','Spine2'])joint(k).rotateX(bend/3);
      const lift=windowed(t,5.17,5.99,6.73,7.66);
      actor.updateMatrixWorld(true);
      for(const s of [-1,1]){
        const side=s>0?'Left':'Right';
        const check=s>0?lift:0;
        reach(leo,side,[s*(.32+.16*(1-look)-.095*check),.858+.48*check,.39+.12*check],1);
      }
      const search=-.42+.78*ease(t,5.17,6.29)+.07*ease(t,6.33,7.21)-.79*ease(t,7.34,8.2);
      joint('Head').rotateX(-.63*bend+.25-.29*look+.2*lift+.08*Math.sin(t*5)).rotateY(search);
      leo.pose({blink:sway+windowed(t,4.3,4.65,5.36,5.59)+windowed(t,7.21,7.32,7.36,7.47),
        jaw:.36+.15*Math.sin(5.6*t),brow:.84,eyes:search*.95,lift:.14});
      actor.updateMatrixWorld(true);
    }
    const close=ease(t,4.24,8.65),rush=ease(t,3.7,5.2);
    const jitter=windowed(t,4.18,4.32,4.38,5.24);
    camera.position.set(1.34-1.54*ease(t,0,8.8),.88+.61*close,4.48-.36*rush-2.78*close).add(root.position);
    const target=V(0,.99+.1*rush,0).add(root.position);
    if(actor.visible)target.lerp(point(leo.head).add(V(0,-.092,0)),ease(t,4.4,6.6));
    camera.lookAt(target);
    camera.rotateZ(.025*jitter*Math.cos(t*61)-.048*close+.24*ease(t,8.18,9));
    camera.fov=44-12*close;camera.updateProjectionMatrix();
  }
  function wrist(t){
    view(true);
    const check=windowed(t,130.45,131.88,133.65,134.86);
    const reach=windowed(t,136.47,138.66,139.47,140.86);
    actor.visible=check+reach>.001;
    if(!actor.visible)return;
    pivot.position.set(0,0,0);
    leo.sample('idle',0);
    const dir=V(.93*check+.62*reach,.3+.64*reach,-.13-.64*reach).normalize();
    actor.quaternion.setFromUnitVectors(point(hand.wrist).sub(point(elbow)).normalize(),dir);
    actor.updateMatrixWorld(true);
    const turn=ease(t,132.1,133.22);
    hand.shape(.04+.42*turn+2.72*ease(t,138.08,138.83),-.66+.91*turn);
    hand.orient(V(.94,.31+.15*Math.sin(4*(t-132))*check,-.075-.79*reach),
      V(-.19,.22+.84*turn,1-.58*turn));
    const anchor=V(-.22+.147*check+.172*reach,-.56+.536*check+.376*reach,-.356-.16*reach);
    pivot.position.copy(anchor.sub(point(hand.wrist)));
  }
  return {place,wrist,hide(){pivot.visible=root.visible=false;},dispose(){
    geo.setIndex(all);
    gate.dispose();leo.dispose();contact.geometry.dispose();map.dispose();contact.material.dispose();
    pivot.removeFromParent();root.removeFromParent();
  }};
}
