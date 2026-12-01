import * as T from 'three';
import {mergeGeometries} from '../destructable-meshes/vendor/BufferGeometryUtils.js';
import {canvasTexture} from './city.js';

export const paintMat=(color,metalness=.2,roughness=.34)=>new T.MeshStandardMaterial({color,metalness,roughness});
export function mesh(group,geometry,material,x=0,y=0,z=0){
  const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;group.add(m);return m;
}
export function box(g,m,x,y,z,w,h,d){return mesh(g,new T.BoxGeometry(w,h,d),m,x,y,z);}
export function shell(g,sections,material,name){
  const vertices=[],indices=[],n=sections[0].length;
  for(const ring of sections)for(const p of ring)vertices.push(...p);
  for(let i=1;i<sections.length;i++)for(let j=0;j<n;j++){
    const a=(i-1)*n+j,b=(i-1)*n+(j+1)%n;
    indices.push(a,b,a+n,b,b+n,a+n);
  }
  for(let i=1;i<n-1;i++){indices.push(0,i+1,i);const k=(sections.length-1)*n;indices.push(k,k+i,k+i+1);}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();
  material.side=T.DoubleSide;const m=mesh(g,geo,material);m.name=name;return m;
}
export function rail(g,mat,a,b,r){
  const v=new T.Vector3(...a),u=new T.Vector3(...b),d=u.clone().sub(v);
  const m=mesh(g,new T.CylinderGeometry(r,r,d.length(),8),mat);m.position.copy(v.addScaledVector(d,.5));m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return m;
}
export function badge(g,text,w,h,x,y,z){
  const map=canvasTexture(512,90,c=>{c.fillStyle='#152124';c.fillRect(0,0,512,90);c.font='bold 59px sans-serif';c.textAlign='center';c.fillStyle='#f8d76f';c.fillText(text,256,66);});
  return mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,side:T.DoubleSide}),x,y,z);
}
export function batch(group){
  group.updateMatrixWorld(true);const inverse=group.matrixWorld.clone().invert(),by=new Map();
  group.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld));
    // Materials without maps can share a batch across UV and non-UV geometry.
    if(!o.material.map)g.deleteAttribute('uv');
    const list=by.get(o.material)??[];list.push(g);by.set(o.material,list);
  });
  group.clear();
  for(const [mat,list] of by){const geo=mergeGeometries(list),m=new T.Mesh(geo,mat);m.castShadow=true;m.receiveShadow=true;group.add(m);list.forEach(g=>g.dispose());}
}
