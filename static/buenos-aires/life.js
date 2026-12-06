// The same river workers, cargo and landmarks remain in view as the camera changes.
import * as T from '/games-3d/static/nuclear-tank-mobile/vendor/three.module.js';

const materials = new Map();
function material(color) {
  if (!materials.has(color))
    materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.94, flatShading: true }));
  return materials.get(color);
}
const cube = new T.BoxGeometry(1, 1, 1),
  sphere = new T.IcosahedronGeometry(1, 1),
  round = new T.CylinderGeometry(1, 1, 1, 9),
  cone = new T.ConeGeometry(1, 1, 8);
for (const shape of [cube, sphere, round, cone]) shape.userData.pooled = true;
function part(parent, geom, color, x, y, z, w, h, d) {
  const m = new T.Mesh(geom, material(color));
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  parent.add(m);
  return m;
}
function sack(parent, x, y, z) {
  part(parent, sphere, 0xab8857, x, y + 0.25, z, 0.31, 0.34, 0.27);
  part(parent, round, 0x665338, x, y + 0.49, z, 0.14, 0.07, 0.13);
}
function crate(parent, x, y, z) {
  part(parent, cube, 0x926a47, x, y + 0.32, z, 0.8, 0.64, 0.68);
  for (const side of [-1, 1])
    part(parent, cube, 0xc99e63, x + side * 0.26, y + 0.32, z, 0.075, 0.67, 0.7);
}
function log(parent, x, y, z) {
  let a = part(parent, round, 0x8f6d44, x, y, z, 0.15, 2.4, 0.15);
  a.rotation.x = Math.PI / 2;
  for (const e of [-1, 1]) {
    a = part(parent, round, 0xd2af79, x, y, z + e * 1.2, 0.147, 0.03, 0.147);
    a.rotation.x = Math.PI / 2;
  }
}
export function cargo(stage, leg) {
  const group = new T.Group();
  if (stage === 'return') for (let i = 0; i < 5; i++) log(group, -0.49 + i * 0.2, 0.59, 0);
  if (stage === 'freshes' && leg > 0)
    for (let i = 0; i < 4; i++) sack(group, ((i % 2) - 0.5) * 0.58, 0.51, ((i / 2) | 0) * 0.51 - 0.43);
  if (stage === 'downriver') {
    crate(group, -0.37, 0.53, -0.6);
    sack(group, 0.37, 0.53, -0.6);
  }
  return group;
}
function worker(color, index) {
  const root = new T.Group(),
    body = new T.Group();
  root.add(body);
  const skin = [0xac7d5a, 0x996d4e, 0xba8d69][index % 3];
  part(body, cone, color, 0, 0.76, 0, 0.28, 0.66, 0.24).rotation.z = Math.PI;
  part(body, sphere, skin, 0, 1.25, 0, 0.19, 0.24, 0.185);
  part(body, round, 0x795c3e, 0, 1.45, 0, 0.255, 0.055, 0.24);
  part(body, sphere, 0x765839, 0, 1.5, 0, 0.17, 0.095, 0.16);
  const limbs = [];
  for (const sign of [-1, 1]) {
    const leg = new T.Group();
    leg.position.set(sign * 0.1, 0.55, 0);
    body.add(leg);
    part(leg, cube, 0x4c4b42, 0, -0.22, 0, 0.14, 0.46, 0.16);
    part(leg, cube, 0x5b4736, 0, -0.45, 0.035, 0.165, 0.11, 0.22);
    limbs.push(leg);
    const arm = new T.Group();
    arm.position.set(sign * 0.215, 0.97, 0);
    body.add(arm);
    part(arm, cube, color, 0, -0.1, 0, 0.13, 0.24, 0.15);
    part(arm, cube, skin, 0, -0.265, 0.02, 0.117, 0.19, 0.12);
    limbs.push(arm);
  }
  return { root, body, limbs };
}
function position(i) {
  return [((i % 6) - 2.5) * 5.4, (Math.floor(i / 6) - 1.5) * 5.4];
}
export class VillageLife {
  constructor() {
    this.root = new T.Group();
    this.cast = [];
    this.boat = null;
    this.active = false;
  }
  reset(s) {
    const previous =
      this.stage === s.stage ? this.cast.map((a) => [a.root.position.x, a.root.position.z]) : [];
    this.stage = s.stage;
    this.started = null;
    this.root.clear();
    this.cast = [];
    this.boat = null;
    this.active = !['walk', 'plaza'].includes(s.stage);
    const plotOf = (kind, other) => {
      const i = s.plots.indexOf(kind);
      return position(i < 0 ? other : i);
    };
    const dock = plotOf('landing', 20),
      home = plotOf('house', 14),
      store = plotOf('store', 7),
      farm = plotOf('farm', 5),
      fort = plotOf('fort', 3);
    if (s.plots.includes('store')) {
      for (let i = 0; i < 4; i++) sack(this.root, store[0] + 1.85, 0.13, store[1] - 1 + i * 0.5);
      crate(this.root, store[0] - 1.95, 0.13, store[1] + 1.25);
    }
    if (s.plots.includes('landing')) {
      crate(this.root, dock[0] + 1.3, 0.12, dock[1] + 0.2);
      sack(this.root, dock[0] + 1.45, 0.12, dock[1] + 1.35);
    }
    const routes =
      s.stage === 'attack'
        ? [
            [home, s.crisis.step < 2 ? home : fort],
            [home, s.crisis.step < 2 ? home : fort],
            [store, s.crisis.step < 3 ? store : dock],
            [fort, s.crisis.step < 3 ? fort : dock],
            [dock, dock],
            [fort, fort],
          ]
        : [
            [home, farm],
            [home, store],
            [dock, store],
            [farm, home],
            [store, dock],
            [home, fort],
          ];
    if (!this.active) return;
    for (let i = 0; i < routes.length; i++) {
      const actor = worker([0x566f79, 0xad754c, 0x8b665c, 0x6c805d, 0xb29769, 0x725b4e][i], i);
      actor.start = routes[i][0];
      actor.finish = routes[i][1];
      actor.offset = i * 0.76;
      if (previous[i] && s.stage === 'attack')
        actor.start = [previous[i][0] - (i % 2 ? 1.8 : -1.7), previous[i][1] - 1.45 - (i % 3) * 0.23];
      this.root.add(actor.root);
      this.cast.push(actor);
    }
    if (s.stage === 'season' && s.route && s.jobs[4]) {
      const freight = new T.Group();
      part(freight, sphere, 0x855f3d, 0, 0, 0, 2.5, 0.42, 0.73);
      for (let i = 0; i < 4; i++) {
        const timber = new T.Group();
        log(timber, (i - 1.5) * 0.24, 0.48, 0);
        timber.rotation.y = Math.PI / 2;
        freight.add(timber);
      }
      const skipper = worker(0x4b7078, 1);
      skipper.root.position.set(1.64, 0.29, 0);
      freight.add(skipper.root);
      this.root.add(freight);
      this.boat = freight;
    }
  }
  update(t, s) {
    this.started ??= t;
    for (const [i, a] of this.cast.entries()) {
      const cycle = t * 0.105 + a.offset,
        phase = cycle % 2,
        w = phase < 1 ? phase : 2 - phase;
      const dx = a.finish[0] - a.start[0],
        dz = a.finish[1] - a.start[1],
        walking = Math.abs(dx) + Math.abs(dz) > 0.2;
      const val =
        s.stage === 'attack'
          ? Math.min(1, ((t - this.started) * 2.5) / Math.max(1, Math.hypot(dx, dz)))
          : w;
      a.root.position.set(
        a.start[0] + dx * val + (i % 2 ? 1.8 : -1.7),
        0.15,
        a.start[1] + dz * val + 1.45 + (i % 3) * 0.23,
      );
      a.root.rotation.y = Math.atan2(dx, dz) + (phase > 1 && s.stage !== 'attack' ? Math.PI : 0);
      const swing = walking && (s.stage !== 'attack' || val < 1) ? Math.sin(t * 6.4 + i) * 0.4 : 0;
      a.limbs[0].rotation.x = swing;
      a.limbs[1].rotation.x = -swing;
      a.limbs[2].rotation.x = -swing;
      a.limbs[3].rotation.x = swing;
      a.body.position.y = Math.abs(swing) * 0.08;
    }
    if (this.boat) {
      this.boat.position.set(Math.sin(t * 0.13) * 19, 0.12, 16 + Math.cos(t * 0.13) * 0.8);
      this.boat.rotation.y = Math.cos(t * 0.13) >= 0 ? 0 : Math.PI;
    }
  }
}
