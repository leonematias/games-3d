// Metres, +Y up. Characters face +Z. Batch rigid parts per animated joint.
import * as T from 'three';
import {RoundedBoxGeometry} from '../destructable-meshes/vendor/RoundedBoxGeometry.js';
import {mergeGeometries} from '../destructable-meshes/vendor/BufferGeometryUtils.js';

export const ink=0x29264b, white=0xfff7e8, teal=0x10c5cb, gold=0xffb42e;
const palette=new Map();
const sphere=new T.SphereGeometry(1,24,16);
const paint=new T.MeshPhongMaterial({vertexColors:true,shininess:40,specular:0x292438});

export function group(parent,x=0,y=0,z=0) {
  const g=new T.Group();
  parent.add(g); g.position.set(x,y,z);
  return g;
}
export function mesh(parent,geometry,color,x=0,y=0,z=0) {
  if(!color.isMaterial && !palette.has(color)) palette.set(color,new T.MeshPhongMaterial({color}));
  const m=new T.Mesh(geometry,color.isMaterial?color:palette.get(color));
  parent.add(m); m.position.set(x,y,z);
  return m;
}
export function box(p,c,x,y,z,w,h,d,r=.06) {
  return mesh(p,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),c,x,y,z);
}
export function ball(p,c,x,y,z,w,h=w,d=w) {
  const m=mesh(p,sphere,c,x,y,z);
  m.scale.set(w,h,d);
  return m;
}
export function line(p,c,r,points) {
  const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
  return mesh(p,new T.TubeGeometry(path,16,r,8),c);
}
export function enamel(p,c,shape,x,y,z,depth=.04,bevel=.012) {
  return mesh(p,new T.ExtrudeGeometry(shape,{
    depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:16
  }),c,x,y,z);
}

export function badge(p,name,c,x,y,z,r) {
  const s=new T.Shape();
  if(name==='heart') {
    s.moveTo(0,-.87);
    for(const side of [-1,1]){
      if(side<0) s.bezierCurveTo(-2,.6,-.54,1.38,0,.44);
      else s.bezierCurveTo(.54,1.38,2,.6,0,-.87);
    }
  } else if(name==='star'){
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5, k=i%2?.54:1;
      s[i?'lineTo':'moveTo'](Math.sin(a)*k,Math.cos(a)*k);
    }
  } else if(name==='moon'){
    s.absarc(0,0,1,Math.PI/2,Math.PI*2,false);
    s.bezierCurveTo(.32,-.38,-.41,.22,0,1);
  } else {
    s.absarc(0,0,.53,0,Math.PI*2,false);
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5;
      box(p,c,x+r*.84*Math.sin(a),y+r*.84*Math.cos(a),z+.02,r*.16,r*.35,.06).rotation.z=-a;
    }
  }
  s.closePath();
  const m=enamel(p,c,s,x,y,z,.05,.028);
  m.scale.set(r,r,1);
  return m;
}

// Leave glass, textures and child pivots separate. The source primitives are
// never uploaded, so only the merged geometry occupies GPU buffers.
export function batch(g,shadow=true) {
  const parts=[];
  for(const m of [...g.children]){
    if(!m.isMesh || !m.material.isMeshPhongMaterial || m.material.map || m.material.vertexColors) continue;
    m.updateMatrix();
    const geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();
    geo.applyMatrix4(m.matrix);
    const rgb=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3) m.material.color.toArray(rgb,i);
    geo.setAttribute('color',new T.BufferAttribute(rgb,3));
    parts.push(geo);
    g.remove(m);
  }
  if(parts.length){
    const m=mesh(g,mergeGeometries(parts),paint);
    m.castShadow=shadow;
  }
}
