import * as T from 'three';
import {V,box,ring,place,sign} from './art.js';
import {buildTank,buildDepot,buildTruck} from '../tankterrain/models.js';
import {buildHelicopter} from './helicopter.js';

// Preserve the original four indices in parked-vehicle saves.
export const fleet={
  tank:{name:'Vanguard',role:'Balanced',speed:17,delay:.71,armor:1},
  jet:{name:'Fighter',role:'Fast · runway landing'},
  heli:{name:'Lifter',role:'Fly the scout across'},
  scout:{name:'Scout',role:'Drive the bridge',speed:19,delay:.56,armor:1.08},
  bison:{name:'Bison',role:'Heavy armor',speed:16,delay:.84,armor:.56},
  swift:{name:'Swift',role:'Fast · light armor',speed:28,delay:.48,armor:1.22},
  guard:{name:'Bulldog',role:'Heavy armor',speed:16,delay:.84,armor:.56},
  falcon:{name:'Falcon',role:'Hover · vertical landing'}
};
export function parkedTruck(){
  const {root}=buildTruck();
  root.scale.setScalar(1.52);
  return root;
}
export const armorByArea={road:['tank','bison','swift'],fort:['scout','guard']};
export function activeFoe(s,e){
  if(!e.hp||e.area!==s.area)return false;
  if(e.reserve&&!s.scramble)return false;
  // The second patrol stays behind the barrier until the relay opens it.
  return !armorByArea[s.area]||s[s.area+'Open']||e.z>postRows[s.area];
}
export const postRows={road:2750,fort:-2590};
export const falconPad=new V(-17,0,-1716);
export const bridgeStart=-1780,bridgeEnd=-2400;
export function bridgeX(z){
  return -45*T.MathUtils.smoothstep(-z,1780,1910)*T.MathUtils.smoothstep(z,-2400,-2270);
}

// A low viaduct bows west, leaving the direct sling route over open water.
export function crossing(base){
  const steel=0x46575a,paint=0xe8bc59;
  for(let z=bridgeStart;z>bridgeEnd;z-=10){
    const x=bridgeX(z),end=bridgeX(z-10),yaw=Math.atan2(x-end,10);
    const length=Math.hypot(x-end,10);
    const beam=(side,y,w,h,d,color)=>{
      const m=box(base,(x+end)/2+side*Math.cos(yaw),y,z-5-side*Math.sin(yaw),w,h,d,color);
      m.rotation.y=yaw;
    };
    beam(0,-.4,16,1.16,length+.8,0x555d5d);
    beam(0,.2,.16,.025,4.2,0xf6e4b3);
    for(const side of [-1,1]){
      beam(side*6.85,.2,.22,.025,length+.5,paint);
      beam(side*7.65,.56,.56,.8,length+.5,steel);
      beam(side*7.64,1.12,.32,.42,.54,paint);
      if(z%40===0){
        beam(side*5,-6,2.5,10.6,3.6,0x747970);
        beam(side*7.7,3,.26,4.5,.26,steel);
        beam(side*7.7,5.4,.42,.4,.42,0xffda8c);
      }
    }
  }
  for(const z of [-1910,-2230]){
    const x=bridgeX(z);
    for(const side of [-1,1]){
      box(base,x+side*8.4,9,z,1.3,18,2,0x9c4834);
      for(const dir of [-1,1]){
        box(base,x+side*8.4,7,z+dir*17,.23,.23,39,steel).rotation.x=dir*.44;
      }
    }
    box(base,x,15,z,18,1,2,0x9c4834);
    sign(base,x,13.7,z+1.1,11,'WEST SPAN');
  }
}

export function fieldAssets(scene,base,land){
  const tank=(variant,color,x,z)=>{
    const model=buildTank(variant,{color});
    place(scene,model.root,x,land(x,z)+.12,z).rotation.y=Math.PI;
    return model;
  };
  const bison=tank('heavy',0x496779,-7.5,2973);
  const swift=tank('scout',0x53968a,-13,2751);
  const guard=tank('heavy',0x496779,-11,-2589);
  const falcon=buildHelicopter({paintwork:'#556539',trim:0xffdc85,number:'06',code:'F A L C O N'});
  place(scene,falcon.root,-14,1.53,2370).rotation.y=Math.PI;

  const posts={};
  for(const [key,z,label,action] of [
    ['road',postRows.road,'AIRFIELD   /   09','Open the airfield road'],
    ['fort',postRows.fort,'SIGNAL   /   17','Restore the rescue link']
  ]){
    const y=land(17,z);
    const panel=new V(17,y,z);
    box(base,17,y+2.1,z-6,12,4.8,7,0x576561);
    box(base,17,y+4.78,z-6,13,.55,8,0x283e46);
    for(const x of [13,21])box(base,x,y+2.1,z-2.42,2.9,1.6,.16,0x23343b);
    box(base,17,y+1.6,z-2.41,2.4,3.5,.18,0x2a3131);
    sign(base,17,y+4.6,z-1.8,9,label);
    box(base,17,y+.7,z,1.9,1.5,1.1,0x273137);
    box(base,17,y+1.5,z,.95,.58,.38,0x83ffde,true);
    for(let i=0;i<3;i++){
      box(base,22,y+7,z-7+i*.54,.14,14,.14,0xb64223);
      box(base,22,y+13.8-i*2,z-6.5,2.6,.18,.18,0xefc689);
    }
    const lamp=ring(scene,17,y+.16,z,3.3,0xffc251,.26);
    lamp.rotation.x=-Math.PI/2;
    const barrier=new T.Group();scene.add(barrier);
    const stop=land(0,z-17);
    for(const side of [-1,1]){
      box(base,side*9,stop+1.9,z-17,1.3,3.8,1.2,0x444d4b);
      box(base,side*9,stop+3.9,z-17,1.45,.38,1.38,0xffb851,true);
    }
    for(let i=-7;i<=7;i++)box(barrier,i*1.1,stop+1.65,z-17,1.1,.75,.35,i%2?0xe55331:0xf1dac0);
    sign(barrier,0,stop+3.15,z-16.5,6,'STOP');
    const west=new V(-22,land(-22,z-11),z-11);
    const item=key==='road'?'Gate pass':'Radio battery';
    const depot=buildDepot();
    place(base,depot.root,west.x,west.y,west.z-6);
    for(const dir of [-1,1])box(base,west.x+dir*3.5,west.y+1.95,west.z-2.12,.21,4,.21,0x435356);
    sign(base,west.x,west.y+4,west.z-2,8,key==='road'?'DISPATCH':'POWER');
    box(base,west.x,west.y+.6,west.z,2.1,1.2,1.1,0x34474b);
    box(base,west.x,west.y+1.23,west.z,2.2,.1,1.2,0xf7b34d);
    const supply=new T.Group();
    place(scene,supply,west.x,west.y,west.z);
    box(supply,0,1.78,0,1.2,.9,.65,0x1f363e);
    box(supply,0,1.8,.35,.7,.42,.06,0xffe080,true);
    ring(supply,0,.18,0,3.3,0xffc251,.26).rotation.x=-Math.PI/2;
    posts[key]={panel,lamp,barrier,action,west,item,supply};
  }
  return {bison,swift,guard,falcon,posts};
}
