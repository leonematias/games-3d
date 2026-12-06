import * as T from '/games-3d/static/nuclear-tank-mobile/vendor/three.module.js';
import { v, rng } from './model.js';

// Leaf sprays occupy the upper square. The white strip supplies solid bark UVs.
// Baked light, cutouts and mipmaps keep the small silhouettes legible in the haze.
function foliage() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 272;
  const ctx = c.getContext('2d'),
    r = rng(533);
  for (let i = 0; i < 34; i++) {
    const angle = i * 2.4,
      length = 53 + r() * 54;
    const dx = Math.cos(angle),
      dy = Math.sin(angle);
    ctx.strokeStyle = '#8c815d';
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + dx * length, 128 + dy * length);
    ctx.stroke();
    for (let j = 1; j <= 11; j++) {
      const along = (length * j) / 11,
        side = j % 2 ? 1 : -1;
      const light = Math.floor(157 + r() * 64 + j * 3);
      ctx.fillStyle = 'rgb(' + light + ',' + light + ',' + Math.floor(light * 0.93) + ')';
      ctx.beginPath();
      ctx.ellipse(
        128 + dx * along - dy * side * 7,
        128 + dy * along + dx * side * 7,
        9 + r() * 7,
        4 + r() * 4,
        angle + side * 0.74,
        0,
        2 * Math.PI,
      );
      ctx.fill();
    }
  }
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 260, 256, 12);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshBasicMaterial({ map, vertexColors: true, side: T.DoubleSide, alphaTest: 0.38 });
  // At a grazing angle, a leaf can cover one MSAA sample but miss the
  // pixel center. Interpolate at a covered sample to avoid extrapolating
  // the UV, tint and fog depth beyond the edges of these thin triangles.
  material.onBeforeCompile = (shader) => {
    for (const stage of ['vertex', 'fragment']) {
      for (const input of ['uv', 'color', 'fog']) {
        const chunk = input + '_pars_' + stage;
        shader[stage + 'Shader'] = shader[stage + 'Shader'].replace(
          '#include <' + chunk + '>',
          T.ShaderChunk[chunk].replaceAll('varying ', 'centroid varying '),
        );
      }
    }
  };
  return material;
}

function tree(kind) {
  const r = rng(897 + kind),
    willow = kind === 0,
    tall = kind === 2;
  const pos = [],
    col = [],
    uv = [],
    idx = [];
  function point(p, color, u = 0.5, w = 0.02) {
    pos.push(...p.toArray());
    col.push(...color.toArray());
    uv.push(u, w);
    return pos.length / 3 - 1;
  }
  // Horizontal rings meet at the bends so that the taper is continuous.
  function limb(path, radii) {
    const start = pos.length / 3;
    path.forEach((p, j) => {
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        point(
          p.clone().add(v(Math.cos(a), 0, Math.sin(a)).multiplyScalar(radii[j])),
          new T.Color([0x695640, 0x4d4637, 0x554532, 0x876c4d, 0xa68c65, 0x766249][i]),
        );
        if (!j) continue;
        const b = start + 6 * j + i,
          next = start + 6 * j + ((i + 1) % 6);
        idx.push(b - 6, next - 6, b, next - 6, next, b);
      }
    });
  }
  const dark = new T.Color(willow ? 0x375643 : 0x284d3c);
  const light = new T.Color([0xbac27a, 0x96b366, 0x8eb687][kind]);
  function spray(p, angle, tilt, extent) {
    const across = v(Math.cos(angle), 0, Math.sin(angle));
    const up = v(-across.z * Math.cos(tilt), Math.sin(tilt), across.x * Math.cos(tilt));
    const tone = r() * 0.25;
    const leaf = (x, y) => {
      const q = p
        .clone()
        .addScaledVector(across, x * extent)
        .addScaledVector(up, y * extent * (willow ? 1.5 : 1));
      q.y -= Math.abs(x) * extent * 0.29;
      const t = T.MathUtils.clamp((q.y - (tall ? 1.9 : 1.4)) * 0.5 - q.x * 0.15 + tone, 0, 1);
      return point(q, dark.clone().lerp(light, t), 0.5 + x * 0.5, 1 - ((1 - y) * 128) / 272);
    };
    const center = leaf(0, 0),
      ring = [leaf(-1, -1), leaf(-1, 1), leaf(1, 1), leaf(1, -1)];
    ring.forEach((a, i) => idx.push(center, a, ring[(i + 1) % 4]));
  }
  const fork = v(0.1, tall ? 1.32 : 0.87, -0.09);
  limb([v(0, -0.14, 0), v(-0.04, 0.27, 0), fork, v(0.04, fork.y + 0.7, 0.08)], [0.22, 0.12, 0.102, 0.048]);
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4 + r() * 0.38,
      radial = v(Math.cos(a), 0, Math.sin(a));
    const reach = (tall ? 0.88 : 1.28) * Math.sqrt(1 - i / 10) * (0.8 + 0.35 * r());
    const tip = radial.clone().multiplyScalar(reach);
    tip.y = fork.y + 0.83 + i * 0.12 + r() * 0.38;
    const base = fork.clone().lerp(v(0.04, fork.y + 0.7, 0.08), i / 10);
    const elbow = base.clone().lerp(tip, 0.56);
    elbow.y -= 0.19;
    limb([base, elbow, tip], [0.074, 0.042, 0.012]);
    for (let j = 0; j < 9; j++) {
      const phi = j * 2.4 + a;
      const p = tip.clone().add(v(Math.cos(phi) * 0.31, (r() - 0.5) * 0.46, Math.sin(phi) * 0.31));
      if (willow && j > 3) p.y -= 0.28;
      spray(p, phi, willow && j > 3 ? 1.26 : 0.15 + r() * 1.5, 0.48 + r() * 0.23);
    }
  }
  const g = new T.BufferGeometry();
  for (const [key, data, n] of [
    ['position', pos, 3],
    ['color', col, 3],
    ['uv', uv, 2],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(data, n));
  g.setIndex(idx);
  g.userData.pooled = true;
  return g;
}

let shapes, leaves, shade;
export class Grove {
  constructor() {
    if (!shapes) {
      shapes = [tree(0), tree(1), tree(2)];
      leaves = foliage();
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const ctx = c.getContext('2d'),
        grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(0,0,0,.45)');
      grad.addColorStop(0.58, 'rgba(0,0,0,.21)');
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      shade = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false });
      const plane = new T.PlaneGeometry(3.3, 2.6).rotateX(-Math.PI / 2);
      plane.userData.pooled = true;
      shapes.push(plane);
    }
    this.batches = new Map();
  }
  plant(x, y, z, size, r, slope = 0) {
    const o = new T.Object3D();
    const place = (kind) => {
      o.updateMatrix();
      // Short reaches cull behind the chase camera without a draw call per tree.
      const reachCenter = Math.round(z / 120) * 120;
      const key = kind + ':' + reachCenter;
      if (!this.batches.has(key)) this.batches.set(key, { kind, reachCenter, instances: [] });
      this.batches.get(key).instances.push({ matrix: o.matrix.clone(), tone: 0.82 + r() * 0.32 });
    };
    o.position.set(x, y, z);
    o.rotation.y = r() * Math.PI * 2;
    o.scale.set(size * (0.8 + 0.32 * r()), size, size);
    place(Math.floor(r() * 3));
    o.position.y += 0.044;
    o.rotation.set(-Math.atan(slope), 0, 0);
    place(3);
  }
  addTo(space) {
    const meshes = [];
    for (const { kind, reachCenter, instances } of this.batches.values()) {
      const mesh = new T.InstancedMesh(shapes[kind], kind === 3 ? shade : leaves, instances.length);
      instances.forEach(({ matrix, tone }, i) => {
        mesh.setMatrixAt(i, matrix);
        if (kind !== 3) mesh.setColorAt(i, new T.Color().setRGB(tone, tone, 1));
      });
      mesh.userData.reachCenter = reachCenter;
      space.add(mesh);
      meshes.push(mesh);
    }
    return meshes;
  }
}
