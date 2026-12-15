import * as T from 'three';
import {TgcLoader} from '../meshviewer/tgc-loader.js';

const {sin,cos,PI}=Math;
const sources={
  spruce:['BlueSpruce','cypress'],pine:['Pino'],beech:['BeechTree','ginkgo'],
  aspen:['AspenClump','elm'],oak:['WhiteOak','elm']
};
const species=Object.keys(sources);
const treeRange=1150,blendWidth=40;
function randomSequence(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}

// Reuse the library's branch cards with the finer foliage maps from Golden Fare.
async function loadTree(kind){
  const [name,leaves]=sources[kind],xmlDir='Meshes/Trees/'+name;
  const loader=new TgcLoader({anisotropy:4});
  const fileUrl=loader.fileUrl.bind(loader);
  loader.fileUrl=path=>leaves&&path.endsWith('/leaves.png')
    ? '/games-3d/static/golden-fare/assets/canopy/'+leaves+'.webp':fileUrl(path);
  const response=await fetch(fileUrl(xmlDir+'/'+name+'-TgcScene.xml'));
  if(!response.ok)throw Error('Unable to load '+name);
  const {object}=await loader.load(await response.text(),{xmlDir});
  const mesh=object.getObjectByProperty('isMesh',true);
  object.updateMatrixWorld(true);
  const geo=mesh.geometry.applyMatrix4(mesh.matrixWorld);
  geo.computeBoundingBox();
  const {min,max}=geo.boundingBox,h=max.y-min.y;
  geo.translate(0,-min.y,0).scale(1/h,1/h,1/h);
  mesh.removeFromParent();
  for(const m of [].concat(mesh.material)){
    m.side=T.DoubleSide;
    if(!m.alphaTest)continue;
    m.transparent=false;
    m.depthWrite=true;
    m.alphaTest=.33;
    // Lift shaded branches and tint the library's snow-dusted pine for the valley.
    m.emissiveMap=m.map;
    m.emissive.setRGB(.18,.2,.13);
    if(kind==='pine'){
      m.color.set(0x346847);
      m.emissive.setRGB(.016,.045,.028);
      m.emissiveMap=null;
    }
    if(kind==='spruce')m.color.setRGB(1.1,1.6,2.05);
  }
  return mesh;
}

// Bake one transparent silhouette per species using the valley light. The far
// instances face the eye and use just two triangles apiece, even on the ridges.
function silhouette(renderer,model){
  const scene=new T.Scene(),sun=new T.DirectionalLight(0xffedd2,2.25);
  sun.position.set(54,78,-65);
  scene.add(model,sun,new T.HemisphereLight(0xd0e7ff,0x918472,1.62));
  const camera=new T.OrthographicCamera(-.53,.53,1.03,-.03,.01,6);
  camera.position.z=3;
  const target=new T.WebGLRenderTarget(512,512,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const alpha=renderer.getClearAlpha(),previous=renderer.getRenderTarget();
  renderer.setClearAlpha(0);
  renderer.setRenderTarget(target);
  renderer.render(scene,camera);
  renderer.setRenderTarget(previous);
  renderer.setClearAlpha(alpha);
  scene.remove(model);
  const material=new T.MeshBasicMaterial({map:target.texture,alphaTest:.24});
  return new T.Mesh(new T.PlaneGeometry(1.06,1.06).translate(0,.5,0),material);
}

// Three r158 forces opaque materials to alpha 1 under NormalBlending.
// Keep depth writes, but pass the filtered leaf edge and LOD fade to MSAA.
function treeMaterial(material,sprite,msaa){
  material.blending=T.NoBlending;
  material.customProgramCacheKey=()=>'forest:'+sprite+':'+msaa;
  material.alphaToCoverage=msaa;
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float treeFade; varying float coverage;\n'+shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ncoverage=treeFade;');
    shader.fragmentShader='varying float coverage;\n'+shader.fragmentShader
      .replace('#include <alphatest_fragment>',`
        ${sprite?'diffuseColor.rgb/=max(diffuseColor.a,.01);':''}
        #ifdef USE_ALPHATEST
          ${msaa?'diffuseColor.a=smoothstep(alphaTest-.16,alphaTest+.16,diffuseColor.a);':'#include <alphatest_fragment>'}
        #endif
        ${msaa?'diffuseColor.a*=coverage;':`
          float grain=fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
          if(${sprite?'grain':'1.0-grain'}>=coverage) discard;
        `}
      `);
  };
}

export async function treeLibrary(renderer){
  const trees=await Promise.all(species.map(loadTree));
  const msaa=renderer.getContext().getContextAttributes().antialias;
  return Object.fromEntries(trees.map((model,i)=>{
    const far=silhouette(renderer,model);
    treeMaterial(far.material,true,msaa);
    for(const m of [].concat(model.material))treeMaterial(m,false,msaa);
    return [species[i],[far,model]];
  }));
}

// Sample the two triangles in each ten-metre terrain square. The analytic
// hillside can be several metres above the rendered ground on steep slopes.
export function groundHeight(land,x,z){
  const a=Math.floor(x/10)*10,b=Math.floor(z/10)*10;
  const u=(x-a)/10,v=(z-b)/10;
  if(u+v<1)return (1-u-v)*land(a,b)+u*land(a+10,b)+v*land(a,b+10);
  return (u+v-1)*land(a+10,b+10)+(1-v)*land(a+10,b)+(1-u)*land(a,b+10);
}

export function forest(group,ground,land,clear,library,span=1160){
  const rand=randomSequence(923),patches=new Map();
  const totals=Object.fromEntries(species.map(k=>[k,0]));
  const matrix=new T.Matrix4(),scale=new T.Vector3();
  const colors=ground.geometry.attributes.color;
  const {widthSegments:cols,heightSegments:rows}=ground.geometry.parameters;
  // Shade terrain vertices locally, without another texture or shadow pass.
  function shadeFloor(x,z,height){
    const u=x/10+cols/2,v=z/10+rows/2,r=.055*height;
    for(let j=Math.ceil(v-r);j<=v+r;j++)for(let i=Math.ceil(u-r);i<=u+r;i++){
      const weight=1-((i-u)**2+(j-v)**2)/(r*r);
      if(weight<=0)continue;
      const n=j*(cols+1)+i;
      colors.setXYZ(n,colors.getX(n)*(1-.31*weight),colors.getY(n)*(1-.24*weight),colors.getZ(n)*(1-.17*weight));
    }
  }
  function plant(x,z,kind,height){
    if(!clear(x,z))return;
    const y=groundHeight(land,x,z);
    if(y< -3||y>160)return;
    // Keep mature trees off near-vertical cliff faces.
    if(y>45&&Math.hypot(land(x+5,z)-land(x-5,z),land(x,z+5)-land(x,z-5))>14)return;
    const width=height*(.77+rand()*.51);
    matrix.makeRotationY(rand()*PI*2).scale(scale.set(width,height,width)).setPosition(x,y,z);
    const color=new T.Color().setHSL(.12+rand()*.46,.23+rand()*.29,.77+rand()*.22);
    if(kind==='aspen'||kind==='beech')color.setRGB(1,.62+rand()*.44,.48+rand()*.42);
    const key=Math.floor(x/125)+','+Math.floor(z/125);
    if(!patches.has(key))patches.set(key,{trees:[],bounds:new T.Box3(),padding:0});
    const patch=patches.get(key);
    const sphere=new T.Sphere(new T.Vector3(x,y+height*.5,z),height*.8);
    patch.trees.push({kind,matrix:matrix.clone(),color,sphere,width,height,detail:Math.max(180,130+height*4)});
    patch.bounds.expandByPoint(sphere.center);
    patch.padding=Math.max(patch.padding,sphere.radius);
    totals[kind]++;
    if(y<68)shadeFloor(x,z,height);
  }
  // Older trees with smaller neighbors, grouped by elevation and soil.
  for(let i=0;i<7600*span/1160;i++){
    const x=(rand()-.5)*span,z=rand()*6320-3160;
    const y=land(x,z);
    if(y< -4||y>175||sin(z*.037+x*.021)+cos(x*.051-z*.016)<-.61)continue;
    const pick=rand(),alpine=y>62;
    const kind=alpine?(pick<.63?'spruce':pick<.87?'pine':'beech'):
      pick<.38?'spruce':pick<.57?'pine':pick<.75?'oak':pick<.89?'aspen':'beech';
    const height=(kind==='oak'?15:kind==='aspen'?18:23)+rand()*15;
    plant(x,z,kind,height);
    const count=1+Math.floor(rand()*4);
    for(let j=0;j<count;j++){
      const a=rand()*2*PI,r=7+rand()*24;
      plant(x+r*cos(a),z+r*sin(a),rand()<.82?kind:'spruce',height*(.4+rand()*.52));
    }
  }
  // A patch owns its full canopy bounds, including trees on the cell edge.
  for(const patch of patches.values())patch.bounds.expandByScalar(patch.padding);

  function batch(kind,near){
    const source=library[kind][Number(near)];
    const mesh=new T.InstancedMesh(source.geometry,source.material,totals[kind]);
    const fade=new T.InstancedBufferAttribute(new Float32Array(totals[kind]),1);
    mesh.geometry.setAttribute('treeFade',fade.setUsage(T.DynamicDrawUsage));
    mesh.name='forest:'+kind+(near?':near':':far');
    mesh.frustumCulled=false; // Individual instances are culled below.
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.setColorAt(0,new T.Color());
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    group.add(mesh);
    return mesh;
  }
  const batches=Object.fromEntries(species.map(kind=>[kind,[batch(kind,false),batch(kind,true)]]));
  const meshes=Object.values(batches).flat();
  function submit(mesh,transform,color,fade){
    mesh.geometry.attributes.treeFade.setX(mesh.count,fade);
    mesh.setMatrixAt(mesh.count,transform);
    mesh.setColorAt(mesh.count++,color);
  }
  return (camera,frustum)=>{
    for(const mesh of meshes)mesh.count=0;
    for(const {bounds,trees} of patches.values()){
      if(bounds.distanceToPoint(camera.position)>treeRange||!frustum.intersectsBox(bounds))continue;
      for(const tree of trees){
        const d2=tree.sphere.center.distanceToSquared(camera.position);
        if(d2>treeRange*treeRange||!frustum.intersectsSphere(tree.sphere))continue;
        // Blend each tree independently over a band well beyond the player.
        const distance=Math.sqrt(d2),[sprite,model]=batches[tree.kind];
        const mix=T.MathUtils.smoothstep(distance,tree.detail,tree.detail+blendWidth);
        // Both shapes cover some of the same samples. Ease their opacity
        // separately so the crown stays dense in the middle of the blend.
        if(mix<1)submit(model,tree.matrix,tree.color,Math.sqrt(1-mix));
        if(mix>0){
          const p=tree.sphere.center,eye=camera.position;
          matrix.makeRotationY(Math.atan2(eye.x-p.x,eye.z-p.z))
            .scale(scale.set(tree.width,tree.height,1)).copyPosition(tree.matrix);
          const horizon=1-T.MathUtils.smoothstep(distance,treeRange-330,treeRange);
          submit(sprite,matrix,tree.color,Math.sqrt(mix)*horizon);
        }
      }
    }
    for(const mesh of meshes){
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
      for(const attr of [mesh.instanceMatrix,mesh.instanceColor,mesh.geometry.attributes.treeFade]){
        attr.updateRange.count=mesh.count*attr.itemSize;
        attr.needsUpdate=true;
      }
    }
  };
}
