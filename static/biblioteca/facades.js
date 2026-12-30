import * as T from 'three';
import { districtSpan } from './kit.js';

export const facadeKinds = ['city', 'terrace', 'render', 'canopy', 'rail'];

// One instance per wall, with windows fitted to its actual width and storeys.
// Fine details soften as the flight camera pulls away.
export function facade(kind, uniforms, aerial = false) {
  if (!facadeKinds.includes(kind)) return;
  return new T.ShaderMaterial({
    uniforms,
    defines: { [kind.toUpperCase()]: 1, ...(aerial ? { AERIAL: 1 } : {}) },
    vertexShader: `
      #ifdef TRAFFIC
      uniform float clock;
      #endif
      varying vec3 p,n,tint;
      varying vec2 bays;
      varying float seed;
      #ifdef PALERMO
        varying vec2 roofUV;
      #endif
      void main(){
        #ifdef PALERMO
          roofUV=uv;
        #endif
        mat4 model=modelMatrix*instanceMatrix;
        p=(model*vec4(position,1.)).xyz;
        #ifdef TRAFFIC
          // Traffic slows to a stop before the crossing.
          float lane=instanceMatrix[3].x;
          float z=instanceMatrix[3].z;
          float speed=sign(lane)*(4.+fract(abs(lane)*.63)*4.);
          float free=sign(z)==sign(lane)?1.:smoothstep(55.,175.,abs(z));
          p.z+=speed*free*(clock-34.5);
        #endif
        vec3 size=vec3(length(model[0].xyz),length(model[1].xyz),length(model[2].xyz));
        n=normalize(mat3(model)*(normal/(size*size)));
        tint=pow(instanceColor,vec3(.4545));
        seed=dot(model[3].xz,vec2(.32,1.13));
        float w=abs(normal.x)>.7?size.z:size.x;
        bays=uv*max(vec2(1.),floor(vec2(w/2.64,size.y/3.)+.5));
        #ifdef CANOPY
          bays=abs(normal.x)>.98 ? position.zy*vec2(10.,6.) : vec2(position.x*17.,uv.x*14.);
        #endif
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform sampler2D district;
      #ifdef PALERMO
        uniform float night;
        varying vec2 roofUV;
      #endif
      #ifdef AERIAL
        uniform vec3 downtown;
      #endif
      uniform vec2 slope;
      varying vec3 p,n,tint;
      varying vec2 bays;
      varying float seed;
      float hash(vec2 f){
        vec3 q=fract(vec3(f.xyx)*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float shadow(vec3 q){
        #ifdef PALERMO
        return 1.;
        #elif defined(AERIAL)
        q-=downtown;
        vec2 st=(q.xz-q.y*slope)/1152.;
        float h=texture2D(district,st+.5).r*160.;
        return mix(.08+.92*smoothstep(-1.,.5,q.y-h),1.,smoothstep(.42,.5,max(abs(st.x),abs(st.y))));
        #else
        vec2 st=(q.xz-q.y*slope)/${districtSpan}.;
        vec2 code=texture2D(district,st+.5).rg;
        float h=100.*dot(code,vec2(1.,1./255.))-4.;
        return mix(smoothstep(-.16,.045,q.y-h),1.,smoothstep(.46,.5,max(abs(st.x),abs(st.y))));
        #endif
      }
      void main(){
        vec3 N=normalize(n);
        vec3 view=cameraPosition-p;
        float distanceToEye=length(view);
        float sun=max(dot(N,normalize(vec3(slope.x,1.,slope.y))),0.)*shadow(p+N*.18);
        vec3 light=vec3(.52,.56,.644)*(.81+.19*N.y)+vec3(.89,.78,.641)*sun;
        light*=.71+.29*smoothstep(-4.,20.,p.y);
        vec3 color=tint*light;
        vec2 wall=vec2(abs(N.x)>.7?p.z:p.x,p.y);
        float detail=1.-smoothstep(.08,.46,fwidth(wall.y));
        #if defined(CITY) || defined(TERRACE)
          if(abs(N.y)<.4){
            vec2 grid=bays;
            #ifdef TERRACE
              grid=vec2((p.x*N.z-p.z*N.x)/2.8,(p.y+3.6)/3.);
            #endif
            vec2 a=fract(grid);
            float pane=hash(floor(grid)+seed);
            float blind=hash(floor(grid)-seed);
            float border=abs(a.x-.5);
            vec3 glass=mix(vec3(.034,.064,.087),vec3(.32,.39,.47),pane);
            glass+=.13*max(0.,-view.y/distanceToEye);
            if(blind>.46 && a.y>1.85-1.69*blind){
              float slat=cos(a.y*103.)*.073*detail;
              glass=(mix(vec3(.64,.59,.54),vec3(.93,.9,.84),pane)+slat)*light;
            }else if(pane>.65 && border>blind*.43){
              glass=mix(glass,vec3(.68,.65,.59)*light,.76+.15*cos(60.*a.x)*detail);
            }
            if(abs(a.x-.5)<.017||a.y>.78&&a.y<.807)glass=mix(glass,.81*light,detail*.72);
            #ifdef TERRACE
              color*=.83;
              if(border<.449&&a.y>.06&&a.y<.89) color=glass;
              color*=.63+.29*smoothstep(.78,.94,1.-a.y)+.16*(1.-a.y);
            #else
              float pitch=hash(vec2(seed,1.));
              if(border<.265+.138*pitch && a.y>.22&&a.y<.86)color=glass*.78;
              if(a.y<.16&&pitch>.4)color*=.69;
              if(a.y>.87&&pitch>.65)color=mix(color,light*.92,.78);
              if(a.y<.25&&a.y>.2&&border<.39)color=light*.88;
              #ifdef PALERMO
                // Ribbon glazing and long white balconies on some frontages.
                if(pitch<.19)color=a.y>.72?light*.71:glass*vec3(.72,1.,1.16);
                if(pitch>.79)color=a.y<.2?light*.94:glass*.67;
                color=mix(tint*light*.72,color,1.-smoothstep(320.,900.,distanceToEye));
                if(pane>.89&&border<.36&&a.y>.22&&a.y<.8)
                  color+=vec3(1.,.81,.48)*(.45+.85*night)*(1.-smoothstep(260.,760.,distanceToEye));
              #endif
            #endif
          }
          #ifdef PALERMO
            if(N.y>.9){
              // Terrace rims, skylights and tile seams cost no extra geometry.
              float style=hash(vec2(seed,7.));
              vec2 q=abs(roofUV-.5);
              color=mix(vec3(.36,.34,.35),vec3(.93,.87,.77),style)*light;
              if(style<.23)color=mix(color,tint*light,.56);
              if(max(q.x,q.y)>.463)color=light*.92;
              else if(style>.83&&q.x<.31&&abs(roofUV.y-.34)<.106)
                color=fract(roofUV.x*12.)<.09?light*.86:vec3(.23,.46,.54);
              else if(style>.7&&abs(roofUV.x-.34)<.12&&q.y<.33)
                color=q.y<.29&&abs(roofUV.x-.34)<.095?vec3(.21,.63,.72):light*.92;
              else if(style<.4)color*=.9+.1*step(.055,fract(p.x*.48));
            }
          #endif
        #elif defined(RAIL)
          float y=fract((p.y+3.6)/3.)*3.;
          float bars=fract((p.x*N.z-p.z*N.x)*.85);
          if(y<1.03&&bars>.066&&tint.g<.32)discard;
          color=(y>1.03||bars<.066)?light*.83:vec3(.135,.242,.246)*(.76+.42*sun);
        #elif defined(CANOPY)
          vec2 rib=abs(fract(bays)-.5);
          float glint=pow(max(0.,dot(normalize(view),reflect(-normalize(vec3(slope.x,1.,slope.y)),N))),32.);
          color=tint*(.53+.83*N.y)+glint*.56;
          if(max(rib.x,rib.y)>.464)color*=.48;
          if(abs(N.x)>.98)color*=.69;
        #else
          float streak=hash(vec2(floor(wall.x*2.),seed));
          color*=.93+.07*streak;
          if(tint.r-tint.b>.26&&abs(N.y)<.3){
            float course=fract(wall.y*8.);
            color*=.94+.12*hash(floor(wall*vec2(1.5,8.)));
            if(course<.13)color+=.065*detail;
          }
        #endif
        #ifdef AERIAL
        color*=vec3(1.08,.99,.91);
        float haze=max(smoothstep(860.,1490.,distanceToEye),1.-exp(-.00031*distanceToEye-.00000071*distanceToEye*distanceToEye));
        #ifdef PALERMO
          color*=mix(vec3(.94,.74,.67),vec3(.24,.28,.45),night);
          color=mix(color,mix(vec3(1.,.64,.49),vec3(.24,.19,.32),night),haze);
        #else
          color=mix(color,vec3(.83,.811,.79),haze);
        #endif
        #else
        float haze=1.-exp(-.000245*distanceToEye-.0000065*distanceToEye*distanceToEye);
        color=mix(color,vec3(.73,.782,.851),haze);
        #endif
        gl_FragColor=vec4(pow(max(color,vec3(0.)),vec3(2.2)),1.);
      }`,
  });
}
