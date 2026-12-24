import * as T from 'three';
import {group,box,cyl,oval,rod,tube,panel,shadow,bake,pi,white,brass,iron,paint,maps} from './mesh.js';

const cedar=0x743d23,trim=0x522b1a,cream=0xe4daca;
function chair(g,x,z,yaw){
  const a=group(g,x,0,z);a.rotation.y=yaw;
  shadow(a,0,0,0,.84,.78);
  cyl(a,trim,0,.427,0,.242,.053,.215);
  oval(a,0x354333,0,.473,0,.236,.06,.213);
  const arch=[];
  for(let i=0;i<=20;i++){
    const t=pi*i/20;
    arch.push([.225*Math.cos(t),.69+.327*Math.sin(t),-.24-.039*Math.sin(t)]);
  }
  tube(a,cedar,arch,.018);
  for(const s of [-1,1]){
    rod(a,cedar,[s*.249,0,-.26],[s*.225,.69,-.24],.015,.019);
    rod(a,cedar,[s*.216,0,.228],[s*.163,.421,.14],.014,.024);
    rod(a,trim,[s*.22,.18,-.234],[s*.193,.18,.194],.012);
    for(const t of [-1,1])cyl(a,0x263025,s*.09,.526,t*.074,.011,.008);
  }
  for(let i=1;i<=7;i++){
    const x=i*.052-.208;
    rod(a,cedar,[x*.79,.434,-.18],[x,.69+.327*Math.sqrt(1-(x/.225)**2),-.27],.009);
  }
}
function dining(g){
  const a=group(g,2.13,0,5.83);
  shadow(a,0,0,0,2.76,1.69);
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      chair(a,s*.466,t*.841,t>0?pi:0);
      rod(a,cedar,[s*.828,0,t*.379],[s*.776,.78,t*.32],.038,.059);
      for(const h of [.101,.55,.65])cyl(a,trim,s*.789,h,t*.331,.063,.042);
    }
    chair(a,s*1.16,0,-s*pi/2);
  }
  // A rounded laminate slab with a darker bullnose edge.
  for(const [y,r,c] of [[.754,.03,cedar],[.789,.015,0xe1a65a]]){
    const path=new T.Shape();
    path.moveTo(-.81,-.48);path.lineTo(.81,-.48);path.quadraticCurveTo(1,-.48,1,-.3);
    path.lineTo(1,.3);path.quadraticCurveTo(1,.48,.81,.48);
    path.lineTo(-.81,.48);path.quadraticCurveTo(-1,.48,-1,.3);
    path.lineTo(-1,-.3);path.quadraticCurveTo(-1,-.48,-.81,-.48);
    const slab=new T.Mesh(new T.ExtrudeGeometry(path,{depth:.012,bevelSize:r,bevelThickness:r,bevelSegments:4}),new T.MeshStandardMaterial({color:c}));
    slab.rotation.x=-pi/2;slab.position.y=y;a.add(slab);
  }
  cyl(a,iron,.59,.831,.11,.09,.014);cyl(a,white,.59,.96,.11,.069,.244);
  cyl(a,trim,.59,1.101,.11,.013,.08);
  box(a,0xe7c394,.33,.876,.04,.161,.106,.119);
  oval(a,white,.33,.946,.04,.042,.051,.016);
  cyl(a,0x9f7296,-.62,.944,-.14,.045,.242);cyl(a,0x463176,-.62,1.073,-.14,.057,.035);
  panel(g,'afiches',3.655,1.817,5.978,1.94,.437,-pi/2);
  box(g,trim,2.206,1.42,7.95,2.91,2.84,.18);
  box(g,cream,2.206,1.417,7.841,2.91,2.82,.052);
  const h=group(g,2.431,0,7.63);h.rotation.y=pi;
  box(h,trim,0,1.188,0,2.324,2.376,.428);
  panel(h,'mueble',0,.493,.219,2.28,.895);
  panel(h,'vajilla',0,1.637,.219,2.284,1.34,0,0,2,1);
  for(const y of [.941,2.342])box(h,cedar,0,y,.223,2.361,.056,.094);
  for(const x of [-1.137,-.588,0,.588,1.137])box(h,cedar,x,1.636,.224,.038,1.36,.037);
  for(const x of [-.042,.042])oval(h,brass,x,1.544,.266,.018,.018,.022);
  shadow(h,0,0,.22,3.16,.864);
  panel(g,'reloj',1.004,1.982,7.811,.422,.684,pi);
  cyl(g,trim,2.13,2.926,5.83,.046,.815);
  cyl(g,white,2.13,2.642,5.83,.212,.14);
  cyl(g,new T.MeshBasicMaterial({color:0xfff7e3}),2.13,2.562,5.83,.189,.061);
  for(let i=0;i<4;i++){
    const blade=group(g,2.13,2.727,5.83);blade.rotation.y=i*pi/2+.24;
    box(blade,0xb1997d,.4,0,0,.54,.029,.167).rotation.x=.165;
  }
}
function hallway(g){
  for(const x of [-1.883,3.636])box(g,trim,x,2.422,5.91,.07,.059,7.8);
  box(g,cream,.842,1.69,9.86,5.61,3.4,.12);
  box(g,0x34251e,-.049,1.1,9.778,1.422,2.2,.1);
  for(let j=0;j<12;j++)box(g,0x553f2e,-.705+j*.12,1.09,9.718,.115,2.129,.027);
  box(g,cream,.027,2.816,7.941,1.529,1.042,.169);
  box(g,trim,.027,2.307,7.914,1.601,.085,.161);
  for(const s of [-1,1]){
    const d=group(g,.027+s*.731,0,7.925);d.rotation.y=s*1.18;
    for(let i=0;i<4;i++)box(d,cedar,-s*i*.223,1.138,0,i%3?.022:.06,2.265,.058);
    for(let i=0;i<7;i++)box(d,cedar,-s*.337,.061+i*.36,0,.71,.049,.055);
    oval(d,brass,-s*.613,.989,-.079,.027,.027,.039);
  }
  box(g,cream,-1.365,1.542,8.02,1.281,3.14,.22);
  for(let j=0;j<6;j++){
    const x=-.349-.283*j,y=.167*(j+1);
    box(g,cream,x,y/2,7.04,.283,y,1.371);
    box(g,'granito',x,y,7.04,.301,.043,1.413);
    cyl(g,cedar,x,y+.412,7.674,.032,.818);
    oval(g,trim,x,y+.408,7.674,.059,.104,.059);
  }
  rod(g,cedar,[-.293,.989,7.674],[-1.91,1.935,7.674],.043);
  oval(g,cedar,-.305,.996,7.674,.078,.078,.078);
  box(g,cream,-1.378,2.87,7.075,2.098,.476,1.484).rotation.z=-.551;
}
export function living(scene){
  const g=group(scene);dining(g);hallway(g);
  const tv=group(g,-1.638,0,4.912);tv.rotation.y=pi/2;
  box(tv,trim,0,.443,0,2.763,.886,.541);
  panel(tv,'mueble',0,.45,.276,2.73,.814);
  box(tv,cedar,0,.905,0,2.805,.052,.621);
  shadow(tv,0,0,.268,3.68,.843);
  box(tv,0x482717,0,1.67,-.213,2.76,1.59,.12);
  for(const x of [-1.356,.083,1.356])box(tv,cedar,x,1.67,.029,.058,1.59,.508);
  panel(tv,'cristal',.722,1.872,.246,1.204,1.076);
  for(const y of [1.31,2.445])box(tv,cedar,.72,y,.019,1.265,.053,.512);
  box(tv,cedar,-.639,1.816,0,1.41,.044,.478);
  for(const [x,y,w,h] of [[-.635,1.353,1.311,.749],[-.677,2.13,.794,.468]]){
    cyl(tv,iron,x,y-h/2-.044,.115,w*.218,.048,.133);
    box(tv,0x100f11,x,y,.145,w,h,.109);
  }
  // The little blue monitor above the television shows the courtyard.
  const monitor=new T.MeshBasicMaterial({map:paint(192,c=>{
    c.drawImage(maps.lajas.image,0,0,192,192);
    c.fillStyle='#0937a68c';c.fillRect(0,0,192,192);
    c.fillStyle='#94c5ff';c.fillRect(2,8,43,4);c.fillRect(4,16,23,3);
    c.beginPath();c.moveTo(97,0);c.lineTo(134,192);c.lineTo(192,192);c.lineTo(192,0);c.fill();
    c.fillStyle='#315bb8';c.fillRect(146,0,46,155);
  })});
  panel(tv,monitor,-.677,2.13,.201,.744,.413);
  for(let j=0;j<4;j++)cyl(tv,j%2?brass:white,.343+j*.23,1.029,.178,.061,.188);
  bake(g);
  const lamp=new T.PointLight(0xfff0d8,6,5.8);lamp.position.set(2.13,2.442,5.83);scene.add(lamp);
  const display=paint(384,()=>{}),ctx=display.image.getContext('2d');
  const screen=new T.MeshBasicMaterial({map:display});
  panel(scene,screen,-1.434,1.353,5.547,1.253,.685,pi/2);
  let frame=-1;
  return (time,on)=>{
    const n=on?Math.floor(time*16):-2;
    if(n===frame)return;
    frame=n;
    ctx.fillStyle='#13171c';ctx.fillRect(0,0,384,384);
    if(on){
      for(let i=0;i<12;i++){ctx.fillStyle=i%2?'#287338':'#2c803e';ctx.fillRect(32*i,0,32,384)}
      ctx.strokeStyle='white';ctx.lineWidth=2;ctx.strokeRect(14,19,356,346);ctx.strokeRect(192,19,0,346);
      ctx.beginPath();ctx.ellipse(192,192,42,72,0,0,pi*2);ctx.stroke();
      const x=192+134*Math.sin(time*1.35),y=194+94*Math.sin(time*2.09);
      for(const s of [-1,1]){
        ctx.strokeRect(192+s*178,98,-47*s,188);
        for(let i=0;i<9;i++){
          const px= i===0?x+13*s:192+s*(i*19-36)+x*.17-29+14*Math.cos(time+i);
          const py=i===0?y+6*s:192+126*Math.sin(i*5+s+time*.43);
          ctx.fillStyle=s<0?'#94dcff':'#ec3831';ctx.fillRect(px-5,py-9,10,19);
          ctx.fillStyle='#302118';ctx.fillRect(px-3,py-13,6,7);
        }
      }
      ctx.fillStyle='white';ctx.beginPath();ctx.ellipse(x,y,4,7,0,0,pi*2);ctx.fill();
      ctx.fillStyle='#092042';ctx.fillRect(13,18,150,39);
      ctx.fillStyle='white';ctx.save();ctx.scale(1,1.7);ctx.font='bold 15px Arial';ctx.fillText('ARG   2 – 0   VIS',23,28);ctx.restore();
    }
    display.needsUpdate=true;
  };
}
