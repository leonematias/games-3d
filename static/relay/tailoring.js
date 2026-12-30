import * as T from 'three';
const { abs, max, min } = Math;
const { smoothstep } = T.MathUtils;

// Subdivide only the close-up silhouette. Split each marked edge on *both*
// adjacent triangles, even when the UV island has duplicate vertex indices.
export function refine(geo, rest, region) {
  const pos = geo.attributes.position,
    idx = geo.index.array;
  const all = { ...geo.attributes, rest };
  const extended = Object.fromEntries(Object.keys(all).map((k) => [k, []]));
  const ids = new Map(),
    canonical = [],
    edges = new Map(),
    splits = new Map();
  const n = rest.count;
  for (let i = 0; i < n; i++) {
    const key = [rest.getX(i), rest.getY(i), rest.getZ(i)].map((x) => Math.round(x * 100000)).join(',');
    if (!ids.has(key)) ids.set(key, i);
    canonical[i] = ids.get(key);
  }
  const pair = (a, b) => min(a, b) * n + max(a, b);
  const key = (a, b) => pair(canonical[a], canonical[b]);
  const zone = canonical.map((i) => region(i, rest));
  function adjacent(a, b, c) {
    if (!zone[a] || !zone[b]) return;
    const id = key(a, b);
    if (!edges.has(id)) edges.set(id, []);
    edges.get(id).push(c);
  }
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i],
      b = idx[i + 1],
      c = idx[i + 2];
    adjacent(a, b, c);
    adjacent(b, c, a);
    adjacent(c, a, b);
  }
  function split(a, b) {
    const adjacent = edges.get(key(a, b));
    if (!adjacent) return 0;
    const id = pair(a, b);
    if (splits.has(id)) return splits.get(id);
    const index = n + splits.size;
    splits.set(id, index);
    // Round convex edges while keeping cuffs and open boundaries intact.
    const points =
      adjacent.length === 2
        ? [
            [a, 0.4125],
            [b, 0.4125],
            [adjacent[0], 0.0875],
            [adjacent[1], 0.0875],
          ]
        : [
            [a, 0.5],
            [b, 0.5],
          ];
    for (const field of ['position', 'normal', 'uv', 'rest']) {
      const attr = all[field];
      for (let d = 0; d < attr.itemSize; d++) {
        const read = (i) => attr.array[i * attr.itemSize + d];
        extended[field].push(
          field === 'uv' ? (read(a) + read(b)) * 0.5 : points.reduce((v, [i, w]) => v + w * read(i), 0),
        );
      }
    }
    const weights = new Map();
    for (const [i, w] of points)
      for (let j = 4 * i; j < 4 * i + 4; j++) {
        const bone = all.skinIndex.array[j];
        weights.set(bone, (weights.get(bone) || 0) + w * all.skinWeight.array[j]);
      }
    const top = [...weights].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = top.reduce((s, e) => s + e[1], 0);
    for (let j = 0; j < 4; j++) {
      extended.skinIndex.push(top[j]?.[0] || 0);
      extended.skinWeight.push((top[j]?.[1] || 0) / sum);
    }
    return index;
  }
  const tris = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i],
      b = idx[i + 1],
      c = idx[i + 2];
    const ab = split(a, b),
      bc = split(b, c),
      ca = split(c, a);
    if (ab && bc && ca) tris.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
    else if (ab && bc) tris.push(ab, b, bc, a, ab, c, ab, bc, c);
    else if (bc && ca) tris.push(bc, c, ca, b, bc, a, bc, ca, a);
    else if (ca && ab) tris.push(ca, a, ab, c, ca, b, ca, ab, b);
    else if (ab) tris.push(a, ab, c, ab, b, c);
    else if (bc) tris.push(b, bc, a, bc, c, a);
    else if (ca) tris.push(c, ca, b, ca, a, b);
    else tris.push(a, b, c);
  }
  // Relax original cage points into the subdivided surface, averaging across seams.
  const neighbors = new Map();
  for (const [id, opposites] of edges) {
    if (opposites.length !== 2) continue;
    const a = Math.floor(id / n),
      b = id % n;
    if (!neighbors.has(a)) neighbors.set(a, []);
    if (!neighbors.has(b)) neighbors.set(b, []);
    neighbors.get(a).push(b);
    neighbors.get(b).push(a);
  }
  for (const [field, attr] of Object.entries(all)) {
    const data = new attr.array.constructor(attr.array.length + extended[field].length);
    data.set(attr.array);
    data.set(extended[field], attr.array.length);
    if (field === 'position') {
      for (let i = 0; i < n; i++) {
        const ring = neighbors.get(canonical[i]);
        if (!ring || ring.length < 4) continue;
        for (let k = 0; k < 3; k++) {
          const avg = ring.reduce((sum, j) => sum + pos.array[j * 3 + k], 0) / ring.length;
          data[i * 3 + k] += (avg - data[i * 3 + k]) * 0.19;
        }
      }
    }
    const attribute = new T.BufferAttribute(data, attr.itemSize);
    if (field === 'rest') rest = attribute;
    else geo.setAttribute(field, attribute);
  }
  geo.setIndex(tris);
  return rest;
}

// The animated outside of each finger is identified in bind space. Each hand
// has a mirrored palm frame. The local rig X axis varies between phalanges.
export function handFrames(bone) {
  const frames = [];
  for (const side of ['Left', 'Right']) {
    const sign = side === 'Left' ? 1 : -1;
    const joint = (name) => bone(side + 'Hand' + name);
    const at = (name) => joint(name).getWorldPosition(new T.Vector3());
    const width = at('Index1').sub(at('Pinky1')).normalize();
    const length = at('Middle1').sub(at('')).normalize();
    const dorsal = new T.Vector3().crossVectors(width, length).normalize().multiplyScalar(sign);
    const fingers = [];
    for (const [digit, arc] of Object.entries({
      Index: [0.14, 0.29, 0.14],
      Middle: [0.23, 0.41, 0.18],
      Ring: [0.29, 0.48, 0.22],
      Pinky: [0.35, 0.56, 0.28],
      Thumb: [-0.13, 0.05, 0.035],
    })) {
      for (let i = 0; i < 3; i++) {
        const node = joint(digit + (i + 1));
        const dir = new T.Vector3(0, 1, 0).applyQuaternion(node.getWorldQuaternion(new T.Quaternion()));
        const normal = digit === 'Thumb' ? width.clone() : dorsal.clone();
        normal.addScaledVector(dir, -normal.dot(dir)).normalize();
        const across = new T.Vector3().crossVectors(normal, dir).normalize();
        const inv = node.getWorldQuaternion(new T.Quaternion()).invert();
        const axis = across.clone().applyQuaternion(inv);
        const spread = new T.Vector3()
          .crossVectors(dir, digit === 'Thumb' ? length : width)
          .normalize()
          .applyQuaternion(inv);
        const tuck =
          i === 0 ? { Index: -0.081, Middle: -0.024, Ring: 0.042, Pinky: 0.11, Thumb: 0.21 }[digit] : 0;
        fingers.push({
          spread,
          tuck,
          joint: node,
          rest: node.quaternion.clone(),
          angle: arc[i],
          digit,
          i,
          axis,
          normal,
          across,
          dir,
        });
      }
    }
    frames.push({ side, sign, fingers });
  }
  return frames;
}

export function detailHands(mesh, geo, frames) {
  const joints = mesh.skeleton.bones,
    attributes = geo.attributes;
  const hand = joints.map((j) => j.name.includes('Hand'));
  const region = (i) => hand[attributes.skinIndex.getX(i)];
  const rest = refine(geo, attributes.position, region);
  const pos = geo.attributes.position;
  const basis = new T.BufferAttribute(new Float32Array(pos.count * 3), 3);
  const byBone = new Map();
  for (const { fingers } of frames)
    for (const finger of fingers)
      if (finger.i === 2) byBone.set(joints.indexOf(finger.joint), { ...finger, indices: [] });
  for (let i = 0; i < pos.count; i++) {
    basis.setXYZ(i, 0, 0, -2);
    const tip = byBone.get(geo.attributes.skinIndex.getX(i));
    if (tip) tip.indices.push(i);
  }
  const v = new T.Vector3();
  for (const { indices, across, normal, dir } of byBone.values()) {
    if (!indices.length) continue;
    const bounds = new T.Box3();
    function project(i) {
      v.fromBufferAttribute(pos, i);
      return v.set(v.dot(across), v.dot(dir), v.dot(normal));
    }
    for (const i of indices) bounds.expandByPoint(project(i));
    const size = bounds.getSize(new T.Vector3()),
      center = bounds.getCenter(new T.Vector3());
    for (const i of indices) {
      project(i).sub(center).divide(size);
      basis.setXYZ(i, v.x, v.y, v.z);
    }
  }
  geo.setAttribute('nail', basis);
  return rest;
}

export function handMaterial(material, age) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.skinAge = { value: age };
    shader.vertexShader =
      'attribute vec3 nail; varying vec3 palm; varying vec3 tip;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ntip=nail; palm=position;',
      );
    shader.fragmentShader =
      'uniform float skinAge; varying vec3 palm; varying vec3 tip;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
   #include <color_fragment>
   float hand=smoothstep(.37,.44,abs(palm.x));
   float jointLine=exp(-47.*abs(tip.y+.21))*smoothstep(-.2,.3,tip.z);
   float pigment=sin(450.*palm.x+18.*palm.y)*sin(404.*palm.z+158.*palm.y);
   diffuseColor.rgb*=1.-hand*(vec3(.02,.085,.068)+.095*skinAge*smoothstep(.74,1.,pigment));
   diffuseColor.rgb*=1.-.23*jointLine;
   vec2 plate = abs((tip.xy-vec2(0.,.178))*vec2(2.94,4.05));
   float edge=length(plate*plate);
   float bed=(1.-smoothstep(.82,1.12,edge))*smoothstep(.12,.32,tip.z);
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.84,.68,.61)+vec3(.31,.185,.165),bed);
   diffuseColor.rgb+=vec3(.11,.10,.09)*bed*smoothstep(.31,.37,tip.y);
   diffuseColor.rgb*=1.-.13*bed*smoothstep(.62,.95,edge);
   `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor-=bed*.24;',
        );
  };
}

// Smooth the load path from sleeve to collar. Keep the top of the deltoid
// partly on the clavicle even when the humerus rotates above the shoulder.
export function shoulders(mesh, geo, rest, eye) {
  const { position, skinIndex, skinWeight } = geo.attributes;
  const male = eye > 1.6;
  const height = male ? 1.419 : 1.31,
    pivot = male ? 0.192 : 0.16;
  const names = mesh.skeleton.bones.map((b) => b.name);
  const arms = ['Left', 'Right'].map((side) => [
    names.indexOf('mixamorig' + side + 'Arm'),
    names.indexOf('mixamorig' + side + 'Shoulder'),
  ]);
  for (let i = 0; i < rest.count; i++) {
    const x = abs(rest.getX(i)),
      y = rest.getY(i) - height;
    if (y < -0.12 || x < 0.062 || x > pivot + 0.135) continue;
    const cap = smoothstep(x, 0.066, pivot) * (1 - smoothstep(x, pivot + 0.04, pivot + 0.12));
    const top = smoothstep(y, -0.074, 0.055);
    position.setY(i, position.getY(i) + 0.007 * top * (1 - 1.4 * cap));
    const [arm, clavicle] = arms[rest.getX(i) > 0 ? 0 : 1];
    let from = -1,
      to = -1;
    for (let j = i * 4; j < i * 4 + 4; j++) {
      if (skinIndex.array[j] === arm) from = j;
      if (skinIndex.array[j] === clavicle || (!skinWeight.array[j] && to === -1)) to = j;
    }
    if (from >= 0 && to >= 0 && to !== from) {
      const shift = skinWeight.array[from] * cap * top * 0.48;
      skinIndex.array[to] = clavicle;
      skinWeight.array[from] -= shift;
      skinWeight.array[to] += shift;
    }
  }
}

// Per-vertex pattern coordinates are cut once in rest space. The only per-pose
// input is one vector per side shared by all garments. Components track upper
// arm elevation, elbow flexion, hip flexion and knee compression.
export function drape(mesh, rest, dimensions, loads, close) {
  const { geometry: geo, material: mat, name } = mesh;
  const male = dimensions.eyeHeight > 1.6;
  const shoulder = male ? 1.419 : 1.31,
    elbow = male ? 1.224 : 1.132;
  const hip = male ? 0.945 : 0.845,
    knee = dimensions.kneeHeight;
  const hem = male ? 0.986 : 0.89;
  const shirt = name.startsWith('shirt');
  const full = name === 'coverall';
  const p = geo.attributes.position;
  const fold = new T.BufferAttribute(new Float32Array(p.count * 4), 4);
  const flex = new T.BufferAttribute(new Float32Array(p.count * 4), 4);
  const falloff = (v, r) => {
    const t = max(0, 1 - abs(v) / r);
    return t * t * (3 - 2 * t);
  };
  for (let i = 0; i < p.count; i++) {
    const x = rest.getX(i),
      side = x > 0 ? 1 : -1,
      u = abs(x),
      y = rest.getY(i),
      z = rest.getZ(i);
    let base,
      shadow = 0,
      arm = 0,
      bend = 0,
      seat = 0,
      kick = 0;
    if (u > (male ? 0.265 : 0.24) && y > hip - 0.02) {
      const d = (y - elbow) * 0.72 - (u - (male ? 0.36 : 0.322)) * 0.69;
      const cuff =
        (y - (male ? 1.092 : 1.008)) * 0.46 -
        (u - (male ? 0.5 : 0.436)) * 0.55 -
        (z - (male ? 0.213 : 0.165)) * 0.66;

      bend = falloff(d, 0.15) * smoothstep(z, -0.012, 0.083);
      arm = falloff(y - shoulder, 0.18);
      base = 0.085 + 0.15 * falloff(d, 0.13) + 0.24 * falloff(cuff, 0.09);
      if (name === 'shirt_long' || full) shadow = 0.34 * (1 - smoothstep(cuff, 0.009, 0.026));
    } else if (y > hip + 0.11 || (shirt && y > hem - 0.08)) {
      const waist = falloff(y - hem - 0.082, 0.18) * (1 - smoothstep(u, 0.16, 0.245));
      const underarm = falloff(y - shoulder + 0.09, 0.146) * smoothstep(u, 0.07, 0.18);

      arm = underarm * 0.72;
      seat = waist * 0.71;
      base = 0.035 + 0.38 * waist + 0.12 * underarm;
      if (shirt) shadow = 0.25 * (1 - smoothstep(y - hem, 0.011, 0.016));
    } else {
      const back = 1 - smoothstep(z, 0.005, 0.11);
      kick = falloff(y - knee, 0.165) * (0.12 + 0.88 * back);
      seat = falloff(y - hip + 0.046, 0.145) * smoothstep(z, -0.065, 0.1);
      const ankle = falloff(y - 0.16, 0.104);

      base = 0.05 + 0.29 * ankle + 0.14 * seat + 0.12 * falloff(y - knee, 0.13);
      shadow = 0.35 * smoothstep(y, hem - 0.06, hem + 0.03);
    }
    // Join sleeve and torso phase fields smoothly above the elbow.
    const sleevePhase =
      111 * ((y - elbow) * 0.72 - (u - (male ? 0.36 : 0.322)) * 0.69 + 0.24 * z) +
      18 +
      1.6 * Math.sin(z * 26 + side);
    const bodyPhase = (y - hem) * 103 + x * 8 + z * 21 + 1.84 * Math.sin(x * 24 + z * 13) + u * u * 94;
    const start = male ? 0.23 : 0.205;
    const blend = smoothstep(u, start, start + 0.093) * smoothstep(y, hip - 0.03, hip + 0.04);
    const legsPhase = (y - hem) * 110 + x * 24 + 2 * Math.sin(x * 32 + z * 15) + z * 17;
    const phase = T.MathUtils.lerp(
      T.MathUtils.lerp(legsPhase, bodyPhase, smoothstep(y, hip - 0.045, hip + 0.065)),
      sleevePhase,
      blend,
    );
    fold.setXYZW(i, phase, base, shadow, side);
    flex.setXYZW(i, arm, bend, seat, kick);
  }
  geo.setAttribute('fold', fold);
  geo.setAttribute('flex', flex);
  const previous = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => 'relay-cloth-' + shirt + '-' + close;
  mat.onBeforeCompile = (shader) => {
    previous(shader);
    shader.uniforms.leftLoad = { value: loads[0] };
    shader.uniforms.rightLoad = { value: loads[1] };
    shader.vertexShader =
      `
   attribute vec4 fold,flex;
   uniform vec4 leftLoad,rightLoad;
   varying vec3 drapeInfo;
   ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
     #include <begin_vertex>
     float compression=dot(flex,fold.w>0.?leftLoad:rightLoad);
     float amount=fold.y+.78*compression;
     float wave=fold.x+compression*.74;
     transformed+=normal*(.0034*amount*sin(wave)+.003*compression);
     drapeInfo=vec3(wave,amount,fold.z);
   `,
      );
    shader.fragmentShader =
      'varying vec3 drapeInfo;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    diffuseColor.rgb*=1.-drapeInfo.z;
   `,
      );
    if (close)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        `
     #include <normal_fragment_begin>
     // Fade the weave ridges when their projected spacing approaches a pixel.
     float wave=drapeInfo.x;
     float gain=drapeInfo.y*(1.-smoothstep(.85,2.4,fwidth(wave)));
     float ridge=sin(wave)+.31*sin(1.84*wave+.47);
     float height=.0029*gain*ridge;
     vec3 dp=-dFdx(vViewPosition), dq=-dFdy(vViewPosition);
     vec3 a=cross(dq,normal), b=cross(normal,dp);
     float det=dot(dp,a);
     vec3 slope=sign(det)*(dFdx(height)*a+dFdy(height)*b);
     normal=normalize(max(abs(det),1e-10)*normal-slope);
     diffuseColor.rgb*=1.-.23*gain*max(0.,-ridge);
   `,
      );
  };
}
