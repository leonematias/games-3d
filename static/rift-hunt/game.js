import {contacts,gait} from './footing.js';
import {anatomy} from './anatomy.js';
import {releaseAim,sights} from './precision.js';
import {journal} from './journal.js';
import {expedition} from './missions.js';
import {direction} from './fieldcraft.js';
import {quiet} from './stalking.js';
import {fauna} from './fauna.js';
import {parasaurolophus} from './parasaurolophus.js';
import {equipped} from './implements.js';
import {hunterHud} from './hunter-hud.js';
import {snares} from './snares.js';
import {fieldHud} from './field-hud.js';
import {diplodocus} from './diplodocus.js';
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {loadTemplate,instantiate,shortName} from '../medieval/rig.js';
import {crossbow} from './crossbow.js';
import {arrows} from './arrows.js';
import {forage} from './forage.js';
import {impacts} from './impacts.js';
import {createHunt,health,distance,bearing,wrap} from './hunt.js';
import {jungle,sunSlope} from './jungle.js';
import {sunlight} from './sunlight.js';
import {dressTyrant} from './tyrant.js';
import {soundscape} from './audio.js';

const $=id=>document.getElementById(id);
const keys=new Set();
const scene=new T.Scene(), hands=new T.Scene();
const camera=new T.PerspectiveCamera(65,1,.055,73), close=new T.PerspectiveCamera(62,1,.01,8);
const renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});
renderer.info.autoReset=false;
scene.background=new T.Color(0xfff4ce);
scene.fog=new T.FogExp2(0x96afac,.028);
const sun=new T.DirectionalLight(0xffd991,3.1);
sun.position.set(6,9,-6);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
sun.castShadow=true;
sun.shadow.mapSize.set(512,512);
Object.assign(sun.shadow.camera,{left:-9,right:9,bottom:-9,top:9,near:1,far:42});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias=.045;
scene.add(sun.target);
scene.add(sun,new T.HemisphereLight(0xf3fffc,0xb5a281,1.76));
const generator=new T.PMREMGenerator(renderer);
hands.environment=generator.fromScene(new RoomEnvironment(),.04).texture;
generator.dispose();
hands.add(new T.DirectionalLight(0xffe5bc,2.1),new T.HemisphereLight(0xffffed,0xb4bf9e,1.4));
const weapon=crossbow(),kit=equipped();
hands.add(weapon.root,kit.root);
let freeze=0;
let effects,herbs,reactions,giants,devices,grazers,animals;
let contact;
let crouch=0,viewPitch=0;

let audio, muted=false, phase='loading', previous=0, level, hunt, rig, wind;
let pending,drawWorld,ground,land,film,hideControls;
const query=new URLSearchParams(location.search);
const seenKey='rift-three-hours';
let seen=false;
try{seen=localStorage.getItem(seenKey)==='1';}catch{}
const classic=query.has('grove');
const campaign=!classic&&!query.has('practice');
const guide=journal(classic);
const record=classic?'rift-bow-grove':campaign?'rift-missions-valley':'rift-bow-valley';
const emptyFocus={id:0,x:0,z:0,hp:0,shake:0,active:false};
let priorTime=0,priorShots=0,priorHits=0;
const rigs=[];
const goal=new T.Vector3();
let lower=0,pixels=1450000,frames=0,total=0;
function resize() {
  camera.aspect=close.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();close.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(pixels/(innerWidth*innerHeight))));
  renderer.setSize(innerWidth,innerHeight,false);
}
resize();
addEventListener('resize',()=>{resize();if(rig&&wind&&phase!=="cinema")render(0);});

async function init() {
  level=await fetch(classic?'/games-3d/rift-hunt/grove.json':'/games-3d/rift-hunt/valley.json').then(r=>r.json());
  hunt=createHunt(level,(id,rex,bolt)=>{
    if(id==='miss')id=effects.miss(rex,hunt.state.time);
    if(id==='impact'&&bolt.heavy)freeze=.038;
    audio?.cue(id,hunt.state,rex,bolt);
    if(id==='impact'||id==='deflect'||id==='wildHit')effects.hit(rex,bolt);
    if(id==='rush'||id==='rustle'||id==='splash'||id==='ripple')reactions.hoof(rex,hunt.state.time);
    if(id==='stomp'||id==='roar'||id==='snapBranch')reactions.cue(id,rex,hunt.state);
  },campaign,{ground:(x,z)=>ground(x,z),trace:(r,b,step)=>rigs[r.id].trace(b,step)});
  const [template,forest]=await Promise.all([loadTemplate('tyrannosaurus'),jungle(scene,level),weapon.ready]);
  wind=forest.update;reactions=forest.reactions;
  drawWorld=sunlight(renderer,camera,forest);
  for(const clip of template.clips) clip.tracks=clip.tracks.filter(track=>
    track.name.endsWith('.quaternion')||shortName(track.name)==='Hips.position');
  ground=forest.ground;land=forest.land;
  contact=contacts(scene,ground);
  if(land){
    // Blend the far end of a trail into haze. Preserve a bright sky overhead.
    const sky=new T.Mesh(new T.SphereGeometry(68,40,24),new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,
      vertexShader:`varying vec3 dir;
        void main(){
          dir=normalize(position);
          vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
          gl_Position=p.xyww;
        }`,
      fragmentShader:`varying vec3 dir;void main(){
          float t=smoothstep(.035,.39,dir.y+.018*sin(dir.z*39.+dir.x*51.));
          gl_FragColor=vec4(mix(vec3(.305,.429,.41),vec3(1.,.914,.621),t),1.);
          #include <colorspace_fragment>
        }`
    }));
    sky.frustumCulled=false;sky.renderOrder=-1;scene.add(sky);
  }
  if(land){
    devices=snares(scene,forest,hunt.signs);
    [giants,grazers,animals]=await Promise.all([diplodocus(scene,forest,hunt.state.giants),parasaurolophus(scene,forest),fauna(scene,forest,hunt.state)]);
  }
  for(const rex of hunt.roster){
    const actor=instantiate(template);
    actor.model.scale.setScalar(5.05*(rex.crown?.height??1)/template.height);
    actor.pose=new T.Vector3();
    actor.headRest=new T.Quaternion();actor.jawRest=new T.Quaternion();
    await dressTyrant(actor,rex.crown);
    actor.gait=gait(actor,ground,contact);
    actor.poseFrame=0;actor.trace=anatomy(actor);
    forest.applyLight(actor.model);
    actor.model.visible=false;
    scene.add(actor.model);
    rigs.push(actor);
  }
  rig=rigs[0];
  forest.applyLight(weapon.root,camera);
  forest.applyLight(kit.root,camera);
  effects=impacts(scene,rigs,forest);
  herbs=forage(scene,[...hunt.plants,...hunt.beds],forest);
  $('mission').textContent=classic?'One T. rex  ·  One bite kills':campaign?'The Three Crowns   ·   '+expedition.length+' missions   ·   Start in Quiet Valley':'The Three Crowns   ·   Hunt three T. rex';
  $('quest').hidden=!campaign;
  render(0);
  phase='intro';$('start').disabled=false;$('start').textContent='Begin hunt';
  $('replayFilm').hidden=classic||!seen;
  window.__rift={get film(){return film},get music(){return audio?.music},state:()=>({...hunt.state,phase,muted,clip:rig.currentName,head:rig.bones.get('Head').getWorldPosition(new T.Vector3()).toArray(),
    jaw:rig.bones.get('Jaw').getWorldPosition(new T.Vector3()).toArray(),
    pixels:renderer.domElement.width*renderer.domElement.height,...renderer.info.render})};
}

function drawForest(t,clean=false,arrival) {
  const rise=T.MathUtils.smoothstep(t,128,134),stand=T.MathUtils.smoothstep(t,138.4,142.9);
  const p=hunt.state.p,clock=t-118;
  camera.position.set(p.x,ground(p.x,p.z)+.19+.76*(1-T.MathUtils.smoothstep(t,127,129))+.44*rise+1.04*stand,p.z);
  camera.rotation.set(-.07*(1-stand)-.47*T.MathUtils.smoothstep(t,135,138)*(1-stand),
    -p.yaw+.1*Math.sin((t-127)*.93)*(1-stand),.46*(1-rise),'YXZ');
  if(arrival)arrival(camera,p,ground);
  else if(camera.fov!==65){camera.fov=65;camera.updateProjectionMatrix();}
  wind(clock,hunt.state.rex||emptyFocus,camera);
  renderer.autoClear=true;drawWorld(scene);
  if(clean)return;
  weapon.update(hunt.state,0,0,T.MathUtils.smoothstep(t,140.84,141.34));
  const reach=T.MathUtils.smoothstep(t,135.5,138.8);
  weapon.root.visible=reach>0;
  weapon.root.position.add(new T.Vector3(-.04,-.52*(1-reach)+.039,-.42).multiplyScalar(1-stand));
  weapon.root.rotation.z-=.39*(1-stand);
  weapon.root.rotation.x+=.42*(1-stand);
  renderer.autoClear=false;renderer.clearDepth();renderer.render(hands,close);
}
function revealControls(){
  clearTimeout(hideControls);
  $('cinema').classList.remove('watching');
  if(!film?.paused)hideControls=setTimeout(()=>$('cinema').classList.add('watching'),2200);
}
addEventListener('pointermove',()=>{if(film)revealControls();});
function finishFilm(){
  if(phase!=='cinema')return;
  clearTimeout(hideControls);film?.dispose();film=null;
  camera.fov=65;camera.updateProjectionMatrix();
  seen=true;
  try{localStorage.setItem(seenKey,'1');}catch{}
  $('cinema').hidden=true;$('help').hidden=false;
  play();
}
async function beginFilm(){
  if(phase!=='intro')return;
  keys.clear();phase='cinema';
  audio??=soundscape();audio.mute(muted);audio.context.resume();
  $('intro').hidden=$('replayFilm').hidden=$('home').hidden=$('help').hidden=true;
  $('cinema').classList.toggle('muted',muted);$('cinema').hidden=false;$('filmWords').textContent='THREE HOURS';
  $('pauseFilm').disabled=true;
  try{
    const {buildFilm}=await import('./film/movie.js');
    if(phase!=='cinema')return;
    const reel=await buildFilm({renderer,scene,hands,drawForest,audio});
    if(phase!=='cinema'){reel.dispose();return;}
    film=reel;$('pauseFilm').disabled=false;
    reel.start();revealControls();
    if(document.hidden){reel.pause();revealControls();}
  }catch(error){console.error(error);finishFilm();}
}
$('skipFilm').onclick=finishFilm;
$('pauseFilm').onclick=()=>{film?.toggle();revealControls();$('pauseFilm').blur();};
$('replayFilm').onclick=beginFilm;
function play() {
  if(phase==='intro'&&!classic&&query.get('intro')!=='0'&&(!seen||query.get('intro')==='1')){
    beginFilm();return;
  }
  keys.clear();
  hunt.state.buffer=0;hunt.state.aim=sights();
  if(phase!=='paused'){
    audio??=soundscape();
    const s=hunt.state;
    const retry=campaign&&s.result&&s.result!=='Hunt complete';
    priorTime=retry?priorTime+s.time:0;
    priorShots=retry?priorShots+s.shots:0;
    priorHits=retry?priorHits+s.hits:0;
    for(const rig of rigs)rig.model.visible=false;
    freeze=0;crouch=0;hunt.reset(retry?s.mission.index:0);effects.reset();reactions.reset();audio.start();audio.mute(muted);
  } else audio.pause(false);
  phase='play';previous=performance.now();
  $('intro').hidden=$('home').hidden=$('panel').hidden=true;
  $('hud').hidden=false;
  pending=requestAnimationFrame(frame);
}
function panel(pause) {
  const {herd,kills,result,mission}=hunt.state;
  const time=priorTime+hunt.state.time,shots=priorShots+hunt.state.shots;
  const objective=expedition[mission?.index];
  const won=result==='Hunt complete';
  cancelAnimationFrame(pending);
  keys.clear();phase=pause?'paused':'over';
  $('panel').hidden=false;$('hud').hidden=true;
  $('heading').textContent=pause?'Paused':result;
  $('label').textContent='RIFT HUNT   /   '+(priorHits+hunt.state.hits)+' HITS   /   '+time.toFixed(1)+' S';
  $('again').textContent=pause?'Resume →':campaign&&!won?'Retry mission →':'Hunt again →';
  if(pause) {
    audio.pause(true);
    $('summary').textContent=classic?'Release the trigger to run faster. One bite kills.':
      mission?(objective?.title||'Hunt complete')+' · '+mission.index+' / '+mission.total+' missions complete':
      'Still hunting · '+level.territories.filter((_,i)=>herd[i].hp).map(r=>r.name).join(' · ');
  } else {
    audio.stop();
    $('summary').textContent=!won?kills+' of '+herd.length+' down. Break sight behind the big roots. Reload on the run.':
      shots+' arrows loosed. You survived the Cretaceous.';
    if(result==='Lost to wounds')$('summary').textContent='Use H to bind a bleeding wound. Cut blueleaf with the knife to restock.';
    if(mission)$('summary').textContent=won?mission.total+' missions complete · '+shots+' arrows loosed.':
      objective.title+' · '+mission.index+' / '+mission.total+' missions complete';
    if(won) try {
      const best=Number(localStorage.getItem(record))||Infinity;
      if(time<best){
        localStorage.setItem(record,time);
        if(mission)$('summary').textContent+=' New fastest hunt!';
        else $('summary').textContent=shots+' arrows loosed. New fastest hunt!';
      }
    } catch {}
  }
  $('again').focus({preventScroll:true});
}
$('start').onclick=$('again').onclick=play;

const controls=$('controls');
for(const el of controls.querySelectorAll('.valley'))el.hidden=classic;
const slots=Array.from($('quiver').children);
for(const button of slots){
  // Mirror the weapon art in Help without duplicating live counts or IDs.
  const entry=document.createElement('span');
  entry.className=button.id;
  for(const item of button.querySelectorAll('kbd,svg,span'))entry.append(item.cloneNode(true));
  $('loadout').append(entry);
  button.onclick=()=>{
    button.blur();
    if(phase==='play')hunt.action('Digit'+button.dataset.slot);
  };
}
function openHelp(){
  if(phase==='play'){
    cancelAnimationFrame(pending);
    keys.clear();audio.pause(true);phase='help';
  }
  guide.open(hunt?.state||{});
  controls.showModal();
  controls.scrollTop=0;
}
$('help').onclick=openHelp;
$('closeHelp').onclick=()=>controls.close();
controls.onclick=e=>{
  if(e.target!==controls)return;
  const box=controls.getBoundingClientRect();
  if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)controls.close();
};
controls.onclose=()=>{
  $('help').blur();
  if(phase==='help'){
    phase='paused';
    play();
  }
};
addEventListener('keydown',e=>{
  if(phase==='cinema'){
    if(e.repeat)return;
    if(e.code==='Enter'&&e.target!==$('pauseFilm')){e.preventDefault();finishFilm();}
    else if(e.code==='Escape'||e.code==='Space'&&!e.target.closest?.('button')){e.preventDefault();film?.toggle();revealControls();}
    else if(e.code==='KeyM'){muted=!muted;audio.mute(muted);$('quiet').hidden=!muted;$('cinema').classList.toggle('muted',muted);}
    return;
  }
  if(e.key==='?'&&!e.repeat){
    e.preventDefault();
    if(controls.open)controls.close();else openHelp();
    return;
  }
  if(controls.open||e.target.closest?.('a'))return;
  if(e.target.closest?.('button')&&(e.code==='Space'||e.code==='Enter'))return;
  if(e.code==='KeyM'&&!e.repeat){muted=!muted;audio?.mute(muted);$('quiet').hidden=!muted;}
  if(e.code==='Escape'&&!e.repeat){
    if(phase==='play') panel(true);
    else if(phase==='paused') play();
    return;
  }
  if(e.code==='Enter'&&phase!=='loading'&&phase!=='play'&&!e.repeat){e.preventDefault();play();return;}
  if(e.code==='Space'||e.code.startsWith('Arrow')) e.preventDefault();
  if(phase==='play'){
    keys.add(e.code);
    if(!e.repeat)hunt.action(e.code,keys.has('KeyT'),keys.has('ShiftLeft')||keys.has('ShiftRight'));
  }
});
addEventListener('keyup',e=>{
  if(!keys.delete(e.code)||phase!=='play')return;
  if(e.code==='Space'||(e.code.startsWith('Shift')&&!keys.has('ShiftLeft')&&!keys.has('ShiftRight')))
    releaseAim(hunt.state,e.code);
});
addEventListener('blur',()=>{if(phase==='play')panel(true);else if(film){film.pause();revealControls();}});

function animate(rig,rex,d,t,dt){
  rig.model.visible=d<56;
  if(!rig.model.visible)return;
  const {pose,headRest,jawRest}=rig;
  const y=ground(rex.x,rex.z);
  const trapped=rex.mode==='snared';
  const sink=trapped&&rex.trap===1?Math.min(1,(6-rex.timer)*4,rex.timer*2)*.85:0;
  const eating=rex.mode==='feast'?T.MathUtils.smoothstep(10-rex.timer,.3,1.18)*T.MathUtils.smoothstep(rex.timer,0,1):0;
  rig.model.position.set(rex.x,y-sink-eating*.38,rex.z);rig.model.rotation.y=Math.PI-rex.yaw;
  if(rex.swing)rig.model.rotation.y+=.78*Math.sin(2*Math.PI*rex.swing/.55);
  const clip=({hunt:'run',pounce:'bite',feast:'crouch',watch:'idle',return:'run',recover:'crouch',patrol:'run',investigate:'run',
    circle:'run',wait:'crouch',spring:'crouch',inspect:'idle',search:'idle',lured:'run',snared:'crouch',feed:'crouch'})[rex.mode]||rex.mode;
  const action=rig.play(clip,{fade:.13,once:['bite','hit','death','roar'].includes(clip),
    speed:clip==='run'?0:1});
  if(clip==='run')action.time=rex.gait*action.getClip().duration;
  const head=rig.bones.get('Head'), jaw=rig.bones.get('Jaw');
  rig.update(dt);
  headRest.copy(head.quaternion);jawRest.copy(jaw.quaternion);
  // Layer pitch, lateral sweep and gape over the clip. Smooth the overlay
  // independently so a hit interrupting a run never snaps the jaw shut.
  const weight=1-T.MathUtils.smoothstep(d,6,19);
  const cycle=Math.sin(rig.progress()*Math.PI*2);
  goal.set(0,0,.08);
  if(clip==='idle') goal.set(.055,.04*Math.sin(t*1.9),.112+.018*Math.sin(t*2.6));
  if(clip==='run') goal.set(weight*.27,.16*cycle,.08+weight*.46);
  if(clip==='bite') goal.set(weight*.31,0,.18);
  if(clip==='roar') goal.set(.06,.21*cycle,0);
  if(rex.mode==='feed'||rex.mode==='feast')goal.set(.67+eating*.26+.11*Math.sin(t*3),0,.23+.18*Math.cos(t*6));
  if(trapped)goal.set(.21,.35*Math.sin(t*6),.32+.23*Math.sin(t*8));
  if(rex.mode==='investigate'||rex.mode==='lured')goal.set(.38+.064*Math.cos(t*5),.16*cycle,.11);
  if(quiet(rex))goal.set(.32,.16*Math.sin(2*t),.035);
  if(rex.mode==='inspect')goal.set(.66+.054*Math.sin(11*t),.14*Math.sin(t*3),.09);
  if(rex.mode==='spring')goal.set(.43,.04*cycle,.14+.46*(1-rex.timer/1.45));
  if(rex.rush)goal.set(.31,.045*cycle,.58);
  if(rex.limp>0&&clip==='run')goal.z+=.16*Math.max(0,cycle);
  if(rex.wind>0)goal.x+=.12+.045*Math.sin(t*6);
  if(rex.blind>0)goal.y+=.24*Math.sin(t*6);
  if(clip==='death') goal.set(0,0,0);
  pose.lerp(goal,t<.1?1:1-Math.exp(-dt*16));
  const flinch=rex.hp?Math.sin(Math.PI*rex.pain/.24):0;
  head.rotateX(pose.x-.063*flinch);head.rotateZ(pose.y+.046*flinch);
  jaw.rotateX(pose.z);
  rig.gait.pose(rex,hunt.state.p,clip,t,dt,d);
}

function render(dt) {
  const s=hunt.state,{p,time,fall,mag,reload,recoil,hit}=s;
  const rex=s.rex||emptyFocus;
  const t=time+fall,d=distance(p,rex);
  const y=ground(rex.x,rex.z);
  const vista=land&&p.x< -41&&p.z>31&&!rex.active;
  const extent=vista?23:9;
  const shadow=sun.shadow.camera;
  if(shadow.right!==extent){
    Object.assign(shadow,{left:-extent,right:extent,top:extent,bottom:-extent,far:vista?72:42});
    shadow.updateProjectionMatrix();
  }
  if(vista)sun.target.position.set(-85,1,60);
  else if(!rex.hp)sun.target.position.set(p.x,ground(p.x,p.z),p.z);
  else sun.target.position.set(rex.x,y,rex.z);
  sun.position.set(sunSlope.x,1,sunSlope.y).multiplyScalar(vista?27:14).add(sun.target.position);
  contact.begin();
  rig=rigs[rex.id];
  for(const r of s.herd)animate(rigs[r.id],r,distance(p,r),t,dt);
  audio?.update(s,land);
  const bob=s.moving?Math.sin(s.pace)*.042:Math.sin(t*2)*.007;
  const shake=rex.shake*Math.max(0,1-d/22);
  const work=s.field?.preview||s.field?.building;
  const inspect=s.field?.inspect;
  crouch=T.MathUtils.lerp(crouch,s.crouched?1:0,dt?1-Math.exp(-dt*10):1);
  const lift=ground(p.x,p.z)+1.67-.67*crouch+bob*(1-.58*crouch)+shake*.048;
  const facing=wrap(bearing(p,rex)-p.yaw);
  const follow=rex.hp&&s.visible?1-T.MathUtils.smoothstep(Math.abs(facing),.22,.87):0;
  const view=giants?.(s,audio,contact)||0;
  contact.end();
  const admire=follow||keys.has('Space')?0:view;
  const tracking=follow||keys.has('Space')?0:reactions.tracksAhead(p,t);
  const aimHeight=rex.mode==='spring'||rex.mode==='wait'?2.44:rex.mode==='snared'?(rex.trap===1?1.59:2.38):rex.mode==='feed'||rex.mode==='feast'?1.84:3.4;
  const focus=s.wildAim;
  const range=focus?distance(p,focus):Infinity;
  const wildlife=focus&&!focus.dead&&(!follow||range<d-1.5);
  const wildlifePitch=wildlife?Math.atan2(ground(focus.x,focus.z)+focus.height+focus.hop-lift,Math.max(1.75,range)):0;
  const pitch=work?.type===3 ? .13 : work?-Math.atan2(lift-ground(work.x,work.z)-.18,work.type?4.4:1.8):
    inspect?-.55+.12*crouch:wildlife?wildlifePitch:follow*Math.atan2(y+aimHeight*(rex.crown?.height??1)-lift,Math.max(2.8,d-1.5))-.146*tracking+admire;
  const tilt=1-Math.exp(-dt*9);
  const aim=s.aim,zoom=T.MathUtils.smoothstep(aim.zoom,0,1);
  const fov=65-32*zoom;
  if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
  const drift=zoom*(1-.82*aim.charge)*(s.crouched?.65:1)*(1+(100-s.hunter.stamina)*.009);
  const breath=drift*(.004*Math.sin(t*2.72)+.001*Math.sin(t*7.6));
  const sway=drift*.0036*Math.sin(t*2.1);
  camera.position.set(p.x,lift,p.z);
  viewPitch=aim.active?aim.pitch:T.MathUtils.lerp(viewPitch,pitch,dt?tilt:1);
  camera.rotation.set(viewPitch+breath+recoil*.28,
    -p.yaw-sway,shake*.01+.086*recoil*Math.sin(s.shots*12.17),'YXZ');
  aim.view={pitch:camera.rotation.x,yaw:-camera.rotation.y,y:lift};
  reactions.update(s,t);
  wind(t,rex,camera);

  grazers?.(s);animals?.(s,audio);devices?.(s);herbs(s);effects.update(s,t,dt);
  // Keep the animal’s footfalls in frame as it closes the gap.
  const approach=rex.mode==='snared'?1.94*follow:rex.hp&&rex.active?follow*(1-T.MathUtils.smoothstep(d,12,28)):0;
  lower=T.MathUtils.lerp(lower,work||inspect?2.85:wildlife?1.25:approach+1.37*tracking+Math.min(2.4,admire*16),dt&&time>.12?tilt:1);
  weapon.root.visible=s.hunter.weapon==='bow';
  if(weapon.root.visible)weapon.update(s,bob,lower);
  kit.update(s,bob,lower);
  renderer.info.reset();
  renderer.autoClear=true;
  if(phase==='loading')effects.prime(camera,()=>reactions.prime(camera,()=>drawWorld(scene)));
  drawWorld(scene);
  renderer.autoClear=false;renderer.clearDepth();renderer.render(hands,close);
  effects.restore();
  // AnimationMixer can skip unchanged tracks. Never accumulate the aim overlay.
  for(const actor of rigs)if(actor.model.visible){
    actor.poseFrame++;actor.gait.restore();
    actor.bones.get('Head').quaternion.copy(actor.headRest);
    actor.bones.get('Jaw').quaternion.copy(actor.jawRest);
  }
  $('mag').textContent=String(mag).padStart(2,'0');$('reserve').textContent=s.reserve;
  $('range').textContent=s.visible?Math.round(d)+' M':'COVER';
  $('track').firstElementChild.style.transform='scaleX('+rex.hp/health+')';
  $('hud').classList.toggle('sighting',aim.active);
  $('tension').style.setProperty('--draw',100*aim.charge+'%');
  $('tension').classList.toggle('ready',aim.charge===1);
  $('strike').textContent=time<aim.until?aim.report:'';
  $('aim').classList.toggle('hit',hit>0);
  $('aim').classList.toggle('heavy',s.heavy>0);
  $('hud').classList.toggle('danger',rex.mode==='bite');
  $('target').hidden=!classic&&(!rex.hp||!rex.active&&(!rex.visible||Math.abs(facing)>.81));
  guide.display(s);
  $('tally').hidden=classic||campaign;
  $('tally').textContent=s.kills+' / '+s.herd.length+' HUNTED';
  const down=s.herd.find(r=>!r.hp&&r.fall<2.3);
  const nearby=hunt.plants[s.near];
  const recipe=nearby&&arrows[nearby.type];
  if(recipe)$('make').style.borderColor=recipe.color;
  $('make').textContent=recipe?'E   ·   '+recipe.plant+'   /   +'+recipe.yield+' '+recipe.name:'';
  if(recipe&&nearby.type===0)$('make').textContent+=s.hunter.weapon==='axe'?' + 4 wood':' + 2 wood';
  if(s.field){
    fieldHud(s);
  }
  $('notice').textContent=rex.mode==='bite'?'DODGE':s.swap?'CHANGING DRUM':reload?'RELOADING':
    time<s.until?s.message:!mag&&s.hunter.weapon==='bow'?'EMPTY  ·  SWITCH DRUM OR FORAGE':
    down&&!classic&&!campaign?level.territories[down.id].name.toUpperCase()+'  ·  REX DOWN':
    !classic&&!campaign&&time<5&&p.z>90?'QUIET VALLEY  ·  FIND THE RIVER':'';
  $('status').textContent=[rex.venom?'SLOWED':'',rex.burn?'BURNING':''].filter(Boolean).join('  ·  ');
  const selected=s.hunter.weapon==='bow'?'slot'+(s.swap?s.next:s.type):s.hunter.weapon;
  for(const button of slots){
    const active=button.id===selected;
    if(button.classList.contains('chosen')!==active){
      button.classList.toggle('chosen',active);
      button.setAttribute('aria-pressed',String(active));
    }
  }
  for(let i=0;i<3;i++){
    const slot=$('slot'+i);
    slot.lastElementChild.textContent=s.drums[i]+s.stock[i];
  }
  $('rounds').style.color=arrows[s.type].color;
  $('kind').textContent=arrows[s.type].name;
  hunterHud(s);
  if(s.danger&&rex.mode!=='bite'&&!s.hunter.braced)$('notice').textContent=s.danger.toUpperCase();
  const warning=s.herd.find(r=>r.hp&&(r.mode==='spring'||r.rush));
  if(warning&&rex.mode!=='bite'&&!s.hunter.braced){
    const side=direction(bearing(p,warning)-p.yaw).toUpperCase();
    $('notice').textContent=warning.rush?'RUSH '+side+' · SIDESTEP OR BRACE':'BRANCH SNAP · '+side;
  }
}
function frame(now) {
  if(phase!=='play')return;
  const delta=(now-previous)/1000;previous=now;
  // Keep movement, magazine timing and collision independent of GPU speed.
  const hold=Math.min(freeze,Math.max(0,delta));
  freeze-=hold;
  if(hold&&delta<=hold){pending=requestAnimationFrame(frame);return;}
  const dt=Math.min(.12,Math.max(0,delta-hold)),steps=Math.ceil(dt*90);
  for(let i=0;i<steps;i++) hunt.tick(dt/steps,keys);
  render(dt);
  if(hunt.state.result){panel(false);return;}
  total+=delta;
  if(++frames===60){
    const next=total>1.45?Math.max(540000,pixels*.78):total<1.08?Math.min(1450000,pixels*1.12):pixels;
    if(pixels!==next){pixels=next;resize();}
    frames=total=0;
  }
  pending=requestAnimationFrame(frame);
}
init().catch(error=>{console.error(error);$('start').textContent='Load failed';});
