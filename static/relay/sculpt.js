import { faces } from './faces.js';
import * as T from 'three';
const { sin, cos, abs, PI, pow } = Math;
export const clamp = (x) => Math.max(0, Math.min(1, x)),
  mix = (a, b, t) => a + (b - a) * t;
const bell = (x) => Math.exp(-x * x),
  smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
export function randomStream(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
// Millimetres from glabella. Each station sets width, front, back and
// the transition from the frontal plane into the sides of the mandible.
const stations = [
  [-106, 0.1, -13, -14, 2],
  [-104, 13, -3, -34, 2],
  [-100, 22, 2, -58, 2],
  [-94, 32, 3, -80, 2.1],
  [-84, 41, 2, -100, 2.08],
  [-77, 46, 2, -117, 2.08],
  [-67, 52, 4, -128, 2.08],
  [-51, 58, 4, -145, 2.1],
  [-35, 63, 2, -158, 2.12],
  [-20, 67, 2, -168, 2.14],
  [0, 67, 0, -175, 2.25],
  [17, 66, 2, -178, 2.25],
  [38, 68, 0, -177, 2.3],
  [59, 67, -6, -171, 2.25],
  [79, 59, -19, -156, 2.1],
  [96, 43, -40, -138, 2],
  [106, 20, -70, -110, 2],
  [109, 0.1, -89, -90, 2],
];
// Rowan's wider jaw turns back toward the ear lower than Hale's.
// A flatter chin and a sloping forehead change both silhouette and profile.
const rowanStations = [
  [-106, 0.1, -13, -14, 2],
  [-104, 18, -1, -39, 2.16],
  [-100, 27, 5, -69, 2.35],
  [-94, 37, 5, -95, 2.32],
  [-84, 49, 4, -116, 2.32],
  [-77, 55, 3, -128, 2.25],
  [-67, 59, 4, -139, 2.21],
  [-51, 63, 3, -154, 2.16],
  [-35, 66, 1, -166, 2.12],
  [-20, 69, 1, -176, 2.19],
  [0, 69, -1, -183, 2.2],
  [17, 69, 2, -186, 2.28],
  [38, 70, -2, -184, 2.18],
  [59, 68, -9, -176, 2.13],
  [79, 59, -23, -161, 2.09],
  [96, 39, -44, -139, 2.05],
  [106, 21, -68, -115, 2],
  [109, 0.1, -91, -92, 2],
];
const cache = new WeakMap();
export function section(y, face = faces.hale) {
  let sections = cache.get(face);
  if (!sections) {
    sections = stations.map((base, i) => {
      const [h, w, f, b, n] = base.map((value, k) => mix(value, rowanStations[i][k], face.build));
      const width =
        face.width * bell((h + 12) / 59) +
        face.temple * bell((h - 36) / 35) +
        face.jaw * bell((h + 76) / 18) +
        face.chin * bell((h + 97) / 12) +
        face.fullness * (8.8 * bell((h + 47) / 35) + 4.4 * bell((h + 81) / 22)) +
        face.jowl * 2.6 * bell((h + 77) / 20);
      return [
        h,
        w + width * smooth((h + 106) / 9) * smooth((109 - h) / 20),
        f + face.slope * smooth((h - 10) / 64) + face.reach * bell((h + 93) / 14),
        b,
        n,
      ];
    });
    cache.set(face, sections);
  }
  let i = 0;
  while (i < sections.length - 2 && sections[i + 1][0] < y) i++;
  const a = sections[Math.max(0, i - 1)],
    b = sections[i],
    c = sections[i + 1],
    d = sections[Math.min(i + 2, sections.length - 1)];
  const h = c[0] - b[0],
    t = clamp((y - b[0]) / h);
  return [1, 2, 3, 4].map(
    (k) =>
      mix(b[k], c[k], smooth(t)) +
      t * (1 - t) * h * (((1 - t) * (c[k] - a[k])) / (c[0] - a[0]) - (t * (d[k] - b[k])) / (d[0] - b[0])),
  );
}
export function skull(y, angle, face = faces.hale) {
  const [w, f, b, n] = section(y, face),
    c = cos(angle),
    x = w * sin(angle);
  return [
    x,
    y,
    c < 0
      ? mix(f, b, 0.5 - 0.5 * c)
      : f - (f - b) * 0.5 * (1 - pow(Math.max(0, 1 - pow(abs(x / w), n)), 1 / n)),
  ];
}
const poses = ['jaw', 'round', 'spread', 'smile', 'blink', 'brow', 'tilt'];
// Generate a welded indexed surface, bake corrective shapes and normals once.
// At runtime only uniform weights change.
export function sheet(group, name, material, make, channels = []) {
  const lod = group.userData.lod || 0;
  const vertices = [];
  function build(pose, rest) {
    let cursor = 0;
    const positions = [],
      ids = new Map(),
      rgb = [],
      uv = [],
      tri = [];
    function grid(nx, ny, fn, flip = false, vertexKey) {
      // Sample the same parametric domain at coarser strides. Preserve the
      // endpoints of every patch, in particular the two edges of each seam.
      const sx = nx,
        sy = ny,
        skin = name === 'Relay sculpt';
      const factor = group.userData.nearby
        ? skin
          ? 0.355
          : name === 'Short crop'
            ? 0.325
            : 0.28
        : skin
          ? [1, 0.75, 0.47, 0.285][lod]
          : [1, 0.65, 0.39, 0.22][lod];
      nx = Math.max(1, Math.round(nx * factor));
      ny = Math.max(1, Math.round(ny * factor));
      if (skin) nx += nx % 2;
      let prev = [];
      for (let j = 0; j <= ny; j++) {
        const row = [];
        for (let i = 0; i <= nx; i++) {
          const col = Math.round((i * sx) / nx),
            rowIndex = Math.round((j * sy) / ny);
          const [x, y, z, r = 1, g = r, b = g] = fn(i / nx, j / ny, col, rowIndex);
          if (rest) {
            if (vertices[cursor++] === positions.length / 3) positions.push(x, y, z);
            continue;
          }
          const key = vertexKey
            ? vertexKey(col, rowIndex)
            : [x, y, z].map((v) => Math.round(v * 10000)).join(',');
          let k = ids.get(key);
          if (k === undefined) {
            k = positions.length / 3;
            ids.set(key, k);
            positions.push(x, y, z);
            rgb.push(r, g, b);
            uv.push(i / nx, j / ny);
          }
          vertices.push(k);
          row.push(k);
          if (i && j) {
            const a = prev[i - 1],
              b = prev[i],
              d = row[i - 1];
            tri.push(...(flip ? [a, d, b, b, d, k] : [a, b, d, b, k, d]));
          }
        }
        prev = row;
      }
    }
    make(grid, pose);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    if (rest) geo.setIndex(rest.index);
    else {
      geo.setIndex(tri);
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    }
    geo.computeVertexNormals();
    return geo;
  }
  const geo = build({});
  if (lod === 3) channels = [];
  if (group.userData.nearby)
    channels = channels.filter((k) => ['blink', 'jaw', 'round', 'smile', 'brow', 'tilt'].includes(k));
  if (channels.length) {
    geo.morphAttributes.position = [];
    geo.morphAttributes.normal = [];
    for (const key of channels) {
      const target = build({ [key]: 1 }, geo);
      for (const attr of ['position', 'normal']) {
        const a = target.attributes[attr],
          base = geo.attributes[attr];
        if (a.count !== base.count) throw Error('Topology changed: ' + name + ' ' + key);
        a.name = key;
        geo.morphAttributes[attr].push(a);
      }
    }
  }
  if (name === 'Relay sculpt' && lod <= 1) channels = correctives(geo, channels);
  const obj = new T.Mesh(geo, material);
  obj.name = name;
  group.add(obj);
  if (channels.length)
    obj.userData.drive = (s) => channels.forEach((key, i) => (obj.morphTargetInfluences[i] = s[key] || 0));
  return obj;
}

// Reuse the neutral surface and existing deltas. Independent lids and brows
// also drive the corresponding inserts in portrait.js. Recompute only normals.
function correctives(geo, channels) {
  const base = geo.attributes.position;
  const source = (key) => geo.morphAttributes.position[channels.indexOf(key)];
  const keys = [...channels];
  const add = (name, move) => {
    const attr = base.clone(),
      patch = new T.BufferGeometry();
    for (let i = 0; i < base.count; i++) {
      const x = base.getX(i),
        y = base.getY(i),
        z = base.getZ(i);
      if (z < -50) continue;
      const b = (u, v, w, h) => bell((abs(x) - u) / w) * bell((y - v) / h);
      const [dx, dy, dz] = move(x, y, b, i);
      attr.setXYZ(i, x + dx, y + dy, z + dz);
    }
    patch.setAttribute('position', attr);
    patch.setIndex(geo.index);
    patch.computeVertexNormals();
    attr.name = patch.attributes.normal.name = name;
    geo.morphAttributes.position.push(attr);
    geo.morphAttributes.normal.push(patch.attributes.normal);
    keys.push(name);
  };
  for (const [label, sign] of [
    ['Left', -1],
    ['Right', 1],
  ]) {
    for (const [name, key] of [
      ['wink', 'blink'],
      ['raise', 'brow'],
    ]) {
      const other = source(key);
      add(name + label, (x, y, b, i) => {
        const w = smooth((x * sign + 3) / 6);
        return [0, 1, 2].map((j) => w * (other.array[i * 3 + j] - base.array[i * 3 + j]));
      });
    }
    add('squint' + label, (x, y, b) => [
      0,
      sign * x > 0 ? 1.85 * b(34, -11, 17, 5) : 0,
      sign * x > 0 ? 2 * b(39, -18, 17, 9) : 0,
    ]);
  }
  add('puff', (x, y, b) => [Math.sign(x) * 4 * b(51, -42, 16, 17), 0, 6 * b(40, -46, 18, 18)]);
  add('flare', (x, y, b) => [
    Math.sign(x) * 2 * b(14, -40, 8, 6),
    1.2 * b(14, -42, 7, 5),
    0.75 * b(14, -41, 7, 6),
  ]);
  add('frown', (x, y, b) => [0, -4.3 * b(22, -62, 9, 10), -1 * b(24, -62, 8, 8)]);
  add('chin', (x, y, b) => [0, 2 * b(0, -86, 20, 13), 3.2 * b(0, -89, 17, 11)]);
  add('press', (x, y, b) => [0, -1.7 * Math.tanh((y + 62) / 3) * b(0, -63, 19, 7), -2 * b(0, -63, 20, 7)]);
  return keys;
}
export function skinMaterial(face = faces.hale) {
  const m = new T.MeshStandardMaterial({
    color: face.skin,
    vertexColors: true,
    roughness: 0.54,
  });
  m.customProgramCacheKey = () => 'relay-skin';
  m.onBeforeCompile = (s) => {
    s.uniforms.laxity = { value: face.laxity };
    s.uniforms.character = { value: new T.Vector3(face.beard, face.weather, face.freckles) };
    s.uniforms.motion = { value: (m.userData.motion = new T.Vector2()) };
    s.vertexShader =
      'varying vec3 rest;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrest=position;');
    s.fragmentShader =
      `
 varying vec3 rest;
 uniform float laxity;
 uniform vec3 character; uniform vec2 motion;
 float grain(vec3 p){
 p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
 }
 float noise3(vec3 p){
 vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 vec3 x=vec3(1,0,0),y=x.yxz,z=x.zyx;
 return mix(mix(mix(grain(i),grain(i+x),f.x),mix(grain(i+y),grain(i+y+x),f.x),f.y),
 mix(mix(grain(i+z),grain(i+x+z),f.x),mix(grain(i+y+z),grain(i+z+y+x),f.x),f.y),f.z);
 }
 ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
 #include <color_fragment>
 float pores=noise3(rest*2.5)-.5;
 float spots=smoothstep(.81,.96,noise3(rest*.76))*exp(-pow(abs(rest.y+20.)/16.,2.));
 diffuseColor.rgb*=1.+.075*pores+.065*(noise3(rest*.23)-.5)-spots*.27;

 // A shaven jaw and faint moustache, masked away from the lips and neck.
 vec2 q=vec2(abs(rest.x),-rest.y);
 float fade=smoothstep(-88.,-55.,rest.z)*(1.-smoothstep(96.,112.,q.y)*smoothstep(30.,60.,-rest.z));
 float beard=smoothstep(56.,83.,q.y+max(q.x-19.,0.)*1.42+6.*pores);
 float moustache=smoothstep(44.,53.,q.y)*(1.-smoothstep(13.,26.,q.x));
 float mouth=1.-smoothstep(.83,1.22,length((q-vec2(0.,63.))/vec2(26.,10.)));
 float mask=fade*(1.-mouth)*max(beard,moustache*.78);
 float socket=length((q-vec2(31.,6.))/vec2(16.,6.));
 float crease=exp(-abs(socket-1.21)*8.)*smoothstep(.5,5.,q.y)*smoothstep(0.,4.,-rest.y);
 diffuseColor.rgb*=1.-.16*crease*character.x;
 float follicle=smoothstep(.65,.91,noise3(rest*1.16));
 diffuseColor.rgb*=1.-character.x*mask*(vec3(.30,.20,.13)+.23*follicle+.045*pores);

 float front=smoothstep(-46.,-12.,rest.z);
 float age=character.y;
 float wrinkle=abs(sin(.46*rest.y+.015*q.x+.26*sin(rest.x*.15)+.32*pores));
 float lines=exp(-wrinkle*4.8)*smoothstep(19.,29.,rest.y)*(1.-smoothstep(37.,51.,rest.y))*(1.-smoothstep(21.,44.,q.x));
 vec2 delta=q-vec2(42.,.6);
 float fan=exp(-abs(sin(10.*atan(delta.y,delta.x)+.31*pores))*4.)*smoothstep(3.,9.,delta.x)*(1.-smoothstep(10.,20.,length(delta)));
 float fold=exp(-abs(q.x-17.-(q.y-43.)*.5+pores*.48)*1.1)*smoothstep(41.,49.,q.y)*(1.-smoothstep(57.,73.,q.y));
 // Fine creases follow the resting skin through each expression.
 float bags=exp(-abs(length((q-vec2(31.,4.))/vec2(17.,10.))-1.+pores*.036)*21.)
   *smoothstep(7.,12.,q.y);
 float pout=exp(-abs(q.x-25.-.18*(q.y-65.)+pores*.62)*1.2)
   *smoothstep(63.,69.,q.y)*(1.-smoothstep(75.,83.,q.y));
 float frown=exp(-abs(q.x-4.+.21*rest.y+.5*sin(rest.y*.57))*1.6)
   *smoothstep(9.,15.,rest.y)*(1.-smoothstep(20.,26.,rest.y));
 float lipLines=exp(-abs(sin(rest.x*1.14+.15*q.y+.45*pores))*6.)*exp(-pow(abs(q.y-53.)/4.,2.))*(1.-smoothstep(6.,22.,q.x));
 float furrow=exp(-abs(q.y-78.-.04*rest.x+pores*.64)*1.6)*(1.-smoothstep(8.,19.,q.x));
 float ageDetail=laxity*front*(bags*.21+pout*.21+frown*.28+lipLines*.17+furrow*.13);
 float mottling=smoothstep(.68,.93,noise3(rest*.33))*smoothstep(15.,48.,q.x);
 diffuseColor.rgb*=1.-laxity*front*.31*mottling;
 diffuseColor.rgb*=1.-ageDetail;
 float pigment=smoothstep(.69,.87,noise3(rest*.53))*exp(-pow(abs(q.y-19.)/12.,2.));
 diffuseColor.rgb*=1.-front*(.33*character.z*pigment+.37*lines*(age+motion.x)+.43*fan*(age+motion.y)+.27*fold*(age+motion.y));

 `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
 #include <normal_fragment_maps>
 float grainHeight=pores*.068-ageDetail*.56-front*age*(.21*lines+.17*fan+.21*fold);
 normal=normalize(normal+vec3(dFdx(grainHeight),dFdy(grainHeight),0.));
 roughnessFactor+=pores*.14;
 // Soft upper-lid highlights and a more reflective lower lip.
 vec2 face=vec2(abs(rest.x),rest.y);
 roughnessFactor+=.16*exp(-dot((face-vec2(30.,6.))/vec2(18.,5.),(face-vec2(30.,6.))/vec2(18.,5.)));
 vec2 lip=(face-vec2(0.,-64.))/vec2(16.,2.4);
 roughnessFactor-=.22*exp(-dot(lip,lip));
 `,
        );
  };
  return m;
}
// Shared lid curves keep the lash roots, cornea and skin together at closure.
// u runs from the tear duct to the outside corner on either side.
export function eyelid(u, blink, upper, face = faces.hale) {
  const arc = Math.max(0, 1 - u * u) ** 0.74;
  const slope = (0.94 + face.slant) * u - 0.36;
  const inner = bell((u + 0.84) / 0.15);
  const upperArc = 4.97 - 1.16 * u - 0.93 * inner;
  const lowerArc = -3.43 - 0.83 * u + 0.35 * inner;
  const height = mix(lowerArc, upperArc, upper);
  return [
    30.25 + 1.25 * face.build + face.gap + 14.45 * u,
    slope + arc * mix(height * (1 - 0.13 * face.build) * face.aperture, -1.92, blink),
    -3.6 - 1.63 * face.build + face.socket - 5.9 * u - 6.83 * u * u + 0.66 * inner,
  ];
}
function facePoint(a, h, side, s, face) {
  const k = face.build;
  const angle = (a * PI) / 144;
  let [x, y, z] = skull(h, angle, face);
  const X = abs(x),
    ax = abs(a);
  const b = (cx, cy, w, t) => bell((X - cx) / w) * bell((h - cy) / t);
  let r = 1,
    g = 1,
    l = 1;
  // Raise the underside of the jaw as it approaches the angle below the ear.
  y -= face.length * smooth((-h - 30) / 76);
  y += (3.8 - 4.2 * k) * smooth((-h - 72) / 34);
  if (h < -44) y += 7.2 * smooth((-h - 44) / 48) * smooth((-z - 12) / 66);
  // Carry the underside of the jaw into the throat. Keep this smooth
  // around the full section so both profiles join at the back of the head.
  y -= face.underChin * smooth((-h - 75) / 30) * bell((z + 38) / 29) * 9.4;
  if (ax > 72) return [x, y, z, 0.8, 0.75, 0.72];
  // Planes of cheek, temple, orbit, chin and muzzle.
  z +=
    5.3 * b(36, -24, 23, 18) +
    2.45 * b(23, -39, 20, 27) -
    1.25 * b(51, -44, 14, 17) -
    4 * b(55, 9, 13, 17) -
    6.8 * b(30, 0, 22, 13) +
    4.35 * b(23, 14, 23, 11) +
    1.5 * b(6, 10, 12, 10) +
    4.0 * b(0, -59, 24, 17) -
    1.3 * b(0, -78, 18, 4) +
    3.2 * b(0, -91, 22, 10) +
    0.95 * b(4, -51, 3, 7) -
    0.92 * b(0, -51, 2.5, 7);
  {
    // Supraorbital shelf, nasal root, malar plane and masseter.
    z +=
      k *
      (2.16 * b(24, 11, 25, 8) +
        1.6 * b(9, 14, 13, 9) -
        1.2 * b(31, -4, 22, 9) +
        1.45 * b(43, -19, 19, 14) -
        1.4 * b(42, -42, 15, 19) +
        2.8 * b(53, -62, 12, 17) +
        1.65 * b(0, -20, 11, 20) +
        1.25 * b(0, -36, 12, 8) +
        1.2 * b(12, -39, 6, 6) +
        1.55 * b(0, -56, 27, 14) +
        1.25 * b(11, -92, 15, 10) -
        0.9 * b(0, -96, 4, 7));
    y -= k * 2.32 * b(0, -38, 19, 12);
  }
  z +=
    face.cheek * b(41, -21, 21, 14) -
    face.hollow * b(45, -47, 16, 18) +
    face.brow * b(22, 13, 25, 9) +
    face.muzzle * b(0, -58, 25, 19) +
    face.socket * b(30, 0, 24, 11);
  z += face.weather * (2.1 * b(32, -10, 19, 5) - 1.65 * b(32, -16, 18, 4) + 2.8 * b(37, -72, 12, 14));
  // Cheek pads sit above the mobile jaw. A lower, more lateral volume
  // creates a jowl without moving the corners of the mouth or dental arch.
  const pad = b(37, -39, 23, 21),
    lower = b(41, -63, 20, 23);
  z +=
    face.fullness * (5.9 * pad + 3.5 * lower + 1.7 * b(21, -33, 16, 20)) +
    face.jowl * (3.5 * b(36, -76, 15, 16) - 1.5 * b(24, -79, 6, 13)) -
    face.laxity * (1.6 * b(51, 15, 13, 23) + 1.8 * b(24, -54, 4, 9));
  y -= (1.5 * face.fullness + 3.7 * face.jowl) * b(42, -79, 21, 21);
  const cheek = b(40, -26, 23, 15),
    socket = b(31, 0, 21, 12);
  g -= 0.13 * socket + 0.17 * cheek + 0.16 * b(0, -39, 20, 10);
  l -= 0.13 * cheek + 0.09 * b(0, -39, 20, 10);
  let shade =
    1 -
    0.31 * socket +
    (0.41 - 0.29 * k) * b(30, 6, 21, 9) -
    0.13 * b(55, 9, 12, 22) -
    0.18 * b(0, -79, 19, 4) -
    0.13 * b(20, -65, 6, 6) -
    0.28 * b(0, -42, 16, 4);
  {
    shade *=
      1 -
      k *
        (0.27 * b(29, 5, 25, 11) +
          0.105 * b(25, -8, 18, 4) +
          0.12 * b(10, 13, 4, 8) +
          0.08 * b(44, -44, 12, 21));
    g += k * 0.08 * cheek;
  }
  // Project the tip forward and fold the lower rows underneath the alae.
  const w = face.wings;
  y += face.noseY * b(0, -38, 18 * w, 13);
  const tip = b(0, -34, 10 * w, 8.75),
    wing = b(11.2 * w, -38, 6.2 * w, 6.4),
    naris = b(8.25 * w, -41.6, 3.75 * w, 2.2);
  z +=
    (9.6 + face.bridge) * b(0, -20, 9.2 * w, 22) +
    face.hump * b(0, -19, 7, 8) +
    (9.74 + face.tip) * tip +
    8.43 * wing +
    5.4 * b(0, -42.2, 4, 5) -
    2.81 * naris -
    1.45 * b(17 * w, -40, 2.2, 6);
  y -= 2.31 * tip + 1.5 * wing - 1.1 * naris;
  shade *= 1 - 0.92 * Math.min(1, naris * 1.6) - 0.25 * b(17 * w, -40, 2, 5);
  const jaw = s.jaw || 0,
    round = s.round || 0,
    spread = s.spread || 0,
    smile = (s.smile || 0) + (s.curl || 0) * Math.sign(x) * smooth(X / 15);
  {
    // Sneer and compression beside the nose and below the orbit.
    const tension = s.sneer || 0;
    z -= smile * k * 1.62 * bell((X - 20 + 0.48 * (h + 45)) / 4) * bell((h + 54) / 12);
    y += tension * (3.4 * b(12, -39, 11, 10) + 2.6 * b(32, -23, 17, 9));
    z += tension * (2.2 * b(12, -40, 8, 7) - 1.25 * b(22, -43, 3, 12) + 1.55 * b(32, -20, 14, 10));
  }
  const brow = (s.brow || 0) * 4 + (s.tilt || 0) * (34 - X) * 0.19;
  y += brow * b(30, 17, 28, 10) + smile * 3.6 * cheek - jaw * 10 * smooth((-h - 58) / 24);
  z += smile * (1.55 + 0.9 * k) * b(32, -34, 18, 20) - spread * 0.74 * b(21, -63, 12, 10);
  z -= jaw * 3 * smooth((-h - 60) / 27);
  // Separate upper and lower rims. At rest the inner margin rolls into the socket.
  if (ax >= 5 && ax <= 50 && abs(h) < 19) {
    const u = Math.max(-1, Math.min(1, (ax - 25) / 15));
    const top = side > 0,
      d = abs(h);
    const [rx, ry, rz] = eyelid(u, s.blink || 0, top ? 1 : 0, face);
    const across = smooth((ax - 5) / 5) * smooth((50 - ax) / 10);
    const influence = across * (1 - smooth(d / 18)) * (ax > 40 ? 1 - (ax - 40) * 0.078 : 1);
    const arc = Math.max(0, 1 - u * u) ** 0.62;
    x = Math.sign(a) * mix(X, rx, influence * (ax < 10 ? ax / 10 : 1));
    y += ry * across * (1 - d / 19) ** 1.42;
    // A rolled margin, a crease on the upper lid, a softer pad below.
    const fold = bell((d - 5.9 + u * 0.95) / 1.42);
    const roll = bell((d - 1.9) / 1.47);
    z =
      mix(z, rz, influence) +
      arc *
        (top
          ? 0.92 * roll - 1.58 * face.fold * fold + 0.84 * bell((d - 10) / 3)
          : 0.66 * roll + 0.8 * bell((d - 6.8) / 4));
    shade *=
      1 -
      across *
        smooth((44 - ax) / 6) *
        ((top ? 0.99 : 0.57) * bell(d / 2.5) + (top ? 0.49 * face.fold : 0.08) * fold * arc);
    // Start the hood away from the moving margin, so the cornea and lash
    // roots still meet at every blink weight.
    if (top) {
      const hood = face.hood * arc * bell((d - 8) / 3.25);
      z += 2.25 * hood;
      y -= 1.35 * hood;
      shade *= 1 - 0.21 * face.hood * arc * bell((d - 5) / 1.5);
      shade *= 1 - 0.37 * arc * bell((d - 3) / 3);
      g -= 0.09 * across * arc * bell((d - 4) / 5);
    }
  }
  if (ax > 24 && ax < 50) y += (2.3 + smile * (5.87 + 0.68 * k)) * bell((ax - 24) / 8) * bell((h + 65) / 12);
  if (ax <= 24 && abs(h + 65) < 15) {
    const u = a / 24,
      d = abs(h + 65),
      top = side > 0,
      f = Math.max(0, 1 - u * u),
      arc = pow(f, 0.72);
    const v = 1 - (1 - smooth(d / 15)) * (1 - smooth((ax - 19) / 5));
    const seam = -65 + (0.68 - 0.26 * k) * bell((abs(u) - 0.4) / 0.25) - 0.32 * bell(u / 0.24);
    const lift = (2.3 + smile * (5.87 + 0.68 * k)) * abs(u) ** 1.85 * bell(d / 12);
    y += lift;
    const thick = (top ? 5.55 + 1.9 * bell((abs(u) - 0.3) / 0.19) : 7.6) * (1 - 0.16 * k) * face.lips;
    const edge = seam + (top ? 0.16 + jaw * 1 : -0.16 - jaw * 10) * arc;
    y = mix(
      mix(edge, side * 15 - 65 - (top ? 0 : jaw * 10 * smooth(22 / 24)), d / 15) +
        lift -
        face.length * smooth((-h - 30) / 76),
      y,
      smooth((ax - 19) / 5),
    );
    {
      // Upper lip lifts to expose the incisors. Compress the lower lip
      // at the corners instead of folding both edges into a V.
      const rim = bell(d / 9) * arc;
      y +=
        rim *
        ((top ? 2.62 : 2.29) * smile + (top ? 3.8 : 1.3) * (s.sneer || 0) * bell((abs(u) - 0.32) / 0.47));
      y += rim * (top ? 1.8 : -1.7) * round * (1 - 2.73 * u * u);
      // Keep the lower lip rounded as the jaw drops.
      if (!top) y -= rim * jaw * 3.35 * bell((abs(u) - 0.63) / 0.29);
    }
    x = mix(
      u * (24 + k + face.smileWidth + spread * 3 + smile * (2 - 1.08 * k) - round * (4 + 2.6 * k)),
      x,
      v,
    );
    z =
      mix(8.7 + k + face.muzzle - 7.2 * u * u + round * 3, z, v) +
      arc *
        ((top ? 4.52 : 4.65) * face.lips ** 0.53 * bell((d - 3.2 * face.lips) / (3.55 * face.lips)) -
          2 * bell(d / 1.1));
    const tint = (1 - smooth((d - thick * arc + 1.2) / 2.4)) * (1 - smooth((abs(u) - 0.85) / 0.15));
    r -= 0.09 * tint;
    g -= (0.56 - 0.14 * k) * tint;
    l -= (0.43 - 0.17 * k) * tint;
    shade *= 1 - (top ? 0.24 : 0.02) * tint - 0.74 * bell(d / 1.2);
  }
  // Lift the mouth and surrounding tissue toward the shortened nasal base.
  y += (4.3 - 2.7 * k) * bell((h + 65) / 23) * bell(X / 39);
  y += Math.sign(x) * 0.78 * bell((h + 64) / 11) * bell((X - 17) / 9);
  y -= face.length * (smooth(35 / 76) - smooth((-h - 30) / 76)) * bell((h + 65) / 13);
  const settling = face.laxity * b(23, -66, 10, 13);
  y += face.cornerLift * b(22, -65, 10, 14) - settling * 1.48;
  z -= face.laxity * 1.34 * b(26, -72, 3.6, 9);
  shade *= 1 - face.laxity * (0.17 * b(27, -73, 3.2, 8) + 0.15 * b(32, -14, 16, 2.7));
  const groove = X - 16 * w + 0.43 * (h + 42);
  z -= (0.86 + 1.12 * face.weather) * bell(groove / 3.8) * bell((h + 51) / 12);
  return [x, y, z, r * shade, g * shade, l * shade];
}
export function head(group, skin, face = faces.hale) {
  // Reuse rows outside each target's influence. Preserve independent rows
  // where the same height belongs to both sides of a lip or lid seam.
  const neutral = new Map();
  const limits = {
    jaw: [-106, -49],
    round: [-80, -50],
    spread: [-106, -9],
    smile: [-106, 44],
    curl: [-106, 44],
    blink: [-19, 19],
    brow: [-36, 70],
    tilt: [-36, 70],
    sneer: [-100, 39],
  };
  return sheet(
    group,
    'Relay sculpt',
    skin,
    (grid, s) => {
      // Shared rows surround two genuine openings. Never join their upper and lower edges.
      const xs = [
        ...Array.from({ length: 13 }, (_, i) => i),
        14,
        16,
        18,
        20,
        22,
        24,
        26,
        28,
        30,
        32,
        34,
        36,
        38,
        40,
        43,
        46,
        50,
        54,
        59,
        65,
        72,
        80,
        89,
        99,
        110,
        122,
        133,
        144,
      ];
      const A = xs
        .slice(1)
        .reverse()
        .map((x) => -x)
        .concat(xs);
      for (const [ys, side] of [
        [
          [-106, -105, -103, -100, -96, -92, -88, -84, -80, -77, -74, -72, -71, -70, -69, -68, -67, -66, -65],
          -1,
        ],
        [
          [
            -65, -64, -63, -62, -61, -60, -59, -58, -56, -54, -52, -50, -48, -47, -46, -45, -44, -43, -42,
            -41, -40, -39, -38, -36, -34, -31, -28, -25, -22, -19, -16, -13, -10, -8, -6, -5, -4, -3, -2, -1,
            0,
          ],
          0,
        ],
        [
          [
            0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 13, 16, 19, 22, 25, 29, 34, 40, 47, 54, 61, 68, 75, 82, 88, 93, 98,
            102, 105, 107, 109,
          ],
          1,
        ],
      ]) {
        const bounds = limits[Object.keys(s)[0]];
        const rows = ys.map((h) => {
          const key = side + ':' + h;
          if (bounds && (h < bounds[0] || h > bounds[1])) return neutral.get(key);
          const row = A.map((a) => facePoint(a, h, side || (h < -30 ? 1 : -1), s, face));
          if (!bounds) neutral.set(key, row);
          return row;
        });
        // Relax the depth discontinuities beside the lid corners while
        // retaining the precise contour of the opening for every morph.
        for (const [j, row] of rows.entries()) {
          if (bounds && row === neutral.get(side + ':' + ys[j])) continue;
          if (abs(row[0][1]) > 21) continue;
          for (let pass = 0; pass < 4; pass++) {
            const original = row.map((p) => p[2]);
            for (let i = 1; i < row.length - 1; i++) {
              const [x, y] = row[i];
              if (row[i][2] < -24 || abs(y) > 18) continue;
              const amount = 0.84 * (bell((abs(x) - 15) / 6) + bell((abs(x) - 45) / 7)) * smooth(abs(y) / 5);
              row[i][2] = mix(original[i], 0.5 * (original[i - 1] + original[i + 1]), amount);
            }
          }
        }
        // Welding by position can split a seam when eyelid smoothing moves
        // two matching samples slightly apart. Use the original grid instead.
        grid(
          A.length - 1,
          ys.length - 1,
          (_, v, i, j) => rows[j][i],
          false,
          (i, j) => {
            const h = ys[j],
              a = abs(A[i]);
            const opening = (h === 0 && a > 10 && a < 40) || (h === -65 && a < 24);
            return [i % (A.length - 1), h, opening ? side : 0].join('/');
          },
        );
      }
    },
    [...poses, 'curl', 'sneer'],
  );
}
