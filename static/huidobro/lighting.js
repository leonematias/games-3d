import * as T from 'three';
import {group,oval,halo,bake,pi} from '../navidad/mesh.js';
import {rearOffset} from './walk.js';
import {tree} from './hall.js';
import {filterMap} from './rendering.js';

// The static diffuse pass costs one texture sample. Add view-dependent
// reflections on the polished floors and a local warm pool by the tree.
export function lighting(scene,rooms,bytes,candlelight={value:0}){
  const light={value:0};
  let offset=0;
  for(const room of rooms)for(const m of room.children){
    const mat=m.material;
    if(mat.isMeshBasicMaterial){
      if(mat.map)mat.onBeforeCompile=filterMap;
      continue;
    }
    const g=m.geometry,n=g.attributes.position.count,color=g.attributes.color;
    const rgb=color?.array??new Float32Array(n*3).fill(1);
    for(let i=0;i<rgb.length;i++)rgb[i]*=3*(bytes[offset++]/255)**2;
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    m.material=new T.MeshBasicMaterial({map:mat.map,color:mat.color,vertexColors:true});
    m.material.onBeforeCompile=shader=>{
      filterMap(shader);
      shader.uniforms.treeLight=light;
      shader.uniforms.candlelight=candlelight;
      shader.vertexShader='varying vec3 site; varying vec3 norm;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        site=position;
        norm=normal;`);
      shader.fragmentShader='varying vec3 site; varying vec3 norm; uniform float treeLight, candlelight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 view=normalize(cameraPosition-site);
        vec3 N=normalize(norm);
        vec3 reflected=reflect(-view,N);
        vec3 source=site.z<0.?vec3(0.,2.47,-2.42):vec3(1.38,2.54,2.0);
        const float shift=${rearOffset.toFixed(2)};
        bool rear=site.x<shift-2.32;
        bool office=!rear && site.x< -2.31 && site.z<1.7;
        bool bath=site.x< -2.45 && site.x> -4.27 && site.z>3.81;
        if(rear) source=site.z<-.19?vec3(shift-4.28,2.66,-1.39):vec3(shift-4.32,2.45,2.16);
        if(office) source=vec3(-3.76,2.45,-.47);
        if(bath) source=vec3(-2.65,1.85,4.645);
        vec3 lamp=normalize(source-site);
        float shine=max(dot(lamp,reflected),0.);
        vec3 windowSite=rear?vec3(shift-6.,1.56,1.53):office?vec3(-5.13,1.48,-.47):vec3(0.,1.39,-4.75);
        float sky=max(dot(normalize(windowSite-site),reflected),0.);
        float gloss=(site.x>2.47 && site.x<2.805 && site.y>1.32 && site.y<2. && site.z<-.82) || distance(site,vec3(.51,.74,4.284))<.56 ? .68 : .064;
        if(site.y>3.1){
          outgoingLight*=vec3(.73,.76,.81);
          gloss=0.;
        }else if(office) outgoingLight*=vec3(.85,.89,.98);
        if(bath&&site.y<3.1){
          outgoingLight*=vec3(.89,.92,.99);
          if(site.z<5.26 && site.y<2.1) gloss=.46;
        }
        outgoingLight+=vec3(1.,.955,.892)*gloss*(pow(shine,118.)+.45*pow(sky,67.));
        if(site.y<3.1 && site.z<0. && site.x> -2.2) outgoingLight*=1.-.38*candlelight;
        vec3 toCake=vec3(.958,1.01,-2.51)-site;
        outgoingLight+=vec3(1.,.42,.095)*candlelight*.016/(.045+dot(toCake,toCake)*2.);
        vec3 treeVector=vec3(${tree.join(',')})-site;
        outgoingLight+=diffuseColor.rgb*vec3(2.55,1.25,.33)*treeLight/(.7+dot(treeVector,treeVector)*4.);
        if(site.y<.002 && N.y>.98){
          float spot=pow(shine,175.);
          float windowGlow=pow(sky,18.);
          outgoingLight+=vec3(.96,.97,1.)*(.38*spot+.22*windowGlow)*min(1.,outgoingLight.g*4.);
        }
        #include <opaque_fragment>`);
    };
  }
  if(offset!==bytes.length)throw new Error('Rebuild the lighting with backend/huidobro/bake.mjs');
  scene.add(new T.HemisphereLight(0xfff7e8,0xd9beac,1.95));
  const key=new T.DirectionalLight(0xfff1dc,1.47);
  key.position.set(2,4,-3);scene.add(key);
  const bulbs=group(rooms[1],...tree),dots=group(bulbs);
  const spark=new T.SpriteMaterial({map:halo,blending:T.AdditiveBlending,color:0xffb53d,opacity:.71,depthWrite:false});
  for(let j=0;j<43;j++){
    const angle=j*2*pi/7.6,r=.336-j*.0065;
    const x=r*Math.sin(angle),y=-.362+j*.021,z=r*Math.cos(angle);
    oval(dots,0xffefad,x,y,z,.013,.013,.013);
    const glow=new T.Sprite(spark);
    glow.position.set(x,y,z);glow.scale.setScalar(.159);bulbs.add(glow);
  }
  bake(dots);
  dots.children[0].material=new T.MeshBasicMaterial({color:0xfffaeb});
  return on=>{bulbs.visible=on;light.value=Number(on)};
}
