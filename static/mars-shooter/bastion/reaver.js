import {carapace} from './carapace.js';
import * as THREE from 'three';
import {buildReaver} from '../../last-orbit/reaver-mesh.js';
import {creatureVoice} from '../../last-orbit/reaver-voice.js';
import {lanePoint} from '../spaceport.js';

// Only one appears at a time. Keep the film's articulated model and voice
// alive across the cut, then reuse them for the next attack.
export function createReaver(g){
  const {scene,world,state,music,toast}=g;
  const {root:model,pose,setDamage}=buildReaver(),voice=creatureVoice(music.music.context,undefined,4,g.mix.creatures,carapace);
  voice.warm();
  const root=new THREE.Group();
  root.add(model);scene.add(root);root.visible=false;
  model.position.y=.94; // The film rig pivots at the abdomen, Mars actors at the feet.
  const point=(y,z)=>new THREE.Vector3(0,y,z).applyQuaternion(root.quaternion).add(root.position);
  const actor={root,setDamage,type:'reaver',name:'Reaver',span:6,feet:[],hitRadius:1.06,
    aimPoint:()=>point(1.27,-.3),hitPoints:()=>[point(1.27,-.3),point(1.18,-1.64),point(1.41,.92)]};
  const start=new THREE.Vector3(),end=new THREE.Vector3(),last=new THREE.Vector3();
  let timer=0,nextCry=0,previousHp=0,flash=0,heading=0;
  const cry=name=>{
    const delta=root.position.clone().sub(g.camera.position),d=Math.max(1,delta.length());
    const yaw=g.camera.rotation.y;
    voice.play(name,(delta.x*Math.cos(yaw)-delta.z*Math.sin(yaw))/d,Math.min(1,18/d));
  };
  function reset(){
    setDamage(0);root.visible=false;voice.stop();pose(0,0,'stalk',100,0,false);
    timer=flash=nextCry=0;previousHp=actor.maxHp;
  }
  function stage(x,y,z,yaw,dt,time,action){
    root.visible=true;root.position.set(x,y,z);root.rotation.set(0,yaw,0,'YXZ');
    pose(dt,time,action,100,0,action==='stalk');
  }
  function breach(dt,flank,front){
    const lane=(s,x,r)=>front?[x,front+20-r]:lanePoint(s,x,r);
    const p=root.position;
    timer+=dt;
    if(actor.stage==='approach'){
      if(flank&&timer<3.8){
        const [x,z]=lane(actor.side,-20.5,37);
        root.rotation.y=Math.atan2(p.x-x,p.z-z);
        p.x+=(x-p.x)*dt*1.6;p.z+=(z-p.z)*dt*1.6;p.y=world.terrain.heightAt(p.x,p.z);
        if(timer>=3.1&&timer-dt<3.1)cry('growl');
        return true;
      }
      const [x,z]=lane(actor.side,flank?-9:actor.offset,31);
      const distance=Math.hypot(p.x-x,p.z-z),step=Math.min(1,dt*6.6/(distance||1));
      p.x+=(x-p.x)*step;p.z+=(z-p.z)*step;p.y=world.terrain.heightAt(p.x,p.z);
      if(step===1){
        actor.stage='coil';timer=0;start.copy(p);
        const [tx,tz]=lane(actor.side,actor.offset===0?4.55:2.25,20);
        end.set(tx,world.colony.deck,tz);
        heading=Math.atan2(p.x-tx,p.z-tz);root.rotation.y=heading;
        cry('growl');toast('REAVER · INCOMING LEAP');
      }
    }else if(actor.stage==='coil'){
      if(timer>=.8){actor.stage='leap';timer=0;cry('strike');}
    }else if(actor.stage==='leap'){
      const u=Math.min(1,timer/1.05);
      p.lerpVectors(start,end,u);p.y+=4*2.85*u*(1-u);
      // Turn toward the deck as the claws come down.
      const facing=Math.atan2(end.x-g.player.x,end.z-g.player.z);
      const turn=facing-heading;
      root.rotation.y=heading+Math.atan2(Math.sin(turn),Math.cos(turn))*THREE.MathUtils.smoothstep(u,.64,1);
      if(u===1){
        actor.stage='wall';actor.cooldown=.35;
        toast('REAVER ON THE WALL');
        g.fx.burst(p,12,'spark');g.sounds.impact();
      }
    }else return false;
    return true;
  }
  function update(dt){
    const {hp,maxHp,stage,strikeUntil}=actor;
    if(hp<previousHp)flash=1;
    if(hp<=0){cry('collapse');return;}
    if(hp<=maxHp*.54&&previousHp>maxHp*.54){cry('rupture');nextCry=state.time+.7;}
    else if(hp<previousHp&&state.time>=nextCry){cry('wound');nextCry=state.time+.52;}
    previousHp=hp;flash=Math.max(0,flash-dt*7);
    const action=stage==='coil'||stage==='leap'?stage:strikeUntil>state.time?'leap':'stalk';
    const moving=last.distanceToSquared(root.position)>1e-6;
    last.copy(root.position);
    pose(dt,state.time,action,hp*100/maxHp,flash,action==='stalk'&&moving);
  }
  return {actor,reset,stage,breach,update,cry,mute:voice.mute};
}
