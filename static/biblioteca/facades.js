import * as T from 'three';
import { districtSpan } from './kit.js';

// Project both hulls along the same sun ray as the offline district bake.
// Test in receiver space so the shadow climbs the walls as a ship passes.
export const eclipse = `
  uniform vec3 libraryPos, domePos;
  float shipShade(vec3 p){
    vec2 slope=vec2(.9,-1.7);
    float h=libraryPos.y+22.-p.y;
    vec2 local=p.xz-libraryPos.xz+h*slope;
    // Project the full height of the upper block, including clipped corners.
    vec2 q=abs(local)-vec2(26.,17.);
    float cut=abs(dot(local,vec2(.884,.468)))-30.;
    float box=max(cut,max(q.x-8.,q.y-15.));
    float edge=3.+.047*abs(h);
    float hull=1.-smoothstep(-edge,edge,box);
    float alt=domePos.y+12.-p.y;
    vec2 r=p.xz-domePos.xz+alt*slope;
    float dome=1.-smoothstep(12.,27.,length(r));
    return max(hull*step(0.,h),dome*smoothstep(1.,14.,domePos.y)*step(0.,alt));
  }`;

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
        uniform float night,mapSize;
        ${eclipse}
        uniform sampler2D roofs;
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
        vec2 st=(q.xz-q.y*slope)/vec2(mapSize,-mapSize)+.5;
        float height=texture2D(district,clamp(st,.001,.999)).r*63.75;
        float shade=smoothstep(-2.7,.3,q.y+1.15-height);
        return mix(shade,1.,smoothstep(.46,.5,max(abs(st.x-.5),abs(st.y-.5))));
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
        #if defined(PALERMO)
          // Keep the same ambient colour on the shady sides and in the park.
          float shade=shipShade(p);
          sun*=1.-shade;
          float style=hash(vec2(seed,7.));
          float base=smoothstep(-3.,18.,p.y);
          light=(vec3(.37,.395,.48)*(.66+.34*base)+vec3(1.07,.64,.35)*sun);
          light*=mix(vec3(1.),vec3(.23,.29,.51),night);
          light*=1.-.25*shade;
          color=tint*light;
          #ifdef CITY
            if(N.y>.9){
              vec2 tile=floor(vec2(style,hash(vec2(seed,21.)))*4.);
              vec3 roof=texture2D(roofs,(tile+.025+roofUV*.95)*.25).rgb;
              color=roof*light*mix(.88,1.23,hash(vec2(seed,19.)));
            }else if(abs(N.y)<.4){
              vec2 size=fwidth(bays);
              float fade=1.-smoothstep(.36,1.35,max(size.x,size.y));
              vec2 a=abs(fract(bays)-.5);
              float pane=hash(floor(bays)+seed);
              float kind=hash(vec2(seed,1.));
              vec2 aperture=kind<.23?vec2(.474,.42):kind<.55?vec2(.398,.33):vec2(.278,.284);
              vec2 blend=max(size*.52,vec2(.012));
              vec2 cut=1.-smoothstep(aperture-blend,aperture+blend,a);
              float window=cut.x*cut.y;
              float sheen=pow(1.-abs(dot(N,view/distanceToEye)),3.);
              vec3 glass=mix(vec3(.14,.21,.28),vec3(.47,.56,.64),.15+.57*pane+.28*sheen);
              glass+=(sun*.38+.18*base)*vec3(1.,.56,.27);
              glass*=mix(vec3(1.),vec3(.12,.16,.26),night);
              float band=1.-smoothstep(.085-blend.y,.085+blend.y,abs(fract(bays.y)-.12));
              vec3 wallColor=color;
              if(kind<.55){
                wallColor=mix(wallColor,light*1.08,band);
                glass*=.68+.32*fract(bays.y);
              }
              vec3 room=mix(wallColor,glass,window);
              // Predetermined switch times per household. Adjacent panes
              // share a room, so the windows stay stable when circling it.
              float home=hash(floor(bays*vec2(.5,1.))+seed+31.);
              float start=home*2.21-.21+.21*style;
              float lit=smoothstep(start,start+.015,night);
              vec3 bulb=mix(vec3(1.,.55,.21),vec3(.82,.9,1.),style*style);
              room+=bulb*window*lit*(.52+.69*night)*(.62+.48*pane);
              color=mix(color*.71+vec3(.04,.047,.05),room,fade);
            }
          #else
            // Distant towers retain a broken pattern of floors after dark.
            if(N.y>.55){
              float seam=fract(wall.x*.53);
              color*=1.-.16*(1.-smoothstep(.0,.3,seam))*(1.-smoothstep(.38,2.,fwidth(wall.x)));
            }
            if(N.y<.4){
              float lights=step(.7,hash(floor(bays*.65)+seed));
              color*=.82+.18*lights;
              color+=vec3(.54,.34,.16)*night*lights;
            }
          #endif
        #elif defined(CITY) || defined(TERRACE)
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
            #endif
          }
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
          haze=smoothstep(180.,1560.,distanceToEye);
          vec3 sky=mix(vec3(.918,.638,.505),vec3(.39,.261,.33),night);
          color=mix(color,sky,haze*(.9+.1*haze));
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
