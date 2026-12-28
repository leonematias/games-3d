import * as T from 'three';
import {box,group,oval,rod,tube,panel,floor,bake,shadow,white,brass,iron,pi} from '../navidad/mesh.js';
import {soft} from './house.js';

const enamel=0x21362e, zinc=0x89938e;
const face=(g,x,z,yaw=pi/2)=>{
  const a=group(g,x,0,z);
  a.rotation.y=yaw;
  return a;
};

// Each panel faces local +Z. The front of the house faces world +X.
function windowFrame(g,key,x,y,w,h){
  const a=group(g,x,y,.018);
  box(a,0x382926,0,0,0,w,h,.06);
  panel(a,key,0,0,.035,w,h);
  for(const s of [-1,1]){
    box(a,white,s*(w/2+.047),0,.039,.094,h+.174,.135);
    box(a,s===1?white:zinc,0,s*(h/2+.04),.046,w+.018,.088,.148);
    box(a,0x342923,s*(w/2-.02),0,.044,.034,h,.026);
  }
}
function cornice(g,w){
  panel(g,'stucco',0,4.365,0,w,2.79,0,0,w/2,1.32);
  for(const [base,top,d,c] of [[2.75,2.87,.1,0xb9b8af],[2.87,3,.158,white],[3,3.107,.23,white],
    [3.604,3.656,.067,white],[5.71,5.74,.36,0x754b34],[5.74,5.894,.422,zinc]]){
    box(g,c,0,(base+top)/2,d/2-.012,w+.021,top-base,d);
  }
  for(let x=.16-w/2;x<w/2;x+=.46)box(g,0x644735,x,5.63,.138,.071,.139,.31);
}

export function facade(g){
  const front=face(g,5.24,-2.42);
  panel(front,'ashlar',0,.3395,0,5.16,1.079,0,0,4.2,1.4);
  panel(front,'brick',0,1.824,0,5.16,1.89,0,0,3,1.38);
  cornice(front,5.16);
  windowFrame(front,'blind',.09,1.663,1.524,1.495);
  windowFrame(front,'blind',.09,4.523,1.465,1.15);
  for(let i=0;i<9;i++)box(front,0x928d80,.09,4.993-i*.062,.085,1.44,.06,.018);
  box(front,0x614c3b,.09,2.601,.025,.23,.147,.06);
  oval(front,0xe3d6af,.09,2.601,.058,.089,.048,.049);
  box(front,0x524c45,.09,3.865,.16,.63,.39,.34);
  for(let i=0;i<11;i++)box(front,0x272526,-.16+.05*i,3.865,.337,.016,.34,.025);
  for(const s of [-1,1])box(front,iron,.09+s*.24,3.65,.185,.033,.046,.41);
  const side=face(g,3.514,.16,0);
  panel(side,white,0,.2215,0,3.46,.655);
  panel(side,'brick',0,1.659,0,3.46,2.22,0,0,2,1.65);
  cornice(side,3.46);
  tube(g,zinc,[[5.142,0,.217],[5.142,2.54,.217],[5.09,2.83,.36],[5.09,5.62,.36],[5.09,5.79,.53]],.044);
  const back=face(g,1.78,2.29);
  cornice(back,4.26);
  windowFrame(back,'upper',-.978,4.653,1.16,1.084);
  windowFrame(back,'upper',1.204,4.653,1.02,1.084);
  // Leave an uninterrupted opening through the jamb into the green tiled hall.
  for(const [l,r] of [[.16,.56],[1.58,4.42]]){
    const x=2.29-(l+r)/2;
    panel(back,white,x,.21,0,r-l,.64);
    panel(back,'brick',x,1.65,0,r-l,2.24,0,0,(r-l)/1.73,1.66);
  }
  panel(back,'brick',1.22,2.435,0,1.02,.67,0,0,.59,.5);
  windowFrame(back,'casement',-.763,1.681,1.232,1.141);
  box(back,white,-.763,.751,.013,1.404,.445,.03);
  box(back,0x5e3121,-.763,.285,.04,1.42,.059,.076);
  box(back,enamel,.416,1.254,.031,.2,.093,.05);
  panel(g,'stucco',3.52,2.837,4.42,3.5,5.91,pi,0,1.6,2);
  box(g,0x705044,3.51,-.075,4.304,3.46,.077,.213);
  for(const s of [-1,1])box(g,white,1.791,1.067,1.07+s*.54,.157,2.215,.084);
  box(g,white,1.746,2.224,1.07,.29,.256,1.166);
  box(g,0x686561,1.883,-.048,1.07,.24,.091,1.152);
  box(g,white,2.095,2.425,1.07,.669,.085,1.58);
  for(const s of [-1,1])box(g,white,2.493,2.425,1.07+s*.323,.21,.077,.648).rotation.y=-s*.225;
  const lamp=group(g,2.313,2.386,1.07);
  rod(lamp,iron,[0,0,0],[0,-.094,0],.016);
  rod(lamp,iron,[0,-.079,0],[0,-.147,0],.038,.134);
  rod(lamp,new T.MeshBasicMaterial({color:0xffdfa1}),[0,-.149,0],[0,-.322,0],.103,.057);
  for(let i=0;i<6;i++){
    const x=Math.cos(i*pi/3),z=Math.sin(i*pi/3);
    rod(lamp,iron,[.113*x,-.137,.113*z],[.061*x,-.332,.061*z],.009);
  }
  rod(lamp,iron,[0,-.327,0],[0,-.39,0],.075,.012);
  floor(g,'pebbles',3.51,-.105,2.29,3.46,4.26,3.46/1.52,4.26/1.52);
  box(g,0x534d46,1.808,-.053,2.988,.059,.106,2.799);
  for(const z of [.405,4.035]){
    box(g,'ashlar',5.147,.895,z,.245,2.19,.788);
    box(g,white,5.145,1.981,z,.32,.133,.838);
  }
  box(g,enamel,5.292,.218,.354,.031,.671,.46);
  box(g,0x514b41,5.28,1.136,4.094,.031,.32,.239);
  box(g,0x817b74,5.18,-.152,2.21,.28,.11,2.86);
  for(const x of [5.087,5.264]){
    const arch=[];
    for(let i=0;i<=20;i++)arch.push([x,2.04+.554*Math.sin(i*pi/20)**.56,.4+.182*i]);
    tube(g,enamel,arch,.018,32);
  }
}

function gateLeaf(g,s){
  const w=1.416,h=1.804;
  const hinge=group(g,5.135,0,2.22-s*w);
  const leaf=face(hinge,0,s*w);
  for(const x of [.016,w])box(leaf,enamel,s*x,.854,0,.032,h,.033);
  for(const y of [-.048,1.756])box(leaf,enamel,s*w/2,y,0,w,.025,.028);
  // Clip diagonal iron bars to the rectangular frame.
  for(const slope of [-1,1])for(let k=-3;k<=4;k++){
    const b=k*h/4,m=slope*h/w;
    const x=Math.max(0,Math.min(-b/m,(h-b)/m)),u=Math.min(w,Math.max(-b/m,(h-b)/m));
    if(u-x>.01)rod(leaf,enamel,[s*x,b+m*x-.048,slope*.008],[s*u,b+m*u-.048,slope*.008],.008);
  }
  if(s===1){
    box(leaf,enamel,.085,.85,0,.17,.277,.041).rotation.z=pi/4;
    box(leaf,enamel,1.094,1.412,.038,.244,.353,.066);
    panel(leaf,'parking',1.094,1.412,.074,.208,.31);
    oval(leaf,brass,.065,.817,.033,.026,.041,.024);
  }
  bake(leaf);
  return hinge;
}

export function openings(g,scene){
  const leaves=[gateLeaf(g,-1),gateLeaf(g,1)];
  const door=group(scene,1.6,0,.585);
  box(door,0x4b291b,0,1.035,.483,.056,2.07,.966);
  panel(door,'wood',.033,1.035,.483,.966,2.07,pi/2);
  panel(door,'entry',-.033,1.035,.483,.966,2.07,-pi/2);
  for(const y of [.204,.45,.723,1.114,1.639])box(door,0x36272a,-.051,y,.483,.028,.021,.961);
  for(const s of [-1,1]){
    rod(door,brass,[0,.972,.887],[s*.089,.972,.887],.021);
    rod(door,brass,[s*.089,.972,.887],[s*.089,.972,.778],.014);
  }
  bake(door);
  door.name='entryDoor';
  // Line the reveal between the outside trim and the inward hinge.
  const reveal=group(scene);
  for(const z of [.569,1.567])box(reveal,0x52382a,1.676,1.035,z,.153,2.07,.041);
  box(reveal,0x52382a,1.676,2.092,1.068,.153,.056,1.04);
  bake(reveal);
  return ({x,z},camera)=>{
    // Let the following camera pass before closing either panel behind it.
    const d=x-5.14,c=camera.x-5.14;
    const {smoothstep}=T.MathUtils;
    const gate=d*c<=0?1:1-Math.min(smoothstep(Math.abs(d),1.68,3.23),smoothstep(Math.abs(c),1.48,2.05));
    leaves[0].rotation.y=-pi*.5*gate;
    leaves[1].rotation.y=pi*.5*gate;
    const playerDistance=Math.hypot(x-1.6,z-1.07);
    const cameraDistance=Math.hypot(camera.x-1.6,camera.z-1.07);
    const open=1-Math.min(smoothstep(playerDistance,1.57,2.61),smoothstep(cameraDistance,.75,1.53));
    door.rotation.y=-pi*.5*open;
    return {gate,open};
  };
}

export function motorcycle(g){
  const a=group(g,3.828,-.105,.537);
  shadow(a,0,0,0,2.81,.957);
  for(const x of [-.631,.631]){
    const wheel=group(a,x,.292,0);
    const tire=new T.Mesh(new T.TorusGeometry(.232,.064,8,30),new T.MeshStandardMaterial({color:0x16181c}));
    wheel.add(tire);
    const rim=new T.Mesh(new T.TorusGeometry(.181,.014,6,30),new T.MeshStandardMaterial({color:zinc}));
    wheel.add(rim);
    rod(wheel,zinc,[0,0,-.08],[0,0,.08],.059);
    for(let i=0;i<7;i++)rod(wheel,zinc,[0,0,0],[.176*Math.cos(i*.898),.176*Math.sin(i*.898),0],.01);
    rod(a,iron,[0,.57,0],[x,.293,0],.045);
    oval(a,0xbbc1c1,x,.583,0,.245,.05,.104);
  }
  rod(a,zinc,[-.631,.29,0],[-.402,.972,0],.048);
  rod(a,iron,[-.402,.995,-.265],[-.402,.995,.265],.019);
  oval(a,0x27282b,-.58,.878,0,.134,.123,.116);
  oval(a,white,-.693,.881,0,.035,.083,.083);
  oval(a,0xd37328,-.571,.819,.129,.046,.036,.03);
  oval(a,iron,0,.404,0,.302,.201,.159);
  soft(a,'clothCover',.13,.557,0,.82,.582,.443,.097);
  soft(a,0x275749,.158,.822,0,.93,.133,.459,.063);
  soft(a,0x859991,-.326,.916,.02,.28,.469,.52,.067).rotation.z=-.36;
  box(a,iron,.663,.72,0,.319,.081,.32);
  soft(a,0x171a20,.684,.963,0,.474,.367,.506,.126);
  soft(a,0x797b71,.692,.967,0,.482,.051,.517,.021);
  oval(a,0xa31113,.827,.674,0,.039,.061,.115);
  rod(a,zinc,[.388,.312,.142],[.845,.409,.142],.058);
}
