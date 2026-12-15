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

// Face outline in the local XY plane. A narrow bevel catches the same worn
// edges as the rounded hardware. Front is +Z, including on the leg bones.
function panel(points,thickness,bevel=.005){
  const outline=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  return new T.ExtrudeGeometry(outline,{depth:thickness,bevelThickness:bevel,
    bevelSize:bevel,bevelSegments:1});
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
  add(arc(.187,.185,.216,1.214,1.275),iron,0,.103,.022);
  // Retract the chin seal with the visor so mouths stay visible in the cabin.
  const jaw=open?-.034:0;
  add(arc(.17,.158,.189,1.93,Math.PI),iron,0,.092+jaw,.049);
  add(arc(.173,.159,.193,1.9,1.98),seal,0,.092+jaw,.049);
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
    add(panel([[-.054*s,.024],[-.012*s,.035],[.048*s,.062],[.064*s,.013],
      [.026*s,-.028],[-.048*s,-.036]],.038),plate,s*.085,jaw,.168,[-.28,s*.43,0],undefined,true);
    for(let j=0;j<4;j++)box(seal,s*(.082+j*.012),.008+jaw,.214-j*.006,.007,.026,.012,.002,[-.28,s*.43,-s*.24]);
    box(iron,s*.156,.166,.081,.036,.111,.049,.008,[-.31,0,s*.34]);
    for(let j=0;j<3;j++)drum(lip,s*.169,.135+.02*j,.063,.006,.012,'x',6);
    box(rust,s*.185,.083,-.08,.011,.019,.034,.002);
  }
  add(panel([[-.058,.024],[.058,.024],[.066,-.002],[.041,-.037],[-.041,-.037],
    [-.066,-.002]],.042),iron,0,jaw,.195,[-.31,0,0],undefined,true);
  box(seal,0,-.005+jaw,.245,.088,.036,.012,.005,[-.31,0,0]);
  for(let k=0;k<3;k++)box(plate,0,-.016+jaw+k*.011,.255-.003*k,.081,.004,.01);
  const root=done();
  const glass=new T.Mesh(arc(.172,.152,open?.191:.177,1.236,2.06),new T.MeshStandardMaterial({
    color:0xe2aa89,metalness:1,roughness:.173,envMap:reflection(sky),envMapIntensity:1.34
  }));
  glass.position.set(0,.099,.047);root.add(glass);
  if(open){glass.rotation.x=-.96;glass.position.set(0,.127,.042);}
  // Scale the whole assembly about the head joint, including glass and insignia.
  root.scale.set(.71,.79,.75);
  return root;
}

// Rows are [local Y, half width, half depth, forward offset, rim sweep].
// A roundness below 1 flattens the face while keeping the corners curved.
function contour(rows,roundness=1,closed=true){
  const vertices=[],indices=[],steps=24;
  const curve=v=>Math.sign(v)*Math.abs(v)**roundness;
  for(const [y,width,depth,z=0,sweep=0] of rows){
    const base=vertices.length/3;
    for(let i=0;i<steps;i++){
      const angle=i*Math.PI*2/steps,x=Math.sin(angle),front=Math.cos(angle);
      vertices.push(width*curve(x),y+sweep*front*front,z+depth*curve(front));
      if(!base)continue;
      const a=base+i,b=base+(i+1)%steps;
      indices.push(a-steps,b-steps,a,b-steps,b,a);
    }
  }
  const last=vertices.length/3-steps;
  if(closed)for(let i=1;i<steps-1;i++)indices.push(0,i+1,i,last,last+i,last+i+1);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.BufferAttribute(new Float32Array(vertices.length/3*2),2));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

function harness(mats){
  const {box,drum,add,done,fabric}=assembly(mats,.39);
  add(contour([
    [-.143,.158,.122],[-.08,.18,.14],[.08,.232,.16],[.163,.24,.151],
    [.21,.21,.139],[.251,.128,.112]
  ],.69),coal,0,0,-.008,undefined,fabric);
  add(contour([
    [-.113,.126,.025,.118],[-.088,.166,.043,.129],[.076,.211,.059,.135],
    [.146,.208,.049,.13],[.195,.15,.036,.115],[.202,.139,.025,.11]
  ],.58),iron,0,0,0);
  // Independent pectoral shells wrap back to the ribs, with an overlapping
  // sternum guard sitting proud of the seam.
  add(panel([[-.062,.132],[.062,.132],[.074,.081],[.049,-.02],[0,-.046],
    [-.049,-.02],[-.074,.081]],.024),iron,0,0,.206,undefined,undefined,true);
  for(const s of [-1,1]){
    add(panel([[.041*s,.131],[.104*s,.17],[.164*s,.14],[.192*s,.046],
      [.145*s,-.011],[.068*s,-.039],[.04*s,.04]],.035,.008),
      plate,0,0,.198,[-.055,s*.27,0],undefined,true);
    add(panel([[.064*s,-.052],[.16*s,-.023],[.136*s,-.076],[.03*s,-.1]],.025),
      iron,0,0,.171,[.16,s*.21,0],undefined,true);
    box(web,s*.157,.116,.121,.068,.298,.102,.026,[0,0,-s*.234],fabric);
    box(iron,s*.157,.115,.181,.078,.07,.035,.011,[0,0,-s*.234]);
    box(seal,s*.157,.115,.202,.051,.043,.01,0,[0,0,-s*.234]);
    box(lip,s*.159,.121,.21,.053,.013,.013,.002,[0,0,-s*.234]);
    box(web,s*.154,.213,.004,.076,.092,.264,.021,[.14,0,0],fabric);
    for(let k=0;k<2;k++)box(bone,s*.022,.042+.029*k,.237,.052,.011,.003,0,[0,0,-s*.49]);
    drum(lip,s*.047,.106,.237,.006,.005,'z',6);
    for(let k=0;k<3;k++)box(iron,s*(.209-.015*k),.043-k*.044,0,.054,.031,.194,.009);
  }
  drum(coal,0,.208,.008,.153,.079,'y',20,.129);
  drum(plate,0,.237,.008,.14,.024,'y',20,.135);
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
  const {add,done,fabric}=assembly(mats,.35);
  // Flexible ribbing under three overlapping plates, narrowest at the belt.
  add(contour([[.044,.174,.137],[.126,.169,.134],[.24,.19,.14]],.67),
    coal,0,0,0,undefined,fabric);
  for(let i=0;i<3;i++){
    const y=.131+i*.043,w=.141+i*.008;
    add(contour([[-.019,w+.035,.145],[.006,w+.04,.151],[.016,w+.038,.148]],.68),
      i===1?web:coal,0,y,0,undefined,fabric);
    for(const s of [-1,1]){
      add(panel([[s*.004,.022],[s*w,.032],[s*(w+.018),.003],[s*.104,-.011],
        [s*.01,-.025]],.019,.004),iron,0,y,.156+i*.005,[-.19,.24*s,0],undefined,true);
    }
  }
  const bands=done();bands.name='Baffles';bands.scale.set(.88,1,.93);return bands;
}

function belt(mats){
  const {box,done,fabric}=assembly(mats,.35);
  box(seal,0,.054,0,.393,.136,.287,.042,undefined,fabric);
  box(iron,0,.059,.154,.107,.081,.031,.01);
  box(coal,0,.059,.174,.08,.056,.015,.005);
  box(plate,0,.059,.184,.043,.032,.008,.004);
  for(let i=-2;i<=2;i++){
    if(!i)continue;
    const x=i*.084,z=.154-.012*i*i,rot=[0,i*.18,0];
    box(web,x,.057,z,.081,.123,.077,.012,rot,fabric);
    box(coal,x+i*.007,.094,z+.037,.078,.039,.024,.005,rot);
    box(plate,x+i*.009,.08,z+.052,.021,.023,.008,.002,rot);
  }
  for(const s of [-1,1]){
    box(web,s*.091,.059,-.132,.133,.091,.066,.019,[0,s*.166,0],fabric);
    box(iron,s*.091,.059,-.164,.029,.105,.017,.004,[0,s*.166,0]);
    box(web,s*.208,.05,-.021,.078,.138,.14,.017,undefined,fabric);
    box(iron,s*.24,.093,-.021,.035,.04,.127,.006);
  }
  const waist=done();waist.scale.set(.91,1,.95);return waist;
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

const cupProfile=[
  [-.12,.037,.051],[-.104,.075,.083],[-.069,.103,.114],
  [-.012,.123,.136,0,0],[.071,.136,.143,0,-.021],[.128,.142,.135,0,-.044],
  [.133,.131,.127,0,-.044]
];

// Follow the dome and the actual swept shoulder profile. Share both patterns
// across the cast and keep the paint on the moving parts, even with visors up.
export function unitStripes(mats){
  function pattern(paired){
    const head=assembly(mats,.25),cup=assembly(mats,.25);
    for(const offset of paired?[-1,1]:[0]){
      const width=paired?.107:.269;
      head.add(new T.SphereGeometry(1,36,4,-1.21,2.42,half+offset*.097-width/2,width)
        .rotateZ(-half).scale(.1825,.1825,.1935),0xffffff,0,.103,.022);
      const row=t=>cupProfile[3].map((v,i)=>T.MathUtils.lerp(v,cupProfile[4][i],t));
      const centre=.57+offset*.155,r=paired?.092:.21;
      cup.add(contour([row(centre-r),row(centre+r)],.84,false).scale(1.009,1,1.009),0xffffff,0,0,0);
    }
    return [head.done(),cup.done()];
  }
  const single=pattern(false),double=pattern(true);
  return (s,color,paired)=>{
    const [head,cup]=paired?double:single;
    const pigment=mats.metal.clone();
    pigment.color.setHex(color);pigment.metalness=.22;
    function mark(parent,template){
      const stripe=template.children[0].clone();
      stripe.name='PersonalKit';stripe.material=pigment;stripe.castShadow=false;
      parent.add(stripe);
    }
    mark(s.closedHelmet,head);
    if(s.openHelmet)mark(s.openHelmet,head);
    for(const cap of s.soldier.getObjectsByProperty('name','Pauldron'))mark(cap,cup);
  };
}

function limbPlates(mats){
  const arm=assembly(mats,.27),fore=assembly(mats,.29),thigh=assembly(mats,.29),shin=assembly(mats,.26);
  // Dome over the deltoid, then flare over the biceps. Cut the skirt
  // higher at the front and back so it clears the chest when the arm lifts.
  arm.shell(coal,0,.037,0,.113,.141,.122,arm.fabric);
  arm.add(contour(cupProfile,.84),plate,0,0,0);
  arm.add(contour([
    [.111,.141,.138,0,-.04],[.118,.145,.14,0,-.042],
    [.134,.144,.138,0,-.044],[.139,.126,.118,0,-.044]
  ],.84),iron,0,0,0);
  for(const side of [-1,1]){
    arm.box(iron,.129*side,.038,0,.018,.134,.148,.008,[0,0,-.133*side]);
    for(const z of [-.068,.068])arm.drum(lip,.139*side,.089,z,.007,.016,'x',6);
  }
  const sleeve=assembly(mats,.29),boot=assembly(mats,.26),glove=assembly(mats,.24);
  sleeve.add(contour([
    [.012,.085,.091],[.12,.093,.107],[.18,.088,.102],[.263,.072,.078]
  ]),coal,0,0,0,undefined,sleeve.fabric);
  sleeve.drum(iron,0,.179,0,.096,.036,'y',14,.092);
  for(let j=0;j<4;j++){
    const radius=.089-j*.003;
    sleeve.add(contour([[-.012,radius-.009,radius],[0,radius,radius+.006],
      [.008,radius-.006,radius]],.9),web,0,.21+j*.017,0,[.105-.043*j,0,.065*Math.sin(j*2)],sleeve.fabric);
  }
  fore.shell(seal,0,0,0,.085,.083,.084,fore.fabric);
  for(const k of [-1,1]){
    fore.drum(iron,.079*k,0,0,.055,.023,'x',12);
    fore.drum(lip,.092*k,0,0,.018,.009,'x',8);
    shin.drum(iron,.085*k,.007,0,.067,.026,'x',12);
    shin.drum(seal,.099*k,.007,0,.041,.01,'x',8);
    shin.drum(lip,.106*k,.007,0,.022,.008,'x',6);
  }
  for(let i=0;i<3;i++)fore.drum(seal,0,.25+i*.014,0,.065,.01,'y',14);
  glove.shell(coal,0,.048,-.009,.052,.054,.034,glove.fabric);
  glove.add(panel([[-.04,.021],[.03,.014],[.045,.068],[.009,.083],[-.038,.071]],.011,.003),
    iron,0,0,-.046,undefined,undefined,true);
  for(let i=0;i<4;i++)glove.box(plate,(i-1.5)*.022,.085-.003*(i-1)**2,-.033,.019,.025,.023,.006);
  boot.add(contour([
    [-.082,.059,.067],[-.047,.079,.093],[.017,.081,.096],
    [.094,.079,.07,-.027],[.183,.073,.042,-.055],[.206,.055,.031,-.061]
  ],.67),seal,0,0,0,[.34,0,0]);
  boot.add(contour([
    [.09,.076,.049,-.031],[.116,.083,.062,-.033],[.184,.08,.053,-.046],
    [.211,.061,.041,-.052],[.22,.039,.029,-.054]
  ],.64),iron,0,0,0,[.34,0,0]);
  boot.box(seal,0,.091,-.065,.154,.288,.044,.019,[.34,0,0]);
  for(let i=0;i<5;i++)boot.box(coal,0,-.029+i*.05,-.124+i*.017,.148,.026,.035,.007,[.34,0,0]);
  fore.add(contour([
    [.012,.072,.073],[.054,.091,.095],[.098,.088,.094],
    [.192,.069,.074],[.237,.061,.067]
  ],.8),iron,0,0,0);
  for(const y of [.055,.19])fore.drum(coal,0,y,0,.106-y*.151,.018,'y',16);
  fore.drum(plate,0,.228,0,.071,.032,'y',12,.065);
  fore.add(contour([
    [.04,.038,.009,.084],[.065,.061,.017,.087],[.142,.053,.015,.078],
    [.19,.032,.009,.068]
  ],.61),plate,0,0,0);
  thigh.add(contour([[.045,.092,.098],[.128,.112,.119],[.202,.105,.114],
    [.303,.087,.093],[.388,.076,.08]]),coal,0,0,0,undefined,thigh.fabric);
  for(const y of [.14,.285])thigh.drum(web,0,y,0,y<.2?.12:.101,.031,'y',16,undefined,thigh.fabric);
  for(const s of [-1,1]){
    thigh.add(panel([[0,.102],[s*.064,.079],[s*.105,.142],[s*.077,.279],
      [s*.036,.314],[0,.258]],.026),iron,0,0,.107,[-.056,s*.41,0],undefined,true);
  }
  thigh.add(panel([[-.044,.123],[.044,.123],[.064,.178],[.039,.283],[0,.315],
    [-.039,.283],[-.064,.178]],.021),plate,0,0,.126,[-.092,0,0],undefined,true);
  for(let j=0;j<4;j++){
    const radius=.1-j*.004;
    thigh.add(contour([[-.018,radius-.012,radius-.004],[.004,radius,radius+.004],
      [.013,radius-.01,radius-.004]],.86),web,0,.313+j*.023,0,
      [.12*Math.cos(j*2),0,.091*Math.sin(j*3)],thigh.fabric);
  }
  shin.add(contour([
    [.043,.081,.083],[.145,.103,.111,-.013],[.236,.094,.098,-.009],
    [.32,.076,.081],[.402,.073,.075]
  ]),coal,0,0,0);
  shin.add(contour([
    [.061,.068,.026,.069],[.139,.078,.034,.079],[.25,.059,.03,.075],
    [.34,.045,.021,.064]
  ],.65),iron,0,0,0);
  shin.add(contour([
    [-.074,.06,.022,.081],[-.04,.089,.049,.087],[.026,.094,.057,.084],
    [.078,.072,.046,.081],[.105,.043,.022,.081]
  ],.74),plate,0,0,0);
  shin.add(panel([[-.049,-.039],[.049,-.039],[.062,.008],[.032,.06],[0,.074],
    [-.032,.06],[-.062,.008]],.016),iron,0,0,.131,[.066,0,0],undefined,true);
  for(const y of [.134,.309])shin.drum(web,0,y,-.009,y<.2?.108:.089,.034,'y',16,undefined,shin.fabric);
  const cap=arm.done(),upper=thigh.done();
  cap.name='Pauldron';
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
    const torso=chest.clone(),back=rack.clone();
    torso.name='Harness';torso.scale.x=1.045;
    const belt=waist.clone();belt.name='Belt';
    bone('Spine2').add(torso,back);bone('Hips').add(belt,bands.clone());
    stencil(back,id,.095,.071,0,.148,-.273,[0,Math.PI,0]).name='SquadNumber';
    for(const side of ['Left','Right']){
      for(const [name,part] of Object.entries(plates)){
        const layer=part.clone();layer.name=name+'Armor';bone(side+name).add(layer);
      }
      const sign=side==='Left'?-1:1;
      // Move the clavicle sockets once. Clips rotate them and the skin,
      // shoulder cups and all copies made for Atlas inherit the same span.
      const socket=bone(side+'Shoulder');
      socket.position.x-=sign*.045;
      socket.position.y+=.021;
      const label=stencil(bone(side+'Arm').getObjectByName('Pauldron'),id,.108,.082,
        sign*.14,.038,0,[0,sign*half,Math.PI]);
      label.name='SquadNumber';
      label.rotateX(-.133);
    }
  }
  return mats;
}
