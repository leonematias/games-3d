import {SpaceButton} from './controls.js';
import {ChaseCamera,fighterView} from './vehicle-camera.js';
import * as T from 'three';
import {heading} from './helicopter.js';
import {divideWorld} from './divide-world.js';
import {crossing} from './divide.js';
import {divideView,divideHUD} from './divide-view.js';
import {emberWorld} from './ember-world.js';
import {rescue} from './ember.js';
import {emberView,emberHUD,squad} from './ember-view.js';
import {characters,V,dist,clamp} from './art.js';
import {terrainTextures} from './terrain.js';
import {treeLibrary} from './forest.js';
import {prison} from './prison.js';
import {valley,land,dropRadius,padRadius} from './valley.js';
import {fleet,activeFoe,falconPad} from './field.js';
import {response} from './response.js';
import {opening} from './opening.js';
import {narration} from './narration.js';
import {mission} from './mission.js';
import {createSounds} from '../tankterrain/sounds.js';
import {createSounds as combatSounds,prepareBursts} from './sounds.js';
import {createGameMusic} from '../music/music-player.js';
import {warmupRenderer} from '../mars-shooter/warmup.js';

const $=id=>document.getElementById(id);
const level=new URLSearchParams(location.search).get('level');
const skybreak=level==='4',ember=level==='2',divide=level==='3'||skybreak,first=!ember&&!divide;
if(divide){
  document.title='Steel Horizon · Iron Divide';
  $('chapter').textContent='03   /   IRON DIVIDE';
  $('brief').textContent='Clear all 12 outposts in any order. Swap damaged vehicles and reach the northern safe zone. Air patrols punish flyovers. Press Tab for the map.';
  $('mission').textContent='←  01  /  Prisoner 17';
  $('mission').href=location.pathname;
  $('third').textContent='←  02  /  Camp Ember';
  $('third').href='?level=2';
}
if(skybreak){
  document.title='Steel Horizon · Skybreak';
  $('chapter').textContent='04   /   SKYBREAK';
  $('brief').textContent='Five drop zones. Choose any three. Eject over each gold marker, grab a vehicle and clear its outpost. Take another fighter from the strip. Reach the northern safe zone.';
  $('fourth').textContent='←  03  /  Iron Divide';
  $('fourth').href='?level=3';
  $('start').textContent='Preparing flight…';
}
if(ember){
  document.title='Steel Horizon · Camp Ember';
  $('chapter').textContent='02   /   CAMP EMBER';
  $('brief').textContent='Six prisoners. Three yards. Pick your vehicle and free the pairs in any order. Meet them at the north hangar and bring everyone home.';
  $('mission').textContent='←  01  /  Prisoner 17';
  $('mission').href=location.pathname;
  $('start').textContent='Preparing camp…';
}
// Leave headroom for radio dialogue over the engine and alarms.
const sound=createSounds({volume:.53}),music=createGameMusic({track:'steel-horizon/beyond-the-wire',volume:.38});
if(new URLSearchParams(location.search).has('review'))window.__steelMusic=music;
const renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const camera=new T.PerspectiveCamera(60,1,.11,6100);
const chaseCamera=new ChaseCamera();
const ctx=$('overlay').getContext('2d');
function resize(){
  renderer.setPixelRatio(Math.min(1.35,devicePixelRatio));
  renderer.setSize(innerWidth,innerHeight,false);
  $('overlay').width=innerWidth;$('overlay').height=innerHeight;
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
}
resize();window.addEventListener('resize',resize);
// Decode in parallel with scene setup. Playback still needs the Start gesture.
const voice=narration($('caption'),music,sound,ember,divide);
if(!skybreak)voice.start();
if(window.AudioContext||window.webkitAudioContext)Object.assign(sound,combatSounds({context:music.music.context,bursts:await prepareBursts()
  .catch(error=>{console.warn('Burst preload:',error.message);return [];})}));
music.music.preload([music.track,'shared/victory'])
  .catch(error=>console.warn('Music preload:',error.message));
const [person,trees,tiles]=await Promise.all([characters(ember),treeLibrary(renderer),terrainTextures()]);
const jail=first?prison(person):null;
const world=divide?divideWorld(trees,tiles,person,skybreak):ember?emberWorld(trees,tiles,person):valley(trees,tiles,person);
const actor=person(first?jail.scene:world.scene);
const game=divide?crossing(world,actor,sound,finish,voice):ember?rescue(world,actor,sound,finish,voice):mission(world,jail,actor,sound,finish);
const s=game.s;
const {heli,jet,scout,sun,fx,dropRing,padRim}=world;
const support=!first?null:response(world,person);
const keys=new Set(),space=new SpaceButton();
let preparedIntro=!first?null:opening(world,person,sound,voice,$('film')),intro=null;
let screen='title',use=false,last=0;

async function prepareGraphics(){
  $('start').textContent='Preparing effects…';
  $('world').style.visibility='hidden';
  // Exercise the actual canvas, shadow and transparency paths. Draw one
  // instance of each dynamic batch, including empty debris and particles.
  // Keep static batches intact so Three computes their full culling bounds.
  const batches=[];
  world.scene.traverse(o=>{
    if(o.frustumCulled)return;
    if(o.isInstancedMesh)batches.push([o,'count',o.count]);
    if(o.geometry?.isInstancedBufferGeometry)batches.push([o.geometry,'instanceCount',o.geometry.instanceCount]);
  });
  for(const [batch,key] of batches)batch[key]=1;
  try{
    renderer.setScissor(0,0,4,4);renderer.setScissorTest(true);
    await warmupRenderer(renderer,(first?[jail,world]:[world]).map(({scene})=>({scene,camera})));
  }finally{
    renderer.setScissorTest(false);
    for(const [batch,key,count] of batches)batch[key]=count;
    $('world').style.visibility='';
  }
}
function directing(){return !!intro||s.stage==='departure';}
function display(mode){
  screen=mode;$('menu').hidden=mode==='play';$('hud').hidden=mode!=='play'||directing();
  $('film').hidden=mode!=='play'||!directing();
  if(s.stage==='departure'){
    $('location').textContent='KESTREL   /   HOMEBOUND';
    $('skip').textContent='Space   Skip departure ›';
  }
  voice.pause(mode==='paused');
  $('retry').hidden=mode!=='paused'||directing();$('reset').hidden=mode!=='paused'&&!(mode==='title'&&game.hasSave);
  keys.clear();space.release();use=false;
  if(mode!=='play'){sound.setEngine(0,0,false);sound.setRotor(0);sound.setFlight?.(-1);}
  if(mode==='paused'){
    if(divide)s.map=false;
    $('chapter').textContent=intro?'PROLOGUE   /   COPPER PASS':s.sector;
    $('brief').textContent=intro?'Space to skip the opening. M toggles sound.':s.stage==='departure'?'Kestrel is clear of the fort. Space skips the flight home.':s.goal+' · '+s.keys;
    $('start').textContent='Resume';
  }
  music.pause(mode==='paused');
}
function finish(){
  voice.clear();music.win();display('won');
  if(skybreak){
    $('chapter').textContent='04   /   SKYBREAK COMPLETE';
    document.querySelector('h1').innerHTML='CLEAR<br><em>SKIES</em>';
    $('brief').textContent='The corridor is open. Leon reached the northern safe zone.';
    $('record').textContent=world.sectors.filter(c=>c.dropped).length+' drop zones   /   '+s.losses+' vehicles lost   /   '+s.failures+' retries';
    $('start').textContent='Play again';return;
  }
  if(divide){
    $('fourth').textContent='Next mission   /   Skybreak  →';
    $('chapter').textContent='03   /   IRON DIVIDE SECURE';
    document.querySelector('h1').innerHTML='RADIO<br><em>RESTORED</em>';
    $('brief').textContent='All twelve outposts are clear. Leon made it to the safe zone.';
    $('record').textContent=world.enemies.length+' defeated   /   '+s.losses+' vehicles lost   /   '+s.failures+' retries';
    $('start').textContent='Play again';return;
  }
  if(ember){
    $('third').textContent='Next mission   /   Iron Divide  →';
    $('chapter').textContent='02   /   SQUAD EXTRACTED';
    document.querySelector('h1').innerHTML='SIX MADE<br><em>IT HOME</em>';
    $('brief').textContent='All three yards are empty. All six soldiers are safe.';
    $('record').textContent=(s.ride==='heli'?'Lifter':'Badger')+'   /   '+s.failures+' retries';
    $('start').textContent='Play again';return;
  }
  $('mission').textContent='Next mission   /   Camp Ember  →';
  $('chapter').textContent='EXTRACTED  /  07 OF 07';
  document.querySelector('h1').innerHTML='MADE IT<br><em>HOME</em>';
  $('brief').textContent='Kestrel picked you up at Signal Fort. You made it across Copper Pass and back to your crew.';
  $('record').textContent=s.grade+' landing   /   '+s.failures+' retries';
  $('start').textContent='Play again';
}
function play(resume){
  if(screen==='won'){location.reload();return;}
  sound.unlock();music.start();
  if(screen==='title'){
    if(resume&&game.hasSave)preparedIntro?.dispose();
    else intro=preparedIntro;
    preparedIntro=null;
    game.start(resume);
    chaseCamera.update(s,0);
  }
  display('play');
}
function enterCell(){
  intro.dispose();intro=null;
  display('play');
}
function skip(){
  if(screen!=='play')return;
  if(intro)enterCell();
  else if(s.stage==='departure'){game.complete();draw();}
}
await prepareGraphics();
draw();
$('skip').onclick=skip;
$('start').disabled=false;$('start').textContent=game.hasSave?'Continue mission':'Start mission   →';
$('start').onclick=()=>play(true);
$('retry').onclick=()=>{game.retry();chaseCamera.update(s,0);play(true);};
$('reset').onclick=()=>{
  if(screen==='title')play(false);
  else{localStorage.removeItem(game.saveKey||'steel-horizon.17.v1');location.reload();}
};
display('title');
window.addEventListener('keydown',e=>{
  if(e.code==='KeyM'&&!e.repeat){
    music.setMuted(sound.toggleMute());sound.setMuted?.(sound.muted);voice.mute(sound.muted);
    $('audio').textContent=sound.muted?'M  ·  Sound off':'M  ·  Sound on';
    if(!directing()){s.notice=sound.muted?'Sound off':'Sound on';s.ttl=1;}
  }
  if(e.code==='Escape'&&!e.repeat){
    if(screen==='play')display('paused');else if(screen==='paused')play(true);
    return;
  }
  if(screen!=='play'&&e.code==='Space'&&e.target===document.body){
    e.preventDefault();
    if(!e.repeat)$('start').click();
    return;
  }
  if(screen!=='play')return;
  if(divide&&e.code==='Tab'){
    e.preventDefault();
    if(!e.repeat){
      s.map=!s.map;keys.clear();space.release();use=false;
      voice.pause(s.map);
      if(s.map){sound.setEngine(0,0,false);sound.setFlight?.(-1);}
    }
    return;
  }
  if(divide&&e.code==='KeyQ'&&!e.repeat)game.cycle();
  if(divide&&s.map)return;
  if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();
  if(directing()){
    if(!e.repeat&&(e.code==='Space'||e.code==='Enter')){e.preventDefault();skip();}
    return;
  }
  if(e.repeat)return;
  if(e.code==='Space'&&!space.press(s.action))return;
  if(e.code==='KeyE')use=true;
  keys.add(e.code);
});
window.addEventListener('keyup',e=>{
  keys.delete(e.code);
  if(e.code==='Space'&&space.release(s.action))use=true;
});
window.addEventListener('blur',()=>{if(screen==='play')display('paused');});
// Keep both parts on the same downbeat through every vehicle change.
// Hold the chase for two bars so brief gaps between patrols don't pump the mix.
const bar=4*60/132;
let chase=0;
function score(dt){
  if(intro){
    music.intensity(intro.intensity,.45);
    return;
  }
  const {stage,vehicle}=s;
  if(stage==='prison'){
    chase=0;
    music.intensity(s.alert>.25 ? .65 : 0,s.alert>.25 ? .32 : 1.4);
    return;
  }
  if(stage==='yard'||stage==='hold'||stage==='escape'||s.area&&s.lock||s.hurt>0)chase=bar*2;
  else chase=Math.max(0,chase-dt);
  const regroup=stage==='loading'||stage==='home'||stage==='pickup';
  const intensity=regroup ? .26 : chase ? 1 : vehicle||stage==='departure' ? .75 : .42;
  music.intensity(intensity,intensity===1 ? bar/4 : bar);
}
function step(dt){
  if(screen!=='play')return;
  if(intro){
    if(!intro.step(dt)){score(dt);voice.update(dt);return;}
    enterCell();
  }
  if(divide&&s.map)return;
  const previous=s.stage,altitude=s.p.y;
  if(space.held(dt))keys.add('Space');
  s.action=null;
  game.step(dt,keys,use);use=false;
  chaseCamera.update(s,dt);
  if(screen==='play')score(dt);
  if(s.stage==='departure'&&previous!==s.stage)display('play');
  if(first)voice.objective(s,world.enemies);
  voice.update(dt);
  if(screen!=='play')return;
  const tank=s.vehicle==='tank'||s.vehicle==='scout',flying=s.vehicle==='jet',rotor=s.vehicle==='heli'||s.vehicle==='falcon';
  sound.setEngine(Math.min(1,Math.abs(s.speed)/(tank?32:115)),0,tank||flying||s.vehicle==='truck');
  const nearby=support?.update(s,dt)||0;
  sound.setRotor(nearby);
  if(rotor){
    const craft=divide?world.rides[s.ride].model:world[ember?s.ride:s.vehicle];
    const climb=clamp((s.p.y-altitude)/(dt*15),0,1);
    const load=clamp(s.speed/65+climb*.66+Math.abs(s.roll)*.6+(s.cargo ? .18 : 0),0,1);
    sound.setFlight?.(load);
    craft.spin(dt);
  }else sound.setFlight?.(-1);
  if(ember)squad(world,s,dt);
  if(s.stage!=='prison'){fx.setListener(s.p);fx.update(dt,camera);world.flag?.update(s.t);}
}
function marker(q,label,col,active=false,size=11,airContact=false){
  const v=q.clone().project(camera),w=innerWidth,h=innerHeight;
  const behind=v.z>1;
  const x=clamp((1+v.x)*w/2,60,w-60),y=clamp((1-v.y)*h/2,120,h-115);
  ctx.save();
  const pad=Math.min(w/2,Math.max(62,label.length*4.1+16));
  ctx.translate(behind?(v.x>0?pad:w-pad):clamp(x,pad,w-pad),behind?h-155:y);
  ctx.strokeStyle=col;ctx.lineWidth=2;ctx.shadowColor='#00111a';ctx.shadowBlur=4;
  if(airContact){
    ctx.beginPath();ctx.moveTo(-4,-16);ctx.lineTo(0,-12);ctx.lineTo(4,-16);ctx.stroke();
  }else{
    ctx.rotate(Math.PI/4);ctx.strokeRect(-size/2,-size/2,size,size);ctx.rotate(-Math.PI/4);
    if(active){ctx.beginPath();ctx.arc(0,0,18,0,Math.PI*2);ctx.stroke();}
  }
  ctx.font='bold 13px monospace';ctx.textAlign='center';ctx.fillStyle=col;
  ctx.lineWidth=3;ctx.strokeStyle='#091821';const msg=behind?'↶ '+label:label;
  ctx.strokeText(msg,0,-21);ctx.fillText(msg,0,-21);ctx.restore();
}
function hud(){
  const {stage,p,vehicle}=s;
  const prison=stage==='prison',air=vehicle==='jet'||vehicle==='heli'||vehicle==='falcon';
  $('sector').textContent=s.sector;$('goal').textContent=s.goal;
  $('unit').textContent=prison?'EXPOSURE':vehicle?fleet[vehicle==='tank'||vehicle==='scout'?s.ride:vehicle].name.toUpperCase():'ON FOOT';
  if(vehicle)$('unit').textContent+='  ·  '+heading(s.yaw);
  $('stats').textContent=prison?s.alert>0?'Spotted':'Hidden':air?
    Math.round(Math.abs(s.speed))+' m/s   '+Math.round(p.y)+' m ↑':vehicle?'Hull  '+s.hp+'%':s.area?'Health  '+s.hp+'%':Math.round(dist(p,s.target||p))+' m';
  $('keys').textContent=s.keys+'    ESC  Pause';
  $('notice').textContent=s.ttl>0?s.notice:'';
  $('hint').classList.toggle('takeoff',stage==='flight');
  const boardingFighter=stage==='jetWalk'&&s.hint&&s.target;
  if(boardingFighter){
    const bearing=Math.atan2(s.target.x-p.x,p.z-s.target.z)-chaseCamera.yaw;
    const arrow=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(bearing/(Math.PI/4))%8+8)%8];
    $('hint').textContent=s.hint+'  '+arrow;
  }else $('hint').textContent=s.hint;
  $('bar').hidden=!prison&&!vehicle&&!s.area;
  const bar=$('bar').firstChild;
  bar.style.width=(prison?s.alert*100:s.hp)+'%';
  bar.style.background=prison||s.hp<35?'#ff624a':'#81f4df';
  ctx.clearRect(0,0,innerWidth,innerHeight);
  if(s.hurt||prison&&s.alert){
    const grad=ctx.createRadialGradient(innerWidth/2,innerHeight/2,innerHeight*.24,innerWidth/2,innerHeight/2,innerWidth*.58);
    grad.addColorStop(0,'#fc432300');grad.addColorStop(1,'rgba(244,56,28,'+(s.hurt+s.alert)+')');
    ctx.fillStyle=grad;ctx.fillRect(0,0,innerWidth,innerHeight);
  }
  if(stage==='approach'){
    const cx=innerWidth/2,cy=innerHeight*.31;
    ctx.save();ctx.translate(cx,cy);
    ctx.fillStyle='#081922c9';ctx.fillRect(-109,-14,218,28);
    ctx.fillStyle='#448975';ctx.fillRect(-68,-3,136,6);
    ctx.fillStyle='#fff';ctx.fillRect(-1,-9,2,18);
    ctx.fillStyle=Math.abs(p.x)<17?'#ffcf76':'#ff6b59';
    ctx.fillRect(clamp(p.x*4,-102,102)-4,-7,8,14);
    ctx.restore();
  }
  if((vehicle==='heli'||s.target===falconPad)&&s.target&&dist(p,s.target)<85){
    // Top-down inset for the last few metres when the load obscures the pad.
    ctx.save();ctx.translate(innerWidth-100,innerHeight-166);
    ctx.fillStyle='#081d28db';ctx.beginPath();ctx.arc(0,0,71,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle=stage==='carry'?'#ffcc56':'#78f6cd';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(0,0,((stage==='land'||stage==='falcon')?padRadius:stage==='carry'?dropRadius:13)*2,0,Math.PI*2);ctx.stroke();
    const dx=p.x-s.target.x,dz=p.z-s.target.z;
    const c=Math.cos(s.yaw),sn=Math.sin(s.yaw);
    ctx.translate(clamp((dx*c+dz*sn)*2,-50,50),clamp((dz*c-dx*sn)*2,-50,50));
    ctx.fillStyle='#ffc358';ctx.fillRect(-9,-2,18,4);ctx.fillRect(-2,-7,4,14);
    ctx.restore();
  }
  const active=world.enemies.filter(e=>activeFoe(s,e));
  for(const id of s.choices||[]){
    const q=world[id].root.position.clone(),d=dist(q,p);
    q.y+=id==='heli'||id==='falcon'||id==='jet'?5:stage==='yard'&&id==='bison'?6:4;
    const role=stage==='field'&&id===s.ride?'Return':fleet[id].role;
    const short=stage==='field'&&s.area;
    if(short&&d>14)continue;
    const name=fleet[id].name+(short?'':' · '+role);
    marker(q,stage==='yard'?name:name+' · '+Math.round(d)+' m','#8affdf',false,10);
  }
  const warden=active.find(e=>e.kind==='heavy'&&dist(e.p,p)<155);
  $('warden').hidden=!warden;
  if(warden){
    const gauge=$('warden-hull');
    if(gauge.childElementCount!==warden.max){
      gauge.replaceChildren(...Array.from({length:warden.max},()=>document.createElement('span')));
    }
    for(let index=0;index<warden.max;index++){
      gauge.children[index].classList.toggle('filled',index<warden.hp);
    }
    gauge.setAttribute('aria-label',`Warden hull ${warden.hp} of ${warden.max}`);
  }

  if(prison&&s.target){
    // A floor plan keeps both crossing patrols visible even just behind the camera.
    ctx.save();
    ctx.translate(94,innerHeight-168);ctx.scale(6,6);
    ctx.fillStyle='#091820de';ctx.fillRect(-11,-17,22,34);
    ctx.fillStyle='#72838a';
    for(const w of jail.walls)ctx.fillRect(w.x-w.w,w.z-w.d,w.w*2,w.d*2);
    for(const {cone,points} of jail.guards){
      ctx.fillStyle='#61ecb24d';ctx.beginPath();
      for(let i=0;i<points.count;i++)ctx.lineTo(cone.position.x+points.getX(i),cone.position.z+points.getZ(i));
      ctx.fill();
      ctx.fillStyle='#ff7656';ctx.beginPath();ctx.arc(cone.position.x,cone.position.z,.64,0,Math.PI*2);ctx.fill();
    }
    ctx.fillStyle='#ffc850';ctx.fillRect(s.target.x-.75,s.target.z-.75,1.5,1.5);
    ctx.translate(p.x,p.z);ctx.rotate(chaseCamera.yaw);
    ctx.fillStyle='white';ctx.beginPath();ctx.moveTo(0,-1.4);
    ctx.lineTo(.93,.9);ctx.lineTo(0,.55);ctx.lineTo(-.93,.9);ctx.fill();
    ctx.restore();
  }
  const showObjective=prison ? s.target&&(s.pass||p.z<7.75)&&dist(p,s.target)>1.9
    : stage!=='land'||!s.target||dist(p,s.target)>3;
  if(s.target&&(!s.choices||s.area)&&!boardingFighter&&showObjective&&!active.some(e=>e.p===s.target)){
    const q=s.target.clone();q.y+=stage==='field'?2:prison?(s.pass ? .55 : 1.95):air?0:6;
    let label=Math.round(dist(p,q))+' m';
    if(stage==='field'){
      const a=Math.atan2(q.x-p.x,p.z-q.z)-chaseCamera.yaw;
      const arrow=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(a/(Math.PI/4))%8+8)%8];
      const place=s.area?.endsWith('Supply')?'Depot':s.target===world.posts[s.footArea].panel?'Relay':'Cross';
      label=arrow+' '+place+' · '+label;
    }
    marker(q,label,stage==='land'||s.target===falconPad?'#78f6cd':'#ffe18a');
  }
  for(const e of active){
    const d=dist(e.p,p);
    if(d>(air?740:240)&&e.p!==s.target)continue;
    if(e.kind==='soldier'&&d>20)continue;
    const q=e.p.clone();q.y+=e.kind==='soldier'?2.4:air?7:e.kind==='gate'?10:5;
    marker(q,(s.lock===e?'◆ ':'')+Math.ceil(d)+'m  '+e.hp+'♥',s.lock===e?'#afffe6':'#ff986c',s.lock===e,11,e.kind==='jet');
  }
}
function draw(){
  if(divide){
    divideView(world,s,camera,screen==='title',chaseCamera,game.flight);
    renderer.render(world.scene,camera);
    if(screen==='play')divideHUD(world,game,ctx,marker,$,camera);
    return;
  }
  if(ember){
    if(screen==='title')squad(world,s,0);
    emberView(world,s,camera,screen==='title',chaseCamera);
    renderer.render(world.scene,camera);
    if(screen==='play')emberHUD(world,s,ctx,marker,$,chaseCamera.yaw);
    return;
  }
  const {p,vehicle,stage}=s;
  const title=screen==='title',inside=!title&&!intro&&stage==='prison';
  const scene=inside?jail.scene:world.scene;
  const rotor=vehicle==='heli'||vehicle==='falcon',plane=vehicle==='jet';
  let subject=p;
  if(intro)subject=intro.draw(camera);
  else if(title){
    const parked=jet.root.position;
    camera.position.set(parked.x+12.5,parked.y+1.4,parked.z-15);
    camera.lookAt(parked.x+5,parked.y+.4,parked.z+1);
  }else if(stage==='won'){
    camera.position.set(-18,7,-2820);
    camera.lookAt(-8,9,-2851);
  }else if(stage==='departure'){
    subject=support.cameraShot(camera,s);
  }else if(inside){
    const aim=new V();
    chaseCamera.place(camera,aim,s,{back:4.8,height:3.7,ahead:2,rise:.8},0);
    camera.lookAt(aim);
    jail.updateCutaway(p,camera.position);
  }else if(vehicle){
    const aim=new V();
    let view;
    if(stage==='hold'||stage==='landed'){
      view={back:36,height:31,ahead:4};
    }else if(plane){
      view=fighterView(s.pitch);
    }else if(rotor){
      // Keep the sling load below the helicopter in frame over the lake.
      if(stage==='falcon'&&p.z>-1580)view={back:24,height:16,ahead:31};
      else if(s.cargo)view={back:32,height:15,ahead:10,rise:-13};
      else view={back:24,height:16,ahead:11,rise:-9};
    }else{
      const pursuit=stage==='tank'?T.MathUtils.smoothstep(p.z,2480,2620):0;
      view={back:15+4*pursuit,height:7+1.5*pursuit,ahead:16,rise:1.6+1.4*pursuit};
    }
    chaseCamera.place(camera,aim,s,view,fx.shake,land);
    camera.lookAt(aim);
  }else{
    const aim=new V();
    // Widen the orbit around parked aircraft and the relay buildings.
    let view={back:6,height:3.65,ahead:3,rise:1.2};
    if(stage==='field')view={back:12,height:11.65,ahead:2,rise:1.2};
    if(stage==='yard')view={back:7.1,height:4.75,ahead:4,rise:1.2};
    if(stage==='jetWalk')view={back:15,height:12,ahead:5,rise:1};
    if(stage==='heliWalk'||stage==='pickup')view={back:11,height:7.4,ahead:3,rise:1};
    chaseCamera.place(camera,aim,s,view,fx.shake,land);
    camera.lookAt(aim);
  }
  if(!inside){
    world.updateVegetation(camera);
    world.sky.position.copy(camera.position);world.water.material.uniforms.clock.value=s.t;
    sun.target.position.copy(title?jet.root.position:subject);sun.position.copy(sun.target.position).add(new V(54,78,-65));
    world.hoops.forEach((o,i)=>{o.visible=stage==='flight'&&i>=s.gate;o.material.color.set(i===s.gate?0x81ffe3:0x478e98);});
    world.approach.forEach(o=>o.visible=stage==='approach'&&p.z>o.position.z);
    heli.setSpinning(vehicle==='heli');
    world.falcon.setSpinning(vehicle==='falcon');
    for(const model of [world.falcon,world.bison,world.swift,world.guard]){
      model.root.visible=model.root.position.distanceTo(camera.position)<1000;
    }
    heli.root.visible=heli.root.position.distanceTo(camera.position)<1600;
    world.cables.forEach((o,i)=>{
      o.visible=s.cargo;
      if(!s.cargo)return;
      const top=heli.body.localToWorld(heli.anchors[i].clone());
      const end=scout.root.position.clone().add(new V(i?-1:1,1.6,0).applyQuaternion(scout.root.quaternion));
      o.position.lerpVectors(top,end,.5);
      o.scale.y=top.distanceTo(end);
      o.quaternion.setFromUnitVectors(new V(0,1,0),top.sub(end).normalize());
    });
    dropRing.visible=stage==='carry';
    padRim.material.color.setHex(stage==='land'?0x38ffad:0xebece0);
    if(!intro){jet.parts.flame.visible=plane&&s.speed>5;world.gear.visible=stage!=='flight';}
    if(!plane)jet.parts.glow.intensity=0;
    world.shade.visible=rotor||plane;
    world.shade.position.set(p.x,Math.max(land(p.x,p.z),-7.5)+.21,p.z);
    for(const e of world.enemies){
      const soldier=e.kind==='soldier';
      const deployed=(!e.reserve||s.scramble)&&(!soldier||e.area===s.area);
      e.obj.root.visible=!!e.hp&&deployed&&e.p.distanceTo(camera.position)<(soldier?140:e.kind==='jet'?1800:880);
      if(soldier)continue;
      e.shade.visible=e.obj.root.visible&&e.kind!=='jet';
      e.shade.position.copy(e.p);e.shade.position.y=Math.max(-7.5,land(e.p.x,e.p.z))+.19;
    }
  }
  renderer.render(scene,camera);
  if(screen==='play'&&!directing())hud();
}
function frame(now){
  let elapsed=Math.min(.1,(now-last)*.001);last=now;
  if(screen==='won')voice.update(elapsed);
  if(screen==='play'){
    while(elapsed>0){const dt=Math.min(1/60,elapsed);step(dt);elapsed-=dt;}
    draw();
  }
  requestAnimationFrame(frame);
}
window.addEventListener('resize',draw);
requestAnimationFrame(frame);
