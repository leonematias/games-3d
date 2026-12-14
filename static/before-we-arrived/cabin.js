import * as T from 'three';
import { batchBoxes, pi, place, group, box, cyl, model, lit, metal, tube, decal } from './model.js';

export function cabin() {
  const scene = new T.Scene();
  const ivory = 0xc9c7bc,
    steel = 0x535861,
    rubber = 0x1a2025,
    brass = 0xb7844f,
    orange = 0xb9521d;
  const white = lit(0xe5f9ff, 3),
    amber = lit(0xff963e, 3),
    led = lit(0x72ffd9, 3);
  const fill = place(scene, new T.HemisphereLight(0xd2e4ff, 0x725449, 0.62), 0, 3, 0);
  const lamps = [];
  const lamp = (x, y, z, c, n, r) => {
    const l = place(scene, new T.PointLight(c, n, r), x, y, z);
    lamps.push([l, n]);
  };
  // Repeated pressure frames and service runs flank a clear central aisle.
  box(scene, steel, 0, -0.1, 1, 5, 0.2, 12);
  box(scene, rubber, 0, 3.05, 1, 5, 0.2, 12);
  box(scene, ivory, 0, 1.5, -4.12, 5, 3.1, 0.2);
  for (let i = -4; i <= 6; i++) {
    box(scene, 0x4b5055, 0, 0, i, 2.5, 0.04, 0.976);
    for (const s of [-1, 1]) {
      box(scene, ivory, s * 2.32, 1.5, i, 0.15, 3, 0.99);
      box(scene, ivory, s * 0.63, 2.94, i, 1.24, 0.09, 0.98);
      box(scene, steel, s * 0.67, 2.877, i, 0.26, 0.06, 0.88);
      box(scene, white, s * 0.67, 2.84, i, 0.18, 0.02, 0.79);
      box(scene, amber, s * 1.38, 0.16, i, 0.04, 0.045, 0.91);
      for (let j = 0; j < 6; j++) box(scene, rubber, s * 1.09, 0.024, i - 0.38 + j * 0.15, 0.25, 0.01, 0.052);
      for (const y of [0.27, 2.6]) box(scene, steel, s * 1.56, y, i, 0.25, 0.12, 1);
    }
  }
  for (let z = -3.45; z < 7; z += 2) {
    lamp(0, 2.53, z, 0xdaebff, 3.8, 4);
    for (const s of [-1, 1]) {
      const post = group(scene, 0, 0, z);
      box(post, ivory, s * 1.52, 1.4, 0, 0.18, 2.25, 0.16);
      box(post, ivory, s * 1.285, 2.646, 0, 0.18, 0.72, 0.16).rotation.z = (s * pi) / 4;
      box(post, ivory, s * 1.29, 0.22, 0, 0.15, 0.65, 0.16).rotation.z = (-s * pi) / 4;
      box(post, ivory, 0, 2.89, 0, 2.24, 0.13, 0.16);
      for (const y of [0.49, 2.38]) {
        cyl(post, steel, s * 1.52, y, 0.088, 0.034, 0.015, 'z');
        box(post, steel, s * 1.425, y, 0, 0.025, 0.08, 0.17);
      }
      tube(
        post,
        steel,
        0.024,
        [s * 1.45, 0.98, 0],
        [s * 1.332, 1.05, 0],
        [s * 1.332, 1.67, 0],
        [s * 1.45, 1.74, 0],
      );
    }
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const x = s * (1.34 + k * 0.105),
        y = 2.81 - k * 0.073;
      cyl(scene, [rubber, orange, steel, rubber, ivory][k], x, y, 1, 0.06, 11, 'z');
      for (let z = -3; z < 7; z += 0.67) cyl(scene, rubber, x, y, z, 0.065, 0.037, 'z');
    }
    for (const z of [-2.45, 2.55, 4.55]) {
      for (let i = 0; i < 3; i++) {
        const y = 0.65 + 0.73 * i;
        box(scene, steel, s * 1.98, y, z, 0.78, 0.73, 1.94);
        box(scene, ivory, s * 1.57, y, z, 0.08, 0.69, 1.885);
        box(scene, rubber, s * 1.521, y + 0.16, z, 0.02, 0.105, 0.43);
        cyl(scene, steel, s * 1.49, y + 0.16, z, 0.018, 0.38, 'z');
        for (let k = 0; k < 9; k++)
          box(scene, steel, s * 1.525, y - 0.2, z - 0.65 + k * 0.065, 0.02, 0.107, 0.032);
      }
    }
    for (let j = 0; j < 2; j++) {
      const y = 0.42 + 1.04 * j;
      box(scene, rubber, s * 2.02, y + 0.48, 0, 0.4, 0.98, 2.83);
      box(scene, ivory, s * 1.86, y, 0, 0.85, 0.083, 2.84);
      box(scene, 0x5c6978, s * 1.851, y + 0.128, 0, 0.78, 0.17, 2.71);
      box(scene, 0x323d49, s * 1.81, y + 0.223, -0.35, 0.738, 0.054, 1.92);
      const pillow = model(scene, new T.SphereGeometry(1, 32, 16), 0xe1d6c1, s * 1.87, y + 0.268, 0.946);
      pillow.scale.set(0.35, 0.105, 0.39);
      for (const z of [-1.12, 0.32]) box(scene, orange, s * 1.82, y + 0.262, z, 0.77, 0.016, 0.048);
      box(scene, amber, s * 1.98, y + 0.925, 0.7, 0.05, 0.034, 0.92);
      lamp(s * 1.78, y + 0.77, 0.75, 0xffb061, 0.76, 1.42);
      const label = decal(scene, 'B 0' + (1 + j + (s > 0 ? 2 : 0)), s * 1.413, y + 0.02, 1, 0.26, 0.095);
      label.rotation.y = (-s * pi) / 2;
    }
  }
  // Pressure hatch and instrument bay.
  for (const [r, z, m] of [
    [0.94, -3.97, steel],
    [0.86, -3.89, rubber],
    [0.815, -3.82, ivory],
    [0.244, -3.74, steel],
    [0.18, -3.69, amber],
  ])
    cyl(scene, m, 0, 1.43, z, r, 0.114, 'z');
  for (let k = 0; k < 16; k++) {
    const a = (k * pi) / 8;
    cyl(scene, rubber, 0.895 * Math.cos(a), 1.43 + 0.895 * Math.sin(a), -3.898, 0.025, 0.04, 'z');
  }
  box(scene, steel, 0.4, 1.1, -3.72, 0.54, 0.071, 0.09);
  decal(scene, 'A R C A D I A     /     0 1', 0, 2.57, -4, 1.07, 0.154);
  box(scene, rubber, -1.14, 1.47, -3.955, 0.61, 0.86, 0.15);
  for (const [y, msg] of [
    [1.74, 'CABIN    /    01'],
    [1.53, '21.0 °C'],
    [1.29, 'O₂    20.9 %'],
  ])
    decal(scene, msg, -1.14, y, -3.87, 0.517, y === 1.53 ? 0.196 : 0.114, '#a4eade', '#0a2025');
  for (let i = 0; i < 8; i++)
    box(scene, i < 6 ? led : steel, -1.35 + i * 0.06, 1.125, -3.86, 0.041, 0.018, 0.022);
  box(scene, ivory, 0, 0.806, 0, 1.24, 0.069, 1.386);
  cyl(scene, steel, 0, 0.41, 0, 0.088, 0.8);
  for (const s of [-1, 1])
    for (const z of [-0.44, 0.44]) {
      cyl(scene, steel, s * 0.88, 0.24, z, 0.056, 0.48);
      cyl(scene, 0x343438, s * 0.88, 0.486, z, 0.243, 0.085);
    }
  cyl(scene, steel, -0.32, 1.036, -0.26, 0.073, 0.39);
  cyl(scene, rubber, -0.32, 1.254, -0.26, 0.053, 0.05);
  decal(scene, 'H₂O', -0.32, 1, -0.185, 0.109, 0.052);
  box(scene, rubber, 0.14, 0.855, 0.13, 0.451, 0.032, 0.313);
  box(scene, 0x30404e, 0.14, 0.875, 0.13, 0.405, 0.01, 0.27);
  // A pair of linked bellows, sliding rods and fixed manifolds.
  const machine = group(scene, 1.12, 1.48, -3.78);
  box(machine, steel, 0, 0, -0.076, 0.684, 1.03, 0.258);
  box(machine, rubber, 0, 0, 0.05, 0.598, 0.82, 0.045);
  decal(machine, 'METABOLIC SIMULATOR', 0, 0.453, 0.066, 0.576, 0.075);
  const pistons = [];
  for (const s of [-1, 1]) {
    const x = 0.127 * s;
    cyl(machine, brass, x, 0, 0.153, 0.021, 0.71);
    for (const y of [-0.32, 0.32]) cyl(machine, steel, x, y, 0.15, 0.091, 0.096);
    const bellows = group(machine, x, -0.275, 0.15);
    for (let i = 0; i < 16; i++) {
      cyl(bellows, metal(0x707983, 0.32, 0.41), 0, i * 0.025, 0, 0.081, 0.012);
      cyl(bellows, 0x23252a, 0, i * 0.025 + 0.0125, 0, 0.069, 0.013);
    }
    cyl(bellows, brass, 0, 0.4, 0, 0.085, 0.03);
    pistons.push(bellows);
    tube(
      machine,
      s === 1 ? orange : 0x56889d,
      0.017,
      [x, -0.35, 0.15],
      [x, -0.445, 0.15],
      [s * 0.27, -0.44, 0.14],
      [s * 0.265, 0.31, 0.13],
      [x, 0.348, 0.15],
    );
  }
  lamp(1.04, 1.98, -3.14, 0xffd198, 1.35, 1.6);
  for (const s of [-1, 1]) {
    for (const y of [-0.45, 0.45]) cyl(machine, steel, s * 0.31, y, 0.061, 0.017, 0.034, 'z');
    for (const y of [-0.282, 0.282]) {
      cyl(machine, brass, s * 0.265, y, 0.137, 0.027, 0.059);
      cyl(machine, rubber, s * 0.265, y, 0.137, 0.028, 0.015);
      cyl(machine, rubber, s * 0.127, y, 0.15, 0.095, 0.015);
    }
    for (let j = 0; j < 11; j++)
      box(machine, ivory, s * 0.229, 0.021 * j - 0.181, 0.093, j % 5 ? 0.018 : 0.032, 0.003, 0.012);
  }
  decal(machine, '04  /  REST', 0, -0.446, 0.066, 0.286, 0.063, '#b8d8d6', '#172427');
  const pulse = box(machine, led, 0, -0.18, 0.114, 0.031, 0.073, 0.022);
  batchBoxes(scene, [pulse]);
  return {
    scene,
    update(t) {
      const a = Math.cos((2 * pi * t) / 5);
      pistons[0].scale.y = 1 + 0.295 * a;
      pistons[1].scale.y = 1 - 0.295 * a;
      pulse.scale.y = 0.1 + 0.065 * a;
      fill.intensity = t < 11 ? 0.145 : 0.56;
      white.color.set(0xe5f9ff).multiplyScalar(t < 11 ? 0.04 : 3);
      lamps.forEach(([l, n], i) => {
        l.intensity = n * (t >= 11 + 0.3 * (i % 3) ? 1 : 0.052);
      });
    },
  };
}
