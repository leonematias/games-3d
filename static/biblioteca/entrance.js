import * as T from 'three';
import { random, sides } from './kit.js';

// Cast lettering sits proud of the concrete fascia. Keep the gaps between
// letters transparent so the formwork on the lintel shows through.
function inscription(ship) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 128;
  const pen = canvas.getContext('2d');
  pen.font = 'bold 88px Arial';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  for (const [offset, color] of [
    [8, '#27231f'],
    [5, '#5e5851'],
    [2, '#aaa69e'],
    [0, '#fffdf1'],
  ]) {
    pen.fillStyle = color;
    pen.fillText('BIBLIOTECA NACIONAL MARIANO MORENO', 1024 + offset * 0.45, 64 + offset, 2020);
  }
  const map = new T.CanvasTexture(canvas);
  map.anisotropy = 4;
  map.colorSpace = T.SRGBColorSpace;
  const letters = new T.Mesh(
    new T.PlaneGeometry(7.44, 0.465),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  letters.rotation.y = Math.PI / 2;
  letters.position.set(-7.064, 3.11, 0);
  ship.add(letters);
}

// The same pair of floor directories is visible from either entrance.
function directory(floor, title, subtitle) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 560;
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#242b30';
  pen.fillRect(0, 0, 384, 560);
  pen.fillStyle = '#e5b76f';
  pen.font = 'bold 25px Arial';
  pen.fillText('BIBLIOTECA NACIONAL', 26, 55);
  pen.fillRect(27, 88, 330, 3);
  pen.fillStyle = '#e9e4da';
  pen.font = 'bold 171px Arial';
  pen.fillText(floor, 19, 286);
  pen.font = 'bold 44px Arial';
  pen.fillText(title, 26, 371, 331);
  pen.font = '32px Arial';
  pen.fillText(subtitle, 26, 424, 331);
  pen.fillRect(27, 505, 330, 2);
  const map = new T.CanvasTexture(canvas);
  map.anisotropy = 4;
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({ map });
}

const planter = (side) => [-5.38, side * 6.86];

export function shrubs(strand) {
  const rand = random(271);
  for (const s of sides) {
    const [x, z] = planter(s);
    const { beam, put } = strand(x, 1.21, z, 1, s * 0.32, 12.7 + s * 0.38, 4.4);
    for (let i = 0; i < 11; i++) {
      const dx = rand() * 1.46 - 0.73,
        dz = rand() * 1.27 - 0.635,
        h = 1.37 + rand() * 0.93;
      beam('bark', 0x84674c, [x, 0.56, z], [x + dx, h, z + dz], 0.066);
      for (let j = 0; j < 10; j++) {
        const f = rand();
        put(
          'leaf',
          'leaf',
          j % 3 ? 0x7f9557 : 0x587537,
          x + dx * f + rand() * 0.55 - 0.27,
          0.86 + (h - 0.86) * f,
          z + dz * f + rand() * 0.6 - 0.3,
          0.74,
          0.81,
          1,
          rand() * 1.9 - 1,
          rand() * 6,
          rand() - 0.5,
        );
      }
    }
  }
}

export function entrance(ship, { box, put, beam }, wall) {
  // Looking west from the ramp, positive Z is the left side of the photograph.
  const cast = 0xfaf5eb,
    trim = 0xe7e5db,
    seam = 0x44413e,
    yellow = 0xffc360;
  const directories = [
    directory('PB', 'Devoluciones', 'Ascensor'),
    directory('06', 'Sala de lectura', 'Colecciones'),
  ];
  const notice = new T.PlaneGeometry(0.493, 0.722);
  const rod = (...args) => put('rod', 'metal', ...args);
  box('stone', cast, -8.68, 3.115, 0, 3.22, 0.61, 8.99);
  box('metal', seam, -8.68, 2.8, 0, 3.14, 0.036, 8.36);
  box('metal', trim, -7.119, 2.82, 0, 0.09, 0.056, 8.28);
  inscription(ship);
  // Recessed plenum behind the beam and the narrow clerestory below it.
  box('stone', 0x887f75, -9.68, 5.76, 0, 0.18, 1.98, 10.48);
  box('glass', 0x15171a, -9.74, 3.76, 0, 0.12, 0.8, 10.3);
  for (const z of [-4.9, -3.29, -1.63, 0, 1.63, 3.29, 4.9])
    box('metal', seam, -9.65, 3.75, z, 0.079, 0.73, 0.078);
  // Slabs overhead continue from the passage back to the west core.
  box('stone', cast, -8.97, 6.88, 0, 2.98, 0.36, 16.56);
  for (const x of [-7.9, -8.95, -10]) box('metal', seam, x, 6.694, 0, 0.048, 0.03, 12.2);
  for (const z of [-3.95, 3.95]) box('metal', seam, -6.48, 6.625, z, 6.29, 0.076, 0.037);
  // Deep circular transfer beam and the two steel hangers above the porch.
  put('rod', 'stone', 0xe7e0d6, -9.26, 4.49, 0, 1.21, 12.8, 1.21, Math.PI / 2);
  for (const s of sides) {
    rod(seam, -9.26, 4.49, s * 2.94, 1.24, 0.06, 1.24, Math.PI / 2);
    rod(0x93918e, -7.36, 5.1, s * 1.63, 0.135, 3.43, 0.135);
    for (const y of [3.45, 6.62]) rod(trim, -7.36, y, s * 1.63, 0.22, 0.08, 0.22);
    // Recessed glass returns keep the lobby sealed beside the vestibule.
    box('glass', 0x191b23, -9.99, 1.71, s * 4.89, 0.12, 3.42, 0.36);
    wall(-9.99, s * 4.89, 0.12, 0.36);
    // The low side walls round into the face of the portal.
    box('stone', cast, -8.87, 1.71, s * 4.44, 2.94, 3.42, 0.69);
    put('rod', 'stone', cast, -7.41, 1.71, s * 4.44, 0.69, 3.42, 0.69);
    wall(-8.71, s * 4.44, 3.3, 0.69);
    box('metal', seam, -8.76, 1.37, s * 4.08, 2.93, 2.74, 0.065);
    box('metal', trim, -7.32, 1.41, s * 4.02, 0.11, 2.82, 0.075);
    for (let i = 0; i < 6; i++) {
      const x = -7.67 - i * 0.43;
      rod(0x96836e, x, 0.6, s * 4.032, 0.226, 0.073, 0.226, Math.PI / 2);
      rod(0xfff3bd, x, 0.6, s * 3.994, 0.166, 0.03, 0.166, Math.PI / 2);
      put('ball', 'lit', 0xffdf94, x, 0.6, s * 3.97, 0.15, 0.15, 0.086);
    }
    // Framed notices and a thin steel skirting on each inner wall.
    directories.forEach((material, i) => {
      const x = -8.86 - 0.69 * i;
      box('metal', trim, x, 1.65, s * 4.029, 0.54, 0.77, 0.033);
      const panel = new T.Mesh(notice, material);
      panel.rotation.y = s > 0 ? Math.PI : 0;
      panel.position.set(x, 1.65, s * 4.008);
      ship.add(panel);
    });
    box('metal', trim, -8.76, 0.084, s * 4.04, 2.9, 0.121, 0.078);
    // The side doors are folded back, leaving both approaches to the lift open.
    for (const z of [1.3, 2.08, 4]) {
      box('metal', seam, -7.42, 1.39, s * z, 0.15, 2.78, 0.085);
      box('metal', trim, -7.327, 1.39, s * z, 0.06, 2.78, 0.063);
      box('metal', trim, -7.507, 1.39, s * z, 0.051, 2.78, 0.05);
    }
    for (const z of [2.09, 3.99]) {
      put('leaf', 'window', 0xb7d7e3, -7.88, 1.39, s * z, 1.01, 2.66, 1);
      box('metal', trim, -8.38, 1.4, s * z, 0.067, 2.77, 0.069);
      for (const y of [0.08, 2.74]) box('metal', trim, -7.88, y, s * z, 1.02, 0.061, 0.058);
      rod(trim, -8.23, 1.23, s * (z === 2.09 ? 2.18 : 3.89), 0.039, 0.84, 0.039);
    }
    box('metal', trim, -7.42, 0.018, s * 3.04, 0.22, 0.033, 1.92);
    box('metal', seam, -7.42, 2.77, s * 3.04, 0.17, 0.095, 1.92);
    // Small stainless waste bins beside the jambs.
    box('metal', trim, -6.816, 0.4, s * 4.57, 0.37, 0.8, 0.4);
    box('metal', 0x282727, -6.619, 0.627, s * 4.57, 0.034, 0.151, 0.298);
    box('metal', seam, -6.816, 0.042, s * 4.57, 0.39, 0.083, 0.42);
    wall(-6.816, s * 4.57, 0.37, 0.4);
    box('metal', trim, -7.027, 3.12, s * 4.04, 0.106, 0.21, 0.187);
    beam('metal', trim, [-7.02, 3.11, s * 4.04], [-5.72, 4.89, s * 4.66], 0.039, 'rod');
    put(s > 0 ? 'flag' : 'reverseFlag', 'flag', 0xffffff, -6.87, 3.36, s * 4.12, 1, 1, 1);
    put('ball', 'metal', trim, -5.72, 4.89, s * 4.66, 0.071, 0.071, 0.071);

    // Yellow service risers, segmented cladding, and the flanking columns.
    put('rod', 'stone', cast, -9.66, 3.35, s * 5.87, 1.47, 6.7, 1.47);
    box('stone', cast, -9.52, 5.6, s * 5.87, 1.42, 2.21, 1.46);
    wall(-9.66, s * 5.87, 1.47, 1.47);
    rod(yellow, -9.08, 3.47, s * 7.76, 1.64, 6.94, 1.64);
    wall(-9.08, s * 7.76, 1.64, 1.64);
    for (let j = 1; j < 9; j++) rod(0x98683f, -9.08, j * 0.81, s * 7.76, 1.65, 0.023, 1.65);
    for (const k of sides) rod(0x976d44, -8.371, 3.39, s * 7.76 + k * 0.414, 0.019, 6.78, 0.019);
    rod(yellow, -9.08, 6.31, s * 6.69, 0.54, 1.94, 0.54, Math.PI / 2);

    // Rounded white planters flank the passage.
    const [x, z] = planter(s);
    box('stone', cast, -7.34, 0.287, z, 3.76, 0.574, 2.16);
    put('rod', 'stone', cast, x, 0.287, z, 2.16, 0.574, 2.16);
    put('rod', 'metal', 0x39281c, x, 0.578, z, 1.89, 0.035, 1.89);
    wall(-6.8, z, 4.78, 2.16);
  }
  // Narrow chrome reveals along each edge of the glazing catch the skylight.
  for (const z of [-4, -2.08, -1.3, 1.3, 2.08, 4]) rod(trim, -7.297, 1.396, z, 0.044, 2.757, 0.044);
  // One fixed glazed screen, with a brushed steel midrail and two sidelights.
  put('leaf', 'mirror', 0xffffff, -7.42, 1.393, 0, 4.14, 2.766, 1, 0, Math.PI / 2);
  wall(-8.7, 0, 2.8, 4.22);
  for (const y of [0.076, 1.01, 2.74]) box('metal', trim, -7.37, y, 0, 0.154, y === 1.01 ? 0.059 : 0.107, 4.15);
  box('metal', seam, -7.37, 1.064, 0, 0.092, 0.024, 4.15);
  box('metal', trim, -7.413, 1.4, 0, 0.043, 2.76, 0.026);
  for (const s of sides) {
    box('metal', trim, -7.284, 1.38, s * 1.27, 0.076, 1.19, 0.04);
    for (const y of [0.82, 1.94]) box('metal', trim, -7.343, y, s * 1.27, 0.14, 0.042, 0.046);
  }
  box('metal', 0x242527, -9.95, 1.39, 0, 0.18, 2.78, 4.52);

  // Asymmetric projection around the left riser with its oval window.
  put('corner', 'stone', cast, -9.06, 4.18, 7.76, 1, 1, 1);
  box('metal', seam, -7.57, 4.31, 7.48, 0.125, 1.08, 0.43);
  for (const y of [3.77, 4.85]) rod(seam, -7.57, y, 7.48, 0.43, 0.125, 0.43, 0, 0, Math.PI / 2);
  box('metal', seam, -8.152, 3.97, -7.76, 0.092, 4.02, 1.97);
  put('mosaic', 'mosaic', 0xffffff, -8.095, 3.97, -7.76, 1.92, 3.96, 1, 0, Math.PI / 2);
}
