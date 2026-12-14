// Shared art direction for the outpost. Project the finish in model space
// before batching so a narrow strip has the same grain as a broad panel.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

let grain;
function patina(){
  if(grain)return grain;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const c=canvas.getContext('2d');
  let seed=2604;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  c.fillStyle='#d3d0cc';c.fillRect(0,0,512,512);
  for(const size of [48,14,5,2,1]){
    for(let i=0;i<420000/(size*size);i++){
      c.fillStyle=rnd()<.43?'#2e23201d':'#fffdf117';
      c.fillRect(512*rnd(),512*rnd(),rnd()*size*2,rnd()*size);
    }
  }
  for(let i=0;i<1100;i++){
    const x=512*rnd(),y=512*rnd(),a=rnd()*Math.PI*2,d=1+rnd()**5*46;
    c.strokeStyle=i%3?'#f7e9cb94':'#221c16ac';c.lineWidth=.3+1.15*rnd();
    c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.sin(a)*d,y+Math.cos(a)*d);c.stroke();
  }
  grain=new T.CanvasTexture(canvas);grain.colorSpace=T.SRGBColorSpace;
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.anisotropy=4;
  return grain;
}

export const paint={coal:0x202127,seal:0x12141a,iron:0x424850,plate:0x69717a,lip:0x9b9c96,
  bone:0xe1d6b9,rust:0xb54822,gold:0xe89b42,web:0x393633,glove:0x292a2e};
export function finish(envMap){
  const map=patina();
  return {
    metal:new T.MeshStandardMaterial({vertexColors:true,map,metalness:.66,roughness:.43,
      roughnessMap:map,bumpMap:map,bumpScale:.018,envMap,envMapIntensity:.84}),
    fabric:new T.MeshStandardMaterial({vertexColors:true,map,metalness:.09,roughness:.82,bumpMap:map,bumpScale:.045,envMap,envMapIntensity:.4}),
    lit:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  };
}

export function assembly(materials,tile=.52){
  const group=new T.Group(),bins=new Map();
  const {metal,lit,fabric}=materials;
  function add(g,color,x,y,z,rotation=[0,0,0],mat=metal,bevel=false){
    if(g.index){const source=g;g=g.toNonIndexed();source.dispose();}
    const {position:p,normal:n,uv}=g.attributes;
    const rgb=new Float32Array(3*p.count),c=new T.Color(color);
    const edge=new T.Color(0xc7b8a3);
    const a=new T.Vector3(),b=a.clone(),d=a.clone(),f=a.clone();
    for(let i=0;i<p.count;i+=3){
      a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);d.fromBufferAttribute(p,i+2);
      f.crossVectors(b.sub(a),d.sub(a));
      const ax=Math.abs(f.x),ay=Math.abs(f.y),az=Math.abs(f.z);
      for(let j=i;j<i+3;j++){
        const u=ax>ay&&ax>az?p.getZ(j):p.getX(j);
        const v=ay>ax&&ay>az?p.getZ(j):p.getY(j);
        uv.setXY(j,(u+z+x)/tile,(v+y+x)/tile);
        const k=bevel?(1-Math.max(Math.abs(n.getX(j)),Math.abs(n.getY(j)),Math.abs(n.getZ(j))))*.78:0;
        rgb.set([c.r*(1-k)+edge.r*k,c.g*(1-k)+edge.g*k,c.b*(1-k)+edge.b*k],3*j);
      }
    }
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation))).translate(x,y,z);
    if(!bins.has(mat))bins.set(mat,[]);
    bins.get(mat).push(g);
  }
  function box(c,x,y,z,w,h,l,r=0,rot,mat){
    add(r?new RoundedBoxGeometry(w,h,l,1,r):new T.BoxGeometry(w,h,l),c,x,y,z,rot,mat,!!r);
  }
  function drum(c,x,y,z,r,len,axis='z',sides=16,tip=r,mat){
    add(new T.CylinderGeometry(tip,r,len,sides),c,x,y,z,axis==='z'?[Math.PI/2,0,0]:axis==='x'?[0,0,-Math.PI/2]:undefined,mat);
  }
  function shell(c,x,y,z,w,h,l,mat,rot){
    add(new T.SphereGeometry(1,16,12).scale(w,h,l),c,x,y,z,rot,mat);
  }
  function stripe(c,x,y,z,w,h,l,rot){box(c,x,y,z,w,h,l,0,rot,lit);}
  function done(){
    for(const [mat,list] of bins){
      const mesh=new T.Mesh(mergeGeometries(list),mat);
      mesh.castShadow=mesh.receiveShadow=mat!==lit;
      group.add(mesh);for(const geo of list)geo.dispose();
    }
    return group;
  }
  return {add,box,drum,shell,stripe,done,group,fabric};
}

const stamps=new Map();
export function stencil(parent,text,w,h,x,y,z,rotation=[0,0,0]){
  if(!stamps.has(text)){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#e8ddc6';ctx.textAlign='center';ctx.font='900 italic 112px Arial';
    ctx.scale(476/ctx.measureText(text).width,1);ctx.fillText(text,256/ctx.getTransform().a,105);
    ctx.resetTransform();
    for(let i=0;i<2400;i++)ctx.clearRect((i*877)%512,(i*i*7+i*123)%127,i%6,2);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    stamps.set(text,new T.MeshStandardMaterial({map,transparent:true,opacity:.82,depthWrite:false,roughness:.76,side:T.DoubleSide}));
  }
  const label=new T.Mesh(new T.PlaneGeometry(w,h),stamps.get(text));
  label.position.set(x,y,z);label.rotation.set(...rotation);parent.add(label);
  return label;
}

// Continue the glove into a tapered pressure sleeve, all in prop space so
// the cuff stays attached during recoil and sway.
export function supportSleeve(a,x,z){
  const {glove,iron,coal,rust,plate,seal,bone}=paint;
  const wrist=new T.Vector3(x,-.115,z);
  const axis=new T.Vector3(-.54,-.46,.73).normalize();
  const angle=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis));
  function section(color,d,len,r,tip=r,mat){
    const center=wrist.clone().addScaledVector(axis,d);
    a.add(new T.CylinderGeometry(tip,r,len,16),color,...center.toArray(),angle.toArray().slice(0,3),mat);
  }
  section(glove,.42,.88,.103,.166,a.fabric);
  section(seal,.145,.14,.124,.127);
  section(iron,.118,.046,.132);
  section(rust,.175,.045,.132);
  section(plate,.222,.04,.141);
  section(coal,.451,.41,.144,.166);
  section(bone,.437,.296,.149,.167);
  for(let i=0;i<3;i++)section(iron,.338+i*.054,.015,.159+i*.003);
  // Rear hand and dark under-suit extend out through the bottom of frame.
  a.shell(glove,.122,-.18,.19,.118,.14,.156,a.fabric);
  a.box(iron,.179,-.19,.276,.127,.142,.113,.032,[0,.18,-.19]);
  a.shell(coal,.25,-.35,.36,.158,.32,.175,a.fabric,[-.65,0,.48]);
}
