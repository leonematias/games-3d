// A stride in model metres. The foot moves at constant belt speed while loaded.
// Swing curves share the endpoint slopes so a seek across phase zero is continuous.
import { Vector3, Quaternion, MathUtils } from 'three';
const X = new Vector3(1, 0, 0),
  Y = new Vector3(0, 1, 0),
  Z = new Vector3(0, 0, 1),
  tau = 2 * Math.PI;
const { sin, cos, sqrt, min, max, abs } = Math;
const smooth = MathUtils.smoothstep;
function hermite(a, b, da, db, t) {
  return a + (b - a) * t * t * (3 - 2 * t) + t * (1 - t) * ((1 - t) * da - t * db);
}

export function leg(bone, side) {
  const thigh = bone(side + 'UpLeg'),
    shin = bone(side + 'Leg'),
    foot = bone(side + 'Foot'),
    toes = bone(side + 'ToeBase');
  const upper = shin.position.length(),
    lower = foot.position.length();
  const bind = (j) => j.getWorldQuaternion(new Quaternion());
  const up = bind(thigh),
    lo = bind(shin),
    ankle = bind(foot),
    toe = bind(toes);
  const upDir = shin.position.clone().normalize().applyQuaternion(up);
  const loDir = foot.position.clone().normalize().applyQuaternion(lo);
  const sole = (upper + lower) * 0.098;
  const hip = new Vector3(),
    target = new Vector3(),
    knee = new Vector3(),
    axis = new Vector3(),
    pole = new Vector3();
  const q = new Quaternion(),
    parent = new Quaternion(),
    world = new Quaternion();
  const sign = side === 'Left' ? 1 : -1;
  let pitch, roll, clearance;
  function place(phase, hips, length, stride, spread, running, brisk) {
    const p = phase,
      stance = brisk ? 0.533 : 0.6,
      swing = max(0, (p - stance) / (1 - stance));
    const heel = 1 - smooth(p, 0, 0.105) + smooth(p, 0.88, 1);
    const peak = brisk ? 0.59 : 0.645;
    const push = smooth(p, brisk ? 0.355 : 0.39, peak) * (1 - smooth(p, peak, 0.89));
    pitch = push * 0.78 - heel * 0.24;
    roll = push * 0.35;
    // Heel and ball pivots. Let the toes extend during push-off.
    const reach = stride * (brisk ? 0.455 : 0.49);
    let z =
      p <= stance
        ? reach - 2 * stride * p
        : hermite(
            reach - 2 * stance * stride,
            reach,
            -stride * 2 * (1 - stance),
            -stride * 2 * (1 - stance),
            swing,
          );
    clearance = length * (0.057 * sin(Math.PI * swing) ** 2 + 0.026 * sin(Math.PI * swing));
    if (running) {
      // A shorter support interval leaves a flight between contacts. Match
      // horizontal velocity at landing and release, then recover heel-first.
      const support = 0.24,
        start = stride * 0.169,
        speed = -2 * stride;
      const u = max(0, (p - support) / (1 - support));
      z =
        p < support
          ? start + speed * p
          : hermite(start + speed * support, start, speed * (1 - support), speed * (1 - support), u);
      // Gather the trailing heel earlier and keep the reaching foot under
      // the knee until the final part of the swing.
      z += stride * (0.084 * sin(Math.PI * u) + 0.043) * sin(tau * u);
      const drive = smooth(p, 0.09, 0.381) * (1 - smooth(p, 0.381, 0.85));
      pitch = drive * 1.14 - 0.095 * (1 - smooth(p, 0, 0.07) + smooth(p, 0.91, 1));
      roll = 0.44 * drive * (1 - smooth(p, 0.259, 0.5));
      clearance = length * sin(Math.PI * u) ** 2 * (0.303 + 0.153 * cos(Math.PI * u));
    }
    const toeLength = length * 0.16;
    const rise =
      pitch > 0 ? toeLength * sin(pitch) + length * 0.084 * sin(pitch - roll) : -length * 0.067 * sin(pitch);
    return plant(
      hips,
      sign * (spread + length * 0.02 * sin(Math.PI * swing) ** 2),
      sole * cos(pitch) + rise + clearance,
      z + length * 0.027 + toeLength * (1 - cos(pitch)) - sole * sin(pitch),
      pitch,
      roll,
      clearance,
    );
  }
  // Custom strides can supply an ankle target in the same model-space metres.
  function plant(hips, x, y, z, angle, toeBend, lift) {
    hip.copy(thigh.position).applyQuaternion(hips.quaternion).add(hips.position);
    target.set(x, y, z);
    pitch = angle;
    roll = toeBend;
    clearance = lift;
    // Constrain pelvis height before solving either leg, keeping a soft knee.
    const dx = target.x - hip.x,
      dz = target.z - hip.z;
    return target.y + sqrt(max(0, (upper + lower - 0.002) ** 2 - dx * dx - dz * dz)) - hip.y;
  }
  function correct(hips, delta) {
    // Reconcile the toe pivot approximation with this actor's skinned shoe.
    const shift = clearance - delta;
    if (abs(shift) < 0.0001) return false;
    target.y += shift;
    solve(hips, 0);
    return true;
  }
  function solve(hips, y) {
    hip.y += y;
    axis.subVectors(target, hip);
    const d = axis.length();
    axis.normalize();
    const along = (upper * upper - lower * lower + d * d) / (2 * d);
    pole.set(sign * 0.105, 0, 1);
    pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    knee
      .copy(hip)
      .addScaledVector(axis, along)
      .addScaledVector(pole, sqrt(max(0, upper * upper - along * along)));
    function orient(joint, absolute) {
      joint.quaternion.copy(parent).invert().multiply(absolute);
      parent.copy(absolute);
    }
    parent.copy(hips.quaternion);
    orient(thigh, q.setFromUnitVectors(upDir, axis.subVectors(knee, hip).normalize()).multiply(up));
    orient(shin, q.setFromUnitVectors(loDir, axis.subVectors(target, knee).normalize()).multiply(lo));
    world.setFromAxisAngle(Y, sign * 0.043);
    orient(foot, q.setFromAxisAngle(X, pitch).premultiply(world).multiply(ankle));
    orient(
      toes,
      q
        .setFromAxisAngle(X, pitch - roll)
        .premultiply(world)
        .multiply(toe),
    );
  }
  return {
    place,
    plant,
    solve,
    correct,
    length: upper + lower,
    sole,
    get clearance() {
      return clearance;
    },
  };
}

export function gait(bone, b, brisk = false) {
  const hips = bone('Hips'),
    left = leg(bone, 'Left'),
    right = leg(bone, 'Right');
  const length = left.length;
  const stride =
    length * (brisk ? 0.874 : 0.72 - 0.014 * b.bend - 0.042 * max(0, b.mass) + 0.19 * (b.leg - 1));
  const spread = length * (0.076 + 0.018 * max(0, b.hips) + 0.023 * max(0, b.mass) + 0.001 * b.bend);
  const center = hips.position.clone(),
    rest = hips.quaternion.clone();
  const neutralY = center.y - bone('LeftUpLeg').getWorldPosition(new Vector3()).y;
  const q = new Quaternion();
  function step(phase, probe, running = false) {
    const p = (phase + 0.75) % 1,
      theta = tau * p;
    hips.quaternion.copy(rest).premultiply(q.setFromAxisAngle(Y, -0.095 * cos(theta)));
    // A small forward lean follows the centre of mass through each step.
    hips.quaternion.premultiply(q.setFromAxisAngle(X, 0.046 + 0.009 * cos(2 * theta)));
    hips.position.set(center.x + sin(theta - 0.35) * (0.023 + max(0, b.mass) * 0.006), 0, center.z);
    if (brisk) {
      hips.quaternion.premultiply(q.setFromAxisAngle(Z, 0.034 * sin(theta - 0.27)));
      hips.quaternion.premultiply(q.setFromAxisAngle(X, running ? 0.114 : 0.012));
      hips.position.x = center.x + (running ? 0.018 : 0.034) * sin(theta + 0.09);
    }
    const height = running
      ? neutralY + left.sole + length * (0.907 - 0.047 * cos(2 * theta - 1.61))
      : neutralY +
        left.sole +
        length *
          ((brisk ? 0.948 : 0.966) - (brisk ? 0.032 : 0.021) * cos(2 * theta - 0.68) - 0.0006 * b.bend);
    const reach = running ? length * 1.66 : stride;
    const support = left.place(p, hips, length, reach, spread, running, brisk);
    const other = right.place((p + 0.5) % 1, hips, length, reach, spread, running, brisk);
    hips.position.y = min(height, support, other);
    left.solve(hips, hips.position.y);
    right.solve(hips, hips.position.y);
    const first = probe();
    if (running) {
      // The shoe probe returns the lower sole. Preserve its intended
      // clearance instead of forcing the airborne runner onto the floor.
      const lift = min(left.clearance, right.clearance);
      if (p < 0.5) right.correct(hips, probe.right - probe.left + left.clearance);
      else left.correct(hips, probe.left - probe.right + right.clearance);
      return probe() - lift;
    }
    const adjust =
      p < 0.5 ? right.correct(hips, probe.right - probe.left) : left.correct(hips, probe.left - probe.right);
    return adjust ? probe() : first;
  }
  return { step, stride, runStride: length * 1.66 };
}

// Cache just the joint chains that move the soles. A ground query needs the
// Y row of their skinning matrices, independent of the actor's world transform.
export function groundProbe(sole) {
  const { position: p, skinIndex, skinWeight } = sole.geometry.attributes;
  const { bones, boneInverses } = sole.skeleton;
  const chains = new Map(),
    tips = new Map();
  function chain(joint) {
    if (!joint.isBone) return null;
    if (!chains.has(joint)) {
      const parent = chain(joint.parent);
      chains.set(joint, { parent, joint, pose: joint.matrix.clone() });
    }
    return chains.get(joint).pose;
  }
  const offsets = [0],
    rows = [],
    weights = [];
  for (let i = 0; i < p.count; i++) {
    for (let j = 0; j < 4; j++) {
      const w = skinWeight.array[i * 4 + j];
      if (!w) continue;
      const k = skinIndex.array[i * 4 + j];
      if (!tips.has(k))
        tips.set(k, { pose: chain(bones[k]), inverse: boneInverses[k], skin: boneInverses[k].clone() });
      rows.push(tips.get(k).skin.elements);
      weights.push(w);
    }
    offsets.push(weights.length);
  }
  function probe() {
    for (const { parent, joint, pose } of chains.values()) {
      joint.updateMatrix();
      if (parent) pose.multiplyMatrices(parent, joint.matrix);
      else pose.copy(joint.matrix);
    }
    for (const { skin, pose, inverse } of tips.values()) skin.multiplyMatrices(pose, inverse);
    let left = Infinity,
      right = Infinity;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      let h = 0;
      for (let j = offsets[i]; j < offsets[i + 1]; j++) {
        const m = rows[j];
        h += weights[j] * (m[1] * x + m[5] * y + m[9] * z + m[13]);
      }
      if (x > 0) left = min(left, h);
      else right = min(right, h);
    }
    probe.left = left;
    probe.right = right;
    return min(left, right);
  }
  return probe;
}
