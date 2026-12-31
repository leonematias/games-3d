// Shared by the Node compiler and browser. Positions and normals are in world space.
import * as T from '../nuclear-tank-mobile/vendor/three.module.js';

const version=1, header=24, magic=0x31494247;
const count=size=>size.reduce((a,b)=>a*b,1);
function requireValid(ok,field){
  if(!ok)throw Error('Invalid lighting '+field);
}
const vec=(v,n=3)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
function dimensions(size,n){
  requireValid(vec(size,n)&&size.every(x=>Number.isInteger(x)&&x>0&&x<=8192),'dimensions');
}
function plane(p){
  dimensions(p.size,2);
  requireValid([p.origin,p.u,p.v].every(x=>vec(x)),'plane coordinates');
  const u=new T.Vector3(...p.u),v=new T.Vector3(...p.v);
  requireValid(u.length()>0&&v.length()>0&&Math.abs(u.dot(v))<1e-5*u.length()*v.length(),'plane axes');
}
function hash(bytes,h=2166136261){
  for(let i=0;i<bytes.length;i++)h=Math.imul(h^bytes[i],16777619);
  return h>>>0;
}

export function describe({inputs,bake}){
  const [pos,normal,indices,lights,dye]=inputs;
  const n=pos.length/3;
  requireValid(n>0&&Number.isInteger(n)&&normal.length===3*n&&dye.length===4*n&&
    indices.length>0&&indices.length%3===0&&lights.length%6===0,'geometry lengths');
  requireValid(indices instanceof Uint32Array&&indices.every(i=>i<n),'caster indices');
  const {sky=[0,0,0],colors=[[1,1,1]],emission={},samples=32,bounces=2,
    radius=1,range=12,offset=.006,sun,grid,cubes=[],resolution=64,maps=[]}=bake;
  const rgb=c=>vec(c)&&c.every(x=>x>=0);
  requireValid(rgb(sky)&&colors.every(rgb)&&Object.values(emission).every(rgb),'colours');
  requireValid(Number.isInteger(samples)&&samples>=4&&samples<=2048&&
    Number.isInteger(bounces)&&bounces>=0&&bounces<=8&&
    [radius,range,offset].every(x=>Number.isFinite(x)&&x>0),'trace settings');
  for(let i=0;i<lights.length;i+=6)requireValid(lights[i+3]>=0&&lights[i+4]>=0&&
    Number.isInteger(lights[i+5])&&colors[lights[i+5]],'lamp');
  if(sun){
    plane(sun);
    requireValid(vec(sun.direction)&&rgb(sun.color)&&sun.depth>0&&Number.isFinite(sun.depth)&&
      sun.filter instanceof Uint8Array&&sun.filter.length===count(sun.size)*3,'sun filter');
    const normal=new T.Vector3(...sun.u).cross(new T.Vector3(...sun.v)).normalize();
    requireValid(Math.abs(normal.dot(new T.Vector3(...sun.direction).normalize()))>.001,'sun direction');
  }
  if(grid){
    dimensions(grid.size,3);
    requireValid(vec(grid.origin)&&vec(grid.step)&&grid.step.every(x=>x>0),'grid');
  }
  dimensions([resolution],1);
  requireValid(cubes.every(c=>vec(c)),'probe positions');
  maps.forEach(m=>{
    plane(m);
    requireValid(vec(m.normal)&&Math.abs(Math.hypot(...m.normal)-1)<1e-5,'map normal');
  });
  const settings={sky,colors,emission,samples,bounces,radius,range,offset,
    sun:sun&&{...sun,filter:undefined},grid,cubes,resolution,maps};
  let signature=hash(new TextEncoder().encode(JSON.stringify(settings)));
  for(const a of inputs){
    requireValid(a===indices||a instanceof Float32Array&&a.every(Number.isFinite),'mesh values');
    // Equivalent geometry can differ by a few ulps across JS engines.
    if(a===indices)signature=hash(new Uint8Array(a.buffer,a.byteOffset,a.byteLength),signature);
    else for(let i=0;i<a.length;i++)signature=Math.imul(signature^Math.round(a[i]*10000),16777619)>>>0;
  }
  if(sun)signature=hash(sun.filter,signature);
  const receivers=n+maps.reduce((a,m)=>a+count(m.size),0);
  const bytes=16*receivers+(sun?2*count(sun.size):0)+4*(grid?count(grid.size):0)+24*cubes.length*resolution**2;
  requireValid(bytes<512*1024*1024,'output size');
  return {n,receivers,signature,bytes,settings};
}

export function pack(desc,bytes){
  requireValid(bytes.length===desc.bytes,'trace length');
  const out=new Uint8Array(header+bytes.length);
  const view=new DataView(out.buffer);
  [magic,version,desc.signature,desc.n,desc.bytes,hash(bytes)].forEach((v,i)=>view.setUint32(i*4,v,true));
  out.set(bytes,header);
  return out;
}

export function unpack(layout,buffer){
  const {n,signature,bytes,settings:s}=describe(layout);
  const view=new DataView(buffer);
  if(buffer.byteLength!==header+bytes||[magic,version,signature,n,bytes].some((v,i)=>view.getUint32(i*4,true)!==v))
    throw Error('Stale lighting or incompatible format. Rebuild the scene bake.');
  if(view.getUint32(20,true)!==hash(new Uint8Array(buffer,header)))throw Error('Corrupt lighting payload');
  let cursor=header;
  function take(size){
    const a=new Uint8Array(buffer,cursor,size);
    cursor+=size;
    return a;
  }
  const vertices=take(n*16);
  const maps=s.maps.map(m=>take(count(m.size)*16));
  const depth=s.sun&&take(count(s.sun.size)*2);
  const grid=s.grid&&take(count(s.grid.size)*4);
  const cubes=s.cubes.map(()=>Array.from({length:6},()=>take(4*s.resolution**2)));
  return {vertices,maps,depth,grid,cubes,settings:s};
}

export const channels=['sky','lamps','sun','first','later'];
export const bakedVertex=`
  attribute vec3 bakeSky,bakeLamps,bakeSun,bakeFirst,bakeLater;
  attribute float bakeAccess;
  vec3 energyOf(vec3 encoded){return 8.0*encoded*encoded;}
`;
export function attach(layout,buffer){
  const data=unpack(layout,buffer),s=data.settings;
  const attr=new T.InterleavedBuffer(data.vertices,16);
  channels.forEach((name,i)=>layout.g.setAttribute('bake'+name[0].toUpperCase()+name.slice(1),
    new T.InterleavedBufferAttribute(attr,3,i*3,true)));
  layout.g.setAttribute('bakeAccess',new T.InterleavedBufferAttribute(attr,1,15,true));
  function texture(a,size,format=T.RGBAFormat,linear=false){
    const t=new T.DataTexture(a,...size,format);
    if(linear)t.minFilter=t.magFilter=T.LinearFilter;
    t.needsUpdate=true;
    return t;
  }
  const cubes=data.cubes.map(faces=>{
    const t=new T.CubeTexture(faces.map(a=>texture(a,[s.resolution,s.resolution])));
    t.needsUpdate=true;
    return t;
  });
  let grid,depth,filter;
  if(s.grid){
    grid=new T.Data3DTexture(data.grid,...s.grid.size);
    grid.format=T.RGBAFormat;
    grid.minFilter=grid.magFilter=T.LinearFilter;
    grid.needsUpdate=true;
  }
  if(s.sun){
    depth=texture(data.depth,s.sun.size,T.RGFormat);
    const src=layout.bake.sun.filter,rgba=new Uint8Array(src.length/3*4);
    for(let i=0,j=0;i<src.length;i+=3,j+=4){
      rgba[j]=src[i];rgba[j+1]=src[i+1];rgba[j+2]=src[i+2];rgba[j+3]=255;
    }
    filter=texture(rgba,s.sun.size,T.RGBAFormat,true);
  }
  // Request only the layers a particular material needs.
  function mapTexture(index,channel){
    const src=data.maps[index],off=channels.indexOf(channel)*3;
    requireValid(src&&off>=0,'map channel');
    const rgba=new Uint8Array(src.length/4);
    for(let i=0,j=0;i<src.length;i+=16,j+=4){
      for(let k=0;k<3;k++)rgba[j+k]=src[i+off+k];
      rgba[j+3]=src[i+15];
    }
    return texture(rgba,s.maps[index].size,T.RGBAFormat,true);
  }
  return {cubes,grid,depth,filter,mapTexture};
}

export async function loadBake(layout,url){
  const result=await fetch(url);
  if(!result.ok)throw Error('Lighting load failed '+result.status+' '+url);
  return attach(layout,await result.arrayBuffer());
}

// Use the same projection for surfaces, motes and volume samples.
export function solarUniforms({bake:{sun:s}},{depth,filter}){
  const vec=a=>new T.Vector3(...a),u=vec(s.u),v=vec(s.v),dir=vec(s.direction).normalize();
  const axis=u.clone().cross(v);
  return {
    solarDepth:{value:depth},solarFilter:{value:filter},solarOrigin:{value:vec(s.origin)},
    solarDir:{value:dir},solarColor:{value:vec(s.color)},solarRange:{value:s.depth},
    solarPlane:{value:axis.divideScalar(axis.dot(dir))},
    solarU:{value:u.divideScalar(u.lengthSq())},solarV:{value:v.divideScalar(v.lengthSq())}
  };
}
export const solarShader=`
uniform sampler2D solarDepth,solarFilter;
uniform vec3 solarOrigin,solarDir,solarColor,solarPlane,solarU,solarV;
uniform float solarRange;
vec3 filteredSun(vec3 p,float bias){
  float t=dot(solarOrigin-p,solarPlane);
  vec3 hit=p+solarDir*t-solarOrigin;
  vec2 uv=vec2(dot(hit,solarU),dot(hit,solarV));
  if(t<0. || t>=solarRange || any(lessThan(uv,vec2(0.))) || any(greaterThanEqual(uv,vec2(1.))))return vec3(0.);
  float limit=dot(texture2D(solarDepth,uv).rg,vec2(256.,1.))*solarRange/257.;
  return solarColor*texture2D(solarFilter,uv).rgb*step(t-bias,limit);
}
`;
