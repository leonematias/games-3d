import * as T from 'three';
import {sun,grid} from './light-field.js';
import {halo} from './mesh.js';

// The depth map stores (world Y + 1) * 4096 as two bytes. The same
// projection shades moving characters, the yard and the water surface.
export const sunlight=`
  uniform sampler2D sunMap;
  float sunTap(vec2 p, float h){
    float roof=dot(texture2D(sunMap,p).rg,vec2(256.,1.))*(255./4096.)-1.;
    return smoothstep(-.018,.012,h-roof);
  }
  float sunlight(vec3 p){
    vec2 uv=(p.xz-p.y*vec2(${sun.slope})-vec2(${sun.origin}))/vec2(${sun.span});
    vec2 d=vec2(.012,.005)/vec2(${sun.span});
    vec2 e=vec2(-.005,.012)/vec2(${sun.span});
    return .25*(sunTap(uv+d,p.y)+sunTap(uv-d,p.y)+sunTap(uv+e,p.y)+sunTap(uv-e,p.y));
  }
`;
const field=`
  varying vec3 site;
  uniform sampler2D lightAtlas;
  uniform float dusk;
  ${sunlight}
  vec3 slice(vec2 p,float layer){
    const float cols=${grid.tiles}.;
    vec2 tile=vec2(mod(layer,cols),floor(layer/cols));
    return texture2D(lightAtlas,(tile+p)/cols).rgb;
  }
  vec3 ambientField(vec3 p){
    vec3 q=(p-vec3(${grid.origin}))/${grid.spacing};
    const vec2 size=vec2(${grid.width}.,${grid.depth}.);
    vec2 st=clamp(q.xz,vec2(.5),size-.5)/size;
    float y=clamp(q.y-.5,0.,${grid.tiles**2-1}.);
    vec3 a=mix(slice(st,floor(y)),slice(st,ceil(y)),fract(y));
    return mix(a,vec3(.81,.93,0.),smoothstep(4.25,5.,p.y));
  }
`;
const shading=`
  vec3 worldN=inverseTransformDirection(normal,viewMatrix);
  float sunVis=sunlight(site+worldN*.026);
  vec3 probe=ambientField(site+worldN*.123);
  float openAir=smoothstep(.23,.83,probe.r);
  float inside=smoothstep(-.15,.42,site.z);
  float facing=.73+.27*worldN.y;
  float sky=.47+.62*probe.g;
  float access=.36+.72*openAir;
  vec3 indirect=mix(vec3(1.52,1.66,1.89),vec3(.36,.52,.91),dusk)*sky;
  // Broad window fill and the warm return from the wood cabinetry.
  float windowLight=inside*(1.-dusk)*(1.-smoothstep(0.,6.,site.z));
  indirect+=vec3(.75,.61,.47)*(1.-probe.g)*inside;
  indirect+=vec3(.84,.94,1.04)*windowLight*(.5+.65*max(0.,-worldN.z));
  float switched=mix(smoothstep(.12,.86,dusk),1.,inside);
  vec3 warm=mix(vec3(1.,.48,.16),vec3(1.,.79,.57),inside);
  indirect+=warm*switched*(.16+3.55*probe.b);
  indirect*=access*facing;
`;
const lights=T.ShaderChunk.lights_fragment_begin.replace(
  'getDirectionalLightInfo( directionalLight, directLight );',
  'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= sunVis;'
);
async function texture(name){
  const t=await new T.TextureLoader().loadAsync('/games-3d/static/navidad/maps/'+name);
  t.flipY=false;t.generateMipmaps=false;t.minFilter=T.LinearFilter;
  return t;
}
export async function loadLighting(){
  const [direct,atlas]=await Promise.all([texture('sun.png'),texture('ambient.webp')]);
  return {sunMap:{value:direct},lightAtlas:{value:atlas},dusk:{value:0}};
}
export function lighting(scene,uniforms){
  const key=new T.DirectionalLight();
  key.position.set(sun.slope[0],1,sun.slope[1]);scene.add(key);
  const materials=new Set(),strings=[];
  scene.traverse(o=>{
    if(o.isMesh)for(const m of [o.material].flat())if(m.isMeshStandardMaterial)materials.add(m);
    if(o.userData.bulbs)strings.push(o);
  });
  const glow=new T.PointsMaterial({map:halo,size:.54,color:0xffab43,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending});
  for(const group of strings){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(group.userData.bulbs,3));
    group.add(new T.Points(g,glow));
  }
  for(const material of materials){
    // Keep special normal handling on the terrier's double-sided coat.
    const compile=material.onBeforeCompile,oldKey=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>oldKey+'-nonos';
    material.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer);
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader='varying vec3 site;\n'+shader.vertexShader.replace('#include <project_vertex>',
        `#include <project_vertex>
        vec4 localSite=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          localSite=instanceMatrix*localSite;
        #endif
        site=(modelMatrix*localSite).xyz;`);
      shader.fragmentShader=field+shader.fragmentShader
        .replace('#include <lights_fragment_begin>',shading+lights)
        .replace('#include <lights_fragment_end>','irradiance+=indirect;\n#include <lights_fragment_end>')
        .replace('#include <opaque_fragment>',`
          vec3 highlights=max(outgoingLight-.68,vec3(0.));
          outgoingLight-=highlights-highlights/(1.+highlights*3.125);
          #include <opaque_fragment>`);
    };
  }
  const day=new T.Color(0xfff0ce),late=new T.Color(0xffad68);
  return night=>{
    uniforms.dusk.value=night;
    glow.opacity=.68*T.MathUtils.smoothstep(night,.18,.88);
    glow.visible=glow.opacity>0;
    key.intensity=3.32*(1-T.MathUtils.smoothstep(night,0,.93));
    key.color.copy(day).lerp(late,Math.min(1,night*1.95));
  };
}
