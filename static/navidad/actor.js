import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {V,group,mesh,oval,cyl,rod,tube,paint,mat,bake,shadow,white,rand,maps} from './mesh.js';

export const loadRig=name=>new GLTFLoader().loadAsync('/games-3d/character/api/characters/'+name+'/glb');
function summerShirt(c){
  c.fillStyle='#c2bfc1';c.fillRect(0,0,512,512);
  for(let i=0;i<25000;i++){
    c.fillStyle=i%2?'#554b5522':'#ffffff44';
    c.fillRect((i*277.313)%512,(i*i*.941)%512,3,1);
  }
  c.textAlign='center';c.lineJoin='round';
  c.font='900 194px Arial';c.lineWidth=10;
  c.strokeStyle='#ec5887';c.strokeText('10',256,303);
  c.fillStyle='#221c2b';c.fillText('10',256,303);
  c.font='900 41px Arial';c.lineWidth=5;
  c.strokeStyle='#fff4ed';c.strokeText('G.O.A.T.',256,356);
  c.fillStyle='#b6265b';c.fillText('G.O.A.T.',256,356);
}
function clothing(o,shirt,girl){
  const t=paint(512,c=>{
    if(girl)return summerShirt(c);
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
// Transform the swept fringe and studs from the child's bind pose into head space.
function hairDetails(model,head){
  const g=group(model.getObjectByName("Character"));
  for(const s of [-1,1]){
    oval(g,0xf2c063,s*.079,1.241,.047,.004,.004,.004);
    for(let i=0;i<12;i++){
      const u=i/11;
      tube(g,[0x32201c,0x3e2721,0x452d24][i%3],[
        [.018,1.378+.013*u,.089-.036*u],
        [s*.042,1.351+.031*u,.132-.044*u],
        [s*(.077+.009*u),1.306+.032*u,.097-.041*u],
        [s*.085,1.276+.02*u,.051-.034*u],
        [s*.069,1.25,.004-.013*u]
      ],.0044,14);
    }
  }
  // A curved lip line follows the smile below the cheeks.
  tube(g,0x733530,[[-.021,1.219,.14],[-.014,1.215,.145],[0,1.211,.148],[.014,1.215,.145],[.021,1.219,.14]],.00195);
  for(let j=0;j<16;j++){
    const a=j*2.4;
    tube(g,j%3?0x311f1d:0x402823,[
      [0,1.26,-.049],[.023*Math.cos(a),1.227,-.081+.012*Math.sin(a)],
      [.028*Math.cos(a),1.144,-.095+.017*Math.sin(a)],
      [.022*Math.cos(a+.46),1.053,-.102+.02*Math.sin(a)],
      [.011*Math.cos(a+1),1.01+.012*Math.sin(a),-.11+.012*Math.sin(a)]
    ],.006,16);
  }
  bake(g);head.attach(g);
}

// Flare the hems and leave the shirt loose over the waistband.
function summerFit(o){
  const v=o.geometry.attributes.position;
  const shirt=o.material.name==='cloth_shirt_short';
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
    if(shirt){
      const hem=1-T.MathUtils.smoothstep(y,.735,1.035);
      v.setXYZ(i,x*(1+.123*hem),y-.042*hem,z+hem*(.142*(z-.022)+.004*Math.sin(143*x)));
    }else{
      const hem=1-T.MathUtils.smoothstep(y,.552,.721),waist=T.MathUtils.smoothstep(y,.668,.729);
      const a=Math.atan2(z-.019,Math.abs(x)-.085);
      const fold=Math.cos(a*11);
      v.setXYZ(i,x*(1+.11*hem-.09*waist),y+.009*fold*hem,z-.17*waist*(z-.022)+hem*(.18*(z-.019)+.006*fold));
    }
  }
  o.geometry.computeVertexNormals();
}
async function child(parent,girl){
  const gltf=await loadRig(girl?'navidad-nena':'navidad-nene'),root=group(parent),model=gltf.scene;
  const bones={};root.add(model);
  model.traverse(o=>{
    if(o.isBone)bones[o.name.replace(/^mixamorig:?/,'')]=o;
    if(o.isMesh){
      if(girl&&o.material.name==='face_brows'){
        const v=o.geometry.attributes.position;
        for(let i=0;i<v.count;i++)v.setY(i,v.getY(i)+.005-.115*Math.abs(v.getX(i)));
      }
      if(girl&&['cloth_pants_short','cloth_shirt_short'].includes(o.material.name))summerFit(o);
      if(o.material.name==='cloth_shirt_short')clothing(o,true,girl);
      if(!girl&&o.material.name==='cloth_pants_short')clothing(o,false);
      o.frustumCulled=false;
    }
  });
  root.updateMatrixWorld(true);
  const h=new T.Box3().setFromObject(model).getSize(V()).y;
  if(girl)hairDetails(model,bones.Head);
  model.scale.multiplyScalar((girl?1.298:1.36)/h);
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
    const down=V(x*.81,-1,-.35).applyQuaternion(root.getWorldQuaternion(new T.Quaternion())).projectOnPlane(axis).normalize();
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

export async function children(scene){
  const root=group(scene,0,0,3.93);
  const [boy,girl]=await Promise.all([child(root,false),child(root,true)]);
  const roster={nene:boy,nena:girl};
  let active=boy,preview=true;
  return {
    root,
    get bones(){return active.bones},
    select(id,choosing){
      active=roster[id];preview=choosing;
      for(const kid of [boy,girl]){
        kid.root.visible=preview||active===kid;
        const sign=kid===boy?-1:1;
        kid.root.position.set(preview?sign*.318:0,0,preview&&active===kid?.142:0);
        kid.root.rotation.y=preview?-sign*.129:0;
      }
    },
    update(...args){
      active.update(...args);
      if(preview)(active===boy?girl:boy).update(args[0],'idle');
    }
  };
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
