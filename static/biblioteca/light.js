import { chartVertex, chartFragment } from './indoor.js';
import { facade } from './facades.js';
import * as T from 'three';
import { span, slope, liftX, hullOffset, plazaOffset } from './kit.js';

// Decode filtered two-channel heights. Evaluate the moving hull in its own frame.
const field = `
  uniform sampler2D plaza,hull,ambient;
  uniform vec2 slope,hullOffset,plazaOffset;
  uniform float liftX;
  uniform float span,rise,power,ignition,blastTime;
  uniform vec3 walker,mooring;
  vec3 sun(){return normalize(vec3(slope.x,1.,slope.y));}
  float blocker(sampler2D map,vec2 p,float y){
    vec2 st=(p-y*slope)/span+.5;
    vec2 h=texture2D(map,st).rg;
    float d=40.*dot(h,vec2(1.,1./255.))-4.;
    return max(abs(st.x-.5),abs(st.y-.5))>.5||d< -3.95?1.:smoothstep(-.078,.022,y-d);
  }
  float sunlight(vec3 p){
    return blocker(plaza,p.xz-plazaOffset,p.y)*blocker(hull,p.xz-hullOffset,p.y-rise);
  }
  vec3 skyColor(vec3 v){
    float f=max(0.,dot(v,sun()));
    return mix(vec3(.87,.926,1.),vec3(.21,.442,.757),smoothstep(-.27,.57,v.y))
      +vec3(1.,.68,.32)*(.19*pow(f,6.)+.68*pow(f,70.)+3.*pow(f,1500.));
  }`;

export async function lighting(scene) {
  const uniforms = {
    walker: { value: new T.Vector3() },
    mooring: { value: new T.Vector3() },
    ignition: { value: 0 },
    rise: { value: 0 },
    power: { value: 0 },
    blastTime: { value: 0 },
    slope: { value: slope },
    span: { value: span },
    hullOffset: { value: hullOffset },
    plazaOffset: { value: plazaOffset },
    liftX: { value: liftX },
  };
  await Promise.all(
    ['plaza', 'hull', 'ambient', 'district'].map(async (name) => {
      const tex = await new T.TextureLoader().loadAsync('/games-3d/static/biblioteca/' + name + '.png');
      tex.generateMipmaps = false;
      tex.minFilter = T.LinearFilter;
      uniforms[name] = { value: tex };
    }),
  );
  const sky = new T.Mesh(
    new T.SphereGeometry(1, 32, 16),
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      side: T.BackSide,
      vertexShader: `varying vec3 v;void main(){
      v=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
    }`,
      fragmentShader:
        field +
        `
      varying vec3 v;
      void main(){gl_FragColor=vec4(pow(skyColor(normalize(v)),vec3(2.2)),1.);}`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 2;
  scene.add(sky);
  const shader = (kind, map) =>
    facade(kind, uniforms) ??
    new T.ShaderMaterial({
      uniforms: { ...uniforms, img: { value: map } },
      defines: { [kind.toUpperCase()]: 1 },
      transparent: ['window', 'mirror', 'petals'].includes(kind),
      depthWrite: !['window', 'mirror', 'petals'].includes(kind),
      side: ['leaf', 'blossom', 'foliage', 'window', 'mirror', 'flag'].includes(kind) ? T.DoubleSide : T.FrontSide,
      vertexShader: chartVertex + `
      uniform float blastTime;
      varying vec3 p,n,dye;varying vec2 st;
      void main(){
        #ifdef INDOOR
          chart=chartUV();
        #endif
        mat4 m=modelMatrix*instanceMatrix;
        p=(m*vec4(position,1.)).xyz;
        #if defined(TRUNK) || defined(BLOSSOM) || defined(FOLIAGE)
          // Keep the trunk foot fixed. The pressure wave travels out from the wells,
          // with each crown oscillating in its own phase after the initial shove.
          if(blastTime>6.){
            vec3 foot=m[3].xyz;
            float range=length(foot.xz);
            float t=blastTime-range*.095;
            float h=max(0.,p.y-foot.y);
            float phase=dot(foot.xz,vec2(.46,.83));
            vec2 away=normalize(foot.xz);
            float gust=(.34*smoothstep(5.,10.,t)+.66*smoothstep(10.,14.,t))
                      *(1.-smoothstep(19.,27.,t))*(1.-.7*smoothstep(32.,72.,range));
            float sway=sin(t*4.7+phase-h*.18)+.45*sin(t*10.3-phase);
            float flutter=sin(t*16.-dot(p,vec3(.62,1.3,.41)));
            float bend=gust*h*smoothstep(0.,7.,h);
            p.xz+=bend*(away*(.155+.085*sway+.029*flutter)+vec2(-away.y,away.x)*.073*sin(6.3*t+phase));
            p.y+=bend*(.019*flutter-.036-.018*sway);
          }
        #endif
        mat3 basis=mat3(m);
        n=normalize(basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]))));
        dye=pow(instanceColor,vec3(.4545));st=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
      fragmentShader:
        field + chartFragment +
        `
      uniform sampler2D img;
      varying vec3 p,n,dye;varying vec2 st;
      float hash(vec2 q){return fract(52.982*fract(dot(q,vec2(.06711,.00584))));}
      void main(){
        vec3 N=normalize(n),a=abs(N),V=normalize(cameraPosition-p);
        float dist=distance(cameraPosition,p);
        vec3 q=p-vec3(mooring.x,rise,mooring.z);
        vec2 uv=a.y>.7?q.xz:vec2(a.x>.7?q.z:q.x,q.y);
        vec3 albedo=dye;
        float opacity=1.,spec=.04;
        #if defined(LEAF) || defined(BLOSSOM) || defined(FOLIAGE)
          vec4 spr=texture2D(img,st);
          if(spr.a<.47)discard;
          #if defined(BLOSSOM) || defined(FOLIAGE)
            albedo*=spr.rgb;
          #else
            albedo*=spr.rgb*1.9;
          #endif
          N=normalize(N*sign(dot(N,V))+vec3(0.,.65,0.));
        #elif defined(GRASS)
          vec3 turf=texture2D(img,p.xz/4.).rgb;
          albedo*=turf*(.94+.58*texture2D(img,p.zx/14.).r);
        #elif defined(FLAG)
          N=faceforward(N,-V,N);
          float band=step(.333,st.y)-step(.667,st.y);
          albedo=mix(vec3(.38,.66,.96),vec3(1.),band);
          vec2 delta=(st-.5)*vec2(1.,1.55);
          float ray=.062+.032*cos(16.*atan(delta.y,delta.x));
          if(length(delta)<ray) albedo=vec3(.97,.72,.24);
        #elif defined(POSTER)||defined(MOSAIC)
          albedo=texture2D(img,st).rgb;
        #elif defined(STONE)
          vec3 rock=texture2D(img,uv.yx/vec2(5.5,3.2)).rgb;
          rock=mix(rock,vec3(dot(rock,vec3(.299,.587,.114))),.61);
          albedo*=rock*vec3(.97,1.04,1.11)*(.73+.52*texture2D(img,uv/vec2(6.,11.)).r);
          if(a.y<.5){
            // Vertical grain from the timber formwork. Runoff darkens the cap and drip edges.
            vec2 board=uv*vec2(6.,.42);
            float wear=texture2D(img,uv/vec2(1.3,8.)).r;
            float edge=1.-smoothstep(.01,.08,fract(board.x));
            albedo*=.95+.12*hash(vec2(floor(board.x),0.))-.08*edge;
            float streak=clamp(3.*(.81-wear),0.,1.);
            float lip=max(step(28.24,q.y),1.-smoothstep(.0,.64,abs(q.y-15.54)));
            albedo*=1.-(.1+.34*lip)*streak;
            vec2 tile=fract(uv/vec2(2.9,2.38));
            albedo*=.83+.17*smoothstep(.0,.013,min(tile.x,tile.y));
            vec2 hole=fract(uv/vec2(1.45,1.2))-.5;
            albedo*=.52+.48*smoothstep(.016,.027,length(hole));
          }
        #elif defined(PAVING)
          uv=p.xz;
          if(rise>.001){
            vec2 rel=abs(p.xz)-vec2(14.,8.);
            float r=min(length(rel)-3.21,length(p.xz)-7.1);
            float crack=hash(floor(uv*3.3));
            float edge=r-smoothstep(.0,1.8,rise)*(.9+crack*1.42);
            if(edge<0.)discard;
            albedo*=.37+.63*smoothstep(0.,1.1,edge);
          }
          vec2 t=fract(uv/.81);
          float edge=min(min(t.x,1.-t.x),min(t.y,1.-t.y));
          float grain=texture2D(img,uv/3.2).r;
          grain+=.74*(texture2D(img,uv*.72).r-.7);
          albedo*=vec3(.94,.96,1.)*(.59+.19*hash(floor(uv/.81))+1.85*(grain-.63));
          albedo*=.55+.45*smoothstep(0.,.018,edge);
          // Three columns of alternating discs set into the polished approach.
          if(p.y>-.02 && p.x>=-7.29 && p.x<4.05 && p.z>=-3.24 && p.z<-.81){
            float r=length(t-.5);
            float phase=clamp((floor(uv.x/.81)+9.)*.125,0.,1.);
            float light=step(length(t-vec2(.5,.5+phase*.87)),.404);
            vec3 tile=mix(vec3(.23,.235,.24),vec3(.98,.95,.91),light);
            albedo=mix(tile,vec3(.865,.847,.81),smoothstep(.386,.409,r))*
              (.64+.36*smoothstep(.0,.021,edge))*(.94+.13*grain);
          }
          spec=.35;
        #elif defined(RUNNER)
          vec2 stud=fract(q.xz*23.)-.5;
          float fade=1.-smoothstep(3.,10.,dist);
          float relief=smoothstep(.29,.4,length(stud));
          albedo*=.95+fade*(.065*stud.y-.14*relief+.18*stud.x);
        #elif defined(VENT)
          float r=length(st-.5);
          albedo*=.39+.6*smoothstep(-.8,.7,cos(r*93.));
        #elif defined(POLISH)
          vec2 boards=q.xz*vec2(.43,3.7);
          boards.x+=hash(vec2(floor(boards.y),21.));
          vec2 seam=abs(fract(boards)-.5);
          albedo*=.93+.09*hash(floor(boards))-.07*smoothstep(.48,.5,max(seam.x,seam.y));
        #elif defined(WOOD)
          albedo*=.72+.61*texture2D(img,uv/vec2(3.,1.1)).r;
          spec=.18;
        #elif defined(PETALS)
          vec4 petal=texture2D(img,st);
          opacity=min(1.,1.28*petal.a);
          if(opacity<.02)discard;
          albedo=petal.rgb;
        #elif defined(TRUNK)
          albedo*=texture2D(img,st).rgb*.93;
        #elif defined(BARK)
          albedo*=texture2D(img,st*vec2(2.,3.)).rgb*2.1;
        #elif defined(SPINES)
          float u=uv.x*17.;
          vec2 index=vec2(floor(u),floor((q.y-22.)/.34));
          float kind=hash(index);
          float h=st.y/(.66+.33*hash(index+7.));
          float rim=abs(fract(u)-.5);
          albedo=mix(vec3(.16,.3,.29),vec3(.62,.21,.13),kind);
          if(kind>.82) albedo=vec3(.72,.61,.39);
          if(kind<.23) albedo=vec3(.14,.16,.22);
          if(abs(h-.8)<.027 || (abs(h-.185)<.075 && kind>.33))
            albedo=vec3(.9,.78,.56);
          albedo*=1.-.74*smoothstep(.3,.5,rim);
          if(h>1. || kind<.04) albedo=vec3(.08,.05,.04);
        #elif defined(BOOK)
          albedo*=.82+.22*step(.89,fract(st.y*2.));
          float rim=smoothstep(.0,.16,min(st.x,1.-st.x));
          albedo*=.68+.32*rim;
          if(abs(st.x-.5)<.29&&st.y>.58&&st.y<.8)
            albedo+=vec3(.4,.31,.16)*step(.57,fract(st.y*23.));
        #elif defined(WINDOW)
          opacity=.22;
        #elif defined(METAL)
          spec=.55;
        #endif
        float up=max(N.y,0.);
        vec3 refl=reflect(-V,N);
        float facing=1.-abs(dot(N,V));
        float shine=pow(max(0.,dot(refl,sun())),36.);
        #ifdef INDOOR
          // The base material is in display space. Decode the diffuse light
          // into linear energy before combining with the surface tint.
          vec3 energy=diffuseEnergy();
          float ao=smoothstep(.04,.69,energy.g);
          float direct=smoothstep(1.,2.4,energy.r);
          vec3 c=albedo*pow(energy,vec3(1./2.2));
          if(abs(p.y-walker.y)<.36 && N.y>.94){
            vec2 off=p.xz-walker.xz;
            float u=clamp(dot(off,-slope)/dot(slope,slope),0.,1.6);
            float body=length(off+u*slope);
            float contact=exp(-6.*dot(off,off));
            c*=(1.-.55*contact)*(1.-.49*direct*(1.-smoothstep(.08,.32,body)));
            ao*=1.-contact;
          }
        #else
        vec3 origin=p+N*.075;
        origin.xz-=mooring.xz;
        float direct=sunlight(origin);
        #if defined(PAVING)||defined(STONE)||defined(WOOD)
          vec3 bias=vec3(.05,0.,.025);
          direct=(direct+sunlight(origin+bias)+sunlight(origin-bias)+sunlight(origin+bias.zyx*vec3(-1.,1.,1.))+sunlight(origin-bias.zyx*vec3(-1.,1.,1.)))*.2;
        #endif
        #if defined(PAVING)||defined(WOOD)||defined(GRASS)||defined(STONE)||defined(POLISH)||defined(RUNNER)
          if(abs(p.y-walker.y)<.36 && N.y>.94){
            vec2 off=p.xz-walker.xz;
            float u=clamp(dot(off,-slope)/dot(slope,slope),0.,1.6);
            float shadow=length(off+u*slope);
            float width=.09+.14*smoothstep(.1,.93,u)-.1*smoothstep(1.27,1.6,u);
            direct*=.23+.77*smoothstep(width-.08,width+.13,shadow);
          }
        #endif
        float diff=max(0.,dot(N,sun()));
        vec3 oc=texture2D(ambient,p.xz/span+.5).rgb;
        float ao=1.-.73*(mix(oc.r,oc.b,smoothstep(.15,2.9,-p.y))*exp(-max(0.,p.y)*1.6)*(1.-smoothstep(0.,4.,rise))
                         +oc.g*exp(-abs(q.y-22.)*1.8));
        float inside=(1.-smoothstep(8.,16.,abs(q.z)))*(1.-smoothstep(18.,28.,abs(q.x)));
        float under=inside*(1.-smoothstep(15.,17.,q.y))*smoothstep(-1.,2.,q.y);
        float stacks=inside*step(21.98,q.y)*(1.-step(28.25,q.y));
        vec3 fill=vec3(.46,.52,.64)*(.84+.24*up+.25*N.y);
        fill*=1.-.39*under-.31*stacks;
        fill+=vec3(.27,.15,.054)*(stacks+under*(1.-smoothstep(1.,4.,q.x-liftX)));
        vec3 lit=vec3(1.,.88,.728)*(diff*1.02+.064)*direct;
        // Warm bounce from the plaza and reading lights.
        lit+=vec3(.114,.081,.046)*max(0.,N.z)*smoothstep(4.,22.,q.y)*(1.-stacks);
        float table=length(vec3(q.x-liftX+4.9,q.y-1.45,q.z-1.45));
        lit+=vec3(1.,.68,.28)*exp(-1.13*table)*1.36;
        float ceiling=length(vec3(q.x-liftX,q.y-3.2,q.z));
        lit+=vec3(.76,.63,.42)*exp(-.64*ceiling);
        lit+=vec3(.89,.58,.22)*exp(-.71*length(vec3(q.x+14.,q.y-3.6,q.z+7.24)))*.74;
        #if defined(POLISH) || defined(RUNNER) || defined(WOOD) || defined(STONE) || defined(METAL) || defined(BOOK) || defined(DESK) || defined(SPINES)
          if(q.y>22. && q.y<28.13 && abs(q.x)<28.58 && abs(q.z)<17.54 &&
             !(q.z<-7.9 && abs(q.x+14.)<5.04)){
            float perimeter=min(28.6-abs(q.x),17.6-abs(q.z));
            float daylight=.34*exp(-perimeter*.19);
            fill+=vec3(.196,.155,.126)+daylight*vec3(.74,.92,1.2);
            vec2 lampGrid=mod(q.xz-vec2(1.5),3.)-1.5;
            lit+=vec3(.13,.085,.037)*exp(-.58*dot(lampGrid,lampGrid));
          }
        #endif
        #ifdef BLOSSOM
          fill+=vec3(.23,.17,.29);
        #endif
        #ifdef FOLIAGE
          fill+=vec3(.11,.15,.08);
          lit+=vec3(.78,.75,.36)*pow(max(0.,dot(-V,sun())),3.)*(.17+.56*direct);
        #endif
        #ifdef LEAF
          lit+=vec3(.91,.74,.22)*pow(max(0.,dot(-V,sun())),3.)*(.21+.63*direct);
        #endif
        #if defined(METAL)||defined(STONE)
          // Soft reflected daylight from the terrace under the west soffit.
          float porch=(1.-smoothstep(3.4,6.2,abs(q.x+7.3)))*
            (1.-smoothstep(8.,10.,abs(q.z)))*(1.-smoothstep(6.7,7.5,q.y));
          float bounce=porch*(1.-.86*direct)*(.72+.28*max(0.,N.x));
          lit+=vec3(.43,.38,.31)*bounce;
          #ifdef METAL
            lit+=vec3(.17,.19,.215)*bounce*pow(abs(refl.z),4.);
          #endif
        #endif
        vec3 c=albedo*(fill+lit)*ao;
        #endif
        c+=spec*direct*(shine*.88+.17*pow(facing,4.))*vec3(1.,.85,.61);
        #if defined(GLASS)||defined(PANE)||defined(WINDOW)
          vec3 sky=skyColor(refl);
          float windowLight=step(.963,hash(floor(uv*vec2(.79,1.26))));
          float blind=hash(floor((uv-vec2(0.,22.))*vec2(.833,.641)));
          float curtain=step(7.,q.y)*step(.77,blind)*(.67+.33*sin(uv.x*28.));
          float glint=.13+.38*pow(facing,2.);
          c=albedo*(.48+.28*direct)+sky*glint+.32*shine;
          c=mix(c,vec3(.36,.332,.298)+sky*glint,curtain*.84);
          c*=.86+.14*smoothstep(0.,.09,st.y);
          c+=vec3(.47,.32,.16)*windowLight*step(.974,fract(uv.y*1.26));
        #endif
        #ifdef MIRROR
          // The reverse plaza view is baked at the doorway. Shift it with
          // the reflected sightline as the player moves across the entrance.
          vec2 dir=vec2(refl.z,refl.y)/max(.32,abs(refl.x));
          vec2 coord=.5+dir*vec2(.29,.52)+vec2(q.z,q.y-1.5)*.034;
          vec3 plazaView=texture2D(img,clamp(coord,.003,.997)).rgb;
          c=plazaView*vec3(.76,.79,.8)+vec3(.178,.19,.19);
          opacity=.75;
        #endif
        #ifdef FLAG
          c=albedo*(.63+.32*abs(dot(N,normalize(vec3(.7,.15,.8))))+.08*direct);
        #endif
        #ifdef MOSAIC
          c=albedo*(.82+direct*.17);
        #endif
        #ifdef PAVING
          if(p.y>-.02 && p.x<5. && p.x>-10.3 && abs(p.z)<7.){
            float polish=(1.-smoothstep(-4.,5.,p.x))*(1.-smoothstep(4.,7.,abs(p.z)));
            vec2 coord=p.xz+refl.xz*(1.4/max(.1,refl.y));
            float doors=exp(-.16*abs(coord.x+7.4)-.74*abs(coord.y));
            float pool=exp(-.71*abs(p.x+7.6)-4.4*abs(abs(p.z)-3.91));
            float jitter=.75+.43*grain+.11*hash(floor(p.xz/.81));
            c+=polish*jitter*(vec3(.136,.117,.092)+doors*vec3(.26,.31,.35)+pool*vec3(.84,.48,.14));
          }
        #endif
        #if defined(DESK) && !defined(INDOOR)
          // Each 1.26 m reading position has its own green-shaded light.
          vec2 offset=vec2(fract(st.x*(q.x< -20.?5.:7.))-.5,st.y-.5);
          c+=vec3(.59,.42,.15)*exp(-9.*dot(offset,offset))*up;
        #endif
        #ifdef POLISH
          // Project the reflected view onto the perimeter glazing or the ceiling.
          // Rough timber broadens the highlights without another scene render.
          vec2 edge=(vec2(28.6,17.6)-sign(refl.xz)*q.xz)/max(abs(refl.xz),vec2(.001));
          float run=min(edge.x,edge.y);
          vec3 hit=q+refl*run;
          float shineHeight=hit.y-22.;
          float skyBand=smoothstep(.1,1.,shineHeight)*(1.-smoothstep(5.,6.8,shineHeight));
          float bay=edge.x<edge.y?hit.z/3.56:hit.x/3.6;
          float bars=.63+.37*smoothstep(0.,.12,abs(fract(bay+.5)-.5));
          float ripple=.77+.23*hash(floor(q.xz*vec2(57.,151.)));
          float reflectivity=.1+.21*pow(facing,2.);
          c+=vec3(.76,.88,1.)*reflectivity*bars*skyBand*ripple*ao;
          vec2 lightPoint=q.xz+refl.xz*(28.07-q.y)/max(.09,refl.y);
          vec2 grid=round(lightPoint/3.);
          vec2 offs=(lightPoint-3.*grid)*vec2(1.,.68);
          float spot=exp(-6.*dot(offs,offs))*(1.-mod(grid.x+grid.y,2.));
          // A ray that reaches the facade first cannot reflect a ceiling lamp.
          spot*=step(abs(grid.x),9.)*step(abs(grid.y),5.)*smoothstep(5.9,6.4,shineHeight);
          c+=vec3(1.,.69,.32)*.26*spot*ripple*ao;
        #endif
        #ifdef PLASTER
          vec2 grid=round(q.xz/3.);
          float r=length(q.xz-grid*3.);
          float halo=(1.-mod(grid.x+grid.y,2.))*exp(-3.4*r);
          #ifdef INDOOR
            c+=vec3(.38,.29,.16)*halo;
          #else
            c=dye*(vec3(.70,.66,.59)+vec3(.42,.33,.19)*halo);
          #endif
        #endif
        #ifdef LIT
          c=dye*1.19;
        #endif
        #ifndef INDOOR
          float reactor=length(q-vec3(-14.,24.,-15.45));
          c+=vec3(.055,.42,.58)*exp(-.46*reactor);
        #endif
        c+=ignition*exp(-1.25*length(q-vec3(-14.,23.,-12.3)))*vec3(.15,.93,1.);
        #ifdef METAL
          c+=.082*pow(facing,2.)+vec3(.12,.095,.071)*pow(max(0.,refl.y),5.);
        #endif
        if(power>0.){
          float glow=exp(-.094*length(q-vec3(0.,-3.,0.)));
          for(int i=0;i<4;i++){
            vec2 at=vec2(i<2?-14.:14.,i%2==0?-8.:8.);
            glow+=exp(-.245*length(vec3(q.xz-at,q.y+3.)));
          }
          c+=power*vec3(.018,.115,.185)*glow;
        }
        float fog=1.-exp(-.0017*max(0.,dist-14.)-.000009*dist*dist);
        if(max(abs(p.x),abs(p.z))<31.)fog*=1.-.66*smoothstep(25.,110.,rise);
        c=mix(c,vec3(.76,.79,.82),fog);
        if(mooring.y>0.){
          c*=vec3(.72,.57,.52);
          #if defined(GLASS)||defined(PANE)||defined(WINDOW)
            c+=vec3(.84,.41,.12)*(.26+.74*step(.81,hash(floor(uv*vec2(.4,.49)))))*(.4+.6*facing);
          #endif
          c=mix(c,vec3(.54,.32,.3),smoothstep(110.,580.,dist)*.46);
        }
        if(blastTime>=34.5){
          float night=smoothstep(53.,62.,blastTime);
          float side=max(0.,dot(N,normalize(vec3(-.92,.36,.26))));
          float rim=pow(facing,3.);
          c*=mix(vec3(1.01,.96,.9),vec3(.51,.53,.64),night);
          c+=vec3(1.,.65,.27)*(albedo*side*.72+rim*.27)*(.44+night);
          #if defined(GLASS)||defined(PANE)||defined(WINDOW)
            float highlight=exp(-.043*abs(p.x+27.-(blastTime-57.)*1.1));
            c*=mix(vec3(1.),vec3(.55,.71,.84),night);
            c+=vec3(1.,.57,.16)*night*pow(highlight,4.)*max(N.z,0.)*1.4;
          #endif
        }
        gl_FragColor=vec4(pow(max(c,0.),vec3(2.2)),opacity);
      }`,
    });
  return { shader, uniforms };
}

// As in Rainforest, integrate towards the first surface at reduced resolution.
// Jitter the steps spatially and reconstruct with a small glow filter.
export function pipeline(renderer, scene, camera, mobile, uniforms) {
  const frame = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    samples: mobile ? 0 : 4,
  });
  frame.texture.colorSpace = T.SRGBColorSpace;
  const air = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const screen = new T.Camera(),
    geo = new T.PlaneGeometry(2, 2);
  function pass(fragment) {
    const quad = new T.Mesh(
      geo,
      new T.ShaderMaterial({
        uniforms: {
          ...uniforms,
          frame: { value: frame.texture },
          depth: { value: frame.depthTexture },
          mist: { value: air.texture },
          eye: { value: camera.matrixWorld },
          inv: { value: camera.projectionMatrixInverse },
        },
        depthTest: false,
        depthWrite: false,
        vertexShader: 'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:
          field +
          `
        uniform sampler2D frame,depth,mist;uniform mat4 eye,inv;
        varying vec2 st;` +
          fragment,
      }),
    );
    quad.frustumCulled = false;
    return (target) => {
      renderer.setRenderTarget(target);
      renderer.render(quad, screen);
    };
  }
  const steps = mobile ? 12 : 24;
  const scatter = pass(`
    void main(){
      vec4 v=inv*vec4(st*2.-1.,texture2D(depth,st).r*2.-1.,1.);
      vec3 dir=mat3(eye)*normalize(v.xyz);
      float d=min(58.,length(v.xyz/v.w));
      float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      vec3 delta=dir*d/${steps}.;
      vec3 p=eye[3].xyz+delta*noise;
      float sum=0.;
      for(int j=0;j<${steps};j++){
        if(mooring.y==0.)sum+=sunlight(p)*(1.-smoothstep(15.,38.,p.y));
        p+=delta;
      }
      float phase=pow(max(0.,dot(dir,sun())),4.);
      vec3 col=texture2D(frame,st).rgb;
      gl_FragColor=vec4(sum*d/${steps}.*(.0026+.027*phase),smoothstep(.69,1.,col.r),smoothstep(.83,1.,col.b)*col.g,1.);
    }`);
  const finish = pass(`
    void main(){
      vec3 c=texture2D(frame,st).rgb;
      vec2 pixel=1./vec2(textureSize(mist,0));
      vec3 a=vec3(0.);
      for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)a+=texture2D(mist,st+vec2(x,y)*pixel*1.28).rgb/9.;
      c=pow(c,vec3(.4545));
      c+=(vec3(1.,.69,.32)*(a.r+.24*a.g)+vec3(.23,.74,1.)*a.b*.3)*(1.-.78*c);
      // Keep the shaded overhang readable against sunlit dust and exhaust.
      vec3 graded=(c-.4)*1.18+vec3(.35,.33,.306);
      graded=mix(graded,vec3(dot(graded,vec3(.3,.59,.11))),.14);
      c=mix(c,graded,power*.79);
      if(blastTime>41.4){
        float white=smoothstep(47.7,48.62,blastTime)*(1.-smoothstep(48.65,49.18,blastTime));
        c=mix(c,vec3(.94,.947,.953),white*.96);
        c+=vec3(.08,.102,.12)*smoothstep(54.,62.,blastTime);
      }
      c=clamp((c-.23)*1.12+.218,0.,1.);
      c*=1.075-.66*dot(st-.5,st-.5);
      c+=.012*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5);
      gl_FragColor=vec4(c,1.);
    }`);
  renderer.info.autoReset = false;
  return (w, h, view = scene) => {
    if (w !== frame.width || h !== frame.height) {
      frame.setSize(w, h);
      const s = mobile ? 3 : 2;
      air.setSize(Math.ceil(w / s), Math.ceil(h / s));
    }
    renderer.info.reset();
    renderer.setRenderTarget(frame);
    renderer.render(view, camera);
    scatter(air);
    finish(null);
  };
}
