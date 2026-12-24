import * as T from 'three';

export const V=(...args)=>new T.Vector3(...args),pi=Math.PI, clamp=T.MathUtils.clamp;
let seed=2412;
// Start the scenery's random stream independently of character loading.
export function resetScenery(){
  seed=2412;
  for(let i=0;i<450;i++)rand(); // Preserve the original garden after the shorts print.
}
export function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
export const maps={};
export async function loadMaps(){
  const loader=new T.TextureLoader();
  await Promise.all('aire persiana blanca casita baldosa lata parquet arbusto brasero cesped chapa cuadro edificio felpudo granito hojas horno imanes ladrillo lajas lechon lona micro muro piedra estante roble rojo techo afiches marmol cristal mueble vajilla reloj'.split(' ').map(async name=>{
    const t=await loader.loadAsync('/games-3d/static/navidad/maps/'+name+'.jpg');
    t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
    maps[name]=t;
  }));
}
const palette=new Map(), plain=new T.MeshStandardMaterial({vertexColors:true,roughness:.72});
export function mat(c){
  if(c.isMaterial)return c;
  if(!palette.has(c))palette.set(c,new T.MeshStandardMaterial(maps[c]?{map:maps[c],roughness:.64}:{color:c,roughness:.72}));
  return palette.get(c);
}
export function group(p,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);p.add(g);return g}
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,16,10),disc=new T.CylinderGeometry(1,1,1,28),sheet=new T.PlaneGeometry();
export function mesh(p,geo,c,x=0,y=0,z=0,w=1,h=1,d=1){
  const o=new T.Mesh(geo,mat(c));o.position.set(x,y,z);o.scale.set(w,h,d);p.add(o);return o;
}
export const box=(p,c,x,y,z,w,h,d)=>mesh(p,cube,c,x,y,z,w,h,d);
export const oval=(p,c,x,y,z,w,h,d)=>mesh(p,ball,c,x,y,z,w,h,d);
export const cyl=(p,c,x,y,z,r,h,d=r)=>mesh(p,disc,c,x,y,z,r,h,d);
export function rod(p,c,a,b,r,s=r){
  const start=V(...a),end=V(...b),axis=end.clone().sub(start);
  const o=mesh(p,new T.CylinderGeometry(s,r,axis.length(),8),c,...start.lerp(end,.5).toArray());
  o.quaternion.setFromUnitVectors(V(0,1,0),axis.normalize());return o;
}
export function tube(p,c,points,r,n=20){
  return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>V(...a))),n,r,6),c);
}
export function panel(p,c,x,y,z,w,h,ry=0,rx=0,u=1,v=1){
  const geo=sheet.clone(),uv=geo.attributes.uv;
  for(let i=0;i<4;i++)uv.setXY(i,u*uv.getX(i),v*uv.getY(i));
  const o=mesh(p,geo,c,x,y,z,w,h,1);o.rotation.set(rx,ry,0,'YXZ');return o;
}
export function floor(p,c,x,y,z,w,d,u=1,v=1){return panel(p,c,x,y,z,w,d,0,-pi/2,u,v)}
export function quad(p,c,points,u=1,v=1){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
  g.setAttribute('uv',new T.Float32BufferAttribute([0,v,u,v,u,0,0,0],2));
  g.setIndex([0,3,1,1,3,2]);g.computeVertexNormals();return mesh(p,g,c);
}
// Flatten rigid assemblies into indexed vertex buffers per surface, preserving UVs.
export function bake(root){
  root.updateWorldMatrix(true,true);
  const inv=root.matrixWorld.clone().invert(),buckets=new Map(),v=V();
  root.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material,key=m.map||m.transparent||!m.isMeshStandardMaterial||m.emissive.getHex()?m:plain;
    if(!buckets.has(key))buckets.set(key,{pos:[],normal:[],uv:[],rgb:[],idx:[]});
    const b=buckets.get(key),matrix=inv.clone().multiply(o.matrixWorld),n=new T.Matrix3().getNormalMatrix(matrix);
    const {position,normal,uv}=o.geometry.attributes,base=b.pos.length/3;
    for(let i=0;i<position.count;i++){
      b.pos.push(...v.fromBufferAttribute(position,i).applyMatrix4(matrix).toArray());
      b.normal.push(...v.fromBufferAttribute(normal,i).applyNormalMatrix(n).toArray());
      b.uv.push(uv.getX(i),uv.getY(i));
      if(key===plain)b.rgb.push(m.color.r,m.color.g,m.color.b);
    }
    const ix=o.geometry.index;
    for(let i=0;i<(ix?.count??position.count);i++)b.idx.push(base+(ix?ix.getX(i):i));
  });
  root.clear();
  for(const [material,b] of buckets){
    const g=new T.BufferGeometry();
    for(const [key,a,k] of [['position',b.pos,3],['normal',b.normal,3],['uv',b.uv,2],['color',b.rgb,3]])
      if(a.length)g.setAttribute(key,new T.Float32BufferAttribute(a,k));
    g.setIndex(b.idx);
    const m=mesh(root,g,material);m.receiveShadow=true;m.castShadow=!material.transparent;
  }
  return root;
}
export function paint(size,draw){
  const a=document.createElement('canvas');a.width=a.height=size;draw(a.getContext('2d'),size);
  const t=new T.CanvasTexture(a);t.colorSpace=T.SRGBColorSpace;return t;
}
export const halo=paint(128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64);
  for(const [r,a] of [[0,1],[.24,.78],[.55,.35],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')');
  c.fillStyle=g;c.fillRect(0,0,128,128);
});
const shade=new T.MeshBasicMaterial({map:halo,color:0x180e10,transparent:true,depthWrite:false,opacity:.54});
export function shadow(p,x,y,z,w,d){return floor(p,shade,x,y+.007,z,w,d)}
export const brass=0xb68344,iron=0x202127,white=0xf2f2ea;
