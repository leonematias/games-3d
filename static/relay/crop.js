// Close sides and a swept forelock. Roots follow the same sections as the head.
import * as T from 'three';
import { sheet, skull, mix, clamp, randomStream } from './sculpt.js';
const { PI, cos, sin } = Math;
const path = [
  [0, 58],
  [0.29, 61],
  [0.63, 62],
  [0.8, 54],
  [0.95, 40],
  [1.12, 32],
  [1.23, 6],
  [1.31, -12],
  [1.38, -9],
  [1.47, 7],
  [1.56, 10],
  [1.68, 6],
  [1.78, -9],
  [1.83, -39],
  [1.97, -52],
  [2.23, -65],
  [2.69, -69],
  [PI, -68],
];
function edge(a) {
  const u = Math.acos(cos(a));
  const i = path.findIndex(([pos], i) => i && u <= pos);
  const [x, y] = path[i - 1],
    [x1, y1] = path[i];
  return mix(y, y1, (u - x) / (x1 - x)) + 0.8 * sin(8 * a) + 0.52 * sin(29 * a);
}
export function crop(group, face) {
  if (face.style === 'shaved') return new T.Group();
  const curtain = face.style === 'curtain';
  const fringe = face.style === 'fringe',
    part = face.style === 'part',
    buzz = face.style === 'buzz';
  const coils = face.style === 'coils' || buzz,
    knot = face.style === 'knot' || fringe,
    horseshoe = face.style === 'horseshoe',
    recede = face.style === 'receding' || horseshoe;
  function lock(a, t, offset) {
    a *= face.part;
    const b = a + 0.41 * sin(t * PI) * (0.74 + 0.36 * cos(a));
    const front = clamp((cos(a) - 0.27) * 2);
    const edgeY =
      edge(a) +
      face.hairline * front +
      (coils && !buzz ? 3 * sin(a * 17) + 1.2 * sin(38 * a) : 0) +
      (recede ? clamp((cos(a) - 0.32) * 3) * (19 + 14 * sin(2 * a) ** 2) : 0);
    const y = mix(edgeY, 109, t);
    const [x, , z] = skull(y, b, face);
    const high = clamp((y - 17) / 65);
    const lift = buzz
      ? 0.52
      : coils
        ? face.volume + 4
        : recede
          ? 1.4
          : knot
            ? 3 + face.volume
            : 5.9 + 2.55 * cos(a) + face.volume;
    const wave = buzz
      ? 0.2
      : coils
        ? 4 * sin(18 * b + 13 * t) * cos(25 * t - 7 * b) + 3 * cos(25 * b - 15 * t)
        : face.wave * sin(9 * b + t * 4);
    const r =
      2.2 +
      high * lift +
      offset -
      Math.min(5.5, lift * 0.85) * (1 - t) ** 10 * clamp((y - 25) / 25) +
      wave * sin(t * PI) +
      (coils && !buzz ? face.volume * clamp(t * 7) * (1 - high) * 0.66 : 0);
    return [x + r * sin(b) * (1 - t ** 5), y + r * t, z + r * cos(b) * (1 - t ** 5)];
  }

  const hair = new T.MeshStandardMaterial({
    color: face.hair,
    roughness: coils ? 0.96 : 0.72,
    side: T.DoubleSide,
    vertexColors: true,
  });
  const random = randomStream(229);
  hair.onBeforeCompile = (s) => {
    s.uniforms.curl = { value: coils ? 1 : 0 };
    s.uniforms.grey = { value: face.weather };
    s.vertexShader =
      'varying vec3 root;varying vec2 tuft;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntuft=uv;root=position;');
    s.fragmentShader =
      'varying vec3 root; uniform float curl, grey;varying vec2 tuft;\n' +
      s.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          `
 #include <normal_fragment_maps>
 normal=normalize(normal+vec3(dFdx(tuftShadow),dFdy(tuftShadow),0.)*curl*.46);
 `,
        )
        .replace(
          '#include <color_fragment>',
          `
 #include <color_fragment>
 float a=tuft.x*46.+sin(9.*tuft.y);
 float threads=sin(a)+.73*sin(1.36*a)+.5*sin(2.28*a);
 float swirl=sin(root.x*1.5+sin(root.y*2.))+sin(root.z*1.8+cos(root.x+root.y));
 float fiber=mix(threads*clamp(1.-.18*fwidth(a),0.,1.),swirl,curl);
 diffuseColor.rgb*=1.+.32*fiber;
 float tuftShadow=sin(root.y*.58+root.x*.32+swirl)*cos(root.x*.62-root.z*.55+swirl);
 diffuseColor.rgb*=1.+curl*(.72*tuftShadow+.26*swirl);

 float temple=smoothstep(43.,70.,abs(root.x))*(1.-smoothstep(20.,68.,root.y));
 diffuseColor.rgb+=grey*temple*(.13+.1*threads);

 `,
        );
  };
  return sheet(group, 'Short crop', hair, (grid) => {
    if (knot) {
      grid(44, 24, (u, v) => {
        const a = u * PI * 2,
          b = (v - 0.5) * PI,
          r = 42 + sin(a * 18 + 6 * b) * 1.6;
        return [
          r * cos(b) * sin(a),
          71 + r * sin(b),
          -167 + r * cos(b) * cos(a),
          0.62 + 0.17 * sin(a * 18 + 6 * b),
        ];
      });
    }
    if (horseshoe) {
      // Sparse swept-back grey hair around an exposed crown. Taper the
      // hairline to the scalp at both temples and along the upper edge.
      const band = (u, v, offset) => {
        const a = mix(1.06, PI * 2 - 1.06, u);
        const taper = clamp(Math.min(u, 1 - u) * 10);
        const low = edge(a),
          high = 56 + 11 * cos(a * 2) + 6 * sin(a * 4);
        const y = mix(low, mix(low, high, taper), v);
        const [x, , z] = skull(y, a, face);
        const rise = (2 + 4 * sin(PI * v) + offset) * taper * (1 - v ** 12);
        return [x + rise * sin(a), y, z + rise * cos(a)];
      };
      grid(74, 18, (u, v) => [...band(u, v, 0), 0.45]);
      if (group.userData.lod < 2)
        for (let i = 0; i < 114; i++) {
          const tone = 0.51 + random() * 0.55;
          grid(2, 8, (u, v) => [
            ...band((i + u) / 114 + 0.025 * sin(PI * v) * sin((2 * PI * i) / 114), v, sin(PI * u) * 1.32),
            tone,
          ]);
        }
      return;
    }
    grid(84, 18, (u, v) => [...lock(u * 2 * PI, v, 0), 0.53]);
    const lod = group.userData.lod;
    // Shape the fringe in skull coordinates. Narrow overlapping ribbons taper
    // into individual tips along the forehead and temples.
    if ((fringe || part || knot || curtain) && lod < 3) {
      const n = lod ? 26 : 44;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1),
          side = u < 0.43 ? -1 : 1;
        const arc = (u - 0.5) * 2.48;
        const tip = curtain
          ? 51 - 48 * Math.abs(arc) ** 1.7 + 2.4 * sin(arc * 11)
          : fringe
            ? 25 - 16 * arc ** 4 + 3 * sin(17 * arc) + 2 * sin(11 * i)
            : part
              ? 50 - 27 * Math.sin(arc * 2.2 + 0.55) ** 2 - 5 * arc
              : 55 - 22 * arc ** 2;
        const tone = 0.53 + 0.38 * random();
        grid(2, 8, (s, t) => {
          const a =
            arc +
            (s - 0.5) * 0.116 * (1 - (part || curtain ? 0.49 : 0.75) * t ** 9) -
            (part ? 0.55 : curtain ? 0.36 * side : 0.16 * side) * (1 - t);
          const y = mix(94, tip, t),
            [x, , z] = skull(y, a, face);
          const radius =
            3 + (part ? 19 : 10) * sin(PI * t) ** 0.72 + 1.45 * sin(s * PI) + 2.3 * sin(i * 4.9) * t;
          return [x + radius * sin(a), y, z + radius * cos(a), tone * (0.8 + 0.2 * sin(s * PI))];
        });
      }
    }
    if (lod >= 2 || buzz) return;
    if (coils) {
      // Fitted cap with small clusters of curved coils along the surface.
      const n = lod ? 240 : 630;
      for (let i = 0; i < n; i++) {
        const a = i * 2.39996,
          t = 0.018 + random() * 0.91,
          r = (2 + random() * 3) * (face.volume > 5 ? 1 : 0.67);
        const [x, y, z] = lock(a, t, 0.3),
          tone = 0.45 + random() * 0.72;
        grid(5, 1, (u, v) => {
          const q = 5.5 * u + i,
            w = r * (0.68 + 0.42 * v);
          return [x + w * cos(q) * cos(a), y + w * sin(q), z - w * cos(q) * sin(a) + 1.8 * v, tone];
        });
      }
      return;
    }
    const count = lod ? 52 : knot ? 75 : 105;
    for (let i = 0; i < count; i++) {
      const a = (2 * PI * i) / count,
        tone = 0.64 + random() * 0.69,
        height = 0.14 + random() * 0.74,
        width = 0.05 + random() * 0.028;
      grid(2, 11, (u, v) => {
        const t = v ** 1.18,
          b = a + (u - 0.5) * width * (1 - 0.43 * t);
        const [x, y, z] = lock(b, t, 0.38 + height * sin(PI * u) * sin(PI * v) ** 0.45);
        return [x, y - (1 - t) ** 6 * (0.6 + sin(i * 19)), z, tone * (0.86 + 0.14 * sin(PI * u))];
      });
    }
    // Fine short hairs soften the transition into the temples.
    if (lod) return;
    for (let i = 0; i < 145; i++) {
      const a = (random() - 0.5) * 3.8,
        len = 0.06 + random() * 0.14,
        root = random() * 4.2;
      grid(1, 4, (u, v) => {
        const [x, y, z] = lock(a + u * 0.008 * v, len * v, 1.13);
        return [x, y - root * (1 - v), z, 0.56];
      });
    }
  });
}
