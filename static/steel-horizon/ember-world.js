import * as T from 'three';
import {V,box,ring,place,sign,shadow} from './art.js';
import {batch,plane,pad,patrols} from './valley.js';
import {forest} from './forest.js';
import {groundCover} from './groundcover.js';
import {terrainMaterial} from './terrain.js';
import {fleet,parkedTruck} from './field.js';
import {buildTank,buildTruck,buildDepot,buildRadar} from '../tankterrain/models.js';
import {buildHelicopter} from './helicopter.js';
import {projectileArt} from './projectiles.js';
import {createFx} from '../tankterrain/fx.js';
import {enginePlume} from './wake.js';

export const yards=[
  {name:'Quarry',letter:'A',p:new V(-155,0,90),color:0xe88034},
  {name:'Foundry',letter:'B',p:new V(155,0,90),color:0x378baf},
  {name:'Ridge',letter:'C',p:new V(0,0,-245),color:0x9b4845}
];
export const rally=new V(0,0,-465),home=new V(0,0,-1620);
export const vehicles={
  tank:fleet.tank,bison:fleet.bison,falcon:fleet.falcon,jet:fleet.jet,
  kite:{name:'Kite',role:'Patrol helicopter'},swift:fleet.swift,guard:fleet.guard,scout:{...fleet.scout,role:'Rapid fire'},
  truck:{name:'Badger',role:'Squad truck',speed:28,delay:.49,armor:.58},
  heli:{name:'Lifter',role:'Fly the squad home'}
};
const {abs,sin,cos,PI}=Math;
function height(x,z){
  const ridge=T.MathUtils.smoothstep(abs(x),280,760);
  const wall=T.MathUtils.smoothstep(abs(z),2050,2600);
  return Math.max(ridge,wall)*(310+75*sin(x*.018+z*.022)+57*cos(x*.029-z*.011)+30*sin(z*.073));
}
function bare(x,z){
  return (abs(x)<20&&abs(z+1620)<20)||(abs(x-9)<6&&abs(z+483)<9)||abs(x)<9||abs(z-123)<9||abs(z+465)<10||
    (z<440&&z>-360&&abs(abs(x)-155)<9)||
    (abs(x-24)<21&&(abs(z-1695)<200||abs(z-580)<200))||
    (abs(x+32)<14&&abs(z-1864)<14)||(abs(x+23)<14&&abs(z-363)<14)||(abs(x+19)<14&&abs(z+483)<14)||
    yards.some(y=>abs(x-y.p.x)<25&&abs(z-y.p.z)<24);
}
function landscape(scene,trees,tiles){
  const geometry=new T.PlaneGeometry(2700,6600,270,660).rotateX(-PI/2);
  const pos=geometry.attributes.position,colors=[],c=new T.Color(),dry=new T.Color(0xd2aa64);
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    pos.setY(i,height(x,z));
    c.set(0x678145).lerp(dry,.48+.22*cos(z*.024+x*.03)+.23*sin(z*.05-x*.019));
    colors.push(c.r,c.g,c.b);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
  const ground=new T.Mesh(geometry,terrainMaterial(tiles,24,rally,true));
  ground.receiveShadow=true;scene.add(ground);
  const grow=forest(scene,ground,height,(x,z)=>{
    if(abs(x)>260)return true;
    // Leave the playable roads and the whole camp basin open to vehicles.
    if(z<490&&z>-570){
      if(abs(x)>229)return true;
      return abs(abs(x)-84)<23&&abs(z+70)<88;
    }
    return abs(x)>92+24*cos(z*.022);
  },trees);
  const cover=groundCover(scene,ground,(x,z)=>bare(x,z)?0:1,tiles);
  return skyAndTrees(scene,grow,cover);
}
export function skyAndTrees(scene,grow,cover){
  const sky=new T.Mesh(new T.SphereGeometry(4450,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v;
    void main(){
      vec3 d=normalize(v);
      float sun=max(0.,dot(d,normalize(vec3(-.42,.21,-1.))));
      vec3 col=mix(vec3(1.,.74,.49),vec3(.145,.345,.51),smoothstep(-.03,.47,d.y));
      col+=vec3(1.,.64,.27)*(.4*pow(sun,18.)+.5*pow(sun,250.)+smoothstep(.9991,.9993,sun));
      gl_FragColor=vec4(col,1.);
    }`
  }));
  scene.add(sky);
  const frustum=new T.Frustum(),clip=new T.Matrix4();
  return camera=>{
    sky.position.copy(camera.position);camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    grow(camera,frustum);cover(camera,frustum);
  };
}
function runway(g,z){
  box(g,24,.04,z,38,.14,380,0x454849);
  for(let d=-176;d<180;d+=16){
    box(g,24,.12,z+d,.48,.015,7,0xebe5ca);
    for(const side of [-1,1])box(g,24+18*side,.27,z+d,.7,.45,.7,0x69e6ff,true);
  }
  for(const side of [-1,1]){
    box(g,24+16*side,.12,z,.36,.025,379,0xf6e6be);
    for(let i=1;i<=4;i++)box(g,24+i*side*3,.13,z+165,1.7,.03,17,0xfff6dc);
  }
}
export function tower(g,x,z,color){
  g.userData.blocks.push([x,z,2.6,2.6]);
  for(const a of [-1,1])for(const b of [-1,1]){
    box(g,x+a*2.2,6,z+b*2.2,.38,12,.38,0x56493b);
    box(g,x+a*2.2,6,z,.21,12.4,.2,0x70573f).rotation.x=b*.35;
    box(g,x,6,z+a*2.2,.21,12.4,.2,0x70573f).rotation.z=b*.35;
  }
  box(g,x,12,z,6.6,.65,6.6,0x283338);
  box(g,x,13,z,5,1.6,5,color);
  box(g,x,14.6,z,4.6,1.65,4.6,0x26363a);
  box(g,x,15.6,z,6.6,.4,6.6,0x343b40);
  box(g,x,17.1,z,.18,3,.18,0x333838);
  box(g,x,18.8,z,.5,.6,.5,0xff4925,true);
  for(const side of [-1,1])box(g,x+side*2,12.8,z+2.8,.65,.42,.36,0xffdd99,true);
}
export function shed(g,x,z,color){
  g.userData.blocks.push([x,z,6.6,9]);
  box(g,x,2.4,z,13,4.8,18,color);
  for(const side of [-1,1]){
    box(g,x+side*3.45,5.65,z,7.35,.35,19,0x364143).rotation.z=-side*.27;
    box(g,x+side*4,2.65,z+9,3.3,1.42,.13,0x263539);
    for(let i=-6;i<9;i+=4)box(g,x+side*6.52,2.8,z+i,.16,1.3,2.3,0x253744);
  }
  box(g,x,1.8,z+9,2.9,3.6,.14,0x30373c);
  box(g,x,4,z+9,1.6,.16,.24,0xffcf87,true);
}
function landmarks(g,x,z,letter){
  if(letter==='A'){
    // Stone terraces and a gantry crane over the quarry.
    const stone=new T.DodecahedronGeometry(1,0);
    const rock=new T.MeshStandardMaterial({color:0x83786d,flatShading:true});
    const rubble=new T.InstancedMesh(stone,rock,65),matrix=new T.Object3D();
    for(let i=0;i<65;i++){
      const size=2+3*(1+sin(i*1.43));
      matrix.position.set(x-66+cos(i*3.17)*16,size*.36,z-30+sin(i*.54)*52);
      matrix.rotation.set(i,i*1.6,0);matrix.scale.set(size*1.35,size*.8,size);matrix.updateMatrix();
      rubble.setMatrixAt(i,matrix.matrix);
    }
    g.add(rubble);
    g.userData.blocks.push([x-66,z-30,18,52],[x-47,z-30,2.5,1]);
    for(const a of [-1,1]){
      box(g,x-47+a*2,15,z-30,.65,30,.65,0xc1842d);
      box(g,x-41,26+a*1.4,z-30,46,.44,.6,0xf4a930);
    }
    for(let i=0;i<12;i++){
      box(g,x-47,1.25+2.5*i,z-30,.23,4.7,.3,0xe8a23c).rotation.z=i%2?1:-1;
      box(g,x-62+3.8*i,26,z-30,.31,4.8,.38,0xf6b752).rotation.z=i%2?.94:-.94;
    }
    box(g,x-58,23,z-30,8,3,3,0x4b504e);
    box(g,x-44,23,z-30,5,3.4,4,0x344041);
    box(g,x-22,19,z-30,.16,12,.16,0x272824);
    box(g,x-22,13,z-30,1.5,1.55,1.5,0xf5b635);
  }else if(letter==='B'){
    for(let i=0;i<3;i++){
      const cx=x+33+i*11,cz=z-48-i*4;
      g.userData.blocks.push([cx,cz,5.5,7]);
      for(let k=0;k<6;k++){
        const stack=new T.CylinderGeometry(2.8-k*.19,3-k*.19,7,20);
        const paint=new T.MeshStandardMaterial({color:k%2?0xb84d35:0xe2cfab});
        place(g,new T.Mesh(stack,paint),cx,3.5+k*7,cz);
      }
      box(g,cx,5,cz,11,10,14,0x374550);
      box(g,cx,7,cz+7,9,1,.18,0xff9f48,true);
      box(g,cx,42.3,cz,.52,.65,.52,0xff4622,true);
    }
  }else{
    for(const a of [-1,1]){
      const cx=x+a*43;
      g.userData.blocks.push([cx,z-36,4,4]);
      box(g,cx,8,z-36,8,16,8,0x626c67);
      for(let i=0;i<5;i++)box(g,cx,2+3*i,z-36,8.5,.47,8.5,0x273c47);
      place(g,buildRadar().root,cx,16,z-36).scale.setScalar(2.3);
    }
  }
}
function hangar(g){
  // Arch ribs, a recessed door and a row of warm work lights.
  const x=46,z=-480;
  g.userData.blocks.push([x,z,15.5,17]);
  box(g,x,7,z,31,14,34,0x606d6c);
  for(const side of [-1,1]){
    box(g,x+side*8,16,z,17,.8,36,0x314651).rotation.z=-side*.27;
    for(let i=0;i<6;i++)box(g,x+side*15.6,7,z-15+6*i,.34,14,.48,0x2e3e46);
  }
  box(g,x,5.9,z+17,25,11.8,.35,0x26353b);
  for(let i=0;i<10;i++)box(g,x,.75+i*1.1,z+17.25,24.7,.14,.12,0x384c54);
  box(g,x,12,z+17.22,25,.27,.3,0xffdf94,true);
  sign(g,x,13.9,z+17.6,12,'NORTH HANGAR');
}
// Shadowed doorways and lit steps are visible while the squad is crossing.
function boardingDoors(models){
  const rear=new T.Group(),cabin=new T.Group();
  models.truck.root.add(rear);models.truck.hatch=rear;
  models.heli.root.add(cabin);models.heli.hatch=cabin;
  box(rear,0,1.94,-3.12,1.45,1.58,.08,0x101919,true);
  box(rear,0,2.76,-3.17,1.54,.07,.12,0xffcf71,true);
  box(rear,0,1.16,-3.22,1.44,.08,.34,0x82928a);
  for(const side of [-1,1]){
    box(cabin,side*1.29,0,-.8,.06,1.7,1.4,0x101919,true);
    box(cabin,side*1.31,.86,-.8,.08,.055,1.45,0xffcf71,true);
    box(cabin,side*1.37,-.85,-.8,.44,.09,1.52,0x82928a);
  }
  batch(cabin);
}
function dressTruck(root){
  for(const z of [-2.83,-1.7,-.56,.55])box(root,0,2.18,z,2.35,1.53,.095,0x34443c);
  for(const side of [-1,1]){
    box(root,side*1.08,1.48,-1.1,.22,.46,4,0x39514a);
    box(root,side*.92,1.15,-3.09,.42,.21,.14,0xf63218,true);
    box(root,side*1.32,2.48,2.66,.22,.44,.16,0x212d32);
  }
  box(root,0,1,-3.16,2.5,.2,.28,0x242f33);
  // Rear step and high-contrast grab rails at the boarding point.
  box(root,0,.69,-3.28,1.48,.13,.52,0x242f33);
  for(const side of [-1,1])box(root,side*.78,1.48,-3.19,.09,1.18,.09,0xffbf52);
  // Put the entire painted plaque on the closing panel.
  const plaque=new T.Group();
  root.add(plaque);
  box(plaque,0,2.27,-2.994,1.86,.83,.08,0x254739);
  sign(plaque,0,2.27,-3.04,1.8,'RESCUE  06','#19483d','#fff3cb').rotation.y=PI;
  batch(root);
  return plaque;
}
// All detail shares the yard's existing paint batches. The entrance stays clear.
function lockup(g,x,z,letter,color,arrows){
  const steel=0x38423e,iron=0x263035,cement=0x797669;
  box(g,x,.055,z-5.4,12.6,.19,7.9,cement);
  box(g,x,4.16,z-5.45,12.8,.36,8.1,steel);
  box(g,x,3.36,z-1.85,12,.13,.18,iron);
  for(const side of [-1,1]){
    const post=x+side*5.86;
    box(g,post,2,z-1.9,.46,4,.55,steel);
    box(g,post,.41,z-1.9,.64,.82,.74,cement);
    box(g,x+side*3.9,.46,z-2,4,.92,.35,cement);
    box(g,x+side*3.9,.96,z-2,4,.12,.46,steel);
    box(g,x+side*1.8,1.9,z-1.94,.21,3.8,.28,iron);
    box(g,x+side*5,3.87,z-1.63,1.48,.3,.37,steel);
    box(g,x+side*5,3.8,z-1.43,1.15,.13,.08,0xffdf94,true);
    for(let n=0;n<5;n++)box(g,post,1.14+n*.47,z-1.61,.48,.14,.06,color);
  }
  // Three rooflines make the lockups identifiable on approach.
  for(let n=-6;n<=6;n++)box(g,x+n,4.36,z-5.45,.08,.095,8,iron);
  if(letter==='A'){
    for(const side of [-1,1]){
      box(g,x+side*4,5.2,z-7,.22,2,.22,0xc1842d);
      box(g,x+side*4,5.28,z-5.45,.16,3.4,.16,0xc1842d).rotation.x=-1;
    }
    box(g,x,6.2,z-7,9,.26,.28,0xc1842d);
    for(let n=-4;n<=4;n++)box(g,x+n,6.48,z-7,.5,.3,.3,iron);
  }else if(letter==='B'){
    for(const side of [-1,1]){
      box(g,x+side*4,5.33,z-6,2.2,1.9,3,steel);
      for(let n=0;n<5;n++)box(g,x+side*4,4.74+n*.29,z-4.48,1.85,.1,.12,0xff9f48,true);
      box(g,x+side*4,6.35,z-6,2.5,.18,3.3,iron);
    }
  }else{
    for(const side of [-1,1]){
      const mast=x-4+side*1.35;
      box(g,mast,6.3,z-6,.17,4,.17,steel);
      for(let j=0;j<4;j++)box(g,mast,6+j*.45,z-6,2.65-j*.44,.1,.14,iron);
      box(g,mast,8.4,z-6,.23,.24,.23,0xff4622,true);
    }
  }
  // Recessed tunnel with repeated hoops, a dark back wall and a painted path.
  const mouth=x+13;
  box(g,mouth,1.83,z-9.88,8,3.66,.27,0x161e1d);
  box(g,mouth,3.51,z-7,8,.58,6.4,steel);
  box(g,mouth,.05,z-7,5,.16,6.4,steel);
  for(const side of [-1,1]){
    box(g,mouth+side*3,1.64,z-7,2,3.28,6,0x626558);
    for(let n=0;n<4;n++){
      const depth=z-4.15-1.55*n;
      box(g,mouth+side*1.92,1.64,depth,.18,3.3,.18,iron);
      box(g,mouth+side*1.81,1.2,depth,.08,.34,.12,0xfcd678,true);
      if(side===1)box(g,mouth,3.14,depth,3.96,.18,.18,iron);
    }
    box(g,mouth+side*3,1.6,z-3.96,1.7,.42,.15,color);
    for(let n=0;n<5;n++){
      box(arrows,x+5.8+n*1.55,.06,z+.3+side*.37,.24,.07,1.05,0xffdf94,true).rotation.y=-side*.8;
    }
  }
}
// Use the existing building footprints and material batches. Keep the
// street clear for vehicles and the sightline to the gate open on foot.
function yardFront(g,x,z,letter,side){
  const steel=0x38423e,iron=0x263035;
  const shedX=x+side*40,gateX=x+side*20;
  if(letter==='A'){
    // Open lattice truss and conveyor on top of the quarry sheds.
    for(const dx of [-5,5]){
      box(g,shedX+dx,6.1,z-6,.42,12.2,.45,0xc1842d);
      box(g,shedX+dx,10.9,z-6,.34,3.6,.34,0xc1842d).rotation.z=side*.78;
    }
    for(const y of [10,12])box(g,shedX,y,z-6,17,.27,1.6,0xc1842d);
    for(let i=0;i<8;i++)box(g,shedX-7+i*2,11,z-5.36,.28,2.9,.27,0xe8a23c).rotation.z=i%2?.78:-.78;
    box(g,shedX,12.28,z-6,16.5,.36,1.36,iron);
    for(let j=0;j<4;j++){
      const px=gateX-7.2+j*4.8;
      box(g,px,1.23,z+22.49,4.35,1.95,.18,0xc1842d);
      for(let k=-1;k<=1;k++)box(g,px+k*1.32,1.23,z+22.6,.56,2.05,.1,iron).rotation.z=-side*.48;
    }
  }else if(letter==='B'){
    // A sawtooth roofline with hot louvers above the foundry floor.
    for(let j=0;j<3;j++){
      const cx=shedX-4.5+j*4.5;
      box(g,cx,6.1,z-6,4.4,3.15,17,steel);
      box(g,cx,8.42,z-6,4.8,.28,17.4,iron).rotation.z=.36;
      for(let k=0;k<4;k++)box(g,cx,5.5+k*.53,z+2.57,3.5,.22,.14,0xff9f48,true);
      box(g,cx,1.22,z+2.65,1.4,.26,.12,iron);
    }
    for(let k=0;k<7;k++)box(g,gateX-7.5+2.5*k,1.3,z+22.46,.38,2.6,.28,steel);
    for(const y of [.7,1.8])box(g,gateX,y,z+22.57,17.6,.2,.22,0xb84d35);
  }else{
    // The ridge station has paired aerials and a bank of solar panels.
    const mast=shedX+side*3;
    for(const a of [-1,1])box(g,mast+a,11,z-10,.24,14,.28,0x626c67);
    for(let i=0;i<6;i++){
      box(g,mast,7+i*2,z-10,.16,2.85,.18,0x626c67).rotation.z=i%2?.78:-.78;
      box(g,mast,13+i*.9,z-10,7-i*.72,.15,.22,steel);
    }
    box(g,mast,18.2,z-10,.6,.62,.6,0xff4622,true);
    for(let i=-2;i<=2;i++){
      const px=shedX+i*2.45;
      box(g,px,6.45,z,.24,3,.24,steel);
      box(g,px,8,z,2.34,.16,5.2,0x253744).rotation.x=.54;
      for(let j=-2;j<=2;j++)box(g,px,8.11-j*.52,z+j*.86,2.28,.06,.085,0x626c67);
    }
    for(let i=-2;i<=2;i++)box(g,gateX+i*3.35,1.23,z+22.45,3.08,2.25,.18,0x9b4845);
    box(g,gateX,1.36,z+22.57,17.5,.33,.13,0xe1daca);
  }
}

function buildYard(scene,g,yard){
  const {p:{x,z},letter,color}=yard;
  landmarks(g,x,z,letter);
  const halo=ring(scene,x,.19,z+1.6,2.94,0xffc557,.3);
  halo.rotation.x=-PI/2;
  g.userData.blocks.push([x,z-5.5,6,3.5],[x+13,z-7,4,3]);
  for(const side of [-1,1]){
    g.userData.blocks.push([x+side*20,z+22,9,.6],[x+side*20,z-19,9,.5]);
    tower(g,x+side*29,z-23,color);
    shed(g,x+side*40,z-6,letter==='A'?0x736a50:letter==='B'?0x374550:0x626c67);
    yardFront(g,x,z,letter,side);
    for(let i=0;i<5;i++){
      box(g,x+side*(13+3.6*i),1.1,z-19,3.55,2.2,.65,0x797669);
      box(g,x+side*(13+3.6*i),2.35,z-19,.17,2.2,.17,0x373b3b);
    }
    box(g,x+side*19.5,3.4,z-19,17,.1,.12,0x30373c);
    // Separate drive-through entrances on the south face.
    box(g,x+side*20,1.25,z+22,18,2.5,.9,0x73766a);
    box(g,x+side*11,2.1,z+22,.8,4.2,1,color);
    // The entrance lamps and gate circle share a material and status.
    box(g,x+side*11,4.25,z+22,1,.48,1,0xffb247,true).material=halo.material;
  }
  for(const side of [-1,1]){
    for(let i=0;i<=6;i++){
      box(g,x+side*(11+3*i),2.9,z+22,.14,1.1,.15,0x454941);
      box(g,x+side*(11+3*i),1.45,z+22.48,.18,.23,.12,0xffc36a);
    }
    box(g,x+side*20,3.35,z+22,18,.085,.085,0x373a36);
    box(g,x+side*20,2.6,z+22,19,.16,1.1,color);
  }
  // Open-front lockup with a sliding barred door and a side passage.
  box(g,x,1.9,z-9,12,3.8,.44,0x696b60);
  for(const side of [-1,1]){
    box(g,x+side*5.8,1.95,z-5.5,.4,3.9,7,0x515f5c);
    for(let i=0;i<9;i++)box(g,x+side*(1.8+i*.47),1.85,z-2,.09,3.7,.09,0x263035);
  }
  box(g,x,3.94,z-2,12.4,.75,.58,color);
  const arrows=new T.Group();
  scene.add(arrows);
  lockup(g,x,z,letter,color,arrows);
  batch(arrows);
  sign(g,x,5.51,z-1.28,9,letter+'   /   '+yard.name.toUpperCase(),'#1e302f','#ffedbd');
  const door=place(scene,new T.Group(),x,0,z-2);
  for(let i=-3;i<=3;i++)box(door,i*.48,1.84,0,.1,3.7,.14,0x373b38);
  for(const y of [.3,1.7,3.52])box(door,0,y,0,3.46,.13,.18,0x373b38);
  box(door,0,1.58,.12,.64,.5,.14,0xffa43d,true);
  box(door,0,1.58,.2,.12,.23,.05,0x263035);
  batch(door);

  for(const a of [-1,1]){
    box(g,x+13+a*2.1,1.72,z-3.77,.36,3.5,.56,0x374344);
    box(g,x+13+a*2.8,2.66,z-3.67,.45,.38,.44,0xfcd678,true);
  }

  sign(g,x+13,3.8,z-3.6,5,'TUNNEL','#0a463d','#b5ffdc');
  const mast=box(scene,x,36,z-7,.38,62,.38,color,true);
  return {...yard,door,halo,mast,arrows};
}

export function emberWorld(trees,tiles,person){
  const scene=new T.Scene(),base=new T.Group();
  const blocks=base.userData.blocks=[]; // Ground footprints, independent of render batching.
  scene.add(base);scene.fog=new T.FogExp2(0xf3c5a2,.00094);
  const updateVegetation=landscape(scene,trees,tiles);
  const sun=place(scene,new T.DirectionalLight(0xffdda2,2.35),-72,65,-45);
  scene.add(new T.HemisphereLight(0xd7e7fa,0xa88e72,1.68),sun.target);
  sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera,{left:-53,right:53,bottom:-53,top:53,near:1,far:240});
  sun.shadow.normalBias=.055;
  const rounds=projectileArt(scene),fx=createFx(scene);fx.setGround(height);
  runway(base,1695);runway(base,580);pad(base,-32,1864);pad(base,-23,363);pad(base,-19,-483);
  const cells=yards.map(y=>buildYard(scene,base,y));
  for(const z of [1780,1610,1290,850,600,355,-670,-1060,-1420]){
    const side=z%3?-1:1;
    blocks.push([-side*76,z,5,5],[side*49,z-8,2.14,5.6]);
    tower(base,side*80,z,0xa14829);
    shed(base,side*63,z-17,0x746955);
    place(base,buildDepot().root,-side*76,0,z);
    place(base,parkedTruck(),side*49,0,z-8).rotation.y=PI;
  }
  for(let z=1840;z>-1630;z-=35)for(const x of [-8,8]){
    if(abs(z+245)<40||abs(z+465)<45||abs(z-90)<45||abs(z-123)<15||abs(z+1620)<24)continue;
    box(base,x,.6,z,.23,1.2,.23,0xe1daca);
    box(base,x,1.1,z,.24,.3,.24,0xe25c28);
  }
  for(const side of [-1,1]){
    if(side<0)shed(base,side*45,-465,0x456564);
    tower(base,side*36,-507,0x328778);
    shed(base,side*41,-1640,0x456564);tower(base,side*28,-1648,0x328778);
    for(const z of [220,-88,-386])shed(base,side*206,z,0x71634a);
  }
  hangar(base);
  place(base,buildRadar().root,-54,0,-1626).scale.setScalar(2.4);
  const finishRing=ring(scene,home.x,.14,home.z,17,0x73ffbc,.85);
  finishRing.rotation.x=-PI/2;
  for(let i=0;i<20;i++){
    const angle=i*PI/10;
    box(base,home.x+17*sin(angle),.43,home.z+17*cos(angle),.66,.86,.66,0x4bffb7,true);
  }
  sign(base,0,6.2,-1643,19,'HOME   /   07','#12514c','#aeffdf');
  for(const x of [-8,8])box(base,x,3,-1643,.6,6,.6,0x394a4a);

  const models={};
  function park(id,model,x,z,y=.12){
    models[id]=model;place(scene,model.root,x,y,z).rotation.y=PI;
  }
  park('tank',buildTank(),0,1865);
  park('bison',buildTank('heavy',{color:0x40677d}),-12,1864);
  park('falcon',buildHelicopter({paintwork:'#556539',number:'06',code:'F A L C O N'}),-32,1864,1.53);
  park('kite',buildHelicopter({paintwork:'#32679a',number:'21',code:'K I T E'}),-23,363,1.53);
  park('swift',buildTank('scout',{color:0x508a78}),12,363);
  park('guard',buildTank('heavy',{color:0x446583}),-133,143);
  park('scout',buildTank('scout',{color:0x6d9373}),133,143);
  park('truck',buildTruck(0x23796d,0x466155),9,-483,.05);
  models.truck.plaque=dressTruck(models.truck.root);
  models.truck.root.scale.setScalar(1.32);
  park('heli',buildHelicopter({transport:true}),-19,-483,1.53);
  boardingDoors(models);
  const jet=models.jet=plane(scene,24,2.7,1865);
  rounds.mount(jet.parts,false);enginePlume(jet);
  const gear=place(jet.root,new T.Group(),0,0,0);
  for(const [x,z] of [[0,-4],[-1.45,2],[1.45,2]]){
    box(gear,x,-1.6,z,.15,1.8,.15,0x707377);
    place(gear,new T.Mesh(new T.CylinderGeometry(.43,.43,.32,14),new T.MeshStandardMaterial({color:0x191d23})),x,-2.15,z).rotation.z=PI/2;
  }
  const team=Array.from({length:6},(_,i)=>{
    const member=person(scene,false,i);
    member.move(0,0);
    return member;
  });
  const {enemies,enemy}=patrols(scene,rounds,person,height);
  function add(kind,x,z,hp,area,group){
    enemy(kind,x,z,hp,area);enemies.at(-1).group=group;
  }
  for(const [x,z] of [[-18,1640],[32,1510],[-28,1300],[30,1190]]){
    add('jet',x,z,3,'sky','air');enemies.at(-1).orbit=.44;
  }
  for(const z of [1490,1090,715]){
    add('scout',-10,z,2,'basin','road');add('player',10,z-60,3,'basin','road');
    add('gunship',0,z-125,3,'basin','road');
  }
  for(const {letter,p:{x,z}} of cells){
    add('scout',x-19,z+104,2,'basin',letter);
    add('player',x+22,z+78,3,'basin',letter);
    add('gunship',x,z+45,4,'basin',letter);
    add(letter==='C'?'heavy':'player',x-34,z-54,letter==='C'?5:3,'basin',letter);
    for(const [a,b] of [[-6,15],[7,13],[-8,1],[12,4]])add('soldier',x+a,z+b,2,letter,letter);
  }
  for(const z of [-725,-1080,-1380]){
    add('gunship',6,z,4,'escape','north');
    add('scout',-12,z-65,2,'escape','north');
    add('player',15,z-98,3,'escape','north');
  }
  const unused=[];
  for(const root of [base,...Object.values(models).filter(m=>m!==jet).map(m=>m.root),...enemies.map(e=>e.obj.root)]){
    root.traverse(o=>{if(o.isPointLight&&o.intensity===0)unused.push(o);});
  }
  for(const light of unused)light.removeFromParent();
  batch(base);
  return {scene,sun,fx,rounds,blocks,groundHeight:height,updateVegetation,team,cells,vehicles,enemies,models,...models,gear,
    shade:shadow(scene,13,15),finishRing};
}
