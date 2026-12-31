import * as T from 'three';
import {build,views} from './layout.js';
import {common,maps,uniform} from '../lighting/render.js';
import {loadBake,bakedVertex,solarShader,solarUniforms} from '../lighting/baked.js';
import {pipeline} from './air.js';

export {build,views};
export const title='The Cathedral',place='LIGHT STUDY   /   STAINED GLASS',enter='Enter the nave';
const vertex=bakedVertex+`
  attribute vec4 pigment;
  varying vec4 colorTag;
  varying vec3 p,n,skyLight,lamplight,first,later;
  varying float ambient;
  varying vec2 st;
  void main(){
    p=position;n=normal;st=uv;colorTag=pigment;
    skyLight=energyOf(bakeSky);lamplight=energyOf(bakeLamps);
    first=energyOf(bakeFirst);later=energyOf(bakeLater);ambient=bakeAccess;
    if(pigment.a==9.){
      p.x+=.009*sin(clock*10.+p.z*21.)*uv.y;
      p.y+=.015*sin(clock*13.+p.x*7.)*uv.y;
    }
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`;

const fragment=common+solarShader+`
  varying vec3 skyLight,lamplight,first,later;
  varying float ambient;
  uniform sampler2D limestone,grain,plaster,roseGlass,tallGlass,mirror;
  uniform samplerCube nave;
  uniform mat4 reflected;
  uniform float mirrorPass,gloss,bounce1,bounce2,candles,daylight,sunlight;
  float band(float x,float w){
    float blur=clamp(fwidth(x),.0001,.25);
    return 1.-smoothstep(w-blur,w+blur,abs(x));
  }
  vec3 pavement(vec2 xy,float stone,out float joint){
    vec2 cell=xy*1.16;
    vec2 f=abs(fract(cell)-.5);
    joint=band(.5-max(f.x,f.y),.005);
    float x=abs(xy.x),v=hash(floor(cell));
    vec3 slab=mix(vec3(.14,.109,.09),vec3(.43,.359,.28),v);
    vec3 dark=vec3(.036,.042,.053),gold=vec3(.37,.162,.039);
    if(x<1.51){
      slab=vec3(.62,.54,.449)*(.88+.23*v);
      if(x>1.16)slab=dark;
      if(abs(x-1.23)<.024||abs(x-1.44)<.028)slab=gold;
      vec2 q=vec2(xy.x,mod(xy.y+1.5,3.)-1.5);
      float r=length(q),a=atan(q.y,q.x);
      if(r<1.04){
        if(r>.945)slab=dark;
        else if(r>.91||r<.15)slab=gold;
        else{
          float edge=.58+.187*cos(a*8.);
          if(r<edge)slab=vec3(.165,.046,.025);
          if(abs(r-edge)<.053)slab=gold;
          if(r<.324||abs(r-.835)<.025)slab=dark;
        }
        joint*=.24;
      }
    }
    return slab*(.49+.91*stone)*(1.-joint*.56);
  }
  void main(){
    int id=int(round(colorTag.a));
    if(id==1&&mirrorPass>.5)discard;
    vec3 N=normalize(n),V=normalize(cameraPosition-p);
    if(dot(N,V)<0.)N=-N;
    vec2 uv=abs(N.y)>.7?p.xz:vec2(abs(N.x)>.64?p.z:p.x,p.y);
    float a=texture2D(plaster,uv*.29).r,b=texture2D(limestone,uv*.28).g;
    float shine=.025,h=.003*a;
    vec3 base=colorTag.rgb*(.29+.61*b+.28*a);
    if(id==1){
      float joint;
      base=pavement(p.xz,a,joint);
      h=.0017*a-.0013*joint;
    }else if(id==2){
      float wood=texture2D(grain,uv*vec2(.43,1.42)).r;
      base=colorTag.rgb*(.133+1.65*wood*wood);
      h=.0028*wood;shine=.063;
    }else if(id==3){
      base*=.19;shine=1.21;h=.0005*a;
    }else if(id==4){
      vec2 q=vec2(p.z,p.x*.84+p.y*.36)*2.3;
      vec2 delta=abs(fract(q)-.5);
      float star=1.-smoothstep(.026,.065,min(delta.x,delta.y)*3.+max(delta.x,delta.y)*.35);
      base=mix(base,vec3(1.,.62,.124),star);
    }else if(id==0||id==10){
      vec2 q=uv*vec2(1.,2.2);
      q.x+=floor(q.y)*.5;
      vec2 f=abs(fract(q)-.5);
      float joint=band(.5-(id==10?max(f.x,f.y):f.y),.006);
      base*=(.927+.121*hash(floor(q)))*(1.-joint*.43);
      h+=b*.009-joint*.004;
    }
    vec3 glass=vec3(0.);
    if(id==5)glass=texture2D(solarFilter,vec2((p.z+15.)/30.,st.y)).rgb;
    if(id==6)glass=texture2D(roseGlass,st).rgb;
    if(id==7)glass=texture2D(tallGlass,st).rgb;
    float access=mix(1.,ambient,aoWeight);
    float flicker=.96+.043*sin(clock*8.+p.x)+.032*sin(clock*15.+p.z);
    vec3 B=bump(N,h),R=reflect(-V,B);
    vec3 ray=filteredSun(p+.016*N,.042)*shadowWeight;
    vec3 key=ray*sunlight;
    vec3 direct=key*max(dot(B,solarDir),0.);
    vec3 bounce=first*bounce1+later*bounce2;
    vec3 fill=vec3(.067,.08,.119)*(.78+.19*B.y);
    // The two source colours span a plane. Recover warm and cool gains
    // from red and blue before modulating the flames independently.
    float cool=max(0.,(lamplight.b-.055*lamplight.r)/(.91-.055*.27));
    float warm=max(0.,lamplight.r-.27*cool);
    vec3 light=(skyLight+fill)*skyWeight*access+vec3(.27,.43,.91)*cool*daylight
      +vec3(1.,.326,.055)*warm*flicker*candles;
    vec3 c=base*(light+bounce*.72+direct);
    vec3 env=textureCube(nave,R,2.3).rgb;
    float rim=pow(1.-clamp(dot(V,B),0.,1.),4.);
    vec3 highlight=env*env*8.*(.36+.63*rim)+key*pow(max(0.,dot(R,solarDir)),51.);
    c+=gloss*shine*highlight*(id==3?vec3(1.,.61,.204):vec3(1.));
    if(id==3){
      float line=pow(abs(dot(R,normalize(vec3(.71,.06,-.7)))),19.);
      c+=vec3(.89,.43,.07)*(.018+.065*rim+line*(.18+.48*warm)*gloss);
    }
    if(id==1){
      vec4 q=reflected*vec4(p,1.);
      vec2 at=q.xy/q.w*.5+.5+B.xz*.024;
      vec2 off=vec2(.002,.0035)*(1.+.38*a);
      vec3 ref=texture2D(mirror,at).rgb*.4;
      ref+=.15*(texture2D(mirror,at+off).rgb+texture2D(mirror,at-off).rgb+
        texture2D(mirror,at+vec2(-off.x,off.y)).rgb+texture2D(mirror,at+vec2(off.x,-off.y)).rgb);
      c+=ref*gloss*(.086+.45*rim)*(.42+.73*a);
    }
    if(id>=5&&id<=7&&dot(glass,vec3(1.))>.001){
      c=pow(glass,vec3(1.59))*vec3(3.55,2.81,3.1)*daylight*(id==7?.54:1.);
    }
    if(id==8)c+=vec3(.71,.18,.024)*candles*pow(st.y,5.);
    if(id==9)c=mix(vec3(2.4,.29,.018),vec3(9.,3.,.49),smoothstep(.03,.34,st.y))*candles*flicker;
    float dist=length(p-cameraPosition);
    c=mix(c,vec3(.24,.229,.216)*daylight,1.-exp(-dist*.0032));
    if(debugView==1.)c=vec3(ambient);
    if(debugView==2.)c=sqrt(direct*.19);
    if(debugView==3.)c=sqrt(first);
    if(debugView==4.)c=sqrt(later*2.);
    if(debugView==5.)c=sqrt(lamplight*.61);
    gl_FragColor=vec4(c,1.);
  }`;
function glassTexture(rgb,w,h){
  const rgba=new Uint8Array(w*h*4);
  for(let j=0;j<w*h;j++){
    for(let k=0;k<3;k++)rgba[4*j+k]=rgb[3*j+k];
    rgba[j*4+3]=255;
  }
  const t=new T.DataTexture(rgba,w,h);
  t.generateMipmaps=true;t.minFilter=T.LinearMipMapLinearFilter;t.magFilter=T.LinearFilter;
  t.anisotropy=4;t.needsUpdate=true;return t;
}

export async function setup(ctx){
  const {layout,config,scene,u,button}=ctx;
  const [textures,materials]=await Promise.all([loadBake(layout,'/games-3d/static/cathedral/lighting.bin'),
    maps({limestone:'golden-fare/assets/exchange-limestone.webp',grain:'last-bell/materials/wood.webp',
      plaster:'huidobro/maps/plaster.jpg'})]);
  Object.assign(u,materials,solarUniforms(layout,textures),{nave:uniform(textures.cubes[0]),
    roseGlass:uniform(glassTexture(layout.glasswork.rose,1024,1024)),
    tallGlass:uniform(glassTexture(layout.glasswork.lancet,256,768)),
    mirrorPass:uniform(0),reflected:uniform(new T.Matrix4()),mirror:uniform(null),
    sunlight:uniform(1),daylight:uniform(1)});
  const layers={bounce1:'First bounce',bounce2:'Later bounces',gloss:'Reflections',candles:'Candle pools',beams:'Light shafts',dust:'Dust'};
  for(const k of Object.keys(layers)){config[k]=1;u[k]=uniform(1);}
  let mode=0;
  const names=['Afternoon','Cloud cover','Candlelight'];
  const times=names.map((name,i)=>button(name,()=>select(i)));
  function select(i){
    mode=i;
    times.forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
  }
  select(0);
  scene.add(new T.Mesh(layout.g,new T.ShaderMaterial({uniforms:u,
    vertexShader:'uniform float clock;\n'+vertex,fragmentShader:fragment,side:T.DoubleSide})));
  const draw=pipeline(ctx);
  return {
    layers,shadowLabel:'Projected sun',depth:{sun:textures.depth,packed:true},
    modes:['Final','Occlusion','Filtered sun','First bounce','Later bounces','Lamp bake','Sun map'],
    floor:()=>0,clear:(x,z)=>Math.abs(x)<8.12&&Math.abs(z)<14.42,
    frame(time,dt,w,h){
      for(const k in layers)u[k].value=config[k];
      u.sunlight.value=mode===0?1:0;
      u.daylight.value=[1,.55,.024][mode];
      u.skyWeight.value*=u.daylight.value;
      u.bounce1.value*=u.daylight.value;
      u.bounce2.value*=u.daylight.value;
      u.exposure.value*=[.93,1.31,1.58][mode];
      draw(w,h,mode);
    }
  };
}
