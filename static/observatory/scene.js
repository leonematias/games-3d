import * as T from 'three';
import {build,views} from './layout.js';
import {horizon,skyCode} from './horizon.js';
import {uniform,fields,pipeline,common,vertex,maps} from '../lighting/render.js';

export const title='The Observatory',place='HIGH ANDES   /   4,200 M',enter='Explore the ridge';
export {build,views};

function dial({button}){
  let hour=17.43,speed=0;
  const label=document.createElement('label');
  label.innerHTML='<output>17:35</output><input aria-label="Hour" type="range" min="0" max="23.99" step=".01">';
  const input=label.lastChild;
  function display(){
    input.value=hour;
    const two=n=>String(Math.floor(n)).padStart(2,'0');
    label.firstChild.textContent=two(hour)+':'+two(hour*60%60);
  }
  const rate=button('Play',()=>{
    speed=(speed+1)%4;
    rate.textContent=['Play','1 h/s','3 h/s','6 h/s'][speed];
  });
  document.querySelector('#events').append(label);
  function set(h){hour=h;speed=0;rate.textContent='Play';display();}
  input.oninput=()=>set(Number(input.value));
  button('Next light',()=>set(([0,6.46,12,17.43,19.13].find(h=>h>hour+.01))??0));
  display();
  return dt=>{
    if(dt>0&&speed){hour=(hour+dt*[0,1,3,6][speed])%24;display();}
    return hour;
  };
}

// Only the terrace participates in this moving key shadow. A fixed orthographic
// extent preserves texel density across all views, including at the horizon.
function shadows({mobile,renderer,u,targets},g){
  const size=mobile?1024:2048;
  const map=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size)});
  targets.push(map);
  const camera=new T.OrthographicCamera(-15,15,15,-15,.1,54);
  const deck=new T.Mesh(g,new T.MeshDepthMaterial({side:T.DoubleSide}));
  u.shadowMapKey=uniform(map.depthTexture);
  u.projectionKey=uniform(new T.Matrix4());
  let last=-1;
  return hour=>{
    if(hour===last)return;
    last=hour;
    camera.position.copy(u.key.value).multiplyScalar(26);
    camera.position.y+=2;
    camera.lookAt(0,2,0);camera.updateMatrixWorld();
    u.projectionKey.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    renderer.setRenderTarget(map);renderer.render(deck,camera);
  };
}
const fragment=common+skyCode+`
  uniform sampler2D shadowMapKey,plaster,tiles,rock,wood;
  uniform mat4 projectionKey;
  uniform float windowWeight,railWeight,nightLight,probeWeight,gloss;
  float visibility(vec3 point){
    vec3 q=(projectionKey*vec4(point,1.)).xyz*.5+.5;
    vec2 px=1./vec2(textureSize(shadowMapKey,0));
    float v=0.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      v+=step(q.z-.00022,texture2D(shadowMapKey,q.xy+vec2(i,j)*px*1.14).r);
    }
    return mix(1.,v/9.,shadowWeight);
  }
  void main(){
    int id=int(round(colorTag.a));
    vec3 N=normalize(n),V=normalize(cameraPosition-p);
    vec2 uv=abs(N.y)>.69?p.xz:vec2(abs(N.x)>.62?p.z:p.x,p.y);
    float fine=texture2D(plaster,uv*.56).g;
    float relief=.002,shine=.035,hard=55.;
    vec3 base=colorTag.rgb;
    if(id==1){
      vec2 q=uv*vec2(1.06,1.51);
      q.x+=floor(q.y)*.5;
      vec2 edge=abs(fract(q)-.5);
      float joint=smoothstep(.478,.5,max(edge.x,edge.y));
      float a=texture2D(tiles,uv*.39).g;
      fine=.49*fine+a*.61-.13*joint;
      relief=.023;
      base*=mix(.77,1.17,hash(floor(q)))*(.17+.94*fine)*(1.-joint*.47);
      shine=.068;
    }else if(id==2||id==5){
      shine=id==5?1.52:.96;hard=105.;
      relief=.00019;
      if(id==2)base*=.53;
    }else if(id==4){
      base*=.77+.35*fine;shine=.22;hard=34.;
    }else if(id==6){
      fine=texture2D(wood,uv*.58).r;
      base*=2.1*fine;
    }else if(id==7){
      fine=texture2D(rock,uv*.5).g;base*=.29+4.*fine;relief=.067;
    }else base*=.65+.73*fine;
    vec3 B=bump(N,relief*fine),R=reflect(-V,B);
    float mask=visibility(p+N*.017);
    float ao=mix(1.,opening.x,aoWeight);
    vec3 lamp=vec3(1.,.421,.098)*nightLight*(energy.x*railWeight+energy.y*windowWeight);
    float low=1.-smoothstep(.05,.91,sun.y);
    float side=mix(opening.z,opening.w,smoothstep(-.38,.38,sun.x));
    float access=mix(opening.y,side,.66*low);
    vec3 bounce=mix(vec3(.011,.021,.053),vec3(.186,.231,.299),day);
    bounce+=vec3(.258,.087,.026)*low*day;
    vec3 fill=skyWeight*ao*(bounce*(.51+.41*N.y)+probeWeight*access*(sky*.65+bounce));
    vec3 c=base*(fill+lamp*ao+direct*mask*max(0.,dot(B,key)));
    float rim=pow(1.-clamp(dot(B,V),0.,1.),4.);
    vec3 reflection=mix(vec3(.021,.019,.024),horizon(R),smoothstep(-.18,.16,R.y));
    vec3 spec=reflection*(.19+.72*rim)*ao+direct*mask*pow(max(dot(R,key),0.),hard);
    c+=gloss*spec*shine*(id==2?mix(vec3(.66),colorTag.rgb,.64):vec3(1.));
    if(id==3)c=mix(c,base*2.1,nightLight*(p.x*p.x+p.z*p.z>144.?railWeight:windowWeight));
    if(debugView==1.)c=vec3(opening.x);
    if(debugView==2.)c=vec3(mask);
    if(debugView==3.)c=vec3(opening.z,opening.y,opening.w);
    gl_FragColor=vec4(c,1.);
  }`;

export async function setup(ctx){
  const {scene,layout,u,config}=ctx;
  await fields('observatory',layout);
  Object.assign(u,await maps({tiles:'golden-fare/assets/concrete-walk.webp',rock:'nuclear-tank-mobile/assets/textures/rock_grey.jpg',
    plaster:'huidobro/maps/plaster.jpg',wood:'last-bell/materials/wood.webp'}));
  const sun=new T.Vector3(),key=new T.Vector3(),sky=new T.Vector3(),direct=new T.Vector3();
  Object.assign(u,{sun:uniform(sun),key:uniform(key),sky:uniform(sky),direct:uniform(direct),
    day:uniform(1),nightLight:uniform(0)});
  const layers={sunWeight:'Sunlight',moonWeight:'Moonlight',probeWeight:'Baked sky',stars:'Stars',clouds:'Clouds',
    gloss:'Highlights',windowWeight:'Windows',railWeight:'Path lamps'};
  for(const k in layers){config[k]=1;u[k]=uniform(1);}
  const update=shadows(ctx,layout.g),time=dial(ctx);
  scene.add(new T.Mesh(layout.g,new T.ShaderMaterial({uniforms:u,vertexShader:vertex,fragmentShader:fragment})));
  horizon(scene,u);
  const draw=pipeline(ctx),smooth=T.MathUtils.smoothstep;
  return {
    layers,modes:['Final','Occlusion','Key visibility','Sky directions','Depth map'],depth:u.shadowMapKey.value,
    clear:(x,z)=>Math.hypot(x,z)<12.28&&Math.hypot(x-4.3,z+5.15)>4.87,
    floor:()=>0,
    frame(t,dt,w,h){
      const hour=time(dt);
      for(const k in layers)u[k].value=config[k];
      const phase=(hour-6)*Math.PI/12,s=Math.sin(phase),c=Math.cos(phase);
      sun.set(.85*c+.22*s,.91*s,.526*c-.374*s).normalize();
      const day=smooth(sun.y,-.175,.117),warm=1-smooth(sun.y,.0,.56);
      u.day.value=day;
      u.nightLight.value=1-smooth(sun.y,-.054,.29);
      key.copy(sun).multiplyScalar(sun.y>=0?1:-1);
      if(sun.y>0)direct.set(1.,.923-.591*warm,.84-.765*warm).multiplyScalar(config.sunWeight*2.64*smooth(sun.y,0,.166));
      else direct.set(.167,.255,.445).multiplyScalar(config.moonWeight*smooth(-sun.y,0,.24));
      sky.set(.008+.089*day,.015+.29*day,.049+.64*day);
      u.exposure.value*=1.14-.34*day;
      update(hour);draw(w,h);
    }
  };
}
