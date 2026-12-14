import * as T from 'three';

const names={ram:'Rammer',siege:'Siege Beetle',carrier:'Brood Carrier',titan:'Titan',hatch:'Hatchling'};
const shell=new T.MeshStandardMaterial({color:0x5e2218,metalness:.38,roughness:.38});
const horn=new T.MeshStandardMaterial({color:0xe5c99b,roughness:.48});
const sac=color=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.58,roughness:.24});
const egg=sac(0xff5419),bile=sac(0x99e932);
const orb=new T.IcosahedronGeometry(1,2),spike=new T.ConeGeometry(1,1,8);
function growth(kind){
  const rig=new T.Group();
  function bit(mat,x,y,z,w,h,l,tilt=0,angle=0){
    const part=new T.Mesh(mat===horn?spike:orb,mat);
    part.position.set(x,y,z);part.scale.set(w,h,l);part.rotation.set(tilt,0,angle);
    part.castShadow=true;rig.add(part);
  }
  if(kind==='ram'){
    for(let j=-2;j<=2;j++){
      bit(shell,j*.39,1.17,-1.41,.33,.76,.55,-.41,j*-.12);
      bit(horn,j*.4,1.66,-1.98,.18,1.52-Math.abs(j)*.22,.26,-1.01,j*-.16);
    }
  }else{
    const carrier=kind==='carrier';
    for(let i=0;i<3;i++)for(const a of [-1,1]){
      const y=(carrier?1.62:1.23)+Math.sin(i*1.5)*.27,x=a*(carrier?.48:.31),z=.66*i-.39;
      bit(shell,x,y-.31,z,.53,.52,.54);
      bit(carrier?egg:bile,x,y,z,.38,.59,.37,.33,-a*.36);
      bit(horn,x*1.73,y-.14,z,.1,.88,.14,.23,-a*.48);
    }
  }
  return rig;
}
// Pool extensions along with their animated hosts. Reset the full silhouette
// before reusing a creature of the same underlying species.
export function specialize(e,kind){
  e.species??=e.name;e.name=names[kind]||e.species;e.role=kind;
  if(e.growth)e.growth.visible=false;
  if(['ram','siege','carrier'].includes(kind)){
    e.rigs??={};
    if(!e.rigs[kind]){e.rigs[kind]=growth(kind);e.root.add(e.rigs[kind]);}
    e.growth=e.rigs[kind];e.growth.visible=true;
  }
}
