import * as T from 'three';
import {V,loadMaps,pi,clamp,mesh} from './mesh.js';
import {explore,places} from './explore.js';
import {follow} from './camera.js';
import {kitchen} from './kitchen.js';
import {patio,grill,dinner} from './patio.js';
import {house} from './house.js';
import {children,meal} from './actor.js';
import {flame,flight,fireworks,gifts,sky} from './night.js';
import {path,height,ground,steer} from './walk.js';
import {controls} from './controls.js';
import {prompts} from './prompts.js';
import {beginAudio,play,stopEffects} from './audio.js';

const $=id=>document.getElementById(id),canvas=$('view');
const counter=[1.208,.903,.49],present=[-1.843,1.41,-2.701];
const goals=[
  ['La cocina','Agarrá el lechón',[1.163,1.228],counter],
  ['La cocina','Salí al patio',[.272,-1.29],[0,1.2,0]],
  ['El patio','Subí la escalera roja',[-1.017,-4.71],[.151,1.013,-3.116]],
  ['El patio','Andá hasta la parrilla',[-2.218,-11.622],grill],
  ['La parrilla','Poné el lechón',[-2.218,-11.622],grill],
  ['La parrilla','Prendé el fuego',[-2.218,-11.622],[-2.52,1.817,-12.294]],
  ['La parrilla','Sacá el lechón',[-2.218,-11.622],grill],
  ['La cena','Llevalo a la mesa',[-.99,-8.88],dinner],
  ['La cena','Probá el lechón',[-.99,-8.88],dinner],
  ['Nochebuena','¡Brindá por Navidad!',[-.99,-8.88],[-1.736,2.13,-8.51]],
  ['Medianoche','¡Mirá el cielo!',[-.99,-8.88],[-1.32,4.4,-6.16]],
  ['Los regalos','Buscá tu regalo',[-1.685,-3.412],present],
  ['Los regalos','¡Abrí el regalo!',[-1.685,-3.412],present]
];
const smooth=(v,a=0,b=1)=>T.MathUtils.smoothstep(v,a,b);
async function init(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.045,85);
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  let ratio;
  function resize(){
    camera.aspect=innerWidth/innerHeight;camera.fov=camera.aspect<.8?76:52;
    camera.updateProjectionMatrix();
    ratio=Math.min(devicePixelRatio,1.8,Math.sqrt(1100000/(innerWidth*innerHeight)));
    renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false);
  }
  resize();addEventListener('resize',resize);
  const ambient=new T.HemisphereLight(0xfff9ed,0xe7d4c6,1.85);
  const sun=new T.DirectionalLight(0xfff0d7,2.15);sun.position.set(6,14,-7);sun.target.position.set(0,0,-5);
  sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-8,right:8,top:11,bottom:-11,near:.1,far:31});
  sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.017;sun.shadow.bias=-.00028;
  const indoor=new T.PointLight(0xffe6c9,4.7,5),lamps=new T.PointLight(0xffbf76,0,7);
  indoor.position.set(.34,2.17,.476);lamps.position.set(-1.34,3.72,-8.158);
  scene.add(ambient,sun,sun.target,indoor,lamps);
  scene.fog=new T.FogExp2(0xcfe5f2,.024);
  const [kid,sled]=await Promise.all([children(scene),flight(scene),loadMaps()]);
  const inside=kitchen(scene),yard=patio(scene);house(scene);
  const food=meal(scene),fire=flame(scene),drawSky=sky(scene),drop=gifts(scene),show=fireworks(scene);
  const activities=explore(scene,kid,inside);
  const fill=new T.PointLight(0xffefd9,0,3.3);
  fill.position.set(.38,1.79,5.14);scene.add(fill);
  const hero=kid.root,pos=hero.position,focus=V();
  const ring=mesh(scene,new T.RingGeometry(.114,.142,34),new T.MeshBasicMaterial({color:0xffdf87,side:T.DoubleSide}));
  ring.rotation.x=-pi/2;
  let stage=-1,route=[],intent=false,action=false,elapsed=0,clock=0,night=0,open=0,fall=0,desired=pi;
  let activity=null,swim=0,gate=0,yaw=pi,drag=null;
  let steering=false,walking=false;
  const canMove=()=>!!goals[stage]&&(!action||activity==='pool')&&$('choices').hidden;
  function interrupt(){route=[];intent=false;say('')}
  const pad=controls(canMove,interrupt,()=>{drag=null;desired=yaw+pi});
  const tags=prompts($('prompts'),activities,walk);
  let last=performance.now(),noteTime=0,slow=0,previous=0;
  function say(text,duration=2){
    $('note').textContent=text;$('note').hidden=!text;noteTime=duration;
  }
  function setStage(n){
    stage=n;action=false;elapsed=0;intent=false;
    $('task').hidden=$('target').hidden=!goals[n];
    $('explore').hidden=!goals[n];
    if(!goals[n])return;
    const [where,goal]=goals[n];
    $('place').textContent=where.toUpperCase();$('goal').textContent=goal;
    $('target').setAttribute('aria-label',goal);
    if(n===0)say(matchMedia('(pointer: coarse)').matches?
      'Usá la palanca o tocá el piso. Arrastrá para girar.':
      'Movete con WASD o las flechas. Arrastrá para girar.',6);
    if(n===6)say('¡Ya está doradito!');
    if(n===10){play('trineo',.55);say('¿Escuchaste esos cascabeles?')}
    if(n===11)say('¡Papá Noel dejó algo al lado de la casita!',3);
  }
  let character='nene',gift=null;
  function select(id){
    character=id;kid.select(id,true);
    for(const name of ['nene','nena'])$(name).setAttribute('aria-pressed',String(name===id));
  }
  $('nene').onclick=()=>select('nene');
  $('nena').onclick=()=>select('nena');
  $('cover').onclick=e=>{
    if(e.target!==$('cover'))return;
    const label=e.clientX<innerWidth/2?'nene':'nena';
    select(label);
  };
  function start(){
    beginAudio();stopEffects();$('cover').hidden=$('end').hidden=true;
    activities.reset();menu(false);activity=drag=null;yaw=pi;gate=swim=0;$('leave').hidden=true;
    kid.select(character,false);pos.set(0,0,3.93);hero.rotation.y=desired=pi;route=[];night=open=fall=0;
    sled.rig.visible=sled.contact.visible=false;show(-1);setStage(0);frame(0,true);
  }
  $('start').onclick=start;
  function choose(){
    $('cover').hidden=$('picker').hidden=false;$('end').hidden=true;
    stopEffects();say('');activities.reset();setStage(-1);
    pos.set(0,0,3.93);hero.rotation.y=desired=yaw=0;night=open=fall=0;
    sled.rig.visible=sled.contact.visible=false;show(-1);select(character);frame(.17,true);
  }
  $('again').onclick=choose;
  function menu(show){
    $('choices').hidden=!show;$('toggle').setAttribute('aria-expanded',String(show));
    $('score').textContent=activities.done.size+'/'+Object.keys(places).length;
    if(!show)return;
    interrupt();pad.reset();drag=null;$('choices').replaceChildren();
    for(const key of Object.keys(places)){
      const button=document.createElement('button'),tick=document.createElement('span');
      button.id='go-'+key;button.textContent=activities.label(key);
      tick.textContent=activities.done.has(key)?'✓':'›';button.append(tick);
      button.onclick=()=>walk(...places[key].where,key);
      $('choices').append(button);
    }
  }
  $('toggle').onclick=()=>menu($('choices').hidden);
  $('throw').onclick=()=>{
    if(activity!=='aim')return;
    $('throw').hidden=true;activity='fetch';elapsed=0;say('¡Buscala!',1.1);
  };
  $('leave').onclick=()=>{
    pad.reset();drag=null;
    $('leave').hidden=true;route=[V(1.84,.064,-9.89)];activity='return';say('');
  };
  function walk(x,z,use){
    if(!goals[stage]||action)return;
    pad.reset();drag=null;
    menu(false);elapsed=0;route=path(pos,x,z);intent=use;
    ring.position.copy(route.at(-1));ring.position.y+=.028;
    say(typeof use==='string'?activities.label(use):'',1.5);
  }
  function interact(){if(goals[stage])walk(...goals[stage][2],true)}
  $('task').onclick=$('target').onclick=interact;
  const ray=new T.Raycaster();
  function screen(point){
    const p=V(...point).project(camera);
    return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2,p.z];
  }
  canvas.addEventListener('pointerdown',e=>{
    if(drag||e.button!==0)return;
    if(!$('choices').hidden){menu(false);return}
    if(!canMove())return;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,angle:yaw,moved:false};
  });
  canvas.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId)drag=null});
  canvas.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId||!canMove())return;
    const dx=e.clientX-drag.x;
    if(!drag.moved&&Math.abs(dx)<7)return;
    drag.moved=true;route=[];intent=false;
    desired=drag.angle+dx*pi*1.38/Math.min(innerWidth,540);
    if(steering)yaw=desired;
  });
  canvas.addEventListener('pointerup',e=>{
    if(drag?.id!==e.pointerId)return;
    const {moved}=drag;drag=null;
    if(moved||!canMove()||pad.read().held)return;
    ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera);
    if(activity==='pool'){
      if(ray.ray.direction.y>=-.025)return;
      const p=ray.ray.at((1.073-camera.position.y)/ray.ray.direction.y,V());
      route=[V(clamp(p.x,1.79,4.13),.064,clamp(p.z,-11.91,-7.641))];
      ring.position.set(route[0].x,1.088,route[0].z);return;
    }
    const hit=(point,r)=>{
      const [x,y,z]=screen(point);
      return z<1&&z>0&&Math.hypot(x-e.clientX,y-e.clientY)<r;
    };
    let nearest=null,best=Infinity;
    for(const [key,{target}] of Object.entries(places)){
      if($('use-'+key).hidden)continue;
      const [x,y,z]=screen(target),distance=Math.hypot(x-e.clientX,y-e.clientY);
      if(z<1&&z>0&&distance<Math.min(best,62,innerWidth*.13)){nearest=key;best=distance}
    }
    if(nearest)return walk(...places[nearest].where,nearest);
    if(hit(goals[stage][3],Math.min(82,innerWidth*.147)))return interact();
    if(ray.ray.direction.y>=-.04)return;
    const p=ground(ray.ray);
    if(p.x>1.08&&p.x<4.85&&p.z< -7&&p.z> -12.54&&pos.z< -5)return walk(...places.swim.where,'swim');
    walk(p.x,p.z,false);
  });
  function finishActivity(key){
    activities.done.add(key);menu(false);
    // Leave the dog and bowl visible beside the player for another tap.
    if(key==='feed')desired=pi;
    if(key==='fetch')desired=pi+.57;
    action=false;activity=null;elapsed=0;
    $('explore').hidden=$('target').hidden=$('task').hidden=false;
    const messages={feed:'¡No dejó ni una miguita!',fetch:'¡Te trajo la pelotita!',juice:'¡Qué fresquito!',water:'¡Florecieron!',swim:'¡Qué linda estaba el agua!'};
    say(messages[key]||'');
  }
  function poolMotion(){
    if(activity==='pool'||activity==='return')return;
    const enter=activity==='swim',u=enter?elapsed:places.swim.duration-elapsed;
    gate=smooth(u,0,.53);swim=smooth(u,1.36,2.29);
    pos.set(-.194+2.034*smooth(u,.32,2.36),1.17-1.106*swim+.142*Math.sin(pi*swim),-9.89);
    desired=enter?pi/2:-pi/2;
    if(elapsed<places.swim.duration)return;
    if(!enter){finishActivity('swim');return}
    activity='pool';$('leave').hidden=false;
    say('Tocá el agua o usá la palanca para nadar.',5);
  }
  function arrive(){
    if(!intent)return;
    const key=intent;
    intent=false;action=true;elapsed=0;drag=null;$('explore').hidden=true;menu(false);
    $('target').hidden=$('task').hidden=true;
    if(typeof key==='string'){
      activity=key;activities.begin(key);
      if(key==='fetch'){
        activity='aim';desired=pi/2;$('throw').hidden=false;say('');return;
      }
      const [x,,z]=places[key].target;desired=Math.atan2(x-pos.x,z-pos.z);
      return;
    }
    const [x,,z]=goals[stage][3];desired=Math.atan2(x-pos.x,z-pos.z);
    if(stage===1)desired=pi;
    if(stage===2)desired=Math.atan2(-1.201,-6.912);
    if(stage===5){play('fuego');say('Se va cocinando…',3.5)}
    if(stage===8)say('¡Qué rico quedó!',1.9);
    if(stage===9)say('¡Por los Nonos y por todos los que estamos acá!',3);
    if(stage===10)play('trineo');
    if(stage===12)play('trineo',.55);
  }
  const durations=[.87,.24,.23,.41,.93,4.76,.88,1.1,2.3,3.2,10.08,.37,16.5];
  function advance(dt){
    previous=elapsed;elapsed+=dt;clock+=dt;noteTime-=dt;
    if(noteTime<=0)$('note').hidden=true;
    const input=pad.read();
    steering=input.held&&canMove();walking=false;
    const speed=swim?1.19:pos.z< -1.89&&pos.z> -4.07?1.035:1.59;
    if(steering&&(input.x||input.y)){
      const sin=Math.sin(yaw),cos=Math.cos(yaw);
      const dx=(input.y*sin-input.x*cos)*speed*dt,dz=(input.y*cos+input.x*sin)*speed*dt;
      const {x,z}=pos;
      if(activity==='pool'){
        pos.x=clamp(x+dx,1.79,4.13);pos.z=clamp(z+dz,-11.91,-7.641);
        walking=pos.x!==x||pos.z!==z;
      }else walking=steer(pos,dx,dz);
      desired=walking?Math.atan2(pos.x-x,pos.z-z):Math.atan2(dx,dz);
    }
    // Walking through a waypoint counts even without pressing the story button.
    if(!action&&!intent&&(walking||route.length)){
      if(stage===1&&pos.z<-.58||stage===2&&pos.z< -4.02||
        (stage===3||stage===11)&&Math.hypot(pos.x-goals[stage][2][0],pos.z-goals[stage][2][1])<.45)
        setStage(stage+1);
    }
    if(route.length){
      const to=route[0],x=to.x-pos.x,z=to.z-pos.z,d=Math.hypot(x,z);
      if(d>.016)desired=Math.atan2(x,z);
      const k=Math.min(1,dt*speed/Math.max(.0001,d));
      pos.x+=x*k;pos.z+=z*k;
      if(!swim)pos.y=T.MathUtils.damp(pos.y,height(pos.x,pos.z),21,dt);
      if(d<.014||k===1){route.shift();if(!route.length)arrive()}
    }else if(activity==='return'){activity='exit';elapsed=0}
    else if(!activity)pos.y=T.MathUtils.damp(pos.y,height(pos.x,pos.z),21,dt);
    hero.rotation.y+=Math.atan2(Math.sin(desired-hero.rotation.y),Math.cos(desired-hero.rotation.y))*(1-Math.exp(-dt*13));
    ring.visible=route.length>0&&!intent;
    if(activity){
      if(['swim','pool','return','exit'].includes(activity))poolMotion();
      else if(activity!=='aim'&&elapsed>=places[activity].duration)finishActivity(activity);
      return;
    }
    if(action){
      if(stage===9&&previous<.94&&elapsed>=.94)play('brindis');
      if(stage===10&&previous<5.64&&elapsed>=5.64){play('trineo',.64);say('¡Llegó Papá Noel!',2)}
      if(stage===12&&previous<1.38&&elapsed>=1.38)say(character==='nena'?'¡Una muñeca!':'¡Una pelota!',1.7);
      if(stage===12&&previous<3.4&&elapsed>=3.4)play('final');
      if(stage===12&&previous<10&&elapsed>=10)play('final',.55);
      if(elapsed>=durations[stage]){
        setStage(stage+1);
        if(stage===13){$('end').hidden=false;try{localStorage.setItem('nonos-fin','1')}catch{}}
      }
    }
  }
  function objects(dt){
    const story=action&&!activity,t=story?elapsed:0;
    const sideHand=activities.update(activity,elapsed,clock,swim);
    const f=smooth(t,.16,.77),held=stage>0&&stage<4||stage===4&&t<.77||stage===6&&t>.13||stage===7&&t<.77;
    const eat=stage===8&&story,toast=stage===9&&story;
    const lift=eat||toast?smooth(t,.16,.98)*(1-smooth(t,toast?2.32:1.51,toast?3:2.18)):0;
    const hand=V(-.22,.879,.355).lerp(toast?V(-.257,1.26,.257):V(-.052,1.139,.147),lift);
    const anim=swim?'idle':walking||route.length||activity==='swim'||activity==='exit'?'walk':stage===12&&t>1.1?'cheer':stage===12&&story?'pickup':stage===5&&t>0&&t<1.1?'interact':'idle';
    kid.update(dt,anim,!activity&&(held||stage===0&&t>.12),sideHand||(eat||toast?hand.toArray():null),swim);
    if(stage===10&&story)kid.bones.Head.rotation.x=-.48*smooth(t,0,1)*(1-smooth(t,6,9));
    const {tray,juice,bite}=food;
    const carry=hero.localToWorld(V(0,.869,.407));
    const A=V(...counter),B=V(...grill),C=V(...dinner);
    tray.position.copy(stage<0?A:stage===0?A.lerp(carry,f):stage<4?carry:stage===4?carry.lerp(B,f):stage===5?B:stage===6?B.lerp(carry,f):stage===7?carry.lerp(C,f):C);
    // While using both hands, park the serving tray at its last safe surface.
    if(activity&&held)tray.position.copy(stage<=4?A:B);
    tray.rotation.y=activity&&held?0:held||stage===0&&t>.1?hero.rotation.y:stage>=8?pi/2:0;
    food.plate.visible=!(stage===5||stage===6&&t<.12||stage===4&&t>.76);
    tray.scale.setScalar(held?.87:1);
    food.cook(stage<5?0:stage===5?smooth(t,.53,4.43):1);
    food.serve(stage<8?0:stage===8?smooth(t,.36,1.12):1);
    juice.position.set(-1.717,1.969,-8.454);
    if(toast)juice.position.lerp(hero.localToWorld(hand.clone()),smooth(lift,0,.5));
    bite.visible=eat&&t<1.194&&t>.28;
    if(bite.visible)bite.position.copy(hero.localToWorld(hand.add(V(.024,.066,.043))));
    fire(clock,stage===5?smooth(t,0,.48)*(1-.65*smooth(t,3.21,4.59)):stage>=6?.31:0);
    if(stage===10&&story){sled.update(dt,t);fall=t}
    if(stage===12&&story)open=smooth(t,.52,1.41);
    gift=drop(fall,open,character);
    if(stage===12&&t>3.1)show(t-3.21);
    if(stage===13)show((elapsed+13.29)%14);
    night=stage<5?0:stage===5?.45*smooth(t,1,4.7):stage<8?.45:stage===8?.45+.27*smooth(t,0,2):stage===9?.72+.28*smooth(t,0,3):1;
    sun.intensity=2.31-1.92*night;ambient.intensity=1.647-.88*night;
    ambient.color.set(0xfffbef).lerp(new T.Color(0x99baff),night);
    sun.color.set(0xfff2da).lerp(new T.Color(0xffae67),Math.sin(pi*night)).lerp(new T.Color(0x7898ed),night**4);
    const giftsVisible=stage>=11||stage===10&&t>6;
    lamps.position.set(giftsVisible?-.69:-1.34,giftsVisible?3.008:3.72,giftsVisible?-3.611:-8.158);
    lamps.intensity=night*(giftsVisible?5.3:10);
    scene.fog.color.set(0xcfe5f2).lerp(new T.Color(0x1b2647),night);
    yard.ripple(clock,night,gate);
  }
  function shoot(dt,snap){
    const {z}=pos,story=action&&!activity,t=story?elapsed:0;
    const portrait=camera.aspect<.8;
    // Hold a stable screen-relative basis while steering, then follow the new heading.
    if(!steering)yaw+=Math.atan2(Math.sin(hero.rotation.y-yaw),Math.cos(hero.rotation.y-yaw))*(snap?1:1-Math.exp(-dt*6.2));
    let {eye,look,distance}=follow(pos,yaw,portrait,swim>.33);
    let closeup=false;
    const shot=(a,b,k=1)=>{eye.lerp(V(...a),k);look.lerp(V(...b),k);closeup=true};
    fill.intensity=stage<0?1.42:0;
    if(stage<0){
      const stacked=camera.aspect<1.3,compact=stacked&&innerHeight<720;
      const span=Math.tan(camera.fov*pi/360);
      const distance=stacked?Math.max(compact?1.71:1.572,.699/camera.aspect)/span:2.036;
      shot([0,1.035,3.93+distance],[0,stacked?(compact?.626:.747):.675,3.93]);
    }
    if(activity==='feed'||activity==='aim'||activity==='fetch'){
      const [eye,look]=activities.dogShot(activity!=='feed',activity==='aim'?0:elapsed,portrait);
      shot(eye,look);
    }
    if(activity==='juice')shot([1.433,1.503,1.713],[-.392,.977,2.244]);
    if(activity==='tv')shot([.982,1.568,4.543],[-1.023,1.201,5.546]);
    if(activity==='tree')shot([1.566,1.625,-1.836],[2.79,1.053,-.805]);
    if(activity==='water')shot([2.689,1.634,-.346],[2.116,.89,-1.651]);
    if(activity==='swim'||activity==='exit')shot([.284,3.193,-11.84],[.832,1.64,-9.887]);
    if(story&&stage>=3&&stage<=6){
      shot([-.854,3.119,-10.166],[-2.316,2.106,-12.114]);
      if(stage===5)shot([-2.832,2.537,-11.208],[-2.548,2.041,-12.472],smooth(t,0,.946)*(1-smooth(t,3.992,4.76)));
    }
    if(story&&stage>=7&&stage<=10)shot([-.128,3.149,-7.258],[-1.536,2.019,-8.844]);
    if(stage===9&&story)shot([-2.712,2.554,-8.182],[-1.31,2.086,-8.744]);
    if(stage===10&&story){
      const k=smooth(t,.03,1.53),follow=clamp(sled.rig.position.x+1.57,-13.3,1.131);
      shot([-1.056,3.555,-9.093],[follow,10.29,1.08],k);
      shot([follow+1.56,10.25,portrait?-8.582:-5.32],[follow,9.917,1.12],smooth(t,1.115,3.42));
      shot([-.457,4.084,-7.772],[-1.59,Math.max(1.54,10.17-9.16*clamp((t-6.247)/2.44,0,1)**2),-2.46],smooth(t,6.114,8.709));
    }
    if(story&&stage>=11||stage===13){
      shot([-.049,2.655,-4.566],[-1.794,1.723,-3.112]);
      if(character==='nena'&&stage===12&&t>0)
        shot([-.317,2.164,-4.183],[-1.79,1.898,-3.036],smooth(t,.23,1.125));
      if(stage===12&&t>2.51||stage===13)shot([-.61,3.565,-9.23],[.45,16.6,6.29],stage===13?1:smooth(t,2.51,3.987));
    }
    const amount=snap?1:1-Math.exp(-dt*(activity==='fetch'?28:closeup?6.9:19));
    camera.position.lerp(eye,amount);focus.lerp(look,amount);
    camera.lookAt(focus);camera.updateMatrixWorld();
    hero.visible=closeup||distance>.59;
    yard.strings.visible=!(stage===10&&story||stage===12&&story||stage===13);
    yard.roof.visible=!(camera.position.y>2.48&&camera.position.z> -2.88&&z< -2.29);
    drawSky(camera.position,night);
    $('motion').hidden=!canMove();
    $('prompts').hidden=!canMove()||action;
    if(goals[stage]&&!action){
      const [sx,sy,depth]=screen(goals[stage][3]);
      const marker=$('target');
      const dock=depth>1||depth<0||sx<0||sx>innerWidth||sy>innerHeight||
        (stage!==10&&sy<0)||(stage===0&&pos.z<-.4);
      $('task').classList.toggle('docked',dock);
      marker.classList.toggle('docked',dock);
      const header=$('task').getBoundingClientRect();
      const nearCenter=Math.abs(sx-innerWidth*.5)<innerWidth*.116&&sy>innerHeight*.436;
      const left=nearCenter?sx+innerWidth*.192:sx;
      const top=stage===10?innerHeight*.23:sy-41;
      const x=dock?header.left+24:clamp(left,34,innerWidth-34);
      const y=dock?header.top+header.height/2:clamp(top,header.bottom+35,innerHeight-155);
      marker.style.left=x+'px';marker.style.top=y+'px';
      if(!$('prompts').hidden)tags(pos,screen,{x,y,half:33,gap:56},header.bottom);
    }
  }
  function frame(dt,snap=false){
    advance(dt);objects(dt);shoot(dt,snap);renderer.render(scene,camera);
  }
  function loop(now){
    const delta=(now-last)*.001;last=now;
    if(!document.hidden){
      if(delta>.041&&delta<.16)slow++;else slow=Math.max(0,slow-1);
      if(slow>41&&ratio>1){ratio=Math.max(1,ratio*.785);renderer.setPixelRatio(ratio);slow=0}
      frame(clamp(delta,0,.098));
    }
    requestAnimationFrame(loop);
  }
  choose();
  $('start').disabled=false;$('start').textContent='Jugar';
  window.__nonos=()=>({stage,character,gift,action,activity,done:[...activities.done],elapsed,night,yaw,eye:camera.position.toArray(),position:pos.toArray(),moving:walking||!!route.length,...renderer.info.render});
  requestAnimationFrame(loop);
}
init().catch(error=>{
  console.error(error);$('start').disabled=false;$('start').textContent='Reintentá';$('start').onclick=()=>location.reload();
});
