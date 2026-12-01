import * as T from 'three';

// Panoramas sampled from Meridian Boulevard and the harbor at car-roof height.
// Each byte stores L/(1+L), preserving overbright sky and sunlit stone.
async function panorama(url){
  const image=new Image();image.src=url;await image.decode();
  const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
  const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
  const rgb=ctx.getImageData(0,0,image.width,image.height).data,linear=new Uint16Array(rgb.length);
  const half=Uint16Array.from({length:256},(_,i)=>T.DataUtils.toHalfFloat(Math.min(32,i/Math.max(1,255-i))));
  const row=image.width*4,one=T.DataUtils.toHalfFloat(1);
  for(let y=0;y<image.height;y++){
    let dest=(image.height-1-y)*row;
    for(let i=y*row;i<(y+1)*row;i+=4,dest+=4){
      linear[dest]=half[rgb[i]];linear[dest+1]=half[rgb[i+1]];linear[dest+2]=half[rgb[i+2]];linear[dest+3]=one;
    }
  }
  const texture=new T.DataTexture(linear,image.width,image.height,T.RGBAFormat,T.HalfFloatType);
  texture.mapping=T.EquirectangularReflectionMapping;
  texture.magFilter=texture.minFilter=T.LinearFilter;texture.needsUpdate=true;return texture;
}
export async function streetLightProbes(renderer,dir){
  const maps=await Promise.all(['harbor','meridian'].map(n=>panorama(dir+n+'-reflection.webp')));
  const generator=new T.PMREMGenerator(renderer);
  const [harbor,downtown]=maps.map(t=>generator.fromEquirectangular(t).texture);
  maps.forEach(t=>t.dispose());generator.dispose();
  const amount={value:0};
  const chunk=T.ShaderChunk.envmap_physical_pars_fragment.replaceAll('textureCubeUV( envMap,','streetReflection(');
  function apply(material,paint){
    const compile=material.onBeforeCompile.bind(material),cache=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>cache+'-street-reflection';
    material.onBeforeCompile=(shader,gl)=>{
      compile(shader,gl);shader.uniforms.downtownProbe={value:downtown};shader.uniforms.downtownAmount=amount;
      if(paint){
        // Broad, crowned stampings bow the reflected street across doors, bonnet and trunk.
        shader.vertexShader=shader.vertexShader.replace('#include <defaultnormal_vertex>',`
          float enamelSurface=1.;
          #ifdef USE_INSTANCING
            enamelSurface=1.-smoothstep(.035,.09,abs(finish.y-.4));
          #endif
          vec3 n=normalize(objectNormal);
          float side=abs(n.x),top=max(n.y,0.);
          vec3 crown=vec3(position.x*.23*top,
                          clamp((position.y-.68)*.31,-.16,.16)*side,
                          clamp(position.z*.084,-.18,.18)*max(top,side*.68));
          objectNormal=normalize(n+enamelSurface*(crown-n*dot(crown,n)));
          #include <defaultnormal_vertex>`);
      }
      shader.fragmentShader=shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>',`
        uniform sampler2D downtownProbe;
        uniform float downtownAmount;
        #ifdef ENVMAP_TYPE_CUBE_UV
          vec4 streetReflection(vec3 direction,float roughness){
            if(downtownAmount<=0.)return textureCubeUV(envMap,direction,roughness);
            vec4 city=textureCubeUV(downtownProbe,direction,roughness);
            if(downtownAmount>=1.)return city;
            return mix(textureCubeUV(envMap,direction,roughness),city,downtownAmount);
          }
        #endif
        `+chunk);
    };
    material.needsUpdate=true;
  }
  return {harbor,apply,update(z){amount.value=T.MathUtils.smoothstep(-z,165,280);}};
}
