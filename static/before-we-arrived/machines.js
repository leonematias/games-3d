import * as T from 'three';
import { box, cyl, decal, group, lit, metal, model, pi, tube, v, batchBoxes } from './model.js';

const yellow = 0xe69523,
  cream = 0xe6ddc8,
  iron = 0x414344,
  black = 0x202127,
  sand = 0x934a2a;
const chrome = metal(0xc4d1d7, 0.21, 0.52),
  lamp = lit(0xffca76, 3);
export const ramp = (t, a, b) => T.MathUtils.clamp((t - a) / (b - a), 0, 1);
export function ease(t, a, b) {
  const u = ramp(t, a, b);
  return u * u * (3 - 2 * u);
}

function link(parent, m, a, b, w, d) {
  const point = v(...a),
    delta = v(...b).sub(point);
  const center = point.addScaledVector(delta, 0.5);
  const bar = box(parent, m, ...center.toArray(), delta.length(), w, d);
  bar.quaternion.setFromUnitVectors(v(1, 0, 0), delta.normalize());
  return bar;
}

function stereo(p, x, y) {
  cyl(p, iron, x, y - 0.4, 0, 0.058, 0.8);
  cyl(p, chrome, x, y - 0.24, 0, 0.08, 0.08);
  const head = group(p, x, y, 0);
  box(head, iron, 0, 0, 0, 0.31, 0.29, 0.77);
  box(head, cream, 0, 0.15, 0, 0.34, 0.031, 0.79);
  for (const s of [-1, 1]) {
    for (const [dx, r, m] of [
      [0.16, 0.124, black],
      [0.2, 0.101, chrome],
      [0.239, 0.085, black],
      [0.261, 0.065, 0x175477],
    ])
      cyl(head, m, dx, 0, 0.223 * s, r, 0.047, 'x');
    cyl(head, lit(0xdff7ff, 2), 0.289, 0.024, 0.223 * s + 0.02, 0.012, 0.008, 'x');
  }
  return head;
}

function wheels(body, r, spread, axle) {
  const wheels = [];
  for (const s of [-1, 1])
    for (const x of [-axle, 0, axle]) {
      const w = group(body, x, r, s * spread);
      cyl(w, black, 0, 0, 0, r * 0.95, r * 0.82, 'z');
      for (let j = 0; j < 16; j++) {
        const a = (j * pi) / 8;
        box(
          w,
          iron,
          r * 0.943 * Math.cos(a),
          r * 0.943 * Math.sin(a),
          0,
          r * 0.126,
          r * 0.19,
          r * 0.85,
        ).rotation.z = a;
      }
      cyl(w, iron, 0, 0, s * r * 0.415, r * 0.67, 0.056, 'z');
      cyl(w, cream, 0, 0, s * r * 0.46, r * 0.45, 0.06, 'z');
      cyl(w, black, 0, 0, s * r * 0.52, r * 0.21, 0.06, 'z');
      batchBoxes(w);
      wheels.push(w);
      link(body, iron, [x, r, s * spread], [x + 0.26, r * 1.85, s * 0.4], 0.12, 0.15);
    }
  return (distance) =>
    wheels.forEach((w) => {
      w.rotation.z = -distance / r;
    });
}

export function auger(p) {
  const drill = group(p, 0, 0, 0);
  cyl(drill, chrome, 0, 1.05, 0, 0.063, 2.1);
  cyl(drill, iron, 0, 0.087, 0, 0.094, 0.174, 'y', 0.012);
  const spiral = [];
  for (let j = 0; j <= 240; j++) {
    const a = (j * pi) / 10;
    spiral.push(v(0.089 * Math.cos(a), 0.14 + j * 0.006, 0.089 * Math.sin(a)));
  }
  model(drill, new T.TubeGeometry(new T.CatmullRomCurve3(spiral), 288, 0.028, 6), chrome, 0, 0, 0);
  cyl(drill, yellow, 0, 1.99, 0, 0.148, 0.258);
  return drill;
}

export function scout(p) {
  const body = group(p, 0, 0, 0);
  const drive = wheels(body, 0.334, 0.79, 0.92);
  box(body, iron, 0, 0.62, 0, 2.25, 0.25, 1.22);
  box(body, cream, 0, 0.9, 0, 2.24, 0.39, 1.29);
  box(body, black, -0.24, 1.12, 0, 1.52, 0.07, 1.22);
  for (let j = 0; j < 7; j++) box(body, 0x2a455b, -0.88 + 0.216 * j, 1.168, 0, 0.202, 0.021, 1.19);
  for (const s of [-1, 1]) {
    box(body, iron, 0.15, 0.89, s * 0.653, 1.36, 0.15, 0.027);
    box(body, lamp, 1.15, 0.95, s * 0.48, 0.038, 0.078, 0.21);
  }
  decal(body, 'S U R V E Y   /   0 1', 0.1, 0.898, 0.674, 1, 0.128, '#ffdfb9', '#2b3038');
  for (let j = 0; j < 8; j++) {
    box(body, iron, -0.92 + j * 0.064, 0.871, 0.657, 0.032, 0.22, 0.022);
    box(body, iron, -0.92 + j * 0.064, 0.871, -0.657, 0.032, 0.22, 0.022);
  }
  tube(body, black, 0.037, [1, 0.8, 0.4], [1.36, 0.65, 0.39], [1.364, 1.2, 0.24], [1.36, 1.36, 0.09]);
  const head = stereo(body, 0.64, 1.87);
  cyl(body, iron, -0.95, 1.77, -0.47, 0.018, 1.42);
  cyl(body, cream, -0.95, 2.49, -0.47, 0.057, 0.076);
  box(body, iron, 1.29, 0.86, 0, 0.51, 0.12, 0.22);
  box(body, iron, 1.36, 1.36, 0, 0.09, 2.18, 0.17);
  for (const y of [0.4, 1.9]) cyl(body, iron, 1.56, y, 0, 0.173, 0.12);
  const drill = auger(body);
  drill.position.x = 1.56;
  return { body, head, drill, drive };
}

export function hauler(p) {
  const body = group(p, 0, 0, 0);
  const drive = wheels(body, 0.53, 1.05, 1.46);
  box(body, iron, 0, 0.93, 0, 4.38, 0.44, 1.84);
  box(body, cream, 1.69, 1.39, 0, 1.05, 0.76, 2);
  box(body, black, 1.72, 1.8, 0, 0.84, 0.09, 1.33);
  for (const s of [-1, 1]) {
    box(body, lamp, 2.225, 1.49, 0.76 * s, 0.036, 0.08, 0.26);
    box(body, cream, -0.48, 1.52, 0.982 * s, 3.29, 0.81, 0.115);
    box(body, yellow, 1.64, 1.42, s * 1.01, 0.7, 0.092, 0.026);
    box(body, iron, -0.48, 1.925, 1.012 * s, 3.32, 0.068, 0.142);
    for (let j = 0; j < 5; j++) box(body, black, 2.225, 1.23 + j * 0.087, s * 0.32, 0.03, 0.048, 0.495);
    for (let i = 0; i < 5; i++)
      box(body, iron, -1.82 + i * 0.647, 1.52, 1.049 * s, 0.058, 0.81, 0.046).rotation.z = -0.16;
  }
  for (const x of [-2.08, 1.086]) box(body, cream, x, 1.54, 0, 0.115, 0.82, 1.96);
  const pile = model(body, new T.IcosahedronGeometry(1, 2), sand, -0.5, 1.06, 0);
  pile.scale.set(1.61, 0.78, 0.96);
  return { body, drive, pile };
}

function arm(p, length) {
  const bone = group(p, 0, 0, 0);
  box(bone, yellow, length / 2, 0, 0, length, 0.261, 0.267);
  for (const s of [-1, 1]) {
    link(bone, iron, [0.1, 0.162, s * 0.064], [length * 0.58, 0.247, s * 0.064], 0.091, 0.096);
    link(bone, chrome, [length * 0.58, 0.247, s * 0.064], [length, 0.136, s * 0.064], 0.046, 0.048);
    box(bone, iron, length * 0.75, 0, s * 0.137, length * 0.31, 0.044, 0.01);
  }
  for (const x of [0, length]) {
    cyl(bone, yellow, x, 0, 0, 0.194, 0.317, 'z');
    cyl(bone, iron, x, 0, 0, 0.114, 0.357, 'z');
    cyl(bone, chrome, x, 0, 0, 0.064, 0.364, 'z');
  }
  tube(
    bone,
    black,
    0.028,
    [-0.02, 0.1, 0],
    [0.22, 0.32, 0],
    [length * 0.86, 0.324, 0],
    [length + 0.05, 0.14, 0],
  );
  return bone;
}

export function excavator(p) {
  const body = group(p, 0, 0, 0);
  const trackPads = [];
  for (const s of [-1, 1]) {
    const track = group(body, 0, 0.39, s * 0.92);
    box(track, black, 0, 0, 0, 2.45, 0.717, 0.51);
    for (let j = -3; j <= 3; j++) {
      cyl(track, black, j * 0.4, 0, 0, 0.359, 0.508, 'z');
      cyl(track, iron, j * 0.4, 0, 0, 0.262, 0.555, 'z');
      cyl(track, 0x877464, j * 0.4, 0, 0, 0.134, 0.574, 'z');
      cyl(track, iron, j * 0.4, 0, 0, 0.073, 0.583, 'z');
    }
    const pads = new T.InstancedMesh(new T.BoxGeometry(0.165, 0.065, 0.546), metal(0x39332f), 38);
    pads.castShadow = true;
    track.add(pads);
    trackPads.push(pads);
  }
  cyl(body, iron, 0, 0.763, 0, 0.926, 0.374);
  const turret = group(body, 0, 1.32, 0);
  box(turret, iron, -0.24, -0.284, 0, 2.362, 0.314, 1.786);
  box(turret, yellow, -0.24, 0.103, 0, 2.36, 0.634, 1.74);
  box(turret, black, -0.62, 0.446, 0, 1.368, 0.111, 1.62);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) box(turret, iron, -1.17, -0.05 + i * 0.061, s * 0.877, 0.317, 0.03, 0.01);
    box(turret, lamp, -0.52, -0.246, s * 0.897, 0.54, 0.042, 0.013);
    box(turret, iron, 0.41, 0.224, 0.65 * s, 0.59, 0.46, 0.24);
  }
  decal(turret, 'EX-03', -0.447, 0.116, 0.879, 0.945, 0.389, '#26201d', '#e29a2f');
  stereo(turret, -0.816, 1.244);
  cyl(turret, iron, -1.11, 1.05, -0.65, 0.018, 1.24);
  const boom = arm(turret, 2.68);
  boom.position.set(0.55, 0.237, 0);
  const stick = arm(boom, 2.55);
  stick.position.x = 2.68;
  const bucket = group(stick, 2.55, 0, 0);
  // Open lip facing back toward the machine, with a curled heel and five teeth.
  for (const s of [-1, 1]) box(bucket, iron, -0.15, -0.333, s * 0.54, 0.574, 0.67, 0.074).rotation.z = -0.32;
  box(bucket, iron, 0.073, -0.283, 0, 0.15, 0.692, 1.146).rotation.z = 0.16;
  box(bucket, iron, -0.237, -0.64, 0, 0.83, 0.11, 1.16);
  for (let j = -2; j <= 2; j++) box(bucket, chrome, -0.707, -0.626, j * 0.238, 0.287, 0.082, 0.118);
  const fill = model(bucket, new T.IcosahedronGeometry(0.52, 1), sand, -0.322, -0.43, 0);
  fill.scale.set(0.82, 0.65, 1.04);
  const grains = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), metal(sand), 150);
  body.add(grains);
  grains.frustumCulled = false;
  const mark = new T.Object3D();
  function drive(distance) {
    const length = 4.8 + 2 * pi * 0.36;
    for (let j = 0; j < 38; j++) {
      const u = ((j * length) / 38 + distance + length * 8) % length;
      const flip = u >= length / 2 ? -1 : 1,
        a = u % (length / 2);
      const theta = Math.max(0, (a - 2.4) / 0.36);
      mark.position.set(
        flip * (Math.min(1.2, a - 1.2) + 0.36 * Math.sin(theta)),
        flip * 0.36 * Math.cos(theta),
        0,
      );
      mark.rotation.z = -theta;
      mark.updateMatrix();
      trackPads.forEach((pads) => pads.setMatrixAt(j, mark.matrix));
    }
    trackPads.forEach((pads) => {
      pads.instanceMatrix.needsUpdate = true;
    });
  }
  function dig(time, depth) {
    const a = time % 12;
    const swing = ease(a, 5, 7.75) - ease(a, 9.35, 12);
    turret.rotation.y = (-swing * pi) / 2;
    // Two-link inverse kinematics. Solve the elbow above a prescribed bucket path.
    const reach =
      3.5 + 1.12 * ease(a, 0, 1.52) - 1.33 * ease(a, 1.52, 3.29) + 0.31 * ease(a, 3.3, 5) + 0.5 * swing;
    const y = 2.14 - (1.84 + depth) * (ease(a, 0, 1.65) - ease(a, 3.1, 5.1)) + 1.16 * swing;
    const x = reach - 0.55,
      h = y - 1.557;
    const bend = -Math.acos(
      T.MathUtils.clamp((x * x + h * h - 2.68 ** 2 - 2.55 ** 2) / (2 * 2.68 * 2.55), -1, 1),
    );
    boom.rotation.z = Math.atan2(h, x) - Math.atan2(2.55 * Math.sin(bend), 2.68 + 2.55 * Math.cos(bend));
    stick.rotation.z = bend;
    const tilt =
      0.46 +
      0.56 * ease(a, 0, 1.5) -
      1.52 * ease(a, 1.61, 3.3) +
      1.98 * ease(a, 7.7, 8.38) -
      1.02 * ease(a, 9.33, 10.91);
    bucket.rotation.z = tilt - bend - boom.rotation.z;
    fill.visible = a >= 2.65 && a < 8.19;
    grains.visible = a > 8 && a < 9.6;
    if (grains.visible) {
      mark.rotation.set(0, 0, 0);
      for (let j = 0; j < grains.count; j++) {
        const dt = a - 8.04 - j * 0.004;
        const y = 2.96 - 1.855 * dt * dt;
        mark.position.set(0.48 * Math.cos(j * 4), y, 4.22 + 0.38 * Math.sin(j * 7));
        mark.scale.setScalar(dt > 0 && y > 1.28 ? 0.036 + 0.033 * (j % 4) : 0);
        mark.updateMatrix();
        grains.setMatrixAt(j, mark.matrix);
      }
      grains.instanceMatrix.needsUpdate = true;
      mark.scale.setScalar(1);
    }
  }
  return { body, drive, dig };
}
