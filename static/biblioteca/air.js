import * as T from 'three';
import { random, sides, tau } from './kit.js';

// +Z is the takeoff direction. Cross sections taper to the nose and tail.
export function airliner(face) {
  const white = 0xfff8ef,
    blue = 0x39b7f4,
    dark = 0x233a57;
  const sections = [
    [-18, 0.22, 1.7],
    [-10, 1.85, 0.2],
    [10, 1.95, 0],
    [14, 1.61, -0.12],
    [16, 1, -0.48],
    [17, 0.26, -0.51],
  ];
  function ring([z, r, y], i) {
    const a = (i * tau) / 10;
    return [Math.sin(a) * r, y + Math.cos(a) * r, z];
  }
  for (let j = 1; j < sections.length; j++) {
    for (let i = 0; i < 10; i++) {
      const cap = i < 2 || i > 7;
      const a = sections[j - 1],
        b = sections[j];
      face(
        j === 4 && cap ? dark : cap ? white : i === 2 || i === 7 ? blue : 0x8593a7,
        ring(a, i),
        ring(a, i + 1),
        ring(b, i + 1),
        ring(b, i),
      );
    }
  }
  face(blue, [0, 1, -17], [0, 7.3, -18], [0, 7.3, -15], [0, 1, -9]);
  for (const s of sides) {
    const at = (x, y, z) => [x * s, y, z];
    face(white, at(1, -0.42, 4), at(17, 0.74, -5), at(17, 0.74, -7), at(1, -0.42, -3));
    face(blue, at(17, 0.74, -5), at(18, 2, -6), at(18, 2, -7), at(17, 0.74, -7));
    face(white, at(0, 1, -12), at(6, 1.6, -16), at(6, 1.6, -18), at(0, 1, -16));
    face(s > 0 ? 0xef4138 : 0x35ffad, at(17, 1, -5), at(18, 2, -6), at(18, 2, -7), at(17, 1, -7), 2);
    face(0xfff3cb, at(3, 0, 3.2), at(4, 0, 2.9), at(4, -0.7, 2.9), at(3, -0.7, 3.2), 1);
    // Paired nacelles, dark intake discs and cabin stripe.
    const point = (i, z) => at(6 + 1.1 * Math.cos((i * tau) / 8), -1.18 + 1.1 * Math.sin((i * tau) / 8), z);
    for (let i = 0; i < 8; i++) {
      face(i < 4 ? blue : dark, point(i, -1), point(i, 3), point(i + 1, 3), point(i + 1, -1));
      face(dark, point(i, 3), point(i + 1, 3), at(6, -1.18, 3));
    }
    face(dark, at(1.83, 0.23, -9), at(1.96, 0.23, 10), at(1.96, 0.55, 10), at(1.83, 0.55, -9));
  }
}

// Accelerate along the strip, rotate, then bank out over the Río de la Plata.
// Finish the turn beyond the flyable shoreline, clear of both player ships.
export function departure(jet, time) {
  const t = (time + 9) % 46;
  const roll = Math.min(t, 11);
  const distance = 2.9 * roll * roll + Math.max(0, t - 11) * 63.8;
  const climb = Math.max(0, distance - 314);
  const arc = Math.max(0, climb - 55);
  const yaw = Math.min(1.03, arc / 197);
  const straight = arc - 197 * yaw;
  const h = Math.min(1, climb / 94);
  jet.position.set(
    321 + 197 * (1 - Math.cos(yaw)) + straight * Math.sin(yaw),
    2.45 + 0.24 * climb * h,
    -739 + distance - arc + 197 * Math.sin(yaw) + straight * Math.cos(yaw),
  );
  jet.rotation.set(-0.235 * h, yaw, -0.31 * Math.sin((yaw * Math.PI) / 1.03), 'YXZ');
}

// One flock per patch of sky. Only flock centres and panic response are
// integrated on the CPU. Wings, individual spacing and escape arcs run on GPU.
export function gulls(scene, night, time) {
  const rng = random(891);
  const groups = [
    [-16, 155, 401],
    [35, 140, 273],
    [-31, 122, 165],
    [64, 36, 79],
    [-110, 60, -71],
    [-302, 104, 68],
    [224, 121, 335],
    [335, 100, -36],
    [135, 135, -240],
    [-238, 178, -293],
  ].map(([x, y, z], i) => ({
    x,
    y,
    z,
    center: new T.Vector3(),
    alarm: 0,
    phase: i === 0 ? -Math.PI / 2 : rng() * tau,
  }));
  const geo = new T.InstancedBufferGeometry();
  const shape = [];
  for (const s of sides) {
    const root = [0, 0, 0.42],
      elbow = [0.68 * s, 0.28, 0.14],
      tip = [1.49 * s, 0.07, -0.38];
    shape.push(
      ...root,
      ...elbow,
      0,
      0,
      -0.32,
      ...elbow,
      0.71 * s,
      0.24,
      -0.25,
      0,
      0,
      -0.32,
      ...elbow,
      ...tip,
      0.71 * s,
      0.24,
      -0.25,
    );
  }
  shape.push(-0.16, 0, -0.65, 0, 0.08, 0.49, 0.16, 0, -0.65);
  geo.setAttribute('position', new T.Float32BufferAttribute(shape, 3));
  const count = 16;
  const phase = new T.InstancedBufferAttribute(new Float32Array(groups.length * count), 1);
  geo.setAttribute('course', phase);
  const flock = new T.InstancedBufferAttribute(new Float32Array(groups.length * count * 4), 4).setUsage(
    T.DynamicDrawUsage,
  );
  geo.setAttribute('flock', flock);
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { night, time },
    vertexShader: `
      uniform float time,night;
      attribute vec4 flock;
      attribute float course;
      varying vec3 shade;
      void main(){
        float seed=float(gl_InstanceID % ${count});
        float phase=seed*2.4;
        float a=course+.28*sin(phase+time);
        float panic=flock.w;
        vec2 offset=vec2(cos(phase),sin(phase));
        vec2 dir=normalize(vec2(cos(a),sin(a))+offset*(.35+1.6*panic));
        vec3 p=flock.xyz;
        p.xz+=offset*(5.+mod(seed*7.,18.)+panic*(33.+mod(seed,9.)*4.));
        p.y+=7.*sin(phase*1.7)+sin(a)*2.+panic*(16.+cos(phase*4.)*19.);
        vec3 v=position;
        float flap=sin(time*(13.+mod(seed,5.))+phase);
        v.y+=abs(v.x)*(.36*flap*(.4+panic+.6*sin(a))+.22*cos(a));

        shade=mix(vec3(.064,.047,.068),vec3(1.,.88,.69),step(.36,fract(seed*.381))*(1.-smoothstep(.68,1.45,abs(v.x))));
        shade*=1.-night*.64;
        v*=smoothstep(3.,12.,distance(cameraPosition,p))*(1.-smoothstep(290.,391.,distance(cameraPosition,flock.xyz)));
        p+=vec3(dir.x,0.,dir.y)*v.z+vec3(-dir.y*v.x,v.y,dir.x*v.x);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `varying vec3 shade;void main(){gl_FragColor=vec4(shade,1.);}`,
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.name = 'Startled gulls';
  scene.add(mesh);
  return (dt, camera, library, galileo) => {
    let n = 0;
    for (const g of groups) {
      const t = time.value * 0.39 + g.phase;
      g.center.set(g.x + 24 * Math.sin(t), g.y + 4 * Math.cos(t * 0.53), g.z - 24 * Math.cos(t));
      const near =
        g.center.distanceToSquared(library) < 94 ** 2 ||
        (galileo.y > 0 && g.center.distanceToSquared(galileo) < 94 ** 2);
      g.alarm = T.MathUtils.damp(g.alarm, near ? 1 : 0, near ? 0.81 : 0.27, dt);
      if (camera.position.distanceToSquared(g.center) > 400 ** 2) continue;
      for (let i = 0; i < count; i++) {
        phase.setX(n, t);
        flock.setXYZW(n++, g.center.x, g.center.y, g.center.z, g.alarm);
      }
    }
    geo.instanceCount = n;
    phase.needsUpdate = flock.needsUpdate = true;
  };
}
