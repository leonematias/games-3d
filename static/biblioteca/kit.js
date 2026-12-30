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
export const ramp = { top: 28, bottom: 48, drop: 3.2, z: 3.62, halfWidth: 2.1 };
export function elevation(x, z) {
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
  obelisco: taper(.51,.51),
  pyramid: taper(.008,.008),
  crown: new T.IcosahedronGeometry(.5,0),
  roof: taper(0.84, 0.755),
  chamfer: taper(1.053, 1.088),
  plinth: taper(0.77, 0.82),
  haunch: profile([
    [-0.5, 0],
    [0.27, 0],
    [0.5, 1],
    [-0.5, 1],
  ]),
  banner,
  pod: new RoundedBoxGeometry(8.5, 5.7, 13.6, 3, 1.05),
  incline: profile([
    [0, -1],
    [1, -1],
    [1, 0],
    [0, 1],
  ]),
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
