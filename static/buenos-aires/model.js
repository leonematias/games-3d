import * as T from '/games-3d/static/nuclear-tank-mobile/vendor/three.module.js';
const v = (x, y, z) => new T.Vector3(x, y, z);
const box = new T.BoxGeometry(1, 1, 1),
  ball = new T.IcosahedronGeometry(1, 0);
const cylinder = new T.CylinderGeometry(1, 1, 1, 8),
  cone = new T.ConeGeometry(1, 1, 6);
const shared = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.92,
  flatShading: true,
  side: T.DoubleSide,
});
const dummy = new T.Object3D(),
  shade = new T.Color(),
  vertex = v(0, 0, 0);
// Bake scenery into one draw call per moving group. All dimensions are in chart metres.
class Model {
  constructor() {
    this.pos = [];
    this.col = [];
  }
  form(geo, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(rx, ry, rz);
    dummy.updateMatrix();
    shade.set(color);
    const a = geo.attributes.position,
      idx = geo.index;
    for (let i = 0; i < (idx?.count ?? a.count); i++) {
      vertex.fromBufferAttribute(a, idx ? idx.getX(i) : i).applyMatrix4(dummy.matrix);
      this.pos.push(vertex.x, vertex.y, vertex.z);
      this.col.push(shade.r, shade.g, shade.b);
    }
  }
  block(c, x, y, z, w, h, d, ry = 0) {
    this.form(box, c, x, y, z, w, h, d, 0, ry);
  }
  tri(c, a, b, d) {
    shade.set(c);
    for (const p of [a, b, d]) {
      this.pos.push(...p);
      this.col.push(shade.r, shade.g, shade.b);
    }
  }
  quad(c, a, b, d, e) {
    this.tri(c, a, b, d);
    this.tri(c, a, d, e);
  }
  pole(c, a, b, r) {
    const dir = b.clone().sub(a),
      mid = a.clone().lerp(b, 0.5);
    const q = new T.Quaternion().setFromUnitVectors(v(0, 1, 0), dir.clone().normalize()),
      e = new T.Euler().setFromQuaternion(q);
    this.form(cylinder, c, mid.x, mid.y, mid.z, r, dir.length(), r, e.x, e.y, e.z);
  }
  mesh() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    return new T.Mesh(g, shared);
  }
}
function rng(seed) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export { Model, box, ball, cone, cylinder, v, rng };
