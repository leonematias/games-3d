import {optics} from './optics.js';
import * as T from 'three';
import {docks,fleet,berth} from './world.js';
import {city,hangar} from './hangars.js';
import {sunDirection} from './district.mjs';
import {cityTextures} from './skyline.js';
import {cityMenu,carSpec,model} from './city-menu.js';
import {BAR,SHOP,credit,specs,wallet,ownedCar} from './dispatch.js';
import {route,drive} from './routes.js';
import {paloma} from './paloma.js';
import {cast,taxi,reflectCity} from './cast.js';
import {launch,arrival,fly,wrap,floor,ceiling} from './flight.js';
import {changeLane,nextLane,laneLabel,laneLights,levels} from './lanes.js';
import {lessons,mission,raceLights,checkRun,rivalPosition,rivalTime,recordTime,bestTime} from './missions.js';
import {journey,driveRoad,signal,steer,entrance,exit,endLevel,road as rampPoint,direction,northing} from './interchange.js';
import {jobs,jobStage,jobPrompt,jobInstruments,checkJob,printPhoto,jobLights} from './passenger-jobs.js';
import {rampLights} from './ramp-lights.js';
import {airspace} from './airspace.js';
import {trafficAudio,loadHorn} from './traffic-audio.js';
import {createMusic} from '../music/music-player.js';

const $=id=>document.getElementById(id),pi=Math.PI,clamp=T.MathUtils.clamp;
const canvas=$('view'),renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
const outside=new T.Scene(),interiors=[];
outside.name='San Paloma';
let scene=outside,metro,trip,road;
let exploring=false;
const camera=new T.PerspectiveCamera(61,1,.08,2000);
function resize(){
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  const touch=matchMedia('(pointer:coarse)').matches;
  const cap=Math.sqrt((touch?1100000:2600000)/(innerWidth*innerHeight));
  renderer.setPixelRatio(Math.min(1.5,devicePixelRatio,cap));renderer.setSize(innerWidth,innerHeight,false);
}
resize();addEventListener('resize',resize);
scene.background=new T.Color('#ffe0b6');
scene.fog=new T.FogExp2('#f5d5b8',.00185);
const sun=new T.DirectionalLight('#ffcf97',2.35);
const lightOffset=new T.Vector3(...sunDirection).setLength(46);
scene.add(sun,sun.target);
const fill=new T.HemisphereLight('#abbfff','#c28fb5',1.44);
scene.add(fill);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const shadowSize=matchMedia('(pointer:coarse)').matches?768:1024;
sun.castShadow=true;sun.shadow.mapSize.set(shadowSize,shadowSize);
Object.assign(sun.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:1,far:90});
sun.shadow.normalBias=.035;
const [textures,{people,cabs,createTraffic,parkShadows,shadows}]=await Promise.all([cityTextures(),cast(scene)]).catch(error=>{
  $('loading').querySelector('p').textContent='Could not load the fleet. Reload to retry.';throw error;
});
reflectCity(cabs,textures.windows);
const render=optics(renderer);
// Each level is a separate scene. Build it on first use and keep it ready
// for return trips. Only the active scene participates in rendering.
let traffic,buildings,solids,updateAirspace,updateLanes,updateRing,updateRamps,updateJob;
function prepareCity(){
  if(traffic)return;
  traffic=createTraffic();buildings=city(outside,textures);
  updateAirspace=airspace(outside,textures.clouds);
  updateLanes=laneLights(outside);updateRing=raceLights(outside);
  updateRamps=rampLights(outside);updateJob=jobLights(outside);
}
function loadLevel(port){
  const flying=port==null;
  if(flying){
    if(exploring){
      metro??=paloma(textures);scene=metro.scene;solids=metro.solids.slice();
    }else{prepareCity();scene=outside;solids=buildings.slice();}
  }else scene=interiors[port]??=hangar(port,textures,outside.environment);
  for(const actor of people)scene.add(actor.root);
  scene.add(shadows);
  shadows.visible=!flying;
  cabs.forEach(({car,pad},i)=>{
    car.removeFromParent();pad.removeFromParent();
    if(port&&i!==s.index)return;
    scene.add(car,pad);
    if(flying&&i!==s.index&&!(run?.id==='race'&&i===1)){
      // The unused taxis remain in their market berths on both levels.
      const {x,y,z}=berth(0,i);
      solids.push({x,z,w:2.7,d:5.1,low:y-2,top:y+2.3});
    }
  });
  drag=null;renderer.shadowMap.needsUpdate=true;
}

const [driver,nico,bea]=people;
let run=null,free=false;
const updateTargets=jobInstruments($('targets'));

const rival=cabs[1];
const seconds=t=>t.toFixed(2)+' s';
const keys=new Set(),panel=$('panel');
const s={port:0,index:2,stage:'choose',ship:null,earnings:0,tool:false,time:0,runTime:0,contacts:0};
const walker=driver.root.position;
let inspecting=false,portraitAngle=.22;
function portrait(active){
  inspecting=active;portraitAngle=.22;
  $('luz').setAttribute('aria-pressed',active);
}
$('luz').onclick=()=>portrait(!inspecting);
let orbit=0,look=.1,noticeUntil=0,drag,muted=false,sound,dialogType='';
const cameraGoal=new T.Vector3(),focus=new T.Vector3();
const warm=new T.Color('#b486af'),cool=new T.Color('#395481');
const targetPort=()=>exploring?(trip?.to??s.port):1-s.port;
const original=cabs[2],purchases=new Map();
function swapCab(spec){
  if(spec&&!purchases.has(spec.id)){
    const cab=taxi(outside,spec,2);reflectCity([cab],textures.windows);purchases.set(spec.id,cab);
  }
  const replacement=spec?purchases.get(spec.id):original;
  if(replacement===cabs[2])return;
  const prior=cabs[2];prior.car.removeFromParent();prior.pad.removeFromParent();prior.distant.visible=false;
  cabs[2]=replacement;
  replacement.car.position.copy(berth(0,2));replacement.car.rotation.set(0,0,0);
  replacement.pad.position.set(0,360.065,-6);replacement.pad.rotation.z=0;replacement.pad.visible=true;
}
function parkCab(port){
  const {car,pad}=cabs[s.index],reverse=docks[port].sign<0;
  car.position.copy(berth(port,s.index));car.rotation.set(0,reverse?pi:0,0);
  pad.visible=true;pad.rotation.z=reverse?pi:0;pad.position.set(car.position.x,car.position.y-.45,car.position.z);
}
const dispatch=cityMenu(s,show,order=>{
  if(!exploring){
    exploring=true;free=false;swapCab(ownedCar());loadLevel(0);parkShadows();
  }
  trip=order;s.stage='city';passengerPositions();note('Fare booked · '+docks[trip.to].name+' · $'+trip.pay);
},()=>{
  // The replaced fleet taxi goes back to its own stall at Flower Market.
  parkCab(0);swapCab(ownedCar());s.index=2;parkCab(s.port);loadLevel(s.port);parkShadows();
});
function openCity(){
  if(!s.ship&&!panel.open&&!run&&(s.stage==='choose'||exploring)){
    audio();portrait(false);dispatch.menu();
  }
}
$('city').onclick=openCity;
function venuePoint(){
  const p=docks[s.port];return new T.Vector3(p.x,p.y,p.z+8*p.sign);
}
function inCity(){
  const p=docks[s.port];
  if(!trip&&walker.distanceTo(venuePoint())<(s.port===BAR?4.6:3.5))
    return [s.port===SHOP?'Cars & upgrades':s.port===BAR?'Talk to Val · bar fares':'Talk to '+p.host,dispatch.service];
  const candidates=s.port?[s.index]:fleet.map((_,i)=>i).sort((a,b)=>walker.distanceToSquared(berth(0,a))-walker.distanceToSquared(berth(0,b)));
  const index=candidates.find(i=>walker.distanceTo(berth(s.port,i))<4.6);
  if(index===undefined)return;
  return trip?['Board '+model(carSpec(index))+' · '+docks[trip.to].name,()=>takeoff(index)]:['Choose a fare',dispatch.menu];
}
const metric=v=>Math.round(v)+' m';
function note(msg){$('notice').textContent=msg;noticeUntil=s.time+2;}
function audio(){
  if(!sound){
    const ctx=new AudioContext(),gain=ctx.createGain(),engine=ctx.createOscillator(),vol=ctx.createGain();
    gain.connect(ctx.destination);vol.connect(gain);engine.connect(vol);vol.gain.value=0;engine.type='triangle';engine.start();
    const music=createMusic({context:ctx,volume:.34,destination:gain});
    music.play('skyshift/ion-drift').catch(error=>console.warn('music:',error.message));
    const lanes=trafficAudio(ctx,gain);
    loadHorn(ctx).then(lanes.setHorn).catch(()=>{}); // Passing engines still work offline.
    sound={ctx,gain,engine,vol,lanes,music,level:0};
  }
  if(sound.ctx.state==='suspended')sound.ctx.resume();
}
// The two stems share one clock. Separate attack and release thresholds
// keep the beat steady when traffic makes the cab hunt around a lane speed.
function scoreFlight(ship){
  const {music,level}=sound;
  const speed=ship&&!ship.landing?Math.hypot(ship.speed,ship.vy):0;
  const fast=speed>=(level===1?30:38);
  const next=fast ? 1 : speed>=(level>0?7:14) ? .52 : 0;
  if(next===level)return;
  const fade=next>level ? .75 : 1.25;
  if(music.setLayer('flight',next,fade)){
    music.setVolume(.34+.12*next,fade);
    sound.level=next;
  }
}
function cue(hz){
  if(!sound)return;
  const {ctx,gain}=sound,o=ctx.createOscillator(),v=ctx.createGain();
  o.frequency.value=hz;v.gain.value=.08;v.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.26);
  o.connect(v).connect(gain);o.start();o.stop(ctx.currentTime+.27);
}
function show(kind,name,heading,text,items){
  keys.clear();drag=null;dialogType=kind;
  panel.dataset.kind=kind;
  $('speaker').textContent=name;$('line').textContent=heading;$('story').textContent=text;
  $('prints').replaceChildren();
  $('choices').replaceChildren();
  for(const [label,fn] of items){
    const b=document.createElement('button');b.textContent=label;
    b.onclick=()=>{panel.close();dialogType='';fn();cue(540);};
    $('choices').append(b);
  }
  if(kind==='pause'){
    const a=document.createElement('a');a.href='/games-3d/#games';a.textContent='Back to arcade';$('choices').append(a);
  }
  panel.showModal();panel.scrollTop=0;
}
function board(){
  audio();
  const options=Object.entries(lessons).map(([id,m])=>[m.title+'   ·   $'+m.pay+(m.tip?'–'+(m.pay+m.tip):''),()=>startRun(id)]);
  show('missions','FLOWER MARKET   /   DISPATCH','Choose a mission',
    'Quick launch in cab 018, or pick your own cab for the round trip.',
    [...options,['Market shift   ·   $60–90',restart],['Free flight   ·   unrestricted practice',()=>{restart();free=true;}],['Cancel',()=>{}]]);
  Object.entries(lessons).forEach(([id,m],i)=>{
    const desc=document.createElement('span'),best=bestTime(id);
    desc.textContent=m.brief+(isFinite(best)?' Best '+seconds(best):'');
    $('choices').children[i].append(desc);
  });
}
$('missions').onclick=board;
function startRun(id){
  restart();run=mission(id);takeoff(2);s.stage=id;
  readyCab();
  if(id==='race'){
    rival.pad.visible=false;
    rivalPosition(0,rival.car.position);
  }
  placeCamera(0,true);
}
function readyCab(){
  s.ship.lift=1;s.ship.pos.y+=2;
  cabs[s.index].car.position.copy(s.ship.pos);
}
function rescueClimb(){
  // Keep the outbound flight and its bonus across a retry from Northline.
  run.clock=-3;run.passed=run.hold=0;
  s.contacts=run.outboundContacts;s.stage='rescue';
  takeoff(2);readyCab();placeCamera(0,true);
  note('Bea aboard · signal up for the local');
}
function retry(){
  if(run.id==='rescue'&&s.port===1&&s.ship)rescueClimb();
  else startRun(run.id);
}
function result(outcome){
  const win=outcome===true,elapsed=(run.outbound||0)+run.clock;
  const record=win&&recordTime(run.id,elapsed);
  if(win){s.earnings=run.pay+run.bonus;credit(s.earnings);}
  let message;
  if(win){
    message=(record?'Personal best! ':'')+'Flight time '+seconds(elapsed)+'. ';
    message+=run.id==='race'?'You beat Pacific by '+seconds(rivalTime-run.clock)+'.':'Traffic contacts: '+s.contacts+'.';
    if(run.id==='photo')message+=' Nico got '+run.passed+'/3 shots.'+(run.bonus?' Full set · +$25.':'');
    if(run.id==='rescue')message+=' Both lifts are online.'+(run.bonus?' Rapid pickup · +$20.':'');
  }else if(run.id==='photo'){
    message='Nico needs two photos. Hold thrust and the indicated direction together until the gold frame turns green and passes the cab.';
  }else if(run.id==='rescue'){
    message='Brake inside each gold strip and hold still for one second. Retry from Northline with Bea aboard.'+(run.bonus?' Your $20 bonus is safe.':'');
  }else if(outcome==='Pacific wins'){
    message='Pacific crossed in '+seconds(rivalTime)+'. Hold forward and Boost (Shift) on the straights.';
  }else if(outcome==='Time’s up'){
    message='Signal down (Z), steer right (D) and keep the throttle open. Tap A before the merge, then dock with F.';
  }else message='Aim for the centre of the gold ring. Tap the highlighted lane arrow after each pass.';
  cue(win?880:120);
  show('result',run.title,win?(run.id==='race'?'Race won':'Mission complete')+'  ·  $'+s.earnings:outcome,
    message,[[!win&&run.id==='rescue'?'Retry climb':'Retry',retry],['Missions',()=>{restart();board();}],['Flight deck',restart]]);
  if(run.id==='photo')$('prints').append(...run.photos);
}
function pause(){
  if(panel.open){if(['pause','missions','city','garage','deal','host'].includes(dialogType)){panel.close();dialogType='';}return;}
  if(exploring){
    show('pause','SAN PALOMA   /   CITY','City paused','Cash, cars and parts stay in this browser.',
      [['Resume',()=>{}],...(s.ship?[['Return to departure',()=>land(s.port,true)]]:[['City map',dispatch.menu]]),
      ['Back to Flower Market',restart],['Missions',()=>{restart();board();}]]);
    return;
  }
  if(run){
    const advice=s.ship?.landing?.parked?'Press Enter to go inside.':!s.ship?(run.id==='interchange'?'Return to cab 018.':'Walk to Bea, then back to cab 018.'):
      run.id==='photo'?'Hold thrust and match the direction shown until the picture is taken.':
      run.id==='rescue'&&s.port?'Hold Space or Brake inside each gold strip. Retry restarts the climb.':
      s.ship.junction?'W for thrust, Space to brake. R restarts the mission.':
      'Hold W to fly. Z steps down and X steps up. Hold Q or E for manual height.';
    show('pause',run.title,s.ship?'Flight paused':'Job paused',run.brief+' '+advice,
      [['Resume',()=>{}],['Retry',retry],['Missions',()=>{restart();board();}]]);
    return;
  }
  show('pause','SAN PALOMA  /  '+docks[s.port].name,'Shift paused',
    free?'Practice freely with WASD, Q and E. Use Missions to return to the market shift.':
    'Press F to board. Signal with Z down or X up, then tap D once for local or twice for express. Merge left with A. Hold G for help.',
    [['Resume',()=>{}],['Return to last dock',()=>land(s.port,true)],['Restart shift',restart],['Missions',()=>{restart();board();}]]);
}
panel.oncancel=e=>{e.preventDefault();pause();};
$('pause').onclick=pause;
$('mute').onclick=()=>{
  audio();muted=!muted;sound.gain.gain.value=muted?0:1;
  $('mute').textContent=muted?'×':'♫';$('mute').setAttribute('aria-label',muted?'Enable audio':'Mute audio');
};
function passengerPositions(){
  if(exploring){
    const man=[0,3,7,10,SHOP].includes(s.port),host=man?nico:bea;
    nico.root.visible=bea.root.visible=false;
    host.root.visible=!s.ship&&!trip;host.root.position.copy(venuePoint());
    host.body.rotation.y=docks[s.port].sign>0?pi:0;
    if([BAR,SHOP].includes(s.port)&&!s.ship){
      const visitor=man?bea:nico,p=docks[s.port];
      visitor.root.visible=true;
      visitor.root.position.set(p.x+5*p.sign,p.y,p.z+p.sign*(man?.38:5.68));
    }
    return;
  }
  nico.root.visible=s.stage==='choose'||s.stage==='deliver';
  nico.root.position.set(s.stage==='choose'?4.7:0,360,8);
  nico.body.rotation.y=pi;
  bea.root.visible=s.stage==='meet'||s.stage==='tools'||s.stage==='board';
  bea.root.position.set(0,64,-908);bea.body.rotation.y=0;
}
function stand(port,start=false){
  portrait(false);
  loadLevel(port);parkShadows();
  const p=docks[port];
  walker.set(start?0:berth(port,s.index).x+1.88,p.y,start?8.35:p.z-2*p.sign);
  orbit=start||p.sign<0?0:pi;look=.05;
  driver.body.rotation.y=pi-orbit;driver.root.visible=true;
  sun.target.position.set(p.x,p.y,p.z);sun.position.copy(sun.target.position).add(lightOffset);
  passengerPositions();keys.clear();placeCamera(0,true);
}
function restart(){
  exploring=false;trip=road=null;swapCab(null);
  run=null;free=false;noticeUntil=0;$('notice').textContent='';
  $('assist').dataset.key='KeyG';$('assist').textContent='Guide';
  Object.assign(s,{port:0,index:2,stage:'choose',ship:null,earnings:0,tool:false,runTime:0,contacts:0});
  cabs.forEach(({car,pad},i)=>{car.position.copy(berth(0,i));car.rotation.set(0,0,0);pad.visible=true;pad.rotation.z=0;pad.position.set(car.position.x,360.065,-6);});
  stand(0,true);
}
function takeoff(index){
  if(s.stage==='choose'){s.stage='out';s.runTime=0;s.contacts=0;}
  if(s.stage==='board')s.stage='back';
  portrait(false);
  s.index=index;s.ship=launch(index,s.port);driver.root.visible=false;
  cabs[index].pad.visible=false;passengerPositions();keys.clear();orbit=0;look=.1;
  loadLevel(null);
  if(exploring){
    road=route(s.port,trip.to,index);
    $('assist').dataset.key='KeyG';$('assist').textContent='Guide';
    for(const [key,text] of [['KeyE','Trim ↑'],['KeyQ','Trim ↓']])
      document.querySelector('#air [data-key="'+key+'"]').textContent=text;
    note('Signal '+(road.dir>0?'up · X':'down · Z')+' or hold Guide');
    placeCamera(0,true);return;
  }
  if(!free&&!run?.route){
    journey(s.ship,s.port,run?.id==='interchange',run?.id==='express');
    if(jobs[run?.id]){
      const j=s.ship.junction;
      j.working=run.id==='photo'||s.port===1;
      j.lock=j.working?'local':'express';
    }
  }
  document.querySelector('#air [data-key="KeyE"]').textContent=s.ship.junction?'Trim ↑':'Rise';
  document.querySelector('#air [data-key="KeyQ"]').textContent=s.ship.junction?'Trim ↓':'Dive';
  if(run){$('assist').dataset.key='ShiftLeft';$('assist').textContent='Boost';return;}
  cue(290);note(free?'Free flight · unrestricted altitude':s.port?'Bea aboard · climb to the market':'Nico aboard · descend to Northline');
  placeCamera(0,true);
}
function approachBay(port){
  const sh=s.ship;
  sh.landing={port,from:sh.pos.clone(),angle:sh.yaw,elapsed:0,parked:false};
  drag=null;orbit=0;look=.1;
  keys.clear();cue(415);
}
function settle(sh,dt){
  const a=sh.landing;
  a.elapsed+=dt;
  const t=Math.min(1,a.elapsed/1.25),smooth=t*t*(3-2*t);
  // Cross the mouth aligned with the runway before dropping onto the pad.
  const pad=berth(a.port,s.index);
  const align=T.MathUtils.smoothstep(t,0,.55);
  // If approaching across occupied berths, centre the cab outside first.
  const cross=Math.abs(a.from.x-pad.x)>2.6;
  sh.pos.lerpVectors(a.from,pad,cross?T.MathUtils.smoothstep(t,.34,1):smooth);
  sh.pos.x=T.MathUtils.lerp(a.from.x,pad.x,align);
  sh.pos.y=T.MathUtils.lerp(a.from.y,pad.y+2.15,align)-2.15*T.MathUtils.smoothstep(t,.55,1);
  sh.yaw=a.angle+wrap((docks[a.port].sign<0?0:pi)-a.angle)*align;
  sh.thrust*=.92;sh.bank*=.94;sh.pitch*=.94;sh.speed*=.97;sh.vy*=.97;
  if(t>=1){
    a.parked=true;sh.speed=sh.vy=sh.bank=sh.pitch=sh.thrust=0;
    keys.clear();noticeUntil=0;cue(590);
  }
}
function enterHangar(){
  const a=s.ship?.landing;
  if(!a?.parked)return;
  if(exploring){
    const pay=trip.pay;s.earnings+=pay;trip=null;land(a.port);
    note(credit(pay)?'Fare complete  ·  +$'+pay:'+$'+pay+' · session only');return;
  }
  if(run?.id==='rescue'&&a.port===1){
    run.outbound=run.clock;run.outboundContacts=s.contacts;
    run.bonus=run.clock<=25?run.tip:0;
    s.stage='meet';land(1);
    note(run.bonus?'Rapid pickup · $20 bonus secured':'Northline · find Bea');
  }else if(run?.id==='interchange'&&a.port===1){
    run.passed=1;run.outbound=run.clock;s.stage='board';land(1);
  }else if(run){land(a.port);s.stage='done';result(true);}
  else land(a.port);
}
function reboard(i){
  if(run?.id==='rescue')return rescueClimb();
  if(run?.id==='interchange'){
    s.stage='interchange';takeoff(2);run.clock=-3;
    note('Northline · signal up for the return');
    placeCamera(0,true);return;
  }
  takeoff(i);
}
function land(port,recover=false){
  if(!recover&&!run&&port!==s.port&&s.ship?.junction?.clean)s.earnings+=5;
  s.port=port;s.ship=null;
  parkCab(port);
  if(exploring){road=null;stand(port);cue(660);return;}
  if(!recover&&port===1&&s.stage==='out'){
    s.earnings+=30;s.stage='meet';note('Nico delivered · +$30');
  }else if(!recover&&port===0&&s.stage==='back'){
    s.earnings+=30;s.stage='deliver';note('Bea delivered · +$30');
  }
  stand(port);cue(660);
}
function talk(){
  if(run?.id==='rescue'){
    show('bea','BEA   /   LIFT RESCUE','Two lift relays are out',
      'People are stuck on levels 5 and 7. Take me up the local ramps. Brake inside each gold strip and hover for a second while I reset the relay.',
      [['Take Bea to Flower Market',()=>{s.stage='board';}],['Review the route later',()=>{}]]);
    return;
  }
  show('bea','BEA   /   LIFT MECHANIC','One seat going up?',
    'The market lift is stuck. Take me up to Nico. I can borrow his tools, or you can grab my kit from the orange locker for an extra $20.',
    [['Collect the kit  ·  +$20',()=>{s.stage='tools';}],['Take Bea straight up',()=>{s.stage='board';}]]);
}
function finish(){
  const tip=s.tool?20:0;
  s.earnings+=tip;credit(s.earnings);
  try{localStorage.setItem('skyshift.best',Math.max(s.earnings,Number(localStorage.getItem('skyshift.best'))||0));}catch{}
  show('done','NICO   /   FLOWER MARKET','Shift complete  ·  $'+s.earnings,
    (tip?'You brought the kit! The lift is running. Here’s your extra $20.':'I lent Bea my tools. The lift is running again.')+
    ' Two passengers in '+Math.round(s.runTime)+' seconds of flight. Traffic contacts: '+s.contacts+'.',
    [['Walk to another cab',restart],['Missions',()=>{restart();board();}]]);
}
const closeTo=(x,z,r)=>Math.hypot(walker.x-x,walker.z-z)<r;
function interaction(){
  if(s.ship?.landing?.parked)return ['Enter '+docks[s.ship.landing.port].name,enterHangar];
  if(s.ship?.landing||run?.route||s.stage==='done')return;
  if(exploring){
    if(!s.ship)return inCity();
    if(road.length-road.d<9&&s.ship.speed<18)return ['Dock at '+docks[trip.to].name,()=>approachBay(trip.to)];
    return;
  }
  if(s.ship?.junction&&!s.ship.junction.merged)return;
  if(s.ship){
    const dest=targetPort(),a=arrival(s.ship,dest);
    if(a.ready)return ['Dock at '+docks[dest].name,()=>approachBay(dest)];
    if(!run&&s.ship.clear&&arrival(s.ship,s.port).ready)return ['Return to '+docks[s.port].name,()=>approachBay(s.port)];
  }else if(s.stage==='meet'&&closeTo(0,-908,3))return ['Talk to Bea',talk];
  else if(s.stage==='tools'&&closeTo(10,-904,2.8))return ['Take the tool kit',()=>{
    s.tool=true;s.stage='board';note('Tool kit collected');cue(740);
  }];
  else if(s.stage==='deliver'&&closeTo(0,8,3))return ['Talk to Nico',finish];
  else if(['choose','out','back','board'].includes(s.stage)){
    const candidates=(s.port?[s.index]:fleet.map((_,i)=>i)).map(i=>[i,walker.distanceTo(berth(s.port,i))]).sort((a,b)=>a[1]-b[1]);
    const [i,distance]=candidates[0],car=fleet[i];
    if(distance<4.6)return [car.id+' · '+car.name+' / '+car.kind,()=>reboard(i)];
  }
}
function use(){if(!panel.open){audio();interaction()?.[1]();}}
$('use').onclick=use;
function stepLane(dir){
  if(panel.open||!s.ship||s.ship.landing)return;
  if(road){
    if(dir===road.dir){road.signal=true;note('Ramp reserved');cue(520);}
    return;
  }
  if(s.ship.junction)signal(s.ship.junction,dir,note);
  else changeLane(s.ship,dir);
  cue(dir>0?560:360);
}
// Secondary touches don't reliably synthesize a click while holding thrust.
for(const [button,dir] of [[$('up'),1],[$('down'),-1]]){
  button.onpointerdown=()=>stepLane(dir);
  button.onclick=e=>{if(e.detail===0)stepLane(dir);};
}
function press(k){
  if((k==='KeyD'||k==='KeyA')&&s.ship?.junction&&!s.ship.landing)steer(s.ship.junction,k==='KeyD',note);
  keys.add(k);
}
const aliases={ArrowUp:'KeyW',ArrowDown:'KeyS',ArrowLeft:'KeyA',ArrowRight:'KeyD',ShiftRight:'ShiftLeft'};
addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||panel.open)return;
  const k=aliases[e.code]||e.code;
  if((k==='Enter'||k==='NumpadEnter')&&s.ship?.landing?.parked){
    e.preventDefault();if(!e.repeat)use();return;
  }
  if(!['Tab','Enter'].includes(k))e.preventDefault();
  if(e.repeat)return;
  audio();
  if(k==='KeyB')openCity();
  else if(k==='KeyC'&&!s.ship)portrait(!inspecting);
  else if(k==='Escape'&&inspecting)portrait(false);
  else if(k==='Escape')pause();
  else if(k==='KeyM'&&s.stage==='choose')board();
  else if(k==='KeyR'&&run)retry();
  else if(k==='KeyG'&&run)return;
  else if(s.ship&&(k==='KeyZ'||k==='KeyX'))stepLane(k==='KeyX'?1:-1);
  else if(k==='KeyF')use();
  else if(k==='KeyR'&&s.ship){land(s.port,true);note('Back at departure dock');}
  else press(k);
});
addEventListener('keyup',e=>keys.delete(aliases[e.code]||e.code));
addEventListener('blur',()=>{keys.clear();drag=null;});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&!panel.open)pause();
});
for(const b of document.querySelectorAll('[data-key]')){
  b.onpointerdown=e=>{audio();b.setPointerCapture(e.pointerId);press(b.dataset.key);};
  b.onlostpointercapture=()=>keys.delete(b.dataset.key);
}
canvas.onpointerdown=e=>{audio();canvas.setPointerCapture(e.pointerId);drag=e.pointerId;};
canvas.onpointermove=e=>{
  if(drag!==e.pointerId)return;
  if(inspecting){portraitAngle+=e.movementX*.009;return;}
  orbit+=e.movementX*.006;look=clamp(look+e.movementY*.004,-.32,1.06);
};
canvas.onlostpointercapture=()=>drag=null;
function canStand(x,z){
  const dock=docks[s.port],local=(z-dock.z)*dock.sign;
  const dx=x-dock.x;
  if(s.port>1){
    if(Math.abs(dx)>17.1||local< -11.4||local>10.8)return false;
    if(scene.userData.obstacles.some(o=>Math.abs(dx*dock.sign-o.x)<o.w&&Math.abs(local-o.z)<o.d))return false;
    for(const npc of [nico,bea])if(npc.root.visible&&Math.hypot(x-npc.root.position.x,z-npc.root.position.z)<.78)return false;
    return Math.abs(dx)>1.59||Math.abs(local+6)>2.84;
  }
  if(Math.abs(Math.abs(x)-16.5)<.48&&Math.abs(Math.abs(local)-11)<.48)return false;
  if(Math.abs(x)>17.2||local< -11.4||local>12||Math.abs(x)>7.5&&local>7.3)return false;
  if(Math.abs(local-7.4)<.4&&Math.abs(Math.abs(x)-6.8)<.4)return false;
  if(s.port&&Math.abs(x-10)<1.35&&Math.abs(local-4)<1.1)return false;
  for(const npc of [nico,bea])if(npc.root.visible&&Math.hypot(x-npc.root.position.x,z-npc.root.position.z)<.76)return false;
  return !cabs.some(({car})=>Math.abs(car.position.y-dock.y)<2&&Math.abs(x-car.position.x)<1.59&&Math.abs(z-car.position.z)<2.84);
}
function walk(dt){
  const right=keys.has('KeyD')||keys.has('KeyX'),left=keys.has('KeyA')||keys.has('KeyZ');
  if(inspecting)portraitAngle+=(right-left)*dt*2;
  else orbit=wrap(orbit+(right-left)*dt*Math.PI*.75);
  const forward=(+keys.has('KeyW'))-(+keys.has('KeyS')),run=keys.has('ShiftLeft');
  if(forward){
    if(inspecting)portrait(false);
    const step=forward*dt*(run?6:3.3);
    const x=walker.x+Math.sin(orbit)*step,z=walker.z-Math.cos(orbit)*step;
    if(canStand(x,walker.z))walker.x=x;
    if(canStand(walker.x,z))walker.z=z;
  }
  driver.play(forward?run?'run':'walk':'idle',forward*(run?1.2:1.45)||1);
}
function placeCamera(dt,snap=false){
  const ship=s.ship,small=camera.aspect<1;
  if(ship&&drag==null){
    orbit=T.MathUtils.damp(orbit,0,5,dt);look=T.MathUtils.damp(look,.1,5,dt);
  }
  if(!ship)driver.body.rotation.y=pi-orbit;
  if(inspecting&&!ship){
    driver.head.localToWorld(focus.set(0,-30,-64));
    camera.position.set(Math.sin(orbit+portraitAngle),.05,-Math.cos(orbit+portraitAngle))
      .multiplyScalar(small?.86:.77).add(focus);
    camera.lookAt(focus);camera.fov=small?45:31;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    return;
  }
  const angle=orbit+(ship?ship.yaw:0),pitch=look-(ship?ship.pitch:0);
  let dist=ship?(small?10.8:7.15):(s.port>1?(small?6.2:5.6):(small?5.1:3.8));
  focus.copy(ship?ship.pos:walker);focus.y+=ship?1.72:1.19;
  const dx=-Math.sin(angle)*Math.cos(pitch),dz=Math.cos(angle)*Math.cos(pitch);
  if(ship?.landing?.parked){
    const d=docks[ship.landing.port];
    camera.position.set(ship.pos.x+(ship.pos.x>d.x?-3.8:3.8),d.y+3.15,d.z-11.28*d.sign);
    camera.lookAt(ship.pos.x,d.y+1.625,ship.pos.z);
    camera.fov=small?77:58;camera.updateProjectionMatrix();camera.updateMatrixWorld();return;
  }
  if(ship){
    // Retract the chase camera when reversing or banking beside a tower.
    for(let t=2.6;t<dist;t+=.45){
      const x=focus.x+dx*t,z=focus.z+dz*t,y=focus.y+(Math.sin(pitch)+.19)*t;
      if(solids.some(b=>Math.abs(x-b.x)<b.w-1.4&&Math.abs(z-b.z)<b.d-1.4&&y>b.low&&y<b.top)){
        dist=t;break;
      }
    }
  }else{
    // Shorten the boom before it can pass through a wall or parked car.
    const d=docks[s.port];
    for(let t=.65;t<dist;t+=.14){
      const x=focus.x+t*dx,z=focus.z+t*dz,l=(z-d.z)*d.sign;
      if(l>12.3||l< -12.8||Math.abs(x-d.x)>17.66||s.port<2&&Math.abs(x)>7.35&&l>7.2||cabs.some(({car})=>Math.abs(car.position.y-d.y)<2&&Math.abs(x-car.position.x)<1.55&&Math.abs(z-car.position.z)<2.65)){
        dist=t;break;
      }
    }
  }
  cameraGoal.set(dx,Math.sin(pitch)+(ship ? .19 : .16),dz).multiplyScalar(dist).add(focus);
  if(snap||!ship||dist<6)camera.position.copy(cameraGoal);
  else camera.position.lerp(cameraGoal,1-Math.exp(-dt*15));
  camera.lookAt(focus);
  camera.fov=(ship?63+Math.abs(ship.speed)*.14:58)+(small?10:0);
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
const status={
  choose:['01   /   FLIGHT DECK','Choose your cab','Pick a cab for Nico, or open City map for 14 stops, bar fares and upgrades.'],
  meet:['02   /   NORTHLINE','Meet Bea','Walk to the mechanic beneath the clock.'],
  tools:['02   /   WORKSHOP','Find the orange locker','Collect Bea’s tools for a $20 tip.'],
  board:['02   /   RETURN FARE','Back to your cab','Bea is ready. Walk to your parked taxi.'],
  deliver:['03   /   FLOWER MARKET','Check in with Nico','Find the porter by the market stalls.'],
  out:['01   /   PORTER','Reboard a cab','Nico is waiting to leave.'],
  back:['02   /   MECHANIC','Reboard your cab','Bea is waiting to leave.']
};
function marker(pos,text){
  const point=pos.clone().project(camera);
  if(point.z>1){point.x=point.x>0?-2:2;point.y=0;text='Turn around · '+text;}
  const mark=$('marker');
  mark.firstElementChild.textContent=text;
  const inset=Math.min(innerWidth/2,point.z>1?145:105);
  mark.style.left=clamp((1+point.x)*innerWidth/2,inset,innerWidth-inset)+'px';
  let y=clamp((1-point.y)*innerHeight/2,110,innerHeight-95);
  if(s.ship&&Math.abs(point.x)<.3)y=Math.min(y,innerHeight*.41);
  if(s.ship?.junction&&innerWidth<800&&y<220)mark.hidden=true;
  mark.style.top=y+'px';
}
function laneHud(sh,goal){
  const y=sh.pos.y,level=levels.findIndex(h=>Math.abs(y-h)<1);
  const target=levels[sh.level];
  $('level').textContent=target!=null?(target>y?'↑ ':'↓ ')+'L'+(sh.level+1)+' · '+metric(target):
    level>=0?laneLabel(level,sh.pos):'ALT  '+metric(y);
  for(const dir of [1,-1]){
    const b=$(dir===1?'up':'down'),i=nextLane(sh,dir);
    b.disabled=i<0;b.lastElementChild.textContent=laneLabel(i,sh.pos);
    b.classList.toggle('suggest',!!goal&&dir*(goal.y-(target??y))>2);
  }
}
const gatePreview=new T.Vector3();
function interchangeHud(sh,dest){
  const j=sh.junction,port=j.port,route=j.route||j.lock||'local';
  const down=!port,key=down?'↓ Z':'↑ X',distance=entrance(port,route)-j.d;
  const stage=jobs[run?.id]?jobStage(run,port):(j.lesson?(port?'SCHOOL 2/2':'SCHOOL 1/2'):run?'EXPRESS  '+Math.max(0,run.deadline-Math.max(0,run.clock)).toFixed(1)+' s':port?'BEA':'NICO')+'  /  '+dest.name;
  const label=route==='express'?'Express':'Local';
  const left=exit(port,route)-j.d;
  $('level').textContent=j.bypass?'Return loop':j.merged?'Approach':j.committed?label+' → L'+endLevel(port):j.signal?'Signalling':'Signal';
  for(const dir of [1,-1]){
    const b=$(dir===1?'up':'down');
    b.disabled=dir!==-direction(port)||j.committed||!!j.bypass;
    b.lastElementChild.textContent=j.signal?'Cancel':down?'Down':'Up';
    b.classList.toggle('suggest',!b.disabled&&!j.signal);
    b.setAttribute('aria-label',j.signal?'Cancel signal':down?'Signal down':'Signal up');
  }
  $('marker').hidden=true;
  if(sh.landing)return [stage,'Docking','Aligning with the bay…'];
  if(j.bypass)return [stage,'Return loop','Hold W around the block. Signal again when you rejoin.'];
  if(j.merged){
    const a=arrival(sh,targetPort()),ready=a.ready;
    return [stage,ready?'Dock now · F':metric(a.range)+' to dock',ready?'Use the gold prompt to park.':'Hold W for the station approach. Brake with Space.'];
  }
  if(!j.committed){
    const gate=rampPoint(port,route,entrance(port,route),gatePreview);
    $('marker').hidden=distance<18;
    marker(gate,label+' → L'+endLevel(port)+' · '+metric(distance));
    if(j.wait)return [stage,'Amber · gap opening','Hold forward. The ramp will release you when clear.'];
    if(!j.signal)return [stage,'Signal '+(down?'down':'up')+'  '+key,
      (j.lock?label+' to L'+endLevel(port):'Local or express')+' · '+metric(distance)+'. Tap the gold arrow, then hold W.'];
    if(!j.route)return [stage,'Steer right · D',j.lock?'Take the '+label.toLowerCase()+' ramp. Hold W or ▲ to move.':'Tap right once for local, twice for express.'];
    if(j.working&&run.id==='photo')return [stage,'Local · '+metric(distance),'Hold thrust. After entry, hold left for Nico’s first shot.'];
    return [stage,label+' · '+metric(distance),'Hold W or ▲ to enter.'+(j.lock?'':route==='local'?' Tap D again for express.':' Tap A for local.')];
  }
  if(j.working)return jobPrompt(run,sh);
  if(j.merging)return [stage,'Joining L'+endLevel(port),'Keep moving into the gap.'];
  if(j.wait)return [stage,'Let traffic pass','Stay on the throttle. Waiting for a clear gap.'];
  if(left<=140)return [stage,j.mergeRequest?'Merge requested':'Merge left · A',
    j.mergeRequest?'Keep moving. Traffic will leave a gap on the left.':'Tap left to claim a gap. Keep moving for a clean merge.'];
  const n=northing(port,j.d);
  const segment=port?(n>490?1:n>300?2:3):(n<340?1:n<560?2:3);
  return [stage,label+(route==='local'?'  '+segment+' / 3':'')+' · '+metric(left),
    j.mergeRequest?'Merge queued. Follow the chevrons.':'Hold W. Follow the chevrons. Prepare to merge left.'];
}
function courseHud(sh,gate){
  const dy=gate.y-sh.pos.y,n=run.passed+1;
  const lane=levels.indexOf(gate.y)+1;
  const race=run.id==='race';
  const delta=rival.car.position.z-sh.pos.z;
  const ahead=Math.abs(delta)<1?'Level with Pacific':metric(Math.abs(delta))+(delta>0?' ahead of Pacific':' behind Pacific');
  const prompt=sh.level!=null?'Changing to L'+(sh.level+1):Math.abs(dy)<2?'Hold altitude':dy>0?'↑  Climb to L'+lane:'↓  Descend to L'+lane;
  marker(gate,'L'+lane+'  ·  '+metric(Math.abs(gate.z-sh.pos.z))+'  '+(dy>2?'↑':dy< -2?'↓':'✓'));
  return [(race?'RACE':'LANE SCHOOL')+'   /   RING '+n+' OF '+run.route.length,prompt,
    race?seconds(Math.max(0,run.clock))+'  ·  '+ahead:
    run.passed?'Cyan arrows show traffic flow. Tap gold to switch.':'Hold forward (W). Tap the gold lane arrow.'];
}
function dockHud(sh,dest){
  const a=arrival(sh,targetPort());
  const assist=keys.has('KeyG');
  const verticalStop=sh.vy*Math.abs(sh.vy)/(2*56);
  const levelNow=!assist&&Math.abs(sh.vy)>15&&Math.abs(a.dy-verticalStop)<9;
  let msg;
  if(sh.landing)msg='Aligning with the bay…';
  else if(sh.boundary)msg='Airspace closed · turn or reverse';
  else if(sh.pos.y<floor+28&&sh.vy<=0)msg='Harbour fog · automatic levelling';
  else if(sh.pos.y>ceiling-28&&sh.vy>=0)msg='Flight ceiling · descend';
  else if(a.ready)msg='Docking clearance granted';
  else if(a.near)msg='Brake to dock · Space';
  else if(levelNow)msg='Release to level out';
  else if(a.brake&&Math.abs(a.dy)<45)msg='Brake for the hangar';
  else if(run)msg=Math.abs(a.dy)<10?'Hold altitude · brake near Northline':(a.dy>0?'Rise':'Dive')+' to 67 m · brake near Northline';
  else msg=assist?'Guide engaged · release for manual flight':'Hold G to guide, or fly manually.';
  if(sh.landing)$('marker').hidden=true;
  else marker(a.point,dest.name+'  '+(Math.abs(a.dy)<3?'• Level':(a.dy>0?'↑ ':'↓ ')+metric(Math.abs(a.dy))));
  if(run)return ['EXPRESS   /   '+metric(a.range),Math.min(run.deadline,Math.max(0,run.deadline-run.clock)).toFixed(1)+' s to dock',msg];
  return [(s.port?'BEA':'NICO')+'   /   '+metric(a.range)+' away',dest.name,msg];
}
function cityFlight(sh,dest){
  $('marker').hidden=true;
  const up=road.dir>0,remaining=road.length-road.d;
  $('lanes').hidden=road.signal||!!sh.landing;
  for(const [id,active] of [['up',up],['down',!up]]){
    const b=$(id);b.disabled=!active;b.classList.toggle('suggest',active);
    b.lastElementChild.textContent=up?'Climb':'Descend';
    b.setAttribute('aria-label',up?'Signal climb':'Signal descent');
  }
  $('level').textContent='Ramp';
  const stage='CITY   /   '+dest.id+'   /   $'+trip.pay;
  if(sh.landing)return [stage,'Docking','Aligning with the bay…'];
  if(remaining<9&&sh.speed<18)return [stage,dest.name,'Press F or tap Dock to park inside.'];
  return [stage,dest.name+'  ·  '+metric(remaining),!road.signal?
    'Signal '+(up?'up with X':'down with Z')+' for the ramp. Hold W or Guide.':
    'Hold W for thrust. Follow the lights to bay '+dest.id+' at '+dest.y+' m.'];
}
function hud(){
  const sh=s.ship,port=docks[s.port],dest=docks[targetPort()];
  $('luz').hidden=!!sh;
  $('job').hidden=inspecting||s.stage==='done';
  updateTargets(run,sh);
  $('city').hidden=!!s.ship||!!run||(!exploring&&s.stage!=='choose');
  $('missions').hidden=s.stage!=='choose';
  $('lanes').hidden=!sh||!!sh.landing||!!sh.junction?.committed;
  document.body.classList.toggle('managed',!!sh?.junction);
  $('countdown').hidden=!run||!sh||run.clock>.65;
  if(!$('countdown').hidden)$('countdown').textContent=run.clock<0?Math.ceil(-run.clock):'GO';
  $('cash').textContent='$'+(exploring||s.stage==='choose'?wallet.cash:s.earnings);
  $('location').textContent=sh?'San Paloma':port.name;
  $('stats').hidden=$('air').hidden=!sh;
  const action=interaction();$('use').hidden=!action;
  if(action)$('use').textContent='F   /   '+action[0];
  $('marker').hidden=!!action;
  if(noticeUntil<s.time)$('notice').textContent='';
  if(inspecting){
    $('marker').hidden=true;
    $('help').textContent='A D / Drag  Orbit    ·    C  Return';
    return;
  }
  if(sh?.landing?.parked){
    const p=docks[sh.landing.port];
    $('use').textContent='Enter '+p.name+'  ↵';
    $('stage').textContent='DOCKED   /   '+p.y+' M';
    $('title').textContent=p.name+' hangar';
    $('detail').textContent='Cab '+(exploring?carSpec(s.index):fleet[s.index]).id+' secured. Enter to continue on foot.';
    $('location').textContent=p.name;
    $('stats').hidden=$('air').hidden=$('lanes').hidden=$('touch').hidden=true;
    $('help').textContent='Enter  ·  Go inside';
    return;
  }
  $('touch').hidden=false;
  if(s.stage==='done'){$('marker').hidden=true;return;}
  let info=status[s.stage];
  if(sh){
    const gate=run?.route?.[run.passed];
    if(!sh.junction&&!road){
      laneHud(sh,gate);
      $('up').setAttribute('aria-label','Climb one lane');
      $('down').setAttribute('aria-label','Descend one lane');
    }
    if(road)info=cityFlight(sh,dest);
    else if(run?.route&&!gate){$('marker').hidden=true;info=[run.title,'Finish','All rings cleared'];}
    else info=sh.junction?interchangeHud(sh,dest):gate?courseHud(sh,gate):dockHud(sh,dest);
    $('cab').textContent='Cab '+(road?carSpec(s.index):fleet[s.index]).id;
    $('speed').textContent=Math.round(Math.hypot(sh.speed,sh.vy)*3.6);
    $('height').textContent='ALT  '+metric(sh.pos.y);
    $('help').textContent=road?'W  Thrust    ·    A D  Steer    ·    Q E  Trim    ·    Shift  Boost    ·    Space  Brake    ·    G  Guide':sh.junction?.working&&sh.junction.committed?
      'W  Thrust   ·   A D  Steer   ·   Q E  Trim   ·   Space  Brake   ·   R  Retry':sh.junction?'W  Thrust  ·  Z X  Signal ↓ ↑  ·  D  Exit right  ·  A  Merge left  ·  Space  Brake  ·  '+(run?'R  Retry':'G  Guide  ·  R  Recover'):'W S  Thrust    ·    A D  Turn    ·    Z X  Lane ↓ ↑    ·    Q E  Dive / rise    ·    Shift  Boost    ·    Space  Brake    ·    '+(run?'R  Retry':'G  Guide    ·    R  Recover');
  }else if(exploring){
    const car=carSpec(s.index);
    if(trip){
      info=['CITY FARE   /   $'+trip.pay,'To '+dest.name,'Walk to '+(s.port?'your cab':'a cab')+' and press F. B changes your fare.'];
      marker(berth(s.port,s.index).add(new T.Vector3(0,2.2,0)),model(car));
    }else{
      info=[port.id+'   /   '+port.room,port.name,s.port===SHOP?'Meet Sol to buy a car or upgrade '+model(car)+'.':s.port===BAR?'Ask Val at the counter for late fares with a $60 tip.':'Find '+port.host+' for a tipped fare, or choose a trip on the map.'];
      marker(venuePoint().add(new T.Vector3(0,2.14,0)),port.host);
    }
    $('help').textContent='B  City map    ·    W S  Walk    ·    A D / Drag  Turn    ·    F  Interact    ·    Esc  Pause';
  }else{
    if(run?.id==='interchange')info=['DRIVING SCHOOL   /   NORTHLINE','Return to cab 018','Walk back to the yellow cab and board for the express climb.'];
    if(run?.id==='rescue')info=s.stage==='meet'?
      ['LIFT RESCUE   /   NORTHLINE','Pick up Bea','Find the lift mechanic under the clock. The timer is paused.']:
      ['LIFT RESCUE   /   NORTHLINE','Return to cab 018','Walk back to the yellow taxi and board with Bea.'];
    if(free&&s.stage==='choose')info=['PRACTICE','Free flight','Choose a cab. Use Q and E for unrestricted flight.'];
    if(s.stage==='meet')marker(new T.Vector3(0,66.2,-908),'Bea');
    else if(s.stage==='tools')marker(new T.Vector3(10,66.4,-904),'Tools');
    else if(s.stage==='deliver')marker(new T.Vector3(0,362.2,8),'Nico');
    else if(s.stage==='choose')$('marker').hidden=true;
    else marker(berth(s.port,s.index).add(new T.Vector3(0,2.2,0)),'Cab '+fleet[s.index].id);
    $('help').textContent='C  Luz    ·    W S  Walk    ·    A D / Drag  Turn    ·    Shift  Run    ·    F  Interact    ·    Esc  Pause';
  }
  [$('stage').textContent,$('title').textContent,$('detail').textContent]=info;
}
function step(dt){
  s.time+=dt;

  const sh=s.ship;
  if(sh){
    if(!road){traffic.ramps.update(dt,sh.junction);traffic.update(s.time);}
    if(sh.landing?.parked)return;
    if(run&&!sh.landing){
      const before=run.clock;
      run.clock+=dt;
      if(before<0&&Math.ceil(-before)!==Math.ceil(-run.clock))cue(run.clock>=0?880:440);
      if(run.id==='race')rivalPosition(run.clock,rival.car.position);
      if(run.clock<0)return;
      run.previous.copy(sh.pos);
    }
    s.runTime+=dt;
    if(sh.landing)settle(sh,dt);
    else{
      const report=msg=>{if(msg.startsWith('Traffic'))s.contacts++;note(msg);};
      if(road){
        if(sh.lift<1){
          sh.lift=Math.min(1,sh.lift+dt/.56);
          sh.pos.y=docks[s.port].y+.52+2*T.MathUtils.smoothstep(sh.lift,0,1);
        }else drive(road,sh,specs(carSpec(s.index)),keys,dt);
      }else if(sh.junction&&sh.lift===1)driveRoad(sh,keys,dt,traffic,report,cue);
      else fly(sh,targetPort(),keys,dt,solids,traffic,msg=>{report(msg);cue(95);});
    }
    const {car}=cabs[s.index];
    car.position.copy(sh.pos);car.rotation.set(sh.pitch,-sh.yaw,sh.bank,'YXZ');
    if(run&&!sh.landing){
      const outcome=checkJob(run,sh,dt,note,cue)||checkRun(run,sh.pos,cue);
      if(outcome)result(outcome);
    }
  }else walk(dt);
}
function draw(dt,snap=false){
  if(road)metro.update(road,s.time);
  else if(s.ship){
    updateRamps(s.ship,s.time,traffic.ramps);updateJob(run,s.ship);
    updateAirspace(s.ship,s.time);updateLanes(s.ship,s.time);updateRing(run,s.time);
  }
  renderer.shadowMap.autoUpdate=!s.ship;
  const sh=s.ship;
  const eye=sh?sh.pos:walker;
  cabs.forEach(({car,update,distant},i)=>{
    // A parked cab is only a few pixels tall from the next block.
    if(car.parent!==scene){distant.visible=false;return;}
    const active=sh&&i===s.index;
    const far=!road&&!active&&car.position.distanceToSquared(eye)>(distant.visible?175:205)**2;
    car.visible=!far;distant.visible=far;
    if(far){
      distant.position.copy(car.position);distant.position.y+=.67;
      distant.quaternion.copy(car.quaternion);return;
    }
    if(run?.id==='race'&&i===1){update(run.clock>0?1:0,s.time,dt);return;}
    if(active){update(sh.thrust,s.time,dt,sh.landing?.parked);return;}
    car.position.y=(s.port&&i===s.index?docks[s.port].y:docks[0].y)+.52+.056*Math.sin(s.time*2+i);
    update(0,s.time,dt,true,sh?null:walker);
  });
  if(sound){
    const {ctx,vol,engine,gain}=sound;
    scoreFlight(sh);
    gain.gain.setTargetAtTime(muted||panel.open?0:1,ctx.currentTime,.03);
    engine.frequency.setTargetAtTime(55+(sh?Math.abs(sh.speed)*1.45:0),ctx.currentTime,.05);
    vol.gain.setTargetAtTime(sh&&!sh.landing?.parked ? .068+.032*sh.thrust : 0,ctx.currentTime,.08);
    if(!muted&&!panel.open)sound.lanes.update(sh&&!road?traffic.vehicles:[],sh?sh.pos:walker,orbit+(sh?.yaw||0),sh);
  }
  const high=T.MathUtils.smoothstep(eye.y,50,365);
  sun.intensity=.56+1.79*high;
  fill.intensity=1.06+.38*high;
  outside.fog.color.lerpColors(cool,warm,high);
  const low=1-T.MathUtils.smoothstep(eye.y,floor,58);
  outside.fog.density=.0024-.00068*high+.018*low;

  for(const actor of people)if(actor.root.visible){
    if(actor!==driver){
      const dx=walker.x-actor.root.position.x,dz=walker.z-actor.root.position.z;
      actor.body.rotation.y=Math.atan2(dx,dz);
      actor.play(Math.hypot(dx,dz)<3?'talk':'idle');
    }
    actor.mixer.update(dt);
    actor.animate?.(dt,inspecting);
  }
  placeCamera(dt,snap);
  if(sh&&!road)traffic.update(s.time,true,camera);
  hud();render(scene,camera);printPhoto(run,canvas);
}
let last=performance.now(),accum=0;
function tick(dt){
  accum+=dt;
  while(accum>=1/120&&!panel.open){step(1/120);accum-=1/120;}
  if(panel.open)accum=0;
}
function frame(now){
  const dt=Math.min(.1,(now-last)/1000);last=now;
  if(!panel.open)tick(dt);
  draw(panel.open?0:dt);
  requestAnimationFrame(frame);
}
restart();
const params=new URLSearchParams(location.search);
if(Object.hasOwn(lessons,params.get('mission')))startRun(params.get('mission'));
draw(0);$('loading').hidden=true;
window.__skyshift={
  get music(){return {playing:sound?.music.current,level:sound?.level};},
  state:()=>({level:scene.name,inside:!s.ship,city:exploring&&{wallet,trip,car:carSpec(s.index),remaining:road&&road.length-road.d},mission:run&&{id:run.id,passed:run.passed,clock:run.clock,bonus:run.bonus,hold:run.hold,shot:run.shot},port:s.port,stage:s.stage,index:s.index,earnings:s.earnings,tool:s.tool,ship:s.ship,walker:walker.toArray(),heading:pi-driver.body.rotation.y,cameraYaw:Math.atan2(-camera.matrixWorld.elements[8],camera.matrixWorld.elements[10]),action:interaction()?.[0],time:s.time}),renderer};
if(params.has('test')){
  window.__skyshift.rampCars=()=>traffic?.ramps.cars.map(({route,port,d,pos,speed})=>({route,port,d,pos:pos.toArray(),speed}));
  window.__skyshift.advance=(seconds,render=false,snap=true)=>{
    if(!panel.open)tick(seconds);
    if(render){if(snap)resize();draw(snap?Math.max(seconds,.3):seconds,snap);}else hud();
    return window.__skyshift.state();
  };
}else requestAnimationFrame(frame);
