import * as THREE from 'three';

// Near-field grass: a patch of instanced crossed blades that follows the
// knight. The layout is rebuilt only when the patch origin moves a few cells;
// blades sway in the wind and shrink into the ground at the patch edge, so
// the edge is never seen. Blades skip the road, water, steep ground, high
// scree, the castle and the camps.

const CELL = 1.15;

function bladeTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  for (let i = 0; i < 6; i++) {
    const x0 = 8 + i * 9 + Math.random() * 4;
    const bend = (Math.random() - 0.5) * 18;
    const h = size * (0.55 + Math.random() * 0.45);
    const g = ctx.createLinearGradient(0, size, 0, size - h);
    g.addColorStop(0, '#5a8a30');
    g.addColorStop(1, '#b8d868');
    ctx.strokeStyle = g;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, size);
    ctx.quadraticCurveTo(x0 + bend * 0.3, size - h * 0.6, x0 + bend, size - h);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function hash(x, z) {
  let h = (x * 374761393 + z * 668265263) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

export function createGrass({ scene, terrain, castle, level, style, side = 78 }) {
  const COUNT_SIDE = side;
  const RADIUS = (COUNT_SIDE * CELL) / 2;
  const count = COUNT_SIDE * COUNT_SIDE;
  const plane = new THREE.PlaneGeometry(0.55, 0.42);
  plane.translate(0, 0.21, 0);
  const cross = plane.clone().rotateY(Math.PI / 2);
  const geo = new THREE.BufferGeometry();
  const pos = [], uv = [], idx = [];
  for (const g of [plane, cross]) {
    const base = pos.length / 3;
    pos.push(...g.attributes.position.array);
    uv.push(...g.attributes.uv.array);
    for (const i of g.index.array) idx.push(base + i);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const uniforms = { uTime: { value: 0 } };
  const tintSpec = level.grass && typeof level.grass === 'object' ? level.grass : null;
  const tint = tintSpec
    ? new THREE.Color().setHSL(tintSpec.hue, tintSpec.saturation, tintSpec.light)
    : (style === 'moor' ? 0xd8d8a8 : style === 'highland' ? 0xd0e0a8 : 0xd0e8a0);
  const density = tintSpec?.density ?? 1;
  const material = new THREE.MeshStandardMaterial({ map: bladeTexture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1, color: tint });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float dist = length(wp.xyz - cameraPosition);
        float k = uv.y;
        transformed.x += sin(uTime * 1.6 + wp.x * 0.35 + wp.z * 0.2) * 0.14 * k;
        transformed.z += cos(uTime * 1.2 + wp.z * 0.3) * 0.09 * k;
        transformed.y *= 1.0 - smoothstep(${(RADIUS * 0.78).toFixed(1)}, ${(RADIUS * 0.98).toFixed(1)}, dist);
      }`);
  };
  const mesh = new THREE.InstancedMesh(geo, material, count);
  mesh.frustumCulled = false;
  mesh.receiveShadow = false;
  scene.add(mesh);
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    // A land tint lives on the material. Instance colour only varies the value, or it would muddy the hue.
    if (tintSpec) color.setHSL(0, 0, 0.72 + hash(i, 13) * 0.28);
    else color.setHSL(0.23 + hash(i, 7) * 0.06, 0.4 + hash(i, 11) * 0.2, 0.55 + hash(i, 13) * 0.16);
    mesh.setColorAt(i, color);
  }
  mesh.instanceColor.needsUpdate = true;

  // Road segments for the "no grass on the road" test.
  const road = (level.road || []).map(([x, z]) => ({ x, z }));
  function roadDistance(x, z) {
    let best = 1e9;
    for (let i = 0; i + 1 < road.length; i++) {
      const a = road[i], b = road[i + 1];
      const vx = b.x - a.x, vz = b.z - a.z;
      const vv = vx * vx + vz * vz || 1e-6;
      const t = THREE.MathUtils.clamp(((x - a.x) * vx + (z - a.z) * vz) / vv, 0, 1);
      const dx = x - (a.x + vx * t), dz = z - (a.z + vz * t);
      const d = dx * dx + dz * dz;
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  }
  const camps = (level.camps || []).map((c) => ({ x: c.x, z: c.z }));

  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
  let originX = 1e9, originZ = 1e9;
  const highCut = style === 'highland' ? 0.68 : 0.88;
  function layout(cx, cz) {
    const gx0 = Math.round(cx / CELL) - COUNT_SIDE / 2;
    const gz0 = Math.round(cz / CELL) - COUNT_SIDE / 2;
    let i = 0;
    for (let gz = 0; gz < COUNT_SIDE; gz++) {
      for (let gx = 0; gx < COUNT_SIDE; gx++, i++) {
        const cellX = gx0 + gx, cellZ = gz0 + gz;
        const h1 = hash(cellX, cellZ), h2 = hash(cellZ, cellX), h3 = hash(cellX * 3, cellZ * 5);
        const x = (cellX + h1) * CELL, z = (cellZ + h2) * CELL;
        let ok = Math.abs(x) < terrain.half - 4 && Math.abs(z) < terrain.half - 4;
        if (ok) {
          const g = terrain.groundAt(x, z);
          ok = !(terrain.waterLevel != null && g < terrain.waterLevel + 0.3) && terrain.slopeDegAt(x, z) < 30 && g / terrain.maxHeight < highCut
            && roadDistance(x, z) > 3.6 && !camps.some((c) => Math.hypot(c.x - x, c.z - z) < 14)
            && h3 > (tintSpec ? 1 - density : 0.12);
          if (ok) _p.set(x, g - 0.03, z);
        }
        if (!ok) { _s.setScalar(0); _p.set(0, -1000, 0); }
        else _s.set(0.8 + h3 * 0.7, 0.7 + h2 * 0.6, 0.8 + h3 * 0.7);
        _q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), h1 * Math.PI);
        mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    originX = gx0 * CELL; originZ = gz0 * CELL;
  }

  function update(dt, center, t) {
    uniforms.uTime.value = t;
    const gx0 = (Math.round(center.x / CELL) - COUNT_SIDE / 2) * CELL;
    const gz0 = (Math.round(center.z / CELL) - COUNT_SIDE / 2) * CELL;
    if (Math.abs(gx0 - originX) >= CELL * 3 || Math.abs(gz0 - originZ) >= CELL * 3) layout(center.x, center.z);
  }
  return { mesh, update, radius: RADIUS };
}
