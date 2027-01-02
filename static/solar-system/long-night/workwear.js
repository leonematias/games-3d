// A dye-independent print. Canvas alpha controls how much underlying fabric
// shows through, so dark jackets keep pale stitching and reflective tape.
import * as T from 'three';

const prints = new Map();
function pattern(kind) {
  if (prints.has(kind)) return prints.get(kind);
  const canvas = document.createElement('canvas');
  // Most specialist prints only occupy a chest or a single apron.
  const scale = ['vest', 'apron', 'medical', 'cotton', 'shawl', 'trousers'].includes(kind) ? 0.625 : 1;
  canvas.width = 1024 * scale;
  canvas.height = 768 * scale;
  const c = canvas.getContext('2d');
  c.scale(scale, scale);
  const ink = '#18212c',
    steel = '#82898b',
    ecru = '#e4dfcc',
    amber = '#e88c32';
  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function path(points, color, width = 0) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    if (width) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
  }
  function seam(points) {
    path(points, '#11141a66', 3.8);
    path(points, '#c5baa273', 1.2);
    c.setLineDash([1.6, 1.6]);
    path(points, '#f0eadba8', 0.8);
    c.setLineDash([]);
  }
  function pocket(x, y, w, h) {
    rect(x - 2, y, w + 4, h + 4, '#12141aaa');
    rect(x, y, w, h, '#716f6966');
    seam([
      [x + 2, y],
      [x + 2, y + h - 2],
      [x + w - 2, y + h - 2],
      [x + w - 2, y],
    ]);
    rect(x, y, w, 13, '#101620a6');
    rect(x, y, w, 10, '#77787587');
    rect(x, y, w, 1, '#d2c9b8a9');
    for (const dx of [4, w - 6]) rect(x + dx, y + 4, 2.5, 2.5, steel);
    rect(x + w - 8, y + 12, 5, 10, ink);
    rect(x + w - 8, y + 13, 5, 3, amber);
  }
  for (const back of [false, true]) {
    c.save();
    c.translate(back ? 768 : 256, 0);
    c.beginPath();
    c.rect(-256, 0, 512, 768);
    c.clip();
    const apron = kind === 'apron',
      vest = kind === 'vest';
    if (kind === 'shawl') {
      for (let y = 0; y < 225; y += 16) {
        rect(-171, y, 342, 6, '#151c2144');
        rect(-171, y + 1, 342, 1, '#cfc4ad44');
      }
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        for (const [x, col, w] of [
          [0, ink, 12],
          [1, amber, 4],
          [9, ecru, 2],
        ]) {
          path(
            [
              [28 + x, 0],
              [10 + x, 91],
              [32 + x, 148],
            ],
            col,
            w,
          );
          path(
            [
              [12, 107 + x],
              [96, 90 + x],
              [166, 117 + x],
            ],
            col,
            w,
          );
        }
        seam([
          [83, 23],
          [109, 57],
          [138, 64],
        ]);
        c.restore();
      }
      rect(36, 47, 40, 17, ink);
      rect(40, 51, 8, 9, amber);
      rect(52, 52, 20, 3, ecru);
    } else if (apron) {
      seam([
        [-49, 6],
        [49, 6],
      ]);
      seam([
        [-44, 1],
        [-67, 114],
        [-85, 140],
      ]);
      seam([
        [44, 1],
        [67, 114],
        [85, 140],
      ]);
      for (const s of [-1, 1]) {
        rect(39 * s - 4, 4, 8, 10, '#331e19');
        rect(39 * s - 2, 7, 4, 4, '#e0b77a');
      }
      rect(-180, 118, 360, 16, '#2a1716cc');
      seam([
        [-180, 120],
        [180, 120],
      ]);
      pocket(-56, 158, 58, 55);
      pocket(6, 158, 45, 55);
      rect(-31, 37, 62, 37, '#211e20d9');
      c.fillStyle = ecru;
      c.textAlign = 'center';
      c.font = 'bold 10px monospace';
      c.fillText('SUPPLY', 0, 64);
      path(
        [
          [-11, 53],
          [-3, 41],
          [1, 41],
          [-5, 53],
        ],
        amber,
      );
      path(
        [
          [-2, 53],
          [5, 41],
          [11, 53],
        ],
        ecru,
      );
    } else if (kind === 'cotton' || kind === 'medical') {
      const lab = kind === 'medical';
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        seam([
          [54, 1],
          [83, 36],
          [102, 42],
          [128, 141],
        ]);
        seam([
          [102, 43],
          [82, 100],
          [87, 190],
          [81, 278],
        ]);
        rect(117, 142, 139, 4, '#2e353d66');
        rect(117, 148, 139, 2, '#f2e6c789');
        if (lab) {
          rect(101, 61, 155, 18, '#1f7779');
          rect(101, 83, 155, 5, ink);
          pocket(20, 181, 49, 56);
        } else {
          rect(103, 53, 153, 6, '#5b38289e');
          rect(103, 62, 153, 2, '#5b3828a6');
        }
        c.restore();
      }
      if (lab) {
        if (!back) {
          rect(26, 80, 35, 35, '#216260');
          rect(39, 86, 9, 23, ecru);
          rect(32, 93, 23, 9, ecru);
          rect(-61, 88, 46, 13, ink);
          rect(-56, 93, 31, 3, ecru);
        } else {
          rect(-62, 54, 124, 42, '#1f6867');
          c.textAlign = 'center';
          c.fillStyle = ecru;
          c.font = 'bold 20px monospace';
          c.fillText('MEDICAL', 0, 83);
        }
      }
    } else if (kind === 'trousers') {
      rect(-130, 0, 260, 26, ink);
      for (const s of [-1, 1]) {
        c.save();
        c.scale(s, 1);
        seam([
          [17, 25],
          [76, 60],
          [106, 58],
        ]);
        seam([
          [88, 42],
          [86, 124],
          [98, 286],
          [110, 470],
        ]);
        pocket(52, 95, 47, 65);
        rect(17, 188, 86, 70, '#12192585');
        for (let i = 0; i < 5; i++) rect(16, 194 + 10 * i, 86, 3, '#181b21a6');
        c.restore();
      }
    } else {
      if (!vest) {
        path(
          [
            [-256, 0],
            [256, 0],
            [256, 39],
            [88, 39],
            [57, 56],
            [-57, 56],
            [-88, 39],
            [-256, 39],
          ],
          '#151d2ada',
        );
        seam([
          [-248, 39],
          [-88, 39],
          [-57, 56],
          [57, 56],
          [88, 39],
          [248, 39],
        ]);
      }
      for (const s of [-1, 1]) {
        c.save();
        c.scale(s, 1);
        path(
          [
            [70, 0],
            [87, 0],
            [98, 87],
            [70, 162],
            [79, 229],
            [99, 270],
            [76, 270],
            [52, 221],
            [48, 169],
            [77, 86],
          ],
          '#10162299',
        );
        seam([
          [54, 223],
          [50, 167],
          [78, 86],
          [67, 0],
        ]);
        if (!vest) {
          rect(102, 60, 148, 24, ink);
          rect(103, 63, 147, 7, amber);
          rect(103, 74, 147, 3, ecru);
          rect(134, 158, 122, 55, '#121829a8');
          seam([
            [135, 151],
            [244, 151],
          ]);
          for (let j = 0; j < 3; j++) rect(198, 213 + 6 * j, 58, 3, ink);
          // Knee pads on the full-length coverall.
          rect(20, 430, 82, 75, '#1a2029a3');
          pocket(50, 314, 52, 58);
          for (let j = 0; j < 6; j++) rect(21, 438 + 10 * j, 79, 3, '#14191f88');
        } else {
          rect(46, 0, 12, 194, '#191f2bd9');
          rect(48, 0, 8, 194, '#dbd7bbba');
        }
        rect(12, 27, 36, 4, steel);
        rect(12, 27, 12, 4, amber);
        rect(29, 32, 19, 2, ecru);
        if (!back) {
          pocket(13, 98, 44, 39);
          seam([
            [46, 159],
            [23, 197],
          ]);
        }
        c.restore();
      }
      if (vest) {
        for (const y of [127, 189]) {
          rect(-121, y, 242, 17, ink);
          rect(-121, y + 3, 242, 11, ecru);
        }
      }
      if (!back) {
        rect(-6, 0, 12, 246, '#141922ec');
        rect(-0.8, 0, 1.6, 246, steel);
        for (let z = 0; z < 245; z += 3) rect(-2, z, 4, 1, '#bcc1bb9c');
        rect(-3, 54, 6, 13, steel);
        rect(-1, 60, 2, 5, ink);
        rect(15, 69, 43, 14, ink);
        rect(17, 71, 4, 10, amber);
        rect(24, 72, 29, 2, ecru);
        rect(24, 77, 16, 2, steel);
        for (let j = 0; j < 3; j++) rect(-46 + j * 8, 72, 5, 6, j === 0 ? amber : ecru);
      } else {
        rect(-66, 68, 132, 50, '#0e1824d9');
        c.fillStyle = ecru;
        c.textAlign = 'center';
        c.font = 'bold 20px monospace';
        c.fillText(vest ? 'GROUND' : kind, 0, 97);
        rect(-36, 105, 72, 2, amber);
        seam([
          [-74, 132],
          [0, 154],
          [74, 132],
        ]);
      }
      rect(-100, 224, 200, 17, ink);
      rect(-91, 225, 182, 2, steel);
      rect(-15, 222, 30, 21, steel);
      rect(-11, 225, 22, 15, ink);
      rect(2, 227, 6, 11, amber);
      for (const x of [-75, -43, 39, 67]) rect(x, 220, 9, 23, '#333943');
    }
    // Bake oblique tension folds at elbows and the waist.
    for (let j = 0; j < 32; j++) {
      c.save();
      const x = Math.sin(7.3 * j) * 173;
      c.translate(x, ((j * 61) % 388) + 52);
      c.rotate(Math.sin(j * 3.7) * 0.36);
      c.scale(6, 1);
      const fold = c.createRadialGradient(0, 0, 0, 0, 0, 8);
      fold.addColorStop(0, '#0c0f1859');
      fold.addColorStop(0.54, '#161b2114');
      fold.addColorStop(1, '#191c2200');
      rect(-8, -8, 16, 16, fold);
      c.restore();
    }
    c.restore();
  }
  // Canvas noise is seeded so outfits stay the same across trips.
  let seed = 73;
  for (let j = 0; j < 30000; j++) {
    seed = (1664525 * seed + 1013904223) >>> 0;
    rect(seed & 1023, (seed >>> 11) % 768, 1, 2, seed >>> 31 ? '#0b0e1727' : '#fbe9cb09');
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  prints.set(kind, texture);
  return texture;
}

const specialist = {
  cloth_shawl: 'shawl',
  cloth_lab_coat: 'medical',
  cloth_shirt_loose: 'cotton',
  cloth_apron: 'apron',
  cloth_hi_vis_vest: 'vest',
  cloth_pants_long: 'trousers',
  cloth_trousers_loose: 'trousers',
};

export function tailor(m, label, color) {
  const name = m.material.name;
  const kind = ['cloth_coverall', 'cloth_jacket', 'cloth_shirt_long'].includes(name) ? label : specialist[name];
  if (!kind) return;
  const print = pattern(kind);
  const g = m.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const top = g.boundingBox.max.y;
  const mat = m.material;
  if (color !== undefined) mat.color.set(color);
  mat.roughness = 0.85;
  // Project on the undeformed cloth. Select the panel per pixel to avoid
  // stretching across front/back triangles. Preserve the original weave UVs.
  mat.customProgramCacheKey = () => 'long-night-workwear';
  mat.onBeforeCompile = (s) => {
    s.uniforms.printMap = { value: print };
    s.uniforms.shoulder = { value: top };
    s.vertexShader =
      'varying vec3 panel;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npanel=position;');
    s.fragmentShader =
      'varying vec3 panel; uniform sampler2D printMap; uniform float shoulder;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float side = panel.z > .035 ? 1. : -1.;
      vec2 uvPrint = vec2(.5-.25*side+side*clamp(panel.x,-.55,.55)*.44, 1.-(shoulder-panel.y)*.59);
      vec4 patchColor = texture2D(printMap,uvPrint);
      diffuseColor.rgb = mix(diffuseColor.rgb,patchColor.rgb,patchColor.a);
    `,
      );
  };
}
