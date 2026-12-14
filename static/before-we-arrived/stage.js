import * as T from 'three';
import { photography } from '../last-orbit-film/photography.js';
import { collector, subsurface } from './sample.js';
import { shots, runtime } from './edit.js';
import { cabin } from './cabin.js';
import { surface } from './surface.js';
import { orbit } from './orbit.js';

export async function stage(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const camera = new T.PerspectiveCamera(32, 2, 0.045, 380);
  const lens = photography(renderer, { filmEvents: false });
  const loader = new T.TextureLoader();
  const maps = await Promise.all(
    ['mars', 'earth_daymap', 'earth_clouds', 'earth_nightmap', 'terrain'].map(async (name) => {
      const tex = await loader.loadAsync(
        name === 'terrain' ? '/games-3d/mars/assets/terrain_color.jpg' : '/games-3d/static/before-we-arrived/' + name + '.jpg',
      );
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.wrapS = T.RepeatWrapping;
      return tex;
    }),
  );
  const sets = {
    cabin: cabin(),
    orbit: orbit(camera, maps),
    section: subsurface(maps[4]),
    collector: collector(),
  };
  for (const k of ['plain', 'valley', 'ice', 'yard']) sets[k] = surface(k, maps[4]);
  function resize() {
    const w =
      Math.floor(Math.min(1600, devicePixelRatio * innerWidth, 2 * devicePixelRatio * innerHeight) / 2) * 2;
    renderer.setSize(w, w / 2, false);
  }
  resize();
  const target = new T.Vector3(),
    end = new T.Vector3();
  function draw(t) {
    const i = shots.findLastIndex((row) => row[0] <= t);
    const [start, shot, set, fov, a, b, c, d = c] = shots[i];
    const u = (t - start) / ((shots[i + 1]?.[0] ?? runtime) - start);
    camera.position.fromArray(a).lerp(end.fromArray(b), u);
    target.fromArray(c).lerp(end.fromArray(d), u);
    camera.lookAt(target);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    const stage = sets[set];
    stage.update(t, shot, u, camera);
    lens.begin();
    renderer.render(stage.scene, camera);
    const near = set === 'cabin',
      space = set === 'orbit';
    lens.expose(t, near ? 0.05 : space ? -0.12 : 0.24, near ? camera.position.distanceTo(target) : 0, {
      ev: near ? -0.12 : space ? -0.24 : -0.33,
      contrast: 1.065,
      bloom: space ? 0.11 : 0.17,
      aperture: 0.52,
    });
    return { shot, set };
  }
  return { draw, resize };
}
