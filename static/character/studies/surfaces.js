import { contour } from './contour.js';
import * as T from 'three';
import { randomStream } from '../../relay/sculpt.js';

// Pack the two normal slopes, roughness and cavity into one linear mip chain.
// One repeat spans 48 mm on the face. The suit uses a separate unique bake.
export function detailMap(atlas) {
  const n = atlas ? 512 : 128;
  const height = new Float32Array(n * n),
    out = new Uint8Array(n * n * 4);
  const random = randomStream(813);
  let pixels;
  if (atlas) {
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const ctx = c.getContext('2d');
    ctx.drawImage(atlas.image, 0, 0, n, n);
    pixels = ctx.getImageData(0, 0, n, n).data;
  }
  for (let i = 0; i < n * n; i++) {
    const x = i % n,
      y = Math.floor(i / n);
    const grain = random();
    height[i] = atlas ? pixels[4 * i + 1] / 255 + 0.08 * Math.sin(x * 2 + y * 0.8) * grain : grain ** 4;
    out[4 * i + 2] = atlas ? 170 - 90 * height[i] : 174 - 60 * grain;
    out[4 * i + 3] = atlas ? 214 + 40 * height[i] : 255 - 32 * height[i];
  }
  for (let i = 0; i < n * n; i++) {
    const u = i % n,
      gain = atlas ? 105 : 24;
    const dx = height[i - u + ((u + n - 1) % n)] - height[i - u + ((u + 1) % n)];
    const dy = height[(i + n * n - n) % height.length] - height[(i + n) % height.length];
    out[4 * i] = T.MathUtils.clamp(128 + gain * dx, 1, 255);
    out[4 * i + 1] = T.MathUtils.clamp(128 - gain * dy, 1, 255);
  }
  const map = new T.DataTexture(out, n, n);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipMapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.flipY = true;
  if (!atlas) map.wrapS = map.wrapT = T.RepeatWrapping;
  map.needsUpdate = true;
  return map;
}

// Use the live lid coordinates and gaze driver from Face Studio. Refract
// the iris slightly with view angle and light the convex surface separately.
function cornea(mat) {
  const compile = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => 'field-cornea';
  mat.onBeforeCompile = (s) => {
    compile(s);
    s.vertexShader =
      'varying vec3 eyeView; varying vec3 eyeRight;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `
   #include <project_vertex>
   eyeView=-mvPosition.xyz;
   eyeRight=normalize(modelViewMatrix[0].xyz);`,
      );
    s.fragmentShader =
      'varying vec3 eyeView; varying vec3 eyeRight;\n' +
      s.fragmentShader
        .replace(
          'vec2 q=(eye-gaze-vec2(0.,.68))/6.38;',
          `
    vec3 viewDir=normalize(eyeView);
    float oblique=dot(viewDir,eyeRight);
    vec2 q=(eye-gaze-vec2(.48*oblique,.65))/6.65;`,
        )
        .replace(
          'vec3 rgb=mix(iris,white,smoothstep(.93,1.045,r))*shade;',
          `
    iris*=1.+.18*sin(a*53.+r*9.)*(1.-smoothstep(.18,.52,fwidth(a)));
    iris=mix(iris,vec3(.006,.004,.004),1.-smoothstep(.36,.48,r));
    white*=.55+.20*(1.-rim);
    vec3 rgb=mix(iris,white,smoothstep(.93,1.045,r))*shade;`,
        )
        .replace('vec2(-.29,.27)', 'vec2(-.24+.27*oblique,.29)')
        .replace(
          'gl_FragColor=vec4(rgb,1.);',
          `
    float tear=exp(-abs(lidUV.y-.075)*39.)*(1.-rim);
    vec3 sky=vec3(.29,.33,.39);
    #if NUM_DIR_LIGHTS > 0
      vec3 L=directionalLights[0].direction;
      vec2 highlight=vec2(dot(L,eyeRight),L.y)*.5;
      rgb+=directionalLights[0].color*.21*exp(-145.*dot(q-highlight,q-highlight));
      sky+=directionalLights[0].color*.12;
    #endif
    rgb+=sky*(.13*tear+.019*smoothstep(-.5,.65,q.y));
    rgb*=.91+.09*shade;
    gl_FragColor=vec4(rgb,1.);`,
        );
    // The source cornea is a minimal custom fragment, so expose only the
    // directional-light uniforms that WebGLRenderer already binds.
    s.fragmentShader =
      '#if NUM_DIR_LIGHTS > 0\nstruct DirectionalLight {vec3 direction;vec3 color;};uniform DirectionalLight directionalLights[NUM_DIR_LIGHTS];\n#endif\n' +
      s.fragmentShader;
  };
}

export function skinFinish(actor, owned) {
  contour(actor);
  const skin = actor.head.getObjectByName('Relay sculpt').material;
  const pores = (actor.pores = detailMap());
  owned.push(pores);
  const action = new T.Vector2(),
    pose = actor.pose;
  actor.pose = (w) => {
    pose({ jaw: 0, round: 0, ...w });
    action.set(Math.abs(w.brow || 0), Math.abs(w.smile || 0));
  };
  const compile = skin.onBeforeCompile;
  skin.onBeforeCompile = (s) => {
    compile(s);
    s.uniforms.poresMap = { value: pores };
    s.uniforms.creaseDrive = { value: action };
    s.fragmentShader =
      'uniform sampler2D poresMap;uniform vec2 creaseDrive;\n' +
      s.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          `
   #include <normal_fragment_maps>
   {
     vec3 f=skinMM;
     vec2 uv=vec2(f.x-.42*f.z*sign(f.x),f.y)/48.;
     vec4 micro=texture2D(poresMap,uv);
     vec2 lipCoord=vec2(f.x/24.,(f.y+63.)/7.);
     float lip=1.-smoothstep(.57,1.16,length(lipCoord));
     float nose=1.-smoothstep(7.,21.,length(vec2(f.x,(f.y+23.)*.56)));
     float browBand=1.-smoothstep(5.,18.,abs(f.y-32.));
     float cheeks=1.-smoothstep(3.,16.,length(vec2(abs(f.x)-49.,f.y+5.)));
     float creases=pow(.5+.5*sin(f.y*1.26+.032*f.x+.65*cos(f.x*.14)),6.)*
      (browBand*creaseDrive.x+cheeks*creaseDrive.y);
     roughnessFactor=clamp(roughnessFactor+(micro.b-.57)*.62-.1*nose-.055*browBand-.09*lip,.31,.84);
     normal=normalize(normal+vec3((micro.rg-.502)*.53-.06*vec2(dFdx(creases),dFdy(creases)),0.));
     float lidDist=length((vec2(abs(f.x),f.y)-vec2(30.,2.))/vec2(20.,10.));
     float socketShade=exp(-abs(lidDist-.7)*1.92)*smoothstep(-33.,-6.,f.z);
     diffuseColor.rgb*=1.-.14*socketShade;
     diffuseColor.rgb*=micro.a*(1.-.1*creases)*mix(vec3(1.),vec3(1.045,.953,.934),nose+cheeks*.4);
   }`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
    // Approximate warm transmission on grazing, poorly lit skin.
    float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
    outgoingLight+=diffuseColor.rgb*vec3(.16,.066,.037)*(.22+grazing);
    #include <opaque_fragment>`,
        );
  };
  actor.root.traverse((m) => {
    if (m.name === 'Cornea') cornea(m.material);
    if (!m.geometry?.attributes.nail) return;
    const hand = m.material,
      base = hand.onBeforeCompile;
    const baseKey = hand.customProgramCacheKey();
    hand.customProgramCacheKey = () => baseKey + '-field-hands';
    hand.onBeforeCompile = (s) => {
      base(s);
      s.fragmentShader = s.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
    #include <normal_fragment_maps>
    float cuticle=bed*exp(-abs(edge-.78)*9.);
    diffuseColor.rgb*=1.-.24*cuticle;
    float ridges=sin(tip.x*76.)*(1.-smoothstep(.01,.08,fwidth(tip.x)));
    normal=normalize(normal+vec3(bed*(tip.x*.36+.024*ridges),-.13*cuticle,0.));
    roughnessFactor=mix(roughnessFactor,.35,bed);`,
      );
    };
  });
}

// The compact face stores the cornea coordinate in iris radii. Reuse the
// close gaze driver during wide dialogue shots, without another mesh.
export function nearbyGaze(actor) {
  const mat = actor.head.getObjectByName('LOD 2 face').material;
  const compile = mat.onBeforeCompile,
    pose = actor.pose,
    offset = new T.Vector2();
  actor.pose = (w) => {
    pose(w);
    offset.set(((w.eyes || 0) * 5) / 6.05, ((w.lift || 0) * 3) / 6.05);
  };
  mat.customProgramCacheKey = () => 'field-near-gaze';
  mat.onBeforeCompile = (s) => {
    compile(s);
    s.uniforms.eyeShift = { value: offset };
    s.vertexShader =
      'uniform vec2 eyeShift;\n' + s.vertexShader.replace('lid=eyeCoord;', 'lid=eyeCoord;lid.xy-=eyeShift;');
  };
}
