// Metres from the pool. North is -Z. Paths join every pair of glades.
export const boundary=52;
export const habitats=[
  {id:'crest',name:'Parasaurolophus',place:'Mirror Pool',x:0,z:-6,r:6,
    clue:'Look for a long crest sweeping back from the skull.'},
  {id:'trike',name:'Triceratops',place:'Amber Nest',x:33,z:0,r:9,
    clue:'Count the horns. Two above the eyes and one on the nose.'},
  {id:'long',name:'Diplodocus',place:'High Meadow',x:0,z:-34,r:13,
    clue:'Follow the long neck to a small head. Look for a whiplike tail.'},
  {id:'club',name:'Ankylosaurus',place:'Fern Hollow',x:-27,z:24,r:8,
    clue:'Look low among the ferns for a coat of armour and a tail club.'}
];

const pool={x:0,z:0,r:7};
const glades=[pool,...habitats];
const trails=[];
for(const [i,a] of [pool,...habitats.slice(1)].entries()){
  for(const b of habitats.slice(i+1)){
    const dx=b.x-a.x,dz=b.z-a.z;
    trails.push({a,dx,dz,len:dx*dx+dz*dz});
  }
}
export function margin(x,z){
  let d=Infinity;
  for(const a of glades)d=Math.min(d,Math.hypot(x-a.x,z-a.z)-a.r);
  for(const {a,dx,dz,len} of trails){
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/len));
    d=Math.min(d,Math.hypot(x-a.x-t*dx,z-a.z-t*dz)-1.65);
  }
  return d;
}
export function skylight(x,z){
  return glades.some(a=>z<a.z&&z>a.z-25&&Math.abs(x-a.x+(z-a.z)*.456-1)<6.8);
}
