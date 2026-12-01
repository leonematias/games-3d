import * as T from 'three';
import {mergeGeometries} from '../destructable-meshes/vendor/BufferGeometryUtils.js';
import {deliveryLettering,reeferUnit} from './delivery-lettering.js';
import {canvasTexture} from './city.js';

const enamel=new T.MeshPhysicalMaterial({color:'#ffb012',metalness:.38,roughness:.3,clearcoat:1,clearcoatRoughness:.16});
export function glazing(){
  return new T.MeshPhysicalMaterial({color:0x465d60,metalness:.14,roughness:.125,transparent:true,opacity:.49,
    clearcoat:.92,clearcoatRoughness:.075,envMapIntensity:.92,depthWrite:false,side:T.FrontSide});
}
function rounded(w,h,d,r=.035){
  const s=new T.Shape(),x=-w/2,y=-h/2,b=Math.min(r,h*.37,w*.25);
  s.moveTo(x+b,y);s.lineTo(-x-b,y);s.quadraticCurveTo(-x,y,-x,y+b);s.lineTo(-x,-y-b);
  s.quadraticCurveTo(-x,-y,-x-b,-y);s.lineTo(x+b,-y);s.quadraticCurveTo(x,-y,x,-y-b);
  s.lineTo(x,y+b);s.quadraticCurveTo(x,y,x+b,y);
  const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSegments:2,bevelSize:b*.23,bevelThickness:b*.23,curveSegments:3});g.translate(0,0,-d/2);return g;
}
const black=new T.MeshStandardMaterial({color:0x222723,roughness:.67}),alloy=new T.MeshStandardMaterial({color:0xa4aaa6,metalness:.82,roughness:.24});
function add(parent,g,m,x,y,z){
  const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
export function driverParts(compact=false,mirrorZ=-.75){
  const group=new T.Group(),skin=new T.MeshStandardMaterial({color:0x99765e,roughness:.9}),cloth=new T.MeshStandardMaterial({color:0x3a4443,roughness:.94});
  function oval(x,y,z,a,b,c,m){const o=add(group,new T.SphereGeometry(1,12,9),m,x,y,z);o.scale.set(a,b,c);o.userData.occupant=true;}
  const lift=compact?-.12:0;
  oval(-.38,1.00+lift,-.23,.21,.24,.135,cloth);oval(-.38,1.28+lift,-.27,.10,.139,.104,skin);
  oval(-.38,1.349+lift,-.257,.103,.083,.106,black);
  for(const side of [-1,1]){
    const rest=add(group,rounded(.236,.172,.115),cloth,side*.38,1.225+lift,-.05);rest.rotation.x=.12;
    
    add(group,rounded(.225,.145,.1),cloth,side*.4,1.16+lift,.81);
  }
  add(group,rounded(.215,.067,.035,.018),black,0,1.38+lift,mirrorZ);
  return group;
}
function sampledPanel(body,part,side,texture,y0,y1,z0,z1){
  const pos=[],uv=[],indices=[],ray=new T.Raycaster(),dir=new T.Vector3(-side,0,0);
  for(let j=0;j<=4;j++)for(let i=0;i<=30;i++){
    const t=i/30,f=j/4,z=z0+(z1-z0)*t,y=y0+(y1-y0)*f;
    ray.set(new T.Vector3(side*1.65,y,z),dir);
    const h=ray.intersectObject(part,false)[0];pos.push((h?h.point.x:side*.86)+side*.004,y,z);uv.push(side>0?1-t:t,f);
    if(j&&i){const n=j*31+i;indices.push(n-32,n-31,n,n-32,n,n-1);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
  const panel=new T.Mesh(g,new T.MeshLambertMaterial({map:texture,transparent:true,alphaTest:.18,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
  panel.name='Door livery';body.add(panel);
}
export function finishTaxi(body){
  const paint=body.getObjectByName('Paint'),glass=body.getObjectByName('Glass');
  paint.material=enamel;glass.material=glazing();glass.castShadow=false;body.updateMatrixWorld(true);
  const upholstery=body.getObjectByName('Upholstery');upholstery.material.color.set('#514f49');
  body.add(driverParts());
  const livery=canvasTexture(1024,224,c=>{
    c.clearRect(0,0,1024,224);c.fillStyle='#201e19';
    for(let x=0;x<22;x++)for(let y=0;y<2;y++)if((x+y)%2===0)c.fillRect(x*1024/22,y*30,1024/22,30);
    c.fillRect(0,63,1024,2);c.textAlign='center';c.font='bold 42px Georgia';c.fillText('SAN PALOMA',513,112);
    c.font='bold 52px Georgia';c.fillText('CAB CO.',513,164);c.font='bold 15px sans-serif';c.fillText('L I C E N S E D    T A X I C A B',513,187);
    c.font='bold 34px sans-serif';c.fillText('018',905,98);
  });
  for(const side of [-1,1])sampledPanel(body,paint,side,livery,.58,1.01,-1.03,1.04);
  // Fit the heating elements to the actual rear glass slope and curvature.
  const strips=[],ray=new T.Raycaster(),dir=new T.Vector3(0,0,-1);
  for(let j=0;j<8;j++){let last=null;for(let k=0;k<=26;k++){
    ray.set(new T.Vector3(-.66+k*.051,1.13+j*.042,2),dir);
    const hit=ray.intersectObject(glass,false)[0];
    if(!hit||hit.point.z<.45){last=null;continue;}
    const point=hit.point.clone();point.z+=.003;if(last)strips.push(last,point);last=point;
  }}
  body.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(strips),new T.LineBasicMaterial({color:0x513d2e,transparent:true,opacity:.38,depthWrite:false})));
  const lamp=new T.Shape();lamp.moveTo(-.37,0);lamp.quadraticCurveTo(-.40,.01,-.365,.06);lamp.lineTo(-.29,.19);
  lamp.quadraticCurveTo(-.28,.205,-.24,.205);lamp.lineTo(.24,.205);lamp.quadraticCurveTo(.28,.205,.29,.19);
  lamp.lineTo(.365,.06);lamp.quadraticCurveTo(.40,.01,.37,0);lamp.closePath();
  add(body,rounded(.8,.052,.35),black,0,1.588,.10);
  const shell=new T.ExtrudeGeometry(lamp,{depth:.265,bevelEnabled:true,bevelThickness:.014,bevelSize:.014,bevelSegments:3});
  const lampLens=new T.MeshPhysicalMaterial({color:0xffdb8c,emissive:0xa46926,emissiveIntensity:.22,roughness:.32,clearcoat:.6});
  add(body,shell,lampLens,0,1.615,-.032);
  function signLetters(word,color){
    return canvasTexture(384,96,c=>{
      c.fillStyle=color;c.textAlign='center';c.font='900 82px Helvetica';
      c.fillText(word,192,78,354);
    });
  }
  const taxiLetters=signLetters('TAXI','#211e17'),hiredLetters=signLetters('HIRED','#fff0c8');
  const lettering=new T.MeshBasicMaterial({map:taxiLetters,transparent:true,alphaTest:.15});
  for(const sign of [-1,1])add(body,new T.PlaneGeometry(.57,.152),lettering,0,1.72,sign>0?.25:-.049).rotation.y=sign>0?0:Math.PI;
  function setHired(hired){
    lettering.map=hired?hiredLetters:taxiLetters;
    lampLens.color.setHex(hired?0x234036:0xffdb8c);
    lampLens.emissiveIntensity=hired?0:.22;
  }
  const plate=new T.Mesh(platePair('cab'),plateMaterial('GF 018'));body.add(plate);
  const rider=new T.Group();
  rider.name='Cab passenger';rider.visible=false;body.add(rider);
  return {rider,setHired};
}
function plateMaterial(number){
  const texture=canvasTexture(384,140,c=>{
    c.fillStyle='#faf2db';c.fillRect(0,0,384,140);c.strokeStyle='#596363';c.lineWidth=7;c.strokeRect(4,4,376,132);
    c.textAlign='center';c.fillStyle='#9b3e31';c.font='italic bold 21px Georgia';c.fillText('San Paloma',192,23);
    c.fillStyle='#172c41';c.font='bold 96px monospace';c.fillText(number,192,106,345);
    c.font='bold 12px sans-serif';c.fillText('S A N   P A L O M A',192,125);c.fillStyle='#8a8982';
    for(const x of [23,361])for(const y of [17,123]){c.beginPath();c.arc(x,y,4,0,7);c.fill();}
  });
  return new T.MeshStandardMaterial({map:texture,roughness:.42,metalness:.06});
}
function platePair(type){
  const van=type==='van',suv=type==='suv'||type==='hatch',hatch=type==='hatch',sedan=type==='sedan';
  const sy=hatch?.90:sedan?.975:1,sz=hatch?.91:sedan?1.035:1;
  const front=new T.PlaneGeometry(.345,.135),rear=new T.PlaneGeometry(.425,.151);
  front.rotateY(Math.PI);front.translate(0,(van?.757:suv?.766:.711)*sy,-(van?2.544:suv?2.246:2.296)*sz-.008);
  const end=(van?2.422:suv?2.127:2.176)*sz;
  rear.translate(0,(van?.647:suv?.657:.627)*sy,end-(hatch?.16*Math.min(1,Math.max(0,(end-1.12)/.93)):0)+.011);
  const pair=mergeGeometries([front,rear]);front.dispose();rear.dispose();return pair;
}
// Mesh the rim barrel, spokes and lug bolts into one wheel face.
export function wheelFace(radius,count){
  const pieces=[];
  function metal(g,color){
    if(g.index)g=g.toNonIndexed();
    g.deleteAttribute('uv');const c=new T.Color(color),attr=new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3),3);
    for(let i=0;i<attr.count;i++)attr.setXYZ(i,c.r,c.g,c.b);g.setAttribute('color',attr);pieces.push(g);
  }
  function disc(r,depth,x,col,y=0,z=0,segments=32){
    const g=new T.CylinderGeometry(r,r,depth,segments);g.rotateZ(-Math.PI/2);g.translate(x,y,z);metal(g,col);
  }
  disc(radius,.008,0,'#404543');disc(radius*.86,.008,.006,'#252b2a');
  const ring=new T.TorusGeometry(radius*.95,radius*.044,6,40);ring.rotateY(Math.PI/2);ring.translate(.009,0,0);metal(ring,'#c9c9bc');
  for(let i=0;i<count;i++){
    const a=i*2*Math.PI/count,g=new T.BoxGeometry(.019,radius*.72,radius*.135);
    g.rotateX(.14);g.translate(.014,radius*.56,0);g.rotateX(a);metal(g,'#b7b9b2');
  }
  disc(radius*.32,.026,.021,'#9eaaa7');
  for(let i=0;i<5;i++){const a=i*2*Math.PI/5;disc(radius*.047,.012,.037,'#555b5b',Math.sin(a)*radius*.22,Math.cos(a)*radius*.22,6);}
  const g=mergeGeometries(pieces);pieces.forEach(p=>p.dispose());
  return new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,metalness:.76,roughness:.28}));
}
function opaqueMaterial(){
  const m=new T.MeshPhysicalMaterial({vertexColors:true,side:T.DoubleSide,clearcoat:.68,clearcoatRoughness:.2});
  m.onBeforeCompile=s=>{
    s.vertexShader='attribute vec3 finish; attribute float stopLamp; varying vec3 bodyFinish;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n bodyFinish=finish; if(finish.z>.19)bodyFinish.z+=stopLamp*.85;');
    s.fragmentShader='varying vec3 bodyFinish;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>','float roughnessFactor=bodyFinish.x;').replace('#include <metalnessmap_fragment>','float metalnessFactor=bodyFinish.y;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*bodyFinish.z;');
  };return m;
}
function piece(o,color,finish){
  const source=o.geometry.clone().applyMatrix4(o.matrixWorld),g=source.index?source.toNonIndexed():source;
  if(source!==g)source.dispose();
  const n=g.attributes.position.count,colors=g.attributes.color??new T.Float32BufferAttribute(new Float32Array(n*3),3);
  const tint=color?new T.Color(color):o.material.color;
  if(color||!g.attributes.color)for(let i=0;i<n;i++)colors.setXYZ(i,tint.r,tint.g,tint.b);
  g.setAttribute('color',colors);const surface=new T.Float32BufferAttribute(new Float32Array(n*3),3);
  for(let i=0;i<n;i++)surface.setXYZ(i,...finish);
  g.setAttribute('finish',surface);g.deleteAttribute('uv');return g;
}
export function fleetModel(scene,asset,color,capacity,type,number){
  const compact=type==='hatch';
  const interior=driverParts(compact);
  if(type==='courier'){
    // The delivery cab sits over the front axle. The mesh already contains its seats.
    for(const child of [...interior.children])if(!child.userData.occupant)interior.remove(child);
    interior.position.set(-.08,.41,-1.04);
  }
  asset.updateMatrixWorld(true);interior.updateMatrixWorld(true);
  const parts=[],windows=[],wheelParts=[],driver=[];const axles=[];
  if(type==='courier'){
    const unit=reeferUnit(rounded);unit.updateMatrixWorld(true);
    unit.traverse(o=>{if(o.isMesh)parts.push(piece(o,null,[.56,.13,0]));});
  }
  asset.traverse(o=>{
    if(!o.isMesh)return;
    if(o.name.startsWith('Wheel')){
      axles.push(o.position.clone());
      if(o.name==='Wheel_1_-1'){
        const g=o.geometry.clone();g.computeBoundingBox();
        if(type==='courier'){
          const wheel=g.toNonIndexed();wheel.deleteAttribute('uv');wheelParts.push(wheel);g.dispose();return;
        }
        const rim=wheelFace((g.boundingBox.max.y-g.boundingBox.min.y)*.305,compact?5:7);
        rim.geometry.translate(g.boundingBox.max.x+.002,0,0);
        const wheel=g.toNonIndexed();wheel.deleteAttribute('uv');wheelParts.push(mergeGeometries([wheel,rim.geometry]));
        wheel.dispose();rim.geometry.dispose();rim.material.dispose();g.dispose();
      }
    }else if(o.name==='Glass')windows.push(o.geometry.clone().applyMatrix4(o.matrixWorld));
    else{
      const kind=o.name,paint=kind==='Paint',chrome=kind==='Chrome',lens=kind==='Headlamp'||kind==='Tail';
      parts.push(piece(o,paint?color:null,[paint?.255:chrome?.23:lens?.20:.72,paint?.4:chrome?.88:.08,kind==='Tail'?.22:lens?.14:0]));
    }
  });
  interior.traverse(o=>{if(o.isMesh)(o.userData.occupant?driver:parts).push(piece(o,null,[.89,0,0]));});
  function batch(g,m,n){const o=new T.InstancedMesh(g,m,n);o.castShadow=o.receiveShadow=true;o.frustumCulled=false;scene.add(o);return o;}
  const shell=batch(mergeGeometries(parts),opaqueMaterial(),capacity);
  shell.geometry.setAttribute('stopLamp',new T.InstancedBufferAttribute(new Float32Array(capacity),1));
  const glass=batch(mergeGeometries(windows),glazing(),capacity);glass.castShadow=false;
  const person=batch(mergeGeometries(driver),new T.MeshLambertMaterial({vertexColors:true}),capacity);driver.forEach(g=>g.dispose());
  const plate=plateMaterial(number);
  const markings=type==='courier'?deliveryLettering(plate):{geometry:platePair(type),material:plate};
  const plates=batch(markings.geometry,markings.material,capacity);plates.castShadow=false;
  const wheels=batch(wheelParts[0],new T.MeshStandardMaterial({vertexColors:true,metalness:.34,roughness:.48}),capacity*4);
  parts.forEach(p=>p.dispose());windows.forEach(p=>p.dispose());return {shell,glass,plates,wheels,axles,person};
}

// Project the door panels onto the sedan stamping so its beltline curves
// with the body. All patrol cars share these meshes and lens materials.
export function patrolEquipment(scene,sedan,units){
  const rig=new T.Group(),paint=sedan.getObjectByName('Paint');
  const decal=canvasTexture(768,180,c=>{
    c.fillStyle='#e6e7df';c.fillRect(0,0,768,180);
    c.fillStyle='#223949';c.fillRect(0,150,768,12);
    c.fillStyle='#172d3c';c.textAlign='center';c.font='bold 85px Arial';c.fillText('POLICE',384,94);
    c.font='bold 32px Arial';c.fillText('SAN PALOMA',384,137);
  });
  for(const side of [-1,1])sampledPanel(rig,paint,side,decal,.52,1.01,-.94,.93);
  const base=new T.MeshStandardMaterial({color:0x20282d,metalness:.55,roughness:.4});
  add(rig,rounded(1.16,.075,.22),base,0,1.575,-.09);
  const lenses=[];
  for(const [side,color] of [[-1,0xff3934],[1,0x388dff]]){
    const lens=new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.18,roughness:.2});
    add(rig,rounded(.48,.105,.19),lens,side*.29,1.652,-.09).name=side<0?'Red lens':'Blue lens';
    lenses.push([lens,new T.MeshBasicMaterial({color:side<0?0xff7061:0x70beff,toneMapped:false})]);
  }
  const copies=new Map();
  for(const unit of units){
    const mesh=rig.clone();mesh.visible=false;mesh.name='San Paloma patrol';scene.add(mesh);
    copies.set(unit,{mesh,lamps:[mesh.getObjectByName('Red lens'),mesh.getObjectByName('Blue lens')]});
  }
  return {begin(){for(const {mesh} of copies.values())mesh.visible=false;},draw(unit,matrix,time){
    const {mesh,lamps}=copies.get(unit);mesh.visible=true;mesh.matrixAutoUpdate=false;mesh.matrix.copy(matrix);mesh.matrixWorldNeedsUpdate=true;
    const phase=Math.floor(time*8)%4;
    for(const [i,pair] of lenses.entries())lamps[i].material=pair[Number(unit.chasing&&phase===i*2)];
  }};
}
