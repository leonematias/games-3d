import { tailor } from './workwear.js';
// The same head frame as the captain, sampled at full-body resolution. Each
// identity shares one draw for skin, hair, ears and eyes across all districts.
import * as T from 'three';
import { faces } from '../../relay/faces.js';
import { nearbyFace } from '../../relay/lod2.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const crew = {
  nia: 'nia',
  'ground-crew-felix': 'dante',
  'station-pilot': 'rowan',
  'merchant-mara': 'paloma',
  sarah: 'iris',
  'doctor-rohan': 'malik',
  'mechanic-jo': 'mei',
  'elder-ngozi': 'june',
  'sergeant-vega': 'amara',
};
const speakers = {
  mechanic: crew['ground-crew-felix'],
  mara: crew['merchant-mara'],
  doc: crew['doctor-rohan'],
  eli: crew['station-pilot'],
  jo: crew['mechanic-jo'],
  vega: crew['sergeant-vega'],
  guest: crew.sarah,
  ada: crew['elder-ngozi'],
  nia: crew.nia,
  fitter: 'elena',
  suri: 'dispatch',
  niko: 'kenji',
  imani: 'chief',
  teo: 'arun',
  june: 'rigger',
  lev: 'arthur',
  iona: 'freya',
  pei: 'scales',
  cal: 'bruno',
  nima: 'zuri',
  chief: 'foreman',
  sun: 'elena',
  amal: 'baker',
  ines: 'leila',
  tomas: 'nico',
  ren: 'welder',
  vera: 'supervisor',
};
// Match the recurring speakers to their own cuts, pigments and facial proportions.
const portraits = {
  nia: {
    ...faces.elena,
    style: 'knot',
    skin: 0xad7050,
    hair: 0x312225,
    brows: 0x402921,
    width: 2,
    cheek: 4,
    chin: -2,
    aperture: 0.96,
  },
  baker: {
    ...faces.elena,
    skin: 0xc5855d,
    style: 'knot',
    hair: 0x462019,
    brows: 0x331e17,
    volume: 4,
    jaw: 2,
    aperture: 1.08,
  },
  rigger: { ...faces.mei, style: 'buzz', hair: 0x241c22, thickness: 1.24, jaw: 3, cheek: 2 },
  scales: { ...faces.mei, style: 'sweep', width: 1, cheek: 4, skin: 0xd99a73, hair: 0x582a26 },
  chief: { ...faces.amara, style: 'knot', volume: 4, width: 0, lips: 1.22, hair: 0x281714 },
  foreman: { ...faces.dante, style: 'receding', width: 5, jaw: 4, weather: 1, hair: 0x59483c },
  welder: { ...faces.zuri, style: 'crop', hair: 0x713d2d, volume: 5, jaw: 3 },
  supervisor: { ...faces.elena, style: 'part', hair: 0x814633, cheek: 2, chin: 2, width: 3 },
  dispatch: {
    ...faces.june,
    skin: 0x884f37,
    brows: 0x352523,
    hair: 0x968574,
    style: 'knot',
    width: 4,
    cheek: 2,
    jaw: -2,
    aperture: 0.97,
    neck: 2,
    volume: 5,
  },
};
const men = ['kenji', 'dante', 'malik', 'arun', 'arthur', 'bruno', 'rowan', 'nico'];
const women = ['amara', 'mei', 'elena', 'freya', 'iris', 'zuri', 'paloma', 'june'];
const library = new Map();

function template(id, detailed = false) {
  const key = detailed ? id + '-portrait' : id;
  if (!library.has(key)) {
    const head = new T.Group(),
      neck = new T.Group(),
      face = portraits[id] ?? faces[id];
    nearbyFace(head, neck, face, detailed);
    const skull = head.children[0],
      throat = neck.children[0];
    // Soft bounce from the deck, with a shoulder on bright light from shop
    // signs. Keep the incident hue and the original cornea shader.
    const material = skull.material,
      compile = material.onBeforeCompile;
    material.customProgramCacheKey = () => (detailed ? 'long-night-speaker' : 'long-night-civilian');
    material.onBeforeCompile = (shader) => {
      compile(shader);
      if (detailed) {
        shader.uniforms.age = { value: face.weather };
        shader.uniforms.curls = { value: face.style === 'coils' ? 1 : 0 };
        shader.vertexShader =
          'varying vec3 rest;\n' +
          shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrest=position;');
        shader.fragmentShader =
          'varying vec3 rest; uniform float age, curls;\n' +
          shader.fragmentShader.replace(
            '#include <roughnessmap_fragment>',
            `
            #include <roughnessmap_fragment>
            if (lid.z < -1.5) {
              float a = lid.x * 335. + 2.6*sin(lid.y*7. + lid.x*8.);
              float locks = sin(rest.x*.72+sin(rest.z*.6)+rest.y*.45);
              float strands = .19*sin(a) + .15*cos(.41*a) + .09*sin(2.27*a);
              float curl = sin(rest.y*.42+locks*1.6)*cos(rest.z*.29+rest.x*.42+locks);
              diffuseColor.rgb *= 1. + mix(strands, .32*curl+.12*locks,curls);
              roughnessFactor = .81;
            } else if (lid.z < -.5) {
              vec2 q = vec2(abs(rest.x),rest.y);
              float socket = length((q-vec2(31.,3.))/vec2(24.,14.));
              float eyes = 1.-smoothstep(.5,1.28,socket);
              float fold = abs(q.y + 11. + .005*(q.x-30.)*(q.x-30.));
              float weather = (1.-smoothstep(.45,2.,fold))*smoothstep(14.,26.,q.x)*(1.-smoothstep(40.,52.,q.x));
              float cheek = 1.-smoothstep(4.,26.,length(q-vec2(40.,-23.)));
              float grain = fract(sin(dot(floor(rest.xy), vec2(12.99,78.23)))*43758.55)-.5;
              diffuseColor.rgb *= vec3(1.,1.-.12*cheek,1.-.10*cheek) *
                (1.-.31*eyes-.31*age*weather+.085*grain);
              roughnessFactor = .8;
            }
          `,
          );
      }
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `
        #include <lights_fragment_end>
        vec3 key = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
        vec3 intensity = key / max(diffuseColor.rgb, vec3(.002));
        reflectedLight.directDiffuse = key * (1.13 / (.88 + .28 * intensity));
        reflectedLight.indirectDiffuse = diffuseColor.rgb * vec3(.21,.19,.18);
      `,
      );
    };
    const skin = new T.MeshStandardMaterial({ color: face.skin, roughness: 0.8 });
    skin.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `
        #include <lights_fragment_end>
        vec3 light = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
        reflectedLight.directDiffuse = light * (.83 / (.88 + .31 * light / max(diffuseColor.rgb,vec3(.002))));
        reflectedLight.indirectDiffuse = diffuseColor.rgb * .13;
      `,
      );
    };
    throat.material = skin;
    library.set(key, { skull, throat, skin });
  }
  return library.get(key);
}

// Generate extra faces while loading the watch, before the first crowded
// scene. Leave the browser a chance to paint between different sculpts.
export async function prepareResidents() {
  for (const id of [...men, ...women]) {
    if (!library.has(id)) {
      await globalThis.scheduler?.yield?.();
      template(id);
    }
  }
}

function mount(body, rig, joint, origin, source, name) {
  const bone = body.getObjectByName('mixamorig' + joint),
    mesh = source.clone();
  mesh.name = name;
  mesh.matrixAutoUpdate = false;
  mesh.matrix
    .copy(rig.boneInverses[rig.bones.indexOf(bone)])
    .multiply(new T.Matrix4().makeTranslation(...origin.toArray()))
    .scale(new T.Vector3(0.001, 0.001, 0.001));
  bone.add(mesh);
  return mesh;
}

function expression(mesh, seed) {
  const weights = mesh.morphTargetInfluences;
  let time = seed * 3.731;
  return (action, dt, near = true) => {
    time += dt;
    const beat = time % (3.1 + (seed % 7) * 0.27);
    const talk = near && (action === 'talk' || action === 'speak');
    const voice = talk ? Math.max(0, Math.sin(time * 3.8) + 0.58) * (0.22 + 0.14 * Math.sin(time * 22)) : 0;
    weights[0] = voice;
    weights[1] = voice * (0.4 + 0.34 * Math.sin(time * 11));
    weights[2] = talk ? 0.13 : 0;
    weights[3] = action === 'sleep' ? 1 : near ? Math.max(0, 1 - Math.abs(beat - 0.11) * 10) : 0;
  };
}

export function fitCivilian(body, model) {
  const id = crew[model];
  if (!id) return;
  const { skull, throat, skin } = template(id, true);
  const palette = {
    nia: { coverall: 0xc35b2b },
    'ground-crew-felix': { coverall: 0x355469, hi_vis_vest: 0xe39732 },
    'station-pilot': { coverall: 0x486681 },
    'mechanic-jo': { coverall: 0x377776 },
    'merchant-mara': { shirt_loose: 0xe6d5af, apron: 0x995330 },
    'doctor-rohan': { lab_coat: 0xe3e8e2 },
    sarah: { jacket: 0x45736e },
    'elder-ngozi': { shirt_long: 0x7d515b },
  };
  const eyes = body.getObjectByName('Eyes_2');
  const origin = new T.Box3()
    .setFromBufferAttribute(eyes.geometry.attributes.position)
    .getCenter(new T.Vector3());
  const rig = eyes.skeleton;
  const discard = [],
    exposed = [];
  body.traverse((m) => {
    if (!m.isMesh) return;
    const name = m.material.name;
    if (name.startsWith('cloth_')) m.material = m.material.clone();
    tailor(
      m,
      ['ground-crew-felix', 'merchant-mara'].includes(model) ? 'SELENE' : 'KESTREL',
      palette[model]?.[m.name],
    );
    if (
      /^(eye_|face_|cloth_(hair_|headset|glasses|bandana)|skin_head$|skin_neck$)/.test(name) ||
      /^(quiver_strap|book_|hand_radio_|satchel_|coverall_zip|hi_vis_vest_bands)/.test(m.name)
    )
      discard.push(m);
    else if (/^skin_/.test(name) && m.isSkinnedMesh) {
      const g = m.geometry;
      g.computeBoundingBox();
      // Some outfits split the cranium across several skin_kit materials.
      if (g.boundingBox.min.y > origin.y - 0.1) discard.push(m);
      else if (model !== 'sergeant-vega' || !name.startsWith('skin_joints')) exposed.push(m);
    }
  });
  for (const m of discard) m.removeFromParent();
  if (exposed.length) {
    // The untextured hands and neckline share these bind-space attributes.
    const first = exposed[0];
    for (const m of exposed) {
      // Keep fragments of the original shoulders inside the closed jacket.
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        if (Math.abs(p.getX(i)) < 0.14 && model !== 'merchant-mara')
          p.setY(i, Math.min(p.getY(i), origin.y - 0.18));
        if (model === 'merchant-mara' && p.getY(i) < 1.11 && Math.abs(p.getX(i)) < 0.16)
          p.setZ(i, Math.min(0.1, p.getZ(i)));
      }
      m.material = skin;
      m.skeleton = rig;
      m.name = 'Civilian skin';
    }
    if (exposed.length > 1) {
      first.geometry = mergeGeometries(exposed.map((m) => m.geometry));
      for (const m of exposed.slice(1)) m.removeFromParent();
    }
  }
  if (model !== 'merchant-mara') {
    const collar = uniformCollar(
      model === 'doctor-rohan' || model === 'station-pilot' || model === 'ground-crew-felix',
    );
    mount(body, rig, 'Spine2', origin, collar, 'Duty collar');
  }
  const head = mount(body, rig, 'Head', origin, skull, 'Civilian face');
  mount(body, rig, 'Neck', origin, throat, 'Civilian neck');
  if (model === 'elder-ngozi') head.add(spectacles());
  return expression(head, Object.keys(crew).indexOf(model));
}

export function residentFace(body, role, index, key) {
  const pool = [0, 1, 4].includes(role) ? men : women;
  const id = speakers[key] ?? pool[(index * 3 + role + Math.floor(index / 7)) % pool.length];
  const { skull, throat, skin } = template(id, !!key);
  const head = body.getObjectByName('Civilian face');
  const neck = body.getObjectByName('Civilian neck');
  head.geometry = skull.geometry;
  head.material = skull.material;
  neck.geometry = throat.geometry;
  neck.material = throat.material;
  const glasses = head.getObjectByName('Frames');
  if (glasses) glasses.visible = id === 'dispatch' || id === 'june' || id === 'leila';
  const hands = body.getObjectByName('Civilian skin');
  if (hands) hands.material = skin;
  return expression(head, index);
}

// Split ribbed stand collar in the same bind frame as the sculpt. The
// underside flares over the original garment's uneven neckline.
const collars = new Map();
function uniformCollar(wide) {
  if (collars.has(wide)) return collars.get(wide);
  const rim = [
    [52, -180],
    [54, -118],
    [65, -119],
    [68, -122],
    [68, -126],
    [69, -128],
    [83, -133],
    [103, -148],
    [112, -158],
    [82, -182],
    [52, -180],
  ];
  const shape = new T.LatheGeometry(
    rim.map(([r, y]) => new T.Vector2(r + (wide ? 6 : 0), y - (wide ? 0 : 8))),
    32,
  );
  shape.scale(1, 1, 0.77).translate(0, 0, -102);
  const trim = [
    0x171d26, 0x272f38, 0x4a5563, 0x202833, 0xd88c49, 0x192330, 0x303c48, 0x1d242f, 0x242b32, 0x242b32,
    0x171d26,
  ];
  const colors = [];
  for (let i = 0; i < shape.attributes.position.count; i++)
    colors.push(...new T.Color(trim[i % trim.length]).toArray());
  shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const mesh = new T.Mesh(
    shape,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, side: T.DoubleSide }),
  );
  collars.set(wide, mesh);
  return mesh;
}

let frames;
function spectacles() {
  if (!frames) {
    const parts = [new T.BoxGeometry(16, 3, 3).translate(0, 3, 18)];
    for (const side of [-1, 1]) {
      parts.push(
        new T.TorusGeometry(24, 1.45, 5, 24)
          .scale(1, 0.75, 1)
          .rotateY(side * 0.19)
          .translate(side * 31, 0, 14),
      );
      parts.push(new T.BoxGeometry(18, 4, 4).translate(side * 63, 3, 9));
      parts.push(new T.BoxGeometry(3, 4, 100).translate(side * 71, 3, -40));
    }
    frames = new T.Mesh(
      mergeGeometries(parts),
      new T.MeshStandardMaterial({ color: 0x775037, metalness: 0.28, roughness: 0.38 }),
    );
    frames.name = 'Frames';
  }
  return frames.clone();
}

// Keep the casting used for the conversation and the walk-up identical.
export function speakerIdentity(id) {
  const key = speakers[id];
  return portraits[key] ?? faces[key];
}
