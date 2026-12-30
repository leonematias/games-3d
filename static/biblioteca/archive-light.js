import { chartVertex, chartFragment } from './indoor.js';
import * as T from 'three';

// Separate from exterior daylight. Approximate the strip reflections of a
// machine shop, two banks of tungsten lamps and the tall plasma source.
const surface = `
varying vec3 p,n,dye;
varying vec2 st;
uniform sampler2D img, ambient;
uniform vec3 walker;
uniform float ignition;
float hash(vec2 x){return fract(52.982*fract(dot(x,vec2(.06711,.00584))));}

void main(){
  vec3 N=normalize(n), V=normalize(cameraPosition-p);
  vec3 r=reflect(-V,N), q=p-vec3(-14.,22.,-15.59);
  vec3 a=abs(N), b=dye;
  vec2 uv=a.y>.5?q.xz:vec2(a.x>.5?q.z:q.x,q.y);
  float rough=texture2D(img,uv*vec2(.36,1.6)).r;
  float spec=.14;
  #ifdef TIMBER
    b*=.3+1.23*rough;
    b*=.82+.18*smoothstep(.0,.055,min(min(st.x,1.-st.x),min(st.y,1.-st.y)));
  #elif defined(BINDING)
    float t=min(st.x,1.-st.x), h=min(st.y,1.-st.y);
    float label=step(.58,st.y)*step(st.y,.77)*step(.14,t);
    b*=.85+.23*rough;
    b=mix(b,vec3(.79,.51,.23),.92*step(.044,h)*step(h,.074)+.86*step(.135,h)*step(h,.15));
    b=mix(b, vec3(.97,.71,.42),label*step(.57,fract(st.y*22.))*step(.23,hash(floor(st*vec2(15.,20.)))));
    b*=smoothstep(.0,.1,t)*.56+.44;
    b*=.57+.43*smoothstep(.0,.11,h);
  #elif defined(ALLOY)
    b*=.7+.39*rough+.08*hash(floor(uv*590.));
    spec=.95;
  #elif defined(PARQUET)
    vec2 tile=q.xz*vec2(4.4,1.14);
    tile.y+=.5*mod(floor(tile.x),2.);
    vec2 edges=min(fract(tile),1.-fract(tile));
    b*=(.54+.64*rough)*(.76+.42*hash(floor(tile)))*(.61+.39*smoothstep(.0,.022,min(edges.x,edges.y*4.)));
    spec=.34;
  #elif defined(CARPET)
    vec2 uvRug=abs(st-.5)*vec2(6.2,4.3);
    float edge=min(3.1-uvRug.x,2.15-uvRug.y);
    vec2 diamond=abs(fract(uvRug*3.)-.5);
    float x=diamond.x+diamond.y;
    b=mix(b,vec3(.18,.095,.077),1.-smoothstep(.21,.27,edge));
    b+=vec3(.55,.41,.19)*(step(abs(edge-.05),.014)+step(abs(edge-.26),.017)+
      step(abs(x-.34),.063)*(.26+.64*step(edge,.23))+step(x,.13)*.44);
    b*=.56+.35*rough+.27*hash(floor(uvRug*296.));
    spec=.018;
  #endif
  float side=abs(q.x);
  vec3 coil=vec3(-q.x,clamp(q.y,1.32,4.93)-q.y,-q.z);
  float d=max(.1,length(coil));
  vec3 cyan=vec3(.18,.72,1.)*(1.+ignition*1.55);
  vec3 light=vec3(.34,.32,.305)+.12*N.y+.081*N.z;
  light+=cyan*(.13+.88*max(0.,dot(N,coil/d)))/(1.+.54*d*d);
  // Warm, low reflected light off the reading desk and parquet.
  light+=vec3(.37,.282,.17)*(1.-smoothstep(1.15,2.,q.y));
  light+=vec3(.31,.24,.155)*smoothstep(4.82,5.44,q.y);
  vec3 hot=vec3(0.);
  vec3 warm=vec3(1.,.61,.235);
  // Symmetric pools on the catalogue and on the pilasters between book bays.
  vec3 lamp=vec3(sign(q.x)*1.47,1.412,2.76)-q;
  vec3 wall=vec3(sign(q.x)*3.96,3.09,clamp(floor((q.z+.26)/2.)*2.+.82,.82,4.82))-q;
  float l=length(lamp), w=length(wall);
  light+=warm*(.093+.87*max(dot(N,lamp/l),0.))/(.12+l*l*2.65);
  light+=warm*(.32+.74*max(dot(N,wall/w),0.))/(.32+w*w*1.47);
  hot+=warm*(pow(max(0.,dot(r,lamp/l)),22.)/(.13+l*l)+pow(max(0.,dot(r,wall/w)),22.)/(.22+w*w*.22));
  float glint=max(dot(r.xz,normalize(-q.xz)),0.);
  hot+=cyan*pow(glint,14.)/(1.+d*d*.35);
  float rim=1.-abs(dot(V,N));
  #ifdef ALLOY
    float strip=pow(max(0.,cos(atan(r.z,r.x)*6.+.24)),22.);
    float band=pow(max(0.,cos(r.y*15.+1.2)),18.);
    vec3 hue=mix(vec3(.45,.61,.72),vec3(.97,.53,.25),smoothstep(.4,1.,b.r-b.b+.47));
    hot+=hue*(.42*strip+.16*band+.09*r.y+.32*pow(rim,3.))*(.5+b.r*.65);
  #endif
  float ao=texture2D(ambient,p.xz/128.+.5).g;
  float shade=(1.-.91*ao*exp(-max(0.,q.y)*3.))*(1.-.34*smoothstep(4.1,4.7,side));
  #ifdef INDOOR
    vec3 diffuse=pow(diffuseEnergy(),vec3(1./2.2));
    diffuse+=ignition*vec3(.18,.72,1.)*(.17+max(0.,dot(N,coil/d)))/(1.+.54*d*d);
    vec3 color=b*diffuse+spec*hot*shade;
  #else
    vec3 color=(b*light+spec*hot)*shade;
  #endif
  #if defined(PARQUET)||defined(CARPET)
    vec2 offset=walker.xz-p.xz;
    color*=1.-.76*exp(-4.*dot(offset,offset));
  #endif
  gl_FragColor=vec4(pow(max(vec3(.003),color),vec3(2.2)),1.);
}`;

export function archiveMaterials(m, bake) {
  const out = { lit: m.lit };
  for (const name of ['timber', 'binding', 'alloy', 'parquet', 'carpet']) {
    out[name] = bake
      ? m.metal
      : new T.ShaderMaterial({
          uniforms: m.wood.uniforms,
          defines: { [name.toUpperCase()]: 1 },
          vertexShader: chartVertex + `
        varying vec3 p,n,dye;varying vec2 st;
        void main(){
          #ifdef INDOOR
            chart=chartUV();
          #endif
          mat4 model=modelMatrix*instanceMatrix;
          mat3 basis=mat3(model);
          n=normalize(basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]))));
          dye=pow(instanceColor,vec3(.4545));st=uv;
          p=(model*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
          fragmentShader: chartFragment + surface,
        });
  }
  return out;
}

// Translucent view cylinder around three twisting filaments. The radial
// coordinate is measured against the sightline, so the core stays centered
// as the camera orbits. Additive light stops at the opaque rings and braces.
export function plasma(parent, clock, intensity) {
  const uniforms = { clock, intensity };
  const chamber = new T.Mesh(
    new T.CylinderGeometry(0.584, 0.584, 3.55, 40, 1, true),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec3 local,eye;void main(){
      local=position;eye=cameraPosition-modelMatrix[3].xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
      fragmentShader: `varying vec3 local,eye;uniform float clock,intensity;
    void main(){
      vec3 v=normalize(eye-local);
      float x=dot(local.xz,normalize(vec2(v.z,-v.x)));
      float y=local.y-v.y*dot(local.xz,v.xz)/max(.18,dot(v.xz,v.xz));
      float time=clock*1.39+intensity*6.;
      float rim=abs(dot(normalize(local.xz),normalize(v.xz)));
      float glass=pow(1.-rim,2.)*.81+.17*pow(max(.0,cos(27.*x+.2)),34.);
      float beam=.095*exp(-3.*abs(x))+.011;
      for(int j=0;j<7;j++){
        float phase=float(j)*2.4+time*(.63+.055*float(j))+sin(9.*y+float(j)+time)*.27;
        float u=x-(.099+float(j)*.027)*sin(4.3*y+phase+sin(y*3.+phase)*.66)
            *(.78+.22*cos(y*5.))-.011*sin(37.*y+phase*4.)-.004*sin(85.*y+phase*6.);
        beam+=.98*exp(-143.*abs(u))+.109*exp(-19.*abs(u));
      }
      beam+=exp(-15.*abs(x))*(.11+intensity*.84);
      float cap=pow(abs(local.y)/1.78,10.);
      vec3 c=vec3(.028,.47,1.)*(beam+glass+cap*.52)+vec3(.89,.94,1.)*pow(max(.0,beam-.34),2.)*1.78;
      gl_FragColor=vec4(c*(1.+intensity*.83),1.);
    }`,
    }),
  );
  chamber.position.set(0, 3.031, -15.59);
  parent.add(chamber);
  // Camera-facing soft scatter for the chamber, desk and wall lights.
  const points = [];
  function glow(x, y, z, w, h, r, g, b) {
    points.push({ x, y, z, w, h, r, g, b });
  }
  glow(0, 3, -14.9, 5.4, 7.41, 0.009, 0.109, 0.229);
  for (const s of [-1, 1]) {
    glow(s * 1.47, 1.403, -12.7, 1.36, 1.08, 0.61, 0.31, 0.062);
    for (let i = 0; i < 3; i++) glow(s * 3.66, 3.1, -14.77 + i * 2, 1.66, 1.49, 0.94, 0.39, 0.036);
  }
  const halo = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec3 rgb; varying vec2 st;
      void main(){
        st=uv-.5;
        rgb=instanceColor;
        vec4 p=modelViewMatrix*instanceMatrix[3];
        p.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `varying vec3 rgb;varying vec2 st;uniform float intensity;
      void main(){
        float d=length(st);
        float k=max(.0,1.-d*2.);
        gl_FragColor=vec4(rgb*k*k*exp(-4.*d)*(1.+step(rgb.r,rgb.b)*intensity*2.),1.);
      }`,
    }),
    points.length,
  );
  points.forEach(({ x, y, z, w, h, r, g, b }, i) => {
    halo.setMatrixAt(i, new T.Matrix4().makeScale(w, h, 1).setPosition(x, y, z));
    halo.setColorAt(i, new T.Color(r, g, b));
  });
  halo.renderOrder = 3;
  parent.add(halo);

  // Sparks near the filament and suspended dust over the catalogue share one draw.
  const flecks = new T.BufferGeometry();
  const points3D = [];
  for (let i = 0; i < 480; i++) {
    const f = i < 265 ? 0.44 : 3.8;
    points3D.push(
      f * Math.sin(i * 674.2),
      (i * 0.618034) % 1,
      i < 265 ? 0.38 : 2.91 + 2.5 * Math.sin(i * 57.2),
    );
  }
  flecks.setAttribute('position', new T.Float32BufferAttribute(points3D, 3));
  const dust = new T.Points(
    flecks,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `uniform float clock,intensity;varying vec3 tint;
    void main(){
      vec3 p=position;
      bool ion=p.z<1.;
      float t=fract(p.y+clock*(ion?.21:.018)+intensity*(ion?.62:.0));
      p.x+=sin(clock*(ion?2.:.44)+p.y*771.)*(ion?.048:.19);
      p.y=ion?1.32+3.4*t:.66+4.55*t;
      tint=(ion?vec3(.27,.86,1.):vec3(.83,.55,.3)*.28)*sin(3.14159*t)*(1.+intensity);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      gl_PointSize=clamp((ion?11.:6.)/gl_Position.w,1.,3.);
    }`,
      fragmentShader: `varying vec3 tint;
    void main(){gl_FragColor=vec4(tint*(1.-smoothstep(.12,.49,length(gl_PointCoord-.5))),1.);}`,
    }),
  );
  dust.frustumCulled = false;
  dust.position.z = -15.59;
  parent.add(dust);
}
