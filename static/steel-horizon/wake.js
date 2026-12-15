import * as T from 'three';
import {noise} from './terrain.js';
import {V} from './art.js';

const {sin,cos}=Math;

// Integrate a short luminous plume inside a box fixed at the outlet. Scaling
// the length about z=0 keeps the bright throat seated at every throttle.
export function enginePlume(jet){
  const {parts,root}=jet;
  parts.flame.removeFromParent();
  const clock={value:0};
  const geometry=new T.BoxGeometry(1.6,1.6,1).translate(0,0,.5);
  const paint=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{clock,turbulence:{value:noise}},
    vertexShader:`
      varying vec3 start,eye;
      void main(){
        start=position;
        eye=inverse(modelViewMatrix)[3].xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 start,eye;
      uniform sampler2D turbulence;
      uniform float clock;
      void main(){
        vec3 ray=normalize(start-eye);
        vec3 wall=vec3(.8,.8,.5)*sign(ray)+vec3(0.,0.,.5);
        vec3 dist=(wall-start)/(ray+vec3(.00001));
        float stepSize=min(dist.x,min(dist.y,dist.z))/16.;
        vec3 energy=vec3(0.);
        for(int i=0;i<16;i++){
          vec3 p=start+ray*(float(i)+.5)*stepSize;
          float t=p.z;
          float swirl=texture2D(turbulence,p.xy*.27+vec2(t*.17,t*.53-clock*1.5)).r-.5;
          float shock=cos(23.*t-.35*sin(clock*18.));
          float width=.395+.065*shock*t+.24*t*swirl;
          float r=length(p.xy)/width;
          float core=1.-smoothstep(.02,.83,r+.45*t);
          float haze=1.-smoothstep(.4,1.7,r);
          vec3 tint=mix(vec3(.15,.46,1.),vec3(1.,.32,.07),smoothstep(.02,.42,t));
          energy+=stepSize*(haze*.86*tint+core*(2.4+shock)*vec3(1.,.89,.69))
            *(1.-smoothstep(.08,1.,t+swirl*.32));
        }
        gl_FragColor=vec4(1.-exp(-energy*2.),1.);
      }`
  });
  const plume=parts.flame=new T.Mesh(geometry,paint);
  plume.position.z=8.32;root.add(plume);
  jet.thrust=(power,time)=>{
    clock.value=time;
    plume.scale.z=(1.6+power*4.5)*(1+.045*sin(time*43)+.031*sin(time*27));
    parts.glow.intensity=8+power*48;
    parts.strobe.visible=sin(time*9)>.6;
  };
}

// Two overlapping streams of rolling smoke and incandescent gas. Render
// oldest first, then streaks of hot debris, all in one instanced draw.
export function wingFire(group,flash){
  const count=184,embers=72;
  const geo=new T.InstancedBufferGeometry();
  const quad=new T.PlaneGeometry(2,2);
  geo.setIndex(quad.index);geo.setAttribute('position',quad.attributes.position);
  const cloud=new T.InstancedBufferAttribute(new Float32Array((count+embers)*4),4);
  const motion=new T.InstancedBufferAttribute(new Float32Array((count+embers)*3),3);
  geo.setAttribute('cloud',cloud);geo.setAttribute('motion',motion);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{turbulence:{value:noise}},
    vertexShader:`
      attribute vec4 cloud;
      attribute vec3 motion;
      varying vec2 q;
      varying vec3 state;
      void main(){
        vec4 p=modelViewMatrix*vec4(cloud.xyz,1.);
        q=position.xy;
        state=motion;
        if(motion.z<0.){
          vec2 dir=normalize((modelViewMatrix*vec4(0.,0.,-1.,0.)).xy+vec2(.0001));
          p.xy+=(dir*q.x+vec2(-dir.y,dir.x)*q.y*.085)*cloud.w;
        }else{
          p.xy+=q*cloud.w;
        }
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 q;
      varying vec3 state;
      uniform sampler2D turbulence;
      void main(){
        float d=state.x,seed=state.y;
        if(state.z<0.){
          gl_FragColor=vec4(1.,.38+.52*(1.-d),.09,(1.-smoothstep(.1,1.,length(q)))*(1.-d));
          return;
        }
        vec2 uv=q*.165+seed;
        float a=texture2D(turbulence,uv+vec2(.1,-.26)*d).r;
        float b=texture2D(turbulence,uv*2.7+vec2(.22,d*.44)+.094*a).r;
        float c=texture2D(turbulence,uv*6.1-.2*b-d*.58).r;
        float eddy=.53*a+.31*b+.16*c;
        float density=1.-length(q)+(eddy-.57)*.96;
        float alpha=smoothstep(.16,.58,density)*(1.-smoothstep(.78,1.,length(q)));
        float heat=1.-d*7.1+1.1*(eddy-.5)+.43*(density-.6)+state.z;
        vec3 soot=mix(vec3(.066,.059,.069),vec3(.45,.44,.43),
          clamp(.28+.42*q.y+.52*(eddy-.5)+.15*d,0.,1.));
        vec3 flame=mix(vec3(.55,.067,.008),vec3(1.,.31,.018),smoothstep(-.15,.34,heat));
        flame=mix(flame,vec3(1.,.84,.20),smoothstep(.28,.82,heat));
        flame=mix(flame,vec3(1.,.99,.88),smoothstep(.75,1.22,heat));
        vec3 color=mix(soot,flame,smoothstep(-.23,.12,heat));
        gl_FragColor=vec4(color,alpha*(.91-.48*smoothstep(.14,.55,d))*(1.-smoothstep(.6,1.85,d)));
      }`
  });
  const plume=new T.Mesh(geo,material);
  plume.frustumCulled=false;plume.renderOrder=12;group.add(plume);
  const point=new V();
  return (age,origin,sinceJump)=>{
    plume.visible=age>=0;
    if(age<0){flash.intensity=0;return;}
    const blast=Math.max(0,1-age*2.8);
    flash.position.copy(origin);flash.position.y+=.7;
    flash.intensity=blast*320+35+8*sin(age*29)+5*sin(age*47);
    let n=0;
    for(let i=count-1;i>=-embers;i--){
      const spark=i<0,rate=spark?174:100;
      const serial=Math.floor(age*rate)-(spark?-i-1:i);
      if(serial<0)continue;
      const d=age-serial/rate,seed=serial*7.91;
      const spread=spark?d*12:.22+1.9*d;
      point.copy(origin);
      point.x+=4.2*(Math.max(0,sinceJump-d)**2-sinceJump**2)+spread*sin(seed);
      point.y+=2.1*(age**2-(age-d)**2)+spread*cos(seed*.57)+d*1.7;
      point.z-=d*(spark?67+sin(seed)*9:80);
      const radius=spark?.12+.34*(.5+.5*sin(seed)):
        1.06+Math.min(1.02,d*9)+d*2.9+.26*sin(seed*.68)+blast*1.15;
      cloud.setXYZW(n,point.x,point.y,point.z,radius);
      motion.setXYZ(n++,spark?d*rate/embers:d,(serial*.618)%1,spark?-1:blast*.27);
    }
    geo.instanceCount=n;
    cloud.needsUpdate=motion.needsUpdate=true;
  };
}
