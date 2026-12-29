import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const tau=Math.PI*2;

// A slender abdomen with dark segment bands and two large compound eyes.
// The body is one shared mesh. Four membranes pivot at the thorax.
function anatomy(){
  const parts=[];
  function oval(x,y,z,w,h,d,color){
    const g=new T.SphereGeometry(1,8,5).scale(w,h,d).translate(x,y,z);
    const c=new T.Color(color),rgb=[];
    for(let i=0;i<g.attributes.position.count;i++)rgb.push(c.r,c.g,c.b);
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    parts.push(g);
  }
  oval(0,0,.013,.009,.009,.018,0x27796d);
  for(let i=0;i<8;i++){
    const r=.0047-.00031*i;
    oval(0,0,-.004-i*.008,r,r,.0047,i%3===1?0x122026:0x34c6c3);
  }
  for(const sign of [-1,1])oval(.005*sign,.002,.03,.006,.006,.007,0x0e2222);
  const body=mergeGeometries(parts);
  for(const g of parts)g.dispose();
  const wing=new T.BufferGeometry();
  wing.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0, .028,.002,.009, .072,0,.014, .081,0,.009,
    .074,-.001,.003, .046,-.001,-.006, .015,0,-.007
  ],3));
  wing.setIndex([0,1,5,0,5,6,1,2,5,2,4,5,2,3,4]);
  wing.setAttribute('color',new T.Float32BufferAttribute([
    .28,.18,.08, .92,.87,.6, .29,.14,.04, .12,.08,.03,
    .8,.88,.74, .43,.69,.68, .56,.62,.42
  ],3));
  wing.computeVertexNormals();
  return {body,wing};
}

export function dragonflies(scene,rng,{gap,ground}){
  const homes=[[-9.3,5.6],[-4.5,1.4],[-9.8,-3.3],[4.6,12]];
  for(let i=0;i<70;i++){
    const x=rng()*52-26,z=rng()*52-26;
    if(gap(x,z)>1.4)homes.push([x,z]);
  }
  const {body,wing}=anatomy();
  const insects=new T.InstancedMesh(body,new T.MeshPhongMaterial({
    vertexColors:true,shininess:32,specular:0x4c7472
  }),homes.length);
  const wings=new T.InstancedMesh(wing,new T.MeshPhongMaterial({
    vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false,
    forceSinglePass:true,opacity:.64,specular:0xffe9b8,shininess:12
  }),4*homes.length);
  wings.renderOrder=3;
  for(const mesh of [insects,wings]){
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
  }
  const fly=new T.Object3D(),blade=new T.Object3D(),joint=new T.Matrix4();
  return (t,eye,rex)=>{
    for(let i=0;i<homes.length;i++){
      let [x,z]=homes[i];
      x+=52*Math.round((eye.x-x)/52);z+=52*Math.round((eye.z-z)/52);
      const phase=i*5.813+t*(1.5+.21*Math.sin(i));
      // Brief dashes between hovering positions, banking into turns.
      const dash=Math.tanh(4*Math.sin(phase*.8-.9));
      const h=ground(x,z)+1.36+.49*Math.sin(phase*.9)+.054*Math.sin(phase*5);
      fly.position.set(x+.73*dash+.12*Math.sin(phase*3),h,z+.55*Math.cos(phase*.71));
      // The insects rise and veer sideways as the hunter or a rex passes.
      const alarm=(source,radius)=>{
        const dx=x-source.x,dz=z-source.z;
        const startle=1-T.MathUtils.smoothstep(Math.hypot(dx,dz),.55,radius);
        fly.position.x+=startle*(.43*dx+.56*Math.sin(i*5));
        fly.position.z+=startle*(.43*dz+.56*Math.cos(i*5));
        fly.position.y+=startle*(1.32+.26*Math.sin(phase*5));
      };
      alarm(eye,2.8);
      if(rex.hp&&rex.active)alarm(rex,6.5);
      fly.rotation.set(.12*Math.sin(phase*2),phase*.8+.75*dash,.31*Math.cos(phase),'YXZ');
      fly.scale.setScalar(.92+.23*Math.cos(i));
      fly.updateMatrix();insects.setMatrixAt(i,fly.matrix);
      for(let j=0;j<4;j++){
        const sign=j%2?1:-1,fore=j<2;
        const beat=Math.sin(t*tau*(22+Math.cos(i))+i+(fore?0:1.22));
        blade.position.set(0,.006,fore?.019:.01);
        blade.rotation.set(0,sign*(fore?-.14:.39),sign*beat*.65,'YZX');
        blade.scale.set(sign*(fore?1:.9),1,fore?.86:1.06);
        blade.updateMatrix();
        wings.setMatrixAt(i*4+j,joint.multiplyMatrices(fly.matrix,blade.matrix));
      }
    }
    insects.instanceMatrix.needsUpdate=wings.instanceMatrix.needsUpdate=true;
  };
}
