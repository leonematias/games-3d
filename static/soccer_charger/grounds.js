// Static park geometry is instanced by shape so the whole neighborhood costs
// only a handful of draw calls. Measurements are in metres.
import * as T from "three";

export const fieldX = (x) => (x - 455) * 0.045;
export const fieldZ = (y) => (y - 255) * 0.078;
export const mouth = [fieldZ(211), fieldZ(296)];
export const goalX = fieldX(887);

function sign(scene, text, x, y, z, width, height, bg, ink) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, 1024, 5);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 74px Arial";
  ctx.fillText(text, 512, 70, 975);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const board = new T.Mesh(
    new T.BoxGeometry(width, height, 0.08),
    new T.MeshBasicMaterial({ map }),
  );
  board.position.set(x, y, z);
  scene.add(board);
}

export function buildGrounds(scene) {
  const forms = {
    block: new T.BoxGeometry(),
    foliage: new T.IcosahedronGeometry(1, 1),
    roof: new T.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4),
    tube: new T.CylinderGeometry(0.5, 0.5, 1, 12),
    peak: new T.ConeGeometry(0.5, 1, 16),
  };
  const batches = new Map(),
    dummy = new T.Object3D();
  function add(form, x, y, z, w, h, d, color, angle = 0) {
    if (!batches.has(form)) batches.set(form, []);
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(0, angle, 0);
    dummy.updateMatrix();
    batches.get(form).push([dummy.matrix.clone(), color]);
  }
  const box = (...args) => add("block", ...args);
  const turf = new T.TextureLoader().load(
    "/games-3d/static/soccer/textures/grass-bright.jpg",
  );
  turf.wrapS = turf.wrapT = T.RepeatWrapping;
  turf.repeat.set(36, 28);
  turf.colorSpace = T.SRGBColorSpace;
  turf.anisotropy = 4;
  const ground = new T.Mesh(
    new T.PlaneGeometry(146, 100),
    new T.MeshStandardMaterial({ map: turf, color: 0xbbd896, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  for (let i = -4; i < 5; i++) {
    const stripe = new T.Mesh(
      new T.PlaneGeometry(3, 18),
      new T.MeshBasicMaterial({
        color: 0x0e4725,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
      }),
    );
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(i * 6, 0.01, 0);
    scene.add(stripe);
  }
  const chalk = 0xf4efce;
  for (const z of [-9, 9]) box(0, 0.02, z, goalX * 2, 0.014, 0.08, chalk);
  for (const x of [0, -goalX, goalX]) box(x, 0.02, 0, 0.08, 0.014, 18, chalk);
  const circle = new T.Mesh(
    new T.RingGeometry(2.9, 2.97, 80),
    new T.MeshBasicMaterial({ color: chalk }),
  );
  circle.rotation.x = -Math.PI / 2;
  circle.position.y = 0.03;
  scene.add(circle);
  let attackingNet;
  for (const side of [-1, 1]) {
    const front = side * goalX,
      back = front + side * 1.15;
    box(front - side * 4.4, 0.025, 0, 0.08, 0.02, 11.2, chalk);
    for (const z of [-5.6, 5.6])
      box(front - side * 2.2, 0.025, z, 4.4, 0.02, 0.08, chalk);
    for (const z of mouth) {
      box(front, 1.18, z, 0.105, 2.36, 0.105, 0xfff9eb);
      box(back, 0.94, z, 0.065, 1.88, 0.065, 0xdde4de);
      box((front + back) / 2, 0.04, z, 1.15, 0.05, 0.05, 0xe9eee5);
    }
    box(
      front,
      2.36,
      (mouth[0] + mouth[1]) / 2,
      0.105,
      0.105,
      mouth[1] - mouth[0],
      0xfffbed,
    );
    const net = [];
    function wire(x, y, z, X, Y, Z) {
      net.push(x, y, z, X, Y, Z);
    }
    for (let i = 0; i <= 31; i++) {
      const z = mouth[0] + ((mouth[1] - mouth[0]) * i) / 31;
      wire(front, 2.36, z, back, 1.88, z);
      wire(back, 1.88, z, back, 0, z);
    }
    for (let i = 0; i <= 10; i++) {
      const f = i / 10;
      wire(back, f * 1.88, mouth[0], back, f * 1.88, mouth[1]);
      for (const z of mouth) wire(front, f * 2.36, z, back, f * 1.88, z);
    }
    const geom = new T.BufferGeometry();
    geom.setAttribute("position", new T.Float32BufferAttribute(net, 3));
    const mesh = new T.LineSegments(
      geom,
      new T.LineBasicMaterial({
        color: 0xe6f2dc,
        transparent: true,
        opacity: 0.56,
      }),
    );
    scene.add(mesh);
    if (side === 1) {
      mesh.name = "attacking-net";
      attackingNet = mesh;
    }
  }
  // The sideline and the houses beyond it remain visible from field level.
  for (let i = -12; i <= 12; i++)
    box(i * 2.5, 0.65, -11, 0.08, 1.3, 0.08, 0xced8c9);
  for (const h of [0.38, 1.12]) box(0, h, -11, 62, 0.065, 0.06, 0xc8d5c8);
  for (let i = -3; i <= 3; i++) {
    const x = i * 8;
    for (let r = 0; r < 2; r++)
      box(x, 0.4 + r * 0.37, -12 - r * 0.8, 5.2, 0.12, 0.56, 0xbb8961);
    for (const dx of [-2, 2])
      box(x + dx, 0.27, -12.35, 0.13, 0.54, 1.5, 0x536864);
  }
  for (let i = 0; i < 52; i++) {
    const x = -27 + (i % 26) * 2.05 + Math.sin(i * 4) * 0.32,
      z = -12.5 - Math.floor(i / 26) * 0.79;
    const base = 0.55 + Math.floor(i / 26) * 0.38;
    const c = [0xd6b150, 0x467e73, 0xc66f59, 0x415f80, 0xe9d8b4][i % 5];
    box(x, base + 0.31, z, 0.29, 0.5, 0.22, c);
    add(
      "foliage",
      x,
      base + 0.69,
      z,
      0.14,
      0.16,
      0.14,
      i % 3 ? 0xc59171 : 0x98694e,
    );
    box(x, base + 0.85, z, 0.22, 0.065, 0.22, 0x504235);
    for (const side of [-1, 1]) {
      box(x + side * 0.09, base - 0.09, z + 0.12, 0.11, 0.35, 0.12, 0x425458);
      box(x + side * 0.09, base - 0.23, z + 0.19, 0.13, 0.08, 0.25, 0x564c43);
    }
  }
  sign(
    scene,
    "EASTCHESTER   /   YOUTH SOCCER",
    4,
    1.05,
    -11,
    8,
    0.8,
    "#163d35",
    "#fff2cd",
  );
  sign(
    scene,
    "CHARGERS     ⚡     SOCCER CLUB",
    18,
    1.05,
    -11,
    7,
    0.8,
    "#cc9e49",
    "#153c37",
  );
  let seed = 548;
  function rand() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = -7; i <= 7; i++) {
    const x = i * 6,
      z = -27 - rand() * 8,
      h = 2.2 + rand() * 1.4;
    const wall = [0xd6c5a4, 0xb4b9a8, 0xd6b49a, 0xa2bcc0][Math.abs(i) % 4];
    box(x, h / 2, z, 4.3, h, 3.4, wall);
    add("roof", x, h + 0.8, z, 3.4, 1.6, 2.8, 0x886955);
    box(x + 1.4, h + 1, z - 0.4, 0.34, 1.3, 0.43, 0xa47865);
    for (const dx of [-1.25, 1.25])
      box(x + dx, h * 0.65, z + 1.71, 0.74, 0.83, 0.04, 0x577781);
  }
  for (let i = 0; i < 75; i++) {
    const x = rand() * 105 - 52,
      z = -16 - rand() * 29,
      h = 2.8 + rand() * 3.4,
      w = 1.2 + rand() * 1.35;
    box(x, h * 0.36, z, 0.3, h * 0.72, 0.3, 0x776446);
    for (let j = 0; j < 3; j++)
      add(
        "foliage",
        x + (j - 1) * w * 0.48,
        h - Math.abs(j - 1) * 0.75,
        z + rand() * 0.5,
        w * 0.81,
        w * (1 + rand() * 0.35),
        w,
        [0x577a49, 0x408158, 0x84954f, 0x3f7054][i % 4],
        rand() * 5,
      );
  }
  for (let i = -4; i <= 4; i++)
    add("foliage", i * 17, -2, -61, 19, 9 + rand() * 6, 13, 0x829884);
  // Wrap the landscape behind the end line as the low camera looks upfield.
  for (let i = 0; i < 42; i++) {
    const z = -42 + rand() * 74,
      x = 33 + rand() * 19,
      h = 2.8 + rand() * 4;
    add("tube", x, h * 0.31, z, 0.3, h * 0.62, 0.32, 0x776348);
    add(
      "foliage",
      x,
      h * 0.81,
      z,
      1.7,
      h * 0.41,
      1.55,
      [0x568153, 0x64884d, 0x799652][i % 3],
    );
  }
  for (let i = -2; i <= 2; i++)
    add("foliage", 57, -1, i * 18, 14, 7 + rand() * 6, 18, 0x799575);
  // Timber pavilion and water tank are landmarks beyond the goal.
  box(29, 1.35, -2.6, 4.4, 2.7, 7.6, 0xc2ab8c);
  add("roof", 29, 3.7, -2.6, 3.5, 2.1, 5.8, 0x835d4a);
  for (const z of [-4.7, -2.6, -0.5]) {
    box(26.78, 1.5, z, 0.05, 1.28, 1.3, 0x4d656e);
    box(26.72, 1.5, z, 0.08, 1.32, 0.075, 0xe3d4b6);
  }
  for (const dx of [-1, 1])
    for (const dz of [-1, 1]) box(36 + dx, 4, 6 + dz, 0.14, 8, 0.14, 0x6b7772);
  add("tube", 36, 8.1, 6, 3.35, 2.6, 3.35, 0xa3aaa0);
  add("peak", 36, 9.8, 6, 3.55, 0.9, 3.55, 0x75847d);
  for (const x of [-19, 23]) {
    add("tube", x, 4.5, -14, 0.15, 9, 0.15, 0x697a77);
    box(x, 9, -14, 2, 0.19, 0.23, 0x5c6868);
    for (let j = -1; j <= 1; j++)
      box(x + j * 0.6, 8.9, -13.83, 0.45, 0.3, 0.1, 0xfff2cd);
  }
  // A wooden bench at the near touchline doubles as the huddle set.
  box(2, 0.48, 10.5, 4, 0.12, 0.6, 0xbb8252);
  box(2, 0.93, 10.84, 4, 0.35, 0.1, 0xb87f50);
  for (const x of [0.5, 3.5]) box(x, 0.23, 10.5, 0.14, 0.46, 0.68, 0x475754);
  box(-0.53, 0.23, 10.48, 0.72, 0.46, 0.43, 0xb66637);
  box(-0.53, 0.48, 10.48, 0.77, 0.07, 0.49, 0xe8ddbe);
  for (let i = 0; i < 23; i++) {
    const x = -37 + i * 3.4,
      z = 22 + rand() * 9,
      h = 2.9 + rand() * 2.4;
    add("tube", x, h * 0.36, z, 0.3, h * 0.72, 0.34, 0x715e49);
    add(
      "foliage",
      x,
      h,
      z,
      1.75,
      2.1,
      1.7,
      [0x608455, 0x809252, 0x46795c][i % 3],
    );
  }
  for (let i = -9; i <= 9; i++)
    box(i * 3.1, 0.69, 16, 0.12, 1.38, 0.12, 0x857155);
  for (const y of [0.48, 1.1]) box(0, y, 16, 56, 0.11, 0.1, 0xac9573);
  for (const [form, items] of batches) {
    const mesh = new T.InstancedMesh(
      forms[form],
      new T.MeshStandardMaterial({ roughness: 0.95 }),
      items.length,
    );
    items.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, new T.Color(color));
    });
    scene.add(mesh);
  }
  const positions = attackingNet.geometry.getAttribute("position");
  const rest = positions.array.slice();
  let active = false;
  return function ripple(outcome, ballZ) {
    const hit = outcome?.kind === "goal";
    if (!hit && !active) return;
    active = hit;
    const t = hit ? Math.max(0, outcome.elapsed - 0.12) : 0;
    const wave = hit ? 0.42 * Math.sin(t * 12) * Math.exp(-t * 4) : 0;
    for (let i = 0; i < positions.count; i++) {
      const x = rest[i * 3],
        z = rest[i * 3 + 2];
      const weight =
        Math.min(1, Math.max(0, (x - goalX) / 1.15)) *
        Math.exp(-Math.abs(z - ballZ) * 0.9);
      positions.setX(i, x + wave * weight);
    }
    positions.needsUpdate = true;
  };
}
