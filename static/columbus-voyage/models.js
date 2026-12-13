import * as T from 'three';
import {caravel} from '../pinta-watch/world.js';

const finish = (color, extra={}) => new T.MeshStandardMaterial({color, roughness:.78, ...extra});
const wood = finish('#795031'), bark = finish('#805333'), leaf = finish('#487349');
const paper = finish('#f3dfaf'), sand = finish('#ddc388');
export const brass = finish('#c89d54', {metalness:.53,roughness:.42});
export const group = () => new T.Group();

export function solid(parent, geometry, material, x=0, y=0, z=0) {
  const mesh = new T.Mesh(geometry,material);
  mesh.position.set(x,y,z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
export function block(parent, size, mat, x,y,z) {
  return solid(parent,new T.BoxGeometry(...size),mat,x,y,z);
}
function oval(parent, size, mat, x,y,z) {
  const mesh = solid(parent,new T.SphereGeometry(1,24,12),mat,x,y,z);
  mesh.scale.set(...size);
  return mesh;
}
function bar(parent, a,b,r,mat,top=r) {
  const v=new T.Vector3(...a), w=new T.Vector3(...b), d=w.clone().sub(v);
  const mesh=solid(parent,new T.CylinderGeometry(top,r,d.length(),10),mat);
  mesh.position.copy(v).lerp(w,.5);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());
  return mesh;
}

export function inscription(text, width, depth, {ink='#193c42',ground='#f2deac',border='#947942',font='bold 56px Georgia'}={}) {
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=Math.round(768*depth/width);
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=ground;ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.strokeStyle=border;ctx.lineWidth=4;ctx.strokeRect(8,8,canvas.width-16,canvas.height-16);
  ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=ink;
  ctx.fillText(text,384,canvas.height/2,720);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mesh=new T.Mesh(new T.PlaneGeometry(width,depth),new T.MeshBasicMaterial({map}));
  mesh.rotation.x=-Math.PI/2;
  return mesh;
}
export function vessel() {
  const ship=caravel(false);
  ship.root.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;}});
  return ship;
}
export function dugout(){
  const g=group(), pts=[], idx=[];
  // Build the inside and outside of the same hollowed trunk.
  const section=[[-.97,.23],[-.79,-.10],[0,-.22],[.79,-.10],[.97,.23],[.78,.21],[.61,-.035],[0,-.12],[-.61,-.035],[-.78,.21]];
  for(let i=0;i<=24;i++){
    const t=i/24, taper=.06+.94*Math.sin(Math.PI*t)**.69;
    for(let j=0;j<section.length;j++){
      const [x,y]=section[j];
      pts.push(x*.40*taper,y+.18*(1-taper),(t-.5)*3);
      if(i){const a=i*section.length+j,b=i*section.length+(j+1)%section.length;idx.push(a,b,a-section.length,b,b-section.length,a-section.length);}
    }
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(pts,3));geom.setIndex(idx);geom.computeVertexNormals();
  solid(g,geom,finish('#895633',{side:T.DoubleSide}));
  for(const z of [-.49,.48])block(g,[.53,.055,.12],wood,0,.12,z);
  return g;
}
export function paddle(){
  const g=group();
  bar(g,[0,0,-.65],[0,0,.65],.035,wood);
  oval(g,[.15,.042,.38],wood,0,0,.65);
  return g;
}
export function island(paired=true){
  const g=group();
  oval(g,[1.45,.28,.88],sand,0,-.09,0);
  function palm(x,z,lean,size) {
    const p=group();g.add(p);p.position.set(x,.1,z);p.scale.setScalar(size);
    bar(p,[0,0,0],[lean,.95,0],.093,bark,.058);
    for(let i=0;i<9;i++){
      const frond=new T.Shape();
      frond.moveTo(0,0);frond.quadraticCurveTo(.23,.38,.03,.85);frond.quadraticCurveTo(-.19,.42,0,0);
      const geo=new T.ShapeGeometry(frond,12),pos=geo.attributes.position;
      for(let j=0;j<pos.count;j++){const t=pos.getY(j);pos.setXYZ(j,pos.getX(j),.26*Math.sin(t*4)-t*.16,t);}
      geo.computeVertexNormals();
      const m=solid(p,geo,leaf,lean,.95,0);m.rotation.y=i*2.4;
    }
  }
  leaf.side=T.DoubleSide;
  palm(-.34,-.1,.23,1.1);
  if(paired)palm(.45,-.05,-.27,.96);
  return g;
}
export function sea(){
  const g=new T.PlaneGeometry(7.5,3.95,92,48);
  g.rotateX(-Math.PI/2);
  const p=g.attributes.position, colors=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),a=Math.sin(x*7+z*12+Math.sin(x*3))*Math.cos(z*3-x);
    p.setY(i,.016*a+.009*Math.sin(z*17+x*3));
    const c=new T.Color('#116b77').lerp(new T.Color('#77bfad'),.28+a*.22+.10*Math.sin(z*3));
    colors.push(c.r,c.g,c.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  const surface=document.createElement('canvas');surface.width=1024;surface.height=512;
  const ctx=surface.getContext('2d');
  ctx.fillStyle='#d2e8e5';ctx.fillRect(0,0,1024,512);
  let seed=1492;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<2800;i++){
    const x=random()*1024,y=random()*512,w=3+random()*23;
    ctx.strokeStyle=i%5?'#6d9f9d44':'#ffffffbd';ctx.lineWidth=.7+random()*1.5;
    ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+w*.5,y-2,x+w,y);ctx.stroke();
  }
  const map=new T.CanvasTexture(surface);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.Mesh(g,finish('#ffffff',{map,vertexColors:true,roughness:.57}));
}
export function cask(){
  const g=group(), profile=[[.24,-.42],[.29,-.31],[.33,0],[.29,.31],[.24,.42]];
  solid(g,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),24),wood);
  for(const y of [-.29,.29])solid(g,new T.CylinderGeometry(.303,.303,.061,24),brass,0,y,0);
  solid(g,new T.CylinderGeometry(.24,.24,.025,24),wood,0,.42,0);
  g.rotation.z=Math.PI/2;return g;
}
export function evidence(kind) {
  const g=group();
  if(kind==='cuts'){
    block(g,[1.55,.2,.29],wood,0,.12,0);
    for(let i=0;i<5;i++)block(g,[.035,.014,.23],paper,-.43+i*.19,.227,0).rotation.y=.24;
  }else{
    bar(g,[-.8,.04,.02],[.76,.12,-.04],.055,leaf,.028);
    if(kind==='branch')for(let i=0;i<8;i++)oval(g,[.075,.075,.075],finish('#ae4238'),-.56+i*.16,.14,.065*Math.sin(i));
  }
  return g;
}
export function flag(){
  const g=group();bar(g,[0,0,0],[0,1.15,0],.027,wood);
  block(g,[.65,.41,.025],finish('#9c382e'),.32,.90,0);
  block(g,[.17,.18,.034],brass,.28,.9,0);return g;
}
export function sheet(text,w=1.5,d=.72){
  const g=group();block(g,[w,.05,d],paper,0,0,0);
  const face=inscription(text,w,d);face.position.y=.031;g.add(face);return g;
}
export function press(){
  const g=group();
  for(const x of [-.78,.78])block(g,[.18,1.6,.25],wood,x,.82,0);
  block(g,[1.9,.23,.34],wood,0,1.56,0);
  block(g,[2.05,.13,1.35],wood,0,.12,.08);
  bar(g,[0,.6,0],[0,1.76,0],.1,brass);
  bar(g,[-.55,1.29,.1],[.55,1.29,-.1],.049,wood);
  block(g,[1.28,.12,.78],wood,0,.63,0);return g;
}
export { finish };
