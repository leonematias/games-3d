import * as T from 'three';
import {uniform} from '../lighting/render.js';
import {solarShader} from '../lighting/baked.js';

// Warm flame coronas and free motes respond to the same visibility as the floor.
function particles({scene,u,layout}){
  let seed=91;
  const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const positions=layout.flames.slice();
  for(let j=0;j<3600;j++)positions.push(10*random()-5,11*random(),30*random()-15);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{...u,count:uniform(layout.flames.length/3)},
    vertexShader:solarShader+`
      uniform float clock,count,sunlight,candles,dust,shadowWeight;
      varying vec3 glow;
      void main(){
        bool fire=float(gl_VertexID)<count;
        vec3 p=position;
        if(!fire)p+=vec3(.19*sin(p.z+clock*.5),.16*sin(clock*.34+p.x),.28*cos(p.y+clock*.33));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=fire?min(140.,210./gl_Position.w):min(3.3,10./gl_Position.w);
        glow=fire?vec3(.43,.104,.009)*candles*(.92+.1*sin(clock*12.+position.z*9.)):
          filteredSun(p,.0)*dust*shadowWeight*sunlight*.24;
      }`,
    fragmentShader:`
      varying vec3 glow;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        gl_FragColor=vec4(glow,pow(max(0.,1.-r),3.));
      }`});
  const points=new T.Points(geo,material);scene.add(points);return points;
}
export function pipeline(ctx){
  const {camera,renderer,u,targets,scene,mobile}=ctx;
  const hdr=renderer.extensions.has('EXT_color_buffer_float');
  const type=hdr?T.HalfFloatType:T.UnsignedByteType;
  function target(options){
    const t=new T.WebGLRenderTarget(1,1,{type,...options});
    targets.push(t);return t;
  }
  const mirror=target({}),world=target({depthTexture:new T.DepthTexture(1,1)}),air=target({depthBuffer:false});
  const flipped=new T.PerspectiveCamera(),points=particles(ctx);
  const plane=new T.PlaneGeometry(2,2),screen=new T.Camera();
  const base=`
    uniform sampler2D frame,depth,air;
    uniform mat4 inv,eye;
    uniform float exposure,bloom,beams,sunlight,shadowWeight,debugView;
    varying vec2 st;
    vec3 offset(vec2 uv){
      vec4 p=inv*vec4(uv*2.-1.,texture2D(depth,uv).r*2.-1.,1.);
      return mat3(eye)*p.xyz/p.w;
    }`;
  function pass(code){
    const material=new T.ShaderMaterial({
      uniforms:{...u,frame:uniform(world.texture),depth:uniform(world.depthTexture),air:uniform(air.texture),
        inv:uniform(camera.projectionMatrixInverse),eye:uniform(camera.matrixWorld)},
      depthWrite:false,depthTest:false,
      vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position,1.);}`,
      fragmentShader:base+code});
    const quad=new T.Mesh(plane,material);
    quad.frustumCulled=false;
    return to=>{renderer.setRenderTarget(to);renderer.render(quad,screen);};
  }
  const shafts=pass(solarShader+`
    const int steps=`+(mobile?16:32)+`;
    void main(){
      vec3 ray=offset(st);
      float dist=length(ray);
      float stepD=min(32.,dist)/float(steps);
      vec3 delta=normalize(ray)*stepD;
      vec3 p=eye[3].xyz+delta*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      vec3 sum=vec3(0.);
      if(beams*sunlight*shadowWeight>.01){
        for(int i=0;i<steps;i++){
          sum+=filteredSun(p,0.);
          p+=delta;
        }
      }
      gl_FragColor=vec4(sum*stepD*.009,min(1.,dist/48.));
    }`);
  const finish=pass(`
    void main(){
      vec3 c=texture2D(frame,st).rgb;
      if(debugView>.5){gl_FragColor=vec4(c,1.);return;}
      vec2 px=1./vec2(textureSize(air,0));
      float z=min(1.,length(offset(st))/48.);
      vec3 mist=vec3(0.),halo=vec3(0.);
      float weights=.0001;
      for(int j=0;j<16;j++){
        float angle=float(j)*2.39996;
        vec2 d=vec2(sin(angle),cos(angle))*px;
        vec4 m=texture2D(air,st+d*(.13*float(j)));
        float w=1./(1.+abs(z-m.a)*150.);
        mist+=m.rgb*w;weights+=w;
        halo+=max(vec3(0.),texture2D(frame,st+d*(.7+.37*float(j))).rgb-.84);
      }
      c+=mist/weights+halo*.008*bloom;
      c*=exposure*(1.-.69*dot(st-.5,st-.5));
      c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
      float dither=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
      gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(.45455))+.009*dither,1.);
    }`);
  const last=new T.Matrix4();
  let state='';
  return (w,h,mode)=>{
    const scale=mobile?4:3;
    const key=[w,h,mode,u.candles.value,u.bounce1.value,u.bounce2.value,u.skyWeight.value,
      u.shadowWeight.value,u.detail.value,u.aoWeight.value,u.gloss.value].join(',');
    points.visible=!u.debugView.value;
    if(u.gloss.value&&points.visible&&(key!==state||!last.equals(camera.matrixWorld))){
      last.copy(camera.matrixWorld);state=key;
      flipped.copy(camera);
      flipped.position.y*=-1;
      flipped.rotation.set(-camera.rotation.x,camera.rotation.y,0,'YXZ');
      flipped.updateMatrixWorld();
      u.reflected.value.multiplyMatrices(flipped.projectionMatrix,flipped.matrixWorldInverse);
      mirror.setSize(Math.ceil(w/scale),Math.ceil(h/scale));
      u.mirror.value=null;u.mirrorPass.value=1;
      renderer.setRenderTarget(mirror);renderer.render(scene,flipped);
      u.mirrorPass.value=0;
    }
    u.mirror.value=mirror.texture;
    world.setSize(w,h);
    air.setSize(Math.ceil(w/scale),Math.ceil(h/scale));
    renderer.setRenderTarget(world);renderer.render(scene,camera);
    shafts(air);finish(null);
  };
}
