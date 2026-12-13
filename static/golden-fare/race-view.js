import {onBridge} from './streets.js';
import {hillPose,inHeights} from './heights-road.js';
import * as T from 'three';
import {canvasTexture} from './city.js';
import {hyperTaxi} from './hyper-taxis.js';
import {sportsTaxi} from './veloce.js';
import {batch,box,paintMat} from './mesh-parts.js';
import {carShadow,contactPlane} from './contact-shadows.js';
import {rivals,raceGuide,raceTime} from './harbor-race.js';

const ink='#102539',gold='#ffcc55';
const flat=color=>new T.MeshBasicMaterial({color,toneMapped:false});
function artwork(w,h,draw){
  return new T.MeshBasicMaterial({map:canvasTexture(w,h,draw),side:T.DoubleSide,toneMapped:false});
}
function chevron(c,x,y,w,h){
  c.beginPath();c.moveTo(x-w,y-h);c.lineTo(x-w*.27,y-h);c.lineTo(x+w,y);
  c.lineTo(x-w*.27,y+h);c.lineTo(x-w,y+h);c.lineTo(x+w*.24,y);c.closePath();c.fill();
}
function flags(c,x,y,n,m,s){
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    c.fillStyle=(i+j)%2?ink:'#fff';c.fillRect(x+i*s,y+j*s,s,s);
  }
}
function track(course){
  const {courseAt,corners,lapLength,color}=course;
  const group=new T.Group(),outbound=new T.Group(),inbound=new T.Group();
  group.add(outbound,inbound);
  // Show only the current direction on the shared bridge and its two approaches.
  function layer(d){
    if(course.id==='meridian'){
      if(d<corners[0].at)return outbound;
      if(d>corners[5].at-60&&d<corners[6].at+40)return inbound;
    }
    return group;
  }
  const arrow=artwork(256,192,c=>{
    c.translate(128,96);c.rotate(-Math.PI/2);c.fillStyle='white';
    chevron(c,0,0,83,119);c.strokeStyle=ink;c.lineWidth=7;c.stroke();
  });
  arrow.alphaTest=.27;
  const count=Math.floor(lapLength/7),tile=new T.PlaneGeometry(3.25,2.7).rotateX(-Math.PI/2);
  const matrix=new T.Matrix4(),samples=Array.from({length:count},(_,i)=>(i+.5)*lapLength/count);
  for(const parent of [group,outbound,inbound]){
    const positions=samples.filter(d=>layer(d)===parent);
    if(!positions.length)continue;
    const arrows=new T.InstancedMesh(tile,arrow,positions.length);
    for(const [i,d] of positions.entries()){
      const p=courseAt(d),braking=corners.some(k=>d>=(k.entry??k.at)-43&&d<(k.exit??k.at+5));
      arrows.setMatrixAt(i,matrix.makeRotationFromEuler(new T.Euler(Math.atan(p.slope||0),-p.yaw,0,'YXZ')).setPosition(p.x,(p.y||0)+.106,p.z));
      arrows.setColorAt(i,new T.Color(braking?gold:color));
    }
    parent.add(arrows);
  }
  const scenery=new T.Group(),black=flat(ink),teal=flat(color);
  function sign(w,h,material,x,y,z,yaw,parent=scenery){
    const o=new T.Mesh(new T.PlaneGeometry(w,h),material);
    o.rotation.y=-yaw;o.position.set(x,y,z);parent.add(o);
  }
  for(const turn of [-1,1]){
    const board=artwork(512,120,c=>{
      c.fillStyle=ink;c.fillRect(0,0,512,120);c.fillStyle=gold;
      c.fillRect(0,0,512,4);c.fillRect(0,116,512,4);
      for(let i=0;i<5;i++)chevron(c,64+i*96,60,turn*37,43);
    });
    for(const k of (course.boards??corners).filter(k=>k.turn===turn)){
      sign(13,3,board,k.x+8*Math.sin(k.yaw),2.16,k.z-8*Math.cos(k.yaw),k.yaw,layer(k.at)===inbound?inbound:scenery);
    }
  }
  const banner=artwork(1024,112,c=>{
    c.fillStyle=ink;c.fillRect(0,0,1024,112);
    flags(c,0,0,5,4,28);flags(c,884,0,5,4,28);
    c.textAlign='center';c.fillStyle=color;c.font='italic 900 66px sans-serif';
    c.fillText(course.name.toUpperCase(),512,79,690);
  });
  const {x,z}=course.gateAt(course.gates.length-1);
  sign(17.2,1.8,banner,x,5.8,z,0);
  for(const side of [-1,1]){
    box(scenery,black,x+8.75*side,3.35,z,.32,6.7,.4);
    box(scenery,teal,x+8.75*side,3.36,z+.21,.10,6.68,.022);
  }
  const strip=new T.Mesh(new T.PlaneGeometry(17,1.06).rotateX(-Math.PI/2),
    artwork(1024,64,c=>flags(c,0,0,32,2,32)));
  strip.position.set(x,.102,z);scenery.add(strip);
  batch(scenery);group.add(scenery);

  const checkpoint=new T.Group();
  for(const s of [-1,1]){
    box(checkpoint,teal,s*8.4,1.7,0,.14,3.4,.16);
    box(checkpoint,teal,s*7.85,3.36,0,1.1,.11,.13);
  }
  batch(checkpoint);group.add(checkpoint);return {group,outbound,inbound,gate:checkpoint};
}
function racer(r){
  const paint=paintMat(r.paint,.38,.23),car=r.model==='gt'?sportsTaxi(paint):hyperTaxi(r.model,paint);
  // Keep the two shell sections intact for collisions and merge the other trim.
  const shell=['Paint','Glass'].map(n=>car.body.getObjectByName(n));
  car.body.remove(...shell);batch(car.body);car.body.add(...shell);
  for(const w of car.wheels){batch(w);w.userData.detachableWheel=true;}
  const shadow=new T.Mesh(contactPlane,carShadow);shadow.scale.set(3.28,1,5.85);shadow.position.y=.04;
  const label=new T.Sprite(new T.SpriteMaterial({map:canvasTexture(192,60,c=>{
    c.fillStyle=ink;c.fillRect(0,0,192,60);c.fillStyle=r.paint;c.fillRect(0,0,11,60);
    c.fillStyle='white';c.font='bold 40px sans-serif';c.textAlign='center';c.fillText(r.name.toUpperCase(),101,44);
  }),toneMapped:false}));
  label.position.y=2.04;car.root.add(label,shadow);return {...car,label};
}
export function circuitMap(canvas,course){
  const {courseAt,lapLength,color}=course;
  const c=canvas.getContext('2d'),path=new Path2D();
  const points=Array.from({length:Math.ceil(lapLength/4)},(_,i)=>courseAt(i*4));
  const xs=points.map(k=>k.x),zs=points.map(k=>k.z);
  const left=Math.min(...xs),top=Math.min(...zs),width=Math.max(...xs)-left,height=Math.max(...zs)-top;
  const scale=Math.min((canvas.width-38)/width,(canvas.height-38)/height);
  const X=x=>canvas.width/2+(x-left-width/2)*scale,Y=z=>canvas.height/2+(z-top-height/2)*scale;
  for(const p of points)path.lineTo(X(p.x),Y(p.z));
  path.closePath();
  const dot=(p,color,r)=>{c.fillStyle=color;c.beginPath();c.arc(X(p.x),Y(p.z),r,0,Math.PI*2);c.fill();};
  return (r,cab)=>{
    c.clearRect(0,0,canvas.width,canvas.height);
    c.strokeStyle=r?'#779098':color;c.lineWidth=course.heights?5:9;c.lineJoin='round';c.stroke(path);
    if(!r){dot(courseAt(0),gold,10);return;}
    if(course.cityLoop&&!r.done){
      // Highlight the leg to the next gate on the full-city map.
      c.beginPath();
      for(const p of course.sections[r.gate])c.lineTo(X(p.x),Y(p.z));
      c.strokeStyle=color;c.lineWidth=7;c.stroke();
    }
    dot(course.gateAt(r.gate),color,10);
    for(const a of r.cars)if(!a.finished)dot(a,a.paint,7);
    c.save();c.translate(X(cab.x),Y(cab.z));c.rotate(cab.yaw);
    c.beginPath();c.moveTo(0,-13);c.lineTo(10,10);c.lineTo(0,6);c.lineTo(-10,10);c.closePath();
    c.fillStyle=gold;c.strokeStyle=ink;c.lineWidth=3;c.fill();c.stroke();c.restore();
  };
}
export function raceView(scene,$){
  const root=new T.Group();scene.add(root);
  const models=rivals.map(racer),layouts=new Map();
  let active,map;
  function select(course){
    if(active)root.remove(active.group);
    if(!layouts.has(course))layouts.set(course,track(course));
    active=layouts.get(course);root.add(active.group);
    map=circuitMap($('race-map'),course);
    $('race-hud').style.setProperty('--course',course.color);
    $('race-hud').setAttribute('aria-label',course.name);
  }
  root.add(...models.map(c=>c.root));
  function text(id,s){if($(id).textContent!==s)$(id).textContent=s;}
  return {root,models,select,draw(r,cab,dt){
    const {corners,laps,lapLength}=r.course,{gate,outbound,inbound}=active;
    outbound.visible=r.gate<3;inbound.visible=!outbound.visible;
    const p=r.course.gateAt(r.gate);
    gate.visible=r.gate<r.course.gates.length-1;gate.position.set(p.x,p.y||0,p.z);gate.rotation.y=-p.yaw;
    for(const [i,a] of r.cars.entries()){
      const car=models[i],dist=Math.hypot(a.x-cab.x,a.z-cab.z);
      car.root.visible=!a.finished&&a!==r.victim;
      const grade=hillPose(a);
      car.root.position.set(a.x,.01+grade.y,a.z);car.root.rotation.set(grade.pitch,-a.yaw,grade.roll,'YXZ');
      car.label.visible=dist<68;
      const w=Math.max(1.38,.052*dist);car.label.scale.set(w,w*.3125,1);
      car.tail.emissiveIntensity=a.speed<13?2.4:.7;
      for(const wheel of car.wheels)wheel.rotation.x-=a.speed*dt/.33;
    }
    const [arrow,note]=raceGuide(r);
    text('race-turn',arrow);text('race-note',note);text('race-place',String(r.place));
    text('race-time',raceTime(r.clock));text('race-lap','LAP '+r.lap+' / '+laps);
    text('race-flash',r.crash?'Rejoining…':r.clock<0?String(Math.ceil(-r.clock)):r.clock<.78?'GO!':r.lap===2&&r.distance<lapLength+30?'FINAL LAP':'');
    $('race-recover').classList.toggle('needed',r.off);
    const d=r.distance%lapLength;
    $('race-hud').classList.toggle('braking',corners.some(k=>d>(k.entry??k.at)-44&&d<(k.exit??k.at+44))||r.off);
    text('race-area',!r.course.cityLoop?'':inHeights(cab.x,cab.z)?'Paloma Heights':
      onBridge(cab.z)?'Meridian Bridge':cab.z<-216?'Downtown':'Harbor District');
    map(r,cab);
  }};
}
