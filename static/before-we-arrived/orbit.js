import { entry } from './entry.js';
import * as T from 'three';
import { group, box, cyl, model, metal, lit, panel, pi, sun, decal } from './model.js';

function cargo(p, code) {
  const ship = group(p, 0, 0, 0);
  const foil = metal(0xe9ac4a, 0.27, 0.55),
    shell = 0xdad9d0,
    steel = 0x666972;
  cyl(ship, shell, 0.87, 0, 0, 0.617, 2.09, 'x');
  cyl(ship, shell, 2.03, 0, 0, 0.39, 0.24, 'x', 0.617);
  cyl(ship, steel, 2.17, 0, 0, 0.29, 0.06, 'x');
  for (const x of [-0.17, -0.08, 0.37, 1.48, 1.88])
    cyl(ship, x === 0.37 ? foil : steel, x, 0, 0, 0.633, 0.033, 'x');
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4,
      y = Math.cos(a),
      z = Math.sin(a);
    cyl(ship, shell, 0.88, y * 0.617, z * 0.617, 0.012, 2.06, 'x');
    cyl(ship, steel, -0.9, y * 0.59, z * 0.59, 0.021, 1.45, 'x');
    if (i % 2 === 0) {
      const tank = model(ship, new T.SphereGeometry(0.26, 24, 16), foil, -0.89, y * 0.34, z * 0.34);
      tank.scale.x = 2.87;
      cyl(ship, steel, -1.86, y * 0.31, z * 0.31, 0.125, 0.46, 'x', 0.217);
      cyl(ship, 0x181719, -2.093, y * 0.31, z * 0.31, 0.189, 0.013, 'x');
    }
  }
  for (const x of [-1.6, -0.78]) cyl(ship, steel, x, 0, 0, 0.62, 0.062, 'x');
  for (const s of [-1, 1]) {
    box(ship, steel, -1.41, 0, s * 0.82, 0.089, 0.087, 0.67);
    const wing = panel(ship, -1.41, 0, s * 2.47, 0.86);
    wing.rotation.order = 'YXZ';
    wing.rotation.y = pi / 2;
    wing.rotation.x = 0.38;
  }
  decal(ship, code, 0.93, 0.067, 0.63, 0.78, 0.237);
  box(ship, 0xbb5528, 0.91, -0.105, 0.62, 0.76, 0.058, 0.028);
  return ship;
}

export function orbit(camera, [mars, day, cloud, night]) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x010206);
  scene.add(camera);
  const points = [];
  for (let i = 1; i <= 3500; i++) {
    const a = i * 2.399963,
      y = 1 - i / 1751,
      xz = Math.sqrt(1 - y * y);
    points.push(190 * Math.cos(a) * xz, 190 * y, 190 * Math.sin(a) * xz);
  }
  const stars = new T.BufferGeometry();
  stars.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  scene.add(
    new T.Points(stars, new T.PointsMaterial({ color: 0x8c939e, size: 0.85, sizeAttenuation: false })),
  );
  const uniforms = {};
  for (const [key, value] of Object.entries({
    mars,
    day,
    cloud,
    night,
    earth: 1,
    time: 0,
    light: new T.Vector3(),
  }))
    uniforms[key] = { value };
  const world = model(
    scene,
    new T.SphereGeometry(10, 192, 96),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `varying vec2 st; varying vec3 n,world;
      void main(){st=uv;n=mat3(modelMatrix)*normal;world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
      fragmentShader: `varying vec2 st; varying vec3 n,world;
      uniform sampler2D mars,day,cloud,night;
      uniform float earth,time;
      uniform vec3 light;
      void main(){
        vec3 N=normalize(n),eye=normalize(cameraPosition-world);
        float d=dot(N,light), rim=1.-max(0.,dot(N,eye));
        vec3 surface=texture2D(mars,st).rgb*vec3(1.35,1.02,.91);
        vec3 air=vec3(.95,.38,.13);
        vec3 city=vec3(0.);
        if(earth>.5){
          vec3 land=texture2D(day,st).rgb;
          float water=smoothstep(.0,.05,land.b-land.r);
          float glint=pow(max(0.,dot(reflect(-light,N),eye)),46.);
          float clouds=texture2D(cloud,st+vec2(time*.0007,0.)).r;
          surface=mix(land*vec3(.72,.93,1.08)+water*glint*.86,vec3(1.2),pow(clouds,.64));
          city=texture2D(night,st).rgb*vec3(1.4,.9,.51)*(1.-clouds);
          air=vec3(.095,.401,1.);
        }
        vec3 c=surface*(.008+1.43*pow(max(0.,d),.69))+city*(1.-smoothstep(-.28,.06,d));
        c+=air*(pow(rim,3.)*.47+pow(rim,12.)*.75)*smoothstep(-.24,.27,d);
        gl_FragColor=vec4(c,1.);
      }`,
    }),
    0,
    0,
    0,
  );
  const halo = model(
    scene,
    new T.SphereGeometry(10.4, 192, 96),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      blending: T.AdditiveBlending,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 world;
      void main(){world=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 world;uniform float earth;uniform vec3 light;
      void main(){vec3 ray=normalize(world-cameraPosition);
        vec3 q=world-dot(world,ray)*ray;
        float glow=exp(-max(0.,length(q)-10.)*mix(22.,10.,earth));
        gl_FragColor=vec4(mix(vec3(.88,.33,.12),vec3(.06,.36,1.),earth),
          glow*smoothstep(-.2,.35,dot(normalize(q),light)));}
    `,
    }),
    0,
    0,
    0,
  );
  halo.frustumCulled = false;
  const rig = group(camera, 0, 0, 0);
  const descend = entry(rig);
  const ships = ['EX–03', 'HX–01', 'PV–02'].map((code) => cargo(rig, code));
  const probe = group(rig, 0, 0, 0);
  box(probe, 0xb6863d, 0, 0, 0, 1.46, 1.19, 1.24);
  for (const s of [-1, 1]) panel(probe, s * 2.49, 0, 0).rotation.x = 0.66;
  cyl(probe, 0xececec, 0, 0.88, 0, 0.94, 0.46, 'y', 0.16);
  cyl(probe, 0xb6b6b6, 0, 1.26, 0, 0.05, 0.49);
  cyl(probe, 0x80888e, 0, -0.786, 0, 0.433, 0.42);
  cyl(probe, lit(0x102134), 0, -1, 0, 0.392, 0.043);
  scene.add(new T.HemisphereLight(0xffead7, 0x98c9ff, 0.76));
  sun(scene, 16, 24, 9, 0xffefd9, 4.1);
  return {
    scene,
    update(t, shot, u) {
      const earth = t < 156 || (t >= 270 && t < 300);
      descend(t, u);
      uniforms.earth.value = +earth;
      uniforms.time.value = t;
      uniforms.light.value.set(0.84, 0.53, shot === 'night' ? -0.68 : 0.33).normalize();
      world.rotation.set(0.25, 0.012 * t + (earth ? 1 : 2), -0.23);
      probe.visible = shot === 'mapper';
      probe.position.set(2.9 - 3.5 * u, 0.2 - u, -7.8 - 3 * u);
      probe.rotation.set(0.2, 0.32 + u * 0.28, 0.31);
      ships.forEach((obj, i) => {
        obj.visible = t >= 270 && t < 316 && (i === 0 || shot === 'fleet' || shot === 'departure');
        obj.rotation.set(0.32, 0.05 - u * 0.22, 0.095);
        if (t >= 300) {
          obj.position.set(3.2 - 5.4 * u, 1.25 - 1.3 * u, -5.8 - 6.4 * u);
          obj.rotation.set(0.59, 1.94 + 0.21 * u, 0.19);
        } else if (shot === 'fleet') {
          obj.position.set(
            [1.05, -4.1, -3.5][i] + u * 2,
            [-0.62, 0.37, 2.66][i],
            [-7.5, -12, -15][i] - u * 1.9,
          );
          obj.rotation.y = -0.48 + 0.46 * u;
        } else if (shot === 'freight') {
          obj.position.set(-0.66 + u, 0.17, -4.86 + u);
          obj.rotation.set(0.23, 0.59 - u * 0.54, 0.1);
        } else if (shot === 'manifest') {
          obj.position.set(-0.59 - 0.56 * u, -0.07, -1.95 - 0.32 * u);
          obj.rotation.set(-0.06, 0.09 - 0.15 * u, 0.056);
        } else {
          obj.position.set(-5 + i * 5 + u * 9, (1 - i) * 1.22 + u * 2, -11 - i * 3 - 14 * u);
          obj.rotation.set(0.65, 0.94, 0.15);
        }
      });
    },
  };
}
