import {storyMix} from './bastion/mix.js';
import {sides} from './spaceport.js';
import {armorHit} from './bastion-details.js';
import * as THREE from 'three';
import {createShotgun} from './shotgun.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createWorld,makePickup,makeExit} from './world.js';
import {loadActors,createEffects} from './actors.js';
import {createSounds} from './sounds.js';
import {warmupRenderer} from './warmup.js';
import {createBastionRadio, calls} from './radio.js';
import {createSiege} from './siege.js';
import {createFlame} from './flamethrower.js';
import {createGrenades} from './grenades.js';
import {createGameMusic} from '../music/music-player.js';

const $=id=>document.getElementById(id),keys=new Set(),params=new URLSearchParams(location.search);
const narrative=params.get('story')==='1'&&params.get('level')==='last-bastion';
let story;
if(narrative){
  document.title='Last Bastion';
  $('game').setAttribute('aria-label','Last Bastion');
  $('panelKicker').textContent='VESPER   /   2407';
  document.body.classList.add('story','cover');
  document.querySelectorAll('[data-arcade]').forEach(link=>link.hash='narratives');
  $('sectors').hidden=true;
  $('brief').hidden=true;
  $('panelTitle').innerHTML='LAST<br><em>BASTION</em>';
  $('panelText').textContent='Ten soldiers. Thirty minutes to rescue. Hold the walls until Ares Seven arrives.';
}
const clamp=THREE.MathUtils.clamp,angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const ENEMY_SIGHT=64;
const weaponReach={machinegun:70,shotgun:27,flame:13,comet:68};
const state={mode:'loading',hp:100,mag:60,reserve:360,reload:0,shot:0,kills:0,time:0,progress:0,damage:0,recoil:0,hit:0,lethalHit:0,toast:0,steps:0,shots:0,hits:0,muted:false,grenades:6,grenadeCooldown:0,grenadeShots:0,explosions:0,blastShake:0,weapon:'machinegun',fuel:200,slime:0,supplyWave:0,shells:8,spareShells:48};
const player=new THREE.Vector3(),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,.065,1100);
camera.rotation.order='YXZ';let yaw=0,pitch=0,world,actors,level,grenadeSystem,defense,radio,flameSystem,enemies=[],pickups=[],gun,fx,muzzle,flash,flashLight,exit,totalEnemies=0,lastTime=0,clock=0,target=null,targetDistance=0,plasmaTarget=null;
const mix=narrative?storyMix():null;
const sounds=createSounds(mix?{story:true,context:mix.context,destination:mix.effects}:{}),
  music=createGameMusic({context:mix?.context,destination:mix?.score,track:narrative?'mars-shooter/silent-orbit':params.get('level')==='last-bastion'?'mars-shooter/last-bastion':'mars-shooter/rift-signal',volume:narrative?.54:.34});
try {state.muted=localStorage.getItem('mars-shooter-muted')==='true';} catch {}
sounds.setMuted(state.muted);
music.setMuted(state.muted);
function showAudioSetting(){$('audioSetting').textContent=state.muted?'Audio off':'Audio on';}
showAudioSetting();
const renderer=new THREE.WebGLRenderer({canvas:$('game'),antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
scene.add(camera);
// A separate camera-attached weapon scene prevents the gun clipping into cliffs.
const weaponScene=new THREE.Scene(),weaponCamera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.01,10);
const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment();
weaponScene.environment=pmrem.fromScene(room,.04).texture;room.dispose();pmrem.dispose();
weaponScene.add(new THREE.HemisphereLight(0xc1d4df,0x6c4c36,2.4));
const keyLight=new THREE.DirectionalLight(0xffd5a7,3.3);keyLight.position.set(-2,3,-4);weaponScene.add(keyLight);
if(narrative){
  keyLight.color.setHex(0xff783d);keyLight.intensity=6.8;
  const fill=weaponScene.children.find(n=>n.isHemisphereLight);
  fill.intensity=1.35;fill.color.setHex(0x9abed1);
}
let dryFireWeapon=null,dryTriggerHeld=false,tendingGunner=false,announceDryPress=false;
function toast(text){$('toast').textContent=text;state.toast=3;}
function panel(kicker,title,text,button,plainTitle=false){$('panelKicker').textContent=kicker;
  if(plainTitle)$('panelTitle').textContent=title;else $('panelTitle').innerHTML=title;
  $('panelText').textContent=text;$('primary').textContent=button;$('primary').disabled=false;$('overlay').hidden=false;$('primary').focus();$('brief').hidden=true;$('sectors').hidden=true;$('loadStatus').textContent='';}
const pauseTips = {
  'ares-rift': 'Backpedal as skitters rush. Keep the machine gun trained on armored broodguards.',
  'the-nest': 'At switchbacks, use the machine gun’s launcher (G) on packed bugs. Fire from at least 5 m away.',
  'hive-heart': 'Switch to flame when the swarm closes. Sweep across the front rank.',
  'last-bastion': 'Use the lull between assaults to patch up the gunners on the next front.'
};

function setPause(paused){
  if(!['playing','paused'].includes(state.mode))return;
  keys.clear();
  if(paused)defense?.combat.interact(0,false);
  state.mode=paused?'paused':'playing';
  music.pause(paused);story?.pause(paused);
  radio?.pause(paused);
  $('overlay').classList.toggle('paused',paused);
  if(paused){
    sounds.stopFire();sounds.setMuted(true);
    $('pauseProgress').textContent=$('distance').textContent;
    const combatTipApplies=defense
      ? ['assault','resupply'].includes(defense.status.phase)
      : state.kills<totalEnemies;
    let tip=pauseTips[level.id];
    if(defense?.status.intruder)tip='The ring on the radar marks the closest threat to the vault.';
    else if(defense&&world.colony.ship.visible)tip='Track the incoming orb with your reticle and fire when it reads SHUTTLE PLASMA.';
    else if(defense?.status.wave===level.waves.length)tip='Check the radar for bugs that slip past the gunners.';
    $('pauseTip').textContent=story?story.tip:combatTipApplies?tip:'';
    panel(`MISSION PAUSED / SECTOR ${$('sectorNumber').textContent}`,level.name.toUpperCase(),$('objective').textContent,'RESUME MISSION',true);
    $('brief').hidden=false;
  }else{
    $('overlay').hidden=true;
    $('game').focus();
    sounds.setMuted(state.muted);
  }
}
function start(){sounds.unlock();music.start();if(state.mode==='paused'){setPause(false);return;}if(story&&state.mode==='won'){location.reload();return;}if(state.mode==='won'){location.href=level.nextLevel?`/games-3d/mars-shooter?level=${level.nextLevel.id}`:'/games-3d/mars-shooter';return;}if(state.mode==='dead'){location.reload();return;}if(state.mode!=='ready')return;state.mode='playing';keys.clear();$('overlay').hidden=true;$('game').focus();if(story)story.start();else radio?.say('inbound');}
$('primary').addEventListener('click',start);$('pause').addEventListener('click',()=>setPause(state.mode!=='paused'));
window.addEventListener('keydown',e=>{
  if(e.target.closest?.('button, a') && ['Enter','Space'].includes(e.code))return;
  if(state.mode==='playing' && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
  if(e.repeat && ['Escape','KeyM','KeyR','KeyF','Digit1','Digit2','Digit3','Digit4','Digit5','KeyE','Enter'].includes(e.code))return;
  if(e.code==='Enter' && state.mode!=='playing'){start();return;}
  if(e.code==='Escape'){setPause(state.mode!=='paused');return;}
  if(e.code==='KeyM'){state.muted=!state.muted;try {localStorage.setItem('mars-shooter-muted',String(state.muted));} catch {} sounds.setMuted(state.muted||state.mode==='paused');music.setMuted(state.muted);radio?.mute(state.muted);story?.mute();showAudioSetting();toast(state.muted?'AUDIO OFF':'AUDIO ON');return;}
  if(state.mode==='playing'&&defense?.status.phase!=='departing'){
    if(e.repeat&&!keys.has(e.code))return;
    if(story?.input(e.code))return;
    keys.add(e.code);sounds.unlock();
    if(e.code==='KeyE'){defense?.combat.toggle();return;}
    if(defense?.combat.mounted)return;
    if(e.code==='KeyR')reload();
    const choice={Digit1:'machinegun',Digit2:'flame',Digit3:'shotgun',Digit4:story?'comet':null,KeyF:state.weapon==='machinegun'?'flame':'machinegun'}[e.code];
    if(choice&&story&&!story.equipped(choice))return;
    if(choice&&choice!==state.weapon)selectWeapon(choice);
  }
});
window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='Space'){dryTriggerHeld=false;story?.comet.release();}});window.addEventListener('blur',()=>setPause(true));document.addEventListener('visibilitychange',()=>{if(document.hidden)setPause(true);});
window.addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=weaponCamera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();weaponCamera.updateProjectionMatrix();if(state.mode==='paused')render();});

const slots=['machinegun','flame','shotgun','comet'];
function selectWeapon(choice,automatic=false){
  state.weapon=choice;state.reload=0;
  const name={flame:'F–9 FLAMETHROWER',machinegun:'M–41 MACHINE GUN',shotgun:'PUMP SHOTGUN',comet:'COMET · MISSILE LAUNCHER'}[choice];
  toast((automatic?'AUTO · ':'')+name);
  if(automatic){
    // A held stream must not spend a missile on the switch.
    if(choice==='comet'&&keys.has('Space'))keys.delete('Space');
    if((choice==='machinegun'&&!state.mag)||(choice==='shotgun'&&!state.shells))reload();
  }
}
function hasAmmo(id){
  if(id==='machinegun')return state.mag+state.reserve>0;
  if(id==='shotgun')return state.shells+state.spareShells>0;
  return id==='flame'?state.fuel>0:state.missiles>0;
}
function fallbackWeapon(){
  // In story mode unissued slots have zero ammunition. Keep a reloadable
  // magazine selected, and wrap through the numbered slots just once.
  if(hasAmmo(state.weapon))return;
  const current=slots.indexOf(state.weapon);
  for(let i=1;i<slots.length;i++){
    const next=slots[(current+i)%slots.length];
    if(hasAmmo(next)){selectWeapon(next,true);return;}
  }
}

function reload(){if(state.weapon==='comet')return;if(state.weapon==='shotgun'){if(!state.reload&&state.shells<8&&state.spareShells){state.reload=1.8;sounds.reload();}return;}if(state.weapon==='flame')return;if(state.reload>0||state.mag===60||state.reserve<=0)return;state.reload=1.8;sounds.reload();}

function emptyLauncherHint(){
  if(pickups.some(p=>p.kind==='grenade'&&!p.taken))return 'NO GRENADES · VIOLET CACHE';
  if(defense&&defense.status.supplies<level.waves.length-1)return 'NO GRENADES · AWAIT RESUPPLY';
  return 'NO GRENADES REMAIN';
}

function supplyHint(){
  const stocked=kind=>pickups.some(p=>p.kind===kind&&!p.taken);
  if(state.grenades>0&&state.grenadeCooldown>0)return 'LAUNCHER CYCLING';
  const fuelAvailable=stocked('fuel');
  if(state.weapon==='flame'&&fuelAvailable)return 'FIND AN ORANGE CANISTER';
  if(stocked('ammo')){
    const ammo=defense?'AMBER LOCKER':'AMBER CACHE';
    return ammo+(state.weapon==='flame'?' → 1 MG → R TO RELOAD':' → R TO RELOAD');
  }
  if(fuelAvailable)return 'ORANGE CANISTER → 2 FLAMETHROWER';
  if(stocked('grenade'))return 'VIOLET CACHE → 1 MG → G';
  if(defense&&defense.status.supplies<level.waves.length-1)return 'RESUPPLY BETWEEN WAVES';
  return 'AMMO PICKUPS EXHAUSTED';
}

function ammoNotice(){
  if(state.weapon==='comet'){
    if(!state.missiles)return 'NO MISSILES · PAD 04';
    return state.cometWait>0?'CHARGING · '+state.cometWait.toFixed(1)+'s':'';
  }
  if(state.reload>0)return 'RELOADING · '+Math.min(99,Math.round((1-state.reload/1.8)*100))+'%';
  let empty;
  if(state.weapon==='machinegun'){
    if(state.mag>0)return state.mag<12&&state.reserve>0?'LOW MAGAZINE · R TO RELOAD':'';
    if(state.reserve>0)return 'R · RELOAD';
    empty='NO ROUNDS';
  }else if(state.weapon==='shotgun'){
    if(state.shells>0)return '';
    if(state.spareShells>0)return 'R · RELOAD SHOTGUN';
    empty='NO SHELLS';
  }else{
    if(state.fuel>0)return '';
    empty='NO FUEL';
  }

  if(story)return empty+(story.status.phase==='retreat'?' · KEEP MOVING':' · FIND GOLD CROSS');
  let action;
  if(state.mag>0&&state.shot<=0)action='1 · MACHINE GUN';
  else if(state.fuel>0)action='2 · FLAMETHROWER';
  else if(state.shells>0&&state.shot<=0)action='3 · SHOTGUN';
  else if(state.grenades>0&&state.grenadeCooldown<=0)action=state.weapon==='machinegun'?'G · FIRE GRENADE':'1 · MACHINE GUN → G FOR GRENADE';
  else if(state.mag>0)action='1 · MACHINE GUN · CYCLING';
  else if(state.shells>0)action='3 · SHOTGUN · CYCLING';
  else if(state.reserve>0)action='1 · MACHINE GUN, THEN R TO RELOAD';
  else if(state.spareShells>0)action='3 · SHOTGUN, THEN R TO RELOAD';
  else action=supplyHint();
  return empty+' · '+action;
}
function eyeOf(e){return e.aimPoint();}
function findTarget(){let best=null,bestAngle=story?.assist??.16;for(const e of enemies){if(!e.active||e.hp<=0)continue;const delta=eyeOf(e).sub(player),distance=delta.length();if(distance>68)continue;const a=Math.abs(angle(Math.atan2(-delta.x,-delta.z)-yaw));if(a<bestAngle&&world.clearLine(player,eyeOf(e))){best=e;bestAngle=a;}}return best;}
let damageAngle=null;
function hurt(amount,source){if(state.mode!=='playing'||defense?.status.phase==='departing')return;
  if(amount<=0)return;
  if(story&&amount<100&&(story.status.grace>state.time||story.rescue(amount,source)))return;
  if(story&&amount<100)story.status.grace=state.time+.58;
  damageAngle=source?Math.atan2(source.x-player.x,player.z-source.z):null;
  state.hp=Math.max(0,state.hp-amount);state.damage=1;sounds.hurt();if(state.hp<=0){story?.stop();radio?.stop();state.mode='dead';keys.clear();music.lose();sounds.death();panel('BIOSIGNAL LOST','SIGNAL<br><em>LOST</em>',story?.status.failure||`${state.kills} bugs neutralized. Keep your distance during reloads and collect the cyan medical kits.`,story?'RETRY WAVE':'REDEPLOY');}}
function win(){
  if(story){
    keys.clear();state.mode='won';story.finish();
    panel('ARES SEVEN  /  01 SURVIVOR','ELEVEN<br><em>SEATS</em>',story.names.join('  ·  '),'PLAY AGAIN');
    return;
  }
  radio?.stop();state.mode='won';keys.clear();music.win();
  try{const progress=JSON.parse(localStorage.getItem('mars-shooter-campaign-v2')||'{}');progress[level.id]={kills:state.kills,time:Math.round(state.time)};localStorage.setItem('mars-shooter-campaign-v2',JSON.stringify(progress));}catch{}
  const elapsed=`${Math.floor(state.time/60)}:${String(Math.floor(state.time%60)).padStart(2,'0')}`;
  panel(`${level.name.toUpperCase()} / SECTOR SECURED`,level.nextLevel?'SECTOR<br><em>CLEARED</em>':level.mode==='defense'?'SHUTTLE<br><em>AWAY</em>':'HIVE<br><em>SILENCED</em>',
    `${state.kills} hostiles neutralized in ${elapsed}. ${level.nextLevel?`The relay is ready. Continue to ${level.nextLevel.name}; your suit and ammunition will be replenished.`:level.mode==='defense'?'Ares Seven escaped with '+defense.combat.hull.hp+'% hull. Gunners at liftoff · '+world.colony.turrets.filter(station=>station.hp>0).length+' / 4.':'Hive Heart is secured. The expedition can return home.'}`,
    level.nextLevel?`CONTINUE TO ${level.nextLevel.name.toUpperCase()}`:'RESTART CAMPAIGN');
}
function damageEnemy(enemy,amount,point,weapon,source,playerHit=true){
  if(enemy.hp<=0)return;
  if(story){
    if(weapon==='shotgun'&&enemy.lastVolley!==state.shots){
      enemy.lastVolley=state.shots;
      story.breakLeg(enemy,point);
    }
    if(enemy.guard?.hp>0&&enemy.guard.armor.integrity>0&&amount>=2){
      amount*=.47;fx.burst(point,3,'spark');
    }
    if(amount>=10&&enemy.flinch<=0)enemy.flinch=.15;
  }
  const plated=weapon&&enemy.armor?.integrity>0;
  if(weapon&&enemy.armor)amount=armorHit(enemy,source,amount,weapon);
  if(plated)fx.burst(point,8,'spark');
  if(story&&plated&&enemy.armor.integrity<=0){story.shatter(point,13);sounds.impact();}
  if(story&&enemy.hp<=amount&&playerHit&&state.hp<=22&&point.distanceTo(player)<3&&state.time>(story.status.lastSlow||0)){
    story.status.slow=.38;story.status.lastSlow=state.time+12;
  }
  enemy.hp=Math.max(0,enemy.hp-amount);enemy.aware=true;enemy.aggression=3;if(playerHit)state.hit=.12;if(amount>=10&&!plated)fx.burst(point,16,'blood');
  if(enemy.hp>0)return;
  if(playerHit)state.lethalHit=.25;
  state.kills++;enemy.dead=.001;
  story?.blood.burst(enemy);
  fx.death(enemy,world.terrain);enemy.root.visible=false;
  if(!defense){
    enemy.mixer.stopAllAction();
    if(state.kills===totalEnemies){$('radioText').textContent='Canyon clear. The relay is open. Follow the cyan beacon and enter its ring.';toast('RELAY OPEN · PROCEED TO OUTPOST');}
  }
}
function launchGrenade(){
  if(state.weapon!=='machinegun'||state.grenadeCooldown>0||state.reload>0)return;
  if(state.grenades<=0){state.grenadeCooldown=.4;sounds.empty();toast(emptyLauncherHint());return;}
  state.grenades--;state.grenadeShots++;state.grenadeCooldown=1.6;state.recoil=.14;sounds.grenade();
  gun.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  const origin=actors.grenadeMuzzle.getWorldPosition(new THREE.Vector3()).applyQuaternion(camera.quaternion).add(camera.position);
  const direction=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion);direction.y+=.12;direction.normalize();
  grenadeSystem.launch(origin,direction);fx.burst(origin,12,'spark',direction);
}
let nextEmptyClick=0;
function emptyClick(interval){
  if(state.time<nextEmptyClick)return;
  sounds.empty();
  nextEmptyClick=state.time+interval;
}
function shoot(){
  if(state.reload>0||state.shot>0)return;
  if(state.mag<=0){if(state.reserve>0)reload();else emptyClick(.3);return;}
  state.mag--;state.shots++;state.shot=1/11;state.recoil=Math.min(.09,state.recoil+.033);sounds.shot();
  gun.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  const forward=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion),start=muzzle.getWorldPosition(new THREE.Vector3()).applyQuaternion(camera.quaternion).add(camera.position);
  if(story&&target)forward.copy(eyeOf(target)).sub(player).normalize();
  const end=player.clone().addScaledVector(forward,70);
  let victim=null,nearest=70;
  for(const e of enemies){if(!e.active||e.hp<=0)continue;for(const center of e.hitPoints()){const delta=center.clone().sub(player),along=delta.dot(forward);if(along<.15||along>nearest)continue;const off=delta.clone().addScaledVector(forward,-along);if(off.length()<e.hitRadius&&world.clearLine(player,center)){victim=e;nearest=along;}}}
  // Stop misses on the actual heightfield. No firing through a switchback.
  for(let d=.6;d<nearest;d+=.55){const p=player.clone().addScaledVector(forward,d);if(world.isSolid(p,.05)){end.copy(p);victim=null;nearest=d;break;}}
  const orb=defense?.combat.aimedOrb(player,forward,nearest,.95);
  if(orb){end.copy(orb.mesh.position);defense.combat.pop(orb);victim=null;}
  if(victim){
    state.hits++;end.copy(player).addScaledVector(forward,nearest);damageEnemy(victim,12,end,'rifle',player);sounds.impact();
    if(victim.hp>0&&state.hits%3===0)fx.stain(victim.root.position,world.terrain,.4);
  }else fx.burst(end,7,'spark');
  fx.trace(start,end);fx.burst(start,5,'spark',forward);
  const casing=actors.eject.getWorldPosition(new THREE.Vector3()).applyQuaternion(camera.quaternion).add(camera.position);fx.burst(casing,1,'casing',new THREE.Vector3(1,.4,0).applyQuaternion(camera.quaternion));
  flash.visible=true;flash.rotation.z=Math.random()*Math.PI;flashLight.intensity=5;
  for(const e of enemies)if(e.active&&e.hp>0&&e.root.position.distanceTo(player)<42&&world.clearLine(player,eyeOf(e)))e.aware=true;
}

function fireShotgun(){
  if(state.shot>0||state.reload>0)return;
  if(!state.shells){reload();if(!state.reload)emptyClick(.4);return;}
  if(story)state.blastShake=Math.max(state.blastShake,.33);
  state.shells--;state.shots++;state.shot=.72;state.recoil=story?.17:.118;actors.ares8.fire(state.time);sounds.shotgun();
  const start=new THREE.Vector3(.23,-.23,-.8).applyQuaternion(camera.quaternion).add(player);
  // The entire volley shares one enemy pose. Sample each rig once.
  const targets=enemies.filter(e=>e.active&&e.hp>0).map(enemy=>({enemy,points:enemy.hitPoints()}));
  // A fixed pellet fan makes range and cover predictable with keyboard aim.
  for(let i=0;i<12;i++){
    const r=.14*Math.sqrt(i/11),a=i*2.4,dir=new THREE.Vector3(r*Math.cos(a),r*Math.sin(a),-1).normalize().applyQuaternion(camera.quaternion);
    let nearest=27,victim=null;
    for(const {enemy:e,points} of targets){if(e.hp<=0)continue;for(const point of points){
      const delta=point.clone().sub(player),d=delta.dot(dir);
      if(d>0&&d<nearest&&delta.addScaledVector(dir,-d).length()<e.hitRadius&&world.clearLine(player,point)){victim=e;nearest=d;}
    }}
    const orb=defense?.combat.aimedOrb(player,dir,nearest,.9);
    if(orb){nearest=orb.mesh.position.distanceTo(player);defense.combat.pop(orb);}
    else if(victim){damageEnemy(victim,Math.max(2,(story?42:30)*(1-nearest/27)),victim.aimPoint(),'shotgun',player);state.hits++;}
    else for(let d=.5;d<nearest;d+=.65){if(world.isSolid(player.clone().addScaledVector(dir,d))){nearest=d;break;}}
    if(i%2===0)fx.trace(start,player.clone().addScaledVector(dir,nearest));
  }
  fx.burst(start,9,'spark');
}
function strike(e){
  e.attack=.55;e.cooldown=1.35;e.play('attack',true);hurt(e.damage,e.root.position);
  if(e.index%2===0)sounds.growl();
}
function updateEnemies(dt){
  if(defense){defense.update(dt);return;}
  for(const wave of level.waves){
    if(wave.triggered)continue;
    // Sight can wake a pack before its scripted encounter point. No delay or roar animation.
    const spotted=wave.enemies.some(e=>e.hp>0&&e.root.position.distanceTo(player)<ENEMY_SIGHT&&world.clearLine(player,eyeOf(e)));
    if(!spotted&&state.progress<wave.at-8)continue;
    wave.triggered=true;for(const e of wave.enemies){e.active=true;e.root.visible=e.hp>0;}toast('CONTACT · HOSTILE PACK DETECTED');$('radioText').textContent=wave.index===level.waves.length-1?'Last pack at the outpost pole. Clear the approach.':['Fast movers ahead. Open fire before they close in.','They are coming in groups. Grenades break up a pack.','Watch the big ones. Broodguards hit hard.','The signal is stronger. Push through this pack.'][wave.index%4];}
  for(const e of enemies){
    if(!e.active)continue;
    e.mixer.update(dt);if(e.hp>0)e.ground(world.terrain);if(e.hp>0&&e.burn>0){e.burn-=dt;damageEnemy(e,25*dt,e.aimPoint());}
    if(e.hp<=0){e.dead+=dt;e.root.visible=false;continue;}
    const ep=e.root.position,delta=player.clone().sub(ep),distance=Math.hypot(delta.x,delta.z);
    e.cooldown=Math.max(0,e.cooldown-dt);
    const visible=distance<ENEMY_SIGHT&&world.clearLine(player,eyeOf(e));
    if(!e.aware&&visible){e.aware=true;sounds.growl();}
    if(!e.aware){e.play('idle');continue;}
    e.root.rotation.y=Math.atan2(-delta.x,-delta.z);
    // Damage lands on contact; the animation is follow-through, not a windup.
    if(e.attack>0){e.attack=Math.max(0,e.attack-dt);continue;}
    if(distance<=e.reach&&visible){if(e.cooldown<=0)strike(e);else e.play('idle');continue;}
    e.play('run',false,clamp(e.speed/(e.type==='worm'?5:e.span*1.3),.65,2.8));
    let tx=player.x,tz=player.z;
    if(!visible){const n=world.route.nearest(ep.x,ep.z),sign=Math.sign(state.progress-n.s),way=world.route.at(n.s+sign*5,e.lateral*.35);tx=way.x;tz=way.z;}
    let dx=tx-ep.x,dz=tz-ep.z,len=Math.hypot(dx,dz);dx/=len||1;dz/=len||1;
    // Separation keeps a pack readable and prevents all claws occupying one point.
    let sx=0,sz=0;
    for(const other of enemies){if(other===e||!other.active||other.hp<=0)continue;const ox=ep.x-other.root.position.x,oz=ep.z-other.root.position.z,d=Math.hypot(ox,oz);if(d<2.3&&d>.01){sx+=ox/d*(2.3-d);sz+=oz/d*(2.3-d);}}
    const nx=ep.x+(dx*e.speed+sx*2.2)*dt,nz=ep.z+(dz*e.speed+sz*2.2)*dt;
    if(world.walkable(nx,nz)){ep.x=nx;ep.z=nz;}
    else if(world.walkable(nx,ep.z)){ep.x=nx;}
    else if(world.walkable(ep.x,nz)){ep.z=nz;}
    else{const n=world.route.nearest(ep.x,ep.z),pull=Math.min(1,dt*e.speed);ep.x+=(n.x-ep.x)*pull;ep.z+=(n.z-ep.z)*pull;}
    ep.y=world.terrain.heightAt(ep.x,ep.z);e.ground(world.terrain);
    // A fast charge can enter range during this frame's movement.
    if(e.cooldown<=0&&Math.hypot(player.x-ep.x,player.z-ep.z)<=e.reach&&world.clearLine(player,eyeOf(e)))strike(e);
  }
}
function support(x,z){return world.colony?world.colony.surface(x,z):world.terrain.heightAt(x,z);}
let bank=0,sway=0;
function updatePlayer(dt){
  const turn=(keys.has('ArrowLeft')?1:0)-(keys.has('ArrowRight')?1:0);yaw+=turn*(story?2.15:1.5)*dt;
  let walk=Number(keys.has('ArrowUp')||!!story&&keys.has('KeyW'))-Number(keys.has('ArrowDown')||!!story&&keys.has('KeyS'));
  let strafe=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
  let speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?8:5.8;
  if(story?.status.dash>0&&dt>0){
    const s=story.status;
    walk=s.stepZ;strafe=s.stepX;speed=16*Math.min(1,s.dash/dt);s.dash-=dt;
  }
  const norm=Math.hypot(walk,strafe)||1,dx=(-Math.sin(yaw)*walk+Math.cos(yaw)*strafe)/norm*speed*dt,dz=(-Math.cos(yaw)*walk-Math.sin(yaw)*strafe)/norm*speed*dt;
  let moving=false;
  for(const [x,z] of [[player.x+dx,player.z+dz],[player.x+dx,player.z],[player.x,player.z+dz]]){
    if(defense?.combat.mounted||!(dx||dz))break;
    if(x===player.x&&z===player.z)continue;
    if(world.walkable(x,z)&&Math.abs(support(x,z)-support(player.x,player.z))<Math.hypot(x-player.x,z-player.z)*.8+.04){player.x=x;player.z=z;moving=true;break;}
  }
  state.steps+=moving?dt*speed:0;
  if(moving && Math.floor(state.steps/2.4)!==Math.floor((state.steps-dt*speed)/2.4))sounds.step();
  const grounded=support(player.x,player.z)+1.72;
  player.y=THREE.MathUtils.lerp(player.y,grounded,1-Math.exp(-dt*20));
  state.progress=world.route.nearest(player.x,player.z).s;
  target=findTarget();plasmaTarget=null;
  const ahead=support(player.x-Math.sin(yaw)*4,player.z-Math.cos(yaw)*4);
  let targetPitch=clamp(Math.atan2(ahead-(grounded-1.72),4)*.45,-.16,.16);
  if(target){const delta=eyeOf(target).sub(player);targetDistance=delta.length();targetPitch=clamp(Math.atan2(delta.y,Math.hypot(delta.x,delta.z)),defense?-1.32:-.95,defense?.95:.38);}
  if(defense){
    let closest=.15;
    for(const b of defense.combat.orbs){const d=b.mesh.position.clone().sub(player),offset=Math.abs(angle(Math.atan2(-d.x,-d.z)-yaw));
      if(offset<closest&&world.clearLine(player,b.mesh.position)){closest=offset;plasmaTarget=b;targetPitch=Math.atan2(d.y,Math.hypot(d.x,d.z));}
    }
  }
  pitch=THREE.MathUtils.lerp(pitch,targetPitch,1-Math.exp(-dt*9));
  camera.position.copy(player);camera.position.y+=moving?Math.sin(state.steps*3.4)*.025:Math.sin(clock*1.4)*.008;
  camera.rotation.set(pitch+state.recoil*.12+Math.sin(clock*57)*state.blastShake*.035,yaw+Math.sin(clock*43)*state.blastShake*.025,Math.sin(state.steps*1.7)*(moving?.0015:0),'YXZ');
  const mounted=defense?.combat.mounted;
  if(story){
    // Roll and hand follow-through only. Horizontal targeting stays on yaw.
    bank=THREE.MathUtils.damp(bank,mounted?0:-.016*turn-.013*strafe,9,dt);
    sway=THREE.MathUtils.damp(sway,turn,8,dt);
    camera.rotation.z+=bank-(story.status.dash>0?.046*strafe:0);
    if(state.hp<32)camera.position.y+=Math.sin(clock*3.14)*.019;
    const late=story.status.wave>=4;
    keyLight.color.setHex(late?0x98bdff:0xff783d);
    keyLight.intensity=(late?2.8:6.6)+state.blastShake*3;
  }
  if(mounted){
    const offset=mounted.flame?new THREE.Vector3(-.91,1.36,1.94):new THREE.Vector3(0,1.02,1.62);
    camera.position.copy(mounted.pivot.position).add(offset.applyQuaternion(camera.quaternion));
  }
  actors.gun.visible=!mounted&&state.weapon==='machinegun';actors.flamer.gun.visible=!mounted&&state.weapon==='flame';actors.shotgun.visible=!mounted&&state.weapon==='shotgun';
  if(story)story.comet.gun.visible=!mounted&&state.weapon==='comet';
  gun=state.weapon==='comet'?story.comet.gun:state.weapon==='shotgun'?actors.shotgun:state.weapon==='flame'?actors.flamer.gun:actors.gun;
  const reloadPhase=state.reload>0?Math.sin((1-state.reload/1.8)*Math.PI):0;
  gun.position.set(.24-reloadPhase*.1+Math.sin(state.steps*1.7)*(moving?.012:.002),-.31+reloadPhase*.12+Math.abs(Math.sin(state.steps*1.7))*(moving?.012:0),-.76-reloadPhase*.15+state.recoil);
  gun.rotation.set(state.recoil*.9-reloadPhase*.12,.16+reloadPhase*.85-turn*.025,-.025-reloadPhase*.22);
  if(story){
    gun.rotation.y+=.025*turn-.061*sway;gun.rotation.z-=.028*sway;
    gun.position.x+=.017*sway;
  }
  if(state.weapon==='flame'){
    gun.position.set(.286+.012*sway,-.346,-.912+.006*Math.sin(clock*43));
    gun.rotation.y=.136-.034*sway;
  }
  if(state.weapon==='comet'){
    gun.position.set(.322+.01*sway,-.348,-.957+.095*Math.max(0,state.cometWait-1)*2);
    gun.rotation.x+=.12*Math.max(0,state.cometWait-1);
  }
  if(state.weapon==='shotgun'){
    gun.position.x+=.036;gun.position.y-=.037;gun.rotation.y-=.02;
  }
  actors.update({mag:state.mag,recoil:state.recoil,reload:state.reload,time:state.time,grenadeCooldown:state.grenadeCooldown});
  const space=keys.has('Space'),healing=story?story.treat(dt):defense?.combat.interact(dt,space);
  tendingGunner=!!healing;
  const firing=space&&!mounted&&!healing;
  if(firing){
    const dry=state.weapon==='machinegun'?state.mag<=0&&state.reserve<=0:
      state.weapon==='comet'?!state.missiles:state.weapon==='shotgun'?state.shells<=0&&state.spareShells<=0:state.fuel<=0;
    if(dry){
      if(!dryTriggerHeld){
        announceDryPress=true;
        $('reloadNotice').animate([{outline:'2px solid #ffc461'},{outline:'2px solid transparent'}],240);
      }
      dryFireWeapon=state.weapon;
    }
    dryTriggerHeld=dry;
  }else dryTriggerHeld=false;
  defense?.combat.operate(dt,story&&target&&mounted?eyeOf(target).sub(player).normalize():new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion),space);
  if(firing&&state.weapon==='machinegun')shoot();
  if(firing&&state.weapon==='shotgun')fireShotgun();
  story?.comet.update(dt,firing&&state.weapon==='comet',target,camera);
  actors.ares8.update(state);
  const burning=firing&&state.weapon==='flame'&&state.fuel>0;
  actors.flamer.update(state,burning);
  if(burning)state.fuel=Math.max(0,state.fuel-dt*10);
  actors.flamer.gun.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  const flameOrigin=actors.flamer.muzzle.getWorldPosition(new THREE.Vector3()).applyQuaternion(camera.quaternion).add(camera.position),flameDirection=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion);
  flameSystem.update(dt,burning,flameOrigin,flameDirection);
  if(burning&&defense){const orb=defense.combat.aimedOrb(player,flameDirection,13,1.65);if(orb)defense.combat.pop(orb);}
  if(story){
    if(mounted&&space&&!mounted.manualStock&&slots.some(hasAmmo)){
      story.input('KeyE');
      selectWeapon(state.weapon,true);
    }
    if(!story.combat.mounted)fallbackWeapon();
  }
  if(!story&&!mounted&&!healing&&keys.has('KeyG'))launchGrenade();
}
function updatePickups(dt){for(const p of pickups){if(p.taken)continue;p.mesh.rotation.y+=dt*.65;p.mesh.position.y=world.terrain.heightAt(p.mesh.position.x,p.mesh.position.z)+Math.sin(clock*2+p.at)*.06+.1;p.light.position.copy(p.mesh.position);p.light.position.y+=.8;
  if(Math.hypot(player.x-p.mesh.position.x,player.z-p.mesh.position.z)>1.8||Math.abs(player.y-1.72-p.mesh.position.y)>1.2)continue;
  const gained=[];
  function collect(key, amount, cap, unit) {
    const before=state[key];
    if(before>=cap)return;
    state[key]=Math.min(cap,before+amount);
    const change=Math.ceil(state[key])-Math.ceil(before);
    const plural=change!==1&&['ROUND','SHELL','GRENADE'].includes(unit);
    gained.push(change ? '+'+change+' '+unit+(plural?'S':'') : unit+' TOPPED UP');
  }
  if(p.kind==='health')collect('hp',45,100,defense?'SUIT ENERGY':'HEALTH');
  else if(p.kind==='fuel')collect('fuel',80,200,'FUEL');
  else if(p.kind==='grenade')collect('grenades',3,18,'GRENADE');
  else{
    collect('reserve',180,900,'ROUND');
    collect('spareShells',24,80,'SHELL');
  }
  if(!gained.length)continue;
  toast(gained.join(' / '));
  p.taken=true;p.mesh.visible=false;p.light.intensity=0;sounds.pickup();}}
function updateHud(){
  $('grenades').textContent=String(state.grenades).padStart(2,'0');$('grenadeReady').textContent=defense?.combat.mounted?'E · LEAVE STATION':state.grenades===0?emptyLauncherHint():state.weapon!=='machinegun'?'1 · EQUIP LAUNCHER':state.reload>0?'WAIT FOR RELOAD':state.grenadeCooldown>0?'CYCLING…':tendingGunner?'RELEASE SPACE TO USE LAUNCHER':'G · IMPACT GRENADE';$('blastFlash').style.opacity=state.blastShake*.25;
  $('fuel').textContent=Math.ceil(state.fuel);$('weaponLabel').textContent=state.weapon==='flame'?'F–9 / FLAMETHROWER':'M–41 / MACHINE GUN';
  $('weaponStatus').textContent=state.weapon==='flame'?'13 M FLAME · F TO SWITCH':
    story&&!story.kit.fuel?'11 ROUNDS / SEC · AUTO':'11 ROUNDS / SEC · F TO SWITCH';
  $('slime').style.opacity=state.slime;
  if(state.slime>0)$('slime').style.setProperty('--drip',((.6-state.slime)*6)+'%');
  $('health').textContent=Math.ceil(state.hp);$('healthBar').style.width=state.hp+'%';$('healthBar').style.background=state.hp<30?'#ff6155':'#91ddd6';$('status').textContent=state.hp<30?'CRITICAL':state.hp<60?'WOUNDED':'STABLE';$('mag').textContent=state.weapon==='flame'?Math.ceil(state.fuel):String(state.mag).padStart(2,'0');$('reserve').textContent=state.weapon==='flame'?(state.fuelCapacity??200):state.reserve;$('kills').textContent=`${state.kills} / ${totalEnemies} HOSTILES`;
  $('progress').style.width=(state.progress/world.route.length*100)+'%';$('distance').textContent=`${Math.max(0,Math.ceil(world.route.length-state.progress))} M TO EXTRACTION`;
  const bearing=((Math.round(-yaw*180/Math.PI)%360)+360)%360;const directions=['N','NE','E','SE','S','SW','W','NW'];document.querySelectorAll('#compass span').forEach((el,i)=>{el.textContent=directions[(Math.round(bearing/45)+[-2,-1,1,2][i]+8)%8];});$('heading').textContent=`${['N','NE','E','SE','S','SW','W','NW'][Math.round(bearing/45)%8]} · ${String(bearing).padStart(3,'0')}°`;
  const bearingMark=$('damageBearing');
  bearingMark.hidden=damageAngle===null||state.damage<=0;
  if(!bearingMark.hidden){bearingMark.style.transform='rotate('+((damageAngle+yaw)*180/Math.PI)+'deg)';bearingMark.style.opacity=state.damage;}
  const critical=state.hp>=30?0:story?.23+.1*Math.sin(clock*7.85):.14;
  $('damage').style.opacity=Math.max(state.damage*.8,critical);$('hitmarker').classList.toggle('lethal',state.lethalHit>0);$('hitmarker').style.opacity=state.hit>0||state.lethalHit>0?1:0;
  const orb=plasmaTarget&&defense.combat.orbs.includes(plasmaTarget)?plasmaTarget:null;
  $('target').hidden=!(orb||target?.hp>0);
  $('targetHp').parentElement.hidden=!!orb;
  if(orb||target?.hp>0){
    const distance=orb?player.distanceTo(orb.mesh.position):targetDistance;
    const name=orb?'SHUTTLE PLASMA':target.name.toUpperCase();
    const reach=defense?.combat.mounted?.range??weaponReach[state.weapon];
    $('targetName').textContent=name+' · '+Math.round(distance)+' M'+(distance>reach?' · OUT OF RANGE':'');
    if(!orb)$('targetHp').style.width=target.hp/target.maxHp*100+'%';
  }
  const canReloadCurrent=state.weapon==='machinegun'&&state.mag<60&&state.reserve>0||
    state.weapon==='shotgun'&&state.shells<8&&state.spareShells>0;
  const currentReload=state.reload>0||canReloadCurrent;
  const weaponHint=defense?.combat.mounted||(tendingGunner&&!currentReload)?'':ammoNotice();
  const station=defense?.combat.mounted;
  const clearSight=story&&keys.has('Space')&&(station?station.manualStock>0:state.weapon==='flame');
  const stationHint=clearSight?'':story?.hint()||defense?.combat.hint()||(tendingGunner?'RELEASE SPACE · RESUME FIRE':'');
  const healPrompt=stationHint?.startsWith('HOLD SPACE · HEAL');
  const launcherReady=weaponHint.includes('G · FIRE GRENADE')||weaponHint.includes('G FOR GRENADE');
  const usableHint=healPrompt&&!launcherReady&&!currentReload?'':weaponHint;
  $('reloadNotice').textContent=stationHint&&usableHint?stationHint+'\n'+usableHint:stationHint||usableHint;
  if(state.weapon==='shotgun'){
    $('weaponLabel').textContent='ARES 08 / SHOTGUN';$('weaponStatus').textContent='12 PELLETS · CLOSE RANGE';$('mag').textContent=state.shells;$('reserve').textContent=state.spareShells;
  }
  if(state.weapon==='comet'&&!defense.combat.mounted){
    $('weaponLabel').textContent='COMET / MISSILE LAUNCHER';
    $('weaponStatus').textContent=state.cometWait>0?'CHARGING':!state.missiles?'EMPTY':target?.hp>0?'TARGET LOCKED':'SPACE · LAUNCH';
    $('mag').textContent=state.missiles;$('reserve').textContent=story.kit.missiles;
  }
  if(state.toast<=0&&$('toast').textContent)$('toast').textContent='';
  if(dryFireWeapon!==state.weapon||!weaponHint.startsWith('NO '))dryFireWeapon=null;
  const announcement=dryFireWeapon?weaponHint:'';
  const dryStatus=$('dryFireStatus');
  if(announceDryPress||dryStatus.textContent!==announcement)dryStatus.textContent=announcement;
  announceDryPress=false;
  if(defense){updateDefenseHud();story?.hud(yaw);return;}
  $('objective').textContent=state.kills===totalEnemies?'Enter the glowing ring at the outpost pole.':`${totalEnemies-state.kills} hostiles remain. Clear the canyon.`;
}
const supplyColors={health:'#82f8ea',ammo:'#ffc461',grenade:'#b0a7ff',fuel:'#ff773c'};
function updateMedicalCue(){
  let nearest=null, shortest=Infinity;
  if(state.mode==='playing' && state.hp<30){
    for(const pickup of pickups){
      if(pickup.kind!=='health' || pickup.taken)continue;
      const {x,z}=pickup.mesh.position;
      const distance=Math.hypot(x-player.x,z-player.z);
      if(distance<shortest){
        shortest=distance;
        nearest=pickup;
      }
    }
  }
  const cue=$('medicalCue');
  if(!nearest){
    if(!cue.hidden)cue.hidden=true;
    return;
  }
  const label=$('medicalRamp');
  const ramp=nearest.mesh.position.z<0?'NORTH RAMP':'SOUTH RAMP';
  if(label.textContent!==ramp)label.textContent=ramp;
  const {x,z}=nearest.mesh.position;
  const relativeBearing=Math.atan2(x-player.x,player.z-z)+yaw;
  const sector=(Math.round(relativeBearing/(Math.PI/4))%8+8)%8;
  const rotation=sector*45+'deg';
  if(cue.style.getPropertyValue('--kit-bearing')!==rotation){
    cue.style.setProperty('--kit-bearing',rotation);
  }
  if(cue.hidden)cue.hidden=false;
}
function updateDefenseHud(){
  updateMedicalCue();
  const d=defense.status,left=Math.max(0,Math.ceil(level.rescueTime-state.time));
  const eta=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
  $('missionTitle').textContent=left?'Rescue ETA  '+eta:d.phase==='landing'?'Shuttle landing':d.phase==='departing'?'Lifting off':'Board the shuttle';
  const waveIndex=Math.max(0,d.wave-1);
  let objective='Guard the west intel vault · '+level.waves[waveIndex].name;
  if(d.phase==='boarding'){
    const meters=Math.ceil(Math.hypot(player.x,player.z-5.2));
    objective=meters<=3?'Walk north up the ramp into the cabin.':'South cargo ramp · '+meters+' m to boarding.';
  }else if(d.phase==='landing'){
    const rampSeconds=Math.max(0,Math.ceil(level.rescueTime+7-state.time));
    objective='Stand clear of the pad. South ramp opens in '+rampSeconds+' s.';
  }else if(d.phase==='departing')objective='Ares Seven is outbound.';
  else if(d.intruder)objective='Intercept the radar contact at the west vault.';
  else if(d.phase==='resupply')objective='Collect ammunition and suit energy at the ramps.';
  else if(world.colony.ship.visible)objective='Shoot green plasma before it hits the shuttle.';
  $('objective').textContent=objective;
  $('progress').style.width=left/level.rescueTime*100+'%';
  const front=level.waves[waveIndex].sides.map(i=>sides[i]).join(' + ');
  $('distance').textContent='WAVE '+(waveIndex+1)+' / '+level.waves.length+' · '+front;
  const nextWave=level.waves[waveIndex+1];
  if(d.phase==='resupply'&&nextWave){
    const seconds=Math.max(0,Math.ceil(nextWave.start-state.time));
    $('distance').textContent='NEXT ASSAULT IN '+seconds+' S · '+nextWave.sides.map(i=>sides[i]).join(' + ');
  }
  $('kills').textContent=state.kills+' HOSTILES NEUTRALIZED';
  const combat=defense.combat;
  if(combat.mounted){$('weaponLabel').textContent=combat.mounted.flame?'MOUNTED FLAMETHROWER':'MOUNTED HEAVY MG';$('weaponStatus').textContent='E · LEAVE STATION';$('mag').textContent=story?combat.mounted.manualStock:combat.mounted.stock;$('reserve').textContent=story?combat.mounted.manualCapacity:combat.mounted.capacity;}
  const threat=d.intruder;
  $('vaultState').textContent=threat?'VAULT · CONTACT '+Math.ceil(threat.root.position.distanceTo(world.colony.intel))+' M':'INTEL · SECURE';
  $('vaultState').classList.toggle('danger',threat);
  for(const s of world.colony.turrets){$('gunner'+s.index).value=s.hp;$('crewDuty'+s.index).textContent=s.hp<=0?'DOWN':s.route?(s.returning?'RETURN':'AMMO'):'';}
  $('shipStatus').hidden=!world.colony.ship.visible&&combat.hull.hp>0;$('shipHP').value=combat.hull.hp;$('hullPercent').textContent=combat.hull.hp+'%';
  $('plasmaCount').textContent=combat.orbs.length?combat.orbs.length+' PLASMA':'';
  const boss=enemies.find(e=>e.type==='boss'&&e.hp>0);$('bossHud').hidden=!boss;
  if(boss){
    const percent=Math.ceil(boss.hp/boss.maxHp*100)+'%';
    $('bossName').textContent=(story?'TITAN':'SIEGE BEHEMOTH')+' · '+percent;
    $('bossBar').style.width=percent;
  }
  const ctx=$('defenseRadar').getContext('2d');ctx.clearRect(0,0,180,180);ctx.fillStyle='#112028cc';ctx.fillRect(0,0,180,180);
  ctx.fillStyle='#d2e4de';ctx.font='bold 11px monospace';ctx.textAlign='center';
  for(const [label,x,y] of [['N',90,12],['E',172,94],['S',90,176],['W',8,94]])ctx.fillText(label,x,y);
  ctx.strokeStyle='#9bb9bf';ctx.strokeRect(59,59,62,62);ctx.fillStyle='#87e5dd';ctx.fillRect(86,86,8,8);
  ctx.fillStyle='#66ffff';ctx.fillRect(88+world.colony.intel.x*1.4,88+world.colony.intel.z*1.4,5,5);
  for(const b of combat.orbs){ctx.fillStyle='#a1ff49';ctx.fillRect(88+b.mesh.position.x*1.4,88+b.mesh.position.z*1.4,4,4);}
  for(const p of pickups){if(p.taken)continue;ctx.fillStyle=supplyColors[p.kind];ctx.fillRect(88+p.mesh.position.x*1.4,88+p.mesh.position.z*1.4,4,4);}
  for(const e of enemies){if(!e.active||e.hp<=0)continue;ctx.fillStyle=e.type==='boss'?'#ff5144':'#ed9d62';ctx.fillRect(89+e.root.position.x*1.4,89+e.root.position.z*1.4,e.type==='boss'?5:2,2);}
  if(threat){ctx.strokeStyle='#ff5444';ctx.lineWidth=2;ctx.beginPath();ctx.arc(90+threat.root.position.x*1.4,90+threat.root.position.z*1.4,4+2*Math.abs(Math.sin(state.time*5)),0,Math.PI*2);ctx.stroke();}
  ctx.save();ctx.translate(90+player.x*1.4,90+player.z*1.4);ctx.rotate(-yaw);ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(0,-5);ctx.lineTo(-3,4);ctx.lineTo(3,4);ctx.fill();ctx.restore();
}
function updateSun(){
  const point=camera.position.clone().addScaledVector(world.sunDirection,150),screen=point.clone().project(camera),facing=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion).dot(world.sunDirection),visible=facing>.25&&world.clearLine(camera.position,point,0);
  const glare=story?(story.status.wave>=4?0:.36):.85;
  $('sunGlare').style.opacity=visible?Math.pow(Math.max(0,facing),5)*glare:0;$('sunGlare').style.setProperty('--sun-x',`${(screen.x*.5+.5)*100}%`);$('sunGlare').style.setProperty('--sun-y',`${(-screen.y*.5+.5)*100}%`);
}
function step(dt){
  clock+=dt;
  if(story?.cutting){if(state.mode==='playing')story.advance(dt);return;}
  if(state.mode==='playing'){
    if(story?.status.slow>0){story.status.slow-=dt;dt*=.36;}
    state.time+=dt;radio?.update();state.slime=Math.max(0,state.slime-dt*.5);state.grenadeCooldown=Math.max(0,state.grenadeCooldown-dt);state.blastShake=Math.max(0,state.blastShake-dt*2.5);state.shot=Math.max(0,state.shot-dt);state.recoil*=Math.exp(-dt*15);state.damage=Math.max(0,state.damage-dt*.85);state.hit=Math.max(0,state.hit-dt);state.lethalHit=Math.max(0,state.lethalHit-dt);state.toast-=dt;
    if(state.reload>0){state.reload-=dt;if(state.reload<=0){state.reload=0;if(state.weapon==='shotgun'){const count=Math.min(8-state.shells,state.spareShells);state.shells+=count;state.spareShells-=count;}else{const count=Math.min(60-state.mag,state.reserve);state.mag+=count;state.reserve-=count;}}}
    flash.visible=state.shot>.055;flashLight.intensity=flash.visible?4:0;
    if(defense?.status.phase==='departing'){if(!document.body.classList.contains('cinematic'))radio.stop();document.body.classList.add('cinematic');defense.update(dt);return;}
    updatePlayer(dt);grenadeSystem.update(dt);
    if(state.mode!=='playing')return;
    updateEnemies(dt);if(story?.cutting)return;if(state.mode==='playing')updatePickups(dt);fx.update(dt,world.terrain);
    if(defense&&state.supplyWave!==defense.status.supplies){state.supplyWave=defense.status.supplies;for(const p of pickups){p.taken=false;p.mesh.visible=true;p.light.intensity=1.8;}}
    if(!defense&&state.mode==='playing'&&Math.hypot(player.x-exit.position.x,player.z-exit.position.z)<2.85){if(state.kills===totalEnemies)win();else if(state.toast<=0){
      let closest=null,distance=Infinity;
      for(const enemy of enemies){
        const meters=enemy.root.position.distanceTo(player);
        if(enemy.hp>0&&meters<distance){closest=enemy;distance=meters;}
      }
      if(closest){
        const dx=closest.root.position.x-player.x,dz=closest.root.position.z-player.z;
        const direction=['N','NE','E','SE','S','SW','W','NW'][(Math.round(Math.atan2(dx,-dz)/(Math.PI/4))+8)%8];
        toast('RELAY LOCKED · NEAREST HOSTILE '+direction+' · '+Math.round(distance)+' M');
      }
    }}
  }
  world.update(player,dt,clock);if(exit)exit.userData.update(clock,state.kills===totalEnemies);updateHud();
}
function render(){if(story?.cutting){story.render();return;}if(defense?.status.phase==='departing'){
    renderer.autoClear=true;const c=defense.cinematic;if(c.inOrbit)renderer.render(c.orbit,c.orbitalCamera);else renderer.render(scene,camera);return;
  }flashLight.position.copy(muzzle.getWorldPosition(new THREE.Vector3()));flashLight.intensity=state.weapon==='machinegun'&&flash.visible?4:0;camera.updateMatrixWorld(true);updateSun();renderer.autoClear=true;
  if(story)story.battlefield();else renderer.render(scene,camera);
  renderer.autoClear=false;renderer.clearDepth();renderer.render(weaponScene,weaponCamera);renderer.autoClear=true;}
function frame(time){requestAnimationFrame(frame);const dt=Math.min(.05,Math.max(0,(time-lastTime)/1000));lastTime=time;if(!world||!actors||state.mode==='paused')return;step(dt);render();}

async function main(){
  const levelId=params.get('level')||'ares-rift';
  const response=await fetch(`/games-3d/mars-shooter/api/level/${encodeURIComponent(levelId)}`);if(!response.ok)throw new Error('Level could not load');level=await response.json();
  const storyModule=narrative?await import('./bastion/story.js'):null;
  if(narrative)storyModule.configure(level);
  [world,actors]=await Promise.all([createWorld(scene,level,weaponScene.environment),loadActors(weaponScene.environment,{defense:level.mode==='defense',narrative})]);
  actors.ares8=createShotgun(weaponScene.environment);
  actors.shotgun=actors.ares8.gun;weaponScene.add(actors.shotgun,actors.ares8.light);
  if(narrative){
    const finishes=new Set();
    for(const item of [actors.gun,actors.flamer.gun])item.traverse(n=>{
      if(n.material?.isMeshStandardMaterial)finishes.add(n.material);
    });
    for(const m of finishes){m.envMapIntensity*=.48;m.roughness=Math.min(.84,m.roughness+.13);}
  }
  fx=createEffects(scene);flameSystem=createFlame({scene,world,enemies,player,damageEnemy,sounds});grenadeSystem=createGrenades({scene,world,enemies,player,damageEnemy,hurt,sounds,fx,onExplosion(){state.explosions++;state.blastShake=.8;}});gun=actors.gun;muzzle=actors.muzzle;gun.scale.setScalar(.7);weaponScene.add(gun);actors.flamer.gun.scale.setScalar(.7);actors.flamer.gun.visible=false;weaponScene.add(actors.flamer.gun,actors.flamer.light);
  flash=new THREE.Sprite(new THREE.SpriteMaterial({map:world.glow,color:0xffdc74,transparent:true,blending:THREE.AdditiveBlending,depthTest:false,depthWrite:false}));flash.scale.set(.65,.4,1);flash.visible=false;muzzle.add(flash);flashLight=new THREE.PointLight(0xffbc4f,0,3);weaponScene.add(flashLight);
  if(level.mode!=='defense')level.waves.forEach((wave,index)=>{wave.index=index;wave.enemies=[];for(let i=0;i<wave.count;i++){const e=actors.spawnEnemy(wave.types[i],enemies.length,level);e.s=Math.min(world.route.length-12,wave.at+24+Math.floor(i/3)*5);e.lateral=(i%3-1)*3.1;const p=world.route.at(e.s,e.lateral);e.root.position.set(p.x,world.terrain.heightAt(p.x,p.z),p.z);e.root.rotation.y=p.yaw+Math.PI;e.root.visible=false;scene.add(e.root);e.ground(world.terrain);enemies.push(e);wave.enemies.push(e);}});totalEnemies=level.mode==='defense'?level.waves.reduce((n,w)=>n+w.count,0):enemies.length;
  if(level.mode==='defense'){
    document.body.classList.add('siege');
    $('stationControl').hidden=false;
    $('briefTips').textContent='Hold Space beside a wounded gunner for two seconds to heal. Amber lockers supply rounds and shells. Watch the west vault on radar.';
    $('radioText').textContent=calls.inbound[1];
    radio=createBastionRadio({
      caption:$('radioText'), speaker:$('radioSpeaker'), clock:()=>state.time,
      onSpeaking:active=>{if(music.started&&!music.ended)music.music.duck(active ? .48 : 1, .18);},
    });
    radio.mute(state.muted);
    const track=$('progress').parentElement;track.classList.add('rescueTrack');
    for(const wave of level.waves.slice(1)){
      const tick=document.createElement('span');tick.style.left=(1-wave.start/level.rescueTime)*100+'%';track.append(tick);
    }
    if(narrative){
      story=defense=await storyModule.createStory({mix,scene,world,level,actors,enemies,player,state,sounds,fx,hurt,damageEnemy,win,camera,toast,
        renderer,music,keys,grenadeSystem,flameSystem,weaponScene,radio,environment:weaponScene.environment,
        face(value){bank=sway=0;yaw=value;pitch=0;target=null;plasmaTarget=null;camera.rotation.set(0,yaw,0);camera.position.copy(player);}});
    }else defense=createSiege({radio,scene,world,level,actors,enemies,player,state,sounds,fx,hurt,damageEnemy,win,camera,toast,lose(title,message){
      if(state.mode!=='playing')return;radio?.stop();state.mode='dead';state.hp=0;keys.clear();music.lose();sounds.death();panel('MISSION FAILED',title,message,'REDEPLOY');
    }});
    $('crewHud').hidden=false;
  }
  pickups=level.pickups.map(p=>{const pos=p.x!==undefined?p:world.route.at(p.at,p.kind==='ammo'?-2.2:p.kind==='health'?2.2:p.kind==='fuel'?-3.8:0),mesh=makePickup(p.kind);mesh.position.set(pos.x,world.terrain.heightAt(pos.x,pos.z),pos.z);scene.add(mesh);const light=mesh.children.find(n=>n.isPointLight);scene.attach(light);if(defense){mesh.visible=false;light.intensity=0;}return {...p,mesh,light,taken:!!defense};});
  if(!defense){const ep=world.route.at(world.route.length-1);exit=makeExit(level);exit.position.set(ep.x,world.terrain.heightAt(ep.x,ep.z),ep.z);exit.rotation.y=ep.yaw;scene.add(exit);exit.userData.ground(world.terrain);}
  const spawn=defense?{x:0,z:0}:world.route.at(2);player.set(spawn.x,world.terrain.heightAt(spawn.x,spawn.z)+1.72,spawn.z);yaw=defense?0:world.route.at(6).yaw;camera.position.copy(player);camera.rotation.y=yaw;gun.position.set(.24,-.31,-.76);
  if(!story)document.title=`Mars Shooter · ${level.name}`;
  $('sectorNumber').textContent=String(level.order).padStart(2,'0');$('sectorName').textContent=level.name.toUpperCase();$('missionNumber').textContent=`MISSION / 00${level.order}`;$('panelTitle').textContent=level.name.toUpperCase();$('panelText').textContent=level.briefing;$('panelKicker').textContent=`MARS SHOOTER / SECTOR 0${level.order}`;
  if(story)story.menu();
  let records;
  try {records=JSON.parse(localStorage.getItem('mars-shooter-campaign-v2'));} catch {}
  document.querySelectorAll('#sectors a').forEach(link=>{
    if(link.dataset.level===level.id){
      link.classList.add('current');
      link.setAttribute('aria-current','page');
    }
    const time=records?.[link.dataset.level]?.time;
    if(!Number.isInteger(time)||time<0)return;
    const result=document.createElement('small');
    result.textContent='Cleared · '+Math.floor(time/60)+':'+String(time%60).padStart(2,'0');
    link.append(result);
  });
  $('defenseRadar').hidden=!defense;
  $('loadStatus').textContent='PREPARING EQUIPMENT & EFFECTS…';
  // Cover the startup-only draws, including enemies that have not spawned yet.
  $('overlay').style.background='#101419';
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const warmupObjects=new THREE.Group();warmupObjects.name='ShaderWarmup';warmupObjects.visible=false;
  warmupObjects.position.copy(player);warmupObjects.position.z-=4;
  for(const preset of actors.presets){if(!defense&&['boss','spitter'].includes(preset.type))continue;warmupObjects.add(actors.spawnEnemy(preset.type,0).root);}
  for(const system of [fx,grenadeSystem,flameSystem,defense])if(system?.warmup)warmupObjects.add(system.warmup);
  scene.add(warmupObjects);
  // Keep the hidden samples alive so transient effect shaders remain cached.
  const warmup=await warmupRenderer(renderer,[{scene,camera},{scene:weaponScene,camera:weaponCamera}]);
  if(story)story.prime();
  else defense?.cinematic?.prime((stage,view)=>renderer.render(stage,view));
  if(defense)renderer.getContext().finish();
  render();$('overlay').style.background='';
  state.mode='ready';$('loadStatus').textContent='HEADPHONES RECOMMENDED · KEYBOARD ONLY';$('primary').textContent=defense?'HOLD THE SPACEPORT':'ENTER THE CANYON';$('primary').disabled=false;
  if(story)story.ready();
  window.__marsShooter={warmup,state,player,camera,world,enemies,pickups,level,keys,actors,sounds,music,grenadeSystem,flameSystem,defense,get yaw(){return yaw;},get target(){return target;},get stats(){return renderer.info.render;}};
  // Review-only hooks use the same simulation, damage, weapon and input paths as live play.
  if(params.has('review'))Object.assign(window.__marsShooter,{step,start,hurt,render,damageEnemy,deathEffects:fx.deaths,setYaw(value){yaw=value;},teleport(s,offset=0){const p=world.route.at(s,offset);player.set(p.x,world.terrain.heightAt(p.x,p.z)+1.72,p.z);yaw=p.yaw;},setPaused:setPause});
  requestAnimationFrame(frame);
}
main().catch(error=>{console.error(error);state.mode='error';$('panelTitle').innerHTML='DROP<br><em>FAILED</em>';$('panelText').textContent=error.message;$('loadStatus').textContent='Check the server and connection, then reload.';$('primary').textContent='RETRY';$('primary').disabled=false;$('primary').onclick=()=>location.reload();});
