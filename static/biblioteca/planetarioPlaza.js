import * as T from 'three';
import { random, sides, tau } from './kit.js';

const iron = 0x30363b,
  rim = 0xc1c7ca;
const fenceRuns = [],
  obstacles = [],
  stones = [];
const rng = random(781);
for (let i = 0; i < 20; i++) {
  const a = -0.56 + rng() * 1.1,
    r = 28 + rng() * 5,
    x = r * Math.cos(a),
    z = r * Math.sin(a);
  if (Math.hypot((x - 62) / 38, (z - 47) / 56) < 1.03) continue;
  const size = 0.64 + rng() * 1.12;
  stones.push([x, z, size]);
  obstacles.push([x, z, size * 0.48 + 0.2]);
}
for (const s of sides) {
  // The gates stay open on the main approach. Separate wings leave room
  // to walk around the outside and see the supports from the lake.
  fenceRuns.push([s * 3.25, 34, s * 5.7, 34], [s * 5.7, 34, s * 10.25, 26], [s * 10.25, 26, s * 7.54, 22.1]);
  obstacles.push([s * 5.3, 23, 1.38], [s * 3.95, 32.1, 0.48], [s * 4.89, 32.1, 0.48]);
}
obstacles.push([-7.16, 24, 0.5]);

export function plazaObstacles(p, pushAway) {
  for (const [x, z, r] of obstacles) pushAway(x, z, r);
  for (const [x, z, u, v] of fenceRuns) {
    const dx = u - x,
      dz = v - z;
    const t = T.MathUtils.clamp(((p.x - x) * dx + (p.z - z) * dz) / (dx * dx + dz * dz), 0, 1);
    pushAway(x + t * dx, z + t * dz, 0.4);
  }
}

// A single mesh for the thin fence pickets. Fade the slats to their
// average coverage in the distance so they don't shimmer on the flight in.
function fence(scene, b, uniforms) {
  const pos = [],
    uv = [];
  function run(x, z, u, v, h, n) {
    for (const [s, t] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [1, 1],
      [0, 1],
      [0, 0],
    ]) {
      pos.push(x + s * (u - x), t * h, z + t * (v - z));
      uv.push(s * n, t);
    }
    for (const y of [0.13, h]) b.beam('metal', iron, [x, y, z], [u, y, v], 0.044, 'block');
    b.box('metal', iron, x, h / 2, z, 0.081, h + 0.08, 0.081);
  }
  for (const [x, z, u, v] of fenceRuns) {
    const count = Math.ceil(Math.hypot(u - x, v - z) / 2.55);
    for (let i = 0; i < count; i++)
      run(
        x + ((u - x) * i) / count,
        z + ((v - z) * i) / count,
        x + ((u - x) * (i + 1)) / count,
        z + ((v - z) * (i + 1)) / count,
        1.95,
        14,
      );
    b.box('metal', iron, u, 0.98, v, 0.081, 2.01, 0.081);
  }
  for (let j = 0; j < 52; j++) {
    const angle = (i) => 0.36 + ((tau - 0.72) * i) / 52;
    const a = angle(j),
      c = angle(j + 1);
    run(21.42 * Math.sin(a), 21.42 * Math.cos(a), 21.42 * Math.sin(c), 21.42 * Math.cos(c), 1.53, 13);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  scene.add(
    new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms,
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
        vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 v; uniform float night;
    void main(){
      float w=max(.002,fwidth(v.x));
      float coverage=1.-smoothstep(.045-w*.5,.045+w*.5,abs(fract(v.x)-.5));
      float alpha=mix(coverage,.086,smoothstep(.08,.7,w));
      gl_FragColor=vec4(vec3(.033,.038,.049)*(1.-night*.65),alpha);
    }`,
      }),
    ),
  );
}

export function plaza(scene, b, uniforms) {
  const rand = random(345);
  fence(scene, b, uniforms);
  // The bridge deck and its stainless steel rails stay behind on takeoff.
  b.box('plain', 0xd6c7af, 0, -0.14, 14.27, 5, 0.31, 14.82);
  for (let i = 1; i < 18; i++) b.box('plain', 0x998c7f, 0, 0.016, 6.87 + i * 0.82, 4.98, 0.007, 0.018);
  for (const s of sides) {
    const x = 2.39 * s;
    for (const y of [0.15, 0.73, 1.02])
      b.box('metal', y === 1.02 ? rim : iron, x, y, 14.29, 0.064, 0.045, 14.76);
    for (let i = 0; i < 12; i++) {
      const z = 7.14 + i * 1.29;
      b.put('pin', 'metal', iron, x, 0.51, z, 0.06, 1.02, 0.06);
      if (i < 11) {
        for (const k of sides) {
          b.box('metal', rim, x, 0.44, z + 0.645 + k * 0.46, 0.045, 0.34, 0.042);
          b.box('metal', rim, x, 0.44 + 0.17 * k, z + 0.645, 0.045, 0.04, 0.95);
        }
      }
      if (i % 3 === 0) b.put('pin', 'lit', 0xffd295, x, 0.25, z, 0.099, 0.127, 0.099);
    }
    b.put('rod', 'plain', 0xd8c9ae, s * 5.3, 0.038, 23, 3.46, 0.092, 3.46);
    b.put('rod', 'metal', iron, s * 5.3, 0.145, 23, 1.65, 0.144, 1.65);
    b.box('plain', 0xa5a8a7, s * 4.42, 0.46, 32.1, 1.89, 0.142, 0.51);
    for (const k of sides) b.box('metal', iron, s * 4.42 + 0.71 * k, 0.22, 32.1, 0.13, 0.44, 0.44);
  }
  b.put('pin', 'metal', rim, -7.16, 4.9, 24, 0.096, 9.8, 0.096);
  for (let j = 0; j < 3; j++)
    b.box('plain', j === 1 ? 0xfffaf1 : 0x63b8ed, -8.58, 9.27 - j * 0.55, 24, 2.81, 0.55, 0.035);
  b.put('ball', 'lit', 0xf8ae56, -8.58, 8.72, 24.04, 0.37, 0.37, 0.05);
  b.put('ball', 'plain', 0xa6a19a, -5.3, 1.15, 23, 1.92, 1.92, 1.92);
  for (let i = 0; i < 3; i++)
    b.put('ring', 'metal', rim, 5.3, 1.24, 23, 2.04, 0.52, 2.04, i * 0.77, 0.3, 0.51);
  // Short grassy banks with fan-shaped flax leaves. Leave openings around
  // the three clamps and the playable bridge.
  const leaves = [],
    colors = [];
  for (let i = 0; i < 45; i++) {
    const a = (tau * i) / 45;
    if ((Math.abs(Math.sin(a)) < 0.21 && Math.cos(a) > 0) || Math.cos(a * 3) < -0.72) continue;
    const r = 16 + rand() * 3.3;
    const x = r * Math.sin(a),
      z = r * Math.cos(a);
    for (let k = 0; k < 58; k++) {
      const t = k * 2.4,
        dx = Math.cos(t),
        dz = Math.sin(t);
      const h = 0.48 + rand() * 1.48,
        w = 0.37 + rand() * 1.18;
      leaves.push(
        x + dx * 0.25,
        0,
        z + dz * 0.25,
        x + dx * w * 0.6 - dz * 0.19,
        h * 0.71,
        z + dz * w * 0.6 + dx * 0.19,
        x + dx * w,
        h,
        z + dz * w,
      );
      const g = 0.16 + rand() * 0.19;
      colors.push(0.022, 0.041, 0.009, g * 0.45, g, 0.038, g * 0.91, g * 1.42, 0.09);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(leaves, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  scene.add(new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })));
  // Scattered stones beside the lake path.
  for (const [x, z, size] of stones)
    b.put('crown', 'plain', 0xb5a08a, x, 0.09, z, size, 0.76 * size, 0.93 * size, 0.21, z, 0.17);
}

// Two tall, open crowns beside the bridge. Reuse the library's cutout
// foliage texture and batch all of the branches with the park furniture.
export function plazaTrees(b) {
  const rand = random(215);
  for (const s of sides) {
    const x = s * 18.87,
      z = 6.25,
      h = s < 0 ? 14.5 : 12.8;
    b.put('twig', 'plain', 0x574434, x, h * 0.5, z, 0.61, h, 0.61);
    for (let j = 0; j < 7; j++) {
      const y = h - 7.5 + j * 1.22;
      for (let i = 0; i < 8; i++) {
        const a = (tau * (i + rand() * 0.38)) / 8 + j * 1.6;
        const r = (2.2 + rand() * 1.26) * (j === 6 ? 0.51 : 1);
        const px = x + r * Math.sin(a),
          pz = z + r * Math.cos(a);
        b.beam('plain', 0x43372b, [x, y, z], [px, y + 0.21, pz], 0.135);
        for (let k = 0; k < 7; k++) {
          const t = rand() * tau;
          b.put(
            'leaf',
            'needles',
            j > 3 ? 0xaab674 : 0x819260,
            px + Math.cos(t) * 0.63,
            y + 0.43 + rand() * 0.52,
            pz + Math.sin(t) * 0.63,
            1.85,
            1.43,
            1,
            -rand() * 1.26,
            t,
            rand() - 0.5,
          );
        }
      }
    }
  }
}
