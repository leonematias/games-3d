import {assembly,finish,paint,stencil} from './finish.js';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';

export async function outfitCrew(stations,environment){
  const asset=await new GLTFLoader().loadAsync('/games-3d/character/api/characters/line-trooper/glb');
  for(const s of stations){
    for(const group of [s.base,s.pivot])group.traverse(n=>{if(n.material?.isMeshStandardMaterial){n.material.envMap=environment;n.material.envMapIntensity=.9;}});
    const model=clone(asset.scene),bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3());
    model.scale.setScalar(1.85/size.y);model.position.y=-bounds.min.y*model.scale.y;
    model.traverse(n=>{if(n.isMesh){n.castShadow=true;for(const m of [n.material].flat()){m.envMap=environment;m.envMapIntensity=.65;}}});
    const rifle=model.getObjectByName('equip_energy_rifle');if(rifle)rifle.visible=false;
    s.animations=asset.animations;s.soldier.add(model);s.mixer=new THREE.AnimationMixer(model);
    const idle=asset.animations.find(c=>c.name==='aim')||asset.animations.find(c=>c.name==='idle'),run=asset.animations.find(c=>/run/i.test(c.name))||asset.animations.find(c=>/walk/i.test(c.name));
    if(idle)s.idleClip=s.mixer.clipAction(idle).play();if(run)s.runClip=s.mixer.clipAction(run);
  }
}

export function emplacement(scene,x,y,z,index){
  const flame=index%2===1,base=new THREE.Group(),pivot=new THREE.Group(),rotor=new THREE.Group();
  base.position.set(x,y,z);pivot.position.set(x,y+1.48,z);scene.add(base,pivot);
  const mats=finish(),{seal,coal,iron,plate,lip,gold,rust,bone}=paint;
  const unit=flame?rust:plate,cyan=0x62edff;
  const foot=assembly(mats,.91),body=assembly(mats,.87),nose=assembly(mats,.76);
  for(const [c,r,h,v,w] of [[coal,1.03,.14,.09,.99],[plate,.94,.08,.19,.94],[seal,.84,.41,.42,.64],
    [iron,.68,.15,.69,.68],[seal,.67,.11,.8,.67],[plate,.57,.21,.95,.52]]){
    foot.drum(c,0,v,0,r,h,'y',16,w);
  }
  for(let k=0;k<12;k++){
    const a=k*Math.PI/6,s=Math.sin(a),c=Math.cos(a);
    foot.box(iron,.79*s,.43,.79*c,.306,.5,.16,.03,[-.39*c,a,.39*s]);
    foot.drum(lip,.93*s,.186,.93*c,.038,.07,'y',6);
    foot.stripe(k%3?cyan:0xff9641,.668*s,.80,.668*c,.21,.026,.021,[0,a,0]);
  }
  // Looped cabling follows the outside of the plinth.
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const path=new THREE.CatmullRomCurve3([
        new THREE.Vector3(s*.37,.91,.37+i*.057),new THREE.Vector3(s*.68,.75,.54+i*.054),
        new THREE.Vector3(s*.62,.31,.73+i*.046),new THREE.Vector3(s*.34,.312,.69+i*.038)]);
      foot.add(new THREE.TubeGeometry(path,14,.024,7,false),i===0?iron:seal,0,0,0);
    }
  }
  base.add(foot.done());
  body.box(coal,0,0,.02,1.31,.816,1.53,.128);
  body.box(iron,0,.28,.03,1.37,.324,1.31,.078);
  body.box(seal,0,.43,.015,.84,.064,1.16,.022);
  body.box(plate,0,.47,.12,.78,.073,.75,.025);
  body.box(coal,0,.515,.11,.58,.045,.64,.012);
  for(let i=0;i<8;i++)body.box(iron,0,.55,.32-i*.063,.55,.044,.035,.008,[-.34,0,0]);
  for(const s of [-1,1]){
    body.box(iron,.695*s,-.07,.024,.28,.85,1.11,.077);
    body.box(unit,.804*s,.11,-.067,.225,.77,1.18,.073,[-.14,0,.093*s]);
    body.box(plate,.825*s,.41,-.02,.274,.224,1.07,.038,[-.14,0,.093*s]);
    body.box(coal,.919*s,.187,-.04,.047,.412,.88,.022,[-.14,0,0]);
    body.box(iron,.949*s,.198,-.062,.033,.348,.808,.012,[-.14,0,0]);
    body.box(seal,.732*s,.518,.04,.177,.054,.76,.012);
    body.stripe(cyan,.732*s,.547,.22,.039,.005,.298);
    body.stripe(0xffab53,.732*s,.547,.013,.039,.005,.047);
    body.drum(coal,s*.778,-.105,.13,.332,.257,'x',24);
    body.drum(plate,s*.903,-.105,.13,.281,.113,'x',24);
    body.drum(seal,s*.969,-.105,.13,.218,.041,'x',20);
    body.drum(iron,s*.995,-.105,.13,.176,.026,'x',12);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      body.drum(lip,1.012*s,-.105+.136*Math.sin(a),.13+.136*Math.cos(a),.017,.017,'x',6);
    }
    body.box(coal,s*.545,.023,.743,.25,.58,.134,.024);
    for(let i=0;i<6;i++)body.box(plate,s*.545,-.163+i*.068,.813,.205,.03,.058,.008,[.39,0,0]);
    body.box(plate,s*.399,.48,.07,.076,.131,.97,.016);
    body.box(unit,s*.399,.537,.255,.08,.032,.205,.007);
    body.stripe(cyan,.296*s,.514,.27,.021,.016,.221);
    for(let i=0;i<3;i++)body.box(gold,s*.52,.454,.24-.086*i,.112,.016,.044,0,[0,-s*.48,0]);
    for(const x of [.446,.627])for(const z of [-.406,.483])body.drum(lip,s*x,.45,z,.021,.033,'y',6);
    body.box(coal,s*.53,.245,-.707,.289,.236,.24,.046);
    body.stripe(cyan,s*.53,.269,-.832,.173,.031,.018);
    if(flame){
      body.drum(coal,s*.568,.306,.031,.181,1.38,'z',20);
      body.drum(rust,s*.568,.306,.031,.186,.97,'z',20);
      for(const z of [-.48,.298,.508])body.drum(iron,s*.568,.306,z,.201,.064);
      body.stripe(0xff7732,s*.568,.308,.73,.114,.041,.014);
    }else{
      const x=s*.31;
      nose.drum(seal,x,.038,-1.07,.243,1.11,'z',24);
      nose.drum(iron,x,.038,-1.954,.122,1.59,'z',24);
      for(const [z,r,l,c] of [[-.89,.26,.23,plate],[-1.12,.238,.05,rust],[-1.53,.195,.15,plate],
        [-1.63,.168,.035,lip],[-2.27,.148,.08,coal],[-2.57,.17,.27,coal],[-2.732,.174,.069,plate],[-2.77,.112,.01,seal]]){
        nose.drum(c,x,.038,z,r,l,'z',20);
      }
      for(let k=0;k<7;k++)nose.drum(iron,x,.038,-1.15-.047*k,.251,.026,'z',20);
      for(let k=0;k<4;k++)nose.box(seal,x,.201,-2.47-.05*k,.082,.02,.027);
    }
  }
  if(flame){
    nose.drum(iron,0,0,-1.18,.375,1.29,'z',24,.402);
    for(let k=0;k<12;k++){
      const a=k*Math.PI/6,x=.376*Math.sin(a),y=.376*Math.cos(a);
      nose.box(k%3?plate:rust,x,y,-1.52,.16,.093,1.04,.032,[0,0,-a]);
      nose.stripe(0xff9742,x*.825,y*.825,-2.082,.091,.045,.091,[0,0,-a]);
    }
    for(const z of [-1,-1.77,-2])nose.drum(coal,0,0,z,.449,.09,'z',24);
    nose.drum(seal,0,0,-2.093,.253,.128);
    nose.drum(rust,0,0,-2.186,.199,.067);
  }
  let vents;
  if(flame){
    // Armoured shoulders with ceramic fins, luminous heat bars and a
    // braided copper loop visible from the elevated player camera.
    vents=new THREE.MeshBasicMaterial({color:0x632312,toneMapped:false});
    const tile=new THREE.BoxGeometry(.047,.014,.23);
    for(const s of [-1,1]){
      body.box(coal,s*.394,.535,.028,.23,.143,.97,.04);
      body.box(rust,s*.394,.597,.037,.207,.055,.926,.019);
      for(let k=0;k<7;k++){
        const slit=new THREE.Mesh(tile,vents);
        slit.position.set(s*.396,.633,-.309+.11*k);slit.scale.set(2.7,1,.21);pivot.add(slit);
      }
      for(const [i,c] of [coal,gold,seal].entries()){
        const x=s*(.61+.06*i);
        const cable=new THREE.CatmullRomCurve3([[x,.36,.69],[x,.59,.74],[x,.63,.31],[x,.54,-.05],
          [s*.56,.46,-.58],[s*.28,.27,-.95]].map(a=>new THREE.Vector3(...a)));
        body.add(new THREE.TubeGeometry(cable,28,.027,9),c,0,0,0);
      }
      for(let i=0;i<4;i++)body.box(gold,s*.36,.526,.666-i*.049,.147,.024,.025,0,[0,s*.37,0]);
    }
    body.box(rust,0,.273,.897,.534,.154,.045,.018);
  }
  // An asymmetric range pod breaks the flat top line in profile.
  body.box(coal,-.66,.568,-.287,.348,.205,.487,.035);
  body.box(plate,-.667,.644,-.253,.358,.117,.349,.019,[.076,0,0]);
  for(let k=0;k<4;k++)body.box(seal,-.668,.703-k*.004,-.333+k*.052,.268,.017,.025,.005);
  body.drum(iron,-.652,.574,-.565,.094,.117);
  body.drum(coal,-.652,.574,-.628,.081,.036);
  body.drum(0x7bdafa,-.652,.574,-.65,.054,.016,'z',18,.054,mats.lit);
  body.box(coal,.758,.498,-.408,.197,.257,.229,.025);
  body.drum(iron,.758,.667,-.408,.053,.129,'y');
  body.drum(seal,.758,.961,-.408,.014,.479,'y',8);
  body.drum(0xff8e44,.758,1.188,-.408,.022,.043,'y',8,.022,mats.lit);
  for(const s of [-1,1]){
    body.box(iron,s*.731,.243,-.668,.352,.565,.331,.05,[-.379,0,0]);
    for(let i=0;i<3;i++)body.box(coal,s*.735,.231+i*.067,-.85-i*.024,.224,.032,.057,.01,[-.379,0,0]);
    body.box(iron,s*.693,.196,.683,.295,.569,.242,.04,[.23,0,0]);
    for(let i=0;i<3;i++)body.box(plate,s*.692,.143+i*.058,.8+i*.013,.193,.032,.048,.008,[.23,0,0]);
    body.stripe(cyan,s*.696,.355,.853,.153,.021,.018);
  }
  body.box(seal,0,.225,.79,.664,.292,.09,.035);
  body.box(iron,0,.243,.844,.607,.238,.042,.023);
  body.box(seal,0,.238,.87,.488,.128,.024,.009);
  body.box(coal,0,.513,-.429,.43,.173,.29,.041);
  body.box(plate,0,.589,-.435,.448,.057,.278,.014);
  body.stripe(cyan,0,.53,-.58,.245,.034,.014);
  const readyLamp=new THREE.Group();
  const led=new THREE.MeshBasicMaterial({color:cyan,toneMapped:false});
  for(let k=0;k<5;k++){
    const dot=new THREE.Mesh(new THREE.BoxGeometry(.055,.061,.009),led);
    dot.position.set(-.164+.082*k,.232,.89);readyLamp.add(dot);
  }
  const shell=body.done();
  for(const s of [-1,1])stencil(shell,'0'+(index+1),.255,.182,s*.973,.209,-.289,[0,s*Math.PI/2,s*.14]);
  stencil(shell,flame?'CINDER':'BASTION',.46,.104,0,.599,-.287);
  if(flame)stencil(shell,'CINDER   /   09',.467,.108,0,.272,.923);
  pivot.add(readyLamp,shell,rotor);rotor.add(nose.done());
  const muzzle=new THREE.Object3D();muzzle.position.set(0,flame?0:.038,flame?-2.22:-2.81);rotor.add(muzzle);
  const soldier=new THREE.Group();const inward=new THREE.Vector3(-x,0,-z);if(index%2===0)inward.x=0;else inward.z=0;inward.normalize();
  soldier.position.copy(base.position).addScaledVector(inward,1.4);soldier.rotation.y=Math.atan2(-inward.x,-inward.z);scene.add(soldier);
  const bar=new THREE.Sprite(new THREE.SpriteMaterial({color:0x83f2bd,depthTest:false}));bar.scale.set(1.45,.13,1);scene.add(bar);bar.position.copy(soldier.position);bar.position.y+=2.15;
  const cargo=new THREE.Mesh(new THREE.BoxGeometry(.44,.31,.28),new THREE.MeshStandardMaterial({color:unit}));
  cargo.position.set(.36,.88,.19);soldier.add(cargo);cargo.visible=false;
  const home=soldier.position.clone(),capacity=flame?60:84;
  pivot.rotation.order='YXZ';pivot.rotation.y=-index*Math.PI/2;
  return {readyLamp,index,vents,flame,base,pivot,rotor,muzzle,soldier,bar,cargo,home,homeYaw:soldier.rotation.y,capacity,stock:capacity,route:null,trips:0,hp:100,cooldown:0,flash:0,audioTimer:0};
}
