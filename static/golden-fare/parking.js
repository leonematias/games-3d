import {serviceCourts,courtBayLength} from './north-bank.js';

// Narrow parking lanes occupy the outer edges of the four-lane streets.
// The hotel approach, signed pickup zones and junction sight lines stay clear.
export const parkedCars=[
  [-7.65,29,Math.PI,3],[-7.65,44,Math.PI,1],[-7.65,-38,Math.PI,6],[-7.65,-106,Math.PI,0],
  [36,-7.65,-Math.PI/2,2],[49,-7.65,-Math.PI/2,4],[-39,7.65,Math.PI/2,6],
  [64.35,25,Math.PI,5],[64.35,42,Math.PI,0],[79.65,-34,0,1],[79.65,-95,0,3],
  [-79.65,36,Math.PI,4],[-64.35,-32,0,5],[-64.35,107,0,6],
  [35,-79.65,-Math.PI/2,0],[116,-64.35,Math.PI/2,1],[-112,64.35,-Math.PI/2,3],
  [64.35,-397,Math.PI,2],[64.35,-408,Math.PI,5],[79.65,-452,0,1],[79.65,-469,0,6],
  [-7.65,-310,Math.PI,5],[-7.65,-336,Math.PI,2],[7.65,-482,0,4],[-64.35,-512,0,2],
  [18,-424.35,Math.PI/2,1],[51,-424.35,Math.PI/2,4],[-35,-439.65,-Math.PI/2,0],
  [-98,-352.35,Math.PI/2,3],[-115,-352.35,Math.PI/2,8],[111,-511.65,-Math.PI/2,0],
  [35,136.35,-Math.PI/2,5],[-37,-136.35,Math.PI/2,2],[136.35,109,Math.PI,0],
  [-35,-496.35,Math.PI/2,8],[-7.65,-461,Math.PI,8],
  // Park beside the actual service aprons clear of both the traffic lane and the waterfront walk.
  [183.57,-377.6,0,8],[183.30,-482.1,Math.PI,2],[183.44,-531.2,0,6],
  ...serviceCourts.flatMap(({x,z,styles})=>styles.map((style,i)=>[
    x+(i-.5)*courtBayLength,z,i?Math.PI/2:-Math.PI/2,style
  ]))
].map(([x,z,yaw,style])=>({x,z,yaw,style,speed:0,vx:0,vz:0,spin:0,parked:true}));
