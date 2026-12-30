import * as T from 'three';
import {common,vertex,uniform,maps} from '../lighting/render.js';

const lamps=`
  uniform vec4 circuits;
  uniform float strike,beam;
  uniform vec3 taxi;
  uniform mat4 lampView;
  uniform sampler2D lampDepth;
  vec3 light(vec4 e){
    e*=circuits;
    return vec3(1.,.48,.16)*e.r+vec3(1.,.426,.126)*e.g
      +vec3(1.,.019,.156)*e.b+vec3(.026,.71,1.)*e.a;
  }
  float beamMask(vec3 p){
    vec4 q=lampView*vec4(p,1.);
    if(q.w<=.01)return 0.;
    vec3 uv=q.xyz/q.w*.5+.5;
    if(any(lessThan(uv,vec3(0.)))||any(greaterThan(uv,vec3(1.))))return 0.;
    float mask=0.;
    vec2 pixel=.62/vec2(textureSize(lampDepth,0));
    for(int i=-1;i<=1;i+=2)for(int j=-1;j<=1;j+=2)
      mask+=step(uv.z-.00023,texture2D(lampDepth,uv.xy+vec2(i,j)*pixel).r);
    return mix(1.,mask*.25,shadowWeight);
  }
  float cones(vec3 p){
    vec3 d=p-taxi;
    if(d.z<0.||d.z>21.)return 0.;
    float w=length(vec2(abs(d.x)-.56,(d.y+.056*d.z)*2.));
    return beam*(1.-smoothstep(.065,.53,w/(d.z+.54)))*(1.-smoothstep(12.,21.,d.z));
  }
  vec3 weather(vec3 c,vec3 p,vec3 eye){
    float t=length(p-eye);
    vec3 haze=vec3(.013,.043,.072)+vec3(.33,.42,.57)*strike;
    return mix(c,haze,1.-exp(-.00066*t*t));
  }`;
export const actors=`
  uniform highp sampler3D grid;
uniform samplerCube env;
  uniform float shadowWeight,skyWeight,probeWeight;
  varying vec3 site;
  ${lamps}
  vec3 actorLight(vec3 base,vec3 N){
    vec3 uv=((site-vec3(-12.,.15,-38.))*2.+.5)/vec3(41.,6.,137.);
    vec4 e=texture(grid,uv);
    vec3 l=light(8.*e*e)*probeWeight*(.58+.42*N.y+.18*abs(N.x));
    vec3 d=taxi-site;
    l+=cones(site)*beamMask(site+N*.028)*15./(.8+dot(d,d))*max(0.,dot(normalize(d),N));
    vec3 R=reflect(normalize(site-cameraPosition),N);
    vec3 glint=textureCube(env,R).rgb;
    return weather(glint*glint*.098+base*(l+skyWeight*vec3(.083,.168,.25)*(1.+N.y*.44)+strike),site,cameraPosition);
  }`;

export const volume=`
  uniform float shadowWeight,shafts;
  ${lamps}
  vec3 volume(vec3 p){
    if(shafts<.01)return vec3(0.);
    vec3 ray=p-eye[3].xyz;
    float dist=min(28.,length(ray)),d=dist/18.;
    vec3 delta=normalize(ray)*d;
    vec3 pos=eye[3].xyz+delta*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    float sum=0.;
    for(int i=0;i<18;i++){
      float b=cones(pos);
      if(b>.01)sum+=d*b*beamMask(pos)/(.8+length(pos-taxi));
      pos+=delta;
    }
    // Wind-bent steam rising from the storm drains.
    float steam=0.;
    for(int i=0;i<2;i++){
      vec3 source=vec3(i==0?-2.57:2.66,0.,i==0?-2.:4.);
      vec3 dir=normalize(ray);
      vec3 d=eye[3].xyz+dir*clamp(dot(source-eye[3].xyz,dir),0.,dist)-source;
      d.x-=.11*d.y+.08*sin(clock*2.+7.*d.y);
      float f=sin(d.y*13.+d.z*9.-clock*3.)*.33+.84;
      steam+=exp(-dot(d.xz,d.xz)*11.)*exp(-abs(d.y)*1.97)*f*.119;
    }
    return vec3((sum*.048+steam)*shafts);
  }`;

// Trace a reflection in screen space. A baked cubemap fills missing rays.
// The receiving material encodes wetness in frame alpha.
export const resolve=`
  uniform samplerCube env;
  uniform sampler2D cobbles;
  uniform float reflections,rain;
  float seed(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))));}
  vec3 reflectRoad(vec3 base,float dry){
    if(reflections<.01)return base;
    vec3 p=at(uv0);
    vec2 t=p.xz*3.2;
    float id=seed(floor(t)),age=fract(clock*.95+id*13.);
    vec2 delta=fract(t)-.5;
    float ripple=sin(78.*(length(delta)-age*.47))*(1.-smoothstep(.04,.18,abs(length(delta)-age*.47)))*(1.-age);
    vec2 grain=texture2D(cobbles,p.xz*.31).rg-.5;
    vec2 perturb=(grain*vec2(.094,.068)+.19*ripple*delta*rain*detail+
      (vec2(seed(t),seed(t.yx))-.5)*.026)*(dry+.16);
    vec3 v=normalize(p-eye[3].xyz);
    vec3 r=reflect(v,normalize(vec3(perturb.x,1.,perturb.y)));
    vec3 cube=textureCube(env,r).rgb;
    vec3 c=cube*cube*5.;
    float dist=.11;
    for(int i=0;i<38;i++){
      dist=dist*1.111+.059;
      vec3 q=p+r*dist;
      vec4 clip=project*worldView*vec4(q,1.);
      vec2 uv=.5+.5*clip.xy/clip.w;
      if(clip.w<0.||any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))break;
      if(clip.z/clip.w>texture2D(depth,uv).r*2.-1.){
        float stepD=(dist*.111+.059)/1.111;
        for(int k=0;k<4;k++){
          stepD*=.5;
          dist+=clip.z/clip.w>texture2D(depth,uv).r*2.-1.?-stepD:stepD;
          clip=project*worldView*vec4(p+r*dist,1.);
          uv=.5+.5*clip.xy/clip.w;
        }
        vec4 hit=texture2D(frame,uv);
        if(hit.a>.96){
          float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
          c=mix(c,hit.rgb,smoothstep(.0,.045,edge));
        }
        break;
      }
    }
    float fresnel=.22+.72*pow(1.-abs(v.y),3.);
    return base+reflections*c*(1.-dry)*fresnel;
  }`;

function lettering(){
  const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=1024;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#110e12';ctx.fillRect(0,0,2048,1024);
  ctx.textAlign='center';ctx.shadowBlur=23;ctx.shadowColor='#ff312d';ctx.fillStyle='#ffdfac';
  ctx.font='bold 182px Georgia';ctx.fillText('CAFÉ   DEL   SUR',1024,204,1970);
  for(let j=0;j<2;j++){
    ctx.shadowColor=j?'#10fcff':'#ff0033';ctx.strokeStyle=j?'#12e7ff':'#ff0044';
    ctx.fillStyle=j?'#9cffff':'#ffc6cc';ctx.lineWidth=8;
    const x=200+400*j;
    ctx.strokeRect(x-151,289,302,702);ctx.font='bold 134px Georgia';
    Array.from(j?'BAR':'LUNA').forEach((s,i)=>ctx.fillText(s,x,438+i*161));
  }
  ctx.font='bold 316px Georgia';ctx.fillStyle='#ffb566';ctx.shadowColor='#ff3d00';
  ctx.fillText('CAFÉ',1400,928,1040);
  return new T.CanvasTexture(canvas);
}
export async function streetMaterial(u){
  Object.assign(u,await maps({cobbles:'golden-fare/assets/wharf-setts.webp',stone:'golden-fare/assets/concrete-walk.webp',
    grain:'last-bell/materials/wood.webp',shop:'golden-fare/assets/downtown-shops.webp',upper:'golden-fare/assets/neighborhoods.webp',
    plaster:'huidobro/maps/plaster.jpg'}),{sign:uniform(lettering())});
  return new T.ShaderMaterial({uniforms:u,vertexShader:vertex,fragmentShader:common+lamps+`
    uniform sampler2D stone,cobbles,grain,shop,upper,plaster,sign;
    uniform float rain;
    uniform vec3 walkers[2];
    void main(){
      int k=int(round(colorTag.w));
      vec3 N=normalize(n),base=colorTag.rgb,eye=normalize(cameraPosition-p);
      vec2 uv=abs(N.y)>.65?p.xz:vec2(abs(N.x)>.6?p.z:p.x,p.y);
      float dirt=texture2D(plaster,uv*.46).g;
      float h=dirt*.006,wet=0.;
      vec3 emit=vec3(0.);
      if(k==1||k==2||k==15){
        vec3 tex=k==1?texture2D(cobbles,p.xz*.31).rgb:texture2D(stone,p.xz*.36).rgb;
        base*=tex*tex*(.55+.42*dirt);
        if(k==15){
          vec2 q=floor(p.xz*3.);
          base*=mix(vec3(.085,.136,.139),vec3(1.32,1.,.7),mod(q.x+q.y,2.));
        }else{
          float puddle=smoothstep(.22,.78,noise(p.xz*1.4)+.47*noise(p.xz*4.)-.2);
          wet=(.33+.63*puddle)*(k==1?1.:.59);
          if(p.x< -3.&&p.z<4.&&p.z> -26.)wet*=.34;
          base*=.69-.43*wet;
        }
        h=tex.r*.036*(1.-.69*wet);
      }else if(k==3){
        base*=texture2D(grain,uv*vec2(.38,.89)).r*1.8;
      }else if(k==6){
        emit=base*6.*(p.x< -5.?circuits.y:circuits.x);
      }else if(k==7||k==14||k==9||k==16){
        vec2 q=k==9?vec2(st.x,.75+.25*st.y):vec2((k==7?.0:400.)/2048.+st.x*400./2048.,st.y*.75);
        if(k==16)q=vec2(.398+.57*st.x,.034+.357*st.y);
        vec3 t=texture2D(sign,q).rgb;
        emit=t*t*vec3(5.,3.,3.)*(k==14?circuits.w:circuits.z);base=vec3(.016);
      }else if(k==8||k>=10){
        float j=float(k-10);
        vec3 t=k==8?texture2D(shop,st*.986+.007).rgb:
          texture2D(upper,vec2(mod(j,2.),floor(j/2.))*.5+vec2(.01,.14)+st*vec2(.48,.348)).rgb;
        base=t*t;
        emit=base*vec3(.48,.192,.056)*circuits.y*(k==8?.79:.16);
        h=t.g*.041;
      }else base*=.48+dirt*.92;
      vec3 B=bump(N,h);
      float ao=mix(1.,opening.x,aoWeight);
      vec3 sky=skyWeight*vec3(.061,.12,.201)*(.26+opening.y*1.82);
      vec3 d=taxi-p;
      float live=cones(p)*beamMask(p+.022*N);
      vec3 car=vec3(.87,.96,1.)*live*57./(.6+dot(d,d));
      float incidence=max(0.,dot(B,normalize(d)));
      vec3 c=base*((sky+strike*(.12+opening.y*1.96)+light(energy))*ao+car*incidence);
      c+=car*pow(max(0.,dot(reflect(-eye,B),normalize(d))),55.)*(.09+wet*1.7);
      if(N.y>.8&&p.y<.14){
        vec2 f=p.xz-taxi.xz+vec2(0.,2.31);
        float occl=smoothstep(.63,1.26,length(f*vec2(1.,.45)));
        for(int i=0;i<2;i++)occl*=smoothstep(.04,.55,length(p.xz-walkers[i].xz));
        c*=mix(1.,.24+.76*occl,aoWeight);
      }
      c=weather(c+emit,p,cameraPosition);
      if(debugView==1.)c=vec3(opening.x);
      if(debugView==2.)c=vec3(beamMask(p+.022*N));
      if(debugView==3.)c=sqrt(light(energy)*.54);
      if(debugView==4.)c=vec3(wet);
      gl_FragColor=vec4(c,1.-wet);
    }`});
}
