import * as T from 'three';
import {V} from './hold.js';
import {consoleUnit,deck,mesh,point,sides} from './decks.js';

const wake={
  from:'06  /  Meridian  ·  antenna lift',heading:'Six hours on repeat',
  body:'Hale’s mayday fills the channel. In the half second between repeats, you hear a child reciting the names of the planets. She gets as far as Mars. Then Hale starts again.',
  tip:'Switch the antenna drive on to cut local gravity. Follow G and press F at each boot outline. Find the two wall receivers and use H to tune them.',action:'Start antenna drive'
};
const port={
  from:'06  /  Port receiver  ·  Kestrel',heading:'Find the gap',
  body:'You feed the original distress recording into the receiver. If the two traces line up, the receiver can subtract Hale’s voice from the live signal.',
  tip:'Use ← and → to match the amber peaks to the blue recording. Enter locks the receiver.',action:'Cancel the loop',tune:3
};
const starboard={
  from:'06  /  Starboard receiver  ·  Lifeboat 2',heading:'Past Mars',
  body:'“Jupiter. Saturn. Uncle Hale, that light moved.”\n\nYou have the boat. The array shakes as the transmitters turn. Something above you starts to run.',
  tip:'Match the second trace. After you press Enter, stay within 7 m of this receiver for 12 seconds. Dodge sideways on the wall when the Reaver leaps.',action:'Transmit the purge sequence',tune:-4
};
const answer={
  final:true,
  from:'06  /  Lifeboat 2  ·  live',heading:'Thirty-one',
  body:'A cloud of ice blossoms around the boat. The extra beat stutters and stops.\n\n“Thirty-one,” Hale says. “I can get them to Titan on the emergency packs.” A small voice asks him for the name of the next planet.\n\n“Uranus,” you tell her. “And then?”\n\n“Neptune.” This time you hear her finish.',
  tip:'The children are clear. A new light blinks on the console. Someone in the mining hold has answered your transmission.',action:'Log the survivors'
};

function dish(kit,s,z){
  const {scene,assembly,steel,pale,black,gold,ice,dark,amber}=kit;
  const rim=new T.Group();scene.add(rim);
  rim.position.set(14.8*s,6.5,z);rim.rotation.y=-s*1.08;
  const rotor=new T.Group();rim.add(rotor);
  const {box,finish}=assembly(rotor);
  for(const [r,w,m] of [[6.3,.29,dark],[6.04,.06,ice],[5.48,.18,steel],[4.53,.16,gold],[4.24,.045,amber],[1.68,.23,pale],[1.36,.09,ice]]){
    mesh(rotor,new T.TorusGeometry(r,w,8,80),m,0,0,0);
  }
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16;
    const panel=(r,w,h,d,m)=>box(r*Math.cos(a),r*Math.sin(a),0,w,h,d,m,a);
    panel(5.26,.76,.45,.72,i%4?steel:gold);
    panel(4.84,.14,.28,.72,i%4?black:amber);
    if(i%4===0){
      panel(3.02,2.76,.27,.52,dark);panel(3.02,1.8,.08,.57,ice);
    }
  }
  finish();
  mesh(rim,new T.CylinderGeometry(1.13,1.76,3,32),dark,0,0,-1).rotation.x=Math.PI/2;
  mesh(rim,new T.SphereGeometry(.74,24,16),ice,0,0,.54);
  return rotor;
}
function receiver(kit,s,z,number){
  const {box,scene,solid,label,bright,dark,gold,steel,ice}=kit;
  const p=V(s*11,7,z),lamp=bright(0xff9948);
  solid(s*10.84,7,z,.32,4.2,4.2,dark,'trim');
  for(const a of sides){
    box(s*10.64,7+2*a,z,.16,.14,4.15,steel);
    box(s*10.64,7,z+2*a,.16,4.15,.14,steel);
    box(s*10.56,7+2*a,z,.09,.06,2.5,ice);
    for(let j=0;j<5;j++)box(s*10.61,6+j*.51,z+1.83*a,.14,.27,.08,lamp);
  }
  for(const [r,t,m] of [[1.6,.1,gold],[1.43,.046,lamp],[1.25,.052,steel]]){
    mesh(scene,new T.TorusGeometry(r,t,8,56),m,s*10.59,7,z).rotation.y=Math.PI/2;
  }
  label(number,10.52*s,7,z,2.15,1.34,-s*Math.PI/2,'#ffde94');
  const light=point(scene,0xff8b34,68,8,s*9.5,7,z);
  return {p,show(done,active,time){
    lamp.color.setHex(done?0x57ffcb:0xff9e46);
    light.color.copy(lamp.color);light.intensity=active?68+34*Math.sin(time*4):16;
  }};
}

// The vent plume is visible through the observation port after delivery.
function lifeboat(kit){
  const {scene,pale,assembly,black,gold,ice,steel,amber}=kit;
  const ship=new T.Group();scene.add(ship);ship.position.set(-4,2.8,-74);
  ship.rotation.set(.08,-.51,.12);
  const hull=mesh(ship,new T.SphereGeometry(1,28,18),pale,0,0,0);
  hull.scale.set(3.46,1.28,1.42);
  const {box,finish}=assembly(ship);
  box(0,-.64,0,5.6,.94,2.6,steel);
  box(0,-.84,0,6,.22,2.69,gold);
  for(const s of sides){
    box(-.16,.14,s*1.3,4.9,.56,.35,black);
    for(let j=0;j<7;j++)box(-2.1+j*.66,.14,s*1.49,.46,.28,.03,j===1?amber:ice);
    box(-2.5,-.96,s*1.55,2.41,.83,.76,steel);
    box(-3.73,-.96,s*1.55,.11,.47,.52,ice);
  }
  finish();
  const mark=kit.label('02',1.29,-.48,1.36,1.1,.43,0,'#172436');ship.add(mark);
  const dust=[];
  for(let i=0;i<850;i++){
    const r=Math.random()**2*6;
    dust.push((Math.random()-.5)*r,r,(Math.random()-.5)*r);
  }
  const geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(dust,3));
  const plume=new T.Points(geometry,new T.PointsMaterial({size:.054,color:0xc6fcff,transparent:true,opacity:.73}));
  ship.add(plume);plume.position.set(-1,1,0);
  return (time,done,departure=0)=>{
    ship.position.set(-4-departure*.48,3.2+Math.sin(time*.55)*.23+departure*.17,-74-departure*1.8);
    plume.visible=done;plume.rotation.z=.61+Math.cos(time)*.11;plume.rotation.y=time*.7;
    return ship;
  };
}

export function buildArray(scene){
  const {kit,level,gates}=deck(scene,'06',[[3,0,-11],[-11,4,-20,1,0],[0,13,-30,0,-1],[11,4,-40, -1,0],[-3,0,-48]]);
  const {box,dark,steel,gold,ice,pale,amber}=kit;
  const start=consoleUnit(kit,1.55,-7,'DRIVE');
  const a=receiver(kit,-1,-18,'01'),b=receiver(kit,1,-37.5,'02');
  const boat=lifeboat(kit),rings=[];
  for(const s of sides){
    for(const z of [-10,-26,-46])rings.push(dish(kit,s,z));
    kit.solid(s*9.1,12.8,-28,2.12,.4,52,null,'trim');
    for(let z=-4;z>=-52;z-=4){
      box(9.1*s,12.9,z,2.12,.2,3.95,steel);
      for(let j=0;j<5;j++)box((8.4+j*.33)*s,12.72,z,.23,.22,4,j===2?gold:dark);
      box(6.8*s,12.9,z,.23,.16,3.66,ice);
      for(let i=0;i<9;i++)box(s*(i*.59+.44),12.95,z,.34,.09,.17,i%3?steel:amber);
      for(const h of [.43,12.32]){
        box(10.79*s,h,z,.38,.54,4,dark);box(10.57*s,h,z,.07,.07,3.7,ice);
      }
      for(let y=1;y<13;y+=2)box(10.76*s,y,z+2,.27,.66,.21,pale);
    }
    for(const z of [-10,-26,-46])point(scene,s<0?0xff9354:0x508cff,122,14,s*7,7,z);
  }
  kit.finish();
  const entry=V(-4,0,-12),overhead=V(-3,13,-25),span=V(5,13,-31);
  const descent=V(5,0,-43),floor=V(0,0,-49),porthole=V(0,2,-57.8);
  let sent=0;
  const step=(target,objective)=>({target,objective,label:'Boots'});
  const chapter={
    name:'Signal Array',zone:'06  /  SIGNAL ARRAY',win:'Lifeboat clear',
    detail:'Hale sets course for Titan with all thirty-one children. A reply from the mining hold appears on your screen. “Kestrel, are you still there?”',
    manual:'Use H at the drive. Follow G and F along the port wall and ceiling. Press H at each receiver. Match the amber signal with ← and →. Stay on the starboard wall for the broadcast, then cross the deck to observation.',
    intro:'The distress loop is still running  /  G to face the drive',
    guide(stage,p){
      if(stage===0)return {target:start.p,label:'Drive',objective:'Power the antenna drive',entry:wake};
      if(stage===1){
        if(p.distanceTo(a.p)>12)return step(entry,'Reach the port receiver');
        return {target:a.p,objective:'Tune the port receiver',label:'Receiver 01',entry:port};
      }
      if(stage===2){
        if(p.distanceTo(b.p)<=12)return {target:b.p,objective:'Tune the starboard receiver',label:'Receiver 02',entry:starboard};
        return step(p.z> -23?overhead:span,'Cross the ceiling to starboard');
      }
      if(stage===3){
        const near=p.distanceTo(b.p)<=7;
        return {target:b.p,label:'Uplink',objective:(near?'Transmitting':'Return to receiver 02')+'  /  '+Math.floor(100*sent/12)+'%',
          tip:near?'Stay within 7 m  ·  '+Math.ceil(12-sent)+' s':'Link paused  /  G to return'};
      }
      // A long dodge can leave the pilot high on the wall. Reacquire
      // the receiver first when the deck is outside the boots' range.
      if(p.y>3)return step(p.distanceTo(descent)>12?b.p:descent,'Reach the observation port');
      if(p.z> -47)return step(floor,'Cross to the observation gate');
      return {target:porthole,label:'Lifeboat 2',objective:p.z< -54?'Receive the lifeboat reply':'Walk through the gate to hear Hale',entry:answer};
    },
    reset(){sent=0;},
    enter(stage,player,reaver,sound){
      if(stage===1){player.loseGravity();sound.explosion();}
      if(stage===3){reaver.hear(player.p);sound.siren();}
    },
    message(stage){return ['','Drive online  /  G to aim  ·  F to lock','Port locked  /  Cross the ceiling','Broadcast live  /  Hold T to track','Purge delivered  /  Reach observation'][stage];},
    update(dt,time,stage,player,enemy){
      gates(dt,stage>=4,player.p,enemy);
      start.light.color.setHex(stage?0x5afed0:0xffb656);
      a.show(stage>=2,stage===1,time);b.show(stage>=3,stage===2||stage===3,time);
      boat(time,stage>=4);
      rings.forEach((ring,i)=>{if(stage)ring.rotation.z+=dt*(i%2?-.32:.28);else ring.rotation.z=0;});
      if(stage===3&&player.p.distanceTo(b.p)<=7){
        sent+=dt;
        if(sent>=12)return 'advance';
      }
    }
  };
  return {...level,chapter,frameLifeboat:boat};
}
