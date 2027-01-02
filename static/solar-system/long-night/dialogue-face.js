import * as T from 'three';
import { buildFace } from '../../relay/portrait.js';
import { eyelid, randomStream, sheet, skull } from '../../relay/sculpt.js';
import { studies } from './cast-studies.js';
import { speakerIdentity } from './civilian.js';

// Landmarks in the neutral, frontal casting photographs. Eyes are specified by
// centre, half width and lid heights. Nose and mouth mark their lower seams.
const casting = {
  ...studies,
  suri: {
    x: 634,
    eyes: [538, 178, 79, 30, 37],
    nose: 764,
    mouth: 918,
    chin: 1140,
    lipWidth: 146,
    sculpt: {
      hair: 0x897f74,
      skin: 0x995d3e,
      iris: 0x492c1c,
      lips: 1.26,
      aperture: 1.04,
      fullness: 0.49,
      temple: 2,
      cornerLift: 0.28,
      laxity: 0.65,
      jowl: 0.58,
      gap: 0.45,
      smileWidth: 2.3,
      wings: 1.17,
      bridge: -1.6,
      hairline: 6,
      volume: 4,
    },
  },
  eli: {
    x: 638,
    eyes: [516, 161, 76, 26, 32],
    nose: 747,
    mouth: 874,
    chin: 1125,
    lipWidth: 132,
    sculpt: {
      hair: 0x40281d,
      iris: 0x78866e,
      skin: 0xcc906d,
      beard: 0.7,
      aperture: 1.08,
      gap: -0.6,
      temple: 1.8,
      chin: 2,
      cornerLift: -1.85,
      lips: 1.17,
      fullness: 0.21,
      slant: -0.24,
      jaw: 2,
      volume: 3,
      wave: 2.8,
    },
  },
  nia: {
    x: 627,
    eyes: [549, 173, 85, 32, 41],
    nose: 803,
    mouth: 929,
    chin: 1140,
    lipWidth: 134,
    sculpt: {
      hair: 0x20191b,
      iris: 0x41251b,
      skin: 0xb87953,
      aperture: 1.14,
      cornerLift: -1.1,
      temple: 2.5,
      gap: -0.5,
      slant: 0.22,
      lips: 1.12,
      hairline: 4,
      width: 4,
      jaw: 1,
      hollow: 0.2,
      cheek: 2,
      length: 1,
      chin: 3,
      fullness: 0.42,
      bridge: 0.6,
      hump: 0.3,
      socket: -0.5,
    },
  },
};
const { smoothstep: smooth, lerp: mix, clamp } = T.MathUtils;

// Bake coordinates into the resting vertices so brows and lip colour follow
// every morph. The eye opening itself is sampled exclusively by Relay's cornea.
function project(x, y, z, photo, face) {
  const [line, spacing, width, above, below] = photo.eyes;
  const a = Math.abs(x),
    center = eyelid(0, 0, 1, face)[0],
    u = clamp((a - center) / 14.45, -1, 1);
  const top = eyelid(u, 0, 1, face)[1],
    bottom = eyelid(u, 0, 0, face)[1];
  const upper = y > (top + bottom) * 0.5,
    margin = upper ? top : bottom;
  const arc = Math.sqrt(1 - u * u);
  const around = (1 - smooth(Math.abs(y - margin), 0, 10)) * smooth(a, 10, 16) * (1 - smooth(a, 44, 51));
  const lid = line + 9 - 6 * u + (upper ? -above - 7 : below) * arc;
  // Align both lip rims with the seam at rest. The sculpt lowers the
  // centre with chin length and curls the corners upwards toward the cheek.
  const mouth = 61 + face.build * 2.6 + face.length * 0.44;
  const corner = smooth(a, 5, 25) * (1 - smooth(a, 25, 34));
  const lipCurve = corner * (1.5 + face.cornerLift - 1.4 * face.laxity);

  const h = -y;
  const lip = smooth(h, 40, mouth - 6) * (1 - smooth(h, mouth + 6, 90)) * (1 - smooth(a, 24, 48));
  const scale = spacing / center;
  let px = photo.x + x * mix(scale, photo.lipWidth / 24, lip);
  px = mix(px, photo.x + Math.sign(x) * (spacing + u * width), around);
  let py =
    h < 41
      ? line + (h * (photo.nose - line)) / 41
      : h < mouth
        ? mix(photo.nose, photo.mouth, (h - 41) / (mouth - 41))
        : mix(photo.mouth, photo.chin, (h - mouth) / (104 - mouth));
  py += lip * (lipCurve * scale + corner * 7);
  py = mix(py, lid - (y - margin) * scale, around);
  // Keep the silhouette of the 2D study off the sides of the 3D jaw.
  const jaw = 1 - smooth(h, 51, 105);
  const narrow = face.id === 'zuri' ? 7 : 0;
  const side = smooth(z, -61, -22) * (1 - smooth(a, 14 + 34 * jaw - narrow, 34 + 31 * jaw - narrow));
  // Allow for a much higher hairline at the temples on the neutral mesh.
  py += smooth(y, 21, 57) * smooth(a, 22, 62) * 97;
  // Side-swept bangs belong to the groom. Avoid projecting the photograph's
  // fringe onto a moving brow, particularly at the temples.
  const fringe = photo.fringe || face.style === 'part' || face.id === 'mei' || face.id === 'nico';
  if (fringe) py += 39 * smooth(y, 23, 41);
  const hair = fringe ? 39 - 6 * smooth(a, 32, 53) : 65 - 28 * smooth(a, 25, 64);
  return [
    px / 1254,
    1 - py / 1254,
    side * (1 - smooth(y, hair - (fringe ? 18 : 13), hair)) * smooth(y, -106, -93),
  ];
}

export function paint(head, face, photo, map) {
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const sculpt = head.getObjectByName('Relay sculpt');
  const geo = sculpt.geometry,
    p = geo.attributes.position;
  const uv = new T.Float32BufferAttribute(new Float32Array(p.count * 3), 3);
  for (let i = 0; i < p.count; i++) uv.setXYZ(i, ...project(p.getX(i), p.getY(i), p.getZ(i), photo, face));
  geo.setAttribute('castUV', uv);
  // Keep the original skin shader for the neck and ears. Carry the studio
  // pore normals, wrinkle motion and regional roughness into the portrait.
  const skin = sculpt.material,
    material = skin.clone();
  // Relay also compiles a separate copy for the ears and neck. Keep the
  // animated skin uniform local so that compile order cannot disconnect it.
  material.userData.motion = new T.Vector2();
  material.customProgramCacheKey = () => 'long-night-dialogue';
  material.onBeforeCompile = (s) => {
    skin.onBeforeCompile(s);
    s.uniforms.motion.value = material.userData.motion;
    s.uniforms.castMap = { value: map };
    s.vertexShader =
      'attribute vec3 castUV; varying vec3 photoUV;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nphotoUV=castUV;');
    s.fragmentShader =
      'uniform sampler2D castMap; varying vec3 photoUV;\n' +
      s.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `
      vec3 photoSkin=texture2D(castMap,photoUV.xy).rgb;
      // Reduce the broad lighting gradient in the photograph, leaving
      // high-frequency stubble, freckles and creases anchored to the skin.
      vec3 broad=texture2D(castMap,photoUV.xy,3.7).rgb;
      vec3 tint=pow(photoSkin,vec3(.925))*vec3(1.06,1.035,1.035);
      tint*=clamp(1.+.3*(photoSkin-broad),.91,1.08);
      tint*=1.-.32*lines*motion.x-.43*fan*motion.y;
      diffuseColor.rgb=mix(diffuseColor.rgb,tint*mix(vec3(1.),vColor.rgb,.09),photoUV.z);
      #include <roughnessmap_fragment>
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      float relief=dot(photoSkin,vec3(.25,.60,.15));
      normal=normalize(normal-vec3(dFdx(relief),dFdy(relief),0.)*.52*photoUV.z);
    `,
        )
        .replace(
          '#include <lights_fragment_end>',
          `
      #include <lights_fragment_end>
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.048,.021,.012);
      // Soft red bounce on the side facing away from the cabin light.
      float edge=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),2.);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.12,.064,.038)*edge;
      reflectedLight.directSpecular*=.53;
      float lips=exp(-pow(abs(rest.y+62.)/7.,2.))*(1.-smoothstep(15.,25.,abs(rest.x)));
      reflectedLight.directSpecular*=1.+lips*.7;
      float occlusion=smoothstep(46.,72.,rest.y+smoothstep(39.,70.,abs(rest.x))*32.);
      reflectedLight.indirectDiffuse*=1.-.46*occlusion;
      reflectedLight.directDiffuse*=1.-.36*occlusion;
    `,
        );
  };
  sculpt.material = material;
  head.traverse((m) => {
    if (m.name === 'Brow') m.visible = false;
    if (m.name === 'Cornea') shadeEye(m.material);
  });
}

// Relay moves the opening and passes the eye centre and gaze in millimetres.
// Shade the iris under the upper lid, then add one reflection in the same
// place on both eyes. A second, finer highlight follows the lower waterline.
export function shadeEye(material) {
  const compile = material.onBeforeCompile;
  material.customProgramCacheKey = () => 'long-night-cornea';
  material.onBeforeCompile = (s) => {
    compile(s);
    s.vertexShader =
      'varying vec2 lidUV;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlidUV=uv;');
    s.fragmentShader = `
      varying vec2 lidUV, eye;
      uniform vec2 gaze;
      uniform vec3 pigment;
      void main(){
        vec2 q=(eye-gaze-vec2(0.,.68))/6.38;
        float r=length(q);
        float a=atan(q.y,q.x);
        float f=sin(a*37.+r*5.)*.15+sin(a*21.-r*6.)*.1+sin(a*63.+sin(a*24.))*.075;
        float pupil=smoothstep(.42,.52,r);
        vec3 iris=mix(vec3(.003,.002,.002),pigment*(.51+f-.26*q.y),pupil);
        iris+=vec3(.058,.031,.009)*pupil*(1.-smoothstep(.49,.67,r));
        iris*=1.-.78*smoothstep(.78,1.01,r);
        float rim=abs(2.*lidUV.x-1.);
        float shade=(1.-.79*smoothstep(.18,.99,lidUV.y))*(1.-.58*smoothstep(.33,.99,rim));
        vec3 white=mix(vec3(.25,.214,.19),vec3(.215,.101,.082),smoothstep(.72,1.,rim));
        vec3 rgb=mix(iris,white,smoothstep(.93,1.045,r))*shade;
        float reflection=length((q-vec2(-.29,.27))*vec2(.84,1.2));
        rgb+=vec3(.63,.67,.7)*(1.-smoothstep(.021,.171,reflection));
        rgb+=vec3(.21,.21,.19)*(1.-smoothstep(.016,.083,length(q-vec2(.16,.23))));
        rgb+=vec3(.03,.046,.058)*exp(-18.*(q.y-.22)*(q.y-.22))*(1.-smoothstep(.3,.94,r));
        rgb+=vec3(.067,.048,.041)*(1.-smoothstep(0.,.11,lidUV.y))*shade;
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`;
  };
}

// Align the incisors with this actor's upper lip. Keep the tongue behind
// the lower teeth even when the jaw drops and the head turns sideways.
export function performance(head, face, pose) {
  // Extend the curved backing into both cheeks. At three-quarter views a
  // ray through a wide vowel otherwise misses the narrow stock insert.
  const motion = head.getObjectByName('Relay sculpt').material.userData.motion;
  const palate = head.getObjectByName('Palate');
  palate.geometry.scale(1.46, 1, 0.77).translate(0, 0, 1);
  // Taper below the mouth to follow narrower chins without exposing the
  // back of the dental arch during wide vowels.
  const p = palate.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = smooth(-p.getY(i), 62, 79);
    p.setX(i, p.getX(i) * (1 - 0.39 * t));
    p.setZ(i, p.getZ(i) - 5 * t);
  }
  palate.material.color.setHex(0x210c10);
  const teeth = head.getObjectByName('Enamel');
  const tongue = head.children.find((m) => m.geometry?.type === 'SphereGeometry');
  teeth.geometry.scale(0.87, 0.93, 1).translate(0, -4.45, -2.2);
  teeth.material.color.setHex(0xc0ad99);
  tongue.material.color.setHex(0x591c25);
  tongue.scale.set(13, 2.75, 4.3);
  return (weights) => {
    pose(weights);
    motion.set(
      Math.abs(weights.brow) + (weights.raiseLeft || 0),
      Math.abs(weights.smile) + (weights.squintRight || 0),
    );
    teeth.position.y = 0.91 - 1.1 * face.build - 0.87 * (weights.teeth || 0);
    tongue.position.y -= 2.85;
    tongue.position.z -= 1.2;
  };
}

// A fitted inner cap and swept locks share one material. The top of each
// casting photo supplies the fibre colour even in profile. Each patch has
// its own UVs for tapering; the underlayer fills gaps between the locks.
export function groom(head, face, id, map) {
  const { sin, cos, PI, abs, acos } = Math;
  const grey = id === 'suri',
    coils = face.style === 'coils',
    buzz = face.style === 'buzz',
    part = face.style === 'part',
    cropped = ['crop', 'receding', 'part', 'buzz'].includes(face.style);
  const extraVolume =
    { nima: 17, ada: 12, imani: 9, ren: 6, vega: 3, tomas: 6, lev: -2, doc: -4, pei: -3 }[id] ?? 0;
  const random = randomStream(817),
    jitter = () => random() - 0.5;
  const edge = (a) => {
    const u = acos(clamp(cos(a), -1, 1));
    const front = grey ? 71 : id === 'lev' ? 78 : buzz ? 63 : cropped ? 56 : 60;
    return (
      front +
      (cropped ? 2.3 : 4.4) * sin(3 * u) +
      1.2 * sin(10 * a) +
      (part ? 8 * sin(3 * a) : 0) -
      18 * smooth(u, 0.55, 1.01) -
      (front - 17) * smooth(u, 0.95, 1.36) -
      11 * smooth(u, 1.25, 1.36) +
      19 * smooth(u, 1.38, 1.56) -
      65 * smooth(u, 1.64, 2.03)
    );
  };
  // t travels over the skull from the hairline to the crown. Keep the
  // silhouette closed at the top and rooted above the ears on both sides.
  function surface(a, t, extra, tone) {
    const f = cos(a),
      top = sin(t * PI * 0.5);
    const b = a + (part ? 0.33 : cropped ? -0.25 : 0.19) * sin(t * PI) * f;
    const y = mix(edge(a), 109, top);
    const [x, , z] = skull(y, b, face);
    const loft = smooth(y, 20, 84);
    const wave = buzz
      ? 0
      : grey
        ? sin(22 * b + 9 * t) * 2.2 + cos(37 * b - 6 * t)
        : cropped
          ? 3 * sin(17 * b + 11 * t) + 1.3 * cos(26 * b - 8 * t)
          : 1.2 * sin(16 * b);
    const radius =
      (buzz ? 2.5 : 2.8) +
      smooth(t, 0, 0.19) * extraVolume * (coils ? 1 : loft) +
      (coils ? smooth(t, 0, 0.08) * (1.7 * sin(b * 41 + 25 * t) + 1.6 * cos(52 * t - b * 24)) : 0) +
      loft * (grey ? 6 : cropped ? 8 : 7) * smooth(t, 0, 0.24) +
      sin(t * PI) * wave +
      extra;
    const outward = radius * cos(t * PI * 0.5);
    const high = radius * top;
    return [x + outward * sin(b), y + high, z + outward * cos(b), tone];
  }
  const material = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.74, vertexColors: true });
  const mesh = sheet(head, 'Hairline', material, (grid) => {
    grid(96, 23, (u, v) =>
      surface(u * 2 * PI, v, (buzz ? 0.45 : cropped ? 4.3 : 2) * smooth(v, 0.15, 0.56), 0.72),
    );
    // A side part breaks into overlapping curved locks across the temple.
    if (['jo', 'niko', 'tomas', 'teo'].includes(id)) {
      const sign = id === 'jo' ? 1 : -1;
      for (let i = 0; i < 40; i++) {
        const start = 0.36 + jitter() * 0.32,
          fall = (id === 'niko' ? 22 : id === 'jo' ? 13 : 16) * random() ** 1.45;
        const width = 0.05 + random() * 0.12,
          tone = 0.78 + random() * 0.8;
        grid(3, 12, (u, v) => {
          const b = sign * (1.63 * v - start + width * (u - 0.5));
          const wave = sin(PI * v);
          const p = surface(b, 0.23 * (1 - v), 1 + wave * (1 + 4 * sin(PI * u)), tone);
          p[1] -= fall * wave;
          p[2] += wave * (5 + fall * 0.26);
          return p;
        });
      }
    }
    if (grey || (!cropped && !coils)) {
      const size = grey ? 30 : 39;
      grid(36, 18, (u, v) => {
        const a = u * 2 * PI,
          b = (v - 0.5) * PI,
          r = size + 1.7 * sin(15 * a + 4 * b);
        return [
          r * sin(a) * cos(b),
          (grey ? 62 : face.style === 'knot' ? 106 : 57) + r * sin(b),
          -157 + r * cos(a) * cos(b),
          0.82 + 0.16 * cos(16 * a - 5 * b),
        ];
      });
    }
    for (let i = 0; i < (buzz ? 0 : 415); i++) {
      const a = 2.39996 * i;
      const start = i < 178 ? random() * 0.035 : 0.04 + random() * 0.66;
      const length = (cropped ? 0.1 : 0.18) + random() * (grey ? 0.13 : 0.28);
      const width = 0.036 + random() * 0.074,
        lift = (cropped ? 3 : grey ? 2 : 1) + random() * (cropped ? 4.5 : 4);
      const sweep = (part ? Math.sign(sin(a - 0.42)) * 0.36 : cropped ? -0.23 : 0.12) + jitter() * 0.25;
      const tone = 0.51 + random() * 0.9;
      grid(2, 8, (u, v) => {
        const taper = sin(PI * v) ** 0.45;
        const b =
          a + (coils ? 0.061 * sin(14 * v + a) : 0) + width * (u - 0.5) * (0.12 + 0.88 * taper) + sweep * v;
        const raised = lift * sin(PI * (cropped ? 0.88 : 1) * v) + sin(PI * u) * taper;
        return surface(
          b,
          Math.min(0.98, start + v * length),
          0.2 + raised,
          tone * (0.67 + 0.33 * sin(PI * u)),
        );
      });
    }
    // Short flyaways follow the direction of growth, with extra coiling at
    // Suri's temples and a softer, asymmetric widow's peak for Nia.
    for (let i = 0; i < (buzz ? 190 : 650); i++) {
      const a = jitter() * 3.9,
        phase = random() * 6.28;
      const rise = random() * (grey ? 4 : cropped ? 5 : 3);
      const tone = 0.26 + random() * (grey ? 1.68 : 1.1);
      const len = 0.05 + random() * (grey ? 0.1 : 0.14);
      const start = i < 480 ? 0 : random() * 0.52;
      const sweep = (cropped ? -0.12 : Math.sign(a + 0.14) * 0.14) + jitter() * 0.13;
      const drop = random() * (grey ? 8 : 4.3);
      grid(1, 8, (u, v) => {
        const curl = phase + v * (grey || coils ? 13 : 4);
        const b =
          a + sweep * v + 0.008 * (u - 0.5) * sin(PI * v) + (grey || coils ? 0.046 : 0.012) * sin(curl);
        const p = surface(b, start + v * len, 1 + rise * sin(PI * v) + (grey ? 2.7 : 1) * cos(curl), tone);
        if (!start) p[1] -= drop * (1 - v) ** 3;
        return p;
      });
    }
    if (id === 'nia' || ['guest', 'jo', 'mara', 'sun', 'iona', 'amal'].includes(id)) {
      for (const sign of [-1, 1])
        for (let i = 0; i < 23; i++) {
          const length = 41 + random() * 40,
            offset = jitter() * 5;
          grid(1, 14, (u, v) => {
            const x = 62 + offset + 5 * sin(5 * v + offset * 0.26) + 0.46 * u * (1 - v);
            return [sign * x, 36 - length * v, -39 + 6 * sin(5 * v + offset) - 14 * v, 0.6];
          });
        }
    }
  });
  const { position } = mesh.geometry.attributes;
  const sample = new T.Float32BufferAttribute(new Float32Array(position.count * 2), 2);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    const temple = smooth(abs(x), 45, 72);
    const h = clamp((y - 56 + temple * 52) / 68, 0, 1);
    const v =
      (grey ? 78 : cropped ? 145 : 133) * (1 - h) + temple * 95 * (1 - h) + 8 + Math.max(0, -z - 55) * 0.4;
    const sampleY = studies[id] ? clamp(v * 0.73, buzz ? 40 : 12, buzz ? 83 : 116) : v;
    sample.setXY(
      i,
      (casting[id].x + clamp(x / 83, -1, 1) * (buzz ? 165 : grey ? 414 : 356) * (1 - 0.15 * h)) / 1254,
      1 - sampleY / 1254,
    );
  }
  mesh.geometry.setAttribute('hairUV', sample);
  material.customProgramCacheKey = () => 'long-night-groom';
  material.onBeforeCompile = (s) => {
    s.uniforms.hairMap = { value: map };
    s.uniforms.baseHair = { value: new T.Color(face.hair) };
    s.vertexShader =
      'attribute vec2 hairUV; varying vec4 strand;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nstrand=vec4(hairUV,uv);');
    s.fragmentShader =
      'uniform sampler2D hairMap; uniform vec3 baseHair; varying vec4 strand;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
       #include <color_fragment>
       vec3 fibres=texture2D(hairMap,strand.xy).rgb;
       float band=strand.z*30.+.7*sin(7.*strand.w);
       float thread=sin(band)*clamp(1.-fwidth(band)*.35,0.,1.);
       diffuseColor.rgb=(baseHair*.19+fibres*1.04)*vColor.r*(1.+thread*.22);
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
       #include <normal_fragment_maps>
       float shaft=dot(fibres,vec3(.3,.55,.15))+.08*thread;
       normal=normalize(normal+vec3(dFdx(shaft),dFdy(shaft),0.)*.55);
    `,
        );
  };
}

// A single opaque draw for the padded headband, layered earcups and
// flexible boom. Keep the mic below the corner of the mouth during speech.
function headset(head) {
  const pad = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.53, side: T.DoubleSide });
  const { sin, cos, PI } = Math;
  const black = new T.Color(0x17212a),
    rubber = new T.Color(0x242833),
    alloy = new T.Color(0x738290),
    brass = new T.Color(0xc59145);
  sheet(head, 'Dispatch headset', pad, (grid) => {
    grid(44, 16, (u, v) => {
      const a = (u - 0.5) * 3.06,
        b = v * 2 * PI;
      const r = 6.5 * cos(b);
      const c = cos(b) > 0.78 ? rubber : Math.abs(cos(b)) < 0.2 ? alloy : black;
      return [(86 + r) * sin(a), 25 + (98 + r) * cos(a), -83 + 16 * sin(b), c.r, c.g, c.b];
    });
    for (const side of [-1, 1]) {
      // Cross-section from the inner foam pad out to the channel selector.
      const rings = [
        [65, 0, black],
        [65, 30, black],
        [69, 36, rubber],
        [76, 38, rubber],
        [83, 36, black],
        [85, 31, black],
        [86, 35, alloy],
        [88, 35, alloy],
        [90, 34, black],
        [99, 32, rubber],
        [101, 28, rubber],
        [102, 27, alloy],
        [102, 24, black],
        [103, 23, black],
        [103, 17, rubber],
        [104, 15, brass],
        [106, 14, brass],
        [107, 11, black],
        [107, 0, black],
      ];
      grid(40, rings.length - 1, (u, v) => {
        const [x, r, c] = rings[Math.round(v * (rings.length - 1))],
          a = u * 2 * PI;
        return [side * x, -11 + 1.18 * r * cos(a), -79 + r * sin(a), c.r, c.g, c.b];
      });
    }
    const boom = new T.CatmullRomCurve3(
      [
        [95, -18, -65],
        [90, -36, -19],
        [73, -47, 15],
        [48, -54, 32],
        [34, -56, 35],
      ].map((p) => new T.Vector3(...p)),
    );
    const frames = boom.computeFrenetFrames(44, false);
    grid(44, 12, (u, v) => {
      const i = Math.round(u * 44),
        a = 2 * PI * v;
      const c = i < 26 ? black : i < 30 ? alloy : i === 31 ? brass : rubber;
      const r =
        i < 26
          ? 2.1
          : i < 30
            ? 3.2
            : 5.7 * smooth(u, 0.64, 0.75) * (1 - smooth(u, 0.92, 1)) * (i % 2 ? 1 : 0.94);
      const p = boom
        .getPointAt(u)
        .addScaledVector(frames.normals[i], r * cos(a))
        .addScaledVector(frames.binormals[i], r * sin(a));
      return [p.x, p.y, p.z, c.r, c.g, c.b];
    });
  });
}
function lenses(head) {
  const { cos, sin, PI } = Math;
  // A faint cool reflection from the dispatch window rolls across the
  // convex lenses as Suri turns. The two optical surfaces share a draw.
  const glass = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `varying vec3 ray;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        ray=reflect(normalize(p.xyz),normalize(normalMatrix*normal));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `varying vec3 ray;
      void main(){
        float bar=smoothstep(.14,.17,ray.y)*(1.-smoothstep(.20,.28,ray.y));
        float light=bar*(1.-smoothstep(.02,.36,abs(ray.x+.32)));
        gl_FragColor=vec4(.52,.79,1.,.026+.15*light);
        #include <colorspace_fragment>
      }`,
  });
  glass.forceSinglePass = true;
  sheet(head, 'Dispatch lenses', glass, (grid) => {
    for (const side of [-1, 1])
      grid(32, 8, (u, v) => {
        const x = 24 * v * cos(2 * PI * u);
        return [side * (31 + x * 0.982), 18 * v * sin(2 * PI * u), 14 - 0.189 * x + 2.3 * (1 - v * v)];
      });
  });
}

// These four wear an open work shirt. Layer a ribbed fabric collar over
// the angular neckline of the distance mesh for the close-up.
function scarf(neck, id) {
  const base = new T.Color({ mara: 0x6c3924, pei: 0x41324a, imani: 0x253749, amal: 0x854129 }[id]);
  const rows = [
    [39, -145, 0.35],
    [45, -115, 0.35],
    [58, -111, 0.8],
    [69, -116, 1.2],
    [74, -127, 0.8],
    [80, -131, 0.52],
    [91, -134, 1],
    [105, -142, 1.25],
    [113, -152, 0.8],
    [111, -176, 0.7],
    [85, -181, 0.4],
  ];
  sheet(neck, 'Work scarf', sealMaterial(), (grid) => {
    grid(48, rows.length - 1, (u, v) => {
      const a = u * 2 * Math.PI;
      const [r, y, k] = rows[Math.round(v * (rows.length - 1))];
      const fold = 5 * Math.sin(3 * a + 5 * v) + 3 * Math.cos(5 * a - 8 * v);
      return [r * Math.sin(a), y + fold, -101 + r * 0.94 * Math.cos(a), base.r * k, base.g * k, base.b * k];
    });
  });
}

// Sculpt the pair of tendons that run from behind the ears towards the
// collarbone. Bake the shading under the jaw into the existing neck mesh.
function shapeNeck(geometry) {
  const { position, color, uv } = geometry.attributes;
  for (let j = 0; j < position.count; j++) {
    const y = position.getY(j);
    const a = 2 * Math.PI * uv.getX(j);
    const angle = Math.acos(clamp(Math.cos(a), -1, 1));
    const tendon = Math.exp(-(((angle - 0.23 - (y + 162) * 0.011) / 0.21) ** 2));
    const front = Math.max(0, Math.cos(a));
    const underJaw = smooth(y, -143, -92);
    const offset = tendon * 2.5 + front ** 12 * 2 * Math.exp(-(((y + 121) / 8) ** 2));
    position.setX(j, position.getX(j) + offset * Math.sin(a));
    position.setZ(j, position.getZ(j) + offset * Math.cos(a));
    const k =
      (0.56 + 0.085 * tendon) *
      (1 - underJaw * (0.52 + 0.29 * front)) *
      (0.52 + 0.48 * smooth(y, -150, -132));
    color.setXYZ(j, k, k * 0.98, k * 0.97);
  }
  geometry.computeVertexNormals();
}

// Add fine ribbing and stitched channels to the seal immediately under the chin.
function sealMaterial() {
  const material = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.74 });
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      float seam=abs(sin(vSeal.y*31.416));
      float rib=sin(960.*vSeal.x);
      float thread=sin(vSeal.x*467.);
      diffuseColor.rgb*=.92+.065*rib-.4*(1.-smoothstep(.04,.25,seam));
      diffuseColor.rgb+=vec3(.08,.065,.055)*step(.4,thread)*(1.-smoothstep(.03,.13,abs(seam-.35)));
    `,
    );
    s.vertexShader =
      'varying vec2 vSeal;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeal=uv;');
    s.fragmentShader = 'varying vec2 vSeal;\n' + s.fragmentShader;
  };
  return material;
}

// Morph buffers are considerably larger than the source photographs. Keep
// just a handful of recent rigs and never dispose one mounted on an actor.
const cast = new Map();
export function hasSpeaker(id) {
  return Object.hasOwn(casting, id);
}
function trimCast() {
  for (const [id, entry] of cast) {
    if (cast.size <= 4) break;
    if (!entry.model || entry.model.head.parent) continue;
    entry.dispose();
    cast.delete(id);
  }
}
export function prepareSpeaker(id) {
  if (!hasSpeaker(id)) return;
  const prior = cast.get(id);
  if (prior) {
    cast.delete(id);
    cast.set(id, prior);
    return prior.ready;
  }
  const entry = {};
  cast.set(id, entry);
  // Start decoding before the encounter. A failed texture still leaves the
  // ordinary talking actor usable, with no change to the mission.
  entry.ready = new T.TextureLoader()
    .loadAsync(new URL('./portraits/' + id + '.jpg', import.meta.url).href)
    .then(
      (map) => {
        const head = new T.Group(),
          neck = new T.Group();
        const photo = casting[id],
          face = { ...speakerIdentity(id), ...photo.sculpt };
        const rig = buildFace(head, neck, { ...face, style: 'shaved' }, 0);
        paint(head, face, photo, map);
        head.name = 'Dialogue head';
        head.userData.speakerId = id;
        if (face.style !== 'shaved') groom(head, face, id, map);
        if (id === 'suri' || id === 'lev') headset(head);
        if (['suri', 'ada', 'ines'].includes(id)) lenses(head);
        if (['mara', 'pei', 'imani', 'amal'].includes(id)) scarf(neck, id);
        shapeNeck(neck.getObjectByName('Neck').geometry);
        entry.model = { head, neck, pose: performance(head, face, rig.pose), seal: sealMaterial() };
        entry.dispose = () => {
          // The projected material replaced the studio skin on the sculpt.
          head.getObjectByName('Relay sculpt').material.dispose();
          entry.model.seal.dispose();
          rig.dispose();
          map.dispose();
        };
        trimCast();
      },
      () => cast.delete(id),
    );
  return entry.ready;
}

export function attachSpeaker(root, id) {
  const model = cast.get(id)?.model;
  if (!model) return;
  const original = root.getObjectByName('Civilian face'),
    collar = root.getObjectByName('Civilian neck');
  if (!original || !collar) return;
  // The close-up radio is in the same coordinate frame as the animated face.
  const radio = (id === 'suri' || id === 'lev') && original.parent.getObjectByName('radio');
  const hadRadio = radio && radio.visible;
  if (radio) radio.visible = false;
  const seal = root.getObjectByName('Duty collar'),
    fabric = seal?.material;
  if (seal) seal.material = model.seal;
  const mount = new T.Group();
  mount.matrixAutoUpdate = false;
  mount.matrix.copy(original.matrix);
  original.parent.add(mount);
  mount.add(model.head);
  const accessories = original.children.slice();
  for (const child of accessories) model.head.add(child);
  model.neck.matrixAutoUpdate = false;
  model.neck.matrix.copy(collar.matrix);
  collar.parent.add(model.neck);
  original.visible = collar.visible = false;
  return {
    ...model,
    joint: original.parent,
    detach() {
      if (seal) seal.material = fabric;
      if (radio) radio.visible = hadRadio;
      for (const child of accessories) original.add(child);
      mount.removeFromParent();
      model.head.removeFromParent();
      model.neck.removeFromParent();
      original.visible = collar.visible = true;
    },
  };
}
