import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {TgcLoader} from '../meshviewer/tgc-loader.js';

const shapes = {
  box:new T.BoxGeometry(), orb:new T.SphereGeometry(1,16,12),
  cone:new T.ConeGeometry(1,1,12), cylinder:new T.CylinderGeometry(1,1,1,16),
  ring:new T.TorusGeometry(1,.18,8,22)
};
const materials = new Map();
function material(color,glow) {
  const key = color+glow;
  if (!materials.has(key)) materials.set(key,glow ? new T.MeshBasicMaterial({color}) : new T.MeshStandardMaterial({color,roughness:.88}));
  return materials.get(key);
}
export function group(parent,x=0,y=0,z=0) {
  const g=new T.Group(); g.position.set(x,y,z); parent.add(g); return g;
}
export function part(parent,shape,color,x,y,z,w,h,d,glow=false) {
  const mesh=new T.Mesh(shapes[shape],material(color,glow));
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);return mesh;
}
export const box=(p,c,x,y,z,w,h,d,glow)=>part(p,'box',c,x,y,z,w,h,d,glow);
export const orb=(p,c,x,y,z,w,h,d,glow)=>part(p,'orb',c,x,y,z,w,h,d,glow);
export const cone=(p,c,x,y,z,w,h,d)=>part(p,'cone',c,x,y,z,w,h,d);
export function beam(parent,color,a,b,width) {
  const start=new T.Vector3(...a),end=new T.Vector3(...b),axis=end.clone().sub(start);
  const mesh=box(parent,color,...start.addScaledVector(axis,.5).toArray(),width,axis.length(),width);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());return mesh;
}
// Collapse static kit pieces by shape and lighting. One draw handles every color in a batch.
export function batch(root) {
  root.updateWorldMatrix(true,true);
  const inv=root.matrixWorld.clone().invert(), buckets=new Map();
  root.traverse(n=>{
    if (!n.isMesh) return;
    const key=n.geometry.uuid + n.material.type;
    if (!buckets.has(key)) buckets.set(key,[]);
    buckets.get(key).push(n);
  });
  root.clear();
  for(const nodes of buckets.values()){
    const first=nodes[0], mesh=new T.InstancedMesh(first.geometry,material('#ffffff',first.material.isMeshBasicMaterial===true),nodes.length);
    nodes.forEach((node,i)=>{mesh.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inv,node.matrixWorld));mesh.setColorAt(i,node.material.color);});
    mesh.castShadow=!first.material.isMeshBasicMaterial;mesh.receiveShadow=true;mesh.computeBoundingSphere();root.add(mesh);
  }
}
export function parcel(p,x,y,z,s,color='#bb3444') {
  box(p,color,x,y+s*.5,z,s,s,s*.8);
  box(p,'#f4c45d',x,y+s*.51,z,s*.17,s*1.02,s*.82);
  box(p,'#f4c45d',x,y+s*.51,z,s*1.01,s*1.02,s*.13);
  for(const side of [-1,1])orb(p,'#efbc52',x+side*s*.13,y+s*1.07,z,s*.16,s*.075,s*.08).rotation.z=side*.4;
}
export function fir(p,x,z,h,decorated=false) {
  const g=group(p,x,0,z);
  part(g,'cylinder','#694c43',0,h*.17,0,h*.055,h*.34,h*.055);
  for(let i=0;i<4;i++){
    const r=h*(.32-i*.059),height=h*(.5-i*.054),y=h*(.33+i*.175);
    cone(g,i%2?'#2e615b':'#25534f',0,y,0,r,height,r);
    if(!decorated)cone(g,'#d4e7eb',0,y+height*.09,0,r*.88,height*.85,r*.88);
    if(decorated)for(let j=0;j<7;j++){
      const a=j*.898+i*.6;
      orb(g,['#ffd68a','#c8574f','#ffd68a'][j%3],Math.cos(a)*r*.82,y-height*.32,Math.sin(a)*r*.82,h*.022,h*.022,h*.022,true);
    }
  }
  if(decorated) star(g,0,h*1.04,0,h*.085);
  return g;
}
export function star(p,x,y,z,s){
  const g=group(p,x,y,z);
  for(let i=0;i<5;i++){
    const a=i*Math.PI*2/5;
    cone(g,'#ffe49a',Math.sin(a)*s*.45,Math.cos(a)*s*.45,0,s*.38,s*1.1,s*.18).rotation.z=-a;
  }
  return g;
}
export async function snowPines(){
  const dir='Meshes/Trees/SnowPine',xml=await fetch('/games-3d/meshes/files/'+dir+'/SnowPine-TgcScene.xml');
  if(!xml.ok)throw new Error('Snow pine unavailable');
  return (await new TgcLoader({castShadow:false}).load(await xml.text(),{xmlDir:dir})).object;
}
export async function santa(){
  const gltf=await new GLTFLoader().loadAsync('/games-3d/character/api/characters/rooftop-santa/glb');
  const root=new T.Group(), model=gltf.scene;
  root.rotation.order='YXZ';
  root.add(model); model.updateWorldMatrix(true,true);
  const bones={};
  model.traverse(n=>{if(n.isBone)bones[n.name.replace(/^mixamorig:?/,'')]=n;});
  // Dress in world-space metres, then attach to the baked rig without inheriting its bone scale.
  function mount(bone,make) {
    const anchor=new T.Group(), pos=bone.getWorldPosition(new T.Vector3());
    root.add(anchor);anchor.position.copy(pos);make(anchor);bone.attach(anchor);
  }
  mount(bones.Head,g=>{
    orb(g,'#fff0d9',0,.158,0,.126,.046,.123);
    cone(g,'#b82a3b',-.011,.237,-.008,.12,.188,.115).rotation.z=.22;
    cone(g,'#a72c3b',-.085,.28,-.015,.067,.145,.065).rotation.z=1.82;
    orb(g,'#fff5df',-.156,.251,-.015,.045,.046,.045);
    orb(g,'#fff1da',0,-.026,.088,.106,.135,.061);
    for(let i=-2;i<=2;i++)orb(g,'#f9ead5',i*.036,.009-Math.abs(i)*.007,.122-Math.abs(i)*.013,.041,.05,.038);
  });
  mount(bones.Hips,g=>{
    orb(g,'#fff1d8',0,.035,.006,.246,.042,.181);
    orb(g,'#b42e3e',0,.117,.006,.252,.11,.185);
    orb(g,'#40353b',0,.162,.013,.253,.038,.189);
    box(g,'#e5af4d',0,.162,.20,.087,.065,.021);
  });
  for(const hand of [bones.LeftHand,bones.RightHand])mount(hand,g=>orb(g,'#fff1de',0,.009,-.003,.059,.052,.058));
  mount(bones.Spine2,g=>{
    orb(g,'#9c3f3e',.052,-.065,-.19,.22,.24,.17);
    orb(g,'#ba6948',.05,.121,-.17,.088,.066,.075);
    orb(g,'#ecc672',.05,.088,-.169,.08,.02,.073);
    parcel(g,.005,.126,-.19,.105,'#488876');
  });
  const mixer=new T.AnimationMixer(model);
  const actions=new Map(gltf.animations.map(c=>[c.name,mixer.clipAction(c)]));
  let arm=bones.RightArm, forearm=bones.RightForeArm, hand=bones.RightHand;
  const inverseParent=new T.Quaternion(),identity=new T.Quaternion(),up=new T.Vector3(0,1,0);
  const parentQ=new T.Quaternion(),rotation=new T.Quaternion();
  const shoulder=new T.Vector3(),elbow=new T.Vector3(),wrist=new T.Vector3(),mouth=new T.Vector3();
  const grip=new T.Vector3(),rest=new T.Vector3();
  const direction=new T.Vector3(),bend=new T.Vector3(),goalHand=new T.Vector3(),goalElbow=new T.Vector3();
  const oldDir=new T.Vector3(),newDir=new T.Vector3(),offset=new T.Vector3();
  let snack=null,posed=false;
  function pointBone(bone,child,target){
    bone.getWorldPosition(oldDir);
    newDir.copy(target).sub(oldDir).normalize();
    child.getWorldPosition(offset);oldDir.subVectors(offset,oldDir).normalize();
    rotation.setFromUnitVectors(oldDir,newDir);
    bone.parent.getWorldQuaternion(parentQ);
    rotation.premultiply(inverseParent.copy(parentQ).invert()).multiply(parentQ);
    bone.quaternion.premultiply(rotation);
  }
  function poseSnack(){
    const {item,drink,f,origin}=snack;
    // Reach with the arm facing the camera so the cup and wrist stay visible on either side of the room.
    const right=Math.sin(root.rotation.y)>=0,side=right?-1:1;
    arm=right?bones.RightArm:bones.LeftArm;forearm=right?bones.RightForeArm:bones.LeftForeArm;
    hand=right?bones.RightHand:bones.LeftHand;
    const lean=T.MathUtils.smoothstep(f,0,.25)*(1-T.MathUtils.smoothstep(f,.30,.58));
    root.rotation.x=.17*lean;
    arm.getWorldPosition(shoulder);forearm.getWorldPosition(elbow);hand.getWorldPosition(wrist);
    const upper=shoulder.distanceTo(elbow),lower=elbow.distanceTo(wrist);
    const lift=T.MathUtils.smoothstep(f,.25,.56)*(1-T.MathUtils.smoothstep(f,.72,.96));
    bones.Head.getWorldPosition(mouth);root.worldToLocal(mouth);
    mouth.add(offset.set(side*.105,drink?-.118:-.058,drink?.204:.146));root.localToWorld(mouth);
    const tip=drink?-.98*T.MathUtils.smoothstep(f,.39,.59)*(1-T.MathUtils.smoothstep(f,.70,.86)):.65*lift;
    item.quaternion.setFromAxisAngle(up,root.rotation.y);item.rotateX(tip);
    offset.set(-side*.035,drink?-.17:.02,.05).applyQuaternion(item.quaternion);
    grip.copy(origin).sub(offset);rest.copy(wrist);
    goalHand.copy(rest).lerp(grip,T.MathUtils.smoothstep(f,0,.25)).lerp(mouth,lift);
    // First lift the upright glass, then tip it. The base radius also needs clearance as it rotates.
    const baseY=origin.y+.15*Math.abs(Math.sin(tip))+.095*lift;
    if(drink&&f>=.25)goalHand.y=Math.max(goalHand.y,baseY-offset.y);
    if(!drink&&f>.78)goalHand.lerp(rest,T.MathUtils.smoothstep(f,.78,1));
    direction.subVectors(goalHand,shoulder);
    const reach=T.MathUtils.clamp(direction.length(),Math.abs(upper-lower)+.001,upper+lower-.001);
    direction.normalize();goalHand.copy(shoulder).addScaledVector(direction,reach);
    bend.set(side*.56,.67,.19);root.localToWorld(bend);bend.sub(shoulder);
    bend.addScaledVector(direction,-bend.dot(direction)).normalize();
    const along=(upper*upper-lower*lower+reach*reach)/(2*reach);
    goalElbow.copy(shoulder).addScaledVector(direction,along).addScaledVector(bend,Math.sqrt(Math.max(0,upper*upper-along*along)));
    savedArmBuffer.copy(arm.quaternion);savedForearmBuffer.copy(forearm.quaternion);posed=true;
    pointBone(arm,forearm,goalElbow);pointBone(forearm,hand,goalHand);
    hand.getWorldPosition(wrist);

    offset.set(-side*.035,drink?-.17:.02,.05).applyQuaternion(item.quaternion);
    item.position.copy(wrist).add(offset);
    if(drink){
      item.position.y=Math.max(item.position.y,baseY);
      const putBack=T.MathUtils.smoothstep(f,.76,.96);
      item.position.lerp(origin,putBack);
      item.quaternion.slerp(identity,putBack);
    }
  }
  const savedArmBuffer=new T.Quaternion(),savedForearmBuffer=new T.Quaternion();
  let active;
  return {root,play(name){
    const next=actions.get(name)||actions.get('idle');if(next===active)return;
    if(active)active.fadeOut(.12);
    next.reset().fadeIn(.12).play();active=next;
  },holdSnack(item,drink,f,origin){snack=item?{item,drink,f,origin}:null;if(!item)root.rotation.x=0;},update(dt){
    if(posed){arm.quaternion.copy(savedArmBuffer);forearm.quaternion.copy(savedForearmBuffer);posed=false;}
    mixer.update(dt);if(snack)poseSnack();
  }};
}
