import * as T from 'three';
import {V,box,place,sign,texture,clamp,dist,ring} from './art.js';

// The same rectangles clip patrol vision, warning cones and movement.
export function prison(person){
  const scene=new T.Scene(),walls=[];
  scene.background=new T.Color(0x112127);
  scene.fog=new T.FogExp2(0x18313b,.031);
  scene.add(new T.HemisphereLight(0xd0faff,0x877468,1.15));
  const floorMap=texture(512,512,(g,w,h)=>{
    g.fillStyle='#47545a';g.fillRect(0,0,w,h);
    for(let n=0;n<30000;n++){
      g.fillStyle=n%2?'#ffffff0c':'#020f1419';
      g.fillRect(Math.random()*w,Math.random()*h,4,2);
    }
    g.strokeStyle='#212d32';g.lineWidth=4;g.strokeRect(0,0,w,h);
    for(let x=10;x<512;x+=492)for(let y=10;y<512;y+=492)g.fillRect(x,y,6,6);
  });
  floorMap.wrapS=floorMap.wrapT=T.RepeatWrapping;floorMap.repeat.set(10,16);
  const floor=place(scene,new T.Mesh(new T.PlaneGeometry(20,32),new T.MeshStandardMaterial({map:floorMap,roughness:.47})),0,0,0);
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;
  // Keep each rail's original transform for the moving camera cutaway.
  const railsByMaterial=new Map();
  function rail(x,y,z,w,h,d,color){
    const part=box(scene,x,y,z,w,h,d,color);
    scene.remove(part);
    part.updateMatrix();
    if(!railsByMaterial.has(part.material))railsByMaterial.set(part.material,[]);
    railsByMaterial.get(part.material).push(part);
  }
  function wall(x,z,w,d,h=5.8){
    walls.push({x,z,w:w/2,d:d/2});
    box(scene,x,h/2,z,w,h,d,0x73858a);
    box(scene,x,.73,z,w+.03,1.46,d+.03,0x17474e);
    box(scene,x,1.49,z,w+.05,.09,d+.05,0xdf9741);
    box(scene,x,.13,z,w+.06,.26,d+.06,0x202f33);
  }
  for(const s of [-1,1]){
    wall(9.4*s,0,.8,32);
    wall(5.25*s,8,7.5,.5);wall(5.25*s,-2,7.5,.5);
    wall(6.3*s,12,5,8);
    for(let z=-12;z<15;z+=2){
      rail(s*8.9,2.7,z,.32,5.4,.23,0x35444e);
      box(scene,s*2,.012,z,.09,.012,1.5,0xd99e46);
    }
    for(let j=0;j<3;j++)box(scene,s*(8.7-j*.21),4.3,0,.16,.16,31,j?0x405462:0xad5532);
    for(let j=0;j<6;j++)rail(s*(1.55+j*.37),2.2,8.36,.075,4.4,.08,0x263137);
    for(const z of [8,-2,-14]){
      box(scene,s*1.45,2,z,.19,4,.65,0xe79d42);
      box(scene,s*1.45,1.8,z+.34,.11,1.8,.03,0xffbd55,true);
    }
  }
  wall(0,-14.6,19,1);
  // The player can turn around and look back into the cell.
  wall(0,16.25,19,.5);
  for(let j=0;j<14;j++)box(scene,0,j*.23,-14,2.9,.21,.11,0x31414a);
  for(const z of [8,-2,-14]){
    box(scene,0,4.8,z,4,2,.62,0x273841);
    sign(scene,0,4.22,z+.34,3.35,z===8?'D  /  17':z===-2?'NORTH  ↑':'YARD  ↑');
  }
  // A bunk, striped service lines, lamp pools and storage cabinets.
  for(const y of [.45,1.65]){
    box(scene,-2.9,y,11.5,1.5,.14,3.6,0x2c3337);
    box(scene,-2.9,y+.15,11.5,1.4,.16,3.45,0x70725f);
    box(scene,-2.9,y+.29,10.2,1.2,.18,.64,0xccc1a2);
  }
  walls.push({x:-2.9,z:11.5,w:.8,d:1.8});
  for(const x of [-3.5,-2.24])for(const z of [9.8,13.2])box(scene,x,1.1,z,.08,2.2,.08,0x202b31);
  for(const [x,z] of [[-6,6],[5,6],[5,-4],[-5,-12],[5,-12]]){
    wall(x,z,2.8,1.5,2.45);
    for(let i=-1;i<=1;i++){
      box(scene,x+i*.88,1.25,z+.78,.82,2.25,.06,0x374d58);
      for(let j=0;j<4;j++)rail(x+i*.88,2-j*.08,z+.82,.55,.035,.04,0x111b24);
    }
  }
  for(const [x,z] of [[0,10],[-4,1],[3,-5],[0,-13]]){
    const c=x?0x8ee8ff:0xffaf54;
    place(scene,new T.PointLight(c,37,11,1.65),x,3.65,z);
    box(scene,x,4.85,z,2,.09,.23,c,true);
    for(const side of [-1,1]){
      const lx=side*1.76,lz=z===10?8.48:z===-13?-13.42:z;
      if(x)continue;
      box(scene,lx,3,lz,.32,.54,.26,0xffb444,true);
      for(const y of [2.72,3,3.28])box(scene,lx,y,lz,.39,.044,.34,0x2d2c26);
    }
  }
  // A painted aisle stripe bends toward the issue desk beyond the cell door.
  const paint=new T.MeshStandardMaterial({color:0xe4b45e,roughness:1});
  const passRoute=place(scene,new T.Group(),0,0,0);
  const stripe=new T.Shape();
  stripe.moveTo(-.88,-11.8);stripe.lineTo(-.72,-11.8);
  stripe.lineTo(-.72,-1.4);stripe.lineTo(-1.12,-1);
  stripe.lineTo(-3.62,-1);stripe.lineTo(-3.62,-.77);
  stripe.lineTo(-4.27,-1.08);stripe.lineTo(-3.62,-1.39);
  stripe.lineTo(-3.62,-1.16);stripe.lineTo(-1.19,-1.16);
  stripe.lineTo(-.88,-1.47);stripe.closePath();
  const aisle=place(passRoute,new T.Mesh(new T.ShapeGeometry(stripe),paint),0,.009,0);
  aisle.rotation.x=-Math.PI/2;
  const arrow=new T.Shape();
  arrow.moveTo(-.32,0);arrow.lineTo(0,.55);arrow.lineTo(.32,0);arrow.closePath();
  const head=new T.ShapeGeometry(arrow);
  for(const z of [10.8,8.2,5.8]){
    place(passRoute,new T.Mesh(head,paint),-.8,.011,z).rotation.x=-Math.PI/2;
  }
  const key=place(scene,new T.Group(),-5,0,.1);
  box(key,0,.5,0,1,1,.78,0x263c43);
  box(key,0,1,0,1.1,.09,.87,0x947347);
  box(key,0,1.058,0,.75,.024,.56,0x263135);
  // A hooded task lamp picks out the issue tray from the patrol lane.
  box(key,-.46,1.42,-.34,.045,.8,.055,0x34434a);
  box(key,-.25,1.82,-.34,.46,.07,.16,0x263135);
  box(key,-.25,1.78,-.34,.36,.015,.12,0xffdb94,true);
  place(key,new T.PointLight(0xffcf85,2.3,3,2),-.25,1.71,-.28);
  const pass=place(key,new T.Group(),0,1.46,0);
  box(pass,0,0,0,.55,.36,.042,0xdca551);
  const stamp=texture(256,160,g=>{
    g.fillStyle='#ffd465';g.fillRect(0,0,256,160);
    g.strokeStyle='#71512c';g.lineWidth=5;g.strokeRect(9,9,238,142);
    g.fillStyle='#392f25';g.beginPath();g.arc(30,30,8,0,Math.PI*2);g.fill();
    g.textAlign='center';g.font='bold 62px monospace';g.fillText('D-17',128,90);
    g.font='bold 27px monospace';g.fillText('YARD PASS',128,129);
  });
  const face=new T.MeshBasicMaterial({map:stamp,toneMapped:false});
  for(const side of [-1,1]){
    const plate=place(pass,new T.Mesh(new T.PlaneGeometry(.55,.36),face),0,0,side*.022);
    plate.rotation.y=side===1?0:Math.PI;
  }
  sign(key,0,.65,.4,1,'PASS');
  const halo=ring(key,0,.025,0,1.35,0xffc25b);halo.rotation.x=-Math.PI/2;
  walls.push({x:-5,z:.1,w:.5,d:.39});
  // Recessed barred windows, brass room plates and utility conduits.
  for(const s of [-1,1]){
    for(const z of [8,-2]){
      const x=s*3.15;
      box(scene,x,2.55,z+.275,2.45,1.56,.05,0x0d212b);
      box(scene,x,2.53,z+.31,2.2,1.34,.04,0x386477);
      for(let n=-3;n<=3;n++)rail(x+n*.31,2.54,z+.37,.055,1.5,.09,0x172633);
      box(scene,x,1.78,z+.39,2.5,.11,.22,0x243239);
      box(scene,x,3.5,z+.39,2.1,.08,.1,0xaeeafa,true);
    }
    for(let j=0;j<9;j++){
      const z=8.5+j*.84;
      rail(s*3.74,2.8,z,.1,5.6,.084,0x405963);
    }
  }
  sign(scene,-2.62,1.04,8.42,1.55,'17');
  sign(scene,-4.65,2.16,-1.7,2.05,'PASS ↓');
  sign(scene,0,2.22,-13.91,2,'EXIT ↑');
  for(const z of [-1,7]){
    for(let n=0;n<12;n++)box(scene,-1.3+n*.235,.018,z,.12,.018,.28,0xf0a73d).rotation.y=.55;
  }
  const railBatches=[];
  for(const [material,parts] of railsByMaterial){
    const mesh=new T.InstancedMesh(parts[0].geometry,material,parts.length);
    mesh.castShadow=mesh.receiveShadow=true;
    parts.forEach((part,i)=>mesh.setMatrixAt(i,part.matrix));
    mesh.computeBoundingSphere();
    scene.add(mesh);
    railBatches.push({mesh,parts});
  }
  // Cache the static scenery before adding actors and patrol cones.
  // Test only the segment between Leon and the camera at any bearing.
  const scenery=scene.children.filter(m=>m.isMesh&&!m.isInstancedMesh&&m.position.y>.05);
  const bounds=new Map();
  for(const mesh of [...scenery,...railsByMaterial.values()].flat()){
    bounds.set(mesh,new T.Box3().setFromObject(mesh).expandByVector(new V(.29,.82,.29)));
  }
  const sight=new T.Ray(),hit=new V();
  function updateCutaway(p,eye){
    // Keep the pass legible when approaching the desk from the side.
    pass.rotation.y=Math.atan2(eye.x-key.position.x,eye.z-key.position.z);
    sight.origin.set(p.x,p.y+1,p.z);
    sight.lookAt(eye);
    const lengthSq=sight.origin.distanceToSquared(eye);
    function inSight(mesh){
      const box=bounds.get(mesh);
      return !box.containsPoint(sight.origin)&&
        (!sight.intersectBox(box,hit)||sight.origin.distanceToSquared(hit)>lengthSq);
    }
    for(const mesh of scenery)mesh.visible=inSight(mesh);
    for(const {mesh,parts} of railBatches){
      let changed=false;
      for(const part of parts){
        const visible=inSight(part);
        if(part.visible!==visible){part.visible=visible;changed=true;}
      }
      if(!changed)continue;
      let count=0;
      for(const part of parts)if(part.visible)mesh.setMatrixAt(count++,part.matrix);
      mesh.count=count;
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  const exit=new V(0,0,-13.2);
  const guards=[3.6,-7.5].map((z,i)=>{
    const actor=person(scene,true),geo=new T.BufferGeometry();
    const points=new T.BufferAttribute(new Float32Array(3*42),3);
    geo.setAttribute('position',points);
    geo.setIndex(Array.from({length:40},(_,j)=>[0,j+1,j+2]).flat());
    const cone=place(scene,new T.Mesh(geo,new T.MeshBasicMaterial({transparent:true,opacity:.36,depthWrite:false,side:T.DoubleSide})),0,.04,z);
    cone.frustumCulled=false;
    return {actor,z,cone,points};
  });
  const blocked=(x,z,r)=>walls.some(w=>Math.abs(x-w.x)<w.w+r&&Math.abs(z-w.z)<w.d+r);
  function reach(x,z,dx,dz){
    let near=7.6;
    for(const w of walls){
      const ax=(w.x-w.w-x)/(dx||1e-8),bx=(w.x+w.w-x)/(dx||1e-8);
      const az=(w.z-w.d-z)/(dz||1e-8),bz=(w.z+w.d-z)/(dz||1e-8);
      const t=Math.max(Math.min(ax,bx),Math.min(az,bz));
      if(t>=0&&t<near&&t<=Math.min(Math.max(ax,bx),Math.max(az,bz)))near=t;
    }
    return near;
  }
  function step(p,t,dt,motion){
    if(!blocked(p.x+motion.x,p.z,.34))p.x=clamp(p.x+motion.x,-8.6,8.6);
    if(!blocked(p.x,p.z+motion.z,.34))p.z=clamp(p.z+motion.z,-13.55,13.6);

    let seen=false;
    guards.forEach(({actor,z,cone,points},i)=>{
      const cycle=(t*(i?2.65:2.15)+(i?18:3))%30;
      const dir=cycle<15?1:-1,x=7.5-Math.abs(cycle-15);
      actor.root.position.set(x,0,z);actor.root.rotation.y=dir*Math.PI/2;actor.move(2,dt);
      cone.position.x=x;
      for(let j=0;j<=40;j++){
        const angle=(j/40-.5)*1.24,dx=dir*Math.cos(angle),dz=Math.sin(angle);
        const len=reach(x,z,dx,dz);
        points.setXYZ(j+1,dx*len,0,dz*len);
      }
      points.needsUpdate=true;
      const d=dist(p,actor.root.position),dx=(p.x-x)/(d||1),dz=(p.z-z)/(d||1);
      const alert=d<1||(dx*dir>Math.cos(.62)&&d<reach(x,z,dx,dz));
      cone.material.color.set(alert?0xff4b33:0x3dffc4);seen||=alert;
    });
    return seen;
  }
  return {scene,key,pass,passRoute,halo,exit,step,walls,guards,updateCutaway};
}
