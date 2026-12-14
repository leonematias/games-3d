import * as T from 'three';
import {expression} from '../../last-orbit-film/acting.js';
import {animate} from './battle.js';
import {seating} from './cabin.js';
import {edit} from './edit.js';

const V=T.Vector3;
const {sin,PI}=Math;

// Pose the same skeletons used on the wall. Aim one link at a time in
// world space so the elbow, knee and ankle bends respect the rig lengths.
export function bend(bone,end,direction){
  const a=bone.getWorldPosition(new V()),b=end.getWorldPosition(new V());
  const parent=bone.parent.getWorldQuaternion(new T.Quaternion());
  const q=new T.Quaternion().setFromUnitVectors(b.sub(a).normalize(),direction.normalize());
  bone.quaternion.premultiply(parent.clone().invert().multiply(q).multiply(parent));
}

function openFace(s){
  if(!s.openHelmet)return;
  const model=s.mixer.getRoot(),parts=[];
  model.traverse(n=>{
    if(!/^(BodyLow_(6|8|9)|Brows|Eyes_\d|Lashes)$/.test(n.name))return;
    parts.push(n);
    // Geometry is shared by the gameplay cast. Isolate each speaking face.
    n.geometry=n.geometry.clone();
    if(n.name.startsWith('BodyLow')){
      n.material=n.material.clone();
      n.material.color.setHex(({1:0x854530,2:0xad6d48,5:0xe4b192,9:0xd59a74})[s.index]);
      n.material.roughness=.73;
    }
  });
  // Give Holt a weathered brow and salt-and-pepper stubble under his visor.
  if(s.index===2){
    const face=parts.find(n=>n.name==='BodyLow_8');
    const pos=face.geometry.attributes.position,colors=[];
    for(let i=0;i<pos.count;i++){
      const y=pos.getY(i),x=Math.abs(pos.getX(i)),z=pos.getZ(i);
      const shade=y<1.62+x*.26&&z>.033?.47+.15*sin(i*23):y>1.681&&y<1.696?.68:1;
      colors.push(shade,shade,shade);
    }
    face.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));face.material.vertexColors=true;
  }
  const act=expression(model);
  return (visible,t,speaking)=>{
    s.openHelmet.visible=visible;
    s.closedHelmet.visible=!visible;
    for(const p of parts)p.visible=visible;
    if(visible)act(t+s.index,speaking,t>31.5);
  };
}

export function passengers(team,room,scene){
  const actors=seating.flatMap((row,i)=>row.map((index,j)=>{
    const s=team[index],sign=i?1:-1,bone=id=>s.mixer.getRoot().getObjectByName('mixamorig'+id);
    return {s,sign,z:2.2-j*1.21,bone,face:openFace(s),back:s.soldier.parent};
  }));
  const lamp=new T.PointLight(0xffae68,5,4);
  room.add(lamp);
  let active=false;
  function exit(){
    if(!active)return;
    active=false;lamp.intensity=0;
    for(const {s,face,back} of actors){
      face?.(false);
      (back||scene).add(s.soldier);
      animate(s,'idle',true);
    }
  }
  function perform(t,frame){
    const line=edit[0].lines.find(([a,b])=>t>=a&&t<b);
    for(const {s,sign,z,bone,face} of actors){
      if(!active){
        room.add(s.soldier);animate(s,'idle',true);
        s.mixer.getRoot().getObjectByName('equip_energy_rifle').visible=false;
      }
      const talk=line?.[2]===s.name,laugh=t>28.9&&t<31.5;
      const bob=sin(t*2.1+s.index)*.013+(laugh?.029*sin(t*19+s.index):.002*sin(39*t));
      s.suit.restore();s.mixer.setTime(t+s.index*.73);s.suit.prepare();
      const brace=Math.exp(-Math.abs(t-39.88)*5);
      const check=s.index===9?T.MathUtils.smoothstep(t,29.9,30.5)-T.MathUtils.smoothstep(t,31.5,32.3):0;
      bone('Spine').rotateX(.16*brace+.08*check);
      s.soldier.position.set(sign*1.36,-.135+bob,z);
      s.soldier.rotation.set(0,-sign*PI/2,0);
      const forward=new V(-sign,0,0),toward=new V(0,0,sign);
      for(const side of ['Left','Right']){
        const a=side==='Left'?1:-1;
        const dir=(f,y,k)=>forward.clone().multiplyScalar(f).addScaledVector(toward,a*k).setY(y);
        bend(bone(side+'UpLeg'),bone(side+'Leg'),dir(1,-.11,.24));
        bend(bone(side+'Leg'),bone(side+'Foot'),dir(.41,-1,0));
        bend(bone(side+'Foot'),bone(side+'ToeBase'),dir(1,-.4,0));
        const gesture=talk&&a===sign?.42+.31*sin(5*t):0;
        bend(bone(side+'Arm'),bone(side+'ForeArm'),dir(.42+gesture+.24*brace,-1,.15));
        bend(bone(side+'ForeArm'),bone(side+'Hand'),dir(1,-.48+gesture*1.7+.81*check-.5*brace,-.48-check*.66));
      }
      s.head.rotateX((s.index===9&&t<31?.34:0)+.055*sin(3*t+s.index)+(talk?.073*sin(t*11):0));
      s.head.rotateY(.19*sin(1.5*t+s.index)+sign*(t>35?.52:-.15));
      s.suit.curl(.21+.41*brace+.32*check);
      s.suit.armor(brace,bob);
      face?.(true,t,talk||laugh);
    }
    active=true;
    lamp.intensity=2.1+sin(t*7)*.25;
    lamp.position.set(.15,1.9,2.9-1.7*T.MathUtils.smoothstep(t,30,35));
    const close=(i,u)=>{
      const p=team[i].head.getWorldPosition(new V()),side=Math.sign(p.x);
      frame([side*(.05+.21*u),p.y+.13,p.z+.54-.14*u],[p.x-side*.19,p.y+.09,p.z],35,.018*sin(t));
    };
    if(t<22.8)frame([.03,1.42,4.06-(t-19)*.056],[0,1.21,.59],65,.009*sin(t));
    else if(t<25.45)close(2,(t-22.8)/2.65);
    else if(t<28.05)close(1,(t-25.45)/2.6);
    else if(t<31.4)frame([-.13,1.32,3.94],[0,1.23,.52],65,.024);
    else if(t<35)close(9,(t-31.4)/3.6);
    else if(t<38.2)close(4,(t-35)/3.2);
    else if(t<41.65)frame([.04,1.36,3.87],[0,1.15,.2],69,-.018);
    else close(9,.65+.3*(t-41.65)/3.35);
  }
  return {perform,exit};
}
