import {quayRoad} from './quay-road.js';
import * as T from 'three';
import {eastBankLots,eastPodium,worksGalleryWidth,serviceCourts,courtBayLength} from './north-bank.js';
import {downtownTexture} from './downtown-batches.js';

// Service streets link the deep office parcels to the quay and follow the rear of
// Northline platform. Each right of way lies between the surveyed office footprints.
export function outerStreets(b,solids,formed){
  const asphalt=new T.MeshLambertMaterial({map:downtownTexture('road-surface.webp')});
  asphalt.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\n vMapUv=(instanceMatrix*vec4(position,1.)).xz*.046;');
  };
  const asphaltOpts={m:asphalt,shadow:false},stone='#b4b0a1',iron='#475b5b',paint='#c8bfa7';
  function lane(x,z,w,d){
    b.part(x,-.077,z,w+.80,.086,d+.80,stone,0,{shadow:false});
    b.part(x,-.02,z,w,.07,d,'#b7b4a9',0,asphaltOpts);
  }
  function dash(x,z,w,d){b.part(x,.022,z,w,.014,d,paint,0,{shadow:false});}
  // The turnaround on the east waterfront shares the space beneath the rail deck.
  const length=quayRoad.south-quayRoad.north,midZ=(quayRoad.north+quayRoad.south)/2;
  const wharfWidth=quayRoad.water-quayRoad.front;
  b.part(quayRoad.front+wharfWidth/2,-1.09,midZ,wharfWidth,2.14,length,'#c8bca9',0,{m:formed});
  lane(quayRoad.spine,midZ,6.65,length-.85);
  // Paved turning heads allow the six-metre refrigerated van to pull
  // through both loading berths without reversing into the through road.
  for(const z of [quayRoad.gates[0],quayRoad.gates.at(-1)])lane(175.4,z,30.4,9.65);
  function parapet(x,z,w,d){
    b.part(x,.52,z,w,1.06,d,'#e2dccb',0,{m:formed});b.part(x,1.08,z,w+.06,.10,d+.06,'#c0baa8');
    solids.push({x,z,w,d,kind:'barrier'});
  }
  const gateZ=-431,gateWidth=1.43;
  for(const [a,c] of [[quayRoad.north,gateZ-gateWidth/2],[gateZ+gateWidth/2,quayRoad.south]])
    parapet(quayRoad.water-.14,(a+c)/2,.34,c-a);
  const gateX=quayRoad.water-.14;
  for(const offset of [-.69,.69]){
    b.part(gateX,.54,gateZ+offset,.115,1.09,.115,'#50615b');
    solids.push({x:gateX,z:gateZ+offset,w:.115,d:.115,postRadius:.095});
  }
  for(const z of [quayRoad.north+.14,quayRoad.south-.14])parapet(quayRoad.front+wharfWidth/2,z,wharfWidth,.38);
  for(let z=quayRoad.north+6;z<quayRoad.south;z+=15.5){
    b.part(quayRoad.water-.56,.34,z,.40,.69,.46,'#4c5451',0,{g:b.cylinder});
    b.part(quayRoad.water-.56,.72,z,.59,.14,.63,'#746f5d');
  }
  for(const z of quayRoad.gates){
    lane(171.8,z,33.8,5.55);
    dash(180.4,z-1.12,.22,2.48);
    dash(quayRoad.front+1.81,z-1.26,.24,2.19);
    for(const side of [-1,1]){
      const zz=z+side*(quayRoad.gateWidth/2+.28);
      b.part(quayRoad.front+.36,.52,zz,.20,1.04,.20,'#b99a61',0,{g:b.cylinder});
      b.part(quayRoad.front+.36,.79,zz,.208,.15,.208,'#e3d7a7',0,{g:b.cylinder});
      solids.push({x:quayRoad.front+.36,z:zz,w:.2,d:.2,postRadius:.1});
    }
  }
  for(let z=-557;z< -357;z+=9){
    if(quayRoad.gates.some(c=>Math.abs(c-z)<5))continue;
    dash(188.8,z,.093,2.5);
  }
  // The berths have glazed workshops and roller doors on their service side.
  // Preserve enough apron for a refrigerated van and keep the spine clear.
  const siding=new T.MeshLambertMaterial({map:downtownTexture('carriage-sheds.webp')});
  const bayFace=Array.from({length:4},(_,tile)=>{
    const g=b.flat.clone(),uv=g.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setXY(j,(tile%2+.005+uv.getX(j)*.99)/2,(1-Math.floor(tile/2)+.006+uv.getY(j)*.988)/2);
    return g;
  });
  const lobbyGlass=new T.MeshStandardMaterial({metalness:.38,roughness:.25});
  const glass={m:lobbyGlass},near={nearby:true};
  const names=['EAST BASIN','HOLLIS HOUSE','MARINER BUILDING','FOUNDERS HALL'];
  for(const [i,lot] of eastBankLots.entries()){
    const footprint=eastPodium(lot),{x,z,w,d:depth}=footprint;
    const front=x-w/2,back=x+w/2;
    const wall=lot.underConstruction?lot.x-lot.w/2+worksGalleryWidth:front;
    solids.push({x:(wall+back)/2,z,w:back-wall,d:depth,kind:'building'});
    if(!lot.underConstruction){
      // Recessed visual bays, framing posts, a projecting awning and a working loading face.
      b.part(front-.095,2.56,z,.16,4.54,depth-.62,'#5a7070',0,glass);
      b.part(front-.18,.47,z,.30,.72,depth+.10,'#9a9688');
      for(let k=-2;k<=2;k++){
        const zz=z+k*depth*.174;
        b.part(front-.23,2.56,zz,.31,4.72,.28,'#ab9b84');
        b.part(front-.22,3.05,zz+depth*.083,.16,.095,depth*.15,iron);
      }
      b.part(front-.45,3.38,z+1.76,1.06,.16,7.8,iron);
      b.part(front-.98,3.58,z+1.76,.29,1.45,7.75,iron);
      const plaque=b.label(names[i],'EAST BANK','#163b40','#ffedc2','sans-serif',48);
      b.part(front-1.15,3.58,z+1.76,7.62,1.38,1,'white',-Math.PI/2,{g:b.flat,m:plaque,shadow:false});
    }
    for(let k=-1;k<=1;k++){
      const zz=z+k*5.3;const tile=(i+k+5)%4;
      b.part(back+.07,2.33,zz,5.22,4.42,1,'white',Math.PI/2,{g:bayFace[tile],m:siding});
      b.part(back+.19,4.53,zz,.54,.17,5.30,'#976f51');
      b.part(back+.13,2.40,zz-2.62,.36,4.55,.18,'#b19c81');
      if(tile%2===0){
        for(const end of [-1,1]){
          b.part(back+.26,.72,zz+end*2.25,.34,1.44,.29,'#65665b');
          b.part(back+.43,1.06,zz+end*2.25,.06,.19,.30,'#c7b16e');
        }
        b.part(back+.51,4.27,zz,.98,.14,4.72,'#56635d');
      }
    }
    b.part((back+185.41)/2,-.007,z,Math.max(.3,185.41-back),.16,depth-.24,'#dfdcd0',0,{m:formed});
    for(const zz of [z-8.27,z+8.27]){
      b.part(185,.63,zz,.2,1.25,.2,'#bc9952',0,{g:b.cylinder,nearby:true});
    }
  }
  // A raised shore walk runs behind the continuous parapet. Keep the edge
  // clear for pedestrians and bollards, outside both vehicle lanes.
  b.part(193.14,.065,midZ,2.05,.16,length-.65,'#e1ddd0',0,{m:formed});
  for(let k=0;k<8;k++){
    const z=quayRoad.north+9+k*24;
    b.part(193.67,2.45,z,.13,4.73,.13,'#65716a');
    b.part(193.50,4.76,z,.53,.12,.25,'#8c9c8b');
    b.part(193.37,4.67,z,.30,.09,.20,'#dfd5ad');
    if(k%2===0)b.part(193.71,.39,z+2.65,.48,.69,.51,'#576962',0,{g:b.cylinder});
  }
  const entranceSign=b.label('EAST BASIN','WHARF ROAD','#38544e','#e9dfbd','sans-serif');
  for(const z of [quayRoad.gates[0],quayRoad.gates.at(-1)]){
    b.part(157.88,1.39,z+3.65,.095,2.79,.095,'#788477');
    b.part(157.88,2.57,z+3.65,.14,.80,2.75,'#4d5e51');
    b.part(157.80,2.57,z+3.65,2.65,.72,1,'white',-Math.PI/2,{g:b.flat,m:entranceSign});
  }
  // The northern streets keep the railway's passenger platform and piles clear.
  // Cross streets end at a continuous perimeter road, with a broad approach to the station.
  lane(-.2,-648,393.6,6.8);lane(14.5,-684.5,328,6.8);
  for(const x of [-146,-96,-46,4,54,104,154]){
    lane(x,-641,6.85,87);
    for(const z of [-614,-624,-635,-660,-671])dash(x,z,.094,2.8);
  }
  for(let x=-184;x<190;x+=8.5){
    if([-146,-96,-46,4,54,104,154].some(c=>Math.abs(c-x)<5.5))continue;
    dash(x,-648,2.75,.092);
  }
  // Turn the service drive under the viaduct and into the north parcel network.
  const connector=[[188.8,-562],[185.6,-579],[179.5,-592],[169.3,-602.4],[154,-611]];
  for(let i=1;i<connector.length;i++){
    const [x,z]=connector[i-1],[xx,zz]=connector[i],dx=xx-x,dz=zz-z;
    const length=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz);
    b.part((x+xx)/2,-.062,(z+zz)/2,7.24,.11,length+1.10,stone,yaw,{shadow:false});
    b.part((x+xx)/2,-.003,(z+zz)/2,6.60,.061,length+.75,'#b7b4a9',yaw,asphaltOpts);
  }
  // East Basin traction substation. Its transformer radiators face the rail and
  // service drive; the cable gallery and transformer pads remain within the seawall.
  b.part(205.65,-.038,-503.3,10.16,.19,39.2,'#9e9e91');
  b.part(205.7,2.29,-516.3,8.92,4.57,10.8,'#997a64');
  b.part(205.7,4.61,-516.3,9.24,.29,11.11,'#80918c');
  for(const z of [-518.5,-514.2]){
    b.part(201.19,1.88,z,.10,3.38,3.26,'#51645e');
    for(let i=0;i<8;i++)b.part(201.1,1.1+i*.21,z,.09,.089,2.98,'#737f74',0,near);
  }
  for(const z of [-504.8,-493.3]){
    b.part(205.9,.15,z,7.2,.30,7.7,'#777b73');
    b.part(205.7,1.78,z,3.62,2.79,5.82,'#738179');
    for(const side of [-1,1])for(let i=-4;i<=4;i++)
      b.part(205.7+side*2.04,1.59,z+i*.55,.60,2.15,.14,'#62736c');
    b.part(205.7,3.18,z,4.13,.22,6.08,'#8b9486');
    for(const row of [-1,1])for(const k of [-1,0,1]){
      const x=205.7+row*.96,zz=z+k*1.83;
      b.part(x,3.71,zz,.19,.97,.19,'#64564b',0,{g:b.cylinder});
      for(let j=0;j<3;j++)b.part(x,3.46+j*.19,zz,.38,.09,.38,'#b9b4a4',0,{g:b.cylinder,nearby:true});
    }
  }
  for(const {x,z,styles} of serviceCourts){
    const length=styles.length*courtBayLength;
    b.part(x,-.052,z,length+.22,.12,2.47,'#747978',0,{shadow:false});
    dash(x,z-1.18,length,.068);
    for(let k=0;k<=styles.length;k++)dash(x-length/2+k*courtBayLength,z,.065,2.40);
  }
}
