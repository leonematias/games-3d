import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { loadDigitalActor } from 'lab/actors/actor.js';
import { reach } from 'lab/actors/contact.js';
import { group, mesh, metal, v } from 'lab/features/effects.js';
import { fitHead } from './portraits.js';
import { fishBasket, spar, ramp } from './common.js';

const { sin, cos, PI } = Math;
const cuffGeo = new T.CylinderGeometry(0.043, 0.061, 1, 12);
const up = v(0, 1, 0);
const collarGeo = new T.LatheGeometry(
  [
    [0.062, -0.036],
    [0.106, -0.038],
    [0.113, -0.024],
    [0.098, -0.015],
    [0.103, -0.004],
    [0.087, 0.013],
    [0.092, 0.021],
    [0.083, 0.033],
    [0.052, 0.031],
  ].map(([r, h]) => new T.Vector2(r, h)),
  20,
);
const shadowGeo = new T.CircleGeometry(0.32, 18);
const shadowMat = new T.MeshBasicMaterial({
  color: 0x271810,
  opacity: 0.31,
  transparent: true,
  depthWrite: false,
});

// Sample private Actor Studio instances once. The crowd shares immutable
// keyframes and geometry. Each performer keeps a separate skeleton for IK.
async function repertoire(id) {
  const actor = await loadDigitalActor(id, { portrait: false });
  const root = actor.root,
    shirt = root.getObjectByName('shirt_loose');
  const bones = shirt.skeleton.bones;
  const clips = {};
  for (const { name, duration } of actor.clips) {
    if (!['idle', 'walk', 'sit_idle', 'point', 'wave', 'talk'].includes(name)) continue;
    const frames = [],
      count = Math.ceil(24 * duration);
    for (let i = 0; i < count; i++) {
      actor.pose((i * duration) / count, { body: name, baseOnly: true });
      frames.push(bones.map((b) => [b.position.clone(), b.quaternion.clone()]));
    }
    clips[name] = { frames, duration };
  }
  const drop = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material.name;
    if (
      !/^(cloth_(shirt_loose|trousers_loose|work_boots|belt|scarf)|part_work_boots_sole|skin_neck)$/.test(
        m,
      ) &&
      !['skin_joints_1', 'skin_kit_21'].includes(m)
    )
      drop.push(o);
    else if (m === 'skin_kit_21' && id === 'farmer-aldous') drop.push(o);
    else if (m === 'skin_joints_1' && id === 'sailor-ewa') drop.push(o);
    else {
      o.frustumCulled = false;
      o.skeleton = shirt.skeleton;
    }
  });
  drop.forEach((o) => o.removeFromParent());
  return { root, clips };
}
function costume(index, local) {
  const id = index % (local ? 6 : 18);
  const female = local ? [0, 2, 3, 5].includes(id) : [3, 6, 11, 15].includes(id);
  const skin = local
    ? [0x9f5834, 0x985232, 0xb86e42, 0x8b4c2d, 0xad633c, 0xb06b48]
    : [0xcf8760, 0xa7613f, 0xd79770, 0xdb916c, 0xb4694b, 0xc47f58, 0xc29072];
  const tops = local
    ? [0xb6753e, 0x6d5541, 0xcbb282, 0x953f22, 0x966238, 0x855647]
    : [
        0xb58953, 0x596b74, 0x9d4225, 0xcaad82, 0xe1d4ae, 0x755041, 0xb17854, 0x627977, 0xb48960, 0x753620,
        0x92774a,
      ];
  const trim = [0x963e21, 0x3b3831, 0x4b5354, 0x763520, 0x95442e, 0xdfb47d, 0x3a4b51][id % 7];
  const style = local
    ? ['loose', 'knot', 'braid', 'knot', 'loose', 'braid'][id]
    : [
        'brim',
        'cap',
        'short',
        'kerchief',
        'kerchief',
        'short',
        'knot',
        'brim',
        'short',
        'cap',
        'brim',
        'braid',
        'kerchief',
        'cap',
        'brim',
        'kerchief',
        'short',
        'brim',
      ][id];
  return {
    id,
    female,
    local,
    style,
    trim,
    skin: skin[id % skin.length],
    shirt: tops[id % tops.length],
    hair: local
      ? id === 0
        ? 0x49413b
        : 0x271b18
      : [0x41251b, 0x603b2b, 0x382621, 0x4b2b1f, 0x746253, 0x34211b, 0x975031][id % 7],
    beard: female || local ? 0 : [2, 1, 0, 0, 3, 2, 0, 1, 3][id % 9],
  };
}
function dress(root, look) {
  const { id, skin, trim, shirt, local } = look;
  const tones = {
    shirt_loose: shirt,
    trousers_loose: local ? 0x573727 : [0x4c3930, 0x4a4541, 0x564b39, 0x3e4749][id % 4],
    work_boots: local ? 0x6a3c24 : 0x543523,
    work_boots_sole: local ? 0x46271c : 0x372119,
    belt: local ? trim : 0x472716,
    scarf: trim,
  };
  root.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    if (local && o.name === 'scarf') {
      o.visible = false;
      return;
    }
    const m = (o.material = o.material.clone());
    m.color.set(tones[o.name] ?? skin);
    m.map = null;
    m.roughness = 0.86;
    m.metalness = 0;
    if (local && /trousers_loose|work_boots/.test(o.name)) {
      o.geometry = o.geometry.clone();
      const a = o.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const x = a.getX(i),
          y = a.getY(i),
          z = a.getZ(i);
        const taper = 0.77 + 0.23 * ramp(y, 0.18, 0.62);
        const center = Math.sign(x) * (0.177 - y * 0.074);
        a.setXYZ(i, center + (x - center) * taper, y, z * taper);
      }
    }
    if (local && o.name === 'trousers_loose') {
      const a = o.geometry.attributes.position;
      // Keep the trouser layer inside the moving mantle at the thigh.
      for (let i = 0; i < a.count; i++) {
        const y = a.getY(i);
        const taper = 1 - 0.55 * ramp(y, 0.39, 0.72);
        a.setXYZ(i, a.getX(i) * taper, y, a.getZ(i) * taper);
      }
    }
    if (o.name === 'shirt_loose' || o.name === 'trousers_loose') {
      m.onBeforeCompile = (shader) => {
        shader.vertexShader =
          'varying vec3 weave;\n' +
          shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nweave=position;');
        shader.fragmentShader =
          'varying vec3 weave;\n' +
          shader.fragmentShader.replace(
            '#include <color_fragment>',
            `
          #include <color_fragment>
          float crease=sin(weave.y*143.+3.1*sin(weave.x*36.)+sin(weave.z*52.));
          float grain=fract(sin(dot(floor(weave.xy*431.),vec2(7.19,53.24)))*4354.);
          diffuseColor.rgb*=.92+.072*crease+.16*(grain-.5)+.046*sin(weave.x*65.+4.*weave.y);
        `,
          );
      };
    }
  });
}
function smoothSeam(geo, rows) {
  const n = geo.attributes.normal;
  for (let j = 0; j <= rows; j++) {
    const i = j * 37,
      direction = v()
        .fromBufferAttribute(n, i)
        .add(v().fromBufferAttribute(n, i + 36))
        .normalize();
    for (const k of [i, i + 36]) n.setXYZ(k, direction.x, direction.y, direction.z);
  }
}
function wrap(base, look) {
  const cloth = metal(look.shirt, 0.92, 0);
  cloth.side = T.DoubleSide;
  const drape = mesh(base, new T.CylinderGeometry(1, 1, 1, 36, 24, true), cloth);
  const g = drape.geometry,
    uv = g.attributes.uv,
    p = g.attributes.position;
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i);
    const c = new T.Color(
      v > 0.9 || v < 0.05 || absBand(v, 0.17)
        ? look.trim
        : v < 0.092 || absBand(v, 0.25)
          ? 0xe9c48b
          : look.shirt,
    );
    colors.push(c.r, c.g, c.b);
  }
  function absBand(v, k) {
    return Math.abs(v - k) < 0.015;
  }
  cloth.color.set(0xffffff);
  cloth.vertexColors = true;
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const mantle = mesh(base, new T.CylinderGeometry(1, 1, 1, 36, 20, true), cloth);
  const upper = mantle.geometry,
    q = upper.attributes.position,
    uv2 = upper.attributes.uv;
  const tints = [];
  for (let i = 0; i < q.count; i++) {
    const a = uv2.getX(i) * PI * 2,
      b = 1 - uv2.getY(i);
    const f = Math.sin(b * Math.PI * 0.57);
    const r = 0.011 * sin(a * 14 + b * 2) * f;
    q.setXYZ(
      i,
      (0.088 + 0.206 * f + r) * sin(a),
      0.046 - b * (0.235 + 0.082 * sin(a + 0.2 + look.id * 3) + 0.067 * (1 - cos(a))),
      (0.089 + 0.115 * f + r) * cos(a),
    );
    const c = new T.Color(
      b > 0.92 || b < 0.08 ? look.trim : absBand(b, 0.85) || absBand(b, 0.75) ? 0xeec78c : look.shirt,
    );
    tints.push(c.r, c.g, c.b);
  }
  mantle.visible = look.id !== 1 && look.id !== 4;
  upper.setAttribute('color', new T.Float32BufferAttribute(tints, 3));
  upper.computeVertexNormals();
  smoothSeam(upper, 20);
  return (t, walk, hip, neck) => {
    mantle.position.copy(neck);
    mantle.rotation.z = 0.023 * sin(t * 2 + look.id);
    drape.position.copy(hip);
    for (let i = 0; i < p.count; i++) {
      const a = uv.getX(i) * PI * 2,
        b = 1 - uv.getY(i);
      const fold = 0.016 * b * cos(a * 13 + 0.55 * sin(t * 2 + look.id));
      p.setXYZ(
        i,
        (0.204 + 0.102 * b + fold) * sin(a),
        0.085 - b * (look.female ? 0.59 : 0.43) + b * 0.026 * sin(3 * a + t * 2),
        (0.17 + 0.117 * b + fold + 0.08 * b * walk) * cos(a) + b * 0.022 * sin(t * 3 + a),
      );
    }
    p.needsUpdate = true;
    g.computeVertexNormals();
    smoothSeam(g, 24);
  };
}

export async function company() {
  const [male, female] = await Promise.all(['farmer-aldous', 'sailor-ewa'].map(repertoire));
  const cast = [];
  const sphere = new T.Sphere(),
    frustum = new T.Frustum(),
    projection = new T.Matrix4();
  function extra(parent, index, local = false, load = '') {
    const look = costume(index, local);
    const template = look.female ? female : male;
    const base = group(parent),
      root = clone(template.root);
    base.add(root);
    const sk = root.getObjectByName('shirt_loose').skeleton;
    root.traverse((o) => {
      if (o.isSkinnedMesh) o.skeleton = sk;
    });
    const bones = sk.bones,
      bone = (name) => sk.getBoneByName('mixamorig' + name);
    const head = bone('Head'),
      spine = bone('Spine1'),
      chest = bone('Spine2'),
      hips = bone('Hips');
    const wrists = [bone('RightHand'), bone('LeftHand')];
    dress(root, look);
    fitHead(head, sk.boneInverses[bones.indexOf(head)], look);
    const skirt = local ? wrap(base, look) : null;
    // On the working shirts the collar and belt sit outside the loose folds.
    const outfit = group(base);
    const neckband = mesh(outfit, collarGeo, metal(look.trim, 0.9, 0));

    const sash = mesh(
      outfit,
      new T.CylinderGeometry(0.185, 0.194, 0.073, 18),
      metal(local ? look.trim : 0x55311d, 0.8, 0),
    );
    sash.scale.set(1.1, 1, 1.025);
    const clasp = mesh(sash, new T.BoxGeometry(0.069, 0.046, 0.018), metal(0xbe8b49), 0.043, 0, 0.19);
    clasp.visible = !local;
    const feet = [bone('LeftFoot'), bone('RightFoot')];
    const cuffs = wrists.map(() =>
      mesh(outfit, cuffGeo, metal(look.local ? look.trim : look.shirt, 0.82, 0)),
    );
    const size = 0.948 + 0.027 * ((index * 3) % 5) - (local && index === 0 ? 0.04 : 0);
    base.scale.setScalar(size);
    root.scale.x *= 0.959 + 0.02 * ((index + 2) % 5);
    const shadow = mesh(base, shadowGeo, shadowMat, 0, 0.016, 0);
    shadow.rotation.x = -PI / 2;
    shadow.scale.y = 0.67;
    const wood = load === 'wood' ? group(base) : null;
    if (wood) spar(wood, [0, 0, -1.52], [0, 0, 1.52], 0.059);
    const basket = load === 'fish' ? fishBasket(base) : null;
    let direction;
    const seed = index * 2.617;
    const world = (point) => base.localToWorld(point.clone());
    function animate() {
      const { t, opts } = direction;
      const {
        walk = 0,
        lean = 0,
        turn = 0,
        down = 0,
        body = walk ? 'walk' : 'idle',
        rate = 1,
        hands = [],
      } = opts;
      const phase = t * rate + seed,
        sway = sin(phase * 1.71);
      const { frames, duration } = template.clips[body];
      const at = ((phase % duration) * frames.length) / duration,
        k = Math.floor(at);
      const a = frames[k],
        b = frames[(k + 1) % frames.length];
      for (let j = 0; j < bones.length; j++) {
        bones[j].position.lerpVectors(a[j][0], b[j][0], at - k);
        bones[j].quaternion.slerpQuaternions(a[j][1], b[j][1], at - k);
      }
      if (walk && opts.stride) {
        // Shorter steps for the deliberate approach with the full basket.
        const rest = template.clips.idle.frames[0];
        for (const i of [1, 2, 3, 4, 5, 6, 7, 8]) bones[i].quaternion.slerp(rest[i][1], 1 - opts.stride);
      }
      if (walk) {
        base.updateWorldMatrix(true, true);
        const ankle = Math.min(...feet.map((foot) => base.worldToLocal(foot.getWorldPosition(v())).y));
        const pos = hips.getWorldPosition(v());
        pos.y += size * (0.071 - ankle);
        hips.position.copy(hips.parent.worldToLocal(pos));
      }
      if (opts.crouch) {
        base.updateWorldMatrix(true, true);

        const anchors = feet.map((foot) => [
          foot.getWorldPosition(v()),
          foot.getWorldQuaternion(new T.Quaternion()),
        ]);
        const at = hips.getWorldPosition(v());
        at.y -= opts.crouch;
        hips.position.copy(hips.parent.worldToLocal(at));
        hips.updateWorldMatrix(true, true);
        feet.forEach((foot, i) => {
          reach(foot, anchors[i][0], world(v(i ? -0.29 : 0.29, 0.5, 0.84)));
          foot.quaternion.copy(
            foot.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(anchors[i][1]),
          );
        });
      }
      const bend = lean + 0.014 * sway + (wood ? 0.11 : 0);
      spine.rotateX(bend * 0.55);
      chest.rotateX(bend * 0.45);
      chest.rotateY(0.19 * turn + 0.032 * sin(phase * 1.11));
      chest.rotateZ(0.018 * sway + (wood ? -0.049 : 0));
      head.rotateX(down - 0.48 * bend + 0.036 * sin(phase * 1.91));
      head.rotateY(turn + 0.14 * sin(phase * 0.81) + 0.067 * cos(t * 1.88 + seed));
      head.rotateZ(0.045 * cos(phase * 0.7));
      base.updateWorldMatrix(true, true);
      const hip = base.worldToLocal(hips.getWorldPosition(v()));
      const neck = base.worldToLocal(bone('Neck').getWorldPosition(v()));
      neckband.position.copy(neck);
      neckband.position.y -= 0.044;
      neckband.position.z += 0.014;
      neckband.rotation.x = bend * 0.71 + 0.21;
      neckband.rotation.z = 0.078 * sin(index);
      sash.visible = body !== 'sit_idle';
      sash.position.copy(hip);
      sash.position.y += 0.012;
      sash.rotation.x = bend * 0.32;
      if (skirt) skirt(t, walk, hip, neck);
      const goals = hands.slice();
      if (wood) {
        const top = base.worldToLocal(bone('RightArm').getWorldPosition(v()));
        wood.position.set(-0.179, top.y + 0.109, top.z + 0.012);
        wood.rotation.x = 0.032 + 0.044 * sin(phase * 3.6);
        goals[0] = [-0.198, wood.position.y - 0.051, top.z + 0.27];
      } else if (basket) {
        basket.position.set(0, hip.y + 0.17, 0.407);
        basket.rotation.z = 0.021 * sway;
        for (const [i, s] of [-1, 1].entries()) goals[i] = [0.328 * s, basket.position.y - 0.042, 0.342];
      }
      const result = {};
      for (const [i, point] of goals.entries()) {
        if (!point) continue;
        const s = i ? 1 : -1;
        const goal = point.isVector3 ? point : world(v(...point.slice(0, 3)));
        const pole = world(v(s * 0.72, 0.86, -0.24));
        const grasp = opts.grip || basket || wood;
        const aim = grasp
          ? goal.clone().sub(wrists[i].parent.parent.getWorldPosition(v())).normalize()
          : null;
        if (grasp) {
          goal.addScaledVector(aim, -0.063);
          for (const digit of ['Index', 'Middle', 'Ring', 'Pinky']) {
            const finger = bone((i ? 'Left' : 'Right') + 'Hand' + digit + '2');
            finger.rotateZ(-s * 0.65);
          }
        }
        const error = reach(wrists[i], goal, pole, point[3] ?? 1, aim);
        if (opts.track) result[i] = error;
      }
      // Bridge the sleeve and palm even at full elbow extension.
      wrists.forEach((hand, i) => {
        const to = base.worldToLocal(hand.getWorldPosition(v()));
        const axis = to
          .clone()
          .sub(base.worldToLocal(hand.parent.getWorldPosition(v())))
          .normalize();
        const cuff = cuffs[i];
        cuff.quaternion.setFromUnitVectors(up, axis);
        cuff.position.copy(to).addScaledVector(axis, -0.029);
        cuff.scale.y = 0.103;
      });
      return result;
    }
    cast.push(() => {
      if (!base.visible || !parent.visible) return;
      base.updateWorldMatrix(true, false);
      sphere.center.set(0, 0.89, 0).applyMatrix4(base.matrixWorld);
      sphere.radius = wood ? 2.1 : 1.31;
      root.visible = frustum.intersectsSphere(sphere);
      if (basket) basket.visible = root.visible;
      if (wood) wood.visible = root.visible;
      outfit.visible = root.visible;
      if (!root.visible) return;
      const errors = animate();
      if (direction.opts.track) return { id: direction.opts.track, errors, head: head.getWorldPosition(v()) };
    });
    return (t, x, y, z, yaw, opts = {}) => {
      base.position.set(x, y + (opts.offset ?? 0), z);
      base.rotation.y = yaw;
      base.visible = opts.visible ?? true;
      shadow.visible = !opts.afloat;
      direction = { t, opts };
      return base;
    };
  }
  function perform(camera) {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    return cast.map((play) => play()).filter(Boolean);
  }
  return { extra, perform };
}
