import * as T from 'three';
import { builder, group, sides, tau } from './kit.js';
import { fracture } from './fracture.js';
import { altitude } from './motion.js';
import { dustFront } from './dust.js';
import { exhaust } from './exhaust.js';
import { ascent, departure, arrival } from './ascent.js';

export const launchDuration = arrival;
const smooth = T.MathUtils.smoothstep;
const steel = 0x545357,
  copper = 0xb27c44,
  dark = 0x28292c;

export function launch(scene, world, uniforms) {
  const flight = ascent(scene, world, uniforms);
  const { ship, materials: m, dust } = world;
  const works = group(ship),
    base = group(scene),
    b = builder(works, m),
    fixed = builder(base, m);
  const clamps = [],
    lines = [];
  const pipes = new T.InstancedMesh(
    new T.CylinderGeometry(0.109, 0.109, 1, 8),
    new T.MeshPhongMaterial(),
    144,
  );
  pipes.frustumCulled = false;
  base.add(pipes);
  const seg = new T.Object3D(),
    v = new T.Vector3(),
    a = new T.Vector3();
  exhaust(works, uniforms);
  for (const s of sides)
    for (const k of sides) {
      const x = s * 14,
        z = k * 8;
      b.put('rod', 'metal', dark, x, -0.6, z, 5.36, 1.23, 5.36);
      b.put('bell', 'metal', steel, x, -2.78, z, 4.81, 3.75, 4.81);
      for (let j = 0; j <= 8; j++) {
        const d = j === 0 ? 5.26 : 3.04 + 0.203 * j;
        b.put('rod', 'metal', j % 3 ? dark : copper, x, -0.96 - j * 0.46, z, d, 0.14, d);
      }
      for (let j = 0; j < 18; j++) {
        const a = (tau * j) / 18;
        b.put(
          'rod',
          'metal',
          j % 2 ? copper : steel,
          x + 2.1 * Math.sin(a),
          -1.13,
          z + 2.1 * Math.cos(a),
          0.26,
          2,
          0.26,
        );
      }
      for (let j = 0; j < 24; j++) {
        const a = (tau * j) / 24;
        b.beam(
          'metal',
          j % 3 ? dark : copper,
          [x + 1.54 * Math.sin(a), -1.68, z + 1.54 * Math.cos(a)],
          [x + 2.41 * Math.sin(a), -4.53, z + 2.41 * Math.cos(a)],
          0.072,
          'rod',
        );
      }
      b.put('rod', 'lit', 0x57fdff, x, -4.69, z, 4.37, 0.13, 4.37);
      fixed.put('rod', 'metal', 0x120e09, x, -3.4, z, 10.6, 0.13, 10.6);
      fixed.put('ring', 'metal', copper, x, 0.12, z, 6, 0.9, 6);
      for (const side of sides) {
        const g = group(base, x + side * 3.92, 0.14, z),
          br = builder(g, m);
        br.box('metal', dark, 0, 0.76, 0, 0.62, 1.53, 1.29);
        br.box('metal', copper, -side * 0.33, 1.4, 0, 1.05, 0.58, 1.41);
        br.put('rod', 'metal', steel, 0, 0.51, 0, 0.84, 1.56, 0.84, Math.PI / 2);
        br.box('lit', 0xff9d35, side * 0.33, 1.07, 0, 0.07, 0.1, 1.19);
        br.flush();
        clamps.push({ g, side, k });
      }
      for (let j = 0; j < 3; j++) {
        const at = new T.Vector3(x + s * (2.1 + j * 0.41), 0.05, z + k * 2.65);
        const start = lines.length * 12;
        for (let i = 0; i < 12; i++) pipes.setColorAt(start + i, new T.Color(j === 0 ? copper : dark));
        lines.push({ at, start, s, j, k });
      }
    }
  // Buried ties carry the centre engine with the four circulation cores.
  for (const x of sides)
    for (const z of sides) b.beam('metal', steel, [0, -0.55, 0], [x * 14, -0.55, z * 8], 1.04, 'block');
  for (let j = 0; j < 8; j++)
    b.put(
      'rod',
      j % 3 === 2 ? 'lit' : 'metal',
      j % 3 === 2 ? 0x6fffff : j % 2 ? copper : dark,
      0,
      -0.28 - j * 0.48,
      0,
      14 - j * 0.68,
      0.49,
      14 - j * 0.68,
    );
  for (let i = 0; i < 32; i++) {
    let a = (tau * i) / 32;
    b.beam(
      'metal',
      steel,
      [6.8 * Math.cos(a), -0.1, 6.8 * Math.sin(a)],
      [4.2 * Math.cos(a), -4.12, 4.2 * Math.sin(a)],
      0.45,
      'rod',
    );
  }
  b.put('ring', 'lit', 0x66ffff, 0, -3.99, 0, 7, 2, 7);
  fixed.put('rod', 'metal', 0x0d0d10, 0, -3.4, 0, 19.2, 0.15, 19.2);
  for (let i = 0; i < 5; i++)
    fixed.put('ring', 'metal', i % 2 ? steel : dark, 0, -0.14 - i * 0.63, 0, 14 + i * 0.62, 2, 14 + i * 0.62);
  b.flush();
  fixed.flush();
  const tear = fracture(base, m),
    billow = dustFront(base, dust);
  const up = new T.Vector3(0, 1, 0);
  base.visible = works.visible = false;
  function update(t, camera) {
    const narrow = Math.max(1, 1.23 / camera.aspect);
    uniforms.blastTime.value = t;
    works.visible = t >= 2.7;
    uniforms.power.value = smooth(t, 3, 11);
    base.visible = works.visible && t < departure;
    flight(t, camera);
    if (t >= departure) return;
    const rise = altitude(t);

    ship.position.y = uniforms.rise.value = rise;
    world.shedIvy(t, rise);

    for (const { g, side, k } of clamps)
      g.rotation.z = -side * 1.36 * smooth(t, 3.25 + k * 0.32, 4.75 + k * 0.32);

    for (const { at, start, s, k, j } of lines) {
      const drop = smooth(t, 12.8 + j * 0.6 + k * 0.4, 14.5 + j * 0.6 + k * 0.4);
      const h = (rise + 1.45) * (1 - drop);
      a.copy(at);
      for (let i = 0; i < 12; i++) {
        const u = (i + 1) / 12;
        v.set(
          s * (Math.sin(Math.PI * u) * 1.65 - u * 0.5 + drop * 5 * u),
          h * u + Math.sin(Math.PI * u) * (0.8 + drop * 1.4),
          k * (j * 0.32 + 0.5) * u,
        ).add(at);
        seg.position.lerpVectors(a, v, 0.5);
        seg.scale.set(1, a.distanceTo(v) + 0.06, 1);
        seg.quaternion.setFromUnitVectors(up, a.subVectors(v, a).normalize());
        seg.updateMatrix();
        pipes.setMatrixAt(start + i, seg.matrix);
        a.copy(v);
      }
    }
    pipes.instanceMatrix.needsUpdate = true;
    if (base.visible) tear(t, rise);
    function shot(x, y, z, tx, ty, tz, fov = 50) {
      camera.fov = fov;
      camera.position.set(x, y, z);
      camera.lookAt(tx, ty, tz);
      camera.updateProjectionMatrix();
    }
    if (t < 1.05) {
      // Reserve enough horizontal space for both coil gauges on a phone.
      const phone = smooth(narrow, 1, 2.2);
      shot(
        -14 + (0.32 - 0.17 * t) * (1 - phone),
        23.64 + 0.24 * phone,
        -11.51 - 0.2 * t + 0.63 * phone,
        -14,
        23.18,
        -12.58,
        Math.min(95, 39 + 24 * (narrow - 1)),
      );
    } else if (t < 2.7) {
      const u = (t - 1.05) / 1.65;
      shot(
        -14.72 + 0.86 * u,
        23.57 + 0.52 * u,
        -10.21 - 1.6 * u,
        -14,
        24.26 + 1.02 * u,
        -15.52,
        53 + 9 * (narrow - 1),
      );
    } else if (t < 6.4) shot(21.9 - (t - 2.7) * 0.42, 0.91, 4.61, 17.95, 1.23, 8, 57);
    else if (t < 10.9) shot(10.89 + (t - 6.4) * 0.21, 1.59, 16.48, 13, rise * 0.56 + 0.55, 9.65, 67);
    else if (t < 15.2)
      shot(
        19.4 - (t - 11) * 1.31 - 2.7 * smooth(narrow, 1, 2),
        1.66,
        19.05,
        14,
        rise - 1.61,
        8.7,
        62 + 6 * (narrow - 1),
      );
    else if (t < 21.2) {
      // Crane above the swaying jacarandas to reveal dust spilling off the slab.
      const u = t - 15.2;
      const phone = smooth(narrow, 1, 2.1);
      const z = 48.4 + u * 0.51;
      shot(
        (5.7 - u * 1.11) * (1 - phone),
        2.6 + 15.5 * smooth(u, 0, 7.1),
        z,
        0,
        16.6 + rise * 0.652,
        2,
        64 + phone * 33,
      );
    } else if (t < 25.8) {
      // Skim the advancing cloud as the bells emerge above it.
      const u = t - 21.2;
      const phone = smooth(narrow, 1, 2.1);
      shot(55 + phone * 13, 16 + u * 1.65, 22 - u * 6, 14, rise + 4.6, 1, 51 + phone * 41);
    } else {
      const u = t - 25.8;
      const a = u * 0.083 + 0.43,
        r = (84 + u * 4.6) * Math.min(narrow, 1.34);
      shot(
        r * Math.sin(a),
        64 + u * 6.6 + (narrow - 1) * 12,
        r * Math.cos(a),
        0,
        rise + 9 - 15 * smooth(u, 2, 8),
        0,
        47 + Math.min(24, (narrow - 1) * 16),
      );
    }
    if (base.visible) {
      const tremor = (0.008 + 0.049 * smooth(t, 4, 6) + 0.046 * smooth(t, 12, 17)) * (1 - smooth(t, 18, 21));
      camera.position.y += tremor * (Math.sin(41 * t) + 0.39 * Math.sin(t * 73));
      camera.position.x += tremor * 0.72 * Math.sin(t * 32);
      billow(t, camera);
    }
  }
  return update;
}
