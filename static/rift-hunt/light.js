import {horizon} from './visibility.js';
import * as T from 'three';
import {microstructure} from './microstructure.js';

// Bake a small tile of water bead normals once. Mipmaps gradually merge
// the tiny highlights into the waxy surface as each frond recedes.
function beads(){
  const n=512,data=new Uint8Array(n*n*4);
  let seed=1877;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<1540;i++){
    const x=rand()*n,y=rand()*n,r=1+rand()**5*5.5;
    for(let j=Math.floor(y-r);j<=y+r;j++)for(let k=Math.floor(x-r);k<=x+r;k++){
      const u=(k-x)/r,v=(j-y)/r,d=u*u+v*v;
      if(d>1)continue;
      const p=((j&511)*n+(k&511))*4;
      data[p]=(u+1)*127;data[p+1]=(v+1)*127;
      data[p+2]=Math.sqrt(1-d)*255;data[p+3]=255;
    }
  }
  const map=new T.DataTexture(data,n,n);
  map.wrapT=map.wrapS=T.RepeatWrapping;
  map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipMapLinearFilter;
  return map;
}

// The front crosses the grove at about four metres per second.
export const canopyWind=`
  uniform vec2 slope;
  uniform float span;
  uniform float clock;
  varying vec2 windUV;
  float gust(vec2 root,float t){
    float wave=t-.22*root.x-.11*root.y+.39*sin(.43*t+.32*root.y);
    return smoothstep(-.3,1.,sin(wave))*(.73+.27*sin(.67*t-.21*root.x));
  }
  vec2 drift(vec3 pos){
    vec2 crown=pos.xz+(7.-pos.y)*slope;
    float phase=2.35*clock+dot(crown,vec2(.8,.46));
    float pulse=gust(crown,clock);
    return (pulse*vec2(.122,.06)+vec2(.028,.018)*sin(phase))/span;
  }
`;
// Sample the same displacement for a frond and the bead hanging from its tip.
export const breeze=`
  ${canopyWind}
  uniform sampler2D pressure;
  vec2 displacement(vec3 root){
    return (texture2D(pressure,root.xz/256.+.5).rg*255.-128.)/127.;
  }
  vec3 bend(vec3 root,float t,float reach,float phase,float stiffness){
    float pulse=gust(root.xz,t);
    float sway=sin(t*2.35+phase-reach*1.4);
    float flutter=sin(t*6.7+phase*2.1-reach*2.7);
    float drag=.022*sway+pulse*(.105+.033*sway+.018*flutter);
    vec2 push=vec2(drag,drag*.51+.023*sway);
    vec2 shove=displacement(root);
    float flex=1.-.74*stiffness;
    push+=flex*shove;
    float arc=(.023+.053*pulse)*flutter*(1.-stiffness)-.57*dot(shove,shove)*flex;
    return vec3(push.x,arc,push.y)*reach;
  }
`;

// The moving canopy and fixed trunks share the same world projection.
export const shadowHeight=`
  uniform sampler2D shade;
  float roof(vec2 st,vec2 wind){
    float rigid=texture2D(shade,st).g;
    float flexible=texture2D(shade,st-wind).b;
    return max(rigid,flexible)*26.-1.;
  }
`;

// R/B measure occlusion at the ground and eye, G estimates reflected sun.
const field=`
  ${shadowHeight}
  uniform sampler2D ambientMap;
  uniform vec2 slope;
  uniform float span;
  uniform vec3 animal;
  varying vec3 site;
  varying vec2 windUV;
  float sunTap(vec2 st,float height){
    return smoothstep(-.24,.09,height-roof(st,windUV));
  }
  float softSun(vec3 pos){
    vec2 uv=(pos.xz-pos.y*slope)/span+.5;
    vec2 p=vec2(.044,.017)/span;
    return .25*(sunTap(uv+p,pos.y)+sunTap(uv-p,pos.y)+
      sunTap(uv+vec2(p.y,-p.x),pos.y)+sunTap(uv+vec2(-p.y,p.x),pos.y));
  }
`;

const leaf=`
  vec3 eye=normalize(cameraPosition-site);
  vec3 light=normalize(vec3(slope.x,1.,slope.y));
  vec3 blade=normalize(leafNormal);
  if(dot(eye,blade)<0.)blade=-blade;
  float facing=dot(blade,light);
  float backlit=max(0.,dot(-eye,light));
  // Thin green tissue transmits sunlight. Keep darker veins and older
  // leaf tips opaque, and catch the sky on waxy, upward-facing curves.
  float thin=smoothstep(.018,.26,diffuseColor.g);
  float transmit=max(0.,-facing)*(.52+backlit*backlit)*(.52+.48*thin);
  vec2 veins=vec2(dFdx(thin),dFdy(thin));
  vec3 ripple=normalize(blade+vec3(veins.x,veins.y,veins.x)*.36);
  float gloss=pow(max(0.,dot(ripple,normalize(light+eye))),30.);
  float sky=pow(1.-clamp(dot(eye,ripple),0.,1.),3.)*max(0.,ripple.y);
  vec3 lit=vec3(1.42,1.22,.8)*(.6+.74*max(0.,facing))+vec3(2.2,1.47,.43)*transmit;
  vec4 wear=texture2D(micro,vMapUv*3.1);
  float nearLeaf=1.-smoothstep(5.,16.,distance(site,cameraPosition));
  float age=smoothstep(.58,.76,wear.r+.12*(wear.b-.5));
  float holes=smoothstep(.69,.76,wear.r)*wear.g;
  if(holes*nearLeaf>.7)discard;
  vec3 base=diffuseColor.rgb;
  float dryEdge=smoothstep(.47,.97,age+.23*wear.a)*nearLeaf;
  base=mix(base,vec3(1.43,.66,.16)*max(base.g,.066),dryEdge*.86);
  base*=.86+.27*wear.b+.36*(wear.r-.5);
  // A raised midrib and side veins catch transmitted light on broad blades.
  vec2 bladeUv=fract(2.*vMapUv)-.5;
  float rib=abs(bladeUv.x);
  float branches=abs(fract((bladeUv.y-.69*rib+.43*rib*rib)*19.+.42*wear.r)-.5);
  float lines=(1.-smoothstep(.001,.01,rib))+.38*(1.-smoothstep(.013,.086,branches));
  base+=vec3(.09,.087,.019)*thin*nearLeaf*lines;
  base=mix(base,vec3(dot(base,vec3(.26,.63,.11))),.14);
  diffuseColor.rgb=base*mix(ambient*(1.+.26*blade.y),lit,sun);
  diffuseColor.rgb+=vec3(.8,.92,1.)*(sky*.19*openSky+gloss*(.044+.76*sun))*(.15+.85*thin);
  // Water beads and the leaf's ridged cuticle reflect the bright sky.
  vec4 bead=texture2D(beadMap,vMapUv*2.47);
  vec3 drop=normalize(ripple*bead.b+vec3(bead.x-.5,0.,bead.y-.5)+blade*.48);
  vec3 halfDir=normalize(eye+light);
  float pin=pow(max(0.,dot(drop,halfDir)),14.)*bead.a;
  float shine=pow(max(0.,dot(ripple,halfDir)),67.)*max(.0,ripple.y);
  float moisture=pin*1.7+shine*(.19+smoothstep(.05,.8,length(veins)*3.));
  diffuseColor.rgb+=vec3(1.,.97,.81)*moisture*(.34*openSky+sun*1.46);
  diffuseColor.rgb*=vec3(1.04,.97,.87);
  diffuseColor.rgb+=base*vec3(.74,.81,.18)*transmit*(sun+.24*openSky);
`;

const wood=`
  // Warm, rain-darkened ridges. Transition to moss and exposed root grain
  // in patches at the foot of each trunk without changing its silhouette.
  vec3 growth=texture2D(rootMap,vMapUv*vec2(.81,.64)+.26).rgb;
  vec4 scurf=texture2D(micro,vMapUv*.87);
  vec3 north=normalize(cross(dFdx(site),dFdy(site)));
  float shelter=.36*north.z-.24*north.x+.24*north.y;
  float moss=smoothstep(.36,.73,scurf.r+.24*shelter+.23*growth.g+.14*(scurf.b-.5));
  float foot=1.-smoothstep(.05,2.8,site.y+1.1*growth.r);
  diffuseColor.rgb=mix(diffuseColor.rgb*vec3(1.28,1.,.9),growth,
    (.12+.52*foot)*(.49+.51*moss));
  float colony=moss*(.36+.64*foot)*(.94-.61*sun);
  vec3 velvet=mix(vec3(.019,.038,.008),vec3(.23,.31,.048),scurf.b*scurf.g);
  diffuseColor.rgb=mix(diffuseColor.rgb,velvet,colony);
  diffuseColor.rgb*=.78+.42*scurf.b;
  diffuseColor.rgb*=mix(ambient*vec3(1.71,1.27,1.03)+vec3(.065,.035,.018),vec3(2.34,1.7,1.17),sun);
`;

const mud=`
  // Patchy saturated soil, tiny breaks in the water surface and a soft
  // reflection of the canopy opening at grazing angles.
  vec3 eye=normalize(cameraPosition-site);
  float grain=texture2D(map,vMapUv).r;
  float coarse=texture2D(map,vMapUv*.38+vec2(.31,.45)).r;
  vec2 flow=site.xz+vec2(.41*sin(site.z*3.4),.23*sin(site.x*4.1));
  float silt=texture2D(map,vMapUv*.51+vec2(.21,-.15)).r;
  float basin=.48*sin(flow.x*2.6+flow.y*2.)+.35*cos(flow.y*5.3-flow.x)
    +.19*sin(site.z*17.+7.*site.x)+.16*cos(9.*site.x-4.*flow.y);
  vec4 grit=texture2D(micro,site.xz*.83);
  float wet=moistureLevel;
  float pool=smoothstep(.34,.62,basin+coarse*1.55-.55*site.y-2.3*grain+1.14*silt
    +.57*wet+.39*(grit.r-.5)+.15*(grit.b-.5));
  outgoingLight*=mix(vec3(.96,.93,.87),vec3(.56,.66,.65),wet)*(.73+.51*grit.b);
  outgoingLight+=vec3(.15,.17,.16)*wet*pool*(1.-grain)*openSky;
  float gloss=smoothstep(.03,.21,grain);
  float fresnel=pow(1.-clamp(eye.y,0.,1.),3.);
  vec2 reflection=site.xz-eye.xz*(2.2+grain*1.5);
  float opening=texture2D(ambientMap,reflection/span+.5,2.).b;
  float ripple=pow(max(dot(normal,normalize(vViewPosition)),0.),4.);
  float sparkle=pool*(.08+.95*gloss)*fresnel*(1.-opening*.89);
  sparkle+=(.17+ripple)*smoothstep(.085,.265,grain)*1.19;
  outgoingLight*=.84-.25*pool;
  outgoingLight+=mix(vec3(.21,.29,.31),vec3(1.12,.94,.73),sun)*sparkle*openSky;
`;

// Share the sky gradient with the background. A tree against the bright
// sky should disappear into warm air, while its base meets cool valley fog.
export const skyGradient=`
  vec3 skyColor(vec3 dir){
    float t=smoothstep(.035,.39,dir.y+.018*sin(dir.z*39.+dir.x*51.));
    return mix(vec3(.305,.429,.41),vec3(1.,.914,.621),t);
  }
`;

// Stable, interleaved coverage keeps the normal depth buffer, even where
// several layers of cutout leaves overlap. Never animate the threshold.
export const fadePixels=`
  if(coverage<1.){
    float threshold=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    if(coverage<=threshold)discard;
  }
`;

export function lighting(uniforms,rootMap) {
  const beadMap=beads();
  return function forestMaterial(material,kind){
    const leaves=kind==='leaves'||kind==='crown',floor=kind==='floor',bark=kind==='wood';
    material.customProgramCacheKey=()=>kind;
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms,{micro:{value:microstructure()},rootMap:{value:rootMap},beadMap:{value:beadMap}});
      const blade=leaves?'varying vec3 leafNormal;':floor?'varying float moistureLevel;':'';
      const fading=!floor&&kind!=='litter'&&kind!=='debris';
      const mixIn=fading?'varying float coverage;':'';
      shader.vertexShader=mixIn+(fading?'attribute float fadeEnd;':'')+blade+'uniform vec3 animal;varying vec3 site;\n'+
        (leaves||bark?breeze:canopyWind)+(leaves?'attribute float flex;\n':'')+
        shader.vertexShader.replace('#include <project_vertex>',`
          ${fading?'coverage=1.;':''}
          #ifdef USE_INSTANCING
            vec3 foot=instanceMatrix[3].xyz;
            ${leaves?`
              mat3 basis=mat3(instanceMatrix);
              vec3 size2=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
              float reach=flex*min(sqrt(size2.y),3.);
              float phase=foot.x*1.71+foot.z+basis[0].x*4.;
              vec3 delta=bend(foot,clock,reach,phase,step(2.,size2.y)*.67);
              // Convert the world-space wind back to each plant's local axes.
              transformed+=(delta*basis)/size2;
              leafNormal=normalize(basis*(normal/size2)+delta*.67);
            `:bark?`
              mat3 basis=mat3(instanceMatrix);
              float h=length(basis[1]);
              float reach=max(0.,position.y)*smoothstep(3.,16.,h)*1.7;
              // A sapling flexes from its base. Leave the buttress roots fixed.
              float sapling=(1.-smoothstep(.19,.75,length(basis[0])))*smoothstep(1.9,3.1,h);
              reach+=sapling*pow(clamp(position.y,0.,1.),2.)*3.3;
              vec3 delta=bend(foot,clock-.32,reach,foot.x*.3+foot.z,1.);
              transformed+=(delta*basis)/vec3(dot(basis[0],basis[0]),h*h,dot(basis[2],basis[2]));
            `:''}
            site=(instanceMatrix*vec4(transformed,1.)).xyz;
            ${fading?'if(fadeEnd>0.)coverage=1.-smoothstep(.76*fadeEnd,fadeEnd,distance(site,cameraPosition));':''}
          #else
            site=transformed;
          #endif
          ${floor?'moistureLevel=color.b;vColor.b=color.r*.92;':''}
          windUV=drift(site);
          #include <project_vertex>`);
      shader.fragmentShader=skyGradient+mixIn+blade+'uniform sampler2D rootMap,beadMap,micro;\n'+field+
        shader.fragmentShader.replace('#include <alphatest_fragment>',`
          #include <alphatest_fragment>
          ${fading?fadePixels:''}
          float sun=${leaves?'sunTap((site.xz-site.y*slope)/span+.5,site.y)':'softSun(site)'};
          vec3 ao=texture2D(ambientMap,site.xz/span+.5).rgb;
          float lift=smoothstep(.06,1.72,site.y);
          float block=mix(ao.r,ao.b,lift)*(1.-smoothstep(1.72,5.3,site.y));
          float openSky=1.-.83*block;
          vec3 ambient=vec3(.32,.43,.52)*openSky+vec3(.115,.21,.058)*ao.g;
          ${leaves?leaf+(kind==='crown'?`
            float l=dot(diffuseColor.rgb,vec3(.3,.61,.09));
            diffuseColor.rgb=l*(site.x>0.?vec3(5.2,.3,.083):vec3(3.15,1.12,.095));
          `:''):bark?wood:`
            ${kind==='litter'?`
              float dry=diffuseColor.g*(.5+texture2D(micro,site.xz*1.2).r);
              diffuseColor.rgb=vec3(1.25,.49,.15)*dry+vec3(.037,.012,.002);
            `:''}
            diffuseColor.rgb*=mix(ambient,vec3(1.94,1.51,1.04),sun)*(.59+.41*openSky);
            vec2 offset=site.xz-animal.xz;
            diffuseColor.rgb*=mix(.14,1.,smoothstep(0.,3.,length(offset)));
          `}
        `).replace('#include <opaque_fragment>',`
          ${floor?mud:''}
          ${bark?`
            vec3 n=inverseTransformDirection(normal,viewMatrix);
            float edge=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
            float sheen=(.07+.37*edge*edge)*max(0.,n.y+.12);
            outgoingLight+=vec3(.68,.82,.88)*sheen*(.34*openSky+.66*sun)*(.2+moss);
            float side=pow(max(0.,dot(n,normalize(vec3(.53,.6,-.56)))),3.);
            outgoingLight+=vec3(.93,.58,.31)*side*(.026+growth.r)*(.39+openSky);
          `:''}
          #include <opaque_fragment>
          ${floor?'gl_FragColor.a=1.-pool;':''}`).replace('#include <fog_fragment>',`
          #include <fog_fragment>
          vec3 ray=site-cameraPosition;
          float farMist=smoothstep(43.,${horizon.toFixed(1)},length(ray));
          if(farMist>0.){
            vec3 sky=span>64.?skyColor(normalize(ray)):vec3(1.,.905,.617);
            gl_FragColor.rgb=mix(gl_FragColor.rgb,sky,farMist);
          }`);
    };
    return material;
  };
}
