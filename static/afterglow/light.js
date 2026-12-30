import * as T from '../nuclear-tank-mobile/vendor/three.module.js';
import {sun,signature} from './house.js';

// Direct and volume samples share the same west wall, slat interval and sun.
const field=`
uniform sampler2D solar;
uniform vec3 direction;
uniform float blind,day,clock,debugView,aoWeight,skyWeight,bounceWeight,sunWeight,glossWeight,detail,exposure,bloomWeight,beamWeight;
uniform vec4 power;
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))));}
float shade(vec3 p,float blur){
  vec2 hit=p.zy+direction.zy*(p.x+3.5);
  vec2 uv=vec2(.5+hit.x/22.,hit.y/3.5);
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return 0.;
  vec2 code=texture2D(solar,uv).rg;
  float closest=dot(code,vec2(256.,1.))*(8./257.);
  float y=hit.y-.15*direction.y;
  float stepY=.1*(1.-blind*.872);
  float origin=.395+blind*.872*(2.95-.395);
  float edge=abs(fract((y-origin)/stepY+.5)-.5)*stepY;
  float pass=mix(1.,smoothstep(.021-blur,.021+blur,edge),smoothstep(origin-.05-blur,origin-.05+blur,y));
  return pass*smoothstep(-.026,.002,closest-p.x-3.8);
}
`;
const blinds=`
attribute vec4 pigment;
uniform float blind;
vec3 slats(vec3 p){
  if(abs(pigment.a-10.)<.1){
    float y=.395+round((p.y-.395)*10.)*.1;
    p.y+=blind*(2.95-y)*.872;
  }
  return p;
}
`;

// Only this moving light needs a live depth pass. Keep its projection stable
// while the viewer is still, including while other circuits are fading.
function handLamp(g,mobile,blind){
  const size=mobile?512:1024;
  const target=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size)});
  const camera=new T.PerspectiveCamera(69,1,.065,11);
  const depth=new T.ShaderMaterial({
    uniforms:{blind},
    vertexShader:blinds+'void main(){gl_Position=projectionMatrix*viewMatrix*vec4(slats(position),1.);}',
    fragmentShader:'void main(){gl_FragColor=vec4(1.);}'
  });
  let lastBlind=-1;
  const casters=new T.Mesh(g,depth);
  const layer=new T.Scene();layer.add(casters);
  const matrix=new T.Matrix4(),previous=new T.Matrix4();
  const uniforms={
    torchView:{value:matrix},torchMap:{value:target.depthTexture},
    torchPos:{value:camera.position},torch:{value:0}
  };
  function update(renderer,eye){
    if(uniforms.torch.value<.001)return;
    eye.updateMatrixWorld();
    // Offset from the lens so the penumbra is visible behind a close object.
    camera.position.set(.264,-.245,.028).applyMatrix4(eye.matrixWorld);
    camera.quaternion.copy(eye.quaternion);
    camera.rotateY(.072);camera.rotateX(.066);
    camera.updateMatrixWorld();
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(matrix.equals(previous)&&lastBlind===blind.value)return;
    lastBlind=blind.value;
    previous.copy(matrix);
    renderer.setRenderTarget(target);renderer.render(layer,camera);
  }
  return {uniforms,update};
}

const material=`
uniform mat4 torchView;
uniform vec3 torchPos;
uniform sampler2D torchMap;
uniform float torch;
float flashlight(vec3 point,vec3 normal){
  if(torch<.001)return 0.;
  vec3 delta=torchPos-point;
  float distanceToLamp=length(delta);
  float cosine=dot(normal,normalize(delta));
  if(cosine<=0.||distanceToLamp>10.)return 0.;
  vec4 q=torchView*vec4(point+normal*(.005+.004*distanceToLamp),1.);
  if(q.w<=0.)return 0.;
  vec3 proj=q.xyz/q.w;
  float r=length(proj.xy);
  if(r>.98||proj.z< -1.)return 0.;
  vec2 uv=.5+.5*proj.xy;
  float z=.5+.5*proj.z-.00013;
  float result=0.;
  vec2 pixel=1./vec2(textureSize(torchMap,0));
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    result+=step(z,texture2D(torchMap,uv+vec2(float(i),float(j))*pixel*1.45).r);
  }
  float cone=(1.-smoothstep(.26,.98,r))*(.65+.35*exp(-15.*r*r));
  return torch*result/9.*cone*cosine*22./(.465+dot(delta,delta));
}

uniform sampler2D fiber,wood,rug,stucco,rock;
uniform vec4 lamps[LIGHT_COUNT]; // xyz position and zero-based circuit
varying vec3 p,n;
varying vec2 st;
varying vec4 dye,channels;
varying vec2 ao;
float noise(vec2 u){
  vec2 a=floor(u),f=fract(u);f=f*f*(3.-2.*f);
  return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
}
float flame(vec2 u){
  vec2 v=u*vec2(8.,3.5)-vec2(0.,clock*2.);
  v.x+=.374*sin(v.y*2.+v.x*4.)*u.y;
  float f=noise(v)*.43+noise(v*2.17)*.29+noise(v*5.)*.18+noise(v*9.)*.1;
  return smoothstep(.24,.65,f-u.y*.61+.23-.75*abs(u.x-.5)*abs(u.x-.5));
}
vec3 printArt(vec2 t){
  vec2 q=t*2.-1.;
  if(p.x>3.1||p.z< -9.9){
    float seed=floor(p.z+.4);
    float sun=1.-smoothstep(.202,.209,length(q-vec2(.3*sin(seed*5.),.51)));
    vec3 c=mix(vec3(.74,.57,.38),vec3(.64,.124,.031),sun);
    for(int i=0;i<6;i++){
      float k=float(i);
      float y=.12-.206*k+.29*sin(q.x*2.+seed+k*1.35)+.017*sin(q.x*17.+k);
      c=mix(c,mix(vec3(.375,.224,.118),vec3(.016,.047,.036),k*.2),1.-smoothstep(y,y+.008,q.y));
    }
    return c;
  }
  float shape=length(vec2(q.x-sign(q.y)*.91,q.y));
  vec3 field=mix(vec3(.72,.33,.058),vec3(.71,.55,.34),step(0.,-q.x*q.y));
  return mix(field,vec3(.026,.021,.02),1.-smoothstep(.957,.975,shape));
}
float shadow(vec3 v){
  float b=.002+max(v.x+3.35,0.)*.00185;
  vec2 d=vec2(.003,.0027)+max(v.x+3.35,0.)*.0014;
  return .2*(shade(v,b)+shade(v+vec3(0,d),b)+shade(v-vec3(0,d),b)
    +shade(v+vec3(0.,d.y,-d.x),b)+shade(v-vec3(0.,d.y,-d.x),b));
}
void main(){
  vec3 N=normalize(n),V=normalize(cameraPosition-p),L=normalize(direction);
  int k=int(floor(dye.a+.1)),ch=int(round((dye.a-float(k))*100.));
  vec3 base=dye.rgb;
  vec3 m=abs(N);
  vec2 uv=m.y>.7?p.xz:vec2(m.x>.7?p.z:p.x,p.y);
  float grain=texture2D(stucco,uv*.56).g;
  float fine=texture2D(fiber,uv*2.45).r;
  float shine=.025,hard=36.,relief=.0008;
  float signal=ch>0?power[ch-1]:0.;
  if(k==1||k==5||k==10){
    vec2 w=uv;
    if(k==5){
      // Herringbone. Each plank has a stable offset into the walnut grain.
      vec2 q=mat2(.7071,.7071,-.7071,.7071)*uv/.142;
      vec2 cell=floor(q);
      float j=mod(cell.x-cell.y,10.);
      vec2 run=j<5.?vec2(j+fract(q.x),fract(q.y)):vec2(9.-j+fract(q.y),fract(q.x));
      float seed=hash(cell-(j<5.?vec2(j,0.):vec2(0.,9.-j)));
      float seam=min(min(run.x,5.-run.x),min(run.y,1.-run.y));
      base*=.72+.54*seed;
      base*=.58+.42*smoothstep(0.,.016+fwidth(q.x)*.35,seam);
      w=run*.142+seed*11.;
      shine=.34;hard=44.;
    }else{
      if(m.y>.95&&p.y>3.23){
        base*=.72+.35*hash(vec2(floor(p.z*5.),2.));
        base*=.55+.45*smoothstep(.0,.022,abs(fract(p.z*5.)-.5));
      }
      shine=.17;hard=56.;
    }
    vec3 timber=texture2D(wood,w*vec2(.84,1.7)).rgb;
    base*=pow(timber.r*2.07,2.)*(.79+.42*grain);
    fine=timber.r;relief=.002;
  }else if(k==2||k==6||k==8){
    if(k==6)base=pow(texture2D(rug,st).rgb,vec3(2.2))*.88;
    base*=.48+fine*.91;
    shine=.012;relief=.0025;
  }else if(k==3||k==12){
    shine=1.45;hard=85.;relief=.00025;
    if(k==3)base*=.32;
  }else if(k==7){
    base=printArt(st)*(.73+.27*grain)*(.7+.52*fine);
  }else if(k==11){
    base*=.8+.2*smoothstep(-.9,.3,sin(1260.*p.y));
  }else if(k==15){
    vec2 brick=uv*vec2(1.64,3.9);
    brick.x+=.4*floor(brick.y);
    vec2 edge=abs(fract(brick)-.5);
    base*=.68+.43*hash(floor(brick));
    base*=.47+grain*.52+.24*fine;
    base*=.39+.61*smoothstep(.0,.028,.5-max(edge.x,edge.y));
    fine=texture2D(rock,uv*.59).g;
    base*=.49+5.*fine;
    relief=.009;
  }else base*=(.75+.36*grain)*(.88+.22*fine);
  // Screen derivatives recover the perturbed normal without tangent attributes.
  vec3 a=dFdx(p),b=dFdy(p),u=cross(b,N),v=cross(N,a);
  float det=dot(a,u);
  vec3 B=normalize(N*max(1e-9,abs(det))-sign(det)*detail*relief*(dFdx(fine)*u+dFdy(fine)*v));
  vec3 R=reflect(-V,B);
  float rim=pow(1.-clamp(dot(V,B),0.,1.),4.);
  float direct=day*shadow(p+.013*N);
  if(k==10)direct=day;
  direct*=sunWeight;
  float facing=max(0.,dot(B,L));
  float transmission=k==4?.54*max(0.,dot(-B,L)):0.;
  vec3 key=vec3(4.6,2.36,1.04)*direct;
  float access=mix(1.,pow(ao.x,1.85),aoWeight);
  vec3 sky=vec3(.34,.48,.66)*ao.y*access*(.24+.76*day);
  vec3 bounce=mix(vec3(.047,.07,.119),vec3(.213,.163,.132),day);
  bounce+=vec3(.021,.012,.005)*(power.x+power.y*.56+power.z*.63);
  bounce*=.77+.27*B.y+.29*(1.-B.y)*day;
  vec4 pools=channels*power;
  vec3 warm=vec3(1.,.524,.198);
  vec3 lights=warm*(pools.x+pools.y+pools.z)+vec3(2.43,.531,.074)*pools.w;
  if(k==4){
    float side=abs(st.y-.5);
    base*=.67+.42*grain+.26*pow(max(0.,cos(side*77.+st.x*27.)),4.);
    shine=.185;
  }
  vec3 c=base*(bounce*access*bounceWeight+sky*skyWeight+key*(facing+transmission)+lights*(.46+.52*access));
  // Local and window reflections. The visibility weights were traced offline.
  vec3 spec=key*pow(max(dot(R,L),0.),hard)*.65;
  float west=(-3.5-p.x)/min(-.0001,R.x);
  vec3 hit=p+R*west;
  float glass=1.-smoothstep(1.,1.51,abs(hit.y-1.63));
  glass*=1.-smoothstep(2.46,2.9,abs(mod(hit.z+3.4,6.8)-3.4));
  glass*=.56+.44*smoothstep(.01,.075,abs(fract(hit.z/1.36+.5)-.5));
  glass*=.52+.48*smoothstep(.0,.28,abs(fract(hit.y*10.)-.5))+blind*.3;
  glass*=smoothstep(.0,.35,-R.x)*smoothstep(.0,.34,ao.y+.16*access);
  spec+=mix(vec3(.043,.117,.329),vec3(.78,.566,.39),day)*glass*(.15+1.55*rim)*access*min(1.,.21+ao.y*2.3);
  for(int i=0;i<LIGHT_COUNT;i++){
    vec3 delta=lamps[i].xyz-p;
    float vis=pools[int(lamps[i].w)];
    float g=pow(max(0.,dot(normalize(delta),R)),hard*.59);
    spec+=warm*g*min(1.,vis*5.)*3.7/(.63+dot(delta,delta));
  }
  if(k==3){
    float band=exp(-18.*abs(R.y-.08))*smoothstep(-.73,.53,-R.x);
    spec+=vec3(.55,.31,.117)*(.081+.52*rim+.17*pow(max(R.y,0.),2.)+band);
  }
  c+=vec3(1.,.824,.619)*flashlight(p,N)*(base+shine*pow(max(dot(R,normalize(torchPos-p)),0.),hard));
  c+=glossWeight*shine*spec*(k==3?vec3(1.,.66,.31):vec3(1.));
  if(k==8){
    float stripe=pow(.5+.5*cos(st.x*402.),3.)*.6+.4*pow(.5+.5*cos(p.y*254.),3.);
    if(ch==2)stripe+=1.37*pow(.5+.5*cos(169.*p.y),4.);
    c=mix(base*.23,vec3(4.1,1.98,.49)*(1.-.258*stripe)*(.59+.66*fine),signal);
  }
  if(k==12)c+=vec3(.035,.66,.066)*signal*(.8+N.y*-.54);
  if(k==13)c=vec3(6.,3.,.94)*(.024+signal);
  if(k==9){
    float f=flame(st);
    c=vec3(.009,.005,.003)+power.w*(vec3(.45,.052,.007)*exp(-st.y*5.))+power.w*(vec3(3.4,.47,.021)*f*f+vec3(5.,3.,.81)*pow(f,6.));
  }
  if(debugView==1.)c=vec3(ao.x);
  if(debugView==2.)c=vec3(direct);
  if(debugView==3.)c=sqrt(channels.xyz*.45+vec3(channels.w,0.,0.));
  gl_FragColor=vec4(c,1.);
}`;

export async function lighting(scene,house,mobile){
  const loader=new T.TextureLoader();
  const textures=await Promise.all(['afterglow/sun.png','huidobro/maps/rug.jpg','last-bell/materials/wood.webp',
    'afterglow/rug.jpg','huidobro/maps/plaster.jpg','afterglow/garden.jpg','nuclear-tank-mobile/assets/textures/rock_grey.jpg'].map(name=>loader.loadAsync('/games-3d/static/'+name)));
  const [solar,fiber,wood,rug,stucco,garden,rock]=textures;
  for(const t of [wood,fiber,stucco,rock])t.wrapS=t.wrapT=T.MirroredRepeatWrapping;
  for(const t of [wood,fiber,stucco,rug])t.anisotropy=4;
  garden.wrapS=T.MirroredRepeatWrapping;
  solar.flipY=false;solar.minFilter=solar.magFilter=T.NearestFilter;solar.generateMipmaps=false;
  const response=await fetch('/games-3d/static/afterglow/light.bin');
  if(!response.ok)throw Error('Cannot load the light bake');
  const data=await response.arrayBuffer(),g=house.geometry;
  if(data.byteLength!==4+6*g.attributes.position.count||new DataView(data).getUint32(0,true)!==signature(house))
    throw Error('Stale lighting. Run node backend/afterglow/bake.mjs');
  const values=new T.InterleavedBuffer(new Uint8Array(data,4),6);
  g.setAttribute('ambient',new T.InterleavedBufferAttribute(values,2,0,true));
  g.setAttribute('energy',new T.InterleavedBufferAttribute(values,4,2,true));
  const uniform=value=>({value});
  const blind=uniform(0),lamp=handLamp(g,mobile,blind);
  const us={debugView:uniform(0),aoWeight:uniform(1),skyWeight:uniform(1),bounceWeight:uniform(1),
    sunWeight:uniform(1),glossWeight:uniform(1),detail:uniform(1),exposure:uniform(1),bloomWeight:uniform(1),beamWeight:uniform(1),
    ...lamp.uniforms,solar:uniform(solar),fiber:uniform(fiber),wood:uniform(wood),rug:uniform(rug),stucco:uniform(stucco),rock:uniform(rock),
    direction:uniform(new T.Vector3(...sun)),
    lamps:uniform(house.lamps.map(([x,y,z,,,circuit])=>new T.Vector4(x,y,z,circuit-1))),
    power:uniform(new T.Vector4(1,1,1,1)),clock:uniform(0),blind,day:uniform(1)};
  const walls=new T.Mesh(g,new T.ShaderMaterial({defines:{LIGHT_COUNT:house.lamps.length},uniforms:us,fragmentShader:field+material,
    vertexShader:blinds+`
    attribute vec4 energy;
    attribute vec2 ambient;
    varying vec3 p,n;varying vec2 st,ao;varying vec4 dye,channels;
    void main(){
      p=slats(position);n=normal;st=uv;dye=pigment;
      ao=ambient*ambient;channels=8.*energy*energy;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`}));
  scene.add(walls);
  const sky=new T.Mesh(new T.PlaneGeometry(160,120),new T.ShaderMaterial({
    uniforms:{...us,garden:uniform(garden)},vertexShader:`
    varying vec2 st;
    void main(){st=(uv-.5)*vec2(3.35,7.)+.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
    uniform sampler2D garden;uniform float day;
    varying vec2 st;
    void main(){
      vec3 c=texture2D(garden,vec2(.5+(st.x-.5)*1.3,st.y)).rgb;
      gl_FragColor=vec4(c*c*mix(vec3(.12,.24,.54),vec3(2.69,2.22,1.875),day),1.);
    }`}));
  sky.rotation.y=Math.PI/2;sky.position.set(-10,1.62,0);scene.add(sky);
  // A small, repeatable cloud of motes reveals the moving bands in the air.
  const positions=[];
  for(let i=0;i<1650;i++)positions.push(Math.sin(i*134.7)*3.18,1.63+1.4*Math.cos(i*12.61),9.65*Math.sin(i*44.163));
  const dust=new T.BufferGeometry();
  dust.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  scene.add(new T.Points(dust,new T.ShaderMaterial({
    uniforms:us,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:field+`
      varying float glow;
      void main(){
        vec3 p=position+vec3(.134*sin(clock*.5+position.y*7.),.073*sin(clock*.84+position.x),.1*cos(clock*.54+position.z));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=clamp(4./gl_Position.w,1.25,3.4);
        glow=day*shade(p,.006)*.32*smoothstep(.3,.9,gl_Position.w)*(1.-smoothstep(2.,6.,gl_Position.w));
      }`,
    fragmentShader:`
      varying float glow;
      void main(){gl_FragColor=vec4(1.,.761,.388,glow*(1.-smoothstep(.03,.5,length(gl_PointCoord-.5))));}`
  })));
  return {us,lamp};
}

// The small buffer carries light in R, distance in G and bloom in B.
export function pipeline(renderer,scene,camera,{us,lamp},mobile,targets=[]){
  const hdr=renderer.extensions.has('EXT_color_buffer_float');
  const gl=renderer.getContext();
  const samples=gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.RGBA8,gl.SAMPLES);
  const world=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType,
    depthTexture:new T.DepthTexture(1,1),samples:!mobile&&samples.includes(4)?4:0});
  const air=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  targets.push(world,air);
  const screen=new T.Camera(),plane=new T.PlaneGeometry(2,2);
  const uniforms={...us,frame:{value:world.texture},depth:{value:world.depthTexture},
    eye:{value:camera.matrixWorld},inv:{value:camera.projectionMatrixInverse},
    haze:{value:air.texture},strength:{value:1}};
  function pass(code){
    const quad=new T.Mesh(plane,new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:false,
      vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:field+`
      uniform sampler2D frame,depth,haze;
      uniform mat4 eye,inv;
      uniform float strength;
      varying vec2 st;
      vec3 view(){
        vec4 p=inv*vec4(st*2.-1.,2.*texture2D(depth,st).r-1.,1.);
        return p.xyz/p.w;
      }
      `+code}));
    quad.frustumCulled=false;
    return target=>{renderer.setRenderTarget(target);renderer.render(quad,screen);};
  }
  const scatter=pass(`
    void main(){
      vec3 end=view(),dir=mat3(eye)*normalize(end);
      float d=min(9.,length(end));
      const int count=${mobile?12:24};
      float stride=d/float(count);
      vec3 stepRay=dir*stride,p=eye[3].xyz+stepRay*hash(gl_FragCoord.xy);
      float f=pow(max(0.,dot(dir,normalize(direction))),4.);
      float light=0.;
      for(int i=0;i<count;i++){
        light+=shade(p,.007)*smoothstep(-3.52,-3.32,p.x);
        p+=stepRay;
      }
      float glow=max(0.,texture2D(frame,st).r-.76);
      gl_FragColor=vec4(light*stride*(.013+.094*f)*day,d/9.,glow*.46,1.);
    }`);
  const finish=pass(`
    void main(){
      vec3 c=texture2D(frame,st).rgb;
      if(debugView>.5){gl_FragColor=vec4(c,1.);return;}
      float d=min(9.,length(view()))/9.;
      vec2 px=1./vec2(textureSize(haze,0));
      float sum=0.,w=0.,bloom=0.;
      for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
        vec2 o=vec2(float(i),float(j))*px;
        vec3 tap=texture2D(haze,st+o).rgb;
        float a=1./(1.+abs(d-tap.g)*53.);
        sum+=tap.r*a;w+=a;
        bloom+=tap.b+texture2D(haze,st+o*4.).b;
      }
      c+=vec3(1.,.601,.286)*(sum/w*strength*beamWeight+bloom*.005*bloomWeight);
      c*=exposure*(.702-.535*dot(st-.5,st-.5));
      float y=dot(c,vec3(.25,.68,.07));
      c=mix(vec3(y),c,.88);
      c*=mix(vec3(.81,.895,1.08),vec3(1.1,.976,.941),smoothstep(.015,.52,y));
      c=max(vec3(.0),c-.003);
      c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
      c=pow(clamp(c,0.,1.),vec3(.45455));
      gl_FragColor=vec4(c+.013*(hash(gl_FragCoord.xy)-.5),1.);
    }`);
  renderer.info.autoReset=false;
  return (w,h,beams)=>{
    if(w!==world.width||h!==world.height){
      world.setSize(w,h);
      const scale=mobile?3:2;
      air.setSize(Math.ceil(w/scale),Math.ceil(h/scale));
    }
    renderer.info.reset();
    uniforms.strength.value=beams;
    lamp.update(renderer,camera);
    renderer.setRenderTarget(world);renderer.render(scene,camera);
    scatter(air);finish(null);
  };
}
