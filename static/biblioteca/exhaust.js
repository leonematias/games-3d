import * as T from 'three';
import { sides } from './kit.js';

// Three nested plasma shells per corner bell and one central jet.
// Keep the original cylinder profiles and pulse phases in one draw call.
export function exhaust(works, { blastTime, rise }) {
  const plasma = new T.ShaderMaterial({
    uniforms: { clock: blastTime, rise },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    vertexShader: `
      uniform float clock,rise;
      varying vec2 st;
      void main(){
        st=uv;
        float layer=float(gl_InstanceID%3);
        vec2 radii=gl_InstanceID==12 ? vec2(2.75,1.9) : vec2(3.45,2.04)-layer*vec2(1.42,.52);
        // Bound the original height-based extension during the climb to orbit.
        float reach=.2+smoothstep(9.,17.,clock)*23.+min(rise,164.)*.29;
        reach*=1.-.74*smoothstep(56.,68.,clock);
        vec3 p=position;
        p.xz*=mix(radii.x,radii.y,st.y);
        p.y*=reach*(1.+.057*sin(31.*clock+float(gl_InstanceID)));
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
      }`,
    fragmentShader: `uniform float clock;varying vec2 st;
      void main(){
        float f=st.y;
        float streak=.75+.18*sin(st.x*138.+sin(f*7.+clock*3.))+.12*sin(st.x*340.-clock*8.);
        float wave=sin(f*38.+clock*29.);
        gl_FragColor=vec4(mix(vec3(.018,.48,.91),vec3(.53,1.,.92),f),
          pow(f,1.9)*streak*(.31+.125*wave));
      }`,
  });
  const jets = new T.InstancedMesh(
    new T.CylinderGeometry(1, 1, 1, 32, 1, true).translate(0, -0.5, 0),
    plasma,
    13,
  );
  let i = 0;
  for (const x of sides)
    for (const z of sides) {
      const mouth = new T.Matrix4().makeTranslation(x * 14, -4.72, z * 8);
      for (let layer = 0; layer < 3; layer++) jets.setMatrixAt(i++, mouth);
    }
  jets.setMatrixAt(i, new T.Matrix4().makeTranslation(0, -4, 0));
  jets.frustumCulled = false;
  jets.renderOrder = 3;
  works.add(jets);
}
