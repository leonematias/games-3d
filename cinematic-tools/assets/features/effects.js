import * as T from 'three';
import {halo} from '../lighting.js';
import {rng} from '../actors/faces/surface.js';
export {halo,rng};
export const v=(...p)=>new T.Vector3(...p);
export const add=(p,o,...xyz)=>{p.add(o);if(xyz.length)o.position.set(...xyz);return o;};
export const group=(p,...a)=>add(p,new T.Group(),...a);
export const metal=(color,roughness=.46,metalness=.33)=>new T.MeshStandardMaterial({color,roughness,metalness});
export const glow=(color,n=2)=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(n)});
export const mesh=(p,geo,m,...xyz)=>add(p,new T.Mesh(geo,m),...xyz);
export const box=(p,m,s,...xyz)=>mesh(p,new T.BoxGeometry(...s),m,...xyz);
export const ring=(p,m,r,d,...xyz)=>mesh(p,new T.TorusGeometry(r,d,8,72),m,...xyz);
export const ball=(p,m,r,...xyz)=>mesh(p,new T.SphereGeometry(r,24,16),m,...xyz);
export const lamp=(p,c,w,r,...xyz)=>add(p,new T.PointLight(c,w,r),...xyz);
export function pipe(p,m,r,...path){
  return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(path.map(a=>v(...a))),path.length*6,r,8),m);
}
// Collapse repeated, stationary panels to one draw per finish.
export function batch(p){
  p.updateWorldMatrix(true,true);
  const inv=p.matrixWorld.clone().invert(),sets=new Map();
  p.traverse(o=>{
    if(!o.geometry?.isBoxGeometry&&o.geometry?.type!=='BoxGeometry')return;
    const d=o.geometry.parameters;
    if(!sets.has(o.material))sets.set(o.material,[]);
    sets.get(o.material).push([o,inv.clone().multiply(o.matrixWorld).scale(v(d.width,d.height,d.depth))]);
  });
  for(const [mat,rows] of sets){
    const inst=new T.InstancedMesh(new T.BoxGeometry(),mat,rows.length);
    rows.forEach(([o,a],i)=>{inst.setMatrixAt(i,a);o.removeFromParent();o.geometry.dispose();});
    p.add(inst);
  }
}
// Intersect a stack of light slices. Attenuate by view angle and radius.
export function shaft(p,color,x,y,z,s=1){
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{hue:{value:new T.Color(color)}},
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 st;uniform vec3 hue;void main(){
      float a=sin(3.14159*st.x);
      gl_FragColor=vec4(hue,.035*a*a*st.y*st.y*(1.-smoothstep(.94,1.,st.y)));
    }`
  });
  const g=group(p,x,y,z);
  for(let i=0;i<9;i++)mesh(g,new T.PlaneGeometry(1.14,4),mat,0,0,.051*i);
  g.scale.setScalar(s);
  g.rotation.z=-.37;
  return g;
}
export function spray(p,count,seed,colour,size){
  const random=rng(seed),geo=new T.BufferGeometry();
  const positions=new T.Float32BufferAttribute(new Float32Array(3*count),3);
  geo.setAttribute('position',positions);
  const particles=add(p,new T.Points(geo,new T.PointsMaterial({color:colour,size,transparent:true,
    depthWrite:false,opacity:.6,blending:T.AdditiveBlending})));
  particles.frustumCulled=false;
  const samples=Array.from({length:count},()=>[random(),random(),random(),random()]);
  return fn=>{
    samples.forEach((row,i)=>positions.setXYZ(i,...fn(...row)));
    positions.needsUpdate=true;
  };
}
export function softShadow(p,r){
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 st;void main(){gl_FragColor=vec4(.002,.004,.008,.76*(1.-smoothstep(.05,.50,length(st-.5))));}'});
  mesh(p,new T.PlaneGeometry(r*1.7,r),mat,0,.016,0).rotation.x=-Math.PI/2;
}
