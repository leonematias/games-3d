import * as T from 'three';

export const contactPlane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);

// Bake the falloff once. The asphalt grain and pavement joints show through the mask.
function contactMaterial(width,height,coverage){
  const data=new Uint8Array(width*height*4);
  for(let row=0;row<height;row++)for(let col=0;col<width;col++){
    const x=(col+.5)/width*2-1,z=(row+.5)/height*2-1;
    data[4*(row*width+col)+3]=Math.round(255*coverage(x,z));
  }
  const map=new T.DataTexture(data,width,height);
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false});
}

export const supportShadow=contactMaterial(64,64,(x,z)=>{
  const r=Math.hypot(x,z);
  return .55*(1-T.MathUtils.smoothstep(r,.08,1))**1.5;
});

// The soft underbody mask has rounded bumper corners and a tighter core at each tire.
// Fit the same texture to each model's track and wheelbase.
const carWidth=3.08,carLength=5.96;
export const carShadow=contactMaterial(128,256,(u,v)=>{
  const x=Math.abs(u)*carWidth/2,z=Math.abs(v)*carLength/2;
  const dx=x-.61,dz=z-1.74;
  const edge=Math.hypot(Math.max(0,dx),Math.max(0,dz))+Math.min(Math.max(dx,dz),0)-.32;
  const body=.69*(1-T.MathUtils.smoothstep(edge,-.50,.59));
  const tire=Math.hypot((x-.80)/.35,(z-1.35)/.46);
  return body+(1-body)*.78*(1-T.MathUtils.smoothstep(tire,.23,1));
});

export function axleFootprint(axles){
  const bounds=new T.Box3().setFromPoints(axles);
  const track=bounds.max.x-bounds.min.x,wheelbase=bounds.max.z-bounds.min.z;
  return new T.Matrix4().makeScale(carWidth*track/1.6,1,carLength*wheelbase/2.7)
    .setPosition((bounds.max.x+bounds.min.x)/2,.035,(bounds.max.z+bounds.min.z)/2);
}
