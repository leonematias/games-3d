import * as T from 'three';
import {V,loadMaps,pi,clamp,mesh} from './mesh.js';
import {kitchen} from './kitchen.js';
import {patio,grill,dinner} from './patio.js';
import {house} from './house.js';
import {boy,meal} from './actor.js';
import {flame,flight,fireworks,gifts,sky} from './night.js';
import {path,height,ground} from './walk.js';
import {beginAudio,play,stopEffects} from './audio.js';

const $=id=>document.getElementById(id),canvas=$('view');
const counter=[1.208,.903,1.372],present=[-1.843,1.41,-2.701];
const goals=[
  ['La cocina','Agarrá el lechón',[.916,2.163],counter],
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
  const [kid,sled]=await Promise.all([boy(scene),flight(scene),loadMaps()]);
  const inside=kitchen(scene),yard=patio(scene),facade=house(scene);
  const food=meal(scene),fire=flame(scene),drawSky=sky(scene),drop=gifts(scene),show=fireworks(scene);
  const hero=kid.root,pos=hero.position,focus=V();
  const ring=mesh(scene,new T.RingGeometry(.114,.142,34),new T.MeshBasicMaterial({color:0xffdf87,side:T.DoubleSide}));
  ring.rotation.x=-pi/2;
  let stage=-1,route=[],intent=false,action=false,elapsed=0,clock=0,night=0,open=0,fall=0,desired=pi;
  let last=performance.now(),noteTime=0,slow=0,previous=0;
  function say(text,duration=2){
    $('note').textContent=text;$('note').hidden=!text;noteTime=duration;
  }
  function setStage(n){
    stage=n;action=false;elapsed=0;intent=false;
    $('task').hidden=$('target').hidden=!goals[n];
    if(!goals[n])return;
    const [where,goal]=goals[n];
    $('place').textContent=where.toUpperCase();$('goal').textContent=goal;
    $('target').setAttribute('aria-label',goal);
    if(n===0)say('Tocá el piso para caminar o la estrella para interactuar.',6);
    if(n===6)say('¡Ya está doradito!');
    if(n===10){play('trineo',.55);say('¿Escuchaste esos cascabeles?')}
    if(n===11)say('¡Papá Noel dejó algo al lado de la casita!',3);
  }
  function start(){
    beginAudio();stopEffects();$('cover').hidden=$('end').hidden=true;
    pos.set(0,0,3.93);hero.rotation.y=desired=pi;route=[];night=open=fall=0;
    sled.rig.visible=sled.contact.visible=false;show(-1);setStage(0);frame(0,true);
  }
  $('start').onclick=$('again').onclick=start;
  function walk(x,z,use){
    if(!goals[stage]||action)return;
    elapsed=0;route=path(pos,x,z);intent=use;
    ring.position.copy(route.at(-1));ring.position.y+=.028;
    say('');
  }
  function interact(){if(goals[stage])walk(...goals[stage][2],true)}
  $('target').onclick=interact;
  const ray=new T.Raycaster();
  function screen(point){
    const p=V(...point).project(camera);
    return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2,p.z];
  }
  canvas.addEventListener('pointerup',e=>{
    if(action||!goals[stage])return;
    const [x,y,z]=screen(goals[stage][3]);
    if(z<1&&Math.hypot(x-e.clientX,y-e.clientY)<Math.min(92,innerWidth*.18))return interact();
    ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera);
    if(ray.ray.direction.y>=-.04)return;
    const p=ground(ray.ray);
    if(stage===1&&p.z<=-.44 || stage===2&&p.z< -1.86)return interact();
    if(stage===11&&p.z> -3.45)return interact();
    walk(p.x,p.z,false);
  });
  function arrive(){
    if(!intent)return;
    intent=false;action=true;elapsed=0;
    $('target').hidden=$('task').hidden=true;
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
    if(route.length){
      const to=route[0],x=to.x-pos.x,z=to.z-pos.z,d=Math.hypot(x,z);
      const speed=pos.z< -1.89&&pos.z> -4.07?1.035:1.59;
      if(d>.016)desired=Math.atan2(x,z);
      const k=Math.min(1,dt*speed/Math.max(.0001,d));
      pos.x+=x*k;pos.z+=z*k;
      pos.y=T.MathUtils.damp(pos.y,height(pos.x,pos.z),21,dt);
      if(d<.014||k===1){route.shift();if(!route.length)arrive()}
    }else pos.y=T.MathUtils.damp(pos.y,height(pos.x,pos.z),21,dt);
    hero.rotation.y+=Math.atan2(Math.sin(desired-hero.rotation.y),Math.cos(desired-hero.rotation.y))*(1-Math.exp(-dt*13));
    ring.visible=route.length>0&&!intent;
    if(action){
      if(stage===9&&previous<.94&&elapsed>=.94)play('brindis');
      if(stage===10&&previous<5.64&&elapsed>=5.64){play('trineo',.64);say('¡Llegó Papá Noel!',2)}
      if(stage===12&&previous<1.38&&elapsed>=1.38)say('¡Una pelota!',1.7);
      if(stage===12&&previous<3.4&&elapsed>=3.4)play('final');
      if(stage===12&&previous<10&&elapsed>=10)play('final',.55);
      if(elapsed>=durations[stage]){
        setStage(stage+1);
        if(stage===13){$('end').hidden=false;try{localStorage.setItem('nonos-fin','1')}catch{}}
      }
    }
  }
  function objects(dt){
    const t=action?elapsed:0;
    const f=smooth(t,.16,.77),held=stage>0&&stage<4||stage===4&&t<.77||stage===6&&t>.13||stage===7&&t<.77;
    const eat=stage===8&&action,toast=stage===9&&action;
    const lift=eat||toast?smooth(t,.16,.98)*(1-smooth(t,toast?2.32:1.51,toast?3:2.18)):0;
    const hand=V(-.22,.879,.355).lerp(toast?V(-.257,1.26,.257):V(-.052,1.139,.147),lift);
    const anim=route.length?'walk':stage===12&&t>1.1?'cheer':stage===12&&action?'pickup':stage===5&&t>0&&t<1.1?'interact':'idle';
    kid.update(dt,anim,held||stage===0&&t>.12,eat||toast?hand.toArray():null);
    if(stage===10&&action)kid.bones.Head.rotation.x=-.48*smooth(t,0,1)*(1-smooth(t,6,9));
    const {tray,juice,bite}=food;
    const carry=hero.localToWorld(V(0,.869,.407));
    const A=V(...counter),B=V(...grill),C=V(...dinner);
    tray.position.copy(stage<0?A:stage===0?A.lerp(carry,f):stage<4?carry:stage===4?carry.lerp(B,f):stage===5?B:stage===6?B.lerp(carry,f):stage===7?carry.lerp(C,f):C);
    tray.rotation.y=held||stage===0&&t>.1?hero.rotation.y:stage>=8?pi/2:0;
    food.plate.visible=!(stage===5||stage===6&&t<.12||stage===4&&t>.76);
    tray.scale.setScalar(held?.87:1);
    food.cook(stage<5?0:stage===5?smooth(t,.53,4.43):1);
    food.serve(stage<8?0:stage===8?smooth(t,.36,1.12):1);
    juice.position.set(-1.717,1.969,-8.454);
    if(toast)juice.position.lerp(hero.localToWorld(hand.clone()),smooth(lift,0,.5));
    bite.visible=eat&&t<1.194&&t>.28;
    if(bite.visible)bite.position.copy(hero.localToWorld(hand.add(V(.024,.066,.043))));
    fire(clock,stage===5?smooth(t,0,.48)*(1-.65*smooth(t,3.21,4.59)):stage>=6?.31:0);
    if(stage===10&&action){sled.update(dt,t);fall=t}
    if(stage===12&&action)open=smooth(t,.52,1.41);
    drop(fall,open);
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
    yard.ripple(clock,night);
  }
  function shoot(dt,snap){
    const {x,y,z}=pos,t=action?elapsed:0;
    const portrait=camera.aspect<.8;
    let eye=V(x+.317,y+1.87,z+2.212),look=V(x,y+.814,z-.628);
    const shot=(a,b,k=1)=>{eye.lerp(V(...a),k);look.lerp(V(...b),k)};
    if(z>-.81){
      const k=smooth(z,-.81,1.3);
      shot([.198,1.812,z+2.129],[x*.48+.187,.844,z-.562],k);
      if(stage<=0)shot([.347,1.722,portrait?6.394:6.932],[.065,.874,1.572],stage<0?1:smooth(z,2,3.925));
    }
    if(z<.43&&z> -5.87){
      const k=smooth(-z,-.43,1.416)*(1-smooth(-z,3.688,5.87));
      shot([.354,1.897+y*.338,z+2.131],[x*.68-.2,y+1.022,z-1.112],k);
    }
    if(z< -4.41){
      shot([x-.455,y+2.517,z+2.617],[x+.566,y+.58,z-1.02],smooth(-z,4.41,5.55));
      const k=smooth(-z,9.82,11.588);
      shot([-.854,3.119,-10.166],[-2.316,2.106,-12.114],k);
      if(stage===5&&action)shot([-2.832,2.537,-11.208],[-2.548,2.041,-12.472],smooth(t,0,.946)*(1-smooth(t,3.992,4.76)));
    }
    if(stage===7&&z< -7.64){
      shot([portrait?3.057:1.613,3.962,-10.416],[-1.618,1.974,-10.259]);
    }
    if(stage>=8&&stage<=10){
      const k=1-smooth(Math.abs(z+8.88),.12,2.21);
      shot([-.128,3.149,-7.258],[-1.536,2.019,-8.844],k);
    }
    if(stage===10&&action){
      const k=smooth(t,.03,1.53),follow=clamp(sled.rig.position.x+1.57,-13.3,1.131);
      shot([-1.056,3.555,-9.093],[follow,10.29,1.08],k);
      shot([follow+1.56,10.25,portrait?-8.582:-5.32],[follow,9.917,1.12],smooth(t,1.115,3.42));
      shot([-.457,4.084,-7.772],[-1.59,Math.max(1.54,10.17-9.16*clamp((t-6.247)/2.44,0,1)**2),-2.46],smooth(t,6.114,8.709));
    }
    if(stage>=11&&z< -2.23){
      shot([x+.372,y+2.242,z-2.482],[x-.195,y+.71,z+1.341]);
      if(z> -5.27)shot([-.049,2.655,-4.566],[-1.794,1.723,-3.112],smooth(z,-5.27,-3.94));
      if(stage===12&&t>2.51||stage===13)shot([-.61,3.565,-9.23],[.45,16.6,6.29],stage===13?1:smooth(t,2.51,3.987));
    }
    if(!portrait&&stage>0&&stage<10&&stage!==7)eye.lerp(look,-.165);
    // Keep the player in frame on detours between the table and the kitchen.
    if(!action&&stage<11&&z>1.72&&x>1.315)
      shot([.431,2.128,z+1.836],[x,.741,z],smooth(x,1.315,2.018));
    const amount=snap?1:1-Math.exp(-dt*6.9);
    camera.position.lerp(eye,amount);focus.lerp(look,amount);
    camera.lookAt(focus);camera.updateMatrixWorld();
    const back=stage===7&&z< -7.64||stage>=11&&z< -2.23||stage===10&&action;
    yard.lower.visible=z> -8.18||back;
    yard.strings.visible=!(stage===10&&action||stage>=12||stage===7);
    inside.visible=z>-.68||back;yard.roof.visible=z> -2.39||back;facade.visible=back;
    drawSky(camera.position,night);
    if(goals[stage]&&!action){
      const [sx,sy,depth]=screen(goals[stage][3]);
      const marker=$('target');
      marker.style.left=clamp(depth>1?innerWidth/2:sx,34,innerWidth-34)+'px';
      marker.style.top=clamp(stage===10?innerHeight*.23:depth>1?innerHeight-98:sy-41,innerHeight<510?84:124,innerHeight-49)+'px';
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
  hero.rotation.y=pi;frame(0,true);
  $('start').disabled=false;$('start').textContent='Jugar';
  window.__nonos=()=>({stage,action,elapsed,night,position:pos.toArray(),moving:!!route.length,...renderer.info.render});
  requestAnimationFrame(loop);
}
init().catch(error=>{
  console.error(error);$('start').disabled=false;$('start').textContent='Reintentá';$('start').onclick=()=>location.reload();
});
