import * as T from '../nuclear-tank-mobile/vendor/three.module.js';
import {build,views,rooms} from './house.js';
import {inspector} from '../lighting/inspector.js';
import {lighting,pipeline} from './light.js';

const $=id=>document.getElementById(id),canvas=document.querySelector('canvas');
const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
const {sin,cos,hypot}=Math,clamp=T.MathUtils.clamp;
async function run(){
  const renderer=new T.WebGLRenderer({canvas,alpha:false});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(63,1,.035,65);
  const house=build(),rig=await lighting(scene,house,touch),{us}=rig;
  const targets=[],draw=pipeline(renderer,scene,camera,rig,touch,targets);
  const layers={aoWeight:'Occlusion',skyWeight:'Sky fill',bounceWeight:'Bounce',sunWeight:'Direct sun',
    glossWeight:'Highlights',detail:'Fine detail',bloomWeight:'Bloom',beamWeight:'Shafts'};
  const config={mode:0,freeze:false,quality:'Auto',exposure:1};
  for(const key in layers)config[key]=1;
  const tool=inspector({renderer,scene,layers,config,targets,depth:{sun:us.solar.value,packed:true},
    modes:['Final','Occlusion','Sun visibility','Lamp bake','Sun map'],dock:'right:126px;',onOpen:()=>panel(false)});
  tool.visible(false);
  let x,z,yaw,pitch,started=false,time=0,last=0,beams=1,fire=1;
  const input=new Set(),stick=new T.Vector2();
  const names=['Sunset','Blinds down','Living room','Dining room','Study','Fireplace','Light shafts','Hand lamp · F'];
  const active=names.map((_,i)=>i!==7),buttons=[];
  function toggle(i){
    active[i]=!active[i];buttons[i].setAttribute('aria-pressed',active[i]);
  }
  names.forEach((name,i)=>{
    const b=document.createElement('button');b.textContent=name;b.setAttribute('aria-pressed',active[i]);
    b.onclick=()=>toggle(i);buttons.push(b);$('switches').append(b);
  });
  function view(i){if(tool.locked)return;[x,z,yaw,pitch]=views[i];}
  view(0);
  function panel(open){
    $('controls').hidden=!open;$('lights').setAttribute('aria-expanded',open);
  }
  [...rooms,'Hearth'].forEach((name,i)=>{
    const b=document.createElement('button');b.textContent=name;b.onclick=()=>{view(i);panel(false);};
    $('views').append(b);
  });
  $('lights').onclick=()=>panel($('controls').hidden);
  if(touch){
    document.body.classList.add('touch');
    $('hint').textContent='Left thumb to walk · Drag right to look';
  }
  function start(){
    if(started)return;
    started=true;tool.visible(true);$('cover').hidden=true;$('hud').hidden=false;
    setTimeout(()=>$('hint').style.opacity=0,6500);
  }
  $('enter').onclick=start;
  let move,look;
  function reset(){
    input.clear();move=look=null;stick.set(0,0);$('pad').firstElementChild.style.transform='';
  }
  addEventListener('blur',reset);
  addEventListener('keydown',e=>{
    if(e.repeat)return;
    if(e.code==='Escape'){
      if(!$('controls').hidden)panel(false);else location.href='/games-3d/#experiments';
    }
    if(!started){
      if(e.code==='Enter'&&e.target===document.body)start();
      return;
    }
    if(e.code==='KeyF')toggle(7);
    if(e.code==='KeyL'){ tool.visible(true); $('hud').hidden=$('exit').hidden=false;panel($('controls').hidden); }
    if(e.code==='KeyH'){
      panel(false);$('exit').hidden=$('hud').hidden=!$('hud').hidden;tool.visible(!$('hud').hidden);
    }
    if(/^Digit[1-4]$/.test(e.code))view(Number(e.code.at(-1))-1);
    input.add(e.code);
  });
  addEventListener('keyup',e=>input.delete(e.code));
  canvas.onpointerdown=e=>{
    if(!started)return;
    panel(false);
    const o={id:e.pointerId,x:e.clientX,y:e.clientY};
    if(e.pointerType==='touch'&&o.x<innerWidth*.45){
      move=o;
      $('pad').style.left=o.x-47+'px';$('pad').style.top=o.y-47+'px';
    }else look=o;
    canvas.setPointerCapture(o.id);
  };
  canvas.onpointermove=e=>{
    if(tool.locked)return;
    if(move?.id===e.pointerId){
      stick.set((e.clientX-move.x)/39,(e.clientY-move.y)/39).clampLength(0,1);
      $('pad').firstElementChild.style.transform='translate('+stick.x*31+'px,'+stick.y*31+'px)';
    }else if(look?.id===e.pointerId){
      const speed=2.4/Math.max(550,innerHeight);
      yaw+=(e.clientX-look.x)*speed;pitch-= (e.clientY-look.y)*speed;
      look.x=e.clientX;look.y=e.clientY;
    }
  };
  canvas.onlostpointercapture=e=>{
    if(e.pointerId===look?.id)look=null;
    if(e.pointerId===move?.id){
      move=null;stick.set(0,0);$('pad').firstElementChild.style.transform='';
      $('pad').style.left=$('pad').style.top='';
    }
  };
  const clear=(x,z)=>Math.abs(x)<3.06&&Math.abs(z)<9.88&&!house.blocks.some(([l,r,a,b])=>
    hypot(x-clamp(x,l,r),z-clamp(z,a,b))<.212);
  function walk(dt){
    const key=id=>Number(input.has(id));
    yaw+=(key('ArrowRight')-key('ArrowLeft'))*dt*1.55;
    pitch=clamp(pitch,-1.34,1.32);
    const f=key('KeyW')+key('ArrowUp')-key('KeyS')-key('ArrowDown')-stick.y;
    const r=key('KeyD')-key('KeyA')+stick.x;
    const speed=dt*1.82/Math.max(1,hypot(f,r));
    const dx=(f*sin(yaw)+r*cos(yaw))*speed,dz=(r*sin(yaw)-f*cos(yaw))*speed;
    if(clear(x+dx,z))x+=dx;
    if(clear(x,z+dz))z+=dz;
  }
  let pixels=touch?690000:1850000;
  let previousQuality;
  function size(){
    previousQuality=config.quality;
    const budget=config.quality==='Auto'?pixels:config.quality==='Low'?430000:2000000;
    const scale=Math.min(devicePixelRatio,Math.sqrt(budget/(innerWidth*innerHeight)));
    renderer.setSize(Math.round(innerWidth*scale),Math.round(innerHeight*scale),false);
    camera.aspect=innerWidth/innerHeight;camera.fov=camera.aspect<.84?77:61;camera.updateProjectionMatrix();
  }
  addEventListener('resize',size);size();
  let frames=0,elapsed=0;
  function frame(now){
    const delta=(now-last)*.001,dt=Math.min(.06,delta);last=now;if(!config.freeze)time+=dt;
    if(previousQuality!==config.quality)size();
    for(const key in layers)us[key].value=config[key];
    us.debugView.value=config.mode;us.exposure.value=config.exposure;
    if(started&&!tool.locked)walk(dt);
    camera.position.set(x,1.46,z);camera.rotation.set(pitch,-yaw,0,'YXZ');
    const mix=(a,b)=>{
      if(config.freeze)return Number(b);
      const next=T.MathUtils.damp(a,Number(b),6,dt);
      return Math.abs(next-Number(b))<.001?Number(b):next;
    };
    us.clock.value=time;
    us.blind.value=mix(us.blind.value,!active[1]);
    us.day.value=mix(us.day.value,active[0]);
    beams=mix(beams,active[6]);
    us.torch.value=mix(us.torch.value,active[7]);
    const power=us.power.value;
    for(let i=0;i<3;i++)power.setComponent(i,mix(power.getComponent(i),active[i+2]));
    fire=mix(fire,active[5]);
    power.w=fire*(1+.113*sin(time*18)+.061*sin(time*27));
    draw(canvas.width,canvas.height,beams);
    tool.end(now);
    if(started&&!config.freeze&&config.quality==='Auto'&&delta<.2){
      frames++;elapsed+=delta;
      if(elapsed>1.4){
        const hz=frames/elapsed,old=pixels;
        if(hz<29)pixels=Math.max(touch?340000:650000,pixels*.78);
        if(hz>54)pixels=Math.min(touch?900000:1850000,pixels*1.08);
        if(old!==pixels)size();
        frames=elapsed=0;
      }
    }
    requestAnimationFrame(frame);
  }
  frame(performance.now());$('enter').disabled=false;$('enter').textContent='Enter house';
  window.__afterglow=()=>({x,z,yaw,pitch,active,time,pixels:canvas.width*canvas.height,...renderer.info.render});
}
run().catch(error=>{console.error(error);$('enter').textContent=error.message;});
