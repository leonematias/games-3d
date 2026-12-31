import * as T from 'three';
import { createBody } from '../relay/body.js';
import { shadow } from '../solar-system/long-night/shadow.js';
import { group, sign, floor, liftX } from './kit.js';
import { lastTable } from './reading.js';

const brass = 0xd8a858,
  green = 0x164641,
  paper = 0xf9e6bf,
  walnut = 0x743c25;
const cube = new T.BoxGeometry();
function box(parent, color, x, y, z, w, h, d) {
  const mesh = new T.Mesh(
    cube,
    new T.MeshStandardMaterial({ color, roughness: 0.54, metalness: color === brass ? 0.3 : 0 }),
  );
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
function ring(parent, x, y, z, r) {
  const m = new T.Mesh(new T.TorusGeometry(r, 0.04, 10, 36), new T.MeshStandardMaterial({ color: brass }));
  m.position.set(x, y, z);
  parent.add(m);
}
// Match the punched stars on the study dial to Lucía's chart.
function cross(g, z, scale) {
  const chart = group(g, 0, 0, z);
  chart.scale.setScalar(scale);
  for (const [x, y] of [
    [-0.75, 0.25],
    [0.75, 0.25],
    [0, 0.88],
    [0, -0.95],
  ]) {
    box(chart, 0xffe6ae, x, y, 0, 0.22, 0.22, 0.04).rotation.z = Math.PI / 4;
  }
  box(chart, brass, 0, 0.25, 0, 1.5, 0.025, 0.02);
  box(chart, brass, 0, 0, 0, 0.025, 1.88, 0.02);
}
function object(parent, id) {
  const g = group(parent);
  if (id === 'key') {
    ring(g, 0, 0.38, 0, 0.22);
    ring(g, 0, 0.38, 0, 0.14);
    box(g, brass, 0, -0.19, 0, 0.087, 0.78, 0.095);
    for (const y of [-0.36, -0.54]) box(g, brass, 0.09, y, 0, 0.2, 0.08, 0.09);
    for (const y of [0.11, 0.04, -0.27]) box(g, brass, 0, y, 0, 0.15, 0.04, 0.15);
  } else if (id === 'crank') {
    box(g, brass, 0, 0, 0, 0.14, 0.86, 0.13);
    for (const s of [-1, 1]) {
      box(g, brass, 0, 0.4 * s, 0.2 * s, 0.12, 0.12, 0.45);
      box(g, s > 0 ? green : walnut, 0, 0.4 * s, 0.37 * s, 0.18, 0.18, 0.37);
    }
    ring(g, 0, 0, 0.04, 0.12);
    g.rotation.z = -0.54;
  } else if (id === 'book') {
    box(g, paper, 0, 0, 0, 0.86, 1.17, 0.24);
    for (const s of [-1, 1]) box(g, green, 0, 0, 0.14 * s, 0.92, 1.24, 0.05);
    box(g, green, -0.44, 0, 0, 0.11, 1.24, 0.33);
    for (const s of [-1, 1]) {
      box(g, brass, 0.05, 0.52 * s, 0.168, 0.68, 0.009, 0.01);
      box(g, brass, 0.05 + 0.34 * s, 0, 0.168, 0.009, 1.05, 0.01);
      for (const h of [0.36, 0.47]) box(g, brass, -0.44, s * h, 0, 0.12, 0.037, 0.35);
    }
    sign(g, 'ATLAS', 0.04, 0.31, 0.17, 0.59, 0.22, '#163c36', '#ffdb8b');
    sign(g, 'DEL SUBSUELO', 0.04, 0.16, 0.17, 0.6, 0.09, '#163c36', '#ffdb8b');
    ring(g, 0.05, -0.12, 0.171, 0.134);
    sign(g, 'C  /  47', 0.04, -0.39, 0.17, 0.38, 0.11, '#163c36', '#ffdb8b');
    box(g, brass, 0.425, 0, 0, 0.12, 0.12, 0.38);
    sign(g, 'M. SOSA   ·   1971', 0, 0, -0.168, 0.63, 0.1, '#163c36', '#ffdb8b').rotation.y = Math.PI;
  } else {
    const [heading, title, footer] = {
      slip: ['PEDIDO   /   1971', '47', 'M. SOSA'],
      pass: ['BIBLIOTECA NACIONAL', '06', 'PASE DE VISITA'],
      card: ['CARTOGRAFÍA', 'C · 47', 'ENTREPISO  1'],
      chart: ['PLANETARIO', '', 'SUR   /   S'],
      plan: ['PLANTA   /   06', '', 'COLECCIONES'],
      copy: ['ARCHIVO   /   47', 'M. Sosa', 'BUENOS AIRES'],
      letter: ['AMALIA SOSA', 'Gracias', 'RECOLETA'],
    }[id];
    const blue = id === 'plan' || id === 'chart',
      bg = blue ? '#183957' : '#f3dfb8',
      ink = blue ? '#d8eedf' : '#3a3022';
    box(g, blue ? 0x183957 : paper, 0, 0, 0, 1.38, 0.87, 0.035);
    sign(g, heading, 0, 0.29, 0.019, 1.32, 0.2, bg, ink);
    sign(g, title, 0, 0, 0.019, 1.32, 0.39, bg, ink);
    sign(g, footer, 0, -0.29, 0.019, 1.32, 0.2, bg, ink);
    for (const s of [-1, 1]) box(g, id === 'pass' ? green : brass, 0, s * 0.2, 0.022, 1.23, 0.015, 0.007);
    if (id === 'chart') cross(g, 0.024, 0.166);
    if (id === 'plan') {
      for (const x of [-0.36, 0.36])
        for (const y of [-0.112, 0.112]) {
          box(g, 0xa2c4d3, x, y, 0.024, 0.123, 0.11, 0.012);
          box(g, 0x183957, x, y, 0.036, 0.083, 0.07, 0.01);
          box(g, 0x9bcddd, x / 2, y, 0.023, 0.36, 0.009, 0.004);
          box(g, 0x9bcddd, x, y / 2, 0.023, 0.009, 0.112, 0.004);
        }
      box(g, brass, -0.29, 0, 0.023, 0.062, 0.065, 0.009);
    }
    if (id === 'pass') {
      box(g, brass, 0, 0.46, 0, 0.27, 0.14, 0.05);
      ring(g, 0, 0.56, 0, 0.071);
    }
  }
  return g;
}

// Reuse the game's GL context. Draw just the uncovered part of the dialogue.
export function viewer(renderer) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(38, 1, 0.1, 10),
    models = new Map();
  // An opaque backdrop keeps books legible and avoids redrawing the plaza while inspecting.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const wash = ctx.createRadialGradient(128, 105, 10, 128, 110, 160);
  wash.addColorStop(0, '#526456');
  wash.addColorStop(0.6, '#233832');
  wash.addColorStop(1, '#091917');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, 256, 256);
  scene.background = new T.CanvasTexture(canvas);
  scene.background.colorSpace = T.SRGBColorSpace;
  const light = new T.DirectionalLight(0xffe0b3, 2.3);
  light.position.set(-3, 5, 4);
  scene.add(light, new T.HemisphereLight(0xfff9e9, 0xdab080, 2));
  const pivot = group(scene);
  let area;
  return {
    show(id, element) {
      area = element;
      pivot.clear();
      if (!models.has(id)) models.set(id, object(pivot, id));
      pivot.add(models.get(id));
      pivot.rotation.set(0.14, -0.34, 0);
      let last;
      element.onpointerdown = (e) => {
        last = e.clientX;
        element.setPointerCapture(e.pointerId);
      };
      element.onpointermove = (e) => {
        if (element.hasPointerCapture(e.pointerId)) {
          pivot.rotation.y += (e.clientX - last) * 0.018;
          last = e.clientX;
        }
      };
    },
    rotate(amount) {
      pivot.rotation.y += amount;
    },
    render() {
      if (!area?.isConnected) return;
      const { width, height, left, bottom } = area.getBoundingClientRect();
      const canvas = renderer.domElement,
        x = canvas.width / innerWidth,
        y = canvas.height / innerHeight;
      camera.aspect = canvas.width / canvas.height;
      // Fit into the clear region, including safe area insets, while filling the entire canvas.
      camera.position.z = (2.45 * innerHeight) / Math.min(width, height);
      camera.setViewOffset(
        canvas.width,
        canvas.height,
        canvas.width / 2 - (left + width / 2) * x,
        canvas.height / 2 - (bottom - height / 2) * y,
        canvas.width,
        canvas.height,
      );
      camera.updateProjectionMatrix();
      renderer.info.reset();
      renderer.render(scene, camera);
    },
  };
}

export async function stageMystery(scene, w, people, flags) {
  const actors = await Promise.all(people.map((n) => createBody(n.id, { outfit: n.outfit, lod: 1 })));
  const set = group(scene),
    lobby = group(set),
    hall = group(set, 0, floor),
    study = group(set, 0, floor + lastTable.y);
  const levels = [lobby, hall, study];
  people.forEach((n, i) => {
    const actor = actors[i];
    levels[n.level].add(actor.root);
    actor.root.add(shadow());
    actor.root.position.set(n.x, 0.012, n.z);
    actor.root.rotation.y = n.angle;
    w.walls[n.level].push([n.x - 0.19, n.x + 0.19, n.z - 0.19, n.z + 0.19, true]);
  });
  const catalogue = group(hall, -11.55, 1.16, 9.57);
  catalogue.rotation.y = Math.PI;
  box(catalogue, walnut, 0, 0.35, 0, 1.74, 0.7, 0.67);
  for (let i = -1; i <= 1; i++)
    for (let j = 0; j < 2; j++) {
      box(catalogue, 0xa1603b, i * 0.55, 0.18 + j * 0.34, 0.34, 0.52, 0.3, 0.045);
      box(catalogue, brass, i * 0.55, 0.17 + j * 0.34, 0.38, 0.22, 0.086, 0.054);
    }
  sign(catalogue, 'FICHERO', 0, 0.79, 0.25, 1.35, 0.22);
  const volume = object(study, 'book');
  volume.scale.setScalar(0.53);
  volume.position.set(lastTable.x + 1, 1.16, lastTable.z - 0.2);
  volume.rotation.y = Math.PI;
  const tag = sign(study, 'C   /   47', lastTable.x + 1, 1.68, lastTable.z - 0.2, 0.86, 0.23);
  tag.rotation.y = Math.PI;
  const doors = [];
  function gate(parent, level, flag, x, z, width, label, bounds) {
    const frame = group(parent, x, 0, z),
      leaf = group(frame);
    if (level === 2) frame.rotation.y = -Math.PI / 2;
    box(leaf, green, 0, 1.45, 0, width, 2.91, 0.12);
    for (const s of [-1, 1]) {
      box(leaf, brass, s * (width / 2 - 0.08), 1.43, 0.07, 0.033, 2.82, 0.025);
      box(leaf, brass, 0, 1.45 + s * 1.32, 0.07, width - 0.12, 0.033, 0.03);
    }
    sign(leaf, label, 0, 1.82, 0.071, width * 0.81, 0.38);
    box(leaf, brass, 0, 1.22, 0.11, 0.22, 0.32, 0.09);
    if (level === 2) {
      const dial = group(leaf, 0, 1.22, 0.165);
      ring(dial, 0, 0, 0, 0.28);
      cross(dial, 0, 0.22);
    } else box(leaf, green, 0, 1.22, 0.16, 0.16, 0.035, 0.02);
    const walls = w.walls[level];
    if (!flags[flag]) walls.push(bounds);
    else leaf.visible = false;
    doors.push((step) => {
      if (!flags[flag] || !leaf.visible) return;
      const i = walls.indexOf(bounds);
      if (i >= 0) walls.splice(i, 1);
      leaf.position.y = Math.min(2.96, leaf.position.y + step * 3.6);
      leaf.visible = leaf.position.y < 2.96;
    });
  }

  gate(lobby, 0, 'lift', liftX, 2.3, 3.36, 'ACCESO  •  06', [-14.24, -10.76, 2.21, 2.4]);
  gate(study, 2, 'study', 10.92, 5.5, 2.99, 'RESERVA  •  C', [10.8, 11.05, 4, 7]);
  w.walls[2].push([10.8, 11.05, 7, 13]);
  box(study, walnut, 10.92, 0.48, 10, 0.13, 0.96, 6);
  const pane = box(study, 0x95adad, 10.92, 1.94, 10, 0.045, 1.98, 6);
  Object.assign(pane.material, { transparent: true, opacity: 0.38, depthWrite: false });
  for (let i = 7; i <= 13; i++) box(study, green, 10.92, 1.46, i, 0.14, 2.92, 0.07);
  return {
    hide() {
      set.visible = false;
      actors.forEach((a) => a.dispose());
    },
    update(dt, t, p, top, speaker, talking, camera) {
      doors.forEach((fn) => fn(dt));
      lobby.visible = !top;
      hall.visible = study.visible = top;
      volume.visible = tag.visible = !flags.book;
      actors.forEach((a, i) => {
        const n = people[i],
          focus = speaker === n;
        const d = Math.hypot(p.x - n.x, p.z - n.z);
        a.root.visible = focus || (!speaker && n.level > 0 === top && d < 21);
        if (!a.root.visible) return;
        if (focus || t - n.last > (d < 6 ? 0.045 : 0.14) || !n.last) {
          n.last = t;
          a.update(focus && talking && a.clips.has('talk') ? 'talk' : 'idle', t + i * 0.78);
          a.pose({
            blink: Math.max(0, 1 - Math.abs(((t + i) % 3.7) - 2) / 0.11),
            smile: 0.16,
            jaw: focus && talking ? 0.22 + 0.2 * Math.sin(t * 19) : 0,
            brow: focus ? 0.14 : 0,
          });
        }
        if (!focus) return;
        const eye = a.root.getWorldPosition(new T.Vector3());
        eye.y += a.eyeHeight;
        const portrait = camera.aspect < 1;
        const view = new T.Vector3(Math.sin(n.angle), 0, Math.cos(n.angle));
        camera.position.copy(eye).addScaledVector(view, 1.38);
        camera.fov = portrait ? 58 : 38;
        camera.updateProjectionMatrix();
        const side = new T.Vector3(view.z, 0, -view.x);
        eye.addScaledVector(side, portrait ? 0 : 0.22 * camera.aspect);
        eye.y -= portrait ? 0.42 : 0.18;
        camera.lookAt(eye);
      });
    },
  };
}
