import * as T from 'three';
import {group,box,cyl,mesh,oval,rod,tube,panel,maps,white,brass,iron,pi} from '../navidad/mesh.js';
import {runs,riser} from './upperPlan.js';
import {rearX} from './walk.js';
import {sheet,soft,fan,curtain,picture,hat,bag} from './house.js';

const trim=0x4e3227, rail=0x38272a;
function wall(g,x,z,w,yaw=0,tile=false){
  const a=group(g,x,0,z);a.rotation.y=yaw;
  sheet(a,0xe4d3ac,0,.64,0,w,1.28);
  sheet(a,tile?'tile':'plaster',0,2.14,0,w,1.72,0,0,w/(tile?.247:1.62),tile?7:1);
  box(a,trim,0,1.28,.006,w,.018,.016);
  box(a,tile?trim:'terrazzo',0,.044,.009,w,.088,.018);
  return a;
}
function shell(g){
  const ground=new T.MeshStandardMaterial({map:maps.terrazzo,color:0xdfebe2});
  const endX=rearX(-2.32);
  for(const [x,z,w,d] of [[.5,.985,2.16,1.65],[(1.58+endX)/2,2.755,1.58-endX,1.89]]){
    sheet(g,ground,x,0,z,w,d,0,-pi/2,w/.54,d/.54,.042);
    sheet(g,'plaster',x,3,z,w,d,0,pi/2);
  }
  sheet(g,'terrazzo',.55,0,.08,1.04,.16,0,-pi/2,2,.3);
  wall(g,-.275,.16,.61);
  wall(g,1.325,.16,.51);
  sheet(g,'plaster',.55,2.58,.16,1.04,.84);
  wall(g,-.58,.985,1.65,pi/2);
  wall(g,1.58,.36,.4,-pi/2);
  wall(g,1.58,2.64,2.12,-pi/2);
  sheet(g,'plaster',1.58,2.56,1.07,1.02,.88,-pi/2);
  wall(g,endX,2.21,.8,pi/2);
  wall(g,endX,3.655,.09,pi/2);
  sheet(g,'plaster',endX,2.55,3.11,1,.9,pi/2);
  sheet(g,'plaster',.48,2.66,3.7,2.2,.68,pi);
  // Through jambs connect the two rooms across the terrazzo passage.
  for(const [x,z,end,yaw] of [[-3.36,1.81,-.58,0],[-3.36,3.7,-.62,pi]]){
    wall(g,(x-.47+endX)/2,z,x-.47-endX,yaw);
    wall(g,(x+.47+end)/2,z,end-x-.47,yaw);
    const a=group(g,x,0,z);a.rotation.y=yaw;
    sheet(a,'plaster',0,2.55,0,.94,.9);
    for(const side of [-1,1])box(a,trim,side*.462,1.02525,-.06,.062,2.0505,.171);
    box(a,trim,0,2.088,-.06,.986,.075,.171);
    box(a,'terrazzo',0,-.023,-.06,.94,.046,.12);
  }
  fan(g,.521,1.99,true);
  for(const x of [-.58,1.58])box(g,trim,x,1.28,x<0?1.809:2.209,.042,.032,.042);
  for(const z of [1.87,2.04])oval(g,new T.MeshBasicMaterial(),1.516,2.669,z,.057,.062,.064);
}
function entrance(g){
  const a=group(g,1.58,0,1.069);a.rotation.y=-pi/2;
  for(const s of [-1,1])box(a,trim,s*.525,1.0395,-.084,.066,2.079,.247);
  box(a,trim,0,2.115,-.084,1.116,.072,.247);
  box(a,'terrazzo',0,-.032,-.101,1.02,.064,.202);
  box(a,trim,.824,1.415,.031,.156,.195,.066);
  tube(a,0x18345b,[[.828,1.318,.091],[.79,.831,.081],[.85,.819,.081],[.853,1.324,.091]],.009);
  for(let i=0;i<4;i++)rod(a,iron,[.756+i*.037,1.32,.092],[.726+i*.037,1.236,.118],.012);
  soft(a,iron,1.044,.46,.079,.438,.55,.15);
  panel(a,'heater',1.044,.46,.156,.429,.547);
  sheet(g,0x49533a,1.286,.005,2.319,.506,.813,0,-pi/2);
  sheet(g,'rug',-.302,.006,3.37,.737,.524,0,-pi/2);
  const b=group(g,-.348,0,.712);b.rotation.y=pi/2;
  // The two doors beside the bike swing independently of the baked shell.
  box(b,'cherry',.25,.949,0,.51,1.898,.443);
  box(b,0x422217,-.25,.949,-.206,.5,1.898,.031);
  box(b,'cherry',-.495,.949,0,.02,1.898,.443);
  for(const y of [.015,1.49,1.883])box(b,'cherry',-.245,y,0,.49,.03,.443);
  for(let i=2;i<4;i++){
    const x=(i-1.5)*.246;
    box(b,'cherry',x,.952,.228,.241,1.862,.023);
    const u=x+(i%2?-.083:.083);
    tube(b,0xa99c8c,[[u,.81,.238],[u,.897,.275],[u,.991,.238]],.008);
  }
}
function bicycle(g){
  const b=group(g,-.231,0,1.689);
  for(const z of [-.387,.387])rod(b,iron,[-.269,.039,z],[.269,.039,z],.029);
  box(b,iron,0,.081,0,.05,.062,.812);
  oval(b,iron,0,.238,-.031,.097,.201,.316);
  cyl(b,0x77797a,0,.23,-.046,.134,.213).rotation.z=pi/2;
  for(const s of [-1,1]){
    const z=-.046+s*.129;
    rod(b,iron,[s*.119,.231,-.046],[s*.119,.231,z],.012);
    box(b,iron,s*.153,.231,z,.095,.03,.08);
    tube(b,iron,[[0,.928,.435],[s*.185,1,.445],[s*.192,1.105,.375],[s*.183,1.134,.236]],.018);
  }
  rod(b,iron,[0,.057,.237],[0,.955,.449],.033);
  rod(b,iron,[0,.24,-.132],[0,.843,-.249],.033);
  oval(b,iron,0,.839,-.248,.123,.048,.155);
  box(b,iron,0,.987,.433,.146,.071,.107);
}
function fruit(g){
  const a=group(g,-1.051,0,2.073);
  box(a,'oak',0,.396,0,.84,.792,.438);
  soft(a,white,0,.679,0,.868,.274,.464,.035);
  panel(a,'lace',0,.677,.233,.862,.258,0,0,2);
  oval(a,brass,0,.829,0,.363,.045,.164);
  for(let i=0;i<9;i++)oval(a,i%2?0xc12b23:0x7f1f14,.192*Math.sin(i*4),.912+.046*Math.cos(i*2),.066*Math.cos(i*4),.056,.057,.052);
  for(let j=0;j<4;j++)tube(a,0xeec34f,[[-.33,.97,.038*j],[-.206,.935,.038*j],[-.141,.987,.038*j]],.021);
  hat(a,.191,1.022,0);
  picture(g,'snow',-1.051,1.686,1.84,.436,.454,0);
}
function garland(g,x,y,z){
  for(let i=0;i<74;i++){
    const t=i/73;
    const o=mesh(g,new T.OctahedronGeometry(.033),[0xffdf73,0xe49c21,0xb97b19][i%3],x+.516*t,y-.137*Math.abs(Math.sin(t*2*pi))+.016*Math.sin(i*42),z+.022*Math.cos(i*5));
    o.rotation.z=i;
  }
}
function stairs(g){
  wall(g,.48,5.82,2.2,pi,true);
  wall(g,-.62,4.76,2.12,pi/2,true);
  wall(g,1.58,4.76,2.12,-pi/2,true);
  curtain(g,'linen',1.494,1.284,4.696,1.38,1.73,-pi/2);
  sheet(g,'plaster',.065,3.002,3.7,1.37,.164,pi);
  box(g,'door',.48,.021,4.76,2.16,.042,2.08);
  for(let i=0;i<9;i++)sheet(g,'door',.48,.046,3.8178+i*.2355,2.2,.232,0,-pi/2,1,.25);
  for(const {axis,start,end,across,first,n} of runs){
    const side=axis==='x',d=Math.abs(end-start)/n;
    const a=side?group(g,start,0,across):group(g,across,0,start);
    a.rotation.y=side?pi/2:end<start?pi:0;
    for(let j=0;j<n;j++){
      const h=(first+j)*riser,u=(j+.5)*d;
      soft(a,'door',0,h-.026,u,.736,.052,d+.023,.014);
      for(const s of [-1,1])box(a,rail,s*.19,h-.095,u,.036,.145,.054);
    }
    for(const s of [-1,1])rod(a,rail,[s*.19,(first-.5)*riser-.149,0],[s*.19,(first+n-.5)*riser-.149,n*d],.037);
    rod(a,'door',[.359,(first-.5)*riser+.74,0],[.359,(first+n-.5)*riser+.74,n*d],.034);
    for(const j of [0,n-1])box(a,rail,.359,(first+j)*riser+.34,(j+.5)*d,.034,.8,.034);
  }
  for(const [x,i,w] of [[-.23,6,.78],[1.165,10,.83]])box(g,'door',x,i*riser-.03,5.43,w,.06,.78);
  for(const x of [.158,.752])box(g,rail,x,1.502,4.898,.065,3,.065);
  garland(g,.18,.91,4.793);garland(g,.18,1.87,4.839);
  box(g,'oak',.509,.596,4.827,.568,1.11,.334);
  for(let i=0;i<3;i++)panel(g,'trophies',.509,.25+.349*i,4.655,.529,.319,pi);
  box(g,'oak',1.147,.511,5.513,.658,.953,.46);
  sheet(g,0xe0c395,1.147,.511,5.276,.651,.936,pi);
  oval(g,0x8d2423,1.154,1.13,5.419,.144,.155,.159);
  oval(g,iron,1.154,1.149,5.351,.141,.08,.128);
}
export const tree=[.51,.74,4.284];
function decorations(g){
  const a=group(g,...tree);
  box(a,0xc39863,0,-.601,0,.423,.186,.342);
  cyl(a,trim,0,-.11,0,.024,.81);
  const spike=new T.ConeGeometry(1,1,5,1,true);
  for(let j=0;j<9;j++){
    const r=.309-j*.029,h=-.361+j*.103;
    rod(a,0x15412b,[0,h,0],[0,h+.285,0],r*.78,.001);
    for(let k=0;k<24;k++){
      const t=k*2.4+j*9;
      const branch=mesh(a,spike,[0x335c36,0x1e492d,0x173b22,0x466139][k%4],r*.62*Math.sin(t),h+.043+.028*Math.cos(k),r*.62*Math.cos(t),.052,r*1.05,.055);
      branch.rotation.set(1.984,t,0,'YXZ');
      branch.rotateY(k);
    }
    for(let k=0;k<4;k++){
      const t=j*2.183+k*pi/2+.19*Math.cos(j*77+k*5);
      oval(a,(Math.floor(j*1.42)+k)%2?0xe3ac33:0xbc0532,r*1.06*Math.sin(t),h+.01,r*1.06*Math.cos(t),.037,.039,.037);
    }
  }
  for(const [x,z,c] of [[.989,4.016,0xff9021],[.107,4.029,0xffdf18],[.885,4.46,0xca4145]]){
    const b=bag(g,x,.049,z,0xbe885b);b.rotation.y=x*3;
    oval(b,c,0,.325,0,.115,.129,.11);
    hat(b,0,.417,0);
  }
  for(let i=0;i<4;i++){
    const shoe=group(g,i<2?.267+.132*i:.444+.132*(i-2),i<2?.036:.082,i<2?3.482:3.842);
    shoe.rotation.y=i*.17;
    oval(shoe,white,0,0,0,.059,.026,.138);
    oval(shoe,iron,0,.042,0,.059,.06,.136);
    oval(shoe,i<2?white:0x101113,0,.085,.036,.047,.027,.063);
  }
}
export function hall(g){
  shell(g);entrance(g);bicycle(g);fruit(g);stairs(g);decorations(g);
}
