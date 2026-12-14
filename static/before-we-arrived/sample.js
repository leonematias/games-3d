import * as T from 'three';
import { box, cyl, decal, group, lit, metal, model, pi, sun, tube } from './model.js';
import { auger, ease, ramp } from './machines.js';

function specks(parent, count, mat, shape, locate) {
  const field = new T.InstancedMesh(shape, mat, count),
    seed = new T.Object3D();
  parent.add(field);
  field.frustumCulled = false;
  return (t) => {
    for (let i = 0; i < count; i++) {
      seed.rotation.set(i * 7, i * 0.3, i * 3);
      locate(seed, i, t);
      seed.updateMatrix();
      field.setMatrixAt(i, seed.matrix);
    }
    field.instanceMatrix.needsUpdate = true;
  };
}
const random = (i) => Math.abs(Math.sin(i * 781.72) * 914.152) % 1;

export function subsurface(texture) {
  const scene = new T.Scene();
  scene.background = new T.Color(0xd8a573);
  scene.add(new T.HemisphereLight(0xfff2d3, 0x846657, 1.44));
  sun(scene, 3, 5, 2, 0xffdec0, 3);
  const stone = metal(0x92624b),
    ice = metal(0x92cbd5, 0.26, 0.17);
  for (const m of [stone, ice]) Object.assign(m, { bumpMap: texture, bumpScale: 0.16 });
  box(scene, stone, 0, -1.7, -0.51, 7, 3.4, 0.82);
  box(scene, ice, 0, -1.24, -0.112, 7, 0.61, 0.056);
  const grit = specks(scene, 3800, metal(0x805138), new T.IcosahedronGeometry(1), (o, i) => {
    o.position.set((random(i + 1) - 0.5) * 6, -2.7 * random(i + 12), -0.086);
    const r = 0.008 + 0.037 * random(i + 37);
    o.scale.set(r * 1.68, r, r);
  });
  grit(0);
  const frozen = specks(scene, 1650, ice, new T.OctahedronGeometry(1), (o, i) => {
    const x = (random(i + 4) - 0.5) * 6;
    o.position.set(x, -1.31 + 0.085 * Math.sin(7 * x) + 0.73 * (random(i + 9) - 0.5), -0.047);
    o.scale.set(0.02 + 0.06 * random(i + 39), 0.044, 0.037);
  });
  frozen(0);
  const bit = auger(scene);
  return {
    scene,
    update(t) {
      bit.position.y = 0.25 - 1.39 * ease(t, 524, 537) + 1.39 * ease(t, 539, 545);
      bit.rotation.y = t * 6;
    },
  };
}

export function collector() {
  const scene = new T.Scene();
  scene.background = new T.Color(0x0b1520);
  scene.add(new T.HemisphereLight(0xc7efff, 0x5f6c82, 1.4));
  sun(scene, 4, 3, 4, 0xf6faff, 3.2);
  const steel = metal(0x687583, 0.31, 0.49),
    brass = metal(0xcc8e4d, 0.31, 0.5),
    dark = 0x202a39;
  const hot = lit(0xec5d2a),
    blue = lit(0x60c8f9, 1.7);
  box(scene, dark, 0, 0, -1, 10, 6, 0.7);
  for (let i = -8; i <= 8; i++) box(scene, 0x323e4c, i * 0.52, 0, -0.608, 0.49, 4, 0.05);
  const oven = group(scene, -1.29, 0, 0);
  const cell = group(scene, 1.3, 0, 0);
  for (const unit of [oven, cell]) {
    cyl(unit, steel, 0, -0.74, 0, 0.64, 0.18);
    cyl(unit, steel, 0, 0.78, 0, 0.62, 0.14);
    for (const s of [-1, 1]) {
      cyl(unit, steel, s * 0.55, 0, 0, 0.042, 1.53);
      for (const y of [-0.58, 0.64]) cyl(unit, brass, s * 0.55, y, 0, 0.078, 0.14);
    }
  }
  const hatch = group(oven, 0, 0.43, 0);
  cyl(hatch, steel, 0, 0, 0, 0.47, 0.12);
  cyl(hatch, brass, 0, 0.13, 0, 0.24, 0.145);
  for (let i = 0; i < 5; i++) cyl(oven, i % 2 ? hot : steel, 0, -0.57 + i * 0.083, 0, 0.498, 0.072);
  const dust = specks(oven, 165, metal(0x995937), new T.IcosahedronGeometry(1, 0), (o, i) => {
    const a = i * 3.81,
      r = 0.382 * random(i + 4);
    o.position.set(r * Math.cos(a), -0.15 + 0.161 * random(i + 6), r * Math.sin(a));
    o.scale.setScalar(0.041 + 0.035 * random(i + 33));
  });
  dust(0);
  const conduit = new T.CatmullRomCurve3([
    new T.Vector3(-1.29, 0.07, 0),
    new T.Vector3(-0.93, 0.286, 0),
    new T.Vector3(0, 0.312, 0),
    new T.Vector3(0.918, 0.312, 0),
    new T.Vector3(1.3, 0.24, 0),
  ]);
  const glass = metal(0x81bfd9, 0.18, 0.34);
  Object.assign(glass, { transparent: true, opacity: 0.22, depthWrite: false, side: T.DoubleSide });
  for (const unit of [oven, cell]) {
    model(unit, new T.CylinderGeometry(0.478, 0.478, 1.314, 64, 1, true), glass, 0, 0.047, 0);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 9; i++)
        box(unit, steel, side * 0.418, -0.45 + 0.092 * i, 0.241, i % 4 ? 0.041 : 0.078, 0.009, 0.01);
    }
  }
  model(scene, new T.TubeGeometry(conduit, 52, 0.108, 24), glass, 0, 0, 0);
  for (const x of [-0.693, -0.571, 0.57, 0.692]) cyl(scene, brass, x, 0.317, 0, 0.146, 0.067, 'x');
  decal(scene, '01    /    OVEN', -1.29, -0.736, 0.65, 0.86, 0.12, '#ffcf94', '#20242b');
  decal(scene, '02    /    TRAP', 1.3, -0.736, 0.65, 0.86, 0.12, '#a1e4ff', '#20242b');
  cyl(cell, steel, 0, 0.536, 0, 0.462, 0.28);
  for (let i = 0; i < 4; i++) cyl(cell, i % 2 ? blue : steel, 0, 0.651 - i * 0.081, 0, 0.519, 0.047);
  cyl(cell, 0x467d91, 0, -0.603, 0, 0.46, 0.099);
  for (const s of [-1, 1])
    tube(
      scene,
      brass,
      0.041,
      [s * 1.6, 0.85, 0],
      [s * 1.6, 1.03, 0],
      [s * 2.32, 1.03, 0],
      [s * 2.32, -1, -0.32],
    );
  const vapor = specks(scene, 86, lit(0xacecff, 2), new T.SphereGeometry(0.012, 8, 6), (o, i, t) => {
    const f = (t - 557 - i * 0.143) / 6.3;
    o.position.copy(conduit.getPointAt(ramp(f, 0, 1)));
    o.position.y += 0.065 * Math.sin(i * 2 + f * 17);
    o.position.z += 0.058 * Math.cos(i * 5 + f * 27);
    o.scale.setScalar(f > 0 && f < 1 ? 0.48 + random(i + 49) : 0);
  });
  const frost = specks(cell, 480, metal(0xe2fbff, 0.22, 0.2), new T.OctahedronGeometry(1), (o, i, t) => {
    const x = i * 2.4,
      r = 0.395 * random(i + 81);
    o.position.set(r * Math.sin(x), 0.352 - 0.049 * random(i + 11), r * Math.cos(x));
    o.scale.setScalar(
      (0.018 + 0.043 * random(i + 77)) * ease(t, 566 + i * 0.017, 568 + i * 0.017) * (1 - ease(t, 579, 584)),
    );
  });
  const drop = model(
    cell,
    new T.SphereGeometry(1, 60, 40),
    new T.ShaderMaterial({
      vertexShader: `varying vec3 n,e;void main(){n=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);e=-p.xyz;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec3 n,e;void main(){
      vec3 N=normalize(n),V=normalize(e),R=reflect(-V,N);
      float rim=pow(1.-abs(dot(V,N)),2.);
      vec3 c=mix(vec3(.037,.125,.167),vec3(.36,.72,.9),smoothstep(-.7,.48,-N.y));
      c+=vec3(1.2)*smoothstep(.87,.94,dot(R,normalize(vec3(.4,.7,.52))));
      c+=vec3(.36,.87,1.)*(rim+.65*pow(max(0.,dot(R,normalize(vec3(-1.,.2,.4)))),9.));
      gl_FragColor=vec4(c,1.);
    }`,
    }),
    0,
    0,
    0,
  );
  const ring = model(cell, new T.TorusGeometry(1, 0.023, 8, 60), blue, 0, -0.541, 0);
  ring.rotation.x = pi / 2;
  return {
    scene,
    update(t) {
      hatch.position.y = 0.584 - 0.366 * ease(t, 555, 557);
      hot.color.set(0xff683c).multiplyScalar(0.21 + 2 * ease(t, 557, 562));
      vapor(t);
      frost(t);
      const size = ease(t, 578, 585),
        impact = ease(t, 587, 587.23);
      const fall = ramp(t, 586.36, 587);
      drop.visible = size > 0;
      drop.position.y = 0.327 - 0.156 * size - 0.606 * fall ** 2 - 0.074 * impact;
      drop.scale.set(
        0.121 * size + 0.148 * impact,
        0.169 * size - 0.132 * impact,
        0.121 * size + 0.148 * impact,
      );
      ring.visible = t >= 587 && t < 587.84;
      ring.scale.setScalar(0.085 + 0.331 * ramp(t, 587, 587.84));
    },
  };
}
