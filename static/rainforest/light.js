import * as T from 'three';

// Tiny hemispheres over the blade normal. Mipmaps gradually remove the
// beads beyond arm's reach, leaving the broader waxy highlight.
function dewMap(){
  const size=512,bytes=new Uint8Array(size*size*4);
  let seed=3;
  function rand(){return (seed=Math.imul(16807,seed)>>>0)/4294967296;}
  for(let i=0;i<1850;i++){
    const x=rand()*size,y=rand()*size,r=1+rand()**4*5;
    for(let u=Math.floor(x-r);u<x+r;u++)for(let v=Math.floor(y-r);v<y+r;v++){
      const a=(u-x)/r,b=(v-y)/r,h=1-a*a-b*b;
      if(h<=0)continue;
      const at=((u&511)+(v&511)*size)*4;
      bytes[at]=(a+1)*127;bytes[at+1]=(b+1)*127;
      bytes[at+2]=Math.sqrt(h)*255;bytes[at+3]=255;
    }
  }
  const dew=new T.DataTexture(bytes,size,size);
  dew.generateMipmaps=true;
  dew.wrapS=dew.wrapT=T.RepeatWrapping;
  dew.magFilter=T.LinearFilter;dew.minFilter=T.LinearMipmapLinearFilter;
  dew.needsUpdate=true;
  return dew;
}

export const field=`
  uniform float clock,span,labSun,labSky,labAO,labGloss,labShafts,labBloom,labDetail,labWater,labExposure,labFog,labMode;
  uniform vec2 slope;
  uniform sampler2D sunMap,skyMap;
  vec3 sunDir(){return normalize(vec3(slope.x,1.,slope.y));}
  float lightAt(vec3 p,vec2 drift){
    vec2 uv=(p.xz-p.y*slope)/span+.5;
    float rigid=texture2D(sunMap,uv).g;
    float moving=texture2D(sunMap,uv+drift).b;
    return labSun*smoothstep(-.12,.075,p.y+1.-26.*max(rigid,moving));
  }
  vec2 breeze(vec3 p){
    vec2 top=p.xz+(7.-p.y)*slope;
    return (.038*sin(clock*1.7+top*.84)+.068*sin(clock*.72-dot(top,vec2(.17,.08))))/span;
  }
  vec3 haze(vec3 c,vec3 p){
    vec3 delta=p-cameraPosition;
    float dist=length(delta);
    float forward=pow(max(dot(normalize(delta),sunDir()),0.),6.);
    float mist=1.-exp(-dist*dist*.00165*(1.+.41*exp(-abs(p.y-.7))));
    vec3 fog=mix(vec3(.25,.41,.414),vec3(.95,.88,.57),forward);
    return mix(c,fog,mist*labFog);
  }
  vec3 film(vec3 c){
    c=max(vec3(0.),c-.0025);
    c*=mix(vec3(.94,1.02,1.08),vec3(1.1,1.01,.93),smoothstep(.09,.6,c.g));
    return sqrt(clamp(c*(1.62*c+.51)/(c*(1.49*c+.91)+.36),0.,1.));
  }
`;

export function surfaces(uniforms,lichen){
  const dew=dewMap();
  return (map,kind)=>new T.ShaderMaterial({
    uniforms:{...uniforms,image:{value:map},lichen:{value:lichen},dew:{value:dew}},
    defines:{[kind.toUpperCase()]:1},side:['leaf','dry'].includes(kind)?T.DoubleSide:T.FrontSide,
    vertexShader:`
      varying vec3 world,N,tint;
      varying vec2 st;
      uniform float clock;
      #ifdef LEAF
        attribute float flex;
      #endif
      void main(){
        st=uv;
        #ifdef USE_INSTANCING
          vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
          mat3 m=mat3(instanceMatrix);
          N=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
          tint=instanceColor;
        #else
          vec3 p=position;
          N=normal;tint=vec3(1.);
        #endif
        #ifdef LEAF
          vec3 root=instanceMatrix[3].xyz;
          float pulse=sin(.72*clock-dot(root.xz,vec2(.17,.08)));
          float flutter=sin(2.07*clock+root.x*1.33+root.z+st.y*4.);
          float reach=flex*min(3.,length(m[1]));
          p+=vec3(.085*pulse+.032*flutter,.014*flutter,.057*pulse)*reach;
          vec2 away=p.xz-cameraPosition.xz;
          float nearEye=1.-smoothstep(.23,.94,length(away));
          p+=vec3(away.x,-.31,away.y)*nearEye*flex;
        #endif
        world=p;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      ${field}
      uniform sampler2D image,lichen,dew;
      varying vec3 world,N,tint;
      varying vec2 st;

      // Screen derivatives perturb the normal without a tangent buffer.
      vec3 relief(vec3 n,float h){
        vec3 a=dFdx(world),b=dFdy(world),u=cross(b,n),v=cross(n,a);
        float det=dot(a,u);
        return normalize(max(abs(det),1.e-9)*n-sign(det)*(dFdx(h)*u+dFdy(h)*v));
      }
      void main(){
        vec3 p=world,n=normalize(N),eye=normalize(cameraPosition-p),L=sunDir();
        vec2 flow=breeze(p);
        #ifdef SOIL
          vec2 uv=p.xz*.32;
          vec4 tex=texture2D(image,uv);
          tex.rgb*=.63+texture2D(image,uv.yx*3.1).rgb*2.;
        #elif defined(ROCK)
          vec4 tex=texture2D(image,p.xz*.64+p.y*vec2(.32,-.41));
        #else
          vec4 tex=texture2D(image,st);
        #endif
        #if defined(LEAF) || defined(DRY)
          if(tex.a<.43)discard;
          if(!gl_FrontFacing)n=-n;
        #endif
        vec3 ao=texture2D(skyMap,p.xz/span+.5).rgb;
        float cover=mix(ao.r,ao.b,smoothstep(.22,1.78,p.y))*(1.-smoothstep(2.,7.,p.y));
        float openSky=max(.14,1.-1.22*cover*labAO);
        vec3 sky=vec3(.39,.53,.61)*openSky+vec3(.12,.22,.07)*ao.g;
        sky*=labSky;
        vec3 base=tex.rgb*tint;
        float lit=lightAt(p,flow);
        #ifdef LEAF
          float thin=smoothstep(.025,.29,base.g);
          float back=pow(max(dot(-eye,L),0.),3.);
          float facing=abs(dot(n,L));
          vec3 direct=vec3(2.33,1.91,1.24)*(.42+.64*facing);
          direct+=vec3(2.65,1.57,.21)*back*thin;
          vec3 c=base*(sky*(.83+.31*n.y)+lit*direct);
          float rim=pow(max(0.,1.-abs(dot(n,eye))),3.);
          float gloss=pow(max(0.,dot(n,normalize(eye+L))),56.);
          c+=labGloss*vec3(1.,.95,.73)*(lit*gloss*.76+rim*.094*openSky)*thin;
          if(labDetail>.5&&distance(cameraPosition,p)<5.){
            vec4 bead=texture2D(dew,st*4.6);
            float mask=bead.a*(1.-smoothstep(1.2,5.,distance(cameraPosition,p)));
            vec3 bn=normalize(n+vec3(bead.rg*2.-bead.a,bead.b)*.74);
            float gleam=pow(max(0.,dot(bn,normalize(eye+L))),26.);
            c=c*(1.-.27*mask)+mask*vec3(.84,.95,1.)*(
              (.35*openSky+lit*1.6)*gleam+.18*max(0.,bn.y)*bead.b);
          }
        #else
          #ifndef DRY
            float a=.015*labDetail;
            #ifdef SOIL
              a=.032;
            #endif
            n=relief(n,tex.g*a);
            lit=(lit+lightAt(p+vec3(.024,0.,-.013),flow)+lightAt(p+vec3(-.019,0.,.019),flow))*.3333;
          #endif
          float wet=1.-smoothstep(.04,.4,p.y);
          #ifdef DRY
            base=vec3(.87,.38,.105)*tex.g;
          #elif defined(SOIL)
            base*=mix(vec3(.81,.88,.83),vec3(.36,.52,.44),wet);
          #else
            vec3 patchColor=texture2D(lichen,p.xz*.42+p.y*vec2(.21,.54)).rgb;
            float moss=smoothstep(.04,.235,patchColor.g*1.5+.052*n.y-.035*lit);
            #ifdef ROCK
              base=mix(vec3(.53,.59,.61)*base,patchColor*vec3(.47,.89,.14),moss)*.83;
            #else
              moss*=.32+.65*exp(-abs(p.y-.7));
              base=mix(base,patchColor*vec3(.42,1.14,.19),moss);
            #endif
          #endif
          float facing=max(0.,dot(n,L));
          vec3 c=base*(sky*(.81+.24*n.y)+lit*vec3(3.8,3.02,1.98)*(.14+.86*facing));
          float spec=pow(max(0.,dot(n,normalize(eye+L))),42.);
          c+=labGloss*vec3(1.,.89,.73)*spec*(lit+.095*openSky)*(.18+.94*wet);
          c=mix(c,vec3(.018,.096,.08),smoothstep(-.015,.38,-p.y)*.67);
        #endif
        vec3 result=film(haze(c,p));
        if(labMode==1.)result=vec3(openSky);
        if(labMode==2.)result=vec3(lit);
        gl_FragColor=vec4(result,1.);
      }`
  });
}
