import * as T from 'three';
import { builder, group, random, sides } from './kit.js';
import { facade } from './facades.js';

// A separate downtown set for the aerial cut. The junction is the origin,
// with 9 de Julio running along Z and Corrientes along X.
export function avenue(scene, clock) {
  const city = group(scene);
  const rand = random(9307);
  const pick = (palette) => palette[Math.floor(rand() * palette.length)];
  const slope = new T.Vector2(-1.28, 0.69);
  // Project the roofs into a compact sunlight height field once. Neighbouring
  // buildings and the monument cast long shadows across the traffic lanes.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1536;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'black';
  ctx.fillRect(0, 0, 1536, 1536);
  ctx.translate(768, 768);
  ctx.scale(1536 / 1152, -1536 / 1152);
  ctx.globalCompositeOperation = 'lighten';
  const map = new T.CanvasTexture(canvas);
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  const u = { clock, slope: { value: slope }, downtown: { value: city.position }, district: { value: map } };
  const materials = {};
  for (const name of ['city', 'render']) materials[name] = facade(name, u, true);
  materials.traffic = facade('render', u, true);
  materials.traffic.defines.TRAFFIC = 1;
  const { box, put, flush } = builder(city, materials);
  const solid = box.bind(null, 'render');
  function shadow(x, z, w, d, h, step = 2) {
    if (Math.abs(x) > 610 || Math.abs(z) > 610) return;
    for (let y = h; y > 0; y -= step) {
      const v = Math.round((255 * y) / 160);
      ctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
      ctx.fillRect(x - y * slope.x - w / 2, z - y * slope.y - d / 2, w, d);
    }
  }
  const masonry = [0xeddcc2, 0xad8a76, 0xbdafa0, 0xe3dfd6, 0xaeabba, 0xead2af, 0xc59176, 0xaab4b9];
  solid(0x514f50, 0, -0.55, 0, 3600, 1, 3900);
  for (const side of sides)
    for (let i = 0; i < 12; i++)
      for (let j = -14; j < 6; j++) {
        const x = side * (121 + 100 * i),
          z = Math.sign(j + 0.5) * (73 + 99 * (j >= 0 ? j : -j - 1));
        const close = i < 4 && Math.abs(j) < 6;
        if (close) solid(0xafaaa1, x, 0.05, z, 91, 0.28, 90);
        const n = close ? 4 : 2;
        for (let a = 0; a < n; a++)
          for (let b = 0; b < n; b++) {
            if (close && a > 0 && a < 3 && b > 0 && b < 3 && rand() < 0.46) continue;
            const w = 85 / n,
              px = x + (a - (n - 1) / 2) * w,
              pz = z + (b - (n - 1) / 2) * w;
            const h = 12 + Math.floor(rand() * 11) * 3 + (rand() > 0.93 && z < 0 ? rand() * 63 : 0);
            const tone = pick(masonry);
            const d = w * (0.76 + rand() * 0.22);
            box('city', tone, px, h * 0.5, pz, w - 0.4, h, d);
            shadow(px, pz, w - 0.4, d, h);
            if (!close) continue;
            solid(0xd2c6b8, px, h, pz, w + 0.2, 0.57, d + 0.48);
            solid(0x8a7b70, px, h + 0.34, pz, w - 1.6, 0.14, d - 1.5);
            const roof = 1 + rand() * 5;
            solid(
              tone,
              px - 2,
              h + roof * 0.5,
              pz + 1,
              w * (0.3 + rand() * 0.4),
              roof,
              d * (0.2 + rand() * 0.5),
            );
            if (rand() < 0.46) solid(0x7a7370, px + 5, h + 1.08, pz - 4, 4, 1.6, 3);
            if (a === (side === 1 ? 0 : n - 1)) {
              for (let k = 3; k < h - 1; k += 6)
                solid(0xe3dacc, px - (side * w) / 2, k, pz, 1.7, 0.46, d + 0.27);
              put('rod', 'render', 0x64636a, px + 5, h + 2, pz - 3, 3, 4, 3);
            }
          }
      }
  const paint = 0xe9dfcd;
  for (const s of sides) {
    for (const lane of [8, 24, 36, 52, 64]) {
      for (let z = -640; z < 405; z += 9)
        if (Math.abs(z) > 39) solid(paint, s * lane, 0.055, z, 0.25, 0.045, 4.5);
    }
    for (const offset of [16, 57, 69]) {
      for (const dir of sides) {
        const end = dir < 0 ? 1410 : 580,
          start = offset === 16 ? 46 : 26;
        solid(
          0x647049,
          s * offset,
          0.08,
          (dir * (end + start)) / 2,
          offset === 16 ? 10 : 6,
          0.31,
          end - start,
        );
        for (let z = start + 4; z < end; z += 8 + rand() * 4) {
          if (z > 430 && rand() < 0.55) continue;
          const x = s * offset + rand() * 2 - 1;
          const h = 6 + rand() * 6;
          const green = pick([0x546536, 0x748040, 0x344826, 0x3a5532]);
          put('crown', 'render', green, x, h * 0.66, dir * z, h * 0.97, h * 0.91, h, 0, rand() * 6);
          if (z < 370) {
            put('crown', 'render', green, x + 2, h * 0.77, dir * z + 1, h * 0.7, h * 0.67, h * 0.78);
            shadow(x, dir * z, h * 0.69, h * 0.69, h, 3);
          }
        }
      }
    }
    for (let n = 0; n < 28; n++) {
      solid(paint, s * (30 + n * 1.43), 0.062, 23, 0.65, 0.04, 5);
      solid(paint, s * (30 + n * 1.43), 0.062, -23, 0.65, 0.04, 5);
    }
    for (let i = 0; i < 590; i++) {
      const z = rand() * 940 - 640,
        x = s * pick([5, 9, 25, 30, 35, 40, 45, 50, 63]);
      if (Math.abs(z) < (Math.abs(x) < 29 ? 53 : 24)) continue;
      const bus = rand() < 0.1;
      const color = pick([0xe8e1cc, 0x252631, 0xb8bcc2, 0x84231b, 0x323d4c, 0xf2f0e7]);
      box('traffic', color, x, 0.73, z, 1.95, 1.43, bus ? 11 : 4.3);
      if (z > -370)
        box(
          'traffic',
          bus ? 0xf5dfbf : 0x495164,
          x,
          bus ? 2.01 : 1.52,
          z,
          1.73,
          bus ? 1.46 : 0.37,
          bus ? 10.8 : 2.7,
        );
    }
  }
  // Plaza de la República, paved oval, plinth and four lantern openings.
  for (const [width, depth, y, color] of [
    [58, 89, 0.09, 0x96928a],
    [56, 87, 0.24, 0xe2d4bc],
    [25, 25, 0.42, 0xc4b396],
  ])
    put('rod', 'render', color, 0, y, 0, width, 0.22, depth);
  const ivory = 0xfff5de;
  for (let i = 0; i < 4; i++) solid(ivory, 0, 0.59 + i * 0.19, 0, 12 - i, 0.2, 12 - i);
  put('obelisco', 'render', ivory, 0, 32.34, 0, 7.1, 62.3, 7.1);
  put('pyramid', 'render', ivory, 0, 65.5, 0, 3.62, 4.06, 3.62);
  for (const s of sides) {
    solid(0x1d2020, 0, 61.82, s * 1.89, 0.93, 1.52, 0.13);
    solid(0x1d2020, s * 1.89, 61.82, 0, 0.13, 1.52, 0.93);
  }
  solid(0x493d35, 0, 2.74, 3.52, 1.72, 2.8, 0.24);
  shadow(0, 0, 5.4, 5.4, 65, 1);
  // Cross traffic, lane dividers, flag poles and pedestrians give the
  // obelisk a human scale even when the skyline fills the frame.
  for (const s of sides) {
    for (let i = 0; i < 66; i++) {
      const x = 36 + i * 8;
      for (let j = -3; j <= 3; j++) solid(paint, s * x, 0.03, j * 5, 4.1, 0.04, 0.21);
      if (x > 460) continue;
      for (let j = 0; j < 3; j++) {
        const z = (Math.floor(rand() * 8) - 3.5) * 5;
        solid(pick([0xfaf3dc, 0xb23a32, 0x767671, 0x263746]), s * x, 0.85, z, 4.4, 1.58, 1.95);
        solid(0x343940, s * x, 1.71, z, 2.65, 0.24, 1.72);
      }
    }
    for (let i = 0; i < 19; i++) {
      const t = ((i + 0.5) * Math.PI) / 19;
      const x = s * 25 * Math.sin(t),
        z = 39 * Math.cos(t);
      solid(0x373739, x, 2.41, z, 0.18, 4.3, 0.18);
      solid(0xece5c1, x, 4.57, z, 0.55, 0.24, 0.55);
      solid(0x85776c, x + 2.74, 0.41, z - 1.44, 6.1, 0.028, 0.21, 0, 0.49);
    }
    for (let i = 0; i < 125; i++) {
      const t = rand() * Math.PI,
        r = 0.3 + rand() * 0.61;
      const x = s * 26 * r * Math.sin(t),
        z = 41 * r * Math.cos(t);
      solid(pick([0x352d2c, 0x2d3a4c, 0xa9987e, 0x4c473e]), x, 1.21, z, 0.39, 1.6, 0.43);
      solid(0x7a6b63, x + 1.15, 0.41, z - 0.56, 2.57, 0.025, 0.37, 0, 0.47);
    }
    for (let i = 0; i < 24; i++) {
      const z = (i - 11.5) * 1.69;
      solid(paint, s * 64, 0.045, z, 4.3, 0.06, 0.82);
    }
  }
  flush();
  return city;
}
