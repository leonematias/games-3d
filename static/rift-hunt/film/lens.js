import * as T from 'three';
import {V,plane} from './craft.js';

// The deck reflects the same set, including moving actors, from a mirrored lens.
export function lens(renderer,scene,camera){
  const mirror=new T.PerspectiveCamera();
  const reflection=new T.WebGLRenderTarget(512,288);
  const floor=plane(scene,new T.ShaderMaterial({
    uniforms:{reflection:{value:reflection.texture},light:{value:0}},
    vertexShader:`varying vec4 screen;varying vec2 tile;
    void main(){
      vec4 world=modelMatrix*vec4(position,1.);
      tile=world.xz;
      screen=projectionMatrix*viewMatrix*world;
      gl_Position=screen;
    }`,
    fragmentShader:`varying vec4 screen;varying vec2 tile;
      uniform sampler2D reflection;uniform float light;
      float rand(vec2 p){return fract(sin(dot(p,vec2(41.13,17.7)))*16523.7);}
      void main(){
        vec2 uv=screen.xy/screen.w*.5+.5;
        uv.y=1.-uv.y;
        float grit=rand(floor(tile*vec2(95.,237.)))-.5;
        vec2 seam=abs(fract(tile*.71)-.5);
        float crack=1.-.43*(1.-smoothstep(.001,.005,min(seam.x,seam.y)));
        float ripple=.002+light*.004;
        vec3 c=vec3(0.);
        for(int i=0;i<8;i++){
          float a=float(i)*2.4;
          c+=texture2D(reflection,uv+ripple*vec2(cos(a),sin(a)*2.+grit*4.)).rgb;
        }
        gl_FragColor=vec4((vec3(.067,.066,.064)+.046*c+grit*.037)*crack,1.);
      }`
  }),0,0,0,45,40);
  floor.rotation.x=-Math.PI/2;
  const target=new T.WebGLRenderTarget(1,1,{
    type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
    depthTexture:new T.DepthTexture(1,1)
  });
  const size=new T.Vector2();
  const uniforms={frame:{value:target.texture},depth:{value:target.depthTexture},focus:{value:3},
    aspect:{value:1},clock:{value:0},blur:{value:1}};
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 v;
    uniform sampler2D frame,depth;
    uniform float focus,aspect,clock,blur;
    void main(){
      vec2 p=v-.5;
      float jump=smoothstep(102.,103.3,clock)*(1.-smoothstep(109.,110.5,clock));
      vec2 axis=p*vec2(aspect,1.);
      float radius=length(axis);
      float wave=sin(52.*radius-clock*11.)*.5+.5;
      vec2 uv=v+jump*p*(.027*wave-.016)*radius;
      float z=texture2D(depth,uv).x;
      float d=.026*160./(160.-z*(160.-.026));
      float coc=min(.011,abs(1.-focus/d)*blur*.009);
      vec3 col=texture2D(frame,uv).rgb;
      vec3 flare=vec3(0.);
      vec2 dir=vec2(.86/aspect,.5);
      for(int i=0;i<12;i++){
        float r=sqrt((float(i)+.5)/12.);
        col+=texture2D(frame,uv+dir*r*coc).rgb;
        flare+=max(texture2D(frame,uv+dir*r*.026).rgb-1.,vec3(0.));
        dir=mat2(-.737,.676*aspect,-.676/aspect,-.737)*dir;
      }
      col=col/13.+flare*.024;
      col+=vec3(1.,.55,.17)*jump*(pow(wave,22.)*.09+flare*.004);
      float edge=jump*radius*.024;
      col.rb=mix(col.rb,vec2(texture2D(frame,uv+p*edge).r,texture2D(frame,uv-p*edge).b),jump*.48);
      col=mix(vec3(dot(col,vec3(.26,.63,.11))),col,1.11);
      col*=mix(vec3(.9,1.,1.05),vec3(1.09,1.,.92),smoothstep(.08,.74,col.g));
      col=max(vec3(0.),col-.012);
      col=col*(1.2+1.8*col)/(1.+col*(1.34+1.65*col));
      col*=1.-.83*dot(p,p);
      col+=(fract(sin(dot(v+fract(clock),vec2(61.24,71.96)))*4782.)-.5)*.009;
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
  }));
  const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
  return {draw(t,focus,blur){
    renderer.getDrawingBufferSize(size);
    if(target.width!==size.x||target.height!==size.y)target.setSize(size.x,size.y);
    const aim=camera.getWorldDirection(V());
    mirror.copy(camera);
    mirror.position.y*=-1;
    aim.y*=-1;
    mirror.lookAt(aim.add(mirror.position));
    renderer.autoClear=true;
    floor.visible=false;
    renderer.setRenderTarget(reflection);
    renderer.render(scene,mirror);
    floor.visible=true;
    floor.material.uniforms.light.value=t<13.8?1:0;
    renderer.setRenderTarget(target);
    renderer.render(scene,camera);
    uniforms.aspect.value=camera.aspect;uniforms.clock.value=t;
    uniforms.focus.value=focus;uniforms.blur.value=blur;
    renderer.setRenderTarget(null);
    renderer.render(quad,ortho);
  },dispose(){target.dispose();reflection.dispose();quad.geometry.dispose();quad.material.dispose();}};
}
