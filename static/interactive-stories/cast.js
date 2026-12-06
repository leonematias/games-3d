import * as T from 'three';
import {group,mesh,box,ball,line} from './shapes.js';
import {armor,glow,ice} from './station.js';

const joint=0x182129, shell=0x526071, rim=0x8190a0, stripe=0xf6772d;
function cuff(p,color,y,top,bottom,h){
  return mesh(p,new T.CylinderGeometry(top,bottom,h,12),color,0,y);
}

// Human-scale suit. Each rigid section is batched separately at its pivot.
export function astronaut(scene){
  const root=group(scene),spine=group(root,0,.98),head=group(spine,0,.78);
  ball(spine,joint,0,.26,0,.216,.38,.14);
  for(let j=0;j<6;j++)box(spine,j%2?shell:joint,0,.03+j*.062,0,.389,.049,.279);
  box(spine,shell,0,.44,0,.5,.32,.32,.097);
  box(spine,joint,0,.44,-.19,.38,.47,.18);
  box(spine,shell,0,.42,-.28,.27,.35,.1);
  box(spine,joint,0,.38,-.331,.114,.23,.028);
  box(spine,ice,0,.38,-.349,.021,.152,.012);
  box(spine,ice,0,.564,-.334,.18,.015,.012);
  glow(spine,0,.38,-.363,.17,.32);
  glow(spine,0,.565,-.35,.33,.09);
  cuff(spine,joint,.626,.177,.175,.09);
  cuff(spine,rim,.626,.183,.186,.022);
  ball(head,shell,0,0,0,.158,.183,.167);
  ball(head,joint,0,-.018,.037,.154,.13,.159);
  ball(head,0x102639,0,0,.062,.149,.104,.141);
  box(head,shell,0,-.106,.125,.184,.073,.088);
  box(head,joint,0,-.025,-.15,.152,.079,.044);
  const limbs=[-1,1].map(s=>{
    box(head,rim,s*.154,-.018,0,.028,.11,.116);
    box(head,joint,s*.169,-.018,0,.018,.072,.081);
    box(head,ice,s*.13,-.057,.103,.033,.013,.01);
    box(head,s<0?stripe:joint,s*.084,.13,0,.024,.058,.16);
    box(spine,rim,s*.128,.465,.142,.223,.164,.086,.033).rotation.z=s*.23;
    box(spine,s<0?stripe:shell,s*.188,.5,.179,.039,.186,.042);
    box(spine,shell,s*.179,.38,-.243,.081,.36,.101);
    for(let j=0;j<5;j++)box(spine,joint,s*.18,.49-j*.036,-.295,.058,.021,.018);
    line(spine,joint,.019,[[s*.13,.35,-.24],[s*.199,.17,-.19],[s*.198,.09,-.08]]);
    box(spine,shell,s*.19,.023,0,.058,.125,.23);
    const thigh=group(root,s*.122,.975),shin=group(thigh,0,-.44),foot=group(shin,0,-.431);
    ball(thigh,joint,0,-.186,0,.094,.34,.093);
    cuff(thigh,shell,-.206,.116,.098,.272);
    cuff(thigh,joint,-.21,.116,.11,.059);
    box(thigh,rim,s*.097,-.17,0,.037,.21,.148);
    ball(shin,joint,0,-.157,0,.085,.266,.09);
    box(shin,rim,0,-.018,.08,.158,.161,.056);
    cuff(shin,shell,-.237,.108,.077,.26);
    box(shin,rim,0,-.222,.085,.107,.194,.045);
    cuff(shin,joint,-.325,.088,.083,.046);
    box(foot,joint,0,-.015,.05,.176,.173,.298);
    box(foot,shell,0,-.012,.127,.18,.103,.163);
    const arm=group(spine,s*.261,.49),elbow=group(arm,0,-.31);
    ball(arm,joint,0,-.132,0,.08,.219,.08);
    cuff(arm,shell,-.159,.095,.086,.16);
    cuff(arm,rim,-.211,.091,.09,.011);
    cuff(shin,shell,-.082,.087,.093,.028);
    box(thigh,joint,s*.118,-.17,0,.013,.129,.079);
    box(shin,shell,0,-.201,-.083,.076,.217,.045);
    for(let j=0;j<4;j++) box(shin,joint,0,-.136-j*.028,-.11,.049,.014,.013);
    box(arm,shell,0,-.014,0,.202,.172,.246,.057);
    box(arm,s<0?stripe:rim,s*.03,-.014,0,.042,.178,.253,.018);
    ball(elbow,joint,0,-.117,0,.069,.199,.075);
    cuff(elbow,shell,-.14,.087,.064,.204);
    cuff(elbow,joint,-.21,.076,.072,.03);
    box(elbow,rim,0,-.133,-.064,.089,.148,.049);
    box(elbow,joint,0,-.297,0,.098,.137,.13);
    for(let j=0;j<4;j++)box(elbow,shell,0,-.344,.043-j*.03,.09,.051,.026);
    arm.rotation.z=s*.17;elbow.rotation.z=-s*.24;
    thigh.rotation.z=s*.062;
    for(const piece of [thigh,shin,foot,arm,elbow]) armor(piece);
    return {s,thigh,shin,foot,arm,elbow};
  });
  armor(head);armor(spine);
  function pose(t,step,reach,look){
    spine.rotation.x=step*.095+reach*.24;
    spine.rotation.y=Math.cos(t)*step*.125;
    head.rotation.y=look-spine.rotation.y;
    root.position.y=-step*(.042+.031*Math.cos(2*t));
    for(const {s,thigh,shin,foot,arm,elbow} of limbs){
      const swing=s*step*Math.cos(t),lift=Math.max(0,s*Math.sin(t))*step;
      thigh.rotation.x=swing*.48-lift*.41;
      shin.rotation.x=.05+lift*.86;
      foot.rotation.x=-thigh.rotation.x-shin.rotation.x+lift*.3;
      arm.rotation.x=-swing*.43-(s<0?reach*.93:0);
      elbow.rotation.x=-.27-step*.39;
    }
  }
  return {root,pose};
}

export function probe(scene){
  const root=group(scene);
  const hull=cuff(root,shell,0,.385,.273,.36);
  hull.rotation.x=Math.PI/2;
  for(const s of [-1,1]){
    box(root,0xadbcc8,s*.383,0,0,.49,.171,.356,.053).rotation.z=s*.19;
    box(root,joint,s*.42,0,.176,.233,.085,.034);
    box(root,ice,s*.42,0,.19,.137,.012,.014);
    box(root,rim,s*.305,-.191,0,.042,.381,.162).rotation.z=-s*.41;
    box(root,rim,s*.195,.347,0,.021,.328,.024).rotation.z=-.29;
    box(root,stripe,s*.504,.052,0,.052,.179,.365);
  }
  mesh(root,new T.TorusGeometry(.25,.045),joint,0,0,.196);
  mesh(root,new T.TorusGeometry(.209,.011),ice,0,0,.235);
  ball(root,0x0b2531,0,0,.193,.19,.19,.093);
  ball(root,ice,0,0,.272,.061,.061,.044);
  glow(root,0,0,.318,.89,.89);
  const pulse=mesh(root,new T.TorusGeometry(.32,.008),ice,0,0,.332);
  armor(root);
  return {root,pulse};
}
