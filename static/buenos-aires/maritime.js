import * as T from '/games-3d/static/nuclear-tank-mobile/vendor/three.module.js';
import { caravel } from '/games-3d/static/pinta-watch/world.js';
import { createWater } from '/games-3d/static/voyager/water.js';

export function convoyShip() {
  const { root, sails } = caravel(false),
    ship = new T.Group();
  root.scale.setScalar(0.46);
  root.position.y = 0.71;
  ship.add(root);
  ship.userData.sails = sails;
  return ship;
}
export function seaSurface() {
  const water = createWater({
    level: 0,
    size: 1300,
    segments: 116,
    speed: 0.62,
    waves: [
      [0.8, 0.6, 0.21, 16],
      [-0.87, 0.49, 0.12, 8],
      [0.22, 0.97, 0.065, 3.2],
      [0.92, -0.39, 0.04, 1.45],
    ],
    deep: '#244958',
    shallow: '#538c8c',
    sky: '#b8cbbe',
    lightDir: [-0.44, 0.23, -0.87],
    lightColor: '#efb577',
    opacity: 1,
    glint: 61,
    foam: 0.045,
    fog: { color: '#bcc6ae', near: 56, far: 290 },
  });
  // Shade the contact shadow and broken bow waves on the moving surface itself.
  water.uniforms.uBoat = { value: new T.Vector4(0, 0, 0, -1) };
  water.mesh.material.fragmentShader =
    'uniform vec4 uBoat;\n' +
    water.mesh.material.fragmentShader.replace(
      'gl_FragColor = vec4(col, uOpacity);',
      `
    vec2 delta = vWorldPos.xz - uBoat.xy;
    if (uBoat.w >= 0. && dot(delta,delta) < 240.) {
      float c = cos(uBoat.z), s = sin(uBoat.z);
      vec2 p = mat2(c,-s,s,c) * delta;
      col *= mix(.48,1.,smoothstep(.6,1.35,length(p/vec2(1.25,3.35))));
      float aft = max(0.,p.y+2.6);
      float ripple = sin(p.y*11.-uTime*8.+sin(p.x*19.));
      float edge = abs(p.x)-.35-.29*aft-.04*ripple;
      float foam = (1.-smoothstep(.02,.13+aft*.014,abs(edge))) * (.68+.32*ripple);
      foam *= smoothstep(0.,1.,aft)*(1.-smoothstep(4.,14.,aft))*smoothstep(1.,7.,uBoat.w);
      col = mix(col,vec3(.88,.93,.78),foam*.8);
    }
    gl_FragColor = vec4(col, uOpacity);
    #include <colorspace_fragment>`,
    );
  return water;
}
// A receding layer of cloud. Sample the same seeded field at smaller
// scales near the horizon, then light the density ridges from the left.
function riverClouds(ctx, w, h, random) {
  const lattice = Float32Array.from({ length: 128 * 128 }, random);
  function noise(x, y) {
    const u = Math.floor(x),
      v = Math.floor(y);
    const a = x - u,
      b = y - v,
      sx = a * a * (3 - 2 * a),
      sy = b * b * (3 - 2 * b);
    const i = ((v & 127) << 7) + (u & 127),
      j = ((v & 127) << 7) + ((u + 1) & 127);
    const top = lattice[i] * (1 - sx) + lattice[j] * sx;
    const bot = lattice[(i + 128) & 16383] * (1 - sx) + lattice[(j + 128) & 16383] * sx;
    return top * (1 - sy) + bot * sy;
  }
  const layer = document.createElement('canvas');
  layer.width = Math.min(1024, Math.ceil(w));
  layer.height = Math.ceil(h * 0.38);
  const pen = layer.getContext('2d'),
    img = pen.createImageData(layer.width, layer.height);
  const density = new Float32Array(layer.width * layer.height);
  for (let y = 0; y < layer.height; y++) {
    const depth = 1 / (0.47 - y / h);
    for (let x = 0; x < layer.width; x++) {
      let u = 7 + (((x / layer.width - 0.5) * w) / h) * depth * 1.33,
        v = 2.5 * depth,
        weight = 0.5,
        value = 0;
      for (let k = 0; k < 6; k++) {
        value += weight * noise(u, v);
        const nx = 1.61 * u - 1.23 * v;
        v = 1.23 * u + 1.61 * v;
        u = nx;
        weight *= 0.52;
      }
      const i = y * layer.width + x;
      density[i] = value;
      const up = density[Math.max(0, y - 3) * layer.width + Math.max(0, x - 4)];
      const light = T.MathUtils.clamp(0.75 + (value - up) * 3.5, 0, 1);
      const opacity =
        T.MathUtils.smoothstep(value, 0.53, 0.7) * (1 - T.MathUtils.smoothstep(y / h, 0.24, 0.375));
      img.data[i * 4] = 142 + 113 * light;
      img.data[i * 4 + 1] = 168 + 78 * light;
      img.data[i * 4 + 2] = 185 + 33 * light;
      img.data[i * 4 + 3] = opacity * 217;
    }
  }
  pen.putImageData(img, 0, 0);
  ctx.drawImage(layer, 0, 0, w, layer.height);
}

export function paintSky(canvas, scene, river = false, aspect = 2) {
  const storm = scene === 'squall',
    dawn = scene === 'freshes' || scene === 'end';
  const ctx = canvas.getContext('2d'),
    h = canvas.height,
    w = river ? h * aspect : canvas.width;
  // Project the fixed sky texture into the viewport without stretching the sun.
  ctx.save();
  ctx.scale(canvas.width / w, 1);
  const colors = storm
    ? ['#354d58', '#708580', '#a9a995']
    : dawn
      ? ['#587482', '#b7beb0', '#f3c58b']
      : ['#48788a', '#afc8be', '#eed7ab'];
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, colors[0]);
  if (river && !dawn) g.addColorStop(0.24, '#72abc5');
  g.addColorStop(river ? 0.34 : 0.48, colors[1]);
  g.addColorStop(river ? 0.42 : 0.72, colors[2]);
  g.addColorStop(1, colors[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  let seed = 397;
  const r = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  if (!storm) {
    const x = w * (river ? 0.34 : 0.27),
      y = h * (river ? 0.25 : 0.39);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, h * 0.36);
    glow.addColorStop(0, '#fff1bc');
    glow.addColorStop(river ? 0.042 : 0.07, '#ffe5a6');
    glow.addColorStop(river ? 0.064 : 0.09, '#fff0b095');
    glow.addColorStop(1, '#ffe4a500');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }
  if (river) {
    riverClouds(ctx, w, h, r);
    ctx.restore();
    return;
  }
  for (let j = 0; j < 21; j++) {
    const x = r() * w,
      y = h * (0.06 + r() * 0.39),
      size = 10 + r() * 45;
    for (let i = 0; i < 32; i++) {
      const dx = (r() - 0.5) * size * 4,
        dy = (r() - 0.5) * size * 0.3;
      ctx.fillStyle = storm
        ? 'rgba(49,62,65,.09)'
        : j % 3
          ? 'rgba(250,233,201,.105)'
          : 'rgba(95,130,129,.065)';
      ctx.beginPath();
      ctx.ellipse(x + dx, y + dy, size * (0.22 + r()), size * (0.05 + r() * 0.14), -0.04, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
