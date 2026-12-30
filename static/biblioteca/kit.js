import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const slope = new T.Vector2(0.93, 1.35),
  hullOffset = slope.clone().multiplyScalar(-15),
  plazaOffset = new T.Vector2(9, 0),
  liftX = -12.5,
  span = 128,
  districtSpan = 320,
  floor = 22;
// The lawn and sidewalk are below the public terrace. The parapets prevent
// crossing between the ramp and lawn except at the bottom landing.
export const ramp = { top: 28, bottom: 48, drop: 3.2, z: -3.62, halfWidth: 2.1 };
export const garden = { west: -35.5, stairTop: -28, halfWidth: 4, rear: -30, radius: 6.4, fountain: -44 };
export function elevation(x, z) {
  const { west, stairTop, halfWidth, rear, radius } = garden;
  if (x <= west || (z < rear && Math.hypot(x, z - rear) > radius)) return -ramp.drop;
  if (x < stairTop && Math.abs(z) < halfWidth)
    return -ramp.drop * (stairTop - x) / (stairTop - west);
  if (x <= ramp.top) return 0;
  if (Math.abs(z - ramp.z) > ramp.halfWidth) return -ramp.drop;
  return -ramp.drop * Math.min(1, (x - ramp.top) / (ramp.bottom - ramp.top));
}
export const sides = [-1, 1],
  tau = 2 * Math.PI;
export function random(seed) {
  return () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}

// Extruded sections share the same instancing and offline shadow path as boxes.
function profile(points) {
  const outline = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
  return new T.ExtrudeGeometry(outline, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
}
// Map just the four corners of the exhibition banner from the entrance reference.
const banner = new T.PlaneGeometry();
[
  [440, 308],
  [517, 315],
  [450, 436],
  [543, 451],
].forEach(([x, y], i) => banner.attributes.uv.setXY(i, x / 554, 1 - y / 554));
// Four-sided splayed slab. Keep separate face normals along each folded edge.
function taper(topX, topZ) {
  const g = new T.BoxGeometry();
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++)
    if (pos.getY(i) > 0) {
      pos.setX(i, pos.getX(i) * topX);
      pos.setZ(i, pos.getZ(i) * topZ);
    }
  g.computeVertexNormals();
  return g;
}
// The auditorium curves in plan, but has a hard crease where the
// battered walls meet the chamfered soffit. Each course shares normals
// around the corners only. The small insets are the horizontal pour joints.
function auditorium() {
  const sections = [
    // elevation, back, nose, half span, corner radius
    [5.38, 10.2, 24.34, 5.33, 0.9],
    [6.78, 10.2, 26.42, 6.63, 1.65],
    [6.91, 10.2, 26.42, 6.63, 1.65],
    [9.37, 10.2, 26.08, 6.47, 1.6],
    [9.4, 10.2, 26.04, 6.43, 1.56],
    [9.43, 10.2, 26.07, 6.47, 1.6],
    [12.05, 10.2, 25.72, 6.3, 1.55],
  ];
  const rings = sections.map(([y, back, nose, half, r]) => {
    const points = [];
    for (let i = 0; i < 4; i++) {
      const x = i === 0 || i === 3 ? nose - r : back + r;
      const z = i < 2 ? half - r : r - half;
      for (let j = 0; j <= 5; j++) {
        const a = ((i + j / 5) * Math.PI) / 2;
        points.push([x + r * Math.cos(a), y, z + r * Math.sin(a)]);
      }
    }
    return points;
  });
  const pos = [],
    indices = [],
    n = rings[0].length;
  for (let i = 1; i < rings.length; i++) {
    const base = pos.length;
    pos.push(...rings[i - 1], ...rings[i]);
    for (let j = 0; j < n; j++) {
      const a = base + j,
        b = base + ((j + 1) % n);
      indices.push(a, a + n, b, b, a + n, b + n);
    }
  }
  for (const ring of [rings[0], rings.at(-1).slice().reverse()]) {
    const base = pos.length;
    pos.push(...ring);
    for (let i = 1; i + 1 < n; i++) indices.push(base, base + i, base + i + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos.flat(), 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Only the hanging photo mosaic on the north column, in perspective.
const mosaic = new T.PlaneGeometry();
[
  [501, 32],
  [557, 48],
  [503, 195],
  [559, 196],
].forEach(([x, y], i) => mosaic.attributes.uv.setXY(i, x / 739, 1 - y / 415));

// A draped flag hangs from a short diagonal staff. Taper the folds at the hoist.
const flag = new T.PlaneGeometry(1, 1, 18, 24);
for (let i = 0; i < flag.attributes.position.count; i++) {
  const u = flag.attributes.uv.getX(i),
    v = 1 - flag.attributes.uv.getY(i);
  const fold = Math.sin(15 * u + v * 2) * v * 0.12;
  flag.attributes.position.setXYZ(
    i,
    0.48 * u + fold + v * 0.19,
    1.39 * u - v * (0.72 + 2.05 * u) + fold * 0.46,
    1.09 * u + v * (0.48 - 0.65 * u) + 0.075 * Math.sin(v * 6) * u,
  );
}
flag.computeVertexNormals();
const shapes = {
  // Recoleta tower floor plate and the half-barrel greenhouse roof.
  octagon: profile([
    [-0.35, -0.5],
    [0.35, -0.5],
    [0.5, -0.35],
    [0.5, 0.35],
    [0.35, 0.5],
    [-0.35, 0.5],
    [-0.5, 0.35],
    [-0.5, -0.35],
  ]).rotateX(-Math.PI / 2),
  vault: new T.CylinderGeometry(0.5, 0.5, 1, 18, 1, false, 0, Math.PI).rotateZ(Math.PI / 2),
  mosaic,
  flag,
  reverseFlag: flag.clone().scale(1, 1, -1),
  corner: new RoundedBoxGeometry(2.9, 2.88, 3.45, 3, 0.32),
  obelisco: taper(0.51, 0.51),
  pyramid: taper(0.008, 0.008),
  crown: new T.IcosahedronGeometry(0.5, 0),
  roof: taper(0.84, 0.755),
  chamfer: taper(1.053, 1.088),
  plinth: taper(0.77, 0.82),
  // Third floor has a cranked perimeter and heavy returns at each corner.
  plate: profile([
    [-25, -18.52],
    [25, -18.52],
    [28.55, -17.7],
    [29.45, -14.5],
    [29.45, 14.5],
    [28.55, 17.7],
    [25, 18.52],
    [-25, 18.52],
    [-28.55, 17.7],
    [-29.45, 14.5],
    [-29.45, -14.5],
    [-28.55, -17.7],
  ]).rotateX(-Math.PI / 2),
  returnWall: profile([
    [24.94, -18.52],
    [28.55, -17.7],
    [29.45, -14.44],
    [27.7, -14.44],
    [24.94, -17],
  ]).rotateX(-Math.PI / 2),
  banner,
  pod: auditorium(),
  deck: profile([
    [0, -0.1],
    [1, -1.1],
    [1, -1],
    [0, 0],
  ]),
  cheek: profile([
    [0, 0],
    [1, -1],
    [1, -0.68],
    [0, 0.32],
  ]),
  pierCap: profile([
    [-3.9, 0],
    [3.9, 0],
    [4.72, 1.46],
    [4.72, 3],
    [-4.72, 3],
    [-4.72, 1.46],
  ]),
  rib: profile([
    [0, 0],
    [7.75, 1.48],
    [7.75, 2.54],
    [0, 2.54],
  ]),
  apron: profile([
    [-0.5, 0],
    [0.5, 0],
    [0.5, 0.08],
    [0.31, 0.08],
    [0.19, 0.43],
    [-0.19, 0.43],
    [-0.31, 0.08],
    [-0.5, 0.08],
  ]),

  bend: new T.TorusGeometry(0.42, 0.105, 10, 12, Math.PI / 2),
  pin: new T.CylinderGeometry(0.5, 0.5, 1, 8),
  shade: new T.SphereGeometry(0.5, 24, 10, 0, tau, 0, Math.PI / 2),
  block: new T.BoxGeometry(),
  rod: new T.CylinderGeometry(0.5, 0.5, 1, 24),
  bell: new T.CylinderGeometry(0.29, 0.5, 1, 40),
  ball: new T.SphereGeometry(0.5, 16, 10),
  leaf: new T.PlaneGeometry(),
  twig: new T.CylinderGeometry(0.28, 0.5, 1, 6),
  ring: new T.TorusGeometry(0.5, 0.046, 8, 48).rotateX(Math.PI / 2),
};
export function builder(parent, materials) {
  const batches = new Map(),
    dummy = new T.Object3D();
  function put(shape, kind, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    const key = shape + kind;
    if (!batches.has(key)) batches.set(key, { shape, kind, items: [] });
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    if (rx.isQuaternion) dummy.quaternion.copy(rx);
    else dummy.rotation.set(rx, ry, rz);
    dummy.updateMatrix();
    batches.get(key).items.push([dummy.matrix.clone(), new T.Color(color)]);
  }
  function beam(kind, color, a, b, w, shape = 'twig') {
    const p = new T.Vector3(...a),
      q = new T.Vector3(...b),
      v = q.clone().sub(p);
    const m = p.lerp(q, 0.5);
    put(
      shape,
      kind,
      color,
      m.x,
      m.y,
      m.z,
      w,
      v.length(),
      w,
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()),
    );
  }
  function flush() {
    for (const { shape, kind, items } of batches.values()) {
      const mesh = new T.InstancedMesh(shapes[shape], materials[kind], items.length);
      items.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, color);
      });
      mesh.name = kind;
      parent.add(mesh);
    }
    batches.clear();
  }
  return { put, box: put.bind(null, 'block'), beam, flush };
}

export function sign(parent, text, x, y, z, width, height, bg = '#15272b', color = '#ffeac3') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = Math.round((1024 * height) / width);
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '600 ' + Math.min(0.56 * c.height, 1640 / text.length) + 'px Arial';
  g.fillText(text, 512, c.height * 0.52, 950);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const mesh = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({ map }));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
