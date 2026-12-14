import {kit} from './supply.js';
import * as T from 'three';
import {assembly,finish,supportSleeve,paint,stencil} from '../finish.js';

// A two-charge prop for Eleven Seats. The lights are also visible when the
// crosshair is over bright sky and the HUD switches to a squad transmission.
function model(environment){
  const mats=finish(environment),a=assembly(mats,.36);
  const {bone,seal,plate,lip,coal,iron,rust,gold,glove}=paint;
  const cyan=0x59eaff;
  a.box(coal,0,0,-.15,.324,.278,.947,.063);
  a.box(iron,0,.093,-.162,.345,.148,.904,.046);
  for(const side of [-1,1]){
    const x=.124*side;
    a.drum(seal,x,.024,-.487,.107,1.01,'z',12);
    a.drum(bone,x,.024,-.5,.112,.759,'z',12);
    for(const [c,z,r,w] of [[iron,-.968,.123,.13],[rust,-.877,.122,.039],[coal,-.71,.122,.048],
      [plate,-.366,.122,.046],[iron,-.157,.124,.062],[rust,-.11,.117,.041]])
      a.drum(c,x,.024,z,r,w,'z',12);
    a.box(bone,side*.163,.064,.081,.137,.191,.406,.029);
    a.box(rust,side*.16,.17,.023,.102,.041,.312,.014);
    for(let j=0;j<5;j++)a.box(coal,side*.159,.192,-.085+j*.042,.069,.009,.019,.003);
    a.box(coal,side*.174,.011,.294,.093,.178,.092,.019);
    a.stripe(cyan,side*.169,.034,.341,.042,.021,.006);
    for(const y of [-.006,.09])for(let j=0;j<4;j++)a.drum(iron,side*.235,y,-.06+j*.087,.014,.013,'x',6);
  }
  a.drum(plate,0,.133,-.417,.098,1.014,'z',12);
  a.drum(rust,0,.133,-.834,.104,.095,'z',12);
  a.box(seal,0,.194,-.247,.145,.102,.631,.017);
  a.box(iron,0,.234,-.245,.131,.034,.573,.011);
  for(let j=0;j<12;j++)a.box(plate,0,.257,-.49+j*.043,.123,.018,.024,.005);
  a.box(coal,0,.137,.18,.225,.205,.255,.032);
  a.box(bone,0,.158,.199,.231,.168,.183,.024);
  a.box(iron,0,.147,.269,.207,.139,.132,.021);
  a.box(seal,0,.147,.337,.186,.12,.022,.016);
  a.box(iron,0,.022,.37,.249,.123,.154,.025);
  a.box(coal,0,.022,.454,.211,.07,.015,.008);
  for(let i=0;i<5;i++)a.box(gold,-.065+i*.032,.086,.397,.014,.005,.068,0,[0,-.52,0]);
  a.shell(glove,-.194,-.09,-.41,.108,.095,.188,a.fabric);
  for(let j=0;j<4;j++)a.box(iron,-.262,-.044,-.515+j*.064,.061,.082,.057,.014,[0,0,.46]);
  supportSleeve(a,-.208,-.408);
  const gun=a.done();gun.name='Comet';gun.scale.setScalar(.82);gun.visible=false;
  stencil(gun,'C O M E T',.169,.043,0,.026,.463);
  const lamps=Array.from({length:kit.missiles},(_,i)=>{
    const light=new T.Mesh(new T.BoxGeometry(.036,.073,.004),new T.MeshBasicMaterial({toneMapped:false}));
    light.position.set((i-.5)*.052,.148,.351);gun.add(light);return light;
  });
  function display(state){
    lamps.forEach((m,i)=>m.material.color.setHex(i>=state.missiles?0x352421:state.cometWait>.12?gold:cyan));
  }
  return {gun,display};
}

export function createComet(g){
  const {scene,world,player,enemies,state,sounds,fx,damageEnemy,grenadeSystem}=g;
  const {gun,display}=model(g.environment);
  const core=new T.Group(),glow=new T.SpriteMaterial({map:world.glow,color:0x59dbff,
    blending:T.AdditiveBlending,transparent:true,depthWrite:false});
  const star=new T.Sprite(glow);star.scale.setScalar(1.72);
  core.add(star,new T.Mesh(new T.OctahedronGeometry(.19),new T.MeshBasicMaterial({color:0xcfffff})));
  core.visible=false;scene.add(core);
  const tail=Array.from({length:54},()=>{
    const puff=new T.Sprite(glow.clone());scene.add(puff);puff.visible=false;return puff;
  });
  let flight=null,cursor=0,held=false;
  const tip=new T.Vector3(),last=new T.Vector3();
  function clear(){
    flight=null;held=false;core.visible=false;
    for(const p of tail)p.visible=false;
  }
  function begin(target,camera){
    const start=new T.Vector3(.27,-.19,-.8).applyQuaternion(camera.quaternion).add(player);
    if(!world.clearLine(player,start,0))start.copy(player);
    const end=target?target.aimPoint():new T.Vector3(0,0,-66).applyQuaternion(camera.quaternion).add(player);
    flight={start,end,target,index:target?.index,t:0,duration:Math.max(.18,start.distanceTo(end)/55)};
    core.position.copy(start);core.visible=true;sounds.comet();
    state.missiles--;state.shots++;state.cometWait=1.48;state.recoil=.16;
    state.blastShake=.42;
  }
  function impact(direct){
    const p=core.position.clone();
    for(const e of enemies){
      if(!e.active||e.hp<=0)continue;
      const aim=e.aimPoint(),distance=aim.distanceTo(p);
      if(e!==direct&&(distance>8||!world.clearLine(p,aim,0)))continue;
      damageEnemy(e,e===direct?440:Math.round(194-15*distance),aim);
    }
    if(direct)state.hits++;
    state.explosions++;state.blastShake=1.18;
    grenadeSystem.burst(p,1.85);fx.burst(p,64,'spark');sounds.explosion(true);
    flight=null;core.visible=false;
  }
  function update(dt,pressed,target,camera){
    state.cometWait=Math.max(0,state.cometWait-dt);
    if(pressed&&!held&&!flight&&!state.cometWait){
      if(state.missiles)begin(target,camera);else sounds.empty();
    }
    held=pressed;display(state);
    for(const puff of tail){
      if(!puff.visible)continue;
      puff.age+=dt;const u=puff.age/.55;
      puff.position.y+=dt*.54;puff.scale.setScalar(.31+1.06*u);
      puff.material.opacity=.94*(1-u)**2;
      puff.material.color.setRGB(.12+.37*u,.71-.41*u,1-.3*u);
      puff.visible=u<1;
    }
    if(!flight)return;
    const f=flight;
    if(f.target&&(!f.target.active||f.target.hp<=0||f.target.index!==f.index))f.target=null;
    if(f.target)f.end.copy(f.target.aimPoint());
    f.t=Math.min(1,f.t+dt/f.duration);
    last.copy(core.position);tip.lerpVectors(f.start,f.end,f.t);
    tip.y+=Math.sin(f.t*Math.PI)*Math.min(3.5,f.duration*3);
    const steps=Math.max(1,Math.ceil(last.distanceTo(tip)/.38));
    for(let i=1;i<=steps;i++){
      const p=core.position.lerpVectors(last,tip,i/steps);
      if(world.isSolid(p)){p.lerpVectors(last,tip,(i-1)/steps);impact(null);return;}
      const puff=tail[cursor++%tail.length];puff.age=0;puff.visible=true;
      puff.material.opacity=1;puff.scale.setScalar(.52);puff.position.copy(p);
      puff.material.color.setHex(0x8af8ff);
    }
    if(f.t===1)impact(f.target);
  }
  return {gun,clear,update,release(){held=false;},get active(){return !!flight;}};
}
