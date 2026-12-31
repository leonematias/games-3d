import { flightMaps } from './ascent.js';
import { applyIndoor } from './indoor.js';
import { park } from './park.js';
import { facadeKinds } from './facades.js';
import { ivy } from './roots.js';
import * as T from 'three';
import { library, plaza } from './exterior.js';
import { rooms } from './inside.js';
import { group } from './kit.js';

export async function world(scene, shader, bake = false) {
  const materials = {},
    land = group(scene),
    ship = group(scene);
  const maps = {
    poster: 'biblioteca/entrance.jpg',
    mosaic: 'biblioteca/foyer.jpg',
    mirror: !bake && 'biblioteca/reflection.jpg',
    stone: 'golden-fare/assets/marine-concrete.webp',
    wood: 'huidobro/maps/street/wood.jpg',
    bark: 'rift-hunt/bark.jpg',
    leaf: 'golden-fare/assets/canopy/elm.webp',
    grass: 'golden-fare/assets/wharf-grass.webp',
    paving: 'golden-fare/assets/concrete-walk.webp',
  };
  const loader = new T.TextureLoader();
  const walls = [[], [], []];
  // Camera clearance is false for solids, true for low props, or the world Y of the top.
  const collider =
    (i) =>
    (x, z, w, d, cap = false) =>
      walls[i].push([x - w / 2, x + w / 2, z - d / 2, z + d / 2, cap]);
  const [flight,dust] = await Promise.all([
    !bake && flightMaps(loader),
    loader.loadAsync('/games-3d/static/biblioteca/dust.png'),
    park(land, shader, collider(0), bake),
    ...[
      ...Object.keys(maps),
      ...facadeKinds,
      'glass',
      'pane',
      'window',
      'metal',
      'lit',
      'book',
      'flag',
      'runner',
      'polish',
      'plaster',
      'vent',
      'spines',
      'desk',
    ].map(async (kind) => {
      const tex = maps[kind] ? await loader.loadAsync('/games-3d/static/' + maps[kind]) : null;
      if (tex) {
        tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.anisotropy = kind === 'leaf' ? 1 : 4;
      }
      materials[kind] = shader(kind, tex);
    }),
  ]);
  plaza(land, materials, collider(0), bake);
  library(ship, materials, collider(0));
  // Bake the attached pose into the hull. At runtime the vines land in
  // Recoleta and must stay behind when the ship moves into the flight scene.
  const shedIvy = ivy(bake ? ship : land, materials);
  const inside = rooms(ship, materials, collider(0), collider(1), collider(2), bake);
  const probe = bake ? null : await applyIndoor(inside);
  return { ship, land, shedIvy, flight, dust, materials, walls, probe, ...inside };
}
