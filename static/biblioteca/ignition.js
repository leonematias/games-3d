import * as T from 'three';
import { builder, group, random, tau } from './kit.js';

// One draw per effect. The meshes only store seeds. Travel and lifetime are
// evaluated in the vertex shader so the phone never uploads a particle buffer.
function sheets(parent, uniforms, count, seed, vertex, fragment, additive = true) {
  const plane = new T.PlaneGeometry();
  const geo = new T.InstancedBufferGeometry();
  geo.index = plane.index;
  geo.attributes = plane.attributes;
  const data = [];
  for (let i = 0; i < count; i++) data.push(...seed(i));
  geo.setAttribute('seed', new T.InstancedBufferAttribute(new Float32Array(data), 4));
  geo.instanceCount = count;
  const mesh = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: additive ? T.AdditiveBlending : T.NormalBlending,
      vertexShader: `
    attribute vec4 seed;
    uniform float lift,launch;
    varying vec2 st;
    varying vec3 tint;
    vec2 radial(float a){return vec2(sin(a),cos(a));}
    vec3 foot(float i){vec2 p=20.*radial(1.047198+2.094395*i);return vec3(p.x,0.,p.y);}
    void main(){
      st=uv*2.-1.;
      ${vertex}
      gl_Position=projectionMatrix*v;
    }`,
      fragmentShader: `varying vec2 st;varying vec3 tint;uniform float launch;uniform sampler2D atlas;
      void main(){${fragment}}`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = additive ? 6 : 5;
  parent.add(mesh);
  return mesh;
}

export function ignition(scene, ship, park, atlas) {
  const clock = park.uniforms.launch;
  const uniforms = { ...park.uniforms, atlas: { value: atlas } };
  const rand = random(683);
  const pads = builder(scene, park.m);
  const hardware = builder(ship, park.m);
  const clamps = group(scene);
  const locks = builder(clamps, park.m);
  for (let j = 0; j < 3; j++) {
    const angle = ((j + 0.5) * tau) / 3;
    const x = 20 * Math.sin(angle),
      z = 20 * Math.cos(angle);
    pads.put('rod', 'metal', 0x283440, x, -0.09, z, 4.5, 0.51, 4.5);
    pads.put('ring', 'metal', 0xb57f4b, x, 0.19, z, 3.7, 2.5, 3.7);
    hardware.put('bell', 'metal', 0x282a39, x, -1.5, z, 2.85, 1.96, 2.85);
    for (let i = 0; i < 6; i++) {
      const d = 1.65 + i * 0.25;
      hardware.put(
        'rod',
        i === 2 || i === 5 ? 'lit' : 'metal',
        i === 2 || i === 5 ? 0x85ffff : 0x9f755c,
        x,
        -0.67 - i * 0.36,
        z,
        d,
        0.13,
        d,
      );
    }
    hardware.put('rod', 'lit', 0xeeffff, x, -2.5, z, 2.55, 0.1, 2.55);
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12,
        u = Math.sin(a),
        v = Math.cos(a);
      locks.box(
        'metal',
        i % 2 ? 0x445261 : 0xbd8750,
        x + u * 1.46,
        0.43,
        z + v * 1.46,
        0.55,
        0.78,
        0.52,
        0,
        a,
      );
      locks.box('lit', 0xff952e, x + u * 1.73, 0.59, z + v * 1.73, 0.38, 0.106, 0.04, 0, a);
      hardware.box('metal', 0x343942, x + u * 1.13, -1.46, z + v * 1.13, 0.15, 1.62, 0.22, -0.3, a);
    }
  }
  pads.flush();
  locks.flush();
  hardware.flush();

  // Axial plasma columns. Both the filament and shock cells travel out
  // of the nozzle. Clip to pool height during separation.
  const fire = group(ship);
  const nozzle = (i) => [i, 0, 0, 0];
  sheets(
    fire,
    uniforms,
    3,
    nozzle,
    `
    float len=24.+1.4*sin(launch*17.+seed.x*2.);
    float h=min(len,max(.001,lift-2.48));
    float y=(1.-uv.y)*h;
    vec4 v=modelViewMatrix*vec4(foot(seed.x)-vec3(0.,2.48+y,0.),1.);
    v.x+=st.x*4.6;
    st.y=y/len;tint=vec3(seed.x,0.,0.);
  `,
    `
    float t=st.y, phase=launch*15.-t*32.+tint.x*2.1;
    float x=st.x+.024*t*sin(phase*.6);
    vec2 p=vec2(x*.41,t*1.9-launch*1.35+tint.x*.2);
    float noise=texture2D(atlas,fract(p)).r;
    float cell=pow(.5+.5*cos(43.*sqrt(t+.08)-launch*2.),3.);
    float w=.274+.24*t+(.055+t*.29)*(noise-.45)+.015*cos(phase);
    float u=abs(x)/w;
    float fade=1.-smoothstep(.19,1.,t+.21*(noise-.45));
    float jet=exp(-u*u*1.5)*fade;
    float core=exp(-u*u*4.)*fade*fade;
    vec3 color=jet*vec3(.022,.46,1.75)+core*vec3(1.7,1.9,1.9)*(.58+cell);
    color+=vec3(.11,.09,.51)*exp(-u*u*.63)*fade;
    gl_FragColor=vec4(color*(.84+.38*noise),1.);
  `,
  );

  // Flare at each submerged socket follows its engine as it clears the surface.
  sheets(
    fire,
    uniforms,
    3,
    nozzle,
    `
    float power=smoothstep(.35+seed.x*.45,.75+seed.x*.45,launch);
    vec4 v=modelViewMatrix*vec4(foot(seed.x)+vec3(0.,max(.42-lift,-2.58),0.),1.);
    v.xy+=st*vec2(10.,6.)*(.96+.06*sin(23.*launch+seed.x));
    tint=vec3(power,0.,0.);
  `,
    `
    float r=length(st);
    float f=exp(-6.*r)+.26*exp(-32.*abs(st.y)-4.*abs(st.x));
    gl_FragColor=vec4(vec3(.24,.85,1.7)*f+vec3(1.3)*exp(-19.*r),tint.x);
  `,
  );

  const spray = group(scene);
  const seed = (i) => [i % 3, rand(), rand(), rand()];
  // A fast outward surge followed by slower, sunlit rolls of vapour.
  sheets(
    spray,
    uniforms,
    186,
    seed,
    `
    float t=launch-.4-.45*seed.x;
    float life=3.3+seed.z*2.8;
    float u=fract(t/life+seed.y);
    float born=t-u*life;
    float density=step(0.,born)*(1.-smoothstep(7.,11.,born));
    float a=seed.w*6.283185;
    float r=1.+(12.+11.*seed.z)*u*(1.7-.7*u);
    vec3 p=foot(seed.x);
    p.xz+=radial(a)*r;
    p.y=.42+u*(1.7+seed.z*4.);
    vec4 v=viewMatrix*vec4(p,1.);
    vec2 offset=st*(1.7+u*6.8)*vec2(1.36,1.);
    v.xy+=offset;
    float altitude=p.y+offset.y*viewMatrix[1].y;
    st=(uv*.984+.008+vec2(floor(2.*seed.y),floor(2.*seed.w)))*.5;
    tint=vec3(density*clamp(altitude*.58,0.,1.)*smoothstep(0.,.075,u)*(1.-smoothstep(.36,1.,u)),u,uv.y);
  `,
    `
    vec2 cloud=texture2D(atlas,st).rg;
    vec3 c=mix(vec3(.14,.2,.34),vec3(1.,.77,.61),cloud.r*(.5+.63*tint.z));
    c+=vec3(.04,.49,1.)*exp(-4.5*tint.y);
    gl_FragColor=vec4(c,cloud.g*.74*tint.x);
  `,
    false,
  );
  sheets(
    spray,
    uniforms,
    1600,
    seed,
    `
    float t=launch-.4-.45*seed.x;
    float life=.54+seed.z*1.86;
    float u=fract(t/life+seed.y);
    float born=t-life*u;
    float pressure=step(0.,born)*(1.-smoothstep(6.,10.,born));
    vec3 p=foot(seed.x);
    p.xz+=radial(seed.w*6.283185)*(1.4+u*life*6.);
    p.y=.11+4.9*u*(1.-u)*life*life;
    vec4 v=viewMatrix*vec4(p,1.);
    vec2 speed=(mat3(viewMatrix)*vec3(6.*sin(seed.w*6.283185),4.9*life*(1.-2.*u),6.*cos(seed.w*6.283185))).xy;
    vec2 crossAxis=vec2(speed.y,-speed.x);
    v.xy+=st.x*.036*crossAxis/max(.01,length(crossAxis))+st.y*speed*.026;
    tint=vec3(pressure*(1.-u),u,0.);
  `,
    `
    gl_FragColor=vec4(mix(vec3(.28,.8,1.),vec3(1.,.79,.5),tint.y),tint.x*max(0.,1.-dot(st,st)));
  `,
  );
  const drain = sheets(
    ship,
    uniforms,
    1060,
    seed,
    `
    float a=floor(seed.y*29.)*.21666+.075*seed.w;
    float u=fract(launch*.67+seed.z);
    float y=11.*u*u;
    float r=6.83+.42*seed.w+.75*u;
    vec4 v=modelViewMatrix*vec4(r*sin(a),-.16-y,r*cos(a),1.);
    v.xy+=st*vec2(.024+.04*seed.w,.19+u*.68);
    tint=vec3(smoothstep(y,y+.55,lift)*(1.-u*u),seed.w,0.);
  `,
    `
    gl_FragColor=vec4(.38,.74,1.,.66*tint.x*(1.-smoothstep(9.,13.,launch))*max(0.,1.-dot(st,st)));
  `,
  );
  // The curved reflection skin covers the parked and piloted exterior. From
  // inside, the gallery retains its individually modelled transparent panes.
  const reflections = new T.Mesh(
    new T.CylinderGeometry(14.89, 14.89, 4.61, 96, 1, true),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `varying vec3 n,p;varying vec2 v;
        void main(){
          n=mat3(modelMatrix)*normal;
          p=(modelMatrix*vec4(position,1.)).xyz;
          v=uv;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `varying vec3 n,p;varying vec2 v;
        uniform sampler2D sunset;uniform float night,launch;
        void main(){
          vec3 d=reflect(normalize(p-cameraPosition),normalize(n));
          vec2 uvSky=vec2(.5+atan(d.x,-d.z)/6.283185,sqrt(max(.0,.18+d.y*.38+v.y*.22)));
          vec3 c=texture2D(sunset,uvSky).rgb;
          c=c*c*(1.-.81*night)+vec3(.008,.042,.078);
          float window=floor(v.x*96.+.5);
          // Silver-blue panes reflect the park at grazing angles. The
          // front-sided cylinder leaves the player's view out unobstructed.
          float lamp=pow(max(0.,cos(6.283185*v.x*24.)),8.);
          if(launch<0.){
            float bay=floor(v.x*48.);
            float blinds=step(.63,fract(sin(bay*15.325)*31.));
            float slats=cos(v.x*6.283185*384.)*(1.-smoothstep(.00065,.002,fwidth(v.x)));
            vec3 sky=mix(vec3(.032,.059,.067),c*vec3(.32,.38,.41),.22+.48*v.y);
            float horizon=.37+.065*sin(v.x*76.)+.018*sin(v.x*240.);
            sky*=.63+.37*smoothstep(horizon-.024,horizon+.024,v.y);
            sky+=vec3(.10,.11,.097)*(.5+.5*cos(25.*bay))*smoothstep(.16,.21,v.y);
            sky+=vec3(.046,.061,.048)*step(.65,fract(v.x*48.))*blinds;
            sky+=vec3(.12,.095,.075)*step(.985,fract(v.x*96.))*(1.-smoothstep(.0001,.0008,fwidth(v.x)));
            sky+=vec3(.065,.085,.079)*blinds*(1.+.28*slats);
            sky*=.76+.24*smoothstep(.12,.25,v.y);
            sky+=night*vec3(.11,.25,.39)*(.25+lamp*.81);
            sky+=vec3(1.,.57,.26)*(.27+night*.62)*lamp*exp(-5.2*(1.-v.y));
            gl_FragColor=vec4(sky,1.);
            return;
          }
          c+=vec3(1.,.39,.09)*(.32+.21*cos(17.*window)+lamp*1.5)*exp(-3.2*(1.-v.y));
          c+=vec3(.04,.56,.97)*(.44+.37*sin(window*.19635+launch*3.))*exp(-10.*v.y);
          gl_FragColor=vec4(c,1.);
        }`,
    }),
  );
  reflections.position.y = 8.34;
  ship.add(reflections);
  const lights = group(ship);
  const strips = builder(lights, park.m);
  for (let i = 0; i < 96; i++) {
    const a = (tau * i) / 96;
    const x = Math.sin(a),
      z = Math.cos(a);
    strips.box('metal', 0x26344b, x * 15.01, 5.73, z * 15.01, 1, 0.32, 0.09, 0, a);
    strips.box('lit', i % 8 === 0 ? 0xffab4a : 0x62edff, x * 15.08, 5.73, z * 15.08, 0.84, 0.115, 0.07, 0, a);
    strips.box('metal', 0x584942, x * 15, 10.84, z * 15, 0.98, 0.29, 0.1, 0, a);
    if (i % 2 === 0) {
      strips.box('lit', 0xffc479, x * 15.08, 10.85, z * 15.08, 0.56, 0.108, 0.08, 0, a);
      strips.box('metal', 0x37445a, x * 6.63, -1.52, z * 6.63, 0.54, 1.76, 0.22, 0.21, a);
      strips.box('lit', 0x57deff, x * 6.74, -1.39, z * 6.74, 0.09, 1.12, 0.11, 0.21, a);
    }
  }
  strips.flush();
  sheets(
    lights,
    uniforms,
    96,
    (i) => [(i * tau) / 96, 0, 0, 0],
    `
    vec2 p=15.16*radial(seed.x);
    vec4 v=modelViewMatrix*vec4(p.x,5.74,p.y,1.);
    v.xy+=st*1.9;
    tint=vec3(.28+.34*pow(.5+.5*sin(8.*seed.x+launch*3.),4.),0.,0.);
  `,
    `
    gl_FragColor=vec4(.05,.58,1.,tint.x*exp(-4.5*length(st)));
  `,
  );
  return (t, lift, pilot) => {
    reflections.visible = pilot || t < 0;
    lights.visible = t >= 0;
    clock.value = t;
    clamps.position.y = -1.2 * T.MathUtils.smoothstep(t, 0.42, 2.23);
    clamps.visible = t < 2.23;
    fire.visible = t >= 0;
    spray.visible = t >= 0 && t < 19;
    drain.visible = lift > 0.12 && t < 13;
  };
}
