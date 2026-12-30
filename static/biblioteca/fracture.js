import * as T from 'three';
import { random, sides, tau } from './kit.js';
import { tendrils } from './roots.js';

// The piers creep out of their sockets before the engines get full thrust.
export const altitude = (t) =>
  0.038 * Math.max(0, t - 5.8) ** 2 + 1.65 * smooth(t, 11.5, 16.5) + 0.035 * Math.max(0, t - 19) ** 3;
const smooth = T.MathUtils.smoothstep;

const velocity = (t) => (altitude(t + 0.01) - altitude(t - 0.01)) * 50;

// Sample a launch-space point on the underside of each concrete corner.
// Both loose grit and fine dust inherit the ship's speed at release.
export function cornerRelease(s, k, start, rand) {
  return {
    x: s * (26.2 + rand() * 3),
    z: k * (15.8 + rand() * 2.6),
    height: 14.33 + altitude(start),
    vy: velocity(start),
    start,
  };
}

// A chipped section of paving with a narrower inner edge at the launch well.
function flagstone() {
  const outline = new T.Shape(
    [
      [-0.5, -0.44],
      [-0.1, -0.53],
      [0.48, -0.36],
      [0.57, 0.07],
      [0.35, 0.51],
      [-0.27, 0.43],
      [-0.52, 0.19],
    ].map(([x, y]) => new T.Vector2(x, y)),
  );
  return new T.ExtrudeGeometry(outline, {
    depth: 0.88,
    bevelThickness: 0.06,
    bevelSize: 0.035,
    bevelSegments: 1,
  })
    .translate(0, 0, -0.44)
    .rotateX(-Math.PI / 2);
}

export function fracture(parent, m) {
  const roots = tendrils(parent, m),
    rand = random(3849);
  const blocks = [],
    spray = [];
  for (const s of sides)
    for (const k of sides) {
      const x = s * 14,
        z = k * 8;
      // The outer sections stay entangled for longer than the inner tiles.
      for (let j = 0; j < 24; j++) {
        const theta = (tau * j) / 24,
          dx = s * Math.cos(theta),
          dz = k * Math.sin(theta);
        const outer = dx * s > 0.12;
        const snap = outer ? 16.45 + rand() * 4.45 : 8.9 + rand() * 5.45;
        const width = 1.33 + rand() * 1.14;
        blocks.push({
          x,
          z,
          dx,
          dz,
          theta,
          snap,
          width,
          outer,
          thickness: 0.24 + rand() * 0.38,
          reach: 1.8 + rand() * 2.3,
          lift: outer ? 0.84 + rand() * 0.18 : 0.61 + rand() * 0.39,
          speed: 1.8 + rand() * 4.82,
          spin: rand() * 4 - 2,
          angle: 0.11 + rand() * 0.82,
          peel: rand() * 0.81,
        });
      }
      // Small pieces rain from the exposed roots or are ejected by the exhaust.
      for (let i = 0; i < 580; i++) {
        const drop = i % 3 !== 0,
          start = drop ? 8 + rand() * 12.6 : 5 + rand() * 14.3;
        const angle = rand() * tau;
        const speed = drop ? rand() * 3 : 3 + rand() * 11;
        const vy = drop ? rand() * 2 : rand() * 8 + 4;
        const height = drop ? altitude(start) * (0.42 + 0.55 * rand()) : 0.02;
        const size = rand() ** 3;
        spray.push({
          x,
          z,
          dx: Math.cos(angle),
          dz: Math.sin(angle),
          angle,
          start,
          height,
          vy,
          speed,
          size: 0.022 + size * (drop ? 0.17 : 0.28),
          leaf: i % 5 === 0,
          offset: 3.14 + rand() * 3.5,
          spin: rand() * 10,
        });
      }
    }
  // The second blast strips loose paving from the outer edge of the
  // wells. Send it across the foreground, clear of the central jet.
  const ejecta = [];
  for (const s of sides)
    for (let i = 0; i < 92; i++) {
      const size = i % 5 === 0 ? 1 + rand() * 1.43 : 0.15 + rand() * 0.79;
      ejecta.push({
        size,
        start: 13.7 + rand() * 6,
        angle: rand() * tau,
        x: 14 * s + rand() * 6 - 3,
        z: 11 + rand() * 2,
        vx: s * (rand() - 0.68) * 8,
        vz: 5 + rand() * 7,
        vy: 7.5 + rand() * 8.5,
        spin: rand() * 4 - 2,
      });
    }
  function batch(geo, material, count, color) {
    const mesh = new T.InstancedMesh(geo, material, count);
    mesh.frustumCulled = false;
    for (let j = 0; j < count; j++)
      mesh.setColorAt(j, new T.Color(color).multiplyScalar(0.4 + rand() * 0.81));
    parent.add(mesh);
    return mesh;
  }
  const debris = batch(flagstone(), m.stone, ejecta.length, 0xba9d7c);
  const rock = new T.IcosahedronGeometry(0.58, 0);
  const slabs = batch(flagstone(), m.stone, blocks.length, 0xe4d7bf);
  const earth = batch(rock, m.bark, blocks.length * 5, 0xa5754e);
  const turf = batch(new T.PlaneGeometry(), m.leaf, blocks.length * 5, 0x8aa047);
  // Fine soil sheds in narrow streams alongside the falling whole slabs.
  for (const b of blocks)
    if (b.outer) {
      for (let i = 0; i < 36; i++) {
        const start = 8 + rand() * (b.snap - 8);
        const offset = 4 + rand() * 2;
        spray.push({
          x: b.x,
          z: b.z,
          dx: b.dx,
          dz: b.dz,
          angle: b.theta,
          start,
          height: altitude(start) * b.lift,
          vy: rand() - 0.8,
          speed: rand() * 1.31,
          size: 0.044 + rand() * 0.15,
          leaf: false,
          offset,
          spin: rand() * 5,
        });
      }
    }
  for (const s of sides)
    for (const k of sides)
      for (let i = 0; i < 320; i++) {
        const angle = rand() * tau;
        spray.push({
          ...cornerRelease(s, k, 11 + rand() * 17, rand),
          dx: Math.cos(angle),
          dz: Math.sin(angle),
          angle,
          speed: 0.45 + rand() * 2.3,
          size: 0.05 + 0.24 * rand() ** 3,
          offset: 0,
          spin: rand() * 9,
        });
      }
  const gravel = batch(rock, m.bark, spray.length, 0xbe966d);
  const leaves = batch(new T.PlaneGeometry(), m.leaf, spray.filter((p) => p.leaf).length, 0xccbc55);
  const obj = new T.Object3D(),
    part = new T.Object3D();
  function place(mesh, child = false) {
    const item = child ? part : obj;
    item.updateMatrix();
    if (child) item.matrix.premultiply(obj.matrix);
    mesh.setMatrixAt(mesh.count++, item.matrix);
  }

  return (t, rise) => {
    roots(t, rise);
    const batches = [slabs, earth, turf, gravel, leaves, debris];
    for (const mesh of batches) mesh.count = 0;
    for (const b of blocks) {
      const peel = smooth(rise, b.peel * 0.29, 0.81 + b.peel),
        dt = Math.max(0, t - b.snap);
      const carried = altitude(Math.min(t, b.snap)) * b.lift;
      const vy = velocity(b.snap) * b.lift;
      // Solve the impact time once per pose so a replay or frame skip gives
      // the same debris field. A short diminishing bounce follows impact.
      const impact = (vy + Math.sqrt(vy * vy + 19.62 * altitude(b.snap) * b.lift)) / 9.81;
      const age = Math.min(dt, impact),
        after = Math.max(0, dt - impact);
      const bounce = Math.max(0, after * (Math.min(2.8, impact * 1.2) - 4.905 * after));
      const settle = smooth(after, 0, 0.64);
      const y = carried + age * (vy - 4.905 * age) + bounce;
      const radius =
        4.59 +
        peel * (1 - b.lift) * 2.5 +
        b.speed * (age + 0.36 * settle) +
        (b.outer ? Math.min(carried * 0.12, 1.55) : 0);
      const tilt = peel * (b.angle + age * b.spin) * (1 - settle);
      obj.position.set(
        b.x + b.dx * radius,
        y - 1.16 + smooth(rise, 0, 0.43) * 1.16 + peel * 0.18,
        b.z + b.dz * radius,
      );
      obj.rotation.set(tilt, Math.atan2(b.dx, b.dz) + age * b.spin, 0.32 * tilt, 'YXZ');
      obj.scale.set(b.width * (b.outer ? 1.23 : 1), b.thickness, b.reach);
      place(slabs);
      for (let i = 0; i < 5; i++) {
        part.position.set(0.37 * Math.cos(i * 2.4), -0.55 - (i % 2) * 1.04, 0.31 * Math.sin(i * 2.4));
        part.rotation.set(i, b.theta, i * 0.72);
        part.scale.set(0.64, 1.12, 0.61);
        place(earth, true);
        part.position.y = 0.77;
        part.scale.setScalar(0.45 + 0.25 * Math.sin(i * 0.8));
        place(turf, true);
      }
    }
    for (const p of ejecta) {
      const elapsed = t - p.start;
      if (elapsed < 0) continue;
      const impact = p.vy / 4.905,
        age = Math.min(elapsed, impact);
      const after = elapsed - age;
      const y = age * (p.vy - age * 4.905) + Math.max(0, after * (p.vy * 0.21 - after * 4.905));
      const spin = age * p.spin;
      obj.position.set(p.x + p.vx * age, y + p.size * 0.12, p.z + p.vz * age);
      obj.rotation.set(
        (p.angle + spin) * (1 - smooth(after, 0, 0.62)),
        p.angle,
        spin * (1 - smooth(after, 0, 0.62)),
        'YXZ',
      );
      obj.scale.set(p.size, p.size * 0.27, p.size * 0.84);
      place(debris);
    }
    for (const p of spray) {
      const age = t - p.start;
      if (age < 0) continue;
      const g = p.leaf ? 3.8 : 9.81;
      const y = p.height + age * (p.vy - 0.5 * g * age);
      if (y < 0) continue;
      const r = p.offset + age * p.speed;
      obj.position.set(p.x + r * p.dx, y, p.z + r * p.dz);
      obj.rotation.set(age * p.spin, p.angle + age * 6, age * 7);
      obj.scale.setScalar(p.leaf ? 0.44 + p.size : p.size);
      place(p.leaf ? leaves : gravel);
    }
    for (const mesh of batches) mesh.instanceMatrix.needsUpdate = true;
  };
}
