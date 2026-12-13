import {batchStudioPaint} from './mesh-parts.js';
import {foleyExhibits,projectionBench} from './studio-scenery.js';
import {studioCases} from './studio-cases.js';
import {broadcastMic,costumeRail,foleyBench,scenicCamera,pickupStand} from './studio-instruments.js';
import {studioOccluders,studioShellVisibility} from './studio-visibility.js';
import {studioArchitecture} from './studio-architecture.js';
import {stageWorkroom} from './studio-window-bays.js';
import {studioFinishes} from './studio-materials.js';
import * as T from 'three';
import {workshop} from './lantern-art.js';
import {roomAt,roomCenter} from './lantern-key.js';
import {studioShadows} from './studio-shadows.js';
import {filmReadingRoom} from './studio-finishes.js';
import {furnishStudio} from './studio-furniture.js';
import {fittingWardrobe,moonlightBooth,rainRig,studioRoomArt} from './studio-decor.js';
import {canvasTexture} from './city.js';

// Slab intersection is shared by the guards' view and the camera boom.
function rayEntry(a,b,r,pad=0){
  let near=0,far=1;
  for(const [axis,half] of [['x',r.w/2+pad],['z',r.d/2+pad]]){
    const delta=b[axis]-a[axis],offset=r[axis]-a[axis];
    if(Math.abs(delta)<.00001){if(Math.abs(offset)>half)return Infinity;continue;}
    const p=(offset-half)/delta,q=(offset+half)/delta;
    near=Math.max(near,Math.min(p,q));far=Math.min(far,Math.max(p,q));
    if(near>far)return Infinity;
  }
  return near;
}
const guardRange=8.5,guardFacing=.64;

function fittingSheet({block},x,z){
  // A clipped costume sketch on a sloped counter stand, facing the arriving driver.
  const board=block(x,1.68,z,1.13,1.27,.085,'#63483d');
  board.rotation.x=-.18;
  const paper=canvasTexture(320,360,c=>{
    c.fillStyle='#f5e7c9';c.fillRect(0,0,320,360);
    c.fillStyle='#753e4b';c.fillRect(12,18,296,70);
    c.textAlign='center';c.fillStyle='#fff4dc';c.font='bold 62px Georgia';
    c.fillText('FITTING',160,75,280);
    // The workroom drawing repeats the high collar, open front and wine binding of the pickup.
    const cape=new Path2D('M145 110 Q160 117 175 110 L178 122 Q205 126 214 153 L249 263 Q224 279 187 275 L160 149 L147 277 Q104 281 69 263 L106 153 Q113 130 142 122 Z');
    c.fillStyle='#d99e3b';c.strokeStyle='#713e45';c.lineWidth=6;c.lineJoin='round';
    c.fill(cape);c.stroke(cape);
    c.strokeStyle='#a86c30';c.lineWidth=3;
    c.stroke(new Path2D('M140 139 Q128 199 107 263 M150 145 L131 268 M179 140 Q186 198 215 263'));
    c.fillStyle='#493738';c.fillRect(20,291,280,3);
    c.font='bold 43px Georgia';c.fillText('Golden cape',160,339,282);
  });
  const sheet=new T.Mesh(new T.PlaneGeometry(1.06,1.19),new T.MeshBasicMaterial({map:paper}));
  sheet.position.z=.044;board.add(sheet);
  const clip=block(0,0,0,.31,.10,.065,'#a88b62');
  board.add(clip);clip.position.set(0,.58,.055);
}

function masterTape(){
  const reel=new T.Group(),radius=.49;
  reel.name='Dead Air broadcast master';
  // The flanges have open windows so the oxide pack shows through on both sides.
  const flange=new T.Shape();
  flange.absarc(0,0,radius,0,Math.PI*2,false);
  const spindle=new T.Path();
  spindle.absarc(0,0,.055,0,Math.PI*2,true);flange.holes.push(spindle);
  for(const angle of [-.18,Math.PI+.18,1.5*Math.PI]){
    const cutout=new T.Path(),start=angle-.53,end=angle+.53;
    cutout.absarc(0,0,.415,end,start,true);
    cutout.absarc(0,0,.175,start,end,false);
    cutout.closePath();flange.holes.push(cutout);
  }
  const plate=new T.ShapeGeometry(flange,32);
  const {position,uv}=plate.attributes;
  for(let i=0;i<uv.count;i++)uv.setXY(i,.5+position.getX(i)/(2*radius),.5+position.getY(i)/(2*radius));
  const face=canvasTexture(384,384,c=>{
    c.fillStyle='#b4c8c4';c.fillRect(0,0,384,384);
    c.strokeStyle='#617978';c.lineWidth=3;
    for(const r of [183,48,27]){c.beginPath();c.arc(192,192,r,0,2*Math.PI);c.stroke();}
    c.fillStyle='#fff1c9';c.fillRect(63,64,258,76);
    c.fillStyle='#933e32';c.fillRect(63,64,258,9);
    c.textAlign='center';c.fillStyle='#202e30';c.font='bold 53px Georgia';
    c.fillText('DEAD AIR',192,126,248);
  });
  const metal=new T.MeshPhongMaterial({map:face,side:T.DoubleSide,shininess:22});
  for(const side of [-1,1]){
    const disc=new T.Mesh(plate,metal);
    disc.position.z=side*.064;disc.rotation.y=side<0?Math.PI:0;reel.add(disc);
  }
  const section=[],colors=[];
  function ring(r,z,color){section.push(new T.Vector2(r,z));colors.push(new T.Color(color));}
  // Build up concentric layers on the face of the pack and leave the spindle bore open.
  const oxide='#593127',edge='#986044';
  ring(.055,-.06,oxide);ring(.386,-.06,oxide);ring(.386,.06,oxide);
  for(let r=.375;r>.15;r-=.023){ring(r,.06,edge);ring(r-.009,.06,oxide);}
  ring(.055,.06,oxide);ring(.055,-.06,oxide);
  const turns=48,pack=new T.LatheGeometry(section,turns),tints=[];
  for(let i=0;i<=turns;i++)for(const color of colors)tints.push(color.r,color.g,color.b);
  pack.setAttribute('color',new T.Float32BufferAttribute(tints,3));pack.rotateX(Math.PI/2);
  reel.add(new T.Mesh(pack,new T.MeshLambertMaterial({vertexColors:true})));
  reel.rotation.x=-.44;reel.position.y=.46;
  return reel;
}

// Lay the recording across the bench with its open end facing the approach.
const waxYaw=-.58;
function rainCylinder(){
  const wax='#a45b2d',lip='#ce9352',groove='#75442f',bore='#422c23';
  const profile=[],tints=[];
  function ring(radius,along,color){
    profile.push(new T.Vector2(radius,along));tints.push(new T.Color(color));
  }
  ring(.16,-.40,bore);ring(.25,-.40,lip);ring(.27,-.38,lip);
  for(let i=0;i<16;i++){
    const along=-.34+i*.043;
    ring(.27,along,wax);ring(.265,along+.010,groove);ring(.27,along+.021,wax);
  }
  ring(.27,.36,wax);ring(.265,.39,lip);ring(.25,.40,lip);
  ring(.18,.40,lip);ring(.16,.38,bore);ring(.15,.32,bore);ring(.16,-.40,bore);
  const segments=40,geometry=new T.LatheGeometry(profile,segments),colors=[];
  for(let i=0;i<=segments;i++)for(const tint of tints)colors.push(tint.r,tint.g,tint.b);
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.rotateZ(-Math.PI/2);geometry.rotateY(waxYaw);
  const record=new T.Mesh(geometry,new T.MeshPhongMaterial({vertexColors:true,specular:'#593e2a',shininess:24}));
  record.name='Rain master wax cylinder';record.position.y=.30;
  record.castShadow=true;record.receiveShadow=true;
  return record;
}

function negativeCan(){
  const can=new T.Group();
  can.name='Silver Negative film can';
  // A section through the tin, from its base around the lid seam to the pressed face.
  const section=[
    [0,-.085],[.47,-.085],[.495,-.07],[.495,.005],
    [.486,.015],[.486,.025],[.505,.03],[.51,.065],[.50,.082],
    [.475,.087],[.46,.069],[.42,.069],[.405,.082],[.39,.082],[.38,.069],[0,.069]
  ];
  const tin=new T.LatheGeometry(section.map(([r,h])=>new T.Vector2(r,h)),64);
  const steel=new T.MeshPhongMaterial({color:'#a6b8bd',specular:'#647477',shininess:38});
  const body=new T.Mesh(tin,steel);
  body.castShadow=true;body.receiveShadow=true;can.add(body);

  const label=canvasTexture(384,176,c=>{
    c.fillStyle='#f3e7c4';c.fillRect(0,0,384,176);
    c.fillStyle='#803e38';c.fillRect(0,0,384,43);
    c.textAlign='center';c.fillStyle='#fff0d0';c.font='bold 27px sans-serif';
    c.fillText('LANTERN  FILM  ARCHIVE',192,31);
    c.fillStyle='#282f32';c.font='bold 62px Georgia';c.fillText('NEGATIVE',192,112);
    c.fillRect(17,125,350,2);c.font='bold 24px monospace';c.fillText('35 MM   /   ROLL 01',192,158);
  });
  const slip=new T.Mesh(new T.PlaneGeometry(.65,.30),new T.MeshLambertMaterial({map:label}));
  slip.position.y=.071;slip.rotation.x=-Math.PI/2;slip.rotateZ(-.06);can.add(slip);
  can.position.y=.50;can.rotation.x=1.12;
  return can;
}

function lostTakeSlate(){
  const slate=new T.Group(),{block,tube}=workshop(slate);
  slate.name='The Lost Take signed slate';
  const chalk='#25302e';
  block(0,.24,0,.94,.48,.075,chalk);
  const face=canvasTexture(384,192,c=>{
    c.fillStyle=chalk;c.fillRect(0,0,384,192);
    c.fillStyle='#f6ecd1';c.textAlign='center';
    // The driver's cap overlaps the lower left of the board on approach.
    c.font='bold 43px Georgia';c.fillText('THE LOST',249,53);
    c.font='bold 65px Georgia';c.fillText('TAKE',249,116);
    c.fillRect(15,129,354,3);c.fillRect(112,14,3,104);
    c.font='bold 23px monospace';c.fillText('ROLL',63,45);
    c.font='bold 54px monospace';c.fillText('01',63,103);
    c.textAlign='left';c.font='23px monospace';c.fillText('DIRECTOR',19,167);
    c.font='italic 36px cursive';c.fillText('L. P.',196,172);
  });
  const lettering=new T.Mesh(new T.PlaneGeometry(.94,.48),new T.MeshLambertMaterial({map:face}));
  lettering.position.set(0,.24,.0385);slate.add(lettering);

  const stripes=canvasTexture(256,32,c=>{
    c.fillStyle='#282a29';c.fillRect(0,0,256,32);
    c.fillStyle='#fff1ce';
    for(let x=-32;x<256;x+=64){
      c.beginPath();c.moveTo(x,32);c.lineTo(x+30,32);c.lineTo(x+54,0);c.lineTo(x+24,0);c.fill();
    }
  });
  const sticks=new T.MeshLambertMaterial({map:stripes});
  const hingeX=-.45,angle=.24;
  const rail=block(0,.53,0,.94,.10,.10,sticks);
  // Carry the painted bands over the narrow edges at their full width.
  const {position,uv}=rail.geometry.attributes;
  for(let i=0;i<uv.count;i++)uv.setXY(i,position.getX(i)/.94+.5,position.getY(i)/.10+.5);
  const arm=rail.clone();slate.add(arm);
  arm.position.set(hingeX+.45*Math.cos(angle),.63+.45*Math.sin(angle),0);
  arm.rotation.z=angle;
  const hinge=block(hingeX+.014,.576,.055,.085,.185,.016,'#9a794a');
  hinge.rotation.z=.12;
  const pin=tube(hingeX+.008,.63,.067,.024,.024,.016,'#e5cd94',12);
  pin.rotation.x=Math.PI/2;
  slate.position.set(.17,-.03,0);
  return slate;
}

function fittingCape(){
  // From hem to collar: height, half-width, depth, front opening and fold depth.
  const profile=[
    [.035,.55,.31,.46,.15], [.07,.55,.31,.46,.15],
    [.11,.54,.30,.45,.15], [.55,.44,.24,.30,.11],
    [.80,.39,.22,.13,.05], [.89,.32,.19,.09,.02],
    [.94,.145,.12,.08,.015], [1.01,.16,.125,.30,.015]
  ];
  const positions=[],colors=[],indices=[],segments=48;
  const silk=new T.Color('#daa03d'),binding=new T.Color('#803d49'),braid=new T.Color('#ffe0a0');
  for(const [row,[height,width,depth,opening,fullness]] of profile.entries()){
    for(let i=0;i<=segments;i++){
      const angle=opening+(Math.PI*2-2*opening)*i/segments;
      const fold=Math.cos(8*angle+.32*Math.sin(angle));
      const drape=1+fullness*fold;
      const hemLift=Math.max(0,1-height/.55)*(.028*(1-fold)+.055*Math.cos(angle));
      positions.push(width*Math.sin(angle)*drape,height+hemLift,depth*Math.cos(angle)*drape);
      const edge=Math.min(i,segments-i);
      const tint=row===0||edge===0||row===7?binding:row===1||edge===1?braid:silk;
      const shade=.89+.11*fold;
      colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
      if(row>0&&i>0){
        const d=row*(segments+1)+i,a=d-segments-2;
        indices.push(a,a+1,d,a,d,d-1);
      }
    }
  }
  const cloth=new T.BufferGeometry();
  cloth.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  cloth.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  cloth.setIndex(indices);cloth.computeVertexNormals();
  const cape=new T.Mesh(cloth,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  cape.name='Golden premiere cape';
  cape.castShadow=true;cape.receiveShadow=true;
  return cape;
}

export function loadStudio(site,people){
  const scene=new T.Scene();scene.name=site.name+' interior';scene.background=new T.Color('#343d40');
  const shell=new T.Group();scene.add(shell);
  const tools=workshop(shell),{block,tube,strut,sign}=tools,walls=[],obstacles=[];
  const dark='#354649',wood='#926f50',cream='#f2deb4',metal='#51636b',gold='#f1b04f';
  const interiorPalette=studioFinishes(site);
  const floorFinish=interiorPalette.floor;
  const panel=interiorPalette.panel;
  function wall(x,z,w,d){
    walls.push({x,z,w,d});block(x,2.5,z,w,5,d,interiorPalette.upper);
    block(x,.6,z,w+.055,1.2,d+.055,panel);
    block(x,1.26,z,w+.07,.12,d+.07,cream);
  }
  for(const side of [-1,1]){wall(21*side,0,.32,42);wall(0,21*side,42,.32);}
  // Place the same wall and doorway spans in the drawing, floor solver and floor plan.
  const lintelFinish=['#93836a','#c19889','#86968a','#667073','#8c9b9a'][site.index];
  const openings=[];
  const readingRoom=site.id==='archive'?site.rooms.indexOf('Reading Room'):-1;
  for(let i=0;i<9;i++){
    const {x,z}=roomCenter(i);
    if(i!==readingRoom)block(x,-.12,z,14,.24,14,floorFinish);
    for(const axis of ['x','z']){
      if(axis==='x'&&i%3===2||axis==='z'&&i>=6)continue;
      const along=axis==='x'?z:x,across=(axis==='x'?x:z)+7;
      if(site.partitions.includes(i+axis)){
        if(axis==='x')wall(across,along,.23,14);else wall(along,across,14,.23);
        continue;
      }
      const shift=((i+site.index+(axis==='x'?1:0))%3-1)*2.1,opening=along+shift;
      openings.push({axis,across,opening,i});
      for(const [a,b] of [[along-7,opening-1.65],[opening+1.65,along+7]]){
        if(axis==='x')wall(across,(a+b)/2,.23,b-a);else wall((a+b)/2,across,b-a,.23);
      }
      if(axis==='x')block(across,4.08,opening,.32,1.84,3.3,lintelFinish);
      else block(opening,4.08,across,3.3,1.84,.32,lintelFinish);
    }
  }
  function fixture(x,z,w,d,h,mat){
    obstacles.push({x,z,w,d,h});block(x,h/2,z,w,h,d,mat);
  }
  function desk(x,z){
    fixture(x,z,3.8,1.2,.9,wood);block(x,1,z,4,.13,1.32,cream);
    block(x,1.48,z-.1,1.12,.65,.14,dark);block(x,1.09,z+.26,.70,.05,.29,metal);
  }
  function reels(x,y,z,r){
    for(const dy of [-.065,.065])tube(x,y+dy,z,r,r,.06,metal);
    tube(x,y,z,r*.78,r*.78,.12,wood);
  }
  const architecture=studioArchitecture(shell,tools,site,openings,walls,null);
  const exhibits=site.id==='foley'?foleyExhibits():null;
  const dressCabinet=studioCases(site);
  const lensObstacles=[];
  const target=roomCenter(site.target);
  const item={x:target.x+2.5,z:target.z+2.2};
  let runRain,runWind;
  for(let i=0;i<9;i++){
    const {x,z}=roomCenter(i),side=i%2?1:-1,px=x+side*4.2,pz=z-3.8;
    block(x,4.73,z,13.6,.16,13.6,i===readingRoom?'#899da4':'#b6b5a8');
    if(i!==readingRoom)architecture.ceiling(i);
    if(site.id==='radio'&&i===1){
      // Across the Tape Library aisle, a rear-wall label is hidden by this
      // doorway. Put the enamel room name on the face of its entrance.
      const entry=openings.find(o=>o.i===0&&o.axis==='x');
      const plate=interiorPalette.signage(shell,i,entry.across-.22,3.89,entry.opening,2.78,.61);
      plate.rotation.y=-Math.PI/2;
    }else interiorPalette.signage(shell,i,x,3.94,z-6.71);
    if(i===7){
      if(site.id==='wardrobe'){
        const deskX=x-2.6,deskZ=z-3.6;
        desk(deskX,deskZ);
        fittingSheet(tools,deskX+1.31,deskZ+.19);
      }else if(exhibits){
        fixture(x+4.1,z-3.6,3.9,1.2,.96,wood);
        exhibits.reception(shell,tools,x+4.1,z-3.6);
      }else if(site.id==='pictures'){
        fixture(x+4.1,z-3.6,3.8,1.2,.9,'#435854');
        projectionBench({group:shell,tools},x+4.1,z-3.6);
      }else desk(x+4.1,z-3.6);
      continue;
    }
    if(site.id==='radio'){
      fixture(px,pz,3.5,1.4,1.05,dark);
      if(i===4)broadcastMic(tools,px,pz);
      for(let ch=0;ch<10;ch++)for(let row=0;row<3;row++)
        block(px-1.42+ch*.31,1.08,pz-.42+row*.35,.11,.075,.17,row===2?gold:cream);
      for(const s of [-1,1]){block(px+s*1.25,1.48,pz-.58,.63,.54,.30,metal);block(px+s*1.25,1.48,pz-.40,.49,.39,.07,'#71b7ad');}
    }else if(site.id==='wardrobe'){
      const rack={x:px,z:pz,w:4.3,d:1.15,h:2};
      obstacles.push(rack);
      for(const s of [-1,1]){
        strut([px+s*2,0,pz],[px+s*2,2.15,pz],.075,metal);
        if(i!==site.target)block(px+s*2,.1,pz,.37,.16,1.15,metal);
      }
      strut([px-2,2.15,pz],[px+2,2.15,pz],.07,metal);
      if(i===site.target)fittingWardrobe(shell,tools,rack,site.color);
      else costumeRail(shell,tools,px,pz,i);
    }else if(site.id==='foley'){
      fixture(px,pz,3.8,1.7,.35,wood);
      if(i===3)exhibits.thunder(shell,tools,x+3.82,z-6.77);
      if(i===site.target){
        runRain=rainRig(shell,tools,px,pz,item,waxYaw);
      }else{
        runWind=foleyBench(scene,tools,px,pz,i===4)??runWind;
        lensObstacles.push({x:px,z:pz,w:3.5,d:i===4?1.60:.35});
      }
    }else if(site.id==='pictures'){
      if(i===site.target){
        obstacles.push({x:px,z:pz,w:4.2,d:.52,h:2.85});
        moonlightBooth(shell,tools,px,pz);
      }else if(i===4){
        fixture(px,pz,4.2,.52,2.85,'#807869');
        obstacles.push({x:px+3.50,z:pz+.76,w:.98,d:.72,h:1.25});
        scenicCamera(shell,tools,px,pz);
      }else{
        fixture(px,pz,4.2,.52,2.85,site.color);
        sign(['MOONLIGHT','STAGE DOOR','CITY LIGHTS'][i%3],px,1.85,pz+.28,3.8,.9,dark);
      }
      for(const s of [-1,1])strut([px+s*1.7,2.5,pz],[px+s*1.7,.1,pz-.85],.07,wood);
    }else if(i===readingRoom){
      obstacles.push({x:px,z:pz,w:3.6,d:1.25,h:.24});
      filmReadingRoom(shell,tools,walls,x,z,px,pz);
    }else{
      fixture(px,pz,3.6,1.25,.24,dark);
      for(const s of [-1,1])block(px+s*1.72,1.2,pz,.13,2.4,1.25,metal);
      for(let row=0;row<3;row++){const y=.44+row*.77;block(px,y,pz,3.55,.11,1.20,wood);
        for(let n=-1;n<=1;n++)reels(px+n,y+.18,pz,.44);}
    }
    // Tall equipment cabinets make actual cover at the edges of the rooms.
    fixture(x-side*4.7,z+3.9,2.4,1.30,2.32,interiorPalette.cabinetColor);
    const caseX=x-side*4.7,caseFront=z+4.57;
    const customFace=dressCabinet(shell,tools,i,caseX,caseFront);
    interiorPalette.cabinetFront(tools,caseX,caseFront,customFace);
  }
  block(0,1.66,20.75,3.2,3.3,.20,dark);
  for(const s of [-1,1])block(s*.78,1.95,20.60,1.18,.88,.06,'#718e90');
  block(0,1.12,20.54,2.65,.10,.12,cream);
  sign('EXIT',0,3.55,20.60,1.65,.55,'#336356').rotation.y=Math.PI;
  obstacles.push({x:item.x,z:item.z,w:1.35,d:1.15,h:.89});
  pickupStand(tools,site,item.x,item.z);
  if(site.id==='radio'){
    // The rewind spindle and its mounting foot stay on the bench at handoff.
    const {x,z}=item;
    block(x,.93,z-.15,.39,.08,.59,dark);
    block(x,1.14,z-.23,.17,.41,.14,metal);
    const axle=tube(x,1.35,z-.06,.042,.042,.36,'#b49565',16);
    axle.rotation.x=Math.PI/2-.44;
  }else if(site.id==='archive'){
    // The sorting cradle stays on the worktop when the can is collected.
    for(const dx of [-.24,.24]){
      const x=item.x+dx,z=item.z;
      block(x,.94,z,.08,.10,.67,dark);
      block(x,1.04,z+.285,.08,.13,.10,dark);
      strut([x,.98,z-.28],[x,1.47,z-.12],.04,dark);
    }
  }else if(site.id==='foley'){
    const {x,z}=item;
    // Felt strips keep the master from rolling and stay on the bench after pickup.
    for(const offset of [-.195,.195]){
      block(x+Math.sin(waxYaw)*offset,.99,z+Math.cos(waxYaw)*offset,.72,.08,.08,dark).rotation.y=waxYaw;
    }
    // The driver stands in front of the left side of this bench at pickup distance.
    const takeCard=canvasTexture(320,176,c=>{
      c.fillStyle='#f3e6c9';c.fillRect(0,0,320,176);
      c.strokeStyle='#604932';c.lineWidth=4;c.strokeRect(7,7,306,162);
      c.textAlign='center';c.fillStyle='#342e27';c.font='bold 83px Georgia';
      c.fillText('RAIN',160,89);
      c.fillStyle='#654236';c.fillRect(16,103,288,55);
      c.fillStyle='#fff1d4';c.font='bold 43px monospace';c.fillText('TAKE 01',160,145);
    });
    const slip=new T.Mesh(new T.PlaneGeometry(.70,.385),new T.MeshBasicMaterial({map:takeCard}));
    slip.position.set(x+.28,.65,z+.579);shell.add(slip);
  }else if(site.id==='wardrobe'){
    // The tailor's form stays on the plinth when the player takes the cape.
    const {x,z}=item;
    tube(x,.93,z,.20,.24,.08,wood).scale.z=.78;
    tube(x,1.15,z,.045,.055,.38,metal);
    tube(x,1.46,z,.19,.24,.32,dark).scale.z=.62;
    tube(x,1.69,z,.30,.19,.14,dark).scale.z=.58;
    tube(x,1.80,z,.095,.30,.08,dark).scale.z=.58;
    tube(x,1.89,z,.082,.088,.14,wood);
    tube(x,1.97,z,.076,.10,.06,wood);
  }
  const hiddenByWall=studioOccluders(walls);
  const furniture=furnishStudio(scene,site,tools,obstacles,hiddenByWall);
  studioRoomArt(shell,tools,site);
  interiorPalette.destinations(shell,openings);
  interiorPalette.practicals(shell,tools,architecture.light,obstacles);
  stageWorkroom(shell,tools,site,openings);
  batchStudioPaint(shell);

  const object=new T.Group();scene.add(object);
  if(site.id==='archive'){object.add(negativeCan());}
  else if(site.id==='radio'){object.add(masterTape());}
  else if(site.id==='wardrobe'){object.add(fittingCape());}
  else if(site.id==='foley'){object.add(rainCylinder());}
  else if(site.id==='pictures'){object.add(lostTakeSlate());}
  object.position.set(item.x,.92,item.z);
  scene.add(new T.HemisphereLight('#fff0d4','#86969a',1.85));
  const key=new T.DirectionalLight('#fff0ce',1.65);key.position.set(-11,22,13);scene.add(key);
  const staff=people.studioCrew(scene),shadows=studioShadows(scene,obstacles);
  const pickupModel=object.children[0];
  pickupModel.name='Studio pickup model';
  const fixtures=[{mesh:pickupModel,minX:item.x-1.15,maxX:item.x+1.15,minZ:item.z-1.15,maxZ:item.z+1.15}];
  const drum=scene.getObjectByName('Foley wind drum');
  if(drum){
    fixtures.push({mesh:drum,minX:drum.position.x-1.80,maxX:drum.position.x+1.80,
      minZ:drum.position.z-.85,maxZ:drum.position.z+.85});
  }
  const pickupFixture=fixtures[0];
  const updateVisibility=studioShellVisibility(shell,hiddenByWall,staff.roots,fixtures);
  // The same prop stays with the player until delivery. Its tabletop pose is
  // independent of the wrist, so a catch can restore it without cloning it.
  function setCarried(carry){
    pickupFixture.carried=carry;
    pickupModel.visible=true;
    object.scale.setScalar(carry?.46:1);
    if(carry&&site.id==='wardrobe')object.scale.set(.28,.47,.27);
    if(!carry){object.position.set(item.x,.92,item.z);object.rotation.set(0,0,0);}
  }
  scene.onBeforeRender=(renderer,world,camera)=>{
    if(pickupFixture.carried){
      const yaw=staff.grip(object.position,site.id==='wardrobe'?.035:.13);
      object.rotation.set(site.id==='archive'?.54:0,yaw+Math.PI*.80,0,'YXZ');
      object.position.y-=site.id==='wardrobe'?.42:site.id==='foley'?.17:.28;
      object.updateMatrixWorld(true);
    }
    updateVisibility(renderer,world,camera);
  };
  const patrols=[{x:-14,z:0,axis:'x',phase:0},{x:14,z:-14,axis:'z',phase:2.2}];
  // Patrols remain inside their own room and turn at either end of an aisle.
  patrols[1].x=roomCenter(site.target).x;
  let time=0,alert=0,job='open',message='',notice=0,catches=0;
  const blocks=[...walls,...obstacles],cover=[...walls,...obstacles.filter(a=>a.h>1.55)];
  function floor(x,z){
    if(Math.abs(x)>20.7||Math.abs(z)>20.7)return null;
    return blocks.some(b=>Math.abs(x-b.x)<b.w/2+.22&&Math.abs(z-b.z)<b.d/2+.22)?null:0;
  }
  const lobby={x:0,z:18.5,y:0,eye:0,yaw:0,pitch:0,facing:0,reach:0};
  function tick(dt,p){
    time+=dt;runRain?.(time);runWind?.(time);notice=Math.max(0,notice-dt);
    if(catches&&roomAt(p.x,p.z)!==7&&message.startsWith('Spotted'))notice=0;
    let seen=false;
    for(const [i,g] of patrols.entries()){
      const phase=(time*.82+g.phase)%12,along=phase<6?phase-3:9-phase,sign=phase<6?1:-1;
      const pos={x:g.x+(g.axis==='x'?along:0),z:g.z+(g.axis==='z'?along:0)};
      const fx=g.axis==='x'?sign:0,fz=g.axis==='z'?sign:0;
      g.pose={...pos,fx,fz};staff.pose(i,pos,fx,fz,time);
      const dx=p.x-pos.x,dz=p.z-pos.z,d=Math.hypot(dx,dz);
      if(d<guardRange&&dx*fx+dz*fz>d*guardFacing&&!cover.some(r=>rayEntry(pos,p,r)<=1))seen=true;
    }
    shadows(p,patrols);
    if(!['seek','carry'].includes(job))return;
    alert=Math.max(0,Math.min(1,alert+dt*(seen?.69:-.90)));
    if(alert>=1){
      Object.assign(p,lobby);job='seek';setCarried(false);alert=0;catches++;
      message='Spotted! Back at reception. Let the patrol pass before you cross.';notice=4;
    }
  }
  function action(p){
    if(Math.hypot(p.x,p.z-20.5)<3.15)return 'exit';
    if(job==='open'&&roomAt(p.x,p.z)===7)return 'accept';
    if(job==='seek'&&Math.hypot(p.x-item.x,p.z-item.z)<2.5)return 'take';
    return null;
  }
  function use(what){
    if(what==='accept'){job='seek';message=site.brief;notice=6;}
    if(what==='take'){job='carry';setCarried(true);message='Collected. Return to the marked exit in Reception.';notice=4;}
  }
  const cameraCover=cover.concat(lensObstacles);
  function camera(p,aspect=1){
    const back={x:p.x-Math.sin(p.yaw)*3.3,z:p.z+Math.cos(p.yaw)*3.3};
    let t=1;
    for(const b of cameraCover)t=Math.min(t,Math.max(0,rayEntry(p,back,b,.16)-.015));
    const x=p.x+(back.x-p.x)*t,z=p.z+(back.z-p.z)*t;
    const lens={x,z,y:1.68+.72*t,pitch:-.16+p.pitch*.58,yaw:p.yaw,fov:65};
    // Give a nearby pickup room in a narrow field of view without changing walking direction.
    if(aspect<.85&&(job==='seek'||job==='carry')){
      const near=1-T.MathUtils.smoothstep(Math.hypot(p.x-item.x,p.z-item.z),2.4,4.6);
      const toward=Math.atan2(item.x-x,z-item.z)-p.yaw;
      const offset=Math.atan2(Math.sin(toward),Math.cos(toward));
      const amount=near*(1-T.MathUtils.smoothstep(aspect,.44,.85))*(1-T.MathUtils.smoothstep(Math.abs(offset),.78,1.22));
      if(amount>0){
        const extra=.82*amount;
        const farther={x:back.x-Math.sin(p.yaw)*extra,z:back.z+Math.cos(p.yaw)*extra};
        let reach=1;
        for(const b of cameraCover)reach=Math.min(reach,Math.max(0,rayEntry(p,farther,b,.16)-.015));
        lens.x=p.x+(farther.x-p.x)*reach;lens.z=p.z+(farther.z-p.z)*reach;
        lens.y=1.68+(.72+.10*amount)*reach;lens.yaw+=offset*.27*amount;
        lens.fov+=16*amount;lens.pitch-=.018*amount;
      }
    }
    // When carrying an item around a tight wall, orbit into the available
    // shoulder space so the camera can keep the character and parcel in view.
    if(job==='carry'&&t<.55){
      let reach=t,angle=p.yaw;
      for(const turn of [-.52,.52,-.95,.95]){
        const yaw=p.yaw+turn;
        const end={x:p.x-3.3*Math.sin(yaw),z:p.z+3.3*Math.cos(yaw)};
        let clear=1;
        for(const b of cameraCover)clear=Math.min(clear,Math.max(0,rayEntry(p,end,b,.20)-.02));
        if(clear>reach+.17){reach=clear;angle=yaw;}
      }
      if(reach>t){
        lens.x=p.x-3.3*Math.sin(angle)*reach;lens.z=p.z+3.3*Math.cos(angle)*reach;
        lens.y=1.68+.72*reach;lens.yaw=angle;
      }
    }
    furniture.setView(lens);
    return lens;
  }
  function sightFan(g){
    const {x,z,fx,fz}=g.pose,angle=Math.atan2(fz,fx),half=Math.acos(guardFacing);
    const points=[];
    for(let i=0;i<=20;i++){
      const a=angle-half+2*half*i/20,dx=guardRange*Math.cos(a),dz=guardRange*Math.sin(a),end={x:x+dx,z:z+dz};
      let distance=1;
      for(const b of cover)distance=Math.min(distance,rayEntry(g.pose,end,b));
      points.push({x:x+dx*distance,z:z+dz*distance});
    }
    return points;
  }
  return {scene,site,openings,walls,patrols,sightFan,lobby,item,floor,tick,camera,action,use,
    get job(){return job;},get alert(){return alert;},get note(){return notice?message:'';},get catches(){return catches;},
    dispose(){staff.release();furniture.dispose();const maps=new Set(),materials=new Set();
      scene.traverse(o=>{
        if(!o.isMesh)return;
        if(o.isInstancedMesh)o.dispose();
        o.geometry.dispose();materials.add(o.material);
      });
      for(const m of materials){if(m.userData.sharedMap)continue;if(m.map)maps.add(m.map);m.dispose();}for(const tex of maps)tex.dispose();scene.clear();}
  };
}
