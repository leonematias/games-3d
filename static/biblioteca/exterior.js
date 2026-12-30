import { beds } from './park.js';
import { recoleta } from './recoleta.js';
import { entrance } from './entrance.js';
import * as T from 'three';
import { builder, group, random, sides, ramp } from './kit.js';

const stone = 0xfff7ec,
  soot = 0x807970,
  steel = 0x49505a,
  aluminium = 0xc1bfaf;
export function library(ship, m, wall) {
  const batches = builder(ship, m),
    { box, put, beam, flush } = batches,
    rand = random(423);
  const concrete = (...args) => box('stone', stone, ...args);
  for (const x of [-14, 14])
    for (const z of [-8, 8]) {
      concrete(x, 5.35, z, 7.8, 10.7, 5.4);
      put('pierCap', 'stone', stone, x, 10.7, z, 1, 1, 5.4);
      wall(x, z, 7.8, 5.4);
      for (const s of sides) {
        const px = x + s * 4.14,
          pz = z + Math.sign(z) * 2.48;
        put('rod', 'metal', 0xf3ad46, px, 5.71, pz, 0.36, 11.42, 0.36);
        for (const y of [0.48, 3.8, 7.2, 10.6]) put('rod', 'metal', 0xa3662c, px, y, pz, 0.39, 0.063, 0.39);
        wall(px, pz, 0.36, 0.36);
      }
      for (let i = 0; i < 5; i++) box('metal', soot, x, 2.38 * i + 0.94, z, 7.82, 0.023, 5.42);
      if (x * z < 0)
        for (const y of [7.36, 10.2]) {
          const pz = Math.sign(z);
          put('rod', 'metal', steel, x + 0.54, y, z + pz * 2.72, 1.06, 0.15, 1.06, Math.PI / 2);
          put('rod', 'metal', 0x080d19, x + 0.54, y, z + pz * 2.805, 0.9, 0.03, 0.9, Math.PI / 2);
          put('ring', 'metal', 0x7a8083, x + 0.54, y, z + pz * 2.82, 0.92, 0.85, 0.92, Math.PI / 2);
          if (y > 9)
            for (let j = -2; j <= 2; j++)
              box('metal', steel, x + 0.54, y + j * 0.125, z + pz * 2.83, 0.72, 0.053, 0.058);
        }
    }
  // The cantilever is built up from transverse fins and two deep transfer beams.
  put('chamfer', 'stone', stone, 0, 15.52, 0, 55.65, 0.86, 33.9);
  concrete(0, 15.94, 0, 58.6, 0.17, 36.9);
  concrete(0, 17.72, 0, 58.45, 0.28, 36.64);
  for (const x of sides)
    for (const z of sides) {
      concrete(x * 27.7, 16.85, z * 16.57, 3.1, 1.82, 3.74);
      concrete(x * 27.7, 15.08, z * 15.9, 3.1, 1.59, 4.96);
    }
  concrete(0, 19.6, 0, 57.6, 3.88, 35.6);
  concrete(0, 21.55, 0, 57.8, 0.9, 35.8);
  // The miniature shows a hipped perimeter, long raised centre and four
  // service heads above the cores, with a duct returning across the roof.
  concrete(0, 28.54, 0, 58.86, 0.61, 36.9);
  put('roof', 'stone', 0xede3cf, 0, 29.36, 0, 58.86, 1.07, 36.9);
  concrete(0, 30.19, 0, 39.4, 0.7, 19.5);
  concrete(0, 30.91, 0, 33.28, 1.21, 13.4);
  for (const s of sides) {
    put('rod', 'stone', 0xddd0b4, s * 19.4, 30.59, 0, 1.75, 20.68, 1.75, Math.PI / 2);
    for (const k of sides) {
      const x = 16 * s,
        z = 7.28 * k;
      put('plinth', 'stone', stone, x, 31.13, z, 6.12, 1.57, 5.3);
      concrete(x, 32.83, z, 4.78, 2.13, 4.48);
      concrete(x, 33.91, z, 5.09, 0.17, 4.68);
      box('metal', 0x232526, x + 2.4 * s, 32.85, z, 0.1, 1.43, 3.12);
      for (let i = -3; i <= 3; i++) box('metal', soot, x + 2.52 * s, 32.85 + i * 0.198, z, 0.22, 0.058, 3.2);
      for (const j of sides) put('rod', 'metal', 0x649abc, x + j * 0.36, 32.17, z + k * 2.53, 0.07, 3.76, 0.07);
      for (let i = 0; i <= 10; i++)
        box('metal', 0x649abc, x, 30.52 + i * 0.337, z + k * 2.53, 0.72, 0.052, 0.056);
    }
  }
  for (const s of sides) {
    concrete(0, 14.32, s * 9.95, 56, 2.22, 1.5);
    concrete(0, 13.3, s * 10.3, 56, 0.28, 1.23);
    concrete(s * 22, 14.48, 0, 1.3, 1.71, 33);
    for (let i = -5; i <= 5; i++) {
      const x = i * 4.52;
      put('rib', 'stone', stone, x, 12.64, s * 9.58, 1, 1, 0.44, 0, (-s * Math.PI) / 2);
      concrete(x, 14.44, s * 4.7, 0.38, 1.55, 9.4);
    }
    // Projecting concrete troughs, recessed bands and the oval central light.
    // Recesses return around both short elevations.
    for (const k of sides) {
      const z = 10.25 * k;
      box('metal', 0x292a2a, s * 28.86, 19.57, z, 0.16, 1.56, 13.15);
      put('rod', 'stone', 0xe1d1b4, s * 29.24, 18.8, z, 1.07, 13.45, 1.07, Math.PI / 2);
      concrete(29.25 * s, 20.34, z, 1.25, 0.33, 13.43);
      for (let i = -2; i <= 2; i++) concrete(29.1 * s, 19.56, z + 3.24 * i, 1.04, 1.42, 0.24);
    }
    for (const x of [-18, 18]) {
      box('metal', 0x332d26, x, 19.46, 17.84 * s, 18.6, 1.2, 0.14);
      put('rod', 'stone', 0xe4d2b1, x, 18.71, 18.26 * s, 1.03, 18.6, 1.03, 0, 0, Math.PI / 2);
      concrete(x, 20.22, 18.19 * s, 18.6, 0.37, 1.12);
      for (let j = -2; j <= 2; j++) concrete(x + j * 4.56, 19.6, 18.18 * s, 0.21, 1.37, 1.16);
    }
    box('metal', 0x1a2940, 0, 19.04, 17.84 * s, 4.3, 0.96, 0.1);
    for (const k of sides)
      put('rod', 'metal', 0x1a2940, k * 2.15, 19.04, 17.84 * s, 0.96, 0.1, 0.96, Math.PI / 2);
    box('metal', soot, 0, 19.04, 17.91 * s, 0.055, 0.96, 0.06);
    for (let i = -8; i <= 8; i++) {
      box('metal', 0x473d35, i * 3.25, 28.78, s * 17.96, 0.135, 0.135, 0.04);
      box('metal', 0x473d35, i * 3.25, 20.74, s * 17.81, 0.13, 0.13, 0.04);
    }
    concrete(0, 28.83, s * 18.44, 58.92, 0.09, 0.19);
    for (const k of sides) concrete(23.15 * s, 29.21, 15.54 * k, 11.38, 1.21, 5.14);
    // Lower offices cantilever to the sides, below the main floor.
    for (const y of [7.2, 10.3]) {
      if (s === 1) concrete(0, y, 0, 42, 0.58, 15);
      concrete(s * 19.4, y + 1, 0, 4.1, 1.7, 14.9);
      if (s === 1) box('glass', 0x314355, 0, y + 1.6, 0, 41.8, 2.65, 14.65);

      for (const a of sides)
        for (let j = 0; j < 3; j++) {
          box('glass', 0x273749, s * (18.5 + j), y + 1.68, 7.49 * a, 0.94, 1.54, 0.14);
        }
    }
    // The ramp faces a rounded auditorium. The opposite end has tiered offices.
    if (s > 0) {
      put('pod', 'stone', stone, 21.7, 9.67, 0, 1, 1, 1);
      put('haunch', 'stone', stone, 21.48, 6.35, 0, 7.8, 1.84, 11.1);
      box('metal', 0x39393b, 21.7, 12.83, 0, 6.6, 0.67, 11.48);
    } else {
      for (const y of [7.22, 10.3]) {
        concrete(-22.62, y, 0, 8, 0.56, 14.68);
        box('glass', 0x263442, -22.95, y + 1.61, 0, 6.78, 2.72, 14.1);
        for (let i = -6; i <= 6; i++) box('metal', aluminium, -26.39, y + 1.64, i * 1.15, 0.13, 2.74, 0.074);
        concrete(-26.36, y + 0.6, 0, 0.62, 0.81, 14.64);
      }
    }
    concrete(s * 21, 8.64, -7, 8.65, 2.78, 2.95);
    box('metal', aluminium, s * 25.36, 8.65, -7.17, 0.14, 2.22, 1.82);
    box('glass', 0x304863, s * 25.44, 8.65, -7.17, 0.04, 1.95, 1.54);
    for (const k of sides) concrete(s * 18.2, 14.34, k * 13.5, 14.38, 1.65, 0.42);
    for (let j = -2; j <= 2; j++) concrete(s * 24, 14.24, j * 4.7, 7.2, 1.85, 0.38);
    if (s > 0) continue;
    concrete(0, 7.17, s * 8, 12, 0.53, 4.5);
    concrete(0, 7.46, s * 8, 12.35, 0.14, 4.77);
    concrete(0, 10.1, s * 8, 12, 1.48, 4.26);
    box('glass', 0x29303a, 0, 8.46, s * 8, 11.94, 1.94, 4.12);
    for (let i = -6; i <= 6; i++) {
      box('metal', aluminium, i, 8.46, s * 10.09, 0.063, 1.94, 0.1);
      if (i % 3) box('stone', 0xcbb896, i - 0.5, 8.45, s * 10.067, 0.94, 1.85, 0.045);
    }
    for (let i = -2; i <= 2; i++) box('metal', aluminium, i * 2.82, 12.05, s * 9.68, 0.13, 2.54, 0.16);
  }
  // The balcony hangs from three steel rods above the open approach.
  concrete(-3.48, 10.36, 8.44, 10.74, 0.67, 2.7);
  box('glass', 0x212c34, -3.48, 8.74, 8.5, 10.38, 2.75, 2.21);
  for (let i = -4; i <= 4; i++) box('metal', aluminium, -3.48 + i * 1.26, 8.73, 9.67, 0.064, 2.68, 0.1);
  concrete(-3.55, 7.16, 9.35, 12.85, 0.53, 5.8);
  concrete(-3.55, 7.45, 12.14, 12.92, 0.13, 0.36);
  for (const x of [-9.15, -3.55, 2.05]) {
    put('rod', 'metal', aluminium, x, 10.56, 11.76, 0.16, 6.42, 0.16);
    concrete(x, 13.7, 11.32, 0.32, 0.41, 1.28);
  }
  for (let i = -5; i <= 5; i++) box('metal', aluminium, -3.55 + 1.22 * i, 8.06, 12.08, 0.052, 1.28, 0.07);
  for (const y of [7.62, 8.64]) box('metal', aluminium, -3.55, y, 12.08, 12.61, 0.055, 0.07);
  box('window', 0x8badaf, -3.55, 8.1, 12.06, 12.6, 1.03, 0.04);
  for (const x of [-8.96, 1.86]) box('metal', soot, x, 6.869, 4.8, 0.29, 0.085, 13.5);
  for (const z of [0, 4, 8, 11]) box('metal', steel, -3.55, 6.86, z, 0.76, 0.1, 0.33);
  // Cobalt glazed link across the gap between the terrace and east core.
  const blue = 0x2f699b;
  box('glass', 0x28415a, 6.46, 8.83, 8.98, 7.25, 2.52, 1.87);
  for (const y of [7.51, 10.15]) box('metal', blue, 6.46, y, 9, 7.4, 0.16, 2.32);
  for (let i = 0; i < 5; i++) {
    const x = 2.8 + 1.46 * i;
    box('metal', blue, x, 8.83, 10.06, 0.12, 2.67, 0.14);
    beam('metal', blue, [x, 7.55, 10.06], [x + 0.73, 10.15, 10.06], 0.08, 'block');
    beam('metal', blue, [x + 0.73, 10.15, 10.06], [x + 1.46, 7.55, 10.06], 0.08, 'block');
  }
  box('metal', steel, 14, 5.36, 10.84, 4.34, 6.36, 0.14);
  put('banner', 'poster', 0xffffff, 14, 5.36, 10.926, 4.3, 6.32, 1);
  entrance(ship, batches, wall);
  // Recessed soffit panels, luminaires and the exposed service runs by the doors.
  for (const z of [-4.45, -1.65, 1.15, 3.95]) {
    box('stone', 0xe2d9c7, 0.55, 6.8, z, 18.54, 0.19, 2.74);
    box('metal', steel, 0.28, 6.69, z, 13.7, 0.06, 0.31);
    for (const x of [-5, 0, 5]) box('lit', 0xffefc6, x, 6.65, z, 1.43, 0.026, 0.102);
  }
  // Windows have their own reflections. The upper panes remain transparent from inside.
  for (let face = 0; face < 4; face++) {
    const g = group(ship);
    g.rotation.y = (face * Math.PI) / 2;
    const b = builder(g, m),
      n = face % 2 ? 10 : 16,
      w = face % 2 ? 35.6 : 57.6,
      z = face % 2 ? 28.65 : 17.65;
    for (const [y, h] of [
      [16.84, 1.7],
      [25.12, 6.24],
    ]) {
      for (let i = 0; i < n; i++) {
        const x = w * ((i + 0.5) / n - 0.5);
        const rows = y > 22 ? 4 : 1;
        for (let j = 0; j < rows; j++) {
          const q = y + h * ((j + 0.5) / rows - 0.5);
          const tint = new T.Color(y < 22 ? 0x293657 : j === 0 ? 0x769295 : 0x435672).multiplyScalar(
            0.48 + rand() * 0.88,
          );
          if (y > 22) b.put('leaf', 'pane', tint, x, q, z, w / n, h / rows, 1);
          else b.box('glass', tint, x, q, z, w / n, h / rows, 0.12);
          for (const k of sides)
            b.box('metal', steel, x + (k * w) / (6 * n), q, z + 0.07, 0.055, h / rows, 0.1);
        }
        if (y > 22) b.put('apron', 'stone', stone, x, 21.88, z + 0.34, w / n, 1, 1.13);
      }
      for (let i = 0; i <= n; i++) b.box('metal', aluminium, w * (i / n - 0.5), y, z + 0.14, 0.16, h, 0.27);
      for (let j = 0; j <= (y > 22 ? 4 : 1); j++)
        b.box('metal', steel, 0, y + h * (j / (y > 22 ? 4 : 1) - 0.5), z + 0.08, w, 0.125, 0.17);
    }
    b.flush();
  }
  concrete(0, 13.55, 0, 47, 0.75, 15);
  // Maintenance ladder proud of the parapet.
  for (const k of sides) put('rod', 'metal', 0x6da7c4, -17 + 0.35 * k, 30.03, 18.14, 0.067, 2.5, 0.067);
  for (let j = 0; j < 8; j++) box('metal', 0x6da7c4, -17, 29 + j * 0.31, 18.14, 0.74, 0.05, 0.064);
  flush();
}

// East approach from the park. The cross section of the deck and the two
// sloping parapets follows the same endpoints used by player movement.
function approach({ box, put }, wall) {
  const { top, bottom, drop, z, halfWidth } = ramp;
  const run = bottom - top;
  box('grass', 0xc1bc80, 54, -drop - 0.19, 0, 52, 0.36, 112);
  box('paving', 0xd5cfc7, 56, -drop - 0.15, 0, 16, 0.3, 112);
  box('stone', stone, top - 0.54, -drop / 2, 0, 1.04, drop, 111.9);
  // The scale model shows a narrow recessed base with three cross supports.
  put('incline', 'stone', 0x706e66, top, -drop - 0.27, z, run, drop, 2 * halfWidth - 1.36);
  put('deck', 'stone', 0xfff8ec, top, 0, z, run, drop, 2 * halfWidth);
  for (const u of [0.18, 0.44, 0.7]) {
    const height = drop * (1 - u) - 0.19;
    box('stone', stone, top + run * u, -drop + height * 0.5, z, 0.88, height, 2 * halfWidth - 0.18);
  }
  for (const s of sides) {
    const railZ = z + s * (halfWidth + 0.12);
    wall((top + bottom) / 2, railZ, run + 0.16, 0.26);
    // Vertical edges, with a constant 94 cm reveal above the sloping walkway.
    put('cheek', 'stone', stone, top, -0.08, railZ, run, drop, 0.26);
    const end = s * 56,
      len = Math.abs(end - railZ),
      mid = (end + railZ) / 2;
    wall(top, mid, 0.68, len);
    box('stone', stone, top - 0.28, 0.305, mid, 0.68, 0.61, len);
    put('rod', 'stone', 0xbbaa92, top, -0.1, mid, 0.7, len, 0.7, Math.PI / 2);
    box('stone', stone, top + 0.22, -0.69, mid, 0.97, 0.14, len, 0, 0, -0.46);
    for (let i = 0; i < 8; i++) {
      const pz = railZ + s * (3.48 + i * 6.1);
      if (Math.abs(pz) > 52) continue;
      put('rod', 'metal', 0x69686a, top, -1.92, pz, 1.67, 0.18, 1.67, 0, 0, Math.PI / 2);
      put('rod', 'metal', 0x071327, top + 0.118, -1.92, pz, 1.49, 0.09, 1.49, 0, 0, Math.PI / 2);
      box('stone', soot, top - 1, 0.51, pz, 0.79, 0.18, 4.75);
      for (const k of sides) box('stone', stone, top - 1, 0.23, pz + 1.8 * k, 0.56, 0.46, 0.31);
      wall(top - 1, pz, 0.79, 4.75);
    }
    for (let i = 0; i < 3; i++) {
      const x = 33 + i * 5,
        pz = railZ + s * (7 + 4 * (i % 2));
      put('rod', 'stone', 0xb9ac96, x, -drop + 0.65, pz, 1.68, 1.3, 1.68);
      put('rod', 'stone', stone, x, -drop + 1.36, pz, 1.94, 0.18, 1.94);
      wall(x, pz, 1.68, 1.68);
    }
  }
}

export function plaza(land, m, wall) {
  const batches = builder(land, m),
    { box, put, beam, flush } = batches,
    rand = random(1648);
  box('paving', 0xc3c1c2, -14, -0.28, 0, 84, 0.55, 112);
  approach(batches, wall);
  beds(batches, wall);
  box('stone', 0x6a7260, 0, -4.2, 0, 1300, 1, 1300);
  for (const s of sides) {
    for (const z of [18, 31, 43]) {
      const x = s * 6.1;
      wall(x, z, 1.46, 1.46);
      for (const [y, w, h, col, mat] of [
        [0.27, 1.49, 0.54, stone, 'stone'],
        [0.92, 1, 1.2, 0xaba291, 'stone'],
        [1.54, 1.32, 0.86, 0xaa9986, 'stone'],
        [2, 1.13, 0.12, 0x2089c6, 'metal'],
        [2.12, 0.96, 0.14, 0x1b547a, 'metal'],
      ]) {
        put('rod', mat, col, x, y, z, w, h, w);
      }
      put('ball', 'metal', 0x5790b4, x, 2.15, z, 0.94, 0.61, 0.94);
    }
    for (const z of [24, 37]) {
      const x = 11 * s;
      wall(x, z, 9, 9);
      box('stone', stone, x, 0.33, z, 9, 0.66, 9);
      box('stone', 0x473f30, x, 0.67, z, 8.6, 0.1, 8.6);
      for (let i = 0; i < 390; i++) {
        put(
          'leaf',
          'leaf',
          i % 9 ? 0x83905a : 0xd1bd66,
          x + rand() * 7.9 - 3.95,
          0.98 + rand() * 0.53,
          z + rand() * 8 - 4,
          1,
          1,
          1,
          -rand(),
          rand() * 6,
          rand() - 0.5,
        );
      }
      wall(s * 5.6, z, 1, 5);
      box('stone', stone, s * 5.6, 0.46, z, 1, 0.18, 5);
      for (const k of sides) box('stone', soot, s * 5.6, 0.21, z + 1.84 * k, 0.83, 0.42, 0.48);
    }
    {
      if (s < 0) box('stone', stone, 50 * s, 0.5, 0, 0.58, 1, 111);
      box('stone', stone, -11, 0.5, 55.5 * s, 78, 1, 0.58);
    }
  }
  // Service vents and low rails beside the clear, level route to the gardens.
  for (const s of sides) {
    const x = 22.6 * s;
    box('stone', 0xc3bda1, x, 1.53, 10, 2.4, 3.06, 2.28);
    wall(x, 10, 2.4, 2.28);
    box('metal', 0x17466d, x, 1.35, 11.16, 1.04, 1.36, 0.06);
    for (let j = -5; j <= 5; j++) box('metal', 0x428ab9, x, 1.35 + j * 0.114, 11.22, 1.07, 0.045, 0.14, 0.35);
    const ledge = s * 8;
    wall(ledge, 14.6, 4, 6.6);
    box('stone', soot, ledge, 0.38, 14.6, 4, 0.76, 6.6);
    box('stone', stone, s * 6.25, 0.78, 14.6, 0.78, 0.14, 6.6);
    box('stone', stone, ledge, 0.78, 17.72, 4, 0.14, 0.5);
    const railX = 7 * s;
    wall(railX, -13, 0.41, 12);
    box('stone', stone, railX, 0.12, -13, 0.41, 0.24, 12);
    for (let j = 0; j <= 6; j++) put('rod', 'metal', steel, railX, 0.57, -19 + 2 * j, 0.07, 0.71, 0.07);
    beam('metal', 0x389adb, [railX, 0.94, -19], [railX, 0.94, -7], 0.108, 'rod');
  }
  // Stepped low archive wings framing the west side of the plinth.
  for (const s of sides) {
    for (const [x, z, w, d, h] of [
      [-31, 17 * s, 9, 13, 2.8],
      [-24, 26 * s, 14, 6, 2.1],
    ]) {
      wall(x, z, w, d);
      box('stone', stone, x, h * 0.5, z, w, h, d);
      box('stone', stone, x, h + 0.14, z, w + 0.59, 0.29, d + 0.58);
      box('stone', soot, x, h + 0.3, z, w - 0.46, 0.06, d - 0.46);
      box('glass', 0x21313a, x + w / 2, h * 0.6, z, 0.07, h * 0.36, d - 0.94);
      for (let j = -2; j <= 2; j++)
        box('metal', steel, x + w / 2 + 0.06, h * 0.6, z + (j * d) / 6, 0.08, h * 0.4, 0.068);
      for (let j = -2; j <= 2; j++)
        put(
          'rod',
          'metal',
          0x172532,
          x + (j * w) / 6,
          h * 0.51,
          z - (s * d) / 2,
          0.68,
          0.15,
          0.68,
          Math.PI / 2,
        );
    }
  }
  flush();
  recoleta(land, m);
}
