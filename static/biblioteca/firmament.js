import * as T from 'three';
import { group, random } from './kit.js';
const { smoothstep: smooth } = T.MathUtils;

// The city uses metres. Above the first cloud bank the camera stays near the
// ships while a ray/sphere intersection gives Earth an independent depth scale.
function limb(scene, maps, km, time) {
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthWrite: false,
      uniforms: { tilt: { value: 0 }, km, time, day: { value: maps.day }, weather: { value: maps.clouds } },
      vertexShader: `
      varying vec3 ray;
      void main(){
        ray=vec3(position.xy/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.)*mat3(viewMatrix);
        gl_Position=vec4(position.xy,1.,1.);
      }`,
      fragmentShader: `
      varying vec3 ray;
      uniform float km,time,tilt;
      uniform sampler2D day,weather;
      float hash(vec2 p){
        vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float stars(vec2 p,float t){
        vec2 i=floor(p);
        vec2 q=fract(p)-.18-.64*vec2(hash(i+14.),hash(i-71.));
        return smoothstep(t,1.,hash(i))*exp(-dot(q,q)*135.);
      }
      void main(){
        vec3 d=normalize(ray);
        d.yz=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*d.yz;
        float high=smoothstep(12.,80.,km);
        float orbit=smoothstep(38.,150.,km);
        vec2 uv=vec2(atan(d.x,d.z),asin(clamp(d.y,-1.,1.)));
        // Increase visible curvature for the wide third-person lens.
        float radius=1.+km*(.00017+.00066*orbit);
        float angle=acos(1./radius);
        float edge=uv.y+angle;
        float air=exp(-abs(edge)*5.5);
        float az=.46+.0009*time;
        vec3 sun=vec3(sin(az)*cos(angle-.028),sin(.028-angle),cos(az)*cos(angle-.028));
        float r=length(d-sun);
        float belt=exp(-5.*abs(d.x*.48+d.y-d.z*.23));
        vec2 sky=uv*vec2(1.,1.13);
        float s=stars(sky*89.,.76)+.5*stars(sky*139.,.79)+stars(sky*42.,.93);
        vec3 space=vec3(.002,.004,.019)+vec3(.56,.75,1.)*(s*(.62+belt)+belt*.042*texture2D(weather,uv*.27).r);
        vec3 c=mix(mix(vec3(.04,.23,.56),vec3(.92,.54,.26),air),space,high);
        if(edge<0.){
          float dist=-radius*d.y-sqrt(max(0.,1.-radius*radius*(1.-d.y*d.y)));
          vec3 n=vec3(0.,radius,0.)+dist*d;
          n.yz=mat2(-.56,.8285,-.8285,-.56)*n.yz;
          vec2 st=vec2(.338+atan(n.x,n.z)/6.283185+.000085*time,.5+asin(clamp(n.y,-1.,1.))/3.14159);
          vec3 land=texture2D(day,st).rgb;
          float w=texture2D(weather,st).r;
          float detail=texture2D(weather,st*vec2(5.1,3.)).r;
          float small=texture2D(weather,st*vec2(13.,7.)+.06).r;
          float cloud=smoothstep(.16,.79,w*.73+detail*.41+small*.26+.33*(1.-high));
          float sg=texture2D(weather,st+vec2(.0016,-.0006)).r;
          vec3 ocean=mix(vec3(.008,.066,.17),land*vec3(.29,.54,.83),.72)*(1.-sg*.63);
          float glint=exp(-abs(uv.x-az)*10.+edge*3.);
          ocean+=vec3(.8,.44,.14)*glint;
          vec3 cover=mix(vec3(.42,.54,.74),vec3(.99,.92,.75),detail*.53+.47*glint);
          c=mix(ocean,cover,cloud);
          c=mix(c,vec3(.15,.45,.91),.53*exp(edge*5.));
        }
        c+=vec3(.03,.26,.83)*exp(-abs(edge)*36.);
        c+=vec3(.44,.74,1.)*exp(-abs(edge)*180.);
        c+=vec3(1.,.56,.22)*(.018/(.006+r)+.24*exp(-6.*r)+.59*exp(-abs(d.y-sun.y)*230.-4.*r));
        gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(2.2)),1.);
      }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 100;
  scene.add(sky);
  return sky;
}

function banks(scene, atlas) {
  const rand = random(5523);
  const geometry = new T.PlaneGeometry();
  const count = 148,
    data = [];
  for (let i = 0; i < count; i++) data.push(i % 4, rand());
  geometry.setAttribute('tile', new T.InstancedBufferAttribute(new Float32Array(data), 2));
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { atlas: { value: atlas }, fade: { value: 0 }, sun: { value: 0 }, flash: { value: 0 } },
    vertexShader: `
      attribute vec2 tile;
      varying vec2 st; varying float a;
      void main(){
        st=(uv*.986+.007+vec2(mod(tile.x,2.),floor(tile.x/2.)))*.5;
        vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);
        a=smoothstep(15.,110.,-v.z)*(.5+tile.y*.5);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      uniform float sun,fade,flash;
      varying vec2 st; varying float a;
      void main(){
        vec2 sampleRG=texture2D(atlas,st).rg;
        vec3 tint=mix(vec3(.08,.115,.21),vec3(1.,.82,.61),sun);
        vec3 col=mix(vec3(.038,.066,.145),tint,sqrt(sampleRG.x)) + flash*vec3(.52,.73,1.);
        gl_FragColor=vec4(col,a*sampleRG.y*fade);
      }`,
  });
  const field = new T.InstancedMesh(geometry, mat, count);
  field.frustumCulled = false;
  field.renderOrder = 2;
  scene.add(field);
  const cells = Array.from({ length: count }, () => ({
    p: new T.Vector3(rand() * 1600 - 800, 260 + rand() * 480, rand() * 1600 - 800),
    size: 160 + rand() * 390,
    spin: rand() - 0.5,
  }));
  const o = new T.Object3D(),
    v = new T.Vector3();
  return (km, cam, flash) => {
    field.visible = km < 31;
    if (!field.visible) return;
    mat.uniforms.fade.value = smooth(km, 0.13, 0.8) * (1 - smooth(km, 7, 24));
    mat.uniforms.sun.value = smooth(km, 2.5, 10);
    mat.uniforms.flash.value = flash;
    cam.getWorldDirection(v);
    for (const cell of cells) cell.depth = v.dot(cell.p) - v.dot(cam.position);
    cells.sort((a, b) => b.depth - a.depth);
    field.count = 0;
    for (const c of cells) {
      if (c.depth < 1) continue;
      o.position.copy(c.p);
      o.quaternion.copy(cam.quaternion);
      o.rotateZ(c.spin * 0.52);
      o.scale.set(c.size, c.size * 0.67, 1);
      o.updateMatrix();
      field.setMatrixAt(field.count++, o.matrix);
    }
    field.instanceMatrix.needsUpdate = true;
  };
}

function drift(gal) {
  const rand = random(225),
    shelf = group(gal.gallery);
  const pages = new T.BoxGeometry(0.25, 0.033, 0.33),
    cover = new T.BoxGeometry(0.264, 0.044, 0.34);
  const paper = new T.MeshStandardMaterial({ color: 0xffeac4 });
  const books = [];
  for (let i = 0; i < 15; i++) {
    const a = 0.67 + (i / 15) * 4.98,
      r = 11 + rand() * 2;
    const g = group(shelf, r * Math.sin(a), 0, r * Math.cos(a));
    if (i % 3) {
      const binding = new T.Mesh(
        cover,
        new T.MeshStandardMaterial({ color: [0x963928, 0x1a6961, 0xad803a, 0x3f526b][i % 4] }),
      );
      g.add(binding);
    }
    const page = new T.Mesh(pages, paper);
    page.position.x = 0.011;
    if (i % 3 === 0) page.scale.y = 0.06;
    g.add(page);
    books.push(g);
  }
  const projection = group(gal.gallery, -2.45, 7.91, 11.25);
  const beam = new T.Mesh(
    new T.ConeGeometry(1.04, 2.55, 36, 1, true),
    new T.MeshBasicMaterial({
      color: 0x79dfff,
      transparent: true,
      opacity: 0.135,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  beam.rotation.x = 2.42;
  beam.position.set(0, 0.91, -0.85);
  projection.add(beam);
  const map = group(projection, 0, 1.71, -1.89);
  const points = [
    [-0.22, 0.85],
    [0.25, -0.94],
    [-0.79, 0.06],
    [0.68, 0.25],
  ];
  for (const [x, y] of points) {
    const dot = new T.Mesh(new T.SphereGeometry(0.063, 10, 8), new T.MeshBasicMaterial({ color: 0xffdf8a }));
    dot.position.set(x, y, 0);
    map.add(dot);
  }
  map.add(
    new T.LineSegments(
      new T.BufferGeometry().setFromPoints(points.map(([x, y]) => new T.Vector3(x, y, 0))),
      new T.LineBasicMaterial({ color: 0x9ae7ff }),
    ),
  );
  return (t, on) => {
    books.forEach((b, i) => {
      b.position.y = 7.43 + 0.62 * Math.sin(t * 0.37 + i);
      b.rotation.set(0.21 * t + i, 1.25 * i + 0.11 * t, 0.16 * t);
    });
    projection.visible = on;
    map.rotation.y = 0.35 * Math.sin(t * 0.54);
  };
}

export function firmament(scene, gal, maps) {
  const altitude = { value: 0 },
    time = { value: 0 };
  const sky = limb(scene, maps, altitude, time);
  const clouds = banks(scene, maps.atlas);
  const books = drift(gal);
  // On the last projection connect the physical plate to a fifth light.
  const destination = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 st;void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 st;void main(){
      float r=length(st);
      float ray=exp(-abs(st.y)*190.-abs(st.x)*4.)+exp(-abs(st.x)*240.-abs(st.y)*7.);
      float glow=exp(-r*7.)+.022/(r+.002);
      gl_FragColor=vec4((glow*vec3(.43,.78,1.)+ray*vec3(1.3,.81,.45))*(1.-smoothstep(.76,1.,r)),1.);
    }`,
    }),
  );
  destination.renderOrder = 11;
  scene.add(destination);
  const path = group(gal.sky, 0, 5.4, -5.29);
  const stars = [
    [-0.22, 1.34],
    [0.36, -1.41],
    [-1.15, 0.06],
    [0.94, 0.42],
    [0.06, -0.08],
    [0.67, 1.54],
  ];
  const links = new T.LineSegments(
    new T.BufferGeometry().setFromPoints(stars.map(([x, y]) => new T.Vector3(x, y, 0))),
    new T.LineBasicMaterial({ color: 0x70dfff, transparent: true }),
  );
  path.add(links);
  const marker = group(scene);
  const ring = new T.Mesh(new T.TorusGeometry(27, 0.38, 6, 88), new T.MeshBasicMaterial({ color: 0xffc87b }));
  marker.add(ring);
  const halo = new T.Mesh(
    new T.RingGeometry(26.5, 32, 88),
    new T.MeshBasicMaterial({
      color: 0xffc977,
      transparent: true,
      opacity: 0.17,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  marker.add(halo);
  const flare = new T.Mesh(new T.OctahedronGeometry(3.6), new T.MeshBasicMaterial({ color: 0xfff5bc }));
  marker.add(flare);
  const veil = document.querySelector('#cloudVeil');
  return (cam, t, km, target, flash, projected, inside, ending) => {
    sky.material.uniforms.tilt.value = inside && ending < 0 ? 0.41 * smooth(km, 35, 150) : 0;
    time.value = t;
    altitude.value = km;
    sky.visible = km >= 1.5;
    marker.visible = !!target && !inside;
    if (marker.visible) {
      marker.position.copy(target);
      marker.quaternion.copy(cam.quaternion);
      flare.rotation.y = t;
      halo.scale.setScalar(1 + 0.045 * Math.sin(t * 3));
      marker.visible = marker.position.distanceTo(gal.ship.position) > 42;
    }
    clouds(km, cam, flash);
    books(t, projected);
    path.visible = projected;
    links.material.opacity = ending < 0 ? 0.43 : smooth(ending, 0, 1);
    destination.visible = ending >= 0;
    destination.material.depthTest = ending >= 5;
    if (ending >= 0) {
      destination.quaternion.copy(cam.quaternion);
      const size =
        ending < 5
          ? 3.6 * smooth(ending, 0.66, 2.8)
          : 380 * smooth(ending, 7, 11) + 590 * smooth(ending, 11.3, 13.8);
      destination.scale.setScalar(size);
      if (ending < 5) destination.position.copy(gal.ship.position).add(new T.Vector3(0.67, 15.54, -5.28));
      else {
        const angle = (Math.min(ending, 12.8) - 5) * 0.074;
        destination.position
          .copy(cam.position)
          .addScaledVector(new T.Vector3(Math.cos(angle), 0.22, Math.sin(angle)), 850);
      }
    }
    const density = smooth(km, 0.85, 1.48) * (1 - smooth(km, 1.53, 2.25));
    veil.style.opacity = Math.max(
      density,
      flash * 0.38,
      smooth(ending, 12.7, 13.8) * (1 - smooth(ending, 14.1, 15.1)),
    );
  };
}
