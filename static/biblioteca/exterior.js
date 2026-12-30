import { grounds } from './gardens.js';
import { beds } from './park.js';
import { recoleta } from './recoleta.js';
import { entrance } from './entrance.js';
import * as T from 'three';
import { builder, group, random, sides, ramp, garden } from './kit.js';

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
        put('rod', 'metal', 0xf3ad46, px, 5.71, pz, 0.58, 11.42, 0.58);
        for (const y of [0.48, 3.8, 7.2, 10.6]) put('rod', 'metal', 0xa3662c, px, y, pz, 0.61, 0.063, 0.61);
        wall(px, pz, 0.58, 0.58);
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
  put('chamfer', 'stone', 0xb8aa98, 0, 15.07, 0, 54.1, 1.47, 32.3);
  put('plate', 'stone', 0x887d72, 0, 14.94, 0, 0.992, 1.27, 0.987);
  put('plate', 'stone', 0xd9cbbb, 0, 15.79, 0, 1, 0.46, 1);
  put('plate', 'stone', stone, 0, 17.76, 0, 1, 0.32, 1);
  for (const angle of [0, Math.PI]) {
    for (const flip of [0, Math.PI]) {
      put('returnWall', 'stone', stone, 0, 16.81, 0, 1, 1.6, 1, flip, angle);
    }
  }
  concrete(0, 19.6, 0, 57.6, 3.88, 35.6);
  concrete(0, 21.55, 0, 57.8, 0.9, 35.8);
  roofPlant(batches);
  for (const s of sides) {
    concrete(0, 14.32, s * 9.95, 44.48, 2.22, 1.5);
    concrete(0, 13.3, s * 10.3, 44.48, 0.28, 1.23);
    concrete(s * 22, 14.48, 0, 1.3, 1.71, 33);
    for (let i = -5; i <= 5; i++) {
      const x = i * 4.52;
      put('rib', 'stone', stone, x, 12.64, s * 9.58, 1, 1, 0.44, 0, (-s * Math.PI) / 2);
      concrete(x, 14.44, s * 4.7, 0.38, 1.55, 9.4);
    }
    // Projecting concrete troughs, recessed bands and the oval central light.
    // Recesses return around both short elevations.
    for (const k of sides) {
      const z = 10.47 * k;
      box('metal', 0x292a2a, s * 28.86, 19.63, z, 0.16, 1.3, 12.13);
      put('rod', 'stone', 0xf5e7cc, s * 29.54, 18.93, z, 0.94, 12.43, 0.94, Math.PI / 2);
      concrete(29.18 * s, 20.27, z, 0.9, 0.21, 12.42);
      for (let i = -2; i <= 2; i++)
        concrete(29.17 * s, 19.61, z + 3.06 * i, 1.14, 1.58, 0.18, 0, 0, s * 0.36);
      for (let i = 0; i < 5; i++)
        box('metal', 0x473d35, s * 28.81, 20.82, k * (1.68 + i * 3.24), 0.04, 0.16, 0.16);
    }
    for (const x of [-18, 18]) {
      box('metal', 0x332d26, x, 19.46, 17.84 * s, 18.6, 1.2, 0.14);
      put('rod', 'stone', 0xf5e7cc, x, 18.71, 18.49 * s, 1.03, 18.6, 1.03, 0, 0, Math.PI / 2);
      concrete(x, 20.22, 18.19 * s, 18.6, 0.37, 1.12);
      for (let j = -2; j <= 2; j++) concrete(x + j * 4.56, 19.6, 18.16 * s, 0.21, 1.57, 1.16, -s * 0.34);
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
    // Triangular upstands at the break between the sloped roof and parapet.
    for (const k of sides) concrete(24.6 * s, 29.28, 16.12 * k, 0.23, 1.24, 4.59, k * 0.218);
    // The fluted sunshades have sloping aprons and darker recessed slots.
    concrete(s * 29.12, 18.01, 0, 1.15, 0.16, 28.87, 0, 0, -s * 0.35);
    concrete(0, 18.01, s * 18.19, 49.88, 0.16, 1.16, s * 0.35);
    // The auditorium is suspended below the short east elevation. Its narrow
    // glazed bay is offset to the north. The opposite end has two office tiers.
    if (s > 0) {
      put('pod', 'stone', stone, 0, 0, 0, 1, 1, 1);
      box('metal', 0x222328, 19.3, 12.63, 0, 11.7, 1.2, 11.4);
      concrete(21.62, 8.67, -7.05, 9.04, 2.97, 3.04);
      box('metal', 0x373c44, 26.15, 8.69, -7.24, 0.045, 2.43, 1.92);
      box('metal', aluminium, 26.23, 8.69, -7.24, 0.18, 2.16, 1.74);
      box('glass', 0x28455c, 26.33, 8.69, -7.24, 0.03, 1.95, 1.49);
      put('rod', 'metal', 0xe8b459, 18.52, 6.55, -8.3, 1.02, 13.1, 1.02);
      wall(18.52, -8.3, 1.02, 1.02);
    } else {
      // Thin steel hangers in the gap above the two rows of office windows.
      for (const z of [-6, -2, 2, 6]) box('metal', aluminium, -25.91, 13.83, z, 0.16, 1.85, 0.16);
      for (const z of [-6.88, 0, 6.88]) concrete(-22.05, 6.79, z, 9.17, 0.31, 0.23);
      for (const y of [7.2, 10.05]) {
        concrete(-4.32, y, 0, 31.98, 0.58, 15);
        box('glass', 0x314355, -4.32, y + 1.6, 0, 31.78, 2.65, 14.65);
        concrete(-22.43, y, 0, 8.48, 0.56, 14.68);
        box('glass', 0x263442, -22.95, y + 1.61, 0, 6.78, 2.72, 14.1);
        for (let i = -6; i <= 6; i++) box('metal', aluminium, -26.39, y + 1.64, i * 1.15, 0.13, 2.74, 0.074);
        concrete(-26.36, y + 0.46, 0, 0.62, 0.56, 14.64);
        concrete(-26.5, y + 2.66, 0, 0.32, 0.28, 14.64);
        for (const k of sides) {
          concrete(-26.39, y + 1.67, k * 7.12, 0.55, 2.8, 0.42);
          concrete(-20.65, y + 1.47, k * 7.24, 5.28, 2.76, 0.43);
          box('metal', steel, -19.58, y + 1.57, k * 7.49, 1.45, 1.4, 0.16);
          box('glass', 0x192735, -19.58, y + 1.57, k * 7.59, 1.23, 1.18, 0.07);
          for (let j = 0; j < 3; j++)
            box('metal', aluminium, -23.3 - j * 1.47, y + 1.5, k * 7.09, 0.09, 2.48, 0.11);
        }
      }
    }
    for (const k of sides) {
      // Tie the short-end ribs into the transfer beam without projecting past it.
      concrete(s * 17.76, 14.34, k * 13.56, 8.56, 1.65, 0.42);
      concrete(s * 28.72, 25.12, k * 17.72, 0.29, 6.24, 0.29);
    }
    for (const j of [-3, -2, 2, 3]) {
      put('rib', 'stone', stone, s * 21.62, 12.74, j * 4.52, 0.91, 0.94, 0.34, 0, s < 0 ? Math.PI : 0);
    }
    if (s > 0) continue;
    concrete(0, 7.17, s * 8, 12, 0.53, 4.5);
    for (const k of sides) {
      box('metal', aluminium, 5.82 * k, 8.48, -10.12, 0.12, 1.92, 0.16);
      concrete(k * 3.68, 6.82, -7.4, 0.18, 0.24, 5.32);
    }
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
      end = face % 2 === 1,
      z = end ? 28.65 : 17.65;
    // A closely divided, recessed office ribbon below the tall reading hall.
    for (const [y, h, w, n, rows] of [
      [16.81, 1.6, end ? 29 : 50, end ? 22 : 38, 1],
      [25.12, 6.24, end ? 35.6 : 57.6, end ? 12 : 16, 4],
    ]) {
      const upper = rows > 1;
      for (let i = 0; i < n; i++) {
        const x = w * ((i + 0.5) / n - 0.5);
        for (let j = 0; j < rows; j++) {
          const q = y + h * ((j + 0.5) / rows - 0.5);
          const tint = new T.Color(!upper ? 0x334363 : j === 0 ? 0x648699 : 0x304e78).multiplyScalar(
            0.48 + rand() * 0.88,
          );
          if (upper) b.put('leaf', 'pane', tint, x, q, z, w / n, h / rows, 1);
          else b.box('glass', tint, x, q, z, w / n, h / rows, 0.12);
        }
        if (upper) {
          if (!end)
            for (const k of sides)
              b.box('metal', steel, x + (k * w) / (6 * n), y + 0.78, z + 0.07, 0.055, h - 1.56, 0.1);
          b.put('apron', 'stone', stone, x, 21.88, z + 0.34, w / n, 1, 1.13);
        }
      }
      for (let i = 0; i <= n; i++)
        b.box('metal', aluminium, w * (i / n - 0.5), y, z + 0.14, upper ? 0.14 : 0.072, h, 0.27);
      for (let j = 0; j <= rows; j++)
        b.box('metal', steel, 0, y + h * (j / rows - 0.5), z + 0.08, w, 0.125, 0.17);
      if (!upper) b.box('stone', 0xe8dbc9, 0, 16.03, z + 0.48, w, 0.115, 0.89);
    }
    b.flush();
  }
  concrete(0, 13.55, 0, 47, 0.75, 15);
  // Maintenance ladder proud of the parapet.
  for (const k of sides) put('rod', 'metal', 0x6da7c4, -17 + 0.35 * k, 30.03, 18.14, 0.067, 2.5, 0.067);
  for (let j = 0; j < 8; j++) box('metal', 0x6da7c4, -17, 29 + j * 0.31, 18.14, 0.74, 0.05, 0.064);
  flush();
}

// The two service pairs differ. The park towers sit on splayed feet,
// looking across a recessed terrace toward the higher plant at the office end.
function roofPlant({ box, put }) {
  const blue = 0x44657d,
    dark = 0x292c32;
  box('stone', stone, 0, 28.54, 0, 58.86, 0.61, 36.9);
  put('roof', 'stone', 0xad7463, 0, 29.36, 0, 58.84, 1.07, 36.86);
  box('stone', 0x928678, 0, 29.96, 0, 39.4, 0.22, 19.5);
  box('stone', 0xb7a795, -4.8, 31.32, 0, 22.35, 2.64, 14.8);
  box('stone', 0x82786e, -4.8, 32.67, 0, 22.51, 0.13, 14.95);
  function guard(x, y, z, width) {
    for (const dy of [0.38, 0.81]) box('metal', blue, x, y + dy, z, width, 0.055, 0.05);
    const n = Math.ceil(width / 2.7);
    for (let i = 0; i <= n; i++) box('metal', blue, x + width * (i / n - 0.5), y + 0.42, z, 0.06, 0.84, 0.06);
  }
  for (const k of sides) {
    // Standing seams follow the pitch and stop at the flat service terrace.
    for (let i = -11; i <= 11; i++)
      box('metal', 0x9e887a, 2.22 * i, 29.37, 16.18 * k, 0.052, 0.05, 4.62, k * 0.233);
    for (let j = -6; j <= 6; j++)
      box('metal', 0x9e887a, k * 27.04, 29.37, 2.14 * j, 4.75, 0.05, 0.05, 0, 0, -k * 0.224);
    const z = 7.28 * k;
    put('rod', 'metal', 0xe3ae59, -0.4, 31.52, z, 2.65, 32.1, 2.65, 0, 0, Math.PI / 2);
    for (let j = -2; j <= 2; j++) {
      const x = 5.1 * j;
      put('plinth', 'stone', 0xd7c4a4, x, 30.78, z, 1.22, 1.57, 3.16);
      put('pin', 'metal', 0xa07c48, x, 31.44, z, 2.86, 0.1, 2.86, 0, 0, Math.PI / 2);
    }
    guard(-4.8, 32.73, k * 6.9, 21.5);
    guard(13, 30.08, k * 9.53, 13.3);
    for (const s of sides) {
      const x = 15.8 * s;
      if (s > 0) {
        put('plinth', 'stone', 0xc1b4a3, x, 31.63, z, 6.68, 3.42, 5.1);
        box('metal', dark, x + 2.98, 31.05, z, 0.17, 1.96, 1.08, 0, 0, 0.25);
        box('stone', 0xbcae9b, x, 34.04, z, 4.84, 2.14, 4.29);
        box('metal', blue, x, 33.11, z + 2.42 * k, 4.99, 0.11, 0.67);
        guard(x, 33.13, z + 2.71 * k, 4.94);
      } else {
        box('stone', 0xc4b3a2, x, 32.17, z, 4.78, 4.42, 4.03);
        box('stone', 0xd0bdac, x - 0.88, 33.36, z, 5.5, 2.86, 4.33);
        put('rod', 'metal', 0x807264, x - 0.24, 35.05, z, 2.03, 0.98, 2.03);
        for (const t of sides) box('metal', dark, x - 0.9, 33.52 + t * 0.49, z + 2.18 * k, 4.55, 0.46, 0.065);
      }
      const top = s > 0 ? 35.11 : 34.79;
      guard(x, top, z - 1.34, 3.7);
      guard(x, top, z + 1.34, 3.7);
      for (const t of sides) box('metal', blue, x + 1.82 * t, top + 0.8, z, 0.06, 0.06, 2.68);
    }
  }
  for (const k of sides) {
    put('rod', 'metal', aluminium, 6.41, 31.41, 4.66 * k, 0.94, 0.14, 0.94, 0, 0, Math.PI / 2);
    put('rod', 'metal', dark, 6.5, 31.41, 4.66 * k, 0.78, 0.08, 0.78, 0, 0, Math.PI / 2);
    box('metal', blue, 6.72, 31.73, 0.41 * k, 0.07, 3.51, 0.07);
  }
  for (let i = 0; i <= 10; i++) box('metal', blue, 6.72, 30.28 + 0.31 * i, 0, 0.07, 0.06, 0.84);
}

// East approach from the park. The cross section of the deck and the two
// sloping parapets follows the same endpoints used by player movement.
function approach({ box, put }, wall) {
  const { top, bottom, drop, z, halfWidth } = ramp;
  const run = bottom - top,
    pitch = -Math.atan2(drop, run);
  box('grass', 0xc1bc80, 54, -drop - 0.19, 0, 52, 0.36, 112);
  box('paving', 0xd5cfc7, 56, -drop - 0.15, 0, 16, 0.3, 112);
  box('stone', stone, top - 0.54, -drop / 2, (56 + garden.rear) / 2, 1.04, drop, 56 - garden.rear);
  // The scale model shows a narrow recessed base with three cross supports.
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
    box(
      'stone',
      0xe4d8c4,
      top + run / 2,
      0.955 - drop / 2,
      railZ,
      Math.hypot(run, drop),
      0.06,
      0.295,
      0,
      0,
      pitch,
    );
    for (let i = 1; i < 5; i++)
      box('metal', soot, top + (run * i) / 5, 0.43 - (drop * i) / 5, railZ, 0.022, 1.02, 0.265);
    const end = s < 0 ? garden.rear : 56,
      len = Math.abs(end - railZ),
      mid = (end + railZ) / 2;
    wall(top, mid, 0.68, len);
    // The right cheek runs into a squared service bay. The left meets an
    // open balustrade over the rolled edge of the underground stacks.
    const offset = s < 0 ? 8.5 : 0;
    if (offset) {
      const bay = railZ - offset / 2;
      box('stone', stone, top - 0.12, -1.28, bay, 0.81, 3.84, offset);
      box('stone', 0xd8cebe, top, 0.57, bay, 1.12, 0.34, offset);
      box('metal', 0x22252b, top + 0.3, -1.91, bay, 0.08, 2.58, 3.95);
      for (const k of sides) {
        box('metal', 0x39556b, top + 0.36, -1.99, bay + 0.9 * k, 0.08, 2.42, 1.78);
        box('stone', stone, top + 0.49, -1.73, bay + 2.13 * k, 0.47, 2.94, 0.41);
      }
      box('stone', 0xd6cbb8, top + 0.53, -0.38, bay, 0.57, 0.39, 4.68);
      wall(top + 0.5, bay, 0.63, 4.68);
    }
    const span = len - offset,
      centre = mid + (s * offset) / 2;
    put('rod', 'stone', 0xbbaa92, top, -0.04, centre, 0.63, span, 0.63, Math.PI / 2);
    box('stone', 0xead5aa, top + 0.69, -0.55, centre, 1.63, 0.17, span, 0, 0, -0.47);
    box('stone', 0xbda98a, top + 1.41, -0.93, centre, 0.17, 0.17, span);
    box('stone', stone, top - 0.41, 0.84, centre, 0.56, 0.21, span);
    box('stone', stone, top - 0.41, 0.39, end - s * 0.23, 0.38, 0.79, 0.35);
    const count = Math.ceil(span / 8.15);
    for (let i = 0; i < count; i++) {
      const pz = railZ + s * (offset + ((i + 0.5) * span) / count);
      box('stone', stone, top - 0.41, 0.39, pz - s * (span / count / 2 - 0.23), 0.38, 0.79, 0.35);
      put('rod', 'stone', 0xb6a996, top + 0.09, -2.06, pz, 2.08, 0.35, 2.08, 0, 0, Math.PI / 2);
      put('rod', 'metal', 0x393838, top + 0.28, -2.06, pz, 1.91, 0.07, 1.91, 0, 0, Math.PI / 2);
      put('rod', 'metal', 0x09111b, top + 0.32, -2.06, pz, 1.77, 0.04, 1.77, 0, 0, Math.PI / 2);
      if (i % 2 === 0) {
        box('stone', soot, top - 1.47, 0.51, pz, 0.79, 0.18, 4.75);
        for (const k of sides) box('stone', stone, top - 1.47, 0.23, pz + 1.8 * k, 0.56, 0.46, 0.31);
        wall(top - 1.47, pz, 0.79, 4.75);
      }
    }
    for (let i = 0; i < 3; i++) {
      const x = 33 + i * 5,
        pz = railZ + s * (27 + 5 * (i % 2));
      put('rod', 'stone', 0xb9ac96, x, -drop + 0.65, pz, 1.68, 1.3, 1.68);
      put('rod', 'stone', stone, x, -drop + 1.36, pz, 1.94, 0.18, 1.94);
      wall(x, pz, 1.68, 1.68);
    }
  }
}

export function plaza(land, m, wall, bake) {
  const batches = builder(land, m),
    { box, put, beam, flush } = batches,
    rand = random(1648);
  grounds(land, batches, wall, bake);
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
      put('octagon', 'stone', stone, x, 0.29, z, 8.8, 0.58, 8.8);
      put('octagon', 'stone', 0xc4b399, x, 0.62, z, 9, 0.16, 9);
      put('octagon', 'stone', 0x473f30, x, 0.67, z, 8.46, 0.1, 8.46);
      for (let i = 0; i < 390; i++) {
        const dx = rand() * 7.9 - 3.95,
          h = 0.98 + rand() * 0.53,
          dz = rand() * 8 - 4;
        const inset = Math.min(1, 7 / (Math.abs(dx) + Math.abs(dz)));
        put(
          'leaf',
          'leaf',
          i % 9 ? 0x83905a : 0xd1bd66,
          x + dx * inset,
          h,
          z + dz * inset,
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
    if (s > 0) box('stone', stone, (garden.west + ramp.top) / 2, 0.5, 55.5, ramp.top - garden.west, 1, 0.58);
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
