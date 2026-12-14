import {acidSpit} from './acid.js';
import {fitArmor} from './bastion-details.js';
import * as THREE from 'three';
import {INNER,OUTER,lanePoint,sides} from './spaceport.js';
import {siegeCombat} from './siege-combat.js';
import {createEvacuation} from './evacuation.js';
import {createCloseSwarm} from './close-swarm.js';
import {createSwarm} from './swarm.js';

export function createSiege({radio,scene,world,level,actors,enemies,player,state,sounds,fx,hurt,damageEnemy,win,lose,camera,toast}){
  const fort=world.colony,status={wave:0,phase:'assault',supplies:0,spawned:0};
  const capacity=1024,swarm=createSwarm(scene,capacity+160),reserve=new Map();
  const acid=acidSpit(scene,world,camera);
  const combat=siegeCombat({radio,scene,world,enemies,player,state,sounds,fx,damageEnemy,toast});
  const updateCloseSwarm=createCloseSwarm(scene,actors);
  const remains=createSwarm(scene,12),shells=[],char=new THREE.Color(.24,.19,.18);
  let nextShell=0,nextAlarm=0;
  function leaveShell(e){
    if(!['wall','crest','climb'].includes(e.stage)||e.root.position.y<fort.deck-.5)return;
    const slot=nextShell++%12,body=shells[slot]??=remains.make('small',slot);
    body.active=true;body.tint=char;body.root.position.copy(e.root.position);
    body.root.position.y=fort.deck+.18;
    body.root.rotation.set(.24,e.root.rotation.y,2.62);
    remains.draw(shells,0);
  }
  const cinematic=createEvacuation(fort,camera,sounds,scene,world,enemies);
  let waveSpawned=0,sequence=0,entry=false,shipCalled=false,lastExtra=0;
  // Far ridge formations share the foreground geometry. Their paths stay beyond
  // the playable approaches and give the later waves a visible second rank.
  const horizon=Array.from({length:160},(_,i)=>{
    const e=swarm.make('small',i);e.active=true;e.root.scale.setScalar(.78);return e;
  });
  function drawSwarm(t,wave){
    const count=status.wave*32;
    for(let i=0;i<count;i++){
      const e=horizon[i],side=wave.sides[i%wave.sides.length];
      const offset=((i*47)%97)-48,depth=62+((i*13-t*.86)%15+15)%15;
      const [x,z]=lanePoint(side,offset,depth);
      e.root.position.set(x,world.terrain.heightAt(x,z),z);e.root.rotation.y=Math.PI-side*Math.PI/2;
    }
    swarm.draw(enemies.concat(horizon.slice(0,count)),t);
  }
  function spawn(wave){
    const n=waveSpawned++,side=wave.sides[n%wave.sides.length],offset=((n*17+status.wave*3)%31)-15;
    let type=n%5===3?'medium':'small';
    if(status.wave>=3&&n%21===8)type='spitter';
    if(status.wave>=4&&n%27===14)type='large';
    if(status.wave===5&&n===0)type='boss';
    if(state.time>=270&&n%18===0&&type!=='boss')type='spitter';
    if(enemies.length>=capacity)return;
    if(type==='boss'){toast('SIEGE BEHEMOTH · '+sides[side]+' WALL');radio.say('wave5',3);}
    let e=reserve.get(type)?.pop();
    if(!e){
      e=['small','medium'].includes(type)?swarm.make(type,sequence):actors.spawnEnemy(type,sequence,{healthScale:type==='boss'?1.65:1.15});
      if(!e.instanced)scene.add(e.root);
      e.maxHp=e.instanced?(type==='small'?48:96):e.hp;
    }
    Object.assign(e,{index:sequence++,hp:e.maxHp,active:true,aware:true,strikeUntil:0,burn:0,crewBurn:false,stage:'approach',side,offset,age:0,cooldown:2,dead:0});
    const [x,z]=lanePoint(side,offset,54+n%6);e.root.position.set(x,world.terrain.heightAt(x,z),z);e.root.rotation.set(0,0,0,'YXZ');e.root.visible=true;if(type==='large')fitArmor(e);e.play?.(type==='boss'?'walk':'run');enemies.push(e);status.spawned++;
  }
  function move(e,x,z,y,speed,dt){
    const p=e.root.position,dx=x-p.x,dy=y-p.y,dz=z-p.z,d=Math.hypot(dx,dy,dz),step=Math.min(1,speed*dt/(d||1));
    if(Math.hypot(dx,dz)>.05)e.root.rotation.y=Math.atan2(-dx,-dz);
    p.x+=dx*step;p.y+=dy*step;p.z+=dz*step;return step===1;
  }
  function spit(e,station=null){
    const aim=station?station.soldier.position.clone().add(new THREE.Vector3(0,1.15,0)):player;
    acid.launch(e,aim,15,station);sounds.spit();e.cooldown=4;
  }
  function acidContact({position,velocity,station},blocked){
    const hit=position.distanceToSquared(player)<.8;
    if(hit){hurt(7,position.clone().sub(velocity));state.slime=.7;}
    const crewHit=station&&station.hp>0&&position.distanceToSquared(station.soldier.position.clone().add(new THREE.Vector3(0,1.15,0)))<.85;
    if(crewHit)combat.wound(station,9);
    return crewHit||hit||blocked;
  }
  function bug(e,dt){
    const p=e.root.position,speed=e.type==='boss'?2.5:e.type==='large'?3.7:4.5+e.index%5*.24;
    e.age+=dt;e.cooldown-=dt;e.mixer?.update(dt);
    if(e.burn>0){e.burn-=dt;damageEnemy(e,25*dt,e.aimPoint(),null,null,!e.crewBurn);if(e.hp<=0)return;}
    if(e.stage==='yard'&&p.distanceToSquared(fort.intel)<1.35**2){lose('INTEL LOST','A bug reached the vault and destroyed the mission intelligence.');return;}
    if(e.type==='spitter'&&fort.ship.visible&&e.stage==='approach'&&e.index%2===0){
      const [x,z]=lanePoint(e.side,e.offset,34);
      if(Math.hypot(x-p.x,z-p.z)>1){move(e,x,z,world.terrain.heightAt(x,z),speed,dt);return;}
      if(e.cooldown<=0)combat.plasma(e);return;
    }
    const station=fort.turrets[e.side];
    if(e.type==='spitter'&&station.hp>0&&e.cooldown<=0){
      const head=station.soldier.position.clone();head.y+=1.15;
      if(p.distanceToSquared(head)<34**2&&world.clearLine(e.aimPoint(),head)){spit(e,station);return;}
    }
    if(e.stage==='wall'&&station.hp>0&&Math.abs(station.soldier.position.y-fort.deck)<.25&&(e.index%6===0||p.distanceToSquared(station.soldier.position)<6)){
      const gunner=station.soldier.position;
      if(Math.hypot(p.x-gunner.x,p.z-gunner.z)>1.45)move(e,gunner.x,gunner.z,fort.deck,speed,dt);
      else if(e.cooldown<=0){e.strikeUntil=state.time+.55;combat.wound(station,e.type==='large'?15:7);e.cooldown=1.8;}
      return;
    }
    if(e.type==='spitter'&&e.cooldown<=0&&p.distanceToSquared(player)<42**2&&world.clearLine(e.aimPoint(),player)){spit(e);return;}
    const reach=e.type==='boss'?4:1.65;
    if(p.distanceToSquared(player)<(reach+1)**2&&Math.abs(p.y+1-player.y)<2&&world.clearLine(e.aimPoint(),player)){
      if(e.cooldown<=0){e.strikeUntil=state.time+.55;hurt(e.type==='boss'?18:4,p);e.cooldown=2.4;}return;
    }
    // Exterior lanes, vertical face, lip, then the same interior ramp the player uses.
    const waypoint=(offset,radius,y,rate)=>{const [x,z]=lanePoint(e.side,offset,radius);return move(e,x,z,y,rate,dt);};
    if(e.stage==='approach'){
      const r=OUTER+.45;
      if(waypoint(e.offset,r,fort.floor,speed))e.stage='climb';
    }else if(e.stage==='climb'){
      e.root.rotation.x=Math.min(Math.PI/2,e.root.rotation.x+dt*3);
      if(waypoint(e.offset,OUTER+.45,fort.deck+.45,2.2))e.stage='crest';
    }else if(e.stage==='crest'){
      e.root.rotation.x=Math.max(0,e.root.rotation.x-dt*2);
      if(waypoint(e.offset,20,fort.deck,speed))e.stage='wall';
    }else if(e.stage==='wall'){
      e.root.rotation.x=0;
      if(player.y>fort.deck+.6&&p.distanceToSquared(player)<64){
        move(e,player.x,player.z,fort.deck,speed,dt);
      }else if(waypoint((e.index%5-2)*.72,INNER,fort.deck,speed))e.stage='ramp';
    }else if(e.stage==='ramp'){
      if(waypoint((e.index%5-2)*.72,8,fort.floor,speed))e.stage='yard';
    }else{
      const intel=fort.intel;
      // Move around the landing pad via the west service aisle.
      const east=p.x>2&&p.z>-7&&p.z<7;
      const cross=p.x> -8&&Math.abs(p.z)>=7;
      const x=east?p.x:cross?-9:intel.x,z=east?(p.z<0?-8:8):cross?p.z:intel.z;
      move(e,x,z,fort.floor,speed*.74,dt);
      if(p.distanceToSquared(intel)<1.35**2)lose('INTEL LOST','A bug reached the vault and destroyed the mission intelligence.');
    }
  }
  function update(dt){
    const t=state.time;
    if(status.phase==='departing'){if(cinematic.step(dt))win();return;}
    fort.arrival(t);
    const index=level.waves.findLastIndex(w=>t>=w.start),wave=level.waves[index];
    if(index+1!==status.wave){status.wave=index+1;waveSpawned=0;status.phase='assault';sounds.siren();toast('WAVE '+status.wave+' · '+wave.name.toUpperCase());if(status.wave<5)radio.say('wave'+status.wave);}
    // Release conspicuous packs, with enough space between them to reload.
    const packSize=3*(4+status.wave),packCount=Math.ceil(wave.count/packSize);
    const due=Math.min(wave.count,packSize*(1+Math.floor((t-wave.start)*packCount/(wave.end-wave.start))));
    while(waveSpawned<due)spawn(wave);
    if(status.wave<5&&t>=wave.end&&status.phase==='assault'){status.phase='resupply';status.supplies++;toast('RESUPPLY · AMBER ROUNDS / CYAN ENERGY');radio.say('resupply');sounds.pickup();}
    fort.updateLockers(status.supplies>0,dt);
    if(t>=270&&!shipCalled){shipCalled=true;radio.say('plasma',3);}
    if(t>=level.rescueTime){
      if(t-lastExtra>=.85/3){spawn(wave);lastExtra=t;}
      if(status.phase==='assault'){status.phase='landing';toast('SHUTTLE INBOUND · STAND CLEAR OF PAD');}
      if(t>=level.rescueTime+7){
        if(status.phase==='landing'){status.phase='boarding';radio.say('boarding',4);toast('BOARD THE SHUTTLE · SOUTH RAMP');}
        if(Math.abs(player.x)<1.95&&player.z>=3.5&&player.z<=6.9)entry=true;
        if(Math.abs(player.x)>2.2||player.z>7||player.z< -3.5)entry=false;
        if(entry&&Math.abs(player.x)<1.93&&player.z<3.1&&player.z>0){status.phase='departing';acid.clear();toast('ABOARD · LIFTING OFF');return;}
      }
    }
    for(let i=enemies.length-1;i>=0;i--){
      const e=enemies[i];if(e.hp>0&&e.active)bug(e,dt);if(state.mode!=='playing')return;
      if(e.hp<=0||!e.active){if(e.hp<=0)leaveShell(e);e.active=false;e.root.visible=false;enemies.splice(i,1);if(!reserve.has(e.type))reserve.set(e.type,[]);reserve.get(e.type).push(e);}
    }
    acid.update(dt,acidContact);
    let nearest=null,best=16*16;
    for(const e of enemies){
      if(!['wall','ramp','yard'].includes(e.stage))continue;
      const distance=e.root.position.distanceToSquared(fort.intel);
      if(distance<best){best=distance;nearest=e;}
    }
    if(nearest&&!status.intruder&&t>=nextAlarm){
      sounds.vaultAlarm();radio.say('vault',2);nextAlarm=t+4;
    }
    status.intruder=nearest;
    fort.beacon.color.setHex(nearest?(Math.sin(t*9)>0?0xff3327:0xb52018):0x82f8ea);
    combat.fly(dt);if(!combat.hull.hp){fort.ship.visible=false;sounds.explosion();lose('SHUTTLE LOST','Plasma destroyed Ares Seven. Intercept the green orbs or eliminate the spitters.');return;}
    updateCloseSwarm(enemies,player,t,dt);
    drawSwarm(t,wave);
  }
  return {status,update,warmup:acid.warmup,combat,cinematic};
}
