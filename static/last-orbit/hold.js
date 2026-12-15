import {ammoCases} from './supplies.js';
import {ducts,emergencyCover} from './survival.js';
import * as T from 'three';
import {fits} from './collision.js';
import {surfaces,deckReflection} from './surfaces.js';
import {buildBay,shipGate} from './interior.js';

export const HEIGHT=28;

export const V=(...a)=>new T.Vector3(...a);
export const UP=V(0,1,0);
export const relays=[
  {name:'01  PORT',p:V(-16,6,-12),n:V(1,0,0)},
  {name:'02  OVERHEAD',p:V(-1,HEIGHT,-31),n:V(0,-1,0)},
  {name:'03  STARBOARD',p:V(16,8,-48),n:V(-1,0,0)}
];
export function texture(w,h,paint){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  paint(c.getContext('2d'),w,h);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
export function plate(){
  return texture(512,512,c=>{
    c.fillStyle='#bac4cb';c.fillRect(0,0,512,512);
    for(let i=0;i<27000;i++){
      c.fillStyle=i%2?'#1c242913':'#ffffff20';
      c.fillRect(Math.random()*512,Math.random()*512,i%60?2:Math.random()*95,1);
    }
    const wear=c.createRadialGradient(256,256,84,256,256,322);
    wear.addColorStop(0,'#14243800');wear.addColorStop(.7,'#0f192114');wear.addColorStop(1,'#020a1466');
    c.fillStyle=wear;c.fillRect(0,0,512,512);
    for(let i=0;i<4;i++){
      c.fillStyle='#18232c';c.fillRect(0,0,512,4);
      c.fillStyle='#f4f4f4';c.fillRect(4,5,504,2);
      c.fillStyle='#101d25';c.fillRect(27,20,7,7);c.fillRect(477,20,7,7);
      c.fillStyle='#71818b';c.fillRect(50,20,60,4);c.fillRect(113,20,5,4);
      c.strokeStyle='#43515d';c.lineWidth=1.5;c.beginPath();
      c.moveTo(12,85);c.lineTo(12,44);c.lineTo(44,12);c.lineTo(468,12);c.stroke();
      c.fillStyle='#4b5b64';c.fillRect(372,23,72,3);c.fillRect(388,30,56,3);
      c.translate(512,0);c.rotate(Math.PI/2);
    }
    c.fillStyle='#596469';c.fillRect(184,467,144,30);
    for(let i=0;i<14;i++){c.fillStyle='#22313c';c.fillRect(189+i*10,471,6,22);}
  });
}
export function orbit(scene,interior=false,random=Math.random,sunlight=V(.51,.83,-.015)){
  const stars=[];
  for(let i=0;i<13000;i++){
    const y=random()*2-1, theta=random()*Math.PI*2, radius=Math.sqrt(1-y*y);
    stars.push(280*radius*Math.cos(theta),280*y,280*radius*Math.sin(theta));
  }
  const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(stars,3));
  scene.add(new T.Points(geo,new T.PointsMaterial({size:.38,color:0xb6cdde,fog:false})));
  const system=new T.Group();scene.add(system);system.position.set(132,12,-40);
  system.rotation.set(.31,-1.17,.23,'YXZ');
  const map=texture(64,1024,(c,w,h)=>{
    for(let y=0;y<h;y++){
      const a=74+Math.sin(y*.067)*3+Math.sin(y*.014)*6+random()*4;
      c.fillStyle='hsl('+(33+Math.cos(y*.12)*4)+',53%,'+a+'%)';c.fillRect(0,y,w,1);
    }
  });
  const gas=new T.MeshPhongMaterial({map,fog:false});
  if(interior){
    // Distant sunlight, independent of the suit lamp and moving work lights.
    gas.onBeforeCompile=shader=>{
      shader.uniforms.orbitSun={value:sunlight};
      shader.fragmentShader='uniform vec3 orbitSun;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 n=inverseTransformDirection(normal,viewMatrix);
        vec3 sun=normalize(orbitSun);
        float noon=dot(n,sun);
        float haze=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
        vec3 blue=vec3(.028,.051,.094);
        outgoingLight=mix(blue*.32,diffuseColor.rgb*vec3(1.35,1.46,1.8),smoothstep(-.28,.89,noon));
        outgoingLight+=haze*(blue+max(noon,0.)*.26);
        #include <opaque_fragment>
      `);
    };
  }
  system.add(new T.Mesh(new T.SphereGeometry(29,96,64),gas));
  const bands=texture(1024,4,c=>{
    for(let j=0;j<1024;j++){
      if(j>=685&&j<=736)continue;
      c.fillStyle='#ffdfac';
      c.globalAlpha=(.46+random()*.46+Math.cos(j*.04)*.08)*(j<140?.43:j>736?.67:1);
      c.fillRect(j,0,1,4);
    }
  });
  const ringGeo=new T.RingGeometry(36,71,160);
  const attr=ringGeo.attributes.position;
  for(let i=0;i<attr.count;i++)ringGeo.attributes.uv.setXY(i,(V().fromBufferAttribute(attr,i).length()-36)/35,.5);
  const ring=new T.Mesh(ringGeo,new T.MeshBasicMaterial({map:bands,transparent:true,side:T.DoubleSide,fog:false}));
  ring.rotation.x=Math.PI/2;system.add(ring);
  return system;
}
// Loose insulated containers have their own clear drop columns, away from
// crane sweeps, relay approaches and the center aisle. Track the rotated
// extents for shots and suit clearance, then settle flat on the deck.
function looseContainers(kit){
  const {scene,assembly,solid,steel,gold,dark,pale,orange,ice,black}=kit;
  const cases=[
    [3.9,4.1,-9,1.65],[-10.8,6.8,-7,2.1],[3.5,10,-16,2.15],
    [-3.3,5.3,-32,1.9],[4.5,12,-41,2.25],[-2.5,7,-53,1.85]
  ].map(([x,y,z,size],i)=>{
    const root=new T.Group(),{box,finish}=assembly(root);
    scene.add(root);root.scale.setScalar(size);
    root.position.set(x,y,z);
    box(0,0,0,.92,.72,.86,i%2?orange:pale);
    for(const s of [-1,1]){
      box(s*.38,0,0,.12,.8,.94,dark);
      box(s*.38,0,0,.045,.81,.95,gold);
      box(0,s*.36,0,1,.08,.92,steel);
      box(0,0,s*.435,.45,.25,.02,black);
      for(let j=-1;j<=1;j++)box(j*.095,0,s*.45,.047,.14,.02,j?gold:ice,-.32);
      for(const t of [-1,1])box(s*.46,0,t*.38,.075,.75,.12,dark);
    }
    finish();
    const b=solid(x,y,z,1,1,1,null,'loose');
    b.carrier=root;
    const local=new T.Box3(V(-.5,-.405,-.475),V(.5,.405,.475));
    return {root,b,local,y,size,fall:0};
  });
  function update(dt,time,restored,eye,enemy){
    cases.forEach((item,i)=>{
      const {root,b,local,y,size}=item;
      const phase=time*(.26+i*.023)+i*2.4;
      const start=root.position.y,prev=root.quaternion.clone();
      if(restored){
        item.fall+=dt;
        root.quaternion.rotateTowards(new T.Quaternion(),dt*3.6);
        root.position.y=Math.max(size*.405,start-item.fall*dt*10);
      }else{
        item.fall=0;
        root.rotation.set(.36*Math.sin(phase),phase,.5*Math.cos(phase*.8));
        root.position.y=y+.55*Math.sin(phase*1.5);
      }
      root.updateMatrix();
      const next=local.clone().applyMatrix4(root.matrix);
      if(next.distanceToPoint(eye)<1.72||(enemy&&next.distanceToPoint(enemy)<1.7)){
        root.position.y=start;root.quaternion.copy(prev);item.fall=0;
      }else b.copy(next);
    });
  }
  update(0,0,false,V());
  return {cases,update};
}

export function buildHold(scene){
  scene.background=new T.Color(0x020711);scene.fog=new T.FogExp2(0x243843,.014);
  scene.add(new T.HemisphereLight(0xcce8ff,0x7994ac,1.16));
  const sun=new T.DirectionalLight(0xffe7c6,1.75);sun.position.set(-2,4,5);scene.add(sun);
  const planet=orbit(scene,true),galleryView=planet.quaternion.clone();
  const bayView=new T.Quaternion().setFromEuler(new T.Euler(.36,0,.31,'YXZ'));
  const kit=hullKit(scene,'03');
  const {box,finish,solid,label,shade,glow,ice,amber,black,dark,steel,pale,gold,orange,maps,
    cube,solids,bright}=kit;
  const reflect=deckReflection(scene,texture);
  const fill=new T.PointLight(0x87cdff,95,18);scene.add(fill);
  const beacon=new T.PointLight(0xff8c3b,70,12);scene.add(beacon);
  const breakables=[],particles=[];
  const cladding=new T.MeshStandardMaterial({map:maps.side,roughness:.48,metalness:.33});
  const serviceDeck=new T.MeshStandardMaterial({map:maps.deck,roughness:.45,metalness:.29});
  // Rotating gallery, crew mess and interlocked pressure door.
  solid(0,-.5,18,10,1,36,null);solid(0,5.5,18,10,1,36,null);solid(0,2.5,36.5,10,5,1,steel);
  solid(-5.5,2.5,18,1,5,36,null);solid(5.5,2.5,9,1,5,18,null);
  solid(5.5,2.5,27,1,5,18,null,'glass');
  for(let z=1.5;z<36;z+=3){
    for(const s of [-1,1]){
      box(s*2.5,-.1,z,5,.2,3,serviceDeck);box(s*2.5,5.1,z,5,.2,3,dark);
      if(s<0||z<18)box(s*5.1,2.5,z,.2,5,3,cladding);
      box(s*4.92,.32,z,.16,.64,3,dark);box(s*4.92,4.7,z,.16,.6,3,steel);
      box(s*4.8,.61,z,.06,.05,2.9,ice);
      box(s*1.94,.009,z,.076,.01,2.88,gold);
      box(s*2.55,4.92,z,.64,.2,2.9,steel);box(s*2.55,4.8,z,.35,.06,2.5,ice);
      glow(s*2.55,4.7,z,2,1);
      box(s*4.87,2.5,z-1.5,.22,5,.18,dark);
      box(s*4.5,4.38,z-1.5,.24,1.5,.36,steel,-s*.78);
    }
    for(let i=-1;i<=1;i++)box(i*.53,4.9,z,.41,.31,3,dark);
    if(z>18){box(4.54,1.05,z,.07,.07,3,gold);box(4.54,.55,z-1.5,.08,1.1,.08,steel);}
  }
  for(const s of [-1,1]){
    shade(s*3,13.5,1.7,4.4);
    solid(s*3.75,2.5,18,2.5,5,.5,cladding);
    solid(s*3.6,2.5,9,2.8,5,.6,cladding);
    solid(s*3.5,2.5,0,3,5,.6,cladding);
    for(let j=0;j<6;j++){
      const z=11+j;
      solid(s*4.45,1.83,z,1,3.66,.96,j%3?steel:orange);
      box(s*3.92,1.9,z,.08,.32,.13,dark);box(s*3.87,2.28,z,.02,.06,.11,ice);
      for(let k=0;k<4;k++)box(s*3.94,3.1-k*.074,z,.025,.037,.57,black);
    }
    solid(s*3,.48,13.5,1.05,.96,3.8,dark);
    box(s*3,.99,13.5,1.1,.1,3.84,pale);box(s*3,1.12,13,.18,.2,.18,orange);
  }
  for(const z of [18,9,0])solid(0,4.5,z,5,1,.56,dark);
  const crewDoor=shipGate(kit,18,2.47),bayDoor=shipGate(kit,9,2.19);
  label('CREW   /   07',0,4.49,18.31,3,.66);label('CARGO   03',0,4.49,9.31,3,.66);
  label('ZERO G',0,4.49,.31,3,.66,0,'#ffb04a');
  label('MERIDIAN',-4.97,2.7,27,5,1.1,Math.PI/2,'#294354');
  label('07',-3.61,2.3,18.27,4,2.25);
  label('07',3.61,2.3,18.27,4,2.25);
  label('KEEP CLEAR',0,.03,20,2.5,.65,0,'#ffcc75',-Math.PI/2);
  for(let i=0;i<7;i++){
    box(-4.85,.9+i*.16,27,.15,.11,18,i===3?gold:dark);
    box(3.6,1.7+i*.1,9.32,1.3,.045,.04,black);
  }
  for(const s of [-1,1]){
    for(const z of [18,9,0]){
      for(let j=0;j<6;j++)box(s*2.85,.3+j*.18,z+.34,.32,.091,.1,gold,s*.34);
      box(s*3.63,3.67,z+.34,1.25,.1,.1,ice);glow(s*3.63,3.67,z+.47,3,1.5);
    }
    for(let z=1;z<36;z+=2){
      box(s*1.76,.013,z,.105,.02,.32,pale);
      for(let j=0;j<8;j++)box(s*2.24,.013,z+j*.115,.24,.02,.06,dark);
    }
  }
  for(let z=1;z<36;z+=2)for(const s of [-1,1]){
    box(s*4.91,3.62,z,.17,.22,2,steel);
    box(s*4.87,3.68,z,.18,.14,1.72,dark);
    box(s*4.81,3.69,z,.08,.052,1.29,ice);
    if(s===1&&z>18)continue;
    box(s*4.66,4.61,z,.17,1.05,.31,steel,s*-.76);
    box(s*4.8,2.86,z,.13,1.42,.22,dark);
  }
  for(let i=0;i<5;i++)for(let j=0;j<4;j++){
    const x=(i-2)*.88,y=j+.5;
    const mesh=new T.Mesh(cube,j===1?orange:steel);mesh.position.set(x,y,9.48);mesh.scale.set(.872,.99,.2);scene.add(mesh);
    const part=solid(x,y,9.48,.88,1,.2,null,'panel');part.mesh=mesh;part.hp=2;breakables.push(part);
  }
  const airDoor=shipGate(kit,0,2);
  const exitDoor=shipGate(kit,-60,2.45);
  const supplies=ammoCases(kit,[
    [-2.9,1.05,14],[-3,0,-5],[-16,4,-16,1,0],[-4,28,-34,0,-1],[16,5,-51,-1,0]
  ]);
  const freight=buildBay(kit,HEIGHT);
  const loose=looseContainers(kit);
  const vents=ducts(kit,false),cover=emergencyCover(kit,HEIGHT);
  for(const [i,r] of relays.entries()){
    const {x,y,z}=r.p,top=i===1;
    // The raised plate stops a drifting helmet. Boots still use the hull plane.
    solid(...r.p.clone().addScaledVector(r.n,.16),top?4:.32,top?.32:4,4,null,'trim');
    const pad=(offset,size,thick,m)=>box(x+r.n.x*offset,y+r.n.y*offset,z,top?size:thick,top?thick:size,size,m);
    pad(.075,4,.15,dark);pad(.16,3.6,.05,gold);pad(.2,3.21,.05,black);
    for(const s of [-1,1]){
      const bar=(a,b,w,h,d,m)=>solid(top?x+a:x+r.n.x*.28,top?y-.28:y+a,z+b,top?w:d,top?d:w,h,m,'trim');
      bar(0,1.49*s,3.86,.23,.23,steel);
      bar(1.54*s,0,.12,2.91,.12,black);
      bar(1.54*s,0,.14,1.38,.19,ice);
      for(const a of [-1,1]){
        bar(1.49*a,1.49*s,.54,.55,.32,dark);
        bar(1.49*a,1.49*s,.19,.19,.36,pale);
      }
      if(!top)for(let j=0;j<3;j++){
        const run=y-1.6;
        box(x+r.n.x*.14,run/2,z+s*(1.19-.23*j),.18,run,.17,j===1?gold:dark);
      }
    }
    const light=bright(0xffaa32);pad(.24,2.94,.05,light);r.light=light;
    r.glow=glow(...r.p.clone().addScaledVector(r.n,.5),7,7,true);
    label('0'+(i+1),...r.p.clone().addScaledVector(r.n,.28),5.4,1.75,top?0:r.n.x*Math.PI/2,'#171e26',top?Math.PI/2:0);
  }
  finish();
  // Keep loose scraps out of the hoist lanes and sealed volumes. Their
  // vertical drift and eventual fall have a fixed clear column.
  const lanes=freight.cars.map(car=>car.hoistSweep);
  for(let i=0;i<48;i++){
    const mesh=new T.Mesh(cube,[steel,pale,dark,gold][i%4]);
    const p=mesh.position;
    do{
      p.set(Math.random()*28-14,Math.random()*(HEIGHT-2)+1,-Math.random()*56-2);
    }while(!fits(solids,p,.46)||!fits(lanes,p,.46));
    mesh.scale.set(.08+Math.random()*.3,.02+Math.random()*.09,.27);
    mesh.rotation.set(i,i*.33,i*.87);mesh.userData.startY=mesh.position.y;
    const r=mesh.scale.length()*.5;
    let floor=0;
    for(const b of solids){
      if(!b.disabled&&b.kind!=='freight'&&b.max.y<p.y&&p.x>b.min.x-r&&p.x<b.max.x+r&&p.z>b.min.z-r&&p.z<b.max.z+r)
        floor=Math.max(floor,b.max.y);
    }
    mesh.userData.floor=floor;
    scene.add(mesh);particles.push(mesh);
  }
  const dust=[];
  for(let i=0;i<2500;i++)dust.push(Math.random()*32-16,Math.random()*HEIGHT,-Math.random()*60);
  scene.add(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(dust,3)),
    new T.PointsMaterial({color:0xb0dbff,size:.026,transparent:true,opacity:.58})));
  function update(dt,time,restored,count,eye,enemy){
    // The two viewing galleries face different directions. Change the sky
    // orientation behind the opaque crew partition, out of sight of both ports.
    if(eye.z>12){
      planet.position.set(132,12,-40);planet.scale.setScalar(1);planet.quaternion.copy(galleryView);
    }else{
      planet.position.copy(eye).add(V(3,22,-144));planet.scale.setScalar(.568);planet.quaternion.copy(bayView);
    }
    fill.intensity=eye.z>0?43:84;
    fill.position.set(eye.z>0?2:eye.x,eye.z>0?4.2:Math.min(HEIGHT-1,eye.y+4),eye.z-3);
    const r=relays[count];
    if(eye.z>0)beacon.position.set(-3,2.8,eye.z>12?18.8:1);
    else if(r)beacon.position.copy(r.p).addScaledVector(r.n,2.1);
    else beacon.position.set(0,3,-57);
    beacon.intensity=(eye.z>0?26:restored?94:65)+12*Math.sin(time*3);
    crewDoor(dt,true,eye,enemy);bayDoor(dt,true,eye,enemy);
    airDoor(dt,true,eye,enemy);exitDoor(dt,count===3,eye,enemy);
    freight.update(dt,time,eye,enemy);
    loose.update(dt,time,restored,eye,enemy);
    for(const [i,r] of relays.entries()){
      r.light.color.setHex(i<count?0x36e6c1:0xffaa32);
      r.glow.visible=i===count;r.glow.scale.setScalar(6+Math.sin(time*4));
    }
    for(const [i,p] of particles.entries()){
      p.visible=p.position.distanceToSquared(eye)>.36;
      if(restored){
        // Settle the rotated fragment on the actual surface beneath it.
        p.updateMatrix();
        const m=p.matrix.elements;
        const half=(Math.abs(m[1])+Math.abs(m[5])+Math.abs(m[9]))*.5;
        p.position.y=Math.max(p.userData.floor+half,p.position.y-7*dt);
      }
      else {p.rotation.x+=dt*.44;p.rotation.y+=dt*.28;p.position.y=T.MathUtils.damp(p.position.y,p.userData.startY-Math.cos(i+time)*.19,.6,dt);}
    }
  }
  return {planet,loose,supplies,solids,cover,vents,breakables,update,reflect,freight};
}

// Shared construction kit. Each sector owns a separate scene and collision set.
export function hullKit(scene,sector){
  const maps=surfaces(texture,sector),solids=[],cube=new T.BoxGeometry(),metalMap=plate();
  const metal=color=>new T.MeshStandardMaterial({color,map:metalMap,roughness:.51,metalness:.28});
  const dark=metal(0x344250),steel=metal(0x758999),pale=metal(0xb4c6cd),gold=metal(0xffae35),orange=metal(0xd85421);
  const bright=color=>new T.MeshBasicMaterial({color});
  const ice=bright(0xc1f5ff),amber=bright(0xffb347),black=bright(0x09121c);
  const halo=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#ffffff98');g.addColorStop(.3,'#ffffff31');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const glowMaterial=color=>new T.SpriteMaterial({map:halo,color,depthWrite:false,blending:T.AdditiveBlending});
  const blueLight=glowMaterial(0x5ebeff),warmLight=glowMaterial(0xff8309);
  function glow(x,y,z,w,h,warm=false){
    const g=new T.Sprite(warm?warmLight:blueLight);g.position.set(x,y,z);g.scale.set(w,h,1);scene.add(g);return g;
  }
  const shadowMap=texture(128,128,c=>{
    for(let j=0;j<30;j++){c.fillStyle='#00000010';c.fillRect(j,j,128-2*j,128-2*j);}
  });
  const shadowMaterial=new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false});
  function shade(x,z,w,d){
    const mesh=new T.Mesh(new T.PlaneGeometry(w*1.45,d*1.45),shadowMaterial);
    mesh.position.set(x,.025,z);mesh.rotation.x=-Math.PI/2;scene.add(mesh);
  }
  // Keep the static hull and each moving assembly in separate instanced batches.
  function assembly(parent){
    const batches=new Map();
    function box(x,y,z,w,h,d,m,rz=0,rx=0,ry=0){
      if(!batches.has(m))batches.set(m,[]);
      const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz));
      batches.get(m).push(matrix.scale(V(w,h,d)).setPosition(x,y,z));
    }
    function finish(){
      for(const [m,matrices] of batches){
        const mesh=new T.InstancedMesh(cube,m,matrices.length);
        matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));parent.add(mesh);
      }
    }
    return {box,finish};
  }
  const {box,finish}=assembly(scene);
  function solid(x,y,z,w,h,d,m,kind='steel'){
    if(m)box(x,y,z,w,h,d,m);
    const b=new T.Box3().setFromCenterAndSize(V(x,y,z),V(w,h,d));
    b.kind=kind;solids.push(b);return b;
  }
  function label(str,x,y,z,w,h,yaw=0,color='#d1dee5',pitch=0){
    const map=texture(1024,256,(c,W,H)=>{
      c.font='bold 200px Helvetica,Arial';c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
      c.fillText(str,W/2,H*.54,W*.98);
    });
    const sign=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
    sign.position.set(x,y,z);sign.rotation.set(pitch,yaw,0);scene.add(sign);return sign;
  }
  return {scene,assembly,solid,shade,box,label,glow,maps,dark,steel,pale,gold,orange,ice,amber,black,
    finish,solids,cube,bright};
}
