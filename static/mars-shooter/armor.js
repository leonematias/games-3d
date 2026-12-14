import * as T from 'three';
import {assembly,finish,paint,stencil} from './finish.js';

const {seal,coal,iron,plate,lip,bone,rust,web}=paint;
const half=Math.PI/2;
function reflection(sky){
  const c=document.createElement('canvas');c.width=2048;c.height=1024;
  const ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,0,1024);
  for(const [y,color] of [[0,'#111525'],[.4,'#712e23'],[.486,'#ffb467'],[.5,'#f95026'],[.57,'#4e2014'],[1,'#120e19']])g.addColorStop(y,color);
  ctx.fillStyle=g;ctx.fillRect(0,0,2048,1024);
  for(let i=0;i<2;i++){
    if(sky)ctx.drawImage(sky.image,i*1024,197,1024,465);
    ctx.fillStyle='#fff4b6';ctx.beginPath();ctx.arc(i*1024+476,474,13,0,2*Math.PI);ctx.fill();
  }
  for(let i=0;i<100;i++){
    const h=13+15*Math.sin(i*.21)**4+27*Math.sin(i*.47)**12;
    ctx.fillStyle='#1c1720';ctx.fillRect(i*21,548-h,23,h+480);
    if(i%12===0){ctx.fillRect(i*21,442,5,105);ctx.fillStyle='#ffbe7a';ctx.fillRect(i*21,440,5,6);}
    if(i%4===0){ctx.fillStyle='#ff8245';ctx.fillRect(i*21,552,14,3);}
  }
  const m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;m.mapping=T.EquirectangularReflectionMapping;
  return m;
}

function helmet(mats,sky,open=false){
  const {box,drum,add,done,stripe}=assembly(mats,.29);
  // Separate lip and inset glass. The narrow brow follows the visor arc.
  const arc=(x,y,z,start,end)=>new T.SphereGeometry(1,48,20,0,2*Math.PI,start,end-start).scale(x,y,z);
  if(open){
    add(new T.SphereGeometry(1,32,18,Math.PI,Math.PI).scale(.165,.18,.17),coal,0,.088,.026);
  }else add(arc(.168,.185,.182,0,Math.PI),coal,0,.088,.026);
  add(arc(.181,.181,.192,0,1.285),plate,0,.103,.022);
  add(arc(.183,.184,.202,1.248,1.32),seal,0,.103,.022);
  add(arc(.186,.185,.208,1.214,1.275),iron,0,.103,.022);
  add(arc(.17,.158,.189,1.93,Math.PI),iron,0,.092,.049);
  add(arc(.173,.159,.193,1.9,1.98),seal,0,.092,.049);
  for(const side of [-1,1]){
    box(iron,.119*side,.21,.109,.052,.012,.075,.005,[.59,-.19*side,-.66*side]);
    for(let n=0;n<4;n++)box(seal,.119*side,.211+.006*n,.127-.012*n,.04,.012,.006,0,[.59,-.19*side,-.66*side]);
    box(coal,.139*side,.056,.124,.014,.096,.102,.006,[-.39,-side*.47,0]);
    box(plate,.151*side,.062,.126,.009,.06,.084,.004,[-.39,-side*.47,0]);
  }
  box(coal,0,.086,-.147,.232,.135,.097,.026);
  for(let i=0;i<5;i++)box(iron,0,.044+i*.019,-.197,.197,.009,.016,.003);
  for(const s of [-1,1]){
    box(iron,s*.141,.095,-.036,.064,.181,.168,.021,[-.16,0,0]);
    box(coal,s*.17,.093,-.016,.038,.141,.132,.014);
    drum(seal,s*.184,.083,.007,.058,.036,'x',12);
    drum(plate,s*.202,.083,.007,.043,.012,'x',12);
    drum(coal,s*.211,.083,.007,.027,.009,'x',8);
    for(let j=0;j<3;j++)stripe(0x97efff,s*.217,.073+j*.01,.007,.003,.004,.025);
    box(plate,s*.133,.034,.102,.046,.076,.155,.01,[-.24,s*-.426,s*.14]);
    box(coal,s*.12,.012,.122,.037,.046,.172,.008,[-.3,s*-.47,0]);
    box(plate,s*.085,-.003,.176,.117,.067,.062,.013,[-.28,s*-.43,0]);
    for(let j=0;j<4;j++)box(seal,s*(.082+j*.012),.008,.213-j*.006,.007,.026,.008,.002,[-.28,0,-s*.24]);
    box(iron,s*.156,.166,.081,.036,.111,.049,.008,[-.31,0,s*.34]);
    for(let j=0;j<3;j++)drum(lip,s*.169,.135+.02*j,.063,.006,.012,'x',6);
    box(rust,s*.185,.083,-.08,.011,.019,.034,.002);
  }
  box(iron,0,-.008,.211,.126,.067,.056,.013,[-.31,0,0]);
  box(seal,0,-.005,.239,.088,.036,.01,.005,[-.31,0,0]);
  for(let k=0;k<3;k++)box(plate,0,-.016+k*.011,.24+.003*k,.081,.004,.01);
  const root=done();
  const glass=new T.Mesh(arc(.172,.152,.186,1.236,2.06),new T.MeshStandardMaterial({
    color:0xe2aa89,metalness:1,roughness:.173,envMap:reflection(sky),envMapIntensity:1.34
  }));
  glass.position.set(0,.099,.047);root.add(glass);
  if(open){glass.rotation.x=-.96;glass.position.set(0,.127,.042);}
  return root;
}

function harness(mats){
  const {box,drum,done,fabric}=assembly(mats,.39);
  box(coal,0,.052,-.008,.434,.392,.288,.062,undefined,fabric);
  box(iron,0,.039,.141,.36,.277,.087,.038);
  box(plate,0,.061,.183,.252,.207,.041,.019);
  for(const s of [-1,1]){
    box(web,s*.146,.116,.121,.073,.298,.102,.026,[0,0,-s*.152],fabric);
    box(iron,s*.14,.115,.181,.083,.07,.035,.011);
    box(seal,s*.14,.115,.202,.051,.043,.01);
    box(lip,s*.14,.121,.21,.053,.013,.013,.002);
    box(web,s*.154,.213,.004,.076,.092,.264,.021,[.14,0,0],fabric);
    for(let k=0;k<2;k++)box(bone,s*.032,.045+.038*k,.206,.08,.014,.003,0,[0,0,-s*.49]);
    for(let k=0;k<3;k++)box(iron,s*.206,.043-k*.044,0,.054,.031,.194,.009);
  }
  drum(coal,0,.208,.008,.172,.079,'y',20,.161);
  drum(plate,0,.237,.008,.172,.024,'y',20);
  return done();
}

function pack(mats){
  const {box,stripe,done}=assembly(mats,.39);
  for(const s of [-1,1]){
    box(iron,s*.142,.071,-.159,.084,.342,.134,.023);
    box(plate,s*.127,.103,-.222,.064,.235,.053,.014);
    stripe(0x67dcf3,s*.127,.154,-.251,.017,.103,.009);
  }
  box(seal,0,.03,-.184,.29,.398,.12,.031);
  box(iron,0,.061,-.233,.203,.308,.077,.017);
  for(let i=0;i<6;i++)box(coal,0,-.043+i*.028,-.276,.151,.014,.011);
  for(const s of [-1,1]){
    box(lip,s*.091,.203,-.26,.022,.059,.025,.005);
    box(iron,s*.085,-.126,-.236,.052,.06,.059,.01);
  }
  const rack=done();rack.name='Pack';
  return rack;
}

function waistBands(mats){
  const {box,done,fabric}=assembly(mats,.35);
  // Flexible overlapping bands bridge the independently animated torso and belt.
  box(coal,0,.154,0,.349,.217,.282,.047,undefined,fabric);
  for(let i=0;i<3;i++){
    box(i===1?web:coal,0,.122+i*.037,.012,.374,.05,.294,.019,undefined,fabric);
    for(const s of [-1,1])box(iron,s*.098,.124+i*.037,.163,.177,.033,.026,.008,[0,s*.09,0]);
  }
  const bands=done();bands.name='Baffles';return bands;
}

function belt(mats){
  const {box,done,fabric}=assembly(mats,.35);
  box(seal,0,.054,0,.393,.136,.287,.042,undefined,fabric);
  for(let i=-2;i<=2;i++){
    const x=i*.084,z=.154-.012*i*i;
    box(web,x,.057,z,.081,.123,.077,.009,undefined,fabric);
    box(coal,x,.094,z+.037,.078,.039,.024,.005);
    box(plate,x,.08,z+.052,.021,.023,.008,.002);
  }
  for(const s of [-1,1]){
    box(web,s*.208,.05,-.021,.078,.138,.14,.017,undefined,fabric);
    box(iron,s*.24,.093,-.021,.035,.04,.127,.006);
  }
  return done();
}

// Add the field finish to the existing character item without changing
// its animated grips or the shared character editor preset.
function squadProp(mats){
  const {box,drum,stripe,done}=assembly(mats,.35);
  box(iron,.012,0,.099,.435,.089,.128,.021);
  box(coal,.33,0,.121,.33,.074,.104,.013);
  box(plate,.023,0,.153,.51,.085,.052,.009);
  box(coal,.055,0,.2,.141,.067,.053,.009);
  drum(iron,.526,0,.116,.034,.187,'x');
  drum(coal,.605,0,.116,.042,.099,'x');
  drum(plate,.642,0,.116,.047,.023,'x');
  box(coal,.139,0,.002,.105,.055,.146,.012,[0,-.18,0]);
  for(const s of [-1,1]){
    box(coal,.01,s*.049,.101,.23,.009,.073,.004);
    box(plate,.183,s*.045,.108,.067,.015,.117,.006);
    stripe(0x7fcee3,.032,s*.055,.116,.095,.006,.009);
    for(let i=0;i<7;i++)box(iron,.265+.032*i,s*.039,.121,.019,.016,.091,.004);
  }
  return done();
}

function limbPlates(mats){
  const arm=assembly(mats,.27),fore=assembly(mats,.29),thigh=assembly(mats,.29),shin=assembly(mats,.26);
  arm.shell(coal,0,.051,0,.127,.148,.126,arm.fabric);
  arm.drum(plate,0,.043,0,.118,.142,'y',12,.142);
  arm.add(new T.SphereGeometry(1,18,8,0,Math.PI*2,half,half).scale(.119,.084,.119),plate,0,-.025,0);
  arm.drum(iron,0,.121,0,.146,.025,'y',12);
  arm.drum(coal,0,.158,0,.113,.03,'y',12,.108);
  for(const side of [-1,1]){
    arm.box(iron,.123*side,.038,0,.022,.145,.161,.01,[0,0,-.133*side]);
    for(const z of [-.068,.068])arm.drum(lip,.139*side,.089,z,.007,.016,'x',6);
  }
  const sleeve=assembly(mats,.29),boot=assembly(mats,.26),glove=assembly(mats,.24);
  sleeve.drum(coal,0,.144,0,.097,.215,'y',14,.083,sleeve.fabric);
  sleeve.drum(iron,0,.176,0,.102,.072,'y',14,.097);
  for(let j=0;j<4;j++)sleeve.drum(web,0,.22+j*.016,0,.088-j*.002,.011,'y',16);
  fore.shell(seal,0,0,0,.085,.083,.084,fore.fabric);
  for(const k of [-1,1]){
    fore.drum(iron,.079*k,0,0,.055,.023,'x',12);
    fore.drum(lip,.092*k,0,0,.027,.009,'x',8);
    shin.drum(iron,.085*k,.007,0,.067,.026,'x',12);
    shin.drum(seal,.099*k,.007,0,.041,.01,'x',8);
    shin.drum(lip,.106*k,.007,0,.022,.008,'x',6);
  }
  for(let i=0;i<3;i++)fore.drum(seal,0,.25+i*.014,0,.065,.01,'y',14);
  glove.box(iron,0,.048,-.029,.089,.076,.027,.01);
  for(let i=0;i<4;i++)glove.box(plate,(i-1.5)*.022,.083,-.025,.019,.025,.023,.006);
  boot.box(seal,0,.061,-.073,.144,.278,.052,.017,[.34,0,0]);
  boot.box(iron,0,.139,.008,.151,.127,.088,.027,[.31,0,0]);
  for(let i=0;i<5;i++)boot.box(coal,0,-.029+i*.05,-.124+i*.017,.148,.026,.035,.007,[.34,0,0]);
  fore.drum(iron,0,.12,0,.091,.202,'y',12,.071);
  for(const y of [.055,.18,.205])fore.drum(coal,0,y,0,.104-y*.107,.021,'y',16);
  fore.drum(plate,0,.228,0,.077,.032,'y',12);
  fore.box(plate,0,.109,.084,.11,.139,.028,.014);
  thigh.drum(coal,0,.214,0,.114,.26,'y',12,.091,thigh.fabric);
  thigh.box(iron,0,.199,.08,.153,.227,.059,.029,[-.105,0,0]);
  for(const y of [.14,.293])thigh.drum(web,0,y,0,.116-(y-.14)*.104,.039,'y',16,undefined,thigh.fabric);
  for(let j=0;j<3;j++)thigh.box(web,0,.306+j*.03,0,.174,.053,.17,.026,[0,0,.06*Math.sin(j*3)],thigh.fabric);
  shin.drum(coal,0,.22,0,.088,.28,'y',14,.072);
  shin.box(iron,0,.195,.075,.122,.238,.051,.023,[-.077,0,0]);
  shin.box(plate,0,.016,.093,.167,.17,.083,.032);
  shin.box(iron,0,.013,.134,.125,.081,.02,.009);
  for(const y of [.134,.309])shin.drum(web,0,y,0,.106,.034,'y',16,undefined,shin.fabric);
  const cap=arm.done(),upper=thigh.done();
  cap.name='Pauldron';cap.scale.set(1.045,.87,1.045);
  upper.scale.set(1.085,1,1.085);
  const socket=sleeve.done();socket.add(cap);
  return {Arm:socket,ForeArm:fore.done(),Hand:glove.done(),UpLeg:upper,Leg:shin.done(),Foot:boot.done()};
}

export function dressCrew(team,environment,sky){
  const mats=finish(environment),helm=helmet(mats,sky),chest=harness(mats),waist=belt(mats),bands=waistBands(mats),rack=pack(mats),plates=limbPlates(mats);
  mats.metal.roughness=.67;mats.metal.metalness=.46;
  const prop=squadProp(mats);
  const fabric=mats.fabric.clone();fabric.vertexColors=false;fabric.color.setHex(0x363336);
  const raised=helmet(mats,sky,true);
  for(const s of team){
    const model=s.mixer.getRoot(),bone=name=>model.getObjectByName('mixamorig'+name);
    model.scale.multiplyScalar(.82*1.05);model.position.y=model.position.y*.82-.17;
    model.traverse(n=>{
      if(!n.isMesh)return;
      if(/^(helmet_sci|pauldrons|armor_|utility_belt|BodyLow|Eyes_|Lashes|Brows)/.test(n.name))n.visible=false;
      if(/^(pants|shirt|gloves|combat_boots)/.test(n.name))n.material=fabric;
    });
    const item=model.getObjectByName('energy_rifle');
    if(item){
      for(const part of item.children)part.visible=false;
      item.add(prop.clone());
    }
    s.head=bone('Head');
    const unit=helm.clone(),id=String(s.index+1).padStart(2,'0');
    s.head.add(unit);
    s.closedHelmet=unit;
    if([1,2,5,9].includes(s.index)){
      const open=raised.clone();
      open.visible=false;s.head.add(open);s.openHelmet=open;
    }
    if(s.index===4){
      const stripe=new T.Mesh(new T.SphereGeometry(1,24,18,Math.PI*.447,Math.PI*.106,0,1.21),
        new T.MeshStandardMaterial({color:paint.bone,map:mats.metal.map,roughness:.59}));
      stripe.scale.set(.182,.182,.193);stripe.position.set(0,.103,.022);unit.add(stripe);
    }
    const torso=chest.clone(),back=rack.clone();
    torso.scale.x=1.045;
    bone('Spine2').add(torso,back);bone('Hips').add(waist.clone(),bands.clone());
    stencil(back,id,.095,.071,0,.148,-.273,[0,Math.PI,0]);
    for(const side of ['Left','Right']){
      for(const [name,part] of Object.entries(plates))bone(side+name).add(part.clone());
      const sign=side==='Left'?-1:1;
      stencil(bone(side+'Arm').getObjectByName('Pauldron'),id,.108,.082,sign*.139,.041,0,[0,sign*half,Math.PI]);
    }
  }
}
