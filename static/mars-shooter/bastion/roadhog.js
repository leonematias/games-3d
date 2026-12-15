// Park's recovery carrier. Local +Z is the nose, -Z the rear deck.
import * as T from 'three';
import {assembly,finish,paint,stencil} from '../finish.js';
import {bend} from './passengers.js';
import {marine,pivot} from './walkers.js';

const {seal,coal,iron,plate,lip,bone,gold,rust}=paint;
const {PI,sin,cos}=Math;
const amber=new T.Color(4,.69,.07),ice=new T.Color(2,3,3.4),red=new T.Color(3,.024,.004);

export function roadhog(g,parent,park){
  const mats=finish(g.environment),root=pivot(parent),body=pivot(root),truck=assembly(mats,1.3);
  const {box,drum,stripe}=truck;
  root.name='Recovery 07';
  box(seal,0,.82,0,2.19,.72,6.35,.19);
  box(iron,0,1.32,0,2.8,.93,6.21,.18);
  box(0x9e8f71,0,1.76,-.54,2.66,.71,4.86,.13);
  box(coal,0,2.02,1.73,2.42,.81,1.96,.18);
  box(bone,0,2.42,1.63,2.58,.178,1.98,.076);
  box(plate,0,1.73,2.78,2.73,.33,.99,.08,[.39,0,0]);
  box(coal,0,1.684,3.168,1.26,.834,.2,.035,[-.38,0,0]);
  for(const s of [-1,1]){
    box(bone,s*.947,1.933,2.736,.648,.265,1.33,.056,[.41,0,0]);
    box(rust,s*.947,1.985,2.935,.661,.292,.238,0,[.41,0,0]);
    drum(iron,s*.856,.896,3.53,.111,.219,'x',12);
    truck.add(new T.TorusGeometry(.124,.042,8,14),gold,s*.856,.814,3.577);
    for(let j=0;j<4;j++)drum(plate,s*.547,1.472+j*.142,3.365-j*.057,.032,.045,'z',6);
  }
  box(iron,0,1,3.31,3.32,.36,.32,.075);
  box(coal,0,1.31,3.137,1.36,.5,.142,.032);
  for(let j=-6;j<=6;j++)box(lip,.096*j,1.32,3.211,.041,.37,.066);
  const wheel=assembly(mats);
  wheel.drum(seal,0,0,0,.607,.51,'x',24);
  wheel.drum(iron,0,0,0,.4,.554,'x',16);
  wheel.drum(coal,0,0,0,.304,.587,'x',16);
  wheel.drum(rust,0,0,0,.184,.628,'x',8);
  for(let i=0;i<26;i++){
    const a=i*PI/13;
    wheel.box(0x29292b,0,.62*cos(a),.62*sin(a),.526,.085,.094,0,[a,(i%2?1:-1)*.18,0]);
    if(i%2)wheel.drum(lip,0,.252*cos(a),.252*sin(a),.027,.613,'x',6);
  }
  const tire=wheel.done(),wheels=[];
  for(const s of [-1,1]){
    for(const z of [-2.27,-.81,.79,2.25]){
      const w=tire.clone();w.position.set(s*1.361,.66,z);root.add(w);wheels.push(w);
      box(coal,s*1.406,1.377,z,.636,.135,1.42,.043);
      box(plate,s*1.57,1.46,z,.25,.1,1.4,.019);
    }
    box(0x29404c,s*.591,2.177,2.693,.994,.42,.13,.04,[.24,0,0]);
    box(plate,s*.59,2.39,2.752,1.12,.045,.143);
    box(0x192d35,s*1.217,2.166,1.881,.072,.393,1.03,.031);
    box(bone,s*1.38,1.83,1.6,.24,.629,1.85,.07);
    box(rust,s*1.505,1.824,2.124,.033,.668,.38,0,[-.55,0,0]);
    box(coal,s*1.54,1.802,-.699,.092,.523,1.537,.026);
    for(let j=0;j<5;j++)box(iron,s*1.547,1.804,-2.657+j*.116,.06,.411,.058);
    box(gold,s*1.612,1.733,.608,.071,.78,.071);
    box(gold,s*1.612,1.733,.188,.071,.78,.071);
    for(let j=0;j<4;j++)box(lip,s*1.61,1.396+j*.22,.4,.062,.05,.49);
    for(let i=0;i<4;i++){
      box(i===1?rust:0xb4a182,s*1.36,1.793,-2.4+i*.899,.32,.582,.828,.053,[0,0,s*.17]);
      for(const end of [-1,1])drum(iron,s*1.52,1.83,-2.4+i*.899+end*.31,.043,.082,'x',6);
    }
    box(iron,s*1.19,2.29,-.63,.069,.079,3.62);
    for(let j=0;j<4;j++)box(iron,s*1.19,2.19,-2.42+j*1.18,.068,.23,.075);
    for(const z of [-2.53,-1.72]){
      box(iron,s*.864,2.157,z,.51,.24,.61,.049);
      for(let j=0;j<5;j++)box(seal,s*.864,2.29,z-.21+j*.104,.441,.04,.046);
    }
    box(seal,s*1.08,1.434,3.087,.678,.426,.286,.054);
    for(const x of [.918,1.214]){
      drum(lip,s*x,1.45,3.257,.143,.102);
      drum(ice,s*x,1.45,3.317,.102,.027,'z',16,.102,mats.lit);
    }
    stripe(amber,s*1.408,1.48,3.18,.078,.208,.081);
    stripe(red,s*1.18,1.495,-3.119,.184,.32,.077);
    box(coal,s*1.092,2.561,1.824,.24,.142,.33,.04);
    stripe(amber,s*1.092,2.666,1.824,.212,.09,.272);
    drum(iron,s*1.04,2.64,-.131,.027,1.189,'y',8,.012);
    drum(rust,s*.752,.81,-3.19,.11,.24);
    for(let j=0;j<3;j++)box(gold,s*(.41+j*.265),1.022,3.481,.12,.32,.026,0,[0,0,s*.47]);
  }
  for(let j=-3;j<=3;j++)stripe(ice,j*.195,2.546,2.47,.152,.071,.086);
  drum(iron,-.52,2.537,1.52,.572,.149,'y',22);
  drum(seal,-.52,2.62,1.52,.473,.041,'y',22);
  body.add(truck.done());
  stencil(body,'07',.72,.41,0,1.729,3.278,[-.38,0,0]);
  for(const s of [-1,1])stencil(body,'RESCUE   /   07',1.39,.27,s*1.591,1.802,-.699,[0,s*PI/2,0]);
  const shadow=new T.Mesh(new T.PlaneGeometry(6.2,10.2),new T.MeshBasicMaterial({
    map:g.world.glow,transparent:true,opacity:.96,color:0x0c0605,depthWrite:false}));
  shadow.rotation.x=-PI/2;shadow.position.y=.038;root.add(shadow);
  for(const side of [-1,1]){
    // Feather the headlight shafts in the dust with overlapping pools.
    for(let j=1;j<=8;j++){
      const u=j/8;
      const flare=new T.Sprite(new T.SpriteMaterial({map:g.world.glow,color:0xffeccf,
        blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:.26*(1-u*u)}));
      flare.position.set(1.06*side,1.448-u*.74,3.39+u*5.9);
      flare.scale.setScalar(.75+2.56*u);body.add(flare);
    }
    const lamp=new T.Sprite(new T.SpriteMaterial({map:g.world.glow,color:0xffeccc,
      transparent:true,opacity:.79,blending:T.AdditiveBlending,depthWrite:false}));
    lamp.position.set(1.066*side,1.44,3.383);lamp.scale.set(1.53,1.15,1);body.add(lamp);
  }
  const driver=marine(body,park);
  driver.root.position.set(-.52,1.61,1.52);
  const hatch=pivot(body,-.52,2.577,.99),cover=assembly(mats);
  cover.drum(iron,0,0,.47,.492,.114,'y',22);cover.drum(bone,0,.065,.47,.402,.042,'y',22);
  hatch.add(cover.done());
  // A turntable behind the cab. The rear camera follows the traverse.
  const mount=pivot(body,0,2.29,-.73),cradle=pivot(mount,0,.52,-.36);
  const base=assembly(mats),gun=assembly(mats);
  base.drum(coal,0,-.072,0,.855,.289,'y',24);
  base.drum(lip,0,.067,0,.774,.096,'y',24);
  for(const s of [-1,1]){
    base.box(iron,s*.404,.353,-.32,.22,.62,.697,.06);
    base.box(bone,s*.886,.464,-.976,.724,.82,.214,.062,[-.24,s*.389,0]);
    base.box(iron,s*.886,.771,-1.048,.758,.242,.245,.044,[-.24,s*.389,0]);
    for(let j=0;j<3;j++){
      base.box(coal,s*(.707+j*.163),.885,-1.046,.092,.039,.224,0,[-.24,s*.389,0]);
      base.stripe(amber,s*(.676+j*.062),.551,-.791,.033,.103,.057);
    }
    for(let j=0;j<4;j++)base.box(lip,s*.54,.291+j*.119,-.805,.053,.056,.06);
    base.box(rust,s*.886,.62,-.941,.763,.083,.16,0,[-.24,s*.389,0]);
    base.box(coal,s*.729,.251,.016,.44,.439,.497,.043);
    for(let j=0;j<6;j++)base.box(gold,s*(.49+.073*j),.515,-.034,.044,.065,.25);
    gun.drum(iron,s*.347,0,-1.06,.123,1.72);
    for(let i=0;i<6;i++)gun.drum(coal,s*.347,0,-.596-i*.204,.135,.063);
    gun.drum(coal,s*.347,0,-1.962,.148,.24);
    gun.drum(lip,s*.347,0,-2.09,.131,.044);
  }
  gun.box(coal,0,0,0,.859,.42,1.23,.058);
  gun.box(plate,0,.214,-.13,.55,.127,.779,.036);
  for(let j=0;j<6;j++)gun.box(iron,0,.285,-.409+j*.113,.49,.037,.057);
  mount.add(base.done());cradle.add(gun.done());
  const muzzle=pivot(cradle,0,0,-2.16);
  function move(t,distance,open,reach=0){
    for(const w of wheels)w.rotation.x=distance/.66;
    body.position.y=.024*sin(t*14)+.013*sin(t*23);
    body.rotation.z=.014*sin(t*4.5);
    hatch.rotation.x=-1.94*open;driver.root.visible=open>.43;
    if(driver.root.visible){
      driver.seat(t);driver.bone('Head').rotateY(.39*sin(t*2.38));
      if(reach){
        driver.bone('Spine').rotateX(.21*reach);
        bend(driver.bone('LeftArm'),driver.bone('LeftForeArm'),new T.Vector3(-.36,-1+reach,.68));
        bend(driver.bone('LeftForeArm'),driver.bone('LeftHand'),new T.Vector3(-.19,.12-.42*reach,1));
      }
    }
  }
  return {root,mount,cradle,muzzle,move};
}
