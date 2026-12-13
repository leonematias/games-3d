import {studioCanvas} from './studio-artwork.js';
import * as T from 'three';

// Window views are original scenic plates. Crop only the active studio onto the
// GPU. The narrow foreground joinery, set curtains and lights provide parallax.
function scenicPlate(site){
  const map=studioCanvas(site.id,768,336,site.color,draw=>draw('scenery'));
  return new T.MeshBasicMaterial({map,color:site.id==='pictures'?'#eee9dd':'#dfded4'});
}

// Keep the view within a solid wall span, leaving the full doorway and both
// jambs intact. These shallow flats never enter the floor-level patrol aisle.
export function stageWorkroom(group,{block,tube,strut},site,openings){
  const vault=site.id==='archive',north=vault?7:-7;
  const door=openings.find(o=>o.axis==='z'&&o.i===(vault?4:1));
  const intervals=door?[[-6.86,door.opening-1.78],[door.opening+1.78,6.86]]:[[.35,6.86]];
  // A compact inspection slit on the right of the Archive reception doorway
  // keeps the large native film viewer in the Reading Room unobstructed.
  const gallery=site.id==='wardrobe';
  // Hang the atelier display across the doorway from the physical costume rail.
  // The gowns now read against plaster rather than another row of figures.
  const [lo,hi]=vault||gallery?intervals.at(-1):intervals.sort((a,b)=>(b[1]-b[0])-(a[1]-a[0])||b[0]-a[0])[0];
  const width=Math.min(hi-lo-.48,vault?2.35:6.35),cx=(lo+hi)/2;
  const height=vault?1.24:Math.min(2.32,width*.445),cy=vault?2.37:1.98,z=north+.25;
  const half=width/2,top=cy+height/2,low=cy-height/2;
  const plate=new T.Mesh(new T.PlaneGeometry(width,height),scenicPlate(site));
  plate.position.set(cx,cy,z+.045);group.add(plate);
  const part=(dx,y,dz,w,h,d,color)=>block(cx+dx,y,z+dz,w,h,d,color);
  const side=(offset,y,dz,w,h,d,color)=>{
    for(const sign of [-1,1])part(sign*offset,y,dz,w,h,d,color);
  };
  const rod=(a,b,r,color)=>strut([cx+a[0],a[1],z+a[2]],[cx+b[0],b[1],z+b[2]],r,color);
  const bronze='#9e8355',black='#2b3535',ivory='#e7dbc1';
  part(0,cy,-.015,width+.24,height+.23,.10,black);
  if(site.id==='radio'){
    // A two-leaf control-room observation window with a projecting console lip.
    side(half+.08,cy,.11,.14,height+.23,.18,'#735641');
    for(const y of [low-.035,top+.04])part(0,y,.11,width+.28,.12,.18,'#79593e');
    part(0,low-.08,.19,width+.48,.09,.44,'#8f7655');
    part(half*.48,cy,.094,.037,height,.07,bronze);
    for(const sign of [-1,1])part(sign*(half-.11),cy,.087,.022,height,.045,bronze);
  }else if(site.id==='wardrobe'){
    // Shallow gilded cases leave the dresses visible behind the working rack.
    side(half+.055,cy,.11,.096,height+.24,.18,bronze);
    side(half+.16,cy,.08,.073,height+.32,.16,'#763e51');
    part(0,top+.075,.13,width+.45,.13,.21,'#996e49');
    part(0,low-.055,.13,width+.44,.14,.26,'#8d6244');
    part(0,top+.185,.08,width*.67,.08,.14,'#b79464');
    for(const dx of [-half*.91,half*.91]){
      const finial=tube(cx+dx,top+.17,z+.14,.037,.062,.14,bronze,8);
      finial.scale.z=.78;
    }
  }else if(site.id==='foley'){
    // An industrial wired-glass inspection bay and a real pipe in front of it.
    const steel='#50675e',brass='#a17e46';
    side(half+.065,cy,.12,.13,height+.27,.17,steel);
    for(const y of [top+.045,low-.04])part(0,y,.12,width+.3,.13,.22,steel);
    for(const dx of [-width*.24,width*.24])part(dx,cy,.10,.055,height,.08,'#485c57');
    rod([-half-.12,low-.22,.19],[half+.12,low-.22,.19],.050,brass);
    for(const dx of [-half,-half*.4,half*.4,half])part(dx,low-.22,.14,.105,.145,.21,steel);
  }else if(site.id==='pictures'){
    // This is a scenic cyclorama with its own black masking and velvet legs.
    const plum=['#77333e','#9e4851','#642d38'];
    part(0,top+.13,.16,width+.48,.18,.31,black);
    for(const sign of [-1,1])for(let i=0;i<4;i++){
      const drape=tube(cx+sign*(half+.07-i*.075),cy+.035,z+.145+i*.016,.116,.101,height+.16-i*.045,plum[i%3],8);
      drape.scale.z=.76;
    }
    part(0,low-.09,.13,width+.42,.16,.27,'#544138');
    for(const dx of [-half*.7,half*.7]){
      part(dx,top+.23,.24,.23,.09,.29,black);
      const lamp=tube(cx+dx,top+.14,z+.30,.11,.16,.27,'#3c4547',10);
      lamp.rotation.x=-.56;
    }
  }else{
    // Bronze-glazed vault viewing slit with a pale stone sill and a second reveal.
    side(half+.095,cy,.10,.17,height+.30,.17,'#83918b');
    side(half+.006,cy,.13,.052,height+.08,.12,bronze);
    for(const y of [top+.045,low-.04])part(0,y,.13,width+.17,.09,.18,bronze);
    part(0,low-.13,.18,width+.56,.15,.35,'#a4a79a');
    part(width*.18,cy,.12,.049,height,.09,black);
  }
}
