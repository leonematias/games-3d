import * as T from 'three';
import {monitor} from './instruments.js';
import {astronaut, probe} from './cast.js';
import {mesh} from './shapes.js';
import {station, chest, door, cell, shadow} from './station.js';
import {inside, path, distance} from './walk.mjs';

const smooth=x=>T.MathUtils.smoothstep(x,0,1);
const $=id=>document.getElementById(id);

export function room({step,decide,notice,availability}) {
  const canvas=document.querySelector('canvas');
  let renderer;
  try {
    renderer=new T.WebGLRenderer({canvas,antialias:true});
  } catch {
    return {reset(){availability(false,'The 3D station needs WebGL. You can still turn every page.');},select(){}};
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
  const reward=cell(scene), screen=monitor(scene);
  const ring=mesh(scene,new T.RingGeometry(1.07,1.13,64),new T.MeshBasicMaterial({color:0x8af7ff}));
  ring.rotation.x=-Math.PI/2;
  // Each recovered instrument is also visible on the probe at the dock.
  const gearShapes=[
    null, new T.TorusGeometry(.27,.055,12,32), new T.BoxGeometry(.64,.042,.44),
    new T.SphereGeometry(.23), new T.CylinderGeometry(.22,.22,.12),
    new T.CylinderGeometry(.08,.14,.54), new T.BoxGeometry(.42,.08,.32),
    new T.CapsuleGeometry(.11,.36), new T.TorusGeometry(.27,.07,12,32),
    new T.ConeGeometry(.18,.49)
  ];
  const gear=gearShapes.map((shape,i)=>shape?mesh(scene,shape,i===6?0xe79b45:0x95c7ce):reward);
  let chapter=0, goal, route=[], face, gait, stride, power, dock, signal, last;
  function pause(){keys.clear(); goal=null; route=[]; redraw();}
  function reset(page,index){
    pause();chapter=index;power=dock=signal=null;
    lights(false);screen.hide();
    for(const item of gear)item.visible=false;
    for(const o of objects){
      o.opened=null;o.lights?.(false);
      if(o.box){
        o.x=(o.name==='copper'?1:-1)*(index%2?-2.48:2.48);
        o.root.position.x=o.x;
      }
    }
    player.set(0,0,2.8);follow.copy(player);
    face=nova.root.rotation.y=Math.PI;gait=stride=0;
    availability(true);
  }
  function open(o){
    if(!o || !step()) return;
    pause();
    face=Math.atan2(o.x-player.x,o.z-player.z);
    if(!step().choices.some(c=>c.id===o.name)) return notice('Check the current mission above.');
    if(o.box)o.opened=performance.now();
    if(!decide(o.name))return;
    if(o.box){
      power={x:o.x,opened:o.opened};lights(true);
      for(const item of objects)item.lights?.(true);
    }else{
      dock=o;o.opened=performance.now();o.from=player.clone();screen.show(chapter,Math.sign(dock.x),false);
    }
  }
  function select(id){
    if(!step())return;
    if(dock){
      if(decide(id)){signal=performance.now();screen.show(chapter,Math.sign(dock.x),true);redraw();}
      return;
    }
    const o=objects.find(item=>item.name===id);
    if(!o)return;
    pause();goal=o;
    route=path(player,o.box?{x:o.x-Math.sign(o.x)*1.26,z:.46}:{x:o.x,z:-3});
    redraw();
  }
  function nearest(){
    return objects.find(o=>distance(player,o)<(o.box?1.88:2.03));
  }
  const moves={ArrowLeft:'l',ArrowUp:'u',ArrowDown:'d',ArrowRight:'r',KeyW:'u',KeyA:'l',KeyS:'d',KeyD:'r'};
  window.addEventListener('keydown',e=>{
    if(e.altKey || e.metaKey || e.ctrlKey || e.target.closest('select,input,.word')) return;

    const act=e.code==='Space'||e.code==='KeyE';
    if((!act&&!moves[e.code])||(e.code==='Space'&&e.target.closest('button,a'))) return;
    e.preventDefault();
    if(dock || e.repeat || !step()) return;
    $('room').focus();
    goal=null; route=[];
    if(act) open(nearest());
    else keys.add(moves[e.code]);
    redraw();
  });
  window.addEventListener('keyup',e=>keys.delete(moves[e.code]));
  window.addEventListener('blur',pause);
  canvas.onclick=e=>{
    if(dock || !step()) return;
    pause();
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
      const picked=objects.find(o=>o.root===obj);
      if(picked)select(picked.name);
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
    const instrument=gear[chapter]??reward;
    instrument.visible=!!power&&!dock&&t-power.opened<1550;
    if(instrument.visible){
      const f=fast?1:smooth((t-power.opened)/800);
      instrument.position.set(power.x,1.08+1.21*f,.25);
      instrument.rotation.set(0,f*2*Math.PI,-.47);
      instrument.scale.setScalar(f);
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
      const time=signal===null?0:Math.min(1,(t-signal)/1500);
      const swing=Math.sin(Math.PI*time);
      drone.root.rotation.z=(chapter===2?Math.PI*time:chapter===8?.55*swing:0);
      drone.root.position.y+=([3,5,6,7,9].includes(chapter)?-.42:.24)*swing;
      drone.pulse.visible=signal!==null && (chapter!==0 || Math.floor(time*6)%2===0);
      drone.pulse.scale.setScalar(1+.8*swing);
      if(chapter>0){
        instrument.visible=true;
        instrument.position.copy(drone.root.position);
        instrument.position.y-=.4;
        instrument.rotation.y=time*Math.PI;
        instrument.scale.setScalar(.75);
      }
      active=active||elapsed<2||(signal!==null&&time<1);
    }
    const turn=face-nova.root.rotation.y;
    const angle=Math.atan2(Math.sin(turn),Math.cos(turn));
    nova.root.rotation.y+=angle*(fast?1:1-Math.exp(-17*dt));

    gait+=moved*4.18;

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
  return {reset,select};
}
