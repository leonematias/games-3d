import * as T from 'three';
import { faces } from '../../relay/faces.js';
import { eyelid } from '../../relay/sculpt.js';

// Facial measurements in the portrait rig's local millimetre frame.
export const identity = {
  ...faces.hale,
  skin: 0xd39c79,
  iris: 0x7f8e94,
  hair: 0x3b241c,
  brows: 0x1b1110,
  jaw: 3.33,
  chin: 0.71,
  length: 2.84,
  reach: 1.12,
  cheek: 1.35,
  hollow: 0.11,
  width: 0.06,
  temple: 0.38,
  fullness: 0.081,
  brow: 0.24,
  bridge: 0.95,
  hump: 0.49,
  tip: 0.67,
  wings: 0.922,
  socket: -0.8,
  noseY: 1.26,
  slant: 0.92,
  gap: -1.09,
  aperture: 1.04,
  fold: 0.66,
  hood: 0.37,
  cornerLift: -2.94,
  lips: 1.21,
  smileWidth: -0.13,
  muzzle: 0.14,
  freckles: 0.43,
  hairline: 3,
  volume: 5,
  wave: 1.52,
  ear: 1.064,
};

const smooth = T.MathUtils.smoothstep;
const mix = T.MathUtils.lerp;

// Landmarks of the diffuse study. Retain the original eye openings. The lid
// edges sample skin above/below the lashes, so blinking never paints a second iris.
function portraitUV(x, y, z) {
  const a = Math.abs(x);
  const u = Math.max(-1, Math.min(1, (a - 30.25 - identity.gap) / 14.45));
  const arc = Math.sqrt(1 - u * u);
  const top = eyelid(u, 0, 1, identity)[1],
    bottom = eyelid(u, 0, 0, identity)[1];
  const upper = y > (top + bottom) / 2;
  const margin = upper ? top : bottom;
  const canthus = 584 - 7 * u;
  const edge = canthus + (upper ? -33 : 15) * arc - 3 * arc * u;
  const lid = (1 - smooth(Math.abs(y - margin), 0, 10)) * smooth(a, 11, 16) * (1 - smooth(a, 43, 49));
  const nose = Math.exp(-(((y + 40) / 14) ** 2));
  const lips = Math.exp(-(((y + 61.4) / 10) ** 2));
  const px = 642 + x * (4.637 - 0.23 * nose + 0.104 * lips);
  let py = 572 - y * 4.73;
  py += lips * 8 - 7 * nose;
  // Raise the inner brows a little for the relaxed, watchful expression.
  py += (5.3 + 5.7 * (1 - smooth(a, 14, 40))) * smooth(y, 3, 11) * (1 - smooth(y, 22, 33));
  py = mix(py, edge - (y - margin) * 4.46, lid);
  const contour = smooth(z, -62, -26) * (1 - smooth(a, 50, 64));
  const hairline = x < 0 ? 53 - 32 * smooth(a, 10, 53) : 62 - 24 * smooth(a, 32, 59);
  const fade = contour * (1 - smooth(y, hairline - 9, hairline)) * smooth(y, -104, -98);
  return [px / 1254, 1 - py / 1254, fade];
}

export function fitPortrait({ head, root }, texture) {
  // Soften the shadow under the chin as the neck meets the open collar.
  const neck = root.getObjectByName('Neck').geometry.attributes;
  for (let i = 0; i < neck.position.count; i++) {
    const y = neck.position.getY(i);
    const tone = 0.74 - 0.48 * smooth(y, -137, -83) - 0.31 * (1 - smooth(y, -174, -150));
    neck.color.setXYZ(i, tone, tone * 0.97, tone * 0.93);
  }
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const face = head.getObjectByName('Relay sculpt');
  const geo = face.geometry,
    p = geo.attributes.position;
  const portrait = new T.Float32BufferAttribute(new Float32Array(p.count * 3), 3);
  for (let i = 0; i < p.count; i++) portrait.setXYZ(i, ...portraitUV(p.getX(i), p.getY(i), p.getZ(i)));
  geo.setAttribute('portrait', portrait);
  // Ears and neck share the studio skin. Keep the facial texture local to this mesh.
  const skin = new T.MeshStandardMaterial({ roughness: 0.79, vertexColors: true, color: identity.skin });
  skin.customProgramCacheKey = () => 'captain-portrait';
  skin.onBeforeCompile = (s) => {
    s.uniforms.portraitMap = { value: texture };
    s.vertexShader =
      'attribute vec3 portrait; varying vec3 samplePoint;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nsamplePoint=portrait;');
    s.fragmentShader =
      'uniform sampler2D portraitMap; varying vec3 samplePoint;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    vec3 albedo=texture2D(portraitMap,samplePoint.xy).rgb;
    albedo=pow(albedo,vec3(.93))*vec3(1.06,1.023,1.014);
    diffuseColor.rgb=mix(diffuseColor.rgb,albedo*mix(vec3(1.),vColor.rgb,.052),samplePoint.z);
    // Contact shadow where the fringe curves over the forehead.
    vec2 mm=(samplePoint.xy-vec2(.512,.544))*vec2(270.,265.);
    float edge=mm.x<10. ? 60.-61.*smoothstep(-12.,66.,-mm.x) : 59.-39.*smoothstep(27.,64.,mm.x);
    diffuseColor.rgb*=1.-.38*smoothstep(edge-15.,edge+6.,mm.y)*smoothstep(.35,.65,samplePoint.y);
   `,
        )
        .replace(
          '#include <lights_fragment_end>',
          `
    #include <lights_fragment_end>
    // Retain the light color while rolling off hard highlights from deck lamps.
    vec3 light=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;
    vec3 level=light/max(diffuseColor.rgb,vec3(.002));
    reflectedLight.directDiffuse=light*(.91/(.83+.31*level))+.17*diffuseColor.rgb;
    reflectedLight.indirectDiffuse=vec3(0.);
   `,
        );
  };
  face.material = skin;
  // The brows are already in the portrait. Keep the modeled cornea and eyelashes.
  head.traverse((m) => {
    if (m.name === 'Brow') m.visible = false;
    if (m.name === 'Cornea') {
      const mat = m.material;
      mat.color.set(0xb5a9a6);
      mat.roughness = 0.39;
      // Occlusion from the upper lid follows the moving corneal surface.
      const { position, color } = m.geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        const distance = Math.abs(Math.abs(position.getX(i)) - (30.25 + identity.gap));
        const shade =
          (1 - 0.67 * smooth(position.getY(i), -1.74, 4.43)) * (1 - 0.56 * smooth(distance, 5, 14));
        color.setXYZ(i, color.getX(i) * shade, color.getY(i) * shade, color.getZ(i) * shade);
      }
    }
  });
}
