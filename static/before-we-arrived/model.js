import * as T from 'three';

export const pi = Math.PI;
export const v = (...args) => new T.Vector3(...args);
export function place(parent, obj, x, y, z) {
  parent.add(obj);
  obj.position.set(x, y, z);
  return obj;
}
export const group = (p, ...a) => place(p, new T.Group(), ...a);
export const metal = (color, roughness = 0.55, metalness = 0.18) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });
export const lit = (color, n = 1) => new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(n) });
const mats = new Map();
export function model(p, g, m, x, y, z) {
  if (!m.isMaterial) {
    if (!mats.has(m)) mats.set(m, metal(m));
    m = mats.get(m);
  }
  const obj = place(p, new T.Mesh(g, m), x, y, z);
  obj.castShadow = obj.receiveShadow = !m.isMeshBasicMaterial;
  return obj;
}
const cube = new T.BoxGeometry();
export function box(p, m, x, y, z, w, h, d) {
  const obj = model(p, cube, m, x, y, z);
  obj.scale.set(w, h, d);
  return obj;
}
export function cyl(p, m, x, y, z, r, h, axis = 'y', r2 = r) {
  const obj = model(p, new T.CylinderGeometry(r, r2, h, 32), m, x, y, z);
  if (axis === 'x') obj.rotation.z = -pi / 2;
  if (axis === 'z') obj.rotation.x = pi / 2;
  return obj;
}
export function tube(p, m, r, ...pts) {
  const path = new T.CatmullRomCurve3(pts.map((a) => v(...a)));
  return model(p, new T.TubeGeometry(path, 32, r, 8), m, 0, 0, 0);
}
export function decal(p, words, x, y, z, w, h, ink = '#232528', bg = '#d2cabe') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round((512 * h) / w);
  const c = canvas.getContext('2d');
  c.fillStyle = bg;
  c.fillRect(0, 0, 512, canvas.height);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'bold ' + Math.round(canvas.height * 0.68) + 'px Helvetica';
  c.fillStyle = ink;
  c.fillText(words, 256, canvas.height * 0.53, 480);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return model(p, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }), x, y, z);
}
export function sun(scene, x, y, z, color, power, width) {
  const key = place(scene, new T.DirectionalLight(color, power), x, y, z);
  if (width) {
    key.castShadow = true;
    Object.assign(key.shadow.camera, {
      left: -width,
      right: width,
      top: width,
      bottom: -width,
      near: 0.1,
      far: 160,
    });
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.normalBias = 0.014;
    key.shadow.bias = -0.00016;
  }
  return key;
}
export function panel(p, x, y, z, size = 1) {
  const a = group(p, x, y, z);
  a.scale.setScalar(size);
  box(a, 0xb1b4b7, 0, 0, 0, 3.25, 0.08, 1.85);
  for (let i = -3; i <= 3; i++)
    for (let j = -2; j <= 2; j++) box(a, 0x172949, i * 0.45, 0.045, j * 0.35, 0.439, 0.02, 0.338);
  return a;
}

// Bake fixed details that share a box material into a single instanced draw.
// Anything articulated stays out of this pass.
export function batchBoxes(root, moving = []) {
  const groups = new Map();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (o.geometry !== cube || moving.includes(o)) return;
    if (!groups.has(o.material)) groups.set(o.material, []);
    groups.get(o.material).push(o);
  });
  const inverse = root.matrixWorld.clone().invert();
  for (const [mat, items] of groups) {
    if (items.length < 4) continue;
    const mesh = new T.InstancedMesh(cube, mat, items.length);
    mesh.castShadow = mesh.receiveShadow = items[0].castShadow;
    items.forEach((item, i) => {
      mesh.setMatrixAt(i, item.matrixWorld.clone().premultiply(inverse));
      item.removeFromParent();
    });
    root.add(mesh);
  }
}
