import * as T from 'three';

// Work on this actor's own absolute targets after UV projection. Displace
// every target by the same rest correction, then add expression-dependent
// cheek compression. Leave both lip rims, eyes and dental arch registered.
export function contour(actor) {
  const face = actor.head.getObjectByName('Relay sculpt').geometry;
  const base = face.attributes.position;
  const { fitName: id } = actor;
  const dev = id === 'dev',
    amara = id === 'amara';
  const patch = new T.BufferGeometry();
  patch.setIndex(face.index);
  const bell = (x, r) => Math.exp(-((x / r) ** 2));
  for (let i = 0; i < base.count; i++) {
    const x = base.getX(i),
      a = Math.abs(x),
      y = base.getY(i),
      z = base.getZ(i);
    if (z < -81 || y > 0) continue;
    const front = T.MathUtils.smoothstep(z, -81, -22);
    const mask = front * T.MathUtils.smoothstep(-y, 9, 22);
    const cheek = bell(a - 44, 16) * bell(y + 31, 17);
    const chin = bell(a, 19) * bell(y + 92, 10);
    const hollow = bell(a - 47, 12) * bell(y + 52, 17);
    const corner = bell(a - 31, 9) * bell(y + 61, 11);
    const crease = bell(a - 19 + 0.37 * (y + 42), 3.8) * bell(y + 52, 13);
    const jaw = bell(a - 51, 16) * bell(y + 71, 19);
    const dx = Math.sign(x) * mask * (cheek * (amara ? 2.1 : 1.1) - hollow * 0.8 + jaw * (dev ? 1.5 : -0.5));
    const dz =
      mask * (1.68 * cheek - (amara ? 0.41 : 1.1) * hollow + 1.5 * chin - 0.61 * crease - 0.7 * corner);
    for (const p of [base, ...face.morphAttributes.position]) {
      const smile = p.name === 'smile' ? 1 : p.name === 'curl' ? Math.sign(x) : 0;
      const lift = smile * mask;
      p.setXYZ(
        i,
        p.getX(i) + dx,
        p.getY(i) + lift * (1.7 * cheek + corner),
        p.getZ(i) + dz + lift * (1.35 * cheek - 1.45 * crease - 1.3 * corner),
      );
    }
  }
  face.computeVertexNormals();
  for (const [i, p] of face.morphAttributes.position.entries()) {
    patch.setAttribute('position', p);
    patch.setAttribute('normal', face.morphAttributes.normal[i]);
    patch.computeVertexNormals();
  }
  if (amara) {
    const neck = actor.root.getObjectByName('Neck').geometry;
    const { position: p, color } = neck.attributes;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i),
        x = p.getX(i),
        z = p.getZ(i);
      const bottom = 1 - T.MathUtils.smoothstep(y, -175, -141);
      const tendon = bell(Math.abs(x) - 31 - 0.25 * (y + 128), 9) * T.MathUtils.smoothstep(z, -116, -61);
      p.setXYZ(i, x * (1 - 0.27 * bottom), y - 12 * bottom, z + 2.8 * tendon - 21 * bottom);
      const tone = (0.82 - 0.48 * T.MathUtils.smoothstep(y, -164, -82)) * (0.92 + 0.12 * tendon);
      color.setXYZ(i, tone, tone * 0.93, tone * 0.89);
    }
    neck.computeVertexNormals();
    const normal = neck.attributes.normal;
    const n = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      n.fromBufferAttribute(normal, i);
      n.y += 0.34 * (1 - T.MathUtils.smoothstep(p.getY(i), -172, -129));
      normal.setXYZ(i, ...n.normalize());
    }
  }
}
