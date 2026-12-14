import * as T from 'three';
import {buildShip} from '../solar-system/ship.js';
import {V,orbit,plate,texture} from './hold.js';

const {sin,cos,PI}=Math;
const {lerp,smoothstep,clamp}=T.MathUtils;
const fraction=(t,a,b)=>clamp((t-a)/(b-a),0,1);

// Meridian is aligned along X. The dock mouth is at the origin, facing +Z.
export function approach({carrierOnly=false}={}){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(47,1,.075,23000);
  scene.background=new T.Color(0x020611);scene.add(camera);
  const sky=new T.Group();scene.add(sky);
  const planet=carrierOnly?new T.Group():orbit(sky);
  planet.position.set(-174,20,-74);
  planet.rotation.set(.28,1.17,.32,'YXZ');
  planet.scale.setScalar(1.55);
  sky.scale.setScalar(57);
  const sun=new T.DirectionalLight(0xffdfaf,3.4);
  sun.position.set(-4,3,1);scene.add(sun,new T.HemisphereLight(0xc0dbff,0x607ca2,.74));
  const rim=new T.DirectionalLight(0x85ccff,1.3);
  rim.position.set(1,.3,-1);scene.add(rim);
  const map=plate();
  const metal=color=>new T.MeshStandardMaterial({color,map,metalness:.36,roughness:.59});
  const light=color=>new T.MeshBasicMaterial({color});
  const navy=metal(0x233042),gray=metal(0x607489),white=metal(0xadb9bc),ochre=metal(0xc16a32);
  const blue=light(0x9ceaff),amber=light(0xffb051),red=light(0xff5430);
  const halo=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#fff');g.addColorStop(.16,'#ffffff7a');g.addColorStop(.54,'#ffffff21');g.addColorStop(1,'#ffffff00');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  function flare(parent,x,y,z,size,color){
    const sprite=new T.Sprite(new T.SpriteMaterial({color,map:halo,depthWrite:false,blending:T.AdditiveBlending}));
    sprite.position.set(x,y,z);sprite.scale.setScalar(size);parent.add(sprite);return sprite;
  }
  function part(parent,geo,m,x,y,z){
    const mesh=new T.Mesh(geo,m);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  const cube=new T.BoxGeometry(),batches=new Map();
  function block(x,y,z,w,h,d,m,rx=0,rz=0){
    if(!batches.has(m))batches.set(m,[]);
    const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,0,rz));
    batches.get(m).push(matrix.scale(V(w,h,d)).setPosition(x,y,z));
  }
  function stencil(text,x,y,z,w,h,color='#eff6ff'){
    const map=texture(1024,160,(c,a,b)=>{
      c.font='900 148px Helvetica,Arial';c.textAlign='center';c.textBaseline='middle';
      c.fillStyle=color;c.fillText(text,a/2,b*.54,a*.97);
    });
    return part(scene,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),x,y,z);
  }

  // Pressure spine, rotating accommodation wheels, radial lift shafts and radiator farms.
  block(325,0,-175,1510,105,127,navy);
  for(let i=-10;i<=26;i++){
    const x=i*40;
    const h=64+sin(i*6.1)*12;
    block(x,0,-175,38,h*2,148,gray);
    for(const s of [-1,1]){
      block(x,s*h,-175,34,9,115,i%5?navy:white);
      for(let j=0;j<4;j++)block(x-14+j*9,s*(h+6),-166,3,7,96,gray);
      block(x,s*(h-14),-99,34,3,4,navy);
      block(x,s*(h-14),-96,22,1,2,i%3?blue:amber);
      if(i%4===0)block(x,s*(h+35),-175,4,65,5,white);
    }
    if(i>14)for(const s of [-1,1]){
      block(x,s*138,-175,27,153,5,navy);
      for(let j=0;j<8;j++)block(x,s*(77+j*18),-170,28,1.2,6,gray);
    }
  }
  for(const x of [208,458]){
    const wheel=new T.Group();wheel.position.set(x,0,-175);scene.add(wheel);
    for(const offset of [-20,20]){
      const hoop=part(wheel,new T.TorusGeometry(235,8,8,112),gray,offset,0,0);
      hoop.rotation.y=PI/2;
    }
    for(let i=0;i<84;i++){
      const a=i*PI/42;
      const radial=(r,w,h,d,m)=>block(x,cos(a)*r,-175+sin(a)*r,w,h,d,m,a);
      radial(235,38,31,17,i%7?navy:ochre);
      radial(252,42,4,15,i%4?gray:white);
      radial(255,32,2.2,13,navy);
      radial(257,24,2,10,gray);
      radial(258.1,i%3?8:15,.6,1.4,i%3?blue:amber);
      if(i%7===0)radial(261,5,9,4,ochre);
      if(i%7===0){radial(142,17,176,10,gray);radial(141,22,150,4,navy);}
    }
  }
  // Layered service modules break up the silhouette against the rings.
  for(let i=-6;i<=2;i++){
    if(i===0)continue;
    const x=i*54,d=50+19*cos(i);
    block(x,0,-102,52,140,d*2,navy);
    for(let row=-3;row<=3;row++){
      block(x,row*18,d-99,49,16,10,(row+i)%3?gray:white);
      block(x,row*18,d-93,46,6,4,navy);
      for(let j=0;j<8;j++)block(x-20+j*5.6,row*18,d-90,3.5,1,2,(j+row+i)%7?navy:blue);
    }
  }
  // Paired doors retract behind the jambs. The landing chamber is open all the way to the cradle.
  const doors=[],clamps=[];
  for(const s of [-1,1]){
    block(s*32,0,-49,26,112,96,gray);
    block(0,s*34,-49,38,46,96,navy);
    for(let j=0;j<7;j++){
      block(s*(21+j*3.6),0,0,1.4,102,5,j%2?navy:gray);
      block(0,s*(14+6*j),-.4,40,5,3,gray);
    }
    block(s*19.6,0,2,2,24,6,ochre);
    block(0,s*11.8,2,38,1.7,6,ochre);
    for(let j=0;j<6;j++){
      block(s*19.6,-9.5+j*3.8,5.1,.6,2.5,.4,amber);
      block(-15+j*6,s*11.8,5.1,4,.4,.3,amber);
    }
    for(const y of [-11,11])flare(scene,s*19,y,5.4,8,0xff9b32);
    for(let j=0;j<12;j++){
      const z=-5-j*7;
      block(s*19,0,z,1.6,22,6.9,gray);
      block(0,s*11,z,38,.65,6.9,gray);
      block(s*17.8,0,z,.9,21,.64,navy);
      block(0,s*10.3,z,36,.8,.6,navy);
      for(const y of [-8,8]){
        block(s*17.55,y,z,.85,1.2,.35,amber);
        block(s*16.5,y*1.14,z,1,4.8,1,white,0,-s*Math.sign(y)*.82);
      }
      for(const x of [-7,7])block(x,s*10.27,z,.65,.23,5,blue);
      for(let row=-1;row<=1;row++){
        block(s*18,row*3.6,z,1,3.3,5.6,navy);
        block(s*17.42,row*3.6,z,.24,2.6,4.7,gray);
        block(s*17.23,row*3.6+.88,z,.21,.14,3,ochre);
      }
      block(s*13,-10.21,z,6,.1,5.8,navy);
      for(let k=-3;k<=3;k++)block(s*13,-10.14,z+k*.73,5,.09,.22,gray);
      block(s*3.5,-10.3,z,.18,.12,6.8,ochre);
    }
    const door=new T.Group();scene.add(door);doors.push(door);
    function slab(x,y,w,h,m,z){
      part(door,cube,m,x,y,z).scale.set(w,h,1);
    }
    slab(0,0,19,22,navy,0);
    for(let i=0;i<5;i++)slab(0,i*4.26-8.52,18.5,4,gray,.56);
    slab(-s*8.9,0,1,22,ochre,.9);
    slab(-s*8.9,0,.26,10,red,1.1);
    for(const z of [-54,-62]){
      const arm=new T.Group();scene.add(arm);clamps.push({arm,s});
      arm.position.z=z;
      part(arm,cube,ochre,s*8.3,0,0).scale.set(15,1.05,1.2);
      part(arm,cube,navy,s*1.2,0,0).scale.set(.8,2.4,1.8);
      part(arm,cube,amber,s*1.2,1.24,0).scale.set(.5,.12,1.4);
    }
  }
  block(0,0,-89,42,23,3,navy);
  block(0,22,2,40,11,2,navy);
  stencil('MERIDIAN',0,23,3.1,35,7);
  stencil('DOCK   /   07',0,17,3.2,19,3.1,'#ffbe67');
  stencil('07',0,1,-87,23,6);
  for(const [m,matrices] of batches){
    const inst=new T.InstancedMesh(cube,m,matrices.length);
    matrices.forEach((matrix,i)=>inst.setMatrixAt(i,matrix));scene.add(inst);
  }
  const hangar=new T.PointLight(0xffa246,410,55);hangar.position.set(0,7,-7);scene.add(hangar);
  const dock=new T.PointLight(0x98dfff,470,38);dock.position.set(3,7,-55);scene.add(dock);

  // Let another production fly its own vehicle through Meridian's dock.
  if(carrierOnly)return {scene,camera,doors,clamps,sun,rim,hangar};
  const shuttle=buildShip(),ship=shuttle.group;ship.scale.setScalar(.47);scene.add(ship);
  const exhaust=flare(ship,0,0,18.2,11,0x60cfff);
  const running=flare(ship,0,3.55,-8,2,0xff5939);
  // Pilot's forward blister. Mount the framing in eye space so the central
  // approach lane and the clearance lights stay visible at different aspects.
  const canopy=new T.Group();camera.add(canopy);
  function frame(x,y,z,w,h,d,m,bank=0){
    const panel=part(canopy,cube,m,x,y,z);
    panel.scale.set(w,h,d);panel.rotation.z=bank;
  }
  for(const s of [-1,1]){
    frame(s*.7,.01,-1,.11,1.4,.13,navy,s*.33);
    frame(s*.65,.01,-.98,.035,1.4,.12,gray,s*.33);
    frame(s*.66,.04,-.91,.012,.3,.04,blue,s*.33);
    frame(s*.49,.39,-1,.6,.085,.12,navy,-s*.19);
    frame(s*.54,-.33,-1,.59,.17,.16,navy,s*.19);
    for(let i=0;i<7;i++)frame(s*(.44+i*.036),-.275+i*.007,-.91,.022,.018,.01,i===5?amber:blue,s*.19);
    frame(s*.21,.31,-1,.1,.02,.04,gray);
    frame(s*.21,.301,-.96,.06,.005,.01,amber);
  }
  frame(0,.391,-1,.84,.14,.18,navy);
  frame(0,-.406,-1,.98,.18,.21,navy);
  frame(0,-.312,-.98,.66,.01,.03,blue);
  const display=texture(768,128,(c,w,h)=>{
    c.fillStyle='#021219';c.fillRect(0,0,w,h);
    c.fillStyle='#88e7ff';c.font='bold 46px monospace';
    c.fillText('K-07    FINAL APPROACH',26,54);
    c.fillStyle='#eba64c';
    for(let i=0;i<30;i++)c.fillRect(27+i*24,85,15,i%5?10:20);
  });
  part(canopy,new T.PlaneGeometry(.56,.089),new T.MeshBasicMaterial({map:display}),0,-.356,-.89);
  const path=new T.CatmullRomCurve3([
    V(650,122,1240),V(392,70,790),V(177,34,435),V(50,13,204),
    V(7,3,92),V(0,0,38),V(0,0,-12),V(0,0,-58)
  ]);
  // More time per metre on final approach. The last leg eases to a complete stop.
  const times=[0,7.2,13,18.7,25,30.4,39,46.1];
  function position(t){
    const i=times.findIndex(end=>end>t);
    if(i<0)return path.getPoint(1);
    const u=fraction(t,times[i-1],times[i]);
    return path.getPoint((i-1+(i===7?u+u*u-u*u*u:u))/7);
  }
  function draw(renderer,t,aspect){
    const p=position(t);
    ship.position.copy(p);
    const ahead=position(t+.01).sub(p);
    ship.rotation.set(Math.atan2(ahead.y,Math.hypot(ahead.x,ahead.z)),t<32?Math.atan2(-ahead.x,-ahead.z):0,
      .13*sin(t*.37)*(1-smoothstep(t,13,26)),'YXZ');
    const thrust=(.92+sin(t*19)*.06)*(1-smoothstep(t,12,20));
    shuttle.plume.material.opacity=thrust*.75;shuttle.innerPlume.material.opacity=thrust;
    shuttle.inner.material.emissiveIntensity=.25+thrust*3;
    exhaust.material.opacity=thrust;running.material.opacity=Math.pow(.5+.5*cos(t*5),11);
    for(const jet of shuttle.rcs){
      const active=jet.actions.includes('brake')&&((t>14&&t<16)||(t>23&&t<25)||(t>42&&t<45.7));
      jet.flame.visible=jet.flash.visible=active;
      jet.flame.material.opacity=.65;jet.flash.material.opacity=.9;
    }
    const opening=smoothstep(t,32.2,35.4)-smoothstep(t,42.1,45.3);
    doors[0].position.x=-(9.5+19*opening);doors[1].position.x=-doors[0].position.x;
    for(const {arm,s} of clamps)arm.position.x=s*lerp(10,.27,smoothstep(t,45.8,46.65));
    canopy.visible=t>=25&&t<35.6;
    ship.visible=!canopy.visible;
    let fov=44,bank=0;
    const shot=(eye,target)=>{camera.position.copy(eye);camera.lookAt(target);};
    if(t<7.2){
      const u=t/7.2;
      shot(p.clone().add(V(23-u*6,4+u*2,5+u*9)),p.clone().add(V(0,1,-2)));
      bank=-.075+u*.06;
    }else if(t<13){
      const u=(t-7.2)/5.8;
      shot(p.clone().add(V(20-u*5,4.5,15+u*6)),p.clone().add(V(-2,2,-7)));
      fov=54;bank=.035;
    }else if(t<18.7){
      const u=(t-13)/5.7;
      shot(p.clone().add(V(-16+u*8,5.5,18)),p.clone().add(V(0,2,-9)));
      bank=-.045;
    }else if(t<25){
      const u=(t-18.7)/6.3;
      shot(p.clone().add(V(15-u*4,2.4,12)),p.clone().add(V(-4,2,-6)));
      fov=48;
    }else if(t<35.6){
      const u=(t-25)/10.6;
      shot(p.clone().add(V(0,1,-6.3)),V(0,lerp(7,.5,u),-5));
      fov=54+smoothstep(t,29,35.6)*15;
      canopy.scale.set(aspect/1.78*Math.tan(fov*PI/360)/.51,Math.tan(fov*PI/360)/.51,1);
    }else if(t<41){
      shot(p.clone().add(V(6,2,15)),p.clone().add(V(-1,.5,-7)));
      fov=56;
    }else{
      const u=fraction(t,41,47.8);
      shot(V(12-u*4,3,-73),p.clone().add(V(0,-.3,-3)));
      fov=48;
    }
    camera.rotateZ(bank);camera.aspect=aspect;camera.fov=fov;camera.updateProjectionMatrix();
    sky.position.copy(camera.position);
    renderer.clear();renderer.render(scene,camera);
  }
  function dispose(){
    const resources=new Set();
    scene.traverse(node=>{
      if(node.isInstancedMesh)node.dispose();
      if(node.geometry)resources.add(node.geometry);
      if(node.material){
        resources.add(node.material);
        if(node.material.map)resources.add(node.material.map);
        if(node.material.alphaMap)resources.add(node.material.alphaMap);
      }
    });
    for(const resource of resources)resource.dispose();
  }
  return {draw,dispose,planet};
}
