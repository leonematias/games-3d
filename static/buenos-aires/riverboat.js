import * as T from '/games-3d/static/nuclear-tank-mobile/vendor/three.module.js';
import { Model, v, cylinder, rng } from './model.js';

const oak = 0x85452b,
  dark = 0x482821,
  honey = 0xd1934c,
  blue = 0x195461,
  gold = 0xf1bf68,
  hemp = 0xbc9360;
const sphere = new T.SphereGeometry(1, 10, 7);
const mix = T.MathUtils.lerp;

// Loft the strakes, inboard lining and rail along the same sheer line.
// The floor is above the river surface; the center bay stays clear for cargo.
function hull(m, canoe = false) {
  const deck = canoe ? 0.31 : 0.44;
  function station(t) {
    const width = canoe ? 0.59 * Math.sin(Math.PI * t) ** 0.75 : 1.21 * (1 - (1 - t) ** 4 - 0.43 * t ** 3);
    const sheer = top(t);
    const z = (t - 0.5) * (canoe ? 4.7 : 5.85);
    return (w, y) => [
      w * (width + 0.014),
      y,
      z + Math.max(0, sheer - y) * (0.46 * (1 - t) ** 5 - 0.21 * t ** 5),
    ];
  }
  const top = (t) => (canoe ? 0.51 : 0.79) + 0.38 * (1 - t) ** 5 + 0.19 * t ** 6;
  const profile = (t, side) => {
    const at = station(t),
      h = top(t);
    return [
      [0, -0.62, dark],
      [0.62, -0.24, 0x633421],
      [0.87, 0.17, oak],
      [0.95, h - 0.36, 0xa46337],
      [1, h - 0.27, dark],
      [1.02, h - 0.23, honey],
      [1, h - 0.19, canoe ? oak : blue],
      [1, h - 0.07, gold],
      [1.02, h - 0.044, dark],
      [1.02, h, honey],
      [0.92, h, oak],
      [0.82, deck, dark],
    ].map(([w, y, c]) => [at(w * side, y), c]);
  };
  for (let i = 0; i < 24; i++) {
    const a = i / 24,
      b = (i + 1) / 24;
    for (const sign of [-1, 1]) {
      const start = profile(a, sign),
        end = profile(b, sign);
      for (let j = 0; j < start.length - 1; j++) {
        const [p, c] = start[j];
        m.quad(c, p, end[j][0], end[j + 1][0], start[j + 1][0]);
      }
      if (i % 3 === 1) m.pole(0xab7042, v(...start.at(-2)[0]), v(...start.at(-1)[0]), 0.035);
    }
    const A = station(a),
      B = station(b);
    for (let j = 0; j < 10; j++) {
      const w = (j - 5) * 0.164;
      for (const [x, y, c] of [
        [w, w + 0.152, [0x99603d, 0xaf7043, 0x965b39, 0xb67b47][j % 4]],
        [w + 0.152, w + 0.164, dark],
      ])
        m.quad(c, A(x, deck), B(x, deck), B(y, deck), A(y, deck));
    }
  }
  for (const t of [0, 1]) {
    const a = profile(t, -1),
      b = profile(t, 1);
    for (let i = 0; i < 9; i++) m.quad(a[i][1], a[i][0], b[i][0], b[i + 1][0], a[i + 1][0]);
    m.pole(honey, v(...a[9][0]), v(...b[9][0]), 0.044);
  }
}

export function canoeMesh() {
  const m = new Model();
  hull(m, true);
  // A seated paddler, feet in the well and hands resting on the paddle.
  const z = 0.82;
  m.form(sphere, 0x246980, 0, 0.9, z, 0.27, 0.39, 0.18);
  m.form(sphere, 0xad6744, 0, 1.41, z, 0.16, 0.19, 0.16);
  m.form(sphere, 0x352924, 0, 1.48, z + 0.05, 0.17, 0.16, 0.15);
  m.form(cylinder, 0xf9deb4, 0, 1.46, z + 0.022, 0.182, 0.08, 0.185);
  for (const side of [-1, 1]) {
    m.pole(0x5c3c2b, v(side * 0.11, 0.57, z), v(side * 0.14, 0.4, 0.18), 0.092);
    m.pole(0xae7050, v(side * 0.19, 1, z), v(side * 0.28, 0.67, 0.42), 0.07);
  }
  for (const z of [-0.82, 0.84]) m.block(honey, 0, 0.47, z, 0.94, 0.09, 0.24);
  m.pole(dark, v(-0.73, 0.69, 0.42), v(1.11, 0.63, 0.42), 0.036);
  m.form(sphere, oak, 1.23, 0.62, 0.42, 0.32, 0.035, 0.12);
  return m.mesh();
}

function pilot(m, crew = false) {
  // Stand to port of the tiller, facing the bow, right hand on its end.
  const skin = 0xb37350,
    linen = 0xf5dbaf,
    hair = 0x332120,
    scarf = crew ? 0xb68842 : 0xb63327;
  const oval = (c, x, y, z, w, h, d) => m.form(sphere, c, x, y, z, w, h, d);
  for (const i of [-1, 1]) {
    const x = -0.32 + i * 0.128,
      z = 1.71 + i * 0.104;
    m.pole(0x343641, v(x, 0.5, z), v(-0.32 + i * 0.097, 1.14, 1.74), 0.088);
    m.pole(dark, v(x, 0.51, z), v(x, 0.8, z), 0.097);
    oval(dark, x, 0.51, z - 0.05, 0.103, 0.07, 0.157);
    const shoulder = v(-0.32 + i * 0.192, 1.52, 1.72);
    const elbow = v(-0.32 + i * 0.28, 1.29, 1.76);
    const hand = i === 1 ? v(0.14, 1.14, 1.6) : v(-0.56, 1.09, 1.61);
    m.pole(linen, shoulder, elbow, 0.088);
    oval(linen, ...shoulder.toArray(), 0.107, 0.12, 0.105);
    m.pole(skin, elbow, hand, 0.058);
    oval(skin, ...hand.toArray(), 0.068, 0.065, 0.07);
  }
  oval(blue, -0.32, 1.35, 1.72, 0.218, 0.32, 0.154);
  oval(blue, -0.32, 1.105, 1.74, 0.223, 0.16, 0.16);
  oval(scarf, -0.32, 1.19, 1.74, 0.219, 0.062, 0.16);
  oval(linen, -0.32, 1.58, 1.69, 0.168, 0.082, 0.14);
  oval(skin, -0.32, 1.765, 1.68, 0.14, 0.18, 0.14);
  oval(hair, -0.32, 1.79, 1.74, 0.151, 0.165, 0.115);
  if (crew) {
    oval(honey, -0.32, 1.89, 1.68, 0.26, 0.034, 0.25);
    oval(honey, -0.32, 1.91, 1.68, 0.165, 0.114, 0.165);
    return;
  }
  for (let i = 0; i < 6; i++)
    oval(hair, -0.32 + 0.012 * (-1) ** i, 1.68 - i * 0.054, 1.855, 0.05 - i * 0.004, 0.057, 0.044);
  oval(scarf, -0.32, 1.86, 1.69, 0.167, 0.115, 0.166);
  m.pole(scarf, v(-0.42, 1.84, 1.8), v(-0.53, 1.55, 1.91), 0.045);
}

function fittings(m) {
  m.block(oak, 0, 0.78, 2.42, 1.49, 0.11, 0.37);
  m.block(blue, 0, 0.3, 2.97, 0.1, 1.56, 0.28);
  for (const h of [0.34, 0.68]) m.block(honey, 0, h, 2.97, 0.14, 0.062, 0.31);
  m.pole(oak, v(0, 1.04, 3), v(0.14, 1.15, 1.46), 0.053);
  for (const side of [-1, 1]) {
    // Oars lashed against the washboards.
    m.pole(honey, v(side * 0.81, 0.78, -1.18), v(side * 0.81, 0.82, 1.56), 0.039);
    m.form(sphere, oak, side * 0.81, 0.79, -1.07, 0.1, 0.037, 0.34);
    for (const z of [-0.64, 1.21]) m.pole(hemp, v(side * 0.74, 0.83, z), v(side * 0.97, 0.83, z), 0.023);
  }
  for (let i = 0; i < 3; i++) {
    const loop = new T.TorusGeometry(0.095 + i * 0.034, 0.019, 5, 20);
    m.form(loop, hemp, 0.43, 0.854, 2.42, 1, 1, 1, Math.PI / 2);
    loop.dispose();
  }
}

function canvasMaterial() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d'),
    r = rng(728);
  // Sewn panels, paired madder bands and a compass rose from the pilot's chart.
  for (let i = 0; i < 8; i++) {
    const x = i * 64,
      g = ctx.createLinearGradient(x, 0, x + 64, 0);
    g.addColorStop(0, '#bc9662');
    g.addColorStop(0.05, '#f9edce');
    g.addColorStop(0.9, '#edd8a8');
    g.addColorStop(1, '#dfc392');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 64, 512);
  }
  ctx.fillStyle = '#ae412e';
  for (const x of [15, 479]) ctx.fillRect(x, 0, 18, 512);
  for (const x of [42, 465]) ctx.fillRect(x, 0, 5, 512);
  ctx.fillStyle = '#bf8a49';
  ctx.fillRect(0, 0, 512, 8);
  ctx.fillRect(0, 501, 512, 11);
  ctx.save();
  ctx.translate(176, 248);
  ctx.scale(0.76, 1);
  ctx.strokeStyle = '#b37539';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 84, 0, 2 * Math.PI);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    for (const side of [-1, 1]) {
      ctx.fillStyle = side < 0 ? '#b03d29' : '#204d58';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(side * 11, 27);
      ctx.lineTo(0, i % 2 ? 65 : 117);
      ctx.fill();
    }
    ctx.rotate(Math.PI / 4);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(96,56,25,.07)';
  for (let i = 0; i < 12500; i++) ctx.fillRect(r() * 512, r() * 512, 1, r() * 15);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({
    map,
    side: T.DoubleSide,
    roughness: 1,
    emissiveMap: map,
    emissive: 0xffdfac,
    emissiveIntensity: 0.26,
  });
}

const reef = 0.72;
let fullCanvas, reefedCanvas;

function bundle() {
  const m = new Model();
  // Pinched at each gasket, with slack, rounded folds between them.
  for (let i = 0; i < 8; i++) {
    const x = -2.57 + i * 0.48;
    m.form(sphere, 0xffedc5, x + 0.24, -0.15, 0, 0.35, 0.14, 0.13);
    m.pole(i === 1 || i === 7 ? 0xa43f28 : hemp, v(x - 0.02, -0.1, 0), v(x + 0.02, -0.1, 0), 0.16);
  }
  return m.mesh();
}

function rig(m) {
  const heel = v(0, 0.44, -1.39),
    peak = v(0, 4.64, -1.29);
  m.pole(oak, heel, peak, 0.067);
  for (const side of [-1, 1]) m.pole(dark, v(side * 1.03, 0.82, 0.66), v(0, 4.2, -1.3), 0.018);
  m.pole(hemp, v(0, 1.1, -2.8), peak, 0.019);
  for (const y of [1.02, 3.67, 3.8, 4.19, 4.59])
    m.form(cylinder, honey, 0, y, mix(heel.z, peak.z, y / 4.64), 0.087, 0.068, 0.087);
  const pennant = (t, h) => [
    1.34 * t,
    4.59 - 0.18 * t + 0.067 * Math.sin(t * 8) - 0.31 * h * (1 - t),
    -1.29 + 0.14 * Math.sin(t * 9),
  ];
  for (let i = 0; i < 14; i++)
    m.quad(
      i === 2 ? gold : 0xc03825,
      pennant(i / 14, 0),
      pennant(i / 14, 1),
      pennant((i + 1) / 14, 1),
      pennant((i + 1) / 14, 0),
    );

  // Scale the cloth along its drop in yard coordinates. The head and lashings
  // stay attached even when the canvas is gathered tightly along the spar.
  const yard = new T.Group();
  yard.position.set(-0.08, 3.77, -1.42);
  yard.rotation.set(0, 0.65, -0.28);
  yard.updateMatrix();
  const spar = (x) => v(x, 0, 0).applyMatrix4(yard.matrix);
  m.pole(oak, spar(-2.72), spar(1.42), 0.054);
  m.pole(hemp, peak, spar(-1.15), 0.017);
  for (let i = 0; i <= 8; i++) {
    const x = mix(-2.57, 1.29, i / 8);
    m.pole(hemp, spar(x - 0.025), spar(x + 0.025), 0.062);
  }
  const g = new T.PlaneGeometry(1, 1, 48, 20);
  const { position, uv } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i),
      t = 1 - uv.getY(i),
      bend = Math.sin(Math.PI * u);
    const x = mix(-2.57, 1.29, u) + t * (0.42 - 0.32 * u);
    const drop = t * (2.94 - 1.12 * u - 0.18 * bend);
    const billow = bend * (0.52 * Math.sin(t * Math.PI * 0.88) + 0.26 * t);
    const fold = 0.026 * Math.sin(50 * u + 3 * t) * Math.sin(Math.PI * t);
    position.setXYZ(i, x, -drop, -billow + fold);
  }
  g.computeVertexNormals();
  fullCanvas = g;
  reefedCanvas = g.clone();
  reefedCanvas.userData.pooled = true;
  // Gather unmarked cloth at the head and foot without compressing the chart rose.
  const tex = reefedCanvas.attributes.uv;
  for (let i = 0; i < tex.count; i++) tex.setY(i, 0.5 + (tex.getY(i) - 0.5) * reef);
  yard.add(new T.Mesh(g, canvasMaterial()), bundle());
  return yard;
}

let master, helmswoman, deckhand;
function pilotMesh(crew) {
  const m = new Model();
  pilot(m, crew);
  const result = m.mesh();
  result.geometry.userData.pooled = true;
  return result;
}

export function shorePilot() {
  helmswoman ??= pilotMesh(false);
  const person = helmswoman.clone();
  // Move the origin from the keel to the feet. Town figures face +Z.
  person.position.set(-0.32, -0.44, 1.72);
  person.rotation.y = Math.PI;
  return new T.Group().add(person);
}

export function riverboat(underway = true) {
  if (!master) {
    const m = new Model();
    hull(m);
    fittings(m);
    helmswoman ??= pilotMesh(false);
    deckhand = pilotMesh(true);
    const yard = rig(m);
    master = m.mesh();
    master.add(yard);
    master.traverse((o) => {
      if (o.geometry) o.geometry.userData.pooled = true;
    });
  }
  const boat = master.clone();
  const sail = boat.children[0].children[0];

  boat.add((underway ? helmswoman : deckhand).clone());
  boat.userData.sails = [sail];
  trimRiverSail(boat, 0, 0);
  return boat;
}

export function trimRiverSail(boat, setting, time) {
  const [sail, roll] = boat.children[0].children;
  roll.visible = setting === 0;
  sail.visible = !roll.visible;
  sail.geometry = setting === 1 ? reefedCanvas : fullCanvas;
  sail.scale.set(1, setting === 1 ? reef : 1, 1 + 0.08 * Math.sin(time * 2.1));
}
