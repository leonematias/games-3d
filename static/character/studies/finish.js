import { shadeEye } from '../../solar-system/long-night/dialogue-face.js';

// Continue the portrait outside the camera projection in local millimetres.
// The noise stays on the skin as the jaw and expressions move.
export function complexion(head, warrior, commander) {
  head.traverse((part) => {
    if (!warrior && !commander && part.name === 'Cornea') shadeEye(part.material);
    if (part.name !== 'Pinna') return;
    // The ear and neck share a material. Darken the ear roots locally.
    const { color, position } = part.geometry.attributes;
    for (let i = 0; i < color.count; i++) {
      const shade = 0.82 - 0.32 * Math.max(0, 1 - Math.abs(position.getY(i) - 2) / 23);
      color.setXYZ(i, color.getX(i) * shade, color.getY(i) * shade * 1.09, color.getZ(i) * shade * 1.28);
    }
  });
  const m = head.getObjectByName('Relay sculpt').material;
  const compile = m.onBeforeCompile;
  m.roughness = warrior ? 0.62 : 0.59;
  m.customProgramCacheKey = () => 'field-portrait-' + warrior + commander;
  m.onBeforeCompile = (s) => {
    compile(s);
    s.vertexShader =
      'varying vec3 skinMM;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nskinMM=position;');
    s.fragmentShader =
      'varying vec3 skinMM;\n' +
      s.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
    #include <normal_fragment_maps>
    {
      vec3 mm=skinMM;
      float side=smoothstep(35.,68.,abs(mm.x));
      float fringe=10.*(1.-smoothstep(-48.,5.,mm.x));
      float contact=smoothstep(28.,58.,mm.y+side*27.+fringe);
      float cheek=exp(-pow(abs(mm.y+26.)/19.,2.))*smoothstep(14.,43.,abs(mm.x));
      diffuseColor.rgb*=vec3(.98,.99,1.025)*(1.-.55*contact)*(1.-.12*side);
      diffuseColor.rgb*=1.+cheek*vec3(.065,-.037,-.048);
      vec2 uvGrain=vec2(mm.x-sign(mm.x)*mm.z*.53,mm.y)*1.55;
      vec2 cell=floor(uvGrain);
      float grain=fract(52.982*fract(dot(cell,vec2(.06711,.005837))))-.5;
      grain*=1.-smoothstep(.65,1.8,length(fwidth(uvGrain)));
      ${
        warrior
          ? `
      float jawline=-68.+side*46.+mm.z*.12;
      float beard=(1.-smoothstep(jawline-8.,jawline+9.,mm.y))*smoothstep(14.,45.,abs(mm.x));
      float temple=smoothstep(51.,69.,abs(mm.x)) * smoothstep(-32.,-6.,mm.y) * (1.-smoothstep(-52.,-24.,mm.z));
      diffuseColor.rgb*=mix(vec3(.94,.97,1.03),vec3(.52,.58,.66)+grain*.68,beard);
      diffuseColor.rgb*=1.-temple*(.8+.28*grain);
      `
          : commander
            ? `diffuseColor.rgb*=vec3(.96,1.,1.05);`
            : `
      float detail=albedo.g-texture2D(portraitMap,samplePoint.xy,2.8).g;
      diffuseColor.rgb*=clamp(1.+detail*.88+grain*.095,.77,1.18);
      normal=normalize(normal-vec3(dFdx(detail),dFdy(detail),0.)*.73);
      `
      }
    }
    `,
      );
  };
}
