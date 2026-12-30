import * as T from 'three';
import { builder, random } from './kit.js';
import { eclipse } from './facades.js';
import { airliner, departure } from './air.js';

// Match the haze on the river, the gardens and the city to the bottom of the
// sky panorama. The map boundary disappears before the flight camera's far clip.
export const mist = `
  vec3 air(vec3 c,float d){
    vec3 haze=mix(vec3(.83,.372,.221),vec3(.127,.052,.088),night);
    float f=smoothstep(180.,1560.,d);
    return mix(c,haze,f*(.9+.1*f));
  }`;

// The two normal fields drift in opposite directions. Ordinary mip filtering
// suppresses the short waves first as the camera climbs.
export const reflections = `
  uniform sampler2D ripples;
  uniform float time;
  vec3 waterColor(vec2 p,vec3 v,vec2 slope,float river){
    vec3 a=texture2D(ripples,p/118.+time*vec2(.003,.012)).rgb-.5;
    vec3 b=texture2D(ripples,p.yx/47.-time*vec2(.016,.005)).rgb-.5;
    vec2 n=(a.xy+b.yx*.56)*(.082+.051*river)+slope;
    vec3 d=reflect(v,normalize(vec3(n.x,1.,n.y)));
    vec3 sky=horizon(normalize(vec3(d.x,.028+abs(d.y)*.96,d.z)));
    vec3 body=mix(vec3(.018,.092,.094),vec3(.023,.085,.135),river);
    body*=mix(vec3(1.),vec3(.19,.22,.41),night)*(1.+a.z*.54);
    float fresnel=pow(1.-abs(v.y),3.);
    vec3 c=mix(body,sky,.32+.54*fresnel);
    vec3 sun=normalize(vec3(.46,.09,-.88));
    float path=dot(normalize(v.xz+vec2(.00001)),sun.xz);
    float glint=max(0.,dot(d,sun));
    float gold=pow(max(path,0.),55.)*exp(-abs(v.y)*3.2)*(.63+a.z+b.z*.55);
    c+=vec3(1.,.49,.18)*(gold+1.18*pow(glint,215.))*(1.-night);
    c+=night*vec3(.052,.083,.144)*(.4+.6*fresnel);
    c+=vec3(.014,.027,.042)*(a.z+b.z)*(.75+fresnel);
    return c;
  }`;

// Identical vertices along the Costanera keep the surfaces watertight even
// when looking almost horizontally down the bank.
export function coast() {
  const points = [];
  for (let i = -120; i <= 120; i++) {
    const z = i * 20;
    const x =
      389 + 9 * Math.sin(z * 0.019) + 5 * Math.cos(z * 0.053) - 39 * Math.exp(-(((z - 56) / 145) ** 2));
    points.push([x, z]);
  }
  function strip(water) {
    const geo = new T.PlaneGeometry(1, 1, 1, points.length - 1);
    const pos = geo.attributes.position;
    points.forEach(([x, z], i) => {
      pos.setXYZ(i * 2, water ? x : -2400, 0, z);
      pos.setXYZ(i * 2 + 1, water ? 2400 : x, 0, z);
    });
    return geo;
  }
  return [strip(false), strip(true), points];
}

export function grovesFromAbove(scene, assets, { night, libraryPos, domePos }) {
  const rng = random(857);
  const canopy = new T.ShaderMaterial({
    uniforms: { img: { value: assets.crowns }, night, libraryPos, domePos },
    vertexShader: `
      ${eclipse}
      varying vec2 v;
      varying vec3 tint, light;
      varying float dist;
      void main(){
        vec3 center=instanceMatrix[3].xyz;
        vec3 view=cameraPosition-center;
        dist=length(view);
        vec3 front=view/max(.001,dist);
        vec3 right=normalize(vec3(front.z,0.,-front.x)+vec3(.00001,0.,0.));
        vec3 up=cross(front,right);
        float size=instanceMatrix[0].x;
        float species=instanceMatrix[2].z-1.;
        v=(uv+vec2(mod(species,2.),floor(species*.5)))*.5;
        vec3 sun=normalize(vec3(.9,1.,-1.7));
        light=vec3(dot(sun,right),dot(sun,up),dot(sun,front));
        tint=instanceColor*(1.-.53*shipShade(center));
        vec3 p=center+right*position.x*size+up*position.y*mix(instanceMatrix[1].y,size,abs(front.y));
        gl_Position=dist<46.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform sampler2D img; uniform float night;
      varying vec2 v;
      varying vec3 tint, light;
      varying float dist;
      ${mist}
      void main(){
        vec4 crown=texture2D(img,v);
        if(crown.a<.39)discard;
        vec2 uv=(crown.gb-.5)*vec2(2.,-2.);
        vec3 normal=vec3(uv,sqrt(max(.0,1.-dot(uv,uv))));
        float sun=smoothstep(-.28,.95,dot(normal,light));
        vec3 color=tint*(.22+.98*crown.r)*(vec3(.24,.32,.43)+vec3(1.21,.91,.56)*sun);
        color*=mix(vec3(1.),vec3(.11,.16,.33),night);
        gl_FragColor=vec4(air(color,dist),1.);
      }`,
  });
  const bark = new T.ShaderMaterial({
    uniforms: { night },
    vertexShader: `
      uniform float night;
      varying vec3 wood;
      ${mist}
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        float d=distance(cameraPosition,p.xyz);
        wood=air(vec3(.082,.048,.033)*(1.-.84*night),d);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: 'varying vec3 wood;void main(){gl_FragColor=vec4(wood,1.);}',
  });
  const batch = builder(scene, { leaf: canopy, bark });
  const palette = [0xb180ca, 0x607244, 0x8a9e4e, 0x506c43];
  function plant(x, z, k, h) {
    const tint = new T.Color(palette[k]).multiplyScalar(0.68 + rng() * 0.65);
    const palm = k === 1;
    batch.put(
      'leaf',
      'leaf',
      tint,
      x,
      h * (palm ? 0.91 : 0.71),
      z,
      h * (palm ? 1.16 : 1.58 + rng() * 0.57),
      h * (palm ? 0.62 : 1.15 + rng() * 0.27),
      k + 1,
    );
  }
  for (const [x, z, h] of assets.barrio.trees) {
    const kind = rng() < 0.066 ? 0 : rng() < 0.6 ? 2 : 3;
    plant(x, z, kind, h);
    if (h > 11) plant(x + h * 0.49, z + h * 0.22, kind, h * (0.56 + rng() * 0.34));
  }
  for (const [x, z, k, s] of assets.trees) {
    batch.put('twig', 'bark', 0x493429, x, 4.8 * s, z, 0.74 * s, 9.6 * s, 0.74 * s);
    plant(x, z, k, 11.4 * s);
  }
  batch.flush();
}

// Keep the original geometry while on foot or on deck. Outside the cabin the
// small pipes subtend a few pixels and the dome is across the park.
export function flightDetail(library, dome) {
  const pipes = [];
  const rod = new T.CylinderGeometry(0.5, 0.5, 1, 10);
  library.traverse((o) => {
    if (o.isInstancedMesh && o.name === 'metal' && o.geometry.parameters?.radialSegments === 24)
      pipes.push([o, o.geometry]);
  });
  const shell = dome.geometry;
  const proxy = new T.SphereGeometry(10, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
  const pos = new T.Vector3();
  return (camera) => {
    const far = camera.position.distanceToSquared(library.position) > 60 * 60;
    for (const [o, detail] of pipes) o.geometry = far ? rod : detail;
    dome.getWorldPosition(pos);
    dome.geometry = camera.position.distanceToSquared(pos) > 112 * 112 ? proxy : shell;
  };
}

// One unlit coastal mesh, including marina berths and sailing boats. Positions
// along each channel are evaluated on the GPU, with no per-boat updates.
export function waterfront(scene, bank, night, time) {
  const points = [],
    colors = [],
    motion = [];
  const rng = random(479);
  let speed = 0,
    channel = 0,
    origin = 0;
  function face(rgb, a, b, c, d, lit = 0) {
    const tint = new T.Color(rgb);
    for (const v of d ? [a, b, c, c, d, a] : [a, b, c]) {
      points.push(...v);
      colors.push(tint.r, tint.g, tint.b);
      motion.push(speed, lit, origin, channel);
    }
  }
  function panel(x, y, z, w, d, color, lit = 0) {
    face(
      color,
      [x - w / 2, y, z - d / 2],
      [x + w / 2, y, z - d / 2],
      [x + w / 2, y, z + d / 2],
      [x - w / 2, y, z + d / 2],
      lit,
    );
  }
  function lamp(x, z, h) {
    panel(x, h, z, 1.85, 1.85, 0xffc578, 1);
    face(
      0xffc578,
      [x, h - 1, z - 0.88],
      [x, h - 1, z + 0.88],
      [x, h + 0.9, z + 0.88],
      [x, h + 0.9, z - 0.88],
      1,
    );
  }
  // Keep the quay just inside the land edge. The line of lamps follows each bend.
  for (let i = 1; i < bank.length; i++) {
    const [x, z] = bank[i],
      [u, v] = bank[i - 1];
    if (Math.abs(z) > 1050) continue;
    face(0xbda68f, [x, 0.57, z], [u, 0.57, v], [u - 4, 0.57, v], [x - 4, 0.57, z]);
    face(0x665b50, [x, 0.57, z], [u, 0.57, v], [u, -0.1, v], [x, -0.1, z]);
    lamp(x - 2, z, 1.1);
  }
  for (const [x, z] of [
    [378, 366],
    [392, -261],
    [385, 694],
  ]) {
    panel(x + 40, 0.85, z, 100, 5, 0xab8a6a);
    panel(x + 89, 0.86, z + 33, 4, 69, 0xc7b69e);
    for (let i = 0; i < 5; i++) lamp(x + 89, z + 16 * i, 1.21);
    for (let j = 0; j < 3; j++) {
      const a = x + 23 + j * 21;
      panel(a, 0.67, z + 26, 2.4, 50, 0xcbb296);
      lamp(a, z + 50, 1.09);
      for (let k = 1; k < 7; k++) {
        if (rng() < 0.18) continue;
        const u = a + (k % 2 ? -5 : 5),
          v = z + 7 * k;
        panel(u, 0.63, v, 7 + rng() * 4, 3.3, 0xe6dacf);
        panel(u, 1.3, v, 4, 2.2, rng() < 0.43 ? 0x376482 : 0xa58666);
      }
    }
  }
  // Airport terminal, control tower and the two strings of runway lamps.
  function block(x, y, z, w, h, d, rgb) {
    panel(x, y + h, z, w, d, rgb);
    for (const sign of [-1, 1]) {
      const a = x + (sign * w) / 2,
        b = z + (sign * d) / 2;
      face(0x53677a, [a, y, z - d / 2], [a, y + h, z - d / 2], [a, y + h, z + d / 2], [a, y, z + d / 2]);
      face(0x858589, [x - w / 2, y, b], [x + w / 2, y, b], [x + w / 2, y + h, b], [x - w / 2, y + h, b]);
    }
  }
  block(260, 0, -538, 23, 9, 161, 0xded5bd);
  block(268, 0, -413, 6, 22, 6, 0x929da0);
  block(268, 22, -413, 12, 5, 12, 0xeae5de);
  lamp(268, -413, 28);
  for (let z = -754; z < -260; z += 15) {
    for (const x of [309, 333]) panel(x, 0.6, z, 2.3, 2.3, 0xffe1c9, 1);
    if (z > -615 && z < -460) lamp(273, z, 5);
  }
  // Fast ferries in the inshore channels. Each wake extends out from
  // the transom in broken chevrons, well above the river's depth plane.
  for (let i = 0; i < 18; i++) {
    const x = 499 + (i % 3) * 54,
      z = 320 + Math.floor(i / 3) * 700 - 2100 + (i % 3) * 215;
    speed = [-12, 16, -10][i % 3];
    channel = i % 3 === 2 ? x : 0;
    origin = z;
    const at = (a, b, c) => [x + a, b, z + c * Math.sign(speed)];
    const stripe = i % 2 ? 0x16659c : 0xb33621;
    block(x, 0, z, 8, 2, 27, stripe);
    block(x, 2, z, 7, 3, 21, 0xffebd6);
    block(x, 5, z, 4, 1.1, 9, stripe);
    face(0xffebd6, at(-4, 2, 13.5), at(4, 2, 13.5), at(0, 2, 18));
    for (const s of [-1, 1]) {
      face(stripe, at(s * 4, 0, 13.5), at(s * 4, 2, 13.5), at(0, 2, 18), at(0, 0, 16));
      for (let j = -8; j <= 8; j += 3) lamp(x + s * 3.6, z + j, 3.9);
      for (let j = 0; j < 5; j++) {
        const a = 3.6 + j * 2.6,
          b = -10 - j * 10;
        face(
          j < 2 ? 0xc5e9e9 : 0x8cb8ce,
          at(s * a, 0.41, b),
          at(s * (a + 2.7), 0.41, b - 10),
          at(s * (a - 0.4), 0.41, b - 10),
          at(s * (a - 1.2), 0.41, b),
        );
      }
    }
    face(0xbddbeb, at(-3, 0.32, -13), at(3, 0.32, -13), at(0, 0.32, -43));
  }
  channel = 0;
  for (let i = 0; i < 42; i++) {
    const x = 638 + rng() * 402,
      z = rng() * 2200 - 1100;
    origin = z;
    speed = (rng() > 0.5 ? 1 : -1) * (1.7 + rng() * 4);
    const sign = Math.sign(speed),
      h = 8 + rng() * 12;
    const at = (a, b, c) => [x + a, b, z + c * sign];
    face(0x465566, at(-2, 1, -6), at(2, 1, -6), at(2, 0.12, -6), at(-2, 0.12, -6));
    face(0xffebd0, at(-2, 1, -6), at(2, 1, -6), at(2, 1, 3), at(-2, 1, 3));
    face(0xffebd0, at(-2, 1, 3), at(2, 1, 3), at(0, 1, 7));
    for (const side of [-1, 1]) {
      face(0x586275, at(side * 2, 0, -6), at(side * 2, 1, -6), at(side * 2, 1, 3), at(side * 2, 0, 3));
      face(0x9cafba, at(side * 1.75, 0.16, -4), at(side * 3, 0.16, -7), at(side * 6, 0.16, -24));
    }
    face(i % 6 ? 0xffedcf : 0xee7748, at(0, 2, 0), at(0, h, 0), at(1, 2, -6));
    face(0xe2d4be, at(0, 2, 1), at(0, h * 0.86, 1), at(-1, 2, 6));
    lamp(x, z, h);
  }
  function mesh(material) {
    const geo = new T.BufferGeometry();
    for (const [key, data, n] of [
      ['position', points, 3],
      ['color', colors, 3],
      ['motion', motion, 4],
    ])
      geo.setAttribute(key, new T.Float32BufferAttribute(data, n));
    points.length = colors.length = motion.length = 0;
    const part = new T.Mesh(geo, material);
    scene.add(part);
    return part;
  }
  const material = new T.ShaderMaterial({
    uniforms: { night, time },
    side: T.DoubleSide,
    vertexColors: true,
    vertexShader: `
      uniform float time,night;
      attribute vec4 motion;
      varying vec3 tint;
      ${mist}
      void main(){
        vec3 p=(modelMatrix*vec4(position,1.)).xyz;
        // Wrap by the boat centre, keeping the wake and hull together.
        if(motion.x!=0.){
          float z=mod(motion.z+motion.x*time+2200.,4400.)-2200.;
          if(motion.w>0.){
            // The outer service sweeps in from open water and back out.
            // Rotate hull, lights and wake together along the tangent.
            float r=length(vec2(z-300.,180.));
            vec2 dir=normalize(vec2(.68*(z-300.)/r,1.));
            p.xz=vec2(motion.w+.68*(r-180.),z)
                 +mat2(dir.y,-dir.x,dir.x,dir.y)*(p.xz-motion.wz);
          }else p.z+=z-motion.z;
        }
        float d=distance(p,cameraPosition);
        vec3 c=color*mix(vec3(1.,.85,.76),vec3(.08,.12,.24),night);
        if(motion.y>1.5)c+=color*(1.6+3.*step(.9,fract(time*.92)));
        else c+=motion.y*vec3(1.,.49,.17)*(.25+night*2.);
        tint=air(c,d);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: 'varying vec3 tint;void main(){gl_FragColor=vec4(tint,1.);}',
  });
  mesh(material).frustumCulled = false;
  speed = origin = 0;
  airliner(face);
  const jet = mesh(material);
  jet.name = 'Aeroparque departure';
  return () => departure(jet, time.value);
}
