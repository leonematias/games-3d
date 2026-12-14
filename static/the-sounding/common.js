import * as T from 'three';
import { smooth } from 'lab/actors/articulation.mjs';
import { metal, mesh, v, group } from 'lab/features/effects.js';
import { Model, ball as gem } from '../buenos-aires/model.js';
export const ramp = (t, a, b) => smooth((t - a) / (b - a));
export const floor = (z) => Math.min(0.35, 0.35 + 0.14 * z);

export function spar(parent, a, b, r, c = 0x72422b) {
  const pole = mesh(parent, new T.CylinderGeometry(0.87 * r, r, 1, 10), metal(c, 0.89, 0));
  const set = (start, end) => {
    pole.position.lerpVectors(start, end, 0.5);
    pole.scale.y = start.distanceTo(end);
    pole.quaternion.setFromUnitVectors(v(0, 1, 0), end.clone().sub(start).normalize());
  };
  set(v(...a), v(...b));
  return set;
}

export function cloth(parent, w, h, color) {
  const mat = metal(color, 0.88, 0);
  mat.side = T.DoubleSide;
  const flag = mesh(parent, new T.PlaneGeometry(1, 1, 30, 10), mat);
  flag.frustumCulled = false;
  const geo = flag.geometry,
    p = geo.attributes.position,
    uv = geo.attributes.uv;
  return (t, wind = 1) => {
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i),
        y = uv.getY(i);
      p.setXYZ(
        i,
        u * w * (0.18 + 0.77 * wind),
        -h * y - 0.67 * w * u * (1 - wind) + 0.11 * u * Math.sin(9 * u - 6 * t),
        u * 0.23 * Math.sin(8 * u - 6 * t + y) + 0.021 * Math.cos(14 * y + t),
      );
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
  };
}

export function fishBasket(parent) {
  const bin = group(parent);
  const straw = new Model();
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12,
      x = Math.cos(a),
      z = Math.sin(a);
    straw.pole(0x613519, v(x * 0.23, -0.22, z * 0.23), v(x * 0.335, 0.028, z * 0.335), 0.012);
  }
  for (let i = 0; i < 13; i++) {
    const rad = 0.238 + 0.0079 * i,
      y = -0.23 + i * 0.021;
    for (let k = 0; k < 32; k++) {
      const pt = (j) => v(rad * Math.sin((j * Math.PI) / 16), y, rad * Math.cos((j * Math.PI) / 16));
      straw.pole(i % 2 ? 0xb87b39 : 0xce9a57, pt(k), pt(k + 1), 0.012);
    }
  }
  for (let i = 0; i < 4; i++) {
    const z = i * 0.104 - 0.16,
      y = 0.044 * Math.sin(i * 1.6);
    straw.form(gem, i % 2 ? 0xaab9ab : 0x627e82, -0.04, y, z, 0.25, 0.09, 0.071, 0, 0.15, 0.08);
    straw.form(gem, 0x1a2124, -0.21, y + 0.034, z + 0.041, 0.015, 0.015, 0.014);
    straw.tri(0x576c6b, [0.14, y, z], [0.31, y + 0.081, z - 0.05], [0.3, y - 0.08, z - 0.05]);
  }
  bin.add(straw.mesh());
  return bin;
}
