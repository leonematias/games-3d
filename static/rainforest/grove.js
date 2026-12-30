import * as T from 'three';
import {plantation} from '../rift-hunt/visibility.js';
import {trunk,cord,stone,foliage} from './shapes.js';
import {surfaces} from './light.js';

import {habitats,margin,skylight,boundary} from './habitats.js';

export const span=144;
export const sunSlope=new T.Vector2(.73,-1.6);
const {sin,cos,hypot,abs,max,min,PI}=Math;
const smooth=T.MathUtils.smoothstep;
export function bank(x,z){
  const u=x-.5-.54*sin(z*1.13);
  const pond=hypot(u*.84,z+.8)-2.68;
  const runnel=hypot((x+1.6+sin(z*1.3)*.34)*.64,(z+3.4)*.46)-.97;
  return min(pond,runnel)+.19*sin(x*2+z)+.09*cos(z*4-x*1.7);
}
export function ground(x,z){
  const d=bank(x,z),edge=max(abs(x),abs(z));
  const rise=.13*sin(1.6*x+.6*z)+.097*cos(z*2.15-x*.59)+.04*sin(x*3.3+z*3.1);
  return -.31+.49*smooth(d,-1.42,.9)+(.15+rise+.12*sin(z*.67))*smooth(d,0,2.3)*(1-.68*smooth(edge,8,15))
    +smooth(edge,7.6,20)*(.84+.42*cos(.21*x+z*.12)+.34*sin(z*.27-x*.09))
    +smooth(edge,boundary-4,boundary+8)*(3+.73*cos(x*.41-z*.55))+.028*sin(z*5-x*3);
}

export async function jungle(scene,level,baking=false){
  const textures=new T.TextureLoader();
  const [bark,roots,mud,plants,fronds,epiphytes,sun,ambient]=await Promise.all([
    ...['bark.jpg','roots.jpg','mud.jpg','plants.webp','fronds.webp','epiphytes.webp']
      .map(name=>textures.loadAsync('/games-3d/static/rift-hunt/'+name)),
    ...baking?[]:['sun','ambient'].map(name=>textures.loadAsync('/games-3d/static/rainforest/'+name+'.png'))
  ]);
  for(const t of [bark,roots,mud,plants,fronds,epiphytes]){
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.colorSpace=T.SRGBColorSpace;
  }
  const uniforms={sunMap:{value:sun},skyMap:{value:ambient},span:{value:span},slope:{value:sunSlope},clock:{value:0}};
  for(const key of ['labSun','labSky','labAO','labGloss','labShafts','labBloom','labDetail','labWater','labExposure','labFog'])
    uniforms[key]={value:1};
  uniforms.labMode={value:0};
  if(sun){
    sun.generateMipmaps=false;sun.minFilter=T.LinearFilter;
    for(const t of [mud,bark,roots])t.anisotropy=2;
  }
  const material=baking?(map,kind)=>kind==='leaf'?new T.MeshBasicMaterial({map}):new T.MeshPhongMaterial({map}):surfaces(uniforms,roots);
  const wood=material(bark,'wood'),root=material(roots,'wood'),rock=material(roots,'rock');
  const foliageMat=material(plants,'leaf'),frond=material(fronds,'leaf'),climber=material(epiphytes,'leaf');
  const shapes=[],materials=[],batches=new Map(),obstacles=[],steps=[];
  function shape(geometry,mat,range=33){
    const k=shapes.length;
    geometry.userData.range=range;
    shapes.push(geometry);materials.push(mat);batches.set(k,{k,items:[]});
    return k;
  }
  const bole=shape(trunk(),wood,49),far=shape(trunk(true),wood,49);
  const rootFin=shape(cord([[0,-.11,2.7],[.13,.13,2.15],[.16,.34,1.58],[-.06,.89,1.14],[0,2.46,.49]],
    (t,a)=>(.13+.21*sin(t*PI))*(1+.18*cos(a*PI*6)),14,8),root);
  const runner=shape(cord([[0,.04,0],[.14,.11,.44],[.08,.04,.97],[-.19,.036,1.52],[0,-.13,2.2]],
    t=>.146-.119*t,10,5),root,20);
  const limb=shape(cord([[0,0,0],[.07,.31,.34],[.21,.42,.62],[.18,.59,.79],[.09,.77,1]],
    t=>.132-.11*t,9,6),wood,42);
  const vine=shape(cord([[0,0,0],[.1,-.22,.14],[-.07,-.42,.26],[-.09,-.71,.1],[0,-1,.21]],
    t=>.032-.023*t,12,4,5),root,29);
  const boulder=shape(stone(3),rock,31),pebble=shape(stone(0),rock,19);
  const fern=shape(foliage(0),foliageMat),bush=shape(foliage(1),foliageMat);
  const crown=shape(foliage(2),foliageMat,50),drape=shape(foliage(3,'drape'),foliageMat);
  const [ivy,moss,bloom,grass]=[0,1,2,3].map(i=>shape(foliage(i),climber,26));
  const blades=[0,1,2,3].map(i=>shape(foliage(i,'blade'),frond,20));
  const litter=shape(foliage(1,'litter'),material(fronds,'dry'),19);
  const twig=shape(new T.CylinderGeometry(.5,1,1,5).rotateX(PI/2),root,19);

  let seed=356422;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const range=(a,b)=>a+random()*(b-a),turn=()=>range(0,PI*2);
  const obj=new T.Object3D(),up=new T.Vector3(0,1,0),n=up.clone(),align=new T.Quaternion();
  function add(k,x,y,z,w,h,d,a,tint,tilt=0){
    obj.position.set(x,y,z);obj.rotation.set(tilt,a,0,'YXZ');obj.scale.set(w,h,d);
    if(k===litter||k===twig){
      n.set(ground(x-.12,z)-ground(x+.12,z),.24,ground(x,z-.12)-ground(x,z+.12)).normalize();
      obj.quaternion.premultiply(align.setFromUnitVectors(up,n));
    }
    obj.updateMatrix();
    const c=new T.Color(tint*range(.86,1.23),tint,tint*range(.77,1.21));
    batches.get(k).items.push([obj.matrix.clone(),c]);
  }
  function palm(x,z,r,type,count=8){
    const angle=turn(),y=ground(x,z)-.029;
    for(let j=0;j<count;j++){
      const s=r*range(.58,1.26);
      add(blades[type],x,y,z,s*range(.42,.77),s,s,angle+j*2.4,range(.57,1.25),range(-.42,.43));
    }
  }
  function tree(x,z,r,near=true){
    const y=ground(x,z)-.21,h=range(12.8,20.5),a=turn(),lean=range(-.12,.12);
    if(max(abs(x),abs(z))<boundary+2)obstacles.push([x,z,r*1.34+.25]);
    add(near?bole:far,x,y,z,r,h,r,a,range(.58,1.04),lean);
    const reach=h*sin(lean)+r*1.5;
    for(let j=0;j<3;j++){
      const size=range(6,11),t=j===0?.57:.88;
      add(crown,x+sin(a)*reach*t,y+h*t-1.8,z+cos(a)*reach*t,size,size*.73,4,a+j*2,range(.42,1),range(-.94,.84));
    }
    if(!near){
      if(r>.55){
        for(let j=0;j<3;j++){
          const b=a+j*2.094;
          add(rootFin,x,y+.1,z,r,r,r,b,.79);
          add(j===0?ivy:moss,x+sin(b)*r,y+range(.8,3),z+cos(b)*r,1.3,1.55,.8,b,1.1);
        }
      }
      return;
    }
    for(let j=0;j<6;j++){
      const b=a+j*1.047+range(-.25,.25);
      add(rootFin,x,y+.12,z,r,r*range(.74,1.47),r*range(.85,1.28),b,.88);
      const fin=batches.get(rootFin).items.at(-1)[0];
      const base=new T.Vector3(-.06,.89,1.14).applyMatrix4(fin);
      obstacles.push([base.x,base.z,.27+r*.23]);
      const end=new T.Vector3(.16,.34,1.58).applyMatrix4(fin);
      steps.push([end.x,end.z,r*.62,end.y+r*.25]);
      const dx=x+sin(b)*r*1.62,dz=z+cos(b)*r*1.62;
      add(runner,dx,ground(dx,dz),dz,r,r,r,b,1);
      const u=range(.8,4.7),w=range(.62,1.49),dist=r*.95+u*sin(lean)*cos(b-a);
      add(j===1?bloom:j%2?ivy:moss,x+sin(b)*dist,y+u,z+cos(b)*dist,w,w,.78,b,1.1,-.19);
    }
    for(let j=0;j<3;j++){
      const b=a+j*2.27,l=range(2.6,4.8),base=y+range(3.7,7);
      const bx=x+(base-y)*sin(lean)*sin(a),bz=z+(base-y)*sin(lean)*cos(a);
      add(limb,bx,base,bz,l,l,l,b,.85);
      const t=bx+l*(.62*sin(b)+.21*cos(b)),v=bz+l*(.62*cos(b)-.21*sin(b)),u=base+l*.42;
      add(crown,t,u-.75,v,4.6,3.84,2,b,.76,range(-.61,.62));
      add(drape,t,u+.12,v,range(1,2.54),range(1.25,3.55),1,b+.85,.69);
      add(moss,t,u-.61,v,1.2,1,.66,b,1.06);
      for(let q=0;q<4;q++)add(vine,t+range(-.16,.16),u,v,range(.66,1.52),range(1,4.5),1,turn(),.6);
    }
  }
  for(const t of [[-5.5,3.1,1.04],[4.9,3.2,1.32],[-4.9,-3.7,1.43],[5.7,-5.8,.75],
    [7.4,-3.7,.57],[-9.1,-11.3,.64],[-7.9,-.74,.62],[-10.2,5,.85],[3.1,9.25,.89],
    [8.7,6,.82],[-8.2,-7.9,.78],[8.4,-9,.88],[-2.4,10.9,1.14]])tree(...t);
  // Keep trunks off the connecting trails and the animals' circuits.
  // Spend the extra branches and vines near the paths and feeding areas.
  for(let i=0;i<1420;i++){
    const x=range(-72,72),z=range(-72,72),edge=max(abs(x),abs(z));
    if(edge<11.3||skylight(x,z))continue;
    const d=margin(x,z),r=range(.25,1.05);
    if(d<r*1.6||obstacles.some(([u,v,w])=>(x-u)**2+(z-v)**2<(w+r+.48)**2))continue;
    tree(x,z,r,d<6&&r>.54);
    if(d>5){
      const size=range(2.5,5);
      add(bush,x,ground(x,z)-.17,z,size,size,3,turn(),.65);
    }
  }
  function patch(x,z,r,k){
    const y=ground(x,z)-.045,a=turn();
    for(let j=0;j<3;j++)add(k,x,y,z,r*1.34,r,r,j*2.12+a,range(.52,1.07),range(-.33,.26));
  }
  for(let i=0;i<13900;i++){
    const x=range(-63,63),z=range(-63,63),d=bank(x,z),edge=max(abs(x),abs(z));
    const band=margin(x,z),noise=sin(1.4*x+z)+cos(z*1.8-x*.73)+sin(x*.77-z*1.26);
    if(d<.21||edge<8&&z>2&&abs(x+1.36)<1.4)continue;
    const shore=edge<7&&d<.86&&z>-4.4;
    if(!shore&&band<-.2&&noise<1.26)continue;
    const r=range(.45,1.58)*(shore?.56:.18+1.14*smooth(band+.23*noise,-.55,3.6));
    const k=band<-.2?grass:x<-12&&z>8?fern:random()<.37?fern:random()<.53?grass:bush;
    patch(x,z,r,k);
    if(x>23&&abs(z)<12&&random()<.19)patch(x,z,r*.83,bloom);
    if(band<4&&random()<(edge<10?.35:.11))palm(x,z,r,i%4,6);
  }
  // Trail litter and loose clusters of fern fronds beyond the pool.
  for(let i=0;i<17500;i++){
    const x=range(-54,54),z=range(-54,54);
    if(max(abs(x),abs(z))<11||margin(x,z)>2.8)continue;
    const r=range(.026,.15),y=ground(x,z)+.013;
    if(i%7===0)add(twig,x,y,z,.012,.012,range(.12,.65),turn(),.8);
    else add(litter,x,y,z,r*1.72,r*3.24,r,turn(),range(.49,1.23));
  }
  for(const [x,z,r,k] of [[-3.1,5.6,1.34,1],[.5,5.4,1.34,0],[-3.6,4,1.44,2],[2.4,3.4,1.78,3],
    [-2.8,.35,1.35,0],[4.4,-1,1.84,1],[-4,-5.6,2,2],[3.8,-5.2,1.25,0],[-5,6.8,1.57,3]])palm(x,z,r,k,12);
  for(let i=0;i<160;i++){
    const a=turn(),d=range(2.4,4.6),x=.4+sin(a)*d,z=cos(a)*d-.8;
    if(abs(bank(x,z))>.69)continue;
    const r=range(.14,.79),y=ground(x,z);
    const height=r*range(.46,1.04);
    add(boulder,x,y-.072,z,r,height,r*.84,a,range(.55,1.04),range(-.4,.4));
    steps.push([x,z,r,y-.072+height*.82]);
    if(i%3===0)add(grass,x,y,z,r*1.6,r*1.62,r,a,1);
  }
  for(let i=0;i<1700;i++){
    const x=range(-11,11),z=range(-11,11),d=bank(x,z);
    for(let j=0;j<range(2,6);j++){
      const u=x+range(-.45,.45),v=z+range(-.45,.45),y=ground(u,v),r=range(.014,.098);
      if(d<.18||i%4===0)add(pebble,u,y,v,r,r*.62,r*.87,turn(),range(.43,1.36));
      else if(j===1)add(twig,u,y+.013,v,.012,.012,range(.14,.56),turn(),.79);
      else add(litter,u,y+.013,v,r*1.72,r*3.24,r,turn(),range(.45,1.32));
    }
  }
  // Cap each fork with a spray of leaves. Keep this final enrichment
  // independent of the random sequence used for the trail and trees.
  const tip=new T.Vector3();
  for(const [matrix] of batches.get(limb).items){
    tip.set(.09,.77,1).applyMatrix4(matrix);
    for(let j=0;j<3;j++)add(crown,tip.x,tip.y-.74,tip.z,2.74,2.34,1.1,turn(),.8,range(-.62,.62));
  }
  for(const [x,z,r] of [[.62,2.4,.91],[-2.45,2.3,.8],[-3.2,-.8,1.1],[3.71,-2.2,1.05],
    [3.68,-2.67,.7],[-4.8,5.1,.95],[6.8,4.6,1.21],[-2.7,-6.3,.64],[-6.5,-5.4,1.15]]){
    for(let j=0;j<3;j++)add(bloom,x,ground(x,z)-.024,z,r,r*.88,r,j*2.1,1.63,.08);
  }
  // The low growth in each feeding ground leaves a clear view over it.
  for(const h of habitats.slice(1)){
    for(let i=0;i<h.r*h.r*8;i++){
      const a=turn(),d=Math.sqrt(random())*(h.r+1);
      if(h.id==='trike'&&d<1.27)continue;
      const x=h.x+d*sin(a),z=h.z+d*cos(a);
      const patchSize=sin(.8*x+.5*z)+cos(1.23*z-.47*x);
      if(patchSize<-.63&&random()<.75)continue;
      const r=range(.18,.54)*(.85+.28*patchSize+.77*smooth(d/h.r,.65,1));
      const type=h.id==='club'?fern:h.id==='trike'&&i%8===0?bloom:grass;
      patch(x,z,r,type);
      if(i%11===0&&d>.6*h.r)palm(x,z,r*1.4,i%4,5);
    }
  }
  if(baking){
    for(const [k,{items}] of batches){
      const mesh=new T.InstancedMesh(shapes[k],materials[k],items.length);
      items.forEach(([matrix],i)=>mesh.setMatrixAt(i,matrix));
      mesh.userData.tile=k;scene.add(mesh);
    }
    return {ground};
  }
  const soil=material(mud,'soil');
  // World-space vertices keep the UVs and the baked light continuous.
  for(let x=-64;x<64;x+=16)for(let z=-64;z<64;z+=16){
    const floor=new T.PlaneGeometry(16,16,64,64).rotateX(-PI/2).translate(x+8,0,z+8);
    const p=floor.attributes.position;
    for(let i=0;i<p.count;i++)p.setY(i,ground(p.getX(i),p.getZ(i)));
    floor.computeVertexNormals();
    scene.add(new T.Mesh(floor,soil));
  }
  function footing(x,z){
    let height=ground(x,z);
    for(const [u,v,r,top] of steps){
      const d=(x-u)**2+(z-v)**2;
      if(d<r*r&&top>height)height+=(top-height)*(1-smooth(d,0,r*r));
    }
    return height;
  }
  return {uniforms,obstacles,ground,footing,plots:plantation(scene,batches,shapes,materials)};
}
