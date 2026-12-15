import * as T from 'three';
import {terrainMaterial} from './terrain.js';
import {forest} from './forest.js';
import {groundCover} from './groundcover.js';
import {parkedTruck,fieldAssets,crossing,bridgeX,falconPad,postRows} from './field.js';
import {buildHelicopter} from './helicopter.js';
import {buildTank,buildRadar,buildFlag,buildDepot} from '../tankterrain/models.js';
import {projectileArt} from './projectiles.js';
import {enginePlume} from './wake.js';
import {buildF16} from '../fighter/jet.js';
import {createFx} from '../tankterrain/fx.js';
import {V,box,place,ring,sign,texture,shadow,clamp} from './art.js';

const {abs,sin,cos}=Math;
const ramp=(n,a,b)=>T.MathUtils.smoothstep(n,a,b);
export const gates=[[0,120,1450],[130,165,820],[-110,125,180],[0,110,-410]];
export const pickup=new V(17,.16,-2849);
export const drop=new V(0,0,-2430),flagPoint=new V(0,0,-2850);
export const northPad=new V(21,0,drop.z),dropRadius=7,padRadius=10;
export function land(x,z){
  const edge=abs(x),canyon=ramp(z,-1220,-300)*ramp(-z,-2100,-1400);
  // Cut the valley along the actual flight path so its walls never intersect a gate.
  let axis=0;
  for(let i=1;i<gates.length;i++){
    const [from,,south]=gates[i-1],[to,,north]=gates[i];
    if(z<=south&&z>=north){axis=from+(to-from)*ramp(south-z,0,south-north);break;}
  }
  const ridge=abs(x-axis);
  const lake=1-ramp(abs(z+2080),215,275);
  const hill=sin(x*.013+z*.021)*.16+cos(z*.034)*.08+sin(x*.051-z*.039)*.045;
  const slope=ramp(edge,55,340)*(1-canyon*.8)*(55+hill*130)+ramp(edge,290,1030)*(310+hill*590);
  const road=2.4*sin(z*.035)*ramp(z,2460,2530)*ramp(-z,-3000,-2900);
  return road+slope+canyon*ramp(ridge,116,380)*(260+hill*510)-lake*23;
}

export const departureCenterX=12.5;
// Keep the seeded scenery outside the translated airfield footprint.
function sceneryX(x,z){
  return z>=1995&&z<=2408&&abs(x)<100?x+departureCenterX:x;
}

const tentRows=[2925,2800,2710,2600,-2500,-2660,-2820];
function clearForScenery(x,z){
  const side=abs(x);
  if(side<(abs(z)>2350?27:84))return false;
  if(side<54&&[2460,-2780,-2872,3000].some(row=>abs(row-z)<23))return false;
  return side>54||!tentRows.some(row=>abs(row-z)<19);
}

function clearForTrees(x,z){
  // The taller crowns need extra space around hangars, windsocks and flags.
  const side=abs(x);
  if(side<36||!clearForScenery(x,z))return false;
  if(z>1960&&z<2420&&abs(x-departureCenterX)<96)return false;
  if(abs(z+2420)<58&&side<74)return false;
  if(side<61&&tentRows.some(row=>abs(row-z)<24))return false;
  return true;
}

// Reserve hard surfaces and scale down the grass on the worn approaches.
function plantClearance(x,z){
  if(abs(x-falconPad.x)<13&&abs(z-falconPad.z)<13)return 0;
  if(z<=-1780&&z>=-2400&&abs(x-bridgeX(z))<9)return 0;
  if(abs(x-17)<7&&Object.values(postRows).some(row=>abs(z-row+5)<6))return 0;
  const side=abs(x);
  if(z>2480&&z<3000&&side<8.5)return 0;
  if(abs(x-pickup.x)<13&&abs(z-pickup.z)<13)return 0;
  const field=z>0?2200:-1500,offset=abs(x-(z>0?departureCenterX:0));
  if(abs(z-field)<201){
    if(offset<22.5)return 0;
    if(abs(offset-58)<21&&[110,6,-98].some(d=>abs(z-field-d)<26))return 0;
  }
  if((abs(x-14)<13&&abs(z+1730)<13)||(side<13&&abs(z+1780)<13))return 0;
  if(abs(x-northPad.x)<13&&abs(z-northPad.z)<13)return 0;
  if((x-drop.x)**2+(z-drop.z)**2<(dropRadius+1)**2)return .55;
  if(abs(side-39)<8&&tentRows.some(row=>abs(row-z)<14))return 0;
  if(side<47&&(abs(z-2460)<5||abs(z+2780)<5))return 0;
  if((z< -2440&&z> -2875)||(z>2400&&z<2480)){
    if(side<4.7+.45*sin(z*.25))return 0;
    if(side<8)return .48;
  }
  if((z>2480&&side<10)||(z< -1680&&z> -1770&&side<27))return .55;
  return 1;
}

function landscape(scene,trees,tiles){

  let seed=341;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const geo=new T.PlaneGeometry(4200,7000,420,700).rotateX(-Math.PI/2);
  const pos=geo.attributes.position,cols=[],c=new T.Color(),straw=new T.Color(0xb3a356);
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),y=land(x,z);
    pos.setY(i,y);
    const dry=.35+.24*cos(z*.036+x*.051)+.19*sin(x*.073-z*.022)+.14*sin(x*.136+z*.12);
    c.set(0x517c43).lerp(straw,clamp(dry,0,1));
    if(y< -4)c.set(0xc8b583);
    if(y>42)c.lerp(new T.Color(0x817a70),ramp(y,42,125));
    if(y>280)c.lerp(new T.Color(0xe3e7de),ramp(y,280,420));
    c.multiplyScalar(.82+rand()*.26);
    cols.push(c.r,c.g,c.b);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));geo.computeVertexNormals();
  const ground=new T.Mesh(geo,terrainMaterial(tiles,departureCenterX,northPad));
  // Preserve the original ripple, rock and cloud layout independently of the ground textures.
  seed=2268371520;
  ground.receiveShadow=true;scene.add(ground);
  // Sample the same ten-metre grid as the ground so shallows follow every inlet.
  const waterLevel=-7.5, lakeCenter=-2080;
  const surface=new T.PlaneGeometry(1600,640,160,64);
  const points=surface.attributes.position,depths=new Float32Array(points.count);
  for(let i=0;i<points.count;i++){
    depths[i]=waterLevel-land(points.getX(i),lakeCenter-points.getY(i));
  }
  surface.setAttribute('bedDepth',new T.BufferAttribute(depths,1));
  const water=new T.Mesh(surface,new T.ShaderMaterial({
    uniforms:{clock:{value:0}},
    vertexShader:'attribute float bedDepth; varying float depth; varying vec2 lake;void main(){depth=bedDepth;lake=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float clock;
      varying float depth;
      varying vec2 lake;
      float hash(vec2 cell){
        vec3 h=fract(cell.xyx*vec3(.1031,.1030,.0973));
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
      float noise2d(vec2 p){
        vec2 cell=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(cell),hash(cell+vec2(1.,0.)),f.x),
                   mix(hash(cell+vec2(0.,1.)),hash(cell+1.),f.x),f.y);
      }
      void main(){
        vec2 p=lake;
        float swell=sin(dot(p,vec2(.073,.19))+clock*.55);
        float crest=sin(dot(p,vec2(-.21,.67))+1.8*swell-clock*.9);
        // Stretch wind ripples across the lake and bend them around broader swells.
        vec2 ripple=vec2(.14*p.x,.53*p.y+.052*p.x+1.4*swell-clock*.28);
        float roughness=noise2d(ripple*.37+vec2(9.,3.));
        float facet=noise2d(ripple+vec2(roughness,2.*roughness));
        float shore=smoothstep(174.,246.,abs(p.y)+3.*swell);
        vec3 teal=mix(vec3(.09,.39,.44),vec3(.24,.54,.53),shore);
        float sunPath=exp(-.00038*pow(abs(p.x-53.+9.*swell),2.));
        float glint=smoothstep(.54,.92,facet)*(.12+.65*roughness);
        teal+=.012*swell+.009*crest+vec3(.30,.34,.31)*sunPath*(.08+.58*glint);
        if(depth<10.){
          // Broad gravel bars stay fixed on the bed as the wind ripples pass.
          float bars=noise2d(vec2(.059*p.x,.16*p.y+.024*p.x));
          float shallows=1.-smoothstep(0.,mix(4.,10.,bars),depth);
          vec3 gravel=mix(vec3(.32,.39,.33),vec3(.57,.52,.35),bars);
          teal=mix(teal,gravel,.88*shallows);
        }
        gl_FragColor=vec4(teal,1.);
      }`
  }));
  water.rotation.x=-Math.PI/2;place(scene,water,0,waterLevel,lakeCenter);

  for(let j=0;j<420;j++)box(scene,(rand()-.5)*460,-7.45,-2080+(rand()-.5)*463,.6+rand()*2.6,.04,.22,0x41888d);
  const updateForest=forest(scene,ground,land,clearForTrees,trees);
  const updateCover=groundCover(scene,ground,plantClearance,tiles);
  const frustum=new T.Frustum(),clip=new T.Matrix4(),previous=new T.Matrix4();
  function updateVegetation(camera){
    camera.updateMatrixWorld();
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(previous.equals(clip))return;
    previous.copy(clip);
    frustum.setFromProjectionMatrix(clip);
    updateForest(camera,frustum);
    updateCover(camera,frustum);
  }
  // Broken stone outcrops along the valley shoulders, clustered around larger slabs.
  const stones=[];
  for(let i=0;i<760;i++){
    const z=rand()*6100-3050,x=(rand()<.5?-1:1)*(29+rand()*155);
    for(let j=0;j<5;j++){
      const a=x+(rand()-.5)*12,b=z+(rand()-.5)*8,y=land(a,b);
      if(!clearForScenery(a,b)||y< -6||y>100)continue;
      const size=(j===0?2.5:.6)+rand()*1.7;
      const stoneX=sceneryX(a,b);
      stones.push([stoneX,land(stoneX,b),b,size]);
    }
  }
  const rocks=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial({flatShading:true}),stones.length);
  const slab=new T.Object3D();
  rocks.count=0;
  stones.forEach(([x,y,z,s])=>{
    // Consume the seeded tint even for rocks cleared from the landing area.
    const tint=.72+.4*rand();
    if(abs(x-northPad.x)<19&&abs(z-northPad.z)<19)return;
    const i=rocks.count++;
    slab.position.set(x,y-.16*s,z);
    slab.rotation.set(.18*cos(i),i*2.4,.22*sin(i));
    slab.scale.set(s*1.4,s*.52,s*.8);
    slab.updateMatrix();rocks.setMatrixAt(i,slab.matrix);
    rocks.setColorAt(i,c.set(0x89877a).multiplyScalar(tint));
  });
  scene.add(rocks);
  const sky=new T.Mesh(new T.SphereGeometry(5100,36,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v; void main(){
      vec3 d=normalize(v);
      float s=max(0.,dot(d,normalize(vec3(.45,.31,-.88))));
      vec3 c=mix(vec3(.86,.9,.92),vec3(.105,.37,.69),pow(max(d.y,0.),.52));
      c+=vec3(1.,.69,.32)*(.38*pow(s,13.)+.42*pow(s,400.)+smoothstep(.9991,.9994,s));
      gl_FragColor=vec4(c,1.);
    }`
  }));
  scene.add(sky);
  const cloudMap=texture(128,128,g=>{
    const a=g.createRadialGradient(64,64,0,64,64,64);a.addColorStop(0,'white');a.addColorStop(1,'#ffffff00');
    g.fillStyle=a;g.fillRect(0,0,128,128);
  });
  const cloudPaint=new T.SpriteMaterial({map:cloudMap,transparent:true,opacity:.48,depthWrite:false,fog:false});
  for(let i=0;i<130;i++){
    const cloud=place(scene,new T.Sprite(cloudPaint),rand()*4000-2000,490+rand()*270,rand()*7000-3500);
    cloud.scale.set(200+rand()*720,80+rand()*180,1);
  }
  return {sky,water,updateVegetation};
}

function airfield(group,z){
  box(group,0,.01,z,44,.16,400,0x41484b);
  for(const s of [-1,1]){
    box(group,s*20,.11,z,.48,.03,400,0xe2dac3);
    for(let j=-190;j<200;j+=20)box(group,s*21,.33,z+j,.5,.5,.5,0x85fff9,true);
    for(let j=0;j<5;j++)box(group,s*(3+3*j),.12,z+175,1.55,.03,15,0xeeeada);
    for(let j=0;j<3;j++){
      const x=58*s,d=z+110-j*104;
      box(group,x,7,d,40,14,50,0x87958e);
      for(const a of [-1,1])box(group,x+a*10,15.6,d,21,.9,52,0x435467).rotation.z=-a*.17;
      box(group,x,5.7,d+25.1,31,11,.2,0x233749);
      box(group,x,11.6,d+25.2,32,.5,.3,0xf5a040);
      sign(group,x,13.3,d+25.3,10,'BAY 0'+(j+1));
    }
  }
  for(let j=-180;j<170;j+=25)box(group,0,.12,z+j,.8,.03,12,0xeeeada);
  place(group,buildRadar().root,-32,0,z+142).scale.setScalar(2.5);
  place(group,buildDepot().root,36,0,z+155);
}
export function pad(g,x,z){
  box(g,x,.03,z,25,.12,25,0x3d5057);
  const rim=ring(g,x,.14,z,padRadius,0xffdf86,.5);
  rim.rotation.x=-Math.PI/2;
  for(const s of [-1,1])box(g,x+3*s,.14,z,1,.03,9,0xffeeaa);
  box(g,x,.14,z,6,.03,1,0xffeeaa);
  return rim;
}

function fort(g,z){
  for(const s of [-1,1]){
    box(g,s*25,4,z,35,8,3,0x9c9884);
    box(g,s*25,7.65,z,35,.65,3.5,0x4f5957);
    for(let i=0;i<9;i++)box(g,s*(9+4*i),8.7,z,2,1.5,3,0x847e6c);
    for(const x of [12,42]){
      box(g,s*x,6,z,8,12,8,0x776f60);
      box(g,s*x,11,z,9,3,9,0x364149);
      box(g,s*x,13,z,10,1.1,10,0xa4462b);
      box(g,s*x,9.3,z+4.1,8,.5,.3,0xffb852);
    }
  }
}
export function plane(group,x,y,z){
  const jet=buildF16();
  place(group,jet.root,x,y,z);
  jet.parts.flame.visible=false;jet.parts.glow.intensity=0;
  return jet;
}

// Static scenery shares material and geometry. Batch the small repetitive details.
export function batch(group){
  const groups=new Map();
  group.children.forEach(m=>{
    if(!m.geometry||m.geometry.type!=='BoxGeometry')return;
    if(!groups.has(m.material))groups.set(m.material,[]);
    groups.get(m.material).push(m);
  });
  for(const [mat,items] of groups){
    const inst=new T.InstancedMesh(items[0].geometry,mat,items.length);
    items.forEach((o,i)=>{o.updateMatrix();inst.setMatrixAt(i,o.matrix);group.remove(o);});
    inst.receiveShadow=true;group.add(inst);
  }
}

export function patrols(scene,rounds,person,height=land){
  const enemies=[];
  const interceptorSkin=new T.MeshStandardMaterial({color:0xff7547,roughness:.7,emissive:0x3a1007});
  function enemy(kind,x,z,hp,area){
    let obj;
    if(kind==='jet'){
      obj=plane(scene,x,150,z);
      rounds.mount(obj.parts,true);
      obj.root.scale.setScalar(1.7);
      const skin=obj.parts.stabs[0].material;
      obj.root.traverse(part=>{if(part.material===skin)part.material=interceptorSkin;});
    }
    else if(kind==='gunship'){
      obj=buildHelicopter({paintwork:'#643e30',trim:0xffbf6f,number:'31',code:'R A V E N'});
      place(scene,obj.root,x,24,z);
      obj.setSpinning(true);
    }else if(kind==='soldier'){
      obj=person(scene,true);obj.arm(true);
      obj.root.position.set(x,height(x,z)+.12,z);
      obj.move(0,0);
    }else if(kind==='gate'){
      const root=place(scene,new T.Group(),x,0,z);
      for(let i=-3;i<=3;i++)box(root,i*2.25,3.5,0,2.2,7,1.2,0x7d4335);
      for(const y of [1,5.5])box(root,0,y,.67,16,.6,.3,0xd99844);
      sign(root,0,3.4,.76,8,'LOCKED','#751f1c');obj={root};
    }else{
      obj=buildTank(kind,{color:kind==='heavy'?0x772d30:0xa0432a});
      place(scene,obj.root,x,height(x,z),z);
    }
    enemies.push({kind,obj,x,z,hp,max:hp,area,p:obj.root.position,cool:2,shade:kind==='soldier'?obj.shade:shadow(scene,7,10)});
  }
  return {enemies,enemy};
}

export function valley(trees,tiles,person){
  const scene=new T.Scene(),base=new T.Group();
  scene.add(base);scene.fog=new T.FogExp2(0xc6d9e1,.00066);
  const {sky,water,updateVegetation}=landscape(base,trees,tiles),sun=place(scene,new T.DirectionalLight(0xffedd2,2.25),60,80,30);
  scene.add(new T.HemisphereLight(0xd0e7ff,0x918472,1.62),sun.target);
  sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-48,right:48,bottom:-48,top:48,near:1,far:245});
  sun.shadow.normalBias=.065;
  const fx=createFx(scene);fx.setGround(land);
  const firstDepartureRoot=base.children.length;
  airfield(base,2200);
  for(const root of base.children.slice(firstDepartureRoot))root.position.x+=departureCenterX;
  airfield(base,-1500);
  box(base,0,.13,-1689,14,.04,1.1,0xfab74a);
  // Painted service lanes, apron edge lamps and supply tents at the two bases.
  for(const s of [-1,1]){
    box(base,s*6,.13,-1684,.45,.05,10,0xfab74a);
    for(const z of tentRows){
      const x=39*s,y=land(x,z);
      box(base,x,y+2,z,13,5.7,20,0x777958);
      for(const dir of [-1,1])box(base,x+dir*3.5,y+5.8,z,7.85,.48,21,0x495143).rotation.z=-dir*.33;
      box(base,x,y+2,z+10.1,5,4.5,.28,0x292f31);
      for(let i=-2;i<=2;i++)box(base,x+6.6*s,y+2,z+i*4,.28,5.8,.3,0x343d35);
      if(z<0){
        // The scout approaches the gable, then passes the road-facing wall.
        const wall=x-6.5*s;
        for(const bay of [-6,0,6]){
          box(base,wall,y+2.75,z+bay,.24,1.75,3.3,0x343d35);
          box(base,wall-.15*s,y+2.75,z+bay,.08,1.35,2.9,0x87958e);
          box(base,wall-.21*s,y+2.75,z+bay,.08,1.42,.16,0x343d35);
        }
        box(base,x,y+4.65,z+11.6,6.4,.24,3.5,0x495143).rotation.x=.12;
        for(const side of [-1,1])
          box(base,x+2.95*side,y+2.12,z+13.1,.18,4.5,.18,0x343d35);
      }
    }
    for(const z of [2980,2890,2740,2620,2490,-2490,-2700,-2820]){
      const path=z===-2820?27:12,y=land(path*s,z);
      box(base,path*s,y+4,z,.24,8,.24,0x444438);
      box(base,(path-1)*s,y+8,z,2.4,.24,.25,0x444438);
      box(base,(path-1.7)*s,y+7.8,z,1.3,.23,.56,0xffdf99,true);
    }
  }
  for(const z of [2460,-2780]){
    for(const s of [-1,1]){
      box(base,s*12,16,z,.12,7,.12,0x36342d);
      box(base,s*12+2,18,z,4,2,.16,0xc73824);
      box(base,s*12+2,18,z+.11,4,.45,.09,0xffb337);
    }
  }
  for(const s of [-1,1]){
    const x=s*19;
    box(base,x,5,-2872,14,10,12,0x88806d);
    box(base,x,11,-2872,16,3,14,0x344355);
    for(let j=-3;j<=3;j++)box(base,x+j*2,11,-2864.9,.28,3,.35,0x928e77);
    box(base,x,12.55,-2872,17,.5,15,0xb85236);
    place(base,buildRadar().root,x,12.85,-2872);
  }
  sign(base,0,7.5,-2875,16,'FORT  17');
  box(base,0,4,-2875.6,25,10,1,0x5a615c);
  fort(base,2460);fort(base,-2780);
  // Orange windsocks and inset strips make the runway thresholds visible from above.
  for(const z of [2390,-1315,-1720,-2420]){
    for(const s of [-1,1]){
      const x=z===-2420&&s===1?northPad.x+20:30*s+(z===2390?departureCenterX:0);
      box(base,x,6,z,.2,12,.2,0x434848);
      for(let j=0;j<7;j++)box(base,x+j*.59,12-j*.1,z,.61,1.4-j*.115,1.4-j*.11,j%2?0xfff4de:0xee5123);
    }
  }
  pad(base,pickup.x,pickup.z);
  pad(base,14,-1730);pad(base,0,-1780);
  const padRim=pad(base,northPad.x,northPad.z);
  const dropRing=ring(scene,drop.x,.34,drop.z,dropRadius,0xffcc56,.44);
  dropRing.rotation.x=-Math.PI/2;
  for(let z=2998;z>2480;z-=20){
    for(const s of [-1,1]){
      box(base,8*s,land(0,z)+.65,z,.21,1.3,.21,0xead9bc);
      box(base,8*s,land(0,z)+1.14,z,.23,.26,.23,0xda5424);
    }
  }
  for(const z of [2990,2840,2660,-2520,-2680]){
    place(base,parkedTruck(),-16,land(0,z),z);
    place(base,buildDepot().root,19,land(0,z),z);
  }
  for(const s of [-1,1]){
    box(base,s*16,5,3000,13,10,32,0x6e7771);
    box(base,s*16,10,3000,14,1,33,0x343f46);
    for(let j=0;j<10;j++)box(base,s*9.4,7,2987+j*3,.3,2,1.6,0x22303a);
  }
  // The same Block D frontage is visible on descent and from the yard.
  box(base,0,4.6,3001,19,9.2,2,0x525e5c);
  box(base,0,9.3,3001,20,.45,3,0x26343b);
  box(base,0,2.6,2999.8,8.4,5.2,.5,0x29353b);
  for(let i=0;i<12;i++)box(base,0,.24+i*.42,2999.5,8,.36,.18,0x61716f);
  sign(base,0,7.1,2999.8,11,'BLOCK D','#182d32','#ffd37f').rotation.y=Math.PI;
  const flag=buildFlag();place(scene,flag.root,0,0,flagPoint.z);flag.root.scale.setScalar(2);
  const tank=buildTank(),heli=buildHelicopter({transport:true}),scout=buildTank('scout');
  place(scene,tank.root,0,.05,2978).rotation.y=Math.PI;
  place(scene,scout.root,0,.16,-1780).rotation.y=Math.PI;
  place(scene,heli.root,14,1.53,-1730).rotation.y=Math.PI;
  // Leave a walking lane between the road approach and the port wingtip.
  const jet=plane(scene,departureCenterX,2.7,2370),gear=place(jet.root,new T.Group(),0,0,0);
  const rounds=projectileArt(scene);
  rounds.mount(jet.parts,false);
  enginePlume(jet);
  for(const [x,z] of [[0,-4],[-1.45,2],[1.45,2]]){
    box(gear,x,-1.6,z,.15,1.8,.15,0x707377);
    place(gear,new T.Mesh(new T.CylinderGeometry(.43,.43,.32,14),new T.MeshStandardMaterial({color:0x191d23})),x,-2.15,z).rotation.z=Math.PI/2;
  }
  const cables=[-1,1].map(s=>box(scene,s,0,0,.08,1,.08,0x26282e));
  crossing(base);
  pad(base,falconPad.x,falconPad.z);
  const extra=fieldAssets(scene,base,land);
  const {enemies,enemy}=patrols(scene,rounds,person);
  enemy('scout',-6,2870,2,'road');enemy('player',9,2720,3,'road');
  enemy('scout',-6,2570,2,'road');enemy('gate',0,2460,3,'road');
  enemy('jet',-55,1060,3,'sky');enemy('jet',80,390,4,'sky');
  enemy('player',12,-2530,3,'fort');enemy('scout',-12,-2634,2,'fort');
  enemy('heavy',0,-2715,6,'fort');enemy('gate',0,-2780,4,'fort');
  // Append new encounters to preserve the enemy indices in existing saves.
  enemy('player',8,2810,3,'road');enemy('scout',-8,2640,2,'road');
  enemy('scout',-6,-2490,2,'fort');enemy('player',7,-2560,3,'fort');
  enemy('jet',35,1650,3,'sky');enemy('jet',-65,-100,3,'sky');
  enemy('gunship',-9,2515,4,'road');enemy('gunship',9,-2670,4,'fort');
  enemy('gunship',-18,-2010,4,'lake');enemy('gunship',16,-2240,4,'lake');
  for(const [area,z] of Object.entries(postRows)){
    for(const [x,d] of [[8,-4],[15,5],[23,1]])enemy('soldier',x,z+d,2,area+'Post');
  }
  for(const [area,z] of Object.entries(postRows)){
    for(const [x,d] of [[-21,-6],[-15,-13],[-7,-8]])enemy('soldier',x,z+d,2,area+'Supply');
  }
  for(const [x,z] of [[-56,-680],[82,-960]]){
    enemy('jet',x,z,5,'sky');
    enemies.at(-1).reserve=true;
  }
  // Align the entry hoop with the runway inside the existing valley corridor.
  const hoops=gates.map(([x,y,z],i)=>{
    const hoop=ring(scene,i===0?departureCenterX:x,y,z,89);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      box(hoop,85*cos(a),85*sin(a),0,9,2.7,2,0xfff0b5,true).rotation.z=a;
    }
    return hoop;
  });
  const approach=[-640,-860,-1080,-1290].map(z=>ring(scene,0,Math.max(8,(z+1390)*.135),z,Math.max(14,(z+1400)*.076),0xffc45a));
  // The shared tank, radar and interceptor models include unused lamps. Even
  // at zero intensity, losing one on destruction recompiles the lit scene.
  // Keep the five pooled FX lights and the player's afterburner independent.
  const unused=[];
  for(const root of [base,tank.root,scout.root,extra.bison.root,extra.swift.root,extra.guard.root,...enemies.map(e=>e.obj.root)]){
    root.traverse(o=>{if(o.isPointLight&&o.intensity===0)unused.push(o);});
  }
  for(const light of unused)light.removeFromParent();
  batch(base);
  return {...extra,scene,rounds,sun,sky,water,updateVegetation,fx,flag,tank,jet,gear,heli,scout,enemies,hoops,approach,cables,
    shade:shadow(scene,13,15),dropRing,padRim};
}
