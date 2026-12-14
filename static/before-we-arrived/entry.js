import * as T from 'three';
import { cyl, group, model, lit, pi } from './model.js';

// Heat shield faces downrange. Stretch the luminous shock layer behind the rim.
export function entry(parent) {
  const shell = group(parent, 0, 0, 0);
  cyl(shell, 0xe0d8c9, 0, 0.39, 0, 0.78, 1.63, 'y', 1.91);
  cyl(shell, 0x71675f, 0, 1.31, 0, 0.76, 0.23);
  cyl(shell, 0x2a2422, 0, -0.51, 0, 1.94, 0.227, 'y', 1.724);
  cyl(shell, 0x43312e, 0, -0.726, 0, 1.724, 0.247, 'y', 0.56);
  for (let i = 0; i < 12; i++) {
    const a = group(shell, 0, 0, 0);
    a.rotation.y = (i * pi) / 6;
    cyl(a, 0x847b71, 1.35, 0.386, 0, 0.04, 1.95).rotation.z = 0.602;
  }
  const heat = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, intensity: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 st;uniform float clock,intensity;
      void main(){
        float f=st.y;
        float wave=.3*sin(136.*st.x+2.*sin(clock*3.+st.x*38.)+f*8.)+.17*sin(47.*f-clock*16.);
        vec3 plasma=mix(vec3(4.,2.,.62),vec3(1.5,.12,.017),smoothstep(.0,.22,f));
        gl_FragColor=vec4(plasma,intensity*pow(1.-f,4.)*(.72+wave*f*3.));
      }`,
  });
  model(shell, new T.CylinderGeometry(3.45, 1.981, 7, 96, 1, true), heat, 0, 2.97, 0);
  const shield = lit(0xff5624, 1);
  cyl(shell, shield, 0, -0.744, 0, 1.985, 0.39, 'y', 1.24);
  return (t, u) => {
    shell.visible = t >= 316 && t < 329;
    const n = Math.sin(pi * u);
    shell.position.set(-1.45 + u * 3, 0.76 - u * 1.39, -8.9 + 2.1 * n);
    shell.rotation.set(0.32, t * 0.26, 1.1, 'ZXY');
    heat.uniforms.clock.value = t;
    heat.uniforms.intensity.value = 0.25 + 0.75 * n;
    shield.color.set(0xff5726).multiplyScalar(0.36 + n * 4);
  };
}
