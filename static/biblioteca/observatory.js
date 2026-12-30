import * as T from 'three';
import { sides, tau } from './kit.js';

const silver = 0xd6d9d5,
  white = 0xeee7d7,
  graphite = 0x393c42;
const { sin, cos } = Math;

// Radial sections. The wide ends of the three concrete shells carry the
// gallery. The narrow ends stay centred on the original three engine sockets.
function structure(ship, b, uniforms) {
  const pos = [],
    colors = [];
  function panel(a, b, c, d, tint) {
    const color = new T.Color(tint);
    for (const v of [a, b, c, a, c, d]) {
      pos.push(...v);
      colors.push(...color.toArray());
    }
  }
  for (let j = 0; j < 3; j++) {
    const angle = (tau * j) / 3;
    function local(a) {
      return (x, y, z) => [x * cos(a) + z * sin(a), y, z * cos(a) - x * sin(a)];
    }
    const wing = local(angle + tau / 6);
    function section(t) {
      const r = 10 + 10.4 * t,
        w = 1.31 + 5.25 * (1 - t) ** 1.65;
      const y = 5.82 - 1.98 * t - 3.62 * t * t;
      const h = 0.43 + 0.29 * t;
      return [wing(-w, y, r), wing(w, y, r), wing(w * 0.94, y - h, r), wing(-w * 0.94, y - h, r)];
    }
    let prev = section(0);
    for (let i = 1; i <= 18; i++) {
      const curr = section(i / 18);
      for (let k = 0; k < 4; k++) {
        const n = (k + 1) % 4;
        panel(prev[k], curr[k], curr[n], prev[n], [0xddd5c5, 0xb7ae9e, 0x867b70, 0xb7ae9e][k]);
      }
      prev = curr;
    }
    panel(...prev, 0xafa28f);

    // Glazed trapezoidal bays in the gaps between the supports. The front
    // one also forms the canopy above the main door.
    const at = local(angle);
    const edge = (x) => 2.98 + Math.max(0, Math.abs(x) - 1.95) * 0.71;
    for (const s of sides) {
      for (const x of [0, 1.95]) {
        const x0 = s * x,
          x1 = x ? s * 5.71 : s * 1.95;
        panel(
          at(x0, edge(x0), 5),
          at(x0, edge(x0), 12.77),
          at(x1, edge(x1), 12.77),
          at(x1, edge(x1), 5),
          0xbdb8ac,
        );
        b.beam('plain', white, at(x0, edge(x0), 12.82), at(x1, edge(x1), 12.82), 0.32, 'block');
        b.beam('plain', white, at(x1, edge(x1), 5), at(x1, edge(x1), 12.86), 0.28, 'block');
      }
      for (let i = 1; i <= 8; i++) {
        const x = s * 0.66 * i,
          y = edge(x),
          h = 5.66 - y;
        b.box('metal', silver, ...at(x, (y + 5.66) * 0.5, 12.78), 0.064, h, 0.105, 0, angle);
        b.box('glass', 0x6198af, ...at(x - s * 0.33, (y + 5.64) * 0.5, 12.74), 0.66, h, 0.04, 0, angle);
      }
      for (let k = 0; k < 4; k++)
        b.put('pin', 'lit', 0xffdda1, ...at(s * 1.58, 2.947, 7.75 + k * 1.48), 0.14, 0.09, 0.14);
    }
    b.box('metal', silver, ...at(0, 4.26, 12.78), 0.09, 2.5, 0.12, 0, angle);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mat = new T.MeshPhongMaterial({ vertexColors: true, side: T.DoubleSide, shininess: 6 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.stone = uniforms.stone;
    shader.uniforms.night = uniforms.night;
    shader.uniforms.energy = uniforms.energy;
    shader.vertexShader =
      'varying vec3 localPos;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlocalPos=position;');
    shader.fragmentShader =
      'uniform sampler2D stone; uniform float night,energy; varying vec3 localPos;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
    vec2 concreteUV=localPos.xz+localPos.y*vec2(.39,.62);
    diffuseColor.rgb*=.49+.76*texture2D(stone,concreteUV*.22).r;`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
    float pool=1.-smoothstep(13.,21.,length(localPos.xz));
    outgoingLight+=mix(vec3(.024,.113,.43),vec3(.02,.31,.56),energy)*max(night,energy)*(.32+.68*pool);
    #include <opaque_fragment>`,
        );
  };
  ship.add(new T.Mesh(geometry, mat));
}

// A shallow ribbed metal annulus with banks of recessed service lights.
// Keep these on the ship, including while the outer glass turns at ignition.
export function exterior(ship, b, panes, uniforms) {
  structure(ship, b, uniforms);
  const roof = new T.Mesh(
    new T.RingGeometry(10.56, 15.03, 120).rotateX(-Math.PI / 2),
    new T.MeshPhongMaterial({ color: 0x99866d, shininess: 9 }),
  );
  roof.position.y = 11;
  ship.add(roof);
  for (let i = 0; i < 120; i++) {
    const a = (tau * i) / 120,
      x = sin(a),
      z = cos(a);
    b.box('metal', 0xbcb09a, 12.9 * x, 11.03, 12.9 * z, 0.037, 0.066, 4.14, 0, a);
    b.box('metal', silver, 15 * x, 11.026, 15 * z, 0.8, 0.16, 0.097, 0, a);
    if (i % 20 < 9) {
      b.box('plain', 0x313238, 11.28 * x, 11.12, 11.28 * z, 0.61, 0.22, 0.79, 0, a);
      b.box('metal', silver, 11.7 * x, 11.16, 11.7 * z, 0.63, 0.27, 0.087, 0, a);
      if (i % 3 === 0) b.box('metal', silver, 11.31 * x, 11.26, 11.31 * z, 0.09, 0.06, 0.87, 0, a);
    }
  }
  b.put('pin', 'metal', graphite, 0, 21.91, 0, 0.14, 1.42, 0.14);
  b.put('pin', 'lit', 0xff7743, 0, 22.64, 0, 0.11, 0.11, 0.11);
  for (let i = 0; i < 48; i++) {
    const a = (tau * i) / 48,
      x = sin(a),
      z = cos(a);
    panes.box('metal', silver, 14.96 * x, 8.33, 14.96 * z, 0.076, 4.77, 0.19, 0, a);
    for (const y of [6.87, 10.18])
      panes.box('metal', silver, 14.94 * x, y, 14.94 * z, 1.97, 0.061, 0.08, 0, a);
  }
  // Glazed vestibule, transom and door returns. The through route stays open.
  for (const s of sides) {
    b.box('metal', silver, s * 1.95, 1.42, 7.08, 0.135, 2.84, 0.22);
    b.box('metal', graphite, s * 2.22, 1.38, 6.96, 0.47, 2.76, 0.12);
    b.box('metal', silver, s * 1.87, 1.34, 6.44, 0.09, 2.68, 1.22);
    for (const z of [7.1, 8.13]) b.box('metal', silver, s * 1.87, 1.26, z, 0.11, 2.5, 0.06);
    for (const y of [0.11, 2.47]) b.box('metal', silver, s * 1.87, y, 7.62, 0.11, 0.12, 1.08);
    b.box('glass', 0x72aebf, s * 1.87, 1.34, 7.62, 0.105, 2.43, 1.01);
  }
  b.box('metal', graphite, 0, 2.73, 7, 5.72, 0.49, 0.27);
  for (let i = 3; i <= 29; i++) {
    const a = (tau * i) / 32;
    b.box('metal', silver, 6.98 * sin(a), 1.36, 6.98 * cos(a), 1.39, 0.071, 0.11, 0, a);
  }
}
