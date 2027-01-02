import * as T from 'three';

// Read the resolved, antialiased colour once. Three's forward materials and
// the coloured lane overlays already write display values. Approximate their
// linear energy before filtering, and leave DOM text outside the lens pass.
export function optics(renderer){
  const origin=new T.Vector2(),size=new T.Vector2();
  const quad=new T.PlaneGeometry(2,2),camera=new T.Camera();
  const step={value:new T.Vector2()},source={value:null};
  const buffer=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const bright=buffer(),soft=buffer();
  function pass(uniforms,fragmentShader){
    const mat=new T.ShaderMaterial({
      uniforms,depthTest:false,depthWrite:false,
      vertexShader:`varying vec2 st;
        void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:'varying vec2 st;\n'+fragmentShader
    });
    const plane=new T.Mesh(quad,mat);plane.frustumCulled=false;
    return plane;
  }
  const extract=pass({source,stepUV:step},`
    uniform sampler2D source;
    uniform vec2 stepUV;
    vec3 light(vec2 uv){
      vec3 c=texture2D(source,uv).rgb;
      return c*c*smoothstep(.63,1.,max(c.r,max(c.g,c.b)));
    }
    void main(){
      vec2 p=stepUV*.25;
      vec3 c=light(st+p)+light(st-p)+light(st+vec2(p.x,-p.y))+light(st+vec2(-p.x,p.y));
      gl_FragColor=vec4(c*.25,1.);
    }`);
  const spread=pass({energy:{value:bright.texture},stepUV:step},`
    uniform sampler2D energy;
    uniform vec2 stepUV;
    void main(){
      vec3 c=texture2D(energy,st).rgb*.2;
      for(int i=0;i<8;i++){
        float angle=float(i)*.785398+.3927;
        vec2 v=vec2(cos(angle),sin(angle))*stepUV;
        c+=texture2D(energy,st+v*1.5).rgb*.067;
        c+=texture2D(energy,st+v*3.8).rgb*.033;
      }
      gl_FragColor=vec4(c,1.);
    }`);
  const finish=pass({source,halo:{value:soft.texture},stepUV:step},`
    uniform sampler2D source,halo;
    uniform vec2 stepUV;
    void main(){
      vec2 p=st-.5;
      vec3 c=texture2D(source,st).rgb;
      vec3 glow=texture2D(halo,st).rgb;
      vec2 dx=vec2(stepUV.x*3.8,0.);
      glow+=.17*(texture2D(halo,st+dx).rgb+texture2D(halo,st-dx).rgb);
      c=c*c;
      c+=glow*.46*(1.-c);
      c*=.83+.27*smoothstep(.025,.57,c);
      c*=1.-.42*dot(p,p);
      gl_FragColor=vec4(sqrt(c),1.);
    }`);
  renderer.info.autoReset=false;
  return (scene,view)=>{
    renderer.info.reset();
    renderer.render(scene,view);
    renderer.getDrawingBufferSize(size);
    const img=source.value?.image;
    if(!img||img.width!==size.x||img.height!==size.y){
      source.value?.dispose();
      const frame=source.value=new T.FramebufferTexture(size.x,size.y);
      frame.minFilter=frame.magFilter=T.LinearFilter;
      const w=Math.max(1,Math.round(size.x/4)),h=Math.max(1,Math.round(size.y/4));
      bright.setSize(w,h);soft.setSize(w,h);step.value.set(1/w,1/h);
    }
    renderer.copyFramebufferToTexture(origin,source.value);
    renderer.setRenderTarget(bright);renderer.render(extract,camera);
    renderer.setRenderTarget(soft);renderer.render(spread,camera);
    renderer.setRenderTarget(null);renderer.render(finish,camera);
  };
}
