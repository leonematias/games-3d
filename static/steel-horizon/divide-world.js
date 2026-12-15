import * as T from 'three';
import {V,box,place,sign,ring,shadow,texture,clamp} from './art.js';
import {forest,groundHeight} from './forest.js';
import {groundCover} from './groundcover.js';
import {terrainMaterial} from './terrain.js';
import {batch,pad,patrols} from './valley.js';
import {skyAndTrees,shed,tower} from './ember-world.js';
import {buildTank,buildTruck,buildRadar} from '../tankterrain/models.js';
import {buildHelicopter} from './helicopter.js';
import {airRoute,airWing,airfield} from './skybreak.js';
import {projectileArt} from './projectiles.js';
import {createFx} from '../tankterrain/fx.js';

const {PI,sin,cos,abs,hypot}=Math;
const smooth=T.MathUtils.smoothstep;
export const bounds={width:1650,north:-2800,south:2800,response:4.7};
export const start=new V(0,0,2670),safe=new V(0,0,-2650);
const posts=[
  ['Ash Mill',-660,2070],['Switchback',720,1960],
  ['West Quarry',-1270,1120],['Cinder',0,1160],['Long Pine',1220,900],
  ['Coppercut',-880,90],['High Mast',570,-30],
  ['Wolf Ridge',-1270,-1040],['Furnace',-100,-910],['East Watch',1270,-1120],
  ['Granite',-640,-1900],['North Lock',510,-2010]
];
export const points=[start,...posts.map(([,x,z])=>new V(x,0,z)),safe];
export const roads=[[0,1],[0,2],[1,2],[1,3],[1,4],[2,4],[2,5],[3,4],[4,5],[3,6],[4,6],[4,7],
  [5,7],[6,7],[6,8],[6,9],[7,9],[7,10],[8,9],[9,10],[8,11],[9,11],[9,12],[10,12],[11,12],[11,13],[12,13]];
function landscape(scene,trees,tiles,{points,roads,posts},skybreak){
  const segments=roads.map(([a,b])=>{
    const {x,z}=points[a],dx=points[b].x-x,dz=points[b].z-z;
    return {x,z,dx,dz,len:dx*dx+dz*dz};
  });
  function roadDistance(x,z){
    let best=Infinity;
    for(const r of segments){
      const a=x-r.x,b=z-r.z,t=clamp((a*r.dx+b*r.dz)/r.len,0,1);
      best=Math.min(best,(a-t*r.dx)**2+(b-t*r.dz)**2);
    }
    return Math.sqrt(best);
  }
  function nearest(x,z){
    let best=Infinity;
    for(const p of points)best=Math.min(best,(p.x-x)**2+(p.z-z)**2);
    return Math.sqrt(best);
  }
  const grid=new T.PlaneGeometry(4600,6600,460,660).rotateX(-PI/2);
  const pos=grid.attributes.position,colors=[],c=new T.Color(),dry=new T.Color(skybreak?0xc78c54:0xcba96a);
  for(let i=0;i<pos.count;i++){
    const x=Math.round(pos.getX(i)),z=Math.round(pos.getZ(i)),d=roadDistance(x,z);
    const mountain=smooth(d,55,460)*(132+52*sin(x*.009-z*.013)+25*cos(z*.023)+12*sin(x*.043));
    const rolling=8+5*sin(z*.018)+3*cos(x*.029);
    const rim=Math.max(smooth(abs(x),1600,2200),smooth(abs(z),2800,3260));
    const y=smooth(nearest(x,z),188,370)*(mountain+rolling)+rim*(325+81*sin(z*.032+x*.016));
    pos.setY(i,y);
    c.set(skybreak?0x546b61:0x547744).lerp(dry,.47+.26*cos(z*.018+x*.032)+.24*sin(z*.035-x*.019));
    colors.push(c.r,c.g,c.b);
  }
  const sample=(x,z)=>pos.getY((z/10+330)*461+x/10+230);
  const land=(x,z)=>groundHeight(sample,x,z);
  grid.setAttribute('color',new T.Float32BufferAttribute(colors,3));grid.computeVertexNormals();
  const mask=texture(2048,3072,(g,w,h)=>{
    g.fillStyle='black';g.fillRect(0,0,w,h);g.translate(w/2,h/2);g.scale(w/4600,h/6600);
    g.lineCap='round';g.strokeStyle='white';g.lineWidth=19;g.beginPath();
    for(const [a,b] of roads){g.moveTo(points[a].x,points[a].z);g.lineTo(points[b].x,points[b].z);}
    g.stroke();
    g.fillStyle='#c9c9c9';
    for(const p of points)g.fillRect(p.x-43,p.z-46,86,86);
  });
  mask.colorSpace=T.NoColorSpace;
  const floor=new T.Mesh(grid,terrainMaterial(tiles,0,safe,false,mask));
  floor.receiveShadow=true;scene.add(floor);
  const grow=forest(scene,floor,sample,(x,z)=>nearest(x,z)>196&&roadDistance(x,z)>52,trees,3900);
  const strips=skybreak?points.slice(1,1+posts.length):[];
  const cover=groundCover(scene,floor,(x,z)=>{
    if(nearest(x,z)<55||roadDistance(x,z)<11)return 0;
    if(strips.some(p=>abs(x-p.x-68)<14&&abs(z-p.z+40)<96))return 0;
    return 1;
  },tiles);
  return {land,updateVegetation:skyAndTrees(scene,grow,cover)};
}

const types={
  tank:{name:'Bison',pace:29,delay:.42,armor:.65},
  truck:{name:'Badger',pace:48,delay:.31,armor:1.12},
  heli:{name:'Falcon',pace:72,delay:.37,armor:1}
};
function garage(scene){
  const rides=[];
  function park(kind,x,z){
    let model;
    if(kind==='heli')model=buildHelicopter({paintwork:'#526241',code:'F A L C O N'});
    else if(kind==='truck'){
      model=buildTruck(0x296359,0x707b58);
      model.root.scale.setScalar(1.49);
      for(const side of [-1,1]){
        box(model.root,side*.9,1.2,-3.12,.4,.2,.12,0xff5839,true);
        box(model.root,side*1.27,2.45,2.42,.3,.44,.17,0x1c3035);
      }
      for(const a of [-2.8,-1.7,-.5,.6])box(model.root,0,2.15,a,2.37,1.51,.12,0x36453a);
      sign(model.root,0,2.15,-3.06,1.94,'B D G   /   03').rotation.y=PI;
    }else model=buildTank('heavy',{color:0x3e7566});
    const lift=kind==='heli'?1.53:.13;
    place(scene,model.root,x,lift,z).rotation.y=PI;
    const ride={id:rides.length,kind,...types[kind],model,p:model.root.position,lift,hp:100,yaw:0};
    rides.push(ride);
    return ride;
  }
  return {rides,park};
}

// Preserve an open lane through each site. Distinct skylines and paint
// identify the approaches even when the objective is off screen.
function landmark(g,i){
  const color=[0xb05e36,0x487a80,0xa8874d,0x823b34][i%4],iron=0x334249;
  const x=i%2?36:-36,z=-30;
  tower(g,-x,z,color);
  shed(g,x,z,color);
  for(const side of [-1,1]){
    box(g,x+side*5.7,5.14,z+9,.44,.4,.51,0xffce77,true);
    for(let j=0;j<4;j++)box(g,x+side*6.6,2.65,z-6+j*4,.25,2.8,.16,iron);
  }
  function drum(x,y,z,r,h,c,top=r){
    const m=new T.Mesh(new T.CylinderGeometry(top,r,h,16),new T.MeshStandardMaterial({color:c}));
    m.castShadow=m.receiveShadow=true;place(g,m,x,y,z);
  }
  if(i===0||i===7){
    for(const a of [-4,4]){
      drum(x+a,11,z,3.35,12,0xaaa694);
      drum(x+a,15,z,3.39,1.5,color);
      drum(x+a,18,z,3.35,2,iron,.28);
    }
    box(g,x,19.5,z,14,.61,1,iron);
  }else if(i===1||i===6||i===9){
    const dish=place(g,buildRadar().root,-x,16,z);
    dish.scale.setScalar(i===6?2.9:1.6);dish.rotation.y=PI*.76;
    for(const dx of [-4,4]){
      box(g,x+dx,14,z,.43,23,.43,iron);
      for(let j=0;j<5;j++)box(g,x+dx,14+j*2.5,z,3,.19,.19,0xd0cbc1);
      box(g,x+dx,25.6,z,.6,.5,.6,0xff4935,true);
    }
  }else if(i===2||i===5||i===10){
    for(const a of [-4,4]){
      box(g,x+a,16,z,1.2,32,1.2,0xc68b37);
      box(g,x+a,30,z+7,1,1,25,0xe9a43b);
      box(g,x+a,24,z+17,.16,12,.16,iron);
      box(g,x+a,17.9,z+17,1.5,.7,1.5,iron);
      box(g,x+a,28,z-4,2.4,3,2.8,color);
    }
    for(let j=0;j<6;j++){
      box(g,x,8+j*4,z,.5,9,.5,0xd9983d).rotation.z=j%2?1.1:-1.1;
    }
  }else if(i===11){
    tower(g,x,-55,color);
    tower(g,-x,-55,color);
    for(const a of [-1,1]){
      box(g,30*a,7,-53,29,14,4,0x7b776a);
      box(g,30*a,14,-53,30,.6,5,iron);
      g.userData.blocks.push([30*a,-53,15,2.5]);
    }
    box(g,0,13,-53,35,3,3,color);
    sign(g,0,13,-51.45,14,'L   /   NORTH LOCK');
    for(const side of [-1,1]){
      for(let n=0;n<6;n++){
        const xx=side*(16+n*5.5);
        box(g,xx,6.8,-51.6,.65,13.6,1.1,0x5c5e56);
        if(n<5)box(g,xx+side*2.75,10.7,-51.5,4.5,.85,.45,iron);
      }
      box(g,side*30,4,-51.55,29,.5,.7,0xbb6138);
    }
  }else{
    for(const a of [-4,4])for(let j=0;j<(i===8?8:6);j++)
      drum(x+a,8+j*5,z,1.82,5,j%2?0xbd4c35:0xede0bc,1.7);
  }
}

export function divideWorld(trees,tiles,person,skybreak=false){
  const route=skybreak?airRoute(start,safe):{points,roads,posts};
  const scene=new T.Scene(),{land,updateVegetation}=landscape(scene,trees,tiles,route,skybreak);
  scene.fog=new T.FogExp2(skybreak?0xffdbad:0xe6ceb2,skybreak?.00069:.00094);
  const sun=place(scene,new T.DirectionalLight(0xffdfac,2.35),-67,75,-36);
  scene.add(new T.HemisphereLight(0xe3f1ff,0x9b8160,1.64),sun.target);
  sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera,{left:-52,right:52,top:52,bottom:-52,near:1,far:230});
  sun.shadow.normalBias=.055;
  const fx=createFx(scene),rounds=projectileArt(scene);fx.setGround(land);
  const {rides,park}=garage(scene),blocks=[],structures=[],sectors=[],enemies=[];
  function site(p){
    const g=place(scene,new T.Group(),p.x,0,p.z);
    structures.push(g);g.userData.blocks=[];
    return g;
  }
  function seal(g){
    for(const [x,z,w,d] of g.userData.blocks)blocks.push([x+g.position.x,z+g.position.z,w,d]);
    batch(g);
  }
  function banner(g,name,color){
    for(const x of [-10,10])box(g,x,4,-42,.54,8,.54,0x333f40);
    sign(g,0,8,-42,21,name,color,'#ffefcf');
  }
  const wing=skybreak?airWing(scene,rides,start):null;
  if(!skybreak){
    const yard=site(start);
    pad(yard,-23,-14);
    park('tank',0,start.z-14);park('truck',15,start.z-14);park('heli',-23,start.z-14);
    tower(yard,-47,-28,0x277f78);shed(yard,42,-22,0x436057);
    banner(yard,'IRON DIVIDE','#24414c');
    seal(yard);
  }
  const finish=site(safe);
  tower(finish,-29,-21,0x297d74);tower(finish,29,-21,0x297d74);
  banner(finish,'SAFE ZONE','#126153');
  const halo=ring(finish,0,.23,0,23,0x7affca,1.35);halo.rotation.x=-PI/2;
  for(let i=0;i<32;i++)box(finish,23*sin(i*PI/16),.52,23*cos(i*PI/16),1,1,1,0x69ffce,true);
  seal(finish);
  // Sites are over a kilometre apart. Reuse the animated models of the
  // closest garrison. Health, location and cooldown belong to each rival.
  const roster=[
    ['scout',-66,100,3],['soldier',25,85,2],['player',93,45,4],['gunship',-82,-47,4],
    ['soldier',-24,-15,2],['heavy',20,-103,6],['soldier',76,-36,2],['player',-105,2,4],
    ['scout',-32,-52,3],['gunship',49,70,4],['heavy',-3,117,6],['soldier',-64,46,2]
  ];
  const pool=patrols(scene,rounds,person,land);
  for(const [kind] of roster)pool.enemy(kind,0,0,1,'divide');
  for(const [index,[name]] of route.posts.entries()){
    const p=route.points[index+1],g=site(p),id=String.fromCharCode(65+index);
    landmark(g,skybreak?[1,2,3,7,6][index]:index);
    if(index!==11)banner(g,id+'   /   '+name.toUpperCase(),'#652e24');
    const beacon=ring(g,0,.21,0,35,0xff6444,1);beacon.rotation.x=-PI/2;
    const sector={p,id,name,beacon,units:[]};sectors.push(sector);
    const yaw=index*1.8;
    for(const [i,[kind,a,b,hp]] of roster.slice(0,skybreak?8+index:8+Math.floor(index/3)+(index===11?1:0)).entries()){
      const x=p.x+a*cos(yaw)+b*sin(yaw),z=p.z+b*cos(yaw)-a*sin(yaw);
      const e={kind,x,z,hp,max:hp,i,p:new V(x,kind==='gunship'?33:.14,z),cool:.45+i*.13};
      sector.units.push(e);enemies.push(e);
    }
    const pair=[['tank','truck'],['heli','tank'],['truck','heli']][index%3];
    for(const [j,kind] of pair.entries()){
      const x=j?19:-19;
      if(kind==='heli')pad(g,x,19);
      park(kind,p.x+x,p.z+19);
    }
    if(skybreak){
      const zone=site(route.points[6+index]);
      sector.drop=zone.position;
      sector.jet=airfield(g,zone,wing,park,id);
      seal(zone);
    }
    seal(g);
  }
  const unused=[];scene.traverse(o=>{if(o.isPointLight&&!o.intensity)unused.push(o);});
  for(const o of unused)o.removeFromParent();
  return {scene,sun,fx,rounds,land,updateVegetation,structures,rides,blocks,sectors,enemies,route,wing,
    actors:pool.enemies,shade:shadow(scene,13,15),halo};
}
