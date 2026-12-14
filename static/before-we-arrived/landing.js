import * as T from 'three';
import { box, cyl, decal, group, lit, metal, model, pi, tube, panel, batchBoxes } from './model.js';
import { scout, excavator, hauler, ramp, ease } from './machines.js';

function lander(parent, id) {
  const shell = group(parent, 0, 0, 0);
  const frame = 0x49484a,
    ivory = 0xe1d9c5;
  cyl(shell, frame, 0, 1.22, 0, 3.18, 0.46);
  for (const s of [-1, 1]) {
    box(shell, ivory, s * 2.11, 2.99, 0, 1.31, 3.13, 3.68);
    box(shell, frame, s * 1.46, 3.03, 1.91, 0.19, 3.19, 0.28);
    box(shell, lit(0xffbb62, 3), s * 1.68, 4.16, 1.88, 0.19, 0.29, 0.13);
    for (let i = 0; i < 6; i++) box(shell, frame, s * 2.26, 2.15 + i * 0.11, 1.86, 0.68, 0.05, 0.062);
  }
  box(shell, frame, 0, 3, -1.73, 3, 3.08, 0.3);
  cyl(shell, ivory, 0, 5.16, 0, 2.01, 1.37, 'y', 3.26);
  cyl(shell, frame, 0, 4.512, 0, 3.28, 0.188);
  cyl(shell, frame, 0, 5.907, 0, 2.016, 0.164);
  cyl(shell, ivory, 0, 6.075, 0, 1.47, 0.25);
  cyl(shell, frame, 0, 6.46, 0, 0.135, 0.71);
  cyl(shell, ivory, 0, 6.94, 0, 0.81, 0.4, 'y', 0.12);
  for (let i = 0; i < 4; i++) {
    const leg = group(shell, 0, 0, 0);
    leg.rotation.y = ((i + 0.5) * pi) / 2;
    cyl(leg, frame, 0, 0.09, 4.415, 0.48, 0.18);
    for (const s of [-1, 1]) tube(leg, frame, 0.083, [s * 0.48, 1.28, 2.87], [0, 0.13, 4.42]);
    tube(leg, ivory, 0.122, [0, 2.88, 2.68], [0, 0.13, 4.42]);
    tube(leg, frame, 0.151, [0, 2.88, 2.68], [0, 1.67, 3.45]);
    cyl(leg, frame, 0, 0.954, 2, 0.194, 0.778, 'y', 0.468);
  }
  for (let i = 0; i < 16; i++) {
    const bay = group(shell, 0, 0, 0);
    bay.rotation.y = (i * pi) / 8;
    box(bay, frame, 0, 5.23, 2.576, 0.027, 1.81, 0.038).rotation.x = -0.74;
    cyl(bay, frame, 0, 5.956, 1.89, 0.037, 0.11);
  }
  const gate = group(shell, 0, 1.45, 1.94);
  box(gate, frame, 0, -0.076, 2.93, 2.67, 0.152, 5.86);
  for (let i = 0; i < 29; i++) box(gate, 0x928879, 0, 0.01, 0.1 + i * 0.2, 2.52, 0.02, 0.075);
  for (const s of [-1, 1]) box(gate, ivory, s * 1.314, 0.035, 2.93, 0.068, 0.113, 5.86);
  batchBoxes(gate);
  decal(shell, id, 2.18, 3.432, 1.852, 0.742, 0.51);
  return { shell, gate };
}

function plumes(root, lander) {
  const vapor = new T.MeshBasicMaterial({
    color: 0xffb674,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const jets = group(lander, 0, 0.62, 0);
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) * pi) / 2;
    const j = group(jets, 2 * Math.sin(a), 0, 2 * Math.cos(a));
    for (let n = 0; n < 4; n++) cyl(j, vapor, 0, -1 - n * 0.41, 0, 0.252, 2 + n * 0.82, 'y', 0.36 + n * 0.17);
  }
  // Soft radial falloff across each expanding billow.
  const data = new Uint8Array(64 * 64 * 4);
  for (let j = 0; j < 4096; j++) {
    const d = Math.hypot((j % 64) - 31.5, Math.floor(j / 64) - 31.5);
    data.set([255, 255, 255, 255 * Math.max(0, 1 - d / 32) ** 2], j * 4);
  }
  const map = new T.DataTexture(data, 64, 64);
  map.needsUpdate = true;
  const dustMat = new T.SpriteMaterial({ map, color: 0xf6ae77, transparent: true, depthWrite: false });
  const clouds = Array.from({ length: 94 }, () => {
    const puff = new T.Sprite(dustMat);
    root.add(puff);
    return puff;
  });
  return (t, alt) => {
    jets.visible = t < 348;
    jets.scale.y = Math.min(1, (alt + 0.58) / 4.5) * (0.92 + 0.08 * Math.sin(39 * t));
    vapor.opacity = 0.31 + 0.05 * Math.sin(84 * t);
    dustMat.opacity = 0.54 * ease(t, 338, 347) * (1 - ease(t, 348, 354));
    for (const [i, puff] of clouds.entries()) {
      puff.visible = dustMat.opacity > 0.001;
      const age = ((t - 330) * 0.32 + i * 0.618) % 1,
        r = 1.9 + age * 11 + Math.max(0, t - 348) * 1.8;
      puff.position.set(Math.cos(i * 2.4) * r, 0.32 + age * 0.66, Math.sin(i * 2.4) * r);
      puff.scale.set(5 + age * 9, 1 + age * 4, 1);
    }
  };
}

export function expedition(scene, light, sky, land) {
  const pad = lander(scene, '01');
  const exhaust = plumes(scene, pad.shell);
  const yard = group(scene, 0, 0, 0);
  for (let i = 0; i < 2; i++) {
    const extra = lander(yard, i ? '02' : '03');
    extra.shell.position.set(i ? 26 : -26, 0, -26);
    extra.shell.scale.setScalar(0.82);
    extra.gate.rotation.x = 0.25;
  }
  for (let i = 0; i < 7; i++) {
    panel(yard, -12.4 + 3.45 * i, 1.1, -15).rotation.x = 0.65;
    box(yard, 0x655446, -12.4 + 3.45 * i, 0.54, -15, 0.14, 1.07, 0.14);
  }
  batchBoxes(yard);
  const rover = scout(scene),
    ex = excavator(scene),
    truck = hauler(scene);
  const survey = group(scene, 0, 0, 0);
  for (const x of [0, 10])
    for (const z of [-12.5, 12.5]) {
      cyl(survey, 0xe6dfc7, x, 0.6, z, 0.042, 1.2);
      cyl(survey, lit(0xff9539, 2), x, 1.17, z, 0.071, 0.19);
    }
  // Lower strips as the cut advances. Leave tracks and the graded bottom visible.
  const cut = new T.PlaneGeometry(10, 25, 48, 112);
  cut.rotateX(-Math.PI / 2);
  const points = cut.attributes.position;
  const shades = [];
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      z = points.getZ(i);
    const brightness =
      0.84 + 0.08 * Math.sin(22 * z) + 0.065 * Math.sin(i * 3.35) + 0.05 * Math.sin(6 * x + 3 * z);
    shades.push(0.327 * brightness, 0.133 * brightness, 0.078 * brightness);
  }
  cut.setAttribute('color', new T.Float32BufferAttribute(shades, 3));
  const soil = land.clone();
  soil.onBeforeCompile = land.onBeforeCompile;
  const bottom = model(survey, cut, soil, 5, 0, 0);
  bottom.castShadow = false;
  function excavate(progress) {
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i),
        z = points.getZ(i);
      const row = (z + 12.5) / 25;
      const pass = ease(progress, 0.68 * row, 0.68 * row + 0.32);
      const firstBite = 0.32 * Math.exp(-((x + 3) ** 2 + z * z) * 0.9) * ramp(progress, 0, 0.02) * (1 - pass);
      points.setY(i, -0.012 - 1.988 * pass - firstBite + 0.024 * Math.sin(21 * z + 0.42 * x));
    }
    points.needsUpdate = true;
    cut.computeVertexNormals();
  }
  const heap = group(survey, -13, 0, -5);
  for (let i = -3; i <= 3; i++) {
    const pile = model(
      heap,
      new T.IcosahedronGeometry(1, 1),
      0x8b583d,
      0.15 * Math.cos(i * 5),
      -0.33,
      i * 0.235,
    );
    pile.scale.set(0.88 + 0.12 * Math.sin(i), 1 + 0.23 * Math.cos(i * 7), 0.47);
  }
  // Break up the graded patch with drill cuttings and partially buried stones.
  const stones = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), metal(0x71513e, 0.97, 0), 1620);
  const pebble = new T.Object3D();
  for (let i = 0; i < stones.count; i++) {
    const x = Math.sin(37 * i) * 12,
      z = Math.sin(i * 1.37) * 12;
    const radius = 0.017 + 0.16 * Math.abs(Math.sin(i * 8.5)) ** 10;
    pebble.position.set(x, -0.01, z);
    pebble.rotation.set(i, i * 4, 0);
    pebble.scale.set(radius, 0.62 * radius, 0.95 * radius);
    pebble.updateMatrix();
    stones.setMatrixAt(i, pebble.matrix);
  }
  scene.add(stones);
  stones.castShadow = stones.receiveShadow = true;
  const tailings = model(scene, new T.TorusGeometry(0.2, 0.076, 9, 32), 0x633d2a, 1.56, 0.006, 0);
  tailings.rotation.x = pi / 2;
  // Paired wheel prints follow the scout off the ramp.
  const prints = new T.InstancedMesh(new T.BoxGeometry(0.248, 0.008, 0.078), metal(0x72422d, 0.96, 0), 140);
  for (let j = 0; j < 140; j++) {
    pebble.position.set(j % 2 ? 0.72 : -0.72, 0.005, 7.64 + 0.166 * Math.floor(j / 2));
    pebble.rotation.set(0, 0, 0);
    pebble.scale.setScalar(1);
    pebble.updateMatrix();
    prints.setMatrixAt(j, pebble.matrix);
  }
  prints.frustumCulled = false;
  scene.add(prints);
  const lead = group(survey, 0, 0, 0);
  tube(lead, 0x393228, 0.057, [-5, 0.1, -14], [-6, 0.1, -9], [-5.2, 0.12, -5], [-5, 1, -4.5]);
  box(lead, 0xe1d5bf, -5, 0.71, -4.5, 0.8, 1.42, 0.68);
  box(lead, lit(0x99ede4, 1.6), -5, 1.14, -4.15, 0.52, 0.071, 0.034);
  return (t) => {
    const work = t >= 390 && t < 480,
      landing = t < 390;
    yard.visible = survey.visible = ex.body.visible = truck.body.visible = work;
    pad.shell.visible = t < 480;
    const alt = 31 * Math.pow(1 - ramp(t, 329, 348), 2);
    pad.shell.position.set(work ? -14 : 0, alt, work ? -24 : 0);
    pad.gate.scale.z = 0.501 + 0.499 * ease(t, 356, 359);
    pad.gate.rotation.x = -pi / 2 + (pi / 2 + 0.25) * ease(t, 353, 359);
    exhaust(t, alt);
    rover.body.visible = t >= 329;
    rover.body.scale.setScalar(landing ? 0.91 : 1);
    const z = 0.14 + 11.8 * ease(t, 363, 378) + 7 * ease(t, 385, 390);
    prints.count = landing ? Math.max(0, 2 * Math.floor((z - 7.64) / 0.166)) : 0;
    const travel = -12 + 12 * ease(t, 479, 496);
    if (landing) {
      const y = 1.45 * (1 - ramp(z, 1.94, 7.62));
      rover.body.position.set(0, y + alt, z);
      rover.body.rotation.set(0, -pi / 2, -0.25 * (ease(z, 1.15, 2.7) - ease(z, 6.8, 8.45)), 'YXZ');
    } else {
      rover.body.rotation.set(0, 0, 0);
      if (work) rover.body.position.set(11.5, 0, -10);
      else rover.body.position.set(travel, 0, 0);
    }
    stones.visible = t >= 480;
    stones.position.x = t < 507 ? 0 : t < 523 ? -8 : 6;
    tailings.visible = (t > 499 && t < 507) || (t > 510 && t < 523) || t > 527;
    tailings.scale.setScalar(
      0.65 + 0.58 * ramp(t, t < 507 ? 498 : t < 523 ? 509 : 524, t < 507 ? 503 : t < 523 ? 513 : 534),
    );
    rover.drive(landing ? z : work ? 0 : travel);
    rover.head.rotation.y = landing ? -0.66 + 0.32 * Math.sin((t - 366) * 0.62) : 0.24 * Math.sin(t * 0.8);
    rover.drill.position.y =
      0.25 -
      0.985 * ease(t, 498, 503) +
      0.985 * ease(t, 504, 507) -
      0.58 * ease(t, 509, 513) +
      0.58 * ease(t, 518, 522) -
      1.39 * ease(t, 524, 537) +
      1.39 * ease(t, 539, 545);
    const turning =
      (t >= 498 && t < 507) || (t >= 509 && t < 513) || (t >= 518 && t < 522) || (t >= 524 && t < 546);
    rover.drill.rotation.y = turning ? t * 6 : t >= 513 && t < 518 ? 0.048 * Math.sin(22 * t) : 0;
    // One complete swing every twelve seconds, then a fixed-camera time lapse.
    const fast = ramp(t, 448, 466);
    const stroke = t < 404 ? 0 : t < 448 ? t - 404 : 44 + 100 * fast;
    const progress = work ? 0.036 * ease(t, 404, 448) + 0.964 * fast : 0;
    const exX = -1.87 - 9 * (1 - ease(t, 394, 404)) - 2.85 * ease(t, 466, 472);
    const exZ = fast * 10.15 - 14.65 * ease(t, 466, 472);
    ex.body.position.set(exX, 0, exZ);
    ex.body.rotation.y = (pi / 2) * ease(t, 465, 466);
    ex.drive(exX + exZ);
    ex.dig(stroke, 0.27 * ramp(progress, 0, 0.02) + 1.32 * fast);
    truck.body.position.set(
      -2.36 - 13 * ease(t, 466, 471) - 9 * (1 - ease(t, 404, 411)),
      0,
      4.12 + fast * 10.15,
    );
    truck.drive(truck.body.position.x + truck.body.position.z);
    truck.pile.scale.y = 0.2 + 0.81 * ramp(t, 412, 449);
    if (work) excavate(progress);
    heap.scale.set(0.35 + progress * 4, progress * 3 + 0.12, 1 + progress * 6);
    const dusk = ease(t, 462, 478) * (1 - ease(t, 478, 480));
    light.position.set(
      t >= 480 ? 21 : 34 - 63 * fast,
      14 + 32 * Math.sin(fast * pi) - 11 * dusk,
      t >= 480 ? 33 : -41,
    );
    light.intensity = 3.8 - 2.4 * dusk;
    sky.uniforms.dusk.value = dusk;
  };
}
