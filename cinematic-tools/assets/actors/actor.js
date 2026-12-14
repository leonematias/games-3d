import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {articulation} from './articulation.mjs';
import {reach} from './contact.js';
import {cast,clips,clamp,mouthAt,performanceAt} from './performance.mjs';

// No editor imports, scene cache, creator config or shared GLTF objects.
// Parse a new response per instance. Only the browser HTTP cache may reuse bytes.
export async function loadDigitalActor(id,{portrait=true,finish=null}={}){
  if(!Object.hasOwn(cast,id))throw Error('Unapproved casting ID');
  const response=await fetch('/games-3d/character/api/characters/'+id+'/glb',{method:'GET'});
  if(!response.ok)throw Error('Character unavailable · '+response.status);
  const bytes=await response.arrayBuffer();
  const loader=new GLTFLoader();
  const gltf=await loader.parseAsync(bytes,'');
  const root=gltf.scene;
  const rig=part=>root.getObjectByName('mixamorig'+part);
  const head=rig('Head'),chest=rig('Spine2');
  const mixer=new T.AnimationMixer(root);
  const available=gltf.animations.filter(c=>clips.includes(c.name));
  if(!head||!chest||!available.some(c=>c.name==='idle'))throw Error('Unsupported humanoid rig');
  const actions=new Map(available.map(c=>[c.name,mixer.clipAction(c)]));
  // Keep the idle feet, hips, head and spine at full weight during dialogue.
  // Only arms crossfade. Both idle actions use the same duration and phase.
  function mask(name,arms){
    const clip=available.find(c=>c.name===name);
    if(!clip)return null;
    const tracks=clip.tracks.filter(t=>/(Left|Right)(Shoulder|Arm|ForeArm|Hand)/.test(t.name)===arms);
    return mixer.clipAction(new T.AnimationClip(name+'-layer',clip.duration,tracks));
  }
  const upper=mask('talk',true),rest=mask('idle',false);
  const face=facialRig(root,id);
  const original=new Map();
  const sockets={head,left:rig('LeftHand'),right:rig('RightHand'),leftFoot:rig('LeftFoot'),rightFoot:rig('RightFoot')};
  const spine=rig('Spine1'),neck=rig('Neck');
  const shoulders=['Left','Right'].map(side=>rig(side+'Shoulder')).filter(Boolean);
  const controlled=[head,chest,spine,neck,...shoulders].filter(Boolean);
  for(const [name,bone] of Object.entries(sockets)){
    if(name!=='head'&&bone?.parent?.parent)controlled.push(bone,bone.parent,bone.parent.parent);
  }
  root.traverse(node=>{
    if(!node.isMesh)return;
    if(/^(hoe_|medkit_|energy_pistol_|tablet_|climbing_rope_)/.test(node.name))node.visible=false;
    if(node.material?.name==='eye_highlight'){
      node.material.emissive?.setRGB(1.2,1.38,1.5);
      node.material.side=T.DoubleSide;
    }
    else if(node.material?.name?.startsWith('eye_')){
      node.material.emissive?.copy(node.material.color).multiplyScalar(.13);
    }
    node.castShadow=true;
    node.receiveShadow=true;
  });
  // A fitted flight-suit collar hides the low-poly neck seam during turns.
  let collar,liner,neckline,originalNeckline,wasBase=false;
  if(id==='station-pilot'){
    const profile=[[.129,1.471],[.123,1.493],[.107,1.508],[.099,1.514],
      [.098,1.524],[.095,1.527],[.077,1.526],[.067,1.524],[.054,1.522],[.038,1.516]];
    collar=new T.Mesh(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),48),
      new T.MeshStandardMaterial({color:0x263c56,roughness:.61,side:T.DoubleSide}));
    collar.geometry.scale(1,1,1.16);
    collar.geometry.translate(0,0,.035);
    let skeleton,skin;
    root.traverse(o=>{
      if(o.skeleton?.bones.includes(chest))skeleton=o.skeleton;
      if(o.material?.name==='cloth_coverall')neckline=o.geometry.attributes.position;
      if(o.material?.name==='skin_neck')skin=o.material.color;
    });
    originalNeckline=neckline?.clone();
    wasBase=true;
    if(!skeleton)throw Error('Missing flight suit skeleton');
    collar.geometry.applyMatrix4(skeleton.boneInverses[skeleton.bones.indexOf(chest)]);
    liner=new T.Mesh(new T.CylinderGeometry(.044,.055,.066,32),
      new T.MeshStandardMaterial({color:skin,roughness:.83}));
    liner.geometry.translate(0,1.526,.032);
    liner.geometry.applyMatrix4(skeleton.boneInverses[skeleton.bones.indexOf(chest)]);
    collar.add(liner);
    collar.name='flight_collar';
    chest.add(collar);
  }
  const detail=portrait?(await import('./faces/index.js')).portraitFace(root,id,head,finish):null;
  const accessories=[];
  root.traverse(node=>{
    if(node.isMesh&&/^(helmet_sci_visor|headset|wide_brim_hat|bandana)$/.test(node.name))accessories.push(node);
  });
  const asset=cast[id];
  const idle=actions.get('idle').play();
  let last=idle,disposed=false,legacyPosed=false;
  function pose(t,options={}){
    if(disposed)throw Error('Actor has been released');
    if(!Number.isFinite(t)||t<0)throw Error('Bad performance time');
    const {body='idle',yaw=0,voice=0,visemes=[],clipWeight=1}=options;
    const layered=body==='talk'&&options.gesture!==undefined&&upper;
    const action=layered?upper:actions.get(body);
    if(!action)throw Error('Missing animation '+body);
    // Restore unlayered bone orientations even when the mixer skips unchanged
    // tracks on a repeated seek. Never integrate against the previous pose.
    for(const [bone,q] of original)bone.quaternion.copy(q);
    if(last!==action&&last!==idle)last.stop();
    const weight=action===idle?0:clamp(clipWeight);
    idle.setEffectiveWeight(1-weight);
    if(layered)rest.play().setEffectiveWeight(weight);
    else rest.stop();
    if(action!==idle)action.play().setEffectiveWeight(weight);
    last=action;
    mixer.setTime(t+asset.phase);
    for(const bone of controlled){
      if(!original.has(bone))original.set(bone,bone.quaternion.clone());
      else original.get(bone).copy(bone.quaternion);
    }
    root.rotation.y=yaw;
    for(const item of accessories)item.visible=!options.hideHeadwear;
    const state=performanceAt(t,{...options,phase:asset.phase});
    if(options.flinch!==undefined){
      state.breath*=1-options.still;
      state.brow+=options.flinch*.003-options.resolve*.002;
      state.tilt+=options.struggle*.003-options.resolve*.004;
      state.smile-=options.struggle*(.0017+.00065*Math.sin(t*20));
      state.blink+=options.resolve*.09*(1-state.blink);
      state.pupil=.94+.32*options.flinch+.08*options.still;
      state.t=options.t;
    }
    if(options.mouth)Object.assign(state,options.mouth);
    else if(options.phones?.length)Object.assign(state,articulation(options.phones,t,options.offset));
    else [state.jaw,state.round]=mouthAt(visemes,t-(options.offset??0),voice);
    if(collar)collar.visible=!options.baseOnly;
    if(neckline&&!!options.baseOnly!==wasBase){
      wasBase=!!options.baseOnly;
      for(let i=0;i<neckline.count;i++){
        const y=originalNeckline.getY(i);
        if(y>1.47&&Math.abs(neckline.getX(i))<.115)
          neckline.setY(i,wasBase?y:1.47+.18*(y-1.47));
      }
      neckline.needsUpdate=true;
    }
    if(!options.baseOnly){
      const {tilt=0,lean=0,turnFollow=0,accent=0,gesture=0}=options;
      const yaw=state.turn+(options.headYaw??0),pitch=state.pitch+state.nod+(options.headPitch??0);
      spine?.rotateX(lean*.52);
      spine?.rotateY(turnFollow*.105);
      chest.rotateX(state.lean+lean*.48+state.breath*.014);
      chest.rotateZ(tilt*.36+.008*Math.sin(t+asset.phase));
      shoulders.forEach((bone,i)=>bone.rotateZ((i?-1:1)*
        (.016*state.breath+gesture*.036+(i?-.24:.57)*accent)));
      neck?.rotateY(yaw*.28);
      neck?.rotateX(pitch*.3);
      head.rotateY(yaw*(neck ? .72:1));
      head.rotateX(pitch*(neck ? .7:1));
      head.rotateZ(tilt*.72);
    }
    const high=detail&&!options.baseOnly&&options.portrait!==false;
    if(liner)liner.visible=!high;
    // Clear prior deformations when switching back to the portrait. This
    // also hides the classic mouth and restores its private rest buffers.
    if(!high||legacyPosed)face.apply(high||options.baseOnly?null:state);
    legacyPosed=!high&&!options.baseOnly;
    detail?.(high?state:null,options.hideHeadwear);
    root.updateWorldMatrix(true,true);
    const contacts={};
    if(!options.baseOnly)for(const [name,mark] of Object.entries(options.contacts??{})){
      if(!['left','right','leftFoot','rightFoot'].includes(name))throw Error('Unknown contact');
      contacts[name]=reach(sockets[name],mark.goal,mark.pole,mark.weight,mark.aim);
    }
    return {state,contacts,head:head.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.08,0))};
  }
  const base=pose(0,{baseOnly:true}).head;
  root.scale.setScalar((asset.height-.08)/(base.y-.08));
  pose(0);
  function dispose(){
    if(disposed)return;
    disposed=true;
    mixer.stopAllAction();
    mixer.uncacheRoot(root);
    root.removeFromParent();
    const owned=new Set();
    root.traverse(n=>{
      if(!n.isMesh)return;
      owned.add(n.geometry);
      if(n.skeleton)owned.add(n.skeleton);
      for(const m of [].concat(n.material)){
        owned.add(m);
        for(const v of Object.values(m))if(v?.isTexture)owned.add(v);
      }
    });
    for(const item of owned)item.dispose();
  }
  return {id,root,pose,dispose,portrait:!!detail,face:face.supported,clips:available.map(c=>({name:c.name,duration:c.duration})),
    sockets};
}

// Bind-space lip seam, front of lip and outer corner (meters).
const landmarks={
  'station-pilot':[1.5936,.1595,.023],
  'field-medic-noor':[1.4735,.1562,.022],
  'sailor-ewa':[1.4735,.1562,.022],
  'farmer-aldous':[1.5682,.149,.023]
};
function facialRig(root,id){
  const [seam,front,half]=landmarks[id];
  const pieces=[];
  let eyeY;
  root.traverse(node=>{
    const name=node.material?.name;
    if(!node.isMesh||!name||!(/^(eye_|face_brows$|face_lashes$|skin_head$|skin_kit_[12]$)/.test(name)))return;
    const position=node.geometry.attributes.position;
    if(name.startsWith('skin_')){
      const bounds=new T.Box3().setFromBufferAttribute(position);
      if(bounds.max.y<seam-.02||bounds.max.z<front-.02)return;
    }
    if(name==='eye_white'){
      const box=new T.Box3().setFromBufferAttribute(position);
      eyeY=(box.min.y+box.max.y)*.5;
    }
    pieces.push({name,position,base:position.clone(),node});
  });
  if(!Number.isFinite(eyeY))return {supported:false,apply(){}};
  const face=pieces.find(p=>p.name.startsWith('skin_')&&p.position.count>500);
  if(!face)return {supported:false,apply(){}};
  const mouth=oralCavity(face.node,seam,front,half);
  function apply(s){
    mouth(s);
    for(const {name,position:p,base} of pieces){
      for(let i=0;i<base.count;i++){
        const x=base.getX(i),y=base.getY(i),z=base.getZ(i);
        if(!s){p.setXYZ(i,x,y,z);continue;}
        const dy=y-eyeY,ax=Math.abs(x);
        if(name.startsWith('eye_')){
          const pupil=name!=='eye_white';
          const glint=name==='eye_highlight';
          p.setXYZ(i,x+(pupil ? .0042*s.eyes:0),
            eyeY+(dy*(glint ? .64:1)+(pupil ? .0014+.0035*s.lift:0))*(1-.98*s.blink),
            z+(glint ? .0025:pupil ? .0008:0)-.007*s.blink);
        }else if(name==='face_brows'){
          const inner=clamp((.05-ax)/.032);
          p.setY(i,y+s.brow+s.tilt*inner+(x>0?s.asymmetric:0)+.0007*s.breath
            +.0015*s.jaw*inner-.0015*s.blink);
        }else if(name==='face_lashes'){
          const lid=clamp(s.blink);
          const arc=Math.max(0,1-((ax-.031)/.02)**2);
          p.setY(i,eyeY+(dy-.006)*(.62-.46*lid)+
            (.003+arc*.002+.0014*s.lift)*(1-lid)-.0025*arc*lid);
        }else if(z>.085&&ax<.069&&dy>-.121&&dy<.06){
          const shape=Math.exp(-(((ax-.029)/.016)**2+(dy/.015)**2));
          const delta=y-seam;
          const lips=Math.exp(-((delta/.011)**2+(ax/.03)**2));
          const corner=Math.exp(-((delta/.011)**2+((ax-half)/.014)**2));
          const jaw=.014*s.jaw*clamp((.002-delta)/.006)*clamp(1-(ax/.052)**2);
          const cheek=Math.exp(-(((ax-.039)/.021)**2+((dy+.043)/.022)**2));
          const lift=s.smile*corner+.34*Math.max(0,s.smile)*cheek;
          p.setXYZ(i,x*(1+(.13*s.spread-.24*s.round)*lips),
            y-jaw+lift-.0048*s.blink*shape,
            z+.004*s.blink*shape-.16*jaw+.006*s.round*lips+.17*lift);
        }
      }
      p.needsUpdate=true;
    }
  }
  return {supported:true,apply};
}

// A curved strip inside the lip outline, skinned with the same joint weights
// as the nearest central lip vertex. Rows follow enamel, shadow and tongue.
function oralCavity(face,seam,front,half){
  const cols=21,rows=7,count=cols*rows,geometry=new T.BufferGeometry();
  const pos=new T.Float32BufferAttribute(new Float32Array(count*3),3);
  const color=new T.Float32BufferAttribute(new Float32Array(count*3),3);
  geometry.setAttribute('position',pos);
  geometry.setAttribute('color',color);
  const base=face.geometry.attributes.position;
  let best=Infinity,index=0;
  for(let i=0;i<base.count;i++){
    const d=Math.hypot(base.getX(i),base.getY(i)-seam,base.getZ(i)-front);
    if(d<best){best=d;index=i;}
  }
  for(const name of ['skinIndex','skinWeight']){
    const source=face.geometry.attributes[name];
    const attr=new T.BufferAttribute(new source.array.constructor(count*4),4,source.normalized);
    for(let i=0;i<count;i++)attr.copyAt(i,source,index);
    geometry.setAttribute(name,attr);
  }
  const indices=[];
  for(let row=1;row<rows;row++)for(let x=1;x<cols;x++){
    const i=row*cols+x;
    indices.push(i-cols-1,i-1,i,i-cols-1,i,i-cols);
  }
  geometry.setIndex(indices);
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  material.name='speech_interior';
  const mesh=new T.SkinnedMesh(geometry,material);
  mesh.name='legacy_mouth';
  mesh.frustumCulled=false;
  mesh.bind(face.skeleton,face.bindMatrix);
  face.add(mesh);
  return state=>{
    mesh.visible=!!state&&state.jaw>.025;
    if(!mesh.visible)return;
    const {jaw,round,spread,smile,teeth,tongue}=state;
    const lip=.0008+.011*jaw;
    const enamel=clamp(.004*teeth/lip,0,.47);
    const bands=[0,enamel*.8,enamel+.032,.56,.84-.19*tongue,.94,1];
    for(let col=0;col<cols;col++){
      const u=col*2/(cols-1)-1,curve=1-u*u;
      const x=u*half*(.93+.13*spread-.23*round);
      const y=seam+smile*Math.exp(-(((Math.abs(u)-1)*1.65)**2));
      const z=front+.0027+.006*round-.011*u*u;
      for(let row=0;row<rows;row++){
        const i=row*cols+col,v=bands[row];
        pos.setXYZ(i,x,y+(.001-v*lip)*curve,z-.0016*v*jaw);
        const shine=row<2?teeth*.68*curve:0;
        const pink=row===5?(.035+tongue*.13)*curve:0;
        color.setXYZ(i,.025+shine+pink,.004+shine*.81+pink*.24,.006+shine*.67+pink*.25);
      }
    }
    pos.needsUpdate=color.needsUpdate=true;
  };
}
