import * as T from 'three';
import { builder, group, random, tau, sides, sign } from './kit.js';
import { plaza } from './planetarioPlaza.js';
import { exterior } from './observatory.js';
import { machinery } from './machine.js';

const { sin, cos, PI } = Math,
  ivory = 0xe3dbca,
  steel = 0x4c5360,
  gold = 0xf8ae56;
export function mesh(g, geo, mat, x = 0, y = 0, z = 0) {
  const obj = new T.Mesh(geo, mat);
  obj.position.set(x, y, z);
  g.add(obj);
  return obj;
}
function floor(parent, y, inner, outer, uniforms, lab = false) {
  const mat = new T.ShaderMaterial({
    uniforms,
    side: T.FrontSide,
    vertexShader: `varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p;uniform sampler2D stone,spill;uniform float night,energy;
  void main(){
    vec3 l=texture2D(spill,p/32.+.5).rgb;
    float tile=step(.49,max(abs(fract(p.x*1.2)-.5),abs(fract(p.y*1.2)-.5)));
    vec3 c=texture2D(stone,p/4.).rgb*(1.-tile*.37);
    ${lab ? 'c*=vec3(.062,.07,.083)+vec3(.07,.43,.74)*l.b*(.36+energy);' : 'c*=vec3(.36,.29,.24)+l.g*vec3(1.,.56,.32)*(1.-.7*night);'}
    c+=vec3(1.,.48,.14)*l.r*.38;
    gl_FragColor=vec4(c,1.);
  }`,
  });
  return mesh(parent, new T.RingGeometry(inner, outer, 96).rotateX(-PI / 2), mat, 0, y, 0);
}
// Below the hatch the staircase curls away from the reactor. The walker,
// treads and handrails must all follow the same curve in both directions.
export function spiralProfile(y) {
  const bend = T.MathUtils.smoothstep(-y, 2, 5);
  return { center: 1.63 * bend, radius: 2.7 - 0.78 * bend, halfWidth: 1.025 - 0.28 * bend };
}
function helix(parent, m, from, to, turns) {
  const b = builder(parent, m),
    steps = turns * 44,
    rise = (to - from) / steps;
  for (let i = 0; i < steps; i++) {
    const a = (i * tau) / 44,
      y = from + rise * i,
      { center, radius, halfWidth } = spiralProfile(y),
      next = spiralProfile(y + rise),
      x = radius * sin(a),
      z = center + radius * cos(a);
    b.box('plain', 0xb9ae98, x, y - 0.11, z, 0.22 * radius, 0.22, 2 * halfWidth + 0.13, 0, a);
    b.box(
      'metal',
      gold,
      radius * sin(a + 0.063),
      y + 0.005,
      center + radius * cos(a + 0.063),
      0.025,
      0.014,
      2 * halfWidth + 0.04,
      0,
      a + 0.063,
    );
    for (const side of sides) {
      if (side === 1 && (i < 4 || i > steps - 5)) continue;
      const r = radius + side * halfWidth,
        r2 = next.radius + side * next.halfWidth,
        a2 = a + tau / 44,
        start = [r * sin(a), y + 1, center + r * cos(a)];
      if (!(i % 2)) b.put('pin', 'metal', steel, start[0], y + 0.48, start[2], 0.041, 1, 0.041);
      b.beam(
        'metal',
        0xd7b775,
        start,
        [r2 * sin(a2), y + 1 + rise, next.center + r2 * cos(a2)],
        0.069,
        'pin',
      );
    }
  }
  b.flush();
}

function projector(g, m) {
  const b = builder(g, m),
    black = 0x23232a,
    copper = 0xb28046;
  b.put('rod', 'metal', steel, 0, 0.24, 0, 2.6, 0.48, 2.6);
  for (const s of sides) {
    b.beam('metal', black, [s * 0.95, 0.44, 0], [s * 0.95, 1.95, 0], 0.18, 'block');
    b.put('rod', 'metal', copper, s * 0.77, 1.84, 0, 0.4, 0.65, 0.4, 0, 0, PI / 2);
  }
  b.flush();
  const axis = group(g, 0, 1.87, 0),
    a = builder(axis, m);
  axis.rotation.z = -0.47;
  for (let i = 0; i < 12; i++) {
    const t = (i * tau) / 12;
    a.put('pin', 'metal', copper, 0.31 * sin(t), 0, 0.31 * cos(t), 0.046, 1.46, 0.046);
  }
  for (const s of sides) {
    for (let i = 0; i < 5; i++)
      a.put('rod', 'metal', i === 2 ? copper : black, 0, s * (0.37 + i * 0.08), 0, 0.83, 0.08, 0.83);
    a.put('ball', 'metal', black, 0, s * 1.07, 0, 1.13, 1.13, 1.13);
    for (let i = 0; i < 72; i++) {
      const y = (2 * (i + 0.5)) / 72 - 1,
        r = Math.sqrt(1 - y * y);
      const n = new T.Vector3(r * sin(i * 2.4), y, r * cos(i * 2.4));
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), n);
      for (const [h, d, c] of [
        [0.59, 0.139, black],
        [0.665, 0.12, copper],
        [0.68, 0.09, 0x466070],
      ])
        a.put('pin', 'metal', c, n.x * h, s * 1.07 + n.y * h, n.z * h, d, h === 0.59 ? 0.155 : 0.021, d, q);
    }
  }
  a.flush();
  return axis;
}

export function planetarium(scene, park) {
  const { m, uniforms } = park,
    ship = group(scene),
    glass = group(ship);
  const b = builder(ship, m),
    panes = builder(glass, m),
    rand = random(701);
  const dome = mesh(
    ship,
    new T.SphereGeometry(10, 96, 44, 0, tau, 0, PI / 2),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `varying vec3 n;varying vec2 v;void main(){n=normal;v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 n;varying vec2 v;uniform float energy,time,night;
    void main(){
      vec3 N=normalize(n);
      // Diagonal perforations on an aluminium shell. Integrate the holes
      // into a constant average once the pitch approaches a single pixel.
      vec2 q=v*vec2(154.,54.);
      vec2 stepSize=fwidth(q);
      float aa=clamp(max(stepSize.x,stepSize.y),.015,.48);
      q.x+=.5*mod(floor(q.y),2.);
      float d=length(fract(q)-.5);
      float hole=1.-smoothstep(.32-aa*.52,.32+aa*.52,d);
      float cap=smoothstep(.933,.94,N.y);
      float key=max(0.,dot(N,normalize(vec3(.62,.51,-.84))));
      vec3 c=vec3(.39,.43,.52)*(.49+.35*N.y)+key*vec3(.74,.49,.29);
      float seam=1.-smoothstep(.005,.023,abs(fract(v.x*24.)-.5));
      float panel=1.-smoothstep(.004,.022,abs(fract(v.y*22.)-.5));
      c*=1.-.22*cap*(seam+panel);
      c*=1.-.85*(1.-cap)*mix(hole,.32,smoothstep(.22,.48,aa));
      c*=1.-.72*night;
      c+=night*vec3(.022,.05,.16)*(1.-.54*N.y);
      c+=night*vec3(.027,.061,.118)*hole*(1.-cap);
      float pulse=pow(.5+.5*cos(time*2.8-q.y*.36),5.);
      c=mix(c,vec3(.016,.054,.123)*(.46+key)+vec3(.009,.07,.133)*pulse,energy*.82);
      c+=(1.-cap)*energy*hole*vec3(.018,.21,.45)*(.23+pulse);
      gl_FragColor=vec4(c,1.);
    }`,
    }),
    0,
    10.95,
    0,
  );
  dome.scale.set(1.098, 1.065, 1.098);
  for (const [y, d, h] of [
    [5.77, 30, 0.4],
    [10.82, 30, 0.32],
    [10.99, 22.1, 0.24],
    [0.01, 14, 0.09],
  ]) {
    if (y > 10) {
      mesh(
        ship,
        new T.RingGeometry(8.84, d / 2, 96).rotateX(-PI / 2),
        new T.MeshPhongMaterial({ color: ivory, side: T.DoubleSide }),
        0,
        y - h / 2,
        0,
      );
      mesh(
        ship,
        new T.CylinderGeometry(d / 2, d / 2, h, 96, 1, true),
        new T.MeshPhongMaterial({ color: ivory }),
        0,
        y,
        0,
      );
    } else
      mesh(
        ship,
        new T.CylinderGeometry(d / 2, d / 2, h, 96, 1, true),
        new T.MeshPhongMaterial({ color: ivory }),
        0,
        y,
        0,
      );
  }
  // Small light halos stay legible at the scale of a phone screen.
  const points = [];
  for (let j = 1; j < 13; j++) {
    const a = (j * PI) / 32,
      count = Math.round(cos(a) * 30);
    for (let i = 0; i < count; i++) {
      const t = ((i + j * 0.5) * tau) / count;
      points.push(11.04 * sin(t) * cos(a), 10.95 + 10.72 * sin(a), 11.04 * cos(t) * cos(a));
    }
  }
  const beacons = new T.Points(
    new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(points, 3)),
    new T.ShaderMaterial({
      uniforms,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float energy,night;varying float y;void main(){vec4 v=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*v;gl_PointSize=clamp((370.+night*235.+energy*265.)/-v.z,3.,28.);y=position.y;}`,
      fragmentShader: `uniform float time,energy,night;varying float y;void main(){
        float r=length(gl_PointCoord-.5);
        float power=exp(-r*9.)+.77*(1.-smoothstep(.05,.12,r));
        gl_FragColor=vec4(mix(vec3(1.,.73,.38),vec3(.19,.57,1.),max(night,energy)),power*(.34+2.4*night+energy+.23*sin(4.*time-y*1.4)));
      }`,
    }),
  );
  ship.add(beacons);
  const gallery = group(ship);
  floor(ship, 0.035, 3.75, 7.02, uniforms);
  floor(ship, 6, 3.75, 15, uniforms);
  mesh(
    ship,
    new T.RingGeometry(3.75, 15, 96).rotateX(PI / 2),
    new T.MeshPhongMaterial({ color: 0x5a5149 }),
    0,
    5.57,
    0,
  );
  for (let i = 0; i < 32; i++) {
    const a = (tau * i) / 32;
    b.box('metal', steel, 10 * sin(a), 5.54, 10 * cos(a), 0.067, 0.08, 9.62, 0, a);
  }
  for (let i = 0; i < 96; i++) {
    const a = (tau * i) / 96,
      x = sin(a),
      z = cos(a);

    panes.box('glass', i % 11 < 4 ? 0x547784 : 0x9cc1c4, x * 14.87, 8.34, z * 14.87, 0.96, 4.65, 0.026, 0, a);
    for (const y of [6.16, 10.53])
      panes.box('metal', steel, x * 14.84, y, z * 14.84, 1.01, 0.103, 0.15, 0, a);
    if (i % 4 === 0) {
      b.put('rod', 'lit', 0xffda98, 13 * x, 10.62, 13 * z, 0.34, 0.08, 0.34);
      b.box('lit', gold, x * 14.96, 5.97, z * 14.96, 0.73, 0.048, 0.1, 0, a);
    }
    if (i % 3 === 0 && z < 0.94) {
      b.box('metal', steel, 6.95 * x, 2.8, 6.95 * z, 0.08, 5.65, 0.1, 0, a);
      b.box('glass', 0x96b4d4, 6.95 * x, 2.8, 6.95 * z, 1.38, 5.55, 0.05, 0, a);
    }
    if (z < 0.935) {
      b.box('plain', 0x48342d, 8.93 * x, 8.33, 8.93 * z, 0.62, 4.67, 0.18, 0, a);
      b.box('metal', 0x926437, 9.04 * x, 8.32, 9.04 * z, 0.041, 4.6, 0.036, 0, a);
    }
    if (i % 2 === 0 && z < 0.87) {
      for (const y of [0, 6]) {
        b.put('pin', 'metal', steel, x * 3.8, y + 0.5, z * 3.8, 0.04, 0.99, 0.04);
        b.box('metal', 0xe0b676, x * 3.8, y + 1, z * 3.8, 0.52, 0.071, 0.071, 0, a);
      }
    }
  }
  exterior(ship, b, panes, uniforms);
  sign(ship, 'PLANETARIO  GALILEO  GALILEI', 0, 2.67, 7.17, 4.32, 0.401);
  sign(ship, 'SALA   •   CRUZ DEL SUR', 0, 9.82, 9.13, 5.7, 0.63);
  // Three load-bearing arches and the glowing sockets hidden under their feet.
  const illumination = new T.PointLight(0xffbe7e, 30, 17);
  illumination.position.set(0, 9.53, 11);
  ship.add(illumination);
  const belly = group(ship);
  const hull = builder(belly, m);
  for (let j = 0; j < 10; j++) {
    const radius = 14 - 0.074 * j * j;
    hull.put(
      'rod',
      j === 6 ? 'lit' : 'metal',
      j === 6 ? 0x7ae8ff : 0x4b4450,
      0,
      -0.25 - j * 0.43,
      0,
      radius,
      0.46,
      radius,
    );
  }
  hull.flush();

  for (let j = 0; j < 3; j++) {
    const a = ((j + 0.5) * tau) / 3,
      x = sin(a),
      z = cos(a);
    b.put('rod', 'metal', steel, x * 20, -0.34, z * 20, 2.33, 0.85, 2.33);
  }
  const bridge = builder(scene, m);
  plaza(scene, bridge, uniforms);
  bridge.flush();
  panes.flush();
  b.flush();
  helix(ship, m, 0, 6, 1);
  const secret = group(ship);
  helix(secret, m, -10, 0, 2);
  const hatch = mesh(
    ship,
    new T.CircleGeometry(3.78, 64).rotateX(-PI / 2),
    new T.MeshPhongMaterial({ color: 0x504339 }),
    0,
    0.025,
    0,
  );
  const rails = builder(gallery, m);
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24;
    rails.box(
      'metal',
      0xc3905e,
      -2.45 + 1.56 * sin(a),
      6.78,
      11.25 + 1.56 * cos(a),
      0.426,
      0.042,
      0.052,
      0,
      a,
    );
    if (i % 4 === 0)
      rails.put(
        'pin',
        'metal',
        steel,
        -2.45 + 1.56 * sin(a),
        6.38,
        11.25 + 1.56 * cos(a),
        0.041,
        0.78,
        0.041,
      );
  }
  rails.flush();
  const zeiss = projector(group(gallery, -2.45, 6, 11.25), m);
  const seats = builder(gallery, m);
  for (let i = 0; i < 5; i++) {
    const r = 4.59 + i * 0.84;
    for (let j = 0; j < 34; j++) {
      const a = (j * tau) / 34;
      if (Math.abs(sin(a)) < 0.34 || Math.abs(cos(a)) < 0.2) continue;
      const x = r * sin(a),
        z = r * cos(a);
      seats.box('plain', 0x573c46, x, 6.38, z, 0.61, 0.17, 0.61, 0, a);
      seats.box('plain', 0x683847, x * 1.044, 6.72, z * 1.044, 0.62, 0.85, 0.17, 0, a);
      seats.box('metal', steel, x, 6.18, z, 0.18, 0.37, 0.18);
    }
  }
  seats.box('metal', steel, 0, 6.49, 4.74, 1.67, 0.97, 0.49);
  for (const s of sides) seats.put('rod', 'lit', gold, s * 0.37, 7.01, 4.74, 0.19, 0.07, 0.19);
  seats.flush();
  // A dark inner sky behind the rotating star plate.
  const sky = group(gallery, 0, 8.6, 0);
  mesh(
    sky,
    new T.SphereGeometry(8.79, 48, 24, 0, tau, 0, PI / 2),
    new T.MeshBasicMaterial({ color: 0x070b20, side: T.BackSide }),
  );
  const stars = group(sky),
    dots = [];
  for (let i = 0; i < 1800; i++) {
    const a = rand() * tau,
      h = rand(),
      r = 8.57 * Math.sqrt(1 - h * h);
    dots.push(r * sin(a), h * 8.57, r * cos(a));
  }
  sky.add(
    new T.Points(
      new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(dots, 3)),
      new T.PointsMaterial({ size: 0.035, color: 0xc1d7ff }),
    ),
  );
  const cross = group(stars, 0, 5.4, -5.3),
    target = group(sky, 0, 5.4, -5.3);
  for (const [x, y] of [
    [-0.22, 1.34],
    [0.36, -1.41],
    [-1.15, 0.06],
    [0.94, 0.42],
  ]) {
    mesh(cross, new T.SphereGeometry(0.134, 12, 8), new T.MeshBasicMaterial({ color: 0xb7efff }), x, y, 0);
    mesh(target, new T.TorusGeometry(0.225, 0.025, 6, 28), new T.MeshBasicMaterial({ color: gold }), x, y, 0);
  }
  const lab = group(ship, 0, -10, -5.7);
  floor(lab, 0, 3.72, 11.4, uniforms, true);
  const ceiling = new T.Shape(),
    shaft = new T.Path(),
    lining = new T.MeshPhongMaterial({ color: 0x212632 });
  ceiling.absarc(0, 0, 11.48, 0, tau, false);
  shaft.absarc(0, -lab.position.z, 3.75, 0, tau, true);
  ceiling.holes.push(shaft);
  mesh(lab, new T.ShapeGeometry(ceiling, 48).rotateX(PI / 2), lining, 0, 9.91);
  const lid = mesh(lab, new T.CircleGeometry(3.78, 96).rotateX(PI / 2), lining, 0, 9.92, -lab.position.z);
  const machine = machinery(lab, m, uniforms);
  return {
    ship,
    lab,
    illumination,
    belly,
    lid,
    secret,
    hatch,
    stars,
    zeiss,
    sky,
    gallery,
    glass,
    machine,
    dome,
  };
}
