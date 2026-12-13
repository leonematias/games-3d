import {tripScene} from './trip-scenes.js';
import * as T from 'three';
import {GLTFLoader} from '../castle-siege/vendor/GLTFLoader.js';
import {box,mesh,paintMat,batch,badge,rail} from './mesh-parts.js';
import {walkStructure} from './sightseeing.js';
import {seatAnchor,steering} from './cabin-people.js';
import {wheelFace} from './fleet-finish.js';
import {sportsTaxi} from './veloce.js';
import {canvasTexture} from './city.js';
import {carShadow,contactPlane} from './contact-shadows.js';
import {point,stops,busItem,dogPoint,distance,local,door,cableSchedule} from './foot-jobs.js';

const gold=paintMat('#f0b635'),ink=paintMat('#172934'),teal=paintMat('#177e7b'),
  ivory=paintMat('#ffeaca'),metal=paintMat('#9faabb',.72),wood=paintMat('#955633');
const bright=color=>new T.MeshBasicMaterial({color,toneMapped:false});
const glow=bright('#ffe691');
function group(parent,x=0,y=0,z=0){
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
}
function cylinder(g,m,x,y,z,r,h){return mesh(g,new T.CylinderGeometry(r,r,h,16),m,x,y,z);}
function shadow(g,w,d){
  const o=new T.Mesh(contactPlane,carShadow);o.scale.set(w,1,d);o.position.y=.042;g.add(o);
}
function container(g,x,z,mat){
  box(g,mat,x,1.3,z,6,2.6,2.42);
  for(const s of [-1,1]){
    for(let i=-2.8;i<3;i+=.25)box(g,mat,x+i,1.3,z+s*1.22,.08,2.45,.06);
    for(const offset of [-.85,-.28,.28,.85])box(g,metal,x+s*3.02,1.3,z+offset,.05,2.45,.045);
    badge(g,'MERIDIAN  •  PORTS',2.9,.43,x,1.45,z+s*1.26).rotation.y=s>0?0:Math.PI;
  }
}
function flatbed(g){
  // Keep the courier's detailed front clip, chassis and wheels. Replace
  // the enclosed cargo body with a low drop-side bed and a rear bulkhead.
  g.traverse(o=>{
    if(!o.isMesh||o.name.startsWith('Wheel'))return;
    const cut=shader=>{
      shader.vertexShader='varying vec3 hull;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n hull=position;');
      shader.fragmentShader='varying vec3 hull;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\n if(hull.z>-.52 && hull.y>.83)discard;');
    };
    o.material.onBeforeCompile=cut;
    o.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
    o.customDepthMaterial.onBeforeCompile=cut;
  });
  const bed=group(g);
  box(bed,gold,0,1.55,-.51,1.99,1.51,.09);
  box(bed,ink,0,1.72,-.45,1.51,.45,.06);
  box(bed,metal,0,.88,1.23,2.09,.13,3.49);
  for(let i=-5;i<=5;i++)box(bed,wood,i*.18,.956,1.2,.17,.03,3.28);
  for(const s of [-1,1]){
    box(bed,gold,s,1.10,1.25,.07,.31,3.42);
    for(const z of [-.42,1.18,2.92])box(bed,ink,s*1.03,1.08,z,.07,.46,.096);
    box(bed,bright('#d64530'),s*.81,.73,3.017,.28,.105,.04);
  }
  box(bed,gold,0,1.11,2.96,2.06,.35,.07);badge(bed,'PORT  •  07',.87,.18,0,1.1,3.001);
  batch(bed);
}
function busMark(g,v){
  const cabin=group(g),fabric=paintMat(v.trim),seatRim=paintMat('#314252');
  box(cabin,ink,0,.46,0,2.26,.10,10.84);
  for(const s of [-1,1]){
    box(cabin,gold,s*.45,.516,0,.026,.012,9.8);
    box(cabin,glow,s*.5,2.68,0,.055,.02,9);
    for(let i=0;i<9;i++){
      if(i===4&&s===1)continue;
      const x=s*.823,z=-3.64+i;
      box(cabin,seatRim,x,.71,z,.22,.37,.23);
      box(cabin,fabric,x,.905,z,.57,.115,.52);
      box(cabin,seatRim,x,1.2,z+.25,.59,.64,.094).rotation.x=.08;
      box(cabin,fabric,x,1.21,z+.19,.55,.6,.09).rotation.x=.08;
      rail(cabin,metal,[x-.22,1.53,z+.271],[x+.22,1.53,z+.271],.022);
    }
  }
  batch(cabin);
  const map=canvasTexture(512,168,c=>{
    c.fillStyle='#fff5d9';c.fillRect(0,0,512,168);
    c.fillStyle=v.mark==='SUN'?'#e58b21':'#175371';
    c.beginPath();c.ellipse(83,85,45,v.mark==='SUN'?45:25,0,0,Math.PI*2);c.fill();
    if(v.mark==='WHALE'){
      c.beginPath();c.moveTo(102,93);c.lineTo(128,40);c.lineTo(145,57);c.lineTo(159,43);c.lineTo(137,96);c.fill();
      c.fillStyle='white';c.fillRect(58,82,5,5);
    }
    c.fillStyle='#153a4a';c.font='bold 74px Georgia';c.fillText(v.mark,186,112,304);
  });
  const mat=new T.MeshLambertMaterial({map});
  for(const side of [-1,1]){
    mesh(g,new T.PlaneGeometry(2.26,.74),mat,side*1.265,.95,1.83).rotation.y=side*Math.PI/2;
    if(v.crack){
      const at=(z,y)=>[side*1.266,y,z];
      for(const path of [[[4.0,2.55],[4.35,2.27],[4.29,2.18],[4.74,1.7]],[[4.35,2.27],[4.68,2.38],[4.83,2.53]]])
        for(let i=1;i<path.length;i++)rail(g,ivory,at(...path[i-1]),at(...path[i]),.012);
    }
  }
  badge(g,'NORTHLINE TOURS',2,.3,0,2.86,-6.01).rotation.y=Math.PI;
}
function vehicleModel(parent,assets,v){
  const root=group(parent),type=v.line?'coach':v.style===8?'courier':v.type;
  let driver,wheels=[];
  if(type==='gt'){
    const gt=sportsTaxi(paintMat(v.paint,.45,.21),false);
    root.add(gt.root);wheels=gt.wheels;
  }else{
    const body=assets[type].scene.clone(true);root.add(body);
    body.traverse(o=>{
      if(o.name.startsWith('Wheel_'))wheels.push(o);
      if(!o.isMesh)return;
      const mat=o.material=o.material.clone(),key=v.line?mat.name:o.name.toLowerCase();
      o.receiveShadow=true;o.castShadow=key!=='glass';
      if(key==='paint'){mat.color.set(v.paint??'#247486');mat.metalness=.35;mat.roughness=.25;}
      if(key==='glass'){mat.transparent=true;mat.depthWrite=false;mat.opacity=.29;}
      if(key==='interior'&&v.line)o.visible=false;
    });
    if(v.line)busMark(root,v);
    else{
      if(v.type==='truck')flatbed(body);
      if(v.type==='van')for(const side of [-1,1])badge(root,'✦  PALOMA PICTURES',2.58,.49,side*1.038,1.35,1.27).rotation.y=side*Math.PI/2;
      driver=assets.driver.clone();driver.position.set(...seatAnchor[type]);body.add(driver,steering(type));
      if(type==='sedan')body.scale.z=1.13;
      for(const w of wheels){
        w.geometry.computeBoundingBox();const b=w.geometry.boundingBox,face=wheelFace((b.max.y-b.min.y)*.31,7);
        face.position.x=w.position.x>0?b.max.x+.002:b.min.x-.002;
        if(w.position.x<0)face.rotation.y=Math.PI;
        w.add(face);
      }
    }
  }
  shadow(root,v.line?3.9:3.1,v.line?13:v.style===8?7.2:5.8);
  return (m,c,p,dt)=>{
    const driving=m.active===v&&!p,a=driving?c:v;
    root.visible=!v.gone;root.position.set(a.x,a.y,a.z);root.rotation.set(a.pitch||0,-a.yaw,a.roll||0,'YXZ');
    if(v.line)for(const i of [0,1]){
      const open=p&&(m.inside===v||distance(p,door(v))<2.5);
      root.getObjectByName('EntryLeaf'+i).rotation.y=open?(i?1:-1)*1.43:0;
    }
    if(driver)driver.visible=driving;
    if(driving)for(const w of wheels){
      w.rotation.order='YXZ';w.rotation.x-=c.speed*dt/.35;
      if(w.position.z<0)w.rotation.y=-c.steer;
    }
  };
}
function cargoModel(parent,type){
  const g=group(parent);
  if(type==='violin'){
    for(const [x,w,h] of [[-.21,.24,.16],[.13,.34,.09]]){
      const o=mesh(g,new T.SphereGeometry(1,16,12),wood,x,-.12,0);
      o.scale.set(w,h,.085);
    }
    for(const x of [-.21,.19])box(g,gold,x,-.12,.079,.043,.046,.012);
  }else{
    const camera=type==='camera',w=camera?.29:.45;
    box(g,camera?ink:ivory,0,-.12,0,w,.18,w*.62);
    for(const [z,mat,r] of [[.03,ink,.084],[.077,metal,.065],[.08,teal,.05]])
      cylinder(g,mat,-.056,-.11,w*.31+z,r,z>.05?.01:.09).rotation.x=Math.PI/2;
    box(g,gold,.087,-.025,0,.047,.021,.047);
  }
  for(const x of [-.07,.07])box(g,ink,x,-.015,0,.018,.075,.024);
  box(g,ink,0,.021,0,.16,.018,.024);batch(g);return g;
}
function dockyard(g,root,solid){
  const lift=stops.lift.x-1.25,ox=-148;
  for(const [x,z,m] of [[-73,-144,teal],[-74,-138,wood],[-65,-139,teal],[-53,-141,wood],[-45,-141,teal]]){
    container(g,x,z,m);solid(x,1.3,z,6,2.6,2.42);
  }
  for(const x of [lift,-23]){
    const crane=x===lift;
    for(const side of [-1,1]){
      const z=ox+3.4*side;
      box(g,crane?gold:teal,x,3.1,z,.52,6.2,.52);solid(x,3.1,z,.52,6.2,.52);
      box(g,ink,x,.4,z,.76,.8,.76);
      rail(g,metal,[x,4.85,z],[x,6,ox+side*2.05],.11);
    }
    box(g,crane?gold:teal,x,6,ox,crane?.92:8,.62,7.5);
    for(const side of [-1,1])badge(g,crane?'ENGINE  •  07':'REPAIR SHED',3.65,.54,x+(crane?.47:4.01)*side,6,ox).rotation.y=side*Math.PI/2;
    for(const s of [-1,1])box(g,gold,x,.075,ox+s*1.63,7,.02,.08);
  }
  const gate=group(root,-79,0,-148),bar=solid(-79,1,-148,.22,2,8);
  for(let i=-15;i<=15;i++)box(gate,ink,0,1,i*.255,.07,1.95,.055);
  for(const y of [.15,1.85])box(gate,gold,0,y,0,.12,.11,8);
  badge(gate,'CREW GATE',1.8,.41,.09,1.2,0).rotation.y=Math.PI/2;batch(gate);
  const engine=group(root),winch=cylinder(root,ink,lift,5,ox,.033,1);
  box(engine,wood,0,.085,0,1.38,.17,1.45);box(engine,teal,0,.51,0,.75,.68,1.18);
  for(const s of [-1,1])for(const k of [-.41,-.14,.14,.41]){
    cylinder(engine,ink,s*.32,.85,k,.125,.38).rotation.z=s*-.34;
    cylinder(engine,metal,s*.38,1.04,k,.11,.055);
  }
  cylinder(engine,metal,0,.55,.60,.27,.15).rotation.x=Math.PI/2;
  box(engine,gold,0,1.01,0,.21,.16,1);batch(engine);
  return (m,c,p)=>{
    gate.visible=m.stage!=='return'&&m.stage!=='done';bar.open=!gate.visible;
    const v=p?m.lot[0]:c,bed=local(v,0,1.22,.98);
    const mix=m.stage==='hoist'?Math.min(1,m.loading/2.4):m.stage==='shed'?1:0;
    const delivered=['gate','return','done'].includes(m.stage);
    engine.position.set(lift,3.55,ox).lerp(new T.Vector3(bed.x,bed.y,bed.z),mix);
    engine.rotation.y=mix?-v.yaw:-Math.PI/2;
    if(delivered)engine.position.set(-19.6,.06,-145.9);
    winch.visible=!delivered&&mix<1;
    winch.scale.y=5.66-engine.position.y-1;winch.position.copy(engine.position);winch.position.y=5.66-winch.scale.y/2;
  };
}

function filmClub(g,root,solid,riders){
  function build(m,x,y,z,w,h,d){box(g,m,x,y,z,w,h,d);solid(x,y,z,w,h,d);}
  build(teal,-117,2.1,-580,18,4.2,8);
  for(let i=0;i<20;i++){
    const h=.21*(i+1);build(wood,-100.2-i*.4,h/2,-580,.404,h,3.2);
    box(g,gold,-100.02-i*.4,h+.01,-580,.045,.021,3.2);
  }
  for(const s of [-1,1]){
    const z=-580+s*3.94;
    build(ink,-117,4.64,z,18,.88,.12);
    build(ink,-108.06,4.66,-580+s*2.82,.12,.92,2.3);
    rail(g,gold,[-100,1,-580+s*1.5],[-108,5.2,-580+s*1.5],.055);
    for(let i=0;i<=8;i++)box(g,teal,-100-i,i*.525+.5,-580+s*1.5,.075,1,.075);
    for(let i=0;i<6;i++)box(g,ivory,-125+i*3,2,z+s*.07,.18,3.93,.16);
    build(wood,-98,.46,-580+s*3,4,.92,.9);
    for(let i=0;i<5;i++)mesh(g,new T.IcosahedronGeometry(.53,1),teal,-99.5+i*.75,1.26,-580+s*3);
    for(const x of [-112,-114,-117,-119])for(const off of [1.58,2.52]){
      const zz=-580+s*off;
      box(g,wood,x,4.45,zz,.52,.48,.65);box(g,teal,x+.24,4.71,zz,.10,.76,.65);
    }
    for(const x of [-108,-125])box(g,wood,x,5.8,z,.1,3.2,.1);
    rail(g,ink,[-125,7.35,z],[-108,7.35,z],.022);
    for(let i=0;i<=17;i++)mesh(g,new T.SphereGeometry(.079,8,6),glow,-125+i,7.23,z);
  }
  for(const [i,[x,z]] of [[-112,1.58],[-114,-2.52],[-117,-1.58],[-119,2.52],[-119,1.58]].entries()){
    const guest=riders[i%3].clone();
    guest.visible=true;guest.position.set(x,4.85,-580+z);guest.rotation.y=-Math.PI/2;root.add(guest);
  }
  badge(g,'✦   ROOFTOP CINEMA   ✦',9,1.22,-117,2.14,-575.83);
  build(ink,-125,6.42,-580,.36,4.44,7.9);
  box(g,wood,-116,4.71,-580,.71,1.02,.72);
  box(g,teal,38,.51,-424,2.3,1.02,.85);
  badge(g,'FILM RENTALS',2.16,.38,38,.71,-424.434).rotation.y=Math.PI;
  const display=mesh(root,new T.PlaneGeometry(7,3.94),bright('#495264'),-124.81,6.56,-580);
  display.rotation.y=Math.PI/2;
  const film=canvasTexture(512,288,()=>{}),c=film.image.getContext('2d');
  display.material.map=film;
  let frame=-1;
  return m=>{
    const on=m.stage==='return'||m.stage==='done';
    display.visible=on;
    if(!on||frame===Math.floor(m.time*15))return;
    frame=Math.floor(m.time*15);
    display.material.color.set('white');
    const sky=c.createLinearGradient(0,0,0,230);sky.addColorStop(0,'#422a78');sky.addColorStop(.65,'#fc6982');sky.addColorStop(1,'#ffc867');
    c.fillStyle=sky;c.fillRect(0,0,512,288);
    c.fillStyle='#ffe695';c.beginPath();c.arc(255,166,68,0,Math.PI*2);c.fill();
    c.fillStyle='#322450';
    for(let i=0;i<30;i++)c.fillRect((i*28+840-(frame%840))%840-36,143+i*37%52,31,100);
    c.fillStyle='#171930';c.fillRect(0,214,512,75);
    c.fillStyle='#fce6a5';c.font='italic bold 48px Georgia';c.textAlign='center';c.fillText('The Last Fare',256,69);
    for(let i=0;i<12;i++)c.fillRect(i*52-frame*8%52,259,27,3);
    c.fillStyle='#ffb714';c.fillRect(196,211,118,29);c.fillRect(222,192,61,22);c.fillRect(247,185,15,8);
    c.fillStyle='#1d2545';for(const x of [227,254])c.fillRect(x,197,22,14);
    for(const x of [220,290]){c.beginPath();c.arc(x,237,11,0,Math.PI*2);c.fill();}
    film.needsUpdate=true;
  };
}

function boardingSteps(g,solid){
  for(const p of stops.platforms){
    for(let i=0;i<=4;i++){
      const h=.18*(i+1),z=p.z+(i===4?0:3.9-i*.56),d=i===4?3.91:.57;
      box(g,teal,p.x,p.y-.9+h/2,z,2.07,h,d);
      solid(p.x,p.y-.9+h/2,z,2.07,h,d);
      box(g,gold,p.x,p.y-.9+h+.01,z+d*.48,2.07,.02,.04);
    }
    box(g,ink,p.x+(p.x>500?.91:-.91),p.y+1.6,p.z-1.79,.11,3.2,.11);
    badge(g,'CASE PICKUP',1.98,.47,p.x,p.y+2.98,p.z-1.74);
  }
}

async function pip(root){
  const asset=await new GLTFLoader().loadAsync('/games-3d/character/api/characters/farm-dog/glb');
  const rig=asset.scene,holder=group(root),mix=new T.AnimationMixer(rig);
  holder.add(rig);shadow(holder,.91,1.38);
  const name=new T.Sprite(new T.SpriteMaterial({map:canvasTexture(160,60,c=>{
    c.fillStyle='#163a49';c.fillRect(0,0,160,60);c.fillStyle='#fff2c9';
    c.font='bold 43px Georgia';c.textAlign='center';c.fillText('Pip',80,44);
  }),toneMapped:false}));
  name.position.y=1.24;name.scale.set(.62,.23,1);holder.add(name);
  rig.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false;}});
  const steps=group(root),pads=canvasTexture(128,128,c=>{
    c.fillStyle='#ffd464';c.strokeStyle='#683c18';c.lineWidth=5;
    for(const [x,y,r] of [[64,82,29],[20,58,12],[45,31,14],[83,31,14],[109,58,12]]){
      c.beginPath();c.ellipse(x,y,r,r,0,0,2*Math.PI);c.fill();c.stroke();
    }
  });
  const mat=new T.MeshBasicMaterial({map:pads,alphaTest:.35,toneMapped:false});
  const tile=new T.PlaneGeometry(.58,.62).rotateX(-Math.PI/2);
  const trail=new T.InstancedMesh(tile,mat,80),dummy=new T.Object3D();
  for(let i=0;i<80;i++){
    const p=dogPoint(14+i*2.13),v=local(p,i%2?.16:-.16,0);
    dummy.position.set(v.x,v.y+.095,v.z);dummy.rotation.y=-p.yaw;dummy.updateMatrix();trail.setMatrixAt(i,dummy.matrix);
  }
  steps.add(trail);let last;
  return (m,c,p,dt)=>{
    steps.visible=m.stage==='track';
    trail.count=Math.max(0,Math.floor((m.dogAt-14)/2.13));
    const dog=m.dog,clip=m.dogClip??'sniff';
    name.visible=!!p&&distance(p,dog)<11;holder.visible=m.stage!=='done';
    holder.position.set(dog.x,dog.y+.016,dog.z);holder.rotation.y=Math.PI-dog.yaw;
    if(last?.getClip().name!==clip){
      const a=mix.clipAction(asset.animations.find(o=>o.name===clip));
      last?.fadeOut(.12);a.reset().play();if(last)a.fadeIn(.12);last=a;
    }
    mix.update(dt);
  };
}

export async function footScene(m,scene,vehicles,people,bay){
  const root=new T.Group(),g=group(root),solids=[],assets=vehicles.jobFleet;
  const updates=m.lot.map(v=>vehicleModel(root,assets,v));
  function solid(x,y,z,w,h,d){
    const shape=walkStructure(root,x,y,z,w,h,d);
    if(y-h/2<1||m.id==='cable')solids.push({x,z,w,d,kind:'fixture'});
    return shape;
  }
  const trip=m.transit?tripScene(m,scene,root,g,bay,vehicles.transitRiders,solid):null;
  if(m.id==='dog')updates.push(await pip(root));
  if(m.id==='crane')updates.push(dockyard(g,root,solid));
  if(m.id==='movie')updates.push(filmClub(g,root,solid,vehicles.transitRiders));
  if(m.id==='cable')boardingSteps(g,solid);
  if(m.id==='valet'){
    box(g,wood,30,.55,-354,1.64,1.1,.61);
    badge(g,'VALET',1.4,.52,30,.65,-354.32).rotation.y=Math.PI;
    for(const v of m.lot)for(const dx of [-4,4])box(g,gold,v.x+dx,.076,v.z,.09,.018,3.12);
  }
  const cargo={bus:'camera',movie:'projector',cable:'violin'}[m.id];
  if(cargo){
    const item=cargoModel(root,cargo);
    if(m.correct){
      const a=busItem(m.correct);
      box(g,wood,a.x,1.16,a.z,.36,.40,.4);
      for(const dx of [-.1,.1])box(g,ink,a.x+dx,1.16,a.z,.032,.409,.41);
    }
    updates.push((m,c,p)=>{
      item.visible=true;item.rotation.y=Math.PI/2;
      if(m.held&&p){
        const body=scene.getObjectByName('Driver on foot');
        body.getObjectByName('mixamorigRightHand').getWorldPosition(item.position);
        item.rotation.y=body.rotation.y+Math.PI/2;item.position.y-=.065;
        return;
      }
      if(m.id==='bus'&&m.stage==='search'){
        const a=busItem(m.correct);item.position.set(a.x,1.575,a.z);
        item.visible=m.inside===m.correct;
      }else if(m.id==='movie'&&['return','done'].includes(m.stage)){
        item.position.set(-116,5.43,-580);item.rotation.y=-Math.PI/2;
      }else if(m.id==='movie'&&['rental','collect'].includes(m.stage))item.position.set(38,1.23,-424);
      else if(m.id==='cable'&&['park','intercept'].includes(m.stage)){
        const t=cableSchedule(m.time),a=t.pose;item.position.set(a.x+(a.x>500?1.28:-1.28),a.y+1.3,a.z);
      }else item.visible=false;
    });
  }
  batch(g);
  const pin=group(root);
  const gem=mesh(pin,new T.OctahedronGeometry(.28),glow);gem.scale.y=1.55;
  mesh(pin,new T.TorusGeometry(.44,.025,8,32),gold).rotation.x=Math.PI/2;
  // Keep materials and geometry shared with city vehicles alive between jobs.
  const shared=new Set([contactPlane,carShadow,gold,ink,teal,ivory,metal,wood,glow]);
  const resources=(node,fn)=>node.traverse(o=>{
    for(const r of [o.geometry,o.material,o.material?.map,o.customDepthMaterial,o.skeleton,o.isInstancedMesh&&o])
      if(r)fn(r);
  });
  for(const src of [...Object.values(assets),...vehicles.transitRiders])resources(src.scene??src,r=>shared.add(r));
  const night=['movie','valet'].includes(m.id);
  const sky=scene.getObjectByName('San Paloma sky').material;
  const lights=scene.children.filter(o=>o.isLight).map(o=>[o,o.intensity]);
  const fog=scene.fog.color.clone(),skyColor=sky.color.clone(),environment=scene.environmentIntensity;
  if(night){
    sky.color.set('#55628d');scene.fog.color.set('#414969');scene.environmentIntensity=.47;
    for(const [o,intensity] of lights)o.intensity=intensity*(o.isDirectionalLight?.35:.56);
  }
  scene.add(root);
  return {root,solids,camera:trip?.camera,
    draw(c,p,dt,spot){
      if(night)for(const [o] of lights)if(o.isDirectionalLight)o.color.set('#94baff');
      const guide=m.id==='dog'?stops.gardener:m.id==='valet'&&m.n<3?point(30,-352.94,0,Math.PI):
        m.id==='movie'?point(39.7,-424.5,0,Math.PI):m.id==='crane'?point(-20,-150):null;
      if(trip)trip.draw(p,dt,people);else people.guideAt(guide,m.id==='valet'?m.n:2,m.time);
      for(const update of updates)update(m,c,p,dt);
      const found=m.inside===m.correct&&m.inside&&!m.held&&distance(p,spot)<3.5;
      pin.visible=!!(p&&spot&&(!m.inside||found));
      if(pin.visible){
        pin.position.set(spot.x,(found?1.94:spot.y+(m.zone?1.91:m.transit&&spot.y>6?1.45:2.45))+.08*Math.sin(m.time*4),spot.z);
        pin.rotation.y=m.time;pin.scale.setScalar((found||m.zone)?.36:Math.max(.68,Math.min(3,distance(p,spot)/27)));
      }
    },
    dispose(){
      if(night){
        sky.color.copy(skyColor);scene.fog.color.copy(fog);scene.environmentIntensity=environment;
        for(const [o,intensity] of lights)o.intensity=intensity;
      }
      trip?.dispose();root.removeFromParent();people.guideAt(null);
      resources(root,r=>{if(!shared.has(r)){shared.add(r);r.dispose?.();}});
    }
  };
}
