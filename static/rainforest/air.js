import * as T from 'three';
import {field} from './light.js';

// Use the same cell and clock for a falling drop and the ring it makes.
const rain=`
  float seedAt(vec2 cell){
    vec3 a=fract(vec3(cell.xyx)*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float dropAge(float seed){return fract(clock*.32+seed)*3.125;}
  vec2 impact(float seed){return vec2(.5)+.26*vec2(seed-.5,fract(seed*17.)-.5);}
`;

export function atmosphere(scene,uniforms){
  const sky=new T.Mesh(new T.SphereGeometry(51,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms,
    vertexShader:`varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
      }`,
    fragmentShader:`
      ${field}
      varying vec3 ray;
      void main(){
        vec3 dir=normalize(ray);
        float s=max(0.,dot(dir,sunDir()));
        vec3 c=mix(vec3(.24,.38,.385),vec3(.51,.83,1.3),smoothstep(.04,.67,dir.y));
        c+=vec3(1.,.78,.32)*(pow(s,6.)*.74+6.*pow(s,150.));
        gl_FragColor=vec4(film(c),1.);
      }`
  }));
  sky.frustumCulled=false;sky.renderOrder=3;scene.add(sky);
}

// Capture the real grove once from the middle of the pool. The water
// samples this cubemap with parallax correction, even when looking down.
export function pool(scene,renderer,{uniforms,plots,ground}){
  const target=new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const probe=new T.CubeCamera(.08,62,target);
  probe.position.set(.5,.24,-.8);
  const previous=scene.onBeforeRender;
  scene.onBeforeRender=(r,s,eye)=>plots.update(eye);
  probe.update(renderer,scene);
  scene.onBeforeRender=previous;
  const wake=new T.Vector3(0,0,-10);
  // Match the floor's 25 cm grid so shallow water fades into wet soil.
  const surface=new T.PlaneGeometry(12,14,48,56).rotateX(-Math.PI/2);
  const pos=surface.attributes.position,bed=[];
  for(let i=0;i<pos.count;i++)bed.push(ground(pos.getX(i),pos.getZ(i)-1));
  surface.setAttribute('bed',new T.Float32BufferAttribute(bed,1));
  const water=new T.Mesh(surface,new T.ShaderMaterial({
    uniforms:{...uniforms,reflection:{value:target.texture},wake:{value:wake}},
    transparent:true,depthWrite:false,
    vertexShader:`varying vec3 p;
      attribute float bed;
      varying float depth;
      void main(){
        depth=-bed;
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      ${field}
      ${rain}
      varying vec3 p;
      varying float depth;
      uniform samplerCube reflection;
      uniform vec3 wake;
      vec2 ring(vec2 pos,float t){
        float r=length(pos);
        float wave=sin(119.*r-t*72.)*exp(-abs(r-t*.62)*20.)*max(0.,1.-t);
        return wave*pos/max(r,.01);
      }
      void main(){
        vec2 q=p.xz;
        vec2 w=q+.083*sin(q.yx*6.7+clock*.84)+.06*cos(q*3.2-clock);
        vec2 waves=.016*sin(w*18.+w.yx*12.+clock*2.)+.008*cos(w*47.-w.yx*29.-clock*2.4);
        vec2 cell=q*.86;
        float seed=seedAt(floor(cell));
        float age=dropAge(seed);
        waves+=.084*ring(fract(cell)-impact(seed),age);
        waves+=.12*ring(.67*(q-wake.xy),clock-wake.z);
        vec3 n=normalize(vec3(waves.x,1.,waves.y));
        vec3 eye=normalize(cameraPosition-p),d=reflect(-eye,n);
        vec3 offset=p-vec3(.5,.24,-.8);
        float b=dot(offset,d);
        vec3 ref=offset+d*(sqrt(b*b+64.-dot(offset,offset))-b);
        vec3 col=textureCube(reflection,ref,.42).rgb;
        float fresnel=pow(1.-clamp(dot(n,eye),0.,1.),3.);
        float lit=lightAt(p,breeze(p));
        vec3 c=mix(vec3(.045,.24,.216)+vec3(.06,.14,.09)*lit,col,labWater*(.56+.42*fresnel));
        c+=vec3(1.,.86,.48)*pow(max(0.,dot(d,sunDir())),350.)*lit;
        float rim=1.-smoothstep(.004,.028,abs(depth+.24*waves.x));
        c+=vec3(.53,.66,.51)*rim*(.15+.48*lit);
        gl_FragColor=vec4(c,.19+.44*smoothstep(.0,.24,depth)+.36*fresnel);
      }`
  }));
  water.position.z=-1;scene.add(water);
  const positions=[];
  for(let x=-6;x<=6;x++)for(let z=-7;z<=5;z++)positions.push(x,0,z);
  const drops=new T.BufferGeometry();
  drops.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const shower=new T.Points(drops,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      ${field}
      ${rain}
      varying float alpha;
      void main(){
        float seed=seedAt(position.xz);
        float age=dropAge(seed)-2.125;
        vec2 q=(position.xz+impact(seed))/.86;
        vec3 p=vec3(q.x,4.9*(1.-age*age),q.y);
        alpha=smoothstep(0.,.24,age)*(.25+.59*lightAt(p,breeze(p)));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=clamp(39./max(.1,gl_Position.w),4.,16.);
      }`,
    fragmentShader:`
      varying float alpha;
      void main(){
        float r=length((gl_PointCoord-.5)*vec2(6.,1.));
        gl_FragColor=vec4(.94,1.,.91,alpha*(1.-smoothstep(.07,.49,r)));
      }`
  }));
  shower.renderOrder=1;
  scene.add(shower);
  return wake;
}

export function motes(scene,uniforms){
  const g=new T.BufferGeometry(),v=[];
  for(let i=0;i<690;i++)v.push(Math.random()*22-11,.55+Math.random()*6,Math.random()*22-11);
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));
  const points=new T.Points(g,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      ${field}
      varying float glow;
      void main(){
        vec3 p=position;
        p.xz+=22.*floor((cameraPosition.xz-p.xz)/22.+.5);
        float a=clock*.55+p.x*3.;
        p+=vec3(.29*sin(a),.17*cos(a*1.32),.24*cos(a));
        glow=(.063+.66*lightAt(p,breeze(p)))*smoothstep(.5,2.,distance(p,cameraPosition));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=clamp(12./gl_Position.w,1.2,6.);
      }`,
    fragmentShader:`
      varying float glow;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(1.,.88,.51,glow*(1.-smoothstep(.05,.5,r)));
      }`
  }));
  points.frustumCulled=false;scene.add(points);
}

// Scatter light only up to the first opaque surface. Both the depth and
// the scattering buffer use standard WebGL2 formats on mobile.
export function rendererPass(renderer,camera,scene,uniforms,mobile,targets=[]){
  const world=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),samples:mobile?0:4});
  const air=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  targets.push(world,air);
  const pixel=new T.Vector2();
  const screen=new T.Camera(),plane=new T.PlaneGeometry(2,2);
  function pass(code){
    const mesh=new T.Mesh(plane,new T.ShaderMaterial({
      uniforms:{...uniforms,frame:{value:world.texture},depth:{value:world.depthTexture},
        mist:{value:air.texture},pixel:{value:pixel},eye:{value:camera.matrixWorld},
        inv:{value:camera.projectionMatrixInverse}},
      depthTest:false,depthWrite:false,
      vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`
        varying vec2 st;
        uniform sampler2D depth,frame,mist;
        uniform mat4 eye,inv;
        uniform vec2 pixel;
        ${field}
        ${code}`
    }));
    mesh.frustumCulled=false;
    return target=>{renderer.setRenderTarget(target);renderer.render(mesh,screen);};
  }
  const count=mobile?12:24;
  const scatter=pass(`
    void main(){
      vec4 v=inv*vec4(st*2.-1.,texture2D(depth,st).r*2.-1.,1.);
      vec3 dir=mat3(eye)*normalize(v.xyz);
      float d=min(30.,length(v.xyz/v.w));
      float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      vec3 stepRay=dir*d/${count}.;
      vec3 p=eye[3].xyz+stepRay*jitter;
      float phase=pow(max(dot(dir,sunDir()),0.),5.);
      float light=0.;
      vec2 drift=.001*sin(clock*1.7+vec2(0.,1.));
      for(int i=0;i<${count};i++){
        float roof=texture2D(sunMap,(p.xz-p.y*slope)/span+.5+drift).r*26.-1.;
        light+=smoothstep(-.27,.24,p.y-roof)*(1.-smoothstep(7.,14.,p.y));
        p+=stepRay;
      }
      float bright=smoothstep(.66,.98,texture2D(frame,st).g);
      gl_FragColor=vec4(light*(d/${count}.)*(.003+.037*phase),bright,d/30.,1.);
    }`);
  const finish=pass(`
    void main(){
      vec3 c=texture2D(frame,st).rgb;
      // Slight edge filtering for thin foliage on the single-sample path.
      ${mobile?`
        vec2 d=.57/vec2(textureSize(frame,0));
        vec3 a0=texture2D(frame,st+d).rgb;
        vec3 a1=texture2D(frame,st-d).rgb;
        vec3 a2=texture2D(frame,st+vec2(d.x,-d.y)).rgb;
        vec3 a3=texture2D(frame,st+vec2(-d.x,d.y)).rgb;
        vec3 avg=(a0+a1+a2+a3)*.25;
        c=mix(c,avg,.53*smoothstep(.06,.25,abs(c.g-avg.g)));
      `:''}
      vec2 mistLight=vec2(0.);
      for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
        mistLight+=texture2D(mist,st+vec2(float(x),float(y))*pixel).rg;
      }
      vec2 a=mistLight/9.;
      c+=vec3(1.,.827,.49)*(labMode==0.?a.x*labShafts+.085*a.y*labBloom:0.)*(1.-.81*c);
      vec2 lens=st-.5;
      if(labMode==0.)c*=labExposure*(1.045-.44*dot(lens,lens));
      gl_FragColor=vec4(c,1.);
    }`);
  return (w,h)=>{
    if(w!==world.width||h!==world.height){
      world.setSize(w,h);
      const scale=mobile?3:2;
      air.setSize(Math.ceil(w/scale),Math.ceil(h/scale));
      pixel.set(1/air.width,1/air.height);
    }
    renderer.info.reset();
    renderer.setRenderTarget(world);renderer.render(scene,camera);
    scatter(air);finish(null);
  };
}
