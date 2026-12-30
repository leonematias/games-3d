import * as T from 'three';
import { random, sides } from './kit.js';
import { mist } from './landscape.js';

// Sample the same polylines the map baker paints. A short chord across a
// corner smooths the steering and keeps long colectivos inside their lanes.
function lane(points, offset) {
  const path = new T.CurvePath();
  const vertices = points.map(([x, z]) => new T.Vector2(x, z));
  for (let i = 1; i < vertices.length; i++) path.add(new T.LineCurve(vertices[i - 1], vertices[i]));
  const length = Math.floor(path.getLength() / 4) * 4;
  const track = new Float32Array(length + 4);
  for (let i = 0; i <= length; i += 4) {
    const p = path.getPoint(Math.max(0, i - 5) / length);
    const q = path.getPoint(Math.min(length, i + 5) / length);
    const d = q.clone().sub(p).normalize();
    track.set([(p.x + q.x) / 2 - offset * d.y, (p.y + q.y) / 2 + offset * d.x, d.x, d.y], i);
  }
  return { track, length };
}

function fleet(routes) {
  const rng = random(849);
  const cars = [0xf5eee0, 0x94392c, 0xc6c4bf, 0x426690, 0x627477, 0xf4f1e9, 0x34333b];
  const buses = [0x278c85, 0xd34326, 0x348acf, 0x53793a];
  const vehicles = [];
  for (const [width, points] of routes) {
    for (const sign of sides) {
      const route = lane(sign > 0 ? points : points.slice().reverse(), width >= 15 ? 4.4 : width * 0.225);
      const speed = (width >= 11 ? 11 : 7) + rng() * 4;
      const count = Math.floor(route.length / (width >= 11 ? 34 : 65));
      for (let j = 0; j < count; j++) {
        const kind = width >= 11 && rng() < 0.16 ? 2 : rng() < 0.29 ? 1 : 0;
        const colors = kind === 2 ? buses : cars;
        const color = new T.Color(kind === 1 ? 0x16171e : colors[Math.floor(rng() * colors.length)]);
        vehicles.push({ route, speed, kind, color, start: ((j + 0.6 * rng()) * route.length) / count });
      }
    }
  }
  return vehicles;
}

const vehicleGLSL = `
  attribute vec4 pose, paint;
  uniform float night;
  varying vec3 tint;
  vec3 place(vec3 v){
    vec2 p=pose.xy+pose.zw*v.z+vec2(-pose.w,pose.z)*v.x;
    return vec3(p.x,v.y,p.y);
  }
`;

// Each body is three rings with a roof, a continuous window band and two
// light strips. All traffic shares one pose buffer and one draw per pass.
export function traffic(scene, routes, night) {
  const cars = fleet(routes);
  const attribute = () =>
    new T.InstancedBufferAttribute(new Float32Array(cars.length * 4), 4).setUsage(T.DynamicDrawUsage);
  const pose = attribute(),
    paint = attribute();
  function batch(vertices, material) {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    g.setAttribute('pose', pose);
    g.setAttribute('paint', paint);
    const mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({ uniforms: { night }, side: T.DoubleSide, ...material }),
    );
    mesh.frustumCulled = false;
    mesh.name = 'Palermo traffic';
    scene.add(mesh);
    return g;
  }
  const vertices = [];
  const quad = (a, b, c, d) => vertices.push(...a, ...b, ...c, ...c, ...d, ...a);
  const ring = (y) => [
    [-1, y, -1],
    [1, y, -1],
    [1, y, 1],
    [-1, y, 1],
  ];
  for (let i = 0; i < 2; i++) {
    const a = ring(i),
      b = ring(i + 1);
    for (let j = 0; j < 4; j++) quad(a[j], a[(j + 1) % 4], b[(j + 1) % 4], b[j]);
  }
  quad(...ring(2));
  const bodies = batch(vertices, {
    vertexShader: `
      ${vehicleGLSL}
      ${mist}
      varying vec3 local;
      varying float kind;
      void main(){
        kind=paint.w;
        float bus=step(1.5,kind);
        local=position;
        vec3 v=position*mix(vec3(1.08,.77,2.38),vec3(1.33,1.64,5.8),bus);
        if(position.y>1.5)v.xz*=mix(vec2(.82,.58),vec2(.98),bus);
        vec3 p=place(v);
        tint=air(paint.rgb*mix(vec3(1.16,.85,.66),vec3(.19,.25,.46),night),distance(cameraPosition,p));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 tint,local;
      varying float kind;
      uniform float night;
      void main(){
        vec3 c=tint;
        if(local.y>1.04 && local.y<1.92){
          c=vec3(.051,.088,.135);
          if(kind>1.5 && fract(local.z*4.)>.09)c+=vec3(.62,.34,.11)*(.27+night);
        }else if(local.y>=1.92){
          if(kind>.5 && kind<1.5)c=vec3(1.,.57,.015)*(1.-night*.39);
          if(kind>1.5)c=mix(vec3(.96,.89,.75),vec3(.32,.3,.33),night);
        }else if(abs(local.z)>.98 && local.y>.53){
          c=(local.z>0.?vec3(2.,1.76,1.24):vec3(1.,.025,.008))*(.7+night);
        }else if(kind>1.5 && local.y>.71)c=vec3(.9,.78,.59);
        gl_FragColor=vec4(c,1.);
      }`,
  });
  // Paint warm headlights and short red tail reflections on one quad.
  const lights = batch([-1, 0, -1, 1, 0, -1, 1, 0, 1, 1, 0, 1, -1, 0, 1, -1, 0, -1], {
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    forceSinglePass: true,
    vertexShader: `
      ${vehicleGLSL}
      varying vec3 lane;
      void main(){
        float l=mix(2.38,5.8,step(1.5,paint.w));
        lane=vec3(position.x*3.,position.z*(l+6.)+2.,l);
        vec3 p=place(vec3(lane.x,.19,lane.y));
        tint=vec3((.32+.68*night)*(1.-smoothstep(310.,630.,distance(cameraPosition,p))));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 tint;
      varying vec3 lane;
      void main(){
        bool front=lane.y>0.;
        vec2 d=vec2(lane.x,(abs(lane.y)-lane.z)*(front?.26:.73));
        float beam=max(0.,1.-dot(d,d)*.2);
        gl_FragColor=vec4(tint*(front?vec3(1.,.74,.37):vec3(.96,.04,.015)),beam*beam*.82);
      }`,
  });
  const frustum = new T.Frustum(),
    matrix = new T.Matrix4(),
    bounds = new T.Sphere(new T.Vector3(), 12);
  return (camera, time) => {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    let n = 0;
    for (const car of cars) {
      const { track, length } = car.route;
      const t = (car.start + time * car.speed) % length;
      const k = 4 * Math.floor(t / 4),
        f = (t - k) / 4;
      if (t < 5 || t > length - 5) continue;
      bounds.center.set(track[k], 1, track[k + 1]);
      if (camera.position.distanceToSquared(bounds.center) > 650 ** 2 || !frustum.intersectsSphere(bounds))
        continue;
      for (let i = 0; i < 4; i++) pose.array[4 * n + i] = (1 - f) * track[k + i] + f * track[k + 4 + i];
      paint.setXYZW(n++, car.color.r, car.color.g, car.color.b, car.kind);
    }
    bodies.instanceCount = lights.instanceCount = n;
    for (const data of [pose, paint]) {
      data.updateRange.count = 4 * n;
      data.needsUpdate = n > 0;
    }
  };
}
