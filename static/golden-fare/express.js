// Long avenues give the upper gears room to work before the braking zone.
export const harborExpress=[
  {rider:'Nia',deadline:32,pickup:{x:6.9,z:127,name:'Palm Avenue Stand'},drop:{x:6.9,z:-125,name:'Ferry Plaza'},base:42,seconds:16,bonus:26,line:'“Last ferry. Can you make the boarding call?”'},
  {rider:'Ren',deadline:24,pickup:{x:-126,z:-137.1,name:'West Quay'},drop:{x:124,z:-137.1,name:'Foundry Newsroom'},base:48,seconds:16,bonus:30,line:'“The afternoon edition goes to press any minute.”'},
  {rider:'Sol',deadline:19,pickup:{x:65.1,z:-124,name:'Mercer North'},drop:{x:65.1,z:126,name:'Cabrillo Stage Door'},base:54,seconds:16,bonus:34,line:'“That’s my curtain call. Straight down Mercer!”'}
];
export const bridgeExpress=[...harborExpress.slice(0,2),
  {rider:'Sol',deadline:26,pickup:{x:78.9,z:126,name:'Mercer South'},drop:{x:78.9,z:-555,name:'North Esplanade Studios'},base:80,seconds:22,bonus:55,line:'“Straight over Meridian Bridge. We’re live in twenty-six seconds!”'}
];
export function expressBonus(fare,elapsed,hits){
  if(!fare.seconds)return 0;
  const timeFactor=Math.max(0,Math.min(1,(fare.seconds+8-elapsed)/8));
  return Math.round(fare.bonus*timeFactor*Math.max(0,1-hits*.25)*100)/100;
}
