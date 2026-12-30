import { MathUtils } from 'three';

// The piers creep out of their sockets before the engines get full thrust.
export const altitude = (t) =>
  0.038 * Math.max(0, t - 5.8) ** 2 + 1.65 * MathUtils.smoothstep(t, 11.5, 16.5) + 0.035 * Math.max(0, t - 19) ** 3;

export const velocity = (t) => (altitude(t + 0.01) - altitude(t - 0.01)) * 50;

// A released bundle inherits the ship's upward speed. Evaluate from absolute
// film time so replay and the shortcut straight into Palermo agree.
export function releaseAt(time, height) {
  const y = altitude(time) + height,
    vy = velocity(time);
  return {
    time,
    impact: (vy + Math.sqrt(vy * vy + 19.62 * y)) / 9.81,
    aboveGround: (age) => Math.max(0, y + vy * age - 4.905 * age * age),
  };
}
