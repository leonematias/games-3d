import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const atlas = new T.TextureLoader().load(new URL('./archivist.webp', import.meta.url).href);
atlas.colorSpace = T.SRGBColorSpace;
atlas.anisotropy = 4;
const { sin, cos, abs } = Math;
const bell = (x, spread) => Math.exp(-((x / spread) ** 2));

// Keep the captain's cloth loads and gait. Shape the loose jacket skirt,
// gathered sleeves and cargo legs before the shared skeleton bends them.
function tailor(cloth) {
  const { position: p, normal, cut } = cloth.geometry.attributes;
  for (let i = 0; i < p.count; i++) {
    const x = cut.getX(i),
      y = cut.getY(i),
      z = cut.getZ(i),
      u = abs(x);
    const phase = 127 * y + 24 * x + 2 * sin(29 * z + x * 26);
    let ease = 0;
    if (y < 0.89) {
      const gather = bell(y - 0.215, 0.079) + bell(y - 0.453, 0.093);
      ease =
        0.01 + 0.007 * bell(y - 0.32, 0.16) + 0.014 * bell(y - 0.197, 0.033) + 0.007 * gather * sin(phase);
      ease *= T.MathUtils.smoothstep(y, 0.154, 0.197);
      if (u < 0.07) ease *= u / 0.07;
    } else if (u > 0.214) {
      const cuff = (0.436 - u) * 0.52 + (y - 1.008) * 0.566 + (0.165 - z) * 0.639;
      ease = 0.006 + (0.006 + 0.005 * sin(phase - 66 * u)) * bell(cuff - 0.17, 0.07);
      ease -= 0.014 * (1 - T.MathUtils.smoothstep(cuff, 0.044, 0.09));
    } else {
      ease = 0.009 + 0.024 * bell(y - 0.942, 0.061) + 0.006 * sin(phase) * bell(y - 1, 0.094);
    }
    p.setXYZ(
      i,
      p.getX(i) + ease * normal.getX(i),
      p.getY(i) + ease * normal.getY(i),
      p.getZ(i) + ease * normal.getZ(i),
    );
  }
  const material = cloth.material;
  const drape = material.onBeforeCompile;
  material.customProgramCacheKey = () => 'archivist-canvas';
  material.onBeforeCompile = (shader) => {
    drape(shader);
    shader.uniforms.pattern = { value: atlas };
    shader.vertexShader =
      'attribute vec3 cut; varying vec3 stitch;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nstitch=cut*1000.;');
    // Project the patterns in millimetres from the unposed shell. Let the
    // weave and the original load-dependent shading continue over the seams.
    shader.fragmentShader =
      'varying vec3 stitch; uniform sampler2D pattern;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      {
        vec3 q=stitch;
        float x=abs(q.x), y=q.y;
        float arm=dot(vec3(x-160.,1310.-y,q.z-21.),vec3(.673,.74,.017));
        float cuff=dot(vec3(436.-x,y-1008.,165.-q.z),vec3(.52,.566,.639));
        float rear=step(q.z,22.);
        vec2 st;
        float occlusion=1.;
        float hem=907.+12.*sin(.019*q.x+q.z*.014);
        bool sleeve=(x>202. || (x>148. && arm>44. && y>1178.)) && y>937.;
        if(sleeve){
          float fore=smoothstep(180.,290.,arm);
          float down=mix(arm,460.-cuff,fore);
          float across=mix(q.z-25.,.77*(q.z-165.)+.64*(x-436.),fore);
          st=vec2(640.+256.*step(0.,q.x)+clamp(across,-108.,108.),512.+clamp(down,3.,501.));
          occlusion=1.-.57*exp(-abs(cuff-86.)*.06);
        }else if(y<hem){
          float center=183.-.103*y;
          float dx=x-center;
          float drift=sign(q.x)*(9.*sin(y*.028)+.14*dx)*smoothstep(180.,320.,y)*(1.-smoothstep(660.,760.,y));
          st=vec2(128.+256.*rear+clamp(dx,-120.,120.),512.+(970.-y)*1.1+drift);
          occlusion=1.-.68*exp((y-hem)*.024)-.36*exp(-abs(y-171.)*.061);
          occlusion*=.55+.45*smoothstep(1.,47.,x);
          float seam=abs(q.z-22.);
          occlusion*=1.-.58*exp(-seam*.26)+.31*exp(-abs(seam-5.)*.47);
        }else{
          st=vec2(256.+512.*rear+q.x,clamp((1435.-y)*.92,4.,508.));
          occlusion=.62+.38*smoothstep(0.,16.,y-hem);
          occlusion*=1.-.36*exp(-abs(x-117.)*.05)*smoothstep(1080.,1270.,y);
        }
        // Keep a derivative crossing a panel boundary out of distant atlas tiles.
        vec2 pixel=vec2(1./1024.,-1./1536.);
        vec3 dye=textureGrad(pattern,vec2(0.,1.)+st*pixel,
          clamp(dFdx(st),-12.,12.)*pixel,clamp(dFdy(st),-12.,12.)*pixel).rgb;
        if(sleeve && cuff<75.) {
          dye=vec3(.65,.33,.19);
          occlusion*=1.+.35*(1.-smoothstep(2.,28.,cuff));
        }
        float ripple=sin(drapeInfo.x+q.z*.032)*min(.32,drapeInfo.y);
        diffuseColor.rgb*=dye*occlusion*(1.+ripple);
      }
    `,
      );
  };
}

export function fieldClothes(actor, cloth) {
  tailor(cloth);
  const boots = actor.root.getObjectByName('sneakers').material;
  boots.color.set(0x70432b);
  boots.roughness = 0.69;
  boots.customProgramCacheKey = () => 'archivist-leather';
  boots.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 boot;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nboot=position*1000.;');
    s.fragmentShader =
      'varying vec3 boot;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      {
        float welt=boot.y-45.-max(0.,boot.z-25.)*.32;
        float cap=boot.z-160.+.4*boot.y;
        float tab=abs(abs(boot.x)-171.);
        float heel=step(boot.z,3.)*step(tab,12.);
        float panel=min(abs(welt),abs(cap));
        float grain=sin(.62*boot.x+.25*boot.y)*sin(.81*boot.y+boot.z);
        diffuseColor.rgb*=1.+.08*grain-.5*exp(-.42*panel)+.35*exp(-abs(panel-4.)*.6)
           -.38*heel+.22*step(0.,cap)-.41*(1.-smoothstep(21.,42.,boot.y));
      }
    `,
      );
  };
  const sole = actor.root.getObjectByName('sneakers_sole').material;
  sole.color.set(0x35281f);
  sole.customProgramCacheKey = () => 'archivist-tread';
  sole.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 tread;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntread=position*1000.;');
    s.fragmentShader =
      'varying vec3 tread;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float across=abs(abs(tread.x)-171.);
      float ridge=mod(tread.z-.52*across,24.);
      float lug=smoothstep(3.,5.,ridge)*(1.-smoothstep(18.,20.,ridge));
      if(tread.y<19.) diffuseColor.rgb*=.42+1.5*lug*step(3.,abs(across-29.));
    `,
      );
  };
  // All hardware, outer pockets and rolled hems share a single skinned draw.
  const parts = [];
  const bones = new Map(cloth.skeleton.bones.map((b, i) => [b.name.replace('mixamorig', ''), i]));
  let joint = 'Spine2';
  const olive = 0x605b44,
    shade = 0x453b2d,
    leather = 0x503626,
    edge = 0xb3986c,
    brass = 0xd6a863;
  function add(geo, color, wear = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const { position, uv, normal } = g.attributes;
    const n = position.count;
    const rgb = new T.BufferAttribute(new Float32Array(n * 3), 3);
    const ids = new T.BufferAttribute(new Uint16Array(n * 4), 4);
    const weights = new T.BufferAttribute(new Float32Array(n * 4), 4);
    const tint = new T.Color(color);
    for (let i = 0; i < n; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i);
      // The undyed canvas occupies the lower right of the sewing sheet.
      uv.setXY(i, 0.51 + uv.getX(i) * 0.48, 0.008 + uv.getY(i) * 0.316);
      const ridge = abs(normal.getX(i) * normal.getZ(i)) + abs(normal.getY(i) * normal.getZ(i));
      const gain = 1 + wear * (ridge * 0.95 + 0.11 * sin(103 * y + 63 * x + z * 9) + 0.18 * normal.getY(i));
      rgb.setXYZ(i, tint.r * gain, tint.g * gain, tint.b * gain);
      ids.setX(i, bones.get(joint));
      weights.setX(i, 1);
    }
    g.setAttribute('color', rgb);
    g.setAttribute('skinIndex', ids);
    g.setAttribute('skinWeight', weights);
    parts.push(g);
  }
  function panel(color, x, y, z, w, h, d, r = 0.004, shape = null) {
    const geo = new RoundedBoxGeometry(w, h, d, shape ? (w > 0.2 ? 3 : 2) : 1, r);
    if (shape) {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const a = p.getX(i),
          b = p.getY(i),
          c = p.getZ(i);
        p.setXYZ(i, ...shape(a, b, c));
      }
      geo.computeVertexNormals();
    }
    add(geo.translate(x, y, z), color, shape ? 1 : 0.25);
  }
  function cord(color, points, width) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    add(new T.TubeGeometry(path, points.length * 2, width, 5), color);
  }
  function rivet(x, y, z, r = 0.005) {
    add(new T.SphereGeometry(r, 8, 5).translate(x, y, z), brass);
  }

  // Worn canvas daypack with a narrow crown, tucked corners and a soft lid.
  panel(olive, 0, 1.126, -0.154, 0.318, 0.39, 0.181, 0.066, (x, y, z) => [
    x * (0.95 - 1.12 * y + 0.044 * sin(56 * y + 19 * z)),
    y + 0.008 * sin(33 * x),
    z + 0.008 * sin(x * 56 + y * 15) + 0.023 * y,
  ]);
  panel(leather, 0, 0.966, -0.161, 0.316, 0.072, 0.174, 0.035, (x, y, z) => [x, y + 1.03 * x * x, z]);
  for (const [color, dy] of [
    [shade, -0.008],
    [0x71654a, 0.003],
  ]) {
    panel(color, 0, 1.23 + dy, -0.214, 0.302, 0.137, 0.09, 0.034, (x, y, z) => [
      x * (0.94 - 0.53 * y),
      y + 1.12 * x * x + 0.005 * sin(32 * x),
      z + 0.26 * y + 0.005 * sin(64 * x),
    ]);
  }
  cord(
    leather,
    [
      [-0.13, 1.193, -0.259],
      [-0.081, 1.174, -0.272],
      [0, 1.164, -0.274],
      [0.082, 1.175, -0.271],
      [0.13, 1.189, -0.264],
    ],
    0.004,
  );
  panel(shade, 0, 1.051, -0.236, 0.268, 0.17, 0.06, 0.026);
  panel(olive, 0, 1.046, -0.248, 0.256, 0.154, 0.063, 0.026, (x, y, z) => [
    x * (0.965 - 0.33 * y),
    y + 0.33 * x * x,
    z + 0.005 * sin(63 * x + 21 * y) + 0.008 * cos(50 * y - 13 * x),
  ]);
  cord(
    leather,
    [
      [-0.122, 1.105, -0.267],
      [-0.067, 1.091, -0.283],
      [0.044, 1.088, -0.285],
      [0.12, 1.103, -0.264],
    ],
    0.006,
  );
  cord(
    edge,
    [
      [-0.11, 1.111, -0.27],
      [0, 1.096, -0.285],
      [0.11, 1.108, -0.27],
    ],
    0.0018,
  );
  rivet(0.065, 1.09, -0.289);
  panel(leather, 0.065, 1.07, -0.29, 0.012, 0.037, 0.005);
  cord(
    shade,
    [
      [-0.051, 1.29, -0.15],
      [-0.041, 1.341, -0.14],
      [0.018, 1.348, -0.142],
      [0.043, 1.296, -0.15],
    ],
    0.009,
  );
  for (const s of [-1, 1]) {
    joint = 'Spine2';
    const side = s > 0 ? 'Left' : 'Right';
    panel(shade, 0.148 * s, 1.054, -0.143, 0.065, 0.158, 0.126, 0.026);
    panel(olive, 0.15 * s, 1.12, -0.143, 0.069, 0.05, 0.136, 0.018);
    cord(
      leather,
      [
        [s * 0.119, 0.974, -0.223],
        [s * 0.15, 1.043, -0.207],
        [s * 0.136, 1.18, -0.21],
        [s * 0.112, 1.28, -0.178],
      ],
      0.004,
    );
    // Webbing follows the shoulders over the raised collar.
    const path = [
      [0.106, 1.029, -0.138],
      [0.173, 1.093, -0.017],
      [0.159, 1.161, 0.099],
      [0.12, 1.24, 0.15],
      [0.123, 1.354, 0.098],
      [0.12, 1.4, 0.02],
      [0.112, 1.378, -0.066],
      [0.089, 1.266, -0.15],
    ];
    for (const offset of [-0.013, 0, 0.013])
      cord(
        offset ? shade : olive,
        path.map(([x, y, z]) => [s * (x + offset), y, z]),
        0.011,
      );
    cord(
      shade,
      [
        [s * 0.105, 0.978, -0.27],
        [s * 0.117, 0.992, -0.272],
        [s * 0.121, 1.061, -0.27],
        [s * 0.112, 1.106, -0.267],
      ],
      0.003,
    );
    const strap = s * 0.085;
    panel(leather, strap, 1.204, -0.266, 0.024, 0.126, 0.014);
    panel(brass, strap, 1.164, -0.276, 0.036, 0.032, 0.01);
    panel(leather, strap, 1.164, -0.282, 0.024, 0.019, 0.006);
    rivet(strap, 1.232, -0.275, 0.004);
    joint = side + 'UpLeg';
    panel(0x353333, s * 0.188, 0.659, 0.048, 0.049, 0.179, 0.149, 0.018);
    panel(0x56504c, s * 0.199, 0.655, 0.048, 0.041, 0.162, 0.144, 0.018, (x, y, z) => [
      x + 0.005 * sin(82 * z + 22 * y) - s * 0.05 * y,
      y - 0.095 * z,
      z * (0.96 - 0.58 * y),
    ]);
    panel(0x595450, s * 0.204, 0.724, 0.047, 0.041, 0.043, 0.152, 0.009, (x, y, z) => [
      x,
      y + 1.8 * z * z,
      z,
    ]);
    panel(0x443e37, s * 0.218, 0.643, 0.051, 0.006, 0.122, 0.008);
    rivet(s * 0.225, 0.718, 0.047, 0.006);
    joint = side + 'Leg';
    const ankle = s * 0.163;
    for (const [height, radius, col] of [
      [0.128, 0.053, leather],
      [0.155, 0.057, 0x875534],
      [0.171, 0.058, 0x443129],
    ]) {
      add(
        new T.CylinderGeometry(radius, radius * 0.96, 0.03, 16)
          .scale(1, 1, 1.12)
          .translate(ankle, height, 0.029),
        col,
      );
    }
    joint = side + 'ForeArm';
    const axis = new T.Vector3(-s * 0.52, 0.566, -0.639).normalize();
    if (s > 0) {
      // A leather watch band covers the wrist join just below the rolled cuff.
      const center = new T.Vector3(0.441, 1.012, 0.159).addScaledVector(axis, 0.022);
      const band = new T.CylinderGeometry(0.034, 0.032, 0.022, 16);
      band.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis));
      add(band.translate(...center.toArray()), leather);
      const face = center.clone().add(new T.Vector3(0.029, 0.012, -0.013));
      add(new T.CylinderGeometry(0.017, 0.017, 0.006, 16).rotateZ(-1.23).translate(...face.toArray()), brass);
      add(
        new T.CylinderGeometry(0.014, 0.014, 0.007, 16)
          .rotateZ(-1.23)
          .translate(face.x + 0.001, face.y, face.z),
        0x28241c,
      );
    }
    for (const [dist, r, col] of [
      [0.07, 0.057, 0x7a3119],
      [0.085, 0.063, 0xa6502a],
      [0.102, 0.064, 0x984324],
    ]) {
      const center = new T.Vector3(s * 0.441, 1.012, 0.159).addScaledVector(axis, dist);
      const fold = new T.CylinderGeometry(r, r * 0.92, 0.025, 16);
      fold.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis));
      add(fold.translate(...center.toArray()), col, 1);
    }
  }
  joint = 'Spine2';
  add(
    new T.CylinderGeometry(0.092, 0.108, 0.062, 24)
      .scale(1, 1, 0.89)
      .rotateX(0.28)
      .translate(0, 1.389, 0.012),
    0x85391d,
    0.7,
  );
  const geo = mergeGeometries(parts);
  const mesh = new T.SkinnedMesh(
    geo,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, map: atlas }),
  );
  mesh.name = 'Archivist kit';
  mesh.bind(cloth.skeleton, cloth.bindMatrix);
  mesh.frustumCulled = false;
  cloth.parent.add(mesh);
}
