import * as T from 'three';

// One tile of continuous noise drives the folding cap, rising ash and dust.
// The same volume is photographed from the ground and from above the planet.
function turbulence(){
  const size=64,data=new Uint8Array(size**3);
  let seed=92536;
  for(let i=0;i<data.length;i++)data[i]=(seed=Math.imul(1664525,seed)+1013904223>>>0)>>>24;
  const map=new T.Data3DTexture(data,size,size,size);
  map.format=T.RedFormat;map.magFilter=map.minFilter=T.LinearFilter;
  map.wrapS=map.wrapT=map.wrapR=T.RepeatWrapping;map.needsUpdate=true;
  return map;
}

export function fallout(surface,orbit,floor){
  const age={value:0},wind={value:turbulence()};
  const volume=new T.Mesh(new T.BoxGeometry(2,2,2),new T.ShaderMaterial({
    uniforms:{age,wind},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 eye,edge;
      void main(){
        eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
        edge=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform highp sampler3D wind;
      uniform float age;
      varying vec3 eye,edge;
      float noise3(vec3 p){return texture(wind,p/64.).r;}
      float billow(vec3 p){
        return .51*noise3(p)+.26*noise3(p.yzx*2.09)+.14*noise3(p.zxy*4.31)+.065*noise3(p*8.9)+.025*noise3(p*18.);
      }
      void main(){
        vec3 dir=normalize(edge-eye);
        vec3 exitT=(sign(dir)-edge)/dir;
        float span=min(min(exitT.x,exitT.y),exitT.z);
        float dt=span/48.;
        float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        float t=dt*jitter;
        vec3 light=vec3(0.);
        float tr=1.;
        float lift=smoothstep(.25,3.4,age);
        float cooling=smoothstep(.16,6.65,age);
        float cy=mix(-.21,.32,lift);
        float crown=mix(.61,.57,lift);
        for(int i=0;i<48;i++){
          if(tr<.014)break;
          vec3 p=edge+dir*t;t+=dt;
          float h=p.y-cy,r=length(p.xz);
          // Roll the surface out from the stem, up over the lip and inwards.
          vec3 q=p*5.7;
          q.y-=age*.62;
          q.xz*=1.+.19*sin(3.3*h-age*.91);
          q.xz+=.43*sin(q.zx+age*.67);
          float n=billow(q+noise3(q*1.7)*.52);
          float swell=.65*(n-.49)+.04*sin(q.x*2.1+q.z)*sin(q.y*1.8);
          float roll=length(vec2(r-.472*lift,h*1.24))-.323;
          float dome=length(vec3(p.x,(h-.035)*mix(1.,1.54,lift),p.z))-crown;
          float cap=min(dome,roll)-swell;
          float trunk=length(p.xz+.037*sin(p.y*7.+vec2(.7,2.)))-
            (.17+.18*pow(abs(p.y+.43)*1.77,3.))-.58*swell;
          float stem=max(trunk,p.y-cy);
          float skirt=length(vec2(r,(p.y+1.)*3.4))-.71-1.14*swell;
          float d=min(cap,min(stem,skirt));
          if(d>.052)continue;
          float extinction=1.-smoothstep(-.095,.052,d);
          float opacity=1.-exp(-extinction*dt*27.);
          float under=1.-smoothstep(-.23,.27,h);
          // Break up the hot interior with a darker rolling crust. Sample
          // toward the key for occlusion between overlapping lobes of ash.
          float folds=noise3(q*2.43+vec3(0.,-age*.36,0.));
          float crust=1.68*(n-.5)+.32*(folds-.5);
          float fire=1.-smoothstep(.06,1.08,.26+.78*cooling+.62*h+crust+.07*r);
          fire*=1.-.93*lift*(1.-smoothstep(-.87,-.1,p.y));
          float shade=noise3(q+vec3(.44,.72,-.17))*.7+noise3(q*2.09+vec3(.28,.5,-.1))*.3;
          float direct=clamp(.36+.56*h+.24*p.x+1.78*(n-shade),0.,1.);
          vec3 smoke=mix(vec3(.011,.007,.009),vec3(.31,.247,.21),direct*direct);
          smoke+=vec3(.21,.037,.008)*under*(1.-.86*cooling);
          vec3 hot=vec3(3.1,.19,.006)*fire*fire+vec3(4.,2.2,.36)*pow(fire,6.);
          hot+=vec3(5.,3.,1.7)*(1.-smoothstep(.04,.83,age));
          light+=tr*opacity*(smoke+hot);
          tr*=1.-opacity;
        }
        if(tr>.998)discard;
        gl_FragColor=vec4(light/(1.-tr),1.-tr);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  volume.renderOrder=1;surface.add(volume);
  const distant=volume.clone();orbit.add(distant);
  // A broad, irregular dust collar hugs the curved surface in the orbital view.
  const collar=new T.Mesh(new T.PlaneGeometry(2,2,56,56),new T.ShaderMaterial({
    uniforms:{age,wind},transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 p;void main(){
      p=position.xy;
      vec3 v=(modelMatrix*vec4(position,1.)).xyz;
      float r=distance(v,modelMatrix[3].xyz);
      v-=normalize(modelMatrix[2].xyz)*(34.-sqrt(max(0.,1156.-r*r)));
      gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
    }`,
    fragmentShader:`varying vec2 p;uniform float age;uniform highp sampler3D wind;
      void main(){
        float n=texture(wind,vec3(p*.51,age*.021)).r*.66+texture(wind,vec3(p*1.42,age*.04)).r*.34;
        float r=length(p)+.24*(n-.5);
        float edge=smoothstep(.31,.77,r)*(1.-smoothstep(.77,.98,r));
        float glow=pow(max(0.,1.-abs(n-.47)*4.),4.)*edge;
        vec3 c=mix(vec3(.065,.018,.004),vec3(.5,.31,.24)*n,edge);
        c+=vec3(2.3,.46,.028)*glow;
        gl_FragColor=vec4(c,(1.-smoothstep(.72,.97,r))*(.47+.51*n)*(1.-smoothstep(7.,10.,age)*.46));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  collar.rotation.x=-Math.PI/2;collar.position.y=.135;orbit.add(collar);
  return value=>{
    age.value=value;
    // The view cuts from inside the advancing dust to a high angle. Now the
    // far side of the transparent dust belt passes behind the rising column.
    volume.renderOrder=value>=3.35?5:1;
    const radius=3.8+9.1*(1-Math.exp(-value*2.8))+value*3.56;
    const height=3+7*(1-Math.exp(-value*3))+value*3.75;
    volume.scale.set(radius,height,radius);
    volume.position.y=floor+height-.35;
    distant.scale.copy(volume.scale).multiplyScalar(.119);
    distant.position.y=height*.119;
    collar.scale.setScalar(.1+value*1.41);
  };
}
