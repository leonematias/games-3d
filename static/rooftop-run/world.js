import * as T from 'three';
import {group,part,box,orb,cone,beam,batch,fir,star,parcel} from './models.js';
import {roofAt,streetHeight} from './levels.js';

const snow='#ddeaf3', trim='#fff0cf', wood='#57444c';
const bulbs=['#ffd88b','#eb6b65','#78c4aa','#ffcc76'];
function windowFrame(g,x,y,z,w,h,pane='#f6bf76'){
  box(g,wood,x,y,z,w+.24,h+.24,.13);
  box(g,pane,x,y,z+.08,w,h,.08,true);
  box(g,trim,x,y,z+.14,.07,h,.06);
  box(g,trim,x,y,z+.14,w,.065,.06);
  box(g,snow,x,y-h/2-.09,z+.12,w+.37,.12,.26);
}
function wreath(g,x,y,z,s){
  part(g,'ring','#265c4f',x,y,z,s,s,s*.65);
  for(const side of [-1,1])orb(g,'#b73446',x+side*s*.25,y+s*.83,z+.09,s*.32,s*.19,s*.13);
}
function cottage(parent,h){
  const shell=group(parent,h.x,h.base,h.z), {w,d,eave,pitch}=h;
  const front=d/2, ridge=roofAt(h,h.x)-h.base;
  box(shell,h.color,0,eave/2,0,w,eave,d);
  for(let y=.25;y<eave;y+=.34)box(shell,h.color,0,y,.014,w+.035,.055,d+.035);
  for(const side of [-1,1]){
    box(shell,trim,side*(w/2-.09),eave/2,front+.03,.15,eave,.12);
    const half=w/2+.28, ang=Math.atan(pitch);
    const roof=box(shell,'#394558',side*w/4,ridge-w*pitch/4-.10,0,half/Math.cos(ang),.22,d+.55);
    roof.rotation.z=-side*ang;
    box(shell,snow,side*w/4,ridge-w*pitch/4+.016,0,half/Math.cos(ang),.13,d+.62).rotation.z=-side*ang;
    beam(shell,trim,[0,ridge,front+.28],[side*(w/2+.14),eave-.04,front+.28],.13);
    for(let i=1;i<9;i++){
      const x=side*i*(w/18),y=ridge-Math.abs(x)*pitch-.13;
      orb(shell,bulbs[(i+h.id)%4],x,y,front+.36,.083,.10,.078,true);
      if(i%3===1)cone(shell,'#daecf1',x+.14,y-.1,front+.27,.043,.25,.043).rotation.z=Math.PI;
    }
    windowFrame(shell,side*2.45,eave*.54,front+.08,1.25,1.03,'#596a83');
    const sideWall=group(shell,side*w/2,eave*.54,0);
    sideWall.rotation.y=side*Math.PI/2;
    windowFrame(sideWall,0,0,0,1.45,1.05,'#596a83');
  }
  for(let i=0;i<13;i++){
    const x=Math.sin((i+h.id)*15.7)*w*.40,z=Math.cos(i*19.6+h.id)*d*.44;
    const y=ridge-Math.abs(x)*pitch+.095;
    orb(shell,'#e6f1f7',x,y,z,.12+i%3*.11,.022,.045+i%2*.07).rotation.z=-Math.sign(x)*Math.atan(pitch);
  }
  // Narrow vertical panels fill the gable under the two sloping roof faces.
  for(let i=-12;i<=12;i++){
    const x=i*w/25, height=(w/2-Math.abs(x))*pitch;
    box(shell,h.color,x,eave+height/2,0,w/25+.01,height,d);
  }
  box(shell,trim,0,1.21,front+.06,1.35,2.42,.14);
  box(shell,'#345851',0,1.17,front+.16,1.11,2.31,.10);
  wreath(shell,0,1.7,front+.26,.28);
  orb(shell,'#e8c47d',.39,1.06,front+.23,.06,.06,.06);
  box(shell,snow,0,.10,front+.43,1.6,.2,.82);
  box(shell,'#405a57',0,2.48,front+.26,1.85,.16,.74);
  box(shell,snow,0,2.6,front+.28,1.92,.1,.82);
  const ladderTop=roofAt(h,h.ladderX)-h.base;
  for(const side of [-1,1]){
    const x=h.ladderX-h.x+side*.29;
    box(shell,'#a0494b',x,ladderTop*.5,front+.4,.115,ladderTop+.26,.12);
    for(let y=.3;y<ladderTop;y+=.6)box(shell,trim,x,y,front+.4,.123,.24,.13);
  }
  for(let y=.35;y<ladderTop;y+=.42)box(shell,'#d9af7a',h.ladderX-h.x,y,front+.4,.6,.065,.085);
  const cx=h.cx-h.x,cz=h.cz-h.z,cy=roofAt(h,h.cx)-h.base;
  box(shell,'#93565a',cx,cy+.36,cz,1.08,1.64,1.08);
  for(let j=0;j<5;j++)for(let i=0;i<3;i++){
    const shade=['#ad6865','#984e50','#bc7570'][(i+j)%3];
    box(shell,shade,cx+(i-1)*.34,cy-.15+j*.26,cz+.545,.315,.205,.025);
  }
  for(const side of [-1,1]){
    box(shell,trim,cx+side*.59,cy+1.21,cz,.18,.18,1.42);
    box(shell,trim,cx,cy+1.21,cz+side*.60,1.05,.18,.19);
  }
  box(shell,'#302a39',cx,cy+1.19,cz,1.05,.01,1.05);
  const stocking=group(parent,h.cx,h.base+cy+1.02,h.cz+.66);
  box(stocking,'#f3e7cc',.23,0,0,.53,.16,.15);
  box(stocking,'#be3442',.23,-.29,0,.40,.46,.15);
  orb(stocking,'#c33b48',.12,-.50,.005,.28,.145,.088);
  const beacon=star(stocking,0,1,0,.26);
  const lit=group(parent,h.x,h.base,h.z);
  for(const side of [-1,1]){
    box(lit,'#ffd88e',side*2.45,eave*.54,front+.204,1.25,1.03,.015,true);
    const sideGlow=group(lit,side*w/2,eave*.54,0);
    sideGlow.rotation.y=side*Math.PI/2;
    box(sideGlow,'#ffd88e',0,0,.124,1.45,1.05,.015,true);
    const win=group(lit,side*2.45,eave*.54-.46,front+.27);
    cone(win,'#337152',0,.41,0,.38,.87,.03);
    for(let j=0;j<4;j++)orb(win,'#ffde80',Math.sin(j*4)*.16,.2+j*.13,.05,.045,.045,.02,true);
  }
  wreath(lit,0,eave+.42,front+.13,.33);
  batch(lit);lit.visible=false;batch(shell);
  return {shell,stocking,beacon,lit};
}
function garage(g,[x,z,y,w,d]){
  box(g,'#587278',x,y/2,z,w,y,d);box(g,snow,x,y-.015,z,w+.08,.11,d+.08);
  box(g,'#d0bfa6',x,y*.43,z+d/2+.03,w*.77,y*.85,.09);
  for(let i=0;i<5;i++)box(g,'#a3958a',x,.25+i*y*.14,z+d/2+.1,w*.74,.035,.04);
}
export function sleigh(g,x,y,z){
  const p=group(g,x,y,z);
  for(const side of [-1,1]){
    const a=side*.55;
    beam(p,'#d9ac5d',[a,.11,-.94],[a,.11,1],.09);
    beam(p,'#d9ac5d',[a,.11,1],[a,.36,1.32],.085);
    for(const n of [-.6,.6])beam(p,'#bd9656',[a,.1,n],[a,.52,n+.13],.075);
    box(p,'#bc4050',a,.72,-.05,.14,.48,1.86);
    box(p,'#edbb70',a,.98,-.07,.15,.065,1.93);
  }
  box(p,'#963948',0,.54,-.07,1.05,.20,1.87);
  box(p,'#a13743',0,.93,-.88,1.2,.86,.15).rotation.x=-.14;
  parcel(p,-.18,.64,-.42,.48,'#478576');parcel(p,.20,.64,.18,.36);
  return p;
}
function lamp(g,x,z){
  part(g,'cylinder','#354752',x,1.64,z,.075,3.25,.075);
  part(g,'cylinder','#52616a',x,.18,z,.18,.36,.18);
  box(g,'#ffe8a6',x,3.36,z,.35,.54,.35,true);
  for(let a of [-1,1])for(let b of [-1,1])box(g,'#45515a',x+a*.19,3.38,z+b*.19,.04,.58,.04);
  cone(g,'#485662',x,3.77,z,.39,.30,.39);wreath(g,x,2.69,z+.08,.22);
}
export function makeWorld(scene,block,houses,pine){
  const root=group(scene), ground=group(root), seed=block.plots.length;
  box(ground,'#b9cdde',0,-.16,0,260,.3,260);
  box(ground,'#91a6bc',0,-.004,0,2.3,.025,45);
  box(ground,'#98adbf',0,-.001,0,60,.025,2.1);
  if(block.street==='hill'){
    const hillside=box(ground,'#c5d6e4',0,1.90,-2,50,1.0,32*Math.hypot(1,.15));
    hillside.rotation.x=-Math.atan(.15);
    box(ground,'#c5d6e4',0,4.30,24,50,1,20);
  }
  for(const [i,h] of houses.entries()){
    for(let j=0;j<5;j++)box(ground,'#c6bfc1',h.x,streetHeight(block,h.z+h.d/2+.7+j*.54)+.021,h.z+h.d/2+.7+j*.54,1.13,.045,.38);
    orb(ground,'#93a9b9',h.x,h.base+.014,h.z,h.w*.61,.037,h.d*.61);
    if(i%2===0)lamp(group(ground,0,streetHeight(block,h.z+h.d/2),0),h.x+h.w/2+.5,h.z+h.d/2);
  }
  block.garages.forEach(g=>garage(ground,g));
  const home=houses[0];
  sleigh(ground,home.x-1.52,roofAt(home,home.x-1.52),home.z+.32);
  // The outer village is scenery. The playable roofs always carry stockings.
  for(let i=0;i<30;i++){
    const a=i*2.39996,r=30+(i*13%23),x=Math.sin(a)*r,z=Math.cos(a)*r, h=2.6+i%4*.5;
    box(ground,['#676b82','#586d80','#806974'][i%3],x,h/2,z,4.4,h,4.3);
    for(const s of [-1,1])box(ground,'#c0cfdf',x+s*1.15,h+.48,z,2.65,.23,4.8).rotation.z=-s*.41;
    for(const s of [-1,1])windowFrame(ground,x+s*1.16,h*.57,z+2.17,.64,.64);
    fir(ground,x+3.6,z-1,3.6+(i%5)*.56);
  }
  for(let i=0;i<66;i++){
    const a=i*2.39996,r=22+(i*17%51);
    fir(ground,Math.cos(a)*r,Math.sin(a)*r,3.5+(i*7%13)*.56);
  }
  const trees=group(root);
  for(let i=0;i<14;i++){
    const a=i*.448+seed*.02,r=20+(i*5%12);
    const t=pine.clone();t.scale.setScalar(.006+i%3*.0014);t.rotation.y=a;t.position.set(Math.cos(a)*r,0,Math.sin(a)*r);trees.add(t);
  }
  for(const h of houses){
    const side=h.x<0?-1:1;
    const garden=group(ground,h.x+side*2.8,streetHeight(block,h.z+5.3),h.z+5.3);
    for(let j=0;j<3;j++){
      orb(garden,'#426a62',j*.63-.62,.28,0,.5,.36,.48);
      orb(garden,snow,j*.63-.62,.48,.01,.46,.19,.42);
    }
    for(let j=0;j<7;j++){
      const x=h.x-3.25+j*.52;
      const z=h.z+5.95,y=streetHeight(block,z);
      box(ground,'#a28c7d',x,y+.38,z,.13,.76,.12);
      cone(ground,snow,x,y+.8,z,.11,.18,.11);
    }
    box(ground,'#b19d8f',h.x-1.69,streetHeight(block,h.z+5.95)+.45,h.z+5.95,3.3,.12,.10);
  }
  for(let i=0;i<32;i++){
    const a=i*.196, r=87+i%3*5;
    cone(ground,['#8387a5','#889bb1','#9ea0b7'][i%3],Math.cos(a)*r,0,Math.sin(a)*r,15+i%7,18+i%5*4,18);
  }
  batch(ground);
  const homes=houses.map(h=>cottage(root,h));
  return {root,homes,dispose(){root.removeFromParent();root.traverse(n=>{if(n.isInstancedMesh)n.dispose();});}};
}
export function hearth(landingMarkY){
  const scene=new T.Scene();scene.background=new T.Color('#344a45');
  scene.add(new T.HemisphereLight(0xffeed0,0xad8279,1.7));
  const key=new T.DirectionalLight(0xffdec0,2);key.position.set(-3,6,5);scene.add(key);
  const g=group(scene);
  box(g,'#735846',0,-.15,1.8,20,.3,7);
  for(let i=-18;i<=18;i++)box(g,'#ac8e70',i*.54,0,1.8,.532,.05,7);
  box(g,'#647b70',0,4,-1.7,20,8,.2);
  box(g,'#38554e',0,.58,-1.56,20,1.16,.1);
  for(let i=-10;i<=10;i++)box(g,'#49665a',i,.58,-1.48,.055,1.16,.065);
  box(g,'#c49c72',0,1.18,-1.49,20,.07,.16);
  box(g,'#3a463d',0,.12,-1.47,20,.18,.18);

  const flue=group(g,-.75);
  // The liner is recessed behind Santa. Only the two piers reach the cut plane.
  box(flue,'#302e35',0,3.6,-1.29,2.55,7.2,.24);
  for(let row=0;row<16;row++){
    box(flue,'#27272e',0,row*.45,-1.164,2.32,.012,.014);
    for(const x of [-.68,.16])box(flue,'#292930',x+row%2*.42,row*.45+.225,-1.164,.012,.44,.014);
  }
  const clay=['#a86451','#b67a5f','#985847','#ae7059'];
  for(const side of [-1,1]){
    const x=side*1.13;
    box(flue,'#77554c',x,3.6,-.25,.50,7.2,1.88);
    for(let row=0;row<22;row++){
      const y=(row+.5)*.33;
      box(flue,clay[(row+(side+1))%4],x,y,-.25,.54,.307,1.93);
      if(row%2===0)box(flue,'#795449',x+.04*side,y,.717,.018,.299,.012);
    }
    // The split mantel and brass inlay frame the catch height without bridging the shaft.
    box(flue,'#734c3f',x,landingMarkY-.09,-.22,.66,.17,2.02);
    box(flue,'#d8ad70',x,landingMarkY-.015,-.22,.70,.048,2.06);
    box(flue,'#ffd376',side*.877,landingMarkY/2,-.04,.04,landingMarkY,.046,true);
    box(flue,'#5f4546',x,.20,-.18,.66,.28,2.12);
  }
  box(flue,'#4c4146',0,.09,-.10,3.0,.18,2.24);
  for(let i=-2;i<=2;i++)box(flue,'#645252',i*.56,.172,-.10,.55,.03,2.16);
  const holidayWreath=group(scene,.38,1.58,.784);
  holidayWreath.name='Hearth wreath';
  wreath(holidayWreath,0,0,0,.185);batch(holidayWreath);

  // This reading lamp and bookcase sit beside the same hearth in the walkable room.
  const shelf=group(g,1.40,0,-.58);
  box(shelf,'#694838',0,.48,0,.84,.96,.54);
  box(shelf,'#49362c',0,.52,.28,.69,.68,.04);
  for(let j=0;j<4;j++){
    const h=.30+j%2*.12;
    box(shelf,['#a35551','#edd2a3','#447d70','#62748c'][j],-.24+j*.15,.24+h/2,.32,.11,h,.12);
  }
  box(shelf,'#967452',0,1.00,0,.96,.10,.65);
  part(shelf,'cylinder','#d5a65f',0,1.23,0,.055,.44,.055);
  part(shelf,'cylinder','#f2d9a8',0,1.53,0,.24,.33,.24,true);
  windowFrame(g,-3.3,2.65,-1.49,1.35,1.95);
  box(g,'#a74549',.70,.057,1.10,3,.045,1.12);
  for(let i=-3;i<=3;i++)box(g,'#e9b985',.70+i*.4,.085,1.10,.07,.015,.98);
  batch(g);
  return {scene};
}
