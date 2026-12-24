// Houses have a front door and ladder on the +Z facade. Roof ridges run along Z.
export const blocks = [
  { name:'Maple Court', quota:3, time:150, street:'court',
    description:'Four cottages around a snowy court. The garage makes a handy stepping stone.',
    plots:[[-5,6,3.2],[5,5,3.4],[5,-5,3.65],[-5,-5,3.35]],
    garages:[[0,0,2.3,3.6,4]] },
  { name:'Candy Cane Lane', quota:4, time:185, street:'lane',
    description:'Follow either row. Jump the lane between the tall middle roofs.',
    plots:[[-6,10,3.3],[-6,0,3.6],[-6,-10,3.35],[6,-10,3.2],[6,0,3.75],[6,10,3.5]],
    garages:[[0,5,2.45,3.5,4],[0,-6,2.45,3.5,3.5]] },
  { name:'Starfall Hill', quota:5, time:225, street:'hill',
    description:'Start at the hillcrest and choose your route down the terraces.',
    plots:[[-10,9,3.95],[0,9,3.65],[10,9,3.55],[10,-1,3.65],[0,-1,3.4],[-10,-1,3.55],[-9,-11,3.1]],
    garages:[[-4.8,-6,4.05,3.4,4.0],[5,4,5.0,3.3,4.1]] }
];

const colors = ['#984c55','#407c79','#cf9470','#55718a','#ab695b','#82958c','#875671'];
export function streetHeight(block,z) {
  return block.street==='hill'?Math.max(0,Math.min(4.8,(z+18)*.15)):0;
}
export function layout(block) {
  return block.plots.map(([x,z,eave],i)=>({
    id:i+1,x,z,eave,base:streetHeight(block,z),w:7.8,d:7.6,pitch:0.32,color:colors[i],
    cx:x+1.30,cz:z-.6,ladderX:x-1.6,ladderZ:z+4.25
  }));
}
export function roofAt(h,x) {
  return h.base+h.eave+(h.w/2-Math.min(h.w/2,Math.abs(x-h.x)))*h.pitch;
}
