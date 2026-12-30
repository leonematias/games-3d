// The captain wears a working uniform in pressurized areas. The jacket uses
// the tailored flight garment's weights, hand fit and moving cloth folds.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { identity, fitPortrait } from './captain-face.js';
import { skull } from '../../relay/sculpt.js';
import { createBody } from '../../relay/body.js';
import { shadow } from './shadow.js';

const v = (...a) => new T.Vector3(...a);
const ink = '#242732',
  orange = '#ce561e',
  pearl = '#e0dcd2';
const tau = 2 * Math.PI;

// The two jacket panels occupy one atlas. Draw at sewing-pattern scale
// in mm, with the shoulders at the top, before skinning bends the cloth.
function pattern() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const c = canvas.getContext('2d');
  function line(points, width, color) {
    c.beginPath();
    c.strokeStyle = color;
    c.lineWidth = width;
    for (const [x, y] of points) c.lineTo(x, y);
    c.stroke();
  }
  function seam(points) {
    line(points, 6, '#72665b4f');
    line(points, 2.4, '#fff9ea');
    line(points, 1.15, '#625955');
    c.save();
    c.translate(2.6, 1.6);
    c.setLineDash([2.2, 2.1]);
    line(points, 1.1, '#80786c');
    c.restore();
  }
  function fill(col, x, y, w, h) {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
  }
  function text(word, x, y, size, col = ink) {
    c.font = '900 ' + size + 'px Arial';
    c.fillStyle = col;
    c.textAlign = 'center';
    c.fillText(word, x, y);
  }
  for (const back of [false, true]) {
    c.save();
    c.translate(back ? 1536 : 512, 0);
    c.scale(2, 2);
    fill(pearl, -256, 0, 512, 512);
    // Stitched panels pull toward the side seam, bunching at the waist.
    // Paint broad highlights and occlusion into the bind-space atlas so
    // they bend with the spine and cost no additional texture reads.
    function crease(x, y, length, width, angle) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.scale(length, width);
      const roll = c.createLinearGradient(0, -1, 0, 1);
      for (const [p, col] of [
        [0, '#46362800'],
        [0.36, '#473c3147'],
        [0.54, '#55473428'],
        [0.71, '#fff9e586'],
        [1, '#fff7dc00'],
      ])
        roll.addColorStop(p, col);
      c.fillStyle = roll;
      c.beginPath();
      c.ellipse(0, 0, 1, 1, 0, 0, tau);
      c.fill();
      c.restore();
    }
    for (const s of [-1, 1]) {
      crease(s * 82, 317, 68, 16, -s * 0.48);
      crease(s * 73, 341, 67, 8, -s * 0.16);
      crease(s * 97, 223, 52, 12, -s * 0.88);
      crease(s * 98, 202, 38, 8, -s * 0.48);
      crease(s * 114, 106, 63, 7, s * 0.66);
      crease(s * 37, 115, 56, 6, -s * 1.23);
      crease(s * 71, 399 + s * 12, 73, 15, -s * 0.2);
      crease(s * 97, 442, 46, 12, s * 0.14);
    }
    crease(-13, 375, 132, 16, 0.18);
    crease(8, 421, 127, 10, -0.076);
    const hem = c.createLinearGradient(0, 438, 0, 484);
    hem.addColorStop(0, '#2d1f1000');
    hem.addColorStop(1, '#2d1f10ac');
    fill(hem, -168, 438, 336, 46);
    seam([
      [-201, 451],
      [201, 451],
    ]);
    seam([
      [-201, 472],
      [201, 472],
    ]);
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      // Shoulder yoke and charcoal stretch gussets.
      c.beginPath();
      c.moveTo(166, 178);
      c.bezierCurveTo(90, 269, 91, 321, 114, 406);
      c.lineTo(196, 433);
      c.lineTo(175, 205);
      c.fillStyle = ink;
      c.fill();
      seam([
        [161, 176],
        [122, 233],
        [100, 291],
        [98, 350],
        [113, 405],
        [170, 419],
      ]);
      seam([
        [51, 49],
        [143, 95],
        [171, 151],
      ]);
      seam([
        [132, 80],
        [147, 133],
        [144, 184],
      ]);
      if (!back) {
        seam([
          [143, 144],
          [107, 198],
          [82, 257],
          [76, 337],
          [87, 472],
        ]);
        line(
          [
            [111, 416],
            [94, 309],
          ],
          12,
          '#8a8279',
        );
        line(
          [
            [111, 416],
            [94, 309],
          ],
          7,
          ink,
        );
        fill(orange, 93, 309, 6, 28);
      } else {
        seam([
          [135, 185],
          [113, 213],
          [83, 292],
          [76, 366],
          [94, 473],
        ]);
        fill(ink, 90, 176, 26, 10);
        fill(orange, 92, 179, 22, 6);
      }
      c.restore();
    }
    if (back) {
      seam([
        [-160, 177],
        [-107, 173],
        [107, 173],
        [160, 177],
      ]);
      seam([
        [0, 271],
        [0, 451],
      ]);
      text('KESTREL', 0, 157, 39);
      text('07', 0, 259, 94);
    } else {
      c.beginPath();
      c.moveTo(-52, 0);
      c.lineTo(52, 0);
      c.lineTo(43, 92);
      c.lineTo(0, 217);
      c.lineTo(-43, 92);
      c.fillStyle = ink;
      c.fill();
      for (const side of [-1, 1]) {
        const edge = [
          [side * 47, 47],
          [side * 40, 103],
          [side * 6, 211],
          [side * 6, 487],
        ];
        line(edge, 9, '#736e65');
        line(edge, 6, '#1e222b');
      }
      fill('#36383b', -5, 207, 10, 291);
      for (let i = 0; i < 58; i++) fill('#b6b5af', -3, 208 + i * 4.7, 6, 1.38);
      fill('#16171d', -6, 206, 12, 32);
      fill('#e1dfd2', -3, 208, 6, 21);
      text('07', -85, 172, 40);
      fill(ink, 49, 134, 79, 43);
      fill('#514a43', 51, 136, 75, 39);
      fill(ink, 53, 138, 71, 35);
      for (const side of [-1, 1])
        for (let j = 0; j < 3; j++)
          line(
            [
              [88, 161 + j],
              [88 + side * 11, 153 + j * 4],
              [88 + side * (29 - j * 7), 148 + j * 4],
            ],
            3,
            '#ee903b',
          );
    }
    c.restore();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// The base coverall includes floating pocket flaps and cuff overlays. Keep
// the connected shell, joining matching positions across the UV seams.
function garmentShell(geo) {
  const pos = geo.attributes.position,
    indices = geo.index.array;
  const links = new Map(),
    key = [];
  for (let i = 0; i < pos.count; i++)
    key.push([pos.getX(i), pos.getY(i), pos.getZ(i)].map((n) => Math.round(n * 1000)).join(','));
  function root(k) {
    let top = k;
    while (links.has(top)) top = links.get(top);
    if (k !== top) links.set(k, top);
    return top;
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = root(key[indices[i]]);
    for (let j = 1; j <= 2; j++) {
      const b = root(key[indices[i + j]]);
      if (a !== b) links.set(b, a);
    }
  }
  const groups = new Map();
  for (const index of indices) {
    const id = root(key[index]);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(index);
  }
  geo.setIndex([...groups.values()].sort((a, b) => b.length - a.length)[0]);
}
function dress(actor, cloth, wardrobe) {
  const { geometry, material } = cloth;
  const { position: p, normal: n } = geometry.attributes;
  // Give the jacket a loose hem and add gathered volume at elbows and knees.
  garmentShell(geometry);
  const cut = p.clone();
  geometry.setAttribute('cut', cut);
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(p.getX(i)),
      y = p.getY(i),
      z = p.getZ(i);
    const bump = (d, w) => Math.exp(-((d / w) ** 2));
    const phase = 102 * y + 23 * z + 1.8 * Math.sin(x * 45 + z * 17);
    let ease = 0;
    if (x < 0.19 && y > 0.945) {
      ease = 0.005 + 0.009 * bump(y - 1.008, 0.042) + 0.0045 * bump(y - 1.04, 0.078) * Math.sin(phase);
    } else if (x > 0.211 && y > 0.92) {
      ease = 0.003 + 0.0045 * Math.sin(phase - 72 * x) * bump(y - 1.117, 0.08);
    } else if (y < 0.854) {
      ease = 0.005 + 0.005 * Math.sin(phase) * (bump(y - 0.195, 0.093) + bump(y - 0.46, 0.075));
    }
    if (x < 0.205 && y > 0.88) ease -= 0.015 * bump(y - 0.932, 0.031);
    if (y < 0.245) ease -= 0.012 * bump(y - 0.184, 0.059);
    p.setXYZ(i, p.getX(i) + ease * n.getX(i), y + ease * n.getY(i), z + ease * n.getZ(i));
  }
  actor.root.getObjectByName('coverall_zip').visible = false;
  material.color.set(0xffffff);
  if (wardrobe) {
    wardrobe(actor, cloth);
    return;
  }
  const tailor = material.onBeforeCompile,
    atlas = pattern();
  material.customProgramCacheKey = () => 'kestrel-jacket';
  material.onBeforeCompile = (shader) => {
    tailor(shader);
    shader.uniforms.jacket = { value: atlas };
    shader.vertexShader =
      'attribute vec3 cut; varying vec3 clothPoint;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n clothPoint=cut;');
    shader.fragmentShader =
      'varying vec3 clothPoint; uniform sampler2D jacket;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    {
    vec3 q=clothPoint*1000.;
    float a=abs(q.x);
    float y=q.y;
    float rear=step(q.z,24.);
    vec2 at=vec2(.25+.50*rear+mix(q.x,-q.x,rear)/1024.,1.-(1440.-y)/512.);
    vec3 dye=texture2D(jacket,at).rgb;
    vec3 navy=vec3(.023,.028,.043);
    // Worn stitching on pocket flaps and cuffs should survive minification.
    float arm=dot(vec3(a-160.,1310.-y,q.z-21.),vec3(.673,.74,.017));
    if(a>187. || (a>144. && y>1180. && arm>42.)){
      dye=vec3(.742,.714,.65);
      float elbowRadius=length(vec2((arm-238.)*.82,q.z-34.));
      float shade=1.-smoothstep(56.,59.,elbowRadius);
      dye*=1.-.136*shade-.24*exp(-abs(elbowRadius-55.)*.49);
      float band=abs(abs(arm-139.)-13.);
      float aa=max(.55,fwidth(arm)*.41);
      dye=mix(dye,vec3(.193,.041,.01),1.-smoothstep(8.-aa,8.+aa,band));
      dye=mix(dye,vec3(.737,.122,.013),1.-smoothstep(6.-aa,6.+aa,band));
      float cuff=dot(vec3(436.-a,y-1008.,165.-q.z),vec3(.52,.566,.639));
      if(cuff<46.) dye=navy*(.81+.18*cos(q.z*.94));
      // Circular orbital service insignia on the outer sleeve.
      vec2 insignia=vec2(q.z-23.,arm-65.);
      float r=length(insignia);
      if(r<33. && a>207.) {
        dye=r>29.?vec3(.81,.245,.028):navy;
        if(abs(length(insignia*vec2(1.,2.)+vec2(0.,insignia.x*.61))-22.)<1.82)dye=vec3(.982,.741,.366);
        if(length(insignia)<8.)dye=vec3(.55,.64,.734);
      }
    }
    if(a<193. && y>970. && y<1194. && abs(q.z-24.)<8.)dye=navy;
    if(y<969.&&a<252.){
       dye=navy;
       float dx=abs(a-(187.-.106*y));
       float knee=abs(y-457.)+.29*dx;
       if(knee<89.)dye*=.76;
       if(abs(knee-89.)<2.3 || abs(dx-51.)<1.4)dye*=1.85;
       if(abs(y-813.-.23*a)<2.)dye*=1.8;
       float folds=sin(y*.106+q.x*.025+sin(q.z*.06))*sin(y*.076+q.z*.031);
       float gathering=exp(-abs(y-239.)*.017)+exp(-abs(y-472.)*.016);
       dye*=1.+(.17+.36*gathering)*folds;
       if(rear>.5 && y>729. && y<864.){
         float seam=max(abs(a-86.)-56.,abs(y-798.-a*.057)-51.);
         dye*=1.+.31*(1.-smoothstep(-2.,0.,seam))-.64*exp(-abs(seam)*.46);
         if(seam<1. && abs(y-828.-a*.057)<2.5)dye*=.54;
       }
       if(y<196.)dye=vec3(.012,.014,.019);
    }
    // Local gathering at the shoulder, elbow, waist and folded sleeve hems.
    float bunch=exp(-pow(abs(y-1024.)/51.,2.))+.7*exp(-pow(abs(arm-212.)/48.,2.))*step(204.,a);
    float wrinkle=y*.172+q.x*.064+1.9*sin(q.z*.053+y*.056);
    dye*=1.+bunch*(.19*sin(wrinkle)+.092*cos(1.42*wrinkle));
    float creases=sin(.138*arm+sin(.061*q.z)+.024*y);
    dye*=1.+step(193.,a)*.18*creases*exp(-abs(arm-238.)*.012);
    float grain=sin(1.56*q.x+.95*q.z)*cos(1.4*y);
    dye*=1.+.078*grain*(1.-smoothstep(.5,2.6,fwidth(y)));
    diffuseColor.rgb*=dye;
    }
    `,
      );
  };
  for (const name of ['sneakers', 'sneakers_sole']) {
    const m = actor.root.getObjectByName(name);
    m.material.color.set(name === 'sneakers' ? 0x282932 : 0x15161b);
  }
}

// Build the accessories in the same bind space as the clothing, then skin
// and batch them so a moving arm or leg doesn't require separate draw calls.
function equipment(cloth) {
  const { skeleton } = cloth,
    pieces = [];
  const dark = 0x202128,
    web = 0x323540,
    steel = 0x838384,
    tab = 0xe56626;
  const bone = (name) => skeleton.bones.findIndex((b) => b.name === 'mixamorig' + name);
  function add(g, joint, color) {
    const geo = g.index ? g.toNonIndexed() : g;
    geo.deleteAttribute('uv');
    const count = geo.attributes.position.count;
    const ids = new T.Uint16BufferAttribute(new Uint16Array(4 * count), 4);
    const weights = new T.Float32BufferAttribute(new Float32Array(4 * count), 4);
    const rgb = new T.Float32BufferAttribute(new Float32Array(3 * count), 3);
    const dye = new T.Color(color);
    const id = bone(joint);
    if (id < 0) throw Error('Missing joint ' + joint);
    for (let i = 0; i < count; i++) {
      ids.setX(i, id);
      weights.setX(i, 1);
      rgb.setXYZ(i, dye.r, dye.g, dye.b);
    }
    geo.setAttribute('skinIndex', ids);
    geo.setAttribute('skinWeight', weights);
    geo.setAttribute('color', rgb);
    pieces.push(geo);
  }
  function box(joint, col, x, y, z, w, h, d, r = 0.004, rotation = new T.Euler()) {
    const geo = new RoundedBoxGeometry(w, h, d, 1, r);
    if (rotation.isQuaternion) geo.applyQuaternion(rotation);
    else geo.applyQuaternion(new T.Quaternion().setFromEuler(rotation));
    add(geo.translate(x, y, z), joint, col);
  }
  function band(joint, col, x, y, z, w, h, d, angle = 0) {
    const geo = new T.CylinderGeometry(1, 1, 1, 36).scale(w / 2, h, d / 2);
    geo.rotateZ(angle);
    add(geo.translate(x, y, z), joint, col);
  }
  // Standing collar, jacket binding and belt.
  // Curve down either side of the open zipper.
  for (const [radius, y0, y1, col] of [
    [1, 1.36, 1.426, dark],
    [1.02, 1.422, 1.427, tab],
    [1.015, 1.417, 1.422, web],
  ]) {
    const collar = new T.CylinderGeometry(
      0.94 + (0.22 * (1.426 - y1)) / 0.066,
      0.94 + (0.22 * (1.426 - y0)) / 0.066,
      1,
      48,
      3,
      true,
      0.465,
      tau - 0.93,
    );
    const a = collar.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const z = a.getZ(i);
      a.setXYZ(
        i,
        0.076 * radius * a.getX(i),
        y0 + (a.getY(i) + 0.5) * (y1 - y0) - 0.021 * Math.max(z, 0) ** 5,
        0.021 + 0.082 * radius * z,
      );
    }
    collar.computeVertexNormals();
    add(collar, 'Spine2', col);
  }
  // Knit crew neck inside the split collar.
  const knit = new T.CylinderGeometry(0.055, 0.067, 0.034, 48, 1, true).scale(1, 1, 1.18);
  add(knit.translate(0, 1.374, 0.022), 'Spine2', web);
  band('Hips', dark, 0, 0.938, 0.036, 0.336, 0.062, 0.256);
  for (const y of [0.914, 0.962]) band('Hips', web, 0, y, 0.036, 0.338, 0.005, 0.258);
  for (let i = 0; i < 8; i++) {
    const a = (tau * (i + 0.5)) / 8;
    box(
      'Hips',
      web,
      0.164 * Math.sin(a),
      0.936,
      0.036 + 0.129 * Math.cos(a),
      0.021,
      0.071,
      0.016,
      0.003,
      new T.Euler(0, a, 0),
    );
  }
  box('Hips', steel, 0, 0.938, 0.167, 0.073, 0.048, 0.013);
  box('Hips', web, 0.004, 0.938, 0.175, 0.054, 0.031, 0.007);
  box('Hips', steel, 0.014, 0.938, 0.181, 0.033, 0.032, 0.005);
  const radio = new T.Euler(0, -2.42, 0);
  box('Hips', dark, -0.129, 0.914, -0.059, 0.079, 0.123, 0.057, 0.013, radio);
  box('Hips', web, -0.149, 0.915, -0.081, 0.06, 0.096, 0.008, 0.004, radio);
  box('Hips', dark, -0.162, 1.002, -0.049, 0.009, 0.091, 0.009);
  box('Hips', 0x39caf1, -0.154, 0.94, -0.086, 0.031, 0.017, 0.006, 0.002, radio);
  for (let j = 0; j < 4; j++)
    box('Hips', dark, -0.154, 0.886 + j * 0.007, -0.086, 0.041, 0.004, 0.006, 0.001, radio);
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'Right' : 'Left';
    const thigh = side + 'UpLeg',
      shin = side + 'Leg',
      boot = side + 'Foot';
    const slant = new T.Euler(0, -s * 0.165, s * 0.105);
    box(thigh, 0x323744, s * 0.198, 0.649, 0.045, 0.039, 0.183, 0.129, 0.012, slant);
    box(thigh, 0x404451, s * 0.201, 0.713, 0.047, 0.053, 0.061, 0.134, 0.011, slant);
    box(thigh, dark, s * 0.22, 0.67, 0.084, 0.009, 0.065, 0.022, 0.002, slant);
    box(thigh, tab, s * 0.228, 0.664, 0.082, 0.006, 0.037, 0.013, 0.001, slant);
    box(thigh, web, s * 0.192, 0.676, -0.024, 0.05, 0.092, 0.012, 0.004, slant);
    box(thigh, steel, s * 0.193, 0.678, -0.032, 0.026, 0.017, 0.005, 0.002, slant);
    box(thigh, tab, s * 0.194, 0.65, -0.032, 0.019, 0.031, 0.005, 0.002, slant);
    const shaft = new T.CylinderGeometry(0.064, 0.052, 0.136, 28).scale(1, 1, 1.105);
    add(shaft.rotateZ(s * 0.078).translate(s * 0.164, 0.127, 0.034), shin, 0x23232b);
    for (const y of [0.144, 0.185]) band(shin, web, s * 0.164, y, 0.034, 0.131, 0.017, 0.144, s * 0.075);
    box(shin, steel, s * 0.23, 0.173, 0.036, 0.008, 0.026, 0.03);
    box(boot, dark, s * 0.173, 0.078, 0.112, 0.088, 0.051, 0.112, 0.022, new T.Euler(0.46, 0, 0));
    for (let j = 0; j < 4; j++)
      box(
        boot,
        web,
        s * 0.175,
        0.119 - j * 0.009,
        0.086 + j * 0.019,
        0.082,
        0.01,
        0.011,
        0.003,
        new T.Euler(0.44, 0, 0),
      );
    const arm = side + 'ForeArm';
    const along = v(s * 0.52, -0.566, 0.639).normalize();
    const orient = new T.Quaternion().setFromUnitVectors(v(0, 1, 0), along);
    const wrist = v(s * 0.436, 1.008, 0.165);
    for (const [dist, r, h, col] of [
      [0.038, 0.046, 0.06, web],
      [0.066, 0.048, 0.006, dark],
      [0.011, 0.046, 0.007, dark],
    ]) {
      const center = wrist.clone().addScaledVector(along, -dist);
      add(
        new T.CylinderGeometry(r, r, h, 26).applyQuaternion(orient).translate(...center.toArray()),
        arm,
        col,
      );
    }
    if (s < 0) {
      const out = v(-1, 0, 0).addScaledVector(along, along.x).normalize();
      const watch = new T.Quaternion().setFromRotationMatrix(
        new T.Matrix4().makeBasis(along.clone().cross(out), along, out),
      );
      const dial = (col, r, w, h, d) => {
        const center = wrist.clone().addScaledVector(along, -0.036).addScaledVector(out, r);
        box(arm, col, ...center.toArray(), w, h, d, 0.003, watch);
      };
      dial(dark, 0.044, 0.059, 0.062, 0.017);
      dial(0x26d7e6, 0.054, 0.044, 0.043, 0.004);
      dial(0x113844, 0.057, 0.036, 0.035, 0.003);
      for (let i = -1; i <= 1; i++) {
        const mark = wrist
          .clone()
          .addScaledVector(along, -0.036 + 0.009 * i)
          .addScaledVector(out, 0.059);
        box(arm, 0x5ceaff, ...mark.toArray(), 0.019 + 0.005 * i, 0.003, 0.001, 0.0004, watch);
      }
    }
  }
  const mesh = new T.SkinnedMesh(
    mergeGeometries(pieces),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.67, side: T.DoubleSide }),
  );
  mesh.name = 'Deck kit';
  mesh.bind(skeleton, cloth.bindMatrix);
  mesh.frustumCulled = false;
  cloth.parent.add(mesh);
}

// A continuous sheet combed out from the part. Each row describes a
// section through the wave, from its free edge to the top of the crown.
function sidePart(head) {
  const fringe = head.getObjectByName('Fringe');
  // The existing fringe has two symmetric patches. Keep the tucked right half.
  const half = fringe.geometry.index.count / 2;
  fringe.geometry.setDrawRange(half, half);
  const sections = [
    [
      [34, 57, -20],
      [38, 78, -30],
      [46, 87, -55],
      [43, 96, -94],
    ],
    [
      [11, 60, 2],
      [12, 88, -4],
      [9, 112, -34],
      [9, 112, -87],
    ],
    [
      [-22, 47, 6],
      [-30, 81, -4],
      [-27, 106, -33],
      [-28, 107, -95],
    ],
    [
      [-49, 12, -9],
      [-57, 58, -14],
      [-55, 87, -38],
      [-54, 92, -97],
    ],
    [
      [-72, -4, -34],
      [-76, 32, -34],
      [-78, 62, -56],
      [-71, 70, -105],
    ],
    [
      [-78, 10, -70],
      [-82, 29, -75],
      [-84, 42, -90],
      [-75, 53, -120],
    ],
    [
      [-74, 3, -107],
      [-78, 18, -122],
      [-76, 25, -132],
      [-65, 32, -142],
    ],
    [
      [-32, -24, -147],
      [-37, -16, -151],
      [-39, -10, -158],
      [-40, -8, -159],
    ],
  ].map((row) => new T.CatmullRomCurve3(row.map((point) => v(...point))));
  const rows = 68,
    steps = 30;
  const wave = new T.PlaneGeometry(1, 1, rows, steps);
  const { position, uv } = wave.attributes;
  const colors = new T.Float32BufferAttribute(new Float32Array(position.count * 3), 3);
  for (let i = 0; i <= rows; i++) {
    const u = i / rows;
    const path = new T.CatmullRomCurve3(sections.map((section) => section.getPoint(u)));
    for (let j = 0; j <= steps; j++) {
      const t = j / steps,
        idx = i + (rows + 1) * j;
      const q = path.getPoint(t);
      const ridge =
        0.64 * Math.sin(42 * u + 2 * t) + 0.34 * Math.sin(97 * u + 4 * t) + 0.17 * Math.cos(184 * u);
      q.addScaledVector(v(q.x, q.y, q.z + 80).normalize(), ridge * 1.06);
      const tone =
        (0.55 + 0.21 * ridge + 0.09 * Math.sin(171 * u)) * (0.32 + 0.68 * Math.sin(Math.PI * t) ** 0.5);
      position.setXYZ(idx, q.x, q.y, q.z);
      uv.setXY(idx, u * 2, t);
      colors.setXYZ(idx, tone, tone * 0.93, tone * 0.8);
    }
  }
  wave.setAttribute('color', colors);
  wave.computeVertexNormals();
  fringe.material.roughness = 0.62;
  head.add(new T.Mesh(wave, fringe.material));
}

function hairstyle(head) {
  sidePart(head);
  // Face Studio's local head frame uses millimetres, with the eye line at y=0.
  const bun = new T.SphereGeometry(1, 48, 24),
    p = bun.attributes.position;
  const colors = new T.Float32BufferAttribute(new Float32Array(p.count * 3), 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      u = Math.atan2(x, y) + z * 0.72;
    const ridge = 0.054 * Math.cos(13 * u) + 0.027 * Math.sin(31 * u);
    const t = 0.653 + 3.62 * ridge;
    p.setXYZ(i, x * 43 * (1 + ridge), y * 39 * (1 + ridge), z * 36 + ridge * 33);
    colors.setXYZ(i, t, t, t);
  }
  bun.computeVertexNormals();
  bun.setAttribute('color', colors);
  const knot = new T.Mesh(
    bun,
    new T.MeshStandardMaterial({ color: 0x32201d, vertexColors: true, roughness: 0.59 }),
  );
  knot.position.set(0, -39, -190);
  head.add(knot);
  const tie = new T.Mesh(
    new T.TorusGeometry(27.8, 4.4, 10, 36),
    new T.MeshStandardMaterial({ color: 0xe46b21 }),
  );
  tie.position.set(0, -21, -178);
  tie.rotation.x = -0.36;
  head.add(tie);
  const locks = [];
  // Fine flyaways soften the straight boundary above the ear.
  for (let j = 0; j < 9; j++) {
    const d = Math.sin(67 * j) * 2;
    lock(
      [
        v(31, 56, -16),
        v(25, 60 + j * 0.84, -6),
        v(11, 62 + j * 0.7, 2),
        v(-21, 48 + j * 1.5, 6 + d),
        v(-47, 10 + j * 1.75, -6 - d),
        v(-71, -5 + j, -36),
        v(-79, 8 + j * 0.5, -75),
        v(-68, -2, -117),
      ],
      0.27 + j * 0.06,
    );
    lock(
      [
        v(24, 60, -13),
        v(32, 58 + j * 0.51, -7),
        v(43, 54 + j, -13),
        v(59, 29 + j * 1.6, -25 + d),
        v(71, 14 + j + d * 0.5, -45),
        v(77, 15 + j, -86),
        v(64, -6, -127),
      ],
      0.29 + j * 0.071,
    );
  }
  function lock(points, width) {
    const path = new T.CatmullRomCurve3(points);
    const strand = new T.TubeGeometry(path, width < 1.2 ? 23 : 15, width, width < 1.2 ? 3 : 5);
    const a = strand.attributes.position;
    for (let j = 0; j < a.count; j++) {
      const t = strand.attributes.uv.getX(j);
      const center = path.getPointAt(t);
      const q = v()
        .fromBufferAttribute(a, j)
        .lerp(center, 0.87 * t ** 6);
      a.setXYZ(j, q.x, q.y, q.z);
    }
    locks.push(strand);
  }
  // Follow the skull sections from the crown to the tie.
  for (let i = -14; i <= 14; i++) {
    const u = i / 14,
      f = Math.abs(u);
    const points = [];
    for (let j = 0; j < 6; j++) {
      const t = j / 5,
        a = Math.PI - u * (1.34 - 0.84 * t * t);
      const y = (1 - t) * (95 - 56 * f) + t * (-24 - 13 * f);
      const [x, , z] = skull(y, a, identity);
      const lift = 3.16 + 1.74 * Math.sin(3 * i + t) + 1.33 * t;
      points.push(v(x + lift * Math.sin(a), y + 2, z + lift * Math.cos(a)));
    }
    points.push(v(u * 18, -23, -173));
    lock(points, 3.67 + 0.45 * Math.sin(5 * i));
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 7; j++) {
      const offset = j * 0.61 + Math.sin(j + side);
      lock(
        [
          v(side * 53, 45, -28),
          v(side * (59 + offset), 22, -22 - 3 * offset),
          v(side * (64 + offset), -3, -24 - 3 * offset),
          v(side * (64 + offset), -22 - 3 * j, -27 - 2 * offset),
          v(side * (72 + offset), -52 + 4 * Math.sin(j + side), -31 - offset),
          v(side * (61 + offset + side * 4), -76 + 12 * Math.sin(j * 2), -42 + offset),
        ],
        0.98 - j * 0.113,
      );
    }
  }
  const gather = new T.Mesh(
    mergeGeometries(locks),
    new T.MeshStandardMaterial({ color: 0x34201a, roughness: 0.604 }),
  );
  head.add(gather);
}

// In model space the captain faces +Z. The trailing shoulder follows the
// leading hip, with a softer delay at the elbow. Preserve the rig's hand pose.
function counterSwing(body, motion) {
  const bone = (name) => body.getObjectByName('mixamorig' + name);
  const axis = v(),
    q = new T.Quaternion(),
    frame = new T.Quaternion();
  const torso = ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head'].map((name) => {
    const joint = bone(name);
    return { joint, rest: joint.quaternion.clone() };
  });
  const arms = ['Left', 'Right'].map((side, i) => {
    const arm = bone(side + 'Arm'),
      elbow = bone(side + 'ForeArm'),
      hand = bone(side + 'Hand'),
      clavicle = arm.parent;
    function segment(joint, tip) {
      const rest = joint.getWorldQuaternion(new T.Quaternion());
      const down = tip.position.clone().normalize().applyQuaternion(rest);
      return (swing, sideways) => {
        axis.set(sideways, -Math.cos(swing), Math.sin(swing)).normalize();
        q.setFromUnitVectors(down, axis).multiply(rest);
        joint.quaternion.copy(frame).invert().multiply(q);
        frame.copy(q);
      };
    }
    return {
      sign: i ? -1 : 1,
      clavicle,
      rest: clavicle.quaternion.clone(),
      upper: segment(arm, elbow),
      lower: segment(elbow, hand),
      hand,
      wrist: hand.quaternion.clone(),
    };
  });
  const root = new T.Quaternion();
  return (phase, run) => {
    const t = tau * (phase - 0.25),
      twist = (run ? 0.27 : 0.205) * Math.cos(t - 0.13);
    const roll = (run ? 0.075 : 0.052) * Math.sin(t - 0.56);
    for (let i = 0; i < torso.length; i++) {
      const { joint, rest } = torso[i];
      joint.quaternion.copy(rest);
      if (motion) {
        const back = i < 3;
        joint.rotateY(back ? motion.twist / 3 : motion.gaze / 2);
        joint.rotateZ(back ? motion.roll / 3 : -motion.roll * 0.39);
        joint.rotateX(back ? motion.lean / 3 : motion.nod / 2);
        continue;
      }
      const ratio = i < 3 ? 1 / 3 : -0.28;
      joint.rotateY(twist * ratio);
      joint.rotateZ(-roll * ratio);
      joint.rotateX(i === 3 ? (run ? -0.145 : -0.044) : i === 0 ? 0.026 * Math.sin(2 * t) : 0);
    }
    body.getWorldQuaternion(root).invert();
    for (const { sign, clavicle, rest, upper, lower, hand, wrist } of arms) {
      const arm = sign > 0 ? motion?.left : motion?.right;
      clavicle.quaternion.copy(rest);
      if (arm) clavicle.rotateY(sign * arm.shoulder);
      clavicle.getWorldQuaternion(frame).premultiply(root);
      hand.quaternion.copy(wrist);
      if (arm) {
        upper(arm.swing, sign * arm.out);
        lower(arm.elbow, sign * arm.inward);
        hand.rotateY(sign * arm.wrist);
        continue;
      }
      const swing = -sign * Math.cos(t - 0.17);
      upper((run ? -0.41 : -0.133) + (run ? 0.74 : 0.407) * swing, sign * (run ? 0.27 : 0.233));
      lower(
        (run ? 1.07 : 0.24) - (run ? 0.84 : 0.51) * sign * Math.cos(t - 0.34),
        sign * (run ? -0.12 - 0.15 * swing : -0.019),
      );
      hand.rotateY(sign * (run ? 0.41 : 0.11));
    }
  };
}

export async function captain(wardrobe = null, motion = null) {
  const [actor, map] = await Promise.all([
    createBody('hale', { outfit: 'flight', lod: 1, identity, brisk: true, makeGait: motion?.gait }),
    new T.TextureLoader().loadAsync(new URL('./captain-face.png', import.meta.url).href),
  ]);
  fitPortrait(actor, map);
  const cloth = actor.root.getObjectByName('coverall');
  dress(actor, cloth, wardrobe);
  if (!wardrobe) equipment(cloth);
  hairstyle(actor.head);
  const root = new T.Group(),
    body = actor.root;
  body.scale.setScalar(171 / actor.measuredCm);
  root.add(body, shadow());
  // Preserve the displayed pose for a short blend as the controller
  // switches clips. The body rig solves foot contact in its own frame.
  const joints = cloth.skeleton.bones.map((b) => ({
    bone: b,
    rotation: b.quaternion.clone(),
    position: b.position.clone(),
  }));
  const model = body.children[0],
    swing = counterSwing(body, motion);
  const walkStep = actor.stepLength * body.scale.x,
    runStep = actor.runLength * body.scale.x;
  let phase = 0;
  let time = 0,
    elapsed = 0,
    last = 'idle',
    previousBlink = 0,
    baseY = model.position.y;
  actor.pose({ blink: 0, lift: 0.376 });
  return {
    root,
    body,
    dialogue: { head: actor.head, pose: actor.pose, detach: () => actor.pose({ blink: 0, lift: 0.376 }) },
    walkStep,
    runStep,
    animate(clip, dt, suit, travelled) {
      // A continuous gait already blends walk and run around the planted foot.
      if (motion && (last === 'walk' || last === 'run') && (clip === 'walk' || clip === 'run')) last = clip;
      if (clip !== last) {
        if (last !== 'walk' && last !== 'run') phase = 0;
        time = 0;
        last = clip;
        for (const j of joints) {
          j.rotation.copy(j.bone.quaternion);
          j.position.copy(j.bone.position);
        }
        baseY = model.position.y;
      }
      elapsed += dt;
      time += dt;
      const speaking = clip === 'speak',
        run = clip === 'run';
      if (run || clip === 'walk') {
        // One phase clock across walk/run transitions, driven by distance
        // actually covered, including partial steps at corners and walls.
        const distance = travelled ?? dt * (run ? 4.35 : 1.8);
        phase = motion ? motion.phase : (phase + distance / (2 * (run ? runStep : walkStep))) % 1;
        actor.update(clip, phase * actor.clips.get(clip).duration);
        swing(phase, run);
      } else actor.update(speaking ? 'idle' : clip, time);
      const blink = Math.max(0, 1 - Math.abs((elapsed % 4.15) - 3.92) / 0.082);
      if (time < 0.141) {
        const mix = 1 - T.MathUtils.smoothstep(time, 0, 0.141);
        for (const j of joints) {
          j.bone.quaternion.slerp(j.rotation, mix);
          j.bone.position.lerp(j.position, mix);
        }
        model.position.y = T.MathUtils.lerp(model.position.y, baseY, mix);
      }
      if (speaking || blink || previousBlink)
        actor.pose({
          blink,
          lift: 0.376,
          jaw: speaking && time < 2.5 ? 0.13 * (1 + Math.sin(time * 21)) : 0,
          brow: speaking ? 0.24 : 0,
          smile: speaking ? 0.14 : 0,
        });
      previousBlink = speaking || blink;
    },
  };
}
