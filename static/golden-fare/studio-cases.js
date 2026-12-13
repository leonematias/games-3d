import * as T from 'three';
import {studioCanvas} from './studio-artwork.js';

// Faceplates and working fittings occupy the front of existing cover cabinets.
// The room selection follows the trade: e.g. patch jacks in Broadcast Control,
// textile stock in the Fabric Store, and labelled drawers in the Catalog Office.
const rooms={radio:[2,6,8],wardrobe:[0,1,6],foley:[2,3,5],pictures:[3,6],archive:[0,3,6,8]};
export function studioCases(site){
  let material;
  return (group,tools,i,x,z)=>{
    if(!rooms[site.id].includes(i))return false;
    const {block,tube,strut}=tools;
    const tint=['#5f5e4e','#92765b','#587069','#736552','#8a7050'][site.index];
    const metal=['#a38b60','#ab8d6f','#8f9e8d','#988b72','#a08e68'][site.index];
    material??=new T.MeshLambertMaterial({map:studioCanvas(site.id,256,256,site.color,draw=>draw('casework'))});
    const w=1.96,h=1.60,y=1.29;
    block(x,y,z+.015,w+.22,h+.22,.07,tint);
    const face=new T.Mesh(new T.PlaneGeometry(w,h),material);face.position.set(x,y,z+.056);group.add(face);
    for(const sign of [-1,1])block(x+sign*(w*.5+.015),y,z+.074,.055,h+.15,.10,metal);
    for(const height of [y-.826,y+.826])block(x,height,z+.073,w+.14,.059,.10,metal);
    block(x,.18,z+.027,2.21,.17,.09,tint);
    if(site.id==='radio'){
      block(x,.38,z+.105,1.96,.12,.21,'#514c41');
      for(let k=0;k<6;k++){
        const bx=x-.76+k*.30;block(bx,.42,z+.198,.066,.072,.045,k%2?'#a69c82':'#5e5b50');
      }
    }else if(site.id==='wardrobe'||site.id==='pictures'){
      block(x,.45,z+.10,2.12,.073,.20,tint);
      for(const sign of [-1,1])block(x+sign*1.04,1.30,z+.05,.09,1.87,.17,tint);
    }else if(site.id==='foley'){
      const from=[x-.96,.34,z+.13],to=[x+.96,.34,z+.13];strut(from,to,.048,'#94754d');
      for(const dx of [-.78,.22,.80])block(x+dx,.34,z+.115,.075,.12,.13,'#5a6a62');
    }else{
      // The pull-out writing leaf sits immediately below the card drawers.
      block(x,.44,z+.13,1.90,.068,.29,'#977b58');
      block(x-.14,.48,z+.16,.48,.013,.19,'#d8c8a7').rotation.y=-.06;
      const pull=tube(x,.36,z+.24,.04,.04,.22,metal,10);pull.rotation.z=Math.PI/2;
    }
    return true;
  };
}
