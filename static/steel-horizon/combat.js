import * as T from 'three';
import {flashTank,updateTankFlash,driveTracks} from '../tankterrain/models.js';
import {V} from './art.js';
import {land as valleyHeight} from './valley.js';
import {activeFoe,fleet} from './field.js';
import {orient} from './projectiles.js';

export function combat(world,sound){
  const {enemies,scene,fx,rounds,groundHeight:land=valleyHeight,vehicles=fleet}=world;
  const shots=[],trailPoint=new V(),arc=new V();
  const vapor=new T.Color(0xf9f5ec),mist=new T.Color(0xbfcada);
  let slot=0,lastPass=-1;
  function shot(start,end,speed,target,air,hostile=false,heavy=false,wing=false,small=false){
    const kind=small?(hostile?'redTrace':'trace'):air?(hostile?'interceptor':'missile'):heavy?'heavy':hostile?'incoming':'shell';
    const mesh=rounds.create(kind),offset=new V();
    // The graphic leaves alternating wings and blends onto the existing
    // game path. Hit timing stays independent of the model's dimensions.
    if(wing){
      const rack=world.jet.parts.missiles;
      const mount=rack[slot++%rack.length];
      mount.getWorldPosition(offset).sub(start);
      mount.visible=false;
      mount.userData.ready=.64;
    }
    mesh.position.copy(start).add(offset);
    shots.push({mesh,small,hostile,offset,pos:start.clone(),velocity:end.clone().sub(start).normalize().multiplyScalar(speed),target,air,age:0});
  }
  function remove(i){
    scene.remove(shots[i].mesh);shots.splice(i,1);
  }
  // Each gate guards its approach with one ranging round. The impact point
  // is fixed at launch so braking or turning after the warning beats it.
  const fuse=1.8,blastRadius=6;
  const marker=new T.Mesh(new T.RingGeometry(blastRadius-.65,blastRadius,40),
    new T.MeshBasicMaterial({color:0xffb53d,side:T.DoubleSide}));
  const shell=rounds.create('heavy');
  scene.add(marker);
  marker.visible=shell.visible=false;
  let firedGate=null,remaining=0;
  const launcher=new V(),impact=new V();
  function clear(){
    while(shots.length)remove(0);
    lastPass=-1;slot=0;
    for(const mount of world.jet.parts.missiles)mount.visible=true;
    marker.visible=shell.visible=false;firedGate=null;remaining=0;
  }
  function gateRound(s,dt,forward,report){
    if(!firedGate){
      const gate=enemies.find(e=>e.area===s.area&&e.kind==='gate'&&e.hp);
      if(!gate||gate.p.distanceTo(s.p)>(s.area==='fort'?135:190))return;
      firedGate=gate;remaining=fuse;
      launcher.copy(gate.p);launcher.y+=5;
      impact.copy(s.p).addScaledVector(forward,s.speed*fuse);
      impact.y=land(impact.x,impact.z);
      marker.position.copy(impact);marker.position.y+=.28;
      const slope=(land(impact.x,impact.z+1)-land(impact.x,impact.z-1))/2;
      marker.rotation.x=-Math.PI/2-Math.atan(slope);
      marker.visible=shell.visible=true;sound.enemyGun(0,false,true);
    }
    if(remaining<=0)return;
    if(remaining>.45&&remaining-dt<=.45)sound.incoming?.();
    remaining=Math.max(0,remaining-dt);
    const progress=1-remaining/fuse;
    shell.position.lerpVectors(launcher,impact,progress);
    shell.position.y+=100*progress*(1-progress);
    arc.subVectors(impact,launcher);arc.y+=100*(1-2*progress);
    orient(shell,arc);
    marker.material.color.setHex(Math.floor(progress*8)%2?0xff6533:0xffcb59);
    s.hint='Incoming shell  ·  Impact inside ring';
    if(remaining===0){
      marker.visible=shell.visible=false;
      sound.explosion();
      if(Math.hypot(s.p.x-impact.x,s.p.z-impact.z)<blastRadius){
        fx.ring(impact,blastRadius*1.5,{flat:true,life:.55});
        fx.dust(impact,5);
        const damage=Math.min(12,s.hp);
        s.hp-=damage;s.hurt=.5;fx.addShake(.5);sound.damage();
        report('Gate shell hit  ·  Hull −'+damage);
      }else{
        fx.explosion(impact,{size:8,ground:true});
        report('Gate shell evaded');
      }
      s.hint='';
    }
  }
  function update(s,dt,fire,report,actor){
    const {p,area,t}=s,air=area==='sky',forward=new V(Math.sin(s.yaw),0,-Math.cos(s.yaw));
    const foot=!s.vehicle,rotor=s.vehicle==='falcon'||s.vehicle==='heli';
    const armor=!foot&&!rotor&&!air;
    const vehicle=vehicles[s.ride];
    const origin=p.clone();origin.y+=foot?1.25:air||rotor?0:2;
    if(air)for(const mount of world.jet.parts.missiles){
      if(!mount.visible&&(mount.userData.ready-=dt)<=0)mount.visible=true;
    }
    let best=Infinity;
    s.lock=null;
    for(const e of enemies){
      if(!activeFoe(s,e))continue;
      if(air){
        const a=t*.43+e.x*.03,orbit=e.orbit??1;
        e.p.set(e.x+Math.sin(a)*145*orbit,145+30*Math.sin(2*a),e.z+Math.cos(a)*245*orbit);
        e.obj.root.rotation.set(0,Math.atan2(-145*Math.cos(a),245*Math.sin(a)),.42,'YXZ');
      }else if(e.kind==='gunship'){
        const a=t*.74+e.z;
        e.p.set(e.x+Math.sin(a)*31,22+Math.cos(a)*6,e.z+Math.cos(a)*20);
        e.obj.root.rotation.set(.1,Math.atan2(p.x-e.p.x,p.z-e.p.z),Math.sin(a)*.18,'YXZ');
        e.obj.spin(dt);
      }else if(foot){
        const x=e.x+Math.sin(t*1.3+e.x)*2;
        e.obj.move(Math.abs(x-e.p.x)/dt,dt,e.burst?'shoot':null);
        e.p.set(x,land(x,e.z)+.12,e.z);
        e.obj.root.rotation.y=Math.atan2(p.x-x,p.z-e.z);
      }else if(e.kind!=='gate'){
        updateTankFlash(e.obj,dt);
        const x=e.x+6*Math.sin(.68*t+e.z);
        driveTracks(e.obj,x-e.p.x);e.p.set(x,land(x,e.z),e.z);
        e.obj.root.rotation.y=Math.cos(t*.68+e.z)>0?Math.PI/2:-Math.PI/2;
        e.obj.turret.rotation.y=Math.atan2(p.x-x,p.z-e.z)-e.obj.root.rotation.y;
      }
      const d=p.distanceTo(e.p),dir=e.p.clone().sub(p);
      dir.y=0;
      const dot=dir.normalize().dot(forward);
      const lake=area==='lake';
      const inRange=d<(s.range??(foot?19:air?530:lake?136:162));
      const facing=s.freeAim||rotor||foot||lake||dot>(air ? .56 : .59)||d<(air?75:48);
      if(((inRange&&facing)||(lake&&p.z<e.z))&&d<best){
        best=d;s.lock=e;
      }
      if(e.kind==='heavy'&&d<155&&e.cool>1.4){
        report('Warden charging  ·  Steer clear',.6);
      }
      if(e.kind!=='gate'&&d<(foot?18:air?390:e.kind==='heavy'?155:120)&&(e.cool-=dt)<=0){
        const start=e.p.clone();start.y+=foot?1.25:air?0:2;
        shot(start,origin,foot?83:air?165:45,null,air,true,e.kind==='heavy',false,foot);
        if(e.kind==='heavy'){
          // Three glowing arcade shots spread across the roadway.
          for(const off of [-9,9])shot(start,origin.clone().add(new V(off,0,0)),42,null,false,true,true);
        }
        if(foot){
          e.burst=((e.burst||0)+1)%3;
          e.cool=e.burst ? .11 : 1.7;
          sound.machineGun((e.p.x-p.x)/14,true);
        }else{
          e.cool=air?2.6:e.kind==='heavy'?1.55:2.7;
          sound.enemyGun((e.p.x-p.x)/(air?120:24),air,e.kind==='heavy');
        }
      }
    }
    if(armor&&s[area+'Open'])gateRound(s,dt,forward,report);
    const tank=world[s.ride];
    if(armor&&tank.turret)tank.turret.rotation.y=s.lock?Math.atan2(s.lock.p.x-p.x,p.z-s.lock.p.z)*-1+s.yaw:0;
    s.cool-=dt;
    if(fire&&s.cool<=0){
      if(foot&&!s.lock)forward.set(Math.sin(actor.root.rotation.y),0,Math.cos(actor.root.rotation.y));
      const end=s.lock?s.lock.p.clone():origin.clone().addScaledVector(forward,300);
      if(air&&!s.lock)end.y+=300*Math.tan(s.pitch);
      if(!air&&s.lock)end.y+=foot?1.25:2;
      shot(origin,end,foot?108:air?385:190,s.lock,air||rotor,false,false,s.vehicle==='jet',foot);
      s.cool=foot ? .092 : rotor ? .55 : air ? .33 : vehicle.delay;
      if(foot)sound.machineGun();
      else if(air||rotor)sound.missile(slot%2?.42:-.42);
      else {sound.cannon();fx.addShake(.19);fx.dust(p,4);}
    }
    for(let i=shots.length-1;i>=0;i--){
      const b=shots[i],q=b.pos,e=b.target;
      if(e&&!e.hp){remove(i);continue;}
      const goal=e?e.p.clone():origin;
      if(e&&!air)goal.y+=foot?1.25:2;
      const speed=b.velocity.length();
      if(e)b.velocity.copy(goal).sub(q).normalize().multiplyScalar(speed);
      q.addScaledVector(b.velocity,dt);
      orient(b.mesh,b.velocity);
      const previous=b.mesh.position;
      b.age+=dt;
      const next=trailPoint.copy(q).addScaledVector(b.offset,1-T.MathUtils.smoothstep(b.age,0,.3));
      if(!b.small&&(b.air||b.hostile)){
        const steps=Math.ceil(previous.distanceTo(next)/(air?1.65:1));
        for(let j=0;j<steps;j++){
          arc.lerpVectors(previous,next,j/steps);
          if(air)fx.pools.smoke.emit({
            x:arc.x,y:arc.y,z:arc.z,vy:.8,life:.38,size:1.3,sizeEnd:3.7,
            color:vapor,colorEnd:mist,alpha:.39,fadeIn:.035
          });
          else fx.trail(arc,b.velocity,{size:.46,life:.25});
        }
      }
      previous.copy(next);
      if(!foot&&b.hostile&&!b.heard&&origin.distanceTo(q)<(air?86:25)){
        b.heard=true;
        if(t-lastPass>.35){sound.incoming?.((q.x-p.x)/12);lastPass=t;}
      }
      // An untargeted outgoing shot has no collision with its own origin.
      const hit=(e||b.hostile)&&goal.distanceTo(q)<(foot ? .85 : air?10:3.1)+speed*dt*.5;
      if(hit&&e){
        e.hp--;sound.hit();
        if(!e.hp){
          e.obj.root.visible=false;e.shade.visible=false;
          if(foot)fx.ring(q,1,{life:.2});
          else{
            const grounded=!air&&e.kind!=='gunship';
            fx.explosion(e.p,{size:grounded?11:9,ground:grounded});sound.explosion();
            if(grounded)fx.burn(e.p,{size:4,duration:85});
            if(!s.notice.startsWith('Gate shell')||s.ttl<1.3)report(e.kind==='gate'?'Gate breached':e.kind==='heavy'?'Heavy guard down':air?'Interceptor down':'Patrol down');
          }
        }else{
          if(foot)fx.ring(q,.5,{life:.14});
          else if(air)fx.ring(q,2.5,{life:.14});
          else fx.explosion(q,{size:2});
          if(e.obj.materials)flashTank(e.obj);
        }
      }else if(hit&&b.hostile){
        const damage=foot?3:rotor?10:air?14:Math.round(12*vehicle.armor);
        s.hp=Math.max(0,s.hp-damage);s.hurt=.5;sound.damage();fx.addShake(.5);
      }
      if(hit||q.y<land(q.x,q.z)||b.age>(e||b.hostile?5:1.5))remove(i);
    }
  }
  return {update,clear};
}
