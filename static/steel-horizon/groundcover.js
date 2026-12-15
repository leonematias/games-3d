import * as T from 'three';
import {patchAt} from './terrain.js';

const {sin,cos,PI}=Math;
const cell=20,meadowRange=140,scrubRange=170;

// Bake light tips and shaded hearts into the flowers, grass and scrub.
function plantGeometry(kind){
  const positions=[],colors=[],tint=new T.Color();
  function vertex(x,y,z,color,light){
    positions.push(x,y,z);
    tint.setHex(color).multiplyScalar(light);
    colors.push(tint.r,tint.g,tint.b);
  }
  const shrub=kind==='scrub',flowers=kind==='flowers';
  // Three overlapping sprays of foliage give the scrub an irregular canopy.
  if(shrub)for(let i=0;i<3;i++){
    const x=.38*cos(2.4*i),z=.38*sin(2.4*i),h=[.71,.97,.59][i];
    const color=[0x558138,0x769739,0x4c8046][i];
    const rim=a=>vertex(x+.44*cos(a),h*.57,z+.44*sin(a),color,.33+.16*cos(a));
    for(let j=0;j<6;j++){
      const a=j*PI/3+i,b=a+PI/3;
      vertex(x*.65,-.09,z*.65,color,.09);rim(a);rim(b);
      rim(a);rim(b);vertex(x,h,z,color,.74);
      // Two-tone leaf pairs around each crown break up the outline from above.
      const leaf=[0x80a74c,0xacb850,0x71a454][j%3],u=cos(a),v=sin(a);
      const stem=()=>vertex(x+.18*u,h*.56,z+.18*v,leaf,.19);
      const tip=()=>vertex(x+.57*u,h*(.93+.19*sin(j*4+i)),z+.57*v,leaf,1);
      for(const s of [-1,1]){
        stem();tip();vertex(x+.41*u+s*.13*v,h*.83,z+.41*v-s*.13*u,leaf,.59+.25*s);
      }
    }
  }
  for(let i=0;i<12;i++){
    const a=i*2.4,u=cos(a),v=sin(a),t=(.37*i+.11*i*i+.34)%1;
    const h=shrub ? .46+.61*t : .33+.67*t,r=shrub?1.03-.38*t:.66-.5*t;
    const w=shrub ? .13 : .067,base=shrub ? .28 : .19;
    const color=shrub?[0x719448,0x9fac4a,0x639657][i%3]:[0xa6b952,0x879e43,0xc3c967][i%3];
    const left=()=>vertex(u*r*base-v*w,-.06,v*r*base+u*w,color,.12);
    const right=()=>vertex(u*r*base+v*w,-.06,v*r*base-u*w,color,.18);
    const tip=()=>vertex(u*r,h,v*r,color,1);
    if(i%4){
      left();right();tip();
    }else{
      const side=s=>vertex(u*r*.61-s*v*w,h*.75,v*r*.61+s*u*w,color,.55+.16*s);
      left();right();side(1);
      right();side(-1);side(1);
      side(1);side(-1);tip();
    }
  }
  if(flowers)for(let i=0;i<5;i++){
    const x=.39*cos(i*2.4),z=.39*sin(i*2.4),h=.82+.31*sin(i*4);
    vertex(x*.4,0,z*.4,0x546932,.4);
    vertex(x*.4+.04,0,z*.4+.04,0x546932,.5);
    vertex(x,h,z,0xc3cf7a,1);
    const petal=a=>vertex(x+.095*cos(a),h+.045,z+.095*sin(a),i%2?0xffefb4:0xffc242,1);
    for(let j=0;j<5;j++){
      vertex(x,h-.05,z,0xff9222,1);petal(j*2*PI/5);petal((j+1)*2*PI/5);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return geo;
}

// Bend the fern fronds over their roots and fan out the sedge. The cutout
// textures retain the fine divisions between leaves at walking height.
function foliage(kind){
  const fern=kind==='fern',positions=[],uvs=[],colors=[],indices=[];
  for(let i=0;i<(fern?8:3);i++){
    const a=fern?i*2.4:i*PI/3,u=cos(a),v=sin(a);
    const height=fern ? .56+.31*cos(i*4) : .81+.17*cos(i*3);
    const reach=fern ? .95-.23*height : .09;
    const width=fern ? .24 : .64;
    const start=positions.length/3;
    for(const t of fern?[0,.56,1]:[0,1]){
      const h=height*t+(fern?1.67*t*(1-t):0)-.05;
      for(const side of [-1,1]){
        const r=reach*t,across=side*width;
        positions.push(r*u-across*v,h,r*v+across*u);
        uvs.push((side+1)/2,t);
        const light=.3+1.3*t;
        colors.push(light,light,light);
      }
      const n=positions.length/3;
      if(n>start+2)indices.push(n-4,n-3,n-2,n-3,n-1,n-2);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  return geo;
}

export function groundCover(group,ground,clearance,tiles){
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  function batch(kind,capacity,range,height,width,map){
    const paint=map?new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.32,alphaToCoverage:true}):material;
    const mesh=new T.InstancedMesh(map?foliage(kind):plantGeometry(kind),paint,capacity);
    mesh.name='groundcover:'+kind;
    mesh.frustumCulled=false;
    mesh.visible=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.setColorAt(0,new T.Color());
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    group.add(mesh);
    return {mesh,range,height,width};
  }
  const grass=batch('grass',11000,meadowRange,.46,1.08);
  const flowers=batch('flowers',1000,meadowRange,.87,1.08);
  const scrub=batch('scrub',900,scrubRange,1.12,1.24);
  const sedge=batch('sedge',13500,meadowRange,.87,1.08,tiles.sedge);
  const fern=batch('fern',1500,meadowRange,.87,1.32,tiles.fern);
  const batches=[grass,flowers,scrub,sedge,fern];
  const {widthSegments:cols,heightSegments:rows}=ground.geometry.parameters;
  const pos=ground.geometry.attributes.position;
  const index=(x,z)=>(Math.floor(z/10)+rows/2)*(cols+1)+Math.floor(x/10)+cols/2;
  // Interpolate the actual terrain triangles, including the rolling road shoulders.
  function height(x,z){
    const n=index(x,z),u=x/10-Math.floor(x/10),v=z/10-Math.floor(z/10);
    if(u+v<1)return (1-u-v)*pos.getY(n)+u*pos.getY(n+1)+v*pos.getY(n+cols+1);
    return (u+v-1)*pos.getY(n+cols+2)+(1-v)*pos.getY(n+1)+(1-u)*pos.getY(n+cols+1);
  }
  function populate(x0,z0){
    let seed=Math.imul(x0+31,73856093)^Math.imul(z0-17,19349663);
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const plants=[];
    for(let i=0;i<790;i++){
      const x=x0+cell*rand(),z=z0+cell*rand(),y=height(x,z);
      if(y< -5||y>77)continue;
      const room=clearance(x,z);
      if(!room)continue;
      const patch=patchAt(x,z);
      if(rand()>Math.min(.98,(patch-.15)*1.86))continue;
      const pick=rand();
      const type=room===1&&pick<.012?scrub:room===1&&pick<.065&&patch>.52?fern:
        pick<.09&&patch>.6?flowers:pick<.48?grass:sedge;
      const dry=.5+.24*sin(x*.18-z*.15)+.24*cos(z*.32+x*.07);
      const color=new T.Color().setRGB(.42+.78*dry,.68+.27*rand(),.57+.38*(1-dry));
      if(type===sedge)color.setRGB(1.36+3.8*dry,2.58+.62*dry,1.72);
      if(type===fern)color.setRGB(1.28+dry,1.89,1.45);
      const size=(.36+.62*rand()+.35*patch)*room;
      const h=size*type.height*(1+.3*cos(x+z)),w=size*type.width;
      const bounds=new T.Sphere(new T.Vector3(x,y,z),Math.max(h,w)*1.55);
      // Taller plants emerge first. Vary the band without changing the seeded layout.
      const range=type.range*(.65+.35*Math.min(1,size*.77));
      plants.push({type,color,angle:rand()*PI*2,h,w,bounds,range});
    }
    return plants;
  }

  // Keep only a small moving window. Reject whole cells before growing any plants.
  const cache=new Map(),box=new T.Box3(),matrix=new T.Matrix4(),scale=new T.Vector3();
  const start=n=>Math.floor((n-scrubRange)/cell)*cell;
  return (camera,frustum)=>{
    const eye=camera.position;
    for(const {mesh} of batches)mesh.count=0;
    for(const [key,patch] of cache){
      if(Math.abs(patch.x-eye.x)>scrubRange+cell||Math.abs(patch.z-eye.z)>scrubRange+cell)cache.delete(key);
    }
    for(let z=start(eye.z);z<=eye.z+scrubRange;z+=cell)for(let x=start(eye.x);x<=eye.x+scrubRange;x+=cell){
      if(x< -cols*5||z< -rows*5||x+cell>cols*5||z+cell>rows*5)continue;
      const key=index(x,z);
      let low=Infinity,high=-Infinity;
      for(let j=0;j<=cell/10;j++)for(let i=0;i<=cell/10;i++){
        const y=pos.getY(key+j*(cols+1)+i);
        low=Math.min(low,y);high=Math.max(high,y);
      }
      if(high< -5||low>77)continue;
      box.min.set(x,low,z);box.max.set(x+cell,high,z+cell);
      if(box.distanceToPoint(eye)>scrubRange||!frustum.intersectsBox(box.expandByScalar(4)))continue;
      if(!cache.has(key))cache.set(key,{x,z,plants:populate(x,z)});
      for(const {type,color,angle,w,h,bounds,range} of cache.get(key).plants){
        const {mesh}=type,d2=bounds.center.distanceToSquared(eye);
        if(d2>=range*range||mesh.count>=mesh.instanceMatrix.count||!frustum.intersectsSphere(bounds))continue;
        const fade=1-T.MathUtils.smoothstep(Math.sqrt(d2),.48*range,range);
        // Skip the last fraction of the fade once even the widest leaves are tiny.
        if(fade*fade*bounds.radius*bounds.radius<.00000009*d2)continue;
        matrix.makeRotationY(angle).scale(scale.set(w*fade,h*fade,w*fade)).setPosition(bounds.center);
        mesh.setMatrixAt(mesh.count,matrix);
        mesh.setColorAt(mesh.count++,color);
      }
    }
    for(const {mesh} of batches){
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
      for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
        attr.updateRange.count=mesh.count*attr.itemSize;
        attr.needsUpdate=true;
      }
    }
  };
}
