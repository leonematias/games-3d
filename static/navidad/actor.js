import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {V,group,mesh,oval,cyl,rod,paint,mat,bake,shadow,white,rand,maps} from './mesh.js';

export const loadRig=name=>new GLTFLoader().loadAsync('/games-3d/character/api/characters/'+name+'/glb');
function clothing(o,shirt){
  const t=paint(512,c=>{
    c.fillStyle=shirt?'#f3f4f3':'#14344a';c.fillRect(0,0,512,512);
    if(shirt){
      c.fillStyle='#73b7df';
      for(let j=0;j<3;j++)c.fillRect(36+j*166,0,84,512);
      c.font='bold 165px Arial';c.textAlign='center';c.lineWidth=6;
      c.strokeStyle='white';c.strokeText('10',256,298);c.fillStyle='#192233';c.fillText('10',256,298);
    }else{
      for(let i=0;i<150;i++){
        c.save();c.translate(rand()*512,rand()*512);c.rotate(rand()*6);
        c.fillStyle=['#568279','#ed6068','#e7b074','#f6efc4','#67b6a5'][i%5];
        for(let j=0;j<5;j++){c.rotate(1.257);c.beginPath();c.ellipse(13,0,17,8,0,0,6.29);c.fill()}
        c.restore();
      }
    }
  });
  // Split vertices along the sides so the two numbers read independently.
  if(shirt&&o.geometry.index)o.geometry=o.geometry.toNonIndexed();
  const g=o.geometry;g.computeBoundingBox();
  const {position:v,uv}=g.attributes,b=g.boundingBox;
  let sign=-1;
  for(let i=0;i<v.count;i++){
    if(shirt&&i%3===0)sign=v.getZ(i)+v.getZ(i+1)+v.getZ(i+2)>1.5*(b.min.z+b.max.z)?1:-1;
    uv.setXY(i,.5+sign*v.getX(i)/(b.max.x-b.min.x),(v.getY(i)-b.min.y)/(b.max.y-b.min.y));
  }
  o.material.map=t;
}
export async function boy(scene){
  const gltf=await loadRig('navidad-nene'),root=group(scene,0,0,3.93),model=gltf.scene;
  const bones={};root.add(model);
  model.traverse(o=>{
    if(o.isBone)bones[o.name.replace(/^mixamorig:?/,'')]=o;
    if(o.isMesh){
      if(o.material.name==='cloth_shirt_short')clothing(o,true);
      if(o.material.name==='cloth_pants_short')clothing(o,false);
      o.frustumCulled=false;
    }
  });
  root.updateMatrixWorld(true);
  const h=new T.Box3().setFromObject(model).getSize(V()).y;
  model.scale.multiplyScalar(1.36/h);
  const mixer=new T.AnimationMixer(model),actions=Object.fromEntries(gltf.animations.map(a=>[a.name,mixer.clipAction(a)]));
  const blob=shadow(root,0,.006,0,.974,.829);
  const feet=['LeftFoot','RightFoot'].map(name=>({bone:bones[name],shade:shadow(root,0,.008,0,.224,.349)}));
  let active;
  function aim(bone,child,goal){
    const origin=bone.getWorldPosition(V()),from=child.getWorldPosition(V()).sub(origin).normalize();
    const q=bone.parent.getWorldQuaternion(new T.Quaternion());
    const delta=new T.Quaternion().setFromUnitVectors(from,goal.clone().sub(origin).normalize());
    bone.quaternion.premultiply(q.clone().invert().multiply(delta).multiply(q));
  }
  function reach(side,x,y,z){
    const arm=bones[side+'Arm'],elbow=bones[side+'ForeArm'],hand=bones[side+'Hand'];
    const start=arm.getWorldPosition(V()),goal=root.localToWorld(V(x,y,z));
    const u=start.distanceTo(elbow.getWorldPosition(V())),l=hand.getWorldPosition(V()).distanceTo(elbow.getWorldPosition(V()));
    const axis=goal.clone().sub(start),d=Math.max(.05,Math.min(axis.length(),u+l-.001));axis.normalize();
    const line=(d*d+u*u-l*l)/(2*d);
    const down=V(x*.81,-1,-.35).applyQuaternion(root.quaternion).projectOnPlane(axis).normalize();
    aim(arm,elbow,start.addScaledVector(axis,line).addScaledVector(down,Math.sqrt(Math.max(0,u*u-line*line))));
    aim(elbow,hand,goal);
  }
  return {root,bones,blob,update(dt,anim,carry,raise,swim=0){
    const next=actions[anim];
    if(next!==active){active?.fadeOut(.15);next.reset().fadeIn(.15).play();active=next}
    mixer.update(dt);
    const phase=mixer.time*5,angle=swim*1.17;
    model.rotation.x=angle;
    model.position.set(0,1-Math.cos(angle)+.035*swim*Math.sin(phase),-Math.sin(angle));
    blob.visible=swim===0;
    if(swim){
      bones.Head.rotation.x=-angle*.81;
      for(const s of [-1,1]){
        const side=s>0?'Left':'Right';
        bones[side+'UpLeg'].rotation.x+=s*.28*swim*Math.sin(phase*2);
        bones[side+'Leg'].rotation.x+=swim*(.29+.25*s*Math.cos(phase*2));
        reach(side,s*(.3+.23*Math.sin(phase)),.994+.075*Math.cos(phase),.31+.278*Math.cos(phase));
      }
    }
    for(const {bone,shade} of feet){
      const p=root.worldToLocal(bone.getWorldPosition(V()));
      shade.position.set(p.x,.012,p.z+.036);
      shade.visible=!swim&&p.y<.168;
    }
    if(carry)for(const s of [-1,1])reach(s===1?'Left':'Right',s*.207,.852,.334);
    if(raise)reach('Right',...raise);
  }};
}

export function meal(scene){
  const tray=group(scene),meat=group(tray);
  const plate=group(tray);
  oval(plate,white,0,.015,0,.475,.027,.228);
  oval(plate,0xb5aca0,0,.039,0,.439,.01,.194);
  bake(plate);
  const skin=new T.MeshStandardMaterial({color:0xffcab3,map:maps.lechon,roughness:.55});
  const flesh=mat('lechon');flesh.roughness=.52;
  oval(meat,skin,0,.085,0,.304,.072,.133);
  oval(meat,flesh,0,.121,0,.293,.046,.117);
  for(let j=0;j<12;j++)for(const s of [-1,1]){
    const x=-.148+j*.023;
    rod(meat,0xf1c6aa,[x,.167,s*.018],[x+.013,.14,s*.089],.004);
  }
  for(const s of [-1,1])for(const end of [-1,1]){
    oval(meat,skin,end*.219,.092,s*.088,.106,.072,.062);
    rod(meat,skin,[end*.243,.096,s*.086],[end*.391,.079,s*.119],.052,.022);
    oval(meat,0xc78670,end*.399,.078,s*.117,.031,.022,.026);
  }
  oval(meat,skin,.314,.109,0,.086,.078,.074);
  oval(meat,skin,.396,.092,0,.041,.034,.051);
  for(const s of [-1,1])oval(meat,skin,.294,.169,.051*s,.045,.012,.032).rotation.z=-.71;
  const juice=group(scene);cyl(juice,0xffb341,0,.073,0,.039,.125);cyl(juice,white,0,.012,0,.042,.012);
  const bite=oval(scene,0x94461b,0,0,0,.034,.024,.025);
  const raw=skin.color.clone();
  return {tray,plate,juice,bite,cook(f){
    skin.color.copy(raw).lerp(new T.Color(0xb54c19),f);flesh.color.setRGB(1,.98-f*.48,1-f*.77);
  },serve(f){meat.scale.set(1-.38*f,1-.35*f,1-.208*f)}};
}
