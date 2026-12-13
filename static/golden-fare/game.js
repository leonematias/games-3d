import {buildLanternKey} from './lantern-art.js';
import {onKey} from './lantern-key.js';
import {studioVisit,studioDirectory,studioStops} from './lantern-visit.js';
import {clue,tip,checkpointKey,savedTrip} from './transit-jobs.js';
import {footJobs} from './foot-jobs.js';
import {footSession} from './foot-session.js';
import {inHeights,project,hillPose} from './heights-road.js';
import {heightsScene} from './heights-scene.js';
import {scenicStops,heightsCup,heightsJobs,heightsWalks,tramAt,newTour,progress,reward} from './heights-jobs.js';
import {tourView,postcard} from './heights-view.js';
import {streetRoute as tourRoute} from './streets.js';
let heights,tourDisplay,lastTrolleyBell=-20;
import {description as outfitClue,prize as searchPrize,greeting} from './find-pippa.js';
import {raceSession} from './race-session.js';
import {circuits,recordKey,raceTime} from './harbor-race.js';
import {circuitMap} from './race-view.js';
import {cabSpecs,fleetModels,MPS_PER_MPH} from './cab-specs.js';
import {shadeDowntown} from './district-shade.js';
import {prepareDistrictView} from './district-warmup.js';
import * as T from 'three';
import {coastalModel} from './coastal-model.js';
import {buildDowntown} from './downtown.js';
import {buildCity} from './city.js';
import {makeVehicles,makePeople} from './actors.js';
import {createSkidMarks} from './skid-marks.js';
import {speedBlur} from './speed-blur.js';
import {explodeCab,secondFlashDelay} from './cab-wreck.js';
import {createImpactDebris} from './impact-debris.js';
import {cargoClearance} from './cargo-clearance.js';
import {cabGamepad} from './gamepad.js';
import {newCab,drive,recover,accelerationTo60,serviceStopDistance,engageNitro,NITRO_SECONDS,NITRO_RECHARGE} from './driving.js';
import {solveVehicles,stepParked,vehiclePolygon} from './vehicle-contacts.js';
import {streetSolids} from './traffic-space.js';
import {motorShops} from './motor-shops.js';
import {sites,gtRuns,inBay,garageFor,fleetAccount,payAccount,buyCab} from './fleet-care.js';
import {missionProps} from './mission-props.js';
import {freshJob,resumeJob,jobGoal,trackJob,jobAward,jobReadout,missedFerry} from './campaign.js';
import {offers,radioOffers,radioCall,distance as drivingDistance,showChoice,chosenRoad} from './dispatch.js';
import {cornerTip,cornerPay} from './corner-tip.js';
import {harborExpress,bridgeExpress,expressBonus} from './express.js';
import {blocksPatrol} from './police-sight.js';
import {createPursuit,speedLimitAt,mph,ESCAPE_SECONDS} from './pursuit.js';
import {createTraffic} from './traffic.js';
import {fares as harborFares,downtownFares,streetAt,nearest,roadZ,clamp,SERVICE_RADIUS,districtZ,onBridge} from './streets.js';
import {waterfront} from './waterfront.js';
import {farePin} from './fare-pin.js';
import {guidance} from './guidance.js';
import {addLandmarks} from './landmarks.js';
import {parkedCars} from './parking.js';
import {stories,newStory,storyGoal,storyOptions,cycleStop,collectGuest,nearbyChoice,advanceCar,tailStep,filmStep,storyReadout,storyBonus} from './city-stories.js';
import {filmMonitor} from './story-view.js';
import {cityMap} from './city-map.js';
import {navigation} from './navigation.js';
import {sightseeing} from './sightseeing.js';
import {soundSystem} from './sound.js';

const $=id=>document.getElementById(id),money=n=>'$'+n.toFixed(2),key='golden-fare.shift.v1';
const audio=soundSystem(),traffic=createTraffic(),roadMap=navigation($('map')),cab=newCab();
const downtownCoaches=traffic.cars.filter(car=>car.line==='41');
let mode='loading',index=0,stage='pickup',total=0,hits=0,service=0,time=0,toastTime=0,routeDist=0,lastMap=-1,uiPhase='',priorMode='drive';
let job=freshJob(),paidJobs=[];
const licenseKey='golden-fare.open-calls.v1';
let licensed=false,lastCall='',openPosition=null,offered=[];
// An optional radio fare occupies the just-paid slot until the driver returns to the schedule.
let regularSchedule=null,drawnRadio=null,nextRadioCheck=0;
const cast=()=>fares[index].skill==='wedding'&&job.story?.selected>=0?job.story.selected:fares[index].cast??(index+(fares===downtownFares?3:0));
let elapsedFare=0,citation=0,savedNitroCycle=0;
const expressDispatch=()=>bridgeOpen?bridgeExpress:harborExpress;
let fares=harborFares,bridgeOpen=false,downtown;
const permitKey='golden-fare.meridian-bridge.v1';
let world,vehicles,people,bay,skidMarks,followYaw=0,dispatchFraming=1;
const storyShift=()=>fares===stories;
const waitingGuest=()=>stage==='pickup'||(fares[index].skill==='wedding'&&job.story?.selected>=0);
const pursuit=createPursuit(blocksPatrol);
const allCars=[...traffic.cars,...parkedCars,...pursuit.units];
const movingBodies=[cab,...allCars],guestBodies=[cab,...traffic.cars,...parkedCars];
let storyTrain=null,search=null,race=null,circuit,returnMode;
const tallVehicles=allCars.filter(car=>car.line||car.style===8);
let frameCargo,wreck,otherWreck,wreckTime=0;
const keys=new Set(),input={gas:false,brake:false,left:false,right:false,hand:false};
const heldBy=new Map(),touchOwners=new Map();
const pad=cabGamepad();
let padHints=false,windowActive=true,hornDown=false;
function updateHorn(){
  const held=mode==='drive'&&(keys.has('KeyH')||pad.state.horn===true);
  if(held===hornDown)return;
  hornDown=held;if(held)audio.horn();else audio.releaseHorn();
  if(held&&search)sayHello();
}
function showPadHints(value){
  if(value===padHints)return;
  padHints=value;document.body.classList.toggle('pad-controls',value);
}
function holdKey(code,source){
  if((code==='ArrowDown'||code==='KeyS')&&!pad.state.brake&&!keys.has('ArrowDown')&&!keys.has('KeyS')){
    input.brakingForward=cab.speed>0;
  }
  if(!heldBy.has(code))heldBy.set(code,new Set());
  heldBy.get(code).add(source);keys.add(code);
}
function releaseKey(code,source){
  const sources=heldBy.get(code);
  if(!sources||!sources.delete(source)||sources.size)return;
  heldBy.delete(code);keys.delete(code);
  // A genuine release must be observed even when the next press lands before
  // readInput() runs. Keep the hold if a second brake actuator is still down.
  if((code==='ArrowDown'||code==='KeyS')&&!pad.state.brake&&!keys.has('ArrowDown')&&!keys.has('KeyS')){
    input.curbHold=false;input.brakingForward=false;
  }
}
function clearControls(){
  endLook(true);
  keys.clear();heldBy.clear();touchOwners.clear();pad.suspend();updateHorn();
  Object.assign(input,{gas:false,brake:false,left:false,right:false,hand:false,curbHold:false,brakingForward:false});
}
const renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});
const blurEdges=speedBlur(renderer);
renderer.setPixelRatio(Math.min(devicePixelRatio,1.45));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.2,650);
const debris=createImpactDebris(scene);
const drawFilmMonitor=filmMonitor(renderer,scene,$('film-frame'));
function scatterDebris(event){
  if(search){audio.impact(event,cab);debris.emit(event);return;}
  if(event.kind==='fixture'){
    if(mode==='drive'&&event.strength>2.4){
      vehicles?.bodywork.impact(cab,event,vehicles.wear.impact(event,time));
      storeFleet();
    }
    return;
  }
  audio.impact(event,cab);const dose=vehicles?.wear.impact(event,time);
  if(mode==='drive'&&(event.a===cab||event.b===cab)){
    vehicles?.bodywork.impact(cab,event,dose);
    damageCab((dose||0)*15);
  }
  if(Math.hypot(event.x-cab.x,event.z-cab.z)<75)debris.emit(event);
}
let lateralLook=0,canopyShortfall=0;
const view=$('view');
const orbit={pointer:null,x:0,y:0,active:false,returning:false,yaw:0,pitch:0,
  targetYaw:0,targetPitch:0,weight:0,shortfall:0,baseOffset:0,currentOffset:0};
function endLook(returning){
  const id=orbit.pointer;
  orbit.pointer=null;
  if(id!==null&&view.hasPointerCapture(id))view.releasePointerCapture(id);
  if(returning)orbit.returning=true;
}

const placePin=farePin($('pin'),$('ticket'));
const cameraGoal=new T.Vector3(),look=new T.Vector3(),markerPoint=new T.Vector3(),proj=new T.Vector3();
const zone=new T.Mesh(new T.PlaneGeometry(3.35,7.75),new T.MeshBasicMaterial({color:0xffca54,transparent:true,opacity:.14,depthWrite:false}));
zone.rotation.x=-Math.PI/2;scene.add(zone);
const outline=new T.Group();scene.add(outline);
const stripeMaterial=new T.MeshBasicMaterial({color:0xffd16d});
for(const side of [-1,1])for(const end of [-1,1]){
  const long=new T.Mesh(new T.BoxGeometry(.085,.02,1.3),stripeMaterial);long.position.set(side*1.67,0,end*3.23);outline.add(long);
  const short=new T.Mesh(new T.BoxGeometry(.7,.02,.09),stripeMaterial);short.position.set(side*1.36,0,end*3.87);outline.add(short);
}
const showJobProps=missionProps(scene);
const fleetKey='golden-fare.fleet.v1',parkedShiftKey='golden-fare.parked-shift.v1',dealer=sites[2];
let selectedModel='sedan',showroomDisplay;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let rotating=!reducedMotion.matches;
function setRotation(enabled){
  rotating=enabled;
  $('shop-rotate').textContent=enabled?'Pause turntable':'Spin turntable';
}
setRotation(rotating);
reducedMotion.addEventListener('change',e=>setRotation(!e.matches));
$('shop-rotate').onclick=()=>setRotation(!rotating);
let walletClicks=[];
let account=fleetAccount(),tripId='',siteNav=null,repairTime=null,bayHold=0,ticketGoal=null;
function storeFleet(){
  account.scars=vehicles?.wear.saved(cab)??account.scars;
  account.bodywork=vehicles?.bodywork.saved()??account.bodywork;
  try{localStorage.setItem(fleetKey,JSON.stringify(account));}catch{}
}
function fleetHud(){
  const n=Math.ceil(account.damage);$('damage-fill').value=n;$('damage-label').textContent=n+'%';
  $('wallet').textContent='Wallet '+money(account.cash/100);
}
function damageCab(dose){
  if(!dose)return;
  const clean=!account.damage;account.damage=Math.min(100,account.damage+dose*cabSpecs(cab.model).impactWear);storeFleet();fleetHud();
  if(clean&&stage==='pickup'&&!siteNav)toast('Keep driving · Free repair at drop-off');
}
function repairCab(){
  account.damage=0;vehicles.wear.repair(cab);vehicles.bodywork.restore();
  storeFleet();fleetHud();
}
function missionStop(){
  const fare=fares[index];
  if(!storyShift())return jobGoal(fare,stage,job);
  return storyGoal(fare,job.story,stage);
}
const goal=()=>search?cab:race?race.course.gateAt(race.gate):siteNav??missionStop();
function routeSite(site){
  if(race||search)return;
  if(mode==='ready')begin();
  if(mode!=='drive'||repairTime!==null)return;
  if(site===dealer&&stage==='drop'){toast('Drop off your passenger before visiting the dealer');return;}
  setDestination(siteNav===site?null:site);
}
function setDestination(site){
  if(siteNav!==site){service=0;uiPhase='';}
  siteNav=site;updateTicket();save();
}
const atlas=cityMap($('city-map'),site=>{
  closeCityMap();
  if(search?.tour){
    if(site&&search.tour.id==='drive'){search.tour.stops=[site];search.tour.n=0;lastMap=-1;}
    return;
  }
  if(site?.storyStop){
    const f=fares[index],s=job.story;
    const options=storyOptions(f,s);
    for(let i=0;i<options.length&&missionStop()!==site.storyStop;i++)cycleStop(f,s);
    service=0;uiPhase='';site=null;
  }
  setDestination(site);paint(0,true);
},closeCityMap);
function openCityMap(){
  const tour=search?.tour;
  if(race||search&&!tour)return;
  if((mode!=='ready'&&mode!=='drive')||repairTime!==null)return;
  const mission=missionStop();
  const district=p=>districtZ(p.z)?'Downtown':'Harbor';
  const choices=[{site:null,type:'mission',label:'Mission',point:mission,district:district(mission),
    road:showChoice(fares[index],stage,job)?chosenRoad(cab,mission,job.route):undefined}];
  if(storyShift()&&(stage==='drop'||fares[index].skill==='wedding')){
    for(const point of storyOptions(fares[index],job.story)){
      if(point!==mission)choices.push({site:{id:point.name,storyStop:point},type:'mission',
        label:fares[index].skill==='train'?'Platform':'Guest',point,district:district(point)});
    }
  }
  for(const site of sites){
    const reason=!bridgeOpen&&districtZ(site.z)!==districtZ(cab.z)?'Complete the harbor shift to unlock':
      site===dealer&&stage==='drop'?'Drop off your passenger first':'';
    choices.push({site,point:site,type:site.type,label:site===dealer?'Dealership':'Free garage',district:district(site),reason});
  }
  if(tour){
    choices.length=0;
    const point=tour.stops[tour.n];
    if(point)choices.push({site:null,type:'mission',label:'Next stop',point,district:'Scenic drive'});
  }
  if(tour?.id==='drive'||licensed&&!tour)
    for(const site of scenicStops)choices.push({site,point:site,type:'vista',label:'Scenic stop',district:'Heights'});
  if(!tour||tour.id==='drive')for(const site of studioStops)
    choices.push({site,point:site,type:'vista',label:'Studio entrance',district:'Lantern Key'});
  priorMode=mode;mode='map';skidMarks.disconnect();clearControls();audio.pause(true);
  atlas.open({cab,choices,bridgeOpen:bridgeOpen||!!tour,active:tour?null:siteNav,buildings:world.solids.filter(s=>s.kind==='building')});
}
function closeCityMap(){
  if(mode!=='map')return;
  $('city-map').close();mode=priorMode;clearControls();acc=0;
  if(mode==='drive')audio.pause(false);
}
function parkService(dt){
  const parked=Math.abs(cab.speed)<.45&&!pursuit.active;
  const bay=sites.find(s=>inBay(cab,s));
  $('visit-dealer').hidden=!(parked&&bay===dealer&&stage==='pickup');
  if(parked&&bay?.type==='garage'&&!account.damage&&siteNav===bay){siteNav=null;updateTicket();save();toast('Inspection complete · Cab is as new');}
  if(parked&&bay?.type==='garage'&&account.damage){
    bayHold+=dt;
    if(bayHold>=.8){
      clearControls();Object.assign(cab,{speed:0,vx:0,vz:0,spin:0});repairTime=0;bayHold=0;service=0;
      toast('Mechanic on the way · Free repair');$('detail').textContent='Parked for service · 6 seconds';
    }
  }else bayHold=0;
  return repairTime!==null;
}
function equip(id){
  if(account.model===id)return;
  account.stored??={};
  account.stored[account.model]={damage:account.damage,scars:vehicles.wear.saved(cab),bodywork:vehicles.bodywork.saved()};
  const condition=account.stored[id];account.model=cab.model=id;
  account.damage=condition?.damage??0;vehicles.wear.restore(cab,condition?.scars??[]);vehicles.bodywork.restore(condition?.bodywork);storeFleet();fleetHud();
}
function parkedShift(){
  try{return localStorage.getItem(parkedShiftKey);}catch{return null;}
}
function showSpecifications(){
  const table=$('car-specs'),body=table.tBodies[0];
  body.replaceChildren();
  const equipped=cabSpecs(account.model),selected=cabSpecs(selectedModel);
  const compare=selected!==equipped?equipped:selected.id==='sedan'?fleetModels[1]:fleetModels[0];
  const models=[compare.id,selected.id],sixty=60*MPS_PER_MPH;
  table.tHead.rows[0].cells[1].textContent=compare.name;
  table.tHead.rows[0].cells[2].textContent=selected.name;
  const rows=[
    ['Price',s=>s.price,v=>v?money(v):'Included',-1],
    ['Top speed',s=>s.topMph,v=>v+' mph'],
    ['With nitro',s=>s.nitroMph,v=>v+' mph'],
    ['0–60 mph',s=>accelerationTo60(s.id),v=>v.toFixed(1)+' s',-1],
    ['60–0 mph',s=>serviceStopDistance(sixty,sixty,s.id),v=>Math.round(v)+' m',-1],
    ['Corner grip',s=>s.cornerGrip/9.81,v=>v.toFixed(2)+' g'],
    ['Curb weight',s=>s.massKg,v=>v.toLocaleString('en-US')+' kg',-1],
    ['Impact damage',s=>s.impactWear,v=>Math.round(v*100)+'%',-1]
  ];
  for(const [label,value,format,sign=1] of rows){
    const scores=fleetModels.map(s=>sign*value(s)),lo=Math.min(...scores),hi=Math.max(...scores);
    const row=body.insertRow(),heading=document.createElement('th');
    heading.scope='row';heading.textContent=label;row.append(heading);
    for(const model of models){
      const cell=row.insertCell(),v=value(cabSpecs(model));
      cell.textContent=format(v);
      const bar=document.createElement('span');bar.className='stat-bar';bar.setAttribute('aria-hidden','true');
      bar.style.setProperty('--score',(18+82*(sign*v-lo)/(hi-lo))+'%');cell.append(bar);
    }
  }
}
function shopScreen(){
  const spec=cabSpecs(selectedModel),picker=$('model-picker');
  for(const [i,model] of fleetModels.entries()){
    const option=picker.options[i]??picker.appendChild(new Option());
    const status=account.model===model.id?'Driving':account.owned.includes(model.id)?'Owned':money(model.price);
    option.value=model.id;option.textContent=model.name+' · '+status;
  }
  picker.value=selectedModel;
  $('shop-title').textContent=spec.name;
  $('model-paint').style.background=spec.paint;$('model-finish').textContent=spec.finish;
  $('shop-credit').textContent='';
  $('shop-balance').textContent='Wallet '+money(account.cash/100);
  const buy=$('buy-cab'),owned=account.owned.includes(spec.id),equipped=account.model===spec.id;
  buy.textContent=equipped?'Currently driving':owned?'Drive '+spec.name:'Buy '+spec.name+' · '+money(spec.price);
  buy.disabled=equipped||(!owned&&account.cash<spec.price*100);
  $('return-shift').hidden=!fares[index].drop.finish||!parkedShift();
  showSpecifications();showroomDisplay.select(spec.id);
  for(const [i,run] of gtRuns.entries()){
    const b=$(i?'run-long':'run-short'),locked=i&&!bridgeOpen;
    b.disabled=!!locked;
    b.textContent=run.title+' · '+run.seconds+' s · '+money(run.base)+(locked?' · Bridge locked':'');
  }
}
function enterShop(){
  if(race||search)return;
  if(mode!=='drive'||stage!=='pickup'||!inBay(cab,dealer)||Math.abs(cab.speed)>=.45||pursuit.active)return;
  walletClicks=[];
  selectedModel=fleetModels.find(s=>!account.owned.includes(s.id))?.id??account.model;
  clearControls();mode='shop';$('visit-dealer').hidden=true;audio.pause(true);shopScreen();$('showroom').showModal();paint(0,true);
}
function leaveShop(){
  if(mode!=='shop')return;
  $('showroom').close();showroomDisplay.reset();siteNav=null;mode='drive';audio.pause(false);updateTicket();save();paint(0,true);
}
function directions(){
  const f=fares[index];
  const place=siteNav;
  if(place?.type==='vista')return 'Visit the landmark, then return to your fare.';
  if(place)return place.type==='dealer'?'Park in the marked bay to enter the showroom.':'Park in the service bay. Repairs are free.';
  if(f.drop.finish&&stage==='drop'&&job.gateTime)return 'Time logged. Lose any pursuit and pull over to collect.';
  if(stage==='drop'&&f.sailing&&!job.reroutedAt&&elapsedFare>f.sailing+12)return '“We’ll miss the connection. I can wait at the Ferry Building.”';
  if(job.reroutedAt)return '“The ferry left! West Quay is its next stop. We have 25 seconds.”';
  if(f.skill==='wedding'&&waitingGuest()&&stage==='drop')return 'Collect '+missionStop().guest+' here or choose another hotel.';
  if(stage==='pickup')return f.brief??'Meet your passenger on '+streetAt(f.pickup.x,f.pickup.z)+'.';
  if(f.skill==='record'&&job.recorded>=6)return '“That’s the take. Northline Terminal, please.”';
  return job.viaDone&&f.after?f.after:f.line;
}
function updateFareClock(){
  const fare=fares[index],pickup=stage==='pickup',logged=job.gateTime;
  const remaining=Math.max(0,fare.deadline-(pickup?0:logged??elapsedFare));
  const low=!pickup&&!logged&&remaining<=Math.min(12, fare.deadline*.25);
  const label=pickup?'From pickup':logged?'Time at gate':low?'Time running low':'Time remaining';
  const whole=Math.ceil(remaining-1e-8);
  const digits=logged?logged.toFixed(2)+' s':fare.drop.finish?(Math.ceil(remaining*10-1e-8)/10).toFixed(1)+' s':
    Math.floor(whole/60)+':'+String(whole%60).padStart(2,'0');
  const timer=$('fare-clock');
  timer.hidden=mode==='wrecked'||mode==='complete';
  timer.classList.toggle('urgent',low);
  if($('clock-label').textContent!==label)$('clock-label').textContent=label;
  if($('clock-value').textContent!==digits)$('clock-value').textContent=digits;
}
function updateJobMeter(){
  const fare=fares[index];
  if(!fare.skill)return;
  const [label,value]=storyShift()?storyReadout(fare,job.story,stage,cab,elapsedFare):stage==='pickup'?['Route bonus',(fare.par?fare.par+' s · ':'')+money(fare.award)]:jobReadout(fare,job,elapsedFare,hits,citation);
  if($('express-label').textContent!==label)$('express-label').textContent=label;
  if($('express-clock').textContent!==value)$('express-clock').textContent=value;
  const track=$('job-track');
  track.hidden=stage==='pickup'||!['fragile','record','tail','film'].includes(fare.skill);
  if(!track.hidden){
    const level=Math.round(fare.skill==='tail'?job.story.suspicion*100:fare.skill==='film'?(job.story.shots+job.story.hold)/3*100:fare.skill==='record'?job.recorded/6*100:job.integrity);
    if(track.value!==level)track.value=level;
    if(track.getAttribute('aria-label')!==label)track.setAttribute('aria-label',label);
  }
}
function restore(){
  try{
    const license=JSON.parse(localStorage.getItem(licenseKey)||'null');
    licensed=license?.earned===true;lastCall=license?.last||'';
    if([license?.position?.x,license?.position?.z,license?.position?.yaw].every(Number.isFinite))openPosition=license.position;
    bridgeOpen=localStorage.getItem(permitKey)==='open'||Number(localStorage.getItem('golden-fare.best'))>0;
    const s=JSON.parse(localStorage.getItem(key)??parkedShift());
    account=fleetAccount(JSON.parse(localStorage.getItem(fleetKey)),Math.max(0,Number(localStorage.getItem('golden-fare.best'))||0)+(Number(s?.total)||0));
    cab.model=account.model;fleetHud();
    if(!s||!Number.isInteger(s.index)||s.index<0||!['pickup','drop'].includes(s.stage)||!Number.isFinite(s.total))return;
    if(s.district==='downtown'&&bridgeOpen)fares=downtownFares;
    if(s.district==='gt'){
      const run=gtRuns.find(f=>f.id===s.call);if(!run||s.index!==0)return;fares=[run];
    }
    tripId=typeof s.tripId==='string'?s.tripId:'';
    siteNav=[...sites,...studioStops,...(licensed?scenicStops:[])].find(place=>place.id===s.siteNav)??null;
    if(s.district==='express')fares=expressDispatch();
    if(s.district==='open'){
      const call=radioCall(s.call);
      if(!licensed||!call||s.index!==0)return;
      fares=[call];
    }
    if(s.district==='stories'){if(!bridgeOpen)return;fares=stories;}
    if(s.index>=fares.length){fares=harborFares;return;}
    index=s.index;
    const sideFare=radioCall(s.radioFare);
    if(sideFare&&index<fares.length-1)insertRadio(sideFare);
    elapsedFare=Number.isFinite(s.elapsedFare)?Math.max(0,s.elapsedFare):0;
    citation=Number.isFinite(s.citation)?clamp(s.citation,0,fares[s.index].base*.75):0;
    index=s.index;stage=s.stage;total=s.total;hits=s.hits||0;
    if(Number.isFinite(s.nitroCycle))cab.nitroCycle=clamp(s.nitroCycle,0,NITRO_SECONDS+NITRO_RECHARGE);
    savedNitroCycle=cab.nitroCycle;
    job=resumeJob(fares[index],s.job,stage==='drop');
    const radio=s.job?.radio;
    if(stage==='drop'&&!regularSchedule&&Number.isFinite(radio?.x)&&Number.isFinite(radio.z)){
      const valid=radioOffers(radio,fares[index].id,bridgeOpen).some(o=>o.fare.id===radio.choice);
      job.radio={x:radio.x,z:radio.z,choice:valid?radio.choice:null};
    }
    if(storyShift()){
      const f=fares[index],snapshot=s.job?.story;
      const variant=f.paths?.[snapshot?.variant]?snapshot.variant:0;
      job.story={...newStory(f,variant),...snapshot,variant};
    }
    if(Array.isArray(s.paidJobs))paidJobs=s.paidJobs.slice(0,index+Number(!!regularSchedule)).filter(v=>typeof v?.title==='string'&&Number.isFinite(v.bonus));
    pursuit.restore(s.pursuit);
    if(s.position&&[s.position.x,s.position.z,s.position.yaw].every(Number.isFinite))Object.assign(cab,s.position);
  }catch{}
}
function save(){
  if(race||search||mode==='busted')return;
  if(!tripId)tripId=crypto.randomUUID();
  const schedule=regularSchedule??fares,scheduled=schedule[index];
  try{localStorage.setItem(key,JSON.stringify({index,stage,total,hits,elapsedFare,citation,job,paidJobs,tripId,radioFare:regularSchedule?fares[index].id:undefined,siteNav:siteNav?.id,nitroCycle:cab.nitroCycle,pursuit:pursuit.saved(),call:scheduled.id,district:schedule===stories?'stories':scheduled.drop.finish?'gt':scheduled.kind?'open':scheduled.seconds?'express':schedule===downtownFares?'downtown':'harbor',position:{x:cab.x,z:cab.z,y:cab.y,yaw:cab.yaw}}));savedNitroCycle=cab.nitroCycle;}catch{}
}
function storeLicense(){
  licensed=true;openPosition={x:cab.x,z:cab.z,y:cab.y,yaw:cab.yaw};
  try{localStorage.setItem(licenseKey,JSON.stringify({earned:true,last:lastCall,position:openPosition}));}catch{}
}
function showOffers(){
  const position=mode==='offers'&&openPosition?openPosition:cab;
  offered=offers(position,lastCall);const list=$('offer-list');list.replaceChildren();
  for(const [i,{fare,meters}] of offered.entries()){
    const btn=document.createElement('button'),title=document.createElement('strong'),detail=document.createElement('small');
    btn.className='offer';title.textContent=(i+1)+' · '+fare.rider+' · '+money(fare.base)+' base';
    detail.textContent=meters+' m to '+fare.pickup.name+' → '+fare.drop.name+' · '+fare.deadline+' s from pickup · +'+money(fare.award);
    btn.append(title,detail);btn.onclick=()=>acceptOffer(i);list.append(btn);
  }
  $('open-offers').hidden=false;
}
function browseOffers(){
  if(mode!=='ready'||!licensed||$('open-start').hidden)return;
  mode='offers';clearControls();$('modalKicker').textContent='SAN PALOMA DISPATCH';
  $('modalTitle').textContent='Choose your fare';$('modalText').textContent='Choose a passenger. Use 1 / 2 or the left / right D-pad.';
  $('resume').textContent='Back to shift';$('job-receipt').hidden=true;showOffers();$('dialog').showModal();
}
function acceptOffer(i){
  if(!licensed||!['offers','complete'].includes(mode)||$('open-offers').hidden||!offered[i])return;
  if(mode==='offers'&&openPosition)Object.assign(cab,openPosition);
  newShift([offered[i].fare],true);
}
function onRadioApproach(fare,stop){
  if(job.radio||regularSchedule||pursuit.active||stage!=='drop'||(index===fares.length-1&&!fare.kind))return;
  if(stop!==fare.drop&&fare.skill!=='train'&&!(fare.sailing&&job.reroutedAt))return;
  if(fare.skill==='film'&&job.story.shots<3)return;
  if(time<nextRadioCheck)return;
  nextRadioCheck=time+.25;
  const curbGap=Math.hypot(cab.x-stop.x,cab.z-stop.z);
  if(curbGap>110||(curbGap>2*SERVICE_RADIUS&&drivingDistance(cab,stop)>110))return;
  job.radio={x:stop.x,z:stop.z,choice:null};
  audio.booking();drawRadio();save();
}
function drawRadio(){
  const radio=mode==='drive'&&stage==='drop'?job.radio:null;
  if(radio===drawnRadio)return;
  drawnRadio=radio;
  const panel=$('cab-radio'),list=$('radio-choices'),confirmation=$('radio-confirmed');
  panel.hidden=!radio;list.replaceChildren();
  if(!radio)return;
  const booked=radioCall(radio.choice);
  $('radio-heading').textContent=booked?'Next fare booked':'Dispatch · Next fares';
  confirmation.hidden=!booked;
  if(booked){confirmation.textContent=booked.rider+' · '+booked.pickup.name;return;}
  for(const [i,{fare,meters}] of radioOffers(radio,fares[index].id,bridgeOpen).entries()){
    const button=document.createElement('button'),line=document.createElement('b'),detail=document.createElement('small');
    const key=document.createElement('span'),padKey=document.createElement('span');
    key.className='radio-key';key.textContent=String(i+1);padKey.className='radio-pad';padKey.textContent=i?'D-pad →':'D-pad ←';
    line.append(key,padKey,' · $'+fare.base+' '+(i?'rush':'local'));
    detail.textContent=fare.pickup.name+' → '+fare.drop.name+' · '+meters+' m from drop-off';
    button.type='button';button.setAttribute('aria-keyshortcuts',String(i+1));
    button.append(line,detail);button.onclick=()=>bookRadio(i);list.append(button);
  }
}
function bookRadio(i){
  if(race||search)return;
  if(mode!=='drive'||stage!=='drop'||!job.radio||job.radio.choice)return;
  const next=radioOffers(job.radio,fares[index].id,bridgeOpen)[i];
  if(!next)return;
  job.radio={...job.radio,choice:next.fare.id};drawRadio();save();
}
function insertRadio(fare){
  regularSchedule=fares;fares=fares.slice();fares[index]=fare;
}
function switchRoute(){
  if(race||search)return;
  if(mode==='drive'&&storyShift()&&!siteNav&&(stage==='drop'||fares[index].skill==='wedding')){
    cycleStop(fares[index],job.story);service=0;uiPhase='';updateTicket();save();return;
  }
  if(mode!=='drive'||!showChoice(fares[index],stage,job))return;
  job.route=job.route==='avenue'?'theater':'avenue';lastMap=-1;updateTicket();save();
}
function toast(msg,atImpact=false){$('toast').classList.toggle('impact',atImpact);$('toast').textContent=msg;$('toast').classList.add('show');toastTime=3;}
function updateTicket(){
  const fare=fares[index],p=goal(),pickup=stage==='pickup';ticketGoal=p;
  $('callStatus').textContent=fare.seconds?'EXPRESS DISPATCH':pickup?(fares===downtownFares?'DOWNTOWN DISPATCH':'DISPATCH'):'ON THE METER';$('fareNo').textContent='FARE '+String(index+1).padStart(2,'0')+' / 03';
  if(fare.skill){
    $('callStatus').textContent=fare.title;
    $('fareNo').textContent='JOB '+String((fares===downtownFares?4:1)+index).padStart(2,'0')+' / 06';
  }
  if(fare.kind){$('callStatus').textContent=regularSchedule?'RADIO BOOKING':'OPEN DISPATCH';$('fareNo').textContent=fare.kind==='rush'?'TIME CALL':'QUIET CALL';}
  $('route-switch').hidden=!showChoice(fare,stage,job);
  if(!$('route-switch').hidden){
    const avenue=job.route==='avenue';
    const harbor=fare===harborFares[2];
    const name=harbor?(avenue?'Market bypass':'Ocean Drive'):(avenue?'Meridian Boulevard':'Theater streets');
    $('route-name').textContent=name+(avenue?' · long':' · short');
    $('route-desc').textContent=avenue?'⇄ Shorter, more traffic':'⇄ Longer, open straights';
    $('route-switch').title='Switch GPS route (G or LB / L1)';
  }
  if(storyShift()){
    $('fareNo').textContent='CITY STORIES '+(index+1)+' / '+stories.length;
    const options=storyOptions(fare,job.story);
    $('route-switch').hidden=!!p.type||options.length<2||(pickup&&fare.skill!=='wedding');
    if(!$('route-switch').hidden){
      $('route-name').textContent=p.name;
      $('route-desc').textContent=fare.skill==='train'?'⇄ Change platform':'⇄ Choose another hotel';
    }
  }
  $('turn-tip').hidden=pickup;
  $('turn-tip').textContent=job.turns.length?'Clean corners '+job.turns.length+'/3 · +'+money(cornerPay(job)):'Brake, turn, accelerate · corner tips';
  if(fare.drop.finish){$('callStatus').textContent=pickup?'MOTOR CLUB':'TIMING CONTRACT';$('fareNo').textContent=fare.title;}
  $('task').textContent=p.type==='vista'?'Scenic stop':p.type?(p.type==='garage'?'Free fleet repair':'Dealership'):fare.drop.finish&&!pickup?(job.gateTime?'Pull over to collect':'Cross the timing gate'):pickup?'Pick up '+fare.rider:p===fare.via?p.action:'Drop off '+fare.rider;$('place').textContent=p.name;
  if(storyShift()&&!p.type){
    if(fare.skill==='wedding'&&p.guest)$('task').textContent='Pick up '+p.guest;
    if(!pickup&&fare.skill==='tail'&&!job.story.arrived)$('task').textContent='Follow the picture car';
    if(!pickup&&fare.skill==='film'&&job.story.shots<3)$('task').textContent='Film the Northline train';
  }
  if(p.type){$('place').textContent=p.name;$('route-switch').hidden=true;}
  if(fare.drop.finish&&pickup&&!p.type)$('task').textContent='Stage from a standstill';
  if(fare.drop.finish)$('turn-tip').hidden=true;
  $('detail').textContent=directions();
  $('express-meter').hidden=!!fare.drop.finish;
  $('job-track').hidden=true;
  $('express-label').textContent='Time bonus';
  $('express-clock').textContent=pickup&&fare.seconds?fare.seconds+' s · +'+money(fare.bonus):'';
  $('rideStatus').textContent=citation?'Citation −'+money(citation):pickup?'CAB 018':'FARE '+money(fare.base);$('total').textContent=money(total);
  updateFareClock();updateJobMeter();showJobProps(fare,p);
  $('pin-icon').textContent=p.type==='vista'?'★':p.type==='garage'?'G':p.type==='dealer'?'D':pickup?'P':p.rolling||p.finish?'➜':p===fare.via?'●':'◆';
  const beam=p.rolling||p.finish;zone.scale.set(beam?4.7:1,beam?.36:1,1);outline.scale.set(beam?4.7:1,1,beam?.36:1);
  const vertical=Math.abs(p.x-nearest(p.x))<Math.abs(p.z-roadZ(p.z));
  outline.position.set(p.x,(p.y||0)+.052,p.z);outline.rotation.y=vertical?0:Math.PI/2;zone.position.set(p.x,(p.y||0)+.042,p.z);zone.rotation.z=outline.rotation.y;
  lastMap=-1;
}
const racePicker=$('race-select');
let pickerMode;
function closeRacePicker(){
  racePicker.close();mode=pickerMode;clearControls();
}
function focusCircuit(offset){
  const buttons=[...$('race-options').children];
  buttons[(buttons.indexOf(document.activeElement)+offset+buttons.length)%buttons.length].focus();
}
function pickRace(){
  if(search)return;
  if(!['ready','paused'].includes(mode)||repairTime!==null)return;
  pickerMode=mode;mode='circuits';clearControls();
  $('race-car').textContent=cabSpecs(account.model).name+'  ·  3 rivals';
  $('race-options').replaceChildren();
  for(const course of circuits){
    const card=document.createElement('button');
    card.dataset.course=course.id;card.style.setProperty('--course',course.color);
    card.innerHTML='<canvas width="192" height="208" aria-hidden="true"></canvas><span><strong></strong><span></span><b></b><small></small></span>';
    circuitMap(card.querySelector('canvas'),course)();
    const [title,brief,stats,personal]=card.lastChild.children;
    title.textContent=course.name;brief.textContent=course.brief;
    stats.textContent=course.laps+' lap'+(course.laps>1?'s':'')+' · '+(course.finish/1000).toFixed(2)+' km · 1st $'+course.prizes[0];
    let best;
    try{best=Number(localStorage.getItem(recordKey(course,account.model)));}catch{}
    personal.textContent=best?'Best '+raceTime(best):'Set your first time';
    card.onclick=()=>{closeRacePicker();startRace(course);};
    $('race-options').append(card);
  }
  racePicker.showModal();
  $('race-options').children[race?Math.max(0,circuits.indexOf(race.course)):0].focus();
}
$('race-cancel').onclick=closeRacePicker;
racePicker.oncancel=e=>{e.preventDefault();closeRacePicker();};
function startRace(course=race.course){
  if(!race){
    if(!['ready','paused'].includes(mode)||repairTime!==null)return;
    returnMode=mode==='paused'?priorMode:mode;
    save();storeFleet();
  }
  $('foot-menu').hidden=$('hill-menu').hidden=$('find-menu').hidden=true;
  circuit??=raceSession({scene,$,cab,vehicles,world,skidMarks,debris,audio,input});
  $('dialog').close();clearControls();orbit.weight=orbit.yaw=orbit.pitch=0;
  // Temporarily lift the bridge gate without changing campaign permits.
  downtown.setOpen(bridgeOpen||course.id==='meridian'||!!course.heights);
  world.trolley=null;race=circuit.begin(course);mode='drive';document.body.classList.add('racing');
  $('pause').disabled=false;$('toast').classList.remove('show');
  lastMap=-1;paint(0,true);
}
function leaveRace(){
  if(!race)return;
  clearControls();circuit.end();race=null;mode=returnMode;downtown.setOpen(bridgeOpen);
  vehicles.wear.restore(cab,account.scars);vehicles.bodywork.restore(account.bodywork);
  document.body.classList.remove('racing');
  $('hill-menu').hidden=$('race-menu').hidden=$('race-exit').hidden=true;$('dialog').close();
  $('job-receipt').hidden=true;$('job-receipt').setAttribute('aria-label','Route bonuses');
  $('pause').disabled=mode==='ready';lastMap=-1;
  if(mode==='drive')audio.start(pursuit.active);else audio.pause(true);
  fleetHud();updateTicket();paint(0,true);
}
function finishRace(){
  const {prizes,finish,name}=race.course;
  const prize=prizes[race.place-1],record=recordKey(race.course,account.model);
  account.cash+=prize*100;
  let best=race.clock;
  try{
    localStorage.setItem(fleetKey,JSON.stringify(account));
    best=Math.min(Number(localStorage.getItem(record))||Infinity,best);
    localStorage.setItem(record,String(best));
  }catch{}
  pause();
  $('modalKicker').textContent=name.toUpperCase()+'  /  FINISH';
  $('modalTitle').textContent=['First place!','Second place','Third place','Fourth place'][race.place-1];
  $('modalText').textContent='Race time '+raceTime(race.clock)+' · Best '+raceTime(best)+' · Earned '+money(prize);
  const list=$('job-receipt'),you={name:'You',finished:race.clock,distance:finish};
  list.replaceChildren();list.hidden=false;list.setAttribute('aria-label','Positions at the finish');
  const order=[...race.cars,you].sort((a,b)=>(a.finished??Infinity)-(b.finished??Infinity)||b.distance-a.distance);
  for(const [i,racer] of order.entries()){
    const row=document.createElement('li'),gap=document.createElement('b');
    row.textContent=(i+1)+'  '+racer.name;
    gap.textContent=racer.finished?raceTime(racer.finished):Math.ceil(finish-racer.distance)+' m behind';
    row.classList.toggle('your-race',racer===you);row.append(gap);list.append(row);
  }
  $('race-menu').textContent='Choose another circuit';$('resume').textContent='Race again  →';
}
$('outfit-clue').textContent=outfitClue;
const hillPicker=$('hill-select');
function closeHill(){
  hillPicker.close();mode=pickerMode;clearControls();
}
function album(node,pictures){
  node.replaceChildren();
  for(const src of pictures)if(src){
    const img=new Image();img.src=src;img.alt='Sunset postcard';img.onclick=()=>img.classList.toggle('enlarged');node.append(img);
  }
}
function pickHill(){
  if(!['ready','paused'].includes(mode)||race||search||repairTime!==null)return;
  pickerMode=mode;mode='heights';clearControls();
  $('hill-status').textContent=licensed?'Both gates are open. Pick a drive or visit during your shift.':'Visit now. Finish Downtown to open both gates on regular shifts.';
  try{album($('hill-album'),[1,2,3].map(i=>localStorage.getItem('golden-fare.photo.'+i)));}catch{}
  hillPicker.showModal();$('hill-options').firstChild.focus();
}
for(const [i,job] of heightsJobs.entries()){
  const b=document.createElement('button');b.id='hill-'+job.id;
  b.innerHTML='<span>'+['☀','♫','♥','◒','⚑','✿'][i]+'</span><strong>'+job.title+'</strong><small>'+['Scenic drive · No timer','Violin rescue · Up to $85','Gentle turns · Up to $75','3 postcards · Up to $80','3 rivals · First place $115','Outfit clue · $45'][i]+'</small>';
  b.onclick=()=>{closeHill();if(job.id==='cup')startRace(heightsCup);else startSearch(job);};
  $('hill-options').append(b);
}
$('hill-back').onclick=closeHill;hillPicker.oncancel=e=>{e.preventDefault();closeHill();};
$('hill-start').onclick=pickHill;
$('hill-menu').onclick=()=>{
  if(search?.visit)leaveSearch();else if(race?.course.id==='heights')leaveRace();
  if(mode==='drive')pause();pickHill();
};
const footPicker=$('foot-select');
function pickFoot(){
  if(search?.foot){leaveSearch();if(mode==='drive')pause();}
  if(!['ready','paused'].includes(mode)||race||search||repairTime!==null)return;
  pickerMode=mode;mode='foot-picker';clearControls();
  $('foot-options').replaceChildren();
  for(const [i,job] of footJobs.entries()){
    const card=document.createElement('button');
    let best;
    try{best=Number(localStorage.getItem('golden-fare.foot.'+job.id));}catch{}
    card.id='foot-'+job.id;if(job.transit)card.className='trip';
    card.innerHTML='<i>'+String(i+1).padStart(2,'0')+'</i><strong>'+job.title+'</strong><span>'+job.tag+'</span><small>'+
      (job.transit&&savedTrip(job.id)?'↪ Continue trip':best?'✓ Best '+raceTime(best):'$'+job.cost+(job.transit?' + $25 tip':' + $25 bonus'))+'</small>';
    card.onclick=()=>startFoot(job);$('foot-options').append(card);
  }
  $('foot-info').textContent='Your cab stays where you park it. Come back to a door to drive again.';
  footPicker.showModal();$('foot-options').firstChild.focus();
}
function closeFoot(){
  if(mode!=='foot-picker')return;
  footPicker.close();mode=pickerMode;clearControls();
}
$('foot-start').onclick=$('foot-menu').onclick=pickFoot;
$('trip-jump').onclick=()=>{$('foot-magic').focus();$('foot-magic').scrollIntoView({block:'start'});};
$('foot-back').onclick=closeFoot;footPicker.oncancel=e=>{e.preventDefault();closeFoot();};
async function startFoot(job){
  if(mode!=='foot-picker')return;
  mode='foot-loading';$('foot-info').textContent='Setting the scene…';
  downtown.setOpen(true);
  let foot;
  try{
    foot=await footSession(job,{cab,walk,scene,world,heights,vehicles,people,audio,$,tourDisplay,roadMap,downtown,bay});
  }catch(error){
    console.error(error);downtown.setOpen(bridgeOpen);mode='foot-picker';
    $('foot-info').textContent='Could not load this mission. Please try again.';return;
  }
  mode='foot-picker';closeFoot();
  returnMode=mode==='paused'?priorMode:mode;
  save();storeFleet();
  search={foot,origin:{...cab},done:false};
  $('dialog').close();clearControls();skidMarks.clear();debris.clear();
  foot.activate(foot.m.active);foot.restore();cab.guest=true;vehicles.wear.repair(cab);vehicles.bodywork.restore();
  document.body.classList.add('seeking','errand');
  $('pause').disabled=false;$('toast').classList.remove('show');
  mode=walk.guest?'walk':'drive';lastMap=-1;audio.start(false);paint(0,true);pause();
  $('resume').textContent=foot.resumed?'Continue trip  →':'Start mission  →';
}
function finishFoot(){
  const m=search.foot.m;
  if(search.done||m.stage!=='done')return;
  search.done=true;
  const bonus=(m.transit?tip(m):m.time<=m.limit)?25:0,pay=m.cost+bonus;
  account.cash+=100*pay;
  try{
    localStorage.setItem(fleetKey,JSON.stringify(account));
    if(m.transit)localStorage.removeItem(checkpointKey(m.id));
    const record='golden-fare.foot.'+m.id;
    if(m.time<(Number(localStorage.getItem(record))||Infinity))localStorage.setItem(record,m.time);
  }catch{}
  const messages={magic:'The dove took flight!',switch:'Both cases are back with their musicians.',bay:'The captain heard his bell again!',express:'Across the Bay is on the big screen!',dog:'Pip is back with his owner!',movie:'The Last Fare is playing on the roof.',
    bus:'Luz made the ferry with her camera.',crane:'The engine is at the repair shed.',
    valet:'Three cars delivered and the last guest is home.',cable:'Mina and her violin made the show.'};
  pause();$('modalKicker').textContent='MISSION COMPLETE  /  '+raceTime(m.time);
  $('modalText').textContent=messages[m.id]+' Earned '+money(pay)+(bonus?(m.transit?' including a $25 tip.':' including the $25 time bonus.'):'.');
  $('resume').textContent='Back to fares  →';$('race-exit').hidden=true;
}
function useFoot(){
  if(mode==='walk'&&search?.foot){search.foot.use();paint(0,true);}
}
$('errand-use').onclick=()=>{if($('errand-use').dataset.keyAction==='use')useFoot();else toggleWalk();};
$('errand-pause').onclick=pause;
const inspection=$('trip-card');
function inspectTrip(short=false){
  if(mode!=='walk'||!search?.foot?.m.transit)return;
  const card=clue(search.foot.m);
  if(!card||short&&$('trip-short').hidden)return;
  if(short)search.foot.short();
  inspection.classList.toggle('montage',short);
  const [header,title,detail]=short?['Return crossing','Back to the harbor','Van returned · Take the ferry home']:card;
  $('clue-head').textContent=header;$('clue-title').textContent=title;$('clue-detail').textContent=detail;
  inspection.dataset.job=search.foot.m.id;
  mode='inspect';clearControls();inspection.showModal();
}
$('trip-inspect').onclick=()=>inspectTrip();
$('trip-view').onclick=()=>{
  if(mode==='walk'&&!$('trip-view').hidden){
    const m=search.foot.m;m.scenic=!m.scenic;paint(0,true);
  }
};
$('trip-short').onclick=()=>inspectTrip(true);
$('clue-back').onclick=()=>inspection.close();
inspection.onclose=()=>{mode='walk';clearControls();paint(0,true);};
$('trip-reset').onclick=()=>{
  const id=search.foot.m.id;
  try{localStorage.removeItem(checkpointKey(id));}catch{}
  pickFoot();$('foot-'+id).click();
};
function startSearch(visit=null){
  if(race||search||repairTime!==null||!['ready','paused'].includes(mode))return;
  const tour=visit&&visit.id!=='find'?newTour(visit):null;
  const spawn=visit?.start??cab;
  if(!tour&&!people.beginSearch(spawn,bridgeOpen)){toast('No walks available');return;}
  returnMode=mode==='paused'?priorMode:mode;
  save();storeFleet();
  search={tour,visit,origin:{...cab},spawn:{x:spawn.x,y:spawn.y,z:spawn.z,yaw:spawn.yaw},done:false};
  if(visit)downtown.setOpen(true);
  document.body.classList.toggle('touring',!!tour);
  $('open-map').disabled=!tour;
  $('map').setAttribute('aria-label','Street map with your taxi');
  $('dialog').close();mode='drive';clearControls();skidMarks.clear();debris.clear();
  Object.assign(cab,newCab(),search.spawn,{guest:true});
  vehicles.wear.repair(cab);vehicles.bodywork.restore();
  document.body.classList.add('seeking');$('pause').disabled=false;
  $('toast').classList.remove('show');lastMap=-1;paint(0,true);
  audio.start(false);pause();$('resume').textContent=tour?'Start drive  →':'Start looking  →';
}
function leaveSearch(){
  $('trip-reset').hidden=true;search.foot?.end();$('foot-menu').hidden=true;
  clearControls();people.endSearch();downtown.setOpen(bridgeOpen);tourDisplay.clear();$('photos').replaceChildren();
  document.body.classList.remove('touring');skidMarks.clear();debris.clear();
  delete cab.guest;Object.assign(cab,search.origin);search=null;mode=returnMode;
  vehicles.wear.restore(cab,account.scars);vehicles.bodywork.restore(account.bodywork);
  document.body.classList.remove('seeking');$('dialog').classList.remove('found');$('dialog').close();
  $('open-map').disabled=false;
  $('map').setAttribute('aria-label','North-up street map with route, destination and police patrols');
  $('hill-menu').hidden=$('find-menu').hidden=$('race-exit').hidden=true;$('pause').disabled=mode==='ready';
  $('toast').classList.remove('show');lastMap=-1;
  if(mode==='drive')audio.start(pursuit.active);else audio.pause(true);
  fleetHud();updateTicket();paint(0,true);
}
function tourStep(t,dt){
  const stop=progress(t,cab,dt);
  if(t.near&&input.brakingForward&&input.brake&&Math.abs(cab.speed)<1.2)input.curbHold=t.stops[t.n];
  if(t.limit&&t.time>t.limit&&t.time-dt<=t.limit){
    audio.bell();toast(t.id==='violin'?'The conductor has the violin. Finish for $35.':'Sunset! Finish your album for $45.');
  }
  if(!stop)return;
  search.spawn={x:stop.x,z:stop.z,y:stop.y,yaw:stop.yaw};
  lastMap=-1;audio.bell();
  if(t.id==='photo'){tourDisplay.clear();postcard(scene,renderer,t,stop.name);}
  if(t.id==='drive'||t.n<t.stops.length){
    toast(t.id==='photo'?'Postcard collected':t.id==='cake'?'Roses loaded · Head to the Glasshouse':stop.name);return;
  }
  const [pay,note]=reward(t);
  search.done=true;account.cash+=pay*100;
  try{localStorage.setItem(fleetKey,JSON.stringify(account));}catch{}
  pause();$('modalTitle').textContent=t.title;
  $('modalText').textContent=note+'  ·  Earned '+money(pay);album($('photos'),t.photos);
  $('resume').textContent='Back to fares  →';$('race-exit').hidden=true;
}
function sayHello(){
  if(!search||search.foot||search.tour||mode!=='drive'||search.done)return;
  const message=greeting(cab,people.searchPosition(cab,time),world.solids);
  if(message){toast(message);return;}
  search.done=true;account.cash+=searchPrize*100;
  try{localStorage.setItem(fleetKey,JSON.stringify(account));}catch{}
  audio.bell();pause();$('dialog').classList.add('found');
  $('modalTitle').textContent='You found Pippa!';
  $('modalText').textContent='“You spotted my daisy!”  ·  Earned '+money(searchPrize);
  $('resume').textContent='Back to fares  →';$('race-exit').hidden=true;
}
function begin(){
  if(mode!=='ready')return;
  save();storeFleet();
  $('story-start').hidden=true;$('open-start').hidden=true;$('express-start').hidden=true;$('downtown-start').hidden=true;audio.start(pursuit.active);mode='drive';$('start').hidden=true;$('pause').disabled=false;updateTicket();
}
function busted(){
  mode='busted';pursuit.end();service=0;lastMap=-1;
  audio.siren(Infinity,time);audio.pause(true);clearControls();skidMarks.disconnect();
  Object.assign(cab,{speed:0,vx:0,vz:0,spin:0,shock:0});
  storeFleet();
  try{localStorage.removeItem(key);}catch{}
  $('pause').disabled=true;$('toast').classList.remove('show');
  const dialog=$('dialog');
  dialog.classList.add('busted');
  $('modalKicker').textContent='SAN PALOMA POLICE  /  PURSUIT ENDED';
  $('modalTitle').textContent='BUSTED';
  $('modalText').textContent='A police cruiser hit you on '+streetAt(cab.x,cab.z)+'. Your shift is over.';
  $('resume').textContent='Start a new shift  →';
  dialog.showModal();
}
function loseShift(speed){
  if(!search){account.damage=100;storeFleet();fleetHud();}
  mode='wrecked';$('visit-dealer').hidden=true;$('route-switch').hidden=true;$('open-offers').hidden=true;if(!search){pursuit.reset();service=0;}audio.siren(Infinity,time);clearControls();skidMarks.disconnect();
  vehicles.root.position.set(cab.x,cab.y,cab.z);vehicles.root.rotation.y=-cab.yaw;
  wreck=explodeCab(scene,vehicles.root);wreckTime=0;
  Object.assign(cab,{speed:0,vx:0,vz:0,spin:0,shock:0});
  zone.visible=outline.visible=false;lastMap=-1;
  if(search){audio.explosion();return;}
  try{localStorage.removeItem(key);}catch{}
  audio.explosion();
  $('pause').disabled=true;$('toast').classList.remove('show');
  $('callStatus').textContent='OFF DUTY';$('task').textContent='Shift ended';$('place').textContent='Cab totaled';
  $('rideStatus').textContent='CAB 018';$('detail').textContent='Heavy impact at '+Math.round(speed*2.23694)+' mph.';
  $('modalKicker').textContent='SAN PALOMA CAB CO.  /  INCIDENT REPORT';
  $('modalTitle').textContent='Cab totaled';
  $('modalText').textContent='Impact at '+Math.round(speed*2.23694)+' mph. Your shift is over.';
  $('story-shift').hidden=true;$('job-receipt').hidden=true;$('express-shift').hidden=true;$('downtown-shift').hidden=true;$('resume').textContent='Start a new shift  →';
}
function pause(){
  if(mode==='paused'){resume();return;}
  if(mode!=='drive'&&mode!=='ready'&&!(mode==='walk'&&search?.foot))return;
  $('modalKicker').textContent='SAN PALOMA CAB CO.';skidMarks.disconnect();$('story-shift').hidden=true;$('job-receipt').hidden=true;$('express-shift').hidden=true;$('downtown-shift').hidden=true;priorMode=mode;mode='paused';clearControls();audio.pause(true);
  $('modalTitle').textContent='Shift paused';$('modalText').textContent='Your cab and fare will be here when you return.';$('resume').textContent='Resume shift  →';
  $('studio-menu').hidden=!!race||!!(search&&!search.visit?.studio)||repairTime!==null;
  $('race-menu').hidden=!!search||repairTime!==null;$('race-exit').hidden=!race&&!search;
  $('find-menu').hidden=!!(race||search)||repairTime!==null;
  $('hill-menu').hidden=$('find-menu').hidden&&!(search?.visit||race?.course.id==='heights');
  if(search?.visit?.studio)$('hill-menu').hidden=true;
  $('hill-menu').textContent=search||race?'Choose another Heights drive':'✦ Paloma Heights';
  if(search){
    $('modalKicker').textContent='CITY SEARCH  /  $'+searchPrize+' REWARD';
    $('modalTitle').textContent='Find Pippa';
    $('modalText').textContent=outfitClue+' Look for her walking. Stop beside her and tap Say hello or honk (H / L3). Take your time.';
    $('resume').textContent='Keep looking  →';
  }
  if(search?.tour){
    $('modalKicker').textContent=search.visit?.studio?'LANTERN KEY  /  DISTRICT 04':'PALOMA HEIGHTS  /  DISTRICT 03';
    $('modalTitle').textContent=search.tour.title;
    $('modalText').textContent=search.tour.detail;
    $('resume').textContent='Keep driving  →';
  }
  $('trip-reset').hidden=!search?.foot?.m.transit||search.done;
  $('foot-menu').hidden=!!race||!!(search&&!search.foot)||repairTime!==null;
  $('foot-menu').textContent=search?.foot?'Choose another foot mission':'On foot · 10 missions';
  if(search?.foot){
    const m=search.foot.m;
    $('modalKicker').textContent='ON FOOT  /  $'+m.cost+(m.transit?' + $25 TIP':' + $25 WITHIN '+raceTime(m.limit));
    $('modalTitle').textContent=m.title;
    $('modalText').textContent=m.detail+' F at a door to board or step out. E to interact. R recovers the vehicle. '+(m.transit?'I to inspect clues. V for a scenic view aboard. R on foot returns to the last handoff.':'The clock only affects the bonus.');
    $('resume').textContent='Continue mission  →';
  }
  $('race-menu').textContent=race?'Restart or change circuit':'City races';
  if(race){
    $('modalTitle').textContent='Race paused';$('resume').textContent='Resume race  →';
    $('modalKicker').textContent=race.course.name.toUpperCase();
    $('modalText').textContent='Follow the arrows and brake on gold. R returns you to the last checkpoint.';
  }
  $('dialog').showModal();
}
function resume(){
  $('foot-menu').hidden=true;
  if(search?.done){leaveSearch();return;}
  $('hill-menu').hidden=$('find-menu').hidden=true;
  if(race?.done){startRace();return;}
  $('race-menu').hidden=$('race-exit').hidden=true;
  if(mode==='offers'){mode='ready';$('dialog').close();$('open-offers').hidden=true;return;}
  if((mode==='wrecked'||mode==='busted')&&$('dialog').open){newShift(regularSchedule??fares);return;}
  if(mode==='complete'){if(!returnFromContract())newShift();return;}
  if(mode!=='paused')return;pad.suspend();mode=priorMode;$('dialog').close();if(mode==='drive'||mode==='walk')audio.pause(false);
}
function returnFromContract(){
  const previous=parkedShift();
  if(!fares[index].drop.finish||!previous)return false;
  if(mode==='shop')leaveShop();
  const position={x:cab.x,z:cab.z,y:cab.y,yaw:cab.yaw};
  try{localStorage.setItem(key,previous);localStorage.removeItem(parkedShiftKey);}catch{return false;}
  regularSchedule=null;fares=harborFares;siteNav=null;paidJobs=[];restore();Object.assign(cab,position);
  siteNav=null;service=0;uiPhase='';mode='drive';$('dialog').close();$('open-offers').hidden=true;
  audio.pause(false);save();updateTicket();paint(0,true);return true;
}
function newShift(nextFares=harborFares,keepPosition=false){
  endLook(true);orbit.active=false;orbit.weight=orbit.yaw=orbit.pitch=0;
  if(!nextFares[0].drop.finish){try{localStorage.removeItem(parkedShiftKey);}catch{}}
  $('visit-dealer').hidden=true;pad.suspend();
  const start=keepPosition?{x:cab.x,z:cab.z,y:cab.y,yaw:cab.yaw}:nextFares===downtownFares?{x:77.8,z:-88,yaw:0}:nextFares[0].seconds?{x:6.9,z:135,yaw:0}:{};
  $('story-shift').hidden=true;storyTrain=null;
  tripId=crypto.randomUUID();siteNav=null;repairTime=null;bayHold=0;regularSchedule=null;fares=nextFares;$('open-offers').hidden=true;$('downtown-shift').hidden=true;
  pursuit.reset();audio.siren(Infinity,time);
  wreck?.dispose();otherWreck?.dispose();wreck=otherWreck=null;zone.visible=outline.visible=true;
  skidMarks.clear();vehicles?.wear.reset();debris.clear();Object.assign(cab,newCab(),start,{model:account.model});vehicles?.wear.restore(cab,account.scars);vehicles?.bodywork.restore(account.bodywork);job=freshJob();paidJobs=[];total=0;elapsedFare=0;citation=0;index=0;stage='pickup';hits=0;service=0;followYaw=0;mode='ready';
  if(storyShift())job.story=newStory(fares[index]);
  save();
  $('dialog').close();$('dialog').classList.remove('busted');$('start').hidden=false;$('start').textContent='Start shift';toastTime=0;$('toast').classList.remove('show');$('toast').textContent='';
  uiPhase='';updateTicket();begin();paint(0,true);
}
function serviceStop(dt){
  const fare=fares[index];
  if(storyShift()&&!siteNav&&(stage==='drop'||fare.skill==='wedding')){
    const previous=missionStop();nearbyChoice(fare,job.story,cab,elapsedFare);
    if(previous!==missionStop()){uiPhase='';service=0;updateTicket();}
  }
  const p=goal(),near=Math.hypot(cab.x-p.x,cab.z-p.z)<SERVICE_RADIUS,slow=Math.abs(cab.speed)<1.2;
  if(p.type==='vista'&&near&&slow){toast(p.name+' · Back to your fare');setDestination(null);return;}
  if(p.type){service=0;return;}
  if(fare.drop.finish&&stage==='drop'){
    if(!job.gateTime){
      const cross= p.finish==='east'?cab.x>=p.x&&cab.x<=p.x+7&&Math.abs(cab.z-p.z)<9: cab.z<=p.z&&cab.z>=p.z-7&&Math.abs(cab.x-p.x)<9;
      if(!cross)return;
      job.gateTime=elapsedFare;audio.bell();toast('Time logged · Pull over safely');updateTicket();save();
    }
  }
  onRadioApproach(fare,p);
  if(p.rolling){
    if(cab.speed>1&&Math.abs(cab.z-p.z)<2&&Math.abs(cab.x-p.x)<8.6){
      job.viaDone=true;job.bridgeTake=cab.nitroCycle>NITRO_RECHARGE&&cab.speed>=70*.44704;
      audio.bell();toast(job.bridgeTake?'Fast signal captured · +$24':p.done);
      uiPhase='';updateTicket();save();
    }
    return;
  }
  const needsTake=stage==='drop'&&fare.skill==='record'&&job.recorded<6;
  const storyWait=stage==='drop'&&(fare.skill==='tail'&&!job.story.arrived||
    fare.skill==='film'&&job.story.shots<3||
    fare.skill==='train'&&elapsedFare<(job.story.selected===0?26:57));
  const blocked=(pursuit.active||needsTake||storyWait)&&stage==='drop';
  service=(near||job.gateTime)&&slow&&!blocked?service+dt:0;
  // Once a forward stop enters the bay, the service pedal can hold it there
  // through boarding. Releasing the pedal restores its usual reverse action.
  const heldStop=input.curbHold;
  if(heldStop&&Math.hypot(cab.x-heldStop.x,cab.z-heldStop.z)>=SERVICE_RADIUS){
    input.curbHold=false;input.brakingForward=false;
  }
  if(near&&slow&&input.brake&&input.brakingForward)input.curbHold=p;
  const phase=near?(blocked?(pursuit.active?'pursued':storyWait?'objective':'recording'):slow?'servicing':'brake'):'';
  if(phase!==uiPhase){
    uiPhase=phase;
    $('detail').textContent=phase==='pursued'?'Lose the police before the handoff.':phase==='recording'?'Keep driving at 10–25 mph for six quiet seconds.':phase==='objective'?(fare.skill==='train'?'Wait here for the train doors.':directions()):phase==='servicing'?(p===fare.via?p.action+'…':waitingGuest()?'Passenger boarding…':'Passenger stepping out…'):phase==='brake'?'Brake to a stop in the marked bay.':directions();
  }
  if(service<1.05)return;
  service=0;uiPhase='';audio.bell();
  if(p===fare.via){
    job.viaDone=true;toast(p.done);updateTicket();save();return;
  }
  if(fare.skill==='wedding'&&p.guest&&stage==='drop'){
    collectGuest(job.story,cab);toast(p.guest+' aboard');updateTicket();save();return;
  }
  if(stage==='pickup'){
    const story=job.story;
    tripId=crypto.randomUUID();stage='drop';job=freshJob();elapsedFare=0;hits=0;
    if(story){job.story=story;if(fare.skill==='wedding')collectGuest(story,cab);}
    toast((p.guest??fare.rider)+' is aboard');
  }
  else{
    if(missedFerry(fare,job,elapsedFare)){
      job.reroutedAt=elapsedFare;toast('Ferry departed · Catch it at West Quay');updateTicket();save();return;
    }
    const skillTip=cornerPay(job);
    const tip=fare.drop.finish?0:Math.max(0,Math.round(fare.base*(.27-.085*hits)*100)/100),bonus=storyShift()?storyBonus(fare,job.story,hits):fare.skill?jobAward(fare,job,elapsedFare,hits,citation):expressBonus(fare,elapsedFare,hits),pay=fare.base+tip+skillTip+bonus-citation;total=Math.round((total+pay)*100)/100;
    payAccount(account,tripId,pay);repairCab();
    if(fare.skill&&!regularSchedule)paidJobs.push({title:fare.title,bonus,corner:skillTip});
    const booked=radioCall(job.radio?.choice);
    if(index===fares.length-1){
      if(fares===harborFares){
        bridgeOpen=true;downtown.setOpen(true);
        try{localStorage.setItem(permitKey,'open');}catch{}
      }
      if(fare.kind)lastCall=fare.id;
      if(fares===downtownFares||fare.kind)storeLicense();
      const bestKey=storyShift()?'golden-fare.stories.best':fare.drop.finish?'golden-fare.gt.best':fare.kind?'golden-fare.open.best':fare.seconds?(fares===bridgeExpress?'golden-fare.bridge-express.best':'golden-fare.express.best'):'golden-fare.best';
      let best=total;try{best=Math.max(total,Number(localStorage.getItem(bestKey)||0));localStorage.setItem(bestKey,String(best));if(!booked)localStorage.removeItem(key);}catch{}
      if(booked&&fare.kind){
        fares=[booked];total=0;paidJobs=[];nextPickup('Fare paid '+money(pay)+' · Next pickup: '+booked.pickup.name);return;
      }
      mode='complete';$('route-switch').hidden=true;clearControls();audio.pause(true);$('total').textContent=money(total);
      $('modalKicker').textContent='SAN PALOMA CAB CO.  /  SHIFT RECEIPT';
      $('modalTitle').textContent=fare.seconds?'Express shift complete':'Shift complete';
      $('modalText').textContent='Three passengers delivered. You earned '+money(total)+'. Best shift '+money(best)+'.';
      const ledger=$('job-receipt');ledger.hidden=!fare.skill;ledger.replaceChildren();
      if(fare.skill){
        for(const v of paidJobs){
          const row=document.createElement('li'),amount=document.createElement('b');
          amount.textContent='+'+money(v.bonus)+(v.corner?' · corners +'+money(v.corner):'');row.append(v.title,amount);ledger.append(row);
        }
        $('modalKicker').textContent=fares===harborFares?'CHAPTER 1 / HARBOR':'CHAPTER 2 / DOWNTOWN';
        $('modalTitle').textContent=fares===harborFares?'Harbor shift complete':'Live from the Orpheum';
        $('modalText').textContent=(fares===harborFares?'Wardrobe made the call. ':'Imani takes the stage. Both gates to Paloma Heights are open! ')+
          'Shift pay '+money(total)+', including the route bonuses below.';
      }
      if(storyShift()){
        $('modalKicker').textContent='CITY STORIES / SHIFT RECEIPT';$('modalTitle').textContent='Rematch won';
        $('modalText').textContent='Six bookings completed. You beat Val to the stage door and earned '+money(total)+'.';
      }
      if(fare.kind){
        $('modalKicker').textContent='OPEN DISPATCH / FARE RECEIPT';$('modalTitle').textContent='Fare paid';
        $('modalText').textContent=fare.rider+' delivered. You earned '+money(pay)+'. Choose your next call.';
      }
      if(fare.drop.finish){
        $('modalTitle').textContent='Timing contract complete';$('modalText').textContent=job.gateTime.toFixed(2)+' s at the beam · Paid '+money(pay)+' into your wallet.';
      }
      if(fare.seconds&&!fare.drop.finish)$('modalText').textContent+=' Final run '+elapsedFare.toFixed(1)+' s · time bonus '+money(bonus)+'.';
      if(citation)$('modalText').textContent+=' Citation deducted: '+money(citation)+'.';
      if(fares===harborFares)$('modalText').textContent+=' Meridian Bridge is open. Downtown dispatch has three new fares.';
      $('story-shift').hidden=!bridgeOpen;$('express-shift').hidden=false;$('downtown-shift').hidden=!bridgeOpen;$('downtown-shift').textContent=fares===downtownFares?'Drive downtown again  →':'Take downtown dispatch  →';
      if(licensed)showOffers();
      $('resume').textContent=fare.drop.finish&&parkedShift()?'Resume previous shift':'Drive the harbor shift';$('dialog').showModal();
      return;
    }
    let message='Fare paid '+money(pay)+(fare.seconds?' · Time bonus '+money(bonus):' · Route bonus '+money(bonus))+
      (skillTip?' · Corners +'+money(skillTip):'')+(citation?' · Citation −'+money(citation):'');
    if(booked){
      insertRadio(booked);message='Fare paid '+money(pay)+' · Next pickup: '+booked.pickup.name;
    }else{
      if(regularSchedule){fares=regularSchedule;regularSchedule=null;}
      index++;
    }
    nextPickup(message);return;
  }
  updateTicket();save();
}
function nextPickup(message){
  job=freshJob();stage='pickup';elapsedFare=citation=hits=service=0;siteNav=null;storyTrain=null;
  if(storyShift())job.story=newStory(fares[index]);
  lastMap=-1;uiPhase='';updateTicket();drawRadio();save();toast(message);
}
function readInput(){
  // A capture released before the control's next touch move may have no
  // lostpointercapture event. Retire just that finger on the next input tick.
  for(const [id,button] of touchOwners)if(!button.hasPointerCapture(id)){
    releaseKey(button.dataset.key,id);touchOwners.delete(id);
  }
  const wasBraking=pad.state.brake;
  const p=windowActive&&!document.hidden ? pad.poll() : pad.state;
  if(!pad.connected)showPadHints(false);
  else if(p.active&&!keys.size)showPadHints(true);
  if(mode==='circuits'){
    if(p.back||p.menu)closeRacePicker();
    else if(p.offerOne||p.offerTwo)focusCircuit(p.offerTwo?1:-1);
    else if(p.confirm)document.activeElement.click();
    return;
  }
  if(mode==='heights'){
    const list=[...$('hill-options').children];
    if(p.menu||p.back)closeHill();
    else if(p.confirm)document.activeElement.click();
    else if(p.offerOne||p.offerTwo)list[(list.indexOf(document.activeElement)+list.length+(p.offerTwo?1:-1))%list.length].focus();
    return;
  }
  if(mode==='paused'&&p.map&&!search&&!race){pickHill();return;}
  if(mode==='map'){
    if(p.map||p.back||p.menu)closeCityMap();
    else if(p.offerOne||p.offerTwo)atlas.move(p.offerTwo?1:-1);
    else if(p.confirm)atlas.confirm();
    return;
  }
  if(mode==='drive'&&(p.offerOne||p.offerTwo))bookRadio(p.offerTwo?1:0);
  if((p.offerOne||p.offerTwo)&&!$('open-offers').hidden){acceptOffer(p.offerTwo?1:0);return;}
  if(p.confirm&&!$('open-offers').hidden&&document.activeElement?.classList.contains('offer')){
    document.activeElement.click();return;
  }
  if(p.route&&mode==='drive')switchRoute();
  if(p.route&&mode==='ready')browseOffers();
  if(mode==='shop'){
    const buttons=[...$('showroom').querySelectorAll('button:not(:disabled):not([hidden])')];
    if(p.back)leaveShop();
    else if(p.offerOne||p.offerTwo){const at=buttons.indexOf(document.activeElement);buttons[(at+(p.offerTwo?1:-1)+buttons.length)%buttons.length].focus();}
    else if(p.confirm)document.activeElement?.click();
    return;
  }
  if(p.map&&(mode==='drive'||mode==='ready')){if(mode==='drive'&&!$('visit-dealer').hidden)enterShop();else openCityMap();return;}
  if(p.back&&mode==='offers'){resume();return;}
  if(mode==='paused'&&p.back&&search){leaveSearch();return;}
  if(mode==='paused'&&p.alternate&&!race&&!search){startSearch();return;}
  if(mode==='paused'&&p.express&&repairTime===null){pickRace();return;}
  if(mode==='paused'&&p.back&&race){leaveRace();return;}
  if(p.back&&(mode==='paused'||mode==='complete'||((mode==='wrecked'||mode==='busted')&&$('dialog').open))){$('dialog').querySelector('a').click();return;}
  if(p.menu&&(mode==='drive'||mode==='paused'||mode==='ready'))pause();
  else if((mode==='wrecked'||mode==='busted')&&p.confirm&&$('dialog').open)resume();
  else if(mode==='complete'){
    if(p.nitro&&bridgeOpen)newShift(stories,true);
    else if(p.express)newShift(expressDispatch());
    else if(p.confirm){if(!returnFromContract())newShift(bridgeOpen?downtownFares:harborFares,bridgeOpen);}
    else if(p.alternate)newShift();
  }else if(mode==='paused'&&p.confirm)resume();
  else if(mode==='ready'){
    if(p.nitro&&!$('story-start').hidden)newShift(stories,true);
    else if(p.express&&!$('express-start').hidden)newShift(expressDispatch());
    else if(p.alternate&&!$('downtown-start').hidden)newShift(downtownFares);
    else if(p.confirm||p.gas){
      if(p.confirm)pad.consumeConfirm();
      begin();
    }
  }else if(mode==='drive'&&p.alternate)recoverCab();
  else if(mode==='drive'&&p.nitro)fireNitro();
  // A menu action above may have suspended the sampled pedals.
  updateHorn();
  const controls=pad.state;
  const keyBrake=keys.has('KeyS')||keys.has('ArrowDown');
  if(controls.brake&&!wasBraking&&!keyBrake)input.brakingForward=cab.speed>0;
  input.gas=keys.has('KeyW')||keys.has('ArrowUp')||controls.gas;
  input.brake=keyBrake||controls.brake;
  const left=keys.has('KeyA')||keys.has('ArrowLeft'),right=keys.has('KeyD')||keys.has('ArrowRight');
  input.left=left||(!right&&Math.max(0,-controls.steer));input.right=right||(!left&&Math.max(0,controls.steer));
  input.hand=keys.has('Space')||controls.hand;
  if(!input.brake){input.curbHold=false;input.brakingForward=false;}
}
function failBooking(message){
  const f=fares[index],variant=f.skill==='tail'?1-job.story.variant:0;
  stage='pickup';job=freshJob();elapsedFare=hits=citation=service=0;uiPhase='';storyTrain=null;
  if(storyShift())job.story=newStory(f,variant);
  siteNav=null;updateTicket();save();toast(message+' · Return to pickup');
}
function step(dt){
  if(mode==='wrecked'){
    if(otherWreck&&wreckTime<secondFlashDelay&&wreckTime+dt>=secondFlashDelay)audio.explosion();
    wreckTime+=dt;wreck.step(dt);otherWreck?.step(dt);debris.step(dt);
    if(search&&wreckTime>=2.35){
      wreck.dispose();otherWreck?.dispose();wreck=otherWreck=null;
      Object.assign(cab,newCab(),search.spawn,{guest:true});
      mode='drive';audio.start(false);paint(0,true);toast(search.tour?'Back on the road':'Back on the road · Keep looking');
      return;
    }
    if(wreckTime>=2.35&&!$('dialog').open){audio.pause(true);$('dialog').showModal();}
    return;
  }
  if(mode!=='drive'&&mode!=='ready')return;
  debris.step(dt);
  if(race){
    const event=circuit.step(dt,time+3+race.clock);
    if(event==='recovered')paint(0,true);
    if(event==='finished')finishRace();
    return;
  }
  if(search?.foot){
    search.foot.step(dt,input,scatterDebris);finishFoot();return;
  }
  time+=dt;
  const actor=!search&&storyShift()?job.story?.car:null;
  if(actor)movingBodies[allCars.length+1]=actor;
  else movingBodies.length=allCars.length+1;
  traffic.update(dt,time,cab,bridgeOpen,search?[]:actor?[...pursuit.units,actor]:pursuit.units);
  for(const parked of parkedCars)stepParked(parked,dt);
  const previousHits=hits;
  const startingDamage=account.damage;
  const contact=strength=>{if(search){audio.bump();return;}if(mode==='drive'&&account.damage===startingDamage)damageCab(Math.max(1,strength*.75));audio.bump();if(stage==='drop'&&strength>4){hits++;toast('Rough ride  ·  tip reduced',true);}};
  if(mode==='drive'){
    if(!search&&stage==='drop'&&!job.gateTime){
      elapsedFare+=dt;
      if(elapsedFare>fares[index].deadline+1e-8){
        failBooking('Time expired · No fare paid');return;
      }
    }
    const fare=fares[index],s=job.story;
    if(!search)storyTrain=null;
    if(!search&&stage==='drop'&&s){
      if(actor)advanceCar(fare,s,dt,movingBodies);
      if(fare.skill==='race'&&s.parkTime>=1.05){failBooking('Val reached the stage door first');return;}
      if(fare.skill==='tail'){
        const arrived=s.arrived,failed=tailStep(s,cab,dt,world.solids,tallVehicles);
        if(failed){failBooking(failed);return;}
        if(!arrived&&s.arrived){toast('Film set found · Drop off Kit');updateTicket();save();}
      }
      if(fare.skill==='train'||fare.skill==='film')storyTrain=downtown.storyRail(fare.skill,elapsedFare);
      if(fare.skill==='train'&&!s.eastClosed&&elapsedFare>34){
        s.eastClosed=true;
        if(s.selected===0){s.selected=1;service=0;toast('East doors closed · Catch it at Northline');}
        updateTicket();save();
      }
      if(fare.skill==='film'&&storyTrain.terminal&&s.shots<3){failBooking('Train reached the terminal before wrap');return;}
    }
    if(repairTime!==null){
      repairTime+=dt;
      if(repairTime>=6){
        repairTime=null;siteNav=null;repairCab();
        Object.assign(cab,{shock:0,spin:0,scrub:0,contacts:0});updateTicket();save();audio.bell();toast('As good as new · No charge');
      }
      return;
    }
    const previousX=cab.x,previousZ=cab.z,previousContacts=cab.contacts;
    if(!search)pursuit.move(dt,allCars,cab);
    const violin=search?.tour?.id==='violin';
    world.trolley=inHeights(cab.x,cab.z)?tramAt(violin?search.tour.time:time,violin):null;
    if(world.trolley&&time-lastTrolleyBell>9&&Math.hypot(cab.x-world.trolley.x,cab.z-world.trolley.z)<25){
      lastTrolleyBell=time;audio.trolley();
    }
    let struck=null;
    const crashSpeed=drive(cab,input,dt,world,contact,scatterDebris,search?0:account.damage)
      ||solveVehicles(search?guestBodies:movingBodies,cab,world.solids,contact,scatterDebris,car=>{
        otherWreck=vehicles.wreckCar(car,car===actor?fares[index].skill:null);
      },(officer,caught)=>{if(caught)busted();else struck=officer;});
    if(mode==='busted')return;
    if(crashSpeed){loseShift(crashSpeed);return;}
    skidMarks.update(cab,input,time,previousX,previousZ);
    if(search){
      if(search.tour)tourStep(search.tour,dt);
      toastTime-=dt;if(toastTime<=0)$('toast').classList.remove('show');
      return;
    }
    const wasPursued=pursuit.active,wasAboard=stage==='drop';
    const outcome=pursuit.observe(dt,cab,world.solids,bridgeOpen,tallVehicles,struck);
    if(struck&&!wasPursued)toast('Police car hit · Pursuit started',true);
    if(wasPursued!==pursuit.active){lastMap=-1;audio.score(pursuit.active);}
    const searching=pursuit.active&&pursuit.unseen>.35;
    audio.search(searching,searching?streetAt(pursuit.lastSeen.x,pursuit.lastSeen.z):null);
    if(outcome==='escaped')toast('Police lost');
    if(stage==='drop'){
      if(fare.skill==='film'){
        const shots=s.shots;filmStep(s,cab,storyTrain,dt,cab.contacts!==previousContacts||hits>previousHits);
        if(s.shots!==shots){audio.bell();toast(s.shots===3?'That’s a wrap · Park at the cutting room':'Shot '+s.shots+' saved');updateTicket();save();}
      }
      const recorded=job.recorded;
      trackJob(fares[index],job,cab,dt,pursuit.active||wasPursued,hits>previousHits);
      if(recorded<6&&job.recorded>=6){toast('Street recording saved · Take Theo to Northline');audio.bell();uiPhase='take saved';save();}
    }
    if(wasPursued!==pursuit.active||hits>previousHits)save();
    if(!parkService(dt))serviceStop(dt);
    people?.updatePassenger(cab,time,dt,goal(),waitingGuest()&&!siteNav,service,cast());
    const touchedPerson=people?.contacts(cab,previousX,previousZ,time,service,audio.reaction);
    if(wasAboard&&mode==='drive'&&stage==='drop'){
      const turn=cornerTip(job,cab,input,dt,touchedPerson||cab.contacts!==previousContacts||hits>previousHits);
      if(turn){$('turn-tip').textContent='Clean corners '+turn+'/3 · +'+money(cornerPay(job));toast('Clean corner · tip now +'+money(cornerPay(job)));save();}
    }
  }else solveVehicles(allCars,null,world.solids,contact,scatterDebris);
  toastTime-=dt;if(toastTime<=0)$('toast').classList.remove('show');
}
// Clip the boom against the actual vehicle outlines and the expanded corner of
// each fixed footprint. A wall parallel to the line of sight leaves it clear.
function inspectionRadius(dx,dz,radius){
  const margin=.48;
  function clip(points){
    let entry=0,exit=radius;
    for(let i=0;i<points.length;i++){
      const [ax,az]=points[i],[bx,bz]=points[(i+1)%points.length];
      const nx=bz-az,nz=ax-bx;
      const start=(cab.x-ax)*nx+(cab.z-az)*nz-margin*Math.hypot(nx,nz);
      const velocity=dx*nx+dz*nz;
      if(Math.abs(velocity)<1e-8){if(start>0)return;continue;}
      const boundary=-start/velocity;
      if(velocity<0)entry=Math.max(entry,boundary);
      else exit=Math.min(exit,boundary);
      if(entry>exit)return;
    }
    radius=Math.min(radius,entry);
  }
  for(const b of streetSolids(world.solids,cab.x,cab.z,radius+margin)){
    const left=b.x-b.w/2,right=b.x+b.w/2,front=b.z-b.d/2,back=b.z+b.d/2;
    if(cab.x+radius+margin<left||cab.x-radius-margin>right||cab.z+radius+margin<front||cab.z-radius-margin>back)continue;
    clip([[left,front],[right,front],[right,back],[left,back]]);
  }
  for(const car of race?race.cars:allCars){
    const reach=radius+(car.line?6.7:3.8);
    if(Math.abs(car.x-cab.x)<reach && Math.abs(car.z-cab.z)<reach)clip(vehiclePolygon(car));
  }
  return radius;
}
function inspectCab(dt,chaseAngle,chaseRadius,height){
  if(orbit.pointer!==null&&Math.abs(cab.speed)>.45&&!view.hasPointerCapture(orbit.pointer))endLook(true);
  if(orbit.pointer===null&&Math.abs(cab.speed)>.45)orbit.returning=true;
  const sweepRate=T.MathUtils.lerp(1.85,3.8,T.MathUtils.smoothstep(camera.aspect,.48,1.40));
  const lastDegrees=(1-T.MathUtils.smoothstep(camera.aspect,.49,1.05))*(1-T.MathUtils.smoothstep(Math.max(orbit.weight,Math.abs(orbit.yaw)),.012,.075));
  const returnRate=T.MathUtils.lerp(sweepRate,6.5,lastDegrees);
  const ease=1-Math.exp(-(orbit.returning?returnRate:18)*dt);
  const gap=(orbit.returning?0:orbit.targetYaw)-orbit.yaw;
  orbit.yaw+=Math.atan2(Math.sin(gap),Math.cos(gap))*ease;
  orbit.pitch+=((orbit.returning?0:orbit.targetPitch)-orbit.pitch)*ease;
  orbit.weight+=((orbit.returning?0:1)-orbit.weight)*ease;

  // A coach or delivery van may change the automatic shoulder while the
  // driver is looking at a building. Hold the chosen camera bearing; the
  // obstruction test below still retracts the boom around moving vehicles.
  const offset=Math.atan2(Math.sin(chaseAngle-followYaw),Math.cos(chaseAngle-followYaw));
  const difference=Math.atan2(Math.sin(orbit.baseOffset-offset),Math.cos(orbit.baseOffset-offset));
  orbit.currentOffset=offset+difference*(orbit.returning?orbit.weight:1);
  chaseAngle=followYaw+orbit.currentOffset;
  const angle=chaseAngle+orbit.yaw,dx=-Math.sin(angle),dz=Math.cos(angle);
  const side=Math.abs(Math.sin(angle-cab.yaw));
  const inspectDistance=Math.max(5.6,(1.55+1.55*side)*1.85/camera.aspect);
  const desired=T.MathUtils.lerp(chaseRadius,inspectDistance,orbit.weight);
  const blocked=desired-inspectionRadius(dx,dz,desired);
  // A narrow post first intersects a swinging boom at its outer tip. Look
  // ahead along the release arc, so the eye approaches that contour smoothly.
  let approaching=blocked;
  if(orbit.returning&&Math.abs(orbit.yaw)>.008){
    for(const horizon of [.04,.08,.12,.18,.26,.36]){
      const decay=Math.exp(-returnRate*horizon),a=chaseAngle+orbit.yaw*decay;
      const future=T.MathUtils.lerp(chaseRadius,inspectDistance,orbit.weight*decay);
      const loss=future-inspectionRadius(-Math.sin(a),Math.cos(a),future);
      approaching=Math.max(approaching,loss-12*horizon);
    }
  }
  const contraction=T.MathUtils.damp(orbit.shortfall,approaching,approaching>orbit.shortfall?20:5,dt);
  orbit.shortfall=Math.max(blocked,contraction);
  const radius=Math.max(0,desired-orbit.shortfall);

  // The angle can settle while a car or a curb post still shortens the boom.
  // Hand back to the stock camera only when the two eye positions coincide.
  if(orbit.returning&&orbit.weight<.0005&&Math.abs(Math.sin(orbit.yaw/2))*2<.001
    &&Math.abs(chaseRadius-radius)<.004){
    orbit.active=false;orbit.weight=orbit.yaw=orbit.pitch=0;return;
  }
  const room=T.MathUtils.smoothstep(radius,1.8,4.8);
  const eyeHeight=T.MathUtils.lerp(height,clamp(2.05-orbit.pitch*4.2,.82,5.6),orbit.weight);
  camera.position.set(cab.x+dx*radius,Math.max(eyeHeight,3.65*(1-room))+cab.shock*.065,cab.z+dz*radius);
  const framing=Math.max(orbit.weight,clamp((chaseRadius-radius)/4,0,1));
  look.x=T.MathUtils.lerp(look.x,cab.x,framing);
  look.z=T.MathUtils.lerp(look.z,cab.z,framing);
  // An intentionally parked inspection can look up to the station clock.
  // At driving speed a tall display gives the cab and pedal cluster more room.
  const narrowDrive=(1-T.MathUtils.smoothstep(camera.aspect,.4,1.05))*T.MathUtils.smoothstep(Math.abs(cab.speed),.12,.86);
  look.y=T.MathUtils.lerp(look.y,1.02+radius*Math.tan(Math.max(0,orbit.pitch))*(1-narrowDrive),framing);
}
function chase(dt,snap=false){
  const ready=mode==='ready'||(mode==='paused'&&priorMode==='ready');
  dispatchFraming+=((ready?1:0)-dispatchFraming)*(snap?1:1-Math.exp(-3.5*dt));
  const delta=Math.atan2(Math.sin(cab.yaw-followYaw),Math.cos(cab.yaw-followYaw));
  const rush=T.MathUtils.smoothstep(Math.abs(cab.speed),29,44.704);
  followYaw+=delta*(snap?1:1-Math.exp(-(ready?3.5:5.8-1.8*rush)*dt));
  const grid=race?clamp((.87-camera.aspect)*3,0,1)*clamp(1-race.clock/2,0,1):0;
  const elevated=T.MathUtils.smoothstep(cab.y||0,0,5),summitFraming=T.MathUtils.smoothstep(cab.x,473,508);
  const v=Math.abs(cab.speed),dist=7.25+elevated*(1.25+1.36*summitFraming)+4*grid+v*.074+.9*rush+dispatchFraming*.85+Math.max(0,.86-camera.aspect)*3.6;
  const fx=Math.sin(followYaw),fz=-Math.cos(followYaw);
  const sideAngle=dispatchFraming*clamp((camera.aspect-.43)*.37,0,.5);
  cameraGoal.set(cab.x-Math.sin(followYaw+sideAngle)*dist,3.63+v*.022,cab.z+Math.cos(followYaw+sideAngle)*dist);
  // Clip the boom at solid walls when reversing out of an alley.
  const dx=cameraGoal.x-cab.x,dz=cameraGoal.z-cab.z;
  let clear=1;
  for(const b of world.solids){
    if(b.w<3||Math.abs(b.x-cab.x)>b.w/2+dist||Math.abs(b.z-cab.z)>b.d/2+dist)continue;
    const ax=dx?[(b.x-b.w/2-.22-cab.x)/dx,(b.x+b.w/2+.22-cab.x)/dx]:[-Infinity,Infinity];
    const az=dz?[(b.z-b.d/2-.22-cab.z)/dz,(b.z+b.d/2+.22-cab.z)/dz]:[-Infinity,Infinity];
    if(!dx&&Math.abs(cab.x-b.x)>b.w/2+.22||!dz&&Math.abs(cab.z-b.z)>b.d/2+.22)continue;
    const enter=Math.max(0,Math.min(...ax),Math.min(...az)),exit=Math.min(Math.max(...ax),Math.max(...az));
    if(enter<exit&&exit>0)clear=Math.min(clear,Math.max(.15,enter-.025));
  }
  camera.position.set(cab.x+dx*clear,cameraGoal.y+cab.shock*.065,cab.z+dz*clear);
  // Keep the sightline down the street while the dispatch boom shows the cab's flank.
  const ahead=5.3+v*.095+dispatchFraming*1.1,across=2.8*Math.sin(sideAngle);
  look.set(cab.x+fx*ahead+fz*across,1.12,cab.z+fz*ahead-fx*across);
  // On a narrow display the destination may leave the view before the turn. A small,
  // damped look toward the approaching curb keeps the driver and the lane in frame.
  const narrow=T.MathUtils.smoothstep(1-camera.aspect,.05,.54);
  let targetLook=0;
  if(narrow&&mode==='drive'){
    const stop=goal(),dx=stop.x-cab.x,dz=stop.z-cab.z,distance=Math.hypot(dx,dz);
    const forward=dx*fx+dz*fz,lateral=dx*(-fz)+dz*fx;
    const approaching=T.MathUtils.smoothstep(forward,5,25)*(1-T.MathUtils.smoothstep(distance,66,89));
    targetLook=clamp(lateral/Math.max(1,distance),-.75,.75)*2.35*narrow*approaching;
    // The Orpheum's entrance sits just beyond the marked curb on Union.
    // Let the passenger's door stay in the portrait frame during unloading.
    if(stop===downtownFares[2].drop&&fx>.72)
      targetLook+=narrow*.96*(1-T.MathUtils.smoothstep(distance,6,18));
  }
  lateralLook=snap?targetLook:T.MathUtils.damp(lateralLook,targetLook,3.2,dt);
  look.x+=2.5*grid+(-fz)*lateralLook;look.z+=fx*lateralLook;
  frameCargo??=cargoClearance(allCars,world.solids);
  const cargoFov=race?0:frameCargo(cab,camera.position,look,dt,snap,camera.aspect);
  // Keep the real foliage in the street while moving the boom in front
  // of crowns which would otherwise cover the cab on a diagonal approach.
  const armX=camera.position.x-cab.x,armZ=camera.position.z-cab.z;
  const armLength=Math.hypot(armX,armZ),ux=armX/(armLength||1),uz=armZ/(armLength||1);
  let shortfall=0;
  if(!orbit.active)for(const solid of streetSolids(world.solids,cab.x,cab.z,armLength+4)){
    if(!solid.cameraCrown)continue;
    const tx=solid.x-cab.x,tz=solid.z-cab.z,along=tx*ux+tz*uz,across=tx*uz-tz*ux;
    if(along<1.7||along>armLength+solid.cameraCrown||Math.abs(across)>=solid.cameraCrown)continue;
    const entry=along-Math.sqrt(solid.cameraCrown**2-across**2);
    shortfall=Math.max(shortfall,armLength-Math.max(2.95,entry-.44));
  }
  canopyShortfall=snap?shortfall:T.MathUtils.damp(canopyShortfall,shortfall,shortfall>canopyShortfall?18:5,dt);
  let canopyFov=0;
  if(canopyShortfall>.003&&!orbit.active){
    const pull=Math.min(armLength*.66,canopyShortfall);
    camera.position.x-=ux*pull;camera.position.z-=uz*pull;
    const narrow=1-T.MathUtils.smoothstep(camera.aspect,.48,1.25),frame=clamp(pull*.25,0,.76);
    camera.position.y+=pull*.20;
    look.x=T.MathUtils.lerp(look.x,cab.x+fx*.8,frame);
    look.z=T.MathUtils.lerp(look.z,cab.z+fz*.8,frame);
    look.y=T.MathUtils.lerp(look.y,.75,frame);
    canopyFov=Math.min(16,pull*(1.7+2.4*narrow));
  }
  if(!orbit.active){
    const dx=camera.position.x-cab.x,dz=camera.position.z-cab.z;
    orbit.currentOffset=Math.atan2(-dx,dz)-followYaw;
  }
  if(orbit.active){
    // Inspect from the actual chase eye, including clearance behind buses and vans.
    const eyeX=camera.position.x-cab.x,eyeZ=camera.position.z-cab.z;
    inspectCab(dt,Math.atan2(-eyeX,eyeZ),Math.hypot(eyeX,eyeZ),camera.position.y-cab.shock*.065);
  }
  if(inHeights(cab.x,cab.z)){
    const p=project(cab.x,cab.z,cab.y);
    if(p){
      const plane=hillPose(cab),s=Math.sin(cab.yaw),k=Math.cos(cab.yaw);
      const height=v=>{
        const x=v.x-cab.x,z=v.z-cab.z;
        return plane.y+Math.tan(plane.pitch)*(x*s-z*k)+Math.tan(plane.roll)/Math.cos(plane.pitch)*(x*k+z*s);
      };
      const lookout=T.MathUtils.smoothstep(-fx,.4,.95)*Math.max(0,1-Math.abs(cab.x-516)/18)*Math.max(0,1-Math.abs(cab.z+169)/29);
      if(!orbit.active){
        camera.position.x-=fx*lookout*3.85;camera.position.z-=fz*lookout*3.85;
        camera.position.y+=lookout*3.52;look.y-=lookout*1.72;
      }
      camera.position.y+=height(camera.position)+elevated*.38+cab.lift*.56;look.y+=height(look)+cab.lift*.36+elevated*(.72+1.19*summitFraming);
    }
  }
  camera.lookAt(look);camera.fov=55+3*elevated+20*grid+6.5*rush+Math.min(6,v*.21)+narrow*6+cargoFov+canopyFov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
const walk=sightseeing(scene,$('view'),camera,keys,$);
const studios=studioVisit({$,walk,getPeople:()=>people,resetKeys:clearControls,pay(dollars){
  account.cash+=dollars*100;
  // A studio visit can use the tour's loaner. Deposit the payout without saving its condition over the player's cab.
  try{localStorage.setItem(fleetKey,JSON.stringify(account));}catch{}
  fleetHud();
}});
studioDirectory($,job=>{
  if(search?.visit?.studio){leaveSearch();if(mode==='drive')pause();}
  startSearch(job);
});
let parkedMode;
function toggleWalk(){
  if(studios.level)return;
  if(search?.foot){
    if(mode!=='walk'&&mode!=='drive')return;
    const next=search.foot.toggle();
    if(next){mode=next;clearControls();skidMarks.disconnect();lastMap=-1;}
    paint(0,true);finishFoot();return;
  }
  if(walk.guest){
    studios.street(null,0,false);walk.exit();clearControls();mode=parkedMode;lastMap=-1;
    if(mode==='drive')audio.pause(false);
  }else{
    if((mode!=='ready'&&mode!=='drive')||race||repairTime!==null||cab.flight)return;
    if(!walk.enter(cab,world,heights,search?guestBodies:movingBodies)){
      toast('Move the cab a little to step out');return;
    }
    parkedMode=mode;mode='walk';clearControls();audio.pause(true);
    tourDisplay.clear();skidMarks.disconnect();zone.visible=outline.visible=false;
  }
  paint(0,true);
}
$('step-out').onclick=$('walk-return').onclick=toggleWalk;
function paint(dt,snap=false){
  if(!world||!vehicles)return;
  if(studios.level){studios.draw(dt,renderer,camera);return;}
  const foot=search?.foot,sideMission=!!(race||search);
  if(!sideMission)drawRadio();
  if(!sideMission&&mode==='drive'&&goal()!==ticketGoal)updateTicket();
  if(mode==='wrecked'){
    const partner=otherWreck?.center??cab;
    const x=(cab.x+partner.x)*.5,z=(cab.z+partner.z)*.5;
    if(otherWreck){
      // Tighten a distant chase view without cropping a close or portrait shot.
      const range=Math.hypot(camera.position.x-x,camera.position.z-z);
      const target=2*Math.atan2(Math.max(4.2,7/camera.aspect),range)*180/Math.PI;
      camera.fov+=Math.min(0,Math.max(39,target)-camera.fov)*(1-Math.exp(-dt*7));
      camera.updateProjectionMatrix();
    }
    camera.lookAt(x,(cab.y||0)+1.05+Math.min(1.3,wreckTime),z);camera.updateMatrixWorld();
    $('pin').hidden=true;$('fare-distance').hidden=true;$('speed').textContent='00';$('gear').textContent='N';$('rev').style.width='0%';
  }else if(mode==='shop'){
    // Frame the vehicle in the space beside (or above) the comparison sheet.
    const panel=$('showroom').getBoundingClientRect(),stacked=innerWidth<760&&camera.aspect<1;
    camera.position.set(dealer.x+.9,2.43,dealer.z+2.86);camera.lookAt(dealer.x+7.2,1.02,dealer.z);
    const freeWidth=stacked?innerWidth:panel.left;
    camera.fov=Math.max(39,2*Math.atan(3.25*innerHeight/(7.06*Math.max(1,freeWidth)))*180/Math.PI);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8]=stacked?0:1-panel.left/innerWidth;
    camera.projectionMatrix.elements[9]=stacked?panel.top/innerHeight-1:0;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();camera.updateMatrixWorld();
  }else if(repairTime!==null){
    const side=Math.sign(cab.x);
    camera.position.set(cab.x-side*4.7,2.5,cab.z+4.7);camera.lookAt(cab.x+side*.45,.83,cab.z);camera.updateMatrixWorld();
  }else if(walk.guest){
    // Aboard transit the floor moves before the stride and lens. The
    // companion in the earlier missions follows the finished stride.
    if(foot?.m.transit)foot.tickFoot(dt);
    walk.draw(dt);studios.street(walk.guest,dt,!foot);
    if(!foot?.m.transit)foot?.tickFoot(dt);
  }
  else chase(dt,snap);
  people?.repairCrew(cab,repairTime);
  const eye=walk.guest??cab,visualTime=time+(race?3+race.clock:foot?.m.time??walk.guest?.age??0),pickup=!sideMission&&waitingGuest();
  world.update(eye,visualTime,camera,bridgeOpen);downtown?.update(eye,visualTime,camera,foot?.train??(stage==='drop'?storyTrain:null));bay?.update(visualTime,Boolean(job.reroutedAt),foot?.ferry);
  const tour=search?.tour;
  world.cup=!!race?.course.ramp;
  world.heightsOpen=licensed||!!foot||!!search?.visit||!!race?.course.heights;
  const trolley=race?null:foot?.tram??tramAt(tour?.id==='violin'?tour.time:visualTime,tour?.id==='violin');
  const dusk=tour?.id==='photo'?Math.min(1,.23+.77*tour.time/tour.limit):0;
  heights.update(eye,visualTime,world.heightsOpen,trolley,dusk);
  vehicles.update(foot?.vehicle??cab,walk.guest||foot&&foot.vehicle!==cab?0:dt,input,camera,foot?foot.passenger:tour&&tour.id!=='drive'?1:!sideMission&&stage==='drop'&&mode!=='complete'?cast():-1,pickup?service:0,goal(),walk.guest?time:visualTime,
    !sideMission&&stage==='drop'&&fares[index].skill==='wedding'?job.story.guests:null,pickup,eye);
  const storyCar=!sideMission&&storyShift()&&mode!=='wrecked'&&mode!=='complete'?job.story?.car:null;
  vehicles.drawStoryCar(fares[index].skill,storyCar,visualTime);
  people?.update(eye,visualTime,dt,goal(),pickup&&!siteNav,sideMission?0:service,camera,cast());
  foot?.draw(dt,snap);
  if(walk.guest){renderer.render(scene,camera);return;}
  const bulletin=$('pursuit');
  bulletin.hidden=!pursuit.active;
  if(pursuit.active){
    const searching=pursuit.unseen>0;
    bulletin.classList.toggle('searching',searching);
    const status=searching?'Out of sight · '+Math.ceil(ESCAPE_SECONDS-pursuit.unseen)+' s · Last seen on '+streetAt(pursuit.lastSeen.x,pursuit.lastSeen.z):'Dodge cruisers · Stay out of red for '+ESCAPE_SECONDS+' s';
    if($('pursuit-state').textContent!==status)$('pursuit-state').textContent=status;
  }
  const hint=$('brake-hint'),heldAtStop=Boolean(input.curbHold);
  hint.parentElement.classList.toggle('is-held',mode==='drive' && input.brake);
  if(heldAtStop!==(hint.dataset.held==='true')){
    hint.dataset.held=String(heldAtStop);
    hint.textContent=heldAtStop?'Lift, then hold for reverse':'Hold to reverse';
    hint.parentElement.setAttribute('aria-label',heldAtStop?'Brake, release and hold again to reverse':'Brake, hold to reverse');
  }
  const bottle=$('nitro'),remaining=cab.nitroCycle;
  const firing=remaining>NITRO_RECHARGE+1e-8;
  const state=firing?'Boost':remaining>0?'Recharge':'Ready';
  const percent=Math.round(100*(firing?(remaining-NITRO_RECHARGE)/NITRO_SECONDS:1-remaining/NITRO_RECHARGE));
  const label=remaining?state+' · '+Math.ceil((firing?remaining-NITRO_RECHARGE:remaining)-1e-8)+'s':state;
  if(bottle.dataset.state!==state)bottle.dataset.state=state;
  if($('nitro-state').textContent!==label)$('nitro-state').textContent=label;
  if($('nitro-fill').value!==percent)$('nitro-fill').value=percent;
  bottle.disabled=mode!=='drive'||remaining>0;
  const updateMap=time-lastMap>.1||lastMap<0;
  if(search&&!foot&&updateMap){
    const goal=tour?.stops[tour.n],road=goal?tourRoute(cab,goal):[];
    routeDist=roadMap(cab,goal,[],null,road,null,tour?.id==='violin'?trolley:null);lastMap=time;
    if(tour)tourDisplay.draw(tour,cab,road,routeDist);
    $('street').textContent=streetAt(cab.x,cab.z);
  }
  if(!sideMission&&updateMap){
    const fare=fares[index],choice=!siteNav&&!inHeights(cab.x,cab.z)&&showChoice(fare,stage,job);
    const road=choice?chosenRoad(cab,goal(),job.route):undefined;
    const other=choice?chosenRoad(cab,goal(),job.route==='avenue'?'theater':'avenue'):null;
    routeDist=roadMap(cab,goal(),pursuit.units,pursuit.unseen>0?pursuit.lastSeen:null,road,other,storyCar&&(fare.skill!=='tail'||!job.story.lost)?storyCar:storyTrain,
      pursuit.active?{walls:world.solids,tallVehicles,bridgeOpen}:null);
    updateFareClock();updateJobMeter();
    if(fare.seconds&&!fare.drop.finish&&stage==='drop'){
      const bonus='+'+money(expressBonus(fare,elapsedFare,hits));
      if($('express-clock').textContent!==bonus)$('express-clock').textContent=bonus;
    }
    const stop=goal(),remaining=$('fare-distance');
    remaining.hidden=mode!=='drive';
    const curbDistance=Math.hypot(stop.x-cab.x,stop.z-cab.z);
    const label=Math.round(curbDistance<SERVICE_RADIUS?curbDistance:routeDist)+' m';
    if(remaining.textContent!==label)remaining.textContent=label;
    const atHandoff=stage==='drop'&&!stop.rolling&&curbDistance<SERVICE_RADIUS;
    const [arrow,note]=repairTime!==null?['⚒','Repairing · '+Math.ceil(6-repairTime)+' s']:
      fare.drop.finish&&job.gateTime?[pursuit.active?'!':'P',pursuit.active?'Lose the police':'Pull over to collect']:
      stop.finish&&curbDistance<80?['↑','Cross the timing beam']:atHandoff&&pursuit.active?['!','Lose the police']:
      !siteNav&&stage==='drop'&&fare.skill==='tail'&&!job.story.arrived?
        ['◎',job.story.lost>.15?'Search the last sighting':'Follow · keep 12–55 m back']:
      !siteNav&&stage==='drop'&&fare.skill==='film'&&job.story.shots<3?['◉','Match the train · 13 mph']:
      atHandoff&&fare.skill==='train'&&elapsedFare<(job.story.selected===0?26:57)?['P','Wait for train doors']:
      atHandoff&&fare.skill==='record'&&job.recorded<6?['↑','Record at 10–25 mph']:guidance(cab,stop,road);$('direction').textContent=arrow;$('instruction').textContent=note;$('street').textContent=streetAt(cab.x,cab.z);lastMap=time;
    const limit=speedLimitAt(cab.x,cab.z);$('limit').textContent=limit;
    $('limit').parentElement.classList.toggle('over',Math.abs(cab.speed)>limit*.44704);
  }
  if(race||foot||updateMap){
    $('speed').textContent=String(mph(cab.speed)).padStart(2,'0');
    $('gear').textContent=Math.abs(cab.speed)<.18?'N':cab.speed<0?'R':'D'+Math.min(5,1+Math.floor(cab.speed/6));
    $('rev').style.width=(16+Math.abs(cab.speed)%6*9+15*input.gas)+'%';
  }
  if(race)circuit.draw(dt);
  const p=goal(),distance=Math.hypot(cab.x-p.x,cab.z-p.z);markerPoint.set(p.x,(p.y||0)+2.75,p.z);proj.copy(markerPoint).project(camera);
  const visible=!sideMission&&repairTime===null&&mode!=='shop'&&proj.z>0&&proj.z<1&&Math.abs(proj.x)<.91&&Math.abs(proj.y)<.83&&distance<97&&mode!=='complete'&&mode!=='wrecked';
  if(sideMission||p===job.story?.sighting){
    zone.visible=outline.visible=false;
  }else if(mode!=='wrecked'){zone.visible=outline.visible=true;}
  placePin(proj,distance,visible);
  debris.draw(camera);renderer.render(scene,camera);
  if(mode==='drive')blurEdges(Math.abs(cab.speed)/MPS_PER_MPH);
  const filming=!sideMission&&mode==='drive'&&stage==='drop'&&fares[index].skill==='film'&&job.story.shots<3;
  if(filming)$('film-caption').textContent=(job.story.framed?'● REC':'STANDBY')+' · SHOT '+(job.story.shots+1)+'/3';
  drawFilmMonitor(cab,filming);
}
let prev=0,acc=0;
function frame(ms){
  const dt=Math.min(.10,Math.max(0,(ms-prev)/1000));prev=ms;
  if(walk.guest){if(mode==='walk')paint(windowActive?dt:0);requestAnimationFrame(frame);return;}
  readInput();
  if(mode==='ready'||mode==='drive'||(mode==='wrecked'&&!$('dialog').open)){
    acc+=dt;while(acc>=1/60){step(1/60);acc-=1/60;}
    if(mode==='drive'){
      audio.update(cab,input);
      let nearestOfficer=Infinity;
      for(const u of pursuit.units)if(!race&&!search&&u.chasing)nearestOfficer=Math.min(nearestOfficer,Math.hypot(cab.x-u.x,cab.z-u.z));
      audio.siren(nearestOfficer,time);
      if(!race)audio.coachDoors(downtownCoaches,cab,time);
    }
    paint(dt);
  }else if(mode==='shop'&&rotating){
    // Keep the fare clock, traffic and equipped cab paused while browsing.
    showroomDisplay.rotate(dt);renderer.render(scene,camera);
  }
  requestAnimationFrame(frame);
}
function resize(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();if(world&&vehicles)paint(0);}
window.addEventListener('resize',resize);
view.addEventListener('pointerdown',e=>{
  if(mode!=='drive'||e.button!==0||orbit.pointer!==null)return;
  view.setPointerCapture(e.pointerId);
  orbit.pointer=e.pointerId;orbit.x=e.clientX;orbit.y=e.clientY;
  orbit.baseOffset=orbit.currentOffset;
  orbit.targetYaw=orbit.yaw;orbit.targetPitch=orbit.pitch;
  e.preventDefault();
});
function dragLook(e){
  const dx=e.clientX-orbit.x,dy=e.clientY-orbit.y;
  if((!dx&&!dy)||(!orbit.active&&Math.hypot(dx,dy)<4))return;
  if(!orbit.active)orbit.shortfall=0;
  orbit.active=true;orbit.returning=false;orbit.x=e.clientX;orbit.y=e.clientY;
  const scale=Math.PI/Math.min(520,view.clientWidth*.74);
  orbit.targetYaw+=dx*scale;
  orbit.targetPitch=clamp(orbit.targetPitch-dy*scale*.63,-.82,.38);
}
view.addEventListener('pointermove',e=>{
  if(e.pointerId!==orbit.pointer)return;
  dragLook(e);
  // Chrome may coalesce a quick drag into a final move with buttons already up.
  if(e.pointerType==='mouse'&&!(e.buttons&1))endLook(false);
});
for(const type of ['pointerup','pointercancel','lostpointercapture']){
  window.addEventListener(type,e=>{
    if(e.pointerId!==orbit.pointer)return;
    // A short swipe can arrive with its final coordinates on pointerup alone.
    const released=type==='pointerup'||(type==='lostpointercapture'&&e.pointerType==='mouse'&&e.buttons===0);
    if(released)dragLook(e);
    endLook(!released);
  },true);
}
const bound=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyW','KeyS','KeyA','KeyD']);
function fireNitro(){
  if(race&&(race.clock<0||race.crash))return;
  if(mode!=='drive')return;
  const braking=keys.has('ArrowDown')||keys.has('KeyS')||keys.has('Space')||pad.state.brake||pad.state.hand;
  if(engageNitro(cab,braking))lastMap=-1;
}
$('nitro').onclick=fireNitro;
function recoverCab(){
  if(search?.foot){if(mode==='drive')search.foot.recover();return;}
  if(race){
    if(mode==='drive'&&race.clock>=0&&!race.crash){circuit.recover();paint(0,true);}
    return;
  }
  if(repairTime!==null)return;
  if(recover(cab,allCars,world.solids)){
    if(!search){job.corner=null;service=0;}skidMarks.disconnect();lastMap=-1;toast('Cab returned to the lane');
  }else toast('Traffic is blocking the lane. Try again shortly.');
}
window.addEventListener('pointerdown',()=>showPadHints(false));
window.addEventListener('keydown',e=>{
  if($('studio-directory').open)return;
  if(mode==='inspect'){if(!e.repeat&&['KeyI','KeyE'].includes(e.code))inspection.close();return;}
  if(mode==='foot-picker'||mode==='foot-loading')return;
  if(search?.foot&&mode==='walk'){
    if(e.code==='Escape'){e.preventDefault();if(!e.repeat)pause();return;}
    if(e.code==='KeyR'&&search.foot.m.transit){if(!e.repeat){search.foot.recover();paint(0,true);}return;}
    if(e.code==='KeyV'){if(!e.repeat)$('trip-view').click();return;}
    if(e.code==='KeyI'||e.code==='KeyQ'){if(!e.repeat)inspectTrip(e.code==='KeyQ');return;}
    if(e.code==='KeyE'){if(!e.repeat)useFoot();return;}
  }
  if(walk.guest&&mode==='paused')return;
  if(mode==='walk'&&!search?.foot&&e.code==='KeyE'){
    e.preventDefault();if(!e.repeat)studios.use();return;
  }
  if(e.code==='KeyF'&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
    if(!e.repeat)toggleWalk();
    return;
  }
  if(walk.guest){
    if(e.code.startsWith('Arrow')||['PageUp','PageDown','Home','ShiftLeft','ShiftRight'].includes(e.code)){
      e.preventDefault();holdKey(e.code,'keyboard');
    }
    return;
  }
  if(mode==='heights')return;
  showPadHints(false);
  if(mode==='circuits'){
    if(e.code.startsWith('Arrow')){
      e.preventDefault();focusCircuit(['ArrowRight','ArrowDown'].includes(e.code)?1:-1);
    }
    return;
  }
  if(e.code==='KeyM'&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
    e.preventDefault();if(!e.repeat){if(mode==='map')closeCityMap();else openCityMap();}return;
  }
  if(mode==='map'){
    if(e.code==='Escape'){e.preventDefault();closeCityMap();}
    else if(['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(e.code)){
      e.preventDefault();atlas.move(e.code==='ArrowUp'||e.code==='ArrowLeft'?-1:1);
    }
    return;
  }
  if(mode==='ready'&&(e.code==='Space'||e.code==='Enter')&&e.target?.closest?.('button:not([hidden]),a'))return;
  if(bound.has(e.code)&&(mode==='ready'||mode==='drive')){e.preventDefault();if(mode==='ready')begin();holdKey(e.code,'keyboard');}
  if(e.repeat)return;
  if(e.code==='Escape'){e.preventDefault();if(mode==='offers')resume();else pause();}
  if(e.code==='KeyE')enterShop();
  if(e.code==='KeyG')switchRoute();
  if((e.code==='Digit1'||e.code==='Digit2')&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
    const slot=e.code==='Digit1'?0:1;
    if(mode==='drive')bookRadio(slot);else acceptOffer(slot);
  }
  if(e.code==='Enter'&&mode==='ready')begin();
  if(e.code==='KeyN')fireNitro();
  if(e.code==='KeyR'&&mode==='drive')recoverCab();
  if(e.code==='KeyH'&&mode==='drive'){holdKey('KeyH','keyboard');updateHorn();}if(e.code==='KeyU')toggleSound();
});
window.addEventListener('keyup',e=>{releaseKey(e.code,'keyboard');if(e.code==='KeyH')updateHorn();});
function loseInput(){if(mode==='drive'||mode==='walk'&&search?.foot)pause();else clearControls();}
window.addEventListener('blur',()=>{windowActive=false;loseInput();});
window.addEventListener('focus',()=>{windowActive=true;});
document.addEventListener('visibilitychange',()=>{if(document.hidden)loseInput();});
window.addEventListener('gamepaddisconnected',e=>{
  pad.disconnect(e.gamepad.index);
  if(!pad.connected){
    showPadHints(false);
    if(!keys.has('KeyS')&&!keys.has('ArrowDown')){input.curbHold=false;input.brakingForward=false;}
  }
});
function toggleSound(){const m=audio.mute();$('mute').textContent=m?'×':'♫';$('mute').setAttribute('aria-label',m?'Unmute audio':'Mute audio');}
$('open-map').onclick=openCityMap;
$('gps-dealer').onclick=()=>routeSite(dealer);$('gps-garage').onclick=()=>routeSite(garageFor(cab));
$('visit-dealer').onclick=enterShop;$('leave-shop').onclick=leaveShop;
$('showroom').addEventListener('cancel',e=>{e.preventDefault();leaveShop();});
function browseModel(id){
  selectedModel=id;shopScreen();paint(0,true);
}
$('model-picker').onchange=e=>browseModel(e.target.value);
for(const [button,offset] of [['model-prev',-1],['model-next',1]]){
  $(button).onclick=()=>{
    const index=(fleetModels.findIndex(s=>s.id===selectedModel)+offset+fleetModels.length)%fleetModels.length;
    browseModel(fleetModels[index].id);
  };
}
$('shop-balance').onclick=()=>{
  if(mode!=='shop')return;
  const now=performance.now();
  walletClicks=walletClicks.filter(time=>now-time<=3000);
  walletClicks.push(now);
  if(walletClicks.length<5)return;
  walletClicks=[];
  account.cash+=100_000; // Fleet balances are stored in cents.
  storeFleet();fleetHud();shopScreen();
  $('shop-credit').textContent='Test funds added · +$1,000';
};
$('buy-cab').onclick=()=>{
  if(mode!=='shop')return;
  if(account.owned.includes(selectedModel)||buyCab(account,selectedModel)){
    equip(selectedModel);shopScreen();paint(0,true);
  }
};
$('return-shift').onclick=returnFromContract;
for(const [i,run] of gtRuns.entries())$(i?'run-long':'run-short').onclick=()=>{
  if(mode!=='shop'||(i&&!bridgeOpen))return;
  leaveShop();
  if(!fares[index].drop.finish){try{localStorage.setItem(parkedShiftKey,localStorage.getItem(key));}catch{}}
  newShift([run],true);
};
$('route-switch').onclick=switchRoute;$('open-start').onclick=browseOffers;
$('race-start').onclick=$('race-menu').onclick=pickRace;
$('find-start').onclick=$('find-menu').onclick=()=>startSearch();
$('greet').onclick=sayHello;
$('race-exit').onclick=()=>search?leaveSearch():leaveRace();$('race-recover').onclick=recoverCab;
$('mute').onclick=toggleSound;$('pause').onclick=pause;$('resume').onclick=resume;$('start').onclick=begin;
$('dialog').addEventListener('cancel',e=>{e.preventDefault();if(mode==='paused'||mode==='offers')resume();});
for(const btn of document.querySelectorAll('[data-key]')){
  btn.onpointerdown=e=>{e.preventDefault();if(mode!=='drive'&&mode!=='ready')return;if(mode==='ready')begin();btn.setPointerCapture(e.pointerId);touchOwners.set(e.pointerId,btn);holdKey(btn.dataset.key,e.pointerId);};
  btn.onpointerup=btn.onpointercancel=btn.onlostpointercapture=e=>{
    touchOwners.delete(e.pointerId);releaseKey(btn.dataset.key,e.pointerId);
  };
}
$('express-shift').onclick=()=>{if(mode==='complete')newShift(expressDispatch());};
$('express-start').onclick=()=>{if(mode==='ready')newShift(expressDispatch());};
window.addEventListener('pagehide',()=>{
  if((fares[index].kind||fares[index].seconds||stage==='drop'||cab.nitroCycle!==savedNitroCycle)&&(mode==='drive'||((mode==='paused'||mode==='map')&&priorMode==='drive')))save();
});
$('downtown-shift').onclick=()=>{if(bridgeOpen&&mode==='complete')newShift(downtownFares,true);};
$('story-start').onclick=()=>{if(bridgeOpen&&mode==='ready')newShift(stories,true);};
$('story-shift').onclick=()=>{if(bridgeOpen&&mode==='complete')newShift(stories,true);};
$('downtown-start').onclick=()=>{if(bridgeOpen&&mode==='ready')newShift(downtownFares);};
document.body.classList.add('loading');$('pause').disabled=true;resize();restore();
try{
  let tram;
  [world,vehicles,people,bay,tram]=await Promise.all([buildCity(scene),makeVehicles(scene,renderer,allCars),makePeople(scene),waterfront(scene),coastalModel('northline-tram')]);
  showroomDisplay=motorShops(scene,vehicles.displaySedan);vehicles.wear.restore(cab,account.scars);vehicles.bodywork.restore(account.bodywork);
  skidMarks=createSkidMarks(scene,vehicles.skidAxles);
  addLandmarks(scene);downtown=buildDowntown(scene,world.solids,world.streetTrees,tram,vehicles.transitRiders,traffic.crossings.sites,world.trees);downtown.setOpen(bridgeOpen);
  buildLanternKey(scene,world);
  vehicles.installStops(world.solids);
  heights=heightsScene(scene,world);tourDisplay=tourView(scene,$);
  people.installSidewalkRoutes(world.solids,[...world.walkRoutes,...downtown.stationWalks,...heightsWalks]);
  people.installCrossings(traffic.crossings.sites);
  people.installMarketGuests(downtown.marketGuests);
  people.installTenderCrew(downtown.tenderDuty);
  people.installStopQueues(traffic.cars);
  await shadeDowntown(scene);
  audio.prepare();
  bay.capture(renderer);
  await Promise.all([people.warmCostumes(renderer,camera),vehicles.warmTransit(camera),downtown.ready]);
  // The first journey can begin from a new profile or from a downtown save.
  // Upload the two civic approaches while the city's existing loading view
  // is on screen. The driver's first input and subsequent stops stay free.
  for(let view=0;view<2;view++){
    await new Promise(requestAnimationFrame);
    prepareDistrictView(renderer,scene,camera,downtown,view);
  }
  $('open-start').hidden=!licensed||stage!=='pickup'||index!==0||total!==0||!!fares[0].kind||pursuit.active;
  $('express-start').hidden=!!fares[0].kind||fares[0].seconds>0||index!==0||stage!=='pickup'||total>0||pursuit.active;
  $('story-start').hidden=!(bridgeOpen&&fares===harborFares&&index===0&&stage==='pickup'&&!total);
  $('downtown-start').hidden=!(bridgeOpen&&fares===harborFares&&index===0&&stage==='pickup'&&!total);
  mode='ready';document.body.classList.remove('loading');$('start').disabled=false;$('start').textContent=index||stage==='drop'?'Continue shift':fares===harborFares?'Start harbor campaign':'Start shift';$('pause').disabled=false;
  updateTicket();paint(0,true);prev=performance.now();requestAnimationFrame(frame);
}catch(error){$('start').textContent='City could not load';$('detail').textContent=error.message;console.error(error);}
window.__goldenFare={snapshot:()=>({mode,fleet:{cash:account.cash,damage:account.damage,model:account.model,owned:[...account.owned],sport:account.model==='gt',repairTime},pursuit:{active:pursuit.active,unseen:pursuit.unseen,limit:speedLimitAt(cab.x,cab.z),units:pursuit.units.map(({x,z,yaw,chasing})=>({x,z,yaw,chasing}))},mission:fares[index].title??null,elapsedFare,deadline:fares[index].deadline,job:{...job},dispatch:regularSchedule?'radio':storyShift()?'stories':fares[index].kind?'open':fares[index].seconds?'express':fares===downtownFares?'downtown':'harbor',district:onKey(cab.x,cab.z)?'lantern':inHeights(cab.x,cab.z)?'heights':onBridge(cab.z)?'bridge':districtZ(cab.z)?'downtown':'harbor',bridgeOpen,index,stage,total,hits,service,time,cab:{...cab},goal:{...goal()},traffic:traffic.cars.map(({x,z,yaw,speed})=>({x,z,yaw,speed})),render:{...renderer.info.render},routeDist})};
