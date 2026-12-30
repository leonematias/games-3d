import * as T from 'three';
export const uniform=value=>({value});
export async function fields(name,{inputs,g,signature}){
  const result=await fetch('/games-3d/static/'+name+'/fields.bin');
  if(!result.ok)throw Error('Missing '+name+' lighting');
  const bytes=await result.arrayBuffer(),n=inputs[0].length/3;
  const street=name==='midnight-rain',probes=41*6*137;
  if(bytes.byteLength!==4+8*n+(street?8*probes+6*96*96*4:0)||new DataView(bytes).getUint32(0,true)!==signature)
    throw Error('Stale lighting. Run node backend/rendering_techniques/bake.mjs '+name);
  const values=new T.InterleavedBuffer(new Uint8Array(bytes,4,n*8),8);
  g.setAttribute('flux',new T.InterleavedBufferAttribute(values,4,0,true));
  g.setAttribute('access',new T.InterleavedBufferAttribute(values,4,4,true));
  if(!street)return {};
  const volume=new Uint8Array(probes*4),start=4+8*n;
  const data=new Uint8Array(bytes,start,8*probes);
  for(let i=0;i<probes;i++)volume.set(data.subarray(i*8,i*8+4),i*4);
  const grid=new T.Data3DTexture(volume,41,6,137);
  grid.format=T.RGBAFormat;grid.minFilter=grid.magFilter=T.LinearFilter;grid.needsUpdate=true;
  const size=96*96*4;
  const faces=Array.from({length:6},(_,i)=>new T.DataTexture(new Uint8Array(bytes,start+8*probes+i*size,size),96,96));
  const cube=new T.CubeTexture(faces);
  cube.needsUpdate=true;
  return {grid:uniform(grid),env:uniform(cube)};
}
export async function maps(files){
  const loader=new T.TextureLoader(),out={};
  await Promise.all(Object.entries(files).map(async ([id,path])=>{
    const t=await loader.loadAsync('/games-3d/static/'+path);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
    out[id]=uniform(t);
  }));
  return out;
}
export const vertex=`
  attribute vec4 pigment,flux,access;
  varying vec3 p,n;
  varying vec4 colorTag,energy,opening;
  varying vec2 st;
  void main(){
    p=position;n=normal;st=uv;colorTag=pigment;
    energy=8.*flux*flux;opening=access*access;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`;
export const common=`
  uniform float clock,detail,debugView,aoWeight,skyWeight,shadowWeight;
  varying vec3 p,n;
  varying vec4 colorTag,energy,opening;
  varying vec2 st;
  float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))));}
  float noise(vec2 p){
    vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
  }
  vec3 bump(vec3 N,float h){
    vec3 a=dFdx(p),b=dFdy(p),u=cross(b,N),v=cross(N,a);
    float det=dot(a,u);
    return normalize(N*max(1e-10,abs(det))-sign(det)*detail*(dFdx(h)*u+dFdy(h)*v));
  }`;

// Both experiments resolve into linear colour. A separate low-resolution pass
// keeps the halo wide and allows the street to integrate light in the rain.
export function pipeline({renderer,camera,scene,u,mobile,targets},air='',resolve=''){
  const hdr=renderer.extensions.has('EXT_color_buffer_float');
  const type=hdr?T.HalfFloatType:T.UnsignedByteType;
  const gl=renderer.getContext();
  const msaa=gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.RGBA8,gl.SAMPLES);
  const world=new T.WebGLRenderTarget(1,1,{type,depthTexture:new T.DepthTexture(1,1),samples:!mobile&&msaa.includes(4)?4:0});
  const haze=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false});
  targets.push(world,haze);
  const screen=new T.Camera(),plane=new T.PlaneGeometry(2,2);
  function pass(code){
    const mesh=new T.Mesh(plane,new T.ShaderMaterial({
      uniforms:{...u,frame:uniform(world.texture),depth:uniform(world.depthTexture),mist:uniform(haze.texture),
        eye:uniform(camera.matrixWorld),inv:uniform(camera.projectionMatrixInverse),
        project:uniform(camera.projectionMatrix),worldView:uniform(camera.matrixWorldInverse)},
      depthWrite:false,depthTest:false,
      vertexShader:'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`
        uniform sampler2D frame,depth,mist;
        uniform mat4 eye,inv,project,worldView;
        varying vec2 uv0;
        uniform float exposure,bloom,debugView,detail,clock;
        vec3 at(vec2 uv){
          vec4 q=inv*vec4(uv*2.-1.,texture2D(depth,uv).r*2.-1.,1.);
          return (eye*vec4(q.xyz/q.w,1.)).xyz;
        }
        ${code}`
    }));
    mesh.frustumCulled=false;
    return target=>{renderer.setRenderTarget(target);renderer.render(mesh,screen);};
  }
  const scatter=pass(air+`
    void main(){
      vec3 brightest=vec3(0.);
      vec2 px=1./vec2(textureSize(frame,0));
      for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)
        brightest+=max(texture2D(frame,uv0+px*vec2(float(x),float(y))*2.).rgb-.69,vec3(0.));
      vec3 fog=${air?'volume(at(uv0))':'vec3(0.)'};
      gl_FragColor=vec4(brightest/9.,clamp(fog.r,0.,1.));
    }`);
  const finish=pass(resolve+`
    void main(){
      vec4 base=texture2D(frame,uv0);
      if(debugView>.5){gl_FragColor=vec4(base.rgb,1.);return;}
      vec3 c=base.rgb;
      ${resolve?'if(base.a<.95)c=reflectRoad(c,base.a);':''}
      vec2 px=1./vec2(textureSize(mist,0));
      vec3 halo=vec3(0.);
      for(int i=0;i<20;i++){
        float a=float(i)*2.39996;
        halo+=texture2D(mist,uv0+px*vec2(cos(a),sin(a))*(.41+float(i)*.61)).rgb;
      }
      c+=halo*.021*bloom+vec3(.91,.94,1.)*texture2D(mist,uv0).a;
      c*=exposure*(1.04-.63*dot(uv0-.5,uv0-.5));
      c=max(c,vec3(0.));
      c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(.45455))+.012*(grain-.5),1.);
    }`);
  return (w,h)=>{
    const scale=mobile||!u.detail.value?4:2;
    if(world.width!==w||world.height!==h)world.setSize(w,h);
    haze.setSize(Math.ceil(w/scale),Math.ceil(h/scale));
    renderer.setRenderTarget(world);renderer.render(scene,camera);
    scatter(haze);finish(null);
  };
}
