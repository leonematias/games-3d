// Sample the principal actors' face surfaces on a smaller grid. Each
// supporting portrait, including its hair and headwear, costs one draw.
import * as T from 'three';
import { portraits, skull, depth } from 'lab/actors/faces/sculpt.js';
const { sin, cos, PI, abs, max } = Math;
const color = (n) => new T.Color(n);
const fabric = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.81, side: T.DoubleSide });
const cache = new Map();

function sculptHead(p, look) {
  const positions = [],
    colors = [],
    indices = [];
  // u winds around the head from the back. v runs from chin to crown.
  function patch(cols, rows, fn) {
    const start = positions.length / 3;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const [x, y, z, c, shade = 1] = fn(i / cols, j / rows);
        positions.push(x, y, z);
        colors.push(c.r * shade, c.g * shade, c.b * shade);
        const a = start + i + j * (cols + 1),
          b = a + cols + 1;
        if (i < cols && j < rows) indices.push(a, a + 1, b, b, a + 1, b + 1);
      }
  }
  function oval(c, x, y, z, w, h, d, tilt = 0, n = 10) {
    patch(n, 6, (u, v) => {
      const a = u * PI * 2,
        b = (v - 0.5) * PI,
        dx = w * sin(a) * cos(b),
        dy = h * sin(b);
      return [
        x + dx * cos(tilt) - dy * sin(tilt),
        y + dy * cos(tilt) + dx * sin(tilt),
        z + d * cos(a) * cos(b),
        c,
        0.85 + 0.15 * v,
      ];
    });
  }
  const skin = color(look.skin),
    hair = color(look.hair),
    band = color(look.trim),
    lip = skin.clone().multiply(color(0xde867b));
  const { style, beard } = look;
  const dark = color(0x301819);
  patch(56, 40, (u, v) => {
    const y = -101 + 210 * v,
      a = (u - 0.5) * 2 * PI,
      [x, z] = skull(p, a, y);
    const cheek = Math.exp(-(((abs(x) - 35) / 26) ** 2 + ((y + 25) / 17) ** 2));
    const socket = Math.exp(-(((abs(x) - p.eye) / 18) ** 2 + (y / 13) ** 2));
    const stubble = beard && cos(a) > 0 ? T.MathUtils.smoothstep(-y + 0.43 * abs(x), 50, 64) : 0;
    const c = skin
      .clone()
      .lerp(lip, 0.26 * cheek)
      .lerp(hair, stubble * 0.78);
    return [x, y, z, c, 0.98 - 0.34 * socket - 0.18 * (1 - v)];
  });
  for (const s of [-1, 1]) {
    oval(skin, s * 74, -17, -86, 12, 27, 13, -s * 0.17);
    oval(lip, s * 79, -16, -77, 6, 15, 6);
    oval(dark, s * 8, -46, depth(p, 8, -46), 3.6, 1.8, 1.7);
    const ex = p.eye * s,
      ez = depth(p, ex, 0);
    oval(color(0xd8bb9d), ex, 0, ez, 14, 5.5, 5.1);
    oval(color(0x39261e), ex, 0, ez + 4, 5.3, 5.2, 2.9);
    oval(color(0xf9e7d0), ex - 1.6, 1.7, ez + 6.9, 1.1, 0.95, 0.7);
    for (let i = 0; i < 7; i++) {
      const x = s * (13 + i * 6),
        y = 12 + p.arch + 3 * sin(i * 0.65);
      oval(hair, x, y, depth(p, x, y) + 1, 5.3, 3.8 - i * 0.32, 2.2, s * 0.2 * cos(i * 0.65), 6);
    }
    oval(lip, s * 10, -63, depth(p, 10, -63) + 1, 12, 2.8, 2.2, -s * 0.12);
    if (beard > 1) {
      oval(hair, s * 13, -57, depth(p, 13, -57) + 3, 17, 5, 4, -s * 0.28);
      for (let j = 0; j < 7; j++) {
        const x = j * 8,
          y = -85 + 0.47 * x;
        oval(hair, s * x, y, depth(p, x, y) - 4, 12, beard === 3 ? 31 : 18, 10, -s * 0.28);
      }
    }
  }
  oval(lip, 0, -68, depth(p, 0, -68) + 1, 18, 3.6, 2.4);
  oval(dark, 0, -65, depth(p, 0, -65) + 3, 19, 1.1, 1.1);
  // Hairline and locks follow the actual temple and occipital contours.
  patch(36, 14, (u, v) => {
    const a = (u - 0.5) * 2 * PI,
      edge = -53 + 104 * max(0, cos(a)) ** 0.54 + 4 * sin(a * 5 + look.id);
    const y = edge + (109 - edge) * v,
      [x, z] = skull(p, a, y);
    const r = 1.085 + 0.019 * cos(a * 28 + 4 * v);
    return [x * r, y + 8 * v, (z + 90) * r - 90, hair, 0.78 + 0.21 * sin(a * 21 + 3 * v)];
  });
  if (style === 'braid' || style === 'knot' || style === 'loose') {
    oval(hair, 0, -47, -165, 74, 74, 43, 0, 16);
    if (style === 'knot') oval(hair, 0, 9, -210, 51, 46, 39);
    else
      for (let i = 0; i < 8; i++) {
        const w = style === 'loose' ? 62 - i * 2 : 25 - i * 1.18;
        oval(
          i === 6 && style === 'braid' ? band : hair,
          7 * cos(i * 2.7),
          -90 - i * 22,
          -181,
          w,
          27,
          23,
          0.29 * cos(i * 3),
        );
      }
  }
  if (style === 'cap' || style === 'kerchief' || style === 'brim') {
    const brim = style === 'brim';
    const dye = brim ? color(0x634527) : band;
    oval(dye, 0, 74, -90, brim ? 102 : 108, brim ? 69 : 61, 128, brim ? 0 : 0.17, 20);
    if (brim) oval(dye, 0, 62, -77, 187, 14, 194, -0.06, 24);
    patch(28, 4, (u, v) => {
      const a = 2 * PI * u;
      return [
        103 * sin(a),
        36 + 28 * v + 9 * sin(a + 0.3),
        -87 + 122 * cos(a),
        brim ? band : dye,
        0.52 + v * 0.46,
      ];
    });
    if (style === 'kerchief') {
      oval(band, 10, 17, -211, 24, 21, 25);
      oval(band, 31, -42, -212, 15, 71, 12, 0.32);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function fitHead(head, inverse, look) {
  const p = {
    ...portraits[look.female ? 'sailor-ewa' : 'farmer-aldous'],
    nose: 0.88 + 0.067 * (look.id % 5),
    jaw: (look.id % 8) - 2,
    arch: (look.id % 4) - 1,
  };
  const key = look.local + '-' + look.id;
  if (!cache.has(key)) cache.set(key, sculptHead(p, look));
  const face = new T.Mesh(cache.get(key), fabric);
  face.name = 'supporting_portrait';
  face.matrixAutoUpdate = false;
  face.matrix
    .copy(inverse)
    .multiply(new T.Matrix4().makeTranslation(...p.origin.map((x) => x * 0.001)))
    .multiply(
      new T.Matrix4().makeScale(
        0.001 * (1.03 + 0.032 * (look.id % 5)),
        0.001 * (1.06 + 0.026 * (look.id % 4)),
        0.00104,
      ),
    );
  head.add(face);
}
