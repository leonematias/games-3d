// Field observations are drawn in the instrument canvas's 480 × 208 coordinate system.
function line(ctx,points,color,width){
 ctx.beginPath();ctx.moveTo(...points[0]);
 for(const point of points.slice(1))ctx.lineTo(...point);
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();
}
function pad(ctx,x,y,size,angle){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(size,size);
 ctx.fillStyle='#211e17';ctx.strokeStyle='#b29868';ctx.lineWidth=1.4;
 ctx.beginPath();ctx.ellipse(0,0,9,11,0,0,Math.PI*2);ctx.fill();ctx.stroke();
 for(let toe=-1;toe<=1;toe++){
  ctx.beginPath();ctx.ellipse(toe*7,-10,3,5,toe*.3,0,Math.PI*2);ctx.fill();ctx.stroke();
 }
 ctx.restore();
}
function splitTrail(ctx){
 for(let i=0;i<9;i++)pad(ctx,32+i*51,150-i*5+(i%2)*12,1.08,1.45);
 for(let i=0;i<6;i++)pad(ctx,145+i*38,136-i*21+(i%2)*5,.59,.94);
}
function browsedFerns(ctx){
 for(let i=0;i<8;i++){
  const x=20+i*65,y=75+Math.sin(i)*22;
  line(ctx,[[x,y],[x+23,y-27]],'#a4a775',3);
  for(let j=1;j<4;j++){
   const u=x+j*5,v=y-j*6;
   line(ctx,[[u-10,v-1],[u,v],[u+13,v-3]],'#929266',4);
  }
 }
 ctx.beginPath();ctx.moveTo(8,164);ctx.bezierCurveTo(123,73,253,206,468,109);
 ctx.strokeStyle='#26251d';ctx.lineWidth=10;ctx.stroke();
 for(let i=0;i<6;i++)pad(ctx,40+76*i,133+Math.sin(i)*19,.83,1.3);
}
function hornScrapes(ctx){
 ctx.fillStyle='#574434';ctx.fillRect(92,-4,270,216);
 for(let i=0;i<17;i++){
  const x=97+i*16;
  line(ctx,[[x,0],[x+5,55],[x-3,126],[x+2,208]],'#382d24',3);
 }
 for(const x of [165,236]){
  line(ctx,[[x,153],[x+11,120],[x+31,84],[x+42,39]],'#30251d',13);
  line(ctx,[[x+3,151],[x+14,120],[x+34,82],[x+44,46]],'#d6b881',6);
 }
}
function debrisLine(ctx){
 ctx.fillStyle='#4e665e';ctx.fillRect(0,108,480,100);
 for(let i=0;i<12;i++){
  const x=i*46,y=69+8*Math.sin(i*.75);
  line(ctx,[[x,y],[x+29,y-6],[x+38,y-12]],'#c2a077',4);
  line(ctx,[[x+15,y-3],[x+20,y-14]],'#957a54',3);
 }
 for(let i=0;i<15;i++){
  const x=i*37%450,y=124+i*19%75;
  line(ctx,[[x,y],[x+18,y-2],[x+31,y]],'#a2b4a3',2);
 }
}
function exposedRoots(ctx){
 ctx.fillStyle='#4e665e';ctx.fillRect(0,131,480,77);
 line(ctx,[[101,80],[190,104],[301,139],[456,163]],'#846549',22);
 for(let i=0;i<7;i++){
  const a=1.1+i*.52,x=100+Math.cos(a)*62,y=79+Math.sin(a)*58;
  line(ctx,[[111,83],[x,y],[x-19,y+Math.sin(a)*11]],'#a58660',5);
 }
 for(let i=0;i<4;i++){
  const x=279+i*41,y=136+i*7;
  line(ctx,[[x,y],[x+20,y-22],[x+39,y-27]],'#8e7457',4);
 }
}
function ridgeWind(ctx){
 ctx.beginPath();ctx.moveTo(0,154);ctx.lineTo(186,114);ctx.lineTo(229,50);
 ctx.lineTo(269,51);ctx.lineTo(302,141);ctx.lineTo(480,154);ctx.lineTo(480,208);ctx.lineTo(0,208);
 ctx.fillStyle='#70695a';ctx.fill();
 for(let i=0;i<6;i++){
  const y=27+i*12;
  line(ctx,[[17,y+13],[88,y+10],[151,y],[208,y-14]],'#c9ac80',2);
 }
 for(let i=0;i<6;i++){
  const x=321+i*21,y=146+i*1.2;
  line(ctx,[[x,y],[x,y-19]],'#a5ac78',2);
  for(let j=1;j<=3;j++)line(ctx,[[x-5,y-j*4-3],[x,y-j*4],[x+5,y-j*4-3]],'#9ba572',2);
 }
}
export const observations={tracks:splitTrail,browse:browsedFerns,scrape:hornScrapes,bank:debrisLine,snag:exposedRoots,ridge:ridgeWind};
