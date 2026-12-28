import * as T from 'three';
import {box,group,cyl,mesh,oval,rod,tube,pi,maps,white,iron,brass,panel} from '../navidad/mesh.js';
import {sheet,soft,fan,curtain,picture,hat,bag} from './house.js';
let seed;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);

function shell(g){
  // The living room opens into the hall between x=.03 and 1.07.
  const ground=new T.MeshStandardMaterial({map:maps.plank,color:0xe8e3df});
  for(let i=0;i<16;i++)for(let j=0;j<5;j++){
    const w=4.96/16,d=.97;
    const tile=sheet(g,ground,-2.15+w*(i+.5),0,-d*(j+.5),d-.003,w-.003,pi/2,-pi/2,1,1,.04);
    const uv=tile.geometry.attributes.uv;
    for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)+i*.435+j*.826,uv.getY(k)*.76+i*.4);
  }
  box(g,0xb9aa97,.33,-.022,-2.425,4.96,.03,4.85);
  sheet(g,'plaster',.33,3,-2.425,4.96,4.85,0,pi/2,3,3);
  for(const [x,z,w,yaw] of [[.33,-4.85,4.96,0],[-2.15,-2.425,4.85,pi/2],[2.81,-2.425,4.85,-pi/2],[-1.06,0,2.18,pi],[1.94,0,1.74,pi]]){
    const a=group(g,x,0,z);a.rotation.y=yaw;
    sheet(a,'plaster',0,1.5,0,w,3,0,0,w/1.6,2,.064);
    box(a,0xb78d60,0,.045,.009,w,.09,.018);
    for(const [y,d] of [[2.91,.032],[2.956,.078],[2.989,.118]])box(a,white,0,y,d/2,w,.055,d);
  }
  sheet(g,'plaster',.55,2.59,0,1.04,.82,pi);
  box(g,0x5b4945,.55,2.169,.078,1.024,.027,.17);
  box(g,white,.55,2.908,-.015,1.042,.055,.032);
  box(g,white,.55,2.956,-.039,1.042,.055,.078);
  box(g,white,.55,2.989,-.059,1.042,.055,.118);
  for(const x of [.048,1.052])box(g,0x50403a,x,1.06575,.064,.061,2.1315,.19);
  box(g,0x50403a,.55,2.163,.064,1.07,.063,.19);
  box(g,'door',1.083,1.05,-.52,.049,2.1,.996);
  for(const s of [-1,1])rod(g,brass,[1.08,.97,-.91],[1.08+s*.087,.97,-.91],.024);
  box(g,0xede4ca,-.15,1.139,-.016,.072,.119,.035);
  curtain(g,'window',.03,1.21,-4.728,2.25,2.17,0);
  fan(g,0,-2.425);
}

function sofa(g){
  const a=group(g,-1.67,0,-2.51);a.rotation.y=pi/2;
  const fabric=new T.MeshStandardMaterial({map:maps.velvet,color:0xb9c1a6});
  for(let j=0;j<4;j++){
    const x=(j-1.5)*.674;
    soft(a,fabric,x,.194,.007,.679,.32,.858,.048);
    soft(a,fabric,x,.397,.095,.68,.172,.697,.079);
    soft(a,fabric,x,.593,-.301,.69,.653,.228,.102,.042).rotation.x=-.144;
  }
  for(const s of [-1,1]){
    soft(a,fabric,s*1.401,.34,.011,.142,.628,.854,.061);
    soft(a,fabric,s*1.391,.621,.012,.18,.161,.866,.078);
  }
  for(const [x,tilt] of [[-1.032,-.13],[.088,.174],[1.015,-.086]]){
    const pillow=soft(a,'stripe',x,.661,-.045,.446,.413,.134,.044,.062);
    pillow.rotation.set(-.271,tilt,tilt);
  }
  bag(a,-1.114,.46,.135,0x127585).rotation.set(-.54,.24,.19);
  const paper=bag(a,-.864,.467,.222,0xc6a16e);
  paper.rotation.set(-.63,-.32,-.33);
  panel(paper,'bag',0,.143,.074,.31,.283);
  picture(a,'portrait',-.577,1.67,-.458,.35,.45,0);
  picture(a,'landscape',.544,1.67,-.458,.35,.45,0);
  box(a,iron,-1.715,.017,0,.23,.034,.21);
  cyl(a,iron,-1.715,.879,0,.008,1.74);
  rod(a,0xb19a77,[-1.715,1.717,0],[-1.715,1.972,0],.226,.096);
  for(const s of [-1,1])for(const t of [-1,1])box(a,'oak',1.811+s*.213,.244,t*.201,.047,.488,.047);
  box(a,'oak',1.811,.506,0,.544,.057,.502);
  cyl(a,white,1.811,.569,0,.1,.048);
  oval(a,white,1.811,.675,0,.079,.119,.079);
  rod(a,0xb3976a,[1.811,.804,0],[1.811,.957,0],.146,.059);
}

function chair(g,x,z,yaw){
  const a=group(g,x,0,z);a.rotation.y=yaw;
  for(const s of [-1,1]){
    box(a,'oak',s*.192,.193,.174,.043,.386,.043);
    box(a,'oak',s*.192,.485,-.202,.041,.97,.048).rotation.x=-.062;
  }
  box(a,'oak',0,.418,0,.427,.064,.42);
  soft(a,0x692b22,0,.463,0,.415,.054,.394,.023);
  for(let j=-2;j<=2;j++)box(a,'oak',j*.061,.71,-.216,.026,.437,.026).rotation.x=-.062;
  for(const y of [.536,.94])box(a,'oak',0,y,-.201-(y-.47)*.062,.412,.066,.04);
  return a;
}

function dining(g){
  const a=group(g,1.113,0,-2.51);
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      chair(a,s*.662,t*.399,-s*pi/2+.035*t);
      box(a,'oak',s*.331,.381,t*.675,.079,.762,.079);
    }
    const end=chair(a,0,s*1.094,s>0?pi:0);
    if(s<0)hat(end,.025,.94,-.203);
  }
  // UVs continue over the rounded ends into the hanging folds.
  const edge=(angle,drop)=>{
    const u=Math.cos(angle),v=Math.sin(angle);
    const r=1/(Math.pow(u,4)+Math.pow(v,4))**.25;
    const fold=drop*(.026+.019*Math.sin(28*angle)+.011*Math.cos(47*angle));
    return [u*(.497*r+fold),.792-drop*(.262+.199*Math.pow(Math.sin(2*angle),6)+.018*Math.cos(25*angle)),v*(.974*r+fold)];
  };
  const pos=[],uv=[],idx=[],n=128;
  for(let j=0;j<=26;j++)for(let i=0;i<=n;i++){
    const p=edge(2*pi*i/n,Math.max(0,j-21)/5),k=pos.length/3;
    const scale=Math.min(1,j/20),x=p[0]*scale,z=p[2]*scale;
    pos.push(x,p[1],z);
    if(j<=20)uv.push(.5+x,.5-z/1.956);
    else uv.push(10*i/n,(26-j)/5);
    if(i&&j&&j!==21)idx.push(k-n-2,k,k-1,k-n-2,k-n-1,k);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);geo.computeVertexNormals();
  const top=geo.clone();top.setIndex(idx.slice(0,20*n*6));
  mesh(a,top,'cloth');
  geo.setIndex(idx.slice(20*n*6));mesh(a,geo,'hem');
}

function balloons(g){
  const a=group(g,2.81,0,-4.85);a.rotation.y=-pi/2;
  box(a,'oak',.806,1.76,.061,.714,.539,.122);
  panel(a,'ac',.806,1.76,.127,.71,.534);
  tube(a,white,[[1.09,1.56,.131],[1.092,.56,.16],[1.048,.083,.131],[1.29,.14,.03]],.005);
  soft(a,0xbab2a4,.81,.482,.11,.638,.569,.198);
  soft(a,iron,.81,.714,.123,.64,.164,.198);
  cyl(a,brass,.8,.944,.09,.149,.044).rotation.x=pi/2;
  cyl(a,iron,.8,.944,.116,.133,.014).rotation.x=pi/2;
  for(let i=0;i<12;i++){
    const angle=i*pi/6;
    box(a,white,.8+.11*Math.sin(angle),.944+.11*Math.cos(angle),.127,.006,.019,.004).rotation.z=-angle;
  }
  for(const dir of [[.886,.976,.13],[.852,.89,.13]])rod(a,brass,[.8,.944,.13],dir,.005);
  box(a,'oak',.235,.364,.24,.412,.707,.421);
  vase(a,.23,.72,.234,.44);
  tube(a,0x998a79,[[1.16,1.99,.029],[2.6,1.886,.029],[4.39,2.03,.029]],.002);
  [0xfc962a,0xffde12,0xff9631,0xef2354,0x22c364].forEach((color,i)=>{
    const x=[1.554,1.982,2.437,2.855,3.636][i],y=1.883+.053*(x-2.53)**2;
    rod(a,0x88725c,[x,y,.03],[x,y-.063,.115],.002);
    rod(a,color,[x,y-.047,.115],[x,y-.094,.132],.008,.021);
    const balloon=new T.SphereGeometry(1,26,18),p=balloon.attributes.position;
    for(let j=0;j<p.count;j++){
      const f=1-.245*p.getY(j);
      p.setXYZ(j,p.getX(j)*f,p.getY(j),p.getZ(j)*f);
    }
    balloon.computeVertexNormals();
    mesh(a,balloon,color,x,y-.24,.151,.136,.175,.135).rotation.z=.16*Math.sin(i*4);
  });
}

function vase(g,x,y,z,s){
  const a=group(g,x,y,z);
  a.scale.setScalar(s);
  oval(a,0x702021,0,.24,0,.161,.253,.161);
  cyl(a,0x621a1c,0,.431,0,.098,.108);
  for(let i=0;i<10;i++){
    const dx=rand()*.45-.225,dz=rand()*.22-.11,h=.65+rand()*.47;
    rod(a,0x694326,[0,.418,0],[dx,h,dz],.008);
    for(let j=0;j<8;j++){
      const t=.42+j*.08;
      oval(a,[0xb45b35,0xd49164,0x9a4625,0xffc89d][j%4],dx*t+.027*Math.cos(j*3),.42+(h-.42)*t,dz*t,.039,.022,.018).rotation.z=rand()*2-1;
    }
    if(i%3===0)oval(a,0xb3051c,dx,h-.062,dz,.045,.047,.045);
  }
}

function cabinet(g){
  const a=group(g,-1.294,0,-.193);a.rotation.y=pi;a.scale.x=.85;
  for(const s of [-1,1]){
    box(a,'oak',s*.713,.94,0,.469,1.88,.365);
    panel(a,s===1?'cups':'glasses',s*.713,1.247,.188,.416,1.104);
    panel(a,'drawer',s*.713,.353,.188,.452,.654);
    for(const y of [.682,1.839])box(a,'oak',s*.713,y,.19,.474,.056,.054);
    box(a,'oak',s*.232,.223,0,.463,.439,.382);
    panel(a,'drawer',s*.232,.224,.196,.453,.424);
    cyl(a,white,s*.225,.697,.123,.045,.08);
    cyl(a,0xaa1723,s*.225,.796,.123,.008,.146);
  }
  for(const y of [.461,.631,1.379])box(a,'oak',0,y,.005,.96,.036,.414);
  oval(a,0xb53626,0,.676,.105,.136,.036,.084);
  for(let i=0;i<9;i++){
    const x=(i-4)*.1,h=.189+rand()*.071,c=[0x3a2b18,0x721d24,0xb3aa90,0x293321][i%4];
    cyl(a,c,x,1.396+h/2,.086,.036,h);
    rod(a,c,[x,1.396+h,.086],[x,1.436+h,.086],.036,.013);
    cyl(a,c,x,1.47+h,.086,.014,.079);
    cyl(a,brass,x,1.511+h,.086,.015,.035);
    cyl(a,i===8?0xf1c535:0xeee7d3,x,1.489,.086,.037,.096);
  }
  vase(g,-.258,0,-.263,1);
}

export function living(g){
  seed=27;
  shell(g);sofa(g);dining(g);balloons(g);cabinet(g);
}
