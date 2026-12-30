import * as T from 'three';
import { builder, random, sides, tau } from './kit.js';

// Established growth is part of the daylight bake. Keep the public passage clear.
export function ivy(ship, m) {
  const b = builder(ship, m),
    rand = random(186);
  for (const s of sides)
    for (const k of sides) {
      for (let i = 0; i < 20; i++) {
        const front = i < 10;
        const start = rand() * 3.6,
          height = 1.4 + rand() ** 2 * 8.7;
        let last;
        for (let j = 0; j < 12; j++) {
          const u = j / 11,
            y = height * (1 - u),
            overhang = 0.17 + u ** 3 * rand() * 0.8;
          const side = 3.96 + overhang,
            across = 3.92 - start + 0.5 * Math.sin(i + u * 6) + 0.16 * rand();
          const x = s * (14 + (front ? across : side)),
            z = k * (8 + (front ? side - 1.24 : across - 1.24));
          if (last) b.beam('bark', 0x62513a, last, [x, y, z], 0.033 + 0.13 * u);
          last = [x, y, z];
          for (let n = 0; n < 2; n++) {
            const size = 0.32 + rand() * 0.96;
            b.put(
              'leaf',
              'leaf',
              new T.Color(0x99aa52).multiplyScalar(0.4 + rand()),
              x + s * rand() * 0.27,
              y + rand() * 0.5,
              z + k * rand() * 0.4,
              size,
              size,
              1,
              rand() * 2,
              rand() * tau,
              rand() * tau,
            );
          }
        }
      }
      for (let i = 0; i < 12; i++) {
        const x = s * (20 + rand() * 5),
          z = k * (5.96 + rand() * 0.65);
        let last = [x, 8, z];
        for (let j = 1; j < 9; j++) {
          const point = [
            x + 0.27 * Math.sin(j + i),
            8 - j * (0.26 + 0.32 * Math.sin(i) ** 2),
            z + k * 0.16 * j,
          ];
          b.beam('bark', 0x594c2a, last, point, 0.056);
          b.put('leaf', 'leaf', 0x839341, ...point, 0.82, 0.75, 1, rand(), rand() * tau, rand() * tau);
          last = point;
        }
      }
    }
  b.flush();
}

// Each woody strand has two ends until its own break time. Its crown
// recoils toward the bell, and the severed tip stays in the ground.
export function tendrils(parent, m) {
  const rand = random(9341),
    strands = [];
  for (const s of sides)
    for (const k of sides) {
      for (let i = 0; i < 43; i++) {
        const a = (rand() - 0.38) * 2.48,
          dx = s * Math.cos(a),
          dz = k * Math.sin(a);
        const x = s * 14 + dx * 3.64,
          z = k * 8 + dz * 3.03;
        const length = 4.5 + rand() * 6.8;
        const snap = 12.4 + rand() * 8.3;
        strands.push({
          x,
          z,
          dx,
          dz,
          length,
          snap,
          thick: i < 8 ? 0.35 + rand() * 0.48 : 0.055 + rand() * 0.17,
          wobble: rand() * tau,
          root: rand() * 0.25 + 0.62,
          knots: Array.from({ length: 13 }, () => [rand() - 0.5, rand() - 0.5, rand() - 0.5]),
        });
      }
    }
  const seg = new T.Object3D(),
    next = new T.Vector3(),
    prev = new T.Vector3(),
    up = new T.Vector3(0, 1, 0),
    v = new T.Vector3();
  const mesh = new T.InstancedMesh(
    new T.CylinderGeometry(0.43, 0.51, 1, 5, 1, true),
    m.bark,
    strands.length * 25,
  );
  const fronds = new T.InstancedMesh(new T.PlaneGeometry(), m.leaf, strands.length * 7);
  const fork = new T.Vector3(),
    tip = new T.Vector3();
  fronds.frustumCulled = false;
  for (let i = 0; i < fronds.count; i++)
    fronds.setColorAt(i, new T.Color(0x849247).multiplyScalar(0.52 + rand() * 0.59));
  parent.add(fronds);
  mesh.frustumCulled = false;
  for (let i = 0; i < mesh.count; i++)
    mesh.setColorAt(i, new T.Color(0x795336).multiplyScalar(0.41 + rand() * 0.42));
  parent.add(mesh);
  function segment(start, end, size) {
    seg.position.lerpVectors(start, end, 0.5);
    v.subVectors(end, start);
    seg.scale.set(size, v.length() + size * 0.5, size);
    seg.quaternion.setFromUnitVectors(up, v.normalize());
    seg.updateMatrix();
    mesh.setMatrixAt(mesh.count++, seg.matrix);
  }
  return (t, rise) => {
    mesh.count = fronds.count = 0;
    for (const p of strands) {
      const age = Math.max(0, t - p.snap),
        release = 1 - Math.exp(-age * 2.6);
      const pull = Math.min(1, rise / 5);
      const swing = Math.sin(age * 5) * Math.exp(-age * 1.27);
      const spread = p.length * (1 - release * 0.66 - swing * 0.31);
      const fall = p.length * (0.58 + p.root * 0.32) * release;
      for (let j = 0; j <= 12; j++) {
        const u = j / 12,
          [a, b, c] = p.knots[j];
        const curl = Math.sin(8 * u + p.wobble) * (0.55 - 0.23 * pull) + a * 0.23;
        const y =
          (rise + 0.32) * (1 - u) +
          u * release * (rise - fall) +
          b * 0.21 -
          0.24 -
          0.56 * Math.sin(5 * u) * pull -
          (1 - T.MathUtils.smoothstep(rise, 0, 1.6)) * (0.69 + u);
        next.set(p.x + p.dx * spread * u + p.dz * curl, y, p.z + p.dz * spread * u - p.dx * curl + c * 0.26);
        if (j) segment(prev, next, p.thick * (1 - 0.87 * u));
        if (j > 0 && j < 10 && j % 2) {
          const spread = 0.65 + u;
          fork.copy(next);
          fork.x += a * spread;
          fork.y -= 0.75 * spread * pull;
          fork.z += c * spread;
          tip.copy(fork);
          tip.x += a * 0.55 - 0.16;
          tip.y -= 0.59 * pull;
          tip.z += b * 0.77;
          segment(next, fork, p.thick * 0.24);
          segment(fork, tip, p.thick * 0.1);
          seg.position.copy(fork);
          seg.rotation.set(p.wobble + b, j + a, t * 0.3 + c);
          seg.scale.setScalar((1.62 - u) * (0.78 + c) * pull + 0.003);
          seg.updateMatrix();
          fronds.setMatrixAt(fronds.count++, seg.matrix);
        }
        prev.copy(next);
      }
      if (age > 0 && age < 2) {
        next.set(p.x + p.dx * p.length, 0, p.z + p.dz * p.length);
        prev.set(next.x - p.dx, next.y + Math.max(0.04, 0.82 - age * age * 3), next.z - p.dz);
        segment(next, prev, p.thick * 0.28);
      }
    }
    mesh.instanceMatrix.needsUpdate = fronds.instanceMatrix.needsUpdate = true;
  };
}
