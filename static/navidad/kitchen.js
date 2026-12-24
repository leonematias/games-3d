import * as T from 'three';
import {mesh,group,box,oval,rod,cyl,tube,pi,panel,floor,bake,shadow,white,iron,brass,resetScenery} from './mesh.js';
import {pot,lights} from './garden.js';

const walnut=0x582d1c,oak=0x95502c,steel=0xb5b8b8;
function bottle(p,x,y,z,i){
  const h=.217+(i*7%12)*.009,r=.035+(i%4)*.003;
  const points=[[0,0],[.86,0],[1,.03],[1,.56],[.94,.613],[.55,.69],[.33,.738],[.33,.94],[.4,.94],[.4,1],[0,1]];
  const geo=new T.LatheGeometry(points.map(([w,v])=>new T.Vector2(r*w,h*v)),13);
  mesh(p,geo,[0x18291b,0x3d2a1e,0x15201b,0x5a4227][i%4],x,y,z);
  cyl(p,[brass,0x2e1817,0x8b3532][i%3],x,y+h*.957,z,r*.41,h*.11);
  const label=[0xe6dabb,0xaa5238,0x998663,0xeee5cd][i%4];
  cyl(p,label,x,y+h*.32,z,r+.0007,h*.276);
  cyl(p,0x593b24,x,y+h*.37,z,r+.001,h*.023);
  cyl(p,brass,x,y+h*.228,z,r+.001,h*.011);
  oval(p,0x733028,x,y+h*.301,z+r,.012,.01,.002);
}
function cupboard(p,x,z,w,count,upper=false){
  const y=upper?1.94:.443,h=upper?.85:.8,d=upper?.36:.63;
  box(p,walnut,x,y,z,w,h,d);
  for(let i=0;i<count;i++){
    const X=x-w/2+(i+.5)*w/count,Z=z+d/2+.018;
    box(p,'roble',X,y,Z,w/count-.011,h-.012,.035);
    oval(p,brass,X+(i%2?-1:1)*(w/count*.5-.045),y+(upper?-.29:.28),Z+.036,.019,.019,.024);
  }
  if(!upper)box(p,'granito',x,.872,z,w+.04,.058,.7);
}
export function kitchen(scene){
  resetScenery();
  const g=group(scene);
  floor(g,'marmol',.89,0,4.95,5.62,9.9,4,10);
  for(let i=0;i<36;i++)for(let side of [-1,1]){
    for(let j=0;j<12;j++)box(g,0xe1d6c8,side<0?-1.928:3.68,.14+j*.28,i*.28,.034,.278,.278);
  }
  box(g,0xf5e1cb,1,3.38,5.91,6,.1,8.05);
  panel(g,'techo',.88,3,1.03,5.78,2.23,0,pi/2-.31,3,1);
  for(let i=0;i<17;i++)box(g,walnut,-1.88+i*.35,2.958,1.04,.045,.073,2.22).rotation.x=-.31;
  box(g,walnut,.85,2.57,0,5.65,.178,.17);
  for(let i=0;i<=9;i++)box(g,walnut,.61+i*.33,1.27,0,i%3?.035:.092,2.54,.106);
  for(let i=0;i<5;i++)box(g,walnut,2.1,.86+i*.404,0,3,.047,.11);
  box(g,walnut,2.1,.428,0,3,.856,.145);
  box(g,0xe6d9c4,-1.29,1.26,0,1.31,2.52,.14);
  box(g,walnut,-.643,1.24,0,.078,2.49,.145);
  const door=group(g,-.64,0,.08);door.rotation.y=-1.67;
  for(let j=0;j<=3;j++)box(door,walnut,.38*j,1.21,0,j%3?.033:.076,2.4,.068);
  for(let j=0;j<6;j++)box(door,walnut,.57,.08+j*.461,0,1.18,.063,.07);
  box(door,brass,1.13,1,.064,.06,.25,.035);box(door,brass,1.06,1.07,.133,.193,.024,.034);
  box(g,walnut,-1.716,1.28,1.98,.39,2.56,1.49);
  const fridge=group(g,-.962,0,2.15);fridge.rotation.y=1.166;
  box(fridge,0xdfdfd6,0,1.54,-.35,1.025,.84,.754);
  box(fridge,0xd1dde1,0,.56,-.687,1.025,1.12,.08);
  for(const sign of [-1,1])box(fridge,0xeeeae1,sign*.486,.56,-.313,.054,1.12,.67);
  for(const y of [.04,.37,.72]){
    box(fridge,white,0,y,-.306,.94,.04,.646);
    for(let j=0;j<5;j++){
      const x=-.364+.18*j,z=-.164-.093*(j%2);
      cyl(fridge,[0xfebe34,0xf2f1df,0x98b85c,0xc54432,0xf6d575][j],x,y+.127,z,.063,.214);
      cyl(fridge,white,x,y+.13,z,.064,.085);
      cyl(fridge,j%2?0xc93926:0x2e7137,x,y+.25,z,.04,.036);
    }
  }
  box(fridge,0xe4e2d7,0,1.555,.061,1.03,.82,.092);
  panel(fridge,'imanes',0,1.555,.109,1.027,.817);
  box(fridge,0x88867d,0,1.137,.082,1.025,.014,.025);
  tube(fridge,steel,[[-.437,1.19,.105],[-.437,1.22,.183],[-.437,1.45,.183],[-.437,1.54,.105]],.021);
  const pivot=group(scene,...fridge.position.toArray());pivot.rotation.y=fridge.rotation.y;
  const hinge=group(pivot,.51,0,.06);
  hinge.userData.moving=true;
  box(hinge,0xefece3,-.51,.565,0,1.027,1.13,.09);
  for(const y of [.19,.62])box(hinge,0xdbe5dd,-.51,y,-.086,.89,.1,.084);
  tube(hinge,steel,[[-.95,.61,.045],[-.95,.67,.123],[-.95,1.03,.123],[-.95,1.08,.045]],.021);
  tube(hinge,0x648954,[[-.95,.805,.12],[-.95,.9,.123],[-.95,1,.133]],.038);
  oval(hinge,0x638744,-.95,1,.16,.066,.08,.05);
  bake(hinge);
  const bulb=new T.PointLight(0xfff8dd,0,1.45);bulb.position.set(0,1,-.02);pivot.add(bulb);
  shadow(fridge,0,0,0,1.6,1.1);
  panel(fridge,'cuadro',-.197,2.246,-.24,.45,.54);
  cyl(fridge,0x46402b,-.416,2.088,.006,.063,.248);
  box(fridge,0xcac3b6,.17,2.026,-.079,.549,.14,.266);
  cupboard(g,2.076,.423,2.842,6);
  shadow(g,2.076,0,.659,3.42,.93);
  box(g,walnut,2.092,.955,.168,2.974,.075,.252);
  for(let i=0;i<9;i++)pot(g,.811+i*.296,.995,.17,.43+i%3*.08,[0xa04038,0xabb480,0xe7d4b0][i%3]);
  box(g,steel,2.24,.9,.58,.63,.032,.46);box(g,0x343d3d,2.24,.92,.58,.542,.016,.38);
  tube(g,steel,[[2.464,.9,.365],[2.464,1.21,.365],[2.42,1.24,.437],[2.284,1.154,.55]],.021);
  box(g,iron,2.965,1.115,.47,.62,.43,.423);panel(g,'micro',2.965,1.115,.685,.621,.424);
  const wall=group(g,3.32,0,2.36);wall.rotation.y=-pi/2;
  cupboard(g,2.19,3.484,2.571,5);
  box(g,oak,2.45,1.021,3.58,1.75,.083,.519);
  cyl(g,oak,1.889,1.775,3.59,.079,1.49);
  box(g,oak,2.448,2.53,3.59,1.81,.181,.453);
  box(g,'lata',1.316,1.049,3.56,.189,.296,.189);
  cyl(g,white,1.043,.913,3.669,.081,.014);
  cyl(g,white,1.719,1.199,3.573,.059,.287);
  // The cloth, knife, crockery and overhead vine on the island.
  for(let j=0;j<5;j++)oval(g,0xc79d27,1.49+.042*j,.928,3.743+.024*Math.sin(j),.072,.023,.062).rotation.y=.53*j;
  box(g,iron,1.224,.916,3.777,.168,.017,.022);
  box(g,steel,1.359,.916,3.777,.119,.013,.028);
  shadow(g,1.305,.906,3.56,.52,.4);
  pot(g,1.703,2.62,3.594,1.35);
  for(let i=0;i<4;i++){
    const points=[];
    for(let j=0;j<14;j++){
      const a=i*1.3+j*.54;
      const x=1.752-i*.17+.116*Math.sin(a),y=2.769-(.041+i*.008)*j,z=3.714+.075*Math.cos(a);
      points.push([x,y,z]);
      const leaf=oval(g,[0x39521f,0x425f23,0x1e4021,0x536b26][(i+j)%4],x+(j%2?.054:-.054),y,z,.054,.095,.009);
      leaf.rotation.set(.45*Math.sin(j),a,.96*Math.cos(j));
    }
    tube(g,0x3b5326,points,.0055);
  }
  cyl(g,0x61776e,2.279,1.238,3.621,.099,.345);
  for(let i=1;i<=23;i++){
    const x=2.279+.152*Math.cos(i*2.4),y=1.461+.107*Math.sin(i*8),z=3.621+.106*Math.sin(i*2.4);
    rod(g,0x655933,[2.279,1.337,3.621],[x,y,z],.004);
    oval(g,i%3?0xc5a6ad:0xebdec5,x,y,z,.037,.027,.037);
  }
  box(g,walnut,-1.375,1.151,2.858,1.055,2.3,.055);
  panel(g,'estante',-1.375,1.149,2.888,1.055,2.29);
  box(g,walnut,-1.374,.081,3.171,1.055,.162,.67);
  shadow(g,-1.346,0,3.473,1.73,.77);
  shadow(g,2.09,0,3.761,3.62,.733);
  for(let j=0;j<6;j++){
    box(g,walnut,-1.375,.14+j*.405,3.157,1.054,.049,.656);
    if(j===5)continue;
    for(let i=0;i<5;i++){
      if((i*3+j)%5<2)continue;
      const x=-1.74+i*.184;
      bottle(g,x,.164+j*.405,3.256+.083*Math.cos(i+j),i+j*7);
      if(j%2)bottle(g,x+.084,.164+j*.405,3.197,i+j+4);
    }
  }
  for(const x of [-1.89,-.862])box(g,walnut,x,1.145,3.157,.036,2.29,.65);
  box(g,walnut,-1.373,2.312,3.157,1.103,.054,.694);
  cupboard(wall,0,0,3.32,7,true);
  for(const s of [-1,1]){
    cupboard(wall,s*1.02,0,1.24,3);
    box(wall,oak,s*1.02,1.231,.041,1.25,.037,.29);
    for(let i=0;i<7;i++){
      const x=s*1.02-.48+i*.16;
      cyl(wall,[0x724125,0xc79e65,0x302d2d][i%3],x,1.344,.066,.061,.18);
      cyl(wall,i%2?0x528a76:brass,x,1.447,.066,.065,.034);
    }
  }
  box(wall,iron,0,.437,0,.811,.886,.687);
  panel(wall,'horno',0,.519,.347,.79,.714);
  box(wall,steel,0,.664,.406,.709,.046,.055);
  for(let i=0;i<6;i++)cyl(wall,iron,-.308+i*.12,.806,.38,.033,.077).rotation.x=pi/2;
  box(wall,oak,0,1.548,.171,.91,.114,.562).rotation.x=.22;
  for(let i=0;i<4;i++)cyl(wall,0x4c4c4c,i%2?.187:-.187,.895,i<2?.169:-.152,.121,.032);
  cyl(g,white,1.809,1.048,.404,.076,.302);
  // Hanging metal lotus, crystal drops and a coloured glass hummingbird.
  for(let j=0;j<6;j++)tube(g,iron,Array.from({length:25},(_,i)=>[-.383+(.102+j*.008)*Math.cos(i*pi/12),2.331+(.102+j*.008)*Math.sin(i*pi/12),1.34]),.0035,24);
  for(let j=-1;j<2;j++){
    const x=-.383+j*.095,y=1.917+.108*Math.abs(j);
    rod(g,brass,[x,2.24,1.34],[x,y,1.34],.002);oval(g,white,x,y,1.34,.021,.036,.021);
  }
  rod(g,iron,[-.38,2.47,1.34],[-.38,2.84,1.34],.003);
  rod(g,brass,[2.28,2.89,1.675],[2.28,1.91,1.675],.003);
  oval(g,0x007e74,2.28,1.91,1.675,.041,.102,.031).rotation.z=.612;
  oval(g,0xc3446a,2.264,1.906,1.693,.029,.064,.021).rotation.z=.61;
  oval(g,0x259bbb,2.347,1.967,1.68,.026,.094,.018).rotation.z=-.79;
  rod(g,iron,[2.23,1.97,1.67],[2.128,1.977,1.67],.009,.001);
  lights(g,.6,.124,3.52,.124,2.45,14,.164);
  bake(g);
  return {open(f){hinge.rotation.y=1.54*f;bulb.intensity=.64*f}};
}
