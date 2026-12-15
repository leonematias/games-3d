import * as THREE from 'three';

import {turretEffects,heavyMG} from './turret-fx.js';
import {sides} from './spaceport.js';
import {startRun,advanceRun} from './crew-resupply.js';

export function siegeCombat({radio,scene,world,enemies,player,state,sounds,fx,damageEnemy,toast,story=false}){
  const fort=world.colony,stations=fort.turrets,orbs=[];
  const orbGeometry=new THREE.IcosahedronGeometry(.55,2),orbMaterial=new THREE.MeshBasicMaterial({color:0x98ff46});
  const glow=new THREE.SpriteMaterial({map:world.glow,color:0x73ff27,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false});
  let mounted=null,healing=null,healTime=0;
  const earRight=new THREE.Vector3(),vertical=new THREE.Vector3(0,1,0);
  const hull={hp:100},effects=turretEffects(scene,fort.surface);
  let nextWhistle=0,nextEngine=0;
  const bearing=new THREE.Vector3();
  function panAt(point){return bearing.copy(point).sub(player).normalize().dot(earRight);}
  for(const s of stations){
    s.range=s.flame?21:38;
    s.warning=new THREE.Mesh(new THREE.SphereGeometry(.24,12,8),new THREE.MeshBasicMaterial({color:0xffa526}));
    s.warning.position.copy(s.home);s.warning.position.y+=2.75;s.warning.visible=false;scene.add(s.warning);
  }
  function plasma(e){
    const mesh=new THREE.Mesh(orbGeometry,orbMaterial),halo=new THREE.Sprite(glow);halo.scale.setScalar(3.2);mesh.add(halo);scene.add(mesh);
    const start=e.aimPoint();mesh.position.copy(start);
    orbs.push({mesh,start,time:0,duration:Math.max(3.8,start.distanceTo(fort.ship.position)/9)});
    e.cooldown=11;sounds.spit();
  }
  function pop(b,intercepted=true){
    if(intercepted)state.hit=.12;
    fx.burst(b.mesh.position,12,'spark');scene.remove(b.mesh);orbs.splice(orbs.indexOf(b),1);
  }
  function fly(dt){
    if(state.time>=267&&state.time<306&&state.time>=nextEngine){
      const distance=player.distanceTo(fort.ship.position);
      sounds.engine(.62/(1+distance*.017),panAt(fort.ship.position));nextEngine=state.time+.52;
    }
    for(const b of [...orbs]){
      b.time+=dt;const u=Math.min(1,b.time/b.duration);
      b.mesh.position.lerpVectors(b.start,fort.ship.position,u);b.mesh.position.y+=1.6*u+Math.sin(Math.PI*u)*17;
      if(u===1){pop(b,false);hull.hp=Math.max(0,hull.hp-10);sounds.impact();toast('PLASMA IMPACT · HULL '+hull.hp+'%');}
    }
    if(orbs.length&&state.time>=nextWhistle){
      const leading=orbs.reduce((a,b)=>a.time/a.duration>b.time/b.duration?a:b);
      sounds.plasmaWhistle(leading.time/leading.duration,panAt(leading.mesh.position));nextWhistle=state.time+.32;
    }
  }
  function aimedOrb(origin,dir,maxDistance,width){
    let best=null,nearest=maxDistance;
    for(const b of orbs){const delta=b.mesh.position.clone().sub(origin),along=delta.dot(dir);
      if(along>0&&along<nearest&&delta.addScaledVector(dir,-along).length()<width&&world.clearLine(origin,b.mesh.position)){best=b;nearest=along;}
    }
    return best;
  }
  function wound(s,damage){
    if(s.hp<=0)return;s.hp=Math.max(0,s.hp-damage);
    if(!s.hp){if(!s.stock)s.cooldown=4;s.route=null;s.cargo.visible=false;s.mixer?.stopAllAction();s.soldier.rotation.z=Math.PI*.48;s.bar.visible=false;toast('GUNNER DOWN · '+['NORTH','EAST','SOUTH','WEST'][s.index]+' STATION VACANT');}
  }
  const nearbyPoint=new THREE.Vector3();
  function stationDistanceSquared(position){
    nearbyPoint.copy(position);nearbyPoint.y+=1.3;
    return player.distanceToSquared(nearbyPoint);
  }
  function closeStation(){
    let nearest=null,best=2.65**2;
    for(const s of stations){
      if(s.hp<=0||s.hp>=100)continue;
      const distance=stationDistanceSquared(s.soldier.position);
      if(distance<best){nearest=s;best=distance;}
    }
    return nearest;
  }
  const vacantStation=()=>stations.find(s=>!s.disabled&&(story||s.hp===0)&&stationDistanceSquared(s.home)<2.65**2);
  function toggle(){
    if(mounted){if(story)mounted.soldier.visible=true;mounted=null;return;}
    const s=vacantStation();
    if(story&&s?.manualStock===0){toast('STATION EMPTY · FIND GOLD CROSS');return;}
    if(s){
      mounted=s;
      if(story){
        s.soldier.visible=false;
        if(!s.flame)s.cooldown=0;
      }
      player.x=s.home.x;player.z=s.home.z;toast('STATION CONTROL · SPACE FIRE / E LEAVE');
    }
  }
  function interact(dt,space){
    if(!space||mounted){healing=null;healTime=0;return false;}
    // Holding fire after treatment should not discharge a round into the crew.
    if(healing?.hp===100&&stationDistanceSquared(healing.soldier.position)<2.65**2)return true;
    const wounded=closeStation();
    if(wounded!==healing){healTime=0;healing=wounded;}
    if(!wounded)return false;
    healTime+=dt;
    if(healTime>=2){wounded.hp=100;healTime=0;sounds.pickup();toast('GUNNER STABILIZED');}
    return true;
  }
  function aim(s,dir){s.pivot.rotation.order='YXZ';s.pivot.rotation.y=Math.atan2(-dir.x,-dir.z);s.pivot.rotation.x=Math.asin(THREE.MathUtils.clamp(dir.y,-1,1));}
  function fire(s,dir,manual=false){
    const origin=s.pivot.position,range=s.range,heavy=manual&&story&&!s.flame;
    aim(s,dir);
    const orb=manual&&aimedOrb(origin,dir,range,s.flame?2.5:1.1);
    let victim=null,nearest=range;
    for(const e of enemies){if(e.hp<=0)continue;
      const point=e.aimPoint(),delta=point.clone().sub(origin),along=delta.dot(dir);
      if(along<=0||along>range||delta.addScaledVector(dir,-along).length()>e.hitRadius+(s.flame?.9+along*.21:.16)||!world.clearLine(origin,point,0))continue;
      if(s.flame){damageEnemy(e,36,point,null,origin,manual);e.burn=2;e.crewBurn=!manual;}else if(along<nearest){victim=e;nearest=along;}
    }
    const end=origin.clone().addScaledVector(dir,nearest);
    if(orb&&(s.flame||orb.mesh.position.distanceTo(origin)<nearest)){end.copy(orb.mesh.position);pop(orb);}
    else if(victim)damageEnemy(victim,heavy?heavyMG.damage:42,victim.aimPoint(),'rifle',origin,manual);
    const muzzle=s.muzzle.getWorldPosition(new THREE.Vector3());
    // Clip the stream at physical cover before emitting the moving flame.
    if(s.flame){for(let d=.3;d<nearest;d+=.7){const sample=muzzle.clone().addScaledVector(dir,d);if(world.isSolid(sample)){end.copy(sample);break;}}}
    effects.shot(s,end);
    const offset=s.pivot.position.clone().sub(player),distance=offset.length();
    if(heavy)heavyMG.sound(sounds,s.muzzle);
    else if(s.audioTimer<=0){
      const gain=.73/(1+distance*.068),pan=THREE.MathUtils.clamp(offset.dot(earRight)/(distance||1),-.85,.85);
      if(s.flame)sounds.turretFlame(gain,pan,s.index);else sounds.turretGun(gain,pan);
      s.audioTimer=s.flame?.15:.12;
    }
    s.flash=.13;
    if(heavy){
      // Carry fractional frames through a sustained burst, never accumulate
      // time while idle or inherit the crew's pause between salvos.
      s.cooldown+=heavyMG.interval;
      state.blastShake=Math.max(state.blastShake,heavyMG.shake);
    }else{
      s.salvo=((s.salvo||0)+1)%3;s.cooldown=s.flame?.20:s.salvo?.09:.34;
    }
    // Operators draw from their own pad allocation. Leaving a gun and
    // handing it back to a squad member cannot replenish that allocation.
    if(manual&&story){s.manualStock--;return;}
    if(--s.stock===0){
      if(manual||story)s.cooldown=4;else {
        startRun(s,fort);
        radio.say(sides[s.index].toLowerCase(),0);
      }
    }
  }
  function operate(dt,dir,firing){
    earRight.crossVectors(dir,vertical).normalize();effects.update(dt);
    for(const s of stations){
      s.readyLamp.visible=!s.disabled&&(story&&s===mounted?s.manualStock:s.stock)>0&&(s.hp>0||s===mounted);
      s.warning.visible=!!s.route&&s.hp>0&&Math.sin(state.time*8)>-.3;
      effects.nozzle(s,dt);s.cooldown-=dt;s.audioTimer-=dt;s.flash=Math.max(0,s.flash-dt);
      if(s.flame){
        s.rotor.rotation.z+=dt*3*s.flash/.13;
        s.heat=Math.max(s.flash/.13,(s.heat||0)*Math.exp(-dt*2.6));
        s.vents.color.setRGB(.29+s.heat*3,.036+s.heat*.58,.008+s.heat*.05);
      }
      s.rotor.position.z=s.flash*.78;
      if(s.hp>0){
        if(!story)s.mixer?.update(dt);
        if(s.route)advanceRun(s,fort,dt);
        s.bar.position.copy(s.soldier.position);s.bar.position.y+=2.15;s.bar.scale.x=1.45*s.hp/100;
        s.bar.material.color.setHex(s.hp<35?0xff5544:s.route?0xffbd69:0x83f2bd);
      }
      if(s===mounted){
        if(!story&&!s.stock&&s.cooldown<=0)s.stock=s.capacity;
        // Converge the barrel on the sight line from the operator's eye.
        let distance=s.range;
        for(const e of enemies){if(e.hp<=0)continue;const point=e.aimPoint(),delta=point.clone().sub(player),d=delta.dot(dir);
          if(d>0&&d<distance&&delta.addScaledVector(dir,-d).length()<=e.hitRadius&&world.clearLine(player,point))distance=d;
        }
        const orb=aimedOrb(player,dir,distance,1.1);if(orb)distance=orb.mesh.position.distanceTo(player);
        const barrel=player.clone().addScaledVector(dir,distance).sub(s.pivot.position).normalize();
        aim(s,barrel);
        if(story&&!s.flame){
          if(!firing)s.cooldown=Math.max(0,s.cooldown);
          else{
            s.cooldown=Math.max(-dt,s.cooldown);
            while(s.cooldown<=0&&s.manualStock>0)fire(s,barrel,true);
          }
        }else if(firing&&s.cooldown<=0&&(!story||s.manualStock>0))fire(s,barrel,true);
        continue;
      }
      if(s.disabled||!s.remote&&!s.hp||s.route||s.cooldown>0)continue;
      if(story){
        if(s.holdingFire||!s.remote&&s.hp<=20)continue;
        if(!s.stock)s.stock=s.capacity;
      }
      let victim=null,best=Infinity;const range=s.range;
      for(const e of enemies){if(e.hp<=0||e.root.position.distanceToSquared(s.pivot.position)>range**2)continue;
        const crewUnderAttack=e.stage==='wall'&&stations.some(g=>g.hp>0&&g.soldier.position.distanceToSquared(e.root.position)<9);
        const score=crewUnderAttack?-65:e.stage==='yard'?e.root.position.distanceTo(fort.intel)-60:e.root.position.distanceTo(s.pivot.position);
        if(score<best&&world.clearLine(s.pivot.position,e.aimPoint(),0)){best=score;victim=e;}
      }
      if(victim){
        fire(s,victim.aimPoint().sub(s.pivot.position).normalize());
        if(story)s.cooldown*=s.remote?10:s.ordered?1.8:5.5;
      }
      else s.cooldown=.14;
    }
    effects.finish(dt);
  }
  function hint(){
    if(story&&mounted&&!mounted.manualStock)return 'EMPTY · E TO LEAVE · FIND GOLD CROSS';
    if(mounted)return mounted.stock||story?'SPACE · FIRE STATION     E · LEAVE':'RECHARGING · '+Math.ceil(mounted.cooldown)+'s';
    const s=story?vacantStation():closeStation()||vacantStation();if(!s){
      const away=stations.find(st=>st.hp>0&&st.route&&stationDistanceSquared(st.home)<2.65**2);
      return away?'CREW ON AMMO RUN · COVER '+sides[away.index]+' WALL':'';
    }
    if(story||s.hp===0)return 'E · TAKE '+(s.flame?'FLAME TURRET':'HEAVY MACHINE GUN');
    return 'HOLD SPACE · HEAL '+Math.floor(healTime/2*100)+'%';
  }
  function clearFire(){effects.clear();for(const s of stations)s.flowTime=0;}
  return {clearFire,plasma,fly,aimedOrb,pop,orbs,hull,wound,toggle,interact,operate,hint,get mounted(){return mounted;}};
}
