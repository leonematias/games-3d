import * as T from 'three';
import {
  group,
  box,
  add,
  mesh,
  ball,
  metal,
  glow,
  lamp,
  ring,
  v,
  softShadow,
  spray,
} from 'lab/features/effects.js';
import { Model, rng } from '../buenos-aires/model.js';
import { ramp, spar, floor } from './common.js';
const { sin, cos, PI } = Math;

function weather(scene) {
  const r = rng(36),
    pos = new T.Float32BufferAttribute(new Float32Array(3600 * 6), 3);
  const drops = Array.from({ length: 3600 }, () => [r() * 22 - 11, r() * 12, r() * 22 - 11, 9 + r() * 6]);
  const g = new T.BufferGeometry();
  g.setAttribute('position', pos);
  const rain = add(
    scene,
    new T.LineSegments(g, new T.LineBasicMaterial({ transparent: true, color: 0xc9e1ef, depthWrite: false })),
  );
  rain.frustumCulled = false;
  return (t, eye) => {
    rain.visible = t > 209 && t < 264;
    if (!rain.visible) return;
    rain.material.opacity = 0.36 * ramp(t, 209, 217) * (1 - ramp(t, 246, 264));
    drops.forEach(([dx, y0, dz, s], i) => {
      const y = (y0 + 5000 - t * s) % 12,
        x = eye.x + dx - y * 0.34,
        z = eye.z + dz;
      const hidden =
        t > 240 && Math.abs(x) < 2.45 && Math.abs(z - 10) < 2.1 && y < 3.15 - 0.76 * Math.abs(z - 10);
      pos.setXYZ(i * 2, x, y, z);
      pos.setXYZ(i * 2 + 1, x - (hidden ? 0 : 0.095), y + (hidden ? 0 : 0.28), z);
    });
    pos.needsUpdate = true;
  };
}

function shelter(scene, extra) {
  const site = group(scene, 0, 0.35, 10),
    frames = [];
  for (const s of [-1, 1]) {
    const frame = group(site, s * 2, 0, 0);
    for (const side of [-1, 1]) {
      spar(frame, [0, 0, side * 1.82], [0, 2.88, -side * 0.12], 0.082);
      spar(frame, [0, 0, side * 2.1], [0, 1.22, side * 2.1], 0.042);
    }
    for (let j = 0; j < 6; j++)
      ring(frame, metal(0xd3aa72), 0.131, 0.013, 0, 2.56 + 0.027 * j, 0).rotation.x = 1.57;
    frames.push(frame);
  }
  const ridge = group(site);
  spar(ridge, [-2.59, 0, 0], [2.59, 0, 0], 0.086);
  // Forked props let two people raise the ridge above arm's reach.
  const forks = [-1, 1].map((s) => {
    const fork = group(site, 1.66 * s, 0, 0);
    spar(fork, [0, -1.12, 0], [0, -0.08, 0], 0.038);
    for (const z of [-0.105, 0.105]) spar(fork, [0, -0.16, 0], [0, 0.054, z], 0.025);
    return fork;
  });
  const rope = spar(site, [0, 0, 0], [0, 1, 0], 0.023, 0xdca66f);
  const geo = new T.PlaneGeometry(1, 1, 42, 36),
    mat = metal(0xf1c98a, 0.95, 0);
  mat.side = T.DoubleSide;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 fabric;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfabric=uv;');
    shader.fragmentShader =
      'varying vec2 fabric;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    float stripe=step(.975,fract(fabric.x*8.));
    float trim=1.-smoothstep(.014,.022,abs(abs(fabric.y-.5)-.455));
    diffuseColor.rgb*=(1.-.29*stripe)*(1.+.044*sin(fabric.y*490.))*
    mix(vec3(1.),vec3(.61,.17,.09),trim);`,
      );
  };
  const sheet = mesh(site, geo, mat),
    p = geo.attributes.position,
    uv = geo.attributes.uv;
  sheet.frustumCulled = false;
  const shade = group(site);
  softShadow(shade, 4.45);
  const hands = Array.from({ length: 4 }, (_, j) => extra(site, j + 2));
  return (t) => {
    site.visible = t >= 169;
    const a = ramp(t, 170, 176),
      b = ramp(t, 179, 184),
      lift = ramp(t, 185, 191);
    frames[0].rotation.z = (1 - a) * 1.29;
    frames[1].rotation.z = (b - 1) * 1.29;
    ridge.visible = t >= 184;
    ridge.position.set(0, 1.37 + 1.37 * lift, 1.12 * (1 - lift));
    forks.forEach((fork) => {
      fork.visible = t >= 184 && t < 192;
      fork.position.y = ridge.position.y;
      fork.position.z = ridge.position.z;
    });
    const pull = ramp(t, 192, 204),
      loose = ramp(t, 207, 214) * (1 - ramp(t, 231, 240));
    sheet.visible = t >= 192;
    shade.scale.setScalar(0.01 + 0.98 * pull);
    const corner = v();
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i),
        w = uv.getY(i);
      const z = -2.18 + 4.36 * w * pull;
      const gust = loose * u ** 2 * w ** 3;
      const flap = 0.26 * sin(13 * u + 11 * t) + 0.21 * cos(11 * w - 7 * t);
      const height =
        2.91 -
        0.761 * Math.abs(z) +
        0.042 * sin(51 * u) +
        0.057 * w * sin(3 * t + 13 * u) +
        gust * (2.46 + flap);
      p.setXYZ(i, (u - 0.5) * 5.1 + 0.4 * gust, height, z - 0.69 * gust + flap * 0.36 * gust);
      if (u === 1 && w === 1) corner.set(p.getX(i), height, p.getZ(i));
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
    rope(corner, t >= 214 && t < 241 ? corner.clone().add(v(0, 0.001, 0)) : v(3.48, 0.06, 3.02));
    hands.forEach((pose, i) => {
      const side = i < 2 ? -1 : 1,
        front = i % 2 ? 1 : -1,
        weight = i < 2 ? a : b;
      const raised = weight > 0 && weight < 1;
      const x = 2 * side;
      // Follow the spar from the ground, sliding the grip down the timber as it rises.
      const angle = frames[i < 2 ? 0 : 1].rotation.z;
      const h = 1.56 + 0.079 * weight;
      const reachX = x - sin(angle) * h,
        reachZ = front * (1.82 - 0.674 * h);
      const y = cos(angle) * h;
      const ridgeLift = t >= 184 && t < 192 && i % 2 === 1;
      if (ridgeLift) {
        const z = 1.12 * (1 - lift);
        const gripY = 1.015 + 0.745 * lift;
        pose(t, side * 1.66, 0, z + 0.31, PI, {
          walk: lift > 0 && lift < 1 ? 1 : 0,
          rate: 0.55,
          stride: 0.27,
          grip: true,
          crouch: 0.15 * (1 - ramp(lift, 0, 0.22)),
          lean: 0.26 - 0.26 * lift,
          down: 0.35 - 0.95 * lift,
          hands: [0, -0.145].map((dy) => site.localToWorld(v(side * 1.66, gripY + dy, z))),
          track: 'beam' + i,
        });
      } else {
        const low = 1 - ramp(y, 0.49, 1.19);
        const grip = [-1, 1].map((s) => {
          const step = 0.095 * s * front * side;
          return site.localToWorld(
            v(
              reachX - sin(angle) * step,
              Math.max(0.37, y + step * cos(angle)),
              reachZ - front * 0.674 * step,
            ),
          );
        });
        pose(t, reachX + side * (0.295 + 0.14 * low), 0, reachZ, (-side * PI) / 2, {
          walk: raised && low < 0.7 ? 1 : 0,
          stride: 0.34,
          grip: true,
          crouch: (i === 1 ? 0.54 : 0.475) * low,
          rate: 0.57,
          lean: 0.13 + 1.11 * low,
          down: 0.45 * low - 0.49 * weight,
          hands: grip,
          track: 'trestle' + i,
          visible: t >= 169 && (t < 208 || (t < 241 && front < 0)),
        });
      }
    });
    return { raised: a + b, roof: pull, loose, corner: corner.add(site.position) };
  };
}

function fire(scene) {
  const pit = group(scene, 0, 0.35, 13.21);
  const r = rng(1580);
  for (let j = 0; j < 14; j++) {
    const a = (j * 2 * PI) / 14;
    const stone = ball(pit, metal(0x4c4138), 0.16, 0.69 * sin(a), 0.07, 0.69 * cos(a));
    stone.scale.y = 0.61;
    if (j % 2) spar(pit, [-0.56, 0.07, 0.5 * cos(a)], [0.57, 0.13, 0.3 * sin(a)], 0.069, 0x392219);
  }
  for (const s of [-1, 1]) spar(pit, [0.82 * s, 0, 0], [0.82 * s, 1.15, 0], 0.042);
  spar(pit, [-1, 0.91, 0], [1, 0.91, 0], 0.025);
  for (let j = -1; j < 2; j++) {
    const fish = ball(pit, metal(0xb46929), 0.12, j * 0.36, 0.77, 0);
    fish.scale.set(0.85, 1.88, 0.62);
    fish.rotation.z = 0.29;
    mesh(pit, new T.ConeGeometry(0.105, 0.16, 5), metal(0x814124), j * 0.36 + 0.075, 0.517, 0);
  }
  const light = lamp(pit, 0xff972e, 12, 7, 0, 0.48, 0.22);
  const sparks = spray(pit, 94, 1536, 0xffad4b, 0.022);
  const flames = Array.from({ length: 20 }, (_, i) =>
    mesh(
      pit,
      new T.IcosahedronGeometry(0.133, 1),
      glow(i % 3 ? 0xff6818 : 0xffcf40, 2),
      r() * 0.75 - 0.38,
      0.25,
      r() * 0.49 - 0.25,
    ),
  );
  return (t) => {
    pit.visible = t >= 251;
    light.intensity = 5 + sin(15 * t) + cos(8 * t);
    flames.forEach((f, i) => {
      f.scale.y = 1.14 + 0.56 * sin(12 * t + i) + 0.43 * cos(t * 17 + i * 3);
      f.position.y = 0.09 + 0.13 * f.scale.y;
      f.rotation.z = 0.25 * cos(t * 14 + i);
    });
    sparks((a, b, c, d) => {
      const age = (t * 0.52 + a) % 1;
      return [
        (b - 0.5) * 0.72 + 0.68 * age * age,
        0.24 + age * 1.73,
        (c - 0.5) * 0.61 + sin(7 * t * d) * 0.066,
      ];
    });
  };
}

function ledger(scene) {
  const desk = group(scene, 5, 0.35, 8);
  const wood = metal(0x754229, 0.91, 0);
  for (let i = 0; i < 6; i++) box(desk, wood, [2.4, 0.11, 0.205], 0, 0.92, (i - 2.5) * 0.21);
  for (const s of [-1, 1]) for (const j of [-1, 1]) box(desk, wood, [0.11, 1, 0.11], s, 0.5, 0.45 * j);
  const page = document.createElement('canvas');
  page.width = 1024;
  page.height = 768;
  const ctx = page.getContext('2d'),
    map = new T.CanvasTexture(page);
  map.colorSpace = T.SRGBColorSpace;
  const paper = mesh(desk, new T.PlaneGeometry(1.28, 0.96), new T.MeshStandardMaterial({ map }), 0, 0.982, 0);
  paper.rotation.x = -PI / 2;
  const quill = group(desk);
  const wrist = group(quill, 0.141, 0.218, -0.122);
  const skin = metal(0xbc7750, 0.86, 0);
  const nail = metal(0xd99b77, 0.71, 0);
  const palm = ball(wrist, skin, 0.064, 0.098, 0.017, 0.035);
  palm.scale.set(1.29, 0.78, 1.19);
  palm.rotation.z = 0.31;
  for (let j = 0; j < 4; j++) {
    const x = 0.023 + j * 0.012,
      y = 0.048 - 0.026 * j,
      z = -0.031 + j * 0.029;
    const knuckle = ball(wrist, skin, 0.019, x + 0.037, y, z);
    knuckle.scale.set(2.13, 1.06, 1.04);
    const tip = ball(wrist, skin, 0.017, x - 0.009, y - 0.016, z);
    tip.scale.set(1.74, 1, 0.96);
    tip.rotation.z = 0.65;
    ball(wrist, nail, 0.008, x - 0.027, y - 0.023, z + 0.008).scale.set(1.47, 0.83, 0.59);
  }
  const thumb = ball(wrist, skin, 0.026, 0.034, 0.005, 0.047);
  thumb.scale.set(2.18, 0.96, 1);
  thumb.rotation.y = -0.71;
  ball(wrist, nail, 0.012, -0.002, 0.017, 0.021).scale.set(1.2, 0.73, 0.79);
  spar(wrist, [0.127, 0.012, 0.052], [0.29, 0.03, 0.069], 0.053, 0xaf704b);
  const sleeve = group(wrist, 0.236, 0.029, 0.07);
  sleeve.rotation.z = -1.43;
  sleeve.rotation.x = 0.12;
  mesh(sleeve, new T.CylinderGeometry(0.112, 0.072, 0.54, 22), metal(0x403832, 0.96, 0), 0, 0.297, 0);
  for (const [y, r, c] of [
    [0, 0.071, 0xdcc59a],
    [0.021, 0.068, 0xb29269],
    [0.04, 0.072, 0xf8e5bb],
    [0.068, 0.076, 0x693c26],
    [0.082, 0.076, 0xe5b567],
  ]) {
    ring(sleeve, metal(c, 0.8, 0), r, 0.014, 0, y, 0).rotation.x = PI / 2;
  }
  spar(quill, [0, 0, 0], [0.29, 0.45, -0.25], 0.009, 0x35231c);
  const feather = ball(quill, metal(0xfff2c6), 0.065, 0.28, 0.46, -0.26);
  feather.scale.set(0.67, 4, 1);
  feather.rotation.set(-0.49, 0, -0.62);
  mesh(desk, new T.CylinderGeometry(0.083, 0.137, 0.17, 12), metal(0x322b22), 0.88, 1.061, -0.24);
  lamp(desk, 0xffbb61, 1.8, 3, -0.35, 1.65, 0.36);
  let last = -1;
  return (t) => {
    desk.visible = t >= 269;
    if (!desk.visible) return;
    const strokes = [ramp(t, 273.6, 274), ramp(t, 274.4, 274.85), ramp(t, 280.5, 281), ramp(t, 281.5, 282)];
    const ink = strokes.reduce((a, b) => a + b, 0);
    const active = Math.min(3, Math.floor(ink)),
      x = 684 + 90 * (active % 2),
      y = 320 + 181 * Math.floor(active / 2);
    const away = ramp(t, 282, 283);
    quill.position.set(
      (x + 19 * (1 - strokes[active])) / 800 - 0.64 + away,
      0.99 + 0.24 * away,
      (y + 97 * strokes[active]) / 800 - 0.48,
    );
    wrist.rotation.x = 0.09 * sin(ink * 4.2);
    wrist.rotation.z = 0.05 * cos(ink * 3.7);
    if (ink === last) return;
    last = ink;
    ctx.fillStyle = '#ffe7b4';
    ctx.fillRect(0, 0, 1024, 768);
    ctx.fillStyle = '#402618';
    ctx.font = 'italic 84px Georgia';
    ctx.fillText('Buenos Aires', 96, 153);
    ctx.font = 'italic 59px Georgia';
    ctx.fillText('Pescado', 101, 260);
    ctx.fillText('Hoy', 173, 407);
    ctx.fillText('Mañana', 173, 588);
    ctx.fillRect(96, 180, 820, 3);
    ctx.fillRect(96, 641, 820, 3);
    ctx.strokeStyle = '#342216';
    ctx.lineWidth = 14;
    strokes.forEach((u, i) => {
      const a = 684 + 90 * (i % 2),
        b = 320 + 181 * Math.floor(i / 2);
      ctx.beginPath();
      ctx.moveTo(a + 19, b);
      ctx.lineTo(a + 19 * (1 - u), b + 97 * u);
      ctx.stroke();
    });
    map.needsUpdate = true;
    return ink;
  };
}

export function camp(scene, extra) {
  const build = shelter(scene, extra),
    rain = weather(scene),
    cook = fire(scene),
    write = ledger(scene);
  const stores = group(scene);
  const supply = new Model();
  for (let j = 0; j < 19; j++) {
    const x = (j % 2 ? 1 : -1) * (9.2 + (j % 4)),
      z = 0.6 + j * 0.29;
    supply.block(0x834822, x, 0.71, z, 0.79, 0.71, 0.66);
    for (const s of [-1, 1]) supply.block(0x492812, x + s * 0.23, 0.71, z, 0.052, 0.742, 0.692);
  }
  stores.add(supply.mesh());
  const tents = [];
  for (let j = 0; j < 8; j++) {
    const x = (j % 2 ? 1 : -1) * (8.2 + 4.5 * (j % 4 > 1 ? 1 : 0)),
      z = 9 + Math.floor(j / 4) * 5;
    const hut = group(scene, x, 0.35, z);
    const model = new Model();
    for (const side of [-1, 1]) {
      const base = side * 1.76;
      model.quad(
        j % 2 ? 0xae8553 : 0xe3be84,
        [-1.95, 0, base],
        [1.95, 0, base],
        [1.95, 2.43, 0],
        [-1.95, 2.43, 0],
      );
      model.pole(0x694325, v(side * 1.84, 0, 0), v(side * 1.84, 2.65, 0), 0.069);
    }
    hut.add(model.mesh());
    softShadow(hut, 3.7);
    lamp(hut, 0xff8b23, 6, 3, 1.6, 0.52, 0.54);
    tents.push(hut);
  }
  const crew = Array.from({ length: 17 }, (_, j) => extra(scene, j, false, j % 3 === 1 ? 'wood' : ''));
  const family = Array.from({ length: 6 }, (_, j) => extra(scene, j, true, j === 2 ? 'fish' : ''));
  return (t, eye) => {
    stores.visible = t >= 150;
    tents.forEach((h, i) => (h.visible = t > 151 + 12 * i));
    crew.forEach((pose, j) => {
      const s = j % 2 ? 1 : -1,
        loaded = j % 3 === 1;
      const x = s * (4.16 + (j % 6) * 1.02);
      if (j === 2 && t >= 50 && t < 56) {
        const angle = (1 - ramp(t, 50, 55)) * 1.53;
        const target = (beachPoint) =>
          v(-2.3 - sin(angle) * beachPoint, 0.35 + Math.max(0.68, cos(angle) * beachPoint), 1.8);
        pose(t, -2.72 - 1.48 * sin(angle), 0.35, 1.91, 1.8, {
          hands: [target(1.38), target(1.58)],
          grip: true,
          crouch: 0.265 * sin(angle),
          lean: 0.91 * sin(angle),
          down: -0.42 * cos(angle),
        });
      } else if (t < 55) {
        const z = -3 + (t - 42 - j * 0.91) * 1.12;
        pose(t, x, floor(z), z, 0.06, {
          walk: 1,
          lean: 0.11,
          visible: t >= 44 && z >= -3 && z < 8 && !loaded,
        });
      } else if (t < 150) {
        const prayer = ramp(t, 56 + j * 0.16, 59 + j * 0.16) * (1 - ramp(t, 72 + j * 0.13, 75 + j * 0.13));
        const z = 1.1 + (j % 4) * 1.26;
        const hands =
          j % 4 === 0
            ? [
                [0, 1.27, 0.25, prayer],
                [0.046, 1.29, 0.25, prayer],
              ]
            : j % 4 === 3
              ? [[-0.07, 1.32, 0.22, prayer]]
              : [];
        pose(t, x, 0.35, z, -s * 1.54 + (z - 1.6) * s * -0.16, {
          visible: t < 79 && !loaded,
          turn: 0.23 * sin(j + t * 0.68),
          down: prayer * (j % 3 ? 0.34 : -0.26),
          lean: prayer * 0.08,
          hands,
        });
      } else if (t >= 251) {
        const byFire = j === 3 || j === 6;
        const z = byFire ? 13.48 : 4.1 + j * 0.69;
        pose(t, byFire ? s * 1.65 : s * (5.45 + (j % 4) * 1.5), 0.35, z, -s * 1.66, {
          visible: !loaded,
          turn: 0.31 * cos(t * 0.92 + j),
          down: byFire ? 0.36 : 0.11,
          lean: byFire ? 0.18 : 0,
          body: !byFire && j % 2 ? 'talk' : 'idle',
          hands: byFire
            ? [
                [-0.12, 0.95 + 0.09 * sin(t), 0.49],
                [0.14, 1 + 0.06 * cos(t), 0.48],
              ]
            : [],
        });
      } else if (j === 0 && t >= 240) {
        pose(t, -0.72, 0.35, 17 - (t - 240) * 0.94, PI, { walk: 1, lean: 0.16, down: 0.22 });
      } else {
        const z =
          j === 4 && t >= 160 && t < 165 ? 3.85 + (t - 160) * 1.16 : -1 + ((t - 150 + j * 3.37) % 17) * 1.13;
        pose(t, t >= 160 && t < 165 && j === 4 ? -5.54 : x, floor(z), z, 0.015, {
          visible:
            !(t >= 160 && t < 165 && x < 0 && j !== 4) &&
            z < (t < 169 ? 17 : 8) &&
            t < 245 &&
            !(t >= 169 && Math.abs(x) < 5.9),
          walk: 1,
          lean: t > 206 ? 0.29 : 0.08,
          down: t > 206 ? 0.34 : 0.02,
          track: loaded ? 'porter' + j : null,
        });
      }
    });
    family.forEach((pose, j) => {
      const approach = ramp(t, 82 + j * 0.31, 89 + j * 0.31);
      const u = j === 2 ? ramp(t, 131, 142) : 0;
      const walk = (approach > 0 && approach < 1) || (u > 0 && u < 1);
      const watch = ramp(t, 85 + j * 0.51, 86 + j * 0.51);
      const turn = j === 0 ? -0.38 + 0.56 * watch : 0.45 * cos(j + t * 0.83) + 0.29 * watch;
      const x = -5.51 - j * 1.05 + (j % 2 ? -0.03 : -0.36) + u * 5.1;
      const z = 5.02 + j * 0.86 - (j % 2 ? 0.56 : 0) + (1 - approach) * 2.1 - u * 2.07;
      pose(t, x, 0.35, z, 2.37 + 0.18 * sin(j) + (1 - approach) * 0.24 - 0.42 * u, {
        visible: t >= 81 && t < 150,
        walk: walk ? 1 : 0,
        stride: u > 0 ? 0.63 : 0.45,
        rate: walk ? 0.59 : 1,
        body: walk ? 'walk' : j === 1 && t > 131 && t < 134 ? 'point' : 'idle',
        turn,
        down: 0.23 * (1 - watch) - 0.11 * watch,
        lean: j === 2 ? -0.05 : 0.05,
        track: j === 2 ? 'second-basket' : null,
      });
    });
    cook(t);
    rain(t, eye);
    write(t);
    return { ...build(t), tents: tents.filter((h) => h.visible).length };
  };
}
