import * as T from 'three';

// Shade the original planet and ring meshes in planet-local coordinates.
// Both eclipses use the same direction and the actual radii of the game assets.
export function sunlight(system) {
  const [globe,rings] = system.children;
  const common = `
    varying vec3 p;
    varying vec2 tex;
    uniform sampler2D bands;
    const vec3 sun = vec3(.82,.39,.42);
    float density(float radius) {
      float r = (radius-36.)/35.;
      if (r < 0. || r > 1.) return 0.;
      return texture2D(bands,vec2(r,.5)).a * (1. - .16*sin(176.*r));
    }`;
  const uniforms = {bands:{value:rings.material.map}, clouds:{value:globe.material.map}};
  function shade(mesh,fragment) {
    mesh.material = new T.ShaderMaterial({
      uniforms, vertexShader:`
        varying vec3 p;
        varying vec2 tex;
        void main() {
          p = position;
          tex = uv;
          gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:common+fragment,
    });
  }
  shade(globe,`
    uniform sampler2D clouds;
    uniform mat4 modelMatrix;
    void main() {
      vec3 n = normalize(p);
      vec3 view = normalize(cameraPosition - (modelMatrix*vec4(p,1.)).xyz);
      float edge = 1.-max(0.,dot(normalize(mat3(modelMatrix)*n),view));
      float noon = dot(n,sun);
      float d = -p.y/sun.y;
      float eclipse = d > 0. ? density(length(p+sun*d)) : 0.;
      float latitude = tex.y+.0017*sin(p.x*.85+p.z*.51)*sin(p.z*.47);
      vec3 gas = texture2D(clouds,vec2(tex.x,latitude)).rgb;
      gas = mix(gas, vec3(.14,.34,.48), smoothstep(.65,1.,abs(n.y))*.84);
      vec3 night = vec3(.005,.013,.036)+gas*.016;
      vec3 day = gas*vec3(1.74,1.55,1.48)*(.38+.85*max(noon,0.));
      vec3 c = mix(night,day,smoothstep(-.13,.25,noon)*(1.-eclipse*.89));
      c += pow(edge,3.)*mix(vec3(.036,.105,.21),vec3(1.5,.88,.39),smoothstep(-.25,.58,noon));
      gl_FragColor = vec4(c,1.);
      #include <colorspace_fragment>
    }`);
  shade(rings,`
    void main() {
      vec3 v = vec3(p.x,0.,p.y);
      float behind = max(0.,-dot(v,sun));
      float sunlight = smoothstep(28.,30.,length(v+sun*behind));
      float r = length(v);
      float a = density(r);
      vec3 ice = mix(vec3(.43,.51,.6),vec3(1.22,.9,.57),smoothstep(.22,.67,a));
      ice *= .81+.12*sin(3.6*r)+.07*sin(r*12.);
      gl_FragColor = vec4(mix(vec3(.026,.058,.097),ice,sunlight),min(1.,a*1.22));
      #include <colorspace_fragment>
    }`);
  rings.material.transparent = true;
  rings.material.side = T.DoubleSide;
  rings.material.depthWrite = false;
  rings.material.forceSinglePass = true;
}
