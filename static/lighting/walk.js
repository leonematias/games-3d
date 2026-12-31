import * as T from 'three';
import {inspector} from './inspector.js';
import {uniform} from './render.js';

const $=s=>document.querySelector(s);
const canvas=$('canvas'),mobile=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
const street=location.pathname.includes('midnight-rain');
async function start(){
  const cathedral=location.pathname.includes('cathedral');
  const game=await (cathedral?import('../cathedral/scene.js'):street?import('../midnight-rain/scene.js'):import('../observatory/scene.js'));
  if(cathedral)document.body.classList.add('cathedral');
  document.title=$('h1').textContent=game.title;
  $('#place').textContent=game.place;
  const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance'});
  renderer.info.autoReset=false;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,1,.055,street?118:1700);
  const layout=game.build(),pressed=new Set(),stick=new T.Vector2();
  const config={sky:1,ao:1,shadows:1,bloom:1,exposure:1,detail:1,quality:'Auto',freeze:false,mode:0};
  const u={clock:uniform(0),debugView:uniform(0),aoWeight:uniform(1),shadowWeight:uniform(1),
    skyWeight:uniform(1),exposure:uniform(1),bloom:uniform(1),detail:uniform(1)};
  function button(label,fn,parent='#events'){
    const b=document.createElement('button');b.textContent=label;b.onclick=fn;$(parent).append(b);return b;
  }
  const ctx={targets:[],scene,renderer,camera,layout,mobile,u,button,config};
  const rig=await game.setup(ctx);
  const tool=inspector({...ctx,...rig,layers:{sky:'Sky fill',ao:'Occlusion',shadows:rig.shadowLabel||'Live shadows',
    detail:'Fine detail',bloom:'Bloom',...rig.layers}});
  tool.visible(false);
  let x,z,yaw,pitch,running=false,move,look;
  function jump(i){if(tool.locked)return;[,x,z,yaw,pitch]=game.views[i];}
  game.views.forEach(([name],i)=>button(name,()=>jump(i),'#views'));jump(0);
  function hide(hidden){tool.visible(!hidden);$('#hud').hidden=$('#exit').hidden=hidden;}
  function enter(){
    running=true;$('#cover').hidden=true;hide(false);
    if(mobile)$('#hint').textContent='Left thumb to walk · Drag right to look';
    setTimeout(()=>$('#hint').hidden=true,5600);
  }
  $('#enter').onclick=enter;
  addEventListener('keydown',e=>{
    if(e.code==='Escape')location.href='/games-3d/#experiments';
    if(!running||e.repeat)return;
    if(e.target.tagName==='INPUT'&&e.code.startsWith('Arrow'))return;
    if(e.code==='KeyH')hide(!$('#hud').hidden);
    if(/^Digit[1-4]$/.test(e.code))jump(Number(e.code.at(-1))-1);
    pressed.add(e.code);
  });
  addEventListener('keyup',e=>pressed.delete(e.code));
  function reset(){pressed.clear();stick.set(0,0);$('#stick').hidden=true;move=look=null;}
  addEventListener('blur',reset);
  canvas.onpointerdown=e=>{
    if(!running||tool.locked)return;
    const p={id:e.pointerId,x:e.clientX,y:e.clientY};
    if(e.pointerType==='touch'&&p.x<innerWidth*.45){
      move=p;$('#stick').hidden=false;
      Object.assign($('#stick').style,{left:p.x+'px',top:p.y+'px'});
    }else look=p;
    canvas.setPointerCapture(p.id);
  };
  canvas.onpointermove=e=>{
    if(tool.locked)return;
    if(e.pointerId===move?.id){
      stick.set((e.clientX-move.x)/42,(e.clientY-move.y)/42).clampLength(0,1);
      $('#stick i').style.transform=`translate(${stick.x*32}px,${stick.y*32}px)`;
    }else if(e.pointerId===look?.id){
      const rate=2.23/Math.max(460,innerHeight);
      yaw+=(e.clientX-look.x)*rate;
      pitch=T.MathUtils.clamp(pitch-(e.clientY-look.y)*rate,-1.45,1.49);
      look.x=e.clientX;look.y=e.clientY;
    }
  };
  canvas.onlostpointercapture=e=>{
    if(e.pointerId===look?.id)look=null;
    if(e.pointerId===move?.id){move=null;stick.set(0,0);$('#stick').hidden=true;$('#stick i').style.transform='';}
  };
  function clear(px,pz){
    return rig.clear(px,pz)&&!layout.blocks.some(([a,b,w,d])=>Math.abs(px-a)<w&&Math.abs(pz-b)<d);
  }
  const key=id=>Number(pressed.has(id));
  function walk(dt){
    yaw+=(key('ArrowRight')-key('ArrowLeft'))*dt*1.5;
    const f=key('KeyW')+key('ArrowUp')-key('KeyS')-key('ArrowDown')-stick.y;
    const r=key('KeyD')-key('KeyA')+stick.x;
    const speed=dt*(key('ShiftLeft')?4:2.1)/Math.max(1,Math.hypot(f,r));
    const dx=(f*Math.sin(yaw)+r*Math.cos(yaw))*speed,dz=(r*Math.sin(yaw)-f*Math.cos(yaw))*speed;
    if(clear(x+dx,z))x+=dx;
    if(clear(x,z+dz))z+=dz;
  }
  let max=mobile?730000:1700000,pixels=max,elapsed=0,count=0,last=performance.now(),quality;
  function size(){
    const budget=config.quality==='Low'?430000:config.quality==='High'?2000000:pixels;
    const ratio=Math.min(devicePixelRatio,Math.sqrt(budget/(innerWidth*innerHeight)));
    renderer.setSize(Math.round(innerWidth*ratio),Math.round(innerHeight*ratio),false);
    camera.aspect=innerWidth/innerHeight;camera.fov=camera.aspect<.85?78:63;camera.updateProjectionMatrix();
    quality=config.quality;
  }
  addEventListener('resize',size);size();
  function frame(now){
    const delta=(now-last)/1000,dt=Math.min(.065,delta);last=now;
    if(quality!==config.quality)size();
    if(running&&!tool.locked)walk(dt);
    camera.position.set(x,1.56+rig.floor(x,z),z);
    camera.rotation.set(pitch,-yaw,0,'YXZ');camera.updateMatrixWorld();
    const step=config.freeze||!running?0:dt;
    u.clock.value+=step;u.aoWeight.value=config.ao;u.shadowWeight.value=config.shadows;
    u.skyWeight.value=config.sky;u.detail.value=config.detail;u.bloom.value=config.bloom;
    u.debugView.value=config.mode;u.exposure.value=config.exposure;
    renderer.info.reset();
    rig.frame(u.clock.value,step,canvas.width,canvas.height);
    tool.end(now);
    if(!config.freeze&&running&&config.quality==='Auto'&&delta>0&&delta<.25){
      elapsed+=delta;count++;
      if(elapsed>1.45){
        const hz=count/elapsed,prev=pixels;
        if(hz<29)pixels=Math.max(325000,pixels*.73);
        if(hz>54)pixels=Math.min(max,pixels*1.09);
        if(pixels!==prev)size();
        elapsed=count=0;
      }
    }
    requestAnimationFrame(frame);
  }
  frame(last);
  window.__walk=()=>({x,z,yaw,pitch,time:u.clock.value,config,...renderer.info.render});
  $('#enter').disabled=false;$('#enter').textContent=game.enter;
}
start().catch(e=>{console.error(e);$('#enter').textContent=e.message;});
