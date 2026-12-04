import {inHeights,roadHeight} from './heights-road.js';
import * as T from 'three';
import {groundHeight} from './curb-support.js';
import {clamp} from './streets.js';

const capacity = 1024; // Pairs of independent tread segments.
const halfWidth = .116;
const lifetime = 30;

function rubberLoad(cab, input) {
  const sin = Math.sin(cab.yaw), cos = Math.cos(cab.yaw);
  const forward = cab.vx * sin - cab.vz * cos;
  const sideways = Math.abs(cab.vx * cos + cab.vz * sin);
  const speed = Math.hypot(forward, sideways);
  // During service braking the tire speed falls before the chassis catches up.
  const braking = input.brake && forward > 0
    ? clamp((forward - cab.speed - .28) / .9, 0, 1) * clamp((forward - 5) / 8, 0, 1)
    : 0;
  const slip = (sideways - Math.max(1.25, .092 * Math.abs(forward))) / 2.4;
  const locked = input.hand ? clamp((speed - 3.5) / 4, 0, 1) : 0;
  return clamp(Math.max(braking, slip, locked), 0, 1);
}

export function createSkidMarks(scene, axles) {
  const rear = axles.filter(p => p.z > 0);
  const geometry = new T.BufferGeometry();
  // The sign of the load attribute identifies the left/right tread edge.
  // Offset its magnitude by one so a faded-in endpoint still has a side.
  const stride = 6, verticesPerPair = 8;
  const data = new T.InterleavedBuffer(new Float32Array(capacity * verticesPerPair * stride), stride);
  data.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', new T.InterleavedBufferAttribute(data, 3, 0));
  const rubber = new T.InterleavedBufferAttribute(data, 3, 3);
  geometry.setAttribute('rubber', rubber);
  // Repeat only the indices. A live interval crossing the end of the vertex
  // pool still fits in one draw call, oldest to newest, without moving rubber.
  const indicesPerPair = 12;
  const indexCount = capacity * indicesPerPair;
  const indices = new Uint16Array(indexCount * 2);
  for (let i = 0; i < capacity * verticesPerPair; i += 4)
    indices.set([i, i+1, i+2, i+2, i+1, i+3], i / 4 * 6);
  indices.copyWithin(indexCount, 0, indexCount);
  geometry.setIndex(new T.BufferAttribute(indices, 1));
  const material = new T.ShaderMaterial({
    transparent:true, depthWrite:false, side:T.DoubleSide, forceSinglePass:true,
    uniforms:{now:{value:0}},
    vertexShader:`
      attribute vec3 rubber;
      varying vec4 tread;
      void main(){
        tread = vec4(sign(rubber.x), rubber.yz, abs(rubber.x) - 1.);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader:`
      uniform float now;
      varying vec4 tread;
      void main(){
        float edge = 1. - smoothstep(.68, 1., abs(tread.x));
        float grooves = .87 - .13 * cos(15.7 * tread.x + .23 * sin(tread.y * 5.));
        float wear = .94 + .06 * sin(31. * tread.y + 4. * tread.x);
        float fade = 1. - smoothstep(5., ${lifetime.toFixed(1)}, now - tread.z);
        gl_FragColor = vec4(.005, .004, .003, edge * grooves * wear * tread.w * fade * .72);
        #include <colorspace_fragment>
      }`
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = 'Taxi skid marks';
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);

  const section = () => new Float32Array(rear.length * 2 * stride);
  const previous = section(), next = section();
  const pair = rear.map((_, i) => ({
    from: previous.subarray(i * 2 * stride, (i + 1) * 2 * stride),
    to: next.subarray(i * 2 * stride, (i + 1) * 2 * stride)
  }));
  let oldest, count, connected, lastX, lastZ, anchorX, anchorZ, length;

  function updateDrawRange() {
    geometry.setDrawRange(oldest * indicesPerPair, count * indicesPerPair);
    mesh.visible = count > 0;
  }

  function clear() {
    oldest = count = 0;
    connected = false;
    updateDrawRange();
  }
  clear();

  function update(cab, input, time, fromX, fromZ) {
    material.uniforms.now.value = time;
    // Vertex 2 is the newer end of the first tire. Retire the pair only
    // when even that end has reached zero alpha on the shader's clock.
    const cutoff = Math.fround(time) - lifetime;
    const previousCount = count;
    while (count && rubber.getZ(oldest * verticesPerPair + 2) <= cutoff) {
      oldest = (oldest + 1) % capacity;
      count--;
    }
    if (count !== previousCount) updateDrawRange();
    if (fromX !== lastX || fromZ !== lastZ) connected = false;
    lastX = cab.x;
    lastZ = cab.z;
    if(cab.lift){connected=false;return;}
    const load = rubberLoad(cab, input);
    if (load < .06 || Math.hypot(cab.x - fromX, cab.z - fromZ) > .85) {
      connected = false;
      return;
    }
    const distance = connected ? Math.hypot(cab.x - anchorX, cab.z - anchorZ) : 0;
    if (connected && distance < .32) return;
    length = connected ? length + distance : 0;
    const cos = Math.cos(cab.yaw), sin = Math.sin(cab.yaw);
    for (let wheel = 0; wheel < rear.length; wheel++) {
      const pivot = rear[wheel];
      for (let side = 0; side < 2; side++) {
        const u = side * 2 - 1;
        const x = cab.x + (pivot.x + u * halfWidth) * cos - pivot.z * sin;
        const z = cab.z + (pivot.x + u * halfWidth) * sin + pivot.z * cos;
        const ground = inHeights(x,z)?roadHeight(x,z,cab.y):groundHeight(x,z);
        const offset = (wheel * 2 + side) * stride;
        next[offset] = x;
        next[offset+1] = Math.max(.032, ground + .005);
        next[offset+2] = z;
        next[offset+3] = u * (1 + (connected ? load : 0));
        next[offset+4] = length;
        next[offset+5] = time;
      }
    }
    if (connected) {
      const slot = (oldest + count) % capacity;
      const start = slot * verticesPerPair * stride;
      for (let w = 0; w < rear.length; w++) {
        const {from, to} = pair[w], offset = start + w * 4 * stride;
        data.array.set(from, offset);
        data.array.set(to, offset + 2 * stride);
        // Omit just this tire's segment if it crosses a vertical curb face.
        const high = Math.max(from[1], from[stride+1], to[1], to[stride+1]);
        const low = Math.min(from[1], from[stride+1], to[1], to[stride+1]);
        if (high - low > .085) {
          for (let v = 0; v < 4; v++) {
            const edge = offset + v * stride + 3;
            data.array[edge] = Math.sign(data.array[edge]);
          }
        }
      }
      // Accumulate the dirty range across physics ticks until Three uploads it.
      const end = start + verticesPerPair * stride;
      const range = data.updateRange;
      const first = range.count > 0 ? Math.min(start, range.offset) : start;
      range.count = Math.max(end, range.count > 0 ? range.offset + range.count : end) - first;
      range.offset = first;
      data.needsUpdate = true;
      if (count === capacity) oldest = (oldest + 1) % capacity;
      else count++;
      updateDrawRange();
    }
    previous.set(next);
    anchorX = cab.x;
    anchorZ = cab.z;
    connected = true;
  }
  return {update, clear, disconnect(){ connected = false; }};
}
