import * as T from '/games-3d/static/nuclear-tank-mobile/vendor/three.module.js';
import { cargo, VillageLife } from './life.js';
import { convoyShip, seaSurface, paintSky } from './maritime.js';
import { legs } from './story.js';

import { Model, box, ball, cone, cylinder, v, rng } from './model.js';
import { riverboat, canoeMesh, trimRiverSail, shorePilot } from './riverboat.js';
import { Grove } from './grove.js';
// Preserve the contrast of the navigation flag against distant foliage.
const markCloth = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false });
function riverFlag() {
  const m = new Model();
  const pt = (u, h) => [1.8 * u, -0.32 * u - h * 0.68 * (1 - u), 0.14 * Math.sin(u * 8)];
  for (let i = 0; i < 12; i++) {
    const a = i / 12,
      b = (i + 1) / 12;
    for (const [top, bottom, color] of [
      [0, 0.16, 0x49332b],
      [0.16, 0.84, i === 2 ? 0x264c59 : 0xffc739],
      [0.84, 1, 0x49332b],
    ])
      m.quad(color, pt(a, top), pt(b, top), pt(b, bottom), pt(a, bottom));
  }
  const mesh = m.mesh();
  mesh.material = markCloth;
  return mesh;
}
const palette = { wood: 0x76523a, light: 0xae8153, roof: 0xc59961, wall: 0xd9b986, leaf: 0x537451 };
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
export const course = (s) => 13 * Math.sin(s * 0.022) + 7 * Math.sin(s * 0.046 + 0.6);
export const riverWidth = (s) => 31 + 4 * Math.sin(s * 0.018);
export function navCenter(stage, s) {
  return stage === 'ocean'
    ? 0
    : stage === 'downriver'
      ? -course(575 - s)
      : stage === 'return'
        ? -course(280 - s)
        : course(s);
}
export function depth(stage, s, x) {
  if (stage === 'ocean') return 24 + Math.sin(s * 0.03) * 4;
  const ratio = Math.abs(x - navCenter(stage, s)) / riverWidth(s);
  return Math.max(
    0.35,
    5.1 - 4.3 * ratio * ratio + 0.5 * Math.sin(s * 0.048) + (stage === 'downriver' ? 0.38 : 0),
  );
}
export const plot = (i) => ({ x: ((i % 6) - 2.5) * 5.4, z: (Math.floor(i / 6) - 1.5) * 5.4 });
const nextToWater = (i) => Math.floor(i / 6) === 3;
function reeds(m, x, y, z, r, n = 6) {
  for (let k = 0; k < n; k++) {
    const dx = x + (r() - 0.5) * 2,
      dz = z + (r() - 0.5) * 2,
      h = 0.7 + r() * 1.2;
    for (const lean of [-1, 0, 1]) {
      const tip = [dx + 0.13 + lean * 0.39, y + h * (1 - Math.abs(lean) * 0.3), dz + lean * Math.sin(k)];
      m.tri([0x839446, 0x546e3b, 0xadac54][lean + 1], [dx - 0.065, y, dz], [dx + 0.065, y, dz], tip);
    }
  }
}
function person(m, x, y, z, color = 0x496a6a) {
  m.block(0x443c32, x - 0.12, y + 0.26, z, 0.14, 0.52, 0.2);
  m.block(0x4e4233, x + 0.12, y + 0.26, z, 0.15, 0.52, 0.2);
  m.form(cone, color, x, y + 0.79, z, 0.36, 0.65, 0.32, Math.PI);
  m.form(ball, 0xb78760, x, y + 1.32, z, 0.22, 0.27, 0.21);
  m.form(cylinder, 0x674e39, x, y + 1.53, z, 0.29, 0.07, 0.29);
}
function constructionSite(m, x, z) {
  // A staked footprint and stacked timber remain until a household finishes the job.
  m.block(0xad9167, x, 0.14, z, 3.8, 0.1, 3.3);
  for (const dx of [-1.8, 1.8])
    for (const dz of [-1.55, 1.55]) {
      m.block(palette.wood, x + dx, 0.64, z + dz, 0.18, 1.14, 0.18);
    }
  for (const dz of [-1.55, 1.55]) m.block(0xe7d1a4, x, 0.93, z + dz, 3.6, 0.09, 0.09);
  for (const dx of [-1.8, 1.8]) m.block(0xe7d1a4, x + dx, 0.93, z, 0.09, 0.09, 3.1);
  for (const dz of [-0.38, 0, 0.38]) m.block(palette.wood, x, 0.33, z + dz, 2.65, 0.28, 0.31);
  m.block(palette.light, x - 0.1, 0.6, z, 2.65, 0.26, 0.31);
  const mast = x - 1.8,
    back = z - 1.55;
  m.block(palette.wood, mast, 1.32, back, 0.19, 2.5, 0.19);
  m.tri(0xb64b32, [mast, 2.57, back], [mast, 1.65, back], [mast + 1.65, 2.19, back + 0.2]);
}
function building(m, type, x, z) {
  const p = palette;
  if (type === 'house' || type === 'store') {
    const raised = type === 'store',
      y = raised ? 0.78 : 0.08;
    if (raised)
      for (const dx of [-1.25, 1.25])
        for (const dz of [-1, 1]) m.block(p.wood, x + dx, 0.45, z + dz, 0.24, 0.9, 0.24);
    m.block(raised ? 0xa68053 : p.wall, x, y + 0.7, z, 3.3, 1.4, 2.7);
    for (const dx of [-1.53, 1.53]) m.block(p.wood, x + dx, y + 0.72, z + 1.38, 0.14, 1.44, 0.1);
    m.block(0x544837, x - 0.5, y + 0.5, z + 1.39, 0.61, 0.96, 0.09);
    m.block(0x4d5041, x + 0.76, y + 0.86, z + 1.4, 0.52, 0.44, 0.1);
    for (const sign of [-1, 1])
      m.form(box, raised ? 0xa67e53 : 0xc19c61, x, y + 1.87, z + sign * 0.83, 3.85, 0.23, 2.05, sign * 0.49);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 14; j++) {
        const px = x - 1.78 + j * 0.27;
        m.pole(
          j % 2 ? 0xab8959 : 0xcfb07a,
          v(px, y + 2.34, z),
          v(px + 0.05, y + 1.41, z + side * 1.68),
          0.025,
        );
      }
    }
    if (raised) {
      for (const dx of [-0.28, 0.28])
        m.pole(p.wood, v(x - 0.48 + dx, 0.1, z + 2.2), v(x - 0.48 + dx, y + 0.1, z + 1.43), 0.055);
      for (let k = 0; k < 4; k++)
        m.block(p.light, x - 0.48, 0.2 + k * 0.19, z + 2.11 - k * 0.18, 0.66, 0.075, 0.12);
    }
    m.tri(p.wall, [x + 1.64, y + 1.39, z - 1.36], [x + 1.64, y + 2.35, z], [x + 1.64, y + 1.39, z + 1.36]);
    m.tri(p.wall, [x - 1.64, y + 1.39, z - 1.36], [x - 1.64, y + 2.35, z], [x - 1.64, y + 1.39, z + 1.36]);
    if (!raised) m.block(0x9d7754, x + 0.93, y + 2.18, z - 0.53, 0.36, 0.94, 0.44);
  } else if (type === 'farm') {
    m.block(0x947245, x, 0.11, z, 4.6, 0.14, 4.35);
    for (let i = 0; i < 7; i++) {
      m.block(0x735a3a, x - 1.8 + i * 0.59, 0.22, z, 0.19, 0.1, 4);
      for (let j = 0; j < 7; j++)
        m.form(
          cone,
          (i + j) % 2 ? 0xcdaf62 : 0x9eab58,
          x - 1.8 + i * 0.59,
          0.54,
          z - 1.65 + j * 0.53,
          0.16,
          0.65,
          0.15,
        );
    }
  } else if (type === 'fort') {
    m.block(0x9b865b, x, 0.2, z, 4.8, 0.33, 4.5);
    for (let i = 0; i < 13; i++)
      for (const sign of [-1, 1]) {
        const a = -2.14 + i * 0.36;
        if (sign === -1 || Math.abs(a) > 0.65)
          m.form(cylinder, i % 2 ? p.wood : p.light, x + a, 1, z + sign * 2.04, 0.19, 1.9, 0.19);
        m.form(cylinder, i % 2 ? p.light : p.wood, x + sign * 2.2, 1, z + a, 0.18, 2.1, 0.18);
      }
    m.block(0x93764e, x - 1.48, 2.15, z - 1.42, 1.55, 1.1, 1.45);
    m.form(cone, 0x73583b, x - 1.48, 3.06, z - 1.42, 1.35, 0.84, 1.3, 0, 0.8);
  } else if (type === 'landing') {
    for (let i = 0; i < 11; i++)
      m.block(i % 2 ? p.wood : p.light, x, 0.48, z + i * 0.39 - 1.2, 2.25, 0.14, 0.35);
    for (const a of [-0.92, 0.92])
      for (const b of [-1, 2.6]) m.block(p.wood, x + a, 0.42, z + b, 0.2, 1.6, 0.2);
  } else if (type === 'yard') {
    for (let j = 0; j < 8; j++) {
      const dx = ((j % 5) - 2) * 0.42,
        dy = j >= 5 ? 0.36 : 0;
      m.pole(0x8c6847, v(x + dx, 0.38 + dy, z - 1.65), v(x + dx, 0.38 + dy, z + 1.65), 0.22);
    }
    m.block(0xa37a49, x + 1.45, 0.62, z, 0.22, 1.22, 2.1);
  } else if (type === 'lane') {
    m.block(0xcbb88a, x, 0.14, z, 4.9, 0.1, 2.2);
  } else if (type === 'plaza') {
    m.block(0xd5bf91, x, 0.14, z, 4.8, 0.12, 4.7);
    m.pole(p.light, v(x, 0.17, z), v(x, 2.2, z), 0.1);
  }
}
export class World {
  constructor(canvas, onPick) {
    this.canvas = canvas;
    this.onPick = onPick;
    this.scene = new T.Scene();
    this.space = new T.Group();
    this.scene.add(this.space);
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
    this.camera = new T.PerspectiveCamera(53, 1, 0.15, 720);
    this.mapCam = new T.OrthographicCamera(-30, 30, 21, -21, 0.1, 350);
    this.scene.add(new T.HemisphereLight(0xfff2d4, 0xabac85, 1.85));
    const sun = new T.DirectionalLight(0xffe0ad, 2.05);
    sun.position.set(-45, 58, -30);
    this.scene.add(sun);
    this.river = seaSurface();
    this.water = this.river.mesh;
    this.scene.add(this.water);
    this.life = new VillageLife();
    this.scene.add(this.life.root);
    this.skyMode = '';
    this.sky = document.createElement('canvas');
    this.sky.width = 1024;
    this.sky.height = 512;
    this.skyTex = new T.CanvasTexture(this.sky);
    this.skyTex.colorSpace = T.SRGBColorSpace;
    this.scene.background = this.skyTex;
    this.ray = new T.Raycaster();
    this.plane = new T.Plane(v(0, 1, 0), 0);
    this.clock = 0;
    canvas.addEventListener('pointerup', (e) => {
      const rect = canvas.getBoundingClientRect();
      if (!this.state) return;
      this.ray.setFromCamera(
        {
          x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
          y: 1 - ((e.clientY - rect.top) / rect.height) * 2,
        },
        this.activeCam(),
      );
      const point = v(0, 0, 0);
      if (!this.ray.ray.intersectPlane(this.plane, point)) return;
      if (this.sea) {
        onPick({ helm: point.x });
      } else {
        const col = Math.round(point.x / 5.4 + 2.5),
          row = Math.round(point.z / 5.4 + 1.5);
        if (col >= 0 && col < 6 && row >= 0 && row < 4) onPick({ cell: row * 6 + col });
      }
    });
  }
  activeCam() {
    return this.sea ? this.camera : this.mapCam;
  }
  resize() {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    if (this.camera.aspect !== w / h) this.skyMode = '';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const extent = Math.max(17.5, 19.5 / (w / h));
    this.mapCam.left = (-extent * w) / h;
    this.mapCam.right = (extent * w) / h;
    this.mapCam.top = extent;
    this.mapCam.bottom = -extent;
    this.mapCam.updateProjectionMatrix();
  }
  clear() {
    if (this.load) this.load.removeFromParent();
    this.space.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry && !o.geometry.userData.pooled) o.geometry.dispose();
    });
    this.space.clear();
    this.trees = [];
    this.meshKey = '';
    this.flames = null;
    this.followers = [];
    this.smoke = [];
    this.wake = null;
    this.figure = null;
    this.visitors = null;
    this.ferry = null;
  }
  set(s) {
    this.state = s;
    const key = [
      s.stage,
      s.site,
      JSON.stringify(s.plots),
      JSON.stringify(s.queue),
      s.day,
      s.jobs[4],
      s.crisis?.step,
      s.surveyed?.length,
      s.season,
    ].join('|');
    if (this.meshKey === key) {
      if (!this.sea) this.moveCursor(s.cursor);
      return;
    }
    this.clear();
    this.meshKey = key;
    this.sea = Boolean(legs[s.stage]);
    this.resize();
    this.scene.fog = new T.FogExp2(0xc1c2a4, this.sea ? 0.0048 : 0.004);
    const uniforms = this.river.uniforms,
      ocean = s.stage === 'ocean';
    uniforms.uBoat.value.w = -1;
    this.water.position.y = this.sea ? 0 : -0.1;
    uniforms.uDeep.value.set(ocean ? '#214955' : '#405f55');
    uniforms.uShallow.value.set(ocean ? '#558f94' : '#779e87');
    this.life.root.visible = !this.sea;
    if (!this.sea) this.life.reset(s);
    if (this.sea) this.makeRiver(s);
    else this.makeTown(s);
  }
  makeRiver(s) {
    const m = new Model(),
      grove = new Grove(),
      r = rng(451),
      ocean = s.stage === 'ocean',
      len = legs[s.stage].at(-1)[0] + 220;
    const portAt =
      s.stage === 'escape'
        ? legs.escape[0][0]
        : ['freshes', 'return'].includes(s.stage)
          ? legs[s.stage].at(-1)[0]
          : null;
    for (const side of [-1, 1])
      for (let d = -90; d < len; d += 8) {
        if (ocean && d > 0 && d < 420) continue;
        const line = (t) =>
          ocean ? side * (160 + 30 * Math.sin(t * 0.013)) : navCenter(s.stage, t) + side * riverWidth(t);
        const x = line(d),
          b = line(d + 8),
          height = (t) => 1.1 + 1.15 * Math.sin(t * 0.027 + side) ** 2,
          ht = height(d),
          end = height(d + 8);
        m.quad(
          0xb8aa7e,
          [x, -0.12, -d],
          [b, -0.12, -d - 8],
          [b + side * 3, end, -d - 8],
          [x + side * 3, ht, -d],
        );
        m.quad(
          0x869565,
          [x + side * 3, ht, -d],
          [b + side * 3, end, -d - 8],
          [b + side * 200, 0.88, -d - 8],
          [x + side * 200, 0.88, -d],
        );
        for (let j = 0; j < 3; j++) {
          const off = r() ** 1.5 * 38 + 4,
            f = r();
          // Leave the waterfront plots and the approach to the landing clear.
          if (side < 0 && portAt !== null && Math.abs(d + f * 8 - portAt) < 23 && off < 31) continue;
          const ground = T.MathUtils.lerp(T.MathUtils.lerp(ht, end, f), 0.88, (off - 3) / 197);
          grove.plant(
            T.MathUtils.lerp(x, b, f) + side * off,
            ground,
            -d - f * 8,
            0.95 + r() * 2.4,
            r,
            (ht - end) / 8,
          );
        }
        if (!ocean) reeds(m, x + side * 0.5, 0.13, -d, r);
      }

    if (ocean) {
      for (let i = 0; i < 2; i++) {
        const ship = convoyShip();
        this.space.add(ship);
        this.followers.push(ship);
      }
    } else if (s.stage === 'survey') {
      for (const [i, leg] of legs.survey.entries()) {
        const bank = course(leg[0]) + Math.sign(leg[1]) * riverWidth(leg[0]);
        if (i === 2) {
          const canoe = canoeMesh();
          canoe.position.set(bank * 0.94, 0.02, -leg[0]);
          canoe.scale.setScalar(0.78);
          this.space.add(canoe);
          person(m, bank + 2, 1.6, -leg[0]);
        } else if (i === 1) m.form(ball, 0xaf996a, bank + 6, 2.2, -leg[0], 8, 4, 14);
        else reeds(m, bank, 0, -leg[0], r, 45);
      }
    }
    if (s.stage === 'escape' || s.stage === 'downriver') {
      const reverse = s.stage === 'downriver',
        at = reverse ? 315 : 260,
        side = reverse ? 1 : -1;
      const bx = navCenter(s.stage, at) + side * (riverWidth(at) + 3);
      m.form(ball, 0xb3a27d, bx, 2.25, -at, 6, 3.7, 7);
      for (let i = 0; i < 3; i++)
        grove.plant(bx + side * (2 + i * 0.9), 4.4, -at + i * 0.8, 1.2 + i * 0.22, r);
    }
    // The return passages reveal the actual settlement that this player laid out.
    if (portAt !== null) {
      const at = portAt;
      const shore = navCenter(s.stage, at) - riverWidth(at);
      const port = new Model();
      for (let i = 0; i < s.plots.length; i++) {
        if (!s.plots[i]) continue;
        const { x, z } = plot(i);
        building(port, s.plots[i], x, z);
      }
      const town = port.mesh();
      town.rotation.y = Math.PI / 2;
      town.position.set(shore - 10, 1.9, -at);
      this.space.add(town);
    }
    if (s.stage === 'freshes' || s.stage === 'escape') {
      const ferry = riverboat(false);
      const [at, offset] = legs[s.stage][0];
      ferry.position.set(navCenter(s.stage, at) + offset + 3, 0.12, -at);
      ferry.rotation.y = 0.9;
      if (s.stage === 'freshes') ferry.add(cargo('freshes', 1));
      this.space.add(ferry);
    }
    if (s.stage === 'timber') {
      const at = legs.timber.at(-1)[0],
        x = course(at) + riverWidth(at) + 4;
      for (let i = 0; i < 8; i++)
        m.pole(0x866544, v(x + i * 0.48, 1.8, -at - 2), v(x + i * 0.48, 1.8, -at + 3), 0.24);
      person(m, x + 3, 1.8, -at + 1);
    }
    this.trees = grove.addTo(this.space);
    this.space.add(m.mesh());
    this.vessel = ocean ? convoyShip() : riverboat();
    this.load = cargo(s.stage, s.nav.leg);
    this.vessel.add(this.load);
    this.cargoLeg = s.nav.leg;
    this.space.add(this.vessel);
    const wm = new Model();
    for (const side of [-1, 1])
      for (let i = 0; i < 16; i++) {
        const z = 1.6 + i * 0.39,
          x = side * (0.4 + i * 0.1),
          w = 0.05 + i * 0.018;
        wm.quad(
          i % 3 ? 0xb8c9b7 : 0xaabeb0,
          [x - w, 0.045, z],
          [x + w, 0.045, z],
          [x + side * 0.1 + w, 0.044, z + 0.36],
          [x + side * 0.1 - w, 0.044, z + 0.36],
        );
      }
    this.wake = wm.mesh();
    this.space.add(this.wake);
    const beacon = new Model();
    // Fly the river mark above the sounding boat's yard even on final approach.
    const tip = ocean ? 3.1 : 5.15;
    if (ocean) beacon.pole(0x7b583b, v(0, -0.2, 0), v(0, tip, 0), 0.11);
    else {
      // Alternating paint distinguishes the channel mark from the wooden rig.
      for (let i = 0; i < 9; i++)
        beacon.pole(i % 2 ? 0xf8dd92 : 0x174852, v(0, (i * tip) / 9, 0), v(0, ((i + 1) * tip) / 9, 0), 0.146);
    }
    if (ocean) beacon.tri(0xe0a75e, [0, 3.1, 0], [1.65, 2.72, 0], [0, 2.29, 0]);
    beacon.form(ball, 0xcb9958, 0, 0.15, 0, 0.55, 0.18, 0.55);
    this.beacon = beacon.mesh();
    if (!ocean) {
      this.beacon.material = markCloth;
      this.flag = riverFlag();
      this.flag.position.y = tip;
      this.beacon.add(this.flag);
    }
    this.space.add(this.beacon);
    if (ocean) {
      this.straggler = convoyShip();
      const pennant = new Model();
      pennant.tri(0xa03c30, [0, 6.4, 0.2], [0, 5.9, 0.2], [2.18, 6.07, 0.5]);
      this.straggler.add(pennant.mesh());
      this.space.add(this.straggler);
    }
  }
  makeTown(s) {
    const m = new Model(),
      grove = new Grove(),
      r = rng(131);
    const flood = (s.stage === 'attack' && s.site === 0) || s.stage === 'season';
    m.quad(0xa2a674, [-160, 0.02, -140], [160, 0.02, -140], [160, 0.02, 12.5], [-160, 0.02, 12.5]);
    m.quad(0xc2b58b, [-160, 0.02, 12.5], [160, 0.02, 12.5], [160, -0.35, 15], [-160, -0.35, 15]);
    for (let i = 0; i < 200; i++) {
      const x = (r() - 0.5) * 94,
        z = r() * 57 - 45;
      if (Math.abs(x) > 17 || z < -11) {
        const grass = i % 3 ? 0xa5a875 : 0x929867;
        const spread = 0.13 + r() * 0.15,
          height = 0.25 + r() * 0.34,
          lean = r() * 0.2;
        for (let j = -2; j <= 2; j++) {
          const u = x + j * spread * 0.36;
          m.tri(
            grass,
            [u - 0.06, 0.02, z],
            [u + 0.06, 0.02, z],
            [u + lean + j * 0.13, height - 0.05 * Math.abs(j), z - 0.08],
          );
        }
        if (i % 4 === 0) reeds(m, x, 0.02, z, r, 3);
      }
    }
    for (let i = 0; i < 90; i++) {
      const x = (r() - 0.5) * 110,
        z = r() * 64 - 52;
      if (Math.abs(x) > 18 || z < -13) {
        grove.plant(x, 0.02, z, 0.65 + r() * 2.1, r);
      }
    }
    if (s.stage === 'walk' || s.stage === 'camp' || s.stage === 'attack' || s.slice) {
      const site = s.stage === 'walk' ? s.surveyIndex : s.site;
      if (site === 1) {
        for (let i = 0; i < 21; i++) {
          const x = -35 + i * 1.8;
          m.form(ball, 0xb5a47a, x, 1.1, -15 - r() * 1.5, 2.7, 1.9 + r() * 1.4, 2.8);
        }
      }
      if (site === 0) {
        for (let i = 0; i < 43; i++) reeds(m, (i % 2 ? 1 : -1) * (12 + r() * 5), 0.16, 9 + r() * 4, r, 8);
      }
    }
    for (let i = 0; i < 53; i++) {
      let x = (r() - 0.5) * 108;
      if (Math.abs(x) > 16) reeds(m, x, 0.12, 12 + r() * 1.4, r);
    }
    for (let i = 0; i < 24; i++) {
      const { x, z } = plot(i),
        tile = s.plots[i];
      m.block(
        nextToWater(i) && flood ? 0x95a68a : (i + Math.floor(i / 6)) % 2 ? 0xbac08c : 0xb0b887,
        x,
        0.05,
        z,
        5.18,
        0.06,
        5.18,
      );
      if (tile) building(m, tile, x, z);
      if (tile && tile !== 'lane' && tile !== 'plaza') {
        m.form(cylinder, 0x969d72, x + 0.32, 0.16, z + 0.28, 2.28, 0.033, 1.85);
      }
      if (tile === 'farm' && s.day % 3 !== 0) {
        for (let j = 0; j < 6; j++) m.block(0xc4ab64, x - 1.65 + j * 0.63, 0.62, z, 0.17, 0.15, 3.77);
      }
      if (tile === 'house') person(m, x + 1.78, 0.12, z + 1.4, 0x8a6247);
      if (s.stage === 'walk' && i === s.surveyIndex * 4 + 2) {
        reeds(m, x, 0.12, z, r, 18);
        if (s.surveyIndex === 2) person(m, x, 0.11, z, 0xaa7650);
      }
    }
    for (const { i } of s.queue) {
      const { x, z } = plot(i);
      constructionSite(m, x, z);
    }
    // The pre-existing canoe path remains visible across the town survey.
    for (let i = 0; i < 32; i++)
      m.block(0xcaba90, -18 + i * 1.11, 0.105, 4.2 + 1.2 * Math.sin(i * 0.23), 1.14, 0.025, 0.62);
    const canoe = canoeMesh();
    canoe.scale.setScalar(1.06);
    canoe.position.set(-11, 0.06, 15);
    canoe.rotation.y = -1.3;
    this.space.add(canoe);
    this.ferry = riverboat(false);
    // Berth parallel to the bank with the mast below the plot labels.
    this.ferry.position.set(10.15, 0.09, 18.1);
    this.ferry.rotation.y = 1.51;
    this.ferry.scale.setScalar(0.9);
    this.space.add(this.ferry);
    // A removable gangplank and bow line connect the ferry to the beach
    // even on the first survey, before the player has built a landing.
    for (const x of [10.2, 10.44, 10.68])
      m.form(box, x === 10.44 ? 0xac7341 : 0x955e36, x, 0.46, 14.83, 0.23, 0.09, 5, -0.15);
    for (let i = 0; i < 7; i++) m.block(0x714326, 10.44, 0.22 + i * 0.096, 12.9 + i * 0.64, 0.7, 0.05, 0.055);
    m.pole(0x70412a, v(6.8, -0.12, 12.65), v(6.8, 0.7, 12.65), 0.12);
    m.pole(0x986b39, v(6.8, 0.56, 12.65), v(7.15, 0.36, 15), 0.049);
    m.pole(0x986b39, v(7.15, 0.36, 15), v(7.59, 1.03, 17.92), 0.049);
    if (s.stage === 'attack') {
      const band = new Model();
      for (let i = 0; i < 6; i++) person(band, -18 + i * 1.65, 0.1, -12 + (i % 2), 0x967552);
      this.visitors = band.mesh();
      this.space.add(this.visitors);
      const fire = new Model();
      for (let i = 0; i < 8; i++)
        fire.form(
          cone,
          i % 2 ? 0xf5af54 : 0xd07142,
          (r() - 0.5) * 2,
          0.9,
          (r() - 0.5) * 2,
          0.47,
          0.9 + r() * 1.4,
          0.5,
        );
      this.flames = fire.mesh();
      const at = plot(s.plots.indexOf('house') >= 0 ? s.plots.indexOf('house') : 0);
      this.flames.position.set(at.x, 0.5, at.z);
      this.space.add(this.flames);
      for (let i = 0; i < 5; i++) {
        const puff = new Model();
        puff.form(ball, 0x8e8876, 0, 0, 0, 0.75, 0.65, 0.65);
        const obj = puff.mesh();
        this.space.add(obj);
        this.smoke.push(obj);
      }
    }
    const x = 0,
      z = 0;
    const pin = new Model();
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        pin.block(0xffd57d, x + sx * 2.3, 0.24, z + sz * 1.95, 0.19, 0.12, 1);
        pin.block(0xffd57d, x + sx * 1.95, 0.24, z + sz * 2.3, 1, 0.12, 0.19);
      }
    this.cursorMesh = pin.mesh();
    grove.addTo(this.space);
    this.space.add(m.mesh(), this.cursorMesh);
    this.figure = shorePilot();
    this.figure.position.set(x + 1.5, 0.14, z + 1.3);
    this.space.add(this.figure);
    this.moveCursor(s.cursor, true);
    this.mapCam.position.set(0, 39, 42);
    this.mapCam.lookAt(0, 0, 1);
    this.mapCam.updateMatrixWorld();
  }
  moveCursor(i, instant = false) {
    const { x, z } = plot(i);
    this.cursorMesh.position.set(x, 0, z);
    this.walkTo = v(x + 1.5, 0.14, z + 1.3);
    if (instant) this.figure.position.copy(this.walkTo);
  }
  draw(s, dt) {
    this.clock += dt;
    const t = this.clock;
    this.river.update(dt);
    const skyMode = s.stage === 'ocean' && s.nav.leg === 1 ? 'squall' : s.stage;
    if (this.skyMode !== skyMode) {
      paintSky(this.sky, skyMode, this.sea && s.stage !== 'ocean', this.camera.aspect);
      this.skyTex.needsUpdate = true;
      this.skyMode = skyMode;
      this.river.setWaveScale(
        this.sea ? (s.stage === 'ocean' ? (skyMode === 'squall' ? 1.7 : 1) : 0.36) : 0.12,
      );
    }
    if (!this.sea) {
      this.life.update(t, s);
      const delta = this.walkTo.clone().sub(this.figure.position),
        length = delta.length();
      if (length > 0.025) {
        this.figure.rotation.y = Math.atan2(delta.x, delta.z);
        this.figure.position.addScaledVector(delta, Math.min(1, (dt * 17) / length));
      }
    }
    if (this.sea) {
      const n = s.nav,
        leg = legs[s.stage][n.leg],
        ocean = s.stage === 'ocean',
        targetX = navCenter(s.stage, leg[0]) + leg[1];
      this.vessel.position.set(n.x, 0.09 + this.river.waveHeight(n.x, -n.s), -n.s);
      if (this.cargoLeg !== n.leg) {
        this.vessel.remove(this.load);
        this.load = cargo(s.stage, n.leg);
        this.vessel.add(this.load);
        this.cargoLeg = n.leg;
      }
      this.vessel.rotation.set(Math.sin(t * 1.8) * 0.015, -n.yaw, Math.cos(t * 1.5) * 0.028 - n.yaw * 0.06);
      this.wake.position.copy(this.vessel.position);
      this.wake.position.y = 0.02;
      this.wake.rotation.y = -n.yaw;
      this.wake.visible = ocean && n.speed > 1;
      this.river.uniforms.uBoat.value.set(n.x, -n.s, n.yaw, ocean ? -1 : n.speed);
      if (ocean) {
        for (const sail of this.vessel.userData.sails) sail.scale.y = [0.12, 0.6, 1][n.sail];
      } else trimRiverSail(this.vessel, n.sail, t);
      this.beacon.position.set(targetX, 0.04, -leg[0]);
      const distance = leg[0] - n.s;
      const portrait = clamp((1 - this.camera.aspect) * 3, 0, 1);
      if (!ocean) {
        // Keep the distant mark below the treeline. Raise it above the sail
        // on approach without changing the dimensions of the cloth.

        const lift = 0.28 * portrait * (1 - T.MathUtils.smoothstep(distance, 10, 36));
        const lateral = Math.abs(targetX - n.x) / (Math.max(0, distance) + 16);
        const clearOfRig = portrait * T.MathUtils.smoothstep(lateral, 0.14, 0.24);
        const height = T.MathUtils.lerp(
          1 + lift - 0.43 * T.MathUtils.smoothstep(distance, 38, 93),
          0.57,
          clearOfRig,
        );
        this.beacon.scale.y = height;
        const size = clamp((distance + 14) / 50, 1, 2.6);
        this.flag.scale.set(size, size / height, size);
      }
      this.followers.forEach((obj, i) => {
        obj.position.set(n.x + (i ? 24 : -29), 0.1 + Math.sin(t + i) * 0.12, -n.s - (i ? 54 : 28));
        obj.rotation.z = Math.sin(t + i) * 0.025;
      });
      // Leave the stern visible above the bottom controls, including on tall screens.
      const narrow = clamp((1.1 - this.camera.aspect) * 2, 0, 1);
      const daylight = (1 - narrow) * clamp((this.canvas.clientHeight - 430) / 220, 0, 1);
      // Fit the mark and stern together on lateral approaches in portrait.
      const sideGap = targetX - n.x;
      const dockView =
        portrait *
        (1 - T.MathUtils.smoothstep(distance, 10, 24)) *
        T.MathUtils.smoothstep(Math.abs(sideGap), 1.2, 5);
      const lookout = ocean
        ? 0
        : T.MathUtils.smoothstep(distance, 40, 76) * clamp((this.canvas.clientHeight - 420) / 170, 0, 1);
      const back = ocean
        ? 16 + Math.max(0, 1 - this.camera.aspect) * 6
        : Math.max(12.2 + narrow * 3.4 + daylight * 0.48, 7.3 / this.camera.aspect) +
          dockView * 6.4 +
          lookout * 0.95;
      // Shift gently to port near the mark for parallax past the mast.
      const approach = portrait * 2.15 * (1 - T.MathUtils.smoothstep(distance, 7, 23));
      this.camera.position.set(
        n.x + (ocean ? 2.6 : 3.7 - narrow * 2.6 - approach),
        ocean ? 6.2 : 5.42 + narrow * 0.55 + lookout * 1.27,
        -n.s + back,
      );
      const aim = ocean
        ? n.yaw * 3
        : n.yaw * (4 - narrow * 3.5) - narrow * 1.05 + approach + dockView * clamp(sideGap * 0.62, -4.1, 4.1);
      this.camera.lookAt(n.x + aim, ocean ? 2.1 : -0.45 + narrow * 1.65 + daylight * 1.7, -n.s - 13);
      // Omit whole groves behind the camera or entirely lost in river fog.
      for (const trees of this.trees) {
        const dz = this.camera.position.z - trees.userData.reachCenter;
        trees.visible = dz > -95 && dz < 480;
      }
      this.river.follow(n.x, -n.s);

      if (ocean) {
        const meeting = n.leg === 0;
        this.straggler.visible = meeting || s.waited;
        this.straggler.position.set(meeting ? targetX : n.x - 16, 0.08, meeting ? -leg[0] : -n.s - 18);
        this.straggler.rotation.y = meeting ? 0.78 : 0.02;
        this.beacon.visible = !meeting;
      }
      this.target = v(
        targetX,
        ocean && n.leg === 0 ? 7.6 : ocean ? 3.65 : 5.15 * this.beacon.scale.y + 0.27,
        -leg[0],
      );
      this.targetName = leg[2];
    } else {
      this.river.follow(0, 0);
      if (this.flames) {
        this.flames.scale.y = 1 + Math.sin(t * 7) * 0.22;
        this.visitors.position.x = 1.4 + Math.sin(t * 0.42) * 2.3;
        this.visitors.position.z = 1.4 * Math.sin(t * 0.36);
        this.smoke.forEach((p, i) => {
          const h = (t * 0.8 + i * 0.8) % 4.5;
          p.position.copy(this.flames.position).add(v(h * 0.4, h + 1.4, 0));
          p.scale.setScalar(0.55 + h * 0.28);
        });
      }
      if (this.ferry) this.ferry.rotation.z = Math.sin(t * 1.5) * 0.025;
      this.target = null;
    }
    this.renderer.render(this.scene, this.activeCam());
  }
  mapPoint(x, y, z) {
    const p = v(x, y, z).project(this.mapCam);
    return [50 + p.x * 50, 50 - p.y * 50];
  }
  marker() {
    if (!this.sea && this.landTarget >= 0) {
      const { x, z } = plot(this.landTarget);
      return [...this.mapPoint(x + 0.6, 0.24, z + 1.9), this.landLabel];
    }
    if (!this.target) return null;
    const p = this.target.clone().project(this.activeCam());
    if (p.z < 0 || p.z > 1 || Math.abs(p.y) > 0.85) return null;
    if (this.state.stage === 'ocean' && Math.abs(p.x) > 0.94) return null;
    // Leave daylight between the label pointer and a distant gold pennant.
    const gap = this.state.stage === 'ocean' ? 0 : 0.9;
    const pole = gap ? this.flag.getWorldPosition(v(0, 0, 0)).project(this.camera) : p;
    return [50 + pole.x * 50, 50 - p.y * 50 - gap, this.targetName];
  }
}
