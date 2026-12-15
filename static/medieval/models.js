import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TgcLoader } from '../meshviewer/tgc-loader.js';

// Code-built props for Medieval (banner, pickups, fire pots, tents, camp fires,
// watch posts, hay) and the MeshCreator library loader for the vegetation.
// Lengths in metres, up is +Y, forward is +Z.

const MODEL_ROOT = '/games-3d/meshes/files/Meshes/';
const tgc = new TgcLoader({ fileRoot: MODEL_ROOT, anisotropy: 4 });
const modelCache = new Map();

export const MAT = {
  dark: new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 0.8, metalness: 0.2 }),
  iron: new THREE.MeshStandardMaterial({ color: 0x4a4c50, roughness: 0.55, metalness: 0.7 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xa8acb2, roughness: 0.35, metalness: 0.85 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x7a5630, roughness: 0.9 }),
  woodDark: new THREE.MeshStandardMaterial({ color: 0x4a331c, roughness: 0.92 }),
  stone: new THREE.MeshStandardMaterial({ color: 0x8a8884, roughness: 0.95 }),
  stoneDark: new THREE.MeshStandardMaterial({ color: 0x5e5c58, roughness: 0.95 }),
  thatch: new THREE.MeshStandardMaterial({ color: 0xb08a4a, roughness: 1 }),
  canvas: new THREE.MeshStandardMaterial({ color: 0xcfc2a4, roughness: 0.95, side: THREE.DoubleSide }),
  gold: new THREE.MeshStandardMaterial({ color: 0xd8b040, roughness: 0.4, metalness: 0.8 }),
  crimson: new THREE.MeshStandardMaterial({ color: 0x8a1f24, roughness: 0.8 }),
  hay: new THREE.MeshStandardMaterial({ color: 0xc8a850, roughness: 1 }),
  charred: new THREE.MeshStandardMaterial({ color: 0x151412, roughness: 1, metalness: 0.1 }),
  flame: new THREE.MeshBasicMaterial({ color: 0xff9a3a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
};

export function sh(mesh) { mesh.castShadow = true; mesh.receiveShadow = true; return mesh; }

// Collect geometries with transforms, then merge them into one mesh per material.
export class Builder {
  constructor() { this.parts = new Map(); }
  add(geo, mat, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
    const g = geo.clone();
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    g.applyMatrix4(m);
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
    return this;
  }
  box(w, h, d, mat, o) { return this.add(new THREE.BoxGeometry(w, h, d), mat, o); }
  cyl(rt, rb, h, mat, o, seg = 14) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), mat, o); }
  sphere(r, mat, o, seg = 14) { return this.add(new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))), mat, o); }
  cone(r, h, mat, o, seg = 10) { return this.add(new THREE.ConeGeometry(r, h, seg), mat, o); }
  build(group) {
    for (const [mat, geos] of this.parts) {
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      group.add(sh(new THREE.Mesh(merged, mat)));
    }
    return group;
  }
}

// The banner: a tall pole, a heraldic cloth and a beam of light so it shows from afar.
export function buildBanner() {
  const g = new THREE.Group();
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 8, 10), MAT.woodDark)).translateY(4));
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.5, 12), MAT.stone)).translateY(0.25));
  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 8), MAT.gold);
  finial.position.y = 8.3;
  g.add(finial);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 8), MAT.woodDark);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(1.0, 7.9, 0);
  g.add(bar);
  // The cloth hangs from the crossbar: a gold lion on crimson.
  const clothGeo = new THREE.PlaneGeometry(2.0, 2.8, 10, 14);
  clothGeo.translate(0, -1.4, 0);
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 176;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#8a1f24';
  ctx.fillRect(0, 0, 128, 176);
  ctx.fillStyle = '#d8b040';
  ctx.fillRect(0, 0, 128, 10); ctx.fillRect(0, 150, 128, 6);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 ? 14 : 34;
    ctx.lineTo(64 + Math.cos(a) * r, 80 + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a1f24';
  ctx.beginPath(); ctx.arc(64, 80, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d8b040';
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(10 + i * 32, 176); ctx.lineTo(26 + i * 32, 176); ctx.lineTo(18 + i * 32, 160); ctx.closePath(); ctx.fill(); }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const cloth = new THREE.Mesh(clothGeo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.9 }));
  cloth.position.set(1.0, 7.85, 0);
  cloth.castShadow = true;
  g.add(cloth);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.4, 80, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe060, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 40;
  g.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.2, 40), new THREE.MeshBasicMaterial({ color: 0xffe060, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.2;
  g.add(ring);
  // The banner is chained to its base until the captain's key opens the lock.
  const lock = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.2 + i * 0.02, 0.03, 6, 14), MAT.iron);
    link.rotation.x = Math.PI / 2;
    link.position.y = 0.7 + i * 0.22;
    lock.add(link);
  }
  const padlock = sh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.1), MAT.gold));
  padlock.position.set(0.26, 0.95, 0);
  lock.add(padlock);
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 6, 12, Math.PI), MAT.iron);
  shackle.position.set(0.26, 1.08, 0);
  lock.add(shackle);
  g.add(lock);
  const basePos = clothGeo.attributes.position.array.slice();
  function update(t) {
    const pos = clothGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = basePos[i * 3];
      const y = basePos[i * 3 + 1];
      const k = -y / 2.8;
      pos.setZ(i, Math.sin(y * 2.4 - t * 4) * 0.14 * k + Math.sin(x * 3 + t * 3) * 0.05 * k);
    }
    pos.needsUpdate = true;
    clothGeo.computeVertexNormals();
    ring.scale.setScalar(1 + Math.sin(t * 3) * 0.06);
    beam.material.opacity = 0.1 + Math.sin(t * 2) * 0.03;
  }
  return { root: g, update, cloth, lock };
}

// Pickups: a small wooden chest with a glowing band and a ground ring.
const chestGeo = new THREE.BoxGeometry(1.0, 0.7, 0.7);
const lidGeo = new THREE.CylinderGeometry(0.36, 0.36, 1.0, 10, 1, false, 0, Math.PI);
const bandGeo = new THREE.BoxGeometry(1.04, 0.16, 0.74);
const ringGeo = new THREE.RingGeometry(1.3, 1.7, 32);
export function buildPickup(color) {
  const g = new THREE.Group();
  const chest = sh(new THREE.Mesh(chestGeo, MAT.wood));
  chest.position.y = 0.75;
  const lid = sh(new THREE.Mesh(lidGeo, MAT.woodDark));
  lid.rotation.z = Math.PI / 2;
  lid.position.y = 1.1;
  const band = new THREE.Mesh(bandGeo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.5, roughness: 0.4 }));
  band.position.y = 0.75;
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.12;
  const spin = new THREE.Group();
  spin.add(chest, lid, band);
  g.add(spin, ring);
  return { root: g, spin, ring, band };
}

// Fire pot: an iron brazier on three legs, full of burning pitch.
export function buildFirepot() {
  const g = new THREE.Group();
  const b = new Builder();
  b.cyl(0.5, 0.38, 0.55, MAT.iron, { y: 0.75 }, 12);
  b.cyl(0.52, 0.52, 0.06, MAT.dark, { y: 1.02 }, 12);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    b.cyl(0.035, 0.035, 0.6, MAT.iron, { x: Math.cos(a) * 0.3, y: 0.3, z: Math.sin(a) * 0.3, rx: Math.sin(a) * 0.25, rz: -Math.cos(a) * 0.25 }, 6);
  }
  b.cyl(0.42, 0.42, 0.1, MAT.charred, { y: 1.0 }, 12);
  b.build(g);
  return g;
}

// Camp tent: an A-frame of canvas on two poles.
export function buildTent() {
  const g = new THREE.Group();
  const shape = new THREE.Shape([new THREE.Vector2(-1.6, 0), new THREE.Vector2(1.6, 0), new THREE.Vector2(0, 2.0)]);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 3.2, bevelEnabled: false });
  geo.translate(0, 0, -1.6);
  const canvas = sh(new THREE.Mesh(geo, MAT.canvas));
  g.add(canvas);
  const b = new Builder();
  b.cyl(0.05, 0.05, 2.1, MAT.woodDark, { y: 1.05, z: 1.62 }, 6);
  b.cyl(0.05, 0.05, 2.1, MAT.woodDark, { y: 1.05, z: -1.62 }, 6);
  b.cyl(0.04, 0.04, 3.4, MAT.woodDark, { y: 2.02, rx: Math.PI / 2 }, 6);
  b.build(g);
  return g;
}

// Camp fire: a ring of stones round logs.
export function buildCampfire() {
  const g = new THREE.Group();
  const b = new Builder();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    b.sphere(0.18, MAT.stoneDark, { x: Math.cos(a) * 0.75, y: 0.1, z: Math.sin(a) * 0.75, sx: 1, sy: 0.7, sz: 1 }, 8);
  }
  for (let i = 0; i < 4; i++) b.cyl(0.07, 0.07, 1.0, MAT.charred, { y: 0.14 + (i % 2) * 0.1, ry: i * 0.8, rz: Math.PI / 2 }, 6);
  b.build(g);
  return g;
}

// Watch post: a wooden platform on four legs with a railing, for a camp guard.
export function buildWatchPost(h = 4.5) {
  const g = new THREE.Group();
  const b = new Builder();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(0.1, 0.12, h, MAT.woodDark, { x: sx * 1.1, y: h / 2, z: sz * 1.1 }, 7);
  b.box(2.8, 0.14, 2.8, MAT.wood, { y: h });
  for (const s of [-1, 1]) {
    b.box(2.8, 0.06, 0.06, MAT.woodDark, { y: h + 1.0, z: s * 1.37 });
    b.box(0.06, 0.06, 2.8, MAT.woodDark, { y: h + 1.0, x: s * 1.37 });
    for (let i = -1; i <= 1; i++) { b.box(0.06, 1.0, 0.06, MAT.woodDark, { x: i * 1.3, y: h + 0.5, z: s * 1.37 }); b.box(0.06, 1.0, 0.06, MAT.woodDark, { x: s * 1.37, y: h + 0.5, z: i * 1.3 }); }
  }
  for (let i = 0; i < 6; i++) b.box(0.6, 0.05, 0.12, MAT.wood, { x: 1.4, y: 0.6 + i * (h - 0.9) / 5, z: -0.6 + i * 0.2 });
  b.build(g);
  return g;
}

// A torch stand: an iron tripod holding a burning torch the knight can take.
export function buildTorchStand() {
  const g = new THREE.Group();
  const b = new Builder();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    b.cyl(0.025, 0.025, 1.0, MAT.iron, { x: Math.cos(a) * 0.22, y: 0.5, z: Math.sin(a) * 0.22, rx: Math.sin(a) * 0.22, rz: -Math.cos(a) * 0.22 }, 6);
  }
  b.add(new THREE.TorusGeometry(0.07, 0.015, 6, 12), MAT.iron, { y: 1.0, rx: Math.PI / 2 });
  b.cyl(0.02, 0.025, 0.7, MAT.woodDark, { y: 1.25 }, 8);
  b.cyl(0.045, 0.04, 0.14, MAT.dark, { y: 1.62 }, 8);
  b.build(g);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.position.y = 1.74;
  g.add(glow);
  const light = new THREE.PointLight(0xffa040, 10, 14, 2);
  light.position.y = 1.8;
  g.add(light);
  return { root: g, light, flameY: 1.74 };
}

export function buildHayBale() {
  const g = new THREE.Group();
  const bale = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.2, 14), MAT.hay));
  bale.rotation.z = Math.PI / 2;
  bale.position.y = 0.7;
  g.add(bale);
  return g;
}

// ------------------------------------------------------- library models
export function loadModel(folder, { file = null } = {}) {
  const key = `${folder}/${file ?? ''}`;
  if (modelCache.has(key)) return modelCache.get(key);
  const name = folder.split('/').pop();
  const p = (async () => {
    let res = await fetch(`${MODEL_ROOT}${folder}/${file ?? `${name}-TgcScene.xml`}`);
    if (!res.ok && !file) res = await fetch(`${MODEL_ROOT}${folder}/${name}.max-TgcScene.xml`);
    if (!res.ok) throw new Error(`model ${name}: ${res.status}`);
    const { object, stats } = await tgc.load(await res.text(), { xmlDir: folder, anisotropy: 4 });
    if (stats.missing.length) console.warn(`model ${name}: missing textures`, stats.missing);
    object.traverse((n) => {
      if (!n.isMesh) return;
      n.castShadow = true;
      n.receiveShadow = true;
      const mats = [].concat(n.material);
      n.material = mats.map((m) => new THREE.MeshStandardMaterial({
        map: m.map || null, color: m.color ? m.color.clone() : 0xffffff, roughness: 0.88, metalness: 0.02,
        transparent: !!m.transparent, alphaTest: m.alphaTest || 0, side: m.side ?? THREE.FrontSide
      }));
      if (n.material.length === 1) n.material = n.material[0];
    });
    const box = new THREE.Box3().setFromObject(object);
    return { object, box, size: box.getSize(new THREE.Vector3()) };
  })();
  modelCache.set(key, p);
  p.catch(() => modelCache.delete(key));
  return p;
}

// Rocks, bushes and grass are scaled to a height next to a 1.85 m knight.
// Trees are the procedural meshes, authored in centimetres and already a
// forest height (about 6–17 m). Forcing every species to one height turned
// a wide oak and a narrow pine into the same blob.
export const PROP_HEIGHT = { tree: 14, rock: 2.2, bush: 1.4, grass: 0.7 };
export function propHeight(kind) { return PROP_HEIGHT[kind] ?? PROP_HEIGHT.bush; }

const CM_TO_M = 0.01;

// Horizontal radius of the opaque bark in the bottom of the mesh, in file units.
function barkBaseRadius(root, height) {
  let maxR = 0;
  let samples = 0;
  const yCut = height * 0.16;
  root.traverse((node) => {
    if (!node.isMesh || !node.geometry?.attributes?.position) return;
    const pos = node.geometry.attributes.position;
    const groups = node.geometry.groups.filter((g) => g.materialIndex === 0);
    const spans = groups.length ? groups : [{ start: 0, count: pos.count }];
    for (const group of spans) {
      const end = Math.min(pos.count, group.start + group.count);
      for (let i = group.start; i < end; i++) {
        if (pos.getY(i) > yCut) continue;
        samples++;
        const r = Math.hypot(pos.getX(i), pos.getZ(i));
        if (r > maxR) maxR = r;
      }
    }
  });
  return samples ? maxR : height * 0.04;
}

export async function loadProp(kind, model) {
  const deadwood = model === 'DryBranch' || model === 'DryBranchLarge' || model === 'DryBranches' || model === 'FallenLog' || model === 'FallenTrunk' || model === 'PropLog' || model === 'TreeStump';
  const byKind = { tree: 'Trees', rock: 'Rocks', bush: 'Plants', grass: 'Plants' };
  const folder = `${deadwood ? 'Deadwood' : (byKind[kind] || 'Plants')}/${model}`;
  try {
    const m = await loadModel(folder);
    const target = propHeight(kind);
    const natural = kind === 'tree' && m.size.y > 40;
    const scale = natural ? CM_TO_M : target / Math.max(0.01, m.size.y);
    const lift = -m.box.min.y * scale;
    const radius = Math.max(m.size.x, m.size.z) * scale * 0.5;
    const height = m.size.y * scale;
    const trunk = kind === 'tree' ? barkBaseRadius(m.object, m.size.y) * scale : radius * 0.6;
    return { make() { const o = m.object.clone(); o.scale.setScalar(scale); o.position.y = lift; return o; }, radius, trunk, height, lift };
  } catch (err) {
    console.warn('prop', model, err.message);
    return null;
  }
}

export function fallbackProp(kind) {
  const target = propHeight(kind);
  return {
    make() {
      const g = new THREE.Group();
      if (kind === 'tree') {
        const trunk = target * 0.4, crown = target * 0.7;
        g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(target * 0.028, target * 0.045, trunk, 8), new THREE.MeshStandardMaterial({ color: 0x5a3f28 }))).translateY(trunk / 2));
        g.add(sh(new THREE.Mesh(new THREE.SphereGeometry(target * 0.32, 10, 8), new THREE.MeshStandardMaterial({ color: 0x2f5a2a }))).translateY(target - crown / 2));
      } else {
        g.add(sh(new THREE.Mesh(new THREE.DodecahedronGeometry(target * 0.6, 0), new THREE.MeshStandardMaterial({ color: kind === 'rock' ? 0x77736c : 0x3f6a2e, roughness: 1 }))).translateY(target * 0.45));
      }
      return g;
    },
    radius: kind === 'tree' ? target * 0.09 : target * 0.6,
    trunk: kind === 'tree' ? target * 0.04 : target * 0.6,
    height: target, lift: 0
  };
}
