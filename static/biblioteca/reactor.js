import * as T from 'three';
import { builder, group, random, sides, tau } from './kit.js';
import { archiveMaterials, plasma } from './archive-light.js';

const dark = 0x20262a,
  steel = 0x59626a,
  silver = 0xa2adb0,
  brass = 0xd29943,
  copper = 0xad532d,
  walnut = 0x734123,
  trim = 0x4e2718,
  amber = 0xffb64b,
  blue = 0x52d9ff;
const half = Math.PI / 2,
  core = -15.59;

function machine({ put, box, beam }) {
  const disk = (color, x, y, z, d, h) => put('rod', 'alloy', color, x, y, z, d, h, d);
  const bolt = (x, y, z, size = 0.052) => put('pin', 'alloy', silver, x, y, z, size, 0.054, size, half);
  // The two split coil housings clamp onto the central glass column.
  box('alloy', dark, 0, 2.86, -17.09, 9.78, 5.7, 0.24);
  box('alloy', dark, 0, 0.39, -15.52, 9.13, 0.77, 2.79);
  for (const s of sides) {
    const x = s * 1.55;
    disk(dark, x, 2.72, core, 1.49, 4.29);
    for (let j = 0; j < 5; j++) {
      const y = 1.09 + 0.788 * j;
      for (let i = 0; i < 10; i++) disk(i % 3 ? copper : 0x8e411f, x, y + 0.146 + i * 0.05, core, 1.604, 0.043);
      disk(steel, x, y, core, 1.88, 0.275);
      for (const f of sides) disk(silver, x, y + f * 0.13, core, 1.918, 0.024);
      box('alloy', steel, s * 0.965, y, core + 0.666, 0.83, 0.21, 0.26);
      box('alloy', dark, s * 0.73, y, core + 0.736, 0.162, 0.39, 0.24);
      for (let i = -3; i <= 3; i++) {
        const a = i * 0.406;
        put(
          'pin',
          'alloy',
          silver,
          x + 0.942 * Math.sin(a),
          y,
          core + 0.942 * Math.cos(a),
          0.047,
          0.05,
          0.047,
          half,
          a,
        );
      }
      for (const f of sides) {
        bolt(s * 0.73, y + f * 0.122, core + 0.87);
        box('alloy', silver, s * 1.2, y + f * 0.095, core + 0.913, 0.108, 0.036, 0.087);
      }
    }
    disk(steel, x, 4.62, core, 1.71, 0.33);
    disk(dark, x, 5.13, core, 1.11, 0.71);
    disk(steel, x, 5.48, core, 1.31, 0.21);
    // Return loops with tangential quarter bends, ceramic jackets and flanges.
    for (let j = 0; j < 2; j++) {
      const z = core - 0.43 + j * 0.446,
        y = 4.52 - j * 0.33,
        r = 4.06 - j * 0.36;
      disk(copper, s * r, (y + 0.69) / 2, z, 0.21, y - 0.69);
      put('bend', 'alloy', copper, s * (r - 0.42), y, z, 1, 1, 1, 0, 0, s > 0 ? 0 : half);
      beam('alloy', copper, [s * (r - 0.42), y + 0.42, z], [s * 1.68, y + 0.42, z], 0.21, 'rod');
      for (const a of [2.18, 2.37, 3.35])
        put('rod', 'alloy', steel, s * a, y + 0.42, z, 0.292, 0.076, 0.292, 0, 0, half);
      for (const h of [1.46, 1.55, 2.88, 3.9, 4.02]) disk(steel, s * r, h, z, 0.31, 0.084);
      for (let i = 0; i < 17; i++) disk(0xe6d4b4, s * r, 3 + i * 0.05, z, 0.36, 0.045);
    }
    const pipe = s * 2.89;
    disk(steel, pipe, 2.89, core + 0.29, 0.47, 4.86);
    for (const h of [1.77, 2.53, 3.58, 4.28, 5.12]) {
      disk(dark, pipe, h, core + 0.29, 0.591, 0.158);
      for (const f of sides) disk(silver, pipe, h + f * 0.066, core + 0.29, 0.615, 0.027);
    }
    disk(0xe4d3b7, pipe, 4.69, core + 0.29, 0.51, 0.63);
    box('alloy', steel, pipe, 1.341, core + 0.68, 0.794, 1.31, 0.67);
    for (let i = 0; i < 13; i++) box('alloy', dark, pipe, 1.08 + i * 0.047, core + 1.02, 0.59, 0.028, 0.048);
    for (let i = -2; i <= 2; i++) box('lit', amber, pipe + i * 0.072, 1.816, core + 1.025, 0.055, 0.022, 0.04);
    for (let j = 0; j < 2; j++) {
      const x = s * (3.96 - j * 0.21),
        y = 2.23 - j * 0.24,
        z = core + 0.72;
      disk(copper, x, (y + 0.79) / 2, z, 0.112, y - 0.79);
      put('bend', 'alloy', copper, x - s * 0.21, y, z, 0.5, 0.5, 0.5, 0, 0, s > 0 ? 0 : half);
      beam('alloy', copper, [x - s * 0.21, y + 0.21, z], [pipe, y + 0.21, z], 0.11, 'rod');
    }
    // Lightning warning plates on the service towers.
    box('alloy', dark, pipe, 2.86, core + 0.54, 0.3, 0.313, 0.019);
    for (let i = 0; i < 14; i++)
      box('alloy', 0xffbc1f, pipe, 2.976 - i * 0.017, core + 0.554, 0.017 + i * 0.018, 0.018, 0.011);
    for (const i of sides)
      box('alloy', 0x161619, pipe - i * 0.009, 2.86 + i * 0.033, core + 0.565, 0.033, 0.079, 0.014, 0, 0, -0.5);
    // Guard rails and cable trays.
    for (const y of [0.8, 1.12, 1.35])
      beam('alloy', brass, [s * 0.81, y, -14.17], [s * 4.29, y, -14.17], 0.029, 'pin');
    for (let i = 0; i < 7; i++) disk(brass, s * (0.9 + 0.56 * i), 1.075, -14.17, 0.031, 0.59);
    for (let i = 0; i < 4; i++) box('alloy', steel, s * (0.45 + i * 0.3), 5.31, -16.57, 0.15, 0.56, 2.12);
  }
  for (const [y, d, h] of [
    [0.88, 2.42, 0.23],
    [1.045, 1.91, 0.17],
    [1.2, 1.59, 0.17],
    [4.85, 1.61, 0.22],
    [5.04, 2, 0.18],
    [5.28, 2.45, 0.34],
    [5.55, 2.13, 0.21],
  ]) {
    disk(steel, 0, y, core, d, h);
    disk(silver, 0, y - h * 0.47, core, d + 0.022, 0.023);
    disk(dark, 0, y + h * 0.47, core, d + 0.022, 0.028);
    for (let i = 0; i < 14; i++) {
      const a = (i * tau) / 14;
      box(
        'alloy',
        y === 5.28 ? brass : dark,
        d * 0.5 * Math.sin(a),
        y,
        core + d * 0.5 * Math.cos(a),
        0.088,
        h,
        0.078,
        0,
        a,
      );
    }
  }
  for (let i = 0; i < 4; i++) {
    const y = 1.32 + 1.128 * i;
    put('ring', 'alloy', steel, 0, y, core, 1.23, 1.36, 1.23);
    put('ring', 'lit', blue, 0, y + 0.044, core, 1.182, 0.326, 1.182);
  }
  for (const s of sides)
    for (const z of [-0.36, 0.36]) {
      disk(steel, s * 0.517, 3.02, core + z, 0.073, 3.63);
      disk(silver, s * 0.525, 3.02, core + z + 0.036, 0.021, 3.6);
      for (let j = 0; j < 4; j++) disk(brass, s * 0.517, 1.32 + j * 1.128, core + z, 0.127, 0.158);
    }
}

function library({ put, box, beam }, rand) {
  box('parquet', 0xa86d42, 0, 0.013, -12.77, 9.8, 0.012, 9.19);
  put('leaf', 'carpet', 0x962a21, 0, 0.022, -10.71, 6.2, 4.3, 1, -half);
  box('timber', walnut, 0, 5.68, -12.77, 10, 0.36, 9.44);
  for (let j = -3; j <= 3; j++) box('timber', 0xb08255, j * 1.44, 5.51, -12.77, 0.168, 0.162, 9.27);
  for (let i = 0; i < 7; i++) box('timber', 0xb08255, 0, 5.505, -8.52 - i * 1.41, 9.55, 0.17, 0.156);
  for (let i = -3; i < 3; i++)
    for (let j = 0; j < 6; j++) {
      const x = (i + 0.5) * 1.44,
        z = -9.225 - j * 1.41;
      box('timber', trim, x, 5.49, z, 1.13, 0.052, 1.13);
      put('rod', 'alloy', brass, x, 5.45, z, 0.26, 0.048, 0.26);
      put('rod', 'timber', walnut, x, 5.42, z, 0.18, 0.046, 0.18);
    }
  const bindings = [0x7b2919, 0x8d4e26, 0xa67846, 0x52341e, 0x344435, 0x273548, 0x773632, 0x592617];
  for (const s of sides) {
    const x = s * 4.593;
    box('timber', trim, x, 2.77, -12.68, 0.34, 5.56, 8.55);
    for (const h of [0.086, 0.71, 0.82, 5.18, 5.31]) box('timber', walnut, x, h, -12.68, 1.065, 0.1, 8.52);
    // Three bays end inside the archive. A fourth would cross the front
    // wall and cast a shadow in the public hall while the room is hidden.
    for (let i = 0; i <= 3; i++) {
      const z = core + 0.82 + 2 * i;
      box('timber', walnut, s * 4.239, 2.77, z, 0.388, 5.54, 0.179);
      box('timber', trim, s * 4.016, 2.77, z, 0.09, 5.51, 0.108);
      for (const y of [0.22, 0.71, 4.98, 5.14]) box('timber', walnut, s * 4.205, y, z, 0.541, 0.091, 0.25);
      if (i < 3) {
        put('rod', 'alloy', brass, s * 3.969, 2.94, z, 0.229, 0.127, 0.229, 0, 0, half);
        for (const k of sides) {
          beam('alloy', brass, [s * 3.967, 2.93, z], [s * 3.79, 2.93, z + k * 0.137], 0.031, 'pin');
          put('pin', 'alloy', brass, s * 3.79, 3.004, z + k * 0.137, 0.045, 0.161, 0.045);
          put('bell', 'lit', 0xffb641, s * 3.79, 3.14, z + k * 0.137, 0.205, 0.218, 0.205);
          put('ball', 'lit', 0xffecaa, s * 3.79, 3.04, z + k * 0.137, 0.134, 0.105, 0.134);
        }
      }
      if (i === 3) continue;
      for (const k of sides) box('timber', 0x824a25, s * 4.372, 0.399, z + 1 + k * 0.44, 0.38, 0.47, 0.737);
      for (let j = 0; j < 10; j++) {
        const y = 0.843 + j * 0.43;
        box('timber', walnut, s * 4.362, y, z + 1, 0.5, 0.054, 1.905);
        box('timber', 0xb07547, s * 4.111, y, z + 1, 0.049, 0.021, 1.856);
        for (let u = 0.106; u < 1.85; ) {
          const w = 0.052 + rand() * 0.063,
            h = 0.25 + rand() * 0.145;
          box(
            'binding',
            bindings[Math.floor(rand() * bindings.length)],
            s * (4.289 + rand() * 0.057),
            y + 0.026 + h * 0.5,
            z + u + w / 2,
            0.312,
            h,
            w - 0.004,
            0,
            0,
            (rand() - 0.5) * 0.046,
          );
          u += w;
        }
      }
    }
  }
  for (const z of [-12.35, -11.78]) {
    beam('alloy', brass, [3.26, 0.1, z], [3.984, 4.58, z], 0.054, 'rod');
    put('rod', 'alloy', dark, 3.26, 0.125, z, 0.24, 0.094, 0.24, half);
    put('pin', 'alloy', brass, 3.26, 0.125, z + 0.05, 0.119, 0.02, 0.119, half);
  }
  for (let i = 1; i <= 12; i++)
    beam(
      'alloy',
      brass,
      [3.26 + i * 0.055, 0.14 + i * 0.34, -12.35],
      [3.26 + i * 0.055, 0.14 + i * 0.34, -11.78],
      0.044,
      'rod',
    );
}

function catalogue({ box, put }, rand) {
  box('timber', trim, 0, 0.474, -12.94, 4.52, 0.91, 1.016);
  for (const y of [0.07, 0.89, 0.968])
    box('timber', y === 0.89 ? trim : walnut, 0, y, -12.94, 4.66, 0.084, 1.125);
  for (const s of sides) {
    box('timber', walnut, s * 2.22, 0.46, -12.405, 0.102, 0.81, 0.119);
    const x = 1.47 * s,
      z = -12.83;
    for (const [y, w, h] of [
      [1.037, 0.283, 0.048],
      [1.074, 0.157, 0.05],
      [1.266, 0.032, 0.375],
      [1.418, 0.132, 0.05],
      [1.611, 0.045, 0.053],
    ])
      put('rod', 'alloy', brass, x, y, z, w, h, w);
    put('shade', 'alloy', 0x138047, x, 1.449, z, 0.499, 0.302, 0.316);
    put('ring', 'alloy', brass, x, 1.45, z, 0.472, 0.527, 0.289);
    put('rod', 'lit', 0xffee9a, x, 1.441, z, 0.455, 0.016, 0.277);
    // Worn index cards and ivory paper at the writing edge.
    for (let j = 0; j < 4; j++)
      box('timber', 0xffedbc, s * 0.814, 1.016 + j * 0.004, -12.634, 0.307, 0.004, 0.173, 0, 0.044 * j);
    // Leather-bound volumes, uneven edges and gilt spine bands.
    for (const offset of [1.91, 1.087])
      for (let i = 0; i < 3; i++) {
        const y = 1.046 + 0.073 * i,
          angle = rand() * 0.35 - 0.175;
        box('timber', 0xf1d39e, s * offset, y, z, 0.359, 0.057, 0.231, 0, angle);
        for (const k of sides)
          box(
            'timber',
            i % 2 ? 0x5d3622 : 0x41251a,
            s * offset,
            y + k * 0.031,
            z,
            0.369,
            0.012,
            0.252,
            0,
            angle,
          );
      }
  }
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 4; j++) {
      const x = (i - 4.5) * 0.425,
        y = 0.208 + j * 0.184;
      box('timber', j % 2 ? 0x92542e : 0x804524, x, y, -12.404, 0.412, 0.17, 0.058);
      box('alloy', brass, x, y + 0.023, -12.369, 0.146, 0.06, 0.027);
      box('timber', 0xffe7b8, x, y + 0.023, -12.354, 0.115, 0.037, 0.008);
      put('ball', 'alloy', brass, x, y - 0.035, -12.34, 0.041, 0.041, 0.052);
    }
}

function gauges(panel, b, pointerMaterial) {
  const face = document.createElement('canvas');
  face.width = 1024;
  face.height = 416;
  const g = face.getContext('2d');
  const gradient = g.createLinearGradient(0, 0, 0, 416);
  gradient.addColorStop(0, '#545655');
  gradient.addColorStop(0.78, '#262a2e');
  gradient.addColorStop(1, '#393537');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 1024, 416);
  g.strokeStyle = '#94794c';
  g.lineWidth = 2;
  g.strokeRect(9, 9, 1006, 398);
  for (const s of sides)
    for (const k of sides)
      b.put('pin', 'alloy', silver, s * 0.551, k * 0.207, 0.038, 0.023, 0.009, 0.023, half);
  g.font = 'bold 18px monospace';
  g.textAlign = 'center';
  function arc(x, y, r, start, end, color, w) {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.beginPath();
    g.arc(x, y, r, start, end);
    g.stroke();
  }
  const needles = [];
  for (const i of [-1, 0, 1]) {
    const x = 512 + 310 * i,
      y = 134,
      r = i ? 82 : 107;
    b.put(
      'ring',
      'alloy',
      brass,
      (x - 512) / 880,
      (208 - y) / 880,
      0.039,
      (r + 6) / 440,
      0.43,
      (r + 6) / 440,
      half,
    );
    const enamel = g.createRadialGradient(x, y, 4, x, y, r);
    enamel.addColorStop(0, '#fff2cd');
    enamel.addColorStop(0.77, '#d9be8b');
    enamel.addColorStop(1, '#8d704d');
    g.beginPath();
    g.arc(x, y, r, 0, tau);
    g.fillStyle = enamel;
    g.fill();
    arc(x, y, r, 0, tau, '#121318', 12);
    arc(x, y, r - 4, 0, tau, '#c79350', 3);
    arc(x, y, 0.76 * r, 3.63, 5.83, '#563e24', 2);
    arc(x, y, 0.8 * r, 5.35, 5.83, '#ab2614', 7);
    for (let j = 0; j < 33; j++) {
      const a = 3.63 + (j * 2.2) / 32;
      arc(x, y, 0.76 * r - (j % 4 ? 4 : 9), a - 0.013, a + 0.013, '#1f1c16', j % 4 ? 7 : 16);
    }
    g.fillStyle = '#1a1b1b';
    g.fillText(['CAMPO', 'FUSIÓN', 'FLUJO'][i + 1], x, y + 32);
    const arm = group(panel, (x - 512) / 880, (208 - y) / 880, 0.041);
    const pointer = new T.Mesh(new T.BoxGeometry(0.003, r * 0.00088, 0.002), pointerMaterial);
    pointer.position.y = r * 0.00044;
    arm.add(pointer);
    needles.push(arm);
    b.put('rod', 'alloy', dark, arm.position.x, arm.position.y, 0.04, 0.016, 0.006, 0.016, half);
  }
  for (const s of sides) {
    g.fillStyle = '#e8dcc0';
    g.fillText(s > 0 ? 'BOBINA   B' : 'BOBINA   A', 512 + 282 * s, 269);
    for (let i = 0; i < 3; i++) {
      const x = s * (0.216 + i * 0.103);
      b.box('alloy', dark, x, -0.146, 0.052, 0.074, 0.111, 0.034);
      b.box('lit', amber, x, -0.128, 0.071, 0.045, 0.037, 0.012);
      b.put('pin', 'alloy', silver, x, -0.174, 0.094, 0.017, 0.068, 0.017, half - 0.44);
    }
  }
  const tex = new T.CanvasTexture(face);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const dial = new T.Mesh(new T.PlaneGeometry(1.164, 0.473), new T.MeshBasicMaterial({ map: tex }));
  dial.position.z = 0.036;
  panel.add(dial);
  return needles;
}

export function reactorRoom(vault, m, upper, bake) {
  const room = group(vault);
  const materials = archiveMaterials(m, bake);
  const b = builder(room, materials),
    rand = random(492);
  library(b, rand);
  machine(b);
  catalogue(b, rand);
  b.flush();
  for (const s of sides) upper(-14 + s * 4.48, -12.8, 0.91, 8.5);
  upper(-10.38, -12.06, 0.84, 0.75);
  upper(-14, -12.94, 4.67, 1.14);
  upper(-14, -15.59, 9.74, 2.96);
  const panel = group(room, 0, 1.209, -12.76);
  panel.rotation.x = -0.71;
  const front = builder(panel, materials);
  front.box('alloy', brass, 0, 0, 0, 1.213, 0.515, 0.066);
  front.box('alloy', dark, 0, 0, -0.12, 1.19, 0.49, 0.216);
  front.put('rod', 'alloy', brass, 0, -0.135, 0.051, 0.174, 0.051, 0.174, half);
  const button = group(panel, 0, -0.135, 0.079),
    control = builder(button, materials);
  control.put('shade', 'lit', 0xfc3007, 0, 0, 0, 0.135, 0.087, 0.135, half);
  control.flush();
  const needles = gauges(panel, front, new T.MeshBasicMaterial({ color: 0x24190d }));
  front.flush();
  const clock = { value: 0 };
  if (!bake) plasma(room, clock, m.wood.uniforms.ignition);
  return {
    room,
    animate(time, power) {
      clock.value = time;
      button.position.z = 0.079 - 0.034 * T.MathUtils.smoothstep(power, 0, 0.18);
      needles.forEach(
        (needle, i) =>
          (needle.rotation.z = 0.84 - 0.27 * i + 0.051 * Math.sin(time * 6 + i) - power * (1.82 - i * 0.22)),
      );
    },
  };
}
