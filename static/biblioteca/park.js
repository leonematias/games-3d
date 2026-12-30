import * as T from 'three';
import { TgcLoader } from '../meshviewer/tgc-loader.js';
import { elevation, random, tau } from './kit.js';

// [x, z, rotation in radians, scale, planter height]. The concrete
// planters have their own collision boxes. Keep the central aisle open.
const jacarandas = {
  JacarandaSpreading: [
    [-11, 37, 0.33, 1.15, 0.72],
    [11, 24, 2.1, 0.96, 0.72],
    [46, -22, 0.6, 1.15],
    [-24, -54, 1.6, 1.34],
    [36, 54, 1.12, 1.42],
  ],
  JacarandaVase: [
    [11, 37, 1.2, 1.03, 0.72],
    [-14, -25, 0.43, 0.92, 0.48],
    [46, 21, 3.12, 1.12],
    [66, -18, 2.4, 1.29],
    [36, -54, 0.56, 1.24],
  ],
  JacarandaLeaning: [
    [-11, 24, -1.2, 1.02, 0.72],
    [14, -25, 0.77, 1.08, 0.48],
    [-24, 54, 0.45, 1.42],
    [66, 21, 2.9, 1.35],
  ],
};

// The ramp faces west. Leave a break in the high canopy along its axis and
// keep the heavy fig crowns outside the vertical path of the ship.
const planting = {
  ...jacarandas,
  CanaryIslandPalm: [
    [35, 19.5, 1.74, 1.16],
    [-19, 33, 0.55, 1.05],
    [-33, -33, 2.52, 1.28],
  ],
  TipaBlanca: [
    [-41, 21, 0.62, 1.12],
    [-32, 42, 1.93, 1.18],
    [-43, -34, 0.24, 1.08],
    [21, 32, 2.48, 1.03],
    [26, -50, 1.37, 0.91],
    [-16, -37, 2.66, 0.85],
    [32, -22, 1.12, 1.03],
    [42, 43, 2.64, 1.12],
    [65.5, 37, 2.35, 1.23],
    [66, -44, 1.3, 1.11],
    [-50, 48, 3.43, 0.96],
    [-53, 14.3, 2.55, 0.91],
    [-50, -48, 4.63, 0.87],
    [-7, 53, -0.9, 0.84],
    [14, 53, 3.87, 1.07],
    [2, -52, 2.85, 1.06],
    [-37, -53, -1.34, 0.99],
  ],
  Gomero: [
    [-43, -18, 0.42, 1.14],
    [39, -39, 2.56, 1.2],
    [38, 27, -1.42, 0.92],
    [13, -52, 2.12, 0.83],
    [-45, 36, -1.97, 1.05],
    [65, -32, 0.04, 0.93],
  ],
  SantaRita: [
    [-9, 33.9, 3.6, 0.74, 0.72],
    [-8.5, 39.6, 0.3, 0.93, 0.72],
    [-10.6, 40.2, 1.86, 0.73, 0.72],
    [9.8, 21.7, -0.76, 0.7, 0.72],
    // Raised terrace on the left of the ramp approach.
    [22, 15.5, 0.2, 1.05, 0.45],
    [23.8, 16, 1.8, 0.85, 0.45],
    [25.7, 15.4, -1.54, 1.16, 0.45],
    [24.6, 18.2, 0.92, 0.68, 0.45],
    [-19.3, 27.8, -0.72, 1.04, 2.43],
    [-21.7, 27.4, 1.49, 0.92, 2.43],
    [-24, 28, 0.54, 1.19, 2.43],
  ],
};

// A single cutout shared by the near trees. Mipmaps soften the scattered
// flowers into a violet drift at a distance.
function petals(land, shader) {
  const rand = random(381);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const colors = ['#9273d1', '#6952a9', '#b296ef', '#7255bd', '#c0aaf9'];
  for (let i = 0; i < 540; i++) {
    const a = rand() * tau,
      r = rand() ** 0.6 * 467;
    const x = 512 + Math.cos(a) * r,
      y = 512 + Math.sin(a) * r;
    for (let j = 0; j < 46; j++) {
      const px = x + (rand() + rand() - 1) * 74,
        py = y + (rand() + rand() - 1) * 74;
      ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
      ctx.beginPath();
      ctx.ellipse(px, py, 1.3 + rand() * 1.7, 1 + rand() * 0.62, rand() * tau, 0, tau);
      ctx.fill();
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.anisotropy = 4;
  const placements = Object.values(jacarandas)
    .flat()
    .filter(([x, z]) => x < 60 && Math.abs(z) < 50);
  const patch = new T.InstancedMesh(
    new T.PlaneGeometry().rotateX(-Math.PI / 2),
    shader('petals', map),
    placements.length,
  );
  const dummy = new T.Object3D();
  placements.forEach(([x, z, yaw, scale], i) => {
    dummy.position.set(x, elevation(x, z) + 0.008, z);
    dummy.rotation.y = yaw;
    dummy.scale.setScalar(15.6 * scale);
    dummy.updateMatrix();
    patch.setMatrixAt(i, dummy.matrix);
    patch.setColorAt(i, new T.Color(0xffffff));
  });
  land.add(patch);
}

export async function park(land, shader, wall, bake) {
  if (!bake) petals(land, shader);
  const loader = new TgcLoader();
  await Promise.all(
    Object.entries(planting).map(async ([name, trees]) => {
      const xmlDir = (name === 'SantaRita' ? 'Meshes/Plants/' : 'Meshes/Trees/') + name;
      const response = await fetch(loader.fileUrl(xmlDir + '/' + name + '-TgcScene.xml'));
      if (!response.ok) throw Error('Missing library mesh ' + name);
      const { object } = await loader.load(await response.text(), { xmlDir });
      const source = object.getObjectByProperty('isMesh', true);
      const materials = source.material.map((material) => {
        // The plaza shader handles conversion to linear light after shading.
        material.map.colorSpace = T.NoColorSpace;
        const foliage = name in jacarandas ? 'blossom' : 'foliage';
        return shader(material.alphaTest ? foliage : 'trunk', material.map);
      });
      const mesh = new T.InstancedMesh(source.geometry, materials, trees.length);
      mesh.name = name;
      const dummy = new T.Object3D();
      trees.forEach(([x, z, yaw, scale, bed = 0], i) => {
        dummy.position.set(x, elevation(x, z) + bed - 0.035, z);
        dummy.rotation.y = yaw;
        dummy.scale.setScalar(0.01 * scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, new T.Color(0xffffff));
        if (bed) return;
        const width = scale * (name === 'Gomero' ? 3.3 : name in jacarandas ? 1 : 1.42);
        wall(x, z, width, width);
        if (name === 'Gomero') {
          // Secondary trunks in the source mesh, in centimetres. Allow walking between them.
          for (const [dx, dz] of [[275, 374], [-381, 196], [170, -390]]) {
            const foot = new T.Vector3(dx, 0, dz).applyMatrix4(dummy.matrix);
            wall(foot.x, foot.z, scale * 0.68, scale * 0.68);
          }
        }
      });
      land.add(mesh);
    }),
  );
}

// Use the existing plaza batches for the planters and soil around each trunk.
export function beds({ box, put }, wall) {
  wall(23.8, 16.6, 6.4, 4.6);
  box('stone', 0xb9ac96, 23.8, 0.21, 16.6, 6.4, 0.42, 4.6);
  box('grass', 0x736745, 23.8, 0.42, 16.6, 6, 0.06, 4.2);
  for (const name of ['TipaBlanca', 'Gomero', 'CanaryIslandPalm']) {
    for (const [x, z, , scale] of planting[name]) {
      if (elevation(x, z) < 0 || Math.abs(z) > 50) continue;
      const width = (name === 'Gomero' ? 10 : 3.1) * scale;
      put('rod', 'stone', 0xa99e8b, x, 0, z, width, 0.05, width);
      put('rod', 'grass', 0x836f44, x, 0.019, z, width - 0.28, 0.04, width - 0.28);
    }
  }
}
