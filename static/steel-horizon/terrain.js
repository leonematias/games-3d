import * as T from 'three';

// Keep the noise tile on the CPU as well so planting follows the same patches
// of exposed earth as the shader. Four octaves, periodic at every frequency.
function makeNoise(){
  const values=new Float32Array(256*256);
  let seed=7319;
  for(let n=8;n<=64;n*=2){
    const amplitude=Math.pow(8/n,.68);
    const grid=Float32Array.from({length:n*n},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5);
    const at=(i,j)=>grid[(j%n)*n+i%n];
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const u=x*n/256,v=y*n/256,i=Math.floor(u),j=Math.floor(v);
      const a=T.MathUtils.smoothstep(u-i,0,1),b=T.MathUtils.smoothstep(v-j,0,1);
      const low=T.MathUtils.lerp(at(i,j),at(i+1,j),a);
      const high=T.MathUtils.lerp(at(i,j+1),at(i+1,j+1),a);
      values[y*256+x]+=T.MathUtils.lerp(low,high,b)*amplitude;
    }
  }
  const data=Uint8Array.from(values,v=>T.MathUtils.clamp(128+v*205,0,255));
  const map=new T.DataTexture(data,256,256,T.RedFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

export const noise=makeNoise();
export function patchAt(x,z){
  const i=Math.floor(x*4)&255,j=Math.floor(z*4)&255;
  return noise.image.data[j*256+i]/255;
}

export async function terrainTextures(){
  const loader=new T.TextureLoader();
  const paths={
    grass:'grass_lush',turf:'grass_green',soil:'ground_dirt',grit:'ground_pebbles',rock:'rock_cliff',
    sedge:'/games-3d/meshes/files/Textures/Sprites/Vegetacion/pasto1.png',
    fern:'/games-3d/meshes/files/Textures/Sprites/Vegetacion/leave01a.png'
  };
  return Object.fromEntries(await Promise.all(Object.entries(paths).map(async ([name,path])=>{
    const tile=!path.startsWith('/');
    const map=await loader.loadAsync(tile?'/games-3d/textures/'+path+'.jpg':path);
    map.colorSpace=T.SRGBColorSpace;
    if(tile){
      map.wrapS=map.wrapT=T.RepeatWrapping;
      map.anisotropy=4;
    }
    return [name,map];
  })));
}

// Blend on the actual valley mesh, keeping its received shadows and the local
// vertex shading from the forest. The wheel ruts follow the same ground too.
export function terrainMaterial(maps,departureX,northPad,camp=false,roads=null){
  const material=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1});
  material.onBeforeCompile=shader=>{
    const layers={grass:maps.grass,turf:maps.turf,soil:maps.soil,grit:maps.grit,rock:maps.rock,patches:noise};
    for(const [name,value] of Object.entries(layers))shader.uniforms[name]={value};
    if(roads)shader.uniforms.roads={value:roads};
    shader.uniforms.departureX={value:departureX};
    shader.uniforms.northPad={value:northPad};
    shader.vertexShader='varying vec3 terrainPos;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nterrainPos=position;');
    shader.fragmentShader=`
      varying vec3 terrainPos;
      uniform sampler2D grass,turf,soil,grit,rock,patches;
      uniform sampler2D roads;
      uniform float departureX;
      uniform vec3 northPad;
      float apron(vec2 p,vec2 halfSize){
        vec2 q=abs(p)-halfSize;
        return max(q.x,q.y);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      vec2 p=terrainPos.xz;
      float altitude=terrainPos.y;
      // Overlapping scales and rotated tiles avoid rows of identical marks.
      vec2 rotated=mat2(.8,.6,-.6,.8)*p;
      float broad=texture2D(patches,rotated/387.).r;
      float tuft=texture2D(patches,p/64.).r;
      float fleck=texture2D(patches,rotated/10.).r;
      float cover=.61*tuft+.25*broad+.14*fleck;
      float edge=(tuft-.5)*2.5+(fleck-.5)*1.25;
      vec3 meadow=texture2D(grass,p/6.5).rgb;
      vec3 green=texture2D(turf,rotated/9.).rgb;
      vec3 dirt=texture2D(soil,rotated/8.).rgb*vec3(1.25,.88,.68);
      vec3 gravel=texture2D(grit,p/5.3).rgb*vec3(.91,.87,.79);
      vec3 stone=texture2D(rock,(rotated+altitude*vec2(.27,.75))/32.).rgb;
      vec3 field=mix(meadow,green*1.45,smoothstep(.34,.76,cover));
      field*=mix(vec3(.76,.9,.78),vec3(1.38,1.13,.86),smoothstep(.13,.47,vColor.r));
      field*=.69+.61*broad+.28*(fleck-.5);
      vec3 earth=mix(dirt,gravel,.12+.32*fleck);
      vec3 surface=mix(earth*.73,field,smoothstep(.17,.385,cover));

      vec3 packedSoil=mix(dirt,gravel,.26+.42*tuft);
      packedSoil*=vec3(1.05,.97,.86)*(.84+.34*fleck);
      ${roads?'':`
      // Grass gives way to scuffed soil around runways and the three pads.
      vec2 runway=p.y>0.?vec2(departureX,2200.):vec2(0.,-1500.);
      float border=apron(p-runway,vec2(22.,200.));
      border=min(border,apron(p-vec2(14.,-1730.),vec2(12.5)));
      border=min(border,apron(p-vec2(0.,-1780.),vec2(12.5)));
      border=min(border,apron(p-northPad.xz,vec2(12.5)));
      float wear=1.-smoothstep(.3,4.,border+edge);
      float clearing=1.-smoothstep(6.,10.,length(p-vec2(0.,northPad.z))+edge);
      surface=mix(surface,field,clearing);
      wear*=1.-clearing;
      surface=mix(surface,earth,wear*.92);

      // Compacted dirt at the motor pool, with a narrower pair of worn
      // tracks leading from the far bank into the fort.
      float south=smoothstep(2398.,2425.,p.y)*(1.-smoothstep(3000.,3010.,p.y));
      float north=smoothstep(2438.,2455.,-p.y)*(1.-smoothstep(2837.,2856.,-p.y));
      float lateral=abs(p.x+.42*sin(.093*p.y)+.19*sin(.25*p.y)+north*1.22*sin(.051*p.y));
      float track=abs(lateral-2.05+.13*(fleck-.5));
      float rut=1.-smoothstep(.37,.88,track+.16*edge);
      float road=south*(1.-smoothstep(6.7,9.,lateral+edge));
      float trail=north*(1.-smoothstep(2.7,5.4,lateral+edge));
      float worn=max(road,trail*(.38+.36*(1.-tuft)));
      surface=mix(surface,packedSoil,worn);
      surface=mix(surface,packedSoil*1.23,rut*max(south,north)*.88);
      float tread=abs(fract(p.y*2.4+track*.34)-.5);
      surface*=1.-rut*max(south,north)*.22*smoothstep(.22,.43,tread)*(1.-smoothstep(13.,34.,vFogDepth));
      surface*=1.-.16*max(south,north)*(1.-smoothstep(.04,.19,abs(track-.59)));

      `}
      ${camp?`
      // Camp Ember's gravel spine, cross streets and compound access roads.
      float roadEdge=min(abs(p.x),min(abs(p.y-123.),abs(p.y+465.)));
      if(p.y>-360.&&p.y<440.)roadEdge=min(roadEdge,abs(abs(p.x)-155.));
      float lane=1.-smoothstep(6.,10.,roadEdge+edge*1.8);
      float wheel=1.-smoothstep(.3,.85,abs(roadEdge-2.25)+.22*edge);
      surface=mix(surface,packedSoil*vec3(1.15,1.,.93),lane);
      surface=mix(surface,packedSoil*.7,wheel*.7);
      `:''}
      ${roads?`
      // The same paths are drawn in the terrain mask and the field map.
      float lane=texture2D(roads,vec2(p.x,-p.y)/vec2(4600.,6600.)+.5).r;
      surface=mix(surface,packedSoil*vec3(1.28,1.08,.86),smoothstep(.13,.78,lane+edge*.16));
      `:''}
      // Expose rock on the ridges and a gravel margin at the waterline.
      float rise=altitude+24.*(broad-.5)+10.*(tuft-.5);
      surface=mix(surface,mix(gravel,dirt,.35),1.-smoothstep(-6.,-2.,altitude+edge));
      surface=mix(surface,stone*1.27,smoothstep(40.,116.,rise));
      surface=mix(surface,vec3(.76,.81,.78)*(.86+stone.r),smoothstep(284.,428.,rise));
      diffuseColor.rgb*=surface*clamp(.56+vColor.g*1.48,.55,1.1);
    `);
  };
  return material;
}
