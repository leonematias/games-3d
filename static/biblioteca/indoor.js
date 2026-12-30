import * as T from 'three';
import { slope } from './kit.js';

// Both builds traverse the same instanced geometry. Lights and curved machine
// parts can contribute to the bake without needing their own lightmap charts.
export function indoorScene({ lobby, hall, lift, key, door }) {
  const batches = [];
  let count = 0,
    fingerprint = 2166136261;
  const mix = (n) => (fingerprint = Math.imul(fingerprint ^ n, 16777619));
  const hash = (a) => {
    for (let i = 0; i < a.length; i++) mix(Math.round(a[i] * 10000));
  };
  // Bump the recipe when changing source strengths or the tracing model.
  const recipe = 1;
  hash([recipe, slope.x, slope.y]);
  const seen = new Set();
  for (const root of [lobby, hall, lift]) {
    root.updateWorldMatrix(true, true);
    root.traverse((mesh) => {
      if (!mesh.isInstancedMesh || !mesh.name || mesh.parent === key || mesh.name === 'window') return;
      const g = mesh.geometry;
      if (!seen.has(g)) {
        hash(g.attributes.position.array);
        hash(g.attributes.normal.array);
        if (g.index) hash(g.index.array);
        seen.add(g);
      }
      for (const ch of mesh.name + g.type) mix(ch.charCodeAt(0));
      hash(mesh.matrixWorld.elements);
      hash(mesh.instanceMatrix.array);
      const receive =
        mesh.name !== 'lit' &&
        (g.type === 'BoxGeometry' || g.type === 'PlaneGeometry' || g.type === 'CylinderGeometry');
      batches.push({ mesh, offset: receive ? count : -1, cab: root === lift, moving: mesh.parent === door });
      if (receive) count += mesh.count;
    });
  }
  return { batches, count, fingerprint: fingerprint >>> 0 };
}

// A six-face chart per instance keeps the original instancing and draw count.
// UV endpoints are texel centres. No mipmaps cross chart boundaries.
export const chartVertex = `
#ifdef INDOOR
  attribute vec4 rect0,rect1,rect2,rect3,rect4,rect5;
  uniform vec2 atlasSize;
  varying vec2 chart;
  vec2 chartUV(){
    vec4 r;
    vec2 st;
    if(abs(normal.y)>.99){
      r=normal.y>0.?rect2:rect3;
      st=position.xz+.5;
    }
    #ifdef ROUND_SIDE
      else {r=rect0;st=uv;}
    #else
      else if(abs(normal.x)>.99){
        r=normal.x>0.?rect0:rect1;
        st=position.zy+.5;
      }else{
        r=normal.z>0.?rect4:rect5;
        st=position.xy+.5;
      }
    #endif
    return (r.xy+.5+st*(r.zw-1.))/atlasSize;
  }
#endif
`;
export const chartFragment = `
#ifdef INDOOR
  uniform sampler2D indoorMap;
  varying vec2 chart;
  vec3 diffuseEnergy(){
    vec3 encoded=texture2D(indoorMap,chart).rgb;
    return 4.*encoded*encoded;
  }
#endif
`;

// Match the moving archivist to the nearest storey. Interpolate both in plan
// and between the three heights sampled along the switchback.
function probeGrid(rgb) {
  const { clamp, lerp } = T.MathUtils;
  return (p, top, channel) => {
    const x = clamp(2 * p.x + 58, 0, 115.99),
      z = clamp(2 * p.z + 36, 0, 71.99);
    const y = top ? clamp(1 + (p.y - 22) / 1.56, 1, 2.999) : 0;
    const index = Math.floor(x) + 117 * (Math.floor(z) + 73 * Math.floor(y));
    const read = (i) => rgb[i * 3 + channel] / 127.5;
    const line = (i) => lerp(read(i), read(i + 1), x % 1);
    const layer = (i) => lerp(line(i), line(i + 117), z % 1);
    return lerp(layer(index), layer(index + 117 * 73), y % 1);
  };
}

export async function applyIndoor(rooms) {
  const [atlas, buffer] = await Promise.all([
    new T.TextureLoader().loadAsync('/games-3d/static/biblioteca/interior.png'),
    fetch('/games-3d/static/biblioteca/interior.bin').then((r) => r.arrayBuffer()),
  ]);
  atlas.flipY = false;
  atlas.generateMipmaps = false;
  atlas.minFilter = T.LinearFilter;
  const { batches, count, fingerprint } = indoorScene(rooms);
  const [key, n, width, height] = new Uint32Array(buffer, 0, 4);
  const end = 16 + count * 48;
  if (
    key !== fingerprint ||
    n !== count ||
    buffer.byteLength !== end + 117 * 73 * 4 * 3 ||
    width !== atlas.image.width ||
    height !== atlas.image.height
  )
    throw Error('Stale indoor lightmaps. Run node backend/biblioteca/indoor.mjs');
  const materials = new Map();
  for (const { mesh, offset } of batches) {
    if (offset < 0) continue;
    const geometry = mesh.geometry.clone();
    const rects = new T.InstancedInterleavedBuffer(
      new Uint16Array(buffer, 16 + offset * 48, mesh.count * 24),
      24,
    );
    for (let i = 0; i < 6; i++)
      geometry.setAttribute('rect' + i, new T.InterleavedBufferAttribute(rects, 4, 4 * i));
    mesh.geometry = geometry;
    const source = mesh.material;
    const round = geometry.type === 'CylinderGeometry';
    const id = source.id + ':' + round;
    if (!materials.has(id)) {
      materials.set(
        id,
        new T.ShaderMaterial({
          vertexShader: source.vertexShader,
          fragmentShader: source.fragmentShader,
          defines: { ...source.defines, INDOOR: 1, ...(round ? { ROUND_SIDE: 1 } : {}) },
          uniforms: {
            ...source.uniforms,
            indoorMap: { value: atlas },
            atlasSize: { value: new T.Vector2(width, height) },
          },
        }),
      );
    }
    mesh.material = materials.get(id);
  }
  return probeGrid(new Uint8Array(buffer, end));
}
