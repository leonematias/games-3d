// Sculpt on the posed Character Creator skeleton before game scale is applied.
// One set of vertex buffers per species, shared by the canyon, film and wall.
import * as T from 'three';
import {spider,behemoth,riftWorm} from './monster-shapes.js';
import {vesperRunner} from './bastion/runner.js';
import {sculptBrood} from './bastion/brood-shapes.js';
import {siegeBehemoth} from './bastion/behemoth.js';
import {riftBurrower} from './bastion/rift-worm.js';

function cuticle(environment){
  // Striations follow each shell's growth direction, even over bent spines.
  const n=256,texels=new Uint8Array(n*n);
  let seed=211;
  function noise(){return (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;}
  const grain=Array.from({length:n},noise);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const a=x*Math.PI/128,b=y*Math.PI/128;
    const groove=grain[(x+Math.round(2*Math.sin(b*2+a*4)+4*Math.sin(b)))&255];
    const bands=Math.sin(b*15+4*Math.sin(a*3)+Math.sin(a*9));
    texels[x+y*n]=118+groove*63+bands*19+noise()*45-85*noise()**24;
  }
  const map=new T.DataTexture(texels,n,n,T.RedFormat);
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.wrapS=map.wrapT=T.RepeatWrapping;map.needsUpdate=true;
  const shell=new T.MeshStandardMaterial({vertexColors:true,roughness:.33,metalness:.48,
    bumpMap:map,bumpScale:.074,envMap:environment,envMapIntensity:.74});
  shell.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float growth=texture2D(bumpMap,vBumpMapUv).r;
      float stria=texture2D(bumpMap,vBumpMapUv*vec2(.37,.46)).r;
      float scute=smoothstep(.57,.81,stria*.58+growth*.42);
      #ifdef VESPER_CHITIN
      // Keep a continuous highlight across the fine ridges of a small plate.
      diffuseColor.rgb*=mix(vec3(.46,.43,.47),vec3(1.06,1.,.94),scute);
      roughnessFactor+=.04*(1.-scute)+.36*(.64-growth);
      #else
      diffuseColor.rgb*=mix(vec3(.17,.13,.16),vec3(1.22,1.12,.97),scute);
      roughnessFactor+=.09*(1.-scute)+.78*(.72-growth);
      #endif
    `);
  };
  const glow=new T.MeshStandardMaterial({vertexColors:true,toneMapped:false});
  glow.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float k=abs(normal.z);
      outgoingLight=diffuseColor.rgb*(.12+1.58*k*k)+.48*pow(k,8.)*sqrt(diffuseColor.rgb);
      #include <opaque_fragment>
    `);
  };
  return {shell,plates:shell,glow};
}

const V=(...v)=>new T.Vector3(...v);
// One wrapped texture for the translucent wall of each acid sac. Branches
// thin out towards the crown and leave clear windows onto the luminous core.
function bladderSkin(environment){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fffffff0';ctx.fillRect(0,0,512,256);
  ctx.lineCap='round';
  for(let i=0;i<11;i++){
    const x=512*(i+.5)/11,d=i%2?1:-1,h=53+36*Math.sin(i*2);
    ctx.strokeStyle='#415832';ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(x,256);
    ctx.bezierCurveTo(x-17*d,206,x+21*d,153,x,116);
    ctx.stroke();
    for(const sign of [-1,1]){
      ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x,116);
      ctx.bezierCurveTo(x+sign*4,91,x+sign*18,98,x+sign*17,h);
      ctx.stroke();
    }
  }
  const map=new T.CanvasTexture(canvas);
  map.wrapS=T.RepeatWrapping;
  return new T.MeshStandardMaterial({map,vertexColors:true,envMap:environment,roughness:.22,
    transparent:true,opacity:.67,depthWrite:false,metalness:.09});
}

function build(type,skeleton,materials,sculptVesper){
  const joints=new Map();
  skeleton.bones.forEach((bone,i)=>{
    const unpose=new T.Matrix4().multiplyMatrices(bone.matrixWorld,skeleton.boneInverses[i]).invert();
    joints.set(bone.name.replace(/^mixamorig/,''),{i,unpose,point:bone.getWorldPosition(V())});
  });
  const bins=new Map();
  function section(bone,tint,path,{ridge=.35,layer='shell',sides=10,axis=[1,0,0],tip=tint,flex,inward=false}={}){
    if(!bins.has(layer))bins.set(layer,{position:[],uv:[],color:[],skinIndex:[],skinWeight:[],indices:[]});
    const bin=bins.get(layer),joint=joints.get(bone);
    if(flex&&!bin.flex)bin.flex=new Array(bin.position.length).fill(0);
    // Interpolate the profile as well as the spine. Keep exact joint and tip
    // positions, and leave tiny spurs on their cheaper linear profiles.
    if(path.length>=4&&layer!=='glow'){
      const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>V(x,y,z)));
      const radii=new T.CatmullRomCurve3(path.map(([,,,w,h=w],i)=>V(w,h,i)));
      path=curve.getPoints(2*(path.length-1)).map((v,i,a)=>{
        const r=radii.getPoint(i/(a.length-1));
        return [...v.toArray(),r.x,r.y];
      });
    }
    const centers=path.map(([x,y,z])=>V(x,y,z));
    const cross=V(...axis),base=new T.Color(tint),end=new T.Color(tip);
    const origin=bin.position.length/3;
    for(let k=0;k<path.length;k++){
      const t=k/(path.length-1),[,,,w,h=w]=path[k];
      const tangent=centers[Math.min(k+1,path.length-1)].clone().sub(centers[Math.max(0,k-1)]).normalize();
      cross.projectOnPlane(tangent);
      if(cross.lengthSq()<.001)cross.set(0,0,1).projectOnPlane(tangent);
      cross.normalize();
      const up=V().crossVectors(tangent,cross);
      for(let j=0;j<=sides;j++){
        const a=j/sides*Math.PI*2,c=Math.cos(a),s=Math.sin(a)*(inward?-1:1);
        const ridgeLine=Math.abs(s)**12;
        const flute=1+ridge*(.08*Math.cos(6*a)+.22*ridgeLine+.035*Math.sin(11*a+5*t));
        const p=centers[k].clone().addScaledVector(cross,w*c*flute).addScaledVector(up,h*s*flute);
        // Store a relative deformation in bind space. Each actor controls its
        // own influence while sharing the vertex buffers with the entire wave.
        const moved=flex&&flex(p.clone(),t).applyMatrix4(joint.unpose);
        p.applyMatrix4(joint.unpose).toArray(bin.position,bin.position.length);
        if(moved)moved.sub(p).toArray(bin.flex,bin.flex.length);
        else if(bin.flex)bin.flex.push(0,0,0);
        bin.uv.push(j/sides,t);
        const ink=base.clone().lerp(end,t**4);
        if(layer!=='glow')ink.multiplyScalar((.29+.76*t)*(1+ridge*(.83*ridgeLine+.32*Math.cos(4*a))));
        ink.toArray(bin.color,bin.color.length);
        bin.skinIndex.push(joint.i,0,0,0);bin.skinWeight.push(1,0,0,0);
        const i=origin+k*(sides+1)+j;
        if(j<sides&&k<path.length-1)bin.indices.push(i,i+1,i+sides+1,i+1,i+sides+2,i+sides+1);
      }
    }
  }
  function bulb(bone,c,x,y,z,w,h,d,layer='shell'){
    section(bone,c,[-1,-.74,0,.74,1].map(k=>{
      const r=Math.sqrt(1-k*k);
      return [x,y,z+d*k,w*r,h*r];
    }),{ridge:0,layer,sides:12});
  }
  const sculpt={section,bulb,at:name=>joints.get(name).point.clone()};
  if(sculptVesper)sculptVesper(sculpt,type);
  else if(type==='boss')behemoth(sculpt);
  else if(type==='worm')riftWorm(sculpt);
  else spider(sculpt,type);
  return Array.from(bins,([layer,bin])=>{
    const geo=new T.BufferGeometry();
    for(const [name,size] of Object.entries({position:3,color:3,uv:2,skinWeight:4,skinIndex:4})){
      const Attribute=name==='skinIndex'?T.Uint16BufferAttribute:T.Float32BufferAttribute;
      geo.setAttribute(name,new Attribute(bin[name],size));
    }
    geo.setIndex(bin.indices);geo.computeVertexNormals();
    if(bin.flex){
      geo.morphTargetsRelative=true;
      geo.morphAttributes.position=[new T.Float32BufferAttribute(bin.flex,3)];
    }
    return {geo,layer,material:materials[layer]};
  });
}

export function monsterSkins(environment,narrative){
  const templates=new Map(),materials=cuticle(environment);
  let vesperMaterials;
  if(narrative){
    const shell=materials.shell.clone();
    shell.onBeforeCompile=materials.shell.onBeforeCompile;
    shell.defines.VESPER_CHITIN=1;
    shell.bumpScale=.042;
    const carrier=new T.MeshStandardMaterial({vertexColors:true,envMap:environment,roughness:.28,emissive:0x4a0e02});
    vesperMaterials={shell,plates:shell,ram:shell,siege:shell,mantle:shell,flanks:shell,
      coil0:shell,coil1:shell,coil2:shell,coil3:shell,
      glow:materials.glow,carrier,membrane:bladderSkin(environment)};
  }
  return (model,type)=>{
    const sculpt=narrative&&({small:vesperRunner,medium:vesperRunner,large:sculptBrood,spitter:sculptBrood,
      boss:siegeBehemoth,worm:riftBurrower})[type];
    if(type==='medium'&&!sculpt)return;
    let skeleton;
    model.traverse(n=>{
      if(!n.isSkinnedMesh)return;
      skeleton??=n.skeleton;
      if(sculpt||/^(Eyes|arth_spines|arth_plate_shell|quad_spikes_ankylosaur)$/.test(n.name))n.visible=false;
    });
    if(!templates.has(type))templates.set(type,build(type,skeleton,sculpt?vesperMaterials:materials,sculpt));
    for(const {geo,material,layer} of templates.get(type)){
      const skin=new T.SkinnedMesh(geo,material);
      skin.name='Chitin_'+layer;
      skin.bind(skeleton,new T.Matrix4());
      skin.castShadow=skin.receiveShadow=material!==materials.glow&&!material.transparent;
      skin.visible=!['ram','carrier','siege'].includes(layer);
      model.add(skin);
    }
  };
}
