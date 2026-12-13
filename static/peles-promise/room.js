import * as T from 'three';
import {home,field,shadow} from './places.js';
import {player,football} from './players.js';
import {group,mesh} from '../interactive-stories/shapes.js';

const clamp=T.MathUtils.clamp;
const view=(x,z)=>new T.Vector3(x,0,z);
const keys={ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0],
  ArrowUp:[0,-1],KeyW:[0,-1],ArrowDown:[0,1],KeyS:[0,1]};
const runs={orange:[-1.62,.55],blue:[1.62,.55],left:[-1.5,.35],right:[1.5,.35],
  wideLeft:[-2.25,-1.28],wideRight:[2.25,-1.28],radio:[1.4,-.45],dad:[-1.14,-.54],ball:[2.3,.76]};
const shots=['shoot','low','high','volley','header'];
function build(scene,kind,refresh){
  const root=group(scene), indoors=kind==='home', stadium=kind==='stadium';
  const props=indoors?home(root,refresh):field(root,stadium,refresh);
  const hero=player(root,indoors?'boy':kind==='street'?'street':stadium?'brazil':'santos',0,0);
  const mate=player(root,indoors?'dad':'mate',0,0);
  const rival=stadium?player(root,'sweden',0,0):null;
  const keeper=indoors?null:player(root,'keeper',1,-4.96);
  const people=[hero,mate,rival,keeper].filter(Boolean);
  for(const person of people)person.shade=shadow(root,.85,.64);
  return {root,hero,mate,rival,keeper,people,...props,ball:football(root),spot:shadow(root,.45,.35),
    ready:Promise.all(people.map(p=>p.ready)),indoors,stadium};
}

export function room({step,decide,notice,availability}){
  const canvas=document.querySelector('canvas'), reduced=matchMedia('(prefers-reduced-motion:reduce)');
  let renderer;
  try{renderer=new T.WebGLRenderer({canvas,antialias:true});}
  catch{return {reset(){availability(false,'The 3D pitch needs WebGL. You can still turn every page.');},select(){}};}
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.06,55);
  scene.background=new T.Color(0xa9c6dc);
  scene.add(new T.HemisphereLight(0xeef3ff,0xefceac,1.35));
  const sun=new T.DirectionalLight(0xffe7bd,2.4);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-7,right:7,top:8,bottom:-8,far:27});
  sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.014;scene.add(sun);
  const ring=mesh(scene,new T.RingGeometry(.39,.44,48),new T.MeshBasicMaterial({color:0xffe398}));
  ring.rotation.x=-Math.PI/2;
  const sets=new Map(),held=new Set(),ray=new T.Raycaster(),follow=new T.Vector3();
  let w,p,pos,ready=false,destination,arrival,flight,carry,won,gait,face,last,revision=0,dirty=true;
  function reset(page){
    if(w)w.root.visible=false;
    const generation=++revision;
    p=page;
    if(!sets.has(p.scene))sets.set(p.scene,build(scene,p.scene,()=>{dirty=true;}));
    w=sets.get(p.scene);w.root.visible=true;
    ready=false;held.clear();flight=destination=arrival=null;won=false;carry=!w.indoors;
    pos=w.hero.root.position;pos.set(0,0,w.indoors?1.34:2);
    face=Math.PI;gait=0;follow.copy(pos);dirty=true;
    w.mate.root.position.set(w.indoors?-1.46:2.55,0,w.indoors?-1.37:-2.4);
    w.mate.root.rotation.y=w.indoors?.28:-.84;
    w.rival?.root.position.set(0,0,-.35);
    w.ball.position.set(w.indoors?2.55:.17,.134,w.indoors?.37:1.58);
    if(w.waves)w.waves.visible=true;
    w.ripple?.(0);sun.position.set(...(w.indoors?[-2.4,4.8,-8]:[-6,7,1]));
    availability(false,'Loading players…');
    w.ready.then(()=>{
      if(generation!==revision)return;
      ready=dirty=true;availability(true);canvas.dataset.cast='ready';
    },()=>{if(generation===revision)availability(false,'Players could not load. Reload this page to try again.');});
  }
  function finish(id){
    if(!decide(id))return;
    won=!step(); dirty=true;
    if(w.indoors && id==='radio')w.waves.visible=false;
  }
  function playBall(id){
    const from=w.ball.position.clone(),to=from.clone();
    let lift=0;
    if(shots.includes(id)){
      to.set(pos.x>0?1.88:-1.88,id==='high'?1.7:.48,-6.17);
      lift=id==='header'?.58:id==='volley'?.45:.23;
      if(id==='header')from.set(pos.x,1.62,pos.z-.22);
    }else if(['pass','lead','feet'].includes(id)){
      to.copy(w.mate.root.position);to.y=.14;
      if(id==='lead'){to.z-=1.2;w.mate.root.rotation.y=Math.PI;}
      lift=.15;
    }else if(id==='flick'){to.set(0,2.3,-1.15);lift=.9;}
    else if(id==='receive'||id==='trap'){
      from.copy(w.mate.root.position);from.y=.32;to.set(pos.x+.17,.14,pos.z-.42);lift=.28;
    }
    if(id!=='receive'&&id!=='trap')face=Math.atan2(to.x-pos.x,to.z-pos.z);
    flight={id,from,to,lift,time:0};carry=false;
  }
  function select(id){
    if(!ready||flight||!step()?.choices.some(o=>o.id===id))return;
    held.clear();destination=null;arrival=null;dirty=true;
    if(runs[id]){
      destination=view(...runs[id]);arrival=id;return;
    }
    if(id!==step().answer){decide(id);return;}
    if(w.indoors){finish(id);return;}
    playBall(id);
  }
  function walk(dt){
    let dx=0,dz=0;
    for(const key of held){dx+=keys[key][0];dz+=keys[key][1];}
    if(destination){dx=destination.x-pos.x;dz=destination.z-pos.z;}
    const length=Math.hypot(dx,dz);
    if(length<.035){
      if(destination){
        const id=arrival;destination=arrival=null;
        if(id)finish(id);
      }
      return 0;
    }
    const amount=Math.min(length,dt*(w.indoors?3:4.2));
    face=Math.atan2(dx,dz);
    pos.x=clamp(pos.x+dx*amount/length,-3,3);
    pos.z=clamp(pos.z+dz*amount/length,w.indoors?-.59:-2.8,w.indoors?2.27:2.82);
    return amount;
  }
  function advance(dt){
    const moved=flight?0:walk(dt);
    let kick, fraction=0, dive=0, crossing=false;
    if(flight){
      const f=flight;f.time+=dt;fraction=Math.min(1,f.time/(reduced.matches?.36:.9));
      const q=T.MathUtils.smoothstep(fraction,0,1);
      w.ball.position.lerpVectors(f.from,f.to,q);w.ball.position.y+=f.lift*Math.sin(q*Math.PI);
      if(f.id==='lead')w.mate.root.position.z=-2.4-1.2*q;
      if(shots.includes(f.id))dive=Math.sin(q*Math.PI);
      kick=f.id==='header'?null:shots.includes(f.id)?'kick':'pass';
      if(fraction===1){flight=null;carry=['trap','receive'].includes(f.id);finish(f.id);}
    }else if(carry){
      w.ball.position.set(pos.x+.16,.14+.025*Math.abs(Math.sin(gait)),pos.z-.41);
    }else if(!w.indoors&&p.steps.at(-1).answer==='header'&&step()===p.steps.at(-1)){
      // The wide player sends the cross back at head height.
      const target=new T.Vector3(pos.x,1.62,pos.z-.22);
      w.ball.position.lerp(target,1-Math.exp(-dt*4));
      crossing=w.ball.position.distanceTo(target)>.01;
    }
    gait+=moved*4;w.hero.root.rotation.y=face;
    pos.y=flight?.id==='header'?.20*Math.sin(Math.PI*fraction):0;
    w.hero.pose({step:gait,run:moved?1:0,move:kick,time:fraction,hug:w.indoors&&won?1:0,cheer:won&&!w.indoors?.8:0});
    w.mate.pose({hug:w.indoors&&won?1:0,cheer:won&&!w.indoors?.6:0});
    w.keeper?.pose({guard:1-dive,dive});w.rival?.pose({guard:.5});
    for(const person of w.people)person.shade.position.set(person.root.position.x,.012,person.root.position.z);
    w.spot.position.set(w.ball.position.x,.017,w.ball.position.z);w.spot.material.opacity=.72/(1+w.ball.position.y);
    if(moved||flight)w.ball.rotation.x+=moved*3+dt*2;
    ring.visible=!!destination;if(destination)ring.position.set(destination.x,.026,destination.z);
    follow.lerp(pos,reduced.matches?1:1-Math.exp(-dt*7));
    const {x,z}=follow;
    camera.position.set((w.indoors?.32:.46)*x,w.indoors?2.25:2.95,(w.indoors?5.4:6.1)+z*.35);
    camera.lookAt(x*.27,w.indoors?.81:.95,w.indoors?-.64:-1.33);
    return moved||flight||crossing||destination||follow.distanceTo(pos)>.004;
  }
  function nearest(){
    return step()?.choices.filter(o=>runs[o.id]).find(o=>pos.distanceTo(view(...runs[o.id]))<1)?.id;
  }
  window.addEventListener('keydown',e=>{
    if(!ready||!step()||flight||e.altKey||e.metaKey||e.ctrlKey||e.target.closest('select,input,.word'))return;
    if(e.code in keys){e.preventDefault();held.add(e.code);destination=arrival=null;dirty=true;}
    else if((e.code==='Space'||e.code==='KeyE')&&!e.target.closest('button,a')){
      e.preventDefault();const id=nearest();if(id)select(id);else notice('Choose a move below, or walk up to a target.');
    }
  });
  window.addEventListener('keyup',e=>held.delete(e.code));window.addEventListener('blur',()=>held.clear());
  canvas.onclick=e=>{
    if(!ready||!step()||flight)return;
    const b=canvas.getBoundingClientRect();
    ray.setFromCamera({x:(e.clientX-b.left)*2/b.width-1,y:1-(e.clientY-b.top)*2/b.height},camera);
    const hits=o=>o&&ray.intersectObject(o,true)[0];
    const ground=hits(w.floor)?.point;
    for(const option of step().choices){
      const id=option.id;
      if((id==='radio'&&hits(w.radio))||(id==='dad'&&hits(w.mate.target))||(id==='ball'&&hits(w.ball))||
        (runs[id]&&ground&&ground.distanceTo(view(...runs[id]))<.85))return select(id);
    }
    if(ground){
      destination=view(clamp(ground.x,-3,3),clamp(ground.z,w.indoors?-.59:-2.8,w.indoors?2.27:2.82));
      arrival=null;dirty=true;
    }
  };
  new ResizeObserver(()=>{
    if(!canvas.clientHeight)return;
    renderer.setPixelRatio(Math.min(1.6,devicePixelRatio));renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
    camera.aspect=canvas.clientWidth/canvas.clientHeight;
    camera.fov=Math.max(54,2*T.MathUtils.radToDeg(Math.atan(.46/camera.aspect)));
    camera.updateProjectionMatrix();dirty=true;
  }).observe(canvas);
  function frame(t){
    requestAnimationFrame(frame);
    const dt=Math.min(.12,(t-(last??t))/1000);last=t;
    if(!w||document.hidden||(!dirty&&!held.size))return;
    dirty=!!advance(dt);renderer.render(scene,camera);
  }
  requestAnimationFrame(frame);
  return {reset,select};
}
