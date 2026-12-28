import * as T from 'three';
import {box,group,cyl,mesh,oval,rod,tube,panel,pi,maps,white,iron} from '../navidad/mesh.js';
import {sheet,soft} from './house.js';

const cream=0xfff2d7;
function slider(g){
  const wood=0x502519;
  for(const x of [.42,2.36])box(g,wood,x,1.133,3.3,.085,2.266,.177);
  for(const y of [.012,2.219])box(g,wood,1.39,y,3.3,1.98,y<1?.024:.103,.174);
  // Park both gridded glass leaves on the right as seen from the kitchen.
  for(const z of [3.264,3.331]){
    for(let i=0;i<=3;i++)box(g,wood,.451+i*.31,1.1,z,.038,2.19,.051);
    for(let i=0;i<=5;i++)box(g,wood,.916,.069+i*.413,z,.954,.043,.044);
  }
  rod(g,0xb0844f,[1.33,.852,3.205],[1.33,1.043,3.205],.016);
  rod(g,wood,[.199,2.361,3.168],[2.56,2.361,3.168],.023);
  for(let i=0;i<49;i++){
    const x=.201+i*.049,y=2.365+.061*Math.sin(i*1.7);
    const leaf=mesh(g,new T.OctahedronGeometry(1),[0x36622d,0x658530,0x234d28][i%3],x,y,3.14,.056,.103,.032);
    leaf.rotation.z=i*1.8;
  }
  const c=sheet(g,'net',.5,1.263,3.132,.59,2.166,pi,0,2,3,.018);
  const p=c.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i);
    p.setXYZ(i,x*(.72+y*.29)+.116*(1-y),y,.032*Math.sin(x*70));
  }
  c.geometry.computeVertexNormals();
}
function bicycle(g){
  const a=group(g,2.52,0,5.124);
  for(const x of [-.467,.467]){
    mesh(a,new T.TorusGeometry(.298,.031,7,32),iron,x,.33,0);
    for(let i=0;i<10;i++){
      const u=Math.cos(i*pi/10)*.281,v=Math.sin(i*pi/10)*.281;
      rod(a,0xbabab4,[x-u,.33-v,0],[x+u,.33+v,0],.003);
    }
  }
  const orange=0xf18a1f;
  for(const [x,y,u,v] of [[-.467,.33,-.13,.323],[-.467,.33,-.215,.805],[-.13,.323,-.215,.805],[-.13,.323,.31,.71],[-.215,.805,.31,.71],[.467,.33,.27,.855]]){
    rod(a,orange,[x,y,0],[u,v,0],.02);
  }
  rod(a,iron,[.27,.855,-.217],[.27,.855,.217],.019);
  oval(a,iron,-.215,.84,0,.118,.035,.07);
}
function clothes(g){
  const line=x=>2.211-.308*Math.sin(x*pi/3.6);
  tube(g,0xe4a624,Array.from({length:15},(_,i)=>[3.6*i/14,line(3.6*i/14),4.689]),.008);
  tube(g,0xf7bc32,[[0,2.28,3.67],[1.61,1.972,3.75],[3.6,2.25,4.166]],.006);
  for(let i=0;i<10;i++){
    const x=.538+.148*i,a=group(g,x,line(x),4.689);a.rotation.y=1.046;
    const c=[white,0x464653,0x9d1f33,cream,0x808181,white,iron,'denim',white,'denim'][i];
    tube(a,iron,[[-.204,-.18,0],[0,-.101,0],[0,.015,0],[.04,0,0]],.007,9);
    rod(a,iron,[0,-.101,0],[.204,-.18,0],.007);
    const fabric=soft(a,c,0,-.489,0,.411,.686+.093*Math.cos(i*4),.063,.03);
    const p=fabric.geometry.attributes.position;
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),y=p.getY(j);
      p.setXYZ(j,x*(1-.21*y),y+.017*Math.sin(26*x+i),p.getZ(j)+.022*Math.sin(52*x+i));
    }
    fabric.geometry.computeVertexNormals();
    for(const s of [-1,1])soft(a,c,s*.218,-.265,.011,.136,.228,.079,.035).rotation.z=s*.413;
  }
  soft(g,white,2.748,line(2.748)-.455,4.69,.654,.927,.049,.023);
  box(g,cream,2.748,line(2.748)-.818,4.656,.644,.024,.023);
}
function storage(g){
  box(g,0xba8957,.919,1.163,5.351,1.781,2.326,.476);
  for(let i=0;i<4;i++){
    const x=.269+i*.436;
    box(g,0xdbac77,x,1.166,5.1,.426,2.29,.032);
    box(g,iron,x+.154,1.058,5.069,.029,.127,.035);
  }
  panel(g,'bars',.007,1.426,4.179,1.087,1.434,pi/2);
  for(let i=0;i<8;i++)box(g,white,.036,1.43,3.661+i*.15,.03,1.658,.021);
  soft(g,white,.343,.407,4.168,.496,.088,.52,.033);
  soft(g,white,.151,.669,4.168,.074,.497,.52,.03);
  soft(g,0x219bac,.29,.528,4.168,.264,.188,.391,.078);
  for(const x of [.14,.532])for(const z of [3.953,4.368])box(g,white,x,.192,z,.039,.384,.039);
  const a=group(g,1.454,0,4.503);
  cyl(a,iron,0,.735,0,.175,.066);
  cyl(a,'leaves',0,.771,0,.162,.02);
  mesh(a,new T.TorusGeometry(.161,.013,6,26),iron,0,.273,0).rotation.x=pi/2;
  for(const x of [-.113,.113])for(const z of [-.113,.113])rod(a,iron,[x,.73,z],[x*1.15,.012,z*1.15],.014);
}
function gardenDoor(g){
  const a=group(g,3.6,0,3.3);a.rotation.y=-pi/2;
  // The hinged screen opens out into the patio along the fixed pane.
  const door=group(a,.86,0,0);door.rotation.y=-pi/2;
  box(door,white,-.42,.29,-.009,.84,.58,.029);
  for(const x of [-.82,-.41,0])box(door,white,x,1.033,0,.031,2.066,.044);
  for(const y of [.58,2.06])box(door,white,-.42,y,0,.84,.039,.046);
  box(door,iron,-.74,.835,.039,.139,.029,.039);
  for(let i=0;i<8;i++){
    box(door,white,-.42,.7+i*.17,0,.84,.012,.014);
    box(a,white,1.58,.7+i*.17,.024,1.44,.012,.014);
  }
  for(const x of [1.33,1.81])box(a,white,x,1.32,.024,.026,1.5,.031);
  box(a,'masonry',1.58,.29,-.047,1.44,.58,.082);
  sheet(a,'masonry',1.58,.29,0,1.44,.58,0,0,2);
  sheet(a,white,1.15,2.71,0,2.3,.58);
  for(const x of [.022,.86,2.278])box(a,white,x,1.217,.031,.046,2.434,.05);
  box(a,white,1.58,.587,.034,1.44,.051,.062);
  for(const y of [2.062,2.42])box(a,white,1.15,y,.034,2.288,.051,.062);
  sheet(a,0xffd623,.548,.005,.388,.747,.593,0,-pi/2);
  rod(a,0x7f3eab,[1.209,.013,.27],[1.209,.325,.27],.136,.198);
  soft(a,0xb4bfc1,1.209,.325,.391,.29,.047,.28);
  cyl(a,0xc41823,1.59,.244,.309,.113,.482);
  oval(a,0xd91421,1.59,.475,.309,.112,.058,.111);
  box(a,iron,1.59,.56,.309,.16,.061,.04);
  tube(a,iron,[[1.59,.532,.342],[1.466,.46,.427],[1.427,.128,.426]],.014);
  for(let i=0;i<4;i++){
    const z=.372+i*.151;
    rod(a,i%2?0x224c91:0x8d633d,[.059,.08,z],[.041,1.533,z+.101],.015);
    box(a,i%2?0x244c97:iron,.061,.05,z,.108,.093,.147);
  }
}
export function laundry(g){
  slider(g);
  sheet(g,'terra',1.8,0,4.45,3.6,2.3,0,-pi/2,12,8,.055);
  sheet(g,'plaster',0,1.5,4.45,2.3,3,pi/2);
  sheet(g,'plaster',1.8,1.5,5.6,3.6,3,pi);
  for(const [x,w] of [[.21,.42],[2.98,1.24]])sheet(g,white,x,1.5,3.3,w,3);
  sheet(g,white,1.39,2.62,3.3,1.94,.76);
  const roof=new T.MeshBasicMaterial({map:maps.roof});
  const slope=group(g,1.8,2.86,4.45);
  slope.rotation.z=-.069;
  sheet(slope,roof,0,0,0,3.61,2.3,0,pi/2,8,4);
  for(let i=0;i<=16;i++)box(g,white,i*.225,2.824-i*.0155+.124,4.45,.026,.046,2.29);
  for(const z of [3.52,4.44,5.37])box(g,white,1.8,2.754,z,3.61,.135,.077).rotation.z=-.069;
  storage(g);bicycle(g);clothes(g);gardenDoor(g);
}
