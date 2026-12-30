import * as T from 'three';
import { builder, group, tau, sides, sign } from './kit.js';

const { cos, sin, PI } = Math;
const copper = 0xc0763e,
  iron = 0x343a45,
  stone = 0x847c76,
  amber = 0xffbd63;
export function machinery(lab, m, uniforms) {
  const b = builder(lab, m);
  function torus(r, thick, y, mat, gap = 0) {
    const geometry = new T.TorusGeometry(r, thick, 12, 84, tau - 2 * gap);
    if (gap) geometry.rotateZ(-PI / 2 + gap);
    const obj = new T.Mesh(geometry.rotateX(-PI / 2), mat);
    obj.position.y = y;
    lab.add(obj);
    return obj;
  }
  const pipe = new T.MeshPhongMaterial({ color: 0x81472b, shininess: 62, specular: 0xd6bfa3 });
  const graphite = new T.MeshPhongMaterial({ color: iron, shininess: 24, specular: 0x736f68 });
  const plasma = new T.MeshBasicMaterial({ color: 0x1583aa });
  torus(3, 0.84, 3.88, graphite);
  torus(3.56, 0.34, 3.88, plasma);
  for (const s of sides) {
    for (let j = 0; j < 6; j++)
      torus(3.57 - 0.028 * j, 0.08, 3.88 + s * (0.34 + 0.134 * j), j === 0 ? graphite : pipe);
    torus(3.17, 0.21, 3.88 + s * 1.13, graphite);
  }
  for (let i = 0; i < 72; i++) {
    const a = (tau * i) / 72,
      x = sin(a),
      z = cos(a);
    b.box('plain', i % 4 ? 0x55505a : stone, x * 11.38, 4.88, z * 11.38, 1.04, 9.86, 0.28, 0, a);
    if (i % 2 === 0) {
      b.box('metal', iron, x * 4, 3.88, z * 4, 0.15, 1.97, 0.23, 0, a);
      for (const s of sides) {
        b.box('metal', 0x857d72, x * 3.71, 3.88 + s * 1.02, z * 3.71, 0.24, 0.18, 0.87, 0, a);
        b.put(
          'pin',
          'metal',
          0xd3caaa,
          x * 4.12,
          3.88 + s * 0.83,
          z * 4.12,
          0.083,
          0.1,
          0.083,
          PI / 2,
          a,
          0,
        );
      }
    }
    if (i % 3 === 0) {
      b.put('pin', 'metal', copper, x * 1.3, 5, z * 1.3, 0.21, 10, 0.21);
      b.put('pin', 'metal', iron, x * 10.88, 4.86, z * 10.88, 0.27, 9.73, 0.27);
      b.put('pin', 'lit', i % 2 ? amber : 0x7fbbde, x * 10.67, 3.38, z * 10.67, 0.09, 2.1, 0.09);
      b.put('pin', 'metal', iron, x * 3.82, 0.54, z * 3.82, 0.066, 1.08, 0.066);
    }
  }
  torus(3.82, 0.046, 1.08, pipe);
  torus(1.38, 0.21, 6.04, graphite);
  torus(1.38, 0.21, 1.9, graphite);
  b.put('rod', 'metal', iron, 0, 5, 0, 2.53, 10, 2.53);
  b.put('rod', 'plain', 0x173a53, 0, -0.26, 0, 7.6, 0.44, 7.6);
  b.put('rod', 'metal', iron, 0, -0.58, 0, 22.8, 0.62, 22.8);
  // Recessed skylights, steam pipes and individually plated service walkway.
  // Leave the sector facing the stairwell (+Z) open for the descending flight.
  for (let j = 0; j < 4; j++) torus(6.8 + j * 0.36, 0.115, 8.8 - j * 0.24, j % 2 ? graphite : pipe, 0.71);
  for (let i = 0; i < 18; i++) {
    const a = (tau * i) / 18;
    if (cos(a) > 0.74) continue;
    b.beam('metal', iron, [2 * sin(a), 9.36, 2 * cos(a)], [11 * sin(a), 9.36, 11 * cos(a)], 0.35, 'block');
    b.put('rod', 'lit', 0xffe6b7, 7.78 * sin(a), 9.22, 7.78 * cos(a), 0.6, 0.23, 0.6);
    if (i % 3 === 0) {
      const shaft = new T.Mesh(
        new T.CylinderGeometry(0.27, 2.21, 9, 16, 1, true),
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader: `varying vec2 st;void main(){gl_FragColor=vec4(.63,.79,1.,.14*pow(st.y,2.));}`,
        }),
      );
      shaft.position.set(7.78 * sin(a), 4.6, 7.78 * cos(a));
      lab.add(shaft);
    }
  }
  for (let j = 0; j < 15; j++) {
    b.box('metal', j % 2 ? 0x4d4b4c : 0x615950, 0, 0.006, 4.8 + j * 0.42, 3, 0.018, 0.398);
    for (const s of sides) {
      b.box('metal', copper, s * 1.42, 0.022, 4.8 + j * 0.42, 0.054, 0.02, 0.406);
      if (j % 4 === 1) b.box('lit', amber, s * 1.28, 0.027, 4.8 + j * 0.42, 0.098, 0.03, 0.14);
    }
  }
  const stations = [];
  for (let i = 0; i < 3; i++) {
    const a = ((i + 0.5) * tau) / 3,
      x = sin(a),
      z = cos(a);
    for (let j = 0; j < 11; j++) {
      const at = (t) => [x * (10.9 - 9 * t), 0.2 + 7.8 * (1 - (1 - t) ** 2), z * (10.9 - 9 * t)];
      b.beam('plain', stone, at(j / 11), at((j + 1) / 11), 0.83, 'block');
    }
    const station = group(lab, 7.25 * x, 0, 7.25 * z);
    station.rotation.y = a + PI;
    const k = builder(station, m);
    k.box('metal', iron, 0, 0.88, 0, 1.07, 1.76, 0.62);
    for (let j = 0; j < 7; j++) k.box('metal', copper, 0, 0.28 + j * 0.074, 0.33, 0.83, 0.032, 0.04);
    k.box('metal', 0xac9981, 0, 1.11, 0.374, 0.8, 0.66, 0.09);
    k.put('rod', 'metal', iron, 0, 1.16, 0.49, 0.33, 0.27, 0.33, PI / 2);
    k.flush();
    const bulb = new T.Mesh(new T.SphereGeometry(0.135, 16, 8), new T.MeshBasicMaterial({ color: amber }));
    bulb.position.y = 1.9;
    station.add(bulb);
    sign(station, ['BOBINAS', 'CAMPO', 'REFRIGERACIÓN'][i], 0, 1.59, 0.33, 1, 0.19);
    stations.push({ x: 7.25 * x, z: 7.25 * z - 5.7, bulb });
  }
  b.box('metal', 0x474447, 0, 0.57, 4.45, 2.6, 1.14, 0.78);
  b.box('metal', 0xa7997e, 0, 1.22, 4.45, 2.6, 0.56, 0.19, -0.43);
  for (let j = -3; j <= 3; j++) {
    b.put('rod', 'metal', iron, j * 0.34, 1.24, 4.58, 0.26, 0.08, 0.26, 1.14);
    b.put('rod', 'lit', j ? 0xe6bd84 : 0x65e7ff, j * 0.34, 1.26, 4.63, 0.19, 0.049, 0.19, 1.14);
    b.box('metal', iron, j * 0.34, 1.27, 4.67, 0.015, 0.114, 0.03, 0, 0, j * 0.4);
  }
  sign(lab, 'GALILEO   /   FUSIÓN', 0, 0.83, 4.855, 1.85, 0.28);
  b.flush();
  const key = new T.PointLight(0x53baff, 35, 13);
  key.position.set(0, 4.41, 4.48);
  lab.add(key);
  const fill = new T.PointLight(0xff9b48, 41, 15);
  fill.position.set(-4, 4, 6);
  lab.add(fill);
  return {
    stations,
    update() {
      const power = uniforms.energy.value;
      key.intensity = 53 + power * 98 + 4 * sin(uniforms.time.value * 5);
      plasma.color.setRGB(0.075 + 0.38 * power, 0.44 + 0.56 * power, 1);
    },
  };
}
