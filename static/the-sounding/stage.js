import * as T from 'three';
import { company } from './ensemble.js';
import { river } from './river.js';
import { cast } from './actors.js';
import { camp } from './camp.js';
import { photography } from '../last-orbit-film/photography.js';
import { shots } from './edit.js';
import { ramp } from './common.js';

export async function stage(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  const camera = new T.PerspectiveCamera(30, 2, 0.045, 380),
    scene = new T.Scene();
  const lens = photography(renderer, { filmEvents: false });
  const ensemble = await company();
  const world = river(scene, ensemble.extra),
    site = camp(scene, ensemble.extra),
    act = await cast(scene);
  function resize() {
    const w = Math.min(1680, innerWidth * devicePixelRatio, 2 * innerHeight * devicePixelRatio);
    renderer.setSize(w, w / 2, false);
  }
  resize();
  const v = (p) => new T.Vector3(...p);
  function draw(t, line) {
    const i = shots.findLastIndex((row) => row[0] <= t);
    const [start, id, eye, aim, fov, to = eye, follow] = shots[i],
      end = shots[i + 1]?.[0] ?? 300;
    const pos = v(eye).lerp(v(to), ramp(t, start, end));
    const vessels = world(t, pos),
      build = site(t, pos),
      marks = act(t, line, build);
    const face = typeof aim === 'string' && aim !== 'basket';
    const target = face ? marks[aim].head.clone() : aim === 'basket' ? marks.basket.clone() : v(aim);
    if (face) target.y -= 0.075;
    if (id === 'porters') {
      // Dolly beside the bearer to keep his face clear of the timber.
      const progress = t - 160;
      pos.z = 6.22 + progress * 1.16;
      target.z = 3.85 + progress * 1.16;
    }
    if (follow) {
      pos.add(vessels[follow]);
      target.add(vessels[follow]);
    }
    pos.y += 0.016 * Math.sin(t * 1.33);
    camera.position.copy(pos);
    camera.fov = fov;
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    const supporting = ensemble.perform(camera);
    lens.begin();
    renderer.render(scene, camera);
    const draws = renderer.info.render.calls;
    lens.expose(t, 0.14 - 0.51 * ramp(t, 135, 184) + 0.64 * ramp(t, 238, 267), pos.distanceTo(target), {
      ev: -0.27 + 0.23 * ramp(t, 207, 250),
      contrast: 1.1,
      bloom: 0.17,
      vignette: 0.4,
      aperture: face ? 1 : 0.28,
    });
    return { shot: id, supporting, marks, build, vessels, eye: pos, target, draws };
  }
  return { draw, resize };
}
