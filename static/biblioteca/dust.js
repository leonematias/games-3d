import * as T from 'three';
import { random, sides } from './kit.js';
import { cornerRelease } from './fracture.js';

const smooth = T.MathUtils.smoothstep;
export function dustFront(parent, atlas) {
  const rand = random(1359),
    clouds = [];
  // The first pressure leaks hug the joints. Later pulses collide with the
  // plaza and roll outward, leaving a thinner region below each engine.
  for (const s of sides)
    for (const k of sides) {
      for (const [start, count, size, speed, life] of [
        [4.2, 16, 4.2, 1.2, 5],
        [6.7, 25, 7.8, 2.2, 7],
        [9.6, 28, 9.5, 2.5, 8],
        [12.2, 32, 13, 3.4, 10],
        [14.6, 36, 15, 4.3, 12],
        [17.4, 30, 18, 5.2, 13],
        [20.5, 26, 21, 5.5, 14],
        [23.6, 21, 23, 5.2, 13],
        [26.2, 15, 18, 3.6, 10],
      ])
        for (let j = 0; j < count; j++) {
          const angle = j * 2.4 + rand() * 0.8;
          const dx = Math.cos(angle),
            dz = Math.sin(angle);
          clouds.push({
            x: s * 14,
            z: k * 8,
            dx,
            dz,
            roll: rand() - 0.5,
            start: start + rand() * 2.6,
            life: life * (0.8 + rand() * 0.55),
            speed: speed * (0.78 + rand() * 0.64),
            size: size * (0.56 + rand() * 0.65),
            bank: dx * s > 0.18 || k < 0 ? 0.72 + rand() * 0.55 : 0.34,
            tile: j % 4,
            position: new T.Vector3(),
          });
        }
    }
  // Fast ground-level wake reaches the camera after the main cloud.
  for (const s of sides)
    for (let i = 0; i < 52; i++) {
      const angle = rand() * 0.81;
      clouds.push({
        x: 14 * s,
        z: 11,
        dx: -s * Math.sin(angle) * 0.68,
        dz: Math.cos(angle),
        roll: rand() - 0.5,
        start: 12.6 + rand() * 3.2,
        life: 7.6 + rand() * 3.1,
        speed: 5.1 + rand() * 3.7,
        size: 6 + rand() * 5,
        bank: 0.54,
        tile: i % 4,
        position: new T.Vector3(),
      });
    }
  // Four continuous, pulsing cascades off the corner soffits. Sample the
  // moving lip at release time, so old dust stays behind as the hull climbs.
  for (const s of sides)
    for (const k of sides)
      for (let i = 0; i < 360; i++) {
        const start = 10.3 + (i + rand()) * 0.054;
        clouds.push({
          ...cornerRelease(s, k, start, rand),
          dx: s * (rand() - 0.28) * 1.7,
          dz: k * (rand() - 0.28) * 1.7,
          life: 3.5 + rand() * 2.3,
          size: (0.86 + rand() * 1.87) * (1 + 0.27 * Math.sin(start * 4.2 + s + k)),
          roll: rand() - 0.5,
          position: new T.Vector3(),
          tile: i % 4,
        });
      }
  const geo = new T.PlaneGeometry();
  const data = new T.InstancedBufferAttribute(new Float32Array(clouds.length * 4), 4);
  geo.setAttribute('puff', data);
  const smoke = new T.InstancedMesh(
    geo,
    new T.ShaderMaterial({
      uniforms: { atlas: { value: atlas } },
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec4 puff;
      varying vec2 st; varying vec3 density;
      void main(){
        density=puff.xyz;
        st=(uv*.99+.005+vec2(mod(puff.w,2.),floor(puff.w*.5)))*.5;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
      fragmentShader: `uniform sampler2D atlas;
      varying vec2 st; varying vec3 density;
      void main(){
        vec2 cloud=texture2D(atlas,st).rg;
        float a=density.x*cloud.g;
        vec3 color=mix(vec3(.085,.05,.032),vec3(1.12,.71,.39),cloud.r)*density.y;
        color+=vec3(.07,.19,.29)*density.z;
        gl_FragColor=vec4(color,a);
      }`,
    }),
    clouds.length,
  );
  parent.add(smoke);
  smoke.frustumCulled = false;
  smoke.renderOrder = 4;
  const active = [],
    dummy = new T.Object3D(),
    dir = new T.Vector3();
  return (t, camera) => {
    camera.getWorldDirection(dir);
    active.length = 0;
    for (const p of clouds) {
      const age = t - p.start;
      if (age <= 0 || age >= p.life) continue;
      const progress = age / p.life;
      if (p.height !== undefined) {
        // Linear drag limits the speed of the finer grains.
        const drift = 1.25 * (1 - Math.exp(-age * 0.8));
        const y = p.height + p.vy * drift - 12.26 * (age - drift);
        if (y < 0) continue;
        p.position.set(p.x + p.dx * age, y, p.z + p.dz * age);
        p.width = p.size * (0.59 + age * 0.73);
        p.span = p.width * (1.45 + 0.89 * drift);
        p.angle = p.roll * 0.18;
        p.opacity =
          0.56 * smooth(age, 0, 0.13) * (1 - smooth(progress, 0.33, 1)) * (1 - smooth(p.start, 25, 29.7));
        p.light = 0.49 + 0.39 * drift + 0.26 * p.roll;
        p.heat = 0;
      } else {
        const dist = 3.35 + (p.speed * age) / (1 + 0.038 * age);
        p.width = p.size * (0.12 + 0.71 * smooth(age, 0, 2.15) + progress * 0.68);
        // Once the bells clear the wells, downwash flattens the inner
        // cloud. The rolling front continues to climb beyond the plaza.
        const flatten = smooth(t, 18, 23) * (1 - smooth(dist, 19, 39));
        p.span = p.width * (0.29 + 0.71 * p.bank) * (1 - 0.52 * flatten);
        p.position.set(
          p.x + p.dx * dist,
          p.width * p.bank * (0.083 + 0.34 * progress) * (1 - 0.61 * flatten),
          p.z + p.dz * dist,
        );
        p.opacity = smooth(age, 0, 0.75) * (1 - smooth(progress, 0.48, 1)) * (0.13 + 0.76 * p.bank);
        p.angle = (p.roll * 0.86 + Math.sin(age * 0.71 + p.roll) * 0.58) * (1 - 0.78 * flatten);
        p.light = 0.31 + 0.61 * smooth(dist, 2, 16) + 0.29 * p.roll;
        p.heat = (1 - smooth(dist, 3, 13 + flatten * 5)) * smooth(t, 7, 14) * (1 - smooth(t, 25, 31));
      }
      p.depth = dir.dot(p.position) - dir.dot(camera.position);
      p.opacity *= smooth(p.depth, 1.5, p.width * 0.72 + 3);
      if (p.opacity < 0.008) continue;
      active.push(p);
    }
    active.sort((a, b) => b.depth - a.depth);
    smoke.count = active.length;
    active.forEach((p, i) => {
      dummy.position.copy(p.position);
      dummy.quaternion.copy(camera.quaternion);
      dummy.rotateZ(p.angle);
      dummy.scale.set(p.width * 1.14, p.span, 1);
      dummy.updateMatrix();
      data.setXYZW(i, p.opacity, p.light, p.heat, p.tile);
      smoke.setMatrixAt(i, dummy.matrix);
    });
    smoke.instanceMatrix.needsUpdate = data.needsUpdate = true;
  };
}
