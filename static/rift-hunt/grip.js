import * as T from 'three';
import {createBody} from '../relay/body.js';
import {microstructure} from './microstructure.js';
import {manual} from './film/hands.js';

const V=(...args)=>new T.Vector3(...args);
const Q=()=>new T.Quaternion();
const at=o=>o.getWorldPosition(V());

// Keep Dante's two forearms on one skin and one skeleton. Only the forearm
// roots need moving. The original knuckles, nails and finger weights survive.
export async function grip(bow){
  const actor=await createBody('dante',{outfit:'trunks',lod:0});
  const root=actor.root;
  let skin;
  root.traverse(o=>{if(o.isSkinnedMesh&&o.geometry.hasAttribute('nail'))skin=o;});
  const geo=skin.geometry,indices=geo.index.array,keep=[];
  const arm=skin.skeleton.bones.map(b=>/(Left|Right)(Hand|ForeArm)/.test(b.name));
  const inside=i=>arm[geo.attributes.skinIndex.getX(i)];
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    if(inside(a)&&inside(b)&&inside(c))keep.push(a,b,c);
  }
  geo.setIndex(keep);
  // Remove upper-arm influences at the cropped elbows. Otherwise those
  // vertices stretch back to the original character standing at the origin.
  const {skinIndex,skinWeight}=geo.attributes;
  for(const i of new Set(keep)){
    for(let j=4*i;j<4*i+4;j++)if(!arm[skinIndex.array[j]])skinWeight.array[j]=0;
  }
  skin.normalizeSkinWeights();
  skin.material.color.multiplyScalar(.64);
  const hands=new T.Group();
  // Use the actual forearm contour for the leather wrap. A rigid tube
  // leaves a gap when the wrist rotates towards the drum.
  const wristMap=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3);
  const point=V();
  const vertices=new Set(keep);
  for(const side of ['Left','Right']){
    const bone=name=>root.getObjectByName('mixamorig'+side+name);
    const origin=at(bone('Hand')),axis=at(bone('ForeArm')).sub(origin).normalize();
    const width=at(bone('HandIndex1')).sub(at(bone('HandPinky1'))).normalize();
    const up=width.clone().cross(axis).normalize();
    width.crossVectors(axis,up);
    for(const i of vertices){
      if(!skin.skeleton.bones[skinIndex.getX(i)].name.includes(side))continue;
      skin.getVertexPosition(i,point).applyMatrix4(skin.matrixWorld).sub(origin);
      wristMap.setXYZ(i,point.dot(width),point.dot(up),point.dot(axis)+(side==='Right'?1:0));
    }
  }
  geo.setAttribute('wristMap',wristMap);
  const material=skin.material,original=material.onBeforeCompile;
  material.customProgramCacheKey=()=>'Dante archery guard';
  material.onBeforeCompile=shader=>{
    original(shader);
    shader.uniforms.skinDetail={value:microstructure()};
    shader.vertexShader='attribute vec3 wristMap; varying vec3 wrist;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nwrist=wristMap;');
    shader.fragmentShader='uniform sampler2D skinDetail; varying vec3 wrist;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float rightArm=step(.5,wrist.z);
        float armLength=wrist.z-rightArm;
        float angle=atan(wrist.y,wrist.x)/6.283185;
        vec2 uvSkin=vec2(wrist.x+.57*wrist.y,armLength);
        vec4 pore=texture2D(skinDetail,uvSkin*9.);
        vec4 grime=texture2D(skinDetail,uvSkin*3.9);
        float veins=1.-smoothstep(.0006,.0026,abs(wrist.x+.018*sin(armLength*28.+1.)+.022*(grime.r-.5)));
        float knuckle=1.-smoothstep(.002,.019,abs(armLength+.077));
        float soil=smoothstep(.59,.76,grime.r+.22*(pore.b-.5));
        diffuseColor.rgb*=vec3(.87,.79,.72)*(.8+.39*pore.b);
        diffuseColor.rgb*=1.-vec3(.16,.066,.063)*veins;
        diffuseColor.rgb*=1.-vec3(.07,.22,.25)*knuckle;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.044,.021,.008),soil*.82);
        float guardEdge=.077-abs(armLength-.119);
        float aa=max(.0005,fwidth(armLength));
        float hem=1.-smoothstep(.001,.002+aa,abs(guardEdge-.007));
        float seam=abs(fract(angle*23.+armLength*51.)-.5);
        float stitch=(1.-smoothstep(.2,.36,seam))*(1.-smoothstep(.001,.002+aa,abs(guardEdge-.014)));
        float weave=sin(armLength*264.+9.*sin(angle*6.283));
        vec3 hide=vec3(.096,.032,.01)*(.42+.45*pore.g+.59*pore.b+.21*weave);
        hide=mix(hide,vec3(.39,.19,.054)*(.54+.68*pore.b),max(hem,stitch));
        float wrap=smoothstep(-aa,aa,guardEdge)*(1.-rightArm);
        diffuseColor.rgb=mix(diffuseColor.rgb,hide,wrap);
        diffuseColor.rgb*=1.-.38*(1.-smoothstep(.0,.008,abs(guardEdge)))*(1.-rightArm);
        roughnessFactor=mix(roughnessFactor,.53+.26*grime.r,wrap);
      `);
  };
  const palms={Left:manual(actor,'Left'),Right:manual(actor,'Right')};
  function armature(side){
    const hand=palms[side],elbow=root.getObjectByName('mixamorig'+side+'ForeArm');
    const joint=digit=>at(root.getObjectByName('mixamorig'+side+'Hand'+digit+'1'));
    const base=at(hand.wrist),axis=base.clone().sub(at(elbow)),length=axis.length();
    const back=joint('Index').sub(joint('Pinky')).cross(joint('Middle').sub(base)).multiplyScalar(side==='Left'?1:-1);
    function basis(dir,n){
      const x=V().crossVectors(dir,n).normalize();
      return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,dir,V().crossVectors(x,dir)));
    }
    // Attach preserves the bind pose in metres before the bow moves.
    hands.attach(elbow);
    const local=basis(axis.normalize(),back).invert().multiply(elbow.quaternion);
    return (wrist,dir,dorsal,curl,index,reach)=>{
      reach.normalize();
      elbow.position.copy(wrist).addScaledVector(reach,-length);
      elbow.quaternion.copy(basis(reach,dorsal)).multiply(local);
      hand.shape(curl,.94,index);
      const world=hands.getWorldQuaternion(Q());
      hand.orient(dir.applyQuaternion(world),dorsal.applyQuaternion(world));
    };
  }
  const left=armature('Left'),right=armature('Right');
  hands.attach(skin);
  bow.add(hands);
  return (drum,grab,pump,kick,holding,pull)=>{
    hands.visible=holding>0;
    hands.position.y=-.46*(1-holding);
    if(!holding)return;
    hands.updateWorldMatrix(true,false);
    // The right palm braces the trigger grip. The left works the sliding
    // fore-end and cups the rear flange before lifting the cylinder clear.
    right(V(.108,-.081,.075+.012*kick),V(-.41,.16,-1),V(1,.22,.1),
      3.74+.09*pull,1.95+1.32*kick+.75*pull,V(-.36,.6,-1));
    const wrist=V(-.131,-.102,-.263+.113*pump);
    wrist.lerp(V(-.119,-.01,.181).add(drum.position),grab);
    left(wrist,V(.55,.29+grab*.53,-1),V(-1,-.28+.52*grab,-.05),
      3.64-1.46*grab+.18*pull,3.15-1.12*grab,V(.95,.99+.25*grab,-1.07));
  };
}
