import { expedition, inDistrict, fieldSites } from './expeditions.js';
import {
  makeHuntNavigator,
  openCrossing,
  originalDepth,
  confine,
  forks,
  spur,
  trailDistance,
  trailEdge,
} from './trails.js';
import { fork, roadAt, distanceAlong, roadLength, roadPoint, verge, townBound } from './roads.js';
import * as T from 'three';
import { createGrass } from '../elements/grass.js';
import { loadHeightmap } from '../elements/terrain.js';
import { Builder, loadModel } from '../medieval/models.js';
import { loadTemplate, instantiate, makeItem, SOCKETS } from '../medieval/rig.js';
import { areas, quests, shops, path, length, items, questActive } from './data.js';

export const canvas = document.querySelector('#scene');
const renderer = new T.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(39, 1, 0.1, 85);
const rim = new T.DirectionalLight(0xaccfff, 1.3);
rim.position.set(3, 2, -6);
scene.add(rim);
const sun = new T.DirectionalLight(),
  sky = new T.HemisphereLight(),
  fill = new T.DirectionalLight(0xffecd4, 1);
fill.position.set(2, 6, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.1, far: 60 });
sun.shadow.normalBias = 0.027;
sun.shadow.bias = -0.00025;
scene.add(sun, sun.target, sky, fill);
const V = T.Vector3,
  pi = Math.PI;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// Shorter than the dash so a dash begun on gold still covers impact.
export const goldWindow = 0.22;
export let imminentDanger = false;
const districts = new Map();
const places = [],
  solids = [],
  effects = [],
  rigs = [],
  owned = new Set();
let sails;
let root,
  ground,
  hmap,
  zone,
  hero,
  aura,
  focusMark,
  weather,
  clock = 0,
  focus = new V(),
  zoom = 0.96,
  grass;
export let huntRoute;
export let cameraYaw = Math.PI;
const cameraObstacles = [];
const sight = new T.Raycaster(),
  aimPoint = new V(),
  sightVector = new V(),
  intersection = new V();
let cameraFraction = 1,
  lastCameraTime = 0;

const own = (o) => (owned.add(o), o);
function texture(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.translate(256, 256);
  draw(g);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
const soft = texture((g) => {
  const d = g.createRadialGradient(0, 0, 0, 0, 0, 256);
  for (const [k, a] of [
    [0, 1],
    [0.16, 0.63],
    [0.55, 0.18],
    [1, 0],
  ])
    d.addColorStop(k, 'rgba(255,255,255,' + a + ')');
  g.fillStyle = d;
  g.fillRect(-256, -256, 512, 512);
});
// Four separated points mark the target's feet. Leave the middle and
// most of the rim open so area warnings stay visible underneath.
const focusPoints = texture((g) => {
  g.strokeStyle = '#2a160d';
  g.lineWidth = 8;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.moveTo(0, 134);
    g.lineTo(-38, 212);
    g.lineTo(0, 198);
    g.lineTo(38, 212);
    g.closePath();
    g.stroke();
    g.fillStyle = '#ffcc59';
    g.fill();
    g.beginPath();
    g.moveTo(0, 138);
    g.lineTo(-34, 208);
    g.lineTo(0, 197);
    g.fillStyle = '#fff8d8';
    g.fill();
    g.rotate(pi / 2);
  }
});
const rune = texture((g) => {
  g.strokeStyle = g.fillStyle = g.shadowColor = 'white';
  g.shadowBlur = 7;
  for (const r of [194, 202, 224]) {
    g.lineWidth = r === 202 ? 4 : 2;
    g.beginPath();
    g.arc(0, 0, r, 0, 2 * pi);
    g.stroke();
  }
  for (let i = 0; i < 48; i++) {
    g.rotate(pi / 24);
    g.fillRect(-1, 205, 2, 14);
    if (i % 6 === 0) {
      g.beginPath();
      g.moveTo(0, 248);
      g.lineTo(6, 208);
      g.lineTo(0, 173);
      g.lineTo(-6, 208);
      g.fill();
      g.fillRect(-16, 211, 32, 3);
    }
  }
});
const warning = texture((g) => {
  g.drawImage(rune.image, -256, -256);
  const d = g.createRadialGradient(0, 0, 0, 0, 0, 224);
  d.addColorStop(0, '#ffffff14');
  d.addColorStop(0.77, '#ffffff2b');
  d.addColorStop(1, '#ffffff85');
  g.fillStyle = d;
  g.beginPath();
  g.arc(0, 0, 223, 0, 2 * pi);
  g.fill();
});
// Dark glass behind the engraving keeps the runes legible against snow and fire.
const portal = texture((g) => {
  const d = g.createRadialGradient(0, 0, 0, 0, 0, 244);
  for (const [r, c] of [
    [0, '#fff'],
    [0.17, '#768fa2'],
    [0.68, '#152234'],
    [0.92, '#070d19'],
    [1, '#15223400'],
  ])
    d.addColorStop(r, c);
  g.fillStyle = d;
  g.fillRect(-256, -256, 512, 512);
  g.strokeStyle = '#c3ecff56';
  g.shadowColor = 'white';
  g.shadowBlur = 10;
  for (let i = 0; i < 16; i++) {
    g.rotate(pi / 8);
    g.lineWidth = i % 2 ? 1 : 3;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(125, 25, 104, -129, 0, -172);
    g.stroke();
  }
  g.drawImage(rune.image, -256, -256);
});
// Leaded panes with a rose above three lancets.
const glass = texture((g) => {
  g.scale(1.72, 1);
  g.fillStyle = '#101c39';
  g.fillRect(-160, -256, 320, 512);
  g.lineWidth = 4;
  g.strokeStyle = '#ffdf9a';
  for (const x of [-80, 0, 80]) {
    g.save();
    g.beginPath();
    g.moveTo(x - 34, 232);
    g.lineTo(x - 34, 26);
    g.quadraticCurveTo(x - 34, -4, x, -38);
    g.quadraticCurveTo(x + 34, -4, x + 34, 26);
    g.lineTo(x + 34, 232);
    g.closePath();
    g.stroke();
    g.clip();
    g.translate(x, 90);
    g.rotate(pi / 4);
    for (let i = -6; i <= 6; i++)
      for (let j = -6; j <= 6; j++) {
        g.fillStyle = ['#549bdc', '#3063ab', '#80ede9', '#8567ba'][Math.abs(i * 7 + j * 3) % 4];
        if (i === j) g.fillStyle = i % 3 ? '#d3f9ff' : '#ffbf64';
        g.fillRect(i * 26 - 12, j * 26 - 12, 23, 23);
      }
    g.restore();
  }
  g.translate(0, -137);
  g.beginPath();
  g.arc(0, 0, 91, 0, 2 * pi);
  g.stroke();
  for (let i = 0; i < 12; i++) {
    g.rotate(pi / 6);
    g.fillStyle = i % 2 ? '#7be4ff' : '#cfa1ef';
    g.beginPath();
    g.moveTo(0, 15);
    g.bezierCurveTo(-34, 99, 34, 99, 0, 15);
    g.fill();
  }
  g.fillStyle = '#fff3b5';
  g.fillRect(-9, -9, 18, 18);
});
const plane = new T.PlaneGeometry(1, 1);
const gem = new T.OctahedronGeometry(1);
const palette = [0xffbf53, 0x7df5a4, 0x6eeaff, 0xff602a, 0x54edcb];
function transparent(color, map = soft, add = true) {
  return {
    color,
    map,
    transparent: true,
    depthWrite: false,
    blending: add ? T.AdditiveBlending : T.NormalBlending,
  };
}
function disc(parent, color, size, map = soft, add = true) {
  const o = new T.Mesh(
    plane,
    own(new T.MeshBasicMaterial({ ...transparent(color, map, add), side: T.DoubleSide })),
  );
  parent.add(o);
  o.scale.setScalar(size);
  o.rotation.x = -pi / 2;
  return o;
}
function glow(parent, color, size) {
  const o = new T.Sprite(own(new T.SpriteMaterial(transparent(color))));
  parent.add(o);
  o.scale.setScalar(size);
  return o;
}
export function height(x, z) {
  const { width: w, height: h, heights: d } = hmap;
  const u = (0.5 + (zone ? x * 0.006 : 0.42 * Math.sin(x * 0.009))) * w;
  const north = zone
    ? 0.67 + (z * 0.005 * originalDepth(zone)) / length(zone)
    : 0.5 + 0.4 * Math.sin(0.44 + z * 0.009);
  const v = Math.max(0, Math.min(h - 2, north * h));
  const ix = Math.floor(u),
    iy = Math.floor(v),
    f = u - ix,
    t = v - iy,
    k = ix + w * iy;
  const n = T.MathUtils.lerp(
    T.MathUtils.lerp(d[k], d[k + 1], f),
    T.MathUtils.lerp(d[k + w], d[k + w + 1], f),
    t,
  );
  if (zone === 4) {
    const coast = T.MathUtils.smoothstep(trailDistance(4, x, z), 5.2, 8.1);
    return 1.25 + n * 1.5 + 0.22 * Math.cos(z * 0.31) - coast * 3.1;
  }
  return zone
    ? n * 5 +
        Math.sin(z * 0.22) * 0.5 +
        [0, 1.15, 2.15, 2.7][zone] * T.MathUtils.smoothstep(trailDistance(zone, x, z), 5.4, 8.2)
    : T.MathUtils.smoothstep(Math.max(-z, Math.abs(x)), 14, 34) *
        (n * 4 + 1.3 * Math.sin(x * 0.055 + z * 0.07) + 1.9 * Math.sin(z * 0.032 - x * 0.025));
}
function at(o, x, z, lift = 0) {
  o.position.set(x, height(x, z) + lift, z);
  return o;
}
function flat(o, x, z, lift = 0.06) {
  at(o, x, z, lift);
  o.quaternion.setFromUnitVectors(
    new V(0, 0, 1),
    new V(height(x - 0.5, z) - height(x + 0.5, z), 1, height(x, z - 0.5) - height(x, z + 0.5)).normalize(),
  );
}
// Project a stone grain in three directions so library props with palette UVs
// keep metre-scale surface detail even on steep faces.
let grain;
function patina(o) {
  o.traverse((n) => {
    if (!n.isMesh) return;
    for (const mat of [].concat(n.material)) {
      if (mat.userData.grain) continue;
      mat.userData.grain = true;
      mat.onBeforeCompile = (s) => {
        s.uniforms.grain = { value: grain };
        s.vertexShader =
          'varying vec3 surface; varying vec3 axis;\n' +
          s.vertexShader.replace(
            '#include <begin_vertex>',
            `
 #include <begin_vertex>
 surface=(modelMatrix*vec4(position,1.)).xyz;
 axis=normalize(mat3(modelMatrix)*normal);
 `,
          );
        s.fragmentShader =
          'uniform sampler2D grain;varying vec3 surface;varying vec3 axis;\n' +
          s.fragmentShader.replace(
            '#include <color_fragment>',
            `
 #include <color_fragment>
 vec3 p=surface*.31;
 vec3 w=pow(abs(axis),vec3(4.));
 float value=dot(vec3(texture2D(grain,p.yz).g,texture2D(grain,p.xz).g,texture2D(grain,p.xy).g),w)/max(.01,w.x+w.y+w.z);
 diffuseColor.rgb*=clamp(.16+value*8.,.2,1.28);
 `,
          );
      };
    }
  });
}
// Round the Sunscar cliffs into traversable slopes before both mesh and
// contact queries sample them. Three separable box passes approximate a blur.
function soften(map, r) {
  const { width: w, height: h, heights: a } = map,
    b = new Float32Array(a.length);
  function line(src, dst, start, stride, n) {
    const at = (i) => src[start + stride * Math.max(0, Math.min(n - 1, i))];
    let sum = 0;
    for (let i = -r; i <= r; i++) sum += at(i);
    for (let j = 0; j < n; j++) {
      dst[start + j * stride] = sum / (2 * r + 1);
      sum += at(j + r + 1) - at(j - r);
    }
  }
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < h; i++) line(a, b, w * i, 1, w);
    for (let i = 0; i < w; i++) line(b, a, i, w, h);
  }
}
function terrain(atlas) {
  function patch(cx, cz) {
    const geo = own(
      zone
        ? new T.PlaneGeometry(100, length(zone) + 52, 190, (length(zone) + 52) * 2)
        : new T.PlaneGeometry(48, 48, 64, 64),
    );
    const edges = [];
    geo.rotateX(-pi / 2);
    geo.translate(cx, 0, cz);
    const p = geo.attributes.position,
      uv = geo.attributes.uv,
      colors = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        side = zone ? trailDistance(zone, x, z) : verge(x, z);
      edges.push(side);
      p.setY(i, height(x, z));
      uv.setXY(i, x / 4 + 0.017 * Math.sin(z * 1.3), z / 4 + 0.023 * Math.sin(x * 0.95));
      const light =
        (0.7 + 0.16 * Math.sin(x * 0.6 + z * 0.37) + 0.12 * Math.cos(z * 0.9)) *
        (1 - 0.54 * T.MathUtils.smoothstep(side, 3, 9));
      const north = !zone ? T.MathUtils.smoothstep(-z, 42, 116) : 0;
      const east = !zone ? T.MathUtils.smoothstep(x, 18, 92) : 0;
      colors.push(
        light * (1 + east * 0.38 - north * 0.12),
        light * (1 - east * 0.23 + north * 0.15),
        light * (1 + north * 0.55 - east * 0.34),
      );
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.setAttribute('roadSide', new T.Float32BufferAttribute(edges, 1));
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, mat);
    mesh.receiveShadow = true;
    ground.add(mesh);
  }
  const tile = (i) => {
    const t = own(
      texture((g) => {
        const n = atlas.width / 2;
        g.drawImage(atlas, (i % 2) * n + 3, (i >> 1) * n + 3, n - 6, n - 6, -256, -256, 512, 512);
      }),
    );
    t.wrapS = t.wrapT = T.MirroredRepeatWrapping;
    t.anisotropy = 4;
    return t;
  };
  if (!grain) {
    grain = tile(3);
    owned.delete(grain);
  }
  const map = tile(zone === 4 ? 0 : zone);
  const mat = own(new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.032, vertexColors: true }));
  if (zone === 2 || zone === 3) {
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'attribute float roadSide; varying float trailEdge;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n trailEdge=roadSide;',
        );
      shader.fragmentShader =
        'varying float trailEdge;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        #include <map_fragment>
        float shoulder = smoothstep(4.1, 6.2, trailEdge + .5 * sin(vMapUv.y * 7.));
        diffuseColor.rgb *= mix(vec3(1.), ${zone === 2 ? 'vec3(.54,.72,.86)' : 'vec3(.70,.44,.38)'}, shoulder);
        `,
        );
    };
  }
  if (zone === 4) {
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'attribute float roadSide; varying vec3 abbeyFloor;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          abbeyFloor = vec3(position.x, -position.z, roadSide);`,
        );
      shader.fragmentShader =
        'varying vec3 abbeyFloor;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
          #include <map_fragment>
          float inland = abbeyFloor.y;
          float side = abbeyFloor.z;
          vec3 cobble = diffuseColor.rgb;
          float grain = dot(cobble, vec3(.30, .59, .11));
          float grit = texture2D(map, vMapUv * .23).g;

          // Pale shell deposits collect in pockets along the exposed reef.
          float salt = smoothstep(.03, .20, grit + .035 * sin(inland + side));
          vec3 reef = mix(cobble, vec3(.36, .32, .23) * (.38 + 2.6 * grain), salt * .82);

          // Two borders follow the bend of the aisle. Each ochre lozenge
          // sits inside a jade one, with narrow limestone fillets on either side.
          float border = abs(side - 2.18);
          float lozenge = border / .57 + abs(fract(inland / 1.65) - .5) * 2.;
          float wear = smoothstep(.018, .10, grain);
          vec3 slate = mix(cobble, vec3(.12, .20, .21) * (.40 + grain * 3.), .72);
          vec3 inlay = mix(vec3(.065, .12, .14), vec3(.13, .38, .34),
                           1. - smoothstep(.83, .93, lozenge));
          inlay = mix(inlay, vec3(.48, .32, .145), 1. - smoothstep(.34, .42, lozenge));
          inlay = mix(inlay, vec3(.46, .42, .30), smoothstep(.57, .60, border));
          slate = mix(slate, inlay * (.32 + grain * 3.), wear * (1. - smoothstep(.65, .69, border)));
          vec3 paving = mix(reef, slate, smoothstep(33., 41., inland + 5. * grit));

          // The same pavement disappears under pockets of standing water in the choir.
          float hollow = .55 * sin(inland * .62 + abbeyFloor.x * .83)
                       + .40 * cos(inland * .29 - abbeyFloor.x * 1.4) + 1.8 * grit;
          float wet = smoothstep(-.38, .13, hollow) * smoothstep(68., 77., inland);
          float ripple = sin(inland * 14. + 2.4 * sin(abbeyFloor.x * 1.9) + 8. * grit);
          // Silt settles between the inlaid borders. Keep the pale stone bed
          // visible through shallow water; the flanks retain the deeper jade.
          float aisle = 1. - smoothstep(1.28, 1.62, side + .10 * sin(inland * .73));
          vec3 limestone = vec3(.39, .30, .19) * (.46 + 2.2 * grain);
          vec3 bed = mix(paving, limestone, aisle * smoothstep(68., 77., inland));
          vec3 pool = mix(paving * vec3(.39, .64, .69) + vec3(.022, .075, .092),
                          limestone * .84 + vec3(.019, .029, .032), aisle);
          pool += vec3(.075, .105, .10) * smoothstep(.74, .99, ripple) * smoothstep(.10, .30, grit);
          diffuseColor.rgb = mix(bed, pool, wet);`,
        );
    };
  }
  if (zone < 2) {
    const other = tile(1 - zone);
    const frost = !zone && tile(2);
    mat.customProgramCacheKey = () => String(zone);
    mat.onBeforeCompile = (s) => {
      s.uniforms.other = { value: other };
      if (frost) {
        s.uniforms.frost = { value: frost };
        s.uniforms.ash = { value: grain };
      }
      s.vertexShader =
        'attribute float roadSide; varying float trackSide;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n trackSide=roadSide;');
      s.fragmentShader =
        'varying float trackSide; uniform sampler2D other, frost, ash;\n' +
        s.fragmentShader.replace(
          '#include <map_fragment>',
          `
 vec2 p = vMapUv * 4.;
 float edge = ${zone ? '1.-smoothstep(0.5,2.,abs(p.x-3.*sin(.105*p.y))+.35*cos(3.*p.y))' : 'smoothstep(1.5,2.8,trackSide+.13*sin(p.x*4.+p.y*3.))'};
 vec4 bank = texture2D(other,vMapUv*1.13);
 ${
   frost
     ? `
 if (p.y < -49.) bank = mix(bank, texture2D(frost,vMapUv), smoothstep(49.,85.,-p.y));
 if (p.x > 25.) bank = mix(bank, texture2D(ash,vMapUv), smoothstep(25.,61.,p.x));
 // The diagonal road runs through coastal shingle and salt grass.
 float north=${fork.z.toFixed(1)}-p.y;
 float along=(p.x+north)*.7071;
 float across=abs((p.x-north)*.7071);
 float marsh=smoothstep(11.,30.,along)*(1.-smoothstep(12.,22.,across));
 vec4 shingle=mix(texture2D(map,vMapUv*1.62),texture2D(other,vMapUv*.87),.47+.16*cos(p.y*.8+p.x*.6));
 bank=mix(bank,shingle*vec4(.66,.93,.91,1.),marsh);
 `
     : ''
 }
 diffuseColor *= mix(texture2D(map,vMapUv),bank,edge*${zone ? '.64' : '1.'});`,
        );
    };
  }
  ground = new T.Group();
  if (zone) patch(0, -length(zone) / 2);
  else {
    patch(0, 24);
    patch(0, -24);
    for (let i = 1; i <= Math.ceil(roadLength / 48); i++) {
      patch(-i * 48, -24);
      patch(i * 48, -24);
      patch(0, -24 - i * 48);
    }
  }
  if (!zone)
    for (const [x, z] of [
      [48, -72],
      [48, -120],
      [96, -72],
      [96, -120],
    ])
      patch(x, z);
  root.add(ground);
}

export function bound(p) {
  if (!zone) townBound(p);
  else confine(zone, p);
  for (const s of solids) {
    const dx = p.x - s.x,
      dz = p.z - s.z;
    if (s.w) {
      if (Math.abs(dx) < s.w && Math.abs(dz) < s.d) {
        if (s.w - Math.abs(dx) < s.d - Math.abs(dz)) p.x = s.x + Math.sign(dx || 1) * s.w;
        else p.z = s.z + Math.sign(dz || 1) * s.d;
      }
    } else {
      const d = Math.hypot(dx, dz);
      if (d < s.r) {
        p.x = s.x + (d ? dx / d : 1) * s.r;
        p.z = s.z + (d ? dz / d : 0) * s.r;
      }
    }
  }
}
// Woven shop carpets and hanging heraldry share the town's eight-point seal.
function tapestry(x, z, index, side) {
  const cloth = own(
    texture((g) => {
      g.fillStyle = ['#702324', '#193e60', '#285246', '#462551', '#913722'][index];
      g.fillRect(-256, -256, 512, 512);
      g.fillStyle = g.strokeStyle = '#d7ac68';
      for (const r of [213, 222, 243]) {
        g.lineWidth = r === 222 ? 7 : 2;
        g.strokeRect(-r, -r, r * 2, r * 2);
      }
      for (let i = 0; i < 8; i++) {
        g.rotate(pi / 4);
        g.beginPath();
        g.moveTo(0, 173);
        g.lineTo(21, 52);
        g.lineTo(0, 28);
        g.lineTo(-21, 52);
        g.fill();
      }
      for (const r of [29, 51, 105, 111]) {
        g.beginPath();
        g.arc(0, 0, r, 0, 2 * pi);
        g.stroke();
      }
      for (let y = -256; y < 256; y += 4) {
        g.fillStyle = '#0003';
        g.fillRect(-256, y, 512, 1);
      }
    }),
  );
  const mat = own(new T.MeshStandardMaterial({ map: cloth, side: T.DoubleSide }));
  const carpet = at(new T.Mesh(plane, mat), x, z, 0.022);
  carpet.rotation.x = -pi / 2;
  carpet.scale.set(3.3, 2.68, 1);
  carpet.receiveShadow = true;
  root.add(carpet);
  const flag = at(new T.Mesh(plane, mat), x + side * 0.85, z + 1.6, 1.55);
  flag.scale.set(0.73, 1.56, 1);
  flag.castShadow = true;
  root.add(flag);
}
async function dressLand(interact, state) {
  const tasks = [];
  let seed = 19 + zone + (inDistrict(state) ? 37 * (1 + expedition(state).district) : 0);
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function prop(name, x, z, h, yaw = 0, down = 0.06, r = 0) {
    if (r) solids.push({ x, z, r });
    tasks.push(
      loadModel(name).then((m) => {
        const group = at(new T.Group(), x, z, -down),
          o = m.object.clone(),
          c = m.box.getCenter(new V());
        o.position.sub(new V(c.x, m.box.min.y, c.z));
        group.add(o);
        group.name = name;
        group.scale.setScalar(h / m.size.y);
        group.rotation.y = yaw;
        patina(o);
        if (name.startsWith('Rocks/')) {
          const radius = (Math.hypot(m.size.x, m.size.z) * group.scale.x) / 2;
          const width = name.endsWith('IceRidge') || name.endsWith('BasaltColumns') ? 3.8 : 2.05;
          group.scale.x *= Math.min(1, width / radius);
          group.scale.z = group.scale.x;
        }
        let parent = root,
          list = places;
        if (!zone && (Math.abs(x) > 22 || z < -42)) {
          const cx = Math.round(x / 32) * 32,
            cz = Math.round(z / 32) * 32,
            k = cx + ',' + cz;
          if (!districts.has(k)) {
            const g = new T.Group();
            root.add(g);
            districts.set(k, { x: cx, z: cz, g, list: [] });
          }
          const chunk = districts.get(k);
          parent = chunk.g;
          list = chunk.list;
        }
        parent.add(group);
        if (h >= 2.4) cameraObstacles.push({ group, box: new T.Box3().setFromObject(group) });
        list.push({ group, x, z });
        if (h > 1 && h < 6) {
          const shade = disc(parent, 0x080713, Math.min(6, h * 2.4), soft, false);
          flat(shade, x, z, 0.044);
          shade.material.opacity = 0.76;
        }
      }),
    );
  }
  function lamp(x, z, color = 0xff952b) {
    prop('Camp/PitchBrazier', x, z, 1.2, 0, 0.065, 0.55);
    at(glow(root, color, 2), x, z, 1.2);
    const core = at(glow(root, 0xffedab, 0.6), x, z, 1.25);
    core.scale.y = 0.95;
    flat(disc(root, color, 5), x, z, 0.07);
  }
  function tidalWater(L) {
    const seaFloor = own(new T.PlaneGeometry(94, L + 44, 78, L + 44));
    const positions = seaFloor.attributes.position;
    const depths = new Float32Array(positions.count);
    for (let i = 0; i < depths.length; i++)
      depths[i] = 0.69 - height(positions.getX(i), -L / 2 - positions.getY(i));
    seaFloor.setAttribute('depth', new T.BufferAttribute(depths, 1));
    const sea = new T.Mesh(
      seaFloor,
      own(
        new T.ShaderMaterial({
          uniforms: { time: { value: 0 } },
          vertexShader: `
        attribute float depth;
        varying float waterDepth;
        varying vec2 coast;
        void main(){
          vec4 p=modelMatrix*vec4(position,1.);
          coast=p.xz;
          waterDepth=depth;
          gl_Position=projectionMatrix*viewMatrix*p;
        }`,
          fragmentShader: `
        varying vec2 coast;
        varying float waterDepth;
        uniform float time;
        float hash(vec2 p) {
          vec3 k = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
          k += dot(k,k.yzx+33.33);
          return fract((k.x+k.y)*k.z);
        }
        float noise(vec2 p) {
          vec2 cell=floor(p), f=fract(p);
          f=f*f*(3.-2.*f);
          return mix(mix(hash(cell),hash(cell+vec2(1,0)),f.x),
                     mix(hash(cell+vec2(0,1)),hash(cell+vec2(1)),f.x),f.y);
        }
        void main(){
          vec2 drift=vec2(.10,-.08)*time;
          float eddy=noise(coast*.31+drift);
          float pool=noise(coast*vec2(.27,.14)-drift*.36);
          float wrinkle=noise(coast*vec2(1.1,3.1)+vec2(eddy*2.,time*.48));
          float shallows=1.-smoothstep(.08,1.6,waterDepth);
          vec3 col=mix(vec3(.022,.073,.091),vec3(.050,.24,.23),.32*pool+.68*shallows);
          float skyGlow=smoothstep(.38,.83,pool)*smoothstep(.38,.83,eddy);
          col+=vec3(.075,.051,.045)*skyGlow;
          col+=vec3(.19,.16,.11)*smoothstep(.67,.91,wrinkle)*(.15+.85*skyGlow);
          float rim=1.-smoothstep(.04,.22,abs(waterDepth-(.11+.13*eddy)));
          col+=vec3(.25,.36,.31)*rim*smoothstep(.29,.66,wrinkle);
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`,
        }),
      ),
    );
    sea.rotation.x = -pi / 2;
    sea.position.set(0, 0.69, -L / 2);
    sea.onBeforeRender = () => {
      sea.material.uniforms.time.value = clock;
    };
    root.add(sea);
  }
  function gate(x, z, i) {
    prop('Ruins/CarvedArch', x, z, 4.6, 0, 0.18);
    const c = palette[i];
    const ring = at(disc(root, c, 2.55, i ? portal : rune, !i), x, z, 1.46);
    ring.rotation.x = 0;
    if (i) {
      ring.renderOrder = 1;
      ring.material.color.lerp(new T.Color(0xffffff), 0.24);
      ring.onBeforeRender = () => {
        ring.rotation.z = clock * 0.18;
      };
      places.push({ group: ring, x, z });
    }
    at(glow(root, c, 3.2), x, z, 1.45);
    flat(disc(root, c, 5), x, z);
    interact.push({ x, z: z + (zone && z > 0 ? -1 : 1), dest: i, name: areas[i], ring });
  }
  // Light the road landmarks from behind the iron and stone.
  function backlight(x, z, color, size) {
    const haze = at(disc(root, color, size), x, z, size * 0.31);
    haze.rotation.x = 0;
    haze.scale.y *= 0.62;
    haze.material.fog = false;
    flat(disc(root, color, Math.min(4, size)), x, z + 1, 0.09);
  }
  function memorial(x, z) {
    prop('Ruins/RootArch', x, z - 1, 5.3, 0, 0.5);
    prop('Ruins/GraveCross', x, z, 3.35, pi);
    backlight(x, z - 1.6, 0x57dca1, 6);
    for (const side of [-1, 1]) {
      const a = x + side * 1.06;
      prop('Camp/CandleStand', a, z + 0.32, 1.32);
      at(glow(root, 0xffac46, 1.4), a, z + 0.32, 1.2);
      prop('Trees/DeadTree', x + side * 4.75, z - 4.8, 8 + side, side, 0.4);
      prop('Barriers/CrookedIronFence', x + side * 4.2, z - 0.5, 1.7, side * 0.13, 0.22);
      prop('Ruins/GravestoneRound', x + side * 3.1, z + 0.4, 1.35, pi + side * 0.32);
      prop('Plants/FernClump', x + side * 2, z + 0.7, 0.88, side);
    }
  }
  function sentinel(x, z, side, h) {
    prop('Rocks/IceSpikeCluster', x + side * 1.7, z - 0.9, h + 1.6, side, 0.35);
    prop('Camp/FrozenSoldier', x, z, h, pi - side * 0.55, 0.16);
    backlight(x, z - 0.75, 0x49cbff, 5);
    prop('Rocks/SnowDrift', x, z, 0.47, pi / 2, 0.18);
  }
  function furnace(x, z) {
    prop('Ruins/CarvedArch', x, z, 5.5, 0, 0.34);
    prop('Barriers/Portcullis', x, z - 0.12, 4.75, 0, 0.26);
    backlight(x, z - 0.62, 0xff4312, 8);
    at(glow(root, 0xffbd38, 3.3), x, z - 0.44, 0.75);
    for (const side of [-1, 1]) {
      prop('Rocks/BasaltColumns', x + side * 4, z - 2.7, 7 + side, side, 0.9);
      prop('Camp/SkullFlag', x + side * 2.75, z + 0.55, 3.7, side > 0 ? 0 : pi);
      prop('Rocks/LavaVent', x + side * 2.35, z, 0.92, side, 0.18);
      at(glow(root, 0xff5714, 2.5), x + side * 2.35, z, 0.56);
    }
  }
  function structure(group, x, z) {
    root.add(at(group, x, z));
    places.push({ group, x, z });
  }
  function windowArch(x, z, h, yaw = 0, radius = 0) {
    prop('Ruins/CarvedArch', x, z, h, yaw, 0.3, radius);
    const frame = new T.Group();
    frame.rotation.y = yaw;
    const pane = new T.Mesh(plane, own(new T.MeshBasicMaterial({ map: glass, side: T.DoubleSide })));
    pane.scale.set(h * 0.48, h * 0.82, 1);
    pane.position.y = h * 0.41 - 0.3;
    frame.add(pane);
    structure(frame, x, z);
    flat(disc(root, 0x52adff, 4), x, z);
  }
  function votive(x, z, h = 1.25) {
    prop('Camp/CandleStand', x, z, h);
    at(glow(root, 0xffae45, 1.35), x, z, h - 0.1);
    flat(disc(root, 0xec8238, 1.9), x, z);
  }
  function crypt(x, z, side) {
    prop('Ruins/GraveCross', x, z - 1, 4.2, pi);
    prop('Ruins/Coffin', x, z + 0.65, 0.94, side * 0.28, 0.12);
    prop('Barriers/CrookedIronFence', x, z - 1.6, 2.35, 0, 0.26);
    backlight(x, z - 2, 0x309d80, 5);
    votive(x - side * 1.23, z);
    votive(x + side * 1.13, z + 0.8, 0.85);
  }
  // Forged links sag between stone anchors. Batch each span into one mesh.
  const iron = own(new T.MeshStandardMaterial({ color: 0x413442, metalness: 0.5, roughness: 0.34 }));
  // A small working mill on the west road. Its shared grain replaces ten
  // 2K texture uploads when the building first enters the shadow frustum.
  function mill(x, z) {
    const wall = own(new T.MeshStandardMaterial({ color: 0xc0a077 }));
    const wood = own(new T.MeshStandardMaterial({ color: 0x654031 }));
    const slate = own(new T.MeshStandardMaterial({ color: 0x493449 }));
    const lit = own(new T.MeshStandardMaterial({ color: 0xf3c97a, emissive: 0xe9913b }));
    const linen = own(new T.MeshStandardMaterial({ color: 0xe4ce99 }));
    const b = new Builder();
    b.cyl(1.43, 1.61, 1.12, wood, { y: 0.22 }, 12);
    b.cyl(0.94, 1.46, 3.54, wall, { y: 2.45 }, 12);
    for (const [r, y] of [
      [1.49, 0.77],
      [1.26, 2.36],
      [1.09, 3.64],
      [1.01, 4.08],
    ]) {
      b.cyl(r, r, 0.11, wood, { y }, 12);
    }
    b.cyl(0.78, 1.32, 0.45, slate, { y: 4.31 }, 12);
    b.cone(0.93, 0.96, slate, { y: 4.9 }, 12);
    b.box(0.75, 1.49, 0.36, wood, { y: 0.65, z: 1.39 });
    b.box(0.34, 0.4, 0.03, lit, { y: 0.96, z: 1.58 });
    b.box(0.04, 0.43, 0.04, wood, { y: 0.96, z: 1.61 });
    b.box(0.34, 0.042, 0.04, wood, { y: 1.03, z: 1.61 });
    b.cyl(0.18, 0.18, 0.98, wood, { y: 3.82, z: 1.3, rx: pi / 2 });
    const body = b.build(new T.Group()),
      r = new Builder();
    r.cyl(0.22, 0.22, 0.24, iron, { rx: pi / 2 });
    for (let j = 0; j < 4; j++) {
      const a = (j * pi) / 2;
      const pos = (x, y) => ({
        x: x * Math.cos(a) - y * Math.sin(a),
        y: x * Math.sin(a) + y * Math.cos(a),
        rz: a,
      });
      r.box(0.085, 2.33, 0.095, wood, pos(0, 1.2));
      r.box(0.47, 1.66, 0.04, linen, pos(0.26, 1.46));
      r.box(0.042, 1.72, 0.06, wood, pos(0.5, 1.46));
      for (let k = 0; k < 6; k++) r.box(0.52, 0.03, 0.065, wood, pos(0.25, 0.64 + k * 0.326));
    }
    sails = r.build(new T.Group());
    sails.position.set(0, 3.82, 1.82);
    body.add(sails);
    body.traverse((n) => {
      if (n.isMesh) own(n.geometry);
    });
    patina(body);
    structure(body, x, z);
    glow(body, 0xffbe65, 1.42).position.set(0, 0.96, 1.64);
    for (const side of [-1, 1]) prop('Trees/AutumnTree', x + side * 4.4, z - 3.4, 6 + side, side, 0.3);
  }
  function chain(x, z, side) {
    const b = new Builder(),
      link = new T.TorusGeometry(0.21, 0.053, 6, 14);
    for (let i = 0; i <= 18; i++) {
      const u = i / 18;
      b.add(link, iron, {
        x: side * u * 6,
        y: 3.6 + 5 * u * (u - 1),
        sx: 1.26,
        rx: ((i % 2) * pi) / 2,
        rz: i % 2 ? 0 : side * Math.atan((10 * u - 5) / 6),
        ry: i % 2 ? side * Math.atan((10 * u - 5) / 6) : 0,
      });
    }
    const links = b.build(new T.Group());
    own(links.children[0].geometry);
    structure(links, x, z);
    for (const a of [x, x + side * 6]) prop('Ruins/TombPillar', a, z, 6, 0, 0.4);
    prop('Barriers/Portcullis', x + side * 3, z - 0.9, 8.4, 0, 0.5);
    backlight(x + side * 3, z - 1.3, 0xff4418, 7);
  }
  function oathStone() {
    const b = new Builder();
    // Builder merges indexed cylinders and boxes, so index the jewel facets too.
    const gem = new T.OctahedronGeometry(1);
    gem.setIndex(Array.from({ length: gem.attributes.position.count }, (_, i) => i));
    const gold = own(
      new T.MeshStandardMaterial({ color: 0xf7c062, metalness: 0.57, roughness: 0.28, envMap: reflection }),
    );
    const blade = own(
      new T.MeshStandardMaterial({ color: 0xadcfea, metalness: 0.75, roughness: 0.23, envMap: reflection }),
    );
    const ruby = own(new T.MeshStandardMaterial({ color: 0x9c1521, emissive: 0x660917 }));
    b.cyl(1.16, 1.28, 0.22, iron, { y: 0.1 }, 8);
    b.cyl(0.72, 0.94, 0.64, iron, { y: 0.53 }, 8);
    for (const [r, y] of [
      [1.17, 0.21],
      [0.92, 0.32],
      [0.77, 0.81],
    ])
      b.cyl(r, r, 0.055, gold, { y }, 8);
    // A faceted blade planted in the plinth, crowned by the town's sun seal.
    b.cyl(0.22, 0.13, 1.48, blade, { y: 1.55, sz: 0.43 }, 4);
    b.cyl(0.07, 0.07, 0.56, ruby, { y: 2.6 }, 8);
    b.add(gem, gold, { y: 2.97, sx: 0.13, sy: 0.19, sz: 0.1 });
    for (const side of [-1, 1]) {
      b.box(0.55, 0.11, 0.14, gold, { x: side * 0.25, y: 2.26, rz: -side * 0.26 });
      b.add(gem, gold, { x: side * 0.53, y: 2.18, sx: 0.095, sy: 0.19, sz: 0.1 });
      // Merge the two lamp stands with the plinth's existing materials.
      const x = side * 0.9,
        z = 0.61;
      b.cyl(0.032, 0.065, 0.85, iron, { x, y: 0.57, z }, 6);
      b.cyl(0.105, 0.042, 0.1, gold, { x, y: 0.98, z }, 8);
      at(glow(root, 0xffae45, 1.35), x, z - 1, 1.08);
    }
    b.add(gem, gold, { y: 2.28, sx: 0.25, sy: 0.28, sz: 0.15 });
    b.add(gem, ruby, { y: 2.28, z: 0.14, sx: 0.11, sy: 0.16, sz: 0.07 });
    b.add(new T.TorusGeometry(0.78, 0.032, 8, 48), gold, { y: 2.09, z: -0.31 });
    for (let i = 0; i < 16; i++) {
      const a = (i * pi) / 8;
      b.add(gem, gold, {
        x: 0.81 * Math.sin(a),
        y: 2.09 + 0.81 * Math.cos(a),
        z: -0.31,
        rz: -a,
        sx: 0.06,
        sy: i % 2 ? 0.12 : 0.33,
        sz: 0.045,
      });
    }
    const shrine = b.build(new T.Group());
    for (const m of shrine.children) own(m.geometry);
    at(glow(shrine, 0xffb74f, 2.7), 0, -0.44, 2);
    structure(shrine, 0, -1);
    solids.push({ x: 0, z: -1, r: 1.38 });
    flat(disc(root, 0xffb047, 5.6), 0, -1);
  }
  if (!zone) {
    for (const [i, a] of shops.entries()) {
      const side = Math.sign(a.x);
      tapestry(a.x + side * 0.4, a.z, i, side);
      prop(
        'Camp/' +
          ['MarketStallTools', 'MarketStallCloth', 'MarketStallFood', 'MarketStall', 'MarketStall'][i],
        side * 7.7,
        a.z,
        3,
        (side * pi) / 2,
      );
      prop(
        'Settlement/' + (i < 2 ? 'Blacksmith' : 'Tavern'),
        side * 12,
        a.z,
        i < 2 ? 4.4 : 6.2,
        (side * pi) / 2,
      );
      prop('Containers/BeerBarrel', side * 6.45, a.z + 2.35, 1.15, rand(), 0.05, 0.59);
      lamp(side * 5.55, a.z - 2);
    }
    prop('Settlement/VillageChapel', 10, -11, 9, pi / 2);
    oathStone();
    for (let j = 0; j < 9; j++) rand(); // Preserve the road scenery seed.
    for (const side of [-1, 1]) prop('Plants/FernClump', side * 1.18, -0.72, 0.65, side);
    for (const side of [-1, 1]) {
      prop('Settlement/Tavern', 9 * side, 10, 7, (side * pi) / 2);
      prop('Trees/AutumnTree', side * 5.6, 8.6, 5, side, 0.1, 0.62);
      prop('Fort/CastleKeep', side * 4, -15, 8, (side * -pi) / 2);
      prop('Camp/HangingBanner', side * 3.7, -13.45, 2.85, pi, -1.5);
      solids.push({ x: side * 7, z: -15, w: 4.7, d: 1.45 });
      lamp(side * 2.1, -13);
      prop('Camp/BattleFlag', side * 2.6, -12.6, 3.8);
      lamp(side * 3.3, -18);
    }
    const post = at(new T.Group(), 2.6, -20);
    root.add(post);
    const timber = own(new T.MeshStandardMaterial({ color: 0x614124 }));
    function beam(w, h, y) {
      const plank = new T.Mesh(own(new T.BoxGeometry(w, h, 0.2)), timber);
      plank.position.y = y;
      plank.castShadow = true;
      post.add(plank);
    }
    beam(0.2, 3, 1.45);
    for (let j = 0; j < 4; j++) beam(2.1, 0.31, 1.7 + j * 0.39);
    interact.push({ name: 'Waypost', sign: true, x: 2.6, z: -20 });
    solids.push({ x: 2.6, z: -20, r: 0.48 });
    for (let id = 1; id < areas.length; id++) {
      const end = roadPoint(id, roadLength);
      if (id === 4) {
        gate(end.x, end.z - 1, id);
        for (const side of [-1, 1]) {
          const a = roadPoint(id, roadLength, side * 4.6);
          prop('Ruins/BrokenColumn', a.x, a.z, 3.6, side);
          at(glow(root, palette[id], 3.2), a.x, a.z, 3.6);
        }
        prop('Settlement/VillageChapel', end.x + 6, end.z - 8, 8.6, 2.4);
        for (const [t, model, h] of [
          [22, 'Waterfront/ShipAnchor', 2],
          [44, 'Waterfront/DockCargo', 2.1],
          [65, 'Watercraft/PirateLongboat', 2.3],
          [87, 'Waterfront/SeaMarker', 3.5],
        ]) {
          const a = roadPoint(id, t, (t === 44 || t === 87 ? -1 : 1) * 5.8);
          prop(model, a.x, a.z, h, 0.64);
        }
        // Low vegetation leaves the gate visible. Alternate banks so a walker
        // encounters the anchors, cargo and navigation marks on both sides.
        for (let t = 12; t < roadLength - 3; t += 4 + rand() * 3) {
          const side = rand() < 0.5 ? -1 : 1;
          const reed = roadPoint(id, t, side * (3.6 + rand() * 1.1));
          prop('Plants/ReedBed', reed.x, reed.z, 0.63 + rand() * 0.72, rand() * pi);
          const rock = roadPoint(id, t + 1.7, -side * (4.4 + rand() * 1.5));
          prop('Rocks/MossStone', rock.x, rock.z, 0.52 + rand() * 0.82, rand() * pi, 0.1);
        }
        for (const [t, side] of [
          [34, -1],
          [61, 1],
          [96, -1],
        ]) {
          const marker = roadPoint(id, t, side * 3.8);
          prop('Camp/StoneLantern', marker.x, marker.z, 2.15, 0);
          at(glow(root, 0xffc075, 1.8), marker.x, marker.z, 1.8);
        }
        const watch = roadPoint(id, 75, -7.4);
        windowArch(watch.x, watch.z, 6.1, -0.65);
        continue;
      }
      gate(end.x, end.z - 1, id);
      for (const side of [-1, 1]) {
        lamp(end.x + 2.6 * side, end.z - 2.6, palette[id]);
        const x = end.x + 6.3 * side;
        if (id === 1) {
          crypt(x, end.z - 8, side);
          prop('Trees/DeadTree', x + 2.5 * side, end.z - 10, 9, side, 0.4);
          prop('Ruins/RootBrokenRuin', x + 4.8 * side, end.z - 9, 4.5, side, 0.48);
        }
        if (id === 3) chain(end.x + side * 3, end.z - 7, side);
        if (id === 2) {
          windowArch(end.x + side * 3.9, end.z - 4, 5.3, -side * 0.39);
          prop('Rocks/IceRidge', x + side, end.z - 7, 10, side * 0.36, 0.8);
          prop('Rocks/IceSpikeCluster', x, end.z, 4.7, side, 0.3);
          backlight(x, end.z - 0.7, 0x399bea, 4.8);
        }
      }
      prop(
        ['', 'Ruins/RootArch', 'Fort/MonasteryGate', 'Fort/FortressGate'][id],
        end.x,
        end.z - 13,
        13,
        pi,
        0.96,
      );
      if (id === 1) prop('Barriers/CrookedIronGate', end.x, end.z - 9, 5.7, pi, 0.42);

      const mid = roadPoint(id, roadLength / 2, -6.8);
      if (id === 1) memorial(mid.x, mid.z);
      if (id === 3) furnace(mid.x, mid.z);
      if (id !== 2)
        for (const side of [-1, 1]) {
          prop(
            id === 1 ? 'Trees/ForestOak' : 'Rocks/BasaltColumns',
            mid.x + side * 10,
            mid.z - 7,
            10 + side,
            side,
            0.8,
          );
          prop(
            id === 1 ? 'Ruins/RootBrokenRuin' : 'Rocks/LavaCrustRock',
            mid.x + side * 8,
            mid.z - 0.7,
            2.8,
            side,
            0.45,
          );
        }
      if (id === 2)
        for (const side of [-1, 1])
          for (const t of [47, 52, 57, 62]) {
            const a = roadPoint(id, t, side * 4.7);
            sentinel(a.x, a.z, side, t === 52 ? 4.2 : 3);
          }
      const stops = [
        [
          [17, 'Settlement/Windmill', 9],
          [28, 'Settlement/VillageChapel', 6],
          [39, 'Barriers/CrookedIronGate', 4],
          [71, 'Ruins/RootBrokenRuin', 5],
          [82, 'Ruins/Coffin', 1.3],
          [94, 'Ruins/GraveCross', 5],
        ],
        [
          [17, 'Camp/SupplyWagon', 3],
          [28, 'Fort/GuardTower', 8],
          [39, 'Camp/FrozenBanner', 5],
          [71, 'Rocks/IceRidge', 8],
          [82, 'Ruins/CarvedArch', 6],
          [94, 'Camp/IceLantern', 3.5],
        ],
        [
          [17, 'Settlement/Blacksmith', 4.6],
          [28, 'Camp/TimberGantry', 5],
          [39, 'Camp/QuarryBridgeWinch', 3],
          [71, 'Rocks/BasaltColumns', 8],
          [82, 'Ruins/BasaltAltar', 3.1],
          [94, 'Barriers/Portcullis', 6],
        ],
      ][id - 1];
      const bank = (t) => (id === 2 && t % 2 ? 1 : -1);
      for (let t = 12; t < roadLength - 7; t += 5 + rand() * 6) {
        if ((t > 42 && t < 66) || t > roadLength - 18) continue;
        const deep = rand() < T.MathUtils.smoothstep(t, 17, id === 1 ? roadLength : 49);
        const rock = ['', 'MossStone', 'BoulderSnow', 'LavaCrustRock'][deep ? id : 1];
        const tree =
          id === 1
            ? deep
              ? 'DeadTree'
              : 'ForestOak'
            : id === 2
              ? deep
                ? 'SnowSpruce'
                : 'ForestOak'
              : deep
                ? 'DeadTree'
                : 'AutumnTree';
        for (const side of [-1, 1]) {
          if (stops.some(([d]) => side === bank(d) && Math.abs(t + 2 - d) < 8)) continue;
          function scatter(model, offset, h, down) {
            const a = roadPoint(id, t + rand() * 4, side * offset);
            prop(model, a.x, a.z, h, rand() * 6, down);
          }
          // Keep the tall canopy behind the follow camera on east/west roads.
          const treeOffset = id !== 2 && side === 1 ? 20 : 8;
          scatter('Trees/' + tree, treeOffset + rand() * 4, 6 + rand() * 6, 0.4);
          scatter('Rocks/' + rock, 6 + rand() * 1.4, 1.2 + rand() * 2.4, 0.42);
          if ((id === 1 || !deep) && rand() < 0.65)
            scatter(
              'Plants/' + (rand() < 0.5 ? 'HeatherClump' : 'FernClump'),
              3 + rand() * 1.5,
              0.45 + rand() * 0.6,
              0.08,
            );
          if (deep && rand() < 0.55)
            scatter(
              ['', 'Ruins/GravestoneCross', 'Rocks/IceSpikeCluster', 'Rocks/BasaltColumns'][id],
              5.8,
              id + rand() * 2,
              0.22,
            );
        }
      }
      // Leave the settled country for abandoned posts, then ruins of the land ahead.
      for (const [t, model, h] of stops) {
        const side = bank(t);
        const a = roadPoint(id, t, side * (id === 2 ? 6.8 : 8.7));
        if (model === 'Settlement/Windmill') mill(a.x, a.z + 1);
        else prop(model, a.x, a.z, h, id === 2 ? pi - side * 0.84 : pi, 0.25);
        const b = roadPoint(id, t - 3, side * 5.8);
        if (id === 1) votive(b.x, b.z);
        if (id === 2) prop(t < 32 ? 'Camp/BattleFlag' : 'Rocks/IceSpikeCluster', b.x, b.z, 2.5);
        if (id === 3) prop(t < 32 ? 'Camp/AnvilStump' : 'Rocks/LavaVent', b.x, b.z, 1.3);
        backlight(a.x, a.z - 1, t < 32 ? 0xffae49 : palette[id], 5);
      }
      // Low outcrops replace the last ferns without covering the paving.
      if (id !== 1)
        for (let t = 42; t < roadLength - 5; t += 3 + rand() * 7) {
          const side = rand() < 0.5 ? -1 : 1;
          for (let j = 0; j < 3; j++) {
            const a = roadPoint(id, t + j * 0.43, side * (3.5 + rand()));
            prop(
              id === 2 ? 'Rocks/IceSpikeCluster' : 'Rocks/LavaCrustRock',
              a.x,
              a.z,
              (0.36 + rand() * 0.58) / (j + id - 1),
              rand() * 6,
              0.08,
            );
          }
        }
    }
  } else if (inDistrict(state)) {
    const f = expedition(state),
      L = length(zone);
    const active = questActive(state);
    const sites = fieldSites(state, active);
    gate(-3, 1, 0);
    const stone = [
      '',
      'Rocks/MossStone',
      'Rocks/BoulderSnow',
      'Rocks/BasaltColumns',
      'Waterfront/CoralCluster',
    ][zone];
    const fringe = ['', 'Trees/DeadTree', 'Trees/SnowSpruce', 'Fort/GuardTower', 'Ruins/BrokenColumn'][zone];
    for (let d = 2; d < L + 8; d += 5.4) {
      const z = -d;
      for (const side of [-1, 1]) {
        const edge = trailEdge(zone, z, side);
        prop(stone, edge + side * (7.6 + rand()), z, 1.7 + rand() * 2, rand() * 6);
        if (rand() < 0.56) prop(fringe, edge + side * (12 + rand() * 3), z + 1, 4 + rand() * 5, rand() * 6);
      }
    }
    if (zone === 4) tidalWater(L);
    // The approach has a recognizable silhouette at each turn, visible from
    // either trail without planting any large prop inside the fighting lanes.
    for (let k = 0; k < 6; k++) {
      const z = -(13 + (k * (L - 24)) / 6);
      const side = (k + f.district) % 2 ? -1 : 1;
      const edge = trailEdge(zone, z, side) + side * 6.8;
      if (zone === 1) {
        if (k % 2) crypt(edge + side * 1.9, z, side);
        else memorial(edge + side * 2.1, z);
      } else if (zone === 2) {
        windowArch(edge, z, 5.5, side * 0.82);
        prop('Camp/FrozenBanner', edge + side * 1.4, z - 2.2, 2.8, side * 0.4);
        backlight(edge, z - 0.8, 0x71cdff, 4.8);
      } else if (zone === 3) {
        chain(edge, z, side);
        prop('Camp/SkullFlag', edge + side * 0.6, z - 2.8, 3);
        lamp(edge - side * 1.6, z + 1.4);
      } else {
        prop(
          k % 2 ? 'Waterfront/DockPier' : 'Watercraft/PirateLongboat',
          edge + side * 4,
          z,
          k % 2 ? 2.1 : 2.7,
          side * 0.6,
        );
        windowArch(edge + side * 1.4, z, 4.2, side * 0.64);
        backlight(edge, z - 0.7, 0x53d4d3, 3.4);
      }
    }
    for (const a of sites) {
      const color = [0xe5b05f, 0x8cdef5, 0xffad75, 0xb49df2][a.fieldSite];
      a.ring = disc(root, color, 3.2, rune);
      flat(a.ring, a.x, a.z);
      const landmarkHeight = a.model.includes('Gravestone') || a.model.endsWith('Coffin') ? 1.7 : 3.1;
      prop(a.model, a.x + 3.5, a.z - 1.2, landmarkHeight, 0.3);
      if (a.rule === 'mirror') {
        for (const side of [-1, 1]) windowArch(a.x + side * 3.5, a.z - 3, 2.6, -side * 0.4);
      }
      if (a.rule === 'lure') {
        const ice = await loadModel('Rocks/IceSpikeCluster');
        a.wall = ice.object.clone();
        a.wall.scale.setScalar(2.4 / ice.size.y);
        root.add(at(a.wall, a.x - 0.9, a.z));
        a.wall.visible = !((f.breaches || 0) & (1 << (f.district * 3 + a.fieldSite)));
      }
      if (a.rule === 'gallery') {
        a.cover = [-1, 1].map((side) => ({ x: a.x + side * 1.45, z: a.z + side * 1.6 }));
        for (const c of a.cover) prop('Ruins/TombPillar', c.x, c.z, 2.8, 0.3, 0.05, 0.57);
      }
      prop('Camp/StoneLantern', a.x - 2.2, a.z + 0.7, 1.3);
      at(glow(root, color, 2.1), a.x - 2.2, a.z + 0.7, 1.12);
      interact.push(a);
    }
    const z = -L + 1,
      x = path(zone, z);
    prop('Ruins/CarvedArch', x, z - 2, 5.4);
    flat(disc(root, palette[zone], 4, rune), x, z);
    interact.push({ x, z, passage: true, name: 'Onward passage' });
  } else if (zone === 4) {
    const L = length(zone);
    gate(-3, 1, 0);
    tidalWater(L);
    const foundations = [];
    const block = new T.Object3D();
    function layStone(x, z, yaw, along, across, width, depth, top) {
      block.position.set(
        x + along * Math.cos(yaw) + across * Math.sin(yaw),
        top - 0.77,
        z - along * Math.sin(yaw) + across * Math.cos(yaw),
      );
      block.rotation.y = yaw;
      block.scale.set(width, 1.54, depth);
      block.updateMatrix();
      foundations.push(block.matrix.clone());
    }
    for (const side of [-1, 1]) {
      for (let j = 0; j < Math.ceil(L / 6.8); j++) {
        const z = -j * 6.8 - 2,
          x = trailEdge(4, z, side);
        prop(
          j % 3 ? 'Plants/ReedBed' : 'Waterfront/CoralCluster',
          x + side * (5.8 + rand()),
          z,
          0.8 + rand(),
          j,
        );
        if (j % 3 === 0)
          prop('Ruins/BrokenColumn', x + side * (7.6 + rand()), z, 2.8 + rand() * 3, side * 0.8);
        if (j % 4 === 1) {
          const sill = x + side * 8.7;
          // Keep the stained glass on a partially submerged stretch of the cloister wall.
          prop('Ruins/BrokenColumn', sill + 1.2, z - 0.35, 3.1, side * 0.24);
          const yaw = -side * 0.6;
          for (let k = -2; k <= 2; k++)
            layStone(sill, z, yaw, k * 0.96, 0.18, 0.94, 1.48, 0.95 + 0.1 * Math.cos(j + k));
          layStone(sill, z, yaw, -1.58, 1.13, 1.49, 0.62, 0.81);
          layStone(sill, z, yaw, 1.21, 1.06, 0.85, 0.49, 0.86);
          windowArch(sill, z, 5.4, -side * 0.6);
        }
        if (j % 3 === 2) {
          const post = x + side * 4.8;
          prop('Camp/StoneLantern', post, z, 1.6, 0, 0.09, 0.38);
          at(glow(root, 0xffbc70, 1.7), post, z, 1.27);
        }
      }
    }
    const masonry = new T.InstancedMesh(
      own(new T.BoxGeometry(1, 1, 1)),
      own(new T.MeshStandardMaterial({ color: 0x757867, roughness: 0.94 })),
      foundations.length,
    );
    foundations.forEach((matrix, i) => {
      masonry.setMatrixAt(i, matrix);
      masonry.setColorAt(i, new T.Color().setScalar(0.72 + 0.23 * Math.abs(Math.sin(i * 3.72))));
    });
    patina(masonry);
    masonry.receiveShadow = true;
    root.add(own(masonry));
    for (const [z, side, model, h] of [
      [-12, -1, 'Watercraft/PirateLongboat', 2.7],
      [-33, 1, 'Waterfront/ShipAnchor', 3.9],
      [-51, -1, 'Watercraft/PirateSloop', 8.6],
      [-70, 1, 'Waterfront/DockPier', 2.1],
    ]) {
      prop(model, trailEdge(4, z, side) + side * 11, z, h, side * 0.77);
    }
    const x = path(4, -L);
    prop('Settlement/VillageChapel', x, -L - 10, 11, pi, 0.8);
    for (const side of [-1, 1]) {
      prop('Fort/GuardTower', x + side * 7.5, -L - 9, 10.7, side * 0.22, 1.1);
      windowArch(x + side * 3.8, -L - 4.8, 5.8, side * 0.17);
      backlight(x + side * 2.8, -L - 1, 0x64ffe0, 5.1);
    }
  } else {
    const L = length(zone);
    gate(-3, 1, 0);
    // Keep the return arch from blocking the view from the south.
    const rock = ['', 'MossStone', 'BoulderSnow', 'LavaCrustRock'][zone];
    for (const side of [-1, 1]) {
      for (let j = 0; j < L + 6; j += 2.6) {
        const z = -j + rand(),
          x = trailEdge(zone, z, side) + side * 4 * T.MathUtils.smoothstep(-z, L - 17, L - 9);
        prop('Rocks/' + rock, x + side * (7.4 + rand()), z, 1.1 + rand() * 1.93, j, 0.5);
        const outer = x + side * (11.7 + rand() * 2.2);
        if (zone === 1)
          prop('Trees/' + (rand() < 0.62 ? 'ForestOak' : 'DeadTree'), outer, z, 7 + rand() * 6, j, 0.4);
        if (zone === 2)
          prop(rand() < 0.45 ? 'Trees/SnowSpruce' : 'Rocks/IceRidge', outer, z, 5 + rand() * 7, j, 0.5);
        if (zone === 3) prop('Rocks/BasaltColumns', outer, z, 5 + rand() * 9, j, 1);
        const inner = x + side * (4.6 + rand() * 1.4);
        if (zone === 1) {
          prop('Plants/FernClump', inner, z, 0.44 + rand() * 0.42, j);
          if (rand() < 0.7)
            prop(
              'Ruins/' + ['GravestoneCross', 'GravestoneRound', 'GravestoneBroken'][Math.floor(rand() * 3)],
              inner,
              z - 0.5,
              0.9 + rand() * 0.65,
              pi + rand() * 0.5,
              0.13,
              0.55,
            );
        } else if (rand() < 0.45) {
          prop(
            'Rocks/' + (zone === 2 ? 'IceSpikeCluster' : 'LavaVent'),
            inner,
            z,
            1 + rand() * 1.9,
            j,
            0.3,
            0.65,
          );
          at(glow(root, palette[zone], 3.4), inner, z, 0.65);
        }
      }
      for (let j = 0; j * 13 + 4 < L - 12; j++) {
        const z = -j * 13 - 4,
          x = trailEdge(zone, z, side) + side * 4;
        const edge = x + side;
        if (zone === 1) {
          prop(j === 1 ? 'Ruins/BrokenColumn' : 'Ruins/GraveCross', edge, z, j === 2 ? 4 : 3, pi, 0.24, 0.7);
          backlight(edge, z - 0.52, 0x40b896, 4.4);
          votive(edge, z + 0.55, 0.79);
          if (j === 2 || j === 0) prop('Ruins/RootArch', edge + side * 2.7, z - 1.4, 5, 0, 0.42);
        } else if (zone === 2) {
          // Open ruins along the aisle leave the rose windows to the sanctum.
          if (j % 2 === 0) prop('Ruins/CarvedArch', edge, z, 4.1, -side * 1.22, 0.3, 0.7);
          else prop('Ruins/BrokenColumn', edge, z, 2.6, side, 0.22, 0.7);
          flat(disc(root, 0x509acc, 3.6), edge, z);
        } else if (j % 2 === 0) {
          solids.push({ x: edge, z, r: 0.7 });
          chain(edge, z, side);
        } else prop('Ruins/TombPillar', edge, z, 5, (side * pi) / 2, 0.24, 0.7);
        if (j % 2 === 0 || zone === 3) lamp(x, z + 0.85, zone === 2 ? 0x65cfff : 0xff842a);
        if (zone === 3) prop('Camp/SkullFlag', x, z - 1, 3, pi);
      }
    }
    const x = path(zone, -L);
    // Build behind the return seal. Only the quest code adds the bell or keeper.
    if (zone === 1) {
      prop('Settlement/VillageChapel', x, -L - 9, 10, pi, 0.5);
      prop('Ruins/RootArch', x, -L - 2.8, 5.4, 0, 0.38);
      for (const side of [-1, 1]) crypt(x + side * 4.2, -L - 3.7, side);
    } else if (zone === 2) {
      windowArch(x, -L - 2.8, 4.4);
      for (const side of [-1, 1]) windowArch(x + side * 2.76, -L - 2.4, 3.6, -side * 0.34);
    } else {
      prop('Fort/FortressGate', x, -L - 8, 12, pi, 0.6);
      for (const side of [-1, 1]) chain(x + side * 2.3, -L - 3.5, side);
      // Leave a dark recess between the wings of the gaol for the keeper.
    }
    lamp(x - 2, -L);
    lamp(x + 2, -L);
  }
  if (zone) {
    // Place a landmark in each island. The smaller stones trace its two banks.
    const landmark = ['', 'Ruins/RootArch', 'Rocks/IceRidge', 'Rocks/BasaltColumns', 'Ruins/BrokenColumn'][
      zone
    ];
    for (const [start, end, width] of forks[zone]) {
      for (const t of [0.39, 0.5, 0.61]) {
        const z = -(start + t * (end - start));
        const x = path(zone, z) + spur(zone, z) * 0.56;
        prop(landmark, x, z, t === 0.5 ? 5.6 : 2.1, width * 0.1 + t);
      }
    }
  }
  await Promise.all(tasks);
  for (const { g } of districts.values()) {
    g.updateMatrixWorld(true);
    g.traverse((node) => {
      node.matrixAutoUpdate = false;
      node.matrixWorldAutoUpdate = false;
    });
  }
}
const reflection = texture((g) => {
  const d = g.createLinearGradient(0, -256, 0, 256);
  for (const [at, c] of [
    [0, '#28394e'],
    [0.32, '#6a8caf'],
    [0.49, '#fff8e7'],
    [0.51, '#292637'],
    [0.82, '#a38d75'],
    [1, '#251f28'],
  ])
    d.addColorStop(at, c);
  g.fillStyle = d;
  g.fillRect(-256, -256, 512, 512);
  g.fillStyle = 'white';
  g.fillRect(-80, -125, 42, 145);
  g.fillRect(158, -60, 64, 120);
});
reflection.mapping = T.EquirectangularReflectionMapping;
const metals = [0xb6c1cd, 0xb08460, 0x80afca, 0x765883, 0xf6bc51, 0x57aca5, 0xdad4b3];
function recolor(o, tint) {
  o.traverse((n) => {
    if (!n.isMesh) return;
    if (/leather|strap|brass|wood/.test(n.material.name)) return;
    if (!n.userData.painted) {
      n.material = own(n.material.clone());
      n.userData.painted = true;
      if (/^(cape|pauldrons|armor_chest|helmet_cap|boots_high|bracers)$/.test(n.name)) {
        const g = n.geometry;
        g.computeBoundingBox();
        const box = g.boundingBox,
          cloth = n.name === 'cape';
        n.material.customProgramCacheKey = () => 'goldTrim' + cloth;
        n.material.onBeforeCompile = (s) => {
          s.uniforms.extent = { value: box.getSize(new V()) };
          s.uniforms.low = { value: box.min };
          s.vertexShader =
            'varying vec3 local; uniform vec3 extent; uniform vec3 low;\n' +
            s.vertexShader.replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\nlocal=(position-low)/max(extent,vec3(.0001));',
            );
          s.fragmentShader =
            'varying vec3 local;\n' +
            s.fragmentShader.replace(
              '#include <color_fragment>',
              `
 #include <color_fragment>
 float d = min(local.y,1.-local.y);
 ${cloth ? 'd=min(d,min(local.x,1.-local.x)-local.y*.105);' : ''}
 float trim = 1.-smoothstep(.009,.024,abs(d-.054));
 float studs = .7*(1.-smoothstep(.005,.014,abs(d-.1-.016*cos(local.x*70.))));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94,.53,.102),max(trim,studs));
 `,
            );
        };
      }
    }
    const trim = /trim|rivets/.test(n.material.name);
    n.material.color.setHex(trim ? 0xffcb58 : tint);
    if (/paint/.test(n.material.name)) n.material.color.multiplyScalar(0.26);
    n.material.metalness = n.name === 'cape' ? 0.08 : 0.74;
    n.material.roughness = 0.27;
    if (n.name !== 'cape') n.material.envMap = reflection;
  });
}
SOCKETS.crest = { bone: 'Head', position: [0, 0.14, 0], rotation: [0, 0, 0] };
SOCKETS.mantle = { bone: 'Spine2', position: [0, 0, -0.21], rotation: [0, 0, 0] };
export async function equip(gear) {
  const weapon = items[gear.Weapon],
    shield = gear.Shield === 'tideward' ? 6 : gear.Shield === 'graveguard' ? 3 : +gear.Shield[1],
    armor = +gear.Armor[1],
    helm = +gear.Helmet[1];
  const weapons = {
    w3: 'cutlass',
    w9: 'greatsword',
    w10: 'monster_harpoon',
    w11: 'cutlass',
    w12: 'monster_great_axe',
  };
  const [w, s] = await Promise.all([
    makeItem(weapons[weapon.id] ?? ['sword', 'axe', 'spear'][weapon.icon]),
    makeItem(shield % 2 ? 'shield' : 'kite_shield'),
  ]);
  for (const { object } of hero.items.values())
    object.traverse((n) => {
      if (n.material && owned.delete(n.material)) n.material.dispose();
    });
  w.scale.multiplyScalar(0.91 + weapon.lv * 0.024);
  if (weapon.id === 'w12') w.scale.multiplyScalar(0.59);
  if (weapon.id === 'w10') {
    w.rotation.y = (-55 * pi) / 180;
    w.scale.multiplyScalar(0.87);
  }
  if (weapon.icon !== 1) w.scale.x *= 1.35;
  // Give the broad blade a readable profile in the raised follow camera.
  w.rotation.z = weapon.icon === 0 ? 0.58 : 0;
  s.scale.multiplyScalar(0.85 + shield * 0.05);
  recolor(
    w,
    { w10: 0x5eb4ab, w11: 0xb88557, w12: 0xae8750, w13: 0xdeeadc }[weapon.id] ??
      (weapon.rare ? (weapon.icon === 2 ? 0x74eeff : 0xff6e35) : metals[Math.floor((weapon.lv - 1) / 2)]),
  );
  if (weapon.rare)
    w.traverse((n) => {
      if (n.material?.emissive) n.material.emissive.setHex(weapon.icon === 2 ? 0x165976 : 0x791b08);
    });
  recolor(
    s,
    gear.Shield === 'graveguard' ? 0x70d698 : gear.Shield === 'tideward' ? 0x42bfac : metals[shield],
  );
  const grip = hero.attach(w, 'rightHandWeapon');
  // Creator blades extend along -Z. Calibrate the carry angle in the
  // knight's idle frame, then let the animated hand drive the grip.
  if (!hero.grip) {
    hero.update(0.01);
    hero.restPose = capturePose();
    hero.model.updateMatrixWorld(true);
    const hand = grip.parent.getWorldQuaternion(new T.Quaternion()).invert();
    const axis = new V(-0.43, 0.35, 0.86).normalize().applyQuaternion(hand);
    hero.grip = new T.Quaternion().setFromUnitVectors(new V(0, 0, -1), axis);
  }
  grip.quaternion.copy(hero.grip);
  w.position.z = weapon.icon === 2 ? 0 : -0.073;
  hero.attach(s, 'leftHandShield');
  hero.model.traverse((n) => {
    if (!n.isMesh) return;
    if (/armor_chest|pauldrons|bracers|boots_high$|gloves/.test(n.name)) recolor(n, metals[armor]);
    if (/helmet/.test(n.name)) recolor(n, metals[helm]);
    if (n.name === 'cape') recolor(n, armor >= 5 ? 0x125a63 : 0xb71c31);
  });
  const crest = new T.Group(),
    badge = new T.Group();
  const gilt = own(new T.MeshStandardMaterial({ color: 0xffcd62, emissive: 0x593410 }));
  for (let k = 0; k < 4; k++) {
    const ray = new T.Mesh(gem, gilt);
    ray.scale.set(0.023, 0.115 + armor * 0.011, 0.018);
    ray.rotation.z = (k * pi) / 4;
    badge.add(ray);
  }
  for (const piece of [...badge.children]) {
    const brooch = piece.clone();
    brooch.scale.multiplyScalar(0.68);
    brooch.position.set(0, 0.01, 0.385);
    badge.add(brooch);
  }
  for (const side of [-1, 1])
    for (let k = 0; k <= helm; k++) {
      const feather = new T.Mesh(gem, gilt);
      feather.position.set(side * 0.103, k * 0.018, -k * 0.022);
      feather.scale.set(0.019, 0.067 + helm * 0.018, 0.022);
      feather.rotation.x = -0.4 - k * 0.18;
      crest.add(feather);
    }
  // The upper armor tiers add layered, gilt fins over the shoulders.
  for (const side of [-1, 1]) {
    for (let k = 0; k < armor; k++) {
      const fin = new T.Mesh(gem, gilt);
      fin.scale.set(0.023, 0.068 + 0.013 * armor, 0.027);
      fin.position.set(side * (0.19 + 0.027 * k), 0.094, 0.22);
      fin.rotation.z = -side * (0.35 + k * 0.22);
      badge.add(fin);
    }
  }
  hero.attach(crest, 'crest');
  hero.attach(badge, 'mantle');
}
async function actor(id, p, boss = false) {
  const a = instantiate(await loadTemplate(id));
  rigs.push(a);
  root.add(a.model);
  at(a.model, p.x, p.z);
  if (boss) {
    a.model.scale.multiplyScalar(zone === 1 ? 1.43 : 1.16);
    a.model.traverse((n) => {
      if (!n.isMesh) return;
      n.material = own(n.material.clone());
      n.material.transparent = true;
    });
  }
  a.play('idle');
  a.shadow = disc(root, 0x06050b, boss ? 2.8 : 1.9, soft, false);
  a.shadow.material.opacity = 0.76;
  flat(a.shadow, p.x, p.z);
  return a;
}
// Interactable scenery stays in the world until it is used.
export function openBridge(z, rebuild = true) {
  if (!openCrossing(z)) return;
  const left = path(zone, z),
    span = spur(zone, z);
  const segments = Math.max(2, Math.ceil(Math.abs(span) / 1.3));
  const slab = own(new T.BoxGeometry(Math.abs(span) / segments + 0.04, 0.32, 2.9));
  const rock = own(
    new T.MeshStandardMaterial({
      color: zone === 2 ? 0x9fc9da : 0x8f927a,
      roughness: 0.74,
      metalness: 0.17,
    }),
  );
  for (let j = 0; j < segments; j++) {
    const x = left + (span * (j + 0.5)) / segments,
      stone = new T.Mesh(slab, rock);
    stone.position.set(x, height(x, z) - 0.12, z);
    root.add(stone);
  }
  if (rebuild) huntRoute = makeHuntNavigator(zone, bound);
}
export function treasurePoint() {
  const z = -length(zone) + 8;
  const a = { x: path(zone, z) + 3.1, z, name: 'Open bonus chest', chest: true };
  const b = new Builder();
  const wood = own(new T.MeshStandardMaterial({ color: 0x672f22 }));
  const brass = own(new T.MeshStandardMaterial({ color: 0xffbe58, metalness: 0.45, emissive: 0x5d3005 }));
  b.box(1.44, 0.64, 0.84, wood, { y: 0.35 });
  b.cyl(0.42, 0.42, 1.44, wood, { y: 0.64, rz: pi / 2 }, 16);
  for (const x of [-0.58, 0.58]) {
    b.box(0.09, 0.6, 0.86, brass, { x, y: 0.35 });
    b.cyl(0.435, 0.435, 0.09, brass, { x, y: 0.64, rz: pi / 2 }, 16);
  }
  b.box(1.47, 0.065, 0.89, brass, { y: 0.62 });
  b.box(0.23, 0.22, 0.07, brass, { y: 0.55, z: 0.45 });
  a.prop = b.build(new T.Group());
  a.prop.traverse((n) => {
    if (n.isMesh) own(n.geometry);
  });
  root.add(at(a.prop, a.x, z));
  glow(a.prop, 0xffbd53, 2.4).position.set(0, 0.64, -0.4);
  return a;
}
// Oren's salvaged bronze bell has a flared lip, oxidized crown and a split
// running up its face. It is built only while its recovery oath is active.
function tideBell() {
  const b = new Builder();
  const bronze = own(
    new T.MeshStandardMaterial({ color: 0x638c79, metalness: 0.57, roughness: 0.36, envMap: reflection }),
  );
  const brass = own(
    new T.MeshStandardMaterial({ color: 0xc8995b, metalness: 0.62, roughness: 0.31, envMap: reflection }),
  );
  const stone = own(new T.MeshStandardMaterial({ color: 0x536567, roughness: 0.92 }));
  const dark = own(new T.MeshStandardMaterial({ color: 0x172426, roughness: 0.83 }));
  const profile = [
    [0.63, 0.39],
    [0.73, 0.42],
    [0.74, 0.47],
    [0.63, 0.55],
    [0.51, 0.7],
    [0.42, 1.16],
    [0.36, 1.34],
    [0.18, 1.43],
    [0.06, 1.43],
  ];
  b.add(
    new T.LatheGeometry(
      profile.map(([r, h]) => new T.Vector2(r, h)),
      28,
    ),
    bronze,
  );
  for (const [y, r] of [
    [0.46, 0.739],
    [0.57, 0.61],
    [1.23, 0.398],
  ]) {
    b.add(new T.TorusGeometry(r, 0.023, 6, 28), brass, { y, rx: pi / 2 });
  }
  b.add(new T.TorusGeometry(0.13, 0.035, 7, 16), brass, { y: 1.52 });
  b.cyl(0.045, 0.045, 0.75, dark, { y: 0.7 });
  b.sphere(0.13, brass, { y: 0.31 });
  b.cyl(0.88, 0.99, 0.23, stone, { y: 0.12 }, 8);
  for (const x of [-0.85, 0.85]) b.box(0.19, 1.8, 0.39, stone, { x, y: 0.91 });
  b.box(1.92, 0.13, 0.24, brass, { y: 1.73 });
  const split = [
    [0.12, 0.45, 0.735],
    [0.03, 0.62, 0.59],
    [0.11, 0.8, 0.485],
    [-0.03, 1.02, 0.452],
  ].map(([x, y, z]) => new V(x, y, z));
  b.add(new T.TubeGeometry(new T.CatmullRomCurve3(split), 7, 0.018, 5, false), dark);
  const bell = b.build(new T.Group());
  bell.children.forEach((part) => own(part.geometry));
  return bell;
}
function iceSeal(j) {
  const z = j ? -75 : -34,
    x = path(zone, z) + spur(zone, z);
  const prop = at(new T.Group(), x, z);
  root.add(prop);
  const crystal = new T.Mesh(
    gem,
    own(
      new T.MeshStandardMaterial({
        color: 0x86eeff,
        emissive: 0x105796,
        flatShading: true,
        metalness: 0.25,
        roughness: 0.24,
      }),
    ),
  );
  crystal.scale.set(0.36, 0.84, 0.36);
  crystal.position.y = 1.08;
  prop.add(crystal);
  for (const side of [-1, 1]) {
    const band = new T.Mesh(
      own(new T.TorusGeometry(0.86, 0.026, 6, 42)),
      own(new T.MeshBasicMaterial({ color: 0xa7f2ff })),
    );
    band.position.y = 1.05;
    band.rotation.set(0.35, side * 0.65, 0);
    prop.add(band);
  }
  glow(prop, 0x5bdbff, 2.9).position.y = 1.08;
  const mark = disc(prop, 0x95ffff, 2.6, rune);
  mark.rotation.x = -pi / 2;
  mark.position.y = 0.14;
  return { x, z, seal: 1 << j, name: 'Break frozen seal', prop };
}
export async function build(s, enemies, facing) {
  cameraYaw = facing;
  cameraFraction = 1;
  lastCameraTime = clock;
  cameraObstacles.length = 0;
  for (const r of rigs) {
    r.dispose();
    r.model.traverse((n) => n.skeleton?.dispose());
  }
  for (const resource of owned) resource.dispose();
  owned.clear();
  districts.clear();
  sails = null;
  rigs.length = places.length = solids.length = effects.length = 0;
  root?.removeFromParent();
  root = new T.Group();
  scene.add(root);
  zone = s.zone;
  const land = ['windward-vale', 'windward-vale', 'frostmere-heights', 'sunscar-reach', 'bellweather-pass'][
    zone
  ];
  const img = new Image();
  img.src = '/games-3d/static/vesper/ground.jpg';
  [hmap] = await Promise.all([loadHeightmap('/games-3d/elements/assets/heightmap_' + land + '.png'), img.decode()]);
  if (zone === 3) soften(hmap, 12);
  terrain(img);
  grass = null;
  if (zone < 2) {
    grass = createGrass({
      scene: root,
      side: 30,
      level: {},
      terrain: {
        half: zone ? 115 : roadLength + 64,
        maxHeight: 12,
        groundAt: height,
        slopeDegAt: (x, z) => {
          if (zone) return trailDistance(zone, x, z) < 3.4 ? 45 : 0;
          // Thin the grass in fixed patches as frost or ash takes over the bank.
          const limit = 42 + 8 * Math.sin(x * 1.7 + z) + 5 * Math.cos(z * 2.5);
          return verge(x, z) < 2.45 || Math.max(x, -z - 24) > limit ? 45 : 0;
        },
      },
    });
    for (const obj of [grass.mesh, grass.mesh.geometry, grass.mesh.material, grass.mesh.material.map])
      own(obj);
  }
  scene.fog = new T.FogExp2([0x816758, 0x416057, 0x678eb4, 0x71373c, 0x33676b][zone], 0.025);
  scene.background = scene.fog.color;
  sun.color.setHex([0xffda9e, 0xfff2af, 0xbfeaff, 0xff9263, 0xffce90][zone]);
  sun.intensity = 2.7;
  rim.intensity = [0.47, 1.15, 0.79, 0.94, 1.15][zone];
  sky.color.setHex([0xaec7ec, 0x95cbd5, 0x9ebeff, 0xcba9cd, 0xb4f1de][zone]);
  sky.groundColor.setHex(0xa89682);
  sky.intensity = 1.36;
  const interact = zone
    ? []
    : [
        ...quests.map((a, i) => ({ ...a, name: a.giver, quest: i })),
        ...shops.map((a, i) => ({ ...a, shop: i })),
      ];
  if (!zone && s.q[2] >= 2)
    interact.push({ x: 1.8, z: 9.3, name: 'The keeper', rig: 'demo-knight', keeper: true });
  const people = [...interact];
  await Promise.all([
    dressLand(interact, s),
    actor('medieval-knight', s).then((r) => {
      hero = r;
      return equip(s.gear);
    }),
    ...people.map(async (a) => {
      a.actor = await actor(a.rig, a);
      a.actor.model.rotation.y = -Math.sign(a.x) * 1.15;
      solids.push({ ...a, r: 0.58 });
    }),
    ...enemies.map(async (e) => {
      e.actor = await actor(e.rig, e, e.boss);
      if (e.height) e.actor.model.scale.multiplyScalar(e.height / e.actor.template.height);
      if (e.captain) {
        e.actor.model.scale.multiplyScalar(1.13);
        if (e.height) e.height *= 1.13;
        const sigil = disc(root, 0xffce64, 2.0, rune);
        e.sigil = sigil;
      }
      if (zone === 4 && e.rig === 'pale-bearer') e.sigil = disc(root, 0x79faff, 2, rune);
      if (e.sigil) e.sigil.visible = false;
      if (e.ranged) {
        e.shot = new T.Group();
        root.add(e.shot);
        e.shot.visible = false;
        glow(e.shot, e.move.color, e.kind === 'arrow' ? 0.56 : 1.64);
        const core = new T.Mesh(gem, own(new T.MeshBasicMaterial({ color: 0xfffce6 })));
        core.scale.setScalar(0.105);
        if (e.kind === 'arrow') core.scale.set(0.028, 0.028, 0.48);
        if (e.kind === 'frost') core.scale.z = 0.33;
        e.shot.add(core);
      }
      e.tell = disc(root, 0xff3928, 1, warning, false);
      e.tell.visible = false;
      e.frost = glow(root, 0x71dcff, 3);
      e.frost.visible = false;
      const ice = new T.Mesh(
        gem,
        own(
          new T.MeshStandardMaterial({
            color: 0x59c9ff,
            transparent: true,
            opacity: 0.53,
            flatShading: true,
            emissive: 0x12386f,
          }),
        ),
      );
      ice.scale.set(0.31, 0.56, 0.31);
      e.frost.add(ice);
    }),
  ]);
  if (!zone && s.q[1] >= 2) {
    const bell = await loadModel('Ruins/TempleBell');
    const obj = bell.object.clone();
    obj.scale.setScalar(2.6 / bell.size.y);
    root.add(at(obj, 0, 11));
    solids.push({ x: 0, z: 11, r: 1.15 });
  }
  if (zone && !inDistrict(s)) {
    const z = -length(zone),
      x = path(zone, z);
    const o = {
      x,
      z,
      name: 'Return to Vesper',
      goal: true,
    };
    interact.push(o);
    o.ring = disc(root, palette[0], 3.5, rune);
    flat(o.ring, x, z, 0.11);
    if (zone === 4 && s.q[3] === 1) {
      for (const [j, z] of [-31, -72, -115].entries()) {
        const x = path(4, z) + spur(4, z),
          beacon = 1 << j;
        const asset = await loadModel('Camp/PitchBrazier'),
          prop = at(new T.Group(), x, z);
        const site = ['reef', 'cloister', 'choir'][j];
        root.add(prop);
        const lantern = asset.object.clone();
        lantern.scale.setScalar(2.45 / asset.size.y);
        prop.add(lantern);
        const lit = !!(s.abbeyLights & beacon);
        const flame = new T.Group();
        prop.add(flame);
        flame.position.y = 2.13;
        const halo = glow(flame, 0xffab41, 2.35);
        halo.scale.y = 3.2;
        const wick = glow(flame, 0xffe8a9, 0.92);
        wick.scale.y = 1.55;
        wick.position.y = 0.15;
        flame.visible = lit;
        if (!lit)
          interact.push({
            x,
            z,
            beacon,
            flame,
            prop,
            site,
            name: 'Light ' + site + ' beacon',
          });
      }
    }
    if ((zone === 2 && questActive(s)) || (zone === 4 && s.q[4] === 1)) {
      for (let j = 0; zone === 2 && j < 2; j++) if (!(s.visit.seals & (1 << j))) interact.push(iceSeal(j));
      o.name = zone === 4 ? 'Take the tide bell' : 'Take the Dawn Bell';
      if (zone === 4) o.relic = tideBell();
      else {
        const m = await loadModel('Ruins/TempleBell');
        o.relic = m.object.clone();
        o.relic.scale.setScalar(1.6 / m.size.y);
      }
      root.add(at(o.relic, x, z));
    }
    if (zone === 3 && questActive(s)) {
      o.name = 'Open the cage';
      o.actor = await actor('demo-knight', o);
      o.relic = at(new T.Group(), x, z);
      root.add(o.relic);
      const iron = own(new T.MeshStandardMaterial({ color: 0x71859a, emissive: 0x202938 }));
      const rim = own(new T.MeshStandardMaterial({ color: 0xffdb94, emissive: 0x7f4919, metalness: 0.22 }));
      const light = new T.PointLight(0xffedc1, 6, 4);
      light.position.set(0.46, 2.12, 0.82);
      o.relic.add(light);
      glow(o.relic, 0x6dbbff, 3.2).position.set(0, 1.3, -0.88);
      const lock = new T.Mesh(own(new T.BoxGeometry(0.27, 0.32, 0.12)), rim);
      lock.position.set(0.21, 1.02, 0.98);
      o.relic.add(lock);
      const bar = own(new T.CylinderGeometry(0.035, 0.035, 2.45, 6));
      for (let k = 0; k < 16; k++) {
        const n = new T.Mesh(bar, iron);
        n.position.set(Math.sin(((k + 0.5) * pi) / 8), 1.1, Math.cos(((k + 0.5) * pi) / 8));
        o.relic.add(n);
      }
      for (const y of [0.13, 2.28]) {
        const n = new T.Mesh(own(new T.TorusGeometry(1, 0.075)), rim);
        n.rotation.x = pi / 2;
        n.position.y = y;
        o.relic.add(n);
      }
    }
  }
  focusMark = zone && disc(root, 0xffffff, 2.8, focusPoints, false);
  if (focusMark) {
    focusMark.renderOrder = 2;
    focusMark.material.forceSinglePass = true;
  }
  aura = disc(root, 0xffe188, 5.7, rune);
  const g = own(new T.BufferGeometry()),
    v = [];
  for (let i = 0; i < 500; i++) v.push(Math.random() * 26 - 13, Math.random() * 8, Math.random() * 26 - 13);
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  weather = new T.Points(
    g,
    own(
      new T.PointsMaterial({
        ...transparent([0xffd68c, 0xb9f373, 0xffffff, 0xff672e, 0xb6ffdc][zone]),
        size: zone === 2 ? 0.085 : 0.064,
      }),
    ),
  );
  weather.frustumCulled = false;
  root.add(weather);
  if (zone) {
    if (inDistrict(s) && (zone === 2 || zone === 4)) {
      for (const a of interact.filter((o) => o.fieldSite < 2)) {
        if (
          expedition(s).seals[expedition(s).district] & a.bit ||
          (zone === 4 && expedition(s).district === 0 && s.abbeyLights & a.bit)
        )
          openBridge(a.z, false);
      }
    } else if (zone === 4) {
      for (const [j, z] of [-31, -72, -115].entries()) if (s.abbeyLights & (1 << j)) openBridge(z, false);
    } else if (zone === 2) {
      for (const [j, z] of [-34, -75].entries()) if (s.visit.seals & (1 << j)) openBridge(z, false);
    }
  }
  huntRoute = zone ? makeHuntNavigator(zone, bound) : null;
  if (zone) bound(s);
  focus.set(s.x, height(s.x, s.z), s.z);
  return { interact, hero };
}

export function lightning(a, b, color) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    pts.push(
      new V(
        a.x + (b.x - a.x) * t,
        height(a.x, a.z) * (1 - t) + height(b.x, b.z) * t + 0.86 + Math.random() * 0.5,
        a.z + (b.z - a.z) * t,
      ),
    );
  }
  const line = new T.Mesh(
    own(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 16, 0.035, 5)),
    own(new T.MeshBasicMaterial(transparent(color, null))),
  );
  root.add(line);
  effect(line, 0.42, (t) => (line.material.opacity = 1 - t));
}
export function blast(p, color) {
  const { x, z } = p;
  for (let j = 0; j < 28; j++) {
    const a = (pi * j) / 14,
      f = glow(root, color, 2.4);
    effect(f, 0.55, (t) => {
      const r = 5 * Math.sqrt(t);
      at(f, x + r * Math.cos(a), z + r * Math.sin(a), 0.75);
      f.scale.y = 3.6;
      f.material.opacity = 1 - t;
    });
  }
}
function colorWarning(mark, remaining, inRange, red = 0xff3226) {
  const imminent = remaining > 0 && remaining < goldWindow;
  mark.material.color.setHex(imminent ? 0xffbd4b : red);
  // Overlapping red rings must not paint over a strike about to land.
  mark.renderOrder = imminent ? 1 : 0;
  if (imminent && inRange) imminentDanger = true;
}
// A crest bows in the middle and curls forward as it crosses a warning ring.
function tideCrest(p, delay) {
  const verts = [],
    cols = [],
    indices = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 6 - 1,
      center = 1 - u * u,
      x = u * 1.55;
    const chop = Math.sin(i * 1.81 + p.z * 2.3);
    const lip = center * (0.72 + 0.18 * chop);
    const face = 0.42 * center + 0.08 * chop;
    verts.push(x, 0, face - 0.65, x, lip * 0.78, face, x, lip, face + 0.12, x, lip * 0.88, face + 0.23);
    const alpha = Math.sqrt(center);
    const foam = 0.64 + 0.29 * chop;
    cols.push(
      0.02,
      0.14,
      0.17,
      0,
      0.03,
      0.36,
      0.39,
      alpha * 0.63,
      foam,
      0.89,
      0.84,
      alpha * 0.93,
      0.78,
      0.97,
      0.93,
      alpha * (0.55 + 0.34 * chop),
    );
    if (i)
      for (let j = 0; j < 3; j++) {
        const a = (i - 1) * 4 + j;
        indices.push(a, a + 4, a + 1, a + 1, a + 4, a + 5);
      }
  }
  const geometry = own(new T.BufferGeometry());
  geometry.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(cols, 4));
  geometry.setIndex(indices);
  const crest = new T.Mesh(
    geometry,
    own(
      new T.MeshBasicMaterial({
        ...transparent(0xffffff, null, false),
        vertexColors: true,
        side: T.DoubleSide,
      }),
    ),
  );
  root.add(crest);
  effect(crest, delay + 0.26, (t) => {
    const seconds = t * (delay + 0.26),
      distance = (seconds - delay) * 2.1;
    at(crest, p.x, p.z + distance, 0.12);
    crest.scale.y = Math.max(0.03, 1 - Math.abs(distance) * 0.61);
    crest.material.opacity = 0.9 * Math.min(1, seconds * 3, (1 - t) * 7);
  });
}
export function meteor(p, delay, color, canHit, hit, tide = false) {
  const mark = disc(root, 0xff4025, 3.6, warning, false);
  flat(mark, p.x, p.z, 0.13);
  effect(
    mark,
    delay,
    (t) => {
      mark.material.opacity = 0.7 + t * 0.3;
      const remaining = delay * (1 - t);
      colorWarning(mark, remaining, canHit(remaining), 0xff4025);
    },
    tide
      ? () => {
          wave(p, color, 1.55);
          hit();
        }
      : undefined,
  );
  if (tide) {
    tideCrest(p, delay);
    return;
  }
  const star = at(glow(root, color, 2.65), p.x, p.z, 7);
  effect(
    star,
    delay,
    (t) => {
      at(star, p.x, p.z, 7 * (1 - t * t));
      star.scale.y = 3.7;
    },
    () => {
      flash(p, color, 4);
      wave(p, color, 1.55);
      hit();
    },
  );
}
function effect(o, time, animate, done) {
  effects.push({ o, time, age: 0, animate, done });
}
export function flash(p, color = 0xffcc65, size = 2) {
  const f = at(glow(root, color, size), p.x, p.z, 1);
  effect(f, 0.38, (t) => {
    f.material.opacity = 1 - t;
    f.scale.setScalar(size * (1 + t));
  });
  const v = [];
  for (let k = 0; k < 32; k++) v.push(Math.random() - 0.5, Math.random() - 0.24, Math.random() - 0.5);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  const sparks = at(
    new T.Points(own(g), own(new T.PointsMaterial({ ...transparent(color), size: 0.13 }))),
    p.x,
    p.z,
    1,
  );
  root.add(sparks);
  effect(sparks, 0.49, (t) => {
    sparks.scale.setScalar(0.22 + t * size);
    sparks.material.opacity = 1 - t;
    sparks.position.y -= 0.035 * t;
  });
}
export function wave(p, color, r) {
  const f = disc(root, color, r * 2, rune);
  flat(f, p.x, p.z, 0.2);
  effect(f, 0.52, (t) => {
    f.material.opacity = 1 - t;
    f.scale.setScalar(r * (0.4 + 2 * Math.sqrt(t)));
  });
}
export function bolt(from, to, color, done) {
  const f = at(glow(root, color, 1.95), from.x, from.z, 1.12);
  const core = glow(f, 0xfff3d4, 0.32);
  const start = f.position.clone();
  effect(
    f,
    Math.max(0.13, dist(from, to) / 13),
    (t) => {
      f.position.lerpVectors(start, new V(to.x, height(to.x, to.z) + 1, to.z), t);
      const trail = glow(root, color, 0.85);
      trail.position.copy(f.position);
      effect(trail, 0.21, (t) => (trail.material.opacity = 1 - t));
    },
    () => {
      owned.delete(core.material);
      core.material.dispose();
      done?.();
    },
  );
}
export function slash(p, yaw, r, angle) {
  const g = own(new T.RingGeometry(r * 0.83, r, 32, 1, -angle, angle * 2));
  const f = at(
    new T.Mesh(g, own(new T.MeshBasicMaterial({ ...transparent(0xffce64, null), side: T.DoubleSide }))),
    p.x,
    p.z,
    0.92,
  );
  root.add(f);
  f.rotation.order = 'YXZ';
  f.rotation.set(-pi / 2 + 0.13, yaw - pi / 2, 0);
  effect(f, 0.24, (t) => {
    f.material.opacity = 0.83 * (1 - t);
    g.setDrawRange(Math.floor(t * 20) * 6, 80);
  });
}
// The keeper weaves this return gate while the paladin guards the cage.
export function keeperShelters(goal, refuge, furnace) {
  const shelters = [];
  const stone = own(new T.MeshStandardMaterial({ color: 0x504043, roughness: 0.94 }));
  const block = own(new T.BoxGeometry(0.72, 0.58, 0.66));
  for (let i = 0; i < 4; i++) {
    const z = goal.z + 1 + ((refuge.z - goal.z - 2) * i) / 3;
    const x = i === 0 ? goal.x : path(zone, z) + (furnace ? spur(zone, z) : 0);
    const post = { x: x + 1.25, z };
    bound(post);
    shelters.push(post);
    for (let j = 0; j < 5; j++) {
      const wall = new T.Mesh(block, stone);
      root.add(at(wall, post.x + (j < 3 ? j - 1 : j - 3.5) * 0.76, post.z + 0.78, j < 3 ? 0.28 : 0.85));
      wall.castShadow = true;
    }
  }
  return shelters;
}
export function escapePortal(goal, progress) {
  if (!goal.escape) {
    const c = 0x81daff;
    const arch = at(new T.Group(), goal.x, goal.z - 1.3, 1.48);
    root.add(arch);
    const ring = disc(arch, c, 2.9, portal, false);
    ring.rotation.x = 0;
    ring.onBeforeRender = () => {
      ring.rotation.z = clock * 0.31;
    };
    glow(arch, c, 3.6);
    goal.escape = arch;
  }
  goal.escape.scale.setScalar(0.32 + 0.68 * Math.min(1, progress));
}

export function tick(dt, s, enemies, active, yaw, speaker = null) {
  clock += dt;
  if (sails) sails.rotation.z = clock * 0.53;
  grass?.update(dt, s, clock);
  // Rebuild the Dash cue from this tick's falling strikes and enemy rings.
  imminentDanger = false;
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i];
    e.age += dt;
    e.animate(Math.min(1, e.age / e.time));
    if (e.age >= e.time) {
      effects.splice(i, 1);
      e.o.removeFromParent();
      for (const a of [e.o.geometry, e.o.material]) if (owned.delete(a)) a.dispose();
      e.done?.();
    }
  }
  at(hero.model, s.x, s.z);
  hero.model.rotation.y = yaw;
  // Rock the shield back at impact without moving the player out of melee range.
  if (hero.recoil > 0) {
    hero.recoil = Math.max(0, hero.recoil - dt);
    const kick = 0.15 * Math.sin((pi * hero.recoil) / 0.19);
    hero.model.translateZ(-kick);
    hero.model.rotation.y -= kick;
  }
  flat(hero.shadow, s.x, s.z);
  for (const e of enemies) {
    const m = e.actor.model;
    e.air =
      e.kind === 'leap' && e.attack && e.attack.time < 0.29
        ? Math.sin((pi * e.attack.time) / 0.29) * 0.64
        : 0;
    at(m, e.x, e.z, e.air);
    m.rotation.y = e.yaw || 0;
    if (e.boss) {
      // A giant south of the player can obscure their feet and the attack tell.
      const between = e.z > s.z - 0.1 && e.z < s.z + 3.4 && Math.abs(s.x - e.x) < 1.06;
      m.traverse((n) => {
        if (n.isMesh) n.material.opacity = between ? 0.35 : 1;
      });
    }
    if (e.sigil) {
      e.sigil.visible =
        e.hp > 0 &&
        (e.rig === 'pale-bearer' ? !!((s.abbeyLights | (expedition(s)?.ferries ?? 0)) & 2) : questActive(s));
      flat(e.sigil, e.x, e.z, 0.09);
    }
    if (e.dead > 1.6) m.position.y -= e.dead - 1.6;
    e.actor.shadow.visible = !(e.dead > 2);
    flat(e.actor.shadow, e.x, e.z);
    e.frost.visible = e.ice > 0 && e.hp > 0;
    if (e.frost.visible) at(e.frost, e.x, e.z, 0.9);
    e.tell.visible = !!e.attack && e.hp > 0;
    if (e.shot) {
      // The projectile and the area warning use the same clock. Interrupts
      // remove both, and impact occurs precisely when the projectile arrives.
      e.shot.visible = e.tell.visible;
      if (e.shot.visible) {
        const a = e.attack,
          t = e.kind === 'spark' ? 0 : Math.max(0, 1 - a.time / 0.32);
        const high = (e.height ?? e.actor.template.height) * 0.67;
        at(
          e.shot,
          e.x + (a.x - e.x) * t,
          e.z + (a.z - e.z) * t,
          high * (1 - t) + t * 0.66 + Math.sin(t * pi) * 0.32,
        );
        e.shot.rotation.y = e.yaw;
        e.shot.scale.setScalar(Math.min(1, 0.28 + (e.move.time - a.time) * 1.35));
      }
    }
    if (e.tell.visible) {
      const a = e.attack;
      flat(e.tell, a.x, a.z, e.boss ? 0.23 : 0.12);
      e.tell.scale.setScalar(a.radius * 2.3);
      colorWarning(e.tell, a.time, dist(s, a) <= a.radius);
    }
  }
  for (const r of rigs) {
    if (!zone && r !== hero) {
      if (dist(r.model.position, s) < 3.1) {
        r.model.rotation.y = Math.atan2(s.x - r.model.position.x, s.z - r.model.position.z);
        r.play(r === speaker && r.has('talk') ? 'talk' : 'idle');
      } else r.play('idle');
    }
    r.model.visible = !r.dormant && dist(r.model.position, s) < 17 && r.model.position.y > -4;
    if (r.model.visible) r.update(dt);
  }
  aura.visible = active;
  if (active) {
    aura.material.color.setHex(
      [0x76ff97, 0x55eaff, 0xffdd64, 0xcfaaff, 0xff6123, 0x4ee8da, 0xf998ac][+s.gear.Aura[1]],
    );
    flat(aura, s.x, s.z, 0.15);
    aura.rotateZ(clock * 0.6);
  }
  const v = weather.geometry.attributes.position;
  for (let i = 0; i < v.count; i++) {
    v.setY(i, (v.getY(i) + 8 + dt * (zone === 2 ? -1.5 : 0.55)) % 8);
    let x = v.getX(i) + dt * 0.26,
      z = v.getZ(i);
    if (Math.abs(x - s.x) > 13) x = s.x + ((x - s.x + 143) % 26) - 13;
    if (Math.abs(z - s.z) > 13) z = s.z + ((z - s.z + 143) % 26) - 13;
    v.setX(i, x);
    v.setZ(i, z);
  }
  v.needsUpdate = true;
  focus.lerp(hero.model.position, 1 - Math.exp(-dt * 16));
  const turn = Math.atan2(Math.sin(yaw - cameraYaw), Math.cos(yaw - cameraYaw));
  cameraYaw += T.MathUtils.clamp(turn * (1 - Math.exp(-5 * dt)), -4.5 * dt, 4.5 * dt);
}
const roadFog = [0x816758, 0x416455, 0x688bae, 0x963f27, 0x406e70].map((c) => new T.Color(c));
const roadSun = [0xffda9e, 0xbce8af, 0xc4eaff, 0xff9955, 0xffcf91].map((c) => new T.Color(c));
function unobstructedFraction() {
  sightVector.subVectors(camera.position, aimPoint);
  const reach = sightVector.length();
  sight.set(aimPoint, sightVector.normalize());
  sight.far = reach;
  for (const { group, box } of cameraObstacles) {
    if (!sight.ray.intersectBox(box, intersection)) continue;
    if (!box.containsPoint(aimPoint) && intersection.distanceTo(aimPoint) > sight.far) continue;
    const hit = sight.intersectObject(group, true)[0];
    if (hit) sight.far = hit.distance;
  }
  return sight.far < reach ? Math.max(0.18, (sight.far - 0.4) / reach) : 1;
}
export function render(s, marked) {
  if (focusMark) {
    focusMark.visible = !!marked?.actor.model.visible;
    if (focusMark.visible) {
      focusMark.scale.setScalar(marked.boss ? 4.0 : marked.heavy ? 3.1 : 2.5);
      flat(focusMark, marked.x, marked.z, 0.13);
    }
  }
  let vista = zone
    ? 0.3 + 0.7 * T.MathUtils.smoothstep(-s.z, length(zone) - 19, length(zone) - 7)
    : 0.38 * T.MathUtils.smoothstep(-s.z, 4, 14);
  if (!zone) {
    const id = roadAt(s.x, s.z);
    if (id) vista += 0.62 * T.MathUtils.smoothstep(distanceAlong(id, s), 12, 32);
    const fade = id ? T.MathUtils.smoothstep(distanceAlong(id, s), 14, 72) : 0;
    scene.fog.color.lerpColors(roadFog[0], roadFog[id], fade);
    sun.color.lerpColors(roadSun[0], roadSun[id], fade);
    scene.fog.density = 0.025 + 0.013 * fade;
  }
  const w = innerWidth,
    h = innerHeight;
  if (camera.aspect !== w / h || canvas.clientHeight !== renderer.getSize(new T.Vector2()).y) {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  const portrait = 1 - T.MathUtils.smoothstep(camera.aspect, 0.64, 1);
  const fov = 39 + (zone ? 0 : (10 * portrait * Math.max(0, vista - 0.38)) / 0.62);
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  const f = focus;
  sun.target.position.copy(f);
  sun.position.set(f.x - 10, f.y + 15, f.z - 6);
  const k = zoom * (zone ? 1 : 1.13) * Math.max(1, Math.min(1.38, 1 / camera.aspect));
  // In portrait, share the last few metres of a transverse approach with the gate.
  const remaining = roadLength - Math.abs(f.x);
  // Share the portrait frame with the return seal as the player circles
  // the last guardian. Limit the shift so the paladin stays near the middle.
  const lead = zone
    ? T.MathUtils.clamp((path(zone, -length(zone)) - f.x) * 0.46, -1.1 * k, 1.1 * k) *
      T.MathUtils.smoothstep(-f.z, length(zone) - 12, length(zone) - 5) *
      portrait
    : Math.sign(f.x) *
      Math.min(remaining * 0.52, 1.32 * k) *
      (1 - T.MathUtils.smoothstep(remaining, 5, 12)) *
      portrait;
  // Rise over the gatehouse to keep the hero in sight behind its towers.
  // Follow the smoothed camera focus so the change is gradual in both directions.
  const gateLift = zone
    ? 0
    : T.MathUtils.smoothstep(-f.z, 8, 17) *
      (1 - T.MathUtils.smoothstep(-f.z, 18, 33)) *
      (1 - T.MathUtils.smoothstep(Math.abs(f.x), 6, 15));
  const forwardX = Math.sin(cameraYaw),
    forwardZ = Math.cos(cameraYaw);
  const boom = (8.4 + vista - 6.9 * gateLift) * k;
  camera.position.set(
    f.x + lead - forwardX * boom,
    f.y + (7.75 - 1.35 * vista + 5 * gateLift) * k,
    f.z - forwardZ * boom,
  );
  aimPoint.set(f.x + lead + forwardX * 0.66, f.y + 0.84 + 0.56 * vista * k, f.z + forwardZ * 0.66);
  const clear = unobstructedFraction();
  cameraFraction = Math.min(
    clear,
    T.MathUtils.lerp(cameraFraction, clear, 1 - Math.exp(-5 * (clock - lastCameraTime))),
  );
  lastCameraTime = clock;
  if (cameraFraction < 0.999) {
    // Rise beside walls and tall trees while retaining the view of the fight.
    camera.position.x = T.MathUtils.lerp(aimPoint.x, camera.position.x, cameraFraction);
    camera.position.z = T.MathUtils.lerp(aimPoint.z, camera.position.z, cameraFraction);
    camera.position.y += (1 - cameraFraction) * 2 * k;
    camera.position.lerpVectors(aimPoint, camera.position, unobstructedFraction());
  }
  camera.lookAt(aimPoint);
  camera.updateMatrixWorld();
  // Cull only distant scenery. Nearby buildings, trees and portals
  // stay in the scene even when they come between the viewer and hero.
  function show(list) {
    for (const { group, x, z } of list) group.visible = Math.abs(z - s.z) < 29 && Math.abs(x - s.x) < 31;
  }
  show(places);
  for (const c of districts.values()) {
    c.g.visible = Math.abs(c.x - s.x) < 48 && Math.abs(c.z - s.z) < 48;
    if (c.g.visible) show(c.list);
  }
  renderer.render(scene, camera);
}
canvas.onwheel = (e) => {
  zoom = T.MathUtils.clamp(zoom + Math.sign(e.deltaY) * 0.065, 0.72, 1.42);
};
export function project(p, lift = 0) {
  const a = new V(p.x, height(p.x, p.z) + lift, p.z).project(camera);
  return { x: ((a.x + 1) * innerWidth) / 2, y: ((1 - a.y) * innerHeight) / 2 };
}
// Read the animated head after render has updated the skeleton matrices.
// A caster leaning forward and a giant crouching to slam have very different
// head positions from the templates' standing heights.
export function labelTip(e, fallback) {
  // The ice ogre leans its head into the paladin. Its outer shoulder
  // stays visible while the body crouches, leaving room beside the altar.
  if (e.rig === 'ice-ogre' && e.hp > 0) {
    const shoulders = ['LeftArm', 'RightArm'].map((name) => e.actor.bones.get(name));
    if (shoulders.every(Boolean)) {
      const points = shoulders.map((b) => new V().setFromMatrixPosition(b.matrixWorld).project(camera));
      const shoulder = points[0].x < points[1].x ? points[0] : points[1];
      return { x: ((1 + shoulder.x) * innerWidth) / 2, y: ((1 - shoulder.y) * innerHeight) / 2 };
    }
  }
  const bone = e.actor.bones.get('Head');
  if (!bone) return project(e, fallback);
  const head = new V().setFromMatrixPosition(bone.matrixWorld);
  head.y += 0.1 * e.actor.model.scale.y;
  head.project(camera);
  return { x: ((head.x + 1) * innerWidth) / 2, y: ((1 - head.y) * innerHeight) / 2 };
}
export function pick(x, y) {
  const ray = new T.Raycaster();
  ray.setFromCamera({ x: (2 * x) / innerWidth - 1, y: 1 - (2 * y) / innerHeight }, camera);
  return ray.intersectObject(ground)[0]?.point;
}
export function metrics() {
  return { ...renderer.info.render, ...renderer.info.memory };
}

const showroom = new T.Scene(),
  portraitCamera = new T.OrthographicCamera(-1, 1, 1.25, -1.25, 0.1, 20);
showroom.background = new T.Color(0x111922);
const key = new T.DirectionalLight(0xffdc9e, 3);
key.position.set(-2, 4, 4);
showroom.add(new T.HemisphereLight(0xc5eaff, 0xdaceba, 2), key);
function capturePose() {
  return Array.from(hero.bones.values(), (bone) => [bone, bone.position.clone(), bone.quaternion.clone()]);
}
function applyPose(pose) {
  for (const [bone, position, rotation] of pose) {
    bone.position.copy(position);
    bone.quaternion.copy(rotation);
  }
}
export function portrait(target, angle) {
  const playingPose = capturePose();
  applyPose(hero.restPose);
  const m = hero.model,
    pos = m.position.clone(),
    yaw = m.rotation.y;
  showroom.add(m);
  m.position.set(0, 0, 0);
  m.rotation.y = angle;
  m.updateMatrixWorld(true);
  m.traverse((n) => n.skeleton?.update());
  portraitCamera.position.set(0, 1.52, 5);
  portraitCamera.lookAt(0, 0.96, 0);
  const h = Math.min(400, innerHeight, innerWidth),
    w = h * 0.8,
    k = renderer.getPixelRatio();
  renderer.setViewport(0, 0, w, h);
  renderer.render(showroom, portraitCamera);
  target.getContext('2d').drawImage(canvas, 0, canvas.height - h * k, w * k, h * k, 0, 0, 320, 400);
  renderer.setViewport(0, 0, innerWidth, innerHeight);
  root.add(m);
  applyPose(playingPose);
  m.position.copy(pos);
  m.rotation.y = yaw;
  m.updateMatrixWorld(true);
  m.traverse((n) => n.skeleton?.update());
}