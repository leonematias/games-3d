import * as T from 'three';
import { avenue } from './avenue.js';
import { horizon } from './horizon.js';
import { random } from './kit.js';

const smooth = T.MathUtils.smoothstep;
export const departure = 34.5;
export const arrival = 69;

export async function flightMaps(loader) {
  const [day, clouds, atlas] = await Promise.all([
    loader.loadAsync('/games-3d/static/before-we-arrived/earth_daymap.jpg'),
    loader.loadAsync('/games-3d/static/before-we-arrived/earth_clouds.jpg'),
    loader.loadAsync('/games-3d/static/biblioteca/cumulus.png'),
  ]);
  for (const map of [day, clouds]) map.wrapS = map.wrapT = T.RepeatWrapping;
  return { day, clouds, atlas };
}

function cumulus(scene, atlas, uniforms) {
  const rand = random(771);
  const cells = [];
  function bank(x, y, z, size, count) {
    for (let i = 0; i < count; i++) {
      const dx = rand() - 0.5,
        dz = rand() - 0.5;
      cells.push({
        pos: new T.Vector3(
          x + dx * size * 1.6,
          y + (rand() - 0.38 - Math.abs(dx) * 0.67) * size * 0.61,
          z + dz * size,
        ),
        w: size * (0.54 + rand() * 0.77),
        h: 0.57 + rand() * 0.68,
        angle: (rand() - 0.5) * 0.87,
        tile: i % 4,
      });
    }
  }
  // The camera penetrates a lower deck, followed by two higher towers
  // framing the sunlit opening above the motors.
  for (let i = 0; i < 22; i++)
    bank((rand() - 0.5) * 1370, 505 + rand() * 109, (rand() - 0.62) * 1040, 142 + rand() * 125, 8);
  bank(0, 527, 46, 99, 9);
  bank(-192, 745, -215, 222, 14);
  bank(148, 684, -178, 192, 12);
  bank(-78, 653, -126, 138, 8);
  bank(22, 590, 81, 73, 6);
  // Wisps pass between the camera and the receding street grid.
  bank(-103, 246, 6, 99, 6);
  bank(79, 268, -65, 91, 7);
  bank(45, 334, 87, 89, 6);
  bank(-68, 373, 128, 125, 6);
  bank(-47, 461, 64, 76, 9);
  bank(-159, 334, -197, 178, 6);
  bank(201, 357, -78, 147, 6);
  const geo = new T.PlaneGeometry();
  const cellsData = new T.InstancedBufferAttribute(new Float32Array(cells.length * 2), 2);
  geo.setAttribute('cell', cellsData);
  const field = new T.InstancedMesh(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { atlas: { value: atlas }, rise: uniforms.rise },
      vertexShader: `
    attribute vec2 cell;
    varying vec2 st;
    varying float alpha;
    varying vec3 p;
    void main(){
      st=(uv*.99+.005+vec2(mod(cell.x,2.),floor(cell.x*.5)))*.5;
      alpha=cell.y;
      p=(instanceMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
      fragmentShader: `
      varying vec2 st;
      varying float alpha;
      varying vec3 p;
      uniform float rise;
      uniform sampler2D atlas;
      void main(){
        vec2 data=texture2D(atlas,st).rg;
        float high=smoothstep(370.,760.,p.y);
        float light=sqrt(data.r)*.78+.14*high;
        vec3 col=mix(vec3(.39,.45,.54),vec3(1.02,.963,.86),light);
        col+=vec3(.22,.115,.033)*pow(light,5.);
        float glow=exp(-.029*length(p-vec3(0.,rise-30.,0.)));
        col+=vec3(.76,.43,.11)*glow;
        gl_FragColor=vec4(pow(col,vec3(2.2)),data.g*alpha);
      }`,
    }),
    cells.length,
  );
  field.frustumCulled = false;
  // Keep the distant layer behind the transparent exhaust. Only wisps
  // closer than the engines can obscure the plumes.
  const near = new T.InstancedMesh(geo.clone(), field.material, cells.length);
  near.frustumCulled = false;
  field.renderOrder = 2;
  near.renderOrder = 5;
  near.visible = field.visible = false;
  scene.add(field, near);
  const v = new T.Vector3(),
    dummy = new T.Object3D();
  return (camera, t) => {
    near.visible = field.visible = t > 41.4 && t < 59;
    if (!field.visible) return;
    camera.getWorldDirection(v);
    for (const c of cells) c.depth = v.dot(c.pos) - v.dot(camera.position);
    cells.sort((a, b) => b.depth - a.depth);
    field.count = near.count = 0;
    const jetDepth = v.y * (uniforms.rise.value - 19) - v.dot(camera.position);
    const alpha = smooth(t, 41.4, 43) * (1 - smooth(t, 55, 59));
    const mist = 0.047 + 0.75 * smooth(t, 47.55, 48.57) * (1 - smooth(t, 48.8, 49.92));
    for (const c of cells) {
      if (c.depth < 1) continue;
      const batch = c.depth < jetDepth ? near : field;
      const i = batch.count++;
      dummy.position.copy(c.pos);
      dummy.quaternion.copy(camera.quaternion);
      dummy.rotateZ(c.angle);
      dummy.scale.set(c.w, c.w * c.h, 1);
      dummy.updateMatrix();
      // Fade cells in over a band behind the engine plane to avoid a
      // jump in opacity when wisps cross from one batch to the other.
      const density = mist + (1 - mist) * smooth(c.depth - jetDepth, 0, .21 * c.w);
      batch.geometry.attributes.cell.setXY(i, c.tile, alpha * density * smooth(c.depth, 2, c.w * 0.32));
      batch.setMatrixAt(i, dummy.matrix);
    }
    for (const batch of [near, field])
      batch.instanceMatrix.needsUpdate = batch.geometry.attributes.cell.needsUpdate = true;
  };
}

export function ascent(scene, world, uniforms) {
  const sky = horizon(scene, uniforms.blastTime, world.flight);
  const drawClouds = cumulus(scene, world.flight.atlas, uniforms);
  const city = avenue(scene, uniforms.blastTime);
  city.visible = false;
  sky.visible = false;
  return (t, camera) => {
    const flying = t >= departure;
    sky.visible = flying;
    world.land.visible = !flying;
    camera.far = flying ? 3200 : 850;
    camera.near = flying ? 1 : 0.055;
    city.visible = flying && t < 48.65;
    if (!flying) {
      drawClouds(camera, t);
      return;
    }
    const phone = smooth(1 / camera.aspect, 0.77, 2.04);
    const u = t - departure;
    // After clearing the weather, use a ship-relative frame. The backdrop
    // carries the rest of the climb without losing depth precision on deck.
    const rise = 164 + u * 12 + Math.min(16, Math.max(0, u - 5)) ** 2 * 2.48;
    world.ship.position.y = uniforms.rise.value = rise;
    function shot(x, y, z, tx, ty, tz, fov) {
      camera.position.set(x, rise + y, z);
      camera.lookAt(tx, rise + ty, tz);
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    city.position.set(-73 + phone * 39, 77 * (1 - smooth(u, 4, 10)), -6 - u * 6);
    if (t < 41.4) {
      shot(
        -100 + u * 7 + phone * 65,
        44 + u * 4,
        116 + u * 4,
        -34 + phone * 23,
        -33 - u * 2,
        -13,
        56 + phone * 29,
      );
    } else if (t < 48.65) {
      const d = t - 41.4;
      shot(60 - d * 12, 104 - d * 6, 67 + d * 6, 0, 3, 0, 48 + phone * 29);
    } else if (t < 56.8) {
      const d = t - 48.65;
      shot(-82 + d * 5.6, -22 + d * 3.4, 79 + d * 1.6, -10 + phone * 10, 10, 0, 43 + phone * 36);
    } else {
      const f = (t - 56.8) / 12.2;
      shot(38 + 52 * f, 22 - 28 * f, 99 + 14 * f, -18 + phone * 17, 7 + 2 * f, 0, 42 + phone * 28);
    }
    drawClouds(camera, t);
  };
}
