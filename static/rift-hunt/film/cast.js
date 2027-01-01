import * as T from 'three';
import {blazer,scarf} from './blazer.js';
import {createBody} from '../../relay/body.js';
import {V,group,oval,hoop,box,rod,mesh,line,finish,PI,windowed} from './craft.js';

const world=o=>o.getWorldPosition(V());
const Q=()=>new T.Quaternion();
function rotateWorld(bone,q){
  const parent=bone.parent.getWorldQuaternion(Q());
  bone.quaternion.premultiply(parent.clone().invert().multiply(q).multiply(parent));
  bone.updateMatrixWorld(true);
}
// Solve the elbow on the plane of the wrist target and a relaxed, low elbow.
export function reach(a,side,xyz,weight){
  if(!weight)return;
  const arm=a.joint(side+'Arm'),elbow=a.joint(side+'ForeArm'),hand=a.joint(side+'Hand');
  const shoulder=world(arm),e=world(elbow),h=world(hand),target=h.clone().lerp(a.root.localToWorld(V(...xyz)),weight);
  const l=shoulder.distanceTo(e),r=h.distanceTo(e);
  const ray=target.clone().sub(shoulder),dist=T.MathUtils.clamp(ray.length(),Math.abs(l-r)+.002,l+r-.001);
  ray.normalize();
  const along=(l*l-r*r+dist*dist)/(2*dist);
  const pole=V(side==='Left'?.68:-.68,-1,-.33).applyQuaternion(a.root.quaternion);
  pole.addScaledVector(ray,-pole.dot(ray)).normalize();
  const bend=ray.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,l*l-along*along)));
  rotateWorld(arm,Q().setFromUnitVectors(e.sub(shoulder).normalize(),bend.normalize()));
  const pivot=world(elbow);
  rotateWorld(elbow,Q().setFromUnitVectors(world(hand).sub(pivot).normalize(),target.sub(pivot).normalize()));
}

export function watch(p,m){
  const item=group(p);
  const strap=hoop(item,m.gold,0,0,0,.033,.009);
  strap.scale.z=1.7;
  for(let i=0;i<22;i++){
    const a=i*PI/11;
    box(item,m.trim,.035*Math.sin(a),.035*Math.cos(a),0,.004,.012,.022,.0015).rotation.z=-a;
  }
  const face=group(item,0,.037,0);
  rod(face,m.gold,0,0,0,.024,.01);
  rod(face,m.black,0,.005,0,.0205,.002);
  for(let i=0;i<12;i++){
    const g=group(face);g.rotation.y=i*PI/6;
    box(g,m.gold,0,.0065,.016,.001,.001,.005);
  }
  box(face,m.white,.004,.007,0,.019,.001,.0013).rotation.y=-.2;
  box(face,m.gold,0,.0075,-.005,.0015,.001,.019).rotation.y=.5;
  return item;
}

export async function actor(parent,m,id,role,extra=false){
  const leo=role==='LEO',mara=role==='MARA',med=!leo&&!mara;
  const a=await createBody(id,{outfit:'casual',lod:extra?1:0,openCollar:mara});
  const dye=leo?0x1b2436:mara?0x172d2d:0xe2ebed;
  a.joint=k=>a.root.getObjectByName('mixamorig'+k);
  const shirt=a.root.getObjectByName('shirt_long');
  a.root.traverse(o=>{
    if(!o.isMesh)return;
    o.receiveShadow=true;
    o.castShadow=!!o.isSkinnedMesh||o.name==='Relay sculpt';
    if(o.name==='pants_long'||o.name==='shirt_long')o.material.color.setHex(med&&o.name==='pants_long'?0x3a5b69:dye);
    if(o.name.startsWith('sneakers'))o.material.color.setHex(med?0xe4e4db:0x201816);
  });
  // Cut lapels, an open collar and two panels into the shirt's rest-space pattern.
  a.shirt=shirt;
  const chest=group(a.joint('Neck'));
  chest.quaternion.copy(a.joint('Neck').getWorldQuaternion(Q()).invert());
  chest.scale.setScalar(1/a.joint('Neck').getWorldScale(V()).x);
  a.collar=chest;
  const fasten=mara?blazer(a,m):null;
  if(!mara){
    const original=shirt.material.onBeforeCompile;
    shirt.material.onBeforeCompile=function(shader,renderer){
      original.call(this,shader,renderer);
      shader.fragmentShader=shader.fragmentShader.replace(/float lateral[\s\S]*?mark\*\.90\);/,'').replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float v=abs(cut.x), y=cut.y;
      if(cut.z>.032 && v<.166){
        float w=max(.003,.071+.214*y);
        float lapel=step(v,w+.046)*step(-.38,y)*step(y,-.014);
        if(y>-.114&&y<-.095&&v>w+.022)lapel=0.;
        diffuseColor.rgb*=1.+.32*lapel;
        if(v<w && y>-.331)diffuseColor.rgb=${leo?'vec3(.83,.75,.61)':'vec3(.023,.16,.21)'};
        if(abs(v-w)<.001)diffuseColor.rgb*=.52;
        if(v<.002 && y<-.327)diffuseColor.rgb*=.4;
        if(y<-.306&&abs(fract((y+.34)*13.)-.5)<.076&&abs(cut.x-.018)<.005)diffuseColor.rgb=vec3(.24,.15,.06);
      }`);
    };
    shirt.material.customProgramCacheKey=()=>role+'coat'+extra;
    const cotton=finish(leo?0xe8dac6:0xe3ebf1);
    // A turned collar, with a break between upper and lower lapels.
    for(const side of [-1,1]){
      const points=[[-.007,.007,.068],[.071,.022,.002],[.101,-.038,.05],[.046,-.113,.111],[.008,-.078,.105]];
      const face=new T.BufferGeometry().setFromPoints(points.map(([x,y,z])=>V(x*side,y,z)));
      face.setIndex([0,1,2,0,2,4,2,3,4]);face.computeVertexNormals();
      cotton.side=T.DoubleSide;
      mesh(chest,face,cotton);
      const trim=finish(leo?0x121b2b:0xd0dde0);
      trim.side=T.DoubleSide;
      const lapel=new T.BufferGeometry().setFromPoints([[.08,.018,.024],[.144,-.052,.089],[.108,-.07,.115],[.142,-.078,.109],[.019,-.319,.11],[.071,-.072,.118]].map(([x,y,z])=>V(x*side,y,z)));
      lapel.setIndex([0,1,5,1,2,5,5,2,4,2,3,4]);lapel.computeVertexNormals();
      mesh(chest,lapel,trim);
    }
  }
  if(mara){
    a.scarf=scarf(chest);
    oval(a.head,finish(0x211715),0,-25,-188,63,54,53);
    for(const x of [-1,1])oval(a.head,m.gold,78*x,-49,-86,6,6,6);
  }else if(med){
    box(chest,m.glass,.098,-.151,.137,.073,.042,.008,.004);
    box(chest,m.cool,.094,-.145,.142,.039,.005,.003);
    if(!extra){
      for(const x of [-1,1]){
        const rim=hoop(a.head,m.black,34*x,-3,12,29,2.3);rim.scale.y=.77;
        box(a.head,m.black,68*x,0,-39,3.2,4,105);
      }
      box(a.head,m.black,0,0,12,16,3,4);
    }
  }else{
    a.timepiece=watch(a.joint('LeftHand'),m);
    a.medical=group(a.head);
    line(a.medical,m.white,2,[76,6,-44],[137,-29,-63],[224,-84,-110],[248,-226,-164],[412,-344,-171]);
    a.drape=finish(0xe8e3d8);a.drape.side=T.DoubleSide;
    a.jacket=shirt.material;
    a.timepiece.position.y=-.044;
    a.timepiece.rotation.x=PI/2;
    a.mobile=box(a.joint('RightHand'),m.black,0,.061,0,.074,.15,.013,.006);
    a.patch=rod(a.head,m.white,76,6,-44,14,5);a.patch.rotation.z=PI/2;
  }
  parent.add(a.root);
  a.at=(t,x,y,z,yaw,clip='idle',clock=t)=>{
    a.root.position.set(x,y,z);a.root.rotation.set(0,yaw,0);
    a.sample(clip,clock);
    if(a.scarf)a.scarf.rotation.set(.16*Math.sin(t*9),.85+.17*Math.sin(t*8),t<12?.2*Math.sin(t*12): -1.33);
    if(leo){
      a.mobile.visible=t<9.9;a.medical.visible=a.patch.visible=t>=95;
      a.collar.visible=t<94;
      shirt.material=t>=94?a.drape:a.jacket;
    }
  };
  a.reach=(side,pos,k=1)=>reach(a,side,pos,k);
  a.grip=(side,point,weight=1)=>reach(a,side,a.root.worldToLocal(point).toArray(),weight);
  a.act=(t,line,turn=0,down=0)=>{
    const speaking=line?.[2]===role;
    const f=speaking?(t-line[0])*30:0;
    const samples=speaking?line[4]:[];
    const index=Math.floor(f);
    const value=i=>((samples[index]?.[i]||0)*(1-f%1)+(samples[index+1]?.[i]||0)*(f%1))*.01;
    const energy=value(0),hiss=value(1);
    const blink=Math.pow(Math.max(0,Math.cos(t*1.92+(leo?1.8:mara?.4:3.7))),165);
    const grin=mara?.57-.54*windowed(t,65,71,78,80.5):leo?.42*windowed(t,38,40,41,44):.09;
    const nod=.018*Math.sin(t*3.3)+.028*energy+.07*windowed(t,78,78.3,78.5,79);
    a.joint('Head').rotateY(turn+.028*Math.sin(t*2)).rotateX(down+nod).rotateZ(.023*Math.sin(t*1.51));
    const shock=leo?windowed(t,101,103,108,110):0;
    a.pose({blink,brow:.12*Math.sin(t*1.71)+energy*.32+shock*.58,
      smile:grin,jaw:.04+energy*.68+shock*.32,round:energy*(.3+.27*Math.sin(f*.57)),
      teeth:hiss*.83,spread:hiss*.52,eyes:.69*turn+.09*Math.sin(t*4),lift:-down*.95,
      raiseLeft:.36*windowed(t,70,72,79,81),sneer:leo?.09:0});
    a.root.updateMatrixWorld(true);
    fasten?.();
  };
  return a;
}
