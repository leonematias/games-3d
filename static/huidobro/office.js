import * as T from 'three';
import {box,group,cyl,mesh,oval,rod,tube,panel,pi,maps,white,iron,brass,bake} from '../navidad/mesh.js';
import {sheet,soft,bag} from './house.js';

const walnut=0x52291b,cream=0xfff3ca,black=0x16161c,steel=0xb5b7b8,red=0xb30a22;
function windowWall(g){
  const a=group(g,0,1.48,0);
  box(a,walnut,0,0,.031,1.34,1.44,.062);
  box(a,white,0,.979,.04,1.37,.51,.082);
  box(a,walnut,0,-.70,.061,1.39,.054,.142);
  for(const side of [-1,1]){
    const leaf=group(a,side*.65,0,.088);
    leaf.rotation.y=-side*.38;
    const center=side*.272;
    panel(leaf,new T.MeshBasicMaterial({color:0xb7b7b3}),center,0,0,.54,1.38);
    for(const x of [0,center,2*center])box(leaf,walnut,x,0,.01,x===center?.022:.053,1.42,.062);
    for(const y of [-.68,-.23,.23,.68])box(leaf,walnut,center,y,.01,.55,Math.abs(y)>.4?.061:.026,.055);
  }
  rod(a,steel,[-.742,.795,.136],[.742,.795,.136],.011);
  const gauze=new T.MeshBasicMaterial({map:maps.gauze,color:new T.Color().setScalar(1.18)});
  const fabric=sheet(a,gauze,0,.077,.142,1.294,1.494,0,0,1,1,.011);
  const p=fabric.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),t=x*46;
    p.setXYZ(i,x,p.getY(i)+.016*Math.sin(t*.52),.023*Math.sin(t)+.009*Math.sin(t*2.1));
  }
  for(let i=0;i<14;i++)mesh(a,new T.TorusGeometry(.018,.004,5,10),iron,-.61+i*.094,.79,.147).rotation.y=pi/2;
  rod(a,red,[-.243,-.63,.107],[-.243,-.63,.242],.019);
  for(const z of [.107,.242])cyl(a,red,-.243,-.63,z,.041,.041).rotation.x=pi/2;
  box(g,black,1.176,.449,.082,.286,.789,.161);
  for(let i=0;i<9;i++)box(g,iron,1.176,.82-.012*i,.165,.26,.006,.012);
}
function shell(g){
  for(const [x,z,width,yaw] of [[.36,0,4.32,0],[2.52,1.44,2.88,-pi/2],[.36,2.88,4.32,pi],
    [-1.8,.685,1.37,pi/2],[-1.8,2.595,.57,pi/2]]){
    const a=group(g,x,0,z);a.rotation.y=yaw;
    sheet(a,'plaster',0,1.5,0,width,3,0,0,width/1.8,1.5);
    box(a,0x9c6337,0,.035,.012,width,.07,.024);
    box(a,white,0,2.92,.017,width,.16,.034);
  }
  sheet(g,'plaster',-1.8,2.55,1.84,.94,.9,pi/2);
  sheet(g,'plaster',.36,3,1.44,4.32,2.88,0,pi/2,2,2);
  const oak=new T.MeshStandardMaterial({map:maps.sanded,color:0xc8bdb3});
  sheet(g,oak,.36,0,1.44,4.32,2.88,0,-pi/2,8,4,.043);
  // The leaf opens along the right jamb as seen from the passage.
  box(g,'door',-1.363,1.021,2.306,.872,2.042,.048);
  rod(g,brass,[-.993,.934,2.212],[-.993,.934,2.386],.021);
  rod(g,brass,[-.993,.934,2.375],[-1.107,.934,2.375],.015);
  box(g,cream,-1.784,1.252,1.284,.032,.119,.078);
  windowWall(group(g,.36));
  const lamp=group(g,.36);
  cyl(lamp,white,0,2.946,1.44,.077,.108);
  cyl(lamp,steel,0,2.79,1.44,.014,.237);
  oval(lamp,steel,0,2.651,1.44,.14,.081,.14);
  cyl(lamp,red,0,2.591,1.44,.102,.051);
  const light=new T.MeshBasicMaterial({color:0xfffdf5});
  for(let j=0;j<3;j++){
    const a=group(lamp,0,2.56,1.44);a.rotation.y=2*pi*j/3;
    rod(a,[0xe4ae36,0x276098,red][j],[.04,0,0],[.091,-.071,0],.031,.044);
    oval(a,light,.106,-.101,0,.039,.054,.039);
  }
}
export function officeFan(room){
  const rotor=group(room,-3.76,2.659,-.47);
  for(let i=0;i<4;i++){
    const a=group(rotor);a.rotation.y=pi*i/2;
    soft(a,white,.368,0,0,.536,.019,.129,.008).rotation.x=.147;
  }
  return bake(rotor);
}
function wardrobe(g){
  box(g,0x865325,.946,1.089,3.324,1.63,2.178,.496);
  for(let i=0;i<4;i++){
    const x=.946+(i-1.5)*.406;
    for(const [bottom,top] of [[1.58,2.176],[i<2?.406:.066,1.574]]){
      const y=(bottom+top)/2;
      box(g,'honey',x,y,3.061,.402,top-bottom,.036);
      const u=x+(i%2?-.155:.155),v=top>2?1.68:y;
      tube(g,brass,[[u,v-.051,3.048],[u,v-.049,3.019],[u,v+.049,3.019],[u,v+.051,3.048]],.007);
    }
  }
  for(const y of [.15,.322]){
    box(g,'honey',.54,y,3.061,.806,.166,.036);
    for(const x of [.267,.813])rod(g,brass,[x-.047,y,3.025],[x+.047,y,3.025],.009);
  }
  soft(g,black,.681,.317,2.866,.37,.61,.27,.052);
  soft(g,iron,.681,.332,2.728,.319,.322,.044,.021);
  for(let i=0;i<3;i++)soft(g,[white,0x233466,red][i],.681,.643+.038*i,2.854,.293,.039,.214);
  // Small table beside the door, helmet, gift bags and coat hooks.
  box(g,'honey',-.118,.685,3.358,.49,.039,.462);
  for(const x of [-.345,.109])box(g,'honey',x,.332,3.358,.029,.664,.46);
  oval(g,black,.002,.83,3.296,.126,.134,.135);
  oval(g,steel,.002,.852,3.222,.124,.078,.091);
  bag(g,-.219,.704,3.34,0xf3661a).scale.set(.59,.84,1);
  box(g,walnut,-.111,1.54,3.573,.418,.077,.05);
  for(const x of [-.26,-.111,.038])rod(g,brass,[x,1.539,3.55],[x,1.497,3.487],.009);
  soft(g,0x27303e,-.108,1.29,3.496,.206,.336,.179,.077);
  soft(g,black,-.108,1.22,3.401,.19,.136,.076,.033);
  soft(g,walnut,-.134,.431,2.988,.36,.06,.347);
  soft(g,0x99643a,-.134,.617,2.816,.361,.329,.048);
  cyl(g,steel,-.134,.214,2.988,.024,.428);
  for(const angle of [0,pi/2])box(g,steel,-.134,.036,2.988,.447,.056,.043).rotation.y=angle;
}
function bed(g){
  const a=group(g,1.362,0,1.277);
  box(a,walnut,0,.196,0,.824,.375,1.944);
  soft(a,white,0,.391,0,.873,.261,1.981,.073);
  for(let j=0;j<19;j++)box(a,[0x30466d,white,0xa5312e,white][j%4],(j-9)*.044,.364,-.992,.044,.254,.009);
  const blanket=soft(a,'throw',0,.276,.031,.916,.514,1.976,.068,.011);
  const p=blanket.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    p.setXYZ(i,x+.01*Math.sin(32*z+5*y),y+.009*Math.sin(23*z+x*6),z+.007*Math.cos(x*28));
  }
  blanket.geometry.computeVertexNormals();
  for(let i=0;i<54;i++){
    const x=-.412+i*.0155;
    rod(a,white,[x,.508,-.947],[x+.009,.428+.018*Math.sin(i*8),-.999],.004);
  }
}
function swivel(g,x,z,large){
  const a=group(g,x,0,z),c=large?black:red;
  a.rotation.y=large?-.32:.13;
  cyl(a,iron,0,.238,0,.033,.354);
  for(let i=0;i<5;i++){
    const leg=group(a);leg.rotation.y=2*pi*i/5;
    rod(leg,black,[0,.124,0],[.297,.066,0],.03);
    cyl(leg,black,.297,.04,0,.041,.049).rotation.z=pi/2;
  }
  soft(a,c,0,.459,0,large?.504:.435,.105,.431,.05);
  box(a,black,0,.621,.213,.071,.351,.033);
  soft(a,black,0,.798,.215,large?.509:.397,large?.516:.253,.073,.035);
  soft(a,c,0,.798,.18,large?.481:.391,large?.51:.249,.069,.033);
  if(large){
    for(const s of [-1,1])tube(a,black,[[s*.235,.447,-.154],[s*.269,.654,-.137],[s*.27,.65,.164],[s*.232,.461,.179]],.021);
    soft(a,black,0,.629,-.014,.384,.259,.276,.095);
    soft(a,white,0,1.033,.21,.602,.081,.196,.04);
    soft(a,white,0,.874,.271,.396,.33,.07,.034);
    for(const s of [-1,1])soft(a,white,s*.239,.979,.235,.123,.189,.139,.044).rotation.z=s*.4;
  }
}
function desks(g){
  for(const [x,w,c] of [[-.806,1.338,cream],[.383,1.019,'honey']]){
    box(g,c,x,.75,.413,w,.04,.536);
    for(const s of [-1,1])box(g,'honey',x+s*(w/2-.02),.367,.413,.034,.734,.52);
  }
  for(const y of [.51,.664]){
    soft(g,cream,-.397,y,.461,.445,.145,.454);
    cyl(g,steel,-.397,y,.698,.027,.031).rotation.x=pi/2;
  }
  for(const y of [.068,.569])box(g,'honey',.383,y,.415,1.008,.027,.511);
  box(g,0xb2a492,.699,.272,.466,.275,.384,.361);
  for(let j=0;j<6;j++){
    box(g,[white,0x37323c,0xa13137][j%3],.09,.592+j*.023,.47,.246,.022,.347).rotation.y=.05*Math.sin(j);
    box(g,white,.129,.773+j*.002,.435,.222,.002,.294).rotation.y=j*.046;
  }
  soft(g,0x37768a,.033,.797,.418,.128,.032,.196);
  cyl(g,white,-.937,.781,.29,.079,.026);
  tube(g,black,[[-.937,.78,.29],[-.937,.978,.29],[-1.035,1.04,.323]],.011);
  rod(g,white,[-1.035,1.04,.323],[-1.092,.975,.349],.028,.076);
  box(g,black,-.281,.885,.33,.057,.227,.166);
  for(let i=0;i<5;i++)box(g,0x56dfa7,-.281,.81+.027*i,.415,.007,.007,.004);
  rod(g,black,[-.199,.796,.537],[-.434,.796,.59],.035,.024);
  tube(g,black,[[-.43,.796,.59],[-.513,.796,.602],[-.521,.798,.557],[-.494,.798,.547]],.009);
  for(const x of [-1.276,-.758]){
    oval(g,x<-1?walnut:0x142033,x,.799,.538,.096,.08,.101);
    oval(g,0xc59251,x,.782,.635,.094,.012,.085);
  }
  // Laptop on the oak desk, beside the stack of papers.
  const laptop=group(g,.465,.774,.435);
  soft(laptop,steel,0,.008,0,.395,.016,.27,.006);
  soft(laptop,black,0,.142,-.126,.395,.252,.017,.008);
  box(laptop,0x707a86,0,.017,.081,.119,.002,.078);
  for(let i=0;i<5;i++)for(let j=0;j<13;j++)
    box(laptop,black,(j-6)*.027,.018,-.098+i*.026,.023,.003,.021);
  swivel(g,-.875,1.014,true);swivel(g,.22,.946,false);
}
export function office(root){
  // Enter toward world −Z (local +X). Local Z = 0 is the left window wall.
  const g=group(root,-5.2,0,-.11);g.rotation.y=pi/2;
  shell(g);wardrobe(group(g,.72,0,-.72));bed(group(g,.72));desks(group(g,.36));
}
