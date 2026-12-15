// Both close-ups use the actual field equipment. Batch the fixed pieces, leaving
// only the lamps, strength gauge and travelling cap under gameplay control.
import * as T from 'three';
import {assembly,finish,paint,stencil} from '../finish.js';

const {seal,coal,iron,plate,lip,bone,gold,rust}=paint;
const tau=2*Math.PI,dishYaw=1.04;
function conduit(a,color,r,...points){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  a.add(new T.TubeGeometry(path,points.length*3,r,8),color,0,0,0);
}
function rim(a,color,y,r,tube){
  a.add(new T.TorusGeometry(r,tube,8,40),color,0,y,0,[Math.PI/2,0,0]);
}

// A shallow segmented reflector with a rolled lip, ribbed backing and a
// suspended feed. The dish points up and away from Vale's operating position.
function reflector(mats,beacon){
  const a=assembly(mats,.85);
  const profile=[[.97,.264],[.78,.17],[.58,.094],[.36,.036],[.13,0]];
  const face=profile.map(([r,h])=>new T.Vector2(r,h));
  const back=profile.map(([r,h])=>new T.Vector2(r,h-.052)).reverse();
  for(let j=0;j<12;j++){
    const phi=j*tau/12,x=Math.sin(phi),z=Math.cos(phi);
    a.add(new T.LatheGeometry(face,5,phi+.004,tau/12-.008),j%3?bone:0xb9bdba,0,0,0);
    conduit(a,plate,.026,[x*.17,-.08,z*.17],[x*.6,.025,z*.6],[x*.95,.188,z*.95]);
    if(j%4===0){
      conduit(a,iron,.025,[x*.87,.217,z*.87],[x*.09,.88,z*.09]);
      a.drum(rust,x*.87,.235,z*.87,.066,.08,'y',8);
    }
  }
  a.add(new T.LatheGeometry(back,60),plate,0,0,0);
  rim(a,iron,.228,.97,.057);rim(a,lip,.285,.967,.016);
  for(let j=0;j<4;j++){
    const start=j*tau/4-.116;
    a.add(new T.TorusGeometry(.97,.06,8,8,.232),gold,0,.228,0,[Math.PI/2,0,start]);
  }
  a.drum(coal,0,-.12,0,.32,.26,'y',24,.24);
  a.drum(lip,0,.019,0,.198,.05,'y',24,.167);
  a.drum(iron,0,.062,0,.132,.043,'y',16);
  a.drum(0xffffff,0,.09,0,.074,.019,'y',16,.074,beacon);
  a.drum(iron,0,.79,0,.17,.22,'y',20,.095);
  a.drum(gold,0,.895,0,.115,.08,'y');
  a.drum(0xffffff,0,.981,0,.088,.10,'y',16,.066,beacon);
  const dish=a.done();
  dish.rotation.order='YXZ';dish.rotation.set(.96,dishYaw,0);
  dish.position.set(.253,3.21,.149);
  return dish;
}

export function padRelay(fort,environment){
  const mats=finish(environment),a=assembly(mats,.81),{beacon}=fort;
  const {box,drum}=a;
  const lamp=(x,y,z,w,h,d)=>box(0xffffff,x,y,z,w,h,d,0,undefined,beacon);
  // Four foot plates and inward-sloping braces around the equipment rack.
  drum(iron,0,.12,0,1.12,.22,'y',12,.98);
  drum(seal,0,.255,0,.89,.13,'y',12);
  for(const side of [-1,1]){
    for(const end of [-1,1]){
      box(plate,side*.72,.116,end*.56,.45,.21,.44,.045);
      drum(iron,side*.8,.255,end*.61,.094,.089,'y',6);
      box(iron,side*.66,.58,end*.464,.146,.95,.15,.027,[0,0,side*.32]);
      box(gold,side*.72,.415,end*.464,.162,.16,.166,0,[0,0,side*.32]);
    }
    box(plate,side*.577,.94,0,.143,1.24,.87,.05);
    box(seal,side*.66,1.1,0,.046,.69,.62,.02);
    for(let k=0;k<8;k++)box(iron,side*.7,.86+k*.071,0,.082,.035,.54,0,[0,0,side*.33]);
    for(const end of [-1,1]){
      box(iron,side*.53,1.22,end*.48,.16,.96,.14,.032);
      lamp(side*.53,1.26,end*.55,.081,.66,.03);
      drum(lip,side*.535,1.66,end*.48,.081,.105,'y',8);
    }
    conduit(a,side>0?rust:coal,.045,[side*.44,.48,.48],[side*.63,.33,.7],[side*.96,.49,.38],[side*.93,1.18,.23],[side*.62,1.46,.22]);
    // Aerial ferrules and flexible whips.
    drum(iron,-.51,1.86,side*.32,.095,.4,'y',10,.07);
    drum(lip,-.51,2.12,side*.32,.04,.29,'y',10,.03);
    const height=side>0?1.48:2.11;
    drum(iron,-.51,2.25+height/2,side*.32,.021,height,'y',8,.012);
    drum(0xff5827,-.51,2.25+height,side*.32,.034,.087,'y',8,.034,mats.lit);
  }
  box(coal,0,.97,0,1.13,1.32,.95,.084);
  box(bone,0,1.6,0,1.21,.19,1.02,.052);
  box(rust,0,.56,.487,.94,.31,.072,.031);
  for(let j=-3;j<=3;j++)box(seal,j*.105,.558,.531,.059,.175,.021);
  // Sloped shelf in front of the display, within the reach of the interact clip.
  box(plate,0,.98,.595,.94,.216,.52,.032,[-.21,0,0]);
  box(seal,0,1.07,.65,.821,.079,.35,.021,[-.21,0,0]);
  for(let j=-3;j<=3;j++){
    box(j===3?rust:lip,j*.105,1.103,.698,.084,.056,.112,.012,[-.21,0,0]);
    lamp(j*.105,1.15,.59,.06,.023,.034);
  }
  box(iron,0,1.349,.519,.91,.394,.115,.035);
  box(seal,0,1.349,.584,.82,.292,.039,.018);
  for(let j=0;j<10;j++)box(iron,(j-4.5)*.074,1.305,.61,.052,.11,.012);
  // Stack of geared rings, finned azimuth motor and illuminated mast cage.
  for(const [y,r,h,color] of [[1.74,.48,.14,iron],[1.86,.44,.13,rust],[2.2,.32,.6,seal],[2.55,.39,.12,plate],[2.71,.23,.27,iron],[2.9,.31,.18,coal]]){
    drum(color,0,y,0,r,h,'y',24);
  }
  drum(0xffffff,0,2.2,0,.335,.48,'y',24,.335,beacon);
  for(let j=0;j<12;j++){
    const phi=j*tau/12,x=Math.sin(phi),z=Math.cos(phi);
    box(plate,x*.358,2.2,z*.358,.085,.61,.065,0,[0,phi,0]);
    drum(lip,x*.43,1.83,z*.43,.035,.056,'y',6);
  }
  // Align the trunnion with the dish hinge so neither end pierces the face.
  const axle=new T.CylinderGeometry(.145,.145,.82,16).rotateZ(Math.PI/2);
  a.add(axle,plate,0,2.99,0,[0,dishYaw,0]);
  const root=a.done();root.name='Pad 04 relay';root.rotation.y=Math.PI/4;
  root.position.set(fort.intel.x,0,fort.intel.z);fort.root.add(root);
  root.add(reflector(mats,beacon));
  stencil(root,'UPLINK   /   04',.57,.089,0,1.431,.607);
  const gauge=assembly(mats);
  for(let j=0;j<10;j++)gauge.box(0xffffff,(j-4.5)*.074,1.305,.62,.044,.096,.012,0,undefined,beacon);
  const bars=gauge.done().children[0];bars.name='Signal bars';root.add(bars);
  const stride=bars.geometry.attributes.position.count/10;
  return strength=>bars.geometry.setDrawRange(0,Math.ceil(strength/10)*stride);
}

// Local +Z is the face of the switch. Tilt the whole head towards a standing
// operator so the same panel is readable from the bridge and in the insert.
export function bridgeRelease(root,environment){
  const mats=finish(environment),post=assembly(mats),panel=assembly(mats),cap=assembly(mats);
  const red=0xd8240e,ochre=0xffac28;
  root.name='Span 02 release';root.rotation.y=Math.PI+.16;
  post.box(iron,0,.077,0,.78,.155,.69,.044);
  post.box(plate,0,.17,0,.53,.16,.48,.034);
  post.box(coal,0,.69,0,.43,.98,.384,.048);
  for(const s of [-1,1]){
    for(const e of [-1,1])post.drum(lip,s*.302,.171,e*.25,.045,.058,'y',6);
    post.box(rust,s*.204,.658,.019,.082,.825,.336,.018);
    post.box(plate,s*.148,.65,.187,.035,.86,.063);
    conduit(post,seal,.036,[s*.19,.96,.05],[s*.34,.88,.14],[s*.3,.37,.22],[s*.135,.22,.17]);
  }
  for(let j=0;j<3;j++)post.box(ochre,0,.36+j*.173,.203,.196,.071,.02,0,[0,0,.42]);
  post.drum(plate,0,1.16,0,.191,.69,'x');
  root.add(post.done());
  const {box,drum}=panel;
  box(coal,0,0,-.079,.97,.88,.377,.092);
  box(red,0,0,.025,1.015,.863,.274,.059);
  box(iron,0,0,.15,.902,.792,.098,.042);
  box(seal,0,.046,.202,.751,.596,.032,.035);
  for(const s of [-1,1]){
    for(const e of [-1,1]){
      drum(seal,s*.39,e*.33,.202,.035,.018,'z',12);
      drum(lip,s*.39,e*.33,.216,.024,.018,'z',6);
      box(iron,s*.39,e*.33,.226,.031,.007,.004,0,[0,0,s*.55]);
    }
    // Raised grab rails leave the centre and the instruction plate clear.
    conduit(panel,lip,.037,[s*.48,-.31,.112],[s*.501,-.27,.313],[s*.501,-.19,.36],
      [s*.501,.22,.36],[s*.495,.302,.303],[s*.47,.326,.095]);
    for(let j=-2;j<=2;j++)box(ochre,s*.334,.045+j*.095,.223,.073,.048,.012,0,[0,0,-s*.49]);
    panel.stripe(0xff5428,s*.326,.313,.226,.13,.026,.021);
  }
  // Front bezel, recessed boot, metallic rim and translucent-looking red lens.
  drum(lip,0,.045,.228,.273,.046,'z',48);
  drum(coal,0,.045,.254,.255,.052,'z',48);
  drum(iron,0,.045,.283,.209,.03,'z',40);
  drum(seal,0,.045,.302,.195,.049,'z',40);
  for(let j=0;j<36;j++){
    const phi=j*tau/36;
    box(j%3?plate:bone,.238*Math.sin(phi),.045+.238*Math.cos(phi),.282,.012,j%3?.018:.031,.009,0,[0,0,-phi]);
  }
  cap.drum(seal,0,0,-.035,.166,.131,'z',36);
  cap.drum(red,0,0,.017,.186,.084,'z',48,.18);
  cap.drum(0xff2108,0,0,.062,.177,.022,'z',48,.16,mats.lit);
  const enamel=mats.metal.clone();enamel.emissive.setHex(0x9d0200);enamel.roughness=.28;
  cap.add(new T.SphereGeometry(1,32,14).scale(.16,.16,.046),0xff2812,0,0,.063,undefined,enamel);
  const head=panel.done(),button=cap.done();button.name='Release cap';
  head.position.set(0,1.295,0);head.rotation.x=-.49;root.add(head);head.add(button);
  stencil(head,'H   /   DROP',.539,.093,0,-.312,.204);
  const dial=assembly(mats);
  for(let j=0;j<20;j++){
    const phi=j*tau/20;
    dial.stripe(0xffb439,.231*Math.sin(phi),.045+.231*Math.cos(phi),.29,.041,.026,.012,[0,0,-phi]);
  }
  const ring=dial.done().children[0];ring.name='Release progress';head.add(ring);
  const stride=ring.geometry.attributes.position.count/20;
  return fraction=>{
    const u=T.MathUtils.clamp(fraction,0,1);
    button.position.set(0,.045,.359-.086*u);
    ring.geometry.setDrawRange(0,Math.round(u*20)*stride);
  };
}
