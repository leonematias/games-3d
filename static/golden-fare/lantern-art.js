import * as T from 'three';
import {box,mesh,rail,batchStudioPaint} from './mesh-parts.js';
import {canvasTexture} from './city.js';
import {backlotStreet} from './studio-streets.js';
import {studioFrontArt} from './studio-decor.js';
import {avenues,lanes,buildings,island} from './lantern-key.js';

export function workshop(group){
  const finishes=new Map();
  function paint(color){
    if(typeof color!=='string')return color;
    if(!finishes.has(color))finishes.set(color,new T.MeshLambertMaterial({color}));
    return finishes.get(color);
  }
  function block(x,y,z,w,h,d,color){return box(group,paint(color),x,y,z,w,h,d);}
  function tube(x,y,z,top,base,h,color,n=24){
    return mesh(group,new T.CylinderGeometry(top,base,h,n),paint(color),x,y,z);
  }
  function strut(a,b,r,color){return rail(group,paint(color),a,b,r);}
  function sign(words,x,y,z,w,h,bg='#173c41',fg='#ffedc5'){
    const tex=canvasTexture(768,160,c=>{
      c.fillStyle=bg;c.fillRect(0,0,768,160);c.strokeStyle=fg;c.lineWidth=3;c.strokeRect(9,9,750,142);
      c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.font='bold 85px Georgia';c.fillText(words,384,78,720);
    });
    return mesh(group,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}),x,y,z);
  }
  return {block,tube,strut,sign,paint};
}
export function patterned(kind,base){
  const tex=canvasTexture(256,256,c=>{
    c.fillStyle=base;c.fillRect(0,0,256,256);
    let seed=37;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    for(let i=0;i<5500;i++){
      c.fillStyle=i%2?'rgba(253,234,206,.14)':'rgba(22,33,36,.14)';
      c.fillRect(rand()*256,rand()*256,kind==='terrazzo'?3:1.4,kind==='boards'?5:1.9);
    }
    c.fillStyle='rgba(24,29,31,.30)';
    if(kind==='brick'||kind==='boards')for(let row=0;row<8;row++){
      c.fillRect(0,row*32,256,2);
      for(let col=-1;col<3;col++)c.fillRect(col*128+(row%2)*64,row*32,2,32);
    }
    if(kind==='ribbed')for(let x=0;x<256;x+=12){c.fillRect(x,0,2,256);c.fillStyle='rgba(28,34,37,.22)';}
    if(kind==='carpet')for(let y=0;y<256;y+=4)c.fillRect(0,y,256,1);
  });
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(3,2);tex.anisotropy=4;
  return new T.MeshLambertMaterial({map:tex});
}

// Trade emblems on either end of each studio's illuminated sign.
const studioMarks={
  radio:'M-8 -12 Q-8 -20 0 -20 Q8 -20 8 -12 V0 Q8 8 0 8 Q-8 8 -8 0 Z M-14 -1 A14 14 0 0 0 14 -1 M0 13 V21 M-8 21 H8',
  wardrobe:'M-5 -13 A5 5 0 1 1 3 -9 Q0 -7 0 -3 L21 11 Q24 14 20 15 H-20 Q-24 14 -21 11 L0 -3',
  foley:'M-20 -3 V3 M-13 -10 V10 M-6 -17 V17 M1 -8 V8 M8 -20 V20 M15 -10 V10 M22 -3 V3',
  pictures:'M-19 -4 H19 V16 H-19 Z M-19 -4 L-21 -13 L15 -21 L17 -12 Z M-12 -7 L-7 -16 M0 -10 L5 -19 M-10 4 H10',
  archive:'M19 0 A19 19 0 1 1 -19 0 A19 19 0 1 1 19 0 Z M-4 -9 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M-12 6 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M4 6 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0'
};
function marqueeFace(site){
  const map=canvasTexture(768,128,c=>{
    c.fillStyle='#fff0ca';c.fillRect(0,0,768,128);
    c.fillStyle='#182f32';c.textAlign='center';c.textBaseline='middle';
    c.font='bold 58px Georgia';c.fillText(site.name.toUpperCase(),384,65,544);
    const mark=new Path2D(studioMarks[site.id]);
    for(const x of [48,720]){
      c.save();c.translate(x,64);
      c.fillStyle=site.color;c.fillRect(-35,-51,70,102);
      c.strokeStyle='#ffefc8';c.lineWidth=3;c.lineJoin='round';c.lineCap='round';c.stroke(mark);
      c.restore();
    }
  });
  return new T.MeshBasicMaterial({map});
}

export function buildLanternKey(scene,world){
  const group=new T.Group();group.name='Lantern Key backlot';scene.add(group);
  const tools=workshop(group),{block,tube,strut,sign}=tools;
  const steel='#48636a',cream='#f1ddbb',brass='#dbab5e';
  const asphaltMap=new T.TextureLoader().load('/games-3d/static/golden-fare/assets/road-surface.webp');
  asphaltMap.colorSpace=T.SRGBColorSpace;asphaltMap.anisotropy=8;asphaltMap.wrapS=asphaltMap.wrapT=T.RepeatWrapping;
  const asphalt=new T.MeshLambertMaterial({map:asphaltMap,color:'#c1bdba'});
  // The backlot is batched in city coordinates. Keep aggregate and tire marks metre-scaled across the causeway.
  asphalt.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vMapUv=position.xz*.0625;');
  };
  const mid=(island.east+island.west)/2;
  block(mid,-1.47,0,island.east-island.west,2.96,172,'#b5a189');
  block(-215,-.67,0,122,1.32,18.8,'#9b9283');
  for(const z of [-9,9]){
    block(-215,.65,z,122,.19,.18,steel);
    for(let x=-272;x<-154;x+=8)block(x,.38,z,.20,.83,.20,steel);
  }
  for(let x=-256;x<-154;x+=28)block(x,-2.22,0,1.6,3,17,steel);
  block(-214,.002,0,120,.055,16.3,asphalt);
  for(const z of lanes)block(mid,.028,z,234,.04,17.4,asphalt);
  for(const x of avenues){
    for(const z of [-36,36])block(x,.028,z,17.4,.04,54.6,asphalt);
    for(let z=-69;z<72;z+=9)if(Math.abs(z)>10&&Math.abs(z)<63)block(x,.058,z,.14,.016,3.8,cream);
  }
  for(const z of lanes)for(let x=-501;x< (z===0?-155:-286);x+=9){
    if(avenues.every(v=>Math.abs(v-x)>10))block(x,.066,z,3.5,.016,.14,cream);
  }
  const bulbGeometry=new T.SphereGeometry(.09,8,4);
  const bulbMaterial=new T.MeshBasicMaterial({color:'#ffe7a0'});
  for(const b of buildings){
    const {x,z,index:i,color}=b,h=[12,10,13,16,11][i],front=z+19.5;
    const facade=patterned(['brick','boards','ribbed','ribbed','brick'][i],color);
    block(x,.10,z,50,.18,49,'#c6b49c');
    block(x,h/2+.18,z,44,h,39,facade);
    world.solids.push({x,z,w:44,d:39,kind:'building'});
    block(x,h+.26,z,45,.36,40,cream);
    for(let j=-2;j<=2;j++){
      if(!j)continue;
      block(x+j*8,4.1,front+.13,5.6,3.7,.22,'#315259');
      for(const offset of [-2.8,0,2.8])block(x+j*8+offset,4.1,front+.28,.13,3.86,.16,cream);
      block(x+j*8,4.1,front+.27,5.7,.13,.12,cream);
    }
    block(x,1.65,front+.18,3.5,3.25,.32,steel);
    for(const side of [-1,1]){block(x+side*.84,1.94,front+.36,1.35,1.66,.09,'#94b6b0');block(x+side*.24,1.12,front+.45,.10,.58,.14,brass);}
    // The canopy faces approaching cabs. The smaller plaque is visible from
    // underneath it on the last few steps to the door.
    const face=marqueeFace(b);
    block(x,3.72,front+1.48,9,.24,3.16,brass);
    block(x,4.45,front+2.82,8.75,1.35,.4,steel);
    mesh(group,new T.PlaneGeometry(8.58,1.18),face,x,4.46,front+3.03);
    mesh(group,new T.PlaneGeometry(1.2,.20),face,x+.80,2.97,front+.38);
    block(x,5.17,front+2.82,8.98,.13,.53,brass);
    for(let n=-2;n<=2;n++){
      const finHeight=.7-Math.abs(n)*.21;
      block(x+n*.46,5.22+finHeight/2,front+2.74,.40,finHeight,.32,brass);
    }
    for(let n=-8;n<=8;n++){
      const bulb=mesh(group,bulbGeometry,bulbMaterial,x+n*.50,3.64,front+3.07);
      bulb.scale.y=.78;
    }
    sign(b.name.toUpperCase(),x,h-2,front+.26,22,2.9,color);
    if(i===2||i===3)for(const o of [-14,-5,4,13]){
      block(x+o,h+1,z,8.4,.32,37,'#80949a').rotation.z=.20;
      block(x+o+4,h+.66,z,.20,1.2,37,'#66838a');
    }
    if(i===0){
      for(const side of [-1,1])strut([x+side*2,h,z],[x,h+14,z],.13,steel);
      for(let y=2;y<=12;y+=2)block(x,h+y,z,4*(1-y/15),.12,.22,cream);
      tube(x,h+14,z,.28,.28,.5,'#f9a04d');
    }
    if(i===1)for(let n=-2;n<=2;n++)block(x+n*8,6.5,front+.9,5.9,.22,2.1,brass).rotation.x=.18;
    if(i===4)for(const offset of [-18,-9,-2.3,2.3,9,18])block(x+offset,5.6,front+.3,.62,11,.7,cream);
    studioFrontArt(group,tools,b);
    world.walkRoutes.push({axis:'x',x,z:front+3,span:34,ground:.20,sideRoom:.14,offset:i*4,speed:1.15});
    if(b.id==='pictures'||b.id==='archive'){
      world.walkRoutes.push({axis:'x',x,z:z-22.45,span:33,ground:.20,sideRoom:.14,offset:11+i*2,speed:1.08});
    }
  }
  const towerX=-396,towerZ=36;
  for(const a of [-1,1])for(const b of [-1,1]){
    strut([towerX+a*5,0,towerZ+b*5],[towerX+a*3.2,17,towerZ+b*3.2],.28,steel);
    strut([towerX+a*4.9,2,towerZ+b*4.9],[towerX-a*3.6,13,towerZ+b*3.6],.13,steel);
  }
  tube(towerX,19,towerZ,6.3,6.3,7,'#a36449',36);
  tube(towerX,23.5,towerZ,.32,7,2.3,steel,36);
  for(const y of [16,18.6,21.8])tube(towerX,y,towerZ,6.43,6.43,.14,cream,36);
  sign('LANTERN',towerX,19.3,towerZ+6.38,9,2,'#814631');
  world.solids.push({x:towerX,z:towerZ,w:11,d:11,kind:'building'});
  for(const x of [-161,-267]){
    for(const z of [-9.9,9.9])block(x,4.5,z,.72,9,.72,steel);
    block(x,8.6,0,.68,1.15,20.4,brass);
    sign('LANTERN KEY',x+.38,8.64,0,14,1.42).rotation.y=Math.PI/2;
  }
  const grove=backlotStreet(group,world,tools);
  batchStudioPaint(group);group.add(grove);
  return group;
}
