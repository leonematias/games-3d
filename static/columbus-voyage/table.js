import * as T from 'three';
import {group,solid,block,finish,brass,inscription,vessel,dugout,paddle,island,sea,cask,evidence,flag,sheet,press} from './models.js';

export function voyageTable(scene) {
  const table=group();scene.add(table);
  const grain=new T.TextureLoader().load('../nuclear-tank-mobile/assets/textures/wood_floor.jpg');
  grain.colorSpace=T.SRGBColorSpace;
  const timber=finish('#a87a50',{map:grain});
  block(table,[8.2,.38,6.2],timber,0,-.4,.72);
  block(table,[8.06,.08,6.04],brass,0,-.21,.72);
  block(table,[8,.11,6],finish('#244749'),0,-.13,.72);
  const water=sea();water.position.z=-.25;water.receiveShadow=true;table.add(water);
  for(const side of [-1,1]){
    block(table,[.09,.08,4.06],brass,side*3.79,.02,-.25);
    block(table,[7.66,.08,.08],brass,0,.02,-.25+side*2.00);
  }

  const tray=group();table.add(tray);
  const cache=new Map();
  const ships=[];
  const makeShip=vessel();
  for(let i=0;i<3;i++){
    const root=makeShip.root.clone(true);
    // Clones share the hull buffers, but each yard carries its own sail pose.
    const cloth=[];
    root.traverse(part=>{if(part.isMesh&&part.geometry.type==='PlaneGeometry')cloth.push(part);});
    ships.push({root,cloth});
  }
  function item(key,make,x,y,z,scale=1,angle=0){
    if(!cache.has(key))cache.set(key,make());
    const model=cache.get(key);tray.add(model);
    model.position.set(x,y,z);model.scale.setScalar(scale);model.rotation.y=angle;
    return model;
  }
  function boat(i,x,z,scale=.12,angle=1.08,fold=1){
    const {root,cloth}=ships[i];
    tray.add(root);root.position.set(x,.25,z);root.scale.setScalar(scale);root.rotation.y=angle;
    for(const sail of cloth)sail.scale.y=fold;
    return root;
  }
  function coast(x,z,size=1,pair=true){
    return item(pair?'palms':'palm',()=>island(pair),x,.03,z,size);
  }
  function canoe(x,z,scale=.8,angle=.95){
    return item('canoe',dugout,x,.1,z,scale,angle);
  }
  function tag(text,x,z,w=2){
    return item('tag:'+text,()=>sheet(text,w,.68),x,.16,z);
  }
  function route(id,points,color='#f8d483'){
    return item('route:'+id,()=>{
      const g=group(),path=points.map(([x,z])=>new T.Vector3(x,.14,z));
      for(let i=1;i<path.length;i++){
        const curve=new T.LineCurve3(path[i-1],path[i]);
        solid(g,new T.TubeGeometry(curve,2,.032,7,false),finish(color));
      }
      return g;
    },0,0,0);
  }
  function chart(){
    item('chart',()=>sheet('',7.45,3.93),0,.09,-.25);
  }
  function compass(){
    return item('compass',()=>{
      const g=group();solid(g,new T.CylinderGeometry(.52,.49,.095,48),brass);
      const disk=solid(g,new T.CylinderGeometry(.44,.44,.022,48),finish('#f4dfac'),0,.059,0);
      const hand=solid(g,new T.ConeGeometry(.09,.62,4),finish('#922f27'),0,.09,0);
      hand.rotation.x=-Math.PI/2;disk.receiveShadow=true;return g;
    },2.6,.21,-.95);
  }
  let activeBoat, destination, start, started, sway;
  function show(page, n, animate=false){
    const old=activeBoat?.position.clone();
    tray.clear();activeBoat=null;sway=null;
    const stage=page.scene;
    if(stage==='channel'){
      coast(2.1,-1.2,.9);coast(-2.85,-1.3,.63,false);
      for(const [x,z] of [[-.75,-.85],[-1.1,-1.28],[.02,.93],[.45,1.25]]){
        item('rock'+x,()=>{const g=group();solid(g,new T.DodecahedronGeometry(.24),finish('#a79a80'));
          const foam=solid(g,new T.TorusGeometry(.25,.026,6,20,4.6),finish('#f8f5de'));foam.rotation.x=Math.PI/2;foam.position.y=.045;return g;},x,.02,z,.95);
      }
      route('tide',[[1.12,-.74],[1.49,-.56],[2.0,-.44],[2.62,-.48],[3.04,-.66]],'#99704d');
      activeBoat=canoe([-2,-.35,1.42,1.95][n],[.68,.09,-.65,-.92][n],.62,-1.05);
      item('paddle',paddle,activeBoat.position.x+.22,.28,activeBoat.position.z,.58,.45);
    }else if(stage==='harbor'){
      item('quay',()=>{
        const g=group();
        block(g,[2.0,.30,.68],timber,0,0,0);
        for(const x of [-.83,-.27,.27,.83])block(g,[.11,.53,.11],timber,x,.04,.34);
        return g;
      },2.65,.14,-1.55);
      boat(1,-2.35,-.55,.074,1.25);boat(2,-1.67,-1.52,.064,1.37);
      activeBoat=boat(0,n===3?-.82:.1,.03,.144,n?1.15:-.8);
      if(n>=2)item('banner',flag,.1,1.94,.03,.47);
      const barrelX=n===3?-.69:2.60, barrelZ=n===3?.04:-1.51;
      item('cask',cask,barrelX,n===3?.38:.54,barrelZ,n===3?.48:.73,.28);
      if(n===3)for(const side of [-1,1])item('chock'+side,()=>{const g=group();block(g,[.39,.11,.08],timber,0,0,0);return g;},barrelX,.29,barrelZ+side*.14);
    }else if(stage==='repair'){
      coast(2.42,-1.27,1.04);
      activeBoat=boat(0,n<2?-1.3:1,n===3?.26:-.15,.15,n===3?2.3:1.12);
      if(n>=1)item('rudder',()=>{const g=group();block(g,[.12,1.03,.46],timber,0,.1,0);block(g,[.14,.09,.48],brass,0,.32,0);return g;},activeBoat.position.x+1.15,.55,.7,.9,1.12);
      if(n===3)route('bend',[[-2,.75],[-1,.7],[-.1,.29],[.7,-.36]]);
    }else if(stage==='reckoning'){
      chart();activeBoat=boat(0,n>=2?-.85:.5,-.38,.126,1.28);
      activeBoat.position.y=.47;
      if(n>=1)compass();
      if(n>=2)route('estimate',[[2.55,.58],[.65,.38],[-.8,.24]]);
      if(n===3)item('estimate ring',()=>{
        const g=group(),ring=solid(g,new T.TorusGeometry(.71,.035,8,64),brass);ring.rotation.x=Math.PI/2;return g;
      },-.87,.22,-.14,1.1);
    }else if(stage==='evidence'){
      activeBoat=boat(0,n===3?-.96:-1.25,-.21,.13);
      boat(1,1.76,-.86,.094,.93);
      item('cut wood',()=>evidence('cuts'),-.88,n?.5:.14,.99,n?1.18:.82,n?.25:-.28);
      item('cane',()=>evidence('cane'),.98,.13,1.1,.74);
      if(n>=2)item('branch',()=>evidence('branch'),1.82,.42,-.82,.66);
      if(n===3)tag('Horizon',-2.65,-1.68,1.52);
    }else if(stage==='night'){
      activeBoat=boat(0,.1,.55,.15,1.04,n===3?.28:1);boat(1,1.95,-1.01,.075,1.2,n===3?.28:1);
      if(n===1)tag('?',-2.3,-.7,.8);
      if(n>=2)coast(-2.2,-1.38,n===3?.95:.61);
      water.material.color.set(n===3?'#f7ddb0':'#586e9a');
    }else if(stage==='names'){
      coast(-1.45,-.8,1.29);activeBoat=boat(0,2.12,-.82,.105);
      canoe(-1.32,.38,.47,1.37);
      if(n>=1)tag('Guanahaní',-1.5,1.14,2.55);
      if(n>=2)item('banner',flag,-.55,.26,-.53);
      if(n>=3)tag('San Salvador',1.44,1.14,2.55);
    }else if(stage==='exchange'){
      activeBoat=boat(0,1.12,-.52,.155);canoe(n===3?-1.94:-1.27,.63,n?.77:.55,1.02);
      if(n>=2)item('cotton',()=>{
        const g=group();
        for(let i=0;i<3;i++){
          const pts=Array.from({length:48},(_,j)=>new T.Vector3((j/47-.5)*1.6,.042*Math.sin(j*.48+i*2.1),.042*Math.cos(j*.48+i*2.1)));
          solid(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts),48,.036,6),finish('#ffebc6'));
        }return g;
      },.89,.52,-.42,1,.35);
      item('beads',()=>{
        const g=group();for(let i=0;i<9;i++)solid(g,new T.SphereGeometry(.072,12,8),finish(i%2?'#166ba4':'#83b5cb'),Math.cos(i*.7)*.22,.02,Math.sin(i*.7)*.15);
        return g;
      },n===3?-1.94:1.44,n===3?.25:.52,n===3?.57:-.74);
    }else if(stage==='absence'){
      coast(2.12,.37,1);canoe(1.8,.85,.62,1.16);
      activeBoat=boat(0,n>=2?-2.55:-.7,-1.02,n>=2?.075:.115);
      if(n>=1)route('outward',[[.92,.28],[-.24,-.34],[-1.12,-.69],[-2,-1.01]]);
      if(n>=2)tag('Cuba',-2.27,-1.77,1.4);
      if(n===3)item('paddle',paddle,1.71,.31,1.17,.82,.92);
    }else{
      chart();item('press',press,.95,.17,-.65,1.15);
      if(n>=1)tag('Caribbean',-1.92,-.94,2.35);
      if(n>=2){tag('1493',1.72,.94,1.45);tag('1493 ',.16,.81,1.45);}
      if(n===3)canoe(-1.89,.42,.71,1.12);
    }
    if(stage!=='night')water.material.color.set('#ffffff');
    destination=activeBoat?.position.clone();
    start=animate&&old?old:destination;
    started=performance.now();
  }
  function reject(i){sway={sign:i?1:-1,time:performance.now()};}
  function tick(time, reduced){
    if(!activeBoat)return;
    const t=reduced?1:Math.min(1,(time-started)/560);
    activeBoat.position.lerpVectors(start,destination,1-(1-t)**3);
    const motion=sway?Math.max(0,1-(time-sway.time)/520):0;
    activeBoat.rotation.z=reduced?0:.009*Math.sin(time*.0014)+motion*.085*(sway?.sign??0);
  }
  return {table,show,tick,reject};
}
