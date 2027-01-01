import * as T from 'three';
import {V,group,mesh,PI,ease,windowed} from './craft.js';

// A curved passage with a moving vanishing point. Polar coordinates follow
// the walls. Distant folds of the tunnel overlap as the camera rounds a bend.
const noise=`
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float cloud(vec2 p){
  return .53*noise(p)+.27*noise(2.1*p)+.14*noise(4.3*p)+.06*noise(8.7*p);
}`;

export function tunnel(renderer){
  const world=new T.Scene(),camera=new T.PerspectiveCamera(84,1,.01,100);
  const time={value:0};
  const wall=mesh(world,new T.CylinderGeometry(1,1,64,128,220,true),new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{time},
    vertexShader:`
      uniform float time;varying vec3 p;
      void main(){
        float z=32.-position.y;
        float speed=time*(1.1+time*.24);
        float u=(z+speed)*.32;
        vec2 drift=vec2(sin(u),cos(u*.67))*min(z*.115,2.4);
        float r=1.3+.11*sin(3.*u+position.x*3.)+.05*sin(u*6.+position.z*4.);
        p=vec3(position.xz,z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(drift+r*p.xy,-z,1.);
      }`,
    fragmentShader:noise+`
      varying vec3 p;uniform float time;
      void main(){
        float z=p.z, d=z+time*(1.1+time*.24);
        vec2 n=normalize(p.xy);
        float a=atan(n.y,n.x)+d*.25+.42*sin(d*.55+time);
        vec2 v=vec2(sin(a),cos(a));
        float mist=cloud(4.*v+d*.23);
        float f=cloud(v*vec2(14.,9.)+d*.69+2.*mist);
        float caustic=sin(5.*d+mist*18.+6.*v.x);
        float ridge=pow(max(0.,caustic),16.);
        float streak=pow(noise(vec2(160.*v.y+30.*v.x,d*.33)),12.);
        float rip=sin(d*2.+mist*9.+v.x*4.);
        float strand=exp(-abs(rip)*24.);
        float hot=smoothstep(.24,.88,mist+.25*sin(1.5*time+d*.09));
        vec3 tint=mix(vec3(.004,.14,.85),vec3(.92,.18,.018),hot);
        vec3 col=tint*(.006+f*f*.4+ridge*f*.91+strand*2.1+streak*5.);
        col+=vec3(.12,.24,.34)*pow(f,6.)*5.;
        col+=vec3(.58,.8,1.)*smoothstep(3.,14.,z)*1.6;
        col+=vec3(1.,.76,.49)*smoothstep(7.35,8.9,time)*pow(.15*z,2.);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }));
  world.background=new T.Color(0xf7faff);
  // Parallax sparks travel independently inside the tunnel.
  const trails=new T.BufferGeometry(),coords=[],tail=[];
  for(let i=1;i<=780;i++){
    const a=i*2.4,r=.16+.96*(i*.681%1),d=i*.19%10;
    for(const dz of [0,.032+(i%8)*.038]){
      coords.push(r*Math.cos(a),r*Math.sin(a),d);tail.push(dz);
    }
  }
  // Separate the tail length so head and tail wrap together.
  trails.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  trails.setAttribute('tail',new T.Float32BufferAttribute(tail,1));
  const sparks=new T.LineSegments(trails,new T.ShaderMaterial({
    uniforms:{time},blending:T.AdditiveBlending,transparent:true,depthWrite:false,
    vertexShader:`attribute float tail;uniform float time;varying float power;
      void main(){
        float z=mod(position.z-time*6.,10.);
        power=.97*exp(-tail*8.)*smoothstep(.09,.4,z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy,-z-tail,1.);
      }`,
    fragmentShader:`varying float power;void main(){gl_FragColor=vec4(.7,.89,1.,power);}`
  }));
  sparks.frustumCulled=false;world.add(sparks);
  return {draw(t){
    time.value=t;
    camera.aspect=innerWidth/innerHeight;camera.fov=68+23*ease(t,0,2)+14*ease(t,7,9);
    camera.updateProjectionMatrix();camera.rotation.z=.32*Math.sin(t*.94)-.21*t;
    renderer.autoClear=true;renderer.render(world,camera);
  },dispose(){for(const o of [wall,sparks]){o.geometry.dispose();o.material.dispose();}}};
}

// The aperture has depth in the live forest. Conductive streamers crawl
// over the surface, then break away to strike the trail and nearby roots.
export function aperture(parent){
  const root=group(parent,0,1.03,0);
  const time={value:0},power={value:0};
  const shell=mesh(root,new T.SphereGeometry(1,80,48),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{time,power},
    vertexShader:`varying vec3 pos;varying float rim;
      void main(){
        pos=position;
        vec4 eye=modelViewMatrix*vec4(position,1.);
        rim=1.-max(0.,dot(normalize(normalMatrix*normal),normalize(-eye.xyz)));
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:noise+`
      uniform float time,power;
      varying vec3 pos;varying float rim;
      void main(){
        vec2 p=pos.xy+vec2(.16,.42)*pos.z;
        float f=cloud(p*4.+vec2(-time*.55,time));
        float k=cloud(p*9.+vec2(f*3.,-time*.95));
        float fil=exp(-abs(k-.51)*65.);
        vec3 energy=vec3(.1,.48,1.)*(.27+f*1.5+pow(rim,2.)*19.+fil*4.);
        energy+=vec3(.77,.96,1.)*(1.2*fil+pow(rim,3.)*11.+power*2.5);
        gl_FragColor=vec4(energy,(.42+rim+.42*f+.42*power));
      }`
  }));
  const flash=new T.PointLight(0x83ceff,0,7);
  root.add(flash);flash.position.z=.81;
  const floor=mesh(parent,new T.RingGeometry(.05,1,80),new T.ShaderMaterial({
    uniforms:{time,power},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:noise+`uniform float power,time;varying vec2 q;
      void main(){
        float r=length(q)+.08*noise(q*9.+time);
        float glow=exp(-abs(r-.72)*29.)+.17*(1.-smoothstep(.6,1.,r));
        gl_FragColor=vec4(.18,.58,1.,glow*(.81+power)*(1.-smoothstep(4.6,5.84,time)));
      }`
  }),0,.045,0);
  floor.rotation.x=-PI/2;
  const geo=new T.BufferGeometry(),path=new T.BufferAttribute(new Float32Array(16*36*2*3),3);
  geo.setAttribute('position',path);
  const bolts=new T.LineSegments(geo,new T.LineBasicMaterial({color:new T.Color(3,6,11),
    transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  bolts.frustumCulled=false;root.add(bolts);
  const dust=new T.BufferGeometry(),bits=[];
  for(let i=0;i<550;i++)bits.push(i*2.4,i*.653%1,i*.274%1);
  dust.setAttribute('position',new T.Float32BufferAttribute(bits,3));
  const spray=new T.Points(dust,new T.ShaderMaterial({
    uniforms:{time},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float time;varying float bright;
      void main(){
        float t=mod(time+position.y*3.,2.);
        float a=position.x+.37*t;
        float d=.44+t*(.2+position.z*1.5);
        vec3 p=vec3(sin(a)*d,t*(.55+position.y*3.-t*1.29)-.96,cos(a)*d);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        bright=(1.-t*.5)*smoothstep(-1.,-.8,p.y);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(12.*position.z/-eye.z,1.,7.);
      }`,
    fragmentShader:`varying float bright;void main(){
      gl_FragColor=vec4(.6,1.7,3.,bright*(1.-smoothstep(.1,.5,length(gl_PointCoord-.5))));
    }`
  }));
  spray.frustumCulled=false;root.add(spray);
  return {update(t){
    root.visible=t>=1.14&&t<7.46;
    floor.visible=t>=1.56&&t<5.84;
    if(!root.visible)return;
    time.value=t;
    const size=windowed(t,1.48,2.86,4.19,4.83),hit=windowed(t,3.73,4.25,4.36,4.93);
    const charge=windowed(t,1.14,2.43,4.26,5.6);
    power.value=hit;
    shell.visible=size>.002;
    shell.scale.setScalar(size*(1.27+.013*Math.sin(t*32)));
    floor.scale.setScalar(1.33*size+3.28*ease(t,4.12,5.84));

    flash.intensity=charge*(14+4*Math.cos(t*29)+50*hit);
    spray.visible=t>2;
    const jolt=Math.floor(t*18);
    const jitter=i=>Math.sin(i*819.136+jolt*27.17)*.082;
    bolts.material.opacity=charge;
    let n=0;
    for(let i=0;i<16;i++){
      const angle=i*2.4+.35*jolt;
      const end=V(Math.cos(angle)*2.22,i%4?-1.1:1.24,Math.sin(angle)*2.22);
      const start=end.clone().normalize().multiplyScalar(size*1.17);
      const point=V(),last=start.clone();
      for(let j=1;j<=36;j++){
        const u=j/36;
        point.lerpVectors(start,end,u);
        const wobble=Math.sin(PI*u);
        point.x+=wobble*(.26*Math.sin(u*9+i)+jitter(i*77+j));
        point.y+=wobble*(.22*Math.sin(u*11-i)+jitter(i*55-j));
        point.z+=wobble*jitter(i*37+j);
        path.setXYZ(n++,last.x,last.y,last.z);path.setXYZ(n++,point.x,point.y,point.z);
        last.copy(point);
      }
    }
    path.needsUpdate=true;
  },dispose(){
    for(const o of [shell,floor,bolts,spray]){o.geometry.dispose();o.material.dispose();}
    root.removeFromParent();floor.removeFromParent();
  }};
}
