import * as T from 'three';

// Sample the resolved, display-encoded image. Only the outer bands streak
// towards the vanishing point. The HTML instruments and central view stay sharp.
export function speedBlur(renderer){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const size=new T.Vector2(),origin=new T.Vector2(),pass=new T.Scene(),camera=new T.Camera();
  const uniforms={image:{value:null},amount:{value:0}};
  const material=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 point;
      void main(){point=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`uniform sampler2D image;
      uniform float amount;
      varying vec2 point;
      void main(){
        float edge=smoothstep(.21,.495,abs(point.x-.5));
        if(edge==0.)discard;
        vec2 ray=(point-vec2(.5,.55))*(amount*edge*.098);
        vec3 color=vec3(0.);
        for(int i=0;i<20;i++){
          float t=float(i)/19.;
          color+=texture2D(image,point-ray*t).rgb*(1.5-t);
        }
        gl_FragColor=vec4(color/20.,1.);
      }`});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);
  quad.frustumCulled=false;pass.add(quad);
  return mph=>{
    if(mph<=55||reduced.matches)return;
    uniforms.amount.value=Math.min(1,(mph-55)/120);
    renderer.getDrawingBufferSize(size);
    let tex=uniforms.image.value;
    if(!tex||tex.image.width!==size.x||tex.image.height!==size.y){
      tex?.dispose();tex=uniforms.image.value=new T.FramebufferTexture(size.x,size.y);
      tex.magFilter=tex.minFilter=T.LinearFilter;
    }
    renderer.copyFramebufferToTexture(origin,tex);
    const clear=renderer.autoClear,reset=renderer.info.autoReset;
    renderer.autoClear=renderer.info.autoReset=false;
    renderer.render(pass,camera);
    renderer.autoClear=clear;renderer.info.autoReset=reset;
  };
}
