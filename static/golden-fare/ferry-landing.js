import * as T from 'three';
import {districtBatches} from './downtown-batches.js';
import {DOWNTOWN_Z} from './streets.js';

// A public ferry hall on the south bank. A lower pontoon meets the sloping gangway
// beyond the high-water wall; the taller east-bank rail remains on its own corridor.
export function ferryLanding(scene,b,solids){
  const xc=17,zc=DOWNTOWN_Z+162.2,ink='#38575a',zinc='#a8b1ab',stone='#c3baa7',steel='#626e6a';
  const finish=new T.MeshStandardMaterial({metalness:.32,roughness:.28});
  const glass=new T.MeshStandardMaterial({metalness:.37,roughness:.16});
  const arched=(z)=>4.12+2.56*Math.sqrt(Math.max(0,1-(z/5.52)**2));
  function part(x,y,z,w,h,d,color,opts){b.part(xc+x,y,zc+z,w,h,d,color,0,opts);}
  function beam(x,y,z,xx,yy,zz,w,d,color){b.beam(xc+x,y,zc+z,xc+xx,yy,zc+zz,w,d,color);}
  part(0,.10,.4,34,.35,13.8,stone);
  part(0,.35,0,30.9,.35,10.65,'#99988b');
  solids.push({x:xc,z:zc,w:30.9,d:10.65,kind:'building'});
  const bays=6,pitch=5.08;
  for(let k=0;k<bays;k++){
    const x=(k-2.5)*pitch;
    // Standing-seam sheets alternate with the light monitors above the concourse.
    for(let j=0;j<16;j++){
      const za=-5.52*Math.cos(j*Math.PI/16),zb=-5.52*Math.cos((j+1)*Math.PI/16);
      const lit=j>=6&&j<=9&&(k===1||k===3||k===4);
      beam(x,arched(za),za,x,arched(zb),zb,pitch+.018,.122,lit?'#769a9f':zinc);
      if(j%2===0)beam(x-pitch/2,arched(za)+.065,za,x+pitch/2,arched(za)+.065,za,.044,.051,lit?'#526e73':'#89958f');
    }
    for(const side of [-1,1]){
      const z=side*5.17;
      part(x,1.9,z,4.84,2.85,.074,side===1?'#6e8c8e':'#586e70',{m:glass});
      for(const dx of [-1.26,0,1.26])part(x+dx,1.92,z+side*.07,.067,2.96,.11,ink);
      part(x,2.72,z+side*.07,4.96,.080,.116,ink);
      part(x,3.65,z+side*.065,4.87,.47,.20,'#cba47c');
      part(x,.63,z,4.92,.34,.25,'#afa393');
    }
    for(const dx of [-pitch/2,pitch/2]){
      for(const side of [-1,1]){
        part(x+dx,2.12,side*5.11,.19,3.75,.23,steel);
        part(x+dx,.53,side*5.11,.35,.53,.39,stone);
      }
    }
  }
  for(const side of [-1,1]){
    const x=side*15.28;
    part(x,2.07,0,.17,3.47,9.96,'#855e47');
    for(const z of [-3.45,0,3.45]){
      part(x+side*.12,1.94,z,.14,2.78,2.82,'#425e61',{m:glass});
      part(x+side*.20,2.32,z,.13,.12,2.83,ink);
      part(x+side*.20,1.96,z,.13,2.86,.075,ink);
    }
    for(let j=0;j<16;j++){
      const za=-5.52*Math.cos(j*Math.PI/16),zb=-5.52*Math.cos((j+1)*Math.PI/16);
      beam(x,arched(za),za,x,arched(zb),zb,.22,.24,ink);
      const z=(za+zb)/2,h=arched(z)-3.86;
      part(x-.015*side,3.86+h/2,z,.073,h,zb-za+.003,'#789697',{m:glass});
    }
    for(const z of [-4.1,-2.0,0,2,4.1])beam(x+side*.09,3.86,0,x+side*.09,arched(z)-.12,z,.10,.095,ink);
    part(x,3.86,0,.28,.20,11.1,ink);
  }
  // Street-facing entry canopy and sheltered platform doors.
  part(1.3,3.49,-6.08,13.1,.21,2.14,ink,{m:finish});
  for(const x of [-4.5,7.18])part(x,1.86,-6.89,.13,3.27,.13,steel);
  part(1.3,3.35,-7.18,12.92,.54,.16,ink);
  const sign=b.label('MERIDIAN FERRY','SOUTH LANDING  •  TICKETS & BOARDING',ink,'#fbefd0','sans-serif');
  b.part(xc+1.3,3.36,zc-7.275,12.44,.53,1,'white',Math.PI,{g:b.flat,m:sign});
  for(const x of [0,2.4]){
    part(x,1.59,-5.25,2.22,2.47,.18,'#354d4e',{m:glass});
    part(x,1.48,-5.38,.062,2.36,.09,zinc);
    part(x,1.38,-5.41,.76,.055,.064,'#c4ab81');
  }
  // The shore approach follows the bend in the land instead of crossing the water.
  for(let i=0;i<6;i++){
    const x=-28+i*8,z=8.63-i*.28;
    part(x,.112,z,8.04,.25,4.48,'#b6ad95');
    for(const dx of [-2,0,2])part(x+dx,.249,z,.038,.013,4.45,'#9e988b');
    if(i%2===0){
      part(x,.55,z+2.1,3.25,.30,.69,'#777a73');
      part(x,.75,z+2.1,3.32,.12,.75,'#946f4e');
      part(x,2.06,z-2.1,.11,3.64,.11,steel);
      part(x,3.96,z-2.1,.59,.14,.33,'#d5c8a4');
    }
  }
  // Original sloped articulated linkspan and two floating ticket berths.
  const pierX=-12.7,landing=20.25,at=32.65;
  part(pierX,.18,(7.65+landing)/2,3.18,.38,landing-7.65,'#a89e89');
  for(const side of [-1,1])for(const z of [17.4,20.04]){
    part(pierX+side*1.27,-1.04,z,.34,2.5,.34,'#636e69',{g:b.cylinder});
  }
  // The head pin is fixed to the quay. A roller at the foot rides a steel seat
  // on the floating deck, accommodating its short horizontal excursion.
  const span=new T.Group(),float=new T.Group();
  span.name='South Landing gangway hinge';float.name='South Landing floating pontoon';
  span.position.set(xc+pierX,.31,zc+landing);
  float.position.set(xc+pierX,0,zc+at);
  scene.add(span,float);
  const gang=districtBatches(span),pont=districtBatches(float);
  const deckAtRest=-.665,length=Math.hypot(at-landing,.31-deckAtRest);
  gang.part(0,-.072,length/2,2.54,.15,length,'#889087');
  for(let i=0;i<25;i++)gang.part(0,.009,(i+.45)*length/25,2.46,.025,.05,'#a7a491');
  for(const side of [-1,1]){
    const x=side*1.22;
    for(const y of [.55,1.08])gang.part(x,y,length/2,.077,.074,length,ink);
    for(let i=0;i<=6;i++)gang.part(x,.55,i*length/6,.083,1.08,.085,steel);
    // Fixed bearing blocks and projecting axle ends on the upper landing.
    part(pierX+side*1.31,.30,landing,.22,.33,.47,'#576560');
    b.beam(xc+pierX+side*1.48,.31,zc+landing,xc+pierX+side*1.14,.31,zc+landing,.16,.16,'#a8a79d');
    pont.part(x,-.713,.06,.32,.095,.88,'#606d67');
    gang.part(x,-.025,length,.25,.16,.21,'#4c5955');
  }
  gang.finish();
  for(const offset of [-10.65,0,10.65]){
    pont.part(-4.9+offset,-1.74,2.26,10.59,1.10,4.27,'#465753');
    pont.part(-4.9+offset,-1.39,4.42,10.57,.24,.18,'#363f3c');
  }
  pont.part(-4.9,-.99,2.26,31.9,.5,4.64,'#8a806c');
  pont.part(-4.9,-.725,2.26,31.97,.066,4.69,'#ab9d82');
  for(let i=-3;i<=3;i++){
    const x=-5+i*4.72;
    pont.part(x,-.683,2.26,.037,.025,4.62,'#82796b');
    if(i%2){
      pont.part(x,-.87,4.67,.47,1.3,.37,'#3b4241',0,{g:pont.cylinder});
      pont.part(x,-.48,4.13,.35,.32,.28,ink);
    }
  }
  pont.finish();
  for(const x of [pierX-20.04,pierX+10.16])for(const z of [at+.27,at+4.25]){
    part(x,-1.23,z,.46,4.68,.46,'#687474',{g:b.cylinder});
    part(x,1.16,z,.48,.16,.48,'#d7c8a7',{g:b.cylinder});
  }
  return t=>{
    // Centimetre-scale wash in the sheltered basin, without moving the guide piles.
    float.position.y=.057*Math.sin(t*.57)+.024*Math.sin(t*.98+.6);
    span.rotation.x=Math.asin((span.position.y-deckAtRest-float.position.y)/length);
  };
}
