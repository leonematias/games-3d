import * as THREE from 'three';
import {createFortifications,wavePreview} from './fortifications.js';

export function createDefense({scene,world,level,actors,enemies,player,state,sounds,fx,hurt,damageEnemy,win,lose,toast}){
 const colony=world.colony,core=colony.corePosition;
 const status={wave:0,completed:0,phase:'prepare',countdown:level.intermission||30,coreHp:level.coreHp,coreMax:level.coreHp,spawned:0,total:level.waves.reduce((n,w)=>n+w.count,0),cornerCounts:[0,0,0,0],spawnLog:[],shots:0};
 const globs=[],puddles=[],globGeo=new THREE.IcosahedronGeometry(.24,2),globMat=new THREE.MeshStandardMaterial({color:0x91bf26,emissive:0x477607,emissiveIntensity:.45,roughness:.12,metalness:.15});
 const puddleMaterial=new THREE.MeshBasicMaterial({color:0x7caa21,transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false});
 const warmup=new THREE.Group();warmup.add(new THREE.Mesh(globGeo,globMat),new THREE.Mesh(new THREE.CircleGeometry(1.35,24),puddleMaterial));
 const buildings=createFortifications({scene,world,enemies,state,status,damageEnemy,fx,sounds,toast});
 let current=[],spawnTimer=0;
 function refill(){state.hp=100;state.mag=60;state.reserve=420;state.grenades=8;state.fuel=200;state.reload=0;state.grenadeCooldown=0;state.damage=0;state.slime=0;}
 function hurtCore(amount){if(state.mode!=='playing')return;status.coreHp=Math.max(0,status.coreHp-amount);colony.reactor.material.emissive.setHex(status.coreHp<300?0xff4c24:0x47cecb);if(status.coreHp===0)lose();}
 function clearSlime(){for(const p of globs)scene.remove(p.mesh);globs.length=0;for(const p of puddles){scene.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();}puddles.length=0;}
 function startWave(){if(state.mode!=='playing'||status.phase!=='prepare'||status.wave>=level.waves.length)return false;status.buildOpen=false;status.phase='assault';status.wave++;status.spawned=0;current=[];spawnTimer=0;refill();sounds.siren();toast(`WAVE ${status.wave} / ${level.waves.length} · FOUR APPROACHES`);return true;}
 function spawn(){
  const wave=level.waves[status.wave-1],i=status.spawned++,type=wave.types[i],corner=i%4,[x,z]=level.spawnCorners[corner];
  const e=actors.spawnEnemy(type,enemies.length,{healthScale:type==='boss'?1:wave.healthScale,speedScale:1+(status.wave-1)*.025});
  const jitter=(Math.floor(i/4)%3-1)*2;e.root.position.set(x+jitter,world.terrain.heightAt(x+jitter,z-jitter),z-jitter);e.root.visible=true;e.active=e.aware=true;e.corner=corner;e.path=[];e.pathAge=0;e.burn=0;e.navRadius=type==='boss'?2:type==='large'?1:.5;e.spitCooldown=1;e.aggression=0;
  scene.add(e.root);e.ground(world.terrain);enemies.push(e);current.push(e);status.spawnLog.push({wave:status.wave,corner,type});
  if(type==='boss'){sounds.growl();sounds.siren();toast('SIEGE BEHEMOTH · REACTOR UNDER THREAT');}
 }
 function coreTarget(e){const d=e.root.position.clone().sub(core);d.y=0;d.normalize().multiplyScalar(3.8);return core.clone().add(d);}
 function move(e,goal,dt,speed=e.speed){
  speed*=buildings.slow(e);e.pathAge-=dt;
  if(e.pathAge<=0||!e.navGoal||e.navGoal.distanceToSquared(goal)>9){e.navGoal=goal.clone();e.path=colony.findPath(e.root.position,goal,e.navRadius);e.pathAge=.85+(e.index%5)*.07;}
  const ep=e.root.position;while(e.path.length&&Math.hypot(e.path[0].x-ep.x,e.path[0].z-ep.z)<.65)e.path.shift();
  const next=e.path[0]||goal;let dx=next.x-ep.x,dz=next.z-ep.z,len=Math.hypot(dx,dz);if(len<.1)return;dx/=len;dz/=len;
  let sx=0,sz=0;for(const o of current){if(o===e||o.hp<=0)continue;const x=ep.x-o.root.position.x,z=ep.z-o.root.position.z,d=Math.hypot(x,z),radius=(e.hitRadius+o.hitRadius)*.7+.7;if(d>0.01&&d<radius){sx+=x/d*(radius-d);sz+=z/d*(radius-d);}}
  const stride=Math.min(speed*dt,len),nx=ep.x+dx*stride+sx*dt*1.5,nz=ep.z+dz*stride+sz*dt*1.5;
  if(world.walkable(nx,nz,e.navRadius)){ep.x=nx;ep.z=nz;}else if(world.walkable(nx,ep.z,e.navRadius))ep.x=nx;else if(world.walkable(ep.x,nz,e.navRadius))ep.z=nz;else e.pathAge=0;
  ep.y=world.terrain.heightAt(ep.x,ep.z);e.root.rotation.y=Math.atan2(-dx,-dz);e.ground(world.terrain);e.play(e.type==='boss'?'walk':'run',false,THREE.MathUtils.clamp(speed/(e.span*1.3),.65,2.6));
 }
 function spit(e,target){
  const origin=e.aimPoint();origin.y+=.3;const delta=target.clone().sub(origin),time=Math.max(.3,Math.hypot(delta.x,delta.z)/18);
  const velocity=new THREE.Vector3(delta.x/time,delta.y/time+1.25*time,delta.z/time),mesh=new THREE.Group();mesh.position.copy(origin);
  for(let i=0;i<4;i++){const m=new THREE.Mesh(globGeo,globMat);m.scale.setScalar(i===0?1.25:.5);if(i)m.position.set(Math.sin(i*2)*.25,Math.cos(i*3)*.2,(i-2)*.2);mesh.add(m);}scene.add(mesh);globs.push({mesh,velocity,age:0});status.shots++;sounds.spit();e.play('attack',true);e.attack=.4;
 }
 function splash(p,kind){
  const at=p.mesh.position;scene.remove(p.mesh);fx.burst(at,20,'blood');
  if(kind&&typeof kind==='object')buildings.hurt(kind,20);
  if(kind==='player'){hurt(18);state.slime=1;}if(kind==='core')hurtCore(20);
  if(at.y<world.terrain.heightAt(at.x,at.z)+1.3){const mesh=new THREE.Mesh(new THREE.CircleGeometry(1.35,24),puddleMaterial.clone());mesh.rotation.x=-Math.PI/2;mesh.position.set(at.x,world.terrain.heightAt(at.x,at.z)+.06,at.z);scene.add(mesh);puddles.push({mesh,ttl:5,tick:0});}
 }
 function updateSlime(dt){
  for(let i=globs.length-1;i>=0;i--){const p=globs[i];p.age+=dt;let kind=null;const n=Math.max(1,Math.ceil(p.velocity.length()*dt/.12));
   for(let k=0;k<n;k++){p.velocity.y-=2.5*dt/n;p.mesh.position.addScaledVector(p.velocity,dt/n);const at=p.mesh.position,hit=colony.solidAt(at,.22);
    const defenseHit=buildings.pads.find(p=>p.type&&p.hp>0&&p.position.distanceTo(at)<.9);if(defenseHit){kind=defenseHit;break;}if(hit){kind=hit.kind==='core'?'core':hit.kind==='defense'?buildings.pads[hit.pad]:'wall';break;}if(at.y<=world.terrain.heightAt(at.x,at.z)+.2){kind='floor';break;}if(at.distanceTo(player)<.8){kind='player';break;}}
   p.mesh.rotation.z+=dt*4;if(kind){globs.splice(i,1);splash(p,kind);}else if(p.age>7){scene.remove(p.mesh);globs.splice(i,1);}}
  for(let i=puddles.length-1;i>=0;i--){const p=puddles[i];p.ttl-=dt;p.tick-=dt;p.mesh.material.opacity=Math.min(.8,p.ttl*.3);if(p.tick<=0&&Math.hypot(player.x-p.mesh.position.x,player.z-p.mesh.position.z)<1.4){hurt(6);state.slime=.7;p.tick=.7;}if(p.ttl<=0){scene.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();puddles.splice(i,1);}}
 }
 function updateEnemy(e,dt){
  e.mixer.update(dt);if(e.hp<=0){e.dead+=dt;e.root.visible=false;return;}
  e.ground(world.terrain);e.cooldown=Math.max(0,e.cooldown-dt);e.spitCooldown-=dt;e.aggression=Math.max(0,e.aggression-dt);
  if(e.burn>0){e.burn-=dt;damageEnemy(e,25*dt,e.aimPoint());if(e.hp<=0)return;}
  const ep=e.root.position,playerDistance=Math.hypot(ep.x-player.x,ep.z-player.z),seePlayer=world.clearLine(e.aimPoint(),player,0);
  const fort=playerDistance>e.reach+1?buildings.nearestThreat(e):null;
  const attackPlayer=!fort&&seePlayer&&playerDistance<(e.type==='spitter'?45:e.aggression>0?32:16),goal=fort?fort.position:attackPlayer?player:coreTarget(e),distance=Math.hypot(ep.x-goal.x,ep.z-goal.z),visible=world.clearLine(e.aimPoint(),goal,0);
  if(e.attack>0){e.attack=Math.max(0,e.attack-dt);return;}
  if(e.type==='spitter'){
   if(visible&&distance<14){const away=ep.clone().sub(goal);away.y=0;away.normalize().multiplyScalar(9).add(ep);move(e,away,dt);}
   else if(!visible||distance>30)move(e,goal,dt);
   else e.play('idle');
   if(visible&&distance<42&&e.spitCooldown<=0){e.root.rotation.y=Math.atan2(-(goal.x-ep.x),-(goal.z-ep.z));spit(e,goal);e.spitCooldown=2.7-(status.wave-1)*.12;}
   return;
  }
  const enraged=e.type==='boss'&&e.hp<e.maxHp*.5;
  function contact(){const d=Math.hypot(ep.x-goal.x,ep.z-goal.z);if(d>e.reach||!world.clearLine(e.aimPoint(),goal,0)||e.cooldown>0)return false;
   e.play('attack',true);e.attack=.55;e.cooldown=e.type==='boss'?(enraged?1.8:2.6):1.35;
   if(fort)buildings.hurt(fort,e.damage);else if(attackPlayer)hurt(e.damage);else hurtCore(e.damage*.7);
   if(e.type==='boss'){state.blastShake=.45;sounds.explosion();fx.burst(ep.clone().add(new THREE.Vector3(0,.2,0)),24,'spark');if(attackPlayer&&ep.distanceTo(core)<9)hurtCore(25);}return true;
  }
  if(distance<=e.reach&&visible){e.root.rotation.y=Math.atan2(-(goal.x-ep.x),-(goal.z-ep.z));if(!contact())e.play('idle');}
  else{move(e,goal,dt,e.speed*(enraged?1.35:1));contact();}
 }
 function update(dt){
  if(status.buildOpen)return;
  if(status.phase==='prepare'){for(const e of enemies)if(e.hp<=0){e.mixer.update(dt);e.dead+=dt;e.root.visible=false;}status.countdown-=dt;if(status.countdown<=0)startWave();}
  if(status.phase==='assault'){
   const wave=level.waves[status.wave-1];spawnTimer-=dt;while(spawnTimer<=0&&status.spawned<wave.count){spawn();spawnTimer+=wave.interval;}
   for(const e of enemies)if(e.active)updateEnemy(e,dt);
   updateSlime(dt);buildings.update(dt);
   for(const t of colony.turrets){t.cooldown-=dt;const enemy=current.filter(e=>e.hp>0&&e.aimPoint().distanceTo(t.pivot.position)<24&&world.clearLine(t.pivot.position,e.aimPoint(),0)).sort((a,b)=>a.root.position.distanceToSquared(core)-b.root.position.distanceToSquared(core))[0];if(enemy){const aim=enemy.aimPoint();t.pivot.rotation.y=Math.atan2(-(aim.x-t.pivot.position.x),-(aim.z-t.pivot.position.z));if(t.cooldown<=0){t.cooldown=.65;t.pivot.updateMatrixWorld(true);const origin=t.muzzle.getWorldPosition(new THREE.Vector3());fx.trace(origin,aim);fx.burst(origin,3,'spark');damageEnemy(enemy,16,aim);}}}
   if(state.mode==='playing'&&status.spawned===wave.count&&current.every(e=>e.hp<=0)){status.completed=status.wave;clearSlime();if(status.wave===level.waves.length){status.phase='won';buildings.update(0);win();}else{status.phase='prepare';status.buildOpen=true;status.countdown=level.intermission||30;status.coreHp=status.coreMax;colony.reactor.material.emissive.setHex(0x47cecb);refill();buildings.update(0);toast('WAVE CLEARED · REACTOR, HEALTH, AMMO & FUEL RESTORED');}}
  }
  status.cornerCounts=[0,0,0,0];for(const e of current)if(e.hp>0)status.cornerCounts[e.corner]++;
 }
 return {status,update,refill,globs,puddles,hurtCore,warmup,buildings,startWave,preview:()=>wavePreview(level,status.phase==='prepare'?status.wave:status.wave-1),get boss(){return current.find(e=>e.type==='boss'&&e.hp>0);}};
}
