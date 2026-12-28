import * as T from 'three';
import { preset } from './faces.js';
import { crop } from './crop.js';
import { eyelid, sheet, head, skinMaterial, randomStream, skull, section, clamp, mix } from './sculpt.js';
const { PI, sin, cos } = Math;
const tau = PI * 2;
function eyes(group, face) {
  const k = face.build;
  const drive = [];
  const lod = group.userData.lod;
  // Bind brow roots against only the forehead triangles. Raycasting the
  // complete animated head for each hair makes first load unnecessarily slow.
  const sculpt = group.getObjectByName('Relay sculpt');
  const base = sculpt.geometry;
  const forehead = new T.BufferGeometry();
  forehead.setAttribute('position', base.attributes.position);
  const indices = [];
  for (let i = 0; i < base.index.count; i += 3) {
    const tri = base.index.array.subarray(i, i + 3);
    if (
      tri.some(
        (id) =>
          base.attributes.position.getY(id) >= 4 &&
          base.attributes.position.getY(id) <= 28 &&
          base.attributes.position.getZ(id) > -55,
      )
    )
      indices.push(...tri);
  }
  forehead.setIndex(indices);
  const skull = new T.Mesh(forehead, sculpt.material);
  const ray = new T.Raycaster();
  const surface = [];
  function anchor(x, y, i, s) {
    if (!surface[i]) {
      ray.set(new T.Vector3(x, y, 42), new T.Vector3(0, 0, -1));
      const hit = ray.intersectObject(skull)[0];
      if (!hit) throw Error('No brow anchor at ' + [x, y, face.name]);
      const { a, b, c } = hit.face;
      const geo = base,
        tri = new T.Triangle().setFromAttributeAndIndices(geo.attributes.position, a, b, c);
      const w = tri.getBarycoord(hit.point, new T.Vector3());
      surface[i] = [
        hit.point,
        ...['brow', 'tilt'].map((name) => {
          if (lod === 3) return new T.Vector3();
          const j = sculpt.morphTargetDictionary[name];
          const attr = geo.morphAttributes.position[j];
          return new T.Vector3()
            .fromBufferAttribute(attr, a)
            .multiplyScalar(w.x)
            .addScaledVector(new T.Vector3().fromBufferAttribute(attr, b), w.y)
            .addScaledVector(new T.Vector3().fromBufferAttribute(attr, c), w.z)
            .sub(hit.point);
        }),
      ];
    }
    const [p, b, t] = surface[i];
    return p
      .clone()
      .addScaledVector(b, s.brow || 0)
      .addScaledVector(t, s.tilt || 0);
  }
  const lashes = new T.MeshStandardMaterial({
    color: face.brows,
    side: T.DoubleSide,
    vertexColors: true,
  });
  for (const side of [-1, 1]) {
    const gaze = new T.Vector2();
    const mat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.24, vertexColors: true });
    mat.customProgramCacheKey = () => 'iris';
    mat.onBeforeCompile = (s) => {
      s.uniforms.center = { value: side * (30.25 + 1.25 * face.build + face.gap) };
      s.uniforms.pigment = { value: new T.Color(face.iris) };
      s.uniforms.gaze = { value: gaze };
      s.vertexShader =
        'uniform float center; varying vec2 eye;\n' +
        s.vertexShader.replace(
          '#include <morphtarget_vertex>',
          `#include <morphtarget_vertex>
 eye=vec2(transformed.x-center,transformed.y);`,
        );
      s.fragmentShader =
        'uniform vec3 pigment;uniform vec2 gaze;varying vec2 eye;\n' +
        s.fragmentShader
          .replace(
            '#include <color_fragment>',
            `
 #include <color_fragment>
 vec2 p=(eye-gaze)/6.05;
 float d=length(p),a=atan(p.y,p.x);
 float streaks=.17*sin(a*69.+d*4.)+.13*sin(116.*a+sin(28.*a))+.12*cos(43.*a);
 vec3 iris=mix(mix(pigment,vec3(.21,.155,.082),.47),pigment,smoothstep(.39,.63,d))*(1.+streaks-.48*p.y);
 iris=mix(iris,vec3(.009,.018,.023),smoothstep(.75,.98,d));
 iris=mix(vec3(.004,.003,.006),iris,smoothstep(.43,.48,d));
 diffuseColor.rgb*=mix(iris,vec3(.81,.73,.69),smoothstep(.97,1.025,d));
 `,
          )
          .replace(
            '#include <opaque_fragment>',
            `
 // Softbox highlights track the camera across the curved corneal normal.
 vec3 view=normalize(vViewPosition);
 vec3 reflected=reflect(-view,normal);
 vec3 key=mat3(viewMatrix)*normalize(vec3(-4.2,4.,4.));
 vec3 rim=mat3(viewMatrix)*normalize(vec3(3.,2.,-4.));
 float shine=pow(max(0.,dot(reflected,key)),145.);
 float fill=pow(max(0.,dot(reflected,rim)),68.);
 outgoingLight+=vec3(1.,.96,.91)*(.68*shine+.22*fill+.54*(1.-smoothstep(.06,.15,length(p-vec2(-.32,.24)))));
 #include <opaque_fragment>`,
          );
    };
    sheet(
      group,
      'Cornea',
      mat,
      (grid, s) =>
        grid(
          30,
          10,
          (x, v) => {
            const u = x * 2 - 1,
              arc = Math.max(0, 1 - u * u) ** 0.72;
            const [ex, y, z] = eyelid(u, s.blink || 0, v, face);
            const shade = (0.3 + 0.7 * arc) * (1 - 0.69 * v ** 2);
            const tear = clamp((-u - 0.76) * 5);
            return [
              side * ex,
              y,
              z + 1.49 * arc * 4 * v * (1 - v),
              shade,
              shade * (1 - 0.6 * tear),
              shade * (1 - 0.55 * tear),
            ];
          },
          side < 0,
        ),
      ['blink'],
    );
    drive.push((s) => gaze.set((s.eyes || 0) * 5 - side * 0.47, (s.lift || 0) * 3 + 0.38));
    if (lod < 2)
      sheet(
        group,
        'Lash line',
        lashes,
        (grid, s) => {
          const lid = (u, v) => {
            const arc = Math.max(0, 1 - u * u) ** 0.72;
            const [x, y, z] = eyelid(u, s.blink || 0, 1, face);
            return [side * x, y + v * 1.4 * arc, z + 0.27 + v * 1.06 * arc];
          };
          grid(26, 1, (x, v) => lid(x * 2 - 1, v), side < 0);
          for (let i = 0; i < (lod ? 22 : 55); i++) {
            let u = (i / (lod ? 22 : 55)) * 1.79 - 0.81;
            grid(1, 2, (x, v) => {
              const [a, b, c] = lid(u + (x - 0.5) * 0.028 * (1 - v), 0.27);
              return [
                a + side * (1.6 + u) * v,
                b + v * v * (3.3 - 1.44 * k + sin(i * 4.7)) - (s.blink || 0) * v * 3,
                c + v * (3.9 - 1.6 * k + u),
              ];
            });
          }
        },
        ['blink'],
      );
    surface.length = 0;
    sheet(
      group,
      'Brow',
      lashes,
      (grid, s) => {
        let index = 0;
        if (lod >= 2) {
          grid(32, 1, (t, v) => {
            const x = 11 - k + face.gap * 0.6 + t * (40 + 4 * k + face.width * 0.52);
            const y =
              15 -
              3.35 * k +
              face.browY +
              (4.6 - 2.4 * k + face.arch) * sin(t ** 1.4 * PI) -
              1.6 * t +
              (v - 0.5) * (4 + 1.4 * k) * face.thickness * (1 - 0.86 * t ** 3);
            const p = anchor(side * x, y, index++, s);
            return [p.x, p.y, p.z + 0.65, 0.95 + v * 0.45];
          });
          return;
        }
        for (let i = 0; i < 94; i += lod ? 2 : 1) {
          grid(4, 1, (u, v) => {
            const t = (i + u * 15) / 109;
            const x = 10 - k + face.gap * 0.6 + t * (42 + 4 * k + face.width * 0.52);
            const h = sin(i * 77.39) * 1.86 + cos(i * 3) * 0.46;
            const y =
              14.3 -
              3.35 * k +
              face.browY +
              (4.6 - 2.4 * k + face.arch) * sin(t * t ** 0.4 * PI) -
              1.6 * t +
              (h * (1 + 0.18 * k) * face.thickness +
                u * 1.25 +
                v * (1 + lod * 0.65) * (0.77 + 0.35 * k) * face.thickness) *
                (1 - t ** 3);
            const p = anchor(side * x, y, index++, s);
            return [p.x, p.y, p.z + 0.37 + 0.12 * sin(i), 1.36 + 0.67 * sin(i * 5)];
          });
        }
      },
      ['brow', 'tilt'],
    );
  }
  forehead.dispose();
  return (s) => drive.forEach((fn) => fn(s));
}
function mouth(group, face) {
  const k = face.build,
    drop = face.length * 0.44,
    depth = face.muzzle;
  const lod = group.userData.lod;
  if (lod === 3) return () => {};
  // Curve the dark backing into the dental arch so it cannot exit the cheek
  // at the sides of narrow jaws or underneath projecting lips.
  sheet(group, 'Palate', new T.MeshBasicMaterial({ color: 0x250e13, side: T.DoubleSide }), (grid) => {
    grid(16, 3, (u, v) => {
      const t = 2 * u - 1;
      return [t * 26, -83 - drop + 30 * v, -8 - 15 * t * t];
    });
  });
  const teeth = sheet(
    group,
    'Enamel',
    new T.MeshStandardMaterial({ color: 0xc3b29d, vertexColors: true }),
    (grid) => {
      for (let i = -4; i < 4; i++)
        grid(5, 3, (u, v) => {
          const t = (i + u) / 4;
          return [
            t * (20 + 1.5 * k + face.smileWidth * 0.4),
            -64.6 - 2 * k - drop + v * 10 + t * t + Math.abs(u - 0.5) ** 3 * 3,
            3.6 + depth - (10 + depth) * t * t - 0.32 * (2 * u - 1) ** 2,
            0.46 + 0.12 * sin(PI * u),
          ];
        });
    },
  );
  // The tongue rides the lower jaw during wide vowels.
  const tongue = new T.Mesh(
    new T.SphereGeometry(1, 12, 6),
    new T.MeshStandardMaterial({ color: 0x923d44, roughness: 0.47 }),
  );
  tongue.scale.set(16, 4.1, 6);
  group.add(tongue);
  return (s) => {
    tongue.visible = s.jaw > 0.28;
    tongue.position.set(0, -64 - 2 * k - drop - 9.6 * s.jaw + (s.tongue || 0) * 3, -5 + depth * 0.5);
    teeth.visible = (s.jaw > 0.08 || s.sneer > 0.18) && s.round < 1.16;
    teeth.position.y = 2.1 - (s.teeth || 0) * 1.7;
  };
}
function hair(group, face) {
  const hairMat = new T.MeshStandardMaterial({
    color: face.hair,
    roughness: 0.54,
    side: T.DoubleSide,
    vertexColors: true,
  });
  hairMat.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec2 strand;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nstrand=uv;');
    s.fragmentShader =
      'varying vec2 strand;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
 #include <color_fragment>
 float u=strand.x*42.+.78*sin(strand.y*7.);
 float fiber=sin(u)+sin(1.78*u)+sin(.56*u+.65*sin(strand.y*9.));
 diffuseColor.rgb*=1.+.15*fiber*clamp(1.-fwidth(u)*.21,0.,1.);
 `,
      );
  };
  const lod = group.userData.lod;
  const rand = randomStream(55);
  const cap = (a, t, lift) => {
    const f = cos(a),
      edge =
        -57 +
        115 * clamp((f + 0.53) * 0.72) ** 1.18 +
        29 * Math.exp(-((f - 0.09) ** 2) / 0.05) -
        9 * Math.exp(-((f - 0.67) ** 2) / 0.024) +
        6 * sin(3 * a) +
        2 * sin(9 * a);
    const y = mix(edge + face.hairline, 109, t);
    const [x, _, z] = skull(y, a, face);
    const h = 4 + lift + face.volume * t + face.wave * sin(8 * a + t * 5) * sin(PI * t);
    return [x + h * sin(a) * (1 - t ** 6), y + h * t, z + h * cos(a) * (1 - t ** 6)];
  };
  const mesh = sheet(group, 'Sweep', hairMat, (grid) => {
    grid(48, 16, (u, v) => [...cap(u * tau, v, 0), 0.37]);
    if (lod) return;
    for (let i = 0; i < 56; i++) {
      const a = (tau * i) / 56,
        b = 0.28 + rand() * 0.42,
        w = 0.081 + rand() * 0.042;
      const fringe = rand() * 1.7;
      grid(2, 14, (u, v) => {
        const t = v ** 0.78;
        const angle = a + (u - 0.5) * w + (1.5 + sin(a)) * 0.82 * t;
        const [x, y, z] = cap(
          angle,
          t,
          (0.32 + fringe * 0.35) * sin(PI * u) +
            (0.6 + 0.65 * sin(7 * a)) * sin(t * PI) -
            1.9 * clamp(2 * cos(angle) - 0.9) * (1 - t ** 2),
        );
        const tone = b * (0.81 + 0.19 * sin(PI * u)) * (0.72 + 0.28 * v);
        return [x, y - 2 * (1 - t) ** 8, z, tone, tone * 0.89, tone * 0.76];
      });
    }
  });
  if (lod === 3) return mesh;
  // Side part, temple wisps and loose strands. Layer tapered ribbons over the crown.
  const bang = hairMat.clone();
  bang.customProgramCacheKey = () => 'silk';
  bang.onBeforeCompile = (s) => {
    hairMat.onBeforeCompile(s);
    s.fragmentShader = s.fragmentShader
      .replace('strand.x*42.', 'strand.x*345.')
      .replace('*.21,', '*.046,')
      .replace('.15*fiber', '.21*fiber');
  };
  const comb = sheet(group, 'Fringe', bang, (grid) => {
    for (const side of [-1, 1]) {
      const fall = side < 0 ? 1 : 0.63;
      function curl(k, t, lift) {
        const a = mix(0.38 + 0.14 * k, side * (1.67 + k * 0.4), t);
        const v = clamp((0.17 + 0.4 * k) * sin(t * PI + 0.24) + 0.41 * k + 0.13 * t);
        const wave = sin(PI * t) ** 0.65;
        const rise =
          wave * (10.5 + lift + 0.76 * sin(k * 34) + 0.19 * sin(k * 96)) + 0.72 - 11.3 * k ** 6 - 4 * t ** 6;
        let [x, y, z] = cap(a, v, rise);
        const drop = fall * (1 - k) * wave ** 2 * 22;
        return [x, y - drop, z + drop * 0.19];
      }
      grid(42, 16, (k, t) => {
        const tone = (0.74 + 0.13 * sin(k * 34) + 0.06 * cos(k * 98)) * (0.33 + 0.58 * sin(PI * t) ** 0.6);
        return [...curl(k, t, 0), tone, tone * 0.94, tone * 0.83];
      });
      for (let i = 0; i < (lod ? 0 : 20); i++) {
        const k = rand() ** 2 * 0.92 - 0.027,
          lift = 0.3 + rand() * 0.9;
        grid(1, 16, (u, t) => {
          const tone = 0.6 + sin(5 * i) * 0.29;
          return [...curl(k + u * 0.005 * sin(PI * t), t, lift), tone, tone * 0.92, tone * 0.8];
        });
      }
    }
  });
  // Sweep from the temple, above the helix and into the nape.
  const temples = sheet(group, 'Temple sweep', bang, (grid) => {
    for (const side of [-1, 1]) {
      const lock = (k, t, lift) => {
        const a = side * mix(0.72 + 0.45 * k, 2.35 + 0.61 * k, t);
        const v = clamp((0.07 + 0.75 * k) * (1 - t ** 3) + 0.095 * t + 0.11 * sin(PI * t));
        const crest = sin(PI * t) ** 0.67;
        const height = crest * (6.3 + 1.24 * sin(19 * k) + 0.48 * cos(53 * k) + lift) - 2.3 - 4 * k ** 5;
        const [x, y, z] = cap(a, v, height);
        return [x, y - (1 - k) * 4.6 * crest, z];
      };
      grid(28, 14, (k, t) => {
        const c = (0.52 + 0.08 * sin(19 * k) + 0.073 * sin(46 * k)) * (0.7 + 0.3 * sin(PI * t));
        return [...lock(k, t, 0), c, c * 0.87, c * 0.73];
      });
      for (let i = 0; i < (lod ? 0 : 12); i++) {
        const k = rand() * 0.8 - 0.052,
          lift = 1 + rand() * 1.5;
        grid(1, 13, (u, t) => [...lock(k + 0.004 * u, t, lift), 0.68, 0.61, 0.55]);
      }
    }
  });
  mesh.add(comb, temples);
  mesh.scale.x = face.part;
  return mesh;
}
// Local coordinates follow the tilted ear. Positive x points toward the cheek.
function ear(group, skin, side, face) {
  const bell = (x) => Math.exp(-x * x);
  const attachX = section(-18, face)[0] - 3.2 + 1.6 * face.build;
  sheet(group, 'Pinna', skin, (grid) => {
    function local(x, y, height, light) {
      return [
        side * (attachX + face.ear * (height - 0.21 * x + 0.058 * y)),
        y * face.ear - 18,
        -81 - 4 * face.build + face.ear * (x - 0.18 * y),
        light,
        light * 0.79,
        light * 0.7,
      ];
    }
    grid(
      34,
      20,
      (u, v) => {
        const a = tau * u,
          t = PI * (v - 0.5),
          z = cos(a) * cos(t);
        const y = sin(t),
          x = sin(a) * cos(t);
        const w = 13.9 + 3.3 * y - 2 * bell((y + 0.56) / 0.25);
        const bowl = bell((x - 0.06) / 0.52) * bell((y + 0.09) / 0.41);
        const lobe = bell((y + 0.78) / 0.23);
        return local(
          x * w,
          y * 26.7,
          z * (z > 0 ? 9.2 - 5.6 * bowl + 4.0 * lobe : 8),
          0.72 - 0.46 * bowl + 0.24 * lobe,
        );
      },
      side > 0,
    );
    if (group.userData.lod >= 2) return;
    function fold(points, radius) {
      const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
      grid(
        points.length * 2,
        8,
        (u, v) => {
          const p = path.getPoint(u),
            dir = path.getTangent(u);
          const r = radius * (0.22 + 0.78 * clamp(6 * Math.min(u, 1 - u)));
          const cross = cos(tau * v) * r;
          return local(
            p.x - dir.y * cross,
            p.y + dir.x * cross,
            p.z + sin(tau * v) * r,
            0.69 + 0.24 * sin(tau * v),
          );
        },
        side < 0,
      );
    }
    fold(
      [
        [3, 5, 6],
        [8, 8, 7],
        [10, 16, 7],
        [6, 23, 6],
        [-2, 25, 6],
        [-10, 19, 6],
        [-13, 10, 6],
        [-12, -2, 6],
        [-9, -12, 6.5],
        [-5, -20, 4.45],
      ],
      2.36,
    );
    fold(
      [
        [3, -13, 5],
        [-3, -11, 7.6],
        [-6, -5, 9],
        [-7, 3, 9],
        [-6, 10, 9],
        [-4, 16, 7],
        [-1, 21, 6],
      ],
      1.92,
    );
    fold(
      [
        [-7, 3, 8],
        [-2, 8, 9],
        [5, 12, 7],
      ],
      1.62,
    );
    fold(
      [
        [10, 3, 5],
        [7, 0, 7],
        [6, -4, 7],
        [9, -7, 6],
      ],
      2.1,
    );
  });
}
export function portrait(root, id, bone, identity = 'hale', lod = 0) {
  let skeleton;
  const hide = [];
  root.traverse((n) => {
    if (!n.isMesh) return;
    if (n.material.name === 'cloth_gloves' || n.material.name === 'cloth_coverall') n.frustumCulled = false;
    if (n.material.name === 'skin_joints') {
      const p = n.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 1.49) p.setY(i, 1.49);
    }
    if (n.skeleton?.bones.includes(bone)) skeleton = n.skeleton;
    if (
      /^(skin_kit_[12]|skin_head|skin_neck|cloth_hair_short|cloth_headset|eye_|face_)/.test(n.material.name)
    )
      hide.push(n);
  });
  const attach = (bone, origin) => {
    const g = new T.Group();
    bone.add(g);
    g.matrixAutoUpdate = false;
    g.matrix
      .copy(skeleton.boneInverses[skeleton.bones.indexOf(bone)])
      .multiply(new T.Matrix4().makeTranslation(...origin))
      .scale(new T.Vector3(0.001, 0.001, 0.001));
    return g;
  };
  const group = attach(bone, [0, 1.668, 0.144]),
    neck = attach(root.getObjectByName('mixamorigNeck'), [0, 1.668, 0.144]);
  group.name = 'Relay head';
  root.getObjectByName('flight_collar').visible = false;
  const bust = buildFace(group, neck, identity, lod);
  root.userData.mode = (mode) => bust.mode(mode, mode !== 'clay' && !root.userData.shaved);
  const suit = attach(root.getObjectByName('mixamorigSpine2'), [0, 1.48, 0.035]);
  const textile = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.66, side: T.DoubleSide });
  sheet(suit, 'Pressure seal', textile, (grid) => {
    grid(56, 22, (u, v) => {
      const a = u * tau,
        r = 65 + 77 * (1 - v) ** 1.5 + 1.5 * cos(v * 14 * PI);
      const band = v > 0.84 && v < 0.94,
        edge = v > 0.96;
      return [
        r * sin(a),
        -41 + 104 * v,
        1.15 * r * cos(a),
        ...(band ? [0.9, 0.29, 0.043] : edge ? [0.22, 0.28, 0.32] : [0.024, 0.047, 0.079]),
      ];
    });
    grid(56, 16, (u, v) => {
      const a = u * tau,
        t = (v - 0.5) * PI,
        c = cos(t);
      return [
        c * 263 * sin(a),
        -70 + 111 * sin(t) - c * 39 * sin(a) ** 2,
        c * 130 * cos(a),
        ...(v > 0.61 && v < 0.72 ? [0.042, 0.089, 0.16] : [0.032, 0.067, 0.119]),
      ];
    });
  });
  return (s) => {
    for (const n of hide) n.visible = !s;
    group.visible = neck.visible = suit.visible = !!s;
    if (!s) return;
    bust.pose(
      root.userData.poseOverride || {
        ...s,
        brow: s.brow * 170,
        tilt: s.tilt * 122,
        smile: s.smile * 103,
      },
    );
  };
}

// Standalone millimetre bust for inspection, or two bone attachments in a scene.
export function buildFace(group, neck, identity, lod = 0) {
  if (!Number.isInteger(lod) || lod < 0 || lod > 3) throw RangeError('Face LOD must be 0–3');
  const face = preset(identity);
  group.userData.lod = neck.userData.lod = lod;
  const skin = skinMaterial(face);
  head(group, skin, face);
  const look = eyes(group, face),
    speak = mouth(group, face),
    groom = face.style === 'sweep' ? hair(group, face) : crop(group, face);
  for (const side of [-1, 1]) {
    ear(group, skin, side, face);
  }
  sheet(neck, 'Neck', skin, (grid) =>
    grid(40, 10, (u, v) => {
      const a = tau * u,
        r =
          40 +
          7 * face.build +
          face.neck +
          20 * (1 - v) ** 3 +
          5 * v ** 3 +
          2 * sin(v * PI) * cos(5 * a + 2 * v);
      return [
        sin(a) * r,
        -175 + 139 * v,
        -113 +
          v * 21 +
          cos(a) * r * 1.05 +
          face.underChin * clamp(cos(a)) ** 3 * 19 * Math.exp(-(((v - 0.52) / 0.134) ** 2)),
        0.72 - 0.38 * v,
        0.61 - 0.35 * v,
        0.57 - 0.34 * v,
      ];
    }),
  );
  const drivers = group.children.filter((o) => o.userData.drive);
  const clay = new T.MeshStandardMaterial({ color: 0xbab4aa, side: T.DoubleSide });
  const surfaces = [];
  for (const parent of [group, neck])
    parent.traverse((o) => {
      if (o.isMesh) surfaces.push([o, o.material]);
    });
  const wire = new T.MeshBasicMaterial({ color: 0xa7ceb9, wireframe: true });
  function mode(style, showHair = true, showBrows = true) {
    for (const [o, m] of surfaces) {
      o.material = style === 'clay' ? clay : style === 'wire' ? wire : m;
      if (o.name === 'Brow') o.visible = showBrows;
    }
    groom.visible = showHair;
  }
  function pose(weights) {
    for (const obj of drivers) {
      if (obj.name === 'Relay sculpt' || lod > 1) {
        obj.userData.drive(weights);
        continue;
      }
      const right = obj.geometry.attributes.position.getX(0) > 0;
      obj.userData.drive({
        ...weights,
        blink: (weights.blink || 0) + ((right ? weights.winkRight : weights.winkLeft) || 0),
        brow: (weights.brow || 0) + ((right ? weights.raiseRight : weights.raiseLeft) || 0),
      });
    }
    look(weights);
    speak(weights);
    skin.userData.motion?.set(Math.abs(weights.brow || 0), Math.abs(weights.smile || 0));
  }
  function dispose() {
    mode('color');
    const resources = new Set([wire, clay]);
    for (const parent of [group, neck])
      parent.traverse((o) => {
        if (o.isMesh) {
          resources.add(o.geometry);
          resources.add(o.material);
        }
      });
    for (const r of resources) r.dispose();
  }
  return { pose, mode, dispose };
}
