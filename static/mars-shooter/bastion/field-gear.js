import * as T from 'three';
import {assembly,paint} from '../finish.js';

const {seal,coal,iron,plate,lip,bone,rust,web}=paint;

// Split bands distinguish neighbouring hues when cabin light washes out colour.
const markings={
  Ortiz:[0xe44d36,false], Reed:[0xff983d,true], Holt:[0xf6ce57,false],
  Ellis:[0x507feb,true], Vale:[bone,false], Sol:[0x4ad09b,true],
  Chen:[0x60caf3,false], Park:[0xe2739b,true], Imani:[0xb08ae8,false],
  Finn:[0xbcd951,false]
};

// Change the length of the trunk in metres, then fit the silhouette to it.
// Keep leg lengths, grips, head size and the seated hip pivot common to the cast.
const builds={
  //       trunk   chest  girth  shoulder cups (left, right)  pack width, height
  Ortiz: [ .026,   1.07,  1.05,  1.13, 1.04,  1.03, 1.02],
  Reed:  [-.025,    .96,   .95,   .93,  .93,   .95,  .82],
  Holt:  [ .011,   1.12,  1.11,  1.16, 1.16,  1.09, 1.07],
  Ellis: [ .039,   1.01,   .98,  1.01, 1.06,   .96, 1.05],
  Vale:  [ .048,   1.10,  1.03,  1.09, 1.09,  1.05, 1.04],
  Sol:   [-.017,    .96,   .93,   .97,  .94,  1.01,  .93],
  Chen:  [    0,   1.00,  1.00,  1.00, 1.00,  1.00, 1.00],
  Park:  [-.033,   1.04,  1.06,  1.03, 1.08,  1.08,  .94],
  Imani: [ .032,    .97,   .94,  1.02,  .93,   .92, 1.08],
  Finn:  [-.041,    .91,   .89,   .87,  .87,   .82,  .75]
};

function pouch(a,x,y,z,w,h,face){
  a.box(web,x,y,z,w,h,.068,.014,undefined,a.fabric);
  a.box(coal,x,y+h*.23,z+.035*face,w*.95,h*.42,.019,.007,undefined,a.fabric);
  a.box(iron,x,y,z+.046*face,w*.26,.04,.012,.004);
  a.box(lip,x,y+.009,z+.054*face,w*.16,.007,.005);
}
function cable(a,points,r=.012,color=seal){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  a.add(new T.TubeGeometry(curve,16,r,7,false),color,0,0,0);
}
function antenna(a,x,h){
  a.drum(iron,x,.217,-.21,.024,.084,'y',10);
  a.drum(seal,x,.25+h/2,-.21,.009,h,'y',8,.005);
  a.drum(plate,x,.25+h,-.21,.009,.028,'y',8);
}
function port(a,x,y,z,r,sign=Math.sign(z)){
  a.drum(coal,x,y,z,r,.037,'z',12);
  a.drum(lip,x,y,z+sign*.019,r*.8,.009,'z',12);
  a.drum(seal,x,y,z+sign*.026,r*.6,.01,'z',12);
}
function medical(a,x,y,z,r){
  a.box(bone,x,y,z,r,r*.34,.006);
  a.box(bone,x,y,z,r*.34,r,.006);
}
function roll(a,x,y,vertical){
  const axis=vertical?'y':'x',z=-.302;
  a.drum(web,x,y,z,.064,.359,axis,16,.064,a.fabric);
  for(const s of [-1,1]){
    const at=t=>[x+(vertical?0:t*s),y+(vertical?t*s:0),z];
    a.drum(coal,...at(.108),.069,.042,axis,16);
    a.drum(coal,...at(.179),.048,.005,axis,16);
    a.drum(web,...at(.182),.032,.005,axis,16);
    const [u,v]=at(.108);
    a.box(iron,u,v,z-.07,.036,.036,.01,.004);
  }
}

// Each item is batched with the others on the same moving part. Leave the
// pack's top centre free for the number and both shoulder stencils unobstructed.
const equipment={
  Ortiz(front,back){
    for(const side of [-1,1]){
      const x=side*.15;
      back.drum(iron,x,-.014,-.273,.055,.267,'y',12);
      for(const y of [-.11,.067])back.drum(coal,x,y,-.273,.059,.029,'y',12);
      back.drum(plate,x,.132,-.273,.038,.036,'y',12,.022);
      pouch(front,side*.12,.032,.207,.075,.103,1);
    }
  },
  Reed(front,back){
    // A shallow pilot interface and looped umbilical clear the seat rails.
    port(back,0,-.018,-.285,.079);
    cable(back,[[-.125,.102,-.259],[-.127,-.085,-.29],[0,-.13,-.298],
      [.127,-.085,-.29],[.125,.102,-.259]],.015,iron);
    port(front,.115,.051,.218,.043);
    cable(front,[[.115,.05,.248],[.175,.064,.241],[.204,.209,.153],[.16,.238,.054]]);
    front.box(iron,-.115,.045,.214,.071,.074,.029,.009);
    for(let j=0;j<3;j++)front.box(j===0?rust:lip,-.115,.029+j*.016,.231,.046,.007,.005);
  },
  Holt(front,back){
    roll(back,0,.261,false);
    for(const side of [-1,1]){
      pouch(back,side*.085,-.049,-.30,.16,.176,-1);
      front.box(iron,side*.14,.194,.119,.098,.127,.079,.017,[.36,0,-side*.32]);
      for(let j=0;j<3;j++)front.box(plate,side*.128,.008+j*.032,.21,
        .099,.028,.029,.006,[.21,side*.26,-side*.13]);
    }
  },
  Ellis(front,back){
    // Hose reel and paired couplers.
    for(let j=0;j<3;j++)back.add(new T.TorusGeometry(.058+.021*j,.012,7,26),j===1?web:coal,0,-.04,-.308);
    port(back,0,-.04,-.293,.044);
    cable(back,[[-.1,-.04,-.31],[-.163,.034,-.294],[-.163,.166,-.244]],.015,iron);
    for(const x of [-.121,-.081])front.drum(iron,x,.04,.219,.021,.088,'y',10);
    front.box(rust,-.101,.051,.24,.085,.013,.008);
  },
  Vale(front,back){
    antenna(back,-.135,.165);
    back.box(iron,-.135,.029,-.277,.094,.222,.069,.014);
    for(let i=0;i<5;i++)back.box(coal,-.135,.085-i*.019,-.314,.062,.008,.008);
    pouch(back,.067,-.075,-.293,.186,.109,-1);
    // Reinforced collar and a folded photograph case over the left breast.
    for(const s of [-1,1])front.box(iron,.11*s,.195,.142,.128,.072,.065,.014,[.18,s*.26,s*.39]);
    pouch(front,.123,.028,.206,.104,.12,1);
    front.box(bone,.123,.073,.251,.066,.009,.005);
  },
  Sol(front,back){
    back.box(web,0,-.037,-.304,.365,.235,.11,.032,undefined,back.fabric);
    back.box(iron,0,-.037,-.359,.18,.168,.025,.016);
    medical(back,0,-.037,-.375,.12);
    for(const s of [-1,1])back.box(coal,.129*s,-.037,-.355,.034,.238,.025,.008);
    pouch(front,-.121,.028,.208,.107,.12,1);
    front.box(iron,-.121,.04,.265,.086,.086,.013,.008);
    medical(front,-.121,.04,.275,.062);
  },
  Chen(front,back){
    antenna(back,-.135,.103);antenna(back,.135,.203);
    back.box(iron,0,-.056,-.293,.228,.119,.054,.012);
    for(let i=-2;i<=2;i++)back.box(plate,i*.041,-.056,-.322,.018,.08,.011,.004);
    front.box(iron,.12,.042,.214,.084,.095,.038,.009);
    front.box(seal,.12,.051,.236,.065,.043,.009);
    for(let i=0;i<3;i++)front.box(lip,.097+.022*i,.013,.235,.012,.009,.006);
  },
  Park(front,back){
    roll(back,.148,.011,true);
    pouch(back,-.087,-.034,-.304,.154,.188,-1);
    pouch(front,-.122,.037,.207,.098,.098,1);
    pouch(front,.115,.018,.207,.073,.138,1);
  },
  Imani(front,back){
    // Shoulder-height inspection lamp on a narrow equipment rack.
    back.box(coal,-.155,.196,-.184,.056,.225,.072,.01);
    back.box(iron,-.169,.309,-.149,.113,.083,.154,.014);
    port(back,-.169,.309,-.067,.038,1);
    back.drum(bone,-.169,.309,-.042,.027,.019,'z',12);
    for(const x of [-.076,0,.076])back.box(iron,x,-.059,-.297,.062,.144,.05,.011);
    port(front,-.122,.047,.22,.033);
    cable(front,[[-.122,.043,.25],[-.177,.119,.232],[-.174,.219,.106],[-.155,.235,-.068]]);
  },
  Finn(front,back){
    // A close-fitting scout pack with a diagonal carry strap and compact optics.
    back.box(web,0,-.043,-.299,.265,.178,.054,.026,undefined,back.fabric);
    back.box(iron,0,-.043,-.33,.307,.034,.012,.005,[0,0,.496]);
    for(const x of [.093,.139]){
      front.drum(coal,x,.046,.224,.025,.093,'y',10);
      front.drum(plate,x,.094,.224,.024,.015,'y',10);
    }
    front.box(web,.116,.029,.247,.098,.029,.009);
  }
};

export function personalize(s,mats,mark){
  const model=s.mixer.getRoot(),part=name=>model.getObjectByName(name);
  const bone=name=>part('mixamorig'+name);
  const [rise,chest,girth,left,right,width,height]=builds[s.name];
  for(const key of ['Spine1','Spine2'])bone(key).position.y+=rise/2;
  const harness=part('Harness'),pack=part('Pack'),bands=part('Baffles');
  harness.scale.x*=chest;
  harness.scale.z=girth;
  bands.scale.x*=girth;
  bands.scale.y+=rise/.14;
  bands.position.y=.11*(1-bands.scale.y);
  part('Belt').scale.x*=girth;
  pack.scale.set(width,height,1);
  for(const [side,cap,sign] of [['Left',left,1],['Right',right,-1]]){
    bone(side+'Shoulder').position.x+=sign*.245*(chest-1);
    bone(side+'Arm').getObjectByName('Pauldron').scale.setScalar(cap);
    for(const key of ['Arm','ForeArm','UpLeg','Leg']){
      const layer=bone(side+key).getObjectByName(key+'Armor');
      const size=1+(girth-1)*.68;
      layer.scale.x*=size;layer.scale.z*=size;
    }
  }
  const front=assembly(mats,.32),back=assembly(mats,.36);
  equipment[s.name](front,back);
  const [color,paired]=markings[s.name];
  mark(s,color,paired);
  for(const side of [-1,1]){
    for(const offset of paired?[-.01,.01]:[0]){
      back.box(color,side*.074+offset,.148,-.274,paired?.012:.027,.081,.005);
    }
  }
  for(const [a,parent] of [[front,harness],[back,pack]]){
    const items=a.done();items.name='PersonalKit';parent.add(items);
  }
}

export function removePersonalKit(model){
  for(const name of ['PersonalKit','SquadNumber']){
    for(const item of model.getObjectsByProperty('name',name))item.removeFromParent();
  }
}
