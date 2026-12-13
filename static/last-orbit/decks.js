import * as T from 'three';
import {V,hullKit,orbit,texture} from './hold.js';
import {shipGate} from './interior.js';
import {deckReflection} from './surfaces.js';
import {ducts} from './survival.js';
import {ammoCases} from './supplies.js';

export const sides=[-1,1];
export function mesh(parent,geo,material,x,y,z){
  const m=new T.Mesh(geo,material);
  m.position.set(x,y,z);parent.add(m);return m;
}
export function point(scene,color,intensity,distance,x,y,z){
  const light=new T.PointLight(color,intensity,distance,1.7);
  light.position.set(x,y,z);scene.add(light);return light;
}

// Both decks fit the existing service lift, the 11 m duct layout and the
// same pressure seals. The upper glass never counts as magnetic steel.
export function deck(scene,id,mounts){
  const garden=id==='05',kit=hullKit(scene,id);
  const {box,solid,steel,pale,dark,gold,ice,black,maps,glow,label,bright}=kit;
  const accent=bright(garden?0x97ffd5:0x81c7ff);
  scene.background=new T.Color(0x020612);
  scene.fog=new T.FogExp2(garden?0x123d36:0x132744,garden?.026:.016);
  scene.add(new T.HemisphereLight(garden?0xdcffe5:0xc8e6ff,0x54708a,1.14));
  const sun=new T.DirectionalLight(0xffddaa,1.5);sun.position.set(2,5,-3);scene.add(sun);
  const sky=orbit(scene,true);
  sky.position.set(14,28,-140);sky.rotation.set(.3,0,-.34);sky.scale.setScalar(.72);
  const reflect=deckReflection(scene,texture);
  const paint=map=>new T.MeshStandardMaterial({map,metalness:.25,roughness:.5});
  const walk=paint(maps.walkway),decking=paint(maps.deck),skin=paint(maps.side);
  solid(0,-.5,-26,22,1,64,null);
  solid(0,13.5,-26,22,1,64,null,garden?'glass':'steel');
  solid(0,6.5,6.5,22,13,1,skin);
  if(garden)solid(0,6.5,-58.5,22,13,1,skin);
  else{
    solid(0,6.5,-58.5,22,13,1,null,'glass');
    for(const s of sides)box(s*6.75,6.5,-58.4,8.5,13,.8,skin);
    box(0,.35,-58.4,5,.7,.8,steel);
    box(0,.72,-58,5,.045,.09,ice);
  }
  for(const s of sides){

    for(let z=4;z>=-56;z-=4){
      box(s*1.5,-.11,z,3,.22,4,decking);
      box(s*3.5,-.11,z,1,.22,4,walk);
      box(s*7.5,-.11,z,7,.22,4,decking);
      box(s*2.9,.01,z,.07,.014,3.72,gold);
      box(s*2.65,.014,z,.11,.014,.76,accent);
      for(let i=0;i<6;i++)box(s*3.88,.017,z+i*.18,.18,.018,.085,black);
      const window=!garden&&[-8,-12,-24,-28,-44,-48].includes(z);
      solid(s*11.5,6.5,z,1,13,4,null,window?'glass':'steel');
      if(!window)for(let y=2;y<13;y+=4)box(s*11.12,y,z,.24,4,4,skin);
      box(s*10.86,6.5,z+2,.28,13,.26,dark);
      box(s*10.72,4.1,z,.1,.08,3.9,accent);
      if(!garden)box(s*5.5,13.1,z,11,.2,4,decking);
    }
    for(const z of [-2,-53]){
      solid(s*6.7,2,z,8.6,4,.75,skin);
      solid(s*8.2,8.5,z,5.6,9,.75,skin);
      box(s*5.46,9,z,.2,8,.8,dark);
      box(s*5.32,8,z,.045,6,.85,accent);
      label(id,s*4.1,2.12,z+.39,3.1,1.55,0,'#e6eee8');
      box(s*3.74,3.52,z+.42,1.8,.06,.12,ice);
    }
  }
  const entrance=shipGate(kit,-2,2.4),exit=shipGate(kit,-53,2.4);
  for(const z of [-2,-53]){
    solid(0,4.73,z,11,1.46,.75,skin);
    solid(0,9.23,z,10.8,7.54,.12,null,'glass');
    box(0,5.52,z,10.8,.12,.85,steel);
    for(const s of sides)box(2.84*s,9.25,z,.12,7.5,.7,dark);
    label(z===-2?(garden?'HYDROPONICS':'SIGNAL ARRAY'):(garden?'ANTENNA LIFT':'OBSERVATION'),0,4.73,z+.39,5.5,.73,0,'#ffcd81');
    glow(0,5,z+.6,7,2,true);
  }
  for(const z of [1,-56]){
    for(const s of sides){
      solid(s*2.7,2,z,.38,4,5,dark);box(s*2.48,2,z,.05,.12,5,accent);
      box(s*1.56,4.05,z,.55,.09,4.9,ice);
    }
    solid(0,4.26,z,5.5,.28,5,skin);
    point(scene,0x9ddaff,35,8,0,3,z);
  }
  const supplies=ammoCases(kit,mounts);
  const vents=ducts(kit,true),anchors=[];
  for(let z=-6;z>=-50;z-=6)for(const y of [1,6,12])for(const x of [-3,0,3])anchors.push(V(x,y,z));
  const nest={position:garden?V(0,12,-27):V(-5.8,12,-33.5),junction:V(0,7,-27),anchors};
  const fill=point(scene,0x9adfff,45,13,0,4,0);
  function gates(dt,open,p,enemy){
    entrance(dt,true,p,enemy);exit(dt,open,p,enemy);
    fill.position.copy(p);fill.position.y=Math.min(12,p.y+2.5);
  }
  return {kit,level:{solids:kit.solids,reflect,vents,nest,supplies,sky},gates,accent};
}

export function consoleUnit(kit,x,z,title){
  const {solid,box,black,dark,ice,gold,steel,label,bright,shade}=kit;
  const light=bright(0xffb656);
  solid(x,1.07,z,1.85,2.14,.74,dark,'terminal');shade(x,z,2.1,1.2);
  box(x,1.61,z+.38,1.64,.88,.04,black);
  label(title,x,1.81,z+.411,1.45,.28,0,'#8affdd');
  for(let i=0;i<19;i++)box(x-.7+i*.077,1.42,z+.41,.05,.06+.21*Math.sin(i*.4)**8,.02,i<14?ice:gold);
  for(const s of sides)box(x+s*.91,1,z+.36,.09,1.93,.12,steel);
  box(x,2.15,z,1.8,.065,.8,light);
  box(x,1,z+.39,1.58,.1,.12,light);
  return {p:V(x,1.6,z+.42),light};
}
