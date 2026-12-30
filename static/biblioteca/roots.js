import * as T from 'three';
import { builder, group, random, sides, tau } from './kit.js';
import { shrubs } from './entrance.js';
import { releaseAt } from './motion.js';

// Established growth is part of the daylight bake. Keep the public passage clear.
export function ivy(parent, m) {
  const vines = group(parent),
    geometry = builder(vines, m),
    rand = random(186),
    wind = random(799),
    strands = [],
    owners = { bark: [], leaf: [] };
  vines.name = 'Climbing plants';
  function strand(x, y, z, dx, dz, time, speed = 1.8 + wind() * 2.4) {
    const transform = new T.Matrix4();
    const axis = new T.Vector3(dz, 0, -dx).normalize();
    strands.push({
      transform,
      axis,
      pivot: new T.Vector3(x, y, z),
      speed,
      drop: releaseAt(time, y),
    });
    return {
      beam(...args) {
        owners.bark.push(transform);
        geometry.beam(...args);
      },
      put(...args) {
        owners.leaf.push(transform);
        geometry.put(...args);
      },
    };
  }
  for (const s of sides)
    for (const k of sides) {
      for (let i = 0; i < 20; i++) {
        const front = i < 10;
        const start = rand() * 3.6,
          height = 1.4 + rand() ** 2 * 8.7;
        const b = strand(
          s * (front ? 17.92 - start : 18.13),
          height / 2,
          k * (front ? 10.89 : 10.68 - start),
          s * (front ? wind() - 0.5 : 1),
          k * (front ? 1 : wind() - 0.5),
          11.6 + wind() * 4.9,
        );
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
        const b = strand(x, 7 - 1.28 * Math.sin(i) ** 2, z + k * 0.64, wind() - 0.5, k, 14 + wind() * 4);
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
  shrubs(strand);
  geometry.flush();

  // Keep both instanced batches. Each stem and its leaves share one pivot
  // as the bundle tips outwards, then flattens against the paving.
  const batches = vines.children.map((mesh) => ({
    mesh,
    rest: mesh.instanceMatrix.array.slice(),
    motions: owners[mesh.name],
  }));
  const offset = new T.Vector3(),
    matrix = new T.Matrix4();
  const first = Math.min(...strands.map(({ drop }) => drop.time));
  const settled = Math.max(...strands.map(({ drop }) => drop.time + drop.impact));
  let previous = 0;
  return (t, rise) => {
    if (previous >= settled && t >= settled) return;
    if (t < first) {
      if (previous >= first)
        for (const { mesh, rest } of batches) {
          mesh.instanceMatrix.array.set(rest);
          mesh.instanceMatrix.needsUpdate = true;
        }
      previous = t;
      vines.position.y = rise;
      return;
    }
    previous = t;
    vines.position.y = 0;
    for (const { transform, axis, pivot, speed, drop } of strands) {
      const age = t - drop.time;
      if (age <= 0) {
        transform.makeTranslation(0, rise, 0);
        continue;
      }
      const distance = speed * Math.min(age, drop.impact);
      transform.makeRotationAxis(axis, Math.PI / 2 * T.MathUtils.smoothstep(age, 0, drop.impact));
      offset.copy(pivot).applyMatrix4(transform).negate();
      offset.x += pivot.x - distance * axis.z;
      offset.y += drop.aboveGround(age);
      offset.z += pivot.z + distance * axis.x;
      transform.setPosition(offset);
      // Compress vertical variation on impact, leaving a shallow mat of leaves.
      const squash = T.MathUtils.smoothstep(age / drop.impact, 0.86, 1);
      transform.premultiply(matrix.makeScale(1, 1 - 0.79 * squash, 1));
      transform.elements[13] += 0.19 * squash;
    }
    for (const { mesh, rest, motions } of batches) {
      for (let i = 0; i < mesh.count; i++)
        mesh.setMatrixAt(i, matrix.fromArray(rest, i * 16).premultiply(motions[i]));
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

// Each woody strand has two ends until its own break time. Its crown
// recoils toward the bell, then tears off and falls back onto the plaza.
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
          drop: releaseAt(snap + 0.48, 0),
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
  fronds.name = 'Root fronds';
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
  const settled = Math.max(...strands.map(({ drop }) => drop.time + drop.impact));
  let previous = 0;
  return (t, rise) => {
    if (previous >= settled && t >= settled) return;
    previous = t;
    mesh.count = fronds.count = 0;
    for (const p of strands) {
      const now = Math.min(t, p.drop.time + p.drop.impact);
      const age = Math.max(0, now - p.snap),
        release = 1 - Math.exp(-age * 2.6);
      const free = Math.max(0, now - p.drop.time);
      const anchor = free ? p.drop.aboveGround(free) : rise;
      const landing = T.MathUtils.smoothstep(free / p.drop.impact, 0.6, 1);
      const pull = Math.min(1, rise / 5);
      const swing = Math.sin(age * 5) * Math.exp(-age * 1.27);
      const spread = p.length * (1 - release * 0.66 - swing * 0.31 + landing * 0.45);
      const drift = free * (1.4 + p.root);
      const fall = p.length * (0.58 + p.root * 0.32) * release;
      for (let j = 0; j <= 12; j++) {
        const u = j / 12,
          [a, b, c] = p.knots[j];
        const curl = Math.sin(8 * u + p.wobble) * (0.55 - 0.23 * pull) + a * 0.23;
        const y =
          (anchor + 0.32) * (1 - u) +
          u * release * (anchor - fall) +
          b * 0.21 -
          0.24 -
          0.56 * Math.sin(5 * u) * pull -
          (1 - T.MathUtils.smoothstep(rise, 0, 1.6)) * (0.69 + u);
        const reach = drift + spread * u;
        next.set(p.x + p.dx * reach + p.dz * curl, y, p.z + p.dz * reach - p.dx * curl + c * 0.26);
        if (free) next.y = Math.max(next.y, p.thick * (0.45 - 0.36 * u));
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
          if (free) {
            fork.y = Math.max(fork.y, 0.12);
            tip.y = Math.max(tip.y, 0.04);
          }
          segment(next, fork, p.thick * 0.24);
          segment(fork, tip, p.thick * 0.1);
          seg.position.copy(fork);
          seg.rotation.set(p.wobble + b, j + a, now * 0.3 + c);
          seg.scale.setScalar((1.62 - u) * (0.78 + c) * pull + 0.003);
          seg.updateMatrix();
          fronds.setMatrixAt(fronds.count++, seg.matrix);
        }
        prev.copy(next);
      }
      if (age > 0 && t < p.snap + 2) {
        next.set(p.x + p.dx * p.length, 0, p.z + p.dz * p.length);
        prev.set(next.x - p.dx, next.y + Math.max(0.04, 0.82 - age * age * 3), next.z - p.dz);
        segment(next, prev, p.thick * 0.28);
      }
    }
    mesh.instanceMatrix.needsUpdate = fronds.instanceMatrix.needsUpdate = true;
  };
}
