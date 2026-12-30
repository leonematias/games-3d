// Nearby, full-figure actors. Keep the same rig and attachment transforms as
// the close body. Compact the rendered surfaces once, outside the frame loop.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildFace } from './portrait.js';

const tables = new Map();
export function reduction(base) {
  if (!tables.has(base)) {
    const file = new URL('./' + base + '-lod2.bin', import.meta.url);
    tables.set(
      base,
      fetch(file)
        .then(async (response) => {
          if (!response.ok) throw Error('Missing LOD 2 remap for ' + base);
          const data = await response.arrayBuffer();
          const size = new DataView(data).getUint32(0, true);
          const blocks = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size)));
          const result = {};
          for (const [key, [start, count, vertices]] of Object.entries(blocks)) {
            const source = new Uint16Array(data, 4 + size + start * 2, count);
            // All builds using this template share one topology. Each actor gets
            // its own compact attributes so wardrobe changes remain independent.
            const keep = Uint16Array.from(new Set(source));
            const reverse = new Uint16Array(vertices);
            keep.forEach((old, i) => (reverse[old] = i));
            result[key] = { keep, index: source.map((i) => reverse[i]), vertices };
          }
          return result;
        })
        .catch((e) => {
          tables.delete(base);
          throw e;
        }),
    );
  }
  return tables.get(base);
}

export function compact(geo, table, key) {
  const block = table[key];
  if (!block) throw Error('No LOD 2 topology for ' + key);
  const { keep, index, vertices } = block;
  if (geo.attributes.position.count !== vertices) throw Error('Rebuild LOD 2 topology for ' + key);
  for (const [name, attr] of Object.entries(geo.attributes)) {
    const k = attr.itemSize,
      out = new attr.array.constructor(keep.length * k);
    for (let i = 0; i < keep.length; i++)
      for (let j = 0; j < k; j++) out[k * i + j] = attr.array[k * keep[i] + j];
    geo.setAttribute(name, new T.BufferAttribute(out, k, attr.normalized));
  }
  geo.setIndex(new T.BufferAttribute(index, 1));
}

// Bake the cloth colours and resting folds into the fitted vertices. Keep
// the sole independent for floor queries. The other garments share one draw.
export function batchClothes(pieces, skin, cloth, base) {
  const meshes = pieces.filter(([m]) => m !== skin && m.name !== 'sneakers_sole');
  const [main] = meshes[0];
  const flight = meshes.some(([m]) => m.name === 'coverall');
  const male = base === 'male';
  const geometries = meshes.map(([m, mat]) => {
    const geo = m.geometry;
    const { pattern, position, normal, fold } = geo.attributes;
    const rgb = new T.BufferAttribute(new Float32Array(position.count * 3), 3);
    for (let i = 0; i < position.count; i++) {
      let light = 1;
      if (m.name === 'pants_long') pattern.setY(i, -1);
      else if (m.name === 'sneakers') pattern.setY(i, 0);
      else if (male) pattern.setXYZ(i, pattern.getX(i) / 1.12, pattern.getY(i) - 0.12, pattern.getZ(i));
      if (fold) {
        const wave = fold.getY(i) * Math.sin(fold.getX(i));
        const offset = wave * 0.0034;
        light *= 1 - fold.getZ(i) + wave * 0.14;
        position.setXYZ(
          i,
          position.getX(i) + normal.getX(i) * offset,
          position.getY(i) + normal.getY(i) * offset,
          position.getZ(i) + normal.getZ(i) * offset,
        );
      }
      rgb.setXYZ(i, mat.color.r * light, mat.color.g * light, mat.color.b * light);
    }
    geo.setAttribute('color', rgb);
    for (const name of ['fold', 'flex']) geo.deleteAttribute(name);
    return geo;
  });
  const merged = mergeGeometries(geometries);
  for (const [m, mat] of meshes) {
    m.geometry.dispose();
    mat.dispose();
    if (m !== main) m.removeFromParent();
  }
  main.geometry = merged;
  main.name = 'Outfit';
  main.material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    map: cloth,
    side: T.DoubleSide,
  });
  // Draw zip, pocket flaps and toe caps in the same pass. The original
  // template coordinates track the surface through morphs and animation.
  main.material.onBeforeCompile = (s) => {
    s.uniforms.flight = { value: flight };
    s.vertexShader =
      'attribute vec3 pattern;varying vec3 panel;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npanel=pattern;');
    s.fragmentShader =
      'varying vec3 panel;uniform bool flight;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
   #include <color_fragment>
   float x=abs(panel.x), y=panel.y, z=panel.z;
   if(y==0.){
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.53,.51,.46),smoothstep(.159,.171,z));
   }else if(y>.2 && flight){
     float zip=(1.-smoothstep(.007,.011,x))*step(.04,z)*step(.83,y);
     vec2 flap=abs(vec2(x-.084,y-1.15));
     float pocket=step(.08,z)*(1.-smoothstep(.043,.05,flap.x))*(1.-smoothstep(.055,.061,flap.y));
     diffuseColor.rgb*=1.-.81*zip-pocket*(.18+.22*step(1.175,y));
   }else if(y>.2){
     float seam=x-.088+.39*(y-1.38);
     float collar=length(vec2(x,(z-.035)*1.17));
     float edge=(1.-smoothstep(.091,.095,collar))*smoothstep(1.295,1.362,y);
     diffuseColor.rgb*=1.-.5*max(smoothstep(-.002,.002,seam),edge);
     vec2 mark=abs(vec2(panel.x-.079-.45*(y-1.281),y-1.281));
     if(z>.06&&mark.y<.009&&abs(mark.x-.007)<.004)diffuseColor.rgb=vec3(.81);
   }`,
      );
  };
  return [[main, main.material], ...pieces.filter(([m]) => m === skin || m.name === 'sneakers_sole')];
}

const keys = ['jaw', 'round', 'smile', 'blink'];
function patch(mesh, face, detailed) {
  const g = mesh.geometry;
  const { position: p, color } = g.attributes;
  const eye = new T.BufferAttribute(new Float32Array(p.count * 3), 3);
  const tint = mesh.material.color;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i);
    if (mesh.name === 'Cornea') {
      const center = Math.sign(x) * (30.25 + 1.25 * face.build + face.gap - 0.47);
      eye.setXYZ(i, (x - center) / 6.05, (y - 0.38) / 6.05, 1);
    }
    // Optional material zones in the unused negative range of the eye mask.
    if (detailed && mesh.name === 'Relay sculpt') eye.setZ(i, -1);
    if (detailed && ['Short crop', 'Sweep', 'Fringe', 'Temple sweep'].includes(mesh.name))
      eye.setXYZ(i, g.attributes.uv.getX(i), g.attributes.uv.getY(i), -2);
    const shadow =
      mesh.name === 'Relay sculpt'
        ? face.beard *
          T.MathUtils.smoothstep(p.getZ(i), -88, -55) *
          T.MathUtils.smoothstep(-y + Math.max(0, Math.abs(x) - 19) * 1.42, 56, 83) *
          T.MathUtils.smoothstep(Math.hypot(x / 26, (y + 63) / 10), 0.83, 1.22)
        : 0;
    color.setXYZ(
      i,
      color.getX(i) * tint.r * (1 - shadow * 0.32),
      color.getY(i) * tint.g * (1 - shadow * 0.23),
      color.getZ(i) * tint.b * (1 - shadow * 0.16),
    );
  }
  g.setAttribute('eyeCoord', eye);
  g.deleteAttribute('uv');
  // Absolute targets keep seams welded and allow the lids to close over the
  // irises. Static patches contribute their neutral coordinates to every key.
  g.morphAttributes.position = keys.map(
    (k) => g.morphAttributes.position?.[mesh.morphTargetDictionary?.[k]] ?? p,
  );
  delete g.morphAttributes.normal;
  return g;
}

export function nearbyFace(head, neck, face, detailed = false) {
  head.userData.nearby = neck.userData.nearby = !detailed;
  const source = buildFace(head, neck, detailed ? face : face.id, 2);
  const parts = [];
  head.traverse((m) => {
    if (m.isMesh && m.name && m.name !== 'Enamel') parts.push(patch(m, face, detailed));
  });
  const geometry = mergeGeometries(parts);
  const collar = neck.children[0].geometry.clone();
  source.dispose();
  head.clear();
  neck.clear();
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: T.DoubleSide });
  const pigment = new T.Color(face.iris);
  material.onBeforeCompile = (s) => {
    s.uniforms.iris = { value: pigment };
    s.vertexShader =
      'attribute vec3 eyeCoord;varying vec3 lid;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlid=eyeCoord;');
    s.fragmentShader =
      'varying vec3 lid;uniform vec3 iris;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      if(lid.z>.5){
        float d=length(lid.xy);
        vec3 disk=mix(vec3(.008),iris,smoothstep(.37,.55,d));
        diffuseColor.rgb*=mix(disk,vec3(.81,.73,.69),smoothstep(.90,1.04,d));
        diffuseColor.rgb+=vec3(.51)*(1.-smoothstep(.06,.22,length(lid.xy-vec2(-.32,.24))));
      }`,
      );
  };
  const neckMat = new T.MeshStandardMaterial({ color: face.skin, vertexColors: true, roughness: 0.65 });
  const clay = new T.MeshStandardMaterial({ color: 0xbab4aa, side: T.DoubleSide });
  const wire = new T.MeshBasicMaterial({ color: 0xa7ceb9, wireframe: true });
  const skull = new T.Mesh(geometry, material),
    throat = new T.Mesh(collar, neckMat);
  skull.name = 'LOD 2 face';
  throat.name = 'Neck';
  head.add(skull);
  neck.add(throat);
  return {
    mode(style) {
      const override = style === 'clay' ? clay : style === 'wire' ? wire : null;
      skull.material = override ?? material;
      throat.material = override ?? neckMat;
    },
    pose(weights) {
      for (let i = 0; i < keys.length; i++) skull.morphTargetInfluences[i] = weights[keys[i]] || 0;
    },
    dispose() {
      for (const item of [geometry, collar, material, neckMat, clay, wire]) item.dispose();
    },
  };
}
