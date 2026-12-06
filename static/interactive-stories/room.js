import * as T from 'three';
import {astronaut, probe} from './cast.js';
import {mesh} from './shapes.js';
import {station, chest, door, cell, shadow} from './station.js';
import {inside, path, distance} from './walk.mjs';

const smooth=x=>T.MathUtils.smoothstep(x,0,1);
const $=id=>document.getElementById(id);

export function room(canPlay,stopAudio,speak,paused) {
  const canvas=document.querySelector('canvas');
  let renderer;
  try {
    renderer=new T.WebGLRenderer({canvas,antialias:true});
  } catch {
    $('hint').hidden=false;
    $('hint').textContent='The 3D room needs WebGL. Try another browser or turn on graphics acceleration. You can still read.';
    $('controls').hidden=true;
    return {reset(){},pause(){},hint(){}};
  }
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(55,1,.08,60);
  const ray=new T.Raycaster();
  const keys=new Set(), reduced=matchMedia('(prefers-reduced-motion:reduce)');
  let dirty=true;
  const redraw=()=>{dirty=true;};
  const {floor,lights}=station(scene,redraw);
  scene.add(new T.HemisphereLight(0xd6e6ff,0x7996ca,1.25));
  const light=new T.DirectionalLight(0xffdfb4,2.25);
  light.position.set(-5,5,4);
  light.castShadow=true;
  Object.assign(light.shadow.camera,{left:-7,right:7,top:7,bottom:-7,far:26});
  light.shadow.mapSize.set(1024,1024);
  light.shadow.normalBias=.016;
  scene.add(light);
  const rim=new T.DirectionalLight(0x8adfff,3.15);
  rim.position.set(3,3,-5);
  scene.add(rim);
  const objects=[chest(scene,'copper'),chest(scene,'silver'),door(scene,'west',-2),door(scene,'east',2)];
  const nova=astronaut(scene), drone=probe(scene);
  const player=nova.root.position, follow=new T.Vector3();
  const bootShadow=shadow(nova.root,1.5,1.01);
  const droneShadow=shadow(scene,1.25,1.08);
  const reward=cell(scene);
  const ring=mesh(scene,new T.RingGeometry(1.07,1.13,64),new T.MeshBasicMaterial({color:0x8af7ff}));
  ring.rotation.x=-Math.PI/2;
  let clues, goal, route=[], face, gait, stride, power, dock, signal, last, timeout, audio;
  function pause(){keys.clear(); goal=null; route=[]; redraw();}
  function reset(page){
    pause();
    clues=page;
    power=dock=signal=null;
    lights(false);
    for(const o of objects){
      o.opened=null;
      o.lights?.(false);
      if(o.box){
        o.x=(o.name==='copper'?1:-1)*(page.swap?-2.48:2.48);
        o.root.position.x=o.x;
      }
    }
    player.set(0,0,2.8);
    follow.copy(player);
    face=nova.root.rotation.y=Math.PI;
    gait=stride=0;
    $('reply').hidden=true;
    $('hint').hidden=$('replay').hidden=true;
    $('controls').hidden=false;
    objective(1,'Find the power cell');
  }
  function objective(step,text){
    $('stage').textContent=step?'MISSION   0'+step+' / 03':'SIGNAL RECEIVED';
    $('mission').textContent=text;
  }
  function hint(message) {
    $('hint').textContent = message;
    $('hint').hidden = false;
    clearTimeout(timeout);
    if (!dock) timeout = setTimeout(() => $('hint').hidden = true, 3500);
  }
  function wake() {
    if (window.AudioContext) {
      audio ??= new AudioContext();
      audio.resume().catch(() => {});
    }
  }
  function chime(notes) {
    if (!audio) return;
    notes.forEach((hz,i) => {
      const tone = audio.createOscillator(), env = audio.createGain();
      const t = audio.currentTime + i * .14;
      tone.frequency.value = hz;
      env.gain.setValueAtTime(0,t);
      env.gain.linearRampToValueAtTime(.06,t+.02);
      env.gain.exponentialRampToValueAtTime(.0001,t+.4);
      tone.connect(env).connect(audio.destination);
      tone.start(t); tone.stop(t+.42);
    });
  }
  function step(){
    if(!audio) return;
    const t=audio.currentTime, tone=audio.createOscillator(),env=audio.createGain();
    tone.type='triangle';
    tone.frequency.setValueAtTime(176,t);
    tone.frequency.exponentialRampToValueAtTime(62,t+.08);
    env.gain.setValueAtTime(.028,t);
    env.gain.exponentialRampToValueAtTime(.0001,t+.16);
    tone.connect(env).connect(audio.destination);
    tone.start(t);tone.stop(t+.17);
  }
  function open(o){
    if(!o) return hint('Walk up to a case or dock.');
    pause();
    face=Math.atan2(o.x-player.x,o.z-player.z);
    if(o.box){
      o.opened=performance.now();
      if(power) return hint('Power cell ready. Which dock has the probe?');
      if(o.name!==clues.box){
        chime([110]);
        return hint('Empty case. Which metal did Nova see?');
      }
      power={x:o.x,opened:o.opened};
      lights(true);
      for(const item of objects) item.lights?.(true);
      objective(2,'Recover the probe');
      chime([164,328]);
      hint('Power cell ready. Which dock has the probe?');
    } else if(!power) hint('No power. Find the charged cell first.');
    else if(o.name===clues.door) hint('This dock is silent. Where did Nova hear the beats?');
    else {
      dock=o;
      o.opened=performance.now();
      o.from=player.clone();
      objective(3,'Answer the signal');
      $('controls').hidden=true;
      $('reply').hidden=false;
      hint('Send the same number of beats back to Europa.');
      chime([196,147,98]);
      stopAudio();
    }
  }
  const counts=['zero','one','two','three','four','five'];
  function reply(word){
    if(!dock||signal||!canPlay()) return;
    wake();
    if(word!==clues.beats) return hint('Check the last paragraph. How many beats did Nova hear?');
    stopAudio();
    signal={beat:0,count:counts.indexOf(word),last:-1};
    $('reply').hidden=true;
    hint('Sending the signal…');
    redraw();
  }
  for(const b of $('reply').children) b.onclick=()=>reply(b.dataset.count);

  function transmit(dt,fast){
    drone.pulse.visible=false;
    if(!signal||signal.done) return false;
    if(paused()) return true;
    const beat=signal.beat, n=signal.count;
    signal.beat+=dt/.45;
    const i=Math.floor(beat);
    if(i>=2*n+3){
      signal.done=true;
      objective(0,'First contact');
      hint('You sent '+counts[n]+' beats. Something under the ice sent back '+counts[n+1]+'.');
      $('replay').hidden=false;
      return false;
    }
    if(i===n||i===n+1){
      if(i!==signal.last) hint('Listening…');
    } else {
      const response=i>n;
      if(i!==signal.last){
        hint((response?'Receiving':'Sending')+'  '+ '• '.repeat(response?i-n-1:i+1));
        chime([response?164:328]);
      }
      drone.pulse.visible=!fast;
      drone.pulse.scale.setScalar(response?2-(beat-i):1+(beat-i));
    }
    signal.last=i;
    return true;
  }
  function nearest(){
    return objects.find(o=>distance(player,o)<(o.box?1.88:2.03));
  }
  const moves={ArrowLeft:'l',ArrowUp:'u',ArrowDown:'d',ArrowRight:'r',KeyW:'u',KeyA:'l',KeyS:'d',KeyD:'r'};
  window.addEventListener('keydown',e=>{
    if(e.altKey || e.metaKey || e.ctrlKey || document.querySelector('dialog').open) return;
    if(dock&&['2','3','4'].includes(e.key)&&!e.repeat){reply(counts[Number(e.key)]);return;}
    const act=e.code==='Space'||e.code==='KeyE';
    if((!act&&!moves[e.code])||(e.code==='Space'&&e.target.closest('button,a'))) return;
    e.preventDefault();
    if(dock || e.repeat || !canPlay()) return;
    $('room').focus();
    wake(); goal=null; route=[];
    if(act) open(nearest());
    else keys.add(moves[e.code]);
    redraw();
  });
  window.addEventListener('keyup',e=>keys.delete(moves[e.code]));
  window.addEventListener('blur',pause);
  canvas.onclick=e=>{
    if(dock || !canPlay()) return;
    wake();pause();
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera);
    if(r.bottom>window.innerHeight) canvas.scrollIntoView({block:'nearest'});
    const hits=ray.intersectObjects([floor,...objects.map(o=>o.root)]);
    // The soft shadows extend past the boxes and are not pick targets.
    const hit=hits.find(h=>!h.object.material.transparent && h.object.parent.visible);
    if(!hit) return;
    if(hit.object===floor) route=path(player,hit.point);
    else {
      let obj=hit.object;
      while(obj.parent!==scene) obj=obj.parent;
      goal=objects.find(o=>o.root===obj);
      const destination=goal.box?{x:goal.x-Math.sign(goal.x)*1.26,z:.46}:{x:goal.x,z:-3};
      route=path(player,destination);
      if(!route.length) goal=null;
    }
  };

  function walk(dt){
    const {x,z}=player;
    let dx=Number(keys.has('r'))-Number(keys.has('l'));
    let dz=Number(keys.has('d'))-Number(keys.has('u'));
    if(route.length){dx=route[0].x-x;dz=route[0].z-z;}
    const length=Math.hypot(dx,dz);
    const step=dt*3.25;
    if(route.length && length<=step){
      player.set(route[0].x,0,route[0].z);
      route.shift();
      if(!route.length && goal) open(goal);
    } else if(length){
      const nx=x+step*dx/length, nz=z+step*dz/length;
      if(inside({x:nx,z:nz})) player.set(nx,0,nz);
      else if(inside({x:nx,z})) player.x=nx;
      else if(inside({x,z:nz})) player.z=nz;
      face=Math.atan2(dx,dz);
    }
    return Math.hypot(x-player.x,z-player.z);
  }

  function animate(t,dt){
    let elapsed=0, look=0, reach=0, moved=dock?0:walk(dt);
    let active=keys.size>0 || route.length>0;
    const fast=reduced.matches;
    for(const o of objects){
      const age=o.opened===null?0:Math.max(0,t-o.opened);
      const progress=o.opened===null?0:fast?1:smooth(age/540);
      if(o.box){
        // A raised lid can obscure the next destination.
        const lift=progress*(fast?Number(age<1040):1-smooth((age-1040)/420));
        o.lid.rotation.x=-1.72*lift;
        if(!fast && !moved && !dock && age<600) reach=Math.max(reach,Math.sin(age*Math.PI/600));
      } else o.slide.position.y=-3.1*progress;
      if(o.opened!==null && age<1600) active=true;
    }
    reward.visible=!!power&&!dock&&t-power.opened<1550;
    if(reward.visible){
      const f=fast?1:smooth((t-power.opened)/800);
      reward.position.set(power.x,1.08+1.21*f,.25);
      reward.rotation.set(0,f*2*Math.PI,-.47);
      reward.scale.setScalar(f);
    }
    const focus=dock?null:goal||nearest();
    const marker=goal||route.at(-1)||focus;
    ring.visible=!!marker;
    if(marker){
      ring.position.set(marker.x,.025,marker.z);
      ring.scale.setScalar(marker===focus?1:.35);
    }
    drone.root.visible=droneShadow.visible=!!dock;
    if(dock){
      elapsed=fast?4:Math.max(0,(t-dock.opened)/1000);
      const side=Math.sign(dock.x),fly=smooth((elapsed-.3)/1.24);
      const turn=smooth(elapsed/.8);
      const x=T.MathUtils.lerp(dock.from.x,dock.x-side*1.06,turn);
      const z=T.MathUtils.lerp(dock.from.z,-2.1,turn);
      moved=Math.hypot(x-player.x,z-player.z);
      player.set(x,0,z);
      face=side*(.66+(1-turn)*1.4);
      look=side*.57*turn;
      drone.root.position.set(dock.x+.21*side,.94+.5*fly,-4.64+2.53*fly);
      droneShadow.position.set(drone.root.position.x,.012,drone.root.position.z);
      drone.root.rotation.y=-side*.48*fly;
      active=transmit(dt,fast)||active||elapsed<2;
    }
    const turn=face-nova.root.rotation.y;
    const angle=Math.atan2(Math.sin(turn),Math.cos(turn));
    nova.root.rotation.y+=angle*(fast?1:1-Math.exp(-17*dt));
    const phase=gait;
    gait+=moved*4.18;
    if(!dock&&Math.floor(phase/Math.PI)!==Math.floor(gait/Math.PI)) step();
    stride=T.MathUtils.damp(stride,moved>.001?1:0,17,dt);
    nova.pose(gait,stride,reach,look);
    bootShadow.position.y=.011-player.y;
    follow.lerp(player,fast?1:1-Math.exp(-6*dt));
    const zoom=dock?smooth(elapsed/1.18):0;
    const center=dock?dock.x*.73:0;
    const blend=(start,end)=>T.MathUtils.lerp(start,end,zoom);
    // Look over the boxes as Nova heads into the back of the room.
    const rear=smooth(-follow.z/2.25);
    const edge=smooth((Math.abs(follow.x)-2.6)/2);
    camera.position.set(blend(follow.x*(.82-.47*rear),0),
      blend(2.52+1.95*rear,1.47),blend(7.42+follow.z*.31,1.52));
    camera.lookAt(blend(follow.x*(.13+.37*edge),center),
      blend(1.14-.28*rear,1.03),blend(-1.4,-2.26));
    return active || stride>.002 || Math.abs(angle)>.003 || follow.distanceTo(player)>.003;
  }

  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.fov=Math.max(56,2*T.MathUtils.radToDeg(Math.atan(.456/camera.aspect)));
    camera.updateProjectionMatrix();
    redraw();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  canvas.addEventListener('webglcontextrestored',redraw);
  function frame(t){
    requestAnimationFrame(frame);
    const dt=Math.min(.08,(t-(last??t))/1000);
    last=t;
    if(!dirty || document.hidden) return;
    dirty=animate(t,dt);
    renderer.render(scene,camera);
  }
  requestAnimationFrame(frame);
  return {reset,pause,hint};
}
