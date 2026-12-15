import {offer} from './controls.js';
import * as T from 'three';
import {V,dist,clamp,place,box,ring,sign} from './art.js';
import {plane,pad} from './valley.js';
import {enginePlume} from './wake.js';
import {parachute,surrender} from './opening.js';

const {sin,cos,PI}=Math;
const {smoothstep,damp}=T.MathUtils;
export const jumpRadius=230;
export const required=3;
export const linked=c=>c.dropped&&!c.units.some(e=>e.hp);
export const secured=world=>world.sectors.filter(linked).length;
export const corridorOpen=world=>secured(world)>=required;

export function airRoute(start,safe){
  const posts=[['Sunspire',0,890],['Slate Bay',-1180,70],['Red Bluff',1180,-80],
    ['Kiln Ridge',-760,-1600],['Starfall',880,-1470]];
  const sites=posts.map(([,x,z])=>new V(x,0,z));
  const points=[start,...sites,...sites.map(p=>new V(p.x,0,p.z+420)),safe];
  const roads=[[0,6],[0,7],[0,8],[6,1],[7,2],[8,3],[9,4],[10,5],[1,7],[1,8],
    [1,9],[1,10],[2,9],[3,10],[9,10],[4,11],[5,11],[4,5]];
  return {points,roads,posts};
}

export function airWing(scene,rides,start){
  const rig=new T.Group();
  scene.add(rig);rig.visible=false;
  const canopy=parachute(rig);
  function fighter(x,y,z){
    const model=plane(scene,x,y,z);
    enginePlume(model);
    // Keep the light count constant when jets leave the scene.
    model.parts.glow.removeFromParent();
    const gear=new T.Group();model.root.add(gear);
    for(const [u,v] of [[0,-4],[-1.45,2],[1.45,2]]){
      box(gear,u,-1.6,v,.15,1.8,.15,0x707377);
      place(gear,new T.Mesh(new T.CylinderGeometry(.43,.43,.32,14),new T.MeshStandardMaterial({color:0x191d23})),u,-2.15,v).rotation.z=PI/2;
    }
    const p=model.root.position;
    const ride={id:rides.length,kind:'jet',name:'Merlin',model,gear,p,home:p.clone(),hp:100,yaw:0,delay:.38,armor:.6};
    rides.push(ride);
    return ride;
  }
  const lead=fighter(start.x,215,start.z);
  return {fighter,rig,canopy,lead};
}

export function airfield(g,zone,wing,park,id){
  const {x,z}=zone.position;
  pad(zone,-30,-13);
  park('heli',x-30,z-13);park('tank',x,z-14);park('truck',x+23,z-14);
  const rim=ring(zone,0,.24,0,51,0xffbc46,1.4);rim.rotation.x=-PI/2;
  for(let i=0;i<16;i++){
    const a=i*PI/8;
    box(zone,51*sin(a),.8,51*cos(a),.6,1.6,.6,0xffdb6d,true);
  }
  for(const side of [-1,1]){
    box(zone,side*44,5,0,.35,10,.35,0x344148);
    box(zone,side*44,10,0,.6,.6,.6,0xffbe45,true);
    box(zone,side*44+2,9,0,4,1.4,.14,0xe9782b);
    box(zone,side*44+2,9,0,1,1.45,.16,0xffe4a3);
  }
  sign(zone,0,.32,26,21,'DROP   /   '+id,'#563623').rotation.x=-PI/2;
  // Raised strip on the east side of the post, with an open takeoff lane.
  box(g,68,.02,-40,25,.14,188,0x39454c);
  for(let j=0;j<12;j++){
    box(g,68,.11,42-j*15,.56,.04,7,0xe9d9a5);
    for(const side of [-1,1])box(g,68+side*11,.32,42-j*15,.65,.47,.65,0x80faff,true);
  }
  for(let i=-3;i<=3;i++)box(g,68+i*2.9,.12,49,1.3,.04,7,0xe6e7dc);
  return wing.fighter(g.position.x+68,2.7,g.position.z+27);
}

export function flightControl(world,s,actor,sound,safe,report,resetMotion,save){
  const {wing,rides,sectors,land}=world;
  const exit={id:'N',name:'Safe zone',drop:safe};
  let jump,pose;
  function reset(){
    wing.rig.visible=false;actor.shade.visible=true;
    if(pose)for(const [bone,q] of pose)bone.quaternion.copy(q);
    jump=pose=null;
    s.window=null;s.turnBack=false;s.stage='skybreak';
    if(s.vehicle==='jet'&&s.p.y>10)s.speed=118;
  }
  function choose(){
    const options=corridorOpen(world)?[exit,...sectors]:sectors;
    s.window=options.find(c=>dist(c.drop,s.p)<=jumpRadius)||null;
  }
  function eject(ride){
    const zone=s.window;
    jump={zone,jet:ride,t:0,origin:s.p.clone(),speed:s.speed,yaw:s.yaw,offset:new V(0,0,0),
      duration:clamp(s.p.y/25,6,12)};
    s.ride=s.vehicle=s.window=null;s.stage='chute';s.hp=100;s.yaw=0;
    resetMotion();actor.shade.visible=false;wing.rig.visible=true;
    actor.move(0,.25);
    pose=[];
    for(const side of ['Left','Right'])for(const name of ['Arm','ForeArm','UpLeg','Leg']){
      const bone=actor.root.getObjectByName('mixamorig'+side+name);
      pose.push([bone,bone.quaternion.clone()]);
    }
    ride.model.parts.canopy.visible=false;
    for(const part of ride.model.parts.pilot)part.visible=false;
    s.goal=zone.name+'   /   Parachute deploying';s.hint='';
    s.keys='Arrows Steer canopy    TAB Map    ESC Pause';
    wing.rig.position.copy(s.p);wing.canopy(0);
    sound.smoke();report('Ejected  ·  '+zone.name,1.6);
  }
  function descend(dt,f,side){
    const {zone,jet,origin,offset,duration,speed,yaw}=jump;
    const t=jump.t+=dt,u=Math.min(1,t/duration);
    if(t>=.72&&t-dt<.72)sound.flutter();
    jet.p.x+=sin(yaw)*speed*dt;jet.p.z-=cos(yaw)*speed*dt;jet.p.y+=12*dt;
    jet.model.thrust(.65,s.t);
    // The canopy guides Leon to the clearing. Steer the final approach
    // inside the marker to pick which vehicle to reach first.
    offset.x=clamp(offset.x+side*dt*12,-39,39);
    offset.z=clamp(offset.z-f*dt*12,-29,28);
    if(zone===exit)offset.clampLength(0,16);
    const glide=1-(1-u)**2;
    s.p.lerpVectors(origin,zone.drop,glide);
    s.p.x+=offset.x*glide;s.p.z+=offset.z*glide;
    const ground=land(s.p.x,s.p.z);
    s.p.y=Math.max(ground+.14,origin.y*(1-u)+.14*u+9*sin(PI*Math.min(1,t/1.5)));
    actor.root.position.copy(s.p);
    for(const [bone,q] of pose)bone.quaternion.copy(q);
    surrender(actor.root,.94);
    for(const [bone] of pose){
      if(bone.name.endsWith('UpLeg'))bone.rotateX(-.28);
      else if(bone.name.endsWith('Leg'))bone.rotateX(.5);
    }
    wing.rig.position.copy(s.p);wing.rig.rotation.z=.04*sin(3*t)-side*.07;
    wing.canopy(6.42+Math.min(t,3));
    s.keys='Arrows Steer canopy    TAB Map    ESC Pause';
    s.goal=zone.name+'   /   '+Math.ceil(s.p.y-ground)+' m to ground';
    s.hint=zone===exit?'Touch down in the safe zone':'← Falcon     ↑ Bison     Badger →';
    if(u<1)return;
    for(const r of rides){
      if(!r.hp||r===jet)continue;
      const d=dist(r.p,s.p);
      if(d<5){
        const a=Math.atan2(s.p.x-r.p.x,s.p.z-r.p.z);
        s.p.x=r.p.x+5*sin(a);s.p.z=r.p.z+5*cos(a);
      }
    }
    jet.p.copy(jet.home);jet.hp=jet===wing.lead?0:100;jet.yaw=0;
    jet.model.root.rotation.set(0,0,0);
    jet.model.parts.canopy.visible=true;
    for(const part of jet.model.parts.pilot)part.visible=true;
    zone.dropped=true;
    s.selected=zone===exit?null:zone;
    s.p.y=land(s.p.x,s.p.z)+.14;
    reset();resetMotion();s.grace=4;sound.clank();save();
    report(zone.name+'  ·  Checkpoint saved');
  }
  function fly(dt,keys,use,f,side,boost){
    const {p}=s,ride=rides[s.ride],model=ride.model;
    const rolling=s.speed<85&&p.y<4;
    if(rolling){
      s.speed=Math.min(85,s.speed+dt*37);
      s.keys='Automatic takeoff    TAB Map    ESC Pause';
      s.hint='Launching  ·  Climb out';
    }else{
      s.speed=damp(s.speed,keys.has('KeyB')?68:boost?185:118,2,dt);
      if(Math.abs(p.x)>1710||Math.abs(p.z)>2880)s.turnBack=true;
      if(s.turnBack){
        const error=Math.atan2(-p.x,p.z)-s.yaw;
        side=clamp(Math.atan2(sin(error),cos(error))*3,-1,1);
        if(Math.abs(p.x)<1700&&Math.abs(p.z)<2790)s.turnBack=false;
      }
      s.roll=damp(s.roll,side*1.03,5.5,dt);
      s.yaw+=sin(s.roll)*1.34*dt;
      s.pitch=damp(s.pitch,p.y<105?.52:f*.4,4,dt);
      p.y=clamp(p.y+sin(s.pitch)*s.speed*dt,Math.min(115,p.y+dt*43),340);
      s.keys='←→ Bank   ↑↓ Climb/dive   Hold SPACE Fire   Tap SPACE Eject   Q Route   TAB Map';
      s.hint=s.turnBack?'Returning to the valley':'Fly within '+jumpRadius+' m of a gold drop zone';
    }
    p.x+=sin(s.yaw)*s.speed*dt;p.z-=cos(s.yaw)*s.speed*dt;
    if(!rolling)p.y=Math.max(p.y,land(p.x,p.z)+65*smoothstep(p.y,4,80));
    ride.p.copy(p);ride.yaw=s.yaw;
    model.root.rotation.set(s.pitch,-s.yaw,-s.roll,'YXZ');model.thrust(s.speed/185,s.t);
    choose();
    if(s.window&&!rolling){
      s.hint=offer(s,'EJECT   /   '+s.window.name.toUpperCase());
      if(use)eject(ride);
    }else if(use)report('Outside drop zone  ·  Circle back');
  }
  return {reset,fly,descend,get zone(){return jump?.zone;},get departing(){return jump?.jet;}};
}
