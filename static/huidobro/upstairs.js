import * as T from 'three';
import {group,box,cyl,rod,oval,tube,mesh,panel,white,brass,iron,pi,maps} from '../navidad/mesh.js';
import {sheet,soft,fan,bag,picture} from './house.js';
import {basin} from './bathroom.js';
import {partitions,doors,level,balconyZ,balconyHalf} from './upperPlan.js';

const trim=0x593021,ivory=0xfff9eb,china=0xfff9ee,steel=0xbac0bf;
const glow=new T.MeshBasicMaterial({color:0xfff9e6});
const at=(g,x,z,yaw=0)=>{const a=group(g,x,0,z);a.rotation.y=yaw;return a};
const rug=(g,x,z,w,d)=>sheet(g,'carpet',x,0,z,w,d,0,-pi/2,w/1.5,d/1.5);
const flat=(g,x,z,w,d,h=2.59)=>sheet(g,'plaster',x,h,z,w,d,0,pi/2,w/2,d/2);

function shell(g){
  for(const [l,r,a,b,h] of partitions){
    const x=(l+r)/2,z=(a+b)/2,w=r-l,d=b-a;
    for(const s of [-1,1]){
      if(w>d){
        sheet(g,'plaster',x,h/2,z+s*d/2,w,h,s>0?0:pi,0,w/2,2);
        box(g,'cherry',x,.036,z+s*(d/2+.008),w,.072,.016);
      }else{
        sheet(g,'plaster',x+s*w/2,h/2,z,d,h,s*pi/2,0,d/2,2);
        box(g,'cherry',x+s*(w/2+.008),.036,z,.016,.072,d);
      }
    }
    // Close the jamb returns and corners.
    box(g,ivory,x,h/2,z,w-(w>d?0:.005),h,d-(w>d?.005:0));
  }
  for(const [name,[x,z,yaw]] of Object.entries(doors)){
    const a=at(g,x,z,yaw);
    for(const s of [-1,1])box(a,trim,s*.453,1.04,0,.066,2.08,.168);
    box(a,trim,0,2.114,0,.972,.068,.168);
    box(a,ivory,0,3.034,0,.94,1.772,.12);
    box(a,'carpet',0,-.016,0,.94,.032,.12);
    const sign=['shared','master','twins'].includes(name)?1:-1;
    const swing=name==='master'?.69:0;
    const leaf=at(a,sign*.404+.41*Math.sin(swing),-.089-.41*Math.cos(swing),pi/2-swing);
    box(leaf,'honey',0,1.04,0,.82,2.054,.04);
    for(const s of [-1,1]){
      cyl(leaf,brass,.324,.931,s*.025,.035,.017).rotation.x=pi/2;
      tube(leaf,brass,[[.324,.931,s*.026],[.319,.93,s*.077],[.196,.95,s*.079]],.013);
    }
  }
  // Upper walls meet the lower tiled stairwell without closing its ceiling.
  for(const [x,z,w,yaw] of [[.48,5.816,2.2,pi],[1.576,4.76,2.12,-pi/2],[-.616,4.76,2.12,pi/2],[.055,3.704,1.35,pi]]){
    sheet(g,'plaster',x,-.078,z,w,.164,yaw);
  }
  box(g,ivory,-.005,1.96,3.64,1.47,3.92,.12);
  sheet(g,'plaster',.734,1.3,3.64,.12,2.6,pi/2);
  sheet(g,'plaster',-.005,1.96,3.576,1.47,3.92,pi);
  sheet(g,'plaster',-.005,1.3,3.704,1.47,2.6);
  flat(g,.48,4.76,2.2,2.12);
  flat(g,.94,3.04,1.28,1.32);
  flat(g,-.01,1.015,3.18,2.73);
  rug(g,-.01,1.015,3.18,2.73);rug(g,.94,3.04,1.28,1.32);
  box(g,'cherry',1.155,-.08,3.7,.85,.16,.027);
  sheet(g,'rug',1.15,.006,3.38,.798,.513,0,-pi/2);
}

function lace(g,key,x,z,yaw,w,h,y,shade=true){
  const a=at(g,x,z,yaw);
  box(a,trim,0,y,.026,w+.061,h+.038,.046);
  rod(a,trim,[-w/2-.098,y+h/2+.02,.088],[w/2+.098,y+h/2+.02,.088],.016);
  if(shade)box(a,0xc69d6a,0,y+h/2+.164,.055,w+.08,.279,.101);
  const fabric=sheet(a,new T.MeshBasicMaterial({map:maps[key]}),0,y,.095,w,h,0,0,1,1,.018);
  const p=fabric.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const t=p.getX(i)*43;
    p.setXYZ(i,p.getX(i),p.getY(i)+.012*Math.sin(t),.018*Math.cos(t));
  }
}
function lamp(g,x,y,z,on=false){
  const a=group(g,x,y,z);
  cyl(a,trim,0,.015,0,.077,.03);cyl(a,brass,0,.13,0,.012,.238);
  oval(a,ivory,0,.058,0,.047,.044,.047);
  rod(a,on?new T.MeshBasicMaterial({color:0xffdf9f}):ivory,[0,.194,0],[0,.337,0],.127,.058);
}
function landing(g){
  for(const [x,z] of [[.24,.7],[1.16,4.58]]){
    cyl(g,brass,x,2.563,z,.105,.05);oval(g,glow,x,2.488,z,.149,.094,.149);
  }
  lace(g,'diamonds',1.58,1.929,-pi/2,.899,1.04,1.46,false);
  lace(g,'diamonds',1.58,4.51,-pi/2,.97,1.04,1.46,false);
  box(g,trim,-.012,1.13,-.326,.49,1.92,.043);
  picture(g,'stillLife',.956,1.679,-.324,.452,.35,0);
  box(g,'oak',1.439,.714,1.07,.28,.297,.54);
  sheet(g,'lace',1.43,.867,1.07,.282,.535,0,-pi/2);
  lamp(g,1.43,.87,1.12,true);
  const a=group(g,.44,0,-.125);
  box(a,ivory,0,.036,0,.244,.072,.244);
  cyl(a,ivory,0,.356,0,.082,.59);
  for(let j=0;j<12;j++)cyl(a,0xe8dbc7,.08*Math.sin(j*pi/6),.356,.08*Math.cos(j*pi/6),.012,.57);
  for(const y of [.096,.625,.69,.794])cyl(a,brass,0,y,0,.117,.04);
  rod(a,0xb79c70,[0,.779,0],[0,.946,0],.086,.155);
  for(let i=0;i<14;i++){
    const t=i*2.4,x=.163*Math.sin(t),z=.129*Math.cos(t),y=1.04+.12*Math.sin(t*.7);
    rod(a,0x305827,[0,.872,0],[x,y,z],.005);
    oval(a,0x365029,x*1.14,y-.067,z,.05,.083,.025).rotation.z=t;
    for(let j=0;j<5;j++){
      const p=j*2*pi/5;
      oval(a,[0xd92252,0xff5371,0xb71333][i%3],x+.029*Math.cos(p),y+.026*Math.sin(p),z,.024,.026,.026);
    }
    oval(a,0xffba44,x,y,z+.023,.016,.016,.014);
  }
  tube(g,ivory,[[1.49,.697,1.027],[1.524,.117,1.24],[1.52,.009,1.2],[1.407,.009,1.55],[1.516,.009,1.45],[1.518,.009,3.58]],.006);
}

// Local ridge runs along Z. Rafters end at the top of each plaster wall.
function roof(g,x,z,w,d,yaw){
  const a=at(g,x,z,yaw),pitch=.38,length=w/2/Math.cos(pitch),peak=2.76+Math.tan(pitch)*w/2;
  for(const s of [-1,1]){
    const slope=group(a,0,peak,0);slope.rotation.z=-s*pitch;
    sheet(slope,new T.MeshStandardMaterial({map:maps.pine,color:0x995c3d}),s*length/2,0,0,length,d,0,pi/2,2,4);
    for(let j=0;j<7;j++)box(slope,'cherry',s*length/2,-.065,d*(j-3)/6.5,length,.13,.071);
  }
  box(a,'cherry',0,peak-.065,0,.132,.172,d);
  cyl(a,trim,0,(peak+2.81)/2,0,.014,peak-2.81);
  fan(a,0,0,false);
}
function bed(g,x,z,yaw,w,key){
  const a=at(g,x,z,yaw),single=w<1.2;
  soft(a,'oak',0,.161,1,w-.1,.27,1.91,.041);
  soft(a,ivory,0,.389,1,w-.053,.23,1.96,.085);
  // One continuous quilt drapes over the rounded foot and down both sides.
  const cloth=new T.MeshStandardMaterial({map:maps[key],color:single?ivory:key==='blueRib'?0x86b7dd:0xffd7de});
  const fabric=sheet(a,cloth,0,0,0,w+.84,2.4,0,-pi/2,3,5,.04);
  const p=fabric.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=1.2-p.getY(i),r=.084;
    const dx=Math.max(0,Math.abs(u)-w/2+r),dz=Math.max(0,v-2+r);
    const bend=q=>r*Math.sin(Math.min(pi/2,q/r)),drop=q=>q<pi*r/2?r*(1-Math.cos(q/r)):r+q-pi*r/2;
    const ripple=.009*Math.sin(22*u+v*6)+.004*Math.cos(33*v);
    const h=.541-drop(Math.hypot(dx,dz))+ripple+.084*Math.exp(-((v-.19)**2)/.049);
    p.setXYZ(i,u+Math.sign(u)*(bend(dx)-dx+ripple*dx*4),1.2-v+dz-bend(dz),Math.max(.025,h));
  }
  fabric.position.z=1.2;fabric.geometry.computeVertexNormals();
  if(key==='blueRib')for(const s of [-1,1]){
    const pillow=soft(a,ivory,s*.361,.623,.247,.709,.159,.419,.075,.036);
    pillow.rotation.set(.09,.032*s,.014*s);
  }
  if(single)box(a,trim,0,.34,.014,w,.68,.036);
}
function closet(g,x,z,yaw,w){
  const a=at(g,x,z,yaw);
  box(a,trim,0,1.217,.184,w,2.434,.368);
  for(const s of [-1,1])for(const [y,h] of [[.972,1.824],[2.158,.469]]){
    box(a,0xdbb478,s*w*.239,y,.379,w*.47,h,.03);
    cyl(a,trim,s*w*.41,y,.4,.023,.018).rotation.x=pi/2;
  }
}
function chair(g,x,z,yaw){
  const a=at(g,x,z,yaw);
  soft(a,white,0,.436,0,.52,.062,.5,.029);
  for(const s of [-1,1]){
    for(const t of [-1,1])rod(a,white,[.244*s,0,.238*t],[.217*s,.45,.185*t],.021,.035);
    tube(a,white,[[.232*s,.412,.172],[.234*s,.635,.162],[.229*s,.656,-.196],[.218*s,.812,-.248]],.023);
  }
  for(let j=-3;j<=3;j++)rod(a,white,[.054*j,.445,-.21],[.064*j,.841,-.291],.018);
  soft(a,white,0,.842,-.288,.466,.063,.068,.023);
  return a;
}
function heater(g,x,z){
  soft(g,0xa08767,x,.373,z,.28,.746,.171);
  for(let i=0;i<7;i++)box(g,iron,x,.558+.022*i,z+.087,.234,.012,.01);
}
function mainBedroom(g){
  rug(g,3.405,.98,3.41,3.44);roof(g,3.405,.98,3.41,3.44,0);
  lace(g,'floralLace',3.68,2.7,pi,1.86,2.035,1.102);
  closet(g,1.7,1.818,pi/2,1.54);
  chair(g,2.423,1.973,pi/2);
  for(const x of [2.18,2.58])rod(g,steel,[x,0,2.352],[x,2.806,2.646],.022);
  for(let i=1;i<=10;i++)box(g,steel,2.38,.266*i,2.352+i*.028,.422,.025,.036);
  soft(g,ivory,2.38,2.676,2.621,.426,.24,.094,.04,.025);

  // The headboard faces the wardrobe, flanked by matching bedside cabinets.
  const a=at(g,5.11,1,-pi/2);
  bed(a,0,.083,0,1.578,'rose');
  soft(a,'oak',0,.354,.043,1.65,.644,.074,.033);
  oval(a,'oak',0,.667,.043,.825,.238,.038);
  const arch=Array.from({length:19},(_,j)=>{
    const t=(j-9)/9;
    return [.807*t,.899-.18*t*t,.075];
  });
  tube(a,trim,arch,.021);
  for(const s of [-1,1]){
    const x=s*1.12;
    box(a,'oak',x,.278,.27,.556,.556,.497);
    box(a,'honey',x,.443,.524,.535,.163,.023);
    for(const j of [-1,1])box(a,'honey',x+j*.133,.217,.524,.257,.262,.021);
    soft(a,'oak',x,.565,.27,.582,.043,.528);
    sheet(a,'lace',x,.59,.27,.421,.49,0,-pi/2);
    lamp(a,x,.591,.214);
  }
  cyl(a,0x22408a,1.31,.689,.381,.041,.195);
  cyl(a,ivory,1.31,.808,.381,.039,.043);
  soft(a,steel,-1.261,.62,.393,.18,.056,.083);
  box(a,iron,-1.261,.624,.436,.143,.032,.004);

  // Looking back toward the doors, the dresser is to the right of the bath.
  box(g,'oak',3.68,.363,-.533,1.312,.726,.389);
  for(const x of [3.351,4.009])box(g,'honey',x,.376,-.331,.644,.666,.024);
  soft(g,'oak',3.68,.733,-.522,1.362,.062,.424,.025);
  soft(g,trim,3.68,1.39,-.696,.698,.878,.083,.04);
  for(const [x,y,key] of [[3.546,1.966,'landscape'],[3.814,1.966,'stillLife'],[3.68,.886,'stallion']]){
    picture(g,key,x,y,-.673,.19,.2,0);
  }
  oval(g,ivory,3.68,.777,-.494,.17,.014,.078);
  for(const x of [3.596,3.741]){
    cyl(g,steel,x,.823,-.511,.032,.078);
    cyl(g,brass,x,.875,-.511,.017,.026);
  }
  box(g,trim,2.49,2.756,-.719,.781,1.032,.041);
  panel(g,'hatch',2.49,2.756,-.696,.745,.996);
  soft(g,ivory,1.836,1.13,-.709,.122,.19,.052);
  cyl(g,steel,1.836,1.103,-.67,.034,.035).rotation.x=pi/2;
}

function bedrooms(g){
  const twin=at(g,-2.03,-2.035,pi/2);
  rug(twin,0,0,3.13,4.34);roof(twin,0,0,3.13,4.34,pi);
  lace(twin,'twinLace',-.228,-2.17,0,1.72,1.874,1.185);
  for(const x of [-1,.88])bed(twin,x,-1.715,0,.932,'throw');
  heater(twin,-1.366,-2.024);box(twin,'oak',-1.35,1.995,-2.043,.39,.039,.24);

  mainBedroom(g);
  rug(g,-2.52,3.04,5.4,1.08);rug(g,-2.98,4.7,4.48,2.24);
  roof(g,-2.52,4.16,3.32,5.4,pi/2);
  bed(g,-3.15,2.504,0,1.55,'blueRib');
  closet(g,-3.974,5.82,pi,2.32);
  heater(g,-5.05,5.245);
  const chest=at(g,-.744,4.185,-pi/2);
  picture(chest,'stallion',0,1.67,.025,.479,.345,0);
  box(g,iron,-2.41,1.119,5.794,.46,1.694,.042);
  const seat=chair(g,-1.136,5.365,pi);
  soft(seat,iron,0,.649,0,.484,.379,.428,.044);
  soft(seat,0x364453,0,.852,0,.463,.125,.396,.036);
  bag(g,-1.597,0,5.076,0x227183).rotation.y=.21;
  box(chest,'oak',0,.527,.195,.637,1.054,.39);
  for(let i=0;i<4;i++){
    box(chest,'cherry',0,.154+i*.252,.394,.61,.227,.029);
    box(chest,brass,0,.194+i*.252,.419,.125,.015,.03);
  }
  const a=at(g,-5.22,balconyZ,pi/2);
  const w=balconyHalf;
  box(a,ivory,0,3.05,-.06,2*w,1.74,.12);
  box(a,0xbb9561,0,2.312,.044,2*w+.09,.29,.088);
  for(const s of [-1,1])box(a,trim,s*(w-.009),1.088,0,.068,2.176,.198);
  rod(a,trim,[-w-.12,2.149,.113],[w+.12,2.149,.113],.016);
  for(const [x,width] of [[.162-w,.432],[w-.071,.209]])lace(a,'balconyLace',x,.031,0,width,2.066,1.089,false);
  picture(a,'vent',1.207,1.229,.046,.27,.417,0);
  oval(a,trim,1.224,1.94,.034,.084,.186,.049);
  for(const s of [-1,1])oval(a,brass,1.224+s*.035,1.969,.076,.016,.012,.009);
  tube(a,ivory,[[1.359,1.083,.092],[1.35,.342,.037],[1.272,.159,.038]],.008);
}

function wc(g,x,z,yaw){
  const a=at(g,x,z,yaw);
  soft(a,china,0,.51,.104,.389,.503,.177,.06);
  soft(a,china,0,.763,.104,.398,.042,.185,.02);
  rod(a,china,[0,0,.345],[0,.321,.39],.157,.146);
  oval(a,china,0,.309,.421,.193,.103,.251);
  oval(a,0xa8a39a,0,.383,.421,.158,.034,.214);
  const rim=mesh(a,new T.TorusGeometry(.165,.033,12,40),china,0,.409,.422,1,1.39,.78);
  rim.rotation.x=pi/2;
  oval(a,china,0,.624,.213,.181,.212,.021).rotation.x=-.09;
  for(const s of [-1,1])oval(a,ivory,s*.092,.742,.224,.013,.013,.01);
}
function vanity(g,x,z,yaw){
  const a=at(g,x,z,yaw);
  box(a,ivory,0,.336,.235,.652,.672,.456);
  for(const s of [-1,1]){
    box(a,ivory,s*.159,.339,.469,.31,.576,.025);
    oval(a,brass,s*.044,.511,.489,.016,.016,.016);
  }
  basin(a,0,.245,0,true,0xffe3ae);
  box(a,steel,0,1.54,.025,.7,.866,.047);
  box(a,0xb3c4c0,0,1.54,.051,.653,.821,.012);
  box(a,0x819896,0,1.114,.085,.662,.012,.17);
  for(const [x,c] of [[-.23,0x357067],[.179,0x6c3635],[.251,ivory]]){
    cyl(a,c,x,1.171,.105,.032,.105);
    cyl(a,white,x,1.234,.105,.018,.022);
  }
  if(yaw!==pi)for(const s of [-1,1])oval(a,glow,s*.215,2.06,.094,.051,.056,.073);
}
function bath(g,x,z,yaw,w,d,ensuite){
  // In the bath frame, the entrance is on +Z and the shower is on -Z.
  const a=at(g,x,z,yaw),L=-w/2,R=w/2;
  const wall=(x,z,angle,span)=>{
    const b=at(a,x,z,angle);
    sheet(b,'pearl',0,1.28,.006,span,2.56,0,0,span/.28,9);
    sheet(b,'braid',0,1.067,.011,span,.061,0,0,span/.396,1);
    box(b,china,0,2.522,.013,span,.052,.026);
  };
  wall(L,-d/2,pi/2,d);wall(R,-d/2,-pi/2,d);wall(0,-d,0,w);
  const door=ensuite?doors.suite[0]-x:.36;
  wall((L+door-.47)/2,0,pi,door-.47-L);wall((R+door+.47)/2,0,pi,R-door-.47);
  sheet(a,'pearl',door,2.353,-.006,.94,.414,pi,0,3,1.5);
  flat(a,0,-d/2,w,d,2.56);
  const charcoal=new T.MeshStandardMaterial({map:maps.slate,color:0x59596a});
  sheet(a,charcoal,0,0,-d/2,w,d,0,-pi/2,w/.57,d/.57);
  if(ensuite){
    privateBath(a,d,R);
    return;
  }
  oval(a,0x849697,0,.008,-d*.503,.29,.015,.473);
  shower(a,-d+.5,w,'sunflowers');
  wc(a,L,-.433,pi/2);
  basin(a,L+.282,-1.384,pi/2,false,china);
  vanity(a,R,-1.26,-pi/2);
  soft(a,white,L+.135,.164,-.806,.236,.327,.202,.03);
  soft(a,steel,L+.135,.347,-.806,.234,.045,.204,.021);
  cyl(a,white,L+.389,.576,-.086,.059,.121).rotation.z=pi/2;
  box(a,0xe9d6af,L+.372,1.372,-.043,.209,.69,.022);
  tube(a,0x974f39,[[L+.478,1.702,-.04],[L+.38,1.904,-.039],[L+.268,1.702,-.04]],.004);
  box(a,white,L+.049,1.373,.66-d,.079,.703,.221);
  box(a,0x253458,L+.093,1.131,.66-d,.009,.052,.221);
}

function shower(a,z,w,key){
  const L=-w/2,R=w/2;
  rod(a,white,[L,2.157,z],[R,2.157,z],.017);
  const curtain=sheet(a,key,0,1.101,z,w-.039,2.012,0,0,2,1,.037);
  const p=curtain.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),t=x*38+.31*Math.sin(6*x+y);
    p.setXYZ(i,x,y+.011*Math.sin(t),.039*Math.sin(t)+.01*Math.cos(t*2));
  }
  curtain.geometry.computeVertexNormals();
  for(let j=0;j<12;j++)mesh(a,new T.TorusGeometry(.043,.005,6,16),white,L+.07+(w-.14)*j/11,2.128,z).rotation.y=pi/2;
}

// Local +X is the right side when entering the ensuite.
function privateBath(g,d,R){
  cyl(g,steel,-.12,2.527,-.98,.137,.056);
  oval(g,glow,-.12,2.463,-.98,.143,.082,.143);
  box(g,ivory,-.91,2.55,-1.656,.292,.016,.235);
  for(let j=0;j<7;j++)box(g,steel,-.91,2.536,-1.74+j*.028,.219,.013,.011);
  wc(g,-.72,-d,0);
  basin(g,-.02,-d+.282,0,false,china);
  oval(g,0xd41627,-.67,.009,-.838,.447,.016,.319);
  box(g,white,-1.073,.547,.052-d,.189,.062,.099);
  cyl(g,white,-1.073,.501,.102-d,.056,.11).rotation.z=pi/2;
  soft(g,ivory,-.391,.529,.051-d,.119,.035,.094);
  oval(g,0xfac35d,-.391,.557,.055-d,.037,.016,.027);
  box(g,china,-.384,.006,.476-d,.134,.012,.134);
  for(const r of [.024,.046])for(let j=0;j<12;j++){
    cyl(g,iron,-.384+r*Math.sin(j*pi/6),.014,.476-d+r*Math.cos(j*pi/6),.005,.004);
  }
  soft(g,white,-.994,1.488,.046-d,.161,.397,.052,.023,.009);
  cyl(g,white,-1.035,.116,-.456,.084,.232);
  oval(g,china,-1.035,.23,-.456,.084,.076,.084);

  // Wrap the corner shower behind the bidet with a return and gathered valance.
  const stall=at(g,R-.546,-1.13);
  box(stall,china,-.55,1.08,-.356,.032,2.16,.712);
  shower(stall,0,1.09,ivory);
  const frill=sheet(stall,'ruffle',0,2.012,.061,1.079,.201,0,0,3,1,.012);
  const p=frill.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i);
    p.setXYZ(i,x,p.getY(i)+.014*Math.cos(x*28),.022*Math.sin(x*38));
  }
  frill.geometry.computeVertexNormals();

  vanity(g,.655,0,pi);
  const a=at(g,.655,0,pi);
  for(const s of [-1,1])for(const y of [1.523,1.87]){
    cyl(a,steel,.304*s,y,.099,.029,.081).rotation.x=pi/2;
    oval(a,glow,.304*s,y,.154,.036,.036,.039);
  }
  cyl(a,0x8eae36,.247,.894,.125,.035,.138);
  cyl(a,white,.247,.974,.125,.028,.026);
  rod(a,china,[.36,.85,.063],[.68,.85,.063],.016);
  soft(a,white,.52,.646,.073,.252,.438,.044,.02,.008);
  for(const y of [.477,.49])box(a,ivory,.52,y,.102,.24,.006,.004);
  soft(a,ivory,.52,.141,.124,.277,.282,.171,.078);
  for(let j=0;j<9;j++)box(a,iron,.52,.076+.013*j,.211,.199,.005,.005);
  for(const s of [-1,1])cyl(a,steel,.52+s*.041,.223,.204,.021,.022).rotation.x=pi/2;
}

export function upstairs(root){
  const g=group(root,0,level,0);
  shell(g);landing(g);bedrooms(g);
  bath(g,-1.72,.58,pi/2,1.86,2.48,false);
  bath(g,3.17,-.86,0,2.94,1.86,true);
}
