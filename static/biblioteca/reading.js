import { random, sides, sign } from './kit.js';

// Local metres above the reading floor. Both flights share a level turnaround.
// The gallery overlaps the lower reading room in plan. Its only entrance is
// the foot of the first flight, so walking below it never changes floors.
const foot = -7,
  turn = 9,
  rise = 3.12,
  mid = rise / 2;

// The last study table is shared by the furnishings and the movable key.
export const lastTable = { x: 15.25, y: rise, z: 8.42 };

export function onGallery(wasAbove, fromX, x, z) {
  if (z <= -5.5 || z >= -3.5) return wasAbove;
  if (fromX < foot && x >= foot) return true;
  if (fromX >= foot && x < foot) return false;
  return wasAbove;
}

export function galleryHeight(x, z) {
  if (x <= foot) return z < -3 ? 0 : rise;
  if (z >= 0) return rise;
  const dy = (mid * Math.max(0, turn - x)) / (turn - foot);
  return z < -3 ? mid - dy : mid + dy;
}

const red = 0x941921,
  concrete = 0xeee5d4,
  bronze = 0x514039,
  trim = 0x682e22,
  steel = 0xcac7b9,
  cream = 0xf6e5bd,
  lamp = 0xffeba7;

function circulation({ box, put, beam }, lower, upper) {
  // Keep the rails low enough to look over with the chase camera.
  function rail(x, z, endX, endZ, y, endY = y) {
    const run = Math.hypot(endX - x, endZ - z);
    const angle = Math.atan2(endY - y, run);
    const a = (x + endX) / 2,
      h = (y + endY) / 2,
      c = (z + endZ) / 2;
    const depth = endZ !== z;
    const panel = (mat, color, offset, height, width) =>
      box(
        mat,
        color,
        a,
        h + offset,
        c,
        depth ? width : run / Math.cos(angle),
        height,
        depth ? run : width,
        0,
        0,
        angle,
      );
    panel('stone', concrete, 0.31, 1.01, 0.16);
    panel('metal', bronze, 0.09, 0.17, 0.18);
    panel('metal', steel, 0.823, 0.032, 0.171);
    beam('metal', steel, [x, y + 1.01, z], [endX, endY + 1.01, endZ], 0.055, 'rod');
    const n = Math.ceil(run / 1.55);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      put(
        'pin',
        'metal',
        steel,
        x + t * (endX - x),
        y + t * (endY - y) + 0.91,
        z + t * (endZ - z),
        0.034,
        0.2,
        0.034,
      );
    }
    upper(a, c, depth ? 0.19 : run, depth ? run : z === 4 ? 0.45 : 0.19, true);
  }

  function deck(x, z, w, d, y, mat = 'polish') {
    box('stone', concrete, x, y - 0.19, z, w, 0.34, d);
    box(mat, mat === 'runner' ? 0xe5ae4e : 0x653526, x, y - 0.01, z, w, 0.02, d);
  }
  for (const s of sides) {
    const y = mid + (s * mid) / 2,
      z = -3 + 1.5 * s;
    const slope = -s * Math.atan2(mid, turn - foot);
    const length = Math.hypot(turn - foot, mid);
    const x = (foot + turn) / 2;
    box('stone', concrete, x, y - 0.16, z, length, 0.28, 3, 0, 0, slope);
    box('runner', 0xe5ae4e, x, y - 0.01, z, length, 0.02, 2.97, 0, 0, slope);
    for (const k of sides) {
      const edge = z + k * 1.41;
      rail(foot, edge, turn, edge, mid + s * mid, mid);
      box('wood', trim, x, y + 0.02, z + k * 1.24, length, 0.041, 0.18, 0, 0, slope);
    }
    rail(turn, z + s * 1.41, 12, z + s * 1.41, mid);
  }
  deck(10.5, -3, 3, 6, mid, 'runner');
  rail(12, -5.91, 12, -0.09, mid);
  deck(-8.5, 0.5, 3, 7, rise);
  rail(-10, -3, -7, -3, rise);
  rail(-10, -3, -10, 4, rise);
  rail(-7, 0, -7, 4, rise);
  deck(5, 8.5, 30, 9, rise);
  // Let the daylight through under the half-landing.
  for (const z of [-5.72, -0.28]) box('stone', concrete, 10.5, 0.61, z, 2.9, 1.22, 0.43);
  box('stone', concrete, -8.5, 1.39, 0.5, 2.95, 2.78, 6.96);
  box('wood', trim, 1, 0.63, -1.55, 16, 1.26, 2.94);
  for (let i = 0; i < 16; i++) {
    const height = mid * (1 + (15 - i) / 16) - 0.32;
    box('wood', 0x674231, -6.5 + i, height / 2, -1.52, 0.99, height, 2.94);
    const rows = Math.floor(height / 0.34);
    for (let j = 0; j <= rows; j++) {
      box('wood', 0xc99966, -6.5 + i, j * 0.34 + 0.02, 0, 1, 0.045, 0.43);
      if (j < rows) box('spines', cream, -6.5 + i, j * 0.34 + 0.19, 0.065, 0.97, 0.3, 0.22);
    }
  }
  // Recess the collision face past the threshold by the player's radius.
  lower(1.2, -4.5, 15.6, 3);
  for (const edge of [-5.91, -3.09]) lower(foot + 0.25, edge, 0.5, 0.19);
  lower(1, -1.48, 16, 3.3);
  lower(10.5, -3, 3.12, 6.1);
  lower(-8.5, 0.5, 3, 7);
  // The front edge of the gallery has an open lookout and a glass-walled study.
  rail(-7, 4, 1, 4, rise);
  function glazing(x, z, w, d) {
    const length = w + d,
      count = Math.ceil(length / 1.64);
    box('stone', concrete, x, rise + 0.27, z, w || 0.2, 0.77, d || 0.2);
    box('metal', bronze, x, rise + 0.67, z, w || 0.23, 0.057, d || 0.23);
    box('window', 0x94baba, x, rise + 1.84, z, w || 0.018, 2.29, d || 0.018);
    for (let i = 0; i <= count; i++) {
      const f = i / count - 0.5;
      box('metal', 0x273434, x + f * w, rise + 1.81, z + f * d, 0.059, 2.34, 0.059);
    }
    upper(x, z, w || 0.2, d || 0.2);
  }
  glazing(10.5, 4, 19, 0);
  glazing(20, 8.5, 0, 9);
  glazing(5, 13, 30, 0);
  glazing(-10, 8.5, 0, 9);
  // A deep concrete fascia, a polished kick strip and recessed light channel.
  for (const z of [4, 13]) {
    box('stone', concrete, 5, 2.925, z, 30.15, 0.48, 0.22);
    box('metal', bronze, 5, 2.69, z, 30.16, 0.052, 0.23);
  }
}

function furnishings({ box, put }, wall, upper) {
  const rand = random(745);
  function table(x, z, seats, y = 0, lamps = true) {
    const width = seats * 1.26;
    const wood = lamps ? 0x994a2b : 0xe9bc79;
    const obstacle = y ? upper : wall;
    obstacle(x, z, width, 2.83, true);
    box('wood', trim, x, y + 0.72, z, width, 0.105, 1.47);
    box(lamps ? 'desk' : 'wood', wood, x, y + 0.787, z, width + 0.018, 0.044, 1.5);
    for (const s of sides)
      for (const at of [-1, 0, 1])
        box('metal', bronze, x + at * (width / 2 - 0.21), y + 0.34, z + s * 0.57, 0.077, 0.68, 0.077);
    for (let i = 0; i < seats; i++) {
      const dx = x - width / 2 + (i + 0.5) * 1.26;
      if (lamps) {
        put('pin', 'metal', bronze, dx, y + 0.835, z, 0.22, 0.05, 0.22);
        put('pin', 'metal', 0xc9994b, dx, y + 1.01, z, 0.033, 0.38, 0.033);
        put('bell', 'metal', 0x0a9a57, dx, y + 1.24, z, 0.37, 0.19, 0.32);
        put('pin', 'lit', lamp, dx, y + 1.145, z, 0.32, 0.024, 0.254);
      }
      for (const s of sides) {
        const dz = z + s * (1.04 + rand() * 0.13);
        const leather = rand() < 0.65 ? 0x463934 : 0x333d36;
        box('metal', leather, dx, y + 0.465, dz, 0.51, 0.087, 0.48);
        box('wood', 0x814122, dx, y + 0.803, dz + s * 0.226, 0.524, 0.4, 0.067, s * 0.13);
        for (const k of sides) {
          box('metal', bronze, dx + k * 0.203, y + 0.427, dz + s * 0.19, 0.039, 0.85, 0.04, s * 0.08);
          box('metal', bronze, dx + k * 0.203, y + 0.22, dz - s * 0.18, 0.039, 0.44, 0.04, -s * 0.09);
        }
        if (rand() < 0.41) {
          const angle = rand() * 0.45 - 0.22;
          box(
            'wood',
            rand() < 0.5 ? trim : 0x134039,
            dx,
            y + 0.835,
            z + s * 0.398,
            0.39,
            0.05,
            0.27,
            0,
            angle,
          );
          box('metal', cream, dx, y + 0.863, z + s * 0.398, 0.37, 0.012, 0.26, 0, angle);
        }
      }
    }
  }
  for (const z of [-13.15, -9]) {
    table(-2.8, z, 7);
    table(8, z, 7);
    table(19, z, 7);
  }
  for (const z of [-10.8, -5.7, 0, 5.4, 11]) table(-23.6, z, 5);
  for (const z of [-3, 1.4, 6.7, 11]) table(19.3, z, 7, 0, false);
  for (const x of [-3.4, 6]) {
    table(x, 8.42, 6, 0, false);
    table(x, 8.42, 6, rise, false);
  }
  table(lastTable.x, lastTable.z, 5, lastTable.y, false);
  // Shelves wrap the concealed room. Render a full row of bindings per instance.
  for (const s of sides) {
    const x = -14 + s * 5.3;
    wall(x, -12.58, 0.41, 8.8);
    for (let i = 0; i <= 8; i++) box('wood', trim, x, 1.75, -16.98 + i * 1.1, 0.42, 3.5, 0.058);
    for (let j = 0; j <= 10; j++) {
      box('wood', 0xa87a50, x, 0.06 + j * 0.34, -12.58, 0.42, 0.06, 8.81);
      if (j < 10) box('spines', cream, x, 0.23 + j * 0.34, -12.58, 0.32, 0.29, 8.78);
    }
  }
  // Low reading chairs alongside the ramp, with broad upholstered arms.
  for (const x of [-5, -3.9, 0, 1.1, 5, 6.1, 9.6, 10.7]) {
    wall(x, 0.86, 1, 1.13, true);
    box('wood', bronze, x, 0.19, 0.84, 0.94, 0.31, 0.83);
    box('metal', 0x485443, x, 0.4, 0.92, 0.77, 0.19, 0.78);
    box('metal', 0x38483b, x, 0.72, 0.51, 0.87, 0.83, 0.22, 0.15);
    for (const s of sides) box('wood', trim, x + 0.435 * s, 0.47, 0.92, 0.095, 0.41, 0.85);
  }
  // Pale circulation counter and burgundy top along the window promenade.
  wall(-13.6, 10, 6.6, 1.47);
  box('wood', cream, -13.6, 0.55, 10, 6.6, 1.1, 1.47);
  box('wood', trim, -13.6, 1.09, 10, 6.8, 0.13, 1.63);
  box('metal', bronze, -13.6, 0.063, 10, 6.64, 0.126, 1.52);
  for (let i = 0; i < 22; i++) {
    const x = -16.1 + 0.24 * i;
    box('wood', bronze, x, 0.54, 10.744, 0.012, 0.95, 0.012);
    if (i % 5 === 0) {
      for (let j = 0; j < 4; j++)
        box(
          'book',
          [0x9a4823, 0x47605a, 0xb69156, 0x683d37][j],
          x,
          1.187 + 0.061 * j,
          10.24,
          0.49,
          0.06,
          0.32,
          0,
          rand() * 0.5,
        );
    }
  }
}

export function readingRoom(hall, b, lower, upper) {
  const { box, put } = b;
  circulation(b, lower, upper);
  furnishings(b, lower, upper);
  box('polish', 0x703c2b, 0, 0.003, 0, 57.2, 0.006, 35.2);
  box('plaster', 0xfff5dd, 0, 6.158, 0, 57.24, 0.17, 35.23);
  for (const s of sides) {
    box('wood', bronze, 0, 0.18, s * 17.37, 57, 0.36, 0.46);
    box('wood', bronze, s * 28.37, 0.18, 0, 0.46, 0.36, 35.2);
    for (let i = -7; i <= 7; i++) box('metal', steel, i * 3.6, 3.03, s * 17.55, 0.14, 6.05, 0.17);
    for (let j = -4; j <= 4; j++) box('metal', steel, s * 28.55, 3.03, j * 3.56, 0.17, 6.05, 0.14);
  }
  // Lacquered columns run unbroken past both flights, clear of the walking lanes.
  for (const z of [-6.1, -3, 4.06, 12.92]) {
    for (const x of [-6.9, 1, 8.8, 16.6]) {
      if (z < 0 && x > turn) continue;
      put('rod', 'metal', red, x, 3, z, 0.29, 6.09, 0.29);
      for (const y of [0.08, 6]) put('rod', 'metal', trim, x, y, z, 0.355, 0.15, 0.355);
      lower(x, z, 0.31, 0.31);
      upper(x, z, 0.31, 0.31);
    }
  }
  // Perforated diffusers and downlights set into a continuous suspended ceiling.
  for (let i = -9; i <= 9; i++) {
    const x = i * 3;
    for (let j = -5; j <= 5; j++) {
      const z = j * 3;
      if (x > -20 && x < -8 && z < -7) continue;
      if ((i + j) % 2) put('rod', 'vent', 0x96897d, x, 6.058, z, 0.39, 0.034, 0.39);
      else {
        put('pin', 'metal', bronze, x, 6.055, z, 0.245, 0.046, 0.245);
        put('pin', 'lit', lamp, x, 6.025, z, 0.186, 0.021, 0.186);
      }
    }
  }
  for (const z of [4.34, 12.66]) {
    for (let x = -9.2; x < 20; x += 1.45) {
      put('pin', 'metal', bronze, x, 2.745, z, 0.23, 0.041, 0.23);
      put('pin', 'lit', lamp, x, 2.715, z, 0.16, 0.024, 0.16);
    }
  }
  for (let x = -9; x < 20; x += 1.5) {
    box('metal', steel, x, 2.7, 8.5, 0.052, 0.12, 7.77);
    if (x % 3 === 0) for (const z of [6.62, 10.38]) box('lit', 0xfff1ce, x + 0.2, 2.72, z, 0.12, 0.041, 2.87);
  }
  sign(hall, 'CONSULTAS', -13.6, 0.69, 10.77, 2.64, 0.41, '#5d2421');
  sign(hall, 'ENTREPISO 1   ↑', -6.91, 2.61, -4.52, 2.55, 0.46, '#732827').rotation.y = -Math.PI / 2;
  for (const z of [-5.61, -3.43]) box('metal', bronze, -6.89, 4.45, z, 0.032, 3.27, 0.032);
}
