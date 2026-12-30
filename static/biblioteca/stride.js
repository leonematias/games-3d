import { MathUtils, Vector3, Quaternion, Euler } from 'three';
import { leg } from '../relay/gait.js';

const { clamp, smoothstep: smooth, lerp } = MathUtils;
const { sin, cos, PI, hypot } = Math;
const tau = 2 * PI;
const walkRatio = 0.946; // nominal step in leg lengths, before avatar scaling

// Keep one distance clock through starts, turns and changes of pace. Movement
// is measured after collisions, relative to the deck rather than the city.
export function locomotion(audio) {
  const motion = { phase: 0, left: {}, right: {}, gait, move, speed };
  let pace = 0,
    turn = 0,
    grade = 0,
    stride = 0,
    run = 0,
    effort = 0;
  let drive = 0,
    moving = false;
  function speed(dt, shift, stick, maxSpeed, walkSpeed = 1.82) {
    // Give the thumb a continuous range from a short step to a full sprint.
    const goal = shift ? maxSpeed : lerp(walkSpeed, maxSpeed, smooth(stick, 0.73, 1));
    drive = MathUtils.damp(drive, goal, 14, dt);
    return drive;
  }

  function move(player, dt, dx, dz, dy = 0, stairs = false) {
    const distance = hypot(dx, dz);
    if (distance < 0.0001 || !dt) {
      player.animate('idle', dt);
      moving = false;
      pace = drive = turn = grade = 0;
      return;
    }
    const body = player.body;
    const angle = Math.atan2(dx, dz) - body.rotation.y;
    const delta = Math.atan2(sin(angle), cos(angle));
    body.rotation.y += delta * (1 - Math.exp(-dt * 18));
    turn = MathUtils.damp(turn, clamp(delta, -0.65, 0.65), 11, dt);
    grade = MathUtils.damp(grade, clamp(dy / distance, -0.33, 0.33), 19, dt);
    const velocity = distance / dt;
    pace = moving ? MathUtils.damp(pace, velocity, 18, dt) : velocity;
    run = stairs ? 0 : smooth(pace, 1.96, 3.2);
    effort = smooth(pace, 0, 1.9);
    // A longer flight at speed keeps the sprinter's cadence below 4 steps/s.
    const step = stairs
      ? clamp(pace / 2.85, 0.28, 0.76)
      : lerp(Math.min(0.8, 0.285 + 0.267 * pace), 0.58 + pace * 0.197, run);
    stride = (step * walkRatio) / player.walkStep;
    const previous = moving ? motion.phase : 0;
    const phase = previous + distance / (2 * step);
    // Left heel strike at 1/4, right at 3/4, shared with the sole solver.
    if (Math.floor(2 * phase + 0.5) !== Math.floor(2 * previous + 0.5)) audio.step();
    motion.phase = phase % 1;
    moving = true;
    const t = (motion.phase - 0.25) * tau;
    const weight = sin(t - 0.22);
    const pump = cos(2 * t - 0.94);
    motion.twist = (0.09 + 0.13 * effort + 0.078 * run) * cos(t + run * 0.91 - 0.14);
    motion.roll = -0.058 * weight * effort - turn * (0.12 + 0.2 * run);
    motion.lean = 0.034 + run * 0.121 + Math.max(grade, 0) * 0.23 + 0.014 * pump;
    motion.gaze = -motion.twist * 0.59 + turn * 0.46;
    motion.nod = -motion.lean * 0.82 - 0.017 * cos(2 * t - 1.35);
    swing(motion.left, t);
    swing(motion.right, t + PI);
    player.animate(run > 0.5 ? 'run' : 'walk', dt, false, distance);
  }

  function swing(arm, t) {
    // Upper arm leads the forearm. On the return stroke the elbow opens
    // before the wrist passes the pack, then folds close to the chest.
    const a = t - 0.08 + run * 0.94;
    const reach = -cos(a);
    arm.swing = -0.15 - 0.31 * run + (0.12 + 0.3 * effort + 0.3 * run) * reach;
    arm.elbow = 0.27 + 0.86 * run - (0.12 + 0.38 * effort + 0.24 * run) * cos(a - 0.27);
    arm.out = 0.214 + 0.056 * run - 0.035 * reach;
    arm.inward = -0.05 - 0.075 * run - (0.06 + 0.15 * run) * reach;
    arm.wrist = 0.08 + run * 0.36 + 0.065 * sin(a - 0.55);
    arm.shoulder = -0.052 * reach * effort;
  }

  function gait(bone) {
    const hips = bone('Hips'),
      center = hips.position.clone(),
      rest = hips.quaternion.clone();
    const left = leg(bone, 'Left'),
      right = leg(bone, 'Right');
    const length = left.length,
      neutral = center.y - bone('LeftUpLeg').getWorldPosition(new Vector3()).y;
    const rotation = new Quaternion(),
      angles = new Euler();

    function plant(foot, side, p) {
      // While loaded, the shoe moves backwards exactly as far as the body
      // travels. The cubic swing returns it with matching velocity at contact.
      const support = lerp(0.59 - 0.085 * effort, 0.355 / stride, run);
      const u = clamp((p - support) / (1 - support), 0, 1);
      const reach = lerp(0.38, 0.235 / stride, run);
      let z = stride * (reach - 2 * p + 2 * smooth(u, 0, 1));
      const recovery = sin(PI * u);
      z += lerp(0.086, 0.17, run) * stride * recovery * sin(tau * u);
      const off = support + 0.064;
      const push = smooth(p, support * 0.54, off) * (1 - smooth(p, off, 0.9));
      const heel = 1 - smooth(p, 0, 0.1) + smooth(p, 0.87, 1);
      const angle = (0.55 + 0.445 * effort + 0.18 * run) * push - (0.142 - 0.112 * run) * heel;
      const bend = 0.39 * push * (1 - smooth(p, support, off + 0.16));
      const lift =
        length *
        (0.012 * recovery +
          recovery ** 2 *
            (0.035 +
              0.024 * effort +
              0.24 * run +
              (0.042 + 0.13 * run) * cos(PI * u) +
              Math.abs(grade) * 0.26));
      const rise = angle > 0 ? 0.16 * sin(angle) + 0.084 * sin(angle - bend) : -0.067 * sin(angle);
      const pitch = angle - Math.atan(grade);
      const height = lift + length * z * grade;
      return foot.plant(
        hips,
        side * length * (0.089 - 0.037 * run + 0.017 * recovery ** 2),
        foot.sole * cos(pitch) + length * rise + height,
        length * (z + 0.027 + 0.16 * (1 - cos(angle))) - foot.sole * sin(pitch),
        pitch,
        bend,
        height,
      );
    }

    function step(phase, probe) {
      const p = (phase + 0.75) % 1,
        t = tau * p;
      const sway = sin(t + 0.05);
      angles.set(
        0.044 + 0.027 * run,
        -(0.06 + 0.07 * effort) * cos(t),
        (0.044 - run * 0.019) * sin(t - 0.22),
        'YXZ',
      );
      hips.quaternion.copy(rotation.setFromEuler(angles)).multiply(rest);
      hips.position.set(center.x + (0.033 - 0.018 * run) * sway, 0, center.z);
      const height =
        neutral +
        left.sole +
        length *
          lerp(
            0.974 - 0.03 * effort - (0.007 + 0.019 * effort) * cos(2 * t - 0.12),
            0.91 - 0.053 * cos(2 * t - 1.26),
            run,
          );
      const y = Math.min(height, plant(left, 1, p), plant(right, -1, (p + 0.5) % 1));
      hips.position.y = y;
      left.solve(hips, y);
      right.solve(hips, y);
      // Match the actual skinned soles, including the rolling heel and toe.
      probe();
      if (p < 0.5) right.correct(hips, probe.right - probe.left + left.clearance);
      else left.correct(hips, probe.left - probe.right + right.clearance);
      return probe() - Math.min(left.clearance, right.clearance);
    }
    return { step, stride: length * walkRatio, runStride: length * 1.84 };
  }
  return motion;
}
