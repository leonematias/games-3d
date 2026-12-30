import * as T from 'three';
import { builder, group, random, tau, sides } from './kit.js';
import { facade } from './facades.js';

const skyGLSL = `
uniform sampler2D sunset;
uniform float night;
vec3 horizon(vec3 d){
  vec2 uv=vec2(.5+atan(d.x,-d.z)/6.283185,sqrt(max(0.,d.y)));
  vec3 c=texture2D(sunset,uv).rgb;
  c=mix(vec3(.91,.61,.47),c,smoothstep(-.008,.031,d.y));return mix(c*c,vec3(.013,.025,.074)+c*vec3(.125,.043,.03),night);
}`;
export async function loadPark() {
  const loader = new T.TextureLoader();
  const [sunset, shade, spill, pavement, trees, barrio] = await Promise.all([
    ...['ocaso.jpg', 'sombra.png', 'spill.png', 'barrio.jpg'].map((f) => loader.loadAsync('/games-3d/static/biblioteca/' + f)),
    ...['bosques', 'barrio'].map((name) => fetch('/games-3d/static/biblioteca/' + name + '.json').then((r) => r.json())),
  ]);
  return { sunset, shade, spill, pavement, trees, barrio };
}

export function parkScene(scene, w, assets) {
  const rand = random(928),
    time = { value: 0 },
    night = { value: 0 },
    energy = { value: 0 };
  const texture = (name) => w.materials[name].uniforms.img.value;
  const uniforms = {
    time,
    night,
    energy,
    sunset: { value: assets.sunset },
    shade: { value: assets.shade },
    pavement: { value: assets.pavement },
    mapSize: { value: assets.barrio.size },
    spill: { value: assets.spill },
    stone: { value: texture('stone') },
    grass: { value: texture('grass') },
    lift: { value: 0 },
    launch: { value: -1 },
  };
  const sky = new T.Mesh(
    new T.SphereGeometry(1, 40, 24),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 ray;void main(){ray=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}`,
      fragmentShader:
        skyGLSL +
        `varying vec3 ray;void main(){
      vec3 d=normalize(ray); vec3 c=horizon(d);
      vec3 f=d*440.; float star=fract(sin(dot(floor(f),vec3(12.,75.,48.)))*412.1);
      c+=night*step(.987,star)*smoothstep(.02,.27,d.y)*(1.-smoothstep(.02,.31,length(fract(f)-.5)));
      gl_FragColor=vec4(c,1.);
    }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);
  // Share one shoreline. Even a 20 cm gap between overlapping planes
  // disappears into a single depth value when viewed across the river.
  const shore = 373;
  const ground = new T.Mesh(
    new T.PlaneGeometry(1200 + shore, 2800).rotateX(-Math.PI / 2).translate((shore - 1200) / 2, 0, 0),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
    varying vec2 p;uniform sampler2D grass,shade,stone,pavement;uniform float night,lift,launch,mapSize;
    void main(){
      float r=length(p);
      if(r<21.45 || length((p-vec2(62.,47.))/vec2(36.,54.))<1.) discard;
      vec3 turf=texture2D(grass,p/5.).rgb*(.64+.71*texture2D(grass,p.yx/31.).r);
      vec3 c=turf*turf*vec3(1.34,.87,.76);
      float path=min(abs(r-102.)-2.,min(abs(r-25.)-2.,max(abs(p.x)-3.,-p.y)));
      path=min(path,abs(p.x-9.*sin(p.y*.03)+61.)-1.85);
      if(path<0.){
        c=texture2D(stone,p/4.).rgb*vec3(.7,.52,.42);
        c*=1.-.19*step(.487,max(abs(fract(p.x)-.5),abs(fract(p.y)-.5)))*(1.-smoothstep(.025,.2,fwidth(p.y)));
      }
      float sun=texture2D(shade,p/vec2(384.,-384.)+.5).r;
      sun*=1.-.7*(1.-smoothstep(13.,18.,length(p-vec2(-9.,16.))))*(1.-smoothstep(0.,14.,lift));
      c*=mix(vec3(.22,.31,.54),vec3(1.,.81,.64),sun)*(1.-.75*night);
      vec2 lamp=vec2(abs(p.x)-3.45,mod(p.y-25.+4.,8.)-4.);
      c+=vec3(1.,.47,.18)*.57/(1.+dot(lamp,lamp))*step(21.,p.y)*step(p.y,115.);
      if(r<42.&&launch>0.){
        vec2 pad=vec2(abs(p.x),p.y)-vec2(17.32,10.);
        float d=min(length(pad),length(p+vec2(0.,20.)));
        c+=vec3(.024,.31,.64)*smoothstep(.44,2.,launch)*(1.-smoothstep(7.,31.,lift))/(1.+d*d*.076);
      }
      // Blend out the detailed walking surface before reaching the first avenues.
      float edge=max(abs(p.x),abs(p.y));
      vec3 mapColor=texture2D(pavement,p/vec2(mapSize,-mapSize)+.5).rgb;
      mapColor*=mapColor*vec3(1.03,.81,.74)*(.76+.57*turf.r);
      c=mix(c,mapColor*(1.-.75*night),smoothstep(155.,185.,edge));
      float dist=distance(cameraPosition,vec3(p.x,0.,p.y));
      vec3 haze=mix(vec3(.83,.37,.22),vec3(.043,.026,.082),night);
      c=mix(c,haze,smoothstep(205.,1210.,dist)*.76);
      gl_FragColor=vec4(c,1.);
    }`,
    }),
  );
  scene.add(ground);
  const water = new T.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:
      skyGLSL +
      `
    varying vec3 p;uniform float time,lift,energy,launch;
    // Arrival time of a pressure wave from each of the three engine pads.
    vec3 surge(vec2 delta,float t){
      float r=length(delta);
      float front=t*.99-r*.128;
      float pressure=smoothstep(0.,.28,front)*(1.-smoothstep(7.,12.,front));
      float crest=sin(front*16.+sin(delta.x*4.)*.45+sin(delta.y*6.)*.19);
      float foam=pow(.5+.5*crest,6.)*.34+exp(-r*.34);
      return pressure*vec3(delta/max(.01,r)*crest*.112,foam)/(1.+r*.08);
    }
    void main(){
      vec3 v=normalize(p-cameraPosition);
      // Filter the reflected sky's moving normals at the pixel footprint.
      float pixel=max(length(dFdx(p.xz)),length(dFdy(p.xz)));
      float a=.023*sin(15.*p.z+time*2.+sin(5.*p.x+time))*(1.-smoothstep(.06,.21,pixel))
             +.018*sin(p.x*8.+time+sin(p.z*2.))*(1.-smoothstep(.1,.39,pixel))
             +.009*sin(p.z*.28+time*.55+sin(p.x*.17))*(1.-smoothstep(2.,10.,pixel));
      float waves=energy*(1.-smoothstep(0.,24.,lift))*(1.-smoothstep(17.,22.,length(p.xz)))
        *sin(length(p.xz)*2.3-time*8.+sin(p.x*.9)+sin(p.y+p.z));
      vec3 spray=vec3(0.);
      if(launch>.39&&launch<19.&&length(p.xz)<22.){
        spray=surge(p.xz-vec2(17.32,10.),launch-.4)+surge(p.xz-vec2(0.,-20.),launch-.85)
             +surge(p.xz-vec2(-17.32,10.),launch-1.3);
      }
      vec2 slope=vec2(a*.36,a*.72)+waves*.027+spray.xy;
      vec3 d=reflect(v,normalize(vec3(slope.x,1.,slope.y)));
      vec3 sky=horizon(normalize(vec3(d.x,.1+abs(d.y)*.68,d.z)));
      vec3 c=mix(vec3(.018,.063,.08),sky,.39+.28*pow(1.-abs(v.y),3.));
      // Mirror the bottom of the gallery and its luminous circular trim
      // at their actual heights. Limit the reflection to the launch pool.
      if(length(p.xz)<22. && lift<32. && d.y>.01){
        vec2 q=p.xz+d.xz*((5.73+lift-p.y)/d.y);
        float r=length(q),fade=1.-smoothstep(6.,32.,lift);
        float rim=exp(-abs(r-15.)*.73);
        vec3 underside=vec3(.016,.033,.056)+energy*vec3(.004,.036,.065);
        c=mix(c,underside,fade*(1.-smoothstep(12.,16.,r)));
        c+=fade*rim*mix(vec3(.42,.19,.075),vec3(.04,.4,.74),energy);
      }
      c+=vec3(.24,.85,1.65)*spray.z;
      c+=vec3(1.,.44,.15)*pow(max(0.,dot(d,normalize(vec3(.46,.1,-.88)))),110.);
      gl_FragColor=vec4(c,1.);
    }`,
  });
  for (const [x, z, rx, rz] of [
    [0, 0, 21.6, 21.6],
    [62, 47, 36.1, 54.1],
  ]) {
    const pool = new T.Mesh(new T.CircleGeometry(1, 96).rotateX(-Math.PI / 2), water);
    pool.position.set(x, -0.06, z);
    pool.scale.set(rx, 1, rz);
    scene.add(pool);
  }
  const m = {
    plain: new T.MeshPhongMaterial({ shininess: 22, specular: 0x302820 }),
    lit: new T.MeshBasicMaterial(),
    metal: new T.MeshPhongMaterial({ shininess: 38, specular: 0x877569 }),
    glass: new T.MeshPhongMaterial({
      transparent: true,
      opacity: 0.23,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  };
  const park = group(scene),
    b = builder(park, m);
  for (const s of sides) {
    for (let j = 0; j < 12; j++) {
      const z = 25 + j * 8;
      b.put('pin', 'plain', 0x262127, s * 3.45, 0.39, z, 0.15, 0.78, 0.15);
      b.put('pin', 'lit', 0xffd391, s * 3.45, 0.79, z, 0.16, 0.18, 0.16);
    }
    for (let j = 0; j < 6; j++) {
      const z = 32 + j * 11;
      b.box('plain', 0x88553c, s * 7, 0.52, z, 0.64, 0.15, 3.1);
      b.box('plain', 0x734233, s * 7.3, 0.81, z, 0.1, 0.65, 3.1);
      for (const k of sides) b.box('plain', 0x38343a, s * 7, 0.24, z + k, 0.43, 0.48, 0.12);
    }
  }
  b.flush();
  // Use the original meshes for nearby specimens and crossed foliage in the distance.
  const groves = [];
  ['JacarandaSpreading', 'CanaryIslandPalm', 'TipaBlanca', 'Gomero'].forEach((name, index) => {
    const src = w.land.getObjectByName(name);
    const mesh = new T.InstancedMesh(src.geometry, src.material, 64);
    mesh.frustumCulled = false;
    const matrices = [];
    for (const [x, z, k, s] of assets.trees)
      if (k === index) {
        const o = new T.Object3D();
        o.position.set(x, 0, z);
        o.rotation.y = rand() * tau;
        o.scale.setScalar(s * 0.01);
        o.updateMatrix();
        matrices.push(o);
      }
    for (let i = 0; i < 64; i++) mesh.setColorAt(i, new T.Color(0xc0a5af));
    groves.push({ mesh, matrices });
    scene.add(mesh);
  });
  const canopy = new T.ShaderMaterial({
    uniforms: { img: { value: texture('leaf') }, night },
    side: T.DoubleSide,
    vertexShader: `varying vec2 v;varying vec3 tint;varying float fog;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        float d=distance(cameraPosition,instanceMatrix[3].xyz);
        v=uv;tint=instanceColor*(.29+.71*smoothstep(3.,15.,p.y));
        fog=smoothstep(205.,1210.,d)*.73;
        gl_Position=d<48.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `uniform sampler2D img;uniform float night;varying vec2 v;varying vec3 tint;varying float fog;
      void main(){
        vec4 leaf=texture2D(img,v);
        if(leaf.a<.41)discard;
        vec3 c=leaf.rgb*tint*vec3(.76,.68,.59);
        vec3 haze=mix(vec3(.83,.37,.22),vec3(.043,.026,.082),night);
        gl_FragColor=vec4(mix(c*(1.-night*.78),haze,fog),1.);
      }`,
  });
  const materials = {};
  for (const kind of ['city', 'render']) {
    materials[kind] = facade(kind, { night, slope: { value: new T.Vector2(0.9, -1.7) } }, true);
    materials[kind].defines.PALERMO = 1;
  }
  const proxy = builder(scene, { leaf: canopy, render: materials.render });
  // Outlying groves share the leaf batch. Three cards, no trunk or per-frame tree work.
  const leaves = [0x83984e, 0x56744a, 0x405f3b, 0x668738, 0x99a35a, 0x846597];
  for (const [x, z, size] of assets.barrio.trees) {
    const tint = leaves[Math.floor(rand() * leaves.length)];
    const angle = rand() * tau;
    for (const yaw of [angle, angle + Math.PI / 2])
      proxy.put('leaf', 'leaf', tint, x, size * 0.7, z, size * 1.52, size * 1.4, 1, 0, yaw);
    proxy.put('leaf', 'leaf', tint, x, size, z, size * 1.52, size * 1.4, 1, -Math.PI / 2, 0, angle);
  }
  for (const [x, z, k, s] of assets.trees) {
    proxy.put('twig', 'render', 0x443326, x, 4 * s, z, 0.88 * s, 8 * s, 0.88 * s);
    for (let i = 0; i < 5; i++)
      proxy.put(
        'leaf',
        'leaf',
        k === 0 ? 0x9e6abe : 0x627b49,
        x,
        (i === 4 ? 10 : 8) * s,
        z,
        14 * s,
        12 * s,
        1,
        i === 4 ? -1.56 : 0,
        i * 0.8,
      );
  }
  proxy.flush();

  const city = group(scene);
  const blocks = builder(city, materials);
  const walls = [0xf3e8d6, 0x9a5745, 0xbcb1ad, 0xdab592, 0xd3d1bf, 0x819ea5, 0xe8cab1, 0xb57257];
  const roofs = [0x784338, 0x984b32, 0x464853, 0x685556];
  for (const [x, z, width, depth, h] of assets.barrio.buildings) {
    // Seed by address so changing one park block never reshuffles the skyline.
    const roll = random((x + 900) * 8192 + z * 2);
    const pick = (palette) => palette[Math.floor(roll() * palette.length)];
    const tint = pick(walls),
      style = roll(),
      side = roll() < 0.5 ? -1 : 1;
    const mass = (cx, cz, w, d, bottom, top) =>
      blocks.box('city', tint, cx, (bottom + top) / 2, cz, w, top - bottom, d);
    if (h >= 42) {
      // Slender apartment slabs on a broad base, with an offset penthouse.
      mass(x, z, width, depth, 0, 9);
      mass(x, z, width * 0.71, depth * 0.78, 9, h - 6);
      mass(x + side * width * 0.09, z, width * 0.47, depth * 0.57, h - 6, h);
    } else if (style < 0.21) {
      // L-shaped blocks with a lower return wing around the courtyard.
      mass(x, z - depth * 0.19, width, depth * 0.62, 0, h);
      mass(x + side * width * 0.26, z + depth * 0.31, width * 0.48, depth * 0.38, 0, h - 3);
    } else {
      mass(x, z, width, depth, 0, h);
      if (style < 0.4) {
        blocks.put('roof', 'render', pick(roofs), x, h + 1.65, z, width + 0.35, 3.3, depth + 0.35);
      } else if (style < 0.57) {
        mass(x, z + side * depth * 0.14, width * 0.78, depth * 0.63, h, h + 3);
      } else if (style < 0.73) {
        blocks.box('render', 0x90877e, x + side * width * 0.28, h + 1.3, z, 4, 2.6, depth * 0.54);
        blocks.put('pin', 'render', 0x494549, x + side * width * 0.28, h + 3.6, z, 2.9, 2, 2.9);
      }
    }
  }
  // Low, hazy silhouettes continue the skyline past the detailed street grid.
  const distant = random(773);
  for (let i = -16; i <= 5; i++)
    for (let j = -16; j <= 16; j++) {
      if (i >= -11 && j >= -11 && j <= 12) continue;
      for (const side of sides) {
        const h = 12 + 44 * distant() ** 2;
        blocks.box('render', 0xa99b8e, 67 * i + side * 16, h / 2, 67 * j, 29, h, 31 + 30 * distant());
      }
    }
  blocks.flush();
  const river = new T.Mesh(new T.PlaneGeometry(1300, 2800).rotateX(-Math.PI / 2), water);
  river.position.x = shore + 650;
  scene.add(river);
  return {
    m,
    uniforms,
    water,
    trees: assets.trees,
    update(dt, camera, dark, lift, power) {
      time.value += dt;
      night.value = dark;
      uniforms.lift.value = lift;
      energy.value = power;
      for (const { mesh, matrices } of groves) {
        let n = 0;
        for (const o of matrices)
          if (o.position.distanceToSquared(camera.position) < 65 ** 2 && n < 64) {
            // The pressure front reaches each trunk a little later. Keep
            // its roots planted, then settle to the original transform.
            const t = uniforms.launch.value - o.position.length() / 18;
            if (t > 0 && t < 14) {
              const angle = 0.085 * Math.sin(t * 5) * Math.sin(t * 0.75) * (1 - t / 14);
              o.rotation.x = angle;
              o.rotation.z = -angle * 0.7;
              o.updateMatrix();
            } else if (o.rotation.x !== 0) {
              o.rotation.x = o.rotation.z = 0;
              o.updateMatrix();
            }
            mesh.setMatrixAt(n++, o.matrix);
          }
        mesh.count = n;
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
