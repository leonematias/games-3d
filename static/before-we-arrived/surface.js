import { expedition } from './landing.js';
import * as T from 'three';
import { batchBoxes, pi, group, box, cyl, model, lit, metal, tube, sun, panel } from './model.js';

function station(scene) {
  const base = group(scene, 0, 0, 0);
  const steel = 0x65594e,
    white = 0xe6dcc4,
    light = lit(0xffaa51, 4);
  cyl(base, steel, 0, 1.91, 0, 1.08, 22, 'x');
  for (const s of [-1, 1]) {
    const x = 5.6 * s;
    cyl(base, white, x, 1.96, 0, 1.73, 8.6, 'x');
    for (let j = -4; j <= 4; j++) cyl(base, j % 4 ? 0xb4a998 : steel, x + j, 1.96, 0, 1.76, 0.084, 'x');
    for (const dx of [-3, 0, 3]) {
      cyl(base, steel, x + dx, 2.02, 1.71, 0.364, 0.16, 'z');
      cyl(base, light, x + dx, 2.02, 1.8, 0.278, 0.041, 'z');
      box(base, steel, x + dx, 0.45, 0, 0.26, 0.9, 2.21);
    }
    cyl(base, steel, s * 9.961, 1.96, 0, 0.999, 0.24, 'x');
    cyl(base, white, s * 10.09, 1.96, 0, 0.904, 0.1, 'x');
    cyl(base, light, s * 10.15, 1.96, 0, 0.298, 0.04, 'x');
    for (let j = 0; j < 3; j++) {
      const z = -2.7 + j * 2.65;
      box(base, steel, s * 13, 0.6, z, 0.1, 1.33, 0.1);
      panel(base, s * 13, 1.3, z).rotation.x = 0.56;
    }
    tube(base, steel, 0.057, [0, 8, 0], [s * 2, 5.2, 0], [s * 4, 3.62, 0]);
    tube(base, steel, 0.085, [x, 1, 1], [x, 0.12, 3], [s * 11, 0.1, 4], [s * 13, 0.2, 2.7]);
    for (let i = 0; i < 4; i++)
      box(base, i === 1 ? 0xad572c : 0x978878, x + 2 + i * 0.78, 0.4, 2.4, 0.7, 0.8, 0.9);
  }
  // Airlock, handrails and service pipework.
  box(base, steel, 0, 1.52, 1.15, 1.82, 2.1, 0.73);
  box(base, white, 0, 1.53, 1.53, 1.58, 1.92, 0.08);
  cyl(base, steel, 0, 1.61, 1.6, 0.66, 0.113, 'z');
  cyl(base, 0xb3ab98, 0, 1.61, 1.67, 0.57, 0.065, 'z');
  cyl(base, steel, 0, 1.61, 1.73, 0.167, 0.096, 'z');
  box(base, light, 0, 2.37, 1.59, 0.83, 0.06, 0.072);
  for (const s of [-1, 1]) {
    tube(base, steel, 0.039, [s * 0.72, 0.09, 2.78], [s * 0.72, 0.98, 2.78], [s * 0.72, 1.53, 1.67]);
    for (const j of [0, 1]) {
      tube(
        base,
        steel,
        0.04,
        [s * 1.33, 1.41 - j * 0.18, 1.8],
        [s * 8.87, 1.41 - j * 0.18, 1.8],
        [s * 9.64, 0.25, 1.31],
      );
      for (let k = 0; k < 5; k++)
        cyl(base, 0xaba398, s * (1.45 + k * 1.72), 1.41 - j * 0.18, 1.8, 0.061, 0.09, 'x');
    }
    for (const dx of [3, 6, 9]) {
      for (let i = 0; i < 8; i++) {
        const a = (i * pi) / 4;
        cyl(
          base,
          steel,
          s * 5.6 + dx - 6 + 0.314 * Math.sin(a),
          2.02 + 0.314 * Math.cos(a),
          1.811,
          0.022,
          0.042,
          'z',
        );
      }
    }
  }
  cyl(base, steel, 0, 5, 0, 0.093, 10);
  cyl(base, steel, 0, 6, 0, 0.053, 2.5, 'x');
  cyl(base, white, 0, 7.1, 0.3, 0.86, 0.34, 'z', 0.23);
  cyl(base, steel, 0, 7.1, 0.61, 0.063, 0.68, 'z');
  cyl(base, light, 0, 10, 0, 0.076, 0.14);
  for (let i = 0; i < 4; i++) box(base, steel, 0, 0.148 * i, 2.7 - i * 0.31, 1.38, 0.18, 0.38);
  batchBoxes(base);
  return base;
}

// Continuous multi-scale relief keeps the survey tiles free of repeating ridges.
function hash(x, y) {
  let n = Math.imul(x, 73856093) ^ Math.imul(y, 19349663);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
}
function noise(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = x - i,
    v = y - j;
  const a = u * u * (3 - 2 * u),
    b = v * v * (3 - 2 * v);
  return (
    (1 - b) * ((1 - a) * hash(i, j) + a * hash(i + 1, j)) +
    b * ((1 - a) * hash(i, j + 1) + a * hash(i + 1, j + 1))
  );
}
const clamp = (x) => Math.min(1, Math.max(0, x));
export function surface(kind, texture) {
  const scene = new T.Scene(),
    yard = kind === 'yard',
    plain = kind === 'plain' || yard,
    ice = kind === 'ice';
  scene.fog = new T.FogExp2(0xd28c5e, 0.0102);
  const base = plain && !yard ? station(scene) : null;
  scene.add(new T.HemisphereLight(0xffe4cc, 0x7b5342, 0.95));
  const key = sun(scene, 34, 14, -41, 0xffbd85, 3.8, 32);
  const sky = new T.ShaderMaterial({
    uniforms: { dusk: { value: 0 } },
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 dir;
    void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 dir;uniform float dusk;
    void main(){
      vec3 n=normalize(dir);
      float d=distance(n,normalize(vec3(.45,.15,-1.)));
      vec3 c=mix(vec3(1.,.516,.24),vec3(.16,.058,.034),smoothstep(0.,.62,n.y));
      c+=vec3(1.,.62,.29)*(.022/(.012+d*d)+4.*(1.-smoothstep(.014,.016,d)));
      gl_FragColor=vec4(mix(c,vec3(.21,.079,.054),dusk*.88),1.);
    }`,
  });
  const dome = model(scene, new T.SphereGeometry(235, 48, 32), sky, 0, 0, 0);
  dome.castShadow = false;
  const { sin, cos, abs, hypot, exp } = Math;
  const path = (z) => 2.9 * sin(z * 0.208) + 1.8 * sin(z * 0.071);
  function height(x, z) {
    const r = hypot(x, z),
      dist = abs(x - path(z));
    const relief =
      1.6 * noise(x * 0.21, z * 0.21) +
      0.68 * noise(x * 0.53, z * 0.53) +
      0.28 * noise(x * 1.2, z * 1.2) +
      0.12 * noise(x * 3, z * 3);
    const ridge = clamp((r - 38) / 60) * (8 + 3 * sin(x * 0.06) + 1.85 * cos(z * 0.19) + 0.63 * relief);
    if (yard && r < 30) return 0;
    if (plain) return ridge + relief * (0.043 + 0.18 * clamp((r - 15) / 30));
    if (ice) return ridge + 0.26 * relief - 2.4 * clamp(1 - (r / 6) ** 2) + 1.65 * exp(-((r - 6) ** 2) / 1.9);
    const bank = clamp((dist - 3.8) / 10);
    return (
      ridge + bank * (5 + 2.4 * cos(z * 0.21) + 0.73 * relief) + 0.19 * relief + Math.min(1, dist * 0.23) - 1
    );
  }
  // Dense sampling at the lens, widening toward the far mountains.
  const floor = new T.PlaneGeometry(2, 2, 312, 312);
  const pos = floor.attributes.position,
    colors = [];
  const coord = (q) => q * 48 + Math.pow(q, 5) * 116;
  for (let i = 0; i < pos.count; i++) {
    const x = coord(pos.getX(i)),
      z = -coord(pos.getY(i)),
      y = height(x, z);
    pos.setXYZ(i, x, y, z);
    const exposed = ice && Math.hypot(x, z) < 5.6 && y < -0.32 && noise(x * 0.61, z * 0.61) > -0.21;
    const channel = kind === 'valley' && abs(x - path(z)) < 4.45 + noise(x, z);
    const c = new T.Color(exposed ? 0xabbcd0 : channel ? 0x785247 : 0x9a664e);
    c.multiplyScalar(
      0.81 + 0.26 * noise(x * 0.32, z * 0.32) + 0.21 * noise(x * 2, z * 2) + 0.16 * noise(x * 5, z * 5),
    );
    colors.push(c.r, c.g, c.b);
    floor.attributes.uv.setXY(i, x / 9 + 0.5, z / 9 + 0.5);
  }
  floor.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  // Preserve the normals inside the pit when restoring the uncut survey ground.
  floor.computeVertexNormals();
  const uncut = yard ? floor.index : null;
  const retaining = yard ? group(scene, 0, 0, 0) : null;
  if (yard) {
    // Cut out the surveyed footprint. The moving soil surface starts flush with the plain.
    const visible = [];
    const index = floor.index.array;
    for (let i = 0; i < index.length; i += 3) {
      const corners = index.subarray(i, i + 3);
      const x = corners.reduce((sum, k) => sum + pos.getX(k) / 3, 0);
      const z = corners.reduce((sum, k) => sum + pos.getZ(k) / 3, 0);
      if (x < 0 || x > 10 || Math.abs(z) > 12.5) visible.push(...corners);
    }
    floor.setIndex(visible);
    for (const x of [0, 10]) box(retaining, 0x654132, x, -1.04, 0, 0.34, 2.08, 25.36);
    for (const z of [-12.5, 12.5]) box(retaining, 0x654132, 5, -1.04, z, 10, 2.08, 0.34);
  }
  const excavated = floor.index;
  texture.wrapS = texture.wrapT = T.MirroredRepeatWrapping;
  const land = metal(0xffffff, 1, 0);
  Object.assign(land, { bumpMap: texture, bumpScale: 0.125, vertexColors: true });
  // Use the Mars Rover albedo as fine relief, preserving the blue of exposed ice.
  land.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\n diffuseColor.rgb *= .68 + texture2D(bumpMap,vBumpMapUv).r * 1.5;',
    );
  };
  const ground = model(scene, floor, land, 0, 0, 0);
  ground.castShadow = false;
  let seed = 42;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const rocks = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    metal(0xffffff, 0.91, 0),
    ice ? 2600 : 5100,
  );
  const corners = rocks.geometry.attributes.position;
  for (let i = 0; i < corners.count; i++) {
    const x = corners.getX(i),
      y = corners.getY(i),
      z = corners.getZ(i);
    const n = 1 + 0.34 * noise(x * 3 + z, y * 5);
    corners.setXYZ(i, x * n, y * n, z * n);
  }
  rocks.geometry.computeVertexNormals();
  const obj = new T.Object3D();
  for (let i = 0; i < rocks.count; i++) {
    const x = (rand() - 0.5) * (ice ? 36 : 100),
      z = (rand() - 0.5) * (ice ? 36 : 100);
    const r = (0.035 + rand() ** 6 * 0.54) * (ice ? 1.1 : plain ? 0.51 : 1);
    obj.position.set(x, yard && x > -15 && x < 13 && Math.abs(z) < 15 ? -3 : height(x, z), z);
    obj.rotation.set(rand() * 0.6, rand() * 6, rand() * 0.6);
    obj.scale.set(r * (1 + noise(x, z) * 0.44), r * 0.52, r * 0.93);
    obj.updateMatrix();
    rocks.setMatrixAt(i, obj.matrix);
    rocks.setColorAt(i, new T.Color(0x685044).multiplyScalar(0.41 + rand() * 1.2));
  }
  scene.add(rocks);
  rocks.castShadow = rocks.receiveShadow = true;
  let water;
  if (kind === 'valley') {
    const mat = new T.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader: `varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
      fragmentShader: `uniform float time;varying vec3 world;
      void main(){
        vec2 p=world.xz;
        float ripple=sin(12.*p.y+sin(p.x*3.+time)+time*3.)*.026+
          sin(32.*p.y+sin(8.*p.x-time*2.)+time*4.)*.018;
        vec3 n=normalize(vec3(.035*cos(6.*p.x+12.*p.y+time),1.,ripple));
        vec3 eye=normalize(cameraPosition-world), reflected=reflect(-eye,n);
        float glint=pow(max(0.,dot(reflected,normalize(vec3(.25,.18,-1.)))),290.);
        vec3 c=mix(vec3(.026,.108,.126),vec3(.86,.48,.26),pow(1.-max(0.,dot(eye,n)),4.));
        gl_FragColor=vec4(c+vec3(1.,.69,.39)*glint*2.,1.);
      }`,
    });
    water = model(scene, new T.PlaneGeometry(48, 105), mat, 0, 0, 0);
    water.rotation.x = -pi / 2;
    water.castShadow = false;
  }
  const animate = yard ? expedition(scene, key, sky, land) : null;
  return {
    scene,
    update(t, shot, u, camera) {
      dome.position.copy(camera.position);
      if (yard) {
        retaining.visible = t >= 390 && t < 480;
        floor.setIndex(retaining.visible ? excavated : uncut);
        // The three boreholes are different survey stops.
        ground.position.x = rocks.position.x = t < 507 ? 0 : t < 523 ? -8 : 6;
        animate(t);
      }
      if (base) base.visible = t < 120;
      scene.fog.density = yard ? 0.012 : t >= 244 ? 0.003 : t >= 173 ? 0.007 : 0.0102;
      if (water) {
        water.visible = t >= 181 && t < 212;
        water.position.y = 0.46 - 1.99 * clamp((t - 199) / 12);
        water.material.uniforms.time.value = t;
      }
    },
  };
}
