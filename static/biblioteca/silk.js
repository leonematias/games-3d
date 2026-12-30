import * as T from 'three';
import { builder, group, sides } from './kit.js';

// A ribbed ram-air wing. Each cell shares its edge with the next suspension line.
export function silk(player, m) {
  const rig = group(player.root),
    canopy = group(rig, 0, 1.4, 0);
  canopy.visible = false;
  const v = [],
    colors = [],
    idx = [],
    lines = builder(canopy, m);
  const point = (u, t, face) => {
    const x = u * 7.6 - 3.8,
      k = Math.sin(u * 12 * Math.PI) ** 2;
    return [
      x,
      5.35 -
        x * x * 0.084 +
        0.24 * Math.sin(t * Math.PI) +
        face * (0.04 + 0.21 * k) * Math.sin(0.32 + t * 2.7),
      2.74 * (t - 0.5),
    ];
  };
  for (const face of sides)
    for (let i = 0; i < 12; i++) {
      const col = new T.Color([1, 2, 9, 10].includes(i) ? 0xf66b27 : 0xffebce);
      for (let j = 0; j <= 8; j++)
        for (let k = 0; k <= 6; k++) {
          let u = (i + k / 6) / 12,
            at = v.length / 3;
          v.push(...point(u, j / 8, face));
          const d = 0.78 + 0.22 * Math.sin((k * Math.PI) / 6);
          colors.push(col.r * d, col.g * d, col.b * d);
          if (k && j) idx.push(at - 8, at - 7, at, at - 8, at, at - 1);
        }
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(idx);
  canopy.add(new T.Mesh(geo, new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true })));
  for (let i = 0; i <= 12; i++)
    for (const t of [0.13, 0.82]) {
      const x = i < 6 ? -0.24 : 0.24;
      lines.beam('plain', 0x50493e, [x, 0.04, 0], point(i / 12, t, -1), 0.014, 'pin');
    }
  lines.flush();
  // Aim in the parent frame as in Skybreak, so the pose follows the player's heading.
  const limbs = [];
  for (const [side, x] of [
    ['Left', 1],
    ['Right', -1],
  ]) {
    for (const [name, direction] of [
      ['Arm', [x, 0.49, 0.1]],
      ['ForeArm', [-x * 0.33, 1, 0.45]],
      ['UpLeg', [x * 0.12, -1, 0.7]],
      ['Leg', [0, -1, -0.59]],
    ]) {
      const bone = player.body.getObjectByName('mixamorig' + side + name);
      if (bone) limbs.push({ bone, direction: new T.Vector3(...direction).normalize() });
    }
  }
  return function pose(t, turn) {
    rig.rotation.y = player.body.rotation.y;
    canopy.visible = t > 0;
    canopy.scale.set(0.055 + 0.945 * t, 0.54 + 0.46 * t, 0.18 + 0.82 * t);
    canopy.rotation.z = -turn * 0.14;
    for (const { bone, direction } of limbs) {
      const aim = direction
        .clone()
        .applyQuaternion(player.body.quaternion)
        .applyQuaternion(bone.parent.getWorldQuaternion(new T.Quaternion()).invert());
      const from = bone.children[0].position.clone().normalize().applyQuaternion(bone.quaternion);
      bone.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(from, aim));
    }
  };
}

export function hangar(ship, m) {
  const g = group(ship),
    b = builder(g, m);
  b.box('plain', 0x524941, 0, -0.12, -14, 7, 0.26, 20);
  for (const s of sides) {
    b.box('plain', 0x948775, s * 3.5, 2, -10, 0.18, 4, 12);
    b.box('metal', 0x3c4146, s * 3.45, 0.54, -20, 0.09, 1.08, 8);
    b.box('lit', 0xffb76a, s * 3.41, 1.11, -20, 0.064, 0.043, 8);
    for (let i = 0; i < 19; i++) {
      b.box('metal', 0x282a2b, 0, 0.02, -4.9 - i, 6.9, 0.02, 0.053);
      b.box('plain', 0xf9b451, s * 2.9, 0.023, -5 - i, 0.21, 0.018, 0.76);
      if (i % 3 === 0) b.box('lit', 0xffb762, s * 3.34, 0.37, -5 - i, 0.07, 0.07, 1.2);
    }
    for (let j = 0; j < 4; j++) {
      b.box('metal', 0x514b45, s * 3.32, 2, -6 - j * 3, 0.28, 4, 0.28);
      b.box('lit', 0xffdf9c, 0, 3.91, -6 - j * 3, 2.6, 0.08, 0.16);
    }
  }
  b.box('plain', 0x5b5043, 0, 4, -10, 7, 0.14, 12);
  b.box('plain', 0x5b5043, 0, 2, -4, 7, 4, 0.2);
  b.box('metal', 0x34343a, -2.89, 0.96, -13, 0.83, 1.9, 1.9);
  b.box('plain', 0xe26d26, -2.31, 1.18, -13, 0.46, 0.75, 0.62);
  for (const s of sides) b.box('plain', 0x262734, -2.066, 1.18, -13 + s * 0.18, 0.04, 0.78, 0.069);
  b.flush();
}
