import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Reuse the captain's shaped garment and its rest-space coordinates, seams
// and folds. All luggage positions are in the same bind pose as the coat.
export function fieldClothes(actor, cloth) {
  const tailor = cloth.material.onBeforeCompile;
  cloth.material.customProgramCacheKey = () => 'archivist';
  cloth.material.onBeforeCompile = (s) => {
    tailor(s);
    s.vertexShader =
      'attribute vec3 cut;varying vec3 stitch;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nstitch=cut;');
    s.fragmentShader =
      'varying vec3 stitch;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 q=stitch*1000.;
      float x=abs(q.x);
      bool pants=q.y<967.&&x<238.;
      vec3 cloth=pants?vec3(.051,.052,.048):vec3(.53,.112,.024);
      float crease=.12*sin(q.y*.13+sin(q.z*.05)+q.x*.06);
      cloth*=1.+crease*(.18+exp(-.015*abs(q.y-(pants?457.:1029.))));
      if(!pants && x<189.){
        cloth*=1.-.42*step(abs(q.y-988.),12.);
        if(q.z>55.)cloth*=1.-.69*step(x,4.);
        float flap=max(abs(x-85.)-49.,abs(q.y-1208.)-50.);
        if(q.z>60.&&flap<2.)cloth*=flap>0.?.4:.86;
      }
      if(q.y<176.)cloth=vec3(.085,.041,.017);
      diffuseColor.rgb*=cloth;
    `,
      );
  };
  actor.root.getObjectByName('sneakers').material.color.set(0x73452e);
  actor.root.getObjectByName('sneakers_sole').material.color.set(0x31241a);
  const parts = [];
  function add(geo, color) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const n = g.attributes.position.count;
    const tint = new T.Color(color),
      rgb = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) tint.toArray(rgb, i * 3);
    g.setAttribute('color', new T.BufferAttribute(rgb, 3));
    parts.push(g);
  }
  const pack = 0x5b5840,
    trim = 0x352e23,
    buckle = 0xab864b;
  function pouch(col, x, y, z, w, h, d, r = 0.007) {
    add(new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y, z), col);
  }
  pouch(pack, 0, 1.153, -0.143, 0.308, 0.401, 0.169, 0.059);
  pouch(trim, 0, 1.264, -0.201, 0.29, 0.139, 0.084, 0.036);
  pouch(pack, 0, 1.28, -0.199, 0.295, 0.133, 0.1, 0.032);
  pouch(pack, 0, 1.063, -0.229, 0.23, 0.154, 0.062, 0.023);
  pouch(trim, 0, 1.094, -0.261, 0.205, 0.011, 0.007);
  for (const s of [-1, 1]) {
    const strap = new T.CatmullRomCurve3(
      [
        [s * 0.102, 1.03, -0.14],
        [s * 0.156, 1.09, -0.02],
        [s * 0.127, 1.24, 0.15],
        [s * 0.109, 1.37, 0.084],
        [s * 0.115, 1.363, -0.047],
        [s * 0.088, 1.27, -0.148],
      ].map((a) => new T.Vector3(...a)),
    );
    add(new T.TubeGeometry(strap, 23, 0.019, 7, false), trim);
    pouch(trim, s * 0.086, 1.239, -0.25, 0.023, 0.14, 0.012);
    pouch(buckle, s * 0.086, 1.205, -0.257, 0.033, 0.028, 0.009);
    pouch(trim, s * 0.086, 1.206, -0.263, 0.019, 0.013, 0.004);
    pouch(pack, 0.145 * s, 1.08, -0.139, 0.058, 0.179, 0.113, 0.021);
  }
  const geo = mergeGeometries(parts);
  const n = geo.attributes.position.count,
    ids = new Uint16Array(4 * n),
    weights = new Float32Array(4 * n);
  const bone = cloth.skeleton.bones.findIndex((b) => b.name === 'mixamorigSpine2');
  for (let i = 0; i < n; i++) {
    ids[4 * i] = bone;
    weights[4 * i] = 1;
  }
  geo.setAttribute('skinIndex', new T.BufferAttribute(ids, 4));
  geo.setAttribute('skinWeight', new T.BufferAttribute(weights, 4));
  const mesh = new T.SkinnedMesh(
    geo,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.89, map: cloth.material.map }),
  );
  mesh.bind(cloth.skeleton, cloth.bindMatrix);
  mesh.frustumCulled = false;
  cloth.parent.add(mesh);
}
