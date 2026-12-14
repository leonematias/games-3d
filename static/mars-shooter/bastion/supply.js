import * as T from 'three';
import {assembly,finish,paint,stencil} from '../finish.js';

export const kit={hp:100,mag:60,reserve:30,shells:8,spareShells:2,fuel:70,missiles:2,reload:0};
export function fieldKit(wave){
  return {...kit,shells:wave>=2?kit.shells:0,spareShells:wave>=2?kit.spareShells:0,
    fuel:wave>=3?kit.fuel:0,missiles:wave>=4?kit.missiles:0};
}

const gold=0xffbc49,standby=0x795034;

// A pair of supply cases on the diagonal leaves every ramp axis clear.
function cases(environment){
  const a=assembly(finish(environment),.75);
  const {seal,iron,bone,rust,plate,coal}=paint;
  a.box(seal,0,.1,0,1.94,.2,.98,.06);
  a.box(iron,0,.48,0,1.84,.78,.91,.07);
  a.box(gold,0,.85,0,1.93,.18,1,.048);
  a.box(coal,0,.97,0,1.8,.09,.9,.028);
  for(const side of [-1,1]){
    a.box(plate,side*.93,.47,0,.095,.68,.85,.026);
    a.box(seal,side*.99,.53,0,.06,.23,.46,.018);
    a.box(bone,side*1.03,.58,0,.035,.063,.4,.014);
    for(const x of [-.81,-.52,.52,.81]){
      a.box(seal,x,.51,side*.48,.1,.8,.095,.02);
      a.box(plate,x,.74,side*.54,.114,.24,.055,.014);
      a.box(iron,x,.74,side*.57,.076,.12,.026,.01);
      a.box(plate,x,1.015,0,.09,.079,.93,.018);
    }
    a.box(coal,0,.45,side*.46,.91,.43,.044,.02);
    a.stripe(gold,0,.69,side*.497,.77,.037,.028);
    // Stacked trauma case with an illuminated cross on each broad face.
    a.stripe(0xffe4ab,.25,1.245,side*.37,.31,.088,.026);
    a.stripe(0xffe4ab,.25,1.245,side*.37,.088,.31,.028);
    a.box(seal,.25,1.51,side*.18,.46,.063,.086,.018);
  }
  a.box(rust,.25,1.24,0,.91,.45,.72,.065);
  for(const x of [-.11,.61])a.box(iron,x,1.24,0,.084,.49,.76,.022);
  const crate=a.done();crate.name='Field supplies';
  for(const side of [-1,1])stencil(crate,'AMMO  //  04',.73,.162,0,.46,side*.488,[0,side===1?0:Math.PI,0]);
  crate.position.set(1.29,.075,1.28);crate.rotation.y=Math.PI*.25;
  return crate;
}

export function supply(g,status,combat,comms){
  const {scene,player,world,state,sounds,toast}=g,fort=world.colony;
  const root=new T.Group();
  root.name='Pad 04 resupply';root.position.y=fort.floor+.13;root.visible=false;scene.add(root);
  root.add(cases(g.environment));
  const alloy=new T.MeshStandardMaterial({color:0x35414a,metalness:.65,roughness:.44});
  const light=new T.MeshBasicMaterial({color:gold,toneMapped:false});
  const plate=new T.Mesh(new T.CylinderGeometry(2.69,2.84,.12,16),alloy);
  root.add(plate);
  // Paint the deck with an enamel cross, four approach arrows and a
  // segmented warning band. The overhead sign disappears at arm's length.
  function paint(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    draw(c.getContext('2d'));
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return map;
  }
  const deck=paint(512,512,c=>{
    c.translate(256,256);
    c.fillStyle='#101924';c.beginPath();c.arc(0,0,247,0,Math.PI*2);c.fill();
    c.strokeStyle='#ffb034';c.lineWidth=25;c.setLineDash([23,10]);
    c.beginPath();c.arc(0,0,222,0,Math.PI*2);c.stroke();
    for(let i=0;i<4;i++){
      c.fillStyle='#ffc359';c.fillRect(-34,0,68,109);
      c.fillStyle='#fdf6dc';c.beginPath();c.moveTo(-45,172);c.lineTo(0,134);c.lineTo(45,172);c.fill();
      c.rotate(Math.PI/2);
    }
  });
  const emblem=new T.Mesh(new T.PlaneGeometry(5.36,5.36),new T.MeshBasicMaterial({map:deck,transparent:true}));
  emblem.rotation.x=-Math.PI/2;emblem.position.y=.07;root.add(emblem);
  const ring=new T.Mesh(new T.RingGeometry(2.72,2.84,64),light);
  ring.rotation.x=-Math.PI/2;ring.position.y=.04;root.add(ring);
  const map=paint(512,128,c=>{
    c.fillStyle='#101924';c.fillRect(0,0,512,128);c.fillStyle='#ffc052';
    c.fillRect(0,0,512,6);c.fillRect(0,122,512,6);
    c.fillRect(28,51,74,24);c.fillRect(53,26,24,74);
    c.font='bold 66px monospace';c.fillText('RESUPPLY',128,86);
  });
  const sign=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,toneMapped:false}));
  sign.scale.set(4,1,1);root.add(sign);
  const tag=document.createElement('small');tag.id='resupply';
  document.getElementById('mission').append(tag);
  let ready=0,leave=false,told=false,loadout;
  const near=()=>Math.hypot(player.x,player.z-root.position.z)<2.9;
  const wait=()=>Math.max(0,Math.ceil(ready-state.time));
  const delay=()=>status.wave===3&&status.saved[1]?7:16;
  function start(active,kitForWave){
    root.position.set(0,(status.front?fort.deck:fort.floor)+.13,status.front?status.front+6:0);
    root.visible=active;tag.hidden=!active;ready=0;leave=told=false;
    if(!active)return;
    loadout=kitForWave;status.refills=0;
    for(const s of fort.turrets)s.manualStock=s.manualCapacity=s.flame?20:144;
  }
  function low(){
    return state.hp<=45||state.mag+state.reserve<=24||
      state.weapon==='shotgun'&&state.shells+state.spareShells<=3||
      state.weapon==='flame'&&state.fuel<=12||state.weapon==='comet'&&!state.missiles||
      combat.mounted?.manualStock<=5;
  }
  function update(){
    if(!root.visible)return;
    if(!near())leave=false;
    else if(!combat.mounted&&!wait()&&!leave&&!full()){
      // Preserve unused emergency stores and cancel a pending reload.
      for(const [key,n] of Object.entries(loadout))state[key]=Math.max(n,state[key]);
      state.reload=0;
      for(const s of fort.turrets)s.manualStock=s.manualCapacity;
      ready=state.time+delay();leave=true;status.refills++;
      sounds.pickup();toast('SUIT + ALL AMMO RESTORED');
    }
    const waiting=wait()||leave;
    light.color.setHex(waiting?standby:gold);
    sign.material.opacity=waiting?.48:1;
    sign.position.y=2.08+.09*Math.sin(state.time*3);
    sign.visible=Math.hypot(player.x,player.z-root.position.z)>5;
    if(!told&&low()&&status.wave===1){
      comms.say('box',1);told=true;
    }
  }
  function full(){
    return Object.entries(loadout).every(([key,n])=>state[key]>=n)&&
      fort.turrets.every(s=>s.manualStock===s.manualCapacity);
  }
  function hint(){
    if(!root.visible||!near())return '';
    if(wait())return 'RESUPPLY IN '+wait()+'s';
    if(leave)return 'STEP OFF TO RESET';
    return 'SUIT + AMMO FULL';
  }
  function hud(radar,yaw){
    if(!root.visible)return;
    const d=Math.hypot(player.x,player.z-root.position.z),a=Math.atan2(-player.x,player.z-root.position.z)+yaw;
    const turn=Math.atan2(Math.sin(a),Math.cos(a));
    const guide=near()?'FULL':(Math.abs(turn)<.25?'↑':turn>0?'→':'←')+' '+Math.ceil(d)+' m';
    tag.textContent=(status.front?'✚ DEPOT  /  ':'✚ PAD 04  /  ')+(wait()?'READY IN '+wait()+'s':leave?'STEP OFF':guide);
    tag.classList.toggle('urgent',!!low()&&!wait());
    if(status.front)return;
    radar.fillStyle=wait()?'#9d8265':'#ffbf49';
    radar.fillRect(82,87.5,16,5);radar.fillRect(87.5,82,5,16);
  }
  return {start,update,hud,hint};
}
