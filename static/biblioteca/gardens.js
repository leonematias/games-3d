import * as T from 'three';
import { random, sides, tau, ramp, garden } from './kit.js';

const stone = 0xe2d6c4,
  iron = 0x253130,
  blue = 0x377da2;
const { west, stairTop, halfWidth, rear, radius, fountain } = garden;
const y = -ramp.drop;

// Narrow central spray and a ring of inward jets. The geometry stores launch
// velocities, so the entire fountain needs one draw and no per-drop updates.
function spray(land) {
  const rand = random(641);
  const velocity = [],
    phase = [];
  for (let j = 0; j < 20; j++) {
    const a = (tau * j) / 20;
    for (let i = 0; i < 68; i++) {
      const central = j % 4 === 0;
      const speed = (central ? 0.29 : -1.58) + (rand() - 0.5) * 0.21;
      const angle = a + (rand() - 0.5) * 0.081;
      velocity.push(
        Math.cos(angle) * speed,
        (central ? 6.85 : 5.45) + rand() * 0.54,
        Math.sin(angle) * speed,
      );
      phase.push(rand(), central ? 0 : 2.28);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(velocity, 3));
  geometry.setAttribute('jet', new T.Float32BufferAttribute(phase, 2));
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 1.3, 0), 3);
  const clock = { value: 0 };
  const mist = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms: { clock },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      attribute vec2 jet;
      uniform float clock;
      varying float fade;
      void main() {
        float duration=position.y/4.905;
        float t=fract(jet.x+clock/duration)*duration;
        vec3 p=position*t;
        p.y-=4.905*t*t;
        p.xz-=normalize(position.xz)*jet.y;
        vec4 v=modelViewMatrix*vec4(p,1.);
        fade=0.78*(1.-smoothstep(30.,65.,-v.z));
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(28./max(1.,-v.z),1.,9.);
      }`,
      fragmentShader: `
      varying float fade;
      void main(){
        float a=1.-smoothstep(.15,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(.73,.93,1.,fade*a);
      }`,
    }),
  );
  mist.name = 'Plaza del Lector fountain';
  mist.position.set(fountain, y + 0.54, 0);
  mist.onBeforeRender = () => {
    clock.value = performance.now() * 0.001;
  };
  land.add(mist);
}

function readerGarden({ box, put }, wall) {
  // The cobbled paths join on either side of a low, blue-lined basin.
  const width = 21;
  box('grass', 0xbabe82, west - width / 2, y - 0.12, 0, width, 0.2, 112);
  box('paving', 0xdccab7, west - width / 2, y - 0.08, 0, width, 0.16, 3.36);
  box('paving', 0xe1ccb6, fountain, y - 0.06, 0, 4.1, 0.14, 43);
  put('rod', 'paving', 0xe9d7bc, fountain, y, 0, 11.2, 0.09, 11.2);
  put('rod', 'stone', 0xc2aa91, fountain, y + 0.23, 0, 6.35, 0.42, 6.35);
  put('rod', 'stone', 0xefe5d2, fountain, y + 0.438, 0, 6.48, 0.09, 6.48);
  put('rod', 'metal', blue, fountain, y + 0.49, 0, 5.92, 0.04, 5.92);
  put('rod', 'window', 0x6dbadc, fountain, y + 0.518, 0, 5.81, 0.025, 5.81);
  for (let j = 0; j < 20; j++) {
    if (j % 4 === 0) continue;
    const a = (tau * j) / 20;
    put(
      'pin',
      'metal',
      0x99794a,
      fountain + 2.28 * Math.cos(a),
      y + 0.52,
      2.28 * Math.sin(a),
      0.091,
      0.1,
      0.091,
    );
  }
  // Cut the corners of the collision outline for walking around the rim.
  for (const [w, d] of [
    [6.46, 2.4],
    [4.65, 4.65],
    [2.4, 6.46],
  ])
    wall(fountain, 0, w, d, true);
  for (const s of sides) {
    for (const x of [-49.9, -38.6]) bench(box, wall, x, y, s * 6.4, Math.sign(x - fountain));
    for (const z of [s * 8.2, s * 14.2]) {
      const x = -48.46;
      wall(x, z, 0.32, 0.32);
      put('pin', 'metal', iron, x, y + 1.96, z, 0.11, 3.92, 0.11);
      put('pin', 'metal', iron, x, y + 0.48, z, 0.27, 0.96, 0.27);
      put('pin', 'lit', 0xffedc2, x, y + 4.02, z, 0.46, 0.56, 0.46);
      put('twig', 'metal', iron, x, y + 4.44, z, 0.69, 0.34, 0.69);
      for (const k of sides) box('metal', iron, x + k * 0.209, y + 4.02, z, 0.047, 0.61, 0.082);
    }
    // Posters and the low rail along the edge of the lawn.
    for (let j = 0; j < 6; j++) {
      const z = s * (12 + j * 2.58);
      for (const k of sides) box('metal', iron, -52, y + 1.21, z + 0.83 * k, 0.076, 2.42, 0.061);
      box('metal', iron, -52, y + 1.62, z, 0.085, 1.36, 1.78);
      box('metal', j % 2 ? 0xc8b59f : 0xd7ceba, -51.93, y + 1.62, z, 0.05, 1.25, 1.65);
      if (j % 2 === 0) box('metal', 0x9b4737, -51.89, y + 1.62, z, 0.02, 1.14, 0.78);
    }
    wall(-52, s * 18.45, 0.13, 14.8);
  }
}

// Separate the upper deck from the lawns. Keep the same elevations and
// boundaries as the walk controller. The curved lookout ends over the garden.
export function grounds(land, batches, wall, bake) {
  const { box, put, beam } = batches;
  const length = stairTop - west;
  const paving = (x0, x1, z0, z1) =>
    box('paving', 0xc3c1c2, (x0 + x1) / 2, -0.28, (z0 + z1) / 2, x1 - x0, 0.55, z1 - z0);
  paving(stairTop, ramp.top, rear, 56);
  paving(west, stairTop, rear, -halfWidth);
  paving(west, stairTop, halfWidth, 56);
  const n = 20;
  for (let i = 0; i < n; i++) {
    const top = (y * (i + 0.5)) / n;
    box(
      'stone',
      stone,
      stairTop - (length * (i + 0.5)) / n,
      (top + y) / 2 - 0.05,
      0,
      length / n,
      top - y + 0.1,
      2 * halfWidth,
    );
  }
  for (const s of sides) {
    const z = halfWidth * s;
    box('stone', stone, west + length / 2, y / 2 + 0.22, z, length, 0.44 - y, 0.32);
    wall(west + length / 2, z, length, 0.32);
    beam('metal', blue, [west, y + 0.95, z - s * 0.37], [stairTop, 0.95, z - s * 0.37], 0.086, 'pin');
    for (let j = 0; j <= 5; j++)
      put(
        'pin',
        'metal',
        iron,
        west + (length * j) / 5,
        y * (1 - j / 5) + 0.48,
        z - s * 0.37,
        0.054,
        0.96,
        0.054,
      );
    const end = s < 0 ? rear : 56,
      dz = Math.abs(end - z),
      mid = (end + z) / 2;
    box('stone', stone, west + 0.11, y / 2, mid, 0.36, -y, dz);
    box('stone', 0xb5a690, west + 0.08, 0.28, mid, 0.54, 0.63, dz);
    wall(west + 0.08, mid, 0.54, dz, 0.6);
    for (let j = 0; j < 4; j++) {
      const pz = s * (7 + 4.2 * j);
      put('rod', 'stone', 0xbfb29a, west - 0.15, -1.65, pz, 1.53, 0.24, 1.53, 0, 0, Math.PI / 2);
      put('rod', 'metal', 0x172335, west - 0.29, -1.65, pz, 1.27, 0.09, 1.27, 0, 0, Math.PI / 2);
    }
  }
  // The rear planters flank the walk to the lookout. Keep the cross path
  // between the end of the handrails and the tree beds clear.
  for (const s of sides) {
    const x = 14 * s;
    wall(x, -25, 4.8, 5.5, true);
    put('octagon', 'stone', stone, x, 0.23, -25, 4.8, 0.46, 5.5);
    put('octagon', 'grass', 0xa2b56c, x, 0.44, -25, 4.27, 0.08, 4.97);
    for (const k of sides) box('stone', stone, x + 2.28 * k, 0.44, -25, 0.55, 0.14, 3.85);
  }
  // Low round blue cap on the auditorium terrace, clear of the ramp.
  wall(22, 5.6, 2.94, 2.94, true);
  put('rod', 'stone', stone, 22, 0.15, 5.6, 2.94, 0.3, 2.94);
  put('rod', 'metal', iron, 22, 0.32, 5.6, 2.44, 0.07, 2.44);
  put('ball', 'metal', 0x3486c8, 22, 0.36, 5.6, 2.25, 0.19, 2.25);
  readerGarden(batches, wall);
  perimeter(batches, wall);
  if (!bake) spray(land);
  box('grass', 0xb5b77d, (west + ramp.top) / 2, y - 0.12, (rear - 56) / 2, ramp.top - west, 0.2, 56 + rear);
  box('stone', stone, (west + ramp.top) / 2, y / 2, rear + 0.16, ramp.top - west, -y, 0.32);
  for (const s of sides) {
    const end = s < 0 ? west : ramp.top,
      len = Math.abs(end) - radius,
      x = (end + s * radius) / 2;
    wall(x, rear, len, 0.54, 0.9);
    box('stone', 0xab9b8c, x, -0.34, rear, len, 1.83, 0.52);
    box('stone', stone, x, 0.82, rear, len, 0.15, 0.38);
    const bays = Math.ceil(len / 4.2);
    for (let j = 0; j < bays; j++) {
      const px = x + len * ((j + 0.5) / bays - 0.5);
      box('stone', stone, px, 0.66, rear, 0.29, 0.29, 0.32);
      box('metal', 0x162028, px, -2.09, rear, 2, 0.84, 0.12);
      for (const k of sides)
        put('pin', 'metal', 0x162028, px + k, -2.09, rear, 0.84, 0.11, 0.84, Math.PI / 2);
    }
  }
  put('rod', 'stone', 0xcabcaa, 0, -0.354, rear, radius * 2, 0.73, radius * 2);
  // Approximate the curved parapet with overlapping tangent segments.
  const bays = 24;
  for (let j = 0; j < bays; j++) {
    const a = (Math.PI * (j + 0.5)) / bays,
      x = radius * Math.cos(a),
      z = rear - radius * Math.sin(a);
    const width = 2 * radius * Math.tan(Math.PI / (2 * bays));
    const height = 2.49 - 0.68 * Math.cos(a);
    box('stone', stone, x, 0.95 - height / 2, z, width + 0.06, height, 0.39, 0, a - Math.PI / 2);
    wall(x, z, Math.sin(a) * width + 0.37, Math.abs(Math.cos(a)) * width + 0.37, 0.95);
  }
}

// With no side specified, face the library from the front of the terrace.
function bench(box, wall, x, base, z, side = 0) {
  function part(material, color, offset, height, along, depth, h, width) {
    if (side) box(material, color, x + side * offset, base + height, z + along, depth, h, width);
    else box(material, color, x + along, base + height, z + offset, width, h, depth);
  }
  wall(x, z, side ? 0.85 : 3.14, side ? 3.14 : 0.85, base + 1.15);
  for (let j = 0; j < 5; j++) {
    part('wood', 0xbda47a, (j - 2) * 0.15, 0.5, 0, 0.134, 0.088, 3.08);
    part('wood', 0xd2be96, 0.31 + j * 0.024, 0.63 + j * 0.117, 0, 0.068, 0.1, 3.08);
  }
  for (const k of sides) {
    part('metal', iron, 0, 0.23, k * 1.14, 0.57, 0.48, 0.087);
    part('metal', iron, 0.4, 0.82, k * 1.14, 0.065, 0.65, 0.07);
  }
}

function perimeter({ box }, wall) {
  const edge = 55.5,
    street = 63.8,
    path = -56;
  const centre = (west + ramp.top) / 2,
    width = ramp.top - west;
  box('stone', stone, centre, (1 + y) / 2, edge, width, 1 - y, 0.58);
  box('stone', 0xf1e8dd, centre, 1.02, edge, width, 0.08, 0.66);
  wall(centre, edge, width, 0.66, 1.06);
  for (const x of [-30, 21.5]) {
    bench(box, wall, x, 0, 52);
    // A contrasting strip frames the seats, leaving room to pass behind them.
    for (const s of sides) box('stone', 0xb39c82, x + s * 2.34, 0, 52.14, 0.13, 0.008, 6.12);
  }

  // Continuous low ironwork at street level, including gaps between plantings.
  function fence(start, end, cross, vertical = false) {
    const length = end - start,
      mid = (start + end) / 2;
    function rail(kind, color, height, h, depth) {
      if (vertical) box(kind, color, cross, y + height, mid, depth, h, length);
      else box(kind, color, mid, y + height, cross, length, h, depth);
    }
    if (vertical) wall(cross, mid, 0.28, length, y + 1.08);
    else wall(mid, cross, length, 0.28, y + 1.08);
    rail('stone', 0xb7aa95, 0.055, 0.25, 0.28);
    for (const level of [0.42, 0.72, 1.035]) rail('metal', iron, level, 0.052, 0.068);
    const count = Math.ceil(length / 2.25);
    for (let i = 0; i <= count; i++) {
      const along = start + (length * i) / count;
      box('metal', iron, vertical ? cross : along, y + 0.63, vertical ? along : cross, 0.075, 0.9, 0.075);
    }
  }
  for (const x of [path, street]) fence(-edge, edge, x, true);
  fence(path, street, -edge);
  fence(path, west, edge);
  fence(ramp.top, street, edge);
}
