import {canopyWind,shadowHeight} from './light.js';
import * as T from 'three';

// Trace scattered sunlight up to the first surface on each view ray. This
// pass runs at half dimensions and reads the offline forest shadow field.
export function sunlight(renderer,camera,forest) {
  const gl=renderer.getContext();
  if(!renderer.capabilities.isWebGL2||!gl.getExtension('EXT_color_buffer_float'))
    return scene=>renderer.render(scene,camera);

  const modes=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES);
  const color={type:T.HalfFloatType,depthBuffer:false};
  const world=new T.WebGLRenderTarget(1,1,{...color,depthBuffer:true,
    depthTexture:new T.DepthTexture(1,1),samples:modes.includes(4)?4:0});
  const air=new T.WebGLRenderTarget(1,1,color);
  const bright=new T.WebGLRenderTarget(1,1,color);
  const blur=new T.WebGLRenderTarget(1,1,color);
  const size=new T.Vector2(),pixel=new T.Vector2();
  const uniform=value=>({value});
  const shared={...forest.uniforms,depth:uniform(world.depthTexture),
    frame:uniform(world.texture),pixel:uniform(pixel),
    inverseProjection:uniform(camera.projectionMatrixInverse),eye:uniform(camera.matrixWorld)};
  const geometry=new T.PlaneGeometry(2,2);
  const quadCamera=new T.Camera();
  function pass(uniforms,code){
    const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
      uniforms:{...shared,...uniforms},depthTest:false,depthWrite:false,
      vertexShader:`
        varying vec2 st;
        void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`
        varying vec2 st;
        uniform vec2 pixel;
        uniform sampler2D frame,depth;
        uniform mat4 inverseProjection,eye;
        vec3 viewPos(vec2 p){
          float z=texture2D(depth,p).r;
          vec4 ray=inverseProjection*vec4(p*2.-1.,z*2.-1.,1.);
          return ray.xyz/ray.w;
        }
        ${code}`
    }));
    mesh.frustumCulled=false;
    return target=>{renderer.setRenderTarget(target);renderer.render(mesh,quadCamera);};
  }
  // Estimate how much of the sky is occluded in a neighbourhood of each
  // sun ray. Give narrow holes stronger contrast than wide open clearings.
  const n=forest.uniforms.span.value*2;
  const shelter=new T.WebGLRenderTarget(n,n,{format:T.RedFormat,depthBuffer:false});
  const coverage=pass({},`
    uniform sampler2D shade;
    uniform float span;
    void main(){
      float sum=0.;
      for(int i=-4;i<=4;i++)for(int j=-4;j<=4;j++){
        vec2 uv=st+vec2(float(i),float(j))*.5/span;
        sum+=smoothstep(2.,8.,texture2D(shade,uv).r*26.-1.);
      }
      gl_FragColor=vec4(sum/81.,0.,0.,1.);
    }`);
  let dirty=true;
  renderer.domElement.addEventListener('webglcontextrestored',()=>{dirty=true;});
  const scatter=pass({shelter:uniform(shelter.texture)},`
    uniform sampler2D shelter;
    ${canopyWind}
    ${shadowHeight}
    void main(){
      vec3 view=viewPos(st);
      vec3 dir=mat3(eye)*normalize(view);
      vec3 sun=normalize(vec3(slope.x,1.,slope.y));
      float cosine=max(0.,dot(dir,sun));
      float phase=cosine*cosine;
      float d=min(length(view),32.);
      float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      // Spend the old 24 shadow reads on 12 pairs of trunk and leaf
      // heights. The latter follow the same gusts as the sunlit ground.
      const int steps=12;
      float stride=min(d,28.)/float(steps);
      vec3 stepRay=dir*stride;
      vec3 p=eye[3].xyz+stepRay*jitter;
      float sum=0.;
      for(int i=0;i<steps;i++){
        vec2 uv=(p.xz-p.y*slope)/span+.5;
        float lit=smoothstep(-.24,.09,p.y-roof(uv,drift(p)));
        float density=smoothstep(.15,.75,texture2D(shelter,uv).r);
        float f=(float(i)+jitter)*stride;
        float mist=smoothstep(.9,3.8,f)*(1.-smoothstep(11.,28.,f));
        sum+=lit*mist*(.085+.915*density)*(1.-smoothstep(7.,13.,p.y));
        p+=stepRay;
      }
      // Preserve the silhouette of a target at eye level and emphasize
      // shafts overhead, where we look up toward the sun.
      float forward=.010+.033*phase+.15*phase*phase;
      float intensity=sum*stride*forward;
      gl_FragColor=vec4(intensity,d,0.,1.);
    }`);
  const extract=pass({},`
    void main(){
      vec3 c=vec3(0.);
      for(int i=-1;i<=1;i+=2)for(int j=-1;j<=1;j+=2){
        vec3 t=texture2D(frame,st+pixel*vec2(float(i),float(j))).rgb;
        c+=min(vec3(3.),max(vec3(0.),t-.59));
      }
      gl_FragColor=vec4(c*.25,1.);
    }`);
  const spread=pass({bright:uniform(bright.texture)},`
    uniform sampler2D bright;
    void main(){
      vec3 sum=vec3(0.);
      for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
        vec2 p=vec2(float(i),float(j));
        sum+=texture2D(bright,st+p*pixel*7.).rgb*float((3-abs(i))*(3-abs(j)));
      }
      gl_FragColor=vec4(sum/81.,1.);
    }`);
  const finish=pass({air:uniform(air.texture),bloom:uniform(blur.texture)},`
    uniform sampler2D air,bloom;
    uniform float clock;
    vec3 poolColor(vec3 p,vec3 earth){
      vec3 world=(eye*vec4(p,1.)).xyz;
      vec2 pos=world.xz*1.8;
      // Rings widen and fade away from scattered impact sites.
      float seed=fract(sin(dot(floor(pos),vec2(61.3,14.7)))*1623.123);
      float age=fract(clock*.63+seed*7.);
      vec2 offset=fract(pos)-.5+(seed-.5)*.28;
      float r=length(offset);
      float wave=cos(137.*r-age*62.)*exp(-abs(r-.41*age)*26.)*(1.-age);
      vec2 tilt=.024*sin(pos*45.+pos.yx*17.)+.024*wave*offset/max(r,.01);
      vec3 n=normalize(vec3(tilt.x,1.,tilt.y));
      vec3 incident=normalize(world-eye[3].xyz);
      vec3 ray=reflect(incident,n)*mat3(eye);
      vec3 reflected=vec3(.34,.43,.48);
      for(int j=1;j<=13;j++){
        float travel=.32*float(j*j);
        vec3 point=p+ray*travel;
        if(point.z>-.01)break;
        vec2 uv=.5-.5*point.xy/(point.z*vec2(inverseProjection[0].x,inverseProjection[1].y));
        if(any(greaterThan(abs(uv-.5),vec2(.49))))break;
        if(viewPos(uv).z>point.z){
          reflected=texture2D(frame,uv).rgb;
          break;
        }
      }
      float fresnel=pow(clamp(1.+incident.y,0.,1.),3.);
      vec3 reflectedDir=reflect(incident,n);
      float streak=pow(max(0.,dot(reflectedDir,normalize(vec3(.11,.36,-1.)))),28.);
      vec3 glint=vec3(1.13,.74,.41)*streak*(.097+1.39*reflected.r+.33*wave);
      return mix(earth*vec3(.74,.64,.5),reflected,.15+.44*fresnel)+glint+.073*max(wave,0.);
    }

    void main(){
      vec3 p=viewPos(st);
      float d=min(32.,length(p));
      vec2 haze=vec2(0.);
      for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
        vec2 offset=vec2(float(i),float(j));
        vec2 tap=texture2D(air,st+offset*pixel*2.1).rg;
        float w=1./(1.+abs(tap.g-d)*1.8+dot(offset,offset)*.33);
        haze+=vec2(tap.r,1.)*w;
      }
      vec4 surface=texture2D(frame,st);
      vec3 c=surface.rgb;
      vec3 neighbors=texture2D(frame,st+vec2(pixel.x,0.)).rgb+texture2D(frame,st-vec2(pixel.x,0.)).rgb+
        texture2D(frame,st+vec2(0.,pixel.y)).rgb+texture2D(frame,st-vec2(0.,pixel.y)).rgb;
      c+=clamp(c-.25*neighbors,-c*.34,c*.4)*.48;
      if(surface.a<.985&&d<17.)c=mix(c,poolColor(p,c),(1.-surface.a)*(1.-smoothstep(12.,17.,d)));
      c+=vec3(1.,.62,.26)*haze.x/haze.y;
      c+=texture2D(bloom,st).rgb*.22;
      // Warm highlights and cool forest shade. Roll off bright slivers
      // of sky while preserving the wet glints on dark leaves.
      float y=dot(c,vec3(.25,.65,.10));
      c=mix(vec3(y),c,1.09);
      c*=mix(vec3(.96,1.02,1.09),vec3(1.17,1.025,.93),smoothstep(.025,.43,y));
      c=max(vec3(0.),c-.0045);
      c*=mix(.85,1.1,smoothstep(.06,.37,y));
      c=c*(1.08+1.48*c)/(1.+c*(1.18+1.19*c));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`);
  return scene=>{
    renderer.getDrawingBufferSize(size);
    if(size.x!==world.width||size.y!==world.height){
      world.setSize(size.x,size.y);
      air.setSize(Math.ceil(size.x/2),Math.ceil(size.y/2));
      for(const target of [bright,blur])target.setSize(Math.ceil(size.x/4),Math.ceil(size.y/4));
      pixel.set(1/size.x,1/size.y);
    }
    if(dirty){coverage(shelter);dirty=false;}
    renderer.setRenderTarget(world);
    renderer.render(scene,camera);
    scatter(air);extract(bright);spread(blur);finish(null);
  };
}
