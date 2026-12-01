import * as T from 'three';
import {readCornerProfile} from './curb-support.js';
import {BLOCK, EDGE, ROAD, CURB_RETURN, coordinates} from './streets.js';

const size = BLOCK - 2 * ROAD;
const half = size / 2;
const walkHeight = .2325;
const gutterHeight = .012;
const radius = CURB_RETURN;
const run = 2.65;
const innerRadius = .6;

export function signalSetback(x,z,sx,sz) {
  // Keep the socket and its contact shadow behind the ramp's upper grade break.
  return Math.abs(x+sx*ROAD)<EDGE && Math.abs(z+sz*ROAD)<EDGE ? ROAD+3.4 : 9.65;
}

// A tile spans about 60 cm. Bake the truncated domes into a mipmapped surface
// so the warning strip keeps its muted ochre value as the pattern recedes.
function warningTile() {
  const size = 128, pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = ((x + .5) / size * 10 % 1) - .5;
    const dy = ((y + .5) / size * 10 % 1) - .5;
    const r = Math.hypot(dx, dy);
    let shade = 0;
    if (r < .26) shade = r < .14 ? 10 : 3 - (dx + dy) * 73;
    const edge = Math.min(x, y, size-1-x, size-1-y);
    const grain = ((Math.imul(x+11, 73856093) ^ Math.imul(y+5, 19349663)) >>> 0) % 11 - 5;
    const tone = shade + grain - (edge < 1 ? 36 : edge < 2 ? 13 : 0);
    const i = (y * size + x) * 4;
    pixels.set([161 + tone, 121 + tone, 73 + tone, 255], i);
  }
  const map = new T.DataTexture(pixels, size, size);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 8;
  map.needsUpdate = true;
  return new T.MeshLambertMaterial({map});
}

export function makeSidewalks(pavement,centerZ=0) {
  // Each cross section runs from the gutter to the level landing. Following a
  // second, smaller arc at the head of the ramp spreads the grade around the bend.
  const sections = [];
  function straight(along, back, y) {
    return {x:along, z:0, bx:back, bz:run, nx:0, nz:-1, y};
  }
  const toeEnd = 2.85, flareEnd = 4.4, toe = gutterHeight + .004;
  const arcSteps = 8, arcStep = Math.PI / (2 * arcSteps);
  sections.push(straight(half, half, walkHeight), straight(flareEnd, flareEnd, walkHeight),
    straight(toeEnd, run + innerRadius + .43, toe));
  for (let i = 0; i <= arcSteps; i++) {
    const a = i * arcStep, nx = -Math.sin(a), nz = -Math.cos(a);
    sections.push({x:radius*(1+nx), z:radius*(1+nz), nx, nz, y:toe,
      bx:run+innerRadius*(1+nx), bz:run+innerRadius*(1+nz)});
  }
  for (const s of sections.slice(0, 3).reverse()) {
    sections.push({x:s.z, z:s.x, bx:s.bz, bz:s.bx, nx:s.nz, nz:s.nx, y:s.y});
  }

  const positions = [], uvs = [], colors = [], indices = [[], []];
  const cement = new T.Color('#f9f7f5'), gutter = new T.Color('#cbc9c6'), white = new T.Color(1,1,1);
  const uvSpan = size - .25;
  function slope(s, fraction) {
    return [s.x + (s.bx-s.x)*fraction, s.y + (walkHeight-s.y)*fraction, s.z + (s.bz-s.z)*fraction];
  }
  function rim(s) {
    return [s.x, s.y - Math.min(.016, (s.y-gutterHeight)*.6), s.z];
  }
  function channel(s, width, height = gutterHeight) {
    return [s.x + width*s.nx, height, s.z + width*s.nz];
  }
  for (let corner = 0; corner < 4; corner++) {
    function vertex([x,y,z], color, uv) {
      x -= half; z -= half;
      for (let i = 0; i < corner; i++) [x,z] = [z,-x];
      positions.push(x,y,z);
      colors.push(color.r,color.g,color.b);
      // Keep the UVs of the old slab continuous over the entire block.
      uvs.push(...(uv || [.5+x/uvSpan, .5-z/uvSpan]));
      return positions.length / 3 - 1;
    }
    let distance = 0;
    const warningStart = half - toeEnd;
    const warningLength = 2*(toeEnd-radius) + 2*arcSteps*radius*Math.sin(arcStep/2);
    for (let i = 1; i < sections.length; i++) {
      const a = sections[i-1], b = sections[i];
      function strip(material, outer, inner, color, tex) {
        const p = [outer(a),outer(b),inner(b),inner(a)].map((v,j) => vertex(v, color, tex?.[j]));
        indices[material].push(p[0],p[1],p[3], p[1],p[2],p[3]);
      }
      const next = distance + Math.hypot(b.x-a.x,b.z-a.z);
      // Unroll the concrete along the return so the same aggregate and short
      // transverse joints continue through the channel, face and nosing.
      function concreteBand(outer, inner, color, widthA, widthB = widthA) {
        const u = distance/uvSpan, v = next/uvSpan, t = .08/uvSpan;
        strip(0, outer, inner, color, [[u,t],[v,t],[v,t+widthB/uvSpan],[u,t+widthA/uvSpan]]);
      }
      concreteBand(s => channel(s,.418,0), s => channel(s,.405), gutter, .018);
      concreteBand(s => channel(s,.405), s => channel(s,0), gutter, .405);
      concreteBand(s => channel(s,0), rim, cement, a.y-gutterHeight, b.y-gutterHeight);
      concreteBand(rim, s => slope(s,.045), cement, .12);
      if (a.y === toe && b.y === toe) {
        const u = 8 * (distance-warningStart) / warningLength;
        const v = 8 * (next-warningStart) / warningLength;
        strip(1, s => slope(s,.045), s => slope(s,.265), white, [[u,0],[v,0],[v,1],[u,1]]);
        strip(0, s => slope(s,.265), s => slope(s,1), white);
      } else {
        strip(0, s => slope(s,.045), s => slope(s,1), white);
      }
      indices[0].push(vertex(slope(a,1),white), vertex(slope(b,1),white), vertex([half,walkHeight,half],white));
      distance = next;
    }
  }
  readCornerProfile(positions,indices);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs,2));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices.flat());
  let start = 0;
  indices.forEach((group,i) => { geometry.addGroup(start,group.length,i); start += group.length; });
  geometry.computeVertexNormals();

  pavement.vertexColors = true;
  const materials = [pavement, warningTile()];
  const count = coordinates.length - 1;
  const mesh = new T.InstancedMesh(geometry, materials, count * count);
  mesh.name = 'Sidewalks and curb returns';
  const matrix = new T.Matrix4(),blocks=[];
  for (let i = 0; i < count; i++) for (let j = 0; j < count; j++) {
    const x=coordinates[i]+BLOCK/2,z=centerZ+coordinates[j]+BLOCK/2;
    mesh.setMatrixAt(i*count+j,matrix.makeTranslation(x,0,z));
    const limit=half+.6;
    blocks.push({matrix:matrix.clone(),box:new T.Box3(new T.Vector3(x-limit,-.1,z-limit),new T.Vector3(x+limit,.5,z+limit))});
  }
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const frustum=new T.Frustum(),view=new T.Matrix4();let previous=-1;
  function update(camera){
    if(!camera)return;
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    let mask=0;
    for(let i=0;i<blocks.length;i++)if(frustum.intersectsBox(blocks[i].box))mask|=1<<i;
    if(mask===previous)return;
    previous=mask;let visible=0;
    for(let i=0;i<blocks.length;i++)if(mask&(1<<i))mesh.setMatrixAt(visible++,blocks[i].matrix);
    mesh.count=visible;mesh.instanceMatrix.needsUpdate=true;
  }
  return {mesh,update};
}
