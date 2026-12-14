import * as T from 'three';
import { convoyShip } from '../buenos-aires/maritime.js';
import { Grove } from '../buenos-aires/grove.js';
import { Model, ball, cone, rng, v } from '../buenos-aires/model.js';
import { ramp, cloth, spar, floor } from './common.js';
import { createWater } from '../voyager/water.js';
import { group, add, mesh, metal, softShadow } from 'lab/features/effects.js';
import { beat } from 'lab/actors/articulation.mjs';

const { sin, cos, PI } = Math;
const sun = [-0.48, 0.162, -0.87];

function morning(scene) {
  scene.fog = new T.FogExp2(0xffdeb2, 0.014);
  const dome = mesh(
    scene,
    new T.SphereGeometry(360, 64, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        sun: { value: v(...sun).normalize() },
        time: { value: 0 },
        storm: { value: 0 },
        night: { value: 0 },
      },
      vertexShader: `varying vec3 dir;
    void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;
    uniform vec3 sun;
    uniform float time,storm,night;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){
      vec2 a=floor(p),u=fract(p);u=u*u*(3.-2.*u);
      return mix(mix(hash(a),hash(a+vec2(1,0)),u.x),mix(hash(a+vec2(0,1)),hash(a+1.),u.x),u.y);
    }
    void main(){
      vec3 d=normalize(dir);
      float a=distance(d,sun),h=max(0.,d.y);
      vec2 p=d.xz/(h+.07)*vec2(1.,2.)+time*.006;
      float n=.52*noise(p)+.27*noise(p*2.2)+.14*noise(p*4.5)+.07*noise(p*10.);
      vec3 sky=mix(vec3(1.,.833,.64),vec3(.205,.415,.47),smoothstep(0.,.62,h));
      vec3 cloud=mix(vec3(1.,.75,.52),vec3(.37,.425,.467),smoothstep(.1,.75,h+n*.32));
      sky=mix(sky,cloud,smoothstep(.44,.74,n)*smoothstep(0.,.12,h));
      sky+=vec3(.45,.24,.095)*exp(-3.7*a)+vec3(.65,.46,.23)*exp(-25.*a);
      vec3 dawn=mix(pow(sky,vec3(2.2)),vec3(5.,4.,2.8),1.-smoothstep(.032,.034,a));
      vec3 wet=mix(vec3(.028,.051,.075),vec3(.27,.31,.34),1.-n);
      vec3 dusk=mix(vec3(.63,.19,.075),vec3(.016,.026,.076),smoothstep(.0,.35,h+n*.13));
      gl_FragColor=vec4(mix(mix(dawn,wet,storm),dusk,night),1.);
    }`,
    }),
  );
  const water = createWater({
    level: 0,
    size: 340,
    segments: 360,
    speed: 0.53,
    waves: [
      [0.7, 0.71, 0.051, 9],
      [-0.8, 0.6, 0.037, 5],
      [0.32, 0.95, 0.021, 2.5],
      [0.91, -0.4, 0.016, 1.6],
    ],
    deep: '#608285',
    shallow: '#c6a885',
    sky: '#ffdda3',
    lightDir: sun,
    lightColor: '#ffd99c',
    opacity: 1,
    glint: 165,
    foam: 0.04,
    fog: { color: '#ffe8c6', near: 18, far: 136 },
  });
  const mat = water.mesh.material;
  mat.fragmentShader = mat.fragmentShader
    .replace(
      'vec3 V =',
      `
    vec2 q=vWorldPos.xz;
    n=normalize(n+vec3(.046*ripple(q*6.),0.,.038*ripple(q*11.)));
    vec3 V =`,
    )
    .replace(
      'col += uLightColor * spec;',
      `
    col *= vec3(.48,.56,.61);
    col += uLightColor * spec*2.2;
    col += vec3(.24,.127,.04)*pow(max(0.,dot(V.xz,-normalize(uLightDir.xz))),18.);


    col *= grade;
    for(int i=0;i<12;i++){
      vec3 hull=footprint[i];
      vec2 offset=q-hull.xy;
      float falloff=length(offset/(i<7?vec2(5.,11.):vec2(1.48,3.4)));
      col*=.38+.62*smoothstep(.52,1.3,falloff/hull.z);
    }
    `,
    );
  mat.fragmentShader = 'uniform vec3 footprint[12];uniform vec3 grade;\n' + mat.fragmentShader;
  mat.uniforms.grade = { value: v(1, 1, 1) };
  const footprint = Array.from({ length: 12 }, () => v(0, 0, 1));
  mat.uniforms.footprint = { value: footprint };
  scene.add(water.mesh);
  const sky = add(scene, new T.HemisphereLight(0xfff5eb, 0x9ac1d2, 1.45));
  const key = add(scene, new T.DirectionalLight(0xffcc91, 3.25), -7, 7, -6);
  const fill = add(scene, new T.DirectionalLight(0xffe9cb, 1.02), 4, 5, 6);
  const dawn = new T.Color(0xffdeb2),
    grey = new T.Color(0x6d818d),
    twilight = new T.Color(0x443443);
  return (t, eye, ships, boats) => {
    const rain = ramp(t, 135, 165),
      night = ramp(t, 242, 271);
    const flash = beat(t, 209, 0.05, 0.33) + beat(t, 216, 0.05, 0.39);
    sky.intensity = 1.32 - 0.84 * night + flash * 2;
    key.intensity = 3.6 - 2.85 * rain;
    fill.intensity = 1.16 - 0.57 * rain - 0.36 * night;
    sky.color.set(0xfff1de).lerp(grey, 0.55 * rain);
    scene.fog.color.copy(dawn).lerp(grey, rain).lerp(twilight, night);
    dome.position.copy(eye);
    const u = dome.material.uniforms;
    u.time.value = t;
    u.storm.value = rain;
    u.night.value = night;
    mat.uniforms.grade.value
      .set(1 - 0.78 * rain, 1 - 0.61 * rain, 1 - 0.38 * rain)
      .multiplyScalar(1 - 0.61 * night);
    water.uniforms.uFogColor.value.copy(scene.fog.color);
    [...ships, ...boats].forEach((o, i) => footprint[i].set(o.x, o.z, i < 7 ? 1 : t < 22 ? 0.001 : 1));
    water.uniforms.uTime.value = t;
  };
}

function shore(scene) {
  const r = rng(1580),
    trees = new Grove(),
    land = new Model();
  for (let i = -75; i < 75; i++) {
    for (let z = -5; z < 42; z++) {
      const pt = (x, d) => [x, floor(d), d];
      land.quad(
        z < 1 ? 0xbe8c59 : [0x98834b, 0x9d8650, 0xa3894e][Math.floor(r() * 3)],
        pt(i, z),
        pt(i, z + 1),
        pt(i + 1, z + 1),
        pt(i + 1, z),
      );
      if ((Math.abs(i) < 13 && z < 19) || z < 0) continue;
      if ((z > 32 || Math.abs(i) > 21) && r() < 0.087) trees.plant(i, 0.28, z, 1.6 + 3.3 * r(), r);
      for (let j = 0; j < 3; j++) {
        const h = r() * 0.58 + 0.11;
        land.form(
          cone,
          [0x827137, 0xb5944c, 0x605d32][j],
          i + r(),
          0.34 + h * 0.46,
          z + r(),
          0.06,
          h,
          0.05,
          0.2,
          0,
          r() - 0.7,
        );
      }
    }
  }
  for (let i = 0; i < 640; i++)
    land.form(ball, 0x936d45, r() * 20 - 10, 0.351, r() * 13, 0.071 * r(), 0.018, 0.04);
  const bank = land.mesh();
  bank.material = bank.material.clone();
  bank.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 bankPos;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbankPos=position;');
    shader.fragmentShader =
      'varying vec3 bankPos;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 st=bankPos.xz;
      float sand=fract(sin(dot(floor(st*139.),vec2(7.13,56.13)))*2847.);
      float moss=sin(st.x*1.82+sin(st.y*3.1))+sin(2.*st.y+sin(st.x*8.));
      diffuseColor.rgb*=(.79+.115*moss+.22*sand+.055*sin(st.y*41.+st.x*53.));
      diffuseColor.rgb*=mix(vec3(.36,.39,.41), vec3(1.), smoothstep(-2.4,-.38,bankPos.z));
    `,
      );
  };
  scene.add(bank);
  trees.addTo(scene);
  const birds = Array.from({ length: 11 }, (_, i) => {
    const body = group(scene),
      wings = [-1, 1].map((side) => {
        const wing = new Model();
        wing.tri(0x493d34, [0, 0, -0.09], [0, 0, 0.1], [side * 0.42, 0.1, 0.13]);
        return add(body, wing.mesh());
      });
    return (t) => {
      const a = t * 0.072 + i * 0.088;
      body.position.set(-16 + 15 * cos(a), 5 + 1.3 * sin(i * 11) + 0.6 * cos(a), -15 + 17 * sin(a) + i * 0.7);
      body.rotation.y = -a;
      wings.forEach(
        (w, k) => (w.rotation.z = (k ? 1 : -1) * (0.23 + 0.56 * sin(t * 6 + i) * Math.max(0, sin(a * 4)))),
      );
    };
  });
  return (t) => birds.forEach((move) => move(t));
}

// Loft a broad open launch in the scale and materials of The Two Foundations.
export function launch(parent) {
  const boat = group(parent);
  const planks = new Model();
  for (let i = 0; i < 25; i++) {
    const a = i / 25,
      b = (i + 1) / 25;
    const section = (u, side, y, f) => [
      (u - 0.5) * 6,
      0.44 + y,
      side * (0.1 + 1.08 * sin(PI * u) ** 0.72) * f,
    ];
    for (const s of [-1, 1]) {
      for (const [y, top, w, wide, c] of [
        [-0.97, -0.31, 0.08, 0.83, 0x542e21],
        [-0.31, 0.05, 0.83, 0.965, 0x95502a],
        [0.05, 0.17, 0.965, 1, 0x60301b],
        [0.17, 0.29, 1, 1.02, 0x284a4a],
        [0.29, 0.36, 1.02, 1.04, 0xb47036],
        [0.36, 0.39, 1.04, 0.94, 0xe2a360],
        [0.39, 0, 0.94, 0.84, 0x78432b],
      ]) {
        planks.quad(
          c,
          section(a, s, y, w),
          section(b, s, y, w),
          section(b, s, top, wide),
          section(a, s, top, wide),
        );
      }
    }
    planks.quad(
      [0x9b5d37, 0xb16d39, 0x794329][i % 3],
      section(a, 1, 0, 0.86),
      section(b, 1, 0, 0.86),
      section(b, -1, 0, 0.86),
      section(a, -1, 0, 0.86),
    );
  }
  for (const s of [-1, 1]) {
    planks.block(0x582f20, s * 2.96, 0.51, 0, 0.15, 1.06, 0.26);
    planks.block(0xb67b45, s * 1.79, 0.73, 0, 0.37, 0.1, 1.65);
  }
  for (const x of [-1.13, 0.15]) planks.block(0x855133, x, 0.635, 0, 0.345, 0.09, 1.96);
  boat.add(planks.mesh());
  softShadow(group(boat, 0, 0.004, 0), 3.7);
  return boat;
}

function fishery(scene) {
  const net = group(scene, -2.6, 0, 3.4);
  net.rotation.y = 0.19;
  const stakes = [];
  for (let i = 0; i < 6; i++) {
    const section = group(net, -i * 2, 0, 0);
    const wood = metal(0x593321, 0.91, 0);
    mesh(section, new T.CylinderGeometry(0.048, 0.07, 2.7, 9), wood, 0, -0.19, 0);
    for (let j = 0; j < 4; j++)
      mesh(
        section,
        new T.TorusGeometry(0.064, 0.013, 6, 14),
        metal(0xbf9559),
        0,
        0.51 + 0.024 * j,
        0,
      ).rotation.x = PI / 2;
    if (i < 5) {
      const lines = new Model();
      const knot = (u, j) => v(-u * 2, 0.54 - 0.19 * sin(PI * u) - 0.084 * j, 0);
      for (let k = 0; k < 20; k++) {
        const a = k / 20,
          b = (k + 1) / 20;
        lines.pole(0x613c23, knot(a, 0), knot(b, 0), 0.019);
        if (k % 5 === 2) lines.form(ball, 0xd39553, -2 * a, knot(a, 0).y, 0, 0.09, 0.049, 0.055);
        for (let j = 0; j < 7; j++) {
          lines.pole(0x593120, knot(a, j), knot(b, j + 1), 0.006);
          lines.pole(0x593120, knot(b, j), knot(a, j + 1), 0.006);
        }
      }
      section.add(lines.mesh());
    }
    stakes.push(section);
  }

  net.position.set(-16, 0, -4.8);
  return (t) => stakes.forEach((s, i) => (s.rotation.z = 0.06 * Math.sin(t + i)));
}
function transport(scene, i, extra) {
  const hull = launch(scene);
  const oars = [];
  for (const side of [-1, 1])
    for (const x of [-0.74, 0.54]) {
      const hinge = group(hull, x, 0.895, side * 1.03);
      const oar = new Model();
      oar.pole(0x75412b, v(0, 0, -side * 0.62), v(0, 0, side * 1.98), 0.035);
      oar.form(ball, 0xa06032, 0, 0, side * 1.84, 0.129, 0.047, 0.53);
      hinge.add(oar.mesh());
      oars.push([side, hinge]);
    }
  const crew = Array.from({ length: 5 }, (_, j) => extra(hull, (j === 0 ? 5 : j) + 5 * i));
  const rings = Array.from({ length: 6 }, () =>
    mesh(
      scene,
      new T.RingGeometry(0.89, 1, 38),
      new T.MeshBasicMaterial({ color: 0xfff7dc, transparent: true, depthWrite: false }),
    ),
  );
  return (t) => {
    const u = ramp(t, 22 + 2 * i, 42 + 3 * i);
    hull.visible = t >= 22;
    hull.position.set(
      [0, -8, 9, -16, 17][i] + (1 - u) * (i - 2) * 1.4,
      0.04 * sin(t * 1.64 + i),
      -32 + 26.3 * u,
    );
    hull.rotation.set(
      0.034 * sin(t * 1.7),
      PI / 2 + 0.2 * (i - 2) * u,
      0.023 * sin(1.52 * t) + 0.056 * beat(t, 42 + i * 3, 0.16, 0.45),
    );
    const phase = t * 2.87 + i;
    const stop = ramp(t, 39 + i * 3, 42 + i * 3);
    oars.forEach(([side, hinge], j) => {
      const angle = phase + 0.083 * (j % 2);
      hinge.rotation.set(
        side * (0.24 + 0.21 * sin(angle) - 0.33 * stop),
        side * 0.41 * cos(angle) * (1 - stop),
        0,
      );
      const x = hinge.position.x + 0.047;
      const marks = [-1, 1].map((s) => hinge.localToWorld(v(0, 0, -side * 0.57 - s * 0.088)));
      crew[j](t, x, 0.19, side * 0.475, PI / 2, {
        body: 'sit_idle',
        grip: true,
        lean: 0.18 - 0.69 * cos(angle) * (1 - stop),
        down: 0.08,
        turn: side * 0.31 * stop,
        hands: marks,
        afloat: true,
        visible: t >= 22 && t < 44 + j * 0.7 + i * 2,
        track: i === 0 ? 'oar' + j : null,
      });
    });
    crew[4](t, 1.76, 0.24, 0, -PI / 2, {
      body: 'sit_idle',
      afloat: true,
      turn: 0.52 * sin(t * 0.77 + i),
      visible: t >= 22 && t < 45 + i * 2,
    });
    rings.forEach((ring, j) => {
      const age = (t + j * 0.31) % 1.86;
      ring.visible = t > 25 && u < 1;
      ring.rotation.x = -PI / 2;
      ring.position.copy(hull.position).add(v(0, 0.08, 2 - 2.2 * age));
      ring.scale.set(0.4 + age * 1.2, 0.67 + 0.58 * age, 1);
      ring.material.opacity = 0.43 * (1 - age / 1.86);
    });
    return hull.position;
  };
}
export function river(scene, extra) {
  const light = morning(scene),
    birds = shore(scene),
    nets = fishery(scene);
  const boats = Array.from({ length: 5 }, (_, i) => transport(scene, i, extra));
  const fleet = [
    [0, -40, 2.65],
    [-24, -46, 2.18],
    [22, -51, 2.38],
    [-42, -67, 2],
    [42, -71, 2.21],
    [-9, -76, 2.07],
    [10, -86, 1.97],
  ].map(([x, z, s], i) => {
    const ship = add(scene, convoyShip());
    ship.scale.setScalar(s);
    const mast = group(ship, 0, 6.5, 0);
    const flag = cloth(mast, 1.44, 0.32, 0xaf2313);
    const hands = Array.from({ length: 6 }, (_, j) => extra(ship, j + i * 6));
    return (t) => {
      const sail = ramp(t, 0, 32 + i);
      ship.position.set(x + 5 * (1 - sail), 0.12 * cos(t + i), z - 31 * (1 - sail));
      ship.rotation.set(0.015 * cos(t * 0.65 + i), PI - 0.49 + 0.115 * i, 0.023 * sin(t * 0.91 + i));
      flag(t + i, 0.92);
      hands.forEach((pose, j) => {
        const signal = t > 4.7 + j * 0.37 && t < 18 + j * 0.7;
        const scale = (0.975 + 0.03 * (j % 3)) / s;
        pose(t, j % 2 ? 0.74 : -0.74, 0.73, j * 0.87 - 2, PI + (j % 2 ? -0.48 : 0.44), {
          afloat: true,
          visible: t < 60 || i === 0,
          body: signal ? (j % 3 === 0 ? 'point' : j % 3 === 1 ? 'wave' : 'idle') : 'idle',
          hands: j === 2 ? [[-0.32, 1.66, 0.38, ramp(t, 16, 18) * (1 - ramp(t, 21, 23))]] : [],
          turn: j === 2 ? -0.28 : signal ? 0.25 * sin(j + t) : 0.36 * cos(j + t * 0.5),
          down: signal ? -0.19 : 0.07,
        }).scale.setScalar(scale);
      });
      return ship.position.clone();
    };
  });
  const beach = group(scene, -2.3, 0.35, 1.8);
  spar(beach, [0, 0, 0], [0, 3.26, 0], 0.077);
  spar(beach, [-0.74, 2.53, 0], [0.74, 2.53, 0], 0.067);
  const post = group(scene, 2.54, 0.35, 1.75);
  spar(post, [0, 0, 0], [0, 3.7, 0], 0.054);
  const flag = cloth(group(post, 0, 3.65, 0), 1.82, 0.92, 0xc33019);
  return (t, eye) => {
    birds(t);
    nets(t);
    beach.visible = t >= 50;
    beach.rotation.z = (1 - ramp(t, 50, 55)) * 1.53;
    post.visible = t >= 52;
    flag(t, 0.23 + 0.77 * ramp(t, 63, 70));
    const ships = fleet.map((move) => move(t)),
      launches = boats.map((move) => move(t));
    light(t, eye, ships, launches);
    return { ship: ships[0], boat: launches[0] };
  };
}
