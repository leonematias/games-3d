// Small procedural detail textures. The base GLB carries no bitmaps (MPFB's
// skin is a procedural node material that glTF cannot carry), so the runtime
// multiplies a near-white grain texture by the chosen colour. Both textures
// are plain canvases, which GLTFExporter embeds as PNG on export.

import * as THREE from 'three';

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvasTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false; // glTF UV convention (v = 0 at the top)
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

// Skin: fine pores plus soft blotches, all between 0.86 and 1.0 so the colour stays.
export function makeSkinTexture(size = 256, seed = 7) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  const rand = seeded(seed);
  const blobs = [];
  for (let i = 0; i < 40; i++) blobs.push([rand() * size, rand() * size, 10 + rand() * 30, (rand() - 0.5) * 0.08]);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 0.95 + (rand() - 0.5) * 0.07;
      for (const [bx, by, r, amp] of blobs) {
        let dx = Math.abs(x - bx); let dy = Math.abs(y - by);
        dx = Math.min(dx, size - dx); dy = Math.min(dy, size - dy);
        const d = Math.sqrt(dx * dx + dy * dy) / r;
        if (d < 1) v += amp * (1 - d) * (1 - d);
      }
      v = Math.max(0.82, Math.min(1, v));
      const i = (y * size + x) * 4;
      image.data[i] = Math.round(255 * v);
      image.data[i + 1] = Math.round(255 * (v * 0.985 + 0.015));
      image.data[i + 2] = Math.round(255 * (v * 0.97 + 0.02));
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = canvasTexture(canvas);
  texture.repeat.set(2, 2);
  texture.name = 'skin_grain';
  return texture;
}

// Cloth: a faint weave so flat colours still read as fabric.
export function makeClothTexture(size = 128, seed = 3) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  const rand = seeded(seed);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const weave = ((x % 4 < 2) !== (y % 4 < 2)) ? 0.03 : 0;
      const v = Math.max(0.84, Math.min(1, 0.94 + weave + (rand() - 0.5) * 0.05));
      const i = (y * size + x) * 4;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = Math.round(255 * v);
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = canvasTexture(canvas);
  texture.repeat.set(6, 6);
  texture.name = 'cloth_weave';
  return texture;
}

// Hair: strands along V (down the strips and the generated tails), between
// 0.78 and 1.0 so the hair colour stays. `style` is the garment's hair style:
// straight, wavy, curly (strands drift sideways with growing period) or coily
// and buzz (dense grain).
export function makeHairTexture(style = 'straight', size = 128, seed = 11) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  const rand = seeded(seed + style.length);
  const strands = [];
  let v = 0.9;
  for (let x = 0; x < size; x++) { v += (rand() - 0.5) * 0.25; v = Math.max(0.6, Math.min(1, v * 0.9 + 0.09)); strands.push(v); }
  const drift = { straight: 0, wavy: 4, curly: 7 }[style] ?? 0;
  const period = { wavy: 48, curly: 22 }[style] ?? 32;
  const grainy = style === 'coily' || style === 'buzz';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let value;
      if (grainy) {
        value = 0.82 + 0.18 * (((x * 7 + y * 13) % 5) / 4) * (0.6 + 0.4 * rand());
      } else {
        const shift = drift * Math.sin((2 * Math.PI * y) / period + x * 0.05);
        const sx = ((Math.round(x + shift) % size) + size) % size;
        value = strands[sx] + (rand() - 0.5) * 0.05;
      }
      value = Math.max(0.6, Math.min(1, value));
      const i = (y * size + x) * 4;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = Math.round(255 * value);
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = canvasTexture(canvas);
  texture.repeat.set(3, 3);
  texture.name = `hair_${style}`;
  return texture;
}

// The strands' relief, for the normal slot: the same streaks, so the light breaks
// along the hair. Fine across the strands (u), and nothing along them (v).
export function makeHairNormal(style = 'straight', size = 128, seed = 11) {
  const source = makeHairTexture(style, size, seed).image.getContext('2d').getImageData(0, 0, size, size).data;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  const at = (x, y) => source[(((y + size) % size) * size + ((x + size) % size)) * 4] / 255;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * 3;
      const dy = (at(x, y - 1) - at(x, y + 1)) * 3;
      const length = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      image.data[i] = Math.round(255 * (0.5 + 0.5 * dx / length));
      image.data[i + 1] = Math.round(255 * (0.5 + 0.5 * dy / length));
      image.data[i + 2] = Math.round(255 * (0.5 + 0.5 / length));
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = canvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.repeat.set(3, 3);
  texture.name = `hair_${style}_normal`;
  return texture;
}

// Plate: how rough the metal is, for the roughness and metalness slots together
// (glTF reads roughness from green and metalness from blue). Polished steel with
// one roughness mirrors the room like chrome. Soft hammer marks and fine brushed
// streaks, between 0.42 and 0.66, break the reflection up so a plate reads as
// worked steel. The material's own roughness stays at 1 and metalness at its
// value, since both multiply this map.
export function makePlateTexture(size = 256, seed = 23) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  const rand = seeded(seed);
  const marks = [];
  for (let i = 0; i < 90; i++) marks.push([rand() * size, rand() * size, 8 + rand() * 18, (rand() - 0.5) * 0.16]);
  const streaks = [];
  let streak = 0;
  for (let y = 0; y < size; y++) { streak = streak * 0.6 + (rand() - 0.5) * 0.07; streaks.push(streak); }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let rough = 0.54 + streaks[y] + (rand() - 0.5) * 0.03;
      for (const [mx, my, r, amount] of marks) {
        let dx = Math.abs(x - mx); let dy = Math.abs(y - my);
        dx = Math.min(dx, size - dx); dy = Math.min(dy, size - dy);
        const d = Math.sqrt(dx * dx + dy * dy) / r;
        if (d < 1) rough += amount * (1 - d * d);
      }
      rough = Math.max(0.42, Math.min(0.66, rough));
      const i = (y * size + x) * 4;
      image.data[i] = 255;
      image.data[i + 1] = Math.round(255 * rough);
      image.data[i + 2] = 255;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = canvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace; // numbers, not a colour
  texture.repeat.set(3, 3);
  texture.name = 'plate_roughness';
  return texture;
}

// Mail: a repeating ring normal. Chainmail UVs are in metres, so the caller
// sets repeat to about 70 (rings of roughly 8 mm). Flat texel is (128, 128, 255).
export function makeMailNormal(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = ((x / size) * 2) % 1 - 0.5;
      const cy = ((y / size) * 2) % 1 - 0.5;
      const dist = Math.hypot(cx, cy);
      const edge = Math.abs(dist - 0.32);
      height[y * size + x] = Math.max(0, 1 - edge / 0.08);
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const xm = height[y * size + ((x + size - 1) % size)];
      const xp = height[y * size + ((x + 1) % size)];
      const ym = height[((y + size - 1) % size) * size + x];
      const yp = height[((y + 1) % size) * size + x];
      const nx = (xm - xp) * 2.2;
      const ny = (ym - yp) * 2.2;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz);
      image.data[i * 4] = Math.round((nx / len * 0.5 + 0.5) * 255);
      image.data[i * 4 + 1] = Math.round((ny / len * 0.5 + 0.5) * 255);
      image.data[i * 4 + 2] = Math.round((nz / len * 0.5 + 0.5) * 255);
      image.data[i * 4 + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = canvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.repeat.set(70, 70);
  texture.name = 'mail_normal';
  return texture;
}
