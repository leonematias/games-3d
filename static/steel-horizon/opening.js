import * as T from 'three';
import {V,place,clamp} from './art.js';
import {wingFire} from './wake.js';
import {land} from './valley.js';

const {sin,cos,PI}=Math,smooth=T.MathUtils.smoothstep;
const hit=3.8,jump=5.6,cut=12.6,touch=14,finish=18.6;

// A vented canopy with billowing gores. Each seam ends in a suspension
// line running to one of the two risers on Leon's shoulders.
export function parachute(group){
  const vertices=[],colors=[],indices=[],lines=[];
  for(let i=0;i<24;i++){
    const color=new T.Color(i%6<3?0xe45922:0xffebbf);
    for(let j=0;j<=10;j++)for(let k=0;k<=6;k++){
      const a=(i+k/6)*PI/12,b=.085+j*.147,bulge=sin(k*PI/6);
      const r=(4.65+.23*bulge)*sin(b);
      const index=vertices.length/3;
      vertices.push(cos(a)*r,cos(b)*3+.15*bulge,sin(a)*r);
      const light=.72+.28*bulge;
      colors.push(color.r*light,color.g*light,color.b*light);
      if(j&&k)indices.push(index-8,index-7,index,index-8,index,index-1);
    }
    const a=i*PI/12;
    lines.push(4.65*cos(a),6.8,4.65*sin(a),Math.sign(cos(a))*.25,1.42,0);
  }
  const cloth=new T.BufferGeometry();
  cloth.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  cloth.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  cloth.setIndex(indices);cloth.computeVertexNormals();
  const dome=place(group,new T.Mesh(cloth,new T.MeshStandardMaterial({
    side:T.DoubleSide,vertexColors:true,roughness:1
  })),0,6.75,0);
  const cords=new T.BufferGeometry();
  cords.setAttribute('position',new T.Float32BufferAttribute(lines,3));
  const ropes=new T.LineSegments(cords,new T.LineBasicMaterial({color:0x332e25}));
  group.add(ropes);
  return time=>{
    const width=smooth(time,6.65,7.7),fall=smooth(time,touch,touch+1.65);
    dome.visible=time>6.65;
    dome.scale.set(.025+width,1-.85*fall,.025+width);
    dome.position.set(0,6.75-6.68*fall,fall*6);
    dome.rotation.x=fall*.2;
    ropes.visible=width>.01&&fall<.01;
    ropes.scale.x=ropes.scale.z=width;
  };
}

// Aim each limb in its parent's space after the idle clip has posed the torso.
export function surrender(root,amount){
  for(const [side,x] of [['Left',1],['Right',-1]]){
    const arm=root.getObjectByName('mixamorig'+side+'Arm');
    const forearm=arm.children[0];
    function aim(bone,direction){
      const local=direction.normalize().applyQuaternion(bone.parent.getWorldQuaternion(new T.Quaternion()).invert());
      const from=bone.children[0].position.clone().normalize().applyQuaternion(bone.quaternion);
      const turn=new T.Quaternion().setFromUnitVectors(from,local);
      bone.quaternion.slerp(turn.multiply(bone.quaternion),amount);
    }
    aim(arm,new V(-x,.38,-.14));aim(forearm,new V(x*.12,1,-.26));
  }
}

export function opening(world,person,sound,voice,frame){
  const {scene,jet,gear}=world,{root:plane,parts}=jet;
  const parked=plane.position.clone(),cast=new T.Group();
  scene.add(cast);cast.visible=false;
  // Swap the inactive afterburner for the impact light. Its count stays
  // constant even when the plane leaves the shot during the descent.
  const flash=new T.PointLight(0xff7521,0,28);
  parts.glow.removeFromParent();scene.add(flash);
  const rig=new T.Group();cast.add(rig);
  const pilot=person(rig),guards=[person(cast,true),person(cast,true)];
  const canopy=parachute(rig),trail=wingFire(cast,flash);
  // Idle has constant tracks. Restore the animated pose before the mixer
  // runs, otherwise procedural joint offsets accumulate on those tracks.
  const joints=[];
  for(const side of ['Left','Right'])for(const name of ['Arm','ForeArm','UpLeg','Leg']){
    const bone=pilot.root.getObjectByName('mixamorig'+side+name);
    joints.push({bone,base:bone.quaternion.clone()});
  }
  const ground=land(0,2965)+.09;
  let time=0;
  function step(dt){
    const at=t=>time<t&&time+dt>=t;
    if(at(.3))voice.say('pass');
    if(at(hit))sound.explosion(1.2);
    if(at(hit+.25))voice.say('hit',true);
    if(at(jump))sound.smoke();
    if(at(7.15))sound.flutter();
    if(at(8.6))voice.say('drift',true);
    if(at(touch))sound.clank();
    if(at(14.65))voice.say('capture',true);
    if(at(18))sound.clank();
    time+=dt;
    const t=time;
    sound.setEngine(.6,0,t<jump+.8);
    if(t>=jump){
      for(const {bone,base} of joints)bone.quaternion.copy(base);
      pilot.move(0,dt);
      for(const {bone,base} of joints)base.copy(bone.quaternion);
      surrender(pilot.root,.76+.24*smooth(t,jump,7.2)-smooth(t,13.75,14.22)+smooth(t,14.86,15.56));
      // Legs trail as he clears the cockpit, then flex for touchdown.
      for(const side of ['Left','Right']){
        const bend=(.3+.13*sin(t*3+(side==='Left'?PI:0)))*(1-smooth(t,13.5,14));
        pilot.root.getObjectByName('mixamorig'+side+'UpLeg').rotateX(-bend);
        pilot.root.getObjectByName('mixamorig'+side+'Leg').rotateX(1.7*bend);
      }
    }
    if(t>=cut)guards.forEach((guard,i)=>{
      const side=i?1:-1,run=clamp(15.7+i*.35-t,0,3.5);
      const x=side*(1.08+run*.91),z=2964.1-run*1.25;
      guard.root.position.set(x,land(x,z)+.09,z);
      guard.root.rotation.y=Math.atan2(-x,2965-z);
      guard.move(run?1:0,dt);
    });
    return t>=finish;
  }
  function draw(camera){
    cast.visible=true;gear.visible=false;
    const t=time,age=Math.max(t-hit,0),air=Math.max(t-jump,0);
    const wide=Math.max(1,1.48/camera.aspect);
    const shake=sin(age*73)*Math.max(0,.65-age);
    plane.visible=t<cut;
    plane.position.set(air*air*4.2,155-age*age*2.1,2420+t*80);
    plane.rotation.set(-age*.076,PI+air*.15,.16*sin(t*1.6)+age*.27,'YXZ');
    parts.flame.visible=t<hit;
    jet.thrust(.87,t);
    parts.canopy.visible=t<jump;
    for(const mesh of parts.pilot)mesh.visible=t<jump;
    trail(t-hit,plane.localToWorld(new V(-2.55,.3,1.7)),air);
    pilot.root.visible=t>=jump;
    pilot.shade.visible=t>=touch;
    guards.forEach(g=>g.root.visible=t>=cut);
    canopy(t);
    rig.position.set(-sin(air)*1.6,148+air*10-4.9*air*air+4.2*Math.max(0,air-2)**2,
      2871+91*(1-Math.exp(-air*.81)));
    rig.rotation.z=.12*sin(air*2.5);
    pilot.root.rotation.y=PI+.45*cos(air*1.2);
    const aim=new V();
    if(t<jump){
      const arc=t*.59-.32;
      camera.position.set(-cos(arc)*14,4.4+sin(t*.9)*1.6+shake,-sin(arc)*14)
        .multiplyScalar(wide).add(plane.position);
      aim.copy(plane.position);aim.z+=1;
    }else if(t<cut){
      const pull=smooth(air,.2,1.86);
      camera.position.set(-6+air*2.7,4.5+pull*4+smooth(air,3,7)*12,-7-pull*9).multiplyScalar(wide).add(rig.position);
      aim.copy(rig.position);aim.y+=1+4*pull;
    }else{
      const descent=Math.max(0,touch-t),push=smooth(t,cut,17.8);
      rig.position.set(0,ground+descent*4,2965-.8*descent);
      rig.rotation.z=0;pilot.root.rotation.y=PI+.28*smooth(t,14.8,15.7);
      camera.position.set(1.6-push*1.05,1.3+push*.35,-(7.8-push*4.85)*wide).add(rig.position);
      aim.copy(rig.position);aim.y+=1.06+.26*push;
    }
    camera.lookAt(aim);
    frame.style.setProperty('--fade',smooth(t,17.7,18.52));
    frame.style.setProperty('--flash',t>=hit?Math.max(0,.85-age*3.7):0);
    return aim;
  }
  function dispose(){
    flash.removeFromParent();plane.add(parts.glow);
    plane.position.copy(parked);plane.rotation.set(0,0,0,'XYZ');
    plane.visible=gear.visible=parts.canopy.visible=true;parts.flame.visible=false;
    for(const mesh of parts.pilot)mesh.visible=true;
    cast.removeFromParent();
    // Leave library geometry and textures shared by the playable cast intact.
    for(const actor of [pilot,...guards]){
      actor.root.removeFromParent();
      actor.root.traverse(o=>o.skeleton?.dispose());
      cast.add(actor.shade);
    }
    const maps=new Set();
    cast.traverse(o=>{
      if(!o.isSprite)o.geometry?.dispose();
      if(o.material?.map)maps.add(o.material.map);
      o.material?.dispose();
    });
    for(const map of maps)map.dispose();
    sound.setEngine(0,0,false);voice.clear();
  }
  return {draw,step,dispose,get time(){return time;},
    get intensity(){return time<hit ? .25 : time<cut ? 1 : .35;}};
}
