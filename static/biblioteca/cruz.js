import * as T from 'three';
import { voyage, savedLeg } from './viaje.js';
import { flightDetail } from './landscape.js';
import { loadPark, parkScene } from './palermo.js';
import { plazaObstacles } from './planetarioPlaza.js';
import { planetarium, spiralProfile } from './galileo.js';
import { ignition } from './ignition.js';
import { silk, hangar } from './silk.js';
import { tau } from './kit.js';

const { sin, cos, atan2, hypot, PI, abs } = Math,
  { clamp, smoothstep: smooth, lerp } = T.MathUtils;
const $ = (s) => document.getElementById(s);
const wrap = (a) => atan2(sin(a), cos(a));
const V = T.Vector3;
export async function prepare() {
  const assets = await loadPark();
  return (args) => chapter(assets, args);
}
function chapter(assets, { w, player, motion, uniforms, camera, audio, mobile, controls, shadow, finale }) {
  const scene = new T.Scene(),
    ground = new T.Group(),
    park = parkScene(ground, w, assets),
    gal = planetarium(ground, park),
    launch = ignition(ground, gal.ship, park, w.dust);
  scene.add(ground, gal.ship);
  const library = w.ship,
    body = player.body,
    p = player.root.position;
  scene.add(library, player.root);
  library.position.set(0, 126, 490);
  library.rotation.set(0, 0, 0);
  w.hall.visible = w.lobby.visible = false;
  hangar(library, park.m);
  const detail = flightDetail(library, gal.dome);
  const parachute = silk(player, park.m);
  const fill = new T.HemisphereLight(0xffe8e1, 0x8c717b, 1.4),
    sun = new T.DirectionalLight(0xffb16c, 2.93);
  sun.position.set(0.62, 0.51, -0.84);
  scene.add(fill, sun);
  const keys = controls.keys,
    action = $('action'),
    nav = $('bearing'),
    trim = $('trim');
  const velocity = new V(),
    marker = new V();
  // Bit zero powers the projector. Bits 1–3 latch the independent reactor stations.
  let mode = '',
    near = '',
    elapsed = 0,
    age = 0,
    station = -1,
    panel = 0,
    pack = false,
    vy = 0;
  let climbed = 0,
    origin = 0,
    destination = 0,
    aligned = false,
    started = false,
    awake = 0,
    release = -1;
  // The cradle holds until the player takes the helm. Leaving the controls
  // after release never resets the climb or replays the launch cue.
  const rise = () => 94 * smooth(release, 2.4, 25) ** 1.5;
  let azimuth = -0.32,
    altitude = 0.21,
    locked = 0;
  // Store the walking position in ship space when switching to the external helm.
  const walkPos = new V();

  const held = new Map();
  const clearTrim = () => held.clear();
  window.addEventListener('blur', clearTrim);
  window.addEventListener('orientationchange', clearTrim);
  document.addEventListener('visibilitychange', clearTrim);
  for (const dir of ['up', 'down']) {
    const btn = $(dir);
    btn.onpointerdown = (e) => {
      btn.setPointerCapture(e.pointerId);
      held.set(dir, e.pointerId);
    };
    btn.onlostpointercapture =
      btn.onpointerup =
      btn.onpointercancel =
        (e) => {
          if (held.get(dir) === e.pointerId) held.delete(dir);
        };
  }
  const speedKey = (...k) => +k.some((name) => keys.has(name) || held.has(name));
  const flight = () => mode === 'library' || mode === 'pilot';
  function enter(next, yaw = 0, pitch = -0.14) {
    mode = next;
    age = 0;
    near = '';
    held.clear();
    controls.reset(yaw, pitch);
    action.hidden = true;
    trim.hidden = !flight();
    player.root.visible = !flight() && mode !== 'align';
    shadow.visible = !['fall', 'glide'].includes(mode);
    velocity.setScalar(0);
    camera.near = flight() ? 1 : 0.055;
    camera.far = 1800;
    camera.updateProjectionMatrix();
  }
  const route = voyage({
    scene,
    ground,
    gal,
    library,
    maps: w.flight,
    audio,
    controls,
    camera,
    player,
    mobile,
  });
  enter('library', 0, -0.235);
  if (finale) {
    pack = aligned = started = true;
    panel = 15;
    awake = release = elapsed = 36;
    library.position.set(0, 126, 145);
    gal.ship.position.y = 94;
    walkPos.set(0, 6.04, 13.5);
    gal.stars.rotation.set(0, 0, 0);
    enter('pilot', PI, -0.22);
    if (finale === 'resume') route.restore(savedLeg());
    else audio.explore();
  }
  $('freeOrbit').addEventListener('click', () => {
    enter('pilot', PI, -0.27);
  });
  function stairs(from, to) {
    origin = from;
    destination = to;
    climbed = 0;
    enter('stairs', to > from ? -PI / 2 : PI / 2, -0.25);
  }
  function use() {
    if (!near || route.ending()) return;
    audio.click();
    if (route.use(mode, near)) {
      near = '';
      velocity.setScalar(0);
      return;
    }
    switch (mode) {
      case 'library':
        library.rotation.set(0, 0, 0);
        p.copy(library.position).add(new V(0, 0.04, -7.6));
        body.rotation.y = PI;
        enter('deck');
        break;
      case 'deck':
        if (!pack) {
          pack = true;
          audio.open();
        } else {
          p.z = library.position.z - 24.6;
          vy = 0;
          enter('fall', atan2(p.x, p.z - 48), -0.64);
          audio.wind();
        }
        break;
      case 'fall':
        deploy();
        break;
      case 'park':
        stairs(0, 6);
        break;
      case 'above':
        if (started) {
          walkPos.copy(p).sub(gal.ship.position);
          if (release < 0) {
            release = 0;
            audio.awaken();
          }
          enter('pilot', PI - 1.02, -0.28);
        } else if (aligned) stairs(6, -10);
        else if (!panel) {
          panel = 1;
          audio.open();
          controls.reset(0, 0.22);
        } else enter('align', 0, 0.49);
        break;
      case 'align':
        if (locked > 0.32) {
          aligned = true;
          gal.stars.rotation.set(0, 0, 0);
          audio.open();
        }
        enter('above', aligned ? 0 : PI, -0.19);
        break;
      case 'below':
        if (started) stairs(-10, 6);
        else if (station >= 0) {
          panel |= 2 << station;
          gal.machine.stations[station].bulb.material.color.setHex(0x53edff);
          audio.relay(station);
        } else if (panel === 15) {
          started = true;
          audio.charge();
        }
        break;
      case 'pilot':
        p.copy(walkPos).add(gal.ship.position);
        enter('above', PI, 0);
        break;
    }
    near = '';
  }
  function deploy() {
    vy = Math.max(-20, vy);
    enter('glide', controls.yaw, -0.49);
    audio.open();
  }
  function fly(dt, x, f, yaw) {
    const first = mode === 'library',
      craft = first ? library : gal.ship;
    const vertical = speedKey('KeyR', 'up') - speedKey('KeyF', 'down');
    if (!first && route.active()) {
      route.fly(dt, x, f, yaw, vertical, velocity);
      return;
    }
    const clearance = first ? 1 : smooth(craft.position.y, 15, 38);
    const speed = first ? 32 : 57 * clearance;
    const thrust = new V(x * cos(yaw) - f * sin(yaw), 0, -x * sin(yaw) - f * cos(yaw))
      .clampLength(0, 1)
      .multiplyScalar(speed);
    thrust.y = vertical * (first ? 14 : 27 * smooth(release, 3.5, 10));
    velocity.lerp(thrust, 1 - Math.exp(-dt * (first ? 1.12 : 2.54)));
    const q = craft.position;
    q.addScaledVector(velocity, dt);
    q.x = clamp(q.x, first ? -212 : -418, first ? 212 : 418);
    q.z = clamp(q.z, first ? 115 : -448, first ? 610 : 610);
    q.y = clamp(q.y, first ? 88 : Math.min(80, rise()), first ? 195 : 337);
    if (!first && q.y < 78) {
      const edge = clamp((q.y - 17) * 2.4, 0, 138);
      q.x = clamp(q.x, -edge, edge);
      q.z = clamp(q.z, -edge, edge);
    }
    if (!first) {
      const other = library.position;
      if (abs(q.y - other.y) < 51 && hypot(q.x - other.x, q.z - other.z) < 58) {
        const a = atan2(q.x - other.x, q.z - other.z);
        q.x = other.x + 58 * sin(a);
        q.z = other.z + 58 * cos(a);
      }
    }
    if (!first) route.approach(dt, velocity, release);
    craft.rotation.z = -velocity.x * 0.0026;
    craft.rotation.x = velocity.z * 0.0019;
    const portrait = camera.aspect < 1;
    const climb = smooth(q.y, 0, 34);
    const d = first
      ? portrait
        ? 136
        : 99
      : Math.max(46 + 9 * climb, 52 / (camera.aspect * 2 * Math.tan((camera.fov * PI) / 360)));
    // The longer portrait boom would otherwise sit behind the trees.
    const pitchBias = first
      ? portrait
        ? 0.38
        : 0.24
      : 0.21 * (1 - climb) * (1 - smooth(camera.aspect, 0.6, 1.22));
    const pitch = clamp(controls.pitch - pitchBias, -1.08, 0.18);
    const aim = q.clone();
    aim.y += first ? 16 : 7 - 6 * climb;
    const boom = yaw + (first && !portrait ? 0.88 : 0);
    const back = new V(sin(boom) * cos(pitch), -sin(pitch), cos(boom) * cos(pitch));
    camera.position.copy(aim).addScaledVector(back, d);
    camera.position.y = Math.max(first ? 70 : 4, camera.position.y);
    if (!first) {
      const shake = smooth(release, 0.6, 2.3) * (1 - smooth(release, 3, 10));
      camera.position.y += shake * (0.094 * sin(49 * release) + 0.057 * sin(73 * release));
      camera.position.x += shake * 0.084 * sin(33 * release);
    }
    camera.lookAt(aim);
    if (first)
      camera.setViewOffset(
        innerWidth,
        innerHeight,
        portrait ? 0 : innerWidth * 0.192,
        -innerHeight * (portrait ? 0.13 : 0.094),
        innerWidth,
        innerHeight,
      );
  }
  function descend(dt, x, f, yaw) {
    if (mode === 'fall' && p.y < 44) {
      deploy();
      yaw = controls.yaw;
    }
    const gliding = mode === 'glide',
      inflate = gliding ? smooth(age, 0, 0.61) : 0;
    vy = gliding
      ? lerp(vy, -5.1 + Math.max(-f, 0) * 1.7, 1 - Math.exp(-dt * 5))
      : Math.max(-34, vy - 16 * dt);
    const forward = gliding ? 4.5 + 5 * f : 6 + 3 * f;
    p.x += (x * 7 * cos(yaw) - forward * sin(yaw) + 1.05 * sin(elapsed * 0.61)) * dt;
    p.z -= (x * 7 * sin(yaw) + forward * cos(yaw)) * dt;
    p.y += vy * dt;
    p.x = clamp(p.x, -145, 145);
    p.z = clamp(p.z, -139, 164);
    // Ease a low approach around the dome and along the water's edge.
    if (p.y < 27) pushAway(0, 0, Math.min(22.9, (27 - p.y) * 1.44));
    if (p.y < 15) {
      const k = 1 - smooth(p.y, 0, 15),
        before = p.clone();
      pushLake();
      p.lerp(before, 1 - k);
    }
    body.rotation.y = PI + yaw + x * 0.38;
    motion.move(player, dt, 0, 0);
    parachute(inflate, x);
    const d = lerp(5.3, 10.6, inflate),
      a = clamp(controls.pitch + 0.466 * (1 - smooth(p.y, 5, 53)), -1.2, 0.1);
    const offset = camera.aspect > 1 ? d * 0.31 : d * 0.12;
    camera.position.set(
      p.x + d * sin(yaw) * cos(a) + offset * cos(yaw),
      p.y + 1.45 - d * sin(a),
      p.z + d * cos(yaw) * cos(a) - offset * sin(yaw),
    );
    camera.rotation.set(a, yaw, 0, 'YXZ');

    if (p.y <= 0.04) {
      parachute(0, 0);
      p.y = 0.04;
      pushLake();
      obstacles();
      enter('park', atan2(p.x, p.z - 22), 0.018);
      audio.step();
    }
  }
  function pushAway(cx, cz, r) {
    const d = hypot(p.x - cx, p.z - cz);
    if (d >= r) return;
    const a = atan2(p.x - cx, p.z - cz);
    p.x = cx + r * sin(a);
    p.z = cz + r * cos(a);
  }
  function pushLake() {
    const x = (p.x - 62) / 37,
      z = (p.z - 47) / 55;
    if (hypot(x, z) < 1) {
      const a = atan2(x, z);
      p.x = 62 + 37 * sin(a);
      p.z = 47 + 55 * cos(a);
    }
  }
  function obstacles() {
    for (const [x, z, k, s] of park.trees) pushAway(x, z, (k === 3 ? 1.53 : 0.61) * s);
    plazaObstacles(p, pushAway);
    for (const s of [-1, 1]) {
      for (let j = 1; j < 6; j++) pushAway(s * 7, clamp(p.z, 30.5 + j * 11, 33.5 + j * 11), 0.68);
    }
  }
  function bounds(old) {
    if (mode === 'deck') {
      p.x = clamp(p.x, library.position.x - 2.22, library.position.x + 2.76);
      p.z = clamp(p.z, library.position.z - 23.63, library.position.z - 4.69);
    } else if (mode === 'park') {
      p.x = clamp(p.x, -164, 164);
      p.z = clamp(p.z, -158, 177);
      pushLake();
      obstacles();
      if (hypot(old.x, old.z) < 7.12 && old.z < 6.76) {
        pushAway(0, 0, 3.99);
        if (hypot(p.x, p.z) > 6.56 && (abs(p.x) > 1.68 || p.z < 0)) p.copy(old);
      } else if (old.z >= 6.76 && old.z < 21.68 && abs(old.x) < 2.3) {
        p.x = clamp(p.x, old.z < 7.55 ? -1.63 : -2.08, old.z < 7.55 ? 1.63 : 2.08);
      } else if (p.z < 0 || abs(p.x) > 2.09) pushAway(0, 0, 21.72);
    } else if (mode === 'above') {
      pushAway(0, 0, 4.08);
      pushAway(0, 4.74, 0.85);
      pushAway(-2.45, 11.25, 1.61);
      const r = hypot(p.x, p.z);
      if (r > 14.34) {
        p.x *= 14.34 / r;
        p.z *= 14.34 / r;
      }
      if (abs(p.x) > 2.39 || p.z < 0) {
        if ((r > 8.52 && r < 9.35) || (r < 8.52 && abs(p.x) > 1.3 && abs(p.z) > 1.15)) p.copy(old);
      }
    } else {
      pushAway(0, -5.7, 4.23);
      pushAway(0, -1.25, 1.04);
      for (const s of gal.machine.stations) pushAway(s.x, s.z, 0.88);
      if (hypot(p.x, p.z + 5.7) > 10.42) p.copy(old);
    }
  }
  function walk(dt, x, f, yaw) {
    const old = p.clone();
    const spiral = mode === 'stairs';
    const boarding = spiral && climbed === 0;
    const speed = motion.speed(
      dt,
      speedKey('ShiftLeft', 'ShiftRight'),
      controls.pad.length(),
      mode === 'park' ? 6.7 : 4.46,
      mode === 'park' ? 2.02 : 1.82,
    );
    const v = new V(x * cos(yaw) - f * sin(yaw), 0, -x * sin(yaw) - f * cos(yaw))
      .clampLength(0, 1)
      .multiplyScalar(speed * dt);
    if (mode === 'stairs') {
      const sign = Math.sign(destination - origin),
        step = dt * f * (origin === 0 ? 0.31 : 0.126);
      climbed = clamp(climbed + step, 0, 1);
      // One turn to the gallery and two below the waterline. Match the risers in helix().
      const turns = abs(destination - origin) === 16 ? 3 : 1;
      const t = climbed * tau * turns * sign;
      const u = lerp(origin === 0 ? 0 : origin === 6 ? 1 : -2, destination === 6 ? 1 : -2, climbed);
      const y = u * (u < 0 ? 5 : 6);
      const { center, radius } = spiralProfile(y);
      p.set(radius * sin(t), y + gal.ship.position.y + 0.085, center + radius * cos(t));
      controls.yaw = t - sign * PI * 0.5;
      if (climbed === 1 || (!climbed && step < 0)) {
        const level = climbed === 1 ? destination : origin;
        p.set(0, gal.ship.position.y + level + 0.04, level === 6 ? 6.12 : level === -10 ? 2.34 : 4.42);
        body.rotation.y = level === 6 ? 0 : PI;
        enter(
          level === 6 ? 'above' : level === 0 ? 'park' : 'below',
          level === 6 ? PI : 0,
          level === -10 ? 0.174 : -0.04,
        );
      }
    } else {
      for (const a of ['x', 'z']) {
        const prior = p.clone();
        p[a] += v[a];
        bounds(prior);
      }
    }
    // Switching levels places the player at the landing, not one long stride.
    if (boarding || (spiral && mode !== 'stairs')) motion.move(player, dt, 0, 0);
    else motion.move(player, dt, p.x - old.x, p.z - old.z, p.y - old.y, spiral);
    follow();
  }
  function follow() {
    const yaw = controls.yaw,
      a = controls.pitch,
      low = mode === 'stairs',
      deck = mode === 'deck';
    let d = low ? 1.9 : mode === 'park' ? 4.47 : 3.43;
    if (deck && cos(yaw) > 0) d = Math.min(d, (library.position.z - 4.4 - p.z) / cos(yaw));
    if (mode === 'above' && cos(yaw) < -0.85 && p.z > 4.74 && p.z < 9.4 && abs(p.x) < 1.4)
      d = Math.min(d, p.z - 5.08);
    if (mode === 'above' || mode === 'below') {
      const center = mode === 'below' ? -5.7 : 0;
      for (let i = 0.25; i < d; i += 0.14) {
        const x = p.x + i * sin(yaw),
          z = p.z + i * cos(yaw),
          r = hypot(x, z - center);
        if (
          (mode === 'above' && route.orbit() && (r > 14.35 || hypot(x + 2.45, z - 11.25) < 1.25)) ||
          (mode === 'below' && (r > 11.05 || r < 3.83)) ||
          (mode === 'above' && r > 8.68 && r < 9.24 && (abs(x) > 3 || z < 0))
        ) {
          d = i;
          break;
        }
      }
    }
    d = Math.max(0.12, d);
    player.root.visible = d > 0.68;
    const shoulder =
      mode === 'below'
        ? Math.min(1.28, d * 0.62, camera.aspect * 1.21)
        : Math.min(0.46, d * 0.23, camera.aspect * 0.57);
    camera.position.set(
      p.x + d * sin(yaw) + shoulder * cos(yaw),
      p.y + clamp(1.34 - d * 0.43 * Math.tan(a), 0.52, low ? 1.85 : 3.6),
      p.z + d * cos(yaw) - shoulder * sin(yaw),
    );
    if (deck) {
      const edge = smooth(library.position.z - p.z, 17, 23.6);
      camera.position.y += edge * 1.7;
      camera.rotation.set(a - edge * 0.56, yaw, 0, 'YXZ');
    } else camera.rotation.set(a, yaw, 0, 'YXZ');
  }
  function align(dt, x, f) {
    azimuth = clamp(azimuth - x * dt * 0.4, -0.52, 0.52);
    altitude = clamp(altitude + f * dt * 0.4, -0.39, 0.39);
    gal.stars.rotation.set(altitude, azimuth, 0, 'YXZ');
    locked = hypot(azimuth, altitude) < 0.038 ? locked + dt : 0;
    camera.position.set(0, 7.51, 6.52);
    camera.rotation.set(0.5, 0, 0);
    camera.fov = camera.aspect < 1 ? 50 : 34;
    camera.updateProjectionMatrix();
  }
  function hud() {
    const r = hypot(p.x, p.z),
      h = gal.ship.position.y;
    let place = 'Planetario Galileo Galilei',
      goal = '',
      target;
    near = '';
    station = -1;
    const match = (x, z, d) => hypot(p.x - x, p.z - z) < d;
    if (flight()) {
      const q = mode === 'library' ? library.position : gal.ship.position;
      place = (mode === 'library' ? 'Biblioteca' : 'Galileo') + '   /   ' + Math.round(q.y) + ' m';
      if (mode === 'library') {
        const ready = abs(q.x) <= 60 && q.z <= 170;
        goal = ready ? 'Hold here and walk to the launch deck' : 'Fly toward the dome over Palermo';
        target = [0, 32, 0];
        if (ready) near = 'Hold position';
      } else {
        if (release < 2.4) goal = 'Ignition · Drag to orbit';
        else if (h < 15) goal = 'Clearing the pool · ' + (mobile ? '+/−' : 'R/F') + ' altitude';
        else goal = 'Both ships airborne · Explore Buenos Aires';
        near = 'Walk the gallery';
        target = library.position.toArray();
      }
      if (mode === 'library' || h >= 15) goal += mobile ? ' · Drag to turn' : ' · WASD · R/F altitude';
    } else if (mode === 'deck') {
      const q = library.position;
      place = 'Biblioteca   /   Cubierta';
      goal = pack ? 'Walk to the edge of the deck' : 'Take the orange parachute on the left';
      if (!pack && match(q.x - 2.27, q.z - 13, 2.92)) near = 'Equip parachute';
      if (pack && p.z < q.z - 21.45) near = 'Jump';
    } else if (mode === 'fall' || mode === 'glide') {
      place = 'Palermo   /   ' + Math.ceil(p.y) + ' m';
      if (mode === 'fall') {
        goal = 'Aim for the open lawn';
        near = 'Open parachute';
      } else
        goal = mobile
          ? 'Steer with your left thumb · Pull back to brake'
          : 'W to glide · A/D to steer · S to brake';
      target = [0, 0.08, 38];
    } else if (mode === 'park') {
      place = 'Bosques de Palermo';
      goal = r < 8 ? 'Climb the spiral to the star theatre' : 'Cross the bridge into the Planetarium';
      target = r < 22 ? [0, 1, 5] : [0, 1, 23];
      if (r < 6.4 && p.z > 3.4 && abs(p.x) < 2.1) near = 'Climb spiral';
    } else if (mode === 'stairs') {
      place = 'Escalera helicoidal';
      goal = mobile ? 'Push forward to climb or descend' : 'W to continue · S to turn back';
    } else if (mode === 'above') {
      place = 'Galería   /   ' + Math.round(h + 6) + ' m';
      if (started) {
        goal =
          release < 0 ? 'Reactor ready · Launch from the front windows' : 'Return to the helm at the glass';
        target = [gal.ship.position.x, h + 7, gal.ship.position.z + 13.7];
        if (p.z - gal.ship.position.z > 11.65 && abs(p.x - gal.ship.position.x) < 3.4)
          near = release < 0 ? 'Launch Galileo' : 'Pilot Galileo';
      } else if (aligned) {
        goal = 'Stair unlocked · Descend below the pool';
        target = [0, 7, 4];
        if (p.z < 7.17 && p.z > 3.63 && abs(p.x) < 2.2) near = 'Descend to reactor';
      } else if (!panel) {
        goal = 'Find the twin lenses in the window gallery';
        target = [-2.45, 8.15, 11.25];
        if (match(-2.45, 11.25, 3.27)) near = 'Power Zeiss projector';
      } else {
        goal = 'Return to the brass console under the stars';
        target = [0, 7, 4.74];
        if (match(0, 4.74, 2.26)) near = 'Align Southern Cross';
      }
    } else if (mode === 'align') {
      place = 'Cruz del Sur';
      goal = locked
        ? 'Aligned · Hold steady'
        : (mobile ? 'Move the left stick' : 'Use WASD') + ' to fit four stars into the gold circles';
      near = locked > 0.32 ? 'Lock constellation' : 'Step back';
    } else if (mode === 'below') {
      const stations = gal.machine.stations;
      place = 'Sala de máquinas';
      if (started) {
        goal = 'Fusion stable · Return to the spiral';
        target = [0, h - 9, 4.3];
        if (match(0, 4.3, 2.6)) near = 'Return to gallery';
      } else if (panel === 15) {
        goal = 'Start fusion at the central console';
        target = [0, -8.62, -1.25];
        if (match(0, -1.25, 2.39)) near = 'Ignite reactor';
      } else {
        const rest = stations.filter((s, i) => !(panel & (2 << i)));
        goal = 'Power the three amber stations · ' + (3 - rest.length) + '/3';
        let best = Infinity;
        for (const s of rest) {
          const d = hypot(p.x - s.x, p.z - s.z);
          if (d < best) {
            best = d;
            target = [s.x, -7.9, s.z];
            if (d < 2.52) station = stations.indexOf(s);
          }
        }
        if (station >= 0) near = ['Charge coils', 'Engage field', 'Start coolant'][station];
      }
    }
    if (started)
      ({ place, goal, near, target } = route.hud(mode, release, velocity, { place, goal, near, target }));
    const put = (id, v) => {
      if ($(id).textContent !== v) $(id).textContent = v;
    };
    put('place', place);
    put('goal', goal);
    action.hidden = !near;
    put('action', (mobile ? '' : 'E　') + near);
    nav.hidden = !target || !!near;
    if (!nav.hidden) {
      camera.updateMatrixWorld();
      marker.set(...target);
      const ref = flight() ? (mode === 'library' ? library : gal.ship).position : p;
      const dist = marker.distanceTo(ref);
      const angle = wrap(atan2(ref.x - target[0], ref.z - target[2]) - controls.yaw);
      marker.project(camera);
      if (marker.z > 1) {
        marker.x = angle > 0 ? -1 : 1;
        marker.y = 0;
      }
      nav.style.left = clamp((marker.x + 1) * 50, 9, 91) + '%';
      nav.style.top = clamp((1 - marker.y) * 50, 26, 76) + '%';
      put('bearing', (marker.x < -0.84 ? '‹ ' : marker.x > 0.84 ? '› ' : '◇ ') + Math.ceil(dist) + ' m');
    }
  }
  function update(dt) {
    age += dt;
    elapsed += dt;
    const x = clamp(controls.pad.x + speedKey('KeyD') - speedKey('KeyA'), -1, 1);
    const f = clamp(-controls.pad.y + speedKey('KeyW', 'ArrowUp') - speedKey('KeyS', 'ArrowDown'), -1, 1);
    controls.yaw += dt * 1.83 * (speedKey('ArrowLeft') - speedKey('ArrowRight'));
    const yaw = controls.yaw;
    camera.clearViewOffset();
    if (started) {
      awake += dt;
      const old = gal.ship.position.y;
      if (release >= 0) {
        release += dt;
        if (release <= 25 + dt) gal.ship.position.y = Math.max(old, rise());
      }
      if (mode !== 'pilot') p.y += gal.ship.position.y - old;
      gal.glass.rotation.y += dt * smooth(awake, 0, 7) * 0.17;
    }
    if (route.ending()) {
      gal.sky.visible = true;
      route.update(dt, mode);
      uniforms.mooring.value.copy(library.position);
      uniforms.rise.value = library.position.y;
      uniforms.blastTime.value = 26 + (elapsed % 8);
      park.uniforms.time.value += dt;
      launch(release, gal.ship.position.y, true);
      return;
    }
    if (flight()) fly(dt, x, f, yaw);
    else if (mode === 'fall' || mode === 'glide') descend(dt, x, f, yaw);
    else if (mode === 'align') align(dt, x, f);
    else {
      const local = mode === 'above';
      if (local) {
        p.x -= gal.ship.position.x;
        p.z -= gal.ship.position.z;
      }
      walk(dt, x, f, yaw);
      if (local) {
        p.x += gal.ship.position.x;
        p.z += gal.ship.position.z;
        camera.position.x += gal.ship.position.x;
        camera.position.z += gal.ship.position.z;
      }
    }
    if (started) route.update(dt, mode);
    const dark = Math.max(smooth(elapsed, 18, 150), smooth(release, 0, 21) * 0.97),
      lift = gal.ship.position.y;
    gal.lab.visible = mode === 'below' || mode === 'stairs';
    const retract = mode === 'below' ? smooth(age, 0, 1.42) : 0;
    gal.secret.position.y = 10 * retract;
    gal.secret.scale.y = 1 - 0.995 * retract;
    gal.belly.visible = lift > 0 && mode !== 'below' && mode !== 'stairs';
    gal.lid.visible = mode === 'below';
    gal.gallery.visible = ['stairs', 'align', 'above', 'park'].includes(mode) || lift > 0;
    gal.hatch.visible = !aligned || (started && mode !== 'stairs');
    gal.secret.visible =
      aligned && (mode === 'stairs' || (mode === 'above' && !started) || (mode === 'below' && retract < 1));
    gal.sky.visible = mode === 'above' || mode === 'align' || mode === 'stairs';
    gal.machine.update();
    gal.illumination.intensity = mode === 'below' ? 0 : 26 + dark * 21;
    gal.zeiss.rotation.z = -0.47 + (panel ? 0.38 * sin(elapsed * 0.45) : 0);
    if (mode !== 'align' && !aligned) gal.stars.rotation.set(0.21, -0.32, 0);
    if (mode !== 'pilot') gal.ship.rotation.set(0, 0, 0);
    uniforms.power.value = 0.43;
    uniforms.blastTime.value = 26 + (elapsed % 8);
    uniforms.rise.value = library.position.y;
    uniforms.mooring.value.copy(library.position);
    sun.intensity = (mode === 'below' ? 0.18 : 2.12) * (1 - dark * 0.69);
    fill.intensity = mode === 'below' ? 0.47 : 1.46 - dark * 0.51;
    detail(camera);
    if (ground.visible) park.update(dt, camera, dark, gal.ship.position, smooth(awake, 0, 4));
    else {
      park.uniforms.time.value += dt;
      park.uniforms.energy.value = 1;
      park.uniforms.lift.value = lift;
      park.uniforms.night.value = 0.74;
      park.uniforms.domePos.value.copy(gal.ship.position);
      sun.intensity = 2.6;
      fill.intensity = 1.52;
    }
    launch(release, lift, mode === 'pilot');
    hud();
  }
  return {
    scene,
    update,
    use,
    state: () => ({
      voyage: route.state(),
      mode,
      near,
      pack,
      panel,
      aligned,
      started,
      azimuth,
      altitude,
      climbed,
      awake,
      release,
      library: library.position.toArray(),
      galileo: gal.ship.position.toArray(),
    }),
  };
}
