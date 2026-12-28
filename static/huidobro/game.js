import * as T from 'three';
import {children} from '../navidad/actor.js';
import {controls} from '../navidad/controls.js';
import {clamp,pi} from '../navidad/mesh.js';
import {build} from './house.js';
import {birthday,pickup,delivery} from './birthday.js';
import {interactions} from './interactions.js';
import {lighting} from './lighting.js';
import {createRenderer} from './rendering.js';
import {cameraRange,move,path,start,outdoors,elevation,inYard,floorHit,flight,rearX,inStairwell,indoorRise} from './walk.js';
import {level,doors as upperDoors} from './upperPlan.js';
import {mirror,upperMirrors} from './bathroom.js';
import {officeFan} from './office.js';
import {backyard} from './backyard.js';
import {loadStreet,street} from './street.js';

const $=id=>document.getElementById(id);
const turn=(from,to,f)=>from+f*Math.atan2(Math.sin(to-from),Math.cos(to-from));
const music=$('music'),fiesta=$('fiesta');
fiesta.volume=.47;
let partyStart=null,hiddenAt=null;
function partyTime(){
  return ((hiddenAt??performance.now())-partyStart)/1000;
}
function score(active){
  partyStart=active?performance.now():null;
  sound();
}
const chime=new Audio();
chime.preload='none';
chime.src='/games-3d/static/navidad/audio/brindis.mp3';
chime.volume=.26;
let playing=false,muted=false;
try{muted=localStorage.getItem('huidobro-mute')==='1'}catch{}
function sound(){
  $('sound').setAttribute('aria-pressed',!muted);
  $('waves').setAttribute('d',muted?'M16 9l6 6m0-6-6 6':'M16 8q3 4 0 8m3-11q6 7 0 14');
  if(!playing||muted||document.hidden){music.pause();fiesta.pause();chime.pause();return}
  try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
  // Start the pickup inside the tap/key gesture. Seek to the current
  // dance beat if sound is enabled halfway through a muted celebration.
  if(partyStart!==null){
    music.pause();chime.pause();
    fiesta.currentTime=partyTime();
    fiesta.play().catch(()=>{});
    return;
  }
  fiesta.pause();
  music.volume=.32;
  music.play().catch(()=>{});
}
$('sound').onclick=()=>{
  muted=!muted;
  try{localStorage.setItem('huidobro-mute',muted?'1':'0')}catch{}
  sound();
};
sound();
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)hiddenAt=performance.now();
  else{
    if(partyStart!==null&&hiddenAt!==null)partyStart+=performance.now()-hiddenAt;
    hiddenAt=null;
  }
  sound();
});

// Render both portraits once from the same costumed rigs used in play.
const characters=['nene','nena'];
function picker(renderer,kid){
  const stage=new T.Scene(),key=new T.DirectionalLight(0xffedd6,2.1);
  key.position.set(-2,3,4);
  stage.background=new T.Color(0xb8c9b5);
  stage.add(key,new T.HemisphereLight(0xfff7ed,0xe6bda4,1.86));
  const parent=kid.root.parent,headshot=new T.OrthographicCamera(-.235,.235,.235,-.235,.1,4);
  stage.add(kid.root);
  kid.root.position.set(0,0,0);
  const size=120/renderer.getPixelRatio();
  renderer.setViewport(0,0,size,size);
  for(const id of characters){
    kid.select(id);kid.update(.3,'idle');
    headshot.position.set(0,id==='nena'?1.11:1.17,2);
    renderer.render(stage,headshot);
    const canvas=$(id).querySelector('canvas'),source=renderer.domElement;
    canvas.getContext('2d').drawImage(source,0,source.height-120,120,120,0,0,120,120);
    $(id).onclick=()=>select(id);
  }
  parent.add(kid.root);
  renderer.setViewport(0,0,innerWidth,innerHeight);
  let selected;
  function select(id){
    selected=id;kid.select(id);
    for(const name of characters)$(name).setAttribute('aria-pressed',name===id);
  }
  select('nene');
  $('picker').hidden=false;
  return ()=>selected;
}

async function init(){
  const canvas=$('view'),scene=new T.Scene();
  const camera=new T.PerspectiveCamera(64,1,.04,40);
  const renderer=createRenderer(canvas);
  renderer.setClearColor(0x392b23);
  let dirty=true;
  function resize(){
    dirty=true;
    const w=innerWidth,h=innerHeight;
    camera.aspect=w/h;
    // Use native 1080p or 2x phone resolution within the same pixel budget.
    renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(2073600/(w*h))));
    renderer.setSize(w,h,false);
  }
  resize();addEventListener('resize',resize);
  const [rooms,kid,bytes,car]=await Promise.all([
    build(scene),children(scene,characters),
    fetch('/games-3d/static/huidobro/maps/light.bin?v=f1882abfb889').then(r=>r.arrayBuffer()),loadStreet()
  ]);
  // The moving door uses both the hall's inside panel and the street's wood.
  const updateStreet=street(scene,car);
  const yard=backyard(scene);
  const candlelight={value:0};
  const illuminate=lighting(scene,rooms,new Uint8Array(bytes),candlelight);
  const reflect=mirror(rooms[3]),reflectAbove=upperMirrors(rooms[5]),rotor=officeFan(rooms[4]);
  const character=picker(renderer,kid);
  const hero=kid.root,pos=hero.position;
  pos.set(start[0],elevation(...start),start[1]);
  hero.rotation.y=-pi/2;
  let yaw=pi/2,heading=yaw,tilt=.335,boom=3.8,route=[],drag,lit=false,action=0,guide;
  let doors=updateStreet(pos);
  function ring(){
    if(!muted){
      chime.currentTime=0;chime.play().catch(()=>{});
    }
  }
  const mission=birthday(scene,rooms,hero,visit,{score,partyTime},candlelight);
  const activities=interactions(scene,rooms,yard,kid,(x,z)=>{
    pad.reset();cancel();walkTo(x,z,pos.y===level);
  },cancel,ring);
  const pad=controls(()=>playing,cancel,()=>{heading=yaw+pi;tilt=inOffice()?.058:inKitchen()?.24:.335});
  function cancel(){
    activities.leave();mission.release();route=[];guide=null;$('hint').hidden=true;
  }
  function walkTo(x,z,up=false){
    const from=route.at(-1)??pos.clone();
    route.push(...path(from,x,z,up));
  }
  function setTree(on){
    lit=on;illuminate(lit);
    $('lights').textContent=lit?'Apagar el arbolito':'Prender el arbolito';
  }
  setTree(false);
  $('lights').onclick=()=>{
    cancel();pad.reset();setTree(!lit);action=1.07;
    ring();
    try{localStorage.setItem('huidobro-tree','1')}catch{}
  };
  // Destination, final view direction and pitch. En suite and terrace
  // shortcuts appear only in the bedrooms that open onto them.
  const stops={
    landing:[.41,1.38,.062,.041],twins:[-.956,-1.968,1.55,.166],
    master:[2.773,1.378,-1.28,.105],suite:[2.54,-1.18,-.33,.515],
    shared:[-2.226,.379,1.74,.353],blue:[-2.065,2.974,2.029,.152],
    terrace:[rearX(-4.124),4.62,1.56,.19]
  };
  const above=()=>pos.y>0&&!inYard(pos);
  function upstairsRoom(){
    if(pos.x>upperDoors.master[0])return pos.z<upperDoors.suite[1]?'suite':'master';
    if(pos.z<upperDoors.twins[1])return 'twins';
    if(pos.z>upperDoors.blue[1]&&pos.x<.18&&!inStairwell(pos))return 'blue';
    if(pos.x<upperDoors.shared[0]&&pos.z<1.51)return 'shared';
    return 'landing';
  }
  const links={
    stairs:['landing'],landing:['twins','master','shared','blue'],
    master:['landing','suite'],suite:['landing','master'],shared:['landing'],
    twins:['landing'],blue:['landing','terrace'],terrace:['blue']
  };
  let activeRoom;
  function updateUpstairs(room){
    if(room===activeRoom)return;
    activeRoom=room;
    $('upstairs').hidden=!room;
    if(!room)return;
    $('descend').hidden=room==='terrace';
    for(const name of Object.keys(stops))$(name).hidden=!links[room].includes(name);
  }
  function visit(destination){
    pad.reset();cancel();
    guide=destination;tilt=.335;
    if(stops[guide]){
      const [x,z]=stops[guide];
      walkTo(x,z,true);
    }
    if(guide==='street'){
      walkTo(1.38,1.07);walkTo(5.19,1.98);walkTo(...start);
    }
    if(['living','kitchen','fridge','table'].includes(guide)){
      if(pos.x>5.19)walkTo(5.19,1.98);
      if(outdoors(pos))walkTo(1.38,1.07);
      if(guide==='living')walkTo(-.28,-2.74);
      else if(guide==='table')walkTo(...delivery);
      else if(guide==='fridge')walkTo(...pickup);
      else walkTo(rearX(-3.97),2.81);
    }
    if(guide==='laundry')walkTo(rearX(-4.68),-1.004);
    if(guide==='patio'||guide==='down')walkTo(rearX(-6.93),.55);
    if(guide==='balcony'){
      walkTo(rearX(-6.65),6.89,true);
      walkTo(rearX(-4.76),5.44,true);
    }
    if(guide==='bath')walkTo(-3.314,4.178);
    if(guide==='office')walkTo(-3.479,.19);
    if(guide==='tree')walkTo(-.116,2.96);
  }
  $('climb').onclick=()=>visit('landing');
  $('descend').onclick=()=>visit('tree');
  for(const id of Object.keys(stops))$(id).onclick=()=>visit(id);
  $('exit').onclick=()=>visit('street');
  const inKitchen=()=>pos.x<rearX(-2.48)&&!inYard(pos);
  const inBath=()=>pos.x< -2.46&&pos.x> -4.26&&pos.z>3.7&&!pos.y;
  const inOffice=()=>pos.x< -2.32&&pos.x> -5.2&&pos.z<1.81&&!pos.y;
  const inHall=()=>!pos.y&&!outdoors(pos)&&!inYard(pos)&&!inKitchen()&&(pos.z>.15||inOffice());
  const toHall=()=>!pos.y&&(inBath()||inOffice()||(pos.x>=-2.15&&pos.x<=2.81&&pos.z<=.15));
  $('bath').onclick=()=>visit('bath');
  $('office').onclick=()=>visit('office');
  $('yard').onclick=()=>visit(pos.y>0?'down':inYard(pos)?'balcony':'patio');
  const inLaundry=()=>inKitchen()&&pos.z<-.19;
  $('kitchen').onclick=()=>visit(inKitchen()&&!inLaundry()?'laundry':'kitchen');
  $('travel').onclick=()=>visit(toHall()?'tree':'living');
  const ray=new T.Raycaster();
  canvas.onpointerdown=e=>{
    if(!playing||e.button!==0||drag)return;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,tilt,moved:false};
  };
  canvas.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)>5)drag.moved=true;
    if(!drag.moved)return;
    if(activities.focused||activities.pending)cancel();
    mission.release();guide=null;
    $('hint').hidden=true;
    heading=drag.yaw+dx*4.15/Math.min(innerWidth,innerHeight);
    tilt=clamp(drag.tilt-dy*2.4/innerHeight,-.64,.85);
  };
  canvas.onlostpointercapture=canvas.onpointercancel=e=>{if(e.pointerId===drag?.id)drag=null};
  canvas.onpointerup=e=>{
    if(e.pointerId!==drag?.id)return;
    const tap=!drag.moved;drag=null;
    if(!tap)return;
    ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},camera);
    if(activities.tap(ray.ray)||mission.tap(ray))return;
    const hit=floorHit(ray.ray,pos);
    if(!hit||hit.distanceTo(camera.position)>(outdoors(pos)?14:8))return;
    cancel();walkTo(hit.x,hit.z,hit.y>0);
  };
  function step(dt){
    const smooth=T.MathUtils.smoothstep;
    if(guide==='living'||guide==='table')heading=pi/2*(smooth(pos.x,.64,1.72)-smooth(-pos.x,.25,1.75));
    if(guide==='kitchen'||guide==='fridge'){
      const entering=smooth(-pos.x,-rearX(-2.48),-rearX(-3.72));
      heading=pi/2+(pi/2+.112)*entering;
      tilt=.335-.155*entering;
      if(!inKitchen())heading+=pi/2*(1-smooth(pos.z,1.55,2.91))*(1-smooth(pos.x,.38,1.49));
      if(inKitchen()&&pos.z<2.4)heading=pi;
    }
    if(guide==='laundry'){
      heading=pi/2*smooth(-pos.z,-.38,.8);
      tilt=.232;
    }
    if(guide==='tree')heading=pi+.125+(pi/2-.125)*smooth(-pos.x,.28,1.55);
    if(guide==='bath'||guide==='office'){
      const bath=guide==='bath',turnIn=smooth(-pos.x,2.21,3.1);
      // Cross the threshold facing straight ahead, then look toward the window.
      heading=pi/2+(bath?pi/2:-pi/2)*turnIn;
      if(!bath)heading+=(camera.aspect<.8?.81:.58)*smooth(1.46-pos.z,0,1.14);
      tilt=bath?.355:.162;
    }
    if(guide&&guide!=='bath'&&inBath())heading=0;
    if(guide&&guide!=='office'&&inOffice())heading=pi;
    if(guide==='street'&&!inOffice()&&!inBath())heading=pi+pi/2*smooth(pos.z,-.2,.84);
    if((guide==='living'||guide==='street'||guide==='table')&&inKitchen())heading=-pi/2-pi/2*(1-smooth(pos.z,1.72,2.93));
    // Track the return down the passage from the front so the cake stays in view.
    if(guide==='table'&&pos.z>2.3&&pos.x>rearX(-2.48)&&pos.x<0)heading=pi/2*(1-smooth(pos.x,-1.75,-.25));
    if(guide==='patio'||guide==='balcony'||guide==='down'||(guide&&inYard(pos))){
      const climbing=guide==='balcony',entering=guide==='patio';
      if(!inYard(pos)&&pos.z>-.19){
        heading=0;tilt=.27;
      }else if(pos.y>0||climbing){
        const landing=Math.max(smooth(pos.z,6.09,6.88),smooth(pos.x,rearX(-6.52),rearX(-6.09)));
        heading=climbing?pi+landing*pi/2+1.93*smooth(pos.x,rearX(-6.54),rearX(-4.85)):
          (pi/2+.55*smooth(pos.x,rearX(-6.63),rearX(-5.44)))*landing;
        tilt=climbing?.24+.04*landing:.34;
      }else if(guide==='down'){
        heading=.67*(1-smooth(pos.z,.58,1.95));tilt=.3;
      }else if(entering){
        heading=pi/2+pi/2*smooth(pos.z,-.63,.52);
        tilt=.15;
      }else{
        heading=-pi/2*(1-smooth(pos.z,-.58,.69));tilt=.23;
      }
    }
    // Look along the next metre of the route, including both turns around
    // the tree. Ease into the room view before coming to rest.
    if(guide&&route.length&&(above()||stops[guide]||guide==='tree'&&pos.z>3.55)){
      let left=.91,last=pos;
      for(const point of route){
        const d=Math.hypot(point.x-last.x,point.z-last.z);
        if(d>left){last=last.clone().lerp(point,left/d);break}
        left-=d;last=point;
      }
      heading=Math.atan2(pos.x-last.x,pos.z-last.z);
      const climb=!!stops[guide];
      tilt=inStairwell(pos)?(climb?-.315:.49):.109;
      if(climb&&last===route.at(-1)){
        const [, ,look,pitch]=stops[guide],settle=smooth(left,0,.77);
        heading=turn(heading,look,settle);tilt+=settle*(pitch-tilt);
      }
    }
    yaw=turn(yaw,heading,1-Math.exp(-11*dt));
    const {x,y,held}=pad.read(),old=pos.clone();
    const s=Math.sin(yaw),c=Math.cos(yaw),speed=dt*1.36;
    if(held){
      move(pos,(x*c-y*s)*speed,(-x*s-y*c)*speed);
    }else if(route.length){
      const delta=route[0].clone().sub(pos).setY(0),distance=delta.length();
      pos.addScaledVector(delta,Math.min(1,speed/(distance||1)));
      if(distance<=speed)route.shift();
    }
    if(!route.length&&activities.pending)activities.arrive();
    if(!route.length&&guide){mission.arrive(guide);guide=null}
    pos.y=elevation(pos.x,pos.z,pos.y);
    const walk=old.distanceTo(pos)>.0001;
    if(walk)hero.rotation.y=turn(hero.rotation.y,Math.atan2(pos.x-old.x,pos.z-old.z),1-Math.exp(-17*dt));
    action=walk?0:action-dt;
    const carry=mission.carrying&&!activities.focused;
    kid.update(dt,walk||activities.watering?'walk':action>0?'interact':'idle',carry||activities.wash,carry?null:activities.raise);
    const upstairs=above(),indoorStairs=inStairwell(pos);
    const balcony=pos.y===level&&inYard(pos);
    updateUpstairs(balcony?'terrace':upstairs?(indoorStairs?'stairs':upstairsRoom()):null);
    $('lights').hidden=upstairs||Math.hypot(pos.x-.51,pos.z-4.284)>1.91;
    const outside=outdoors(pos);
    $('exit').hidden=outside;
    $('yard').hidden=mission.focused||!inKitchen()&&!inYard(pos);
    const patio=pos.y>0?'Bajar al patio':inYard(pos)?'Subir al balcón':'Ir al patio';
    if($('yard').textContent!==patio)$('yard').textContent=patio;
    $('sideRooms').hidden=!inHall();
    $('office').hidden=inOffice();
    $('bath').hidden=inBath();
    const label=toHall()?'Ir al pasillo':'Ir al living';
    const next=inKitchen()&&!inLaundry()?'Ir al lavadero':'Ir a la cocina';
    if($('kitchen').textContent!==next)$('kitchen').textContent=next;
    if($('travel').lastChild.textContent!==label)$('travel').lastChild.textContent=label;

    const portrait=camera.aspect<.8;
    const streetView=upstairs?0:T.MathUtils.smoothstep(pos.x,4.35,9.6);
    // Bring the camera through the door in tight quarters so the jamb
    // doesn't frame out the sink, desks or bed.
    const nearRooms=pos.x< -2.32&&pos.x> -5.2&&!pos.y;
    const closeUp=upstairs?1:nearRooms?Math.max(smooth(pos.z,3.23,3.72),smooth(1.96-pos.z,0,1.29)):0;
    const reach=(portrait?1.978:2.421)+streetView*(portrait?.92:1.22);
    const limit=cameraRange(pos,s,c,T.MathUtils.lerp(reach,.32,closeUp));
    boom=Math.min(limit,boom+dt*3.9);
    const close=T.MathUtils.smoothstep(boom,.34,1.51);
    // Follow the slope with both ends of the boom as we crest the landing.
    const rise=z=>clamp((z-flight.base)/flight.run,0,1)*flight.height;
    const slope=pos.x<flight.right&&pos.x>flight.left?
      (rise(pos.z+c*boom)-rise(pos.z))*smooth(pos.z,1.3,2.45):0;
    const eyeLevel=indoorStairs?indoorRise(pos.x,pos.z,true):pos.y>0&&pos.x<flight.right?rise(pos.z):pos.y;
    camera.position.set(pos.x+s*boom,eyeLevel+1.608+.173*close+.2*streetView+.83*slope,pos.z+c*boom);
    const pitch=tilt+.146*(1-close)-streetView*(portrait?.283:.255);
    camera.rotation.set(-pitch-Math.atan2(.85*slope,Math.max(.56,boom)),yaw,0,'YXZ');
    camera.fov=(portrait?90+streetView*9:69)+(1-close)*14+closeUp*(portrait?13:5);
    hero.visible=boom>.41;
    mission.frame(dt,camera,guide,walk);
    const room=mission.focused||indoorStairs||pos.y!==0&&pos.y!==level?null:
      upstairs?upstairsRoom():pos.y||outside?null:inBath()?'bath':inOffice()?'office':
      inYard(pos)?'patio':inKitchen()&&!inLaundry()?'kitchen':inHall()?'hall':null;
    activities.frame(dt,room,camera,mission.carrying);
    doors=updateStreet(pos,camera.position);
  }
  let last=performance.now();
  function render(now){
    if(!playing&&!dirty)return;
    dirty=false;
    const dt=clamp((now-last)/1000,0,.072);last=now;
    if(playing)step(dt);
    else{
      const narrow=camera.aspect<.8;
      hero.visible=false;
      camera.position.set(narrow?15.12:13.62,1.47,2.68);
      camera.lookAt(5.21,narrow?2.43:2.03,narrow?.51:1.94);
      camera.fov=narrow?100:56;
    }
    const inside=!outdoors(pos)||!outdoors(camera.position)||doors.open>0;
    // The two floors meet at the open stairwell and at the balcony door.
    const upper=above();
    const side=inBath()&&camera.position.z>3.82||inOffice()&&camera.position.z<1.69;
    rooms[0].visible=inside&&!upper&&!side&&Math.max(pos.x,camera.position.x)>-2.4;
    rooms[5].visible=inside&&(pos.y>0||pos.z>1.1&&pos.x> -2.4||inYard(pos));
    yard.visible=inside&&(upper&&pos.x<.61&&pos.z>1.5||Math.min(pos.x,camera.position.x)<rearX(-2.3));
    rooms[1].visible=inside&&!inYard(pos)&&(!upper||pos.z>upperDoors.twins[1]&&pos.x>-.62&&pos.x<upperDoors.master[0]);
    rooms[2].visible=!upper&&inside&&(Math.min(pos.x,camera.position.x)<-2.3||Math.max(pos.z,camera.position.z)>1.25);
    const passage=!upper&&inside&&!inYard(pos)&&Math.max(pos.z,camera.position.z)>1.55&&
      Math.max(pos.x,camera.position.x)>rearX(-4.4);
    rooms[3].visible=rooms[4].visible=passage||inBath()||inOffice();
    mission.visibility(activities.focused);
    rotor.rotation.y+=dt*5.4;
    camera.updateProjectionMatrix();
    reflect(renderer,scene,camera);
    if(upper)reflectAbove(renderer,scene,camera);
    renderer.render(scene,camera);
  }
  render(last);
  $('start').disabled=false;$('start').firstChild.textContent='Entrar';
  $('start').onclick=()=>{
    playing=true;sound();$('cover').hidden=true;
    $('travel').hidden=$('kitchen').hidden=$('motion').hidden=false;
    setTimeout(()=>{$('hint').hidden=true},5200);
  };
  addEventListener('keydown',e=>{
    if(!playing&&(e.code==='Space'||e.code==='Enter')&&document.activeElement===document.body)$('start').click();
    if(activities.focused)return;
    if(playing&&e.code==='KeyE'&&!e.repeat&&$('lights').hidden)mission.activate();
    if(playing&&!$('lights').hidden&&e.code==='KeyE'&&!e.repeat)$('lights').click();
  });
  window.__huidobro=()=>({character:character(),activities:activities.state(),x:pos.x,y:pos.y,z:pos.z,yaw,boom,lit,birthday:mission.state(),...doors,walking:!!route.length,
    triangles:renderer.info.render.triangles,calls:renderer.info.render.calls});
  renderer.setAnimationLoop(render);
}
init().catch(err=>{
  console.error(err);
  $('start').firstChild.textContent='Reintentar';
  $('start').disabled=false;$('start').onclick=()=>location.reload();
});
