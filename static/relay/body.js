import { reduction, compact, batchClothes, nearbyFace } from './lod2.js';
import { refine, shoulders, drape, handFrames, detailHands, handMaterial } from './tailoring.js';
import { gait, groundProbe } from './gait.js';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone } from '/games-3d/static/castle-siege/vendor/SkeletonUtils.js';
import { faces } from './faces.js';
import { buildFace } from './portrait.js';
import { bodies, bodyWeights } from './body-presets.js';
import { makeSkinTexture, makeClothTexture } from '/games-3d/static/character/runtime/skin-texture.js';

const skinGrain = makeSkinTexture(),
  clothWeave = makeClothTexture();
const templates = new Map();
const outfits = {
  trunks: ['pants_long'],
  fitted: ['shirt_short', 'pants_long', 'sneakers'],
  casual: ['shirt_long', 'pants_long', 'sneakers'],
  flight: ['coverall', 'sneakers'],
};
function template(base) {
  if (!templates.has(base))
    templates.set(
      base,
      new GLTFLoader().loadAsync('/games-3d/character-studio/' + base + '.glb').catch((e) => {
        templates.delete(base);
        throw e;
      }),
    );
  return templates.get(base);
}

// The shared GLB stays editable in memory. Only the fitted vertices and skin
// weights go to the GPU. Never change the loader's attribute arrays.
function fit(mesh, weights, eye, sleeves = true) {
  const src = mesh.geometry,
    geo = new T.BufferGeometry();
  for (const k of ['position', 'normal', 'skinIndex', 'skinWeight', 'uv'])
    geo.setAttribute(k, src.attributes[k].clone());
  geo.setIndex(src.index.clone());
  const p = geo.attributes.position;
  for (const [name, w] of Object.entries(weights)) {
    const index = mesh.morphTargetDictionary?.[name];
    if (!w || index === undefined) continue;
    const delta = src.morphAttributes.position[index];
    for (let i = 0; i < p.count; i++)
      p.setXYZ(
        i,
        p.getX(i) + w * delta.getX(i),
        p.getY(i) + w * delta.getY(i),
        p.getZ(i) + w * delta.getZ(i),
      );
  }
  // The base skin extends into its original chin. Fold it inside the
  // new neck, using rest heights so the age morph cannot expose a second jaw.
  const skin = mesh.material.name.startsWith('skin_');
  if (skin) {
    const rest = src.attributes.position;
    const arms = mesh.skeleton.bones.map((j) => /mixamorig(Left|Right)Arm$/.test(j.name));
    const male = eye > 1.6;
    // Sink the covered upper arm into the sleeve, tapering to the real
    // radius at the cuff. This keeps the shoulder inside a lifted sleeve.
    for (let i = 0; i < p.count; i++) {
      if (sleeves && arms[geo.attributes.skinIndex.getX(i)]) {
        const sign = Math.sign(rest.getX(i));
        const x0 = male ? 0.192 : 0.16,
          y0 = male ? 1.419 : 1.31;
        const d = 0.66 * (Math.abs(rest.getX(i)) - x0) + 0.75 * (y0 - rest.getY(i));
        const fade = 0.74 * (1 - T.MathUtils.smoothstep(d, 0.055, 0.101));
        p.setXYZ(
          i,
          T.MathUtils.lerp(p.getX(i), sign * (x0 + d * 0.66), fade),
          T.MathUtils.lerp(p.getY(i), y0 - d * 0.75, fade),
          T.MathUtils.lerp(p.getZ(i), 0.021, fade),
        );
      }
      const collar =
        T.MathUtils.smoothstep(rest.getY(i), eye - 0.225, eye - 0.18) *
        (1 - T.MathUtils.smoothstep(Math.abs(rest.getX(i)), 0.045, 0.088));
      p.setZ(i, p.getZ(i) - collar * 0.009);
      const k = T.MathUtils.smoothstep(rest.getY(i), eye - 0.17, eye - 0.114);
      p.setXYZ(
        i,
        p.getX(i) * (1 - k * 0.86),
        p.getY(i) * (1 - k) + (eye - 0.093) * k,
        T.MathUtils.lerp(p.getZ(i), 0.012, k * 0.93),
      );
    }
  }

  return geo;
}

// A UV seam may split adjacent polygons into different vertex indices. Average
// normals across those duplicates without welding UVs, skin weights or hems.
function smoothCloth(geo, rest) {
  geo.computeVertexNormals();
  const normals = geo.attributes.normal;
  const sums = new Map(),
    perVertex = [];
  const v = new T.Vector3();
  for (let i = 0; i < rest.count; i++) {
    const key = v
      .fromBufferAttribute(rest, i)
      .toArray()
      .map((n) => Math.round(n * 100000))
      .join(',');
    if (!sums.has(key)) sums.set(key, new T.Vector3());
    perVertex.push(sums.get(key).add(v.fromBufferAttribute(normals, i)));
  }
  for (const normal of sums.values()) normal.normalize();
  perVertex.forEach(({ x, y, z }, i) => normals.setXYZ(i, x, y, z));
}

// Cut the sleeve panels and collar in template space so the seams move with the
// cloth across builds, poses and sleeve lengths. No overlay meshes or decals.
function trainingShirt(mat, geo, rest, base) {
  const ref = rest.clone();
  const male = base === 'male';
  for (let i = 0; i < ref.count; i++) {
    ref.setXYZ(i, rest.getX(i) / (male ? 1.12 : 1), rest.getY(i) - (male ? 1.5 : 1.38), rest.getZ(i));
  }
  geo.setAttribute('pattern', ref);
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec3 pattern; varying vec3 cut;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncut=pattern;');
    shader.fragmentShader =
      'varying vec3 cut;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
     #include <color_fragment>
     float lateral = abs(cut.x);
     float seam = lateral - .088 + .39 * cut.y;
     float sleeve = smoothstep(-.002,.002,seam);
     float collar = length(vec2(cut.x, (cut.z-.035)*1.17));
     float edge = (1.-smoothstep(.091,.095,collar))*smoothstep(-.085,-.018,cut.y);
     diffuseColor.rgb *= 1. - .50 * max(sleeve,edge);
     diffuseColor.rgb *= 1. - .36*(1.-smoothstep(.001,.003,abs(seam)));
     float cuff = (1.-smoothstep(.002,.006,abs(seam-.023)))*smoothstep(.01,.08,cut.z)*smoothstep(-.21,-.16,cut.y);
     diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.52,.58,.6),cuff*.07);
     vec2 logo = vec2(cut.x-.079-(cut.y+.099)*.45,cut.y+.099);
     float mark = (1.-smoothstep(.004,.005,abs(abs(logo.x)-.007)))*
                  (1.-smoothstep(.008,.009,abs(logo.y)))*step(.06,cut.z);
     diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.92,.94,.91),mark*.90);
   `,
      );
  };
}

function tailor(model, id, face, outfit, frames, close, table, openCollar) {
  const loads = [new T.Vector4(), new T.Vector4()];
  const { garments, dimensions } = model.userData;
  const eye = dimensions.eyeHeight;
  const worn = outfits[outfit];
  const hide = new Set(worn.flatMap((k) => garments[k].hide));
  const trunks = outfit === 'trunks';
  if (trunks) hide.clear();
  const parts = new Set(worn.flatMap((k) => [k, ...garments[k].parts]));
  if (table) parts.delete('coverall_zip');
  const weights = bodyWeights(id, outfit);
  const dye = bodies[id].dye;
  const colors = {
    shirt_short: dye,
    shirt_long: dye,
    pants_long: 0x333c4a,
    sneakers: 0x262a32,
    sneakers_sole: 0xc1bdb5,
    coverall: dye,
    coverall_zip: 0x303842,
  };
  const pieces = [],
    skin = [],
    meshes = [];
  model.traverse((m) => {
    if (m.isSkinnedMesh) meshes.push(m);
  });
  const skeleton = meshes[0].skeleton;
  function dress(m, geo, color) {
    let rest = m.geometry.attributes.position;
    const flesh = m === skinBase;
    if (flesh && close) {
      rest = detailHands(m, geo, frames);
      smoothCloth(geo, rest);
    } else if (!flesh) {
      if (m.name.startsWith('shirt') || m.name === 'coverall') shoulders(m, geo, rest, eye);
      if (close && ['shirt_short', 'shirt_long', 'coverall', 'pants_long'].includes(m.name)) {
        const knee = dimensions.kneeHeight;
        rest = refine(geo, rest, (i, p) => {
          const y = p.getY(i);
          return (
            y > eye - 0.32 || Math.abs(y - knee) < 0.079 || (Math.abs(p.getX(i)) > 0.285 && y > eye - 0.65)
          );
        });
      }
      smoothCloth(geo, rest);
    }
    m.geometry = geo;
    m.skeleton = skeleton;

    m.material = new T.MeshStandardMaterial({
      color,
      roughness: flesh ? 0.61 : 0.86,
      side: T.DoubleSide,
      map: flesh ? skinGrain : clothWeave,
    });
    if (table && !flesh && m.name !== 'sneakers_sole') geo.setAttribute('pattern', rest);
    else if (m.name.startsWith('shirt_')) trainingShirt(m.material, geo, rest, bodies[id].base);
    if (m.name.startsWith('shirt') || m.name === 'coverall' || m.name === 'pants_long')
      drape(m, rest, dimensions, loads, close);
    if (flesh) {
      if (close) handMaterial(m.material, face.laxity);
      const p = geo.attributes.position;
      const rgb = new T.BufferAttribute(new Float32Array(p.count * 3), 3);
      for (let i = 0; i < p.count; i++) {
        const k = T.MathUtils.smoothstep(p.getY(i), eye - 0.26, eye - 0.135);
        rgb.setXYZ(i, 1 - 0.32 * k, 1 - 0.42 * k, 1 - 0.45 * k);
      }
      geo.setAttribute('color', rgb);
      m.material.vertexColors = true;
    }
    if (table) compact(geo, table, flesh ? outfit : m.name);
    m.morphTargetInfluences = undefined;
    m.morphTargetDictionary = undefined;
    m.frustumCulled = false;
    pieces.push([m, m.material]);
  }
  let skinBase;
  for (const mesh of meshes) {
    const mat = mesh.material.name;
    if (mat.startsWith('skin_') && (!hide.has(mat) || openCollar)) {
      // Keep the original skinned surface behind a custom neckline, including
      // the triangles that bridge garment regions. Leave covered limbs culled.
      let keep;
      if (hide.has(mat)) {
        const p = mesh.geometry.attributes.position;
        const indices = mesh.geometry.index.array;
        keep = [];
        for (let i = 0; i < indices.length; i += 3) {
          const tri = indices.subarray(i, i + 3);
          if (tri.some((v) => p.getY(v) > eye - 0.35 && Math.abs(p.getX(v)) < 0.105 && p.getZ(v) > 0.04))
            keep.push(...tri);
        }
        if (!keep.length) {
          mesh.removeFromParent();
          continue;
        }
      }
      const geo = fit(mesh, weights, eye, !trunks);
      if (keep) geo.setIndex(keep);
      skin.push(geo);
      if (!skinBase) {
        skinBase = mesh;
        continue;
      }
    } else if (parts.has(mesh.name)) {
      const geo = fit(mesh, weights, eye);
      if (trunks) {
        // Retain the waistband and upper thighs. Flatten the final row into a hem.
        const p = geo.attributes.position, bottom = eye * 0.47;
        const keep = [], indices = geo.index.array;
        for (let i = 0; i < indices.length; i += 3) {
          const tri = indices.subarray(i, i + 3);
          if (tri.some(v => p.getY(v) > bottom)) keep.push(...tri);
        }
        geo.setIndex(keep);
        for (const v of new Set(keep)) p.setY(v, Math.max(bottom, p.getY(v)));
      }
      dress(mesh, geo, trunks ? 0x44562b : colors[mesh.name]);
      continue;
    }
    mesh.removeFromParent();
  }
  dress(skinBase, mergeGeometries(skin), face.skin);
  return {
    pieces: table ? batchClothes(pieces, skinBase, clothWeave, bodies[id].base) : pieces,
    skeleton,
    loads,
  };
}

export async function createBody(
  id,
  {
    outfit = 'fitted',
    lod = 1,
    openCollar = false,
    identity = faces[id],
    brisk = false,
    makeGait = gait,
  } = {},
) {
  const b = bodies[id],
    face = identity;
  if (!b || !face || !Object.hasOwn(bodies, id)) throw new RangeError('Unknown actor ' + id);
  if (!Object.hasOwn(outfits, outfit)) throw new RangeError('Unknown outfit ' + outfit);
  // Custom cuts change the skin indices used by the baked reduction table.
  if ((outfit === 'trunks' || openCollar) && lod === 2) lod = 1;
  const [{ scene, animations }, table] = await Promise.all([
    template(b.base),
    lod === 2 ? reduction(b.base) : null,
  ]);
  const model = clone(scene),
    root = new T.Group();
  root.add(model);

  const bone = (name) => model.getObjectByName('mixamorig' + name);
  model.updateMatrixWorld(true);
  const frames = handFrames(bone);
  const { pieces, skeleton, loads } = tailor(model, id, face, outfit, frames, lod < 2, table, openCollar);
  const head = new T.Group(),
    neck = new T.Group();
  const rig = table ? nearbyFace(head, neck, face) : buildFace(head, neck, face, lod);
  model.updateMatrixWorld(true);
  const eye = model.userData.dimensions.eyeHeight;
  // Both attachment frames start in the same rest space, in metres.
  for (const [anchor, node] of [
    [bone('Head'), head],
    [bone('Neck'), neck],
  ]) {
    const frame = new T.Matrix4().makeTranslation(0, eye, b.base === 'male' ? 0.144 : 0.131);
    frame
      .premultiply(anchor.matrixWorld.clone().invert())
      .decompose(node.position, node.quaternion, node.scale);
    node.scale.setScalar(0.001);
    anchor.add(node);
  }
  for (const side of ['Left', 'Right']) {
    for (const part of ['ForeArm', 'Hand']) bone(side + part).position.multiplyScalar(b.arm);
    for (const part of ['Leg', 'Foot']) bone(side + part).position.multiplyScalar(b.leg);
    bone(side + 'Arm').position.multiplyScalar(1 + b.shoulder * 0.02);
    for (const joint of ['Thumb2', 'Thumb3']) bone(side + 'Hand' + joint).position.multiplyScalar(1.065);
    bone(side + 'Hand').scale.setScalar(b.base === 'male' ? 0.89 : 0.97);
    bone(side + 'UpLeg').position.x *= 1 + b.hips * 0.09;
  }
  const tweaks = [];
  function offset(name, axis, degrees) {
    if (!degrees) return;
    const joint = bone(name);
    axis.applyQuaternion(joint.getWorldQuaternion(new T.Quaternion()).invert());
    tweaks.push({
      joint,

      delta: new T.Quaternion().setFromAxisAngle(axis, T.MathUtils.degToRad(degrees)),
    });
  }
  for (const [name, factor] of [
    ['Spine1', 0.5],
    ['Spine2', 0.5],
    ['Neck', -0.57],
  ])
    offset(name, new T.Vector3(1, 0, 0), b.bend * factor);
  const width =
    (b.base === 'male' ? 1.6 : 3) + Math.max(0, b.mass) * 3.6 + Math.max(0, b.hips) * 2 + b.bend * 0.28;
  offset('LeftArm', new T.Vector3(0, 0, 1), width);
  offset('RightArm', new T.Vector3(0, 0, 1), -width);
  // Bring the feet under the hips at rest. Keep the authored stride for action.
  const stance = 2.8 - Math.max(0, b.mass) * 1.5;
  offset('LeftUpLeg', new T.Vector3(0, 0, 1), -stance);
  offset('RightUpLeg', new T.Vector3(0, 0, 1), stance);
  const walk = makeGait(bone, b, brisk);
  const floor = groundProbe(model.getObjectByName('sneakers_sole') ?? pieces.find(([m]) => m.material.vertexColors)[0]);
  const v = new T.Vector3();
  const arms = [];
  for (const { side, sign, fingers } of frames) {
    const shoulder = bone(side + 'Shoulder'),
      arm = bone(side + 'Arm'),
      elbow = bone(side + 'ForeArm'),
      wrist = bone(side + 'Hand');

    const thigh = bone(side + 'UpLeg'),
      knee = bone(side + 'Leg');
    const raise = new T.Vector3(0, 0, sign).applyQuaternion(
      shoulder.getWorldQuaternion(new T.Quaternion()).invert(),
    );
    arms.push({
      sign,
      fingers,
      arm,
      shoulder,
      elbow,
      wrist,
      raise,
      bind: arm.quaternion.clone(),
      thigh,
      knee,
      armBase: arm.position.clone(),
    });
  }
  const mixer = new T.AnimationMixer(model);
  const clips = new Map(animations.map((a) => [a.name, a]));
  let action;
  const hips = bone('Hips'),
    translation = hips.position.clone();
  const sampled = skeleton.bones.map((joint) => ({ joint, q: joint.quaternion.clone() }));
  const axis = new T.Vector3(),
    vQ = new T.Quaternion();
  let lastFrame = -1,
    lastClip = null;
  // For live NPCs, use the absolute animation clock so dropped frames never
  // accumulate drift. Inspection and offline recording can still seek exactly.
  function update(clip, time) {
    if (lod !== 2) {
      sample(clip, time);
      return true;
    }
    const frame = Math.floor(time * 30 + 1e-7);
    if (frame === lastFrame && clip === lastClip) return false;
    sample(clip, frame / 30);
    lastClip = clip;
    lastFrame = frame;
    return true;
  }
  function sample(clip, time) {
    lastClip = null;
    // Restore the last uncorrected keys. AnimationMixer skips writing identical
    // values when scrubbing or a channel is constant across several frames.
    hips.position.copy(translation);
    for (const { joint, q } of sampled) joint.quaternion.copy(q);
    if (action?.getClip().name !== clip) {
      action?.stop();
      action = mixer.clipAction(clips.get(clip)).reset().play();
    }
    mixer.setTime(time);
    translation.copy(hips.position);
    for (const { joint, q } of sampled) q.copy(joint.quaternion);
    const walking = clip === 'walk',
      running = clip === 'run';
    const phase = (time / clips.get(clip).duration) % 1;
    const contact = walking || (running && brisk) ? walk.step(phase, floor, running) : null;
    for (const { joint, delta } of tweaks) {
      if (!joint.name.endsWith('UpLeg') || ['idle', 'look_around', 'talk', 'point', 'wave'].includes(clip))
        joint.quaternion.multiply(delta);
    }
    for (const limb of arms) {
      const { arm, shoulder, elbow, sign, wrist, fingers, raise } = limb;
      if (!limb.neutral) {
        limb.neutral = arm.quaternion.clone();
        limb.bend = elbow.quaternion.clone();
      }
      const swing = sign * Math.sin(phase * 2 * Math.PI);
      if (walking) {
        arm.quaternion.slerp(limb.neutral, 0.19 + b.bend * 0.018);
        elbow.quaternion.slerp(limb.bend, 0.22);
      }
      // Let the clavicle follow a raised upper arm, reducing shoulder collapse.
      const lift = axis.set(0, 1, 0).applyQuaternion(arm.quaternion).applyQuaternion(shoulder.quaternion).y;
      const elevate = T.MathUtils.smoothstep(lift, -0.78, 0.45);
      // Redistribute twist to the elbow at high elevation. The inverse
      // rotation there preserves the authored forearm and hand orientation.
      if (elevate > 0) {
        vQ.copy(limb.bind).invert().multiply(arm.quaternion);
        const twist = 2 * Math.atan2(vQ.y * Math.sign(vQ.w), Math.abs(vQ.w));
        vQ.setFromAxisAngle(axis.set(0, 1, 0), -twist * 0.63 * elevate);
        arm.quaternion.multiply(vQ);
        elbow.quaternion.premultiply(vQ.invert());
      }
      const drop = 0.075 + 0.026 * Math.max(0, b.muscle) + 0.004 * b.bend;
      shoulder.rotateOnAxis(raise, 0.39 * elevate - drop * (1 - elevate));
      // Compensate for clavicle drop so the relaxed arm clears the hip.
      vQ.setFromAxisAngle(raise, drop * (1 - elevate));
      arm.quaternion.premultiply(vQ);
      arm.position.copy(limb.armBase);
      axis.set(0, 0.026 * elevate, 0).applyQuaternion(vQ.copy(shoulder.quaternion).invert());
      arm.position.add(axis);
      const flex = 1 - axis.set(0, 1, 0).applyQuaternion(elbow.quaternion).y;
      const sit = Math.abs(axis.set(0, 1, 0).applyQuaternion(limb.thigh.quaternion).z);
      const knee = 1 - axis.set(0, 1, 0).applyQuaternion(limb.knee.quaternion).y;
      loads[sign > 0 ? 0 : 1].set(
        elevate,
        T.MathUtils.smoothstep(flex, 0.02, 1.2),
        sit,
        T.MathUtils.smoothstep(knee, 0.02, 1.1),
      );
      const relax = clip === 'idle' || walking || running || clip === 'look_around';
      if (relax) {
        const twist = sign * (running ? 0.38 : -0.23 + (walking ? 0.08 * swing : 0));
        elbow.rotateY(twist * 0.57);
        wrist.rotateY(twist * 0.43);
        const grip = running
          ? 2.08
          : walking
            ? 1.05 - 0.14 * swing
            : 0.78 + 0.055 * Math.sin(phase * 2 * Math.PI + sign);
        for (const { joint, rest, angle, axis, spread, tuck } of fingers) {
          joint.quaternion.copy(rest);
          if (tuck) joint.rotateOnAxis(spread, tuck * 1.22);
          joint.rotateOnAxis(axis, angle * grip);
        }
      }
    }
    model.position.y = -(contact ?? floor()) * model.scale.y;
    root.updateMatrixWorld(true);
  }
  sample('idle', 0);
  const skull = new T.Vector3(0, 109, -89);
  const crown = () => root.worldToLocal(head.localToWorld(skull.clone())).y;
  const height = crown(),
    eyeY = root.worldToLocal(head.getWorldPosition(v)).y;
  // Keep adult head dimensions nearly constant while scaling the rest of the rig.
  const headScale = 1.038 + (b.cm - 173) * 0.0018;
  const scale = (b.cm / 100 - (height - eyeY) * headScale) / eyeY;
  model.scale.setScalar(scale);
  head.scale.setScalar((0.001 * headScale) / scale);
  sample('idle', 0);
  const measuredCm = crown() * 100;
  const eyeHeight = root.worldToLocal(head.getWorldPosition(v)).y;
  const clay = new T.MeshStandardMaterial({ color: 0xbab4aa, side: T.DoubleSide });
  const wire = new T.MeshBasicMaterial({ color: 0xa7ceb9, wireframe: true });
  function surface(mode) {
    rig.mode(mode);
    for (const [m, original] of pieces)
      m.material = mode === 'clay' ? clay : mode === 'wire' ? wire : original;
  }
  function dispose() {
    mixer.stopAllAction();
    mixer.uncacheRoot(model);
    rig.dispose();
    skeleton.dispose();
    for (const [m, mat] of pieces) {
      m.geometry.dispose();
      mat.dispose();
    }
    clay.dispose();
    wire.dispose();
    root.removeFromParent();
  }
  return {
    root,
    head,
    face,
    body: b,
    measuredCm,
    stepLength: walk.stride * scale,
    runLength: walk.runStride * scale,
    eyeHeight,
    clips,
    lod,
    sample,
    update,
    surface,
    pose: rig.pose,
    dispose,
  };
}
