import {dermis} from './microstructure.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const v=(...n)=>new T.Vector3(...n);
const tau=2*Math.PI;

// Smooth cross-sections along the neck and whip. Anchor to the walking
// skeleton but interpolate the curvature between its widely spaced joints.
function sweep(root,material,tail){
  const rings=48,sides=16,count=(rings+1)*sides;
  const mesh=new T.BufferGeometry(),index=[];
  const pos=new T.Float32BufferAttribute(new Float32Array(count*3),3);
  const skin=new T.Float32BufferAttribute(new Float32Array(count*3),3);
  for(let j=0;j<=rings;j++)for(let k=0;k<sides;k++){
    const i=j*sides+k,a=tau*k/sides,t=j/rings,next=j*sides+(k+1)%sides;
    skin.setXYZ(i,.22*Math.sin(a),1.68+.48*Math.cos(a),tail?-.65-t*5:.51+t*3.4);
    if(j)index.push(i-sides,i,next,next,next-sides,i-sides);
  }
  mesh.setAttribute('position',pos);mesh.setAttribute('pattern',skin);
  mesh.setIndex(index);
  const body=new T.Mesh(mesh,material);
  body.castShadow=true;body.receiveShadow=true;body.frustumCulled=false;root.add(body);
  const axis=new T.CatmullRomCurve3([],false,'catmullrom',.49);
  const point=v(),dir=v(),side=v(),top=v(),pixel=v(),up=v(0,1,0);
  return points=>{
    axis.points=points;
    for(let j=0;j<=rings;j++){
      const t=j/rings;
      axis.getPoint(t,point);axis.getTangent(t,dir);
      side.crossVectors(up,dir).normalize();top.crossVectors(dir,side);
      const girth=tail?.014+.92*(1-t)**2.34:.186+1.04*(1-t)**3.22+.02*Math.sin(12*t);
      const width=girth*(.32+.68*T.MathUtils.smoothstep(t,0,.135));
      const depth=width*(tail?1.08:1.14);
      const throat=tail?0:.29*Math.exp(-(((t-.19)/.136)**2));
      for(let k=0;k<sides;k++){
        const angle=k*tau/sides;
        const ridge=k===0?.054*(tail?1-t:1-.56*t):0;
        pixel.copy(point).addScaledVector(side,width*Math.sin(angle))
          .addScaledVector(top,depth*Math.cos(angle)+ridge-throat*(.5-.5*Math.cos(angle)));
        pos.setXYZ(j*sides+k,pixel.x,pixel.y,pixel.z);
      }
    }
    pos.needsUpdate=true;mesh.computeVertexNormals();
  };
}

function skull(root){
  const parts=[],jawParts=[];
  function color(g,tint,list=parts){
    const geom=g.index?g.toNonIndexed():g,cols=[];
    const c=new T.Color(tint);
    for(let i=0;i<geom.attributes.position.count;i++)cols.push(c.r,c.g,c.b);
    geom.setAttribute('color',new T.Float32BufferAttribute(cols,3));
    geom.deleteAttribute('uv');list.push(geom);
  }
  function oval(x,y,z,w,h,d,tint,angle=0,list){
    color(new T.SphereGeometry(1,16,10).scale(w,h,d).rotateX(angle).translate(x,y,z),tint,list);
  }
  // High-set eyes, recessed nostrils and a long, low squared muzzle.
  oval(0,.012,.04,.264,.256,.385,0x776550);
  oval(0,.035,.294,.23,.171,.406,0x846747,.16);
  oval(0,-.036,.574,.19,.106,.185,0x645342);
  oval(0,-.099,.354,.199,.042,.37,0x25170e,.07);
  oval(0,-.147,.318,.194,.092,.382,0xb29a72,.085,jawParts);
  for(const sign of [-1,1]){
    oval(.191*sign,.081,.168,.088,.12,.18,0x564333,.27);
    oval(.26*sign,.068,.179,.041,.063,.074,0x221c17);
    oval(.294*sign,.068,.18,.014,.045,.048,0xca8129);
    oval(.306*sign,.068,.189,.009,.03,.026,0x120d07);
    oval(.315*sign,.085,.201,.005,.008,.007,0xfff1c1);
    oval(.23*sign,.14,.165,.066,.038,.13,0xb4996b,.16);
    oval(.184*sign,.048,.53,.024,.034,.056,0x25190d,.11);
  }
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.57});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 skullSite,skullAxis;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nskullSite=position;skullAxis=normal;');
    shader.fragmentShader='varying vec3 skullSite,skullAxis;\n'+shader.fragmentShader;
    dermis(shader,'skullSite','skullAxis',2.57);
  };
  const head=new T.Mesh(mergeGeometries(parts),mat),lower=new T.Mesh(mergeGeometries(jawParts),mat);
  head.add(lower);root.add(head);head.castShadow=lower.castShadow=true;
  const spray=[];
  for(let k=0;k<9;k++){
    const a=k*2.4;
    const g=new T.SphereGeometry(1,8,4).scale(.059,.012,.21).rotateZ(a).rotateX(.21+k*.12)
      .rotateY(a).translate(.16*Math.sin(a),-.16,.17*Math.cos(a));
    color(g,k%2?0x879b29:0x42551e,spray);
  }
  const twig=new T.Mesh(mergeGeometries(spray),mat);
  head.add(twig);twig.position.set(0,-.093,.67);
  return {head,lower,twig};
}
export function sculpt(rig,skin){
  const root=rig.model;
  const neck=sweep(root,skin,false),tail=sweep(root,skin,true);
  const {head,lower,twig}=skull(root);
  const inv=new T.Matrix4(),point=v(),base=v(),middle=v(),end=v(),muzzle=v();
  function bone(name,p){
    return p.setFromMatrixPosition(rig.bones.get(name).matrixWorld).applyMatrix4(inv);
  }
  const n=Array.from({length:6},()=>v()),w=Array.from({length:7},()=>v());
  return (t,feed,bite)=>{
    root.updateMatrixWorld(true);inv.copy(root.matrixWorld).invert();
    bone('Head',point);bone('Neck',base);
    // The shoulders also carry weights from several neck joints. Lengthen
    // only the sweep, leaving those influences in the authored bind pose.
    point.sub(base).multiplyScalar(1.53).add(base);
    const sway=.27*Math.sin(t*1.24);
    // Reach out, close the beak around a leaf cluster, then strip it back.
    point.y+=.22*Math.sin(.96*t)+feed*(-.13-.33*bite);
    if(root.scale.x<1)point.x-=feed*2.15;
    point.z+=feed*(.15+.17*bite);
    n[0].copy(base).add(v(0,-.19,-1.13));
    n[1].copy(base).add(v(0,-.16,.08));
    n[2].lerpVectors(base,point,.38).add(v(sway,.08-.23*feed,.26));
    n[3].lerpVectors(base,point,.7).add(v(sway,.4,.12));
    n[4].copy(point).add(v(0,.06,-.48));
    n[5].copy(point).add(v(0,0,.05));
    neck(n);
    head.position.copy(point);
    head.rotation.set(.14+.09*Math.cos(t*1.1)+.21*feed*bite,.22*Math.sin(t*1.17),.04*sway,'YXZ');
    lower.rotation.x=.23*feed*bite+.018;
    twig.visible=feed>.48;
    twig.scale.setScalar(feed*(1-.79*bite));twig.rotation.z=.28*Math.sin(7*t);
    bone('Tail',base);bone('Tail3',middle);bone('Tail7',end);
    middle.sub(base).multiplyScalar(2.22).add(base);
    end.sub(base).multiplyScalar(2.22).add(base);
    w[0].copy(base).add(v(0,-.27,.93));
    w[1].copy(base).add(v(0,-.23,0));
    w[2].copy(middle).add(v(0,-.06,0));
    w[3].lerpVectors(middle,end,.57);
    w[4].copy(end).add(v(0,.21,0));
    w[5].copy(end).add(v(Math.sin(t*1.17),.16+.23*Math.cos(t),-1.91));
    w[6].copy(end).add(v(2.1*Math.sin(t*1.17-1),.66+.43*Math.cos(t-.6),-3.75));
    tail(w);
    return muzzle.set(0,-.09,.67).applyQuaternion(head.quaternion).add(point).applyMatrix4(root.matrixWorld);
  };
}
