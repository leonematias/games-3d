import * as THREE from 'three';
import {createMachineGun} from '../mars-shooter/weapon.js';
import {createEffects} from '../mars-shooter/effects.js';
import {createSounds} from '../mars-shooter/sounds.js';
import {createGameMusic} from '../music/music-player.js';
import {createWall} from './fracture.js';
import RAPIER from '../box-physics/vendor/rapier.mjs';
import {createConcreteEffects} from './concrete.js';
import {createRockets} from './rockets.js';
import {buildYard} from './yard.js';

const $=id=>document.getElementById(id);
const renderer=new THREE.WebGLRenderer({canvas:$('view'),antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(64,1,.05,220);
const ground=buildYard(scene);
await RAPIER.init();
const physics=new RAPIER.World({x:0,y:-9.81,z:0});
physics.createCollider(RAPIER.ColliderDesc.cuboid(120,.1,120).setTranslation(0,-.085,0).setCollisionGroups(0x00010004).setFriction(.85));
const concrete=createConcreteEffects(scene);
let accumulated=0;
const walls=[
  {x:0,z:0,width:8,height:4.7,cols:10,rows:6,number:'01',seed:791},
  {x:-6,z:-8,width:8,height:5.4,cols:9,rows:6,number:'02',seed:443},
  {x:4,z:-17,width:10,height:4.3,cols:13,rows:5,number:'03',seed:939},
].map(spec=>createWall(scene,physics,spec));
const shotTargets=[ground,...walls.flatMap(w=>w.cells.map(c=>c.mesh))];
const fx=createEffects(scene), sounds=createSounds();
const music=createGameMusic({track:'mars-shooter/rift-signal',volume:.18});
const viewModel=new THREE.Scene(), gunCamera=new THREE.PerspectiveCamera(62,1,.01,10);
const weapon=createMachineGun();
weapon.gun.scale.setScalar(.7);
viewModel.add(weapon.gun,new THREE.HemisphereLight(0xffead4,0x72736c,2.5));
const key=new THREE.DirectionalLight(0xffdbad,3.6); key.position.set(-2,3,-4);viewModel.add(key);
const flash=new THREE.Mesh(new THREE.OctahedronGeometry(.08),new THREE.MeshBasicMaterial({color:0xffdd83}));
flash.scale.z=2;weapon.muzzle.add(flash);flash.visible=false;
const keys=new Set(), ray=new THREE.Raycaster(), flatGround={heightAt:()=>0};
camera.position.set(1.5,1.68,8);
let yaw=.18,pitch=.025,playing=false,trigger=false,mag=60,reload=0,cooldown=0,recoil=0,shake=0;
let muted=false,time=0,released=0,stride=0,flashTime=0;

let equipped='gun',rocketCycle=0;
const rockets=createRockets(scene,flatGround,shotTargets,(point,normal)=>{
  const broken=walls.reduce((total,wall)=>total+wall.blast(point),0);
  released+=broken;$('count').textContent=String(released).padStart(3,'0');
  shake=Math.max(shake,.075/(1+.05*point.distanceTo(camera.position)));
  sounds.explosion();fx.burst(point,32,'spark');concrete.impact(point,normal,true);
  if(point.y<1.8)fx.stain(point,flatGround,1.8,0x443831);
});
rockets.launcher.visible=false;viewModel.add(rockets.launcher);
function equip(next){
  equipped=next;
  weapon.gun.visible=next==='gun';rockets.launcher.visible=next==='rocket';
  $('weaponName').textContent=next==='gun'?'1 · ARES M–41 / AUTO':'2 · ROCKET LAUNCHER';
}
function reloadGun(){
  if(equipped==='gun'&&mag<60&&!reload){reload=1.8;sounds.reload();}
}
function shoot(){
  if(!mag){reloadGun();return;}
  mag--;cooldown+=1/14;recoil=.065;flashTime=.045;sounds.shot();
  camera.updateMatrixWorld();weapon.gun.updateMatrixWorld(true);
  ray.setFromCamera(new THREE.Vector2(),camera);
  const hits=ray.intersectObjects(shotTargets,false);
  const end=hits[0]?.point??ray.ray.at(70,new THREE.Vector3());
  if(hits.length){

    const wall=walls.find(w=>w.byMesh.has(hits[0].object));
    if(wall){
      const hit=hits[0];
      concrete.scar(hit);
      const broken=wall.strike(hit.object,ray.ray.direction,end);
      concrete.impact(end,hit.face.normal.clone().transformDirection(hit.object.matrixWorld),broken);
      if(broken){released+=broken;shake=Math.min(.028,.009+broken*.002);sounds.impact();}
      $('count').textContent=String(released).padStart(3,'0');
    }else fx.burst(end,4,'spark');
  }
  const worldPoint=node=>node.getWorldPosition(new THREE.Vector3()).applyQuaternion(camera.quaternion).add(camera.position);
  fx.trace(worldPoint(weapon.muzzle),end);
  fx.burst(worldPoint(weapon.eject),1,'casing',new THREE.Vector3(1,.4,0).applyQuaternion(camera.quaternion));
}
function pause(){
  if(!playing)return;
  playing=false;keys.clear();trigger=false;music.pause(true);sounds.setMuted(true);
  $('menu').hidden=false;$('reticle').hidden=true;$('start').textContent='Resume test →';
  if(document.pointerLockElement)document.exitPointerLock();
}
$('start').onclick=()=>{
  playing=true;sounds.unlock();sounds.setMuted(muted);music.start();music.pause(false);
  $('menu').hidden=true;$('reticle').hidden=false;
  $('view').requestPointerLock?.()?.catch(()=>{});
};
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement)pause();});
window.addEventListener('blur',pause);
document.addEventListener('mousemove',e=>{
  if(playing&&document.pointerLockElement){yaw-=e.movementX*.002;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.002,-1.42,1.42);}
});
$('view').addEventListener('mousedown',e=>{if(playing&&e.button===0)trigger=true;});
window.addEventListener('mouseup',()=>{trigger=false;});
window.addEventListener('keydown',e=>{
  if(!playing)return;
  if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault();
  keys.add(e.code);if(e.repeat)return;
  if(e.code==='Escape')pause();
  if(e.code==='KeyT')location.reload();
  if(e.code==='Digit1')equip('gun');
  if(e.code==='Digit2')equip('rocket');
  if(e.code==='KeyR')reloadGun();
  if(e.code==='KeyM'){muted=!muted;sounds.setMuted(muted);music.setMuted(muted);}
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function move(dt){
  const axis=(positive,negative)=>Number(keys.has(positive))-Number(keys.has(negative));
  yaw+=axis('ArrowLeft','ArrowRight')*1.65*dt;
  pitch=THREE.MathUtils.clamp(pitch+axis('ArrowUp','ArrowDown')*dt,-1.42,1.42);
  const forward=axis('KeyW','KeyS'),side=axis('KeyD','KeyA');
  const speed=dt*4.6/Math.max(1,Math.hypot(forward,side));
  const dx=(side*Math.cos(yaw)-forward*Math.sin(yaw))*speed;
  const dz=(-forward*Math.cos(yaw)-side*Math.sin(yaw))*speed;
  const p=camera.position;
  const clear=(x,z)=>Math.abs(x)<12.65&&z<13.4&&z>-25.5&&!walls.some(w=>w.blocks(x,z));
  const ox=p.x,oz=p.z;
  if(clear(p.x+dx,p.z))p.x+=dx;
  if(clear(p.x,p.z+dz))p.z+=dz;
  stride+=Math.hypot(p.x-ox,p.z-oz);
  if(stride>=2){stride-=2;sounds.step();}
}
function resize(){
  renderer.setSize(innerWidth,innerHeight);
  for(const cam of [camera,gunCamera]){cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();}
}
window.addEventListener('resize',resize);resize();
let last=performance.now(), displayedAmmo;
function frame(now){
  const dt=Math.min((now-last)/1000,.05);last=now;
  if(playing){
    time+=dt;move(dt);cooldown=Math.max(-dt,cooldown-dt);rocketCycle=Math.max(0,rocketCycle-dt);recoil*=Math.exp(-dt*19);shake*=Math.exp(-dt*13);flashTime-=dt;
    if(reload){reload=Math.max(0,reload-dt);if(!reload)mag=60;}
    camera.rotation.set(pitch+Math.sin(time*64)*shake,yaw,0,'YXZ');
    if(trigger||keys.has('Space')){
      if(equipped==='gun'&&!reload&&cooldown<=0)shoot();
      if(equipped==='rocket'&&!rocketCycle){
        camera.updateMatrixWorld();rockets.launcher.updateMatrixWorld(true);
        const origin=rockets.muzzle.getWorldPosition(new THREE.Vector3()).applyQuaternion(camera.quaternion).add(camera.position);
        rockets.launch(camera.position,camera.getWorldDirection(new THREE.Vector3()),origin);
        rocketCycle=1.25;recoil=.14;sounds.grenade();
      }
    }
    rockets.update(dt);
    accumulated+=dt;
    while(accumulated>=1/60){physics.step();accumulated-=1/60;}
    for(const wall of walls)wall.update(dt);
    concrete.update(dt);
    fx.update(dt,flatGround);
  }else camera.rotation.set(pitch,yaw,0,'YXZ');
  const drop=Math.sin(Math.PI*reload/1.8);
  weapon.gun.position.set(.24,-.31-drop*.11,-.76+recoil);
  weapon.gun.rotation.set(recoil-drop*.14,.16+drop*.85,-.025-drop*.22);
  rockets.launcher.position.set(.28,-.23-.05*Math.sin(rocketCycle/1.25*Math.PI),-.72+recoil);
  rockets.launcher.rotation.set(recoil*.75,.13,-.04);
  weapon.update({mag,recoil,reload,time});
  flash.visible=flashTime>0;
  const ammoLabel=equipped==='rocket'?(rocketCycle?'↻ <em>Cycling</em>':'1 <em>/ ∞</em>'):reload?'↻ <em>Reloading</em>':mag+' <em>/ ∞</em>';
  if(displayedAmmo!==ammoLabel){$('rounds').innerHTML=ammoLabel;displayedAmmo=ammoLabel;}
  renderer.autoClear=true;renderer.render(scene,camera);
  renderer.autoClear=false;renderer.clearDepth();renderer.render(viewModel,gunCamera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
$('start').disabled=false;$('start').textContent='Enter test range →';
