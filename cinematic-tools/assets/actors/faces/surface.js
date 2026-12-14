import * as T from 'three';

// Facial coordinates are millimetres from the bridge at eye height.
export const exp=Math.exp, sq=x=>x*x, bell=x=>exp(-x*x);
export const clamp=x=>Math.max(0,Math.min(1,x));
export const mix=(a,b,t)=>a+(b-a)*t;
export function rng(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}

export function surface(parent,name,w,h,material,reverse=false){
  const geometry=new T.BufferGeometry(),count=(w+1)*(h+1);
  const attr=n=>new T.Float32BufferAttribute(new Float32Array(count*n),n);
  const p=attr(3),c=attr(3),uv=attr(2),idx=[];
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
    const k=j*(w+1)+i;
    c.setXYZ(k,1,1,1);
    uv.setXY(k,i/w,j/h);
    if(i&&j)idx.push(k-w-2,k-w-1,k,k-w-2,k,k-1);
  }
  geometry.setAttribute('position',p);
  geometry.setAttribute('color',c);
  geometry.setAttribute('uv',uv);
  geometry.setIndex(reverse?idx.reverse():idx);
  const obj=new T.Mesh(geometry,material);
  obj.name=name;
  obj.frustumCulled=false;
  obj.receiveShadow=true;
  parent.add(obj);
  function commit(){
    p.needsUpdate=c.needsUpdate=true;
    if(material.isMeshStandardMaterial)geometry.computeVertexNormals();
  }
  function plot(fn){
    let k=0;
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      const [x,y,z,r=1,g=r,b=r]=fn(i/w,j/h,i,j);
      p.setXYZ(k,x,y,z);
      c.setXYZ(k++,r,g,b);
    }
    commit();
  }
  return {obj,p,c,uv,plot,commit};
}

// Soft fill is proportional to the incident diffuse light. Preserve the
// light rig's shadows and specular lobes and warm the shadow transition.
export function skinMaterial(preset){
  const mat=new T.MeshStandardMaterial({color:preset.skin,roughness:.61,vertexColors:true});
  mat.name='portrait_skin';
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec3 rest; varying vec3 facePoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nfacePoint=rest;');
    shader.fragmentShader=`
      varying vec3 facePoint;
      float grain(vec2 p){
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float fleck(vec2 p){
        vec2 cell=floor(p);
        vec2 centre=.2+.6*vec2(grain(cell),grain(cell+12.));
        float radius=.06+.17*grain(cell+26.);
        return (1.-smoothstep(radius*.32,radius,length(fract(p)-centre)))*step(.64,grain(cell+44.));
      }
      `+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 q=facePoint.xy+vec2(.31,.045)*facePoint.z;
        float filterFine=1.-smoothstep(.35,1.5,length(fwidth(q)));
        float detail=grain(floor(q*2.15))-.5;
        float freckles=fleck(q*.34)+.45*fleck(q*.51);
        float band=exp(-pow(abs(q.y+19.)/14.,2.));
        float creases=0.;
        float age=${preset.age.toFixed(2)};
        float temple=abs(q.x);
        float stubble=smoothstep(0.,18.,-q.y-51.+temple*.4)*
          smoothstep(0.,9.,max(temple-21.,-q.y-73.));
        float grooves=sin((q.y+.004*q.x*q.x)*1.2);
        creases+=smoothstep(.68,1.,grooves)*exp(-pow(abs(q.y-34.)/12.,2.));
        creases+=smoothstep(.72,1.,cos((q.y+.12*temple)*1.55))*
          exp(-pow(abs(temple-49.)/9.,2.)-pow(abs(q.y+6.)/8.,2.));
        diffuseColor.rgb*=1.-age*(creases*.2+stubble*filterFine*(.32*detail+.1));
        float patches=grain(floor(q*.5));
        diffuseColor.rgb+=vec3(.021,.008,.003)*(patches-.5)*filterFine;
        diffuseColor.rgb*=1.+detail*.16*filterFine-
          freckles*band*${preset.freckle.toFixed(2)}*(.35+.65*filterFine);
      `).replace('#include <opaque_fragment>',`
        float contour=1.-max(0.,dot(normal,normalize(vViewPosition)));
        outgoingLight+=diffuseColor.rgb*vec3(.083,.047,.041)*(1.+contour*.65);
        #include <opaque_fragment>
      `);
    if(preset.finish){
      // A thin diffuse wrap for transmitted light near silhouettes and
      // small pore normals fixed to skin space. Fade detail below a pixel.
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec2 pore=vec2(grain(floor(q*1.35)),grain(floor(q*1.35)+.51))-.5;
        normal=normalize(normal+vec3(pore*.112*filterFine,0.));
        float moist=exp(-pow(abs(q.x)/18.,2.))*exp(-pow(abs(q.y+23.)/31.,2.));
        roughnessFactor=clamp(roughnessFactor-.18*moist-${preset.finish==='north'?.115:.038}
          +filterFine*(.09*detail),.28,.74);
        diffuseColor.rgb*=1.+filterFine*(.16*detail+.125*(patches-.5));
      `).replace('#include <opaque_fragment>',`
        float wrap=pow(clamp(contour,0.,1.),2.);
        outgoingLight+=vec3(.97,.27,.17)*diffuseColor.rgb*(.032+.19*wrap);
        outgoingLight+=.13*sqrt(max(vec3(0.),reflectedLight.directDiffuse))*diffuseColor.rgb;
        #include <opaque_fragment>
      `);
    }
  };
  mat.customProgramCacheKey=()=>[preset.finish,preset.age,preset.freckle].join('/');
  return mat;
}

export function pigment(color,roughness=.74){
  return new T.MeshStandardMaterial({color,roughness,vertexColors:true});
}
