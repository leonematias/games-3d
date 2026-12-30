import { lastTable, readingRoom } from './reading.js';
import { reactorRoom } from './reactor.js';
import * as T from 'three';
import { builder, group, random, sides, sign, floor, liftX } from './kit.js';

const brass = 0xcda258,
  oak = 0xac7646,
  iron = 0x343431,
  ivory = 0xf6e3bf;
export function rooms(ship, m, ground, upper, gallery, bake) {
  const lobby = group(ship, liftX),
    hall = group(ship, 0, floor),
    lift = group(ship, liftX),
    vault = group(hall, -14),
    door = group(vault, 0, 0, -8);
  const rand = random(775);
  function shelf(parent, x, z, width, height, rows) {
    const b = builder(parent, m);
    b.box('wood', 0x50341e, x, height / 2, z - 0.18, width, height, 0.12);
    for (const s of sides) b.box('wood', oak, x + s * (width / 2 - 0.05), height / 2, z, 0.1, height, 0.52);
    for (let j = 0; j <= rows; j++) {
      const y = 0.12 + ((height - 0.16) * j) / rows;
      b.box('wood', oak, x, y, z, width, 0.065, 0.54);
      if (j === rows) break;
      for (let k = -width / 2 + 0.12; k < width / 2 - 0.15; k += 0.097) {
        const h = ((0.54 + rand() * 0.3) * height) / rows;
        const color = [0x754034, 0xe2c995, 0x363d38, 0x526659, 0x963d24, 0x24414b, 0xb08844][
          Math.floor(rand() * 7)
        ];
        b.box('book', color, x + k, y + 0.036 + h / 2, z + 0.039, 0.089, h, 0.31 + rand() * 0.075);
      }
    }
    b.flush();
  }
  function desk(b, x, z, w, h) {
    b.box('wood', oak, x, h, z, w, 0.1, 1.12);
    for (const s of sides) b.box('wood', 0x815535, x + s * (w / 2 - 0.14), h / 2, z, 0.16, h, 1.03);
  }
  function lamp(b, x, y, z) {
    b.put('rod', 'metal', brass, x, y + 0.24, z, 0.032, 0.48, 0.032);
    b.put('rod', 'metal', iron, x, y + 0.04, z, 0.22, 0.08, 0.22);
    b.put('bell', 'metal', 0x34574c, x, y + 0.47, z, 0.44, 0.16, 0.44);
    b.put('ball', 'lit', 0xffe4aa, x, y + 0.39, z, 0.33, 0.055, 0.33);
  }
  const l = builder(lobby, m),
    b = builder(hall, m),
    v = builder(vault, m);
  // The public passage continues straight through. The lobby fits between
  // the west piers, with its door opening onto the passage.
  const wall = (x, z, w, d) => ground(liftX + x, z, w, d);
  l.box('stone', ivory, -4, 5.87, 0, 13.6, 2.12, 10.6);
  l.box('wood', 0x614334, -4, 4.77, 0, 13, 0.11, 10.4);
  l.box('stone', ivory, -4, -0.11, 0, 13, 0.22, 10.4);
  for (const [x, z, w, d] of [
    [-4, -5.1, 13, 0.3],
    [-10.4, 0, 0.25, 10.4],
    [-4, 5.1, 13, 0.25],
    [2.38, 0, 0.24, 4.5],
  ]) {
    l.box('stone', ivory, x, 2.4, z, w, 4.8, d);
    wall(x, z, w, d);
  }
  for (const x of [-9, -6, -3, 0, 1.9]) l.box('lit', 0xffe4b1, x, 4.67, 0, 0.13, 0.06, 9.7);
  shelf(lobby, -6.23, -4.63, 7.65, 3.55, 7);
  wall(-6.23, -4.63, 7.65, 0.55);
  desk(l, -4.8, 1.4, 3.6, 1);
  l.box('wood', 0x9c673d, -4.8, 0.5, 1.4, 3.38, 0.96, 0.97);
  wall(-4.8, 1.4, 3.6, 1.14);
  lamp(l, -5.95, 1.05, 1.45);
  sign(lobby, 'DEVOLUCIONES', -4.8, 0.62, 1.9, 2.37, 0.36);
  for (let i = 0; i < 5; i++)
    l.box('book', i % 2 ? 0xa46932 : 0x335456, -5.25, 1.1 + i * 0.072, 1.5, 0.46, 0.068, 0.35, 0, i * 0.12);
  for (const s of sides) {
    for (const [builder, offset, collide] of [
      [l, 0, wall],
      [b, liftX, upper],
    ]) {
      builder.box('metal', 0x56554d, offset + s * 2.06, 2.28, 0, 0.2, 4.56, 4.4);
      builder.box('metal', brass, offset + s * 1.81, 1.65, 2.17, 0.44, 3.3, 0.24);
      collide(offset + s * 2, 0, 0.45, 4.5);
    }
  }
  wall(0, -2.2, 4, 0.15);
  upper(liftX, 2.2, 4, 0.18);
  l.box('metal', iron, 0, 3.97, 2.16, 4, 1.58, 0.24);
  l.box('metal', iron, 0, 2.2, -2.27, 4, 4.4, 0.15);
  sign(lobby, 'ASCENSOR   ↑   6', 0, 3.76, 2.3, 3.5, 0.65);
  l.flush();
  const key = group(hall, lastTable.x + 1, lastTable.y + 1.38, lastTable.z),
    k = builder(key, m);
  k.put('ring', 'lit', 0xffcc52, 0, 0.11, 0, 0.27, 0.56, 0.27, Math.PI / 2);
  k.box('lit', 0xffca47, 0, -0.126, 0, 0.052, 0.27, 0.05);
  for (const y of [-0.245, -0.174]) k.box('lit', 0xffc854, 0.047, y, 0, 0.1, 0.041, 0.05);
  k.flush();
  const cab = builder(lift, m);
  cab.box('metal', 0x544c3e, 0, 0.012, 0, 3.96, 0.024, 4.42);
  cab.box('metal', iron, 0, 3.25, 0, 3.98, 0.1, 4.41);
  cab.box('lit', 0xffeed1, 0, 3.18, 0, 3.25, 0.04, 3.7);
  for (const s of sides) {
    cab.box('wood', 0x936036, s * 1.91, 1.61, 0, 0.08, 3.22, 4.41);
    cab.box('metal', brass, s * 1.81, 1, 0, 0.09, 0.09, 4.31);
    for (let j = -3; j <= 3; j++) cab.box('metal', brass, s * 1.86, 1.6, j * 0.6, 0.03, 3.2, 0.022);
  }
  cab.box('metal', iron, 0, 2.91, -2.02, 1.44, 0.29, 0.12);
  const lights = [];
  for (let i = 0; i < 7; i++) {
    const lamp = new T.Mesh(new T.SphereGeometry(0.052, 10, 8), new T.MeshBasicMaterial({ color: 0xffbc42 }));
    lamp.position.set((i - 3) * 0.19, 2.91, -1.942);
    lift.add(lamp);
    lights.push(lamp);
  }
  cab.flush();
  const panels = sides.map((s) => {
    const panel = group(lift, s * 0.97, 0, -2.14),
      p = builder(panel, m);
    p.box('metal', 0x8a806d, 0, 1.62, 0, 1.946, 3.24, 0.11);
    p.box('metal', brass, -s * 0.89, 1.62, 0.065, 0.042, 3.22, 0.025);
    p.flush();
    return panel;
  });
  readingRoom(hall, b, upper, gallery);
  b.box('metal', iron, liftX, 4.65, 0, 4.25, 3.0, 4.43);
  b.box('metal', iron, liftX, 1.5, 2.24, 4, 3, 0.15);
  for (const s of sides) {
    v.box('wood', 0x754529, s * 5, 2.97, -12.66, 0.21, 5.94, 9.7);
    upper(s * 5 - 14, -12.66, 0.25, 9.7);
    shelf(vault, s * 3.34, -8, 3.34, 3.7, 8);
    upper(s * 3.34 - 14, -8, 3.36, 0.58);
    v.box('wood', 0x473126, s * 3.36, 1.94, -8.39, 3.45, 3.88, 0.27);
    for (let j = -4; j <= 4; j++) v.box('metal', brass, s * 4.81, 2.88, -12.8 + j, 0.13, 5.76, 0.1);
  }
  v.box('wood', 0x654332, 0, 4.83, -8, 10.2, 2.41, 0.86);
  sign(vault, 'COLECCIONES   /   06', 0, 4.14, -7.55, 5.9, 0.64);
  shelf(door, 0, 0, 3.32, 3.69, 8);
  const d = builder(door, m);
  d.box('metal', brass, 0, 1.45, 0.34, 0.35, 0.56, 0.08);
  d.put('rod', 'lit', 0xffc945, 0, 1.5, 0.39, 0.23, 0.025, 0.23, Math.PI / 2);
  d.box('metal', iron, 0, 1.44, 0.42, 0.04, 0.16, 0.01);
  d.flush();

  const reactor = reactorRoom(vault, m, upper, bake);
  b.flush();
  v.flush();
  sign(hall, 'SALA DE LECTURA   →', -9.38, 2.76, -6.7, 3.93, 0.51);
  const guide = builder(hall, m);
  for (const x of [-10.92, -7.84]) guide.box('metal', brass, x, 4.54, -6.7, 0.026, 3.02, 0.026);
  guide.flush();
  return { key, reactor, lights, lift, panels, door, hall, lobby };
}
