import * as T from 'three';
import {inspector} from '../lighting/inspector.js';
import {guide} from './guide.js';
import {wildlife} from './wildlife.js';
import {boundary} from './habitats.js';
import {jungle} from './grove.js';
import {atmosphere,pool,motes,rendererPass} from './air.js';
import {createSounds} from '../rift-hunt/sounds.js';

const canvas=document.querySelector('canvas'),stick=document.querySelector('#stick');
const mobile=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0;
const button=document.querySelector('#sound'),keys=new Set();
const clamp=T.MathUtils.clamp;
let ctx,sounds,muted=false,bird=1,river=0,insects=0;
function unlock(){
  if(!ctx){
    ctx=new AudioContext();
    const volume=ctx.createGain();
    volume.gain.value=.68;volume.connect(ctx.destination);
    sounds=createSounds({context:ctx,destination:volume});
  }
  if(!muted&&ctx.state!=='running')ctx.resume();
}
function toggle(){
  muted=!muted;
  button.textContent=muted?'Sound off':'Sound on';
  if(muted)ctx?.suspend();else unlock();
  reveal();
}
button.onclick=toggle;
function listen(dt,x,z,yaw){
  if(!sounds||muted)return;
  if((bird-=dt)<0){sounds.bird();bird=3+Math.random()*6;}
  if((insects-=dt)<0){sounds.jungle();insects=2.78;}
  if((river-=dt)<0){
    const d=Math.hypot(x-.5,z+.8);
    sounds.river(((.5-x)*Math.cos(yaw)-(.8+z)*Math.sin(yaw))/(1+d),1.55/(2+d*.68));
    river=1.55;
  }
}

let hide;
function reveal(){
  document.body.classList.add('show');
  clearTimeout(hide);hide=setTimeout(()=>document.body.classList.remove('show'),4300);
}
function conceal(){
  document.body.classList.remove('show');
  if(document.activeElement===button)button.blur();
}
const pad=new T.Vector2();
let move,look,yaw=.133,pitch=-.11;
function reset(){
  move=look=null;stick.hidden=true;keys.clear();pad.set(0,0);
}
function controls(journal,tool){
  if(mobile)document.querySelector('#hint span').textContent='Left thumb to walk · Drag right to look';
  addEventListener('keydown',e=>{
    if(journal.keydown(e))return;
    if(e.code==='Escape'){location.href='/games-3d/#experiments';return;}
    if(e.code==='KeyM'&&!e.repeat){toggle();return;}
    if(!/^(Key[WASD]|Arrow(Left|Right|Up|Down))$/.test(e.code))return;
    e.preventDefault();keys.add(e.code);conceal();unlock();
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  addEventListener('blur',reset);
  document.addEventListener('visibilitychange',()=>{
    reset();
    if(document.hidden)ctx?.suspend();else if(ctx&&!muted)ctx.resume();
  });
  canvas.onpointerdown=e=>{
    const point={id:e.pointerId,x:e.clientX,y:e.clientY,drag:false};
    if(e.pointerType!=='mouse'&&e.clientX<innerWidth/2){
      if(move)return;
      move=point;
      stick.style.left=move.x+'px';stick.style.top=move.y+'px';
      stick.firstChild.style.transform='none';stick.hidden=false;
    }else{
      if(look)return;
      look=point;
    }
    canvas.setPointerCapture(e.pointerId);unlock();
  };
  canvas.onpointermove=e=>{
    if(tool.locked)return;
    const p=move?.id===e.pointerId?move:look?.id===e.pointerId?look:null;
    if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(!p.drag&&Math.hypot(dx,dy)<3)return;
    p.drag=true;conceal();
    if(p===move){
      pad.set(dx,dy).divideScalar(48).clampLength(0,1);
      stick.firstChild.style.transform='translate('+pad.x*38+'px,'+pad.y*38+'px)';
    }else{
      const rate=2.12/Math.max(390,Math.min(innerHeight,innerWidth));
      yaw+=dx*rate;pitch=clamp(pitch-dy*rate,-1.48,1.48);
      p.x=e.clientX;p.y=e.clientY;
    }
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(move?.id===e.pointerId){
      if(!move.drag)reveal();
      move=null;stick.hidden=true;pad.set(0,0);
    }
    if(look?.id===e.pointerId){if(!look.drag)reveal();look=null;}
  };
  canvas.oncontextmenu=e=>e.preventDefault();
}

async function start(){
  const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance'});
  if(!renderer.capabilities.isWebGL2)throw Error('WebGL 2 is required');
  renderer.info.autoReset=false;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(63,1,.04,60);
  const forest=await jungle(scene);
  atmosphere(scene,forest.uniforms);
  const wake=pool(scene,renderer,forest);
  motes(scene,forest.uniforms);
  const animals=await wildlife(scene,forest);
  const targets=[],draw=rendererPass(renderer,camera,scene,forest.uniforms,mobile,targets);
  const layers={labSun:'Direct sun',labSky:'Sky fill',labAO:'Occlusion',labGloss:'Highlights',labShafts:'Light shafts',
    labBloom:'Bloom',labDetail:'Fine detail',labWater:'Reflections',labFog:'Distance fog'};
  const config={mode:0,freeze:false,quality:'Auto',exposure:1};
  for(const key in layers)config[key]=1;
  const tool=inspector({renderer,scene,layers,config,targets,dock:'top:120px;',
    modes:['Final','Sky access','Sun visibility','Sun map','Sky map'],
    depth:{sun:forest.uniforms.sunMap.value,sky:forest.uniforms.skyMap.value}});
  let quality;
  const maxPixels=mobile?900000:2200000;
  let pixels=mobile?640000:maxPixels;
  function resize(){
    const aspect=innerWidth/innerHeight;
    camera.aspect=aspect;camera.fov=aspect<1?78:63;
    camera.updateProjectionMatrix();
    quality=config.quality;
    const budget=quality==='Auto'?pixels:quality==='Low'?430000:2000000;
    const scale=Math.min(devicePixelRatio,Math.sqrt(budget/(innerWidth*innerHeight)));
    renderer.setSize(Math.round(innerWidth*scale),Math.round(innerHeight*scale),false);
  }
  resize();addEventListener('resize',resize);
  let x=-.94,z=4.28,y=forest.footing(x,z)+1.54,clock=0,steps=0;
  let last=performance.now(),windowTime=0,frames=0,fast=0;
  const velocity=new T.Vector2(),axis=new T.Vector2();
  const down=k=>Number(keys.has(k));
  function slide(p){
    for(const [cx,cz,r] of forest.obstacles){
      const dx=p.x-cx,dz=p.z-cz,dd=dx*dx+dz*dz;
      if(dd>=r*r)continue;
      const d=Math.sqrt(dd);
      p.x=cx+r*(d?dx/d:1);p.z=cz+r*(d?dz/d:0);
    }
    x=clamp(p.x,-boundary,boundary);
    z=clamp(p.z,-boundary,boundary);
  }
  const render=()=>draw(canvas.width,canvas.height);
  const journal=guide(forest,animals,()=>{reset();velocity.set(0,0);conceal();});
  function frame(now){
    if(journal.paused(camera,render)){last=now;requestAnimationFrame(frame);return;}
    const elapsed=(now-last)*.001,dt=clamp(elapsed,0,.066);
    last=now;
    if(quality!==config.quality)resize();
    if(!config.freeze)clock+=dt;
    for(const key in layers)forest.uniforms[key].value=config[key];
    forest.uniforms.labMode.value=config.mode;
    forest.uniforms.labExposure.value=config.exposure;
    if(!tool.locked){
      yaw+=(down('ArrowRight')-down('ArrowLeft'))*1.48*dt;
      axis.set(pad.x+down('KeyD')-down('KeyA'),pad.y+down('KeyS')+down('ArrowDown')-down('KeyW')-down('ArrowUp')).clampLength(0,1);
      velocity.lerp(axis,1-Math.exp(-dt*14));
      const speed=dt*(forest.footing(x,z)<0?1.22:1.82),c=Math.cos(yaw),s=Math.sin(yaw);
      const u=clamp(x+(velocity.x*c-velocity.y*s)*speed,-boundary,boundary);
      const v=clamp(z+(velocity.y*c+velocity.x*s)*speed,-boundary,boundary);
      const ox=x,oz=z;
      if(!config.freeze)animals.update(clock,x,z,yaw,muted?null:sounds);
      const visitor={x:u,z:v};
      animals.separate(visitor);
      slide(visitor);
      const floor=forest.footing(x,z);
      steps+=Math.hypot(ox-x,oz-z);
      if(steps>.83){
        steps-=.83;
        if(floor<0){
          wake.set(x,z,clock);
          if(!muted)sounds?.ripple();
        }else if(!muted)sounds?.step();
      }
      listen(dt,x,z,yaw);
      y+=(floor+1.54-y)*(1-Math.exp(-10*dt));
      camera.position.set(x,y+.018*Math.sin(steps*2*Math.PI/.83)*velocity.length(),z);
      camera.rotation.set(pitch,-yaw,0,'YXZ');
      camera.updateMatrixWorld();
    }
    forest.uniforms.clock.value=clock;
    forest.plots.update(camera);
    journal.update(camera,yaw);
    render();
    tool.end(now);

    // Ignore tab switches and one-off compile stalls. Recover more slowly
    // than we downscale to avoid resizing on alternating heavy/light views.
    if(!config.freeze&&quality==='Auto'&&elapsed>0&&elapsed<.5&&clock>1){
      frames++;windowTime+=elapsed;
      if(windowTime>1.4){
        const fps=frames/windowTime;
        fast=fps>54?fast+1:0;
        const next=fps<28?Math.max(320000,pixels*.76):fast>=3?Math.min(maxPixels,pixels*1.1):pixels;
        if(pixels!==next){pixels=next;resize();fast=0;}
        windowTime=frames=0;
      }
    }
    requestAnimationFrame(frame);
  }
  controls(journal,tool);
  frame(last);
  document.body.classList.add('ready');reveal();
  window.__rainforest=()=>({x,y,z,yaw,pitch,time:clock,width:canvas.width,height:canvas.height,
    ...renderer.info.render,...scene.userData.forest,muted});
}
start().catch(error=>{
  console.error(error);
  document.querySelector('#status').textContent='Unable to load the grove. Reload to try again.';
});
