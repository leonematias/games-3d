import * as T from 'three';
import {assembly,finish,paint,stencil} from './finish.js';

const {coal,seal,iron,plate,lip,bone,rust,gold,glove}=paint;
const cyan=0x70faff;

// Ares rescue squad prop. All motion is driven by the game clock, including
// the brief light on the glove and the two beats of the sliding animation.
export function createShotgun(environment){
  const mats=finish(environment);
  const {box,drum,stripe,done}=assembly(mats,.29);
  box(coal,0,0,.01,.195,.175,.78,.036);
  box(iron,0,.064,.04,.18,.113,.61,.022);
  box(seal,0,.113,.035,.146,.033,.62,.011);
  box(plate,0,.124,.13,.134,.033,.36,.012);
  box(coal,0,.14,.145,.098,.016,.29,.006);
  box(iron,0,.15,.205,.073,.01,.17,.003);
  for(let i=0;i<5;i++)box(seal,0,.156,.156+i*.019,.052,.002,.009);
  for(const s of [-1,1]){
    box(plate,s*.093,.045,.13,.033,.111,.39,.012);
    box(coal,s*.109,.039,.12,.011,.06,.32,.004);
    box(iron,s*.115,.042,.111,.007,.043,.295,.003);
    box(rust,s*.094,.053,-.093,.032,.12,.043,.009);
    box(iron,s*.099,.034,-.203,.024,.11,.136,.008);
    for(let j=0;j<4;j++)box(seal,s*.112,.044,-.235+j*.022,.004,.063,.012,0,[-.29,0,0]);
    for(const z of [-.14,-.25,-.042,.272]){
      drum(lip,s*.112,.078,z,.009,.004,'x',8);
      drum(seal,s*.115,.078,z,.005,.004,'x',6);
    }
    box(iron,s*.081,.097,.344,.038,.064,.11,.012);
    stripe(cyan,s*.102,.105,.34,.004,.011,.07);
  }
  box(iron,0,.036,.441,.174,.153,.22,.032);
  box(coal,0,.101,.467,.155,.063,.177,.016);
  box(plate,0,.137,-.173,.09,.036,.255,.006);
  for(let j=0;j<10;j++)box(iron,0,.162,-.285+j*.024,.106,.018,.014,.003);
  drum(iron,0,.027,-.581,.085,.62,'z',24);
  drum(seal,0,-.072,-.57,.055,.602);
  for(const z of [-.9,-.843,-.783,-.315])drum(plate,0,.027,z,.092,.023,'z',24);
  drum(coal,0,.027,-.958,.094,.10,'z',24);
  drum(rust,0,.027,-.914,.096,.022,'z',24);
  for(let j=0;j<8;j++){
    const z=-.728+.048*j;
    box(seal,0,.11,z,.071,.024,.035,.006);
    box(iron,0,.121,z,.054,.01,.028,.003);
  }
  box(coal,0,.118,-.869,.106,.06,.078,.009);
  for(const s of [-1,1])box(plate,s*.043,.16,-.88,.019,.072,.037,.004,[0,0,-s*.12]);
  stripe(0xff8555,0,.16,-.873,.009,.03,.009);
  // Recessed amber instrument with eight status lights.
  box(seal,0,.166,.034,.15,.073,.085,.016);
  box(iron,0,.172,.035,.141,.066,.07,.012);
  box(seal,0,.173,.072,.118,.046,.011,.005);
  const gun=done();gun.name='Ares8';gun.visible=false;
  stencil(gun,'ARES   /   08',.096,.029,0,.143,.245,[-Math.PI/2,0,0]);
  const lamps=[];
  for(let i=0;i<8;i++){
    const lamp=new T.Mesh(new T.BoxGeometry(.009,.021,.004),new T.MeshBasicMaterial({toneMapped:false}));
    lamp.position.set((i-3.5)*.013,.174,.079);gun.add(lamp);lamps.push(lamp);
  }
  const slide=assembly(mats,.23),cloth=slide.fabric;
  slide.box(seal,0,-.041,-.546,.205,.152,.38,.035);
  for(let j=0;j<8;j++){
    const z=-.684+j*.038;
    slide.box(iron,0,-.043,z,.215,.146,.022,.009);
  }
  slide.box(rust,0,-.025,-.39,.218,.163,.063,.017);
  // Curled glove, articulated finger pads, a strapped cuff and fabric folds.
  slide.shell(glove,-.116,-.084,-.514,.074,.088,.146,cloth);
  for(let j=0;j<4;j++){
    const z=-.62+j*.053,x=-.139-.012*Math.sin(j);
    slide.shell(coal,x,-.033,z,.042,.065,.032,cloth,[0,0,-.4]);
    slide.box(iron,x-.016,.004,z,.051,.046,.046,.014,[0,0,.48]);
    slide.shell(glove,-.099,-.138,z,.079,.032,.033,cloth,[0,0,-.45]);
  }
  slide.shell(glove,-.125,.015,-.467,.037,.036,.097,cloth,[-.28,-.12,0]);
  const sleeve=assembly(mats,.32);
  sleeve.drum(glove,0,0,0,.091,.68,'z',20,.125,sleeve.fabric);
  for(let j=0;j<10;j++){
    const z=-.262+j*.059;
    sleeve.drum(j%3?glove:coal,0,0,z,.106+j*.003,.052,'z',20,.095+j*.003,sleeve.fabric);
  }
  for(const [z,r,c,w] of [[-.265,.113,seal,.043],[-.19,.12,plate,.096],[-.148,.121,iron,.019],[-.112,.113,seal,.04]]){
    sleeve.drum(c,0,0,z,r,w,'z',18);
  }
  sleeve.box(coal,0,.111,-.188,.086,.026,.078,.007);
  sleeve.stripe(cyan,0,.125,-.184,.057,.003,.011);
  const arm=sleeve.done();arm.rotation.set(.31,-.32,0);arm.position.set(-.272,-.222,-.139);
  const hand=slide.done();hand.add(arm);gun.add(hand);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const c=canvas.getContext('2d'),glow=c.createRadialGradient(128,128,0,128,128,128);
  for(const [p,v] of [[0,'white'],[.14,'#fffbd9'],[.3,'#ffac42dc'],[.62,'#ff6c1a55'],[1,'#ff511000']])glow.addColorStop(p,v);
  c.fillStyle=glow;c.fillRect(0,0,256,256);
  for(let i=0;i<24;i++){
    c.save();c.translate(128,128);c.rotate(i*2.41);c.scale(.87-.3*Math.cos(i),.024+.062*Math.sin(i)**2);
    c.fillStyle=glow;c.translate(-128,-128);c.fillRect(0,0,256,256);c.restore();
  }
  const flare=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  flare.position.set(0,.027,-1.037);flare.visible=false;gun.add(flare);
  const light=new T.PointLight(0xff873c,0,1.9);
  const lampAnchor=new T.Vector3(-.24,.31,-.78);
  let fired=-10;
  function update(state){
    if(!gun.visible){light.intensity=0;return;}
    light.position.copy(lampAnchor).applyQuaternion(gun.quaternion).add(gun.position);
    const t=state.time-fired;
    const slideBack=T.MathUtils.smoothstep(t,.215,.355)-T.MathUtils.smoothstep(t,.425,.55);
    hand.position.z=.164*slideBack;
    hand.rotation.z=-.05*slideBack;
    const burst=t<0?0:Math.max(0,1-t/.095);
    flare.visible=burst>0;flare.material.opacity=burst;flare.scale.setScalar(.53+.35*burst);
    light.intensity=burst*4.6;
    for(const [i,l] of lamps.entries())l.material.color.setHex(i<state.shells?(state.shells<3?0xff6131:0xffb352):0x292123);
  }
  return {gun,light,update,fire(time){fired=time;flare.material.rotation+=1.75;}};
}
