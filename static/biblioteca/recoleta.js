import { builder, group, random, sides } from './kit.js';

const chalk = 0xf3efe4,
  cement = 0xb9b6ae,
  brick = 0xad6048,
  iron = 0x37414a;
const walls = [0xd9cbb6, 0xedebe0, 0xceada1, 0xc1bdb5, 0xc68567, 0xaba39c];
const street = -3.6,
  storey = 3;

// The long apartment fronts face the park. Coordinates and heights are
// estimates from the two short-end views and the oblique roof photograph.
export function recoleta(land, materials) {
  const blocks = group(land);
  blocks.name = 'skyline';
  const { box, put, flush } = builder(blocks, materials);
  const rand = random(1451);
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const solid = box.bind(null, 'render');

  // Model in a local frame: z points to the park, y starts at sidewalk level.
  function building(cx, cz, angle, width, floors, type, tone, depth = 17) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    function part(kind, color, x, y, z, w, h, d, shape = 'block') {
      put(shape, kind, color, cx + c * x + s * z, street + y, cz - s * x + c * z, w, h, d, 0, angle);
    }
    const mass = part.bind(null, 'render');
    const H = floors * storey,
      front = depth / 2;
    const wrap = type === 'wrap',
      arched = type === 'vault',
      slab = type === 'slab';
    const shape = wrap ? 'octagon' : 'block';
    const rim = wrap || type === 'brick' ? chalk : slab ? tone : cement;
    if (type === 'walkup' || type === 'service') {
      part('city', tone, 0, H / 2, 0, width, H, depth);
      mass(chalk, 0, H, 0, width + 0.34, 0.38, depth + 0.34);
      if (type === 'service') {
        // Blank end core with a narrow, dark vertical slot and lift overrun.
        mass(tone, width * 0.21, H * 0.5 + 0.9, front, width * 0.56, H + 1.8, 1.5);
        mass(iron, width * 0.27, H * 0.54, front + 0.77, 1.1, H * 0.87, 0.13);
        for (let i = 1; i < floors; i++) mass(chalk, -width * 0.3, i * 3, front, width * 0.4, 0.33, 0.57);
      } else {
        for (const sign of sides) mass(chalk, sign * (width * 0.5 - 0.3), H * 0.5, front, 0.62, H, 0.44);
        mass(chalk, 0, H - 1, front, width, 0.27, 0.82);
      }
    } else {
      const wing = arched ? 3.5 : slab ? 1.2 : wrap ? 0 : 0.58;
      const bay = width - 2 * wing;
      part('terrace', tone, 0, H / 2, 0, bay, H, depth, shape);
      if (!wrap) {
        for (const sign of sides) {
          mass(tone, (sign * (width - wing)) / 2, H / 2 + 0.31, 0, wing, H + 0.62, depth + 2.6);
          if (arched) part('city', chalk, (sign * (width - wing)) / 2, H / 2, front + 1.34, wing, H, 0.19);
        }
      }
      const reach = wrap ? 3.3 : 0.24;
      for (let i = 1; i <= floors; i++) {
        const y = storey * i;
        // Real cantilevers with a separate dark rail just behind each lip.
        if (wrap) {
          mass(rim, 0, y, 0, width + reach, 0.59, depth + 3.4, shape);
          if (i < floors) part('rail', iron, 0, y + 0.65, 0, width + reach - 0.28, 0.9, depth + 3.12, shape);
        } else {
          mass(rim, 0, y, front + 0.84, bay + reach, slab ? 0.45 : 0.32, 1.94);
          if (type === 'brick' || slab) mass(chalk, 0, y + 0.15, front + 1.81, bay + 0.28, 0.18, 0.16);
          if (i < floors) part('rail', arched ? 0x386267 : iron, 0, y + 0.63, front + 1.59, bay, 0.95, 0.12);
        }
        if (i === floors) continue;
        if (rand() < 0.55) {
          const x = (rand() - 0.5) * bay * 0.62;
          mass(0xb2a390, x, y + 0.38, front + 1.19, 2.33, 0.47, 0.49);
          mass(pick([0x516040, 0x344333, 0x656f47]), x, y + 0.73, front + 1.17, 2.22, 0.39, 0.55);
        }
        if (rand() < 0.4) mass(chalk, (rand() - 0.5) * bay * 0.86, y + 2.14, front + 0.27, 0.97, 0.61, 0.49);
      }
      // Vertical spines frame the cut corners, and the top floors step back.
      if (wrap) {
        for (const side of sides) {
          mass(chalk, side * width * 0.34, H / 2, front + 0.14, 0.46, H, 0.57);
          mass(cement, side * width * 0.5, H / 2, -1.8, 0.46, H, 2.46);
          mass(chalk, side * width * 0.34, H / 2, -front - 0.14, 0.46, H, 0.57);
        }
      }
      const spans = Math.ceil(bay / 5);
      for (let i = 1; i < spans; i++)
        mass(slab ? chalk : cement, bay * (i / spans - 0.5), H / 2, front + 0.56, 0.23, H, 1.18);
      if (wrap) {
        // The lowest floors widen into a stepped plinth.
        for (let i = 0; i < 3; i++) {
          part('terrace', tone, 0, 1.5 + 3 * i, 0, width + 6 - i, 3, depth + 6 - i, shape);
          mass(chalk, 0, 3 * i + 3, 0, width + 7 - i, 0.44, depth + 7 - i, shape);
        }
      }
    }
    mass(0x89847d, 0, H + 0.18, 0, width * 0.8, 0.22, depth * 0.84);
    if (arched) {
      part('canopy', 0x306379, 0, H + 0.3, 0, width - 0.38, 10, depth, 'vault');
      for (const sign of sides) {
        mass(chalk, sign * width * 0.49, H + 0.29, 0, 0.38, 10.22, depth + 0.15, 'vault');
        part('canopy', 0x427181, sign * (width * 0.49 + 0.21), H + 0.27, 0, 0.1, 9.43, depth - 0.92, 'vault');
      }
      mass(cement, 0, H + 5.31, 0, width, 0.19, 1);
    } else if (type === 'mansard') {
      mass(0x954430, 0, H + 1.9, 0, width - 0.56, 3.8, depth - 0.8, 'roof');
      part('terrace', chalk, 0, H + 1.21, front - 0.49, width * 0.8, 2.39, 0.74);
      mass(chalk, 0, H + 2.46, front - 0.5, width * 0.81, 0.18, 1.02);
    } else {
      if (wrap) {
        part('terrace', tone, 0, H + 1.5, 0, width - 1, 3, depth - 2, shape);
        mass(chalk, 0, H + 3.11, 0, width, 0.36, depth - 1, shape);
      } else mass(tone, width * 0.09, H + 1.55, -1, width * 0.53, 3, depth * 0.53);
      if (!wrap) mass(cement, width * 0.09, H + 3.09, -1, width * 0.56, 0.23, depth * 0.54);
      part('render', 0x817b72, -width * 0.25, H + 1.68, -2, 2.65, 3, 2.65, 'pin');
      mass(iron, width * 0.14, H + 5.54, 1, 0.11, 5, 0.11);
      for (let i = 0; i < 2; i++) mass(iron, width * 0.14, H + 7.1 + i * 0.44, 1, 1.96 - i * 0.59, 0.08, 0.08);
    }
  }

  // Side-by-side party walls, punctuated by freestanding corner towers.
  for (const [x, z, w, n, type, color] of [
    [-66, 78, 14, 11, 'walkup', 0xc5826a],
    [-51, 78, 15, 10, 'walkup', 0xe1d1bd],
    [-29, 79, 15, 21, 'wrap', chalk],
    [-7, 78, 17, 15, 'brick', brick],
    [12, 80, 18, 10, 'walkup', 0xc8806a],
    [31, 79, 19, 12, 'slab', chalk],
    [54, 80, 17, 16, 'slab', chalk],
    [72, 80, 17, 13, 'brick', brick],
  ])
    building(x, z, Math.PI, w, n, type, color);
  for (const [x, z, w, n, type, color] of [
    [-67, -79, 15, 12, 'walkup', chalk],
    [-51, -78, 16, 14, 'mansard', brick],
    [-34, -79, 17, 13, 'brick', 0xb87b68],
    [-13, -78, 24, 15, 'vault', 0xc99480],
    [7, -80, 15, 12, 'walkup', chalk],
    [25, -79, 20, 15, 'slab', 0xc4b6a0],
    [45, -79, 19, 14, 'brick', brick],
    [65, -80, 20, 14, 'mansard', 0xc4744e],
  ])
    building(x, z, 0, w, n, type, color);
  const turn = Math.PI / 2;
  building(-80, 36, turn, 14, 17, 'service', 0xd2c9aa, 20);
  building(-80, 16, turn, 16, 10, 'walkup', chalk);
  building(-81, -33, turn, 17, 11, 'slab', 0xe0dddd);
  building(-80, -52, turn, 18, 14, 'mansard', 0xc57b62);
  building(93, -48, -turn, 19, 17, 'slab', chalk);
  building(94, -25, -turn, 17, 12, 'walkup', 0xb38a70);
  building(93, 24, -turn, 17, 10, 'mansard', brick);
  building(92, 45, -turn, 19, 13, 'brick', 0xbf8a76);

  // Tree-lined streets separate the residential fronts from the raised plaza.
  for (const [x, z, vertical] of [
    [0, 62, false],
    [0, -62, false],
    [-61, 0, true],
    [73, 0, true],
  ]) {
    const strip = (color, y, offset, w, h) =>
      solid(
        color,
        x + (vertical ? offset : 0),
        y + (vertical ? 0.015 : 0),
        z + (vertical ? 0 : offset),
        vertical ? w : 560,
        h,
        vertical ? 560 : w,
      );
    strip(0x54555a, -3.65, 0, 10, 0.09);
    for (const sign of sides) {
      strip(cement, -3.57, sign * 6.28, 2.55, 0.18);
      for (let i = -9; i <= 9; i++) {
        const along = 7 * i + rand(),
          across = sign * 3.9;
        if (Math.abs(along) > 52 || rand() < 0.29) continue;
        const px = x + (vertical ? across : along),
          pz = z + (vertical ? along : across);
        const paint = pick([chalk, iron, cement, 0x7d3028, 0x35425b]);
        solid(paint, px, -3.07, pz, vertical ? 1.8 : 4.3, 0.74, vertical ? 4.3 : 1.8);
        solid(iron, px, -2.54, pz, vertical ? 1.63 : 2.56, 0.5, vertical ? 2.56 : 1.63);
        solid(paint, px, -2.25, pz, vertical ? 1.46 : 2, 0.13, vertical ? 2 : 1.46);
      }
    }
  }

  // Further away, a single procedural facade per lot replaces individual
  // balconies. Leave avenues through the blocks and stagger the roofline.
  for (let i = -17; i <= 17; i++)
    for (let j = -17; j <= 17; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) < 5 || Math.abs(i % 5) === 3 || Math.abs(j % 5) === 3) continue;
      const x = i * 23 + rand() * 2,
        z = j * 23 + rand() * 2;
      const h = storey * (3 + Math.floor(11 * rand() + (rand() < 0.075 ? 8 : 0)));
      const w = 16 + rand() * 6,
        d = 15 + rand() * 7;
      const tone = pick(walls);
      box('city', tone, x, street + h / 2, z, w, h, d);
      solid(cement, x, street + h, z, w + 0.32, 0.38, d + 0.32);
      solid(tone, x + rand() * 5 - 2.5, street + h + 1.64, z - 1, w * 0.54, 3.1, d * 0.64);
      if (rand() < 0.58) solid(0x938a80, x - 1, street + h + 4.57, z - 1, 3.46, 2.9, 3.32);
    }
  flush();
}
