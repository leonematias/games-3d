import * as T from 'three';

// Keep linear light until the final pass, so bright windows and practical
// lights can bloom without washing out dark panels and the star field.
export function photography(renderer, {filmEvents=true}={}) {
  const hdr = renderer.extensions.has('EXT_color_buffer_float');
  const type = hdr ? T.HalfFloatType : T.UnsignedByteType;
  const frame = new T.WebGLRenderTarget(1,1,{type,samples:renderer.capabilities.isWebGL2 ? 2 : 0});
  frame.depthTexture = new T.DepthTexture(1,1);
  const lights = new T.WebGLRenderTarget(1,1,{type,depthBuffer:false});
  const spread = lights.clone();
  const size = new T.Vector2();
  const screen = new T.OrthographicCamera(-1,1,1,-1,0,1);
  const plane = new T.PlaneGeometry(2,2);
  const uniforms = {
    filmEvents:{value:filmEvents},
    grade:{value:new T.Vector4()}, aperture:{value:1},
    depthMap:{value:frame.depthTexture}, focus:{value:0},
    imageMap:{value:frame.texture}, bloomMap:{value:lights.texture},
    direction:{value:new T.Vector2()}, pixel:{value:new T.Vector2()}, clock:{value:0}, tint:{value:new T.Vector3()},
  };
  function pass(fragmentShader) {
    return new T.Mesh(plane,new T.ShaderMaterial({
      depthTest:false, depthWrite:false, uniforms,
      vertexShader:`
        varying vec2 st;
        void main() {
          st = uv;
          gl_Position = vec4(position.xy,0.,1.);
        }`,
      fragmentShader:`
        varying vec2 st;
        uniform sampler2D imageMap, bloomMap;
        uniform vec2 pixel, direction;
        uniform float clock;
        uniform vec3 tint;
        ${fragmentShader}`,
    }));
  }
  const threshold = pass(`
    void main() {
      vec3 glow = vec3(0.);
      for (int i=0; i<4; ++i) {
        vec2 offset = vec2(float(i%2),float(i/2))*2.-1.;
        vec3 c = texture2D(imageMap,st+offset*pixel).rgb;
        glow += min(c,vec3(3.)) * smoothstep(.46,1.12,max(c.r,max(c.g,c.b)));
      }
      gl_FragColor = vec4(glow*.25,1.);
    }`);
  const soften = pass(`
    void main() {
      vec3 glow = texture2D(bloomMap,st).rgb*.227027;
      for (int i=-1; i<=1; i+=2) {
        vec2 axis = float(i)*pixel*direction;
        glow += texture2D(bloomMap,st+axis*1.384615).rgb*.316216;
        glow += texture2D(bloomMap,st+axis*3.230769).rgb*.070270;
      }
      gl_FragColor = vec4(glow,1.);
    }`);
  const finish = pass(`
    uniform sampler2D depthMap;
    uniform float focus, aperture;
    uniform vec4 grade;
    uniform bool filmEvents;
    // Focus distances use the stage camera near and far planes. Keep the
    // foreground sharp on the soft side of an edge (e.g. a face against stars).
    float distanceAt(vec2 uv) {
      return (.045*380.)/(380.-texture2D(depthMap,uv).x*(380.-.045));
    }
    vec3 lens() {
      vec3 c = texture2D(imageMap,st).rgb;
      if (focus <= 0. || aperture <= 0.) return c;
      float z = distanceAt(st);
      float blur = smoothstep(.19,.84,abs(1.-focus/z));
      if (blur < .02) return c;
      vec2 scale = vec2(pixel.x/pixel.y,1.)*.012*blur*aperture;
      float weight = 1.;
      vec2 ray = vec2(.94,.342);
      for (int i=0;i<12;i++) {
        ray = mat2(-.73737,.67549,-.67549,-.73737)*ray;
        vec2 uv = st + scale*ray*sqrt((float(i)+.5)/12.);
        float w = smoothstep(.66,.95,distanceAt(uv)/min(z,focus));
        c += texture2D(imageMap,uv).rgb*w;
        weight += w;
      }
      return c/weight;
    }
    void main() {
      vec3 c = lens();
      vec3 bloom = texture2D(bloomMap,st).rgb;
      for (int i=-3; i<=3; ++i) {
        bloom += texture2D(bloomMap,st+vec2(float(i)*9.*pixel.x,0.)).rgb*.057;
      }
      c += bloom*grade.z;
      c *= tint*exp2(grade.x);
      if (filmEvents && clock > 243. && clock < 266.) {
        float blackout = smoothstep(243.,243.26,clock)*(1.-smoothstep(263.,266.,clock));
        c *= mix(vec3(1.),vec3(.28,.38,.56),blackout);
      }
      if (filmEvents && clock > 719. && clock < 721.) {
        c *= 1.-.84*smoothstep(719.,719.31,clock)*(1.-smoothstep(720.4,721.,clock));
      }
      float lum = dot(c,vec3(.2126,.7152,.0722));
      c = mix(vec3(lum),c,1.105);
      c = max(c,vec3(0.));
      // Soft shoulder on sunlit metal, deeper cyan in the shadows.
      c = c*(1.33+c*.095)/(1.+c*.94);
      c = pow(c,vec3(1.11,1.065,1.045));
      c *= pow(max(vec3(.035),c)/.24,vec3(grade.y-1.));
      vec2 edge = (st-.5)*2.;
      c *= 1.-grade.w*smoothstep(.25,1.85,dot(edge,edge));
      float grain = fract(52.982*fract(dot(gl_FragCoord.xy+floor(clock*24.),vec2(.06711,.00584))));
      c += vec3(.001,.0025,.004) + (grain-.5)*.009*sqrt(c);
      gl_FragColor = vec4(c,1.);
      #include <colorspace_fragment>
    }`);
  function begin() {
    renderer.getDrawingBufferSize(size);
    frame.setSize(size.x,size.y);
    lights.setSize(Math.ceil(size.x/4),Math.ceil(size.y/4));
    spread.setSize(lights.width,lights.height);
    uniforms.pixel.value.set(1/size.x,1/size.y);
    renderer.setRenderTarget(frame);
    renderer.clear();
  }
  function expose(time, warmth=0, focus=0,
      {ev=0,contrast=1,bloom=.18,vignette=.42,aperture=1}={}) {
    uniforms.grade.value.set(ev,contrast,bloom,vignette);
    uniforms.aperture.value=aperture;
    uniforms.focus.value = focus;
    uniforms.clock.value = time;
    uniforms.tint.value.set(.96+warmth*.17,1,.99-warmth*.14);
    renderer.setRenderTarget(lights);
    renderer.render(threshold,screen);
    uniforms.direction.value.set(6,0);
    renderer.setRenderTarget(spread);
    renderer.render(soften,screen);
    uniforms.bloomMap.value = spread.texture;
    uniforms.direction.value.set(0,4);
    renderer.setRenderTarget(lights);
    renderer.render(soften,screen);
    uniforms.bloomMap.value = lights.texture;
    renderer.setRenderTarget(null);
    renderer.render(finish,screen);
  }
  return {begin,expose};
}
