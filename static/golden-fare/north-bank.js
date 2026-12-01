import {DOWNTOWN_Z} from './streets.js';

// Local survey coordinates, with the eastern viaduct following the seawall.
export const northlineAlignment=[
  [-229,-166],[-186,-166],[-132,-168],[-70,-168],[-16,-168],[62,-168],[133,-168],
  [168,-156],[194.5,-124],[197,-78],[193,-30],[195,19],[207,47],[212,54]
];
export const eastBankLots=[-382,-427,-476,-528].map((z,i)=>({
  x:168+(i%2)*.7,z,w:20+i*1.9,d:24+(i%3)*3,underConstruction:i===1
}));
// The works podium retains its surveyed loading doors on the east and is
// recessed 2.70 m on Atlas Way for the covered pedestrian passage.
export const worksGalleryWidth=6.55;
export function eastPodium(lot){
  const recess=lot.underConstruction?2.70:0;
  return {x:lot.x+recess/2,z:lot.z,w:lot.w+6-recess,d:lot.d+7};
}
export const northBankLots=Array.from({length:16},(_,i)=>{
  const seed=i*11+5;
  return {x:-171+(i%8)*50,z:DOWNTOWN_Z-193-Math.floor(i/8)*43,w:20+seed%13,d:19+seed%7};
});

// Parallel bays fit the service strips between the rear façades and the clear travel lane.
export const serviceCourts=[
  {x:168.7,z:-408.71,styles:[2,5]},
  {x:168.4,z:-455.97,styles:[1,6]},
  {x:168.3,z:-507.34,styles:[3,0]}
];
export const courtBayLength=6.25;
