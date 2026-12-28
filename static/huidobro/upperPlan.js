// The stairwell turns twice around the tree. Intervals run from the leading
// edge of the first tread to the far edge of the last, in walking order.
export const level=3.16;
export const runs=[
  {axis:'z',start:3.7,end:5.04,across:-.224,first:1,n:5},
  {axis:'x',start:.16,end:.75,across:5.42,first:7,n:3},
  {axis:'z',start:5.04,end:3.7,across:1.151,first:11,n:6}
];
export const riser=level/17;
export const balconyZ=3.883,balconyHalf=1.025;
export const doors={
  twins:[-.72,-.41,0],master:[1.64,.18,-Math.PI/2],shared:[-1.66,.22,Math.PI/2],
  suite:[2.41,-.8,0],blue:[-.41,2.44,Math.PI]
};

// Use the same partitions for the two faces of the walls, camera and walk
// graph. Each entry is [left, right, near, far, height].
export const partitions=[];
function wall(l,r,a,b,h=3.92){
  if(l<r&&a<b)partitions.push([l,r,a,b,h]);
}
function opening(name,lo,hi){
  const [x,z,yaw]=doors[name];
  if(Math.sin(yaw)**2>.5){
    wall(x-.06,x+.06,lo,z-.47);wall(x-.06,x+.06,z+.47,hi);
  }else{
    wall(lo,x-.47,z-.06,z+.06);wall(x+.47,hi,z-.06,z+.06);
  }
}
opening('twins',-1.55,1.58);
opening('shared',-.35,1.51);
opening('blue',-5.22,.18);
// Enter facing +X. The ensuite opens to the left, towards -Z.
opening('master',-.74,2.7);
opening('suite',1.7,5.11);
wall(1.58,1.7,2.7,5.82);
wall(1.7,5.11,2.7,2.82);
wall(5.11,5.23,-.86,2.82);
wall(1.58,1.7,-4.15,-.74);
wall(1.7,4.76,-2.84,-2.72);
wall(4.64,4.76,-2.72,-.86);
// Across the landing, the twin room runs left (−X) from its doorway.
wall(-4.32,-4.2,-3.72,-.47);
wall(-4.2,.14,-3.72,-3.6);
wall(.14,.26,-3.72,-.47);
wall(-4.32,-1.55,-.47,-.35);
wall(-4.32,-4.2,-.35,1.51);
wall(-4.32,-1.6,1.51,1.63);
wall(-1.72,-1.6,1.63,2.38);
wall(.18,.3,2.38,3.58);
wall(-.74,-.62,3.7,5.82);

wall(-5.34,-5.22,2.5,balconyZ-balconyHalf);
wall(-5.34,-5.22,balconyZ+balconyHalf,5.82);
wall(-5.34,1.7,5.82,5.94);
// Guard the perimeter on the terrace side of the building.
export const upperSolids=[
  ...partitions,
  [-5.36,-5.22,-1,balconyZ-balconyHalf,4],[-5.52,-5.05,balconyZ+balconyHalf-.46,8,4],[-5.52,-5.05,2.5,balconyZ-balconyHalf+.185,2.2],
  // The two inner flights are divided by a rail and meet at the far end.
  [-.74,.73,3.39,3.46,3],[.15,.75,3.7,5.04,1.2],
  // Landing, door leaves and furniture
  [.306,.574,-.35,.01,1.4],[1.26,1.58,.77,1.38,1.38],
  [-.36,-.28,-1.33,-.47,2.06],
  [-3.76,-1.72,-1.52,-.55,.65],[-3.76,-1.72,-3.4,-2.43,.65],[-4.2,-3.76,-.86,-.47,.83],
  // Main bedroom, wardrobe, chair and ladder
  [1.7,2.4,.54,1.13,2.06],[3.04,5.11,.21,1.79,.75],
  [4.56,5.11,-.4,2.4,.92],[2.99,4.37,-.74,-.31,.79],
  [1.7,2.11,1.04,2.58,2.48],[2.11,2.72,1.65,2.29,.95],[2.15,2.61,2.33,2.7,3.1],
  // Blue bedroom and balcony
  [-5.22,-2.77,5.43,5.82,2.48],[-3.94,-2.36,2.5,4.51,.55],
  [-5.22,-4.9,5.12,5.36,.87],[-1.48,-.74,4.98,5.82,1.16],
  [-1.18,-.74,3.86,4.51,1.12],[-.05,.04,2.5,3.38,2.06],
  // Shared bathroom
  [-4.2,-3.64,-.35,1.51,2.14],[-3.37,-2.6,-.35,.15,1.96],
  [-3.36,-1.95,.88,1.51,.83],[-2.59,-1.72,-.31,-.23,2.05],
  // Ensuite door leaf, toilet, bidet, corner shower and vanity
  [1.96,2.05,-1.72,-.86,2.05],[2.2,2.68,-2.72,-2.04,.83],
  [2.95,3.36,-2.72,-2.15,.44],[3.53,4.64,-2.72,-1.96,2.17],
  [3.49,4.16,-1.37,-.86,1.98]
];
