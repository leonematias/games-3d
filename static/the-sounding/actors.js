import * as T from 'three';
import { loadDigitalActor } from 'lab/actors/actor.js';
import { beat, hold } from 'lab/actors/articulation.mjs';
import { tailor } from 'lab/takes/wardrobe.js';
import { groom } from 'lab/takes/groom.js';
import { group, mesh, metal, v, ball, softShadow } from 'lab/features/effects.js';
import { floor, fishBasket, ramp, spar } from './common.js';

const { sin, cos, PI } = Math;

async function performer(scene, role, id) {
  const young = role === 'Inés',
    local = role === 'Fisher',
    style = young ? 'Lookout' : 'Captain';
  const actor = await loadDigitalActor(id, { finish: 'north' });
  const base = group(scene);
  base.add(actor.root);
  softShadow(base, 0.74);
  const head = actor.root.getObjectByName('cinematic_portrait');
  const cuff = local ? () => {} : tailor(actor, style, base, 'right');
  const hair = groom(actor, local ? 'Lookout' : style);
  actor.root.traverse((o) => {
    // Finger meshes have separate bind-pose bounds below the prayer close-up.
    if (o.isSkinnedMesh) o.frustumCulled = false;
    if (o.name === 'shirt_loose') o.material.color.set(young ? 0xeed5a9 : 0x214864);
    if (o.name === 'bandana') o.material.color.set(0xa71e15);
    if (o.name === 'scarf') o.material.color.set(0x852e19);
    if (!local || !o.isMesh) return;
    if (/^(armor_|utility_|medkit_|helmet_|energy_)/.test(o.name)) o.visible = false;
    if (/^(shirt_long|pants_long|gloves|combat_boots)/.test(o.name)) {
      o.material.map = null;
      o.material.color.set(o.name === 'shirt_long' ? 0xa05331 : o.name === 'gloves' ? 0x925733 : 0x583328);
    }
  });
  if (local) {
    // A draped working garment and tied hair on a private copy of the portrait rig.
    const dress = mesh(
      actor.root,
      new T.CylinderGeometry(0.152, 0.32, 0.72, 28),
      metal(0x95411d, 0.97, 0),
      0,
      0.667,
      0,
    );
    dress.scale.z = 0.85;
    for (const [y, r, c] of [
      [0.961, 0.18, 0x51241a],
      [0.38, 0.311, 0xe7b863],
      [0.44, 0.296, 0x582c1d],
    ]) {
      mesh(actor.root, new T.CylinderGeometry(r, r + 0.006, 0.035, 28), metal(c, 0.9, 0), 0, y, 0.031).scale.z =
        0.88;
    }
    const locks = ball(head, metal(0x291b17, 0.93, 0), 77, 0, -45, -161);
    locks.scale.set(1.09, 1.93, 0.68);
    for (let j = 0; j < 6; j++)
      ball(head, metal(0x231510, 0.93, 0), 39 - j * 2, 9 * cos(j * 3), -164 - 31 * j, -175);
    dress.position.z = 0.031;
    for (let j = -7; j <= 7; j++) {
      ball(
        actor.root,
        metal(j % 2 ? 0x4d2714 : 0xe5c582),
        0.015,
        j * 0.018,
        1.269 + 0.0014 * j * j,
        0.154 - 0.001 * j * j,
      );
    }
  }
  return (t, line, pose) => {
    base.visible = !!pose;
    if (!pose) return;
    const { x, z, yaw = 0, walk = 0, reach = [], look = 0, down = 0, lean = 0, emotion = 'resolve' } = pose;
    base.position.set(x, floor(z), z);
    const contacts = {};
    for (const [i, side] of ['right', 'left'].entries()) {
      const mark = reach[i];
      if (!mark) continue;
      contacts[side] = {
        goal: base.localToWorld(v(...mark.slice(0, 3))),
        pole: base.localToWorld(v((i ? 1 : -1) * cos(yaw), 0.83, (i ? -1 : 1) * sin(yaw))),
        weight: mark[3] ?? 1,
      };
    }
    const n = line?.speaker === role ? (t - line.onset) * 25 : -1;
    const jaw =
      n < 0 ? 0 : T.MathUtils.lerp(line.jaw?.[Math.floor(n)] ?? 0, line.jaw?.[Math.ceil(n)] ?? 0, n % 1);
    const mouth = { jaw, round: jaw * 0.38, teeth: 0.36, spread: jaw * 0.39, tongue: jaw * 0.14, seal: 0 };
    const result = actor.pose(t, {
      directed: true,
      body: walk ? 'walk' : 'talk',
      yaw,
      emotion,
      amount: 0.85,
      gaze: look,
      headYaw: look * 0.68,
      lift: -down,
      lean,
      headPitch: 0.46 * down - 0.56 * lean + 0.056 * jaw * sin(4 * t),
      turnFollow: look,
      tilt: 0.032 * sin(t * 0.86 + x),
      blinkWeight: beat((t + role.length) % 4.43, 2.7, 0.065, 0.115),
      mouth,
      voice: jaw,
      gesture: jaw,
      clipWeight: walk || 0.48 * jaw,
      hideHeadwear: !young,
      contacts,
    });
    cuff();
    hair(t);
    return {
      head: head.getWorldPosition(v()),
      right: actor.sockets.right.getWorldPosition(v()),
      left: actor.sockets.left.getWorldPosition(v()),
      jaw,
      feet: actor.sockets.leftFoot.getWorldPosition(v()),
    };
  };
}

export async function cast(scene) {
  const [ines, pilot, fisher] = await Promise.all([
    performer(scene, 'Inés', 'sailor-ewa'),
    performer(scene, 'Esteban', 'farmer-aldous'),
    performer(scene, 'Fisher', 'field-medic-noor'),
  ]);
  const basket = fishBasket(scene);
  const haul = group(scene);
  const lineToHand = spar(haul, [0, 0, 0], [1, 0, 0], 0.026, 0xe5bd73);
  const lineToFloor = spar(haul, [0, 0, 0], [1, 0, 0], 0.026, 0xe5bd73);
  return (t, line, site) => {
    let a, b, c;
    const walk = ramp(t, 44, 51),
      prayer = hold(t, 54, 70, 2.2);
    if (t >= 44 && t < 81) {
      const z = -3.2 + 5.24 * walk;
      a = {
        x: -0.67,
        z,
        yaw: 0.23,
        walk: walk < 1 ? 1 : 0,
        look: 0.53 * hold(t, 47, 54, 1),
        down: 0.8 * beat(t, 47, 1, 2) + 0.67 * hold(t, 68, 74, 0.9),
        emotion: 'relief',
      };
      b = {
        x: 0.78,
        z: z - 0.31,
        yaw: -0.14,
        walk: walk < 1 ? 1 : 0,
        emotion: 'relief',
        down: -0.78 * hold(t, 55, 67, 1.4) + 0.79 * hold(t, 68, 74, 1),
        reach: [
          [-0.42, 1.38 + 0.26 * sin(t * 0.42), 0.33, prayer],
          [0.46, 1.38 + 0.26 * sin(t * 0.42), 0.33, prayer],
        ],
      };
    }
    const approach = ramp(t, 108, 118),
      give = ramp(t, 119, 127),
      depart = ramp(t, 134, 145);
    basket.visible = t >= 81 && t < 150;
    basket.position.set(
      -0.94 + 0.94 * ramp(t, 112, 119) - 1.33 * (1 - ramp(t, 81, 90)) + give * 0.185,
      1.53 + 0.075 * sin(t * 2) - 0.198 * beat(t, 126, 0.6, 0.97),
      4.12,
    );
    if (t >= 81 && t < 150) {
      const stop = hold(t, 97, 110, 0.92),
        signal = hold(t, 129, 139, 1.1);
      const l = -1.48 + 0.82 * ramp(t, 111, 118) - 3.94 * depart - 1.33 * (1 - ramp(t, 81, 90));
      const rx = 3.86 - 3.17 * approach;
      const right = basket.position.x - l - 0.238,
        left = basket.position.x - rx + 0.238,
        high = basket.position.y - 0.4;
      a = {
        x: rx,
        z: 4.12,
        yaw: -1.43,
        walk: approach > 0 && approach < 1 ? 1 : 0,
        down: 0.56 * hold(t, 117, 134, 1.1) - 0.74 * ramp(t, 145, 149),
        emotion: t < 120 ? 'doubt' : 'relief',
        lean: 0.14 * beat(t, 126, 0.67, 1.2),
        reach: [
          [left, high, -0.23, hold(t, 116, 151, 1.5)],
          [left, high, 0.23, hold(t, 116, 151, 1.5)],
        ],
      };
      b = {
        x: 4.86 - 1.4 * ramp(t, 94, 102),
        z: 3.1,
        yaw: -1.1,
        walk: hold(t, 94, 102, 0.4),
        down: -0.87 * ramp(t, 144, 148),
      };
      c = {
        x: l,
        z: 4.12 + depart * 1.4,
        yaw: 1.47 - 2.77 * ramp(t, 131, 135),
        walk: (depart > 0 && depart < 1) || t < 90 ? 0.72 : 0,
        down: 0.55 * hold(t, 81, 90, 1) + 0.49 * hold(t, 117, 126, 1),
        emotion: t < 115 ? 'resolve' : 'relief',
        reach: [
          [right, high, 0.21, 1 - ramp(t, 121, 125)],
          [right, high, -0.21, 1 - ramp(t, 121, 125)],
        ],
      };
      if (stop > 0) c.reach[1] = [0.48, 1.69 - 0.39 * ramp(t, 104, 106), -0.12, stop];
      if (signal > 0) c.reach[1] = [-0.38, 1.76 + 0.19 * sin(t * 4), 0.12, signal];
    }
    if (t >= 150 && t < 169) {
      const z = 1.2 + (t - 150) * 0.92;
      a = { x: -1.6, z, walk: 1, lean: 0.18 };
      b = { x: 1.3, z: z + 0.37, walk: 1, look: -0.82, reach: [[0.17, 1.59, 0.64, hold(t, 152, 158, 1)]] };
    }
    haul.visible = t >= 214 && t < 241;
    if (t >= 169 && t < 251) {
      const strain = hold(t, 217, 241, 1.4),
        heave = strain * (0.5 + 0.5 * sin(t * 2.47));
      const raise = hold(t, 188, 207, 2),
        hands = 0.79 + heave * 0.49;
      a = {
        x: 2.89,
        z: 12.23 + 0.46 * heave,
        yaw: -2.42,
        lean: strain * 0.27 - 0.27 * heave,
        down: -0.71 * hold(t, 195, 222, 1.3) + 0.59 * strain,
        emotion: t > 206 && t < 228 ? 'fear' : 'resolve',
        reach: strain
          ? [
              [0.01, hands + 0.1, -0.28, strain],
              [-0.34, hands, -0.32, strain],
            ]
          : [
              [-0.35, 1.86, -0.29, raise],
              [-0.47, 1.78, -0.21, raise],
            ],
      };
      b = {
        x: -1.79,
        z: 11.72,
        yaw: -2.9,
        down: -0.88 * hold(t, 181, 238, 1.2),
        reach: [
          [0.06, 1.73, -0.38, 0.82],
          [-0.21, 1.56, -0.43, 0.89],
        ],
      };
      if (t >= 241)
        b = {
          x: -2.89,
          z: 11.97,
          yaw: 0.42,
          look: 0.76,
          emotion: 'relief',
          reach: [[-0.42, 1.68, 0.21, hold(t, 245, 251, 1)]],
        };
    }
    if (t >= 251 && t < 269) {
      a = {
        x: -0.93,
        z: 12.42,
        yaw: 0.94,
        down: 0.75,
        emotion: 'relief',
        reach: [
          [0.3, 0.98, 0.4],
          [0.41, 1.08, 0.15],
        ],
      };
      b = { x: 0.95, z: 12.43, yaw: -0.95, down: 0.72, emotion: 'relief' };
    }
    if (t >= 269) a = { x: 4.2, z: 7.16, yaw: 0.48, down: 0.93 - 0.83 * ramp(t, 281, 284), emotion: 'doubt' };
    const A = ines(t, line, a),
      B = pilot(t, line, b),
      C = fisher(t, line, c);
    if (haul.visible) {
      lineToHand(site.corner, A.left);
      lineToFloor(A.left, v(3.48, 0.39, 13.02));
    }
    return { A, B, C, basket: basket.position.clone() };
  };
}
