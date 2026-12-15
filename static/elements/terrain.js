import * as THREE from 'three';

// Heightmaps are 16-bit: the red channel is the high byte, green the low byte
// (encoding "rg16" in the level JSON). Plain 8-bit greyscale also works.
export async function loadHeightmap(url, encoding = 'rg16') {
  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Failed to load heightmap: ${url}`));
    image.src = url;
  });
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, img.width, img.height).data;
  const heights = new Float32Array(img.width * img.height);
  if (encoding === 'rg16') {
    for (let i = 0; i < heights.length; i++) heights[i] = (data[i * 4] * 256 + data[i * 4 + 1]) / 65535;
  } else {
    for (let i = 0; i < heights.length; i++) heights[i] = data[i * 4] / 255;
  }
  return { width: img.width, height: img.height, heights };
}

function noiseCanvas(size, lo, hi) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = lo + Math.random() * (hi - lo);
    image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = v;
    image.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function detailTexture() {
  const tex = new THREE.CanvasTexture(noiseCanvas(256, 110, 210));
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(180, 180);
  return tex;
}

// Smooth multi-octave noise used as a close-up colour detail layer.
function smoothNoiseTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'lighter';
  for (const [cells, amp] of [[8, 60], [32, 40], [128, 28]]) {
    const small = noiseCanvas(cells, 0, amp);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = 1;
    ctx.drawImage(small, 0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function waterNormals() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#8080ff';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 4 + Math.random() * 14;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const nx = 128 + (Math.random() - 0.5) * 70;
    const ny = 128 + (Math.random() - 0.5) * 70;
    g.addColorStop(0, `rgba(${nx | 0}, ${ny | 0}, 255, 0.55)`);
    g.addColorStop(1, 'rgba(128,128,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// Heightmap columns run along world x, rows along world z. Row 0 is z = -size/2.
// `mist` adds a low-lying ground fog on the terrain: { height (fraction of maxHeight), strength, falloff (m), color }.
// `detail` picks the close-up look: the default earth, or 'snow' (clean, with a
// sparkle where the view catches the sun).
export function createTerrain({ heightmap, size, maxHeight, colorTexture, waterLevel, waterColor = 0x2a6f8c, apronColor = 0x6f7a55, mist = null, detail: look = null, sunDir = null }) {
  const { width: w, height: h, heights } = heightmap;
  const half = size / 2;
  const positions = new Float32Array(w * h * 3);
  const uvs = new Float32Array(w * h * 2);
  for (let iy = 0; iy < h; iy++) {
    for (let ix = 0; ix < w; ix++) {
      const i = iy * w + ix;
      positions[i * 3] = (ix / (w - 1) - 0.5) * size;
      positions[i * 3 + 1] = heights[i] * maxHeight;
      positions[i * 3 + 2] = (iy / (h - 1) - 0.5) * size;
      uvs[i * 2] = ix / (w - 1);
      uvs[i * 2 + 1] = 1 - iy / (h - 1);
    }
  }
  const indices = [];
  for (let iy = 0; iy < h - 1; iy++) {
    for (let ix = 0; ix < w - 1; ix++) {
      const a = iy * w + ix;
      const b = a + 1;
      const c = a + w;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0,
    bumpMap: detailTexture(),
    bumpScale: look === 'snow' ? 0.3 : 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const detail = smoothNoiseTexture();
  const mistUniforms = {
    uMistColor: { value: new THREE.Color(mist ? mist.color : 0xffffff) },
    uMistHeight: { value: mist ? mist.height * maxHeight : -1e5 },
    uMistFalloff: { value: mist ? mist.falloff : 1 },
    uMistStrength: { value: mist ? mist.strength : 0 }
  };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.detailMap = { value: detail };
    shader.uniforms.uSunDir = { value: sunDir ? sunDir.clone() : new THREE.Vector3(0, 1, 0) };
    Object.assign(shader.uniforms, mistUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;\nvarying float vSlope;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvSlope = 1.0 - normal.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D detailMap;\nuniform vec3 uMistColor, uSunDir;\nuniform float uMistHeight, uMistFalloff, uMistStrength;\nvarying vec3 vWorldPos;\nvarying float vSlope;')
      .replace('#include <fog_fragment>', `#include <fog_fragment>
{
  // Ground mist: thickest in the hollows, thinning with height, and only at a distance.
  float below = clamp((uMistHeight - vWorldPos.y) / uMistFalloff, 0.0, 1.0);
  float dist = length(vWorldPos - cameraPosition);
  float m = below * smoothstep(25.0, 160.0, dist) * uMistStrength;
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uMistColor, m);
}`)
      .replace('#include <map_fragment>', look === 'snow' ? `#include <map_fragment>
{
  // Snow stays clean: a faint blue-white mottle, and glints that come and go
  // as the view moves across the sun.
  float dist = length(vWorldPos - cameraPosition);
  float fade = clamp(1.0 - dist / 500.0, 0.0, 1.0);
  float d1 = texture2D(detailMap, vWorldPos.xz * 0.012).r;
  float d2 = texture2D(detailMap, vWorldPos.xz * 0.07).r;
  float d3 = texture2D(detailMap, vWorldPos.xz * 0.5).r;
  float mottle = (0.9 + d1 * 0.2) * (0.93 + d2 * 0.14) * (0.96 + d3 * 0.08);
  diffuseColor.rgb *= mix(1.0, mottle, fade);
  diffuseColor.rgb *= 1.0 - clamp(vSlope * 1.2, 0.0, 0.3);
  vec3 toEye = normalize(cameraPosition - vWorldPos);
  float grain = texture2D(detailMap, vWorldPos.xz * 2.7 + toEye.xz * 0.35).r * texture2D(detailMap, vWorldPos.zx * 4.1 - toEye.xz * 0.2).r;
  float glint = smoothstep(0.62, 0.74, grain) * pow(max(dot(reflect(-uSunDir, vec3(0.0, 1.0, 0.0)), toEye), 0.0), 3.0);
  diffuseColor.rgb += vec3(0.5, 0.56, 0.62) * glint * clamp(1.0 - dist / 60.0, 0.0, 1.0) * (1.0 - clamp(vSlope * 4.0, 0.0, 1.0));
}` : `#include <map_fragment>
{
  float dist = length(vWorldPos - cameraPosition);
  float fade = clamp(1.0 - dist / 700.0, 0.0, 1.0);
  float d1 = texture2D(detailMap, vWorldPos.xz * 0.012).r;
  float d2 = texture2D(detailMap, vWorldPos.xz * 0.07).r;
  float d3 = texture2D(detailMap, vWorldPos.xz * 0.35).r;
  float d4 = texture2D(detailMap, vWorldPos.xz * 1.4).r;
  float detailMul = (0.6 + d1 * 0.8) * (0.66 + d2 * 0.68) * (0.8 + d3 * 0.4) * (0.9 + d4 * 0.2);
  // The fine grain is smaller than a pixel on a flat floor, and it shimmers as the camera moves.
  float px = length(fwidth(vWorldPos.xz));
  float sharp = clamp(1.0 - px * 2.2, 0.0, 1.0);
  diffuseColor.rgb *= mix(1.0, detailMul, fade * mix(0.25, 1.0, sharp));
  diffuseColor.rgb *= 1.0 - clamp(vSlope * 0.65, 0.0, 0.16);
}`);
  };
  if (colorTexture) {
    new THREE.TextureLoader().load(colorTexture, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      material.map = tex;
      material.needsUpdate = true;
    });
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.add(mesh);

  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(size * 8, size * 8),
    new THREE.MeshStandardMaterial({ color: apronColor, roughness: 1 })
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = waterLevel != null ? waterLevel - 0.5 : -12;
  group.add(apron);

  let water = null;
  if (waterLevel != null) {
    const normals = waterNormals();
    const waterMat = new THREE.MeshPhongMaterial({
      color: waterColor,
      specular: 0xffffff,
      shininess: 160,
      normalMap: normals,
      normalScale: new THREE.Vector2(0.35, 0.35),
      transparent: true,
      opacity: 0.9
    });
    normals.repeat.set(size / 24, size / 24);
    water = new THREE.Mesh(new THREE.PlaneGeometry(size * 8, size * 8, 1, 1), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = waterLevel;
    water.receiveShadow = true;
    group.add(water);
    apron.visible = false;
  }

  const sample = (px, py) => heights[Math.min(h - 1, Math.max(0, py)) * w + Math.min(w - 1, Math.max(0, px))] * maxHeight;
  function groundAt(x, z) {
    const u = (x / size + 0.5) * (w - 1);
    const v = (z / size + 0.5) * (h - 1);
    const x0 = Math.floor(u);
    const y0 = Math.floor(v);
    const fx = u - x0;
    const fy = v - y0;
    const top = sample(x0, y0) * (1 - fx) + sample(x0 + 1, y0) * fx;
    const bottom = sample(x0, y0 + 1) * (1 - fx) + sample(x0 + 1, y0 + 1) * fx;
    return top * (1 - fy) + bottom * fy;
  }
  // Mountain lakes sit at their own heights, so each is its own patch of water:
  // { x, z, rx, rz, rotDeg, level, state: 'open' | 'frozen' }. A frozen one is
  // ground to walk on. `patches` change a disc of one for a while: ice laid
  // over open water, or a hole broken in the ice.
  let lakes = [], clock = 0;
  function setLakes(list) {
    lakes = (list || []).map((l) => ({ ...l, cos: Math.cos(THREE.MathUtils.degToRad(l.rotDeg || 0)), sin: Math.sin(THREE.MathUtils.degToRad(l.rotDeg || 0)), patches: [] }));
    return lakes;
  }
  function lakeAt(x, z, margin = 0) {
    for (const l of lakes) {
      const dx = x - l.x, dz = z - l.z;
      const u = (dx * l.cos + dz * l.sin) / (l.rx + margin), v = (dz * l.cos - dx * l.sin) / (l.rz + margin);
      if (u * u + v * v < 1) return l;
    }
    return null;
  }
  function heightAt(x, z) {
    const ground = groundAt(x, z);
    if (lakes.length) {
      const lake = lakeAt(x, z);
      if (lake && ground < lake.level) return lake.level;
    }
    return waterLevel != null ? Math.max(ground, waterLevel) : ground;
  }
  // Open water deep enough to stop a walker. The shallows of a shore are ground.
  function isWater(x, z) {
    if (waterLevel != null && groundAt(x, z) < waterLevel - 0.4) return true;
    if (!lakes.length) return false;
    const lake = lakeAt(x, z);
    if (!lake || groundAt(x, z) > lake.level - 0.35) return false;
    let open = lake.state === 'open';
    for (const p of lake.patches) if ((x - p.x) ** 2 + (z - p.z) ** 2 < p.r * p.r) open = p.kind === 'water';
    return open;
  }
  function addPatch(kind, x, z, r, seconds) {
    const lake = lakeAt(x, z, r);
    if (!lake) return null;
    const patch = { kind, x, z, r, until: clock + seconds, born: clock, seconds };
    lake.patches.push(patch);
    return patch;
  }
  // The nearest spot that is not open water, for whoever is standing where the ice just went.
  function nearestDry(x, z, out = { x, z }) {
    out.x = x; out.z = z;
    if (!isWater(x, z)) return out;
    for (let r = 0.6; r < 60; r += 0.6) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        if (!isWater(px, pz)) { out.x = px; out.z = pz; return out; }
      }
    }
    return out;
  }
  const _a = new THREE.Vector3();
  function normalAt(x, z, target = new THREE.Vector3()) {
    const e = 1.5;
    const at = lakes.length ? heightAt : groundAt;   // ice is level, whatever the basin under it does
    const hx = at(x + e, z) - at(x - e, z);
    const hz = at(x, z + e) - at(x, z - e);
    return target.set(-hx, 2 * e, -hz).normalize();
  }
  function slopeDegAt(x, z) {
    normalAt(x, z, _a);
    return THREE.MathUtils.radToDeg(Math.acos(Math.min(1, _a.y)));
  }

  function update(dt) {
    clock += dt;
    for (const l of lakes) for (let i = l.patches.length - 1; i >= 0; i--) if (l.patches[i].until <= clock) l.patches.splice(i, 1);
    if (water) {
      const n = water.material.normalMap;
      n.offset.x += dt * 0.012;
      n.offset.y += dt * 0.007;
    }
  }

  return {
    group, mesh, water, heightAt, groundAt, normalAt, slopeDegAt, isWater, update, size, half, maxHeight, waterLevel, mist: mistUniforms,
    setLakes, lakeAt, nearestDry, get lakes() { return lakes; }, get clock() { return clock; },
    freezePatch: (x, z, r, seconds) => addPatch('ice', x, z, r, seconds),
    breakPatch: (x, z, r, seconds) => addPatch('water', x, z, r, seconds)
  };
}
