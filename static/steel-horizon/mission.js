import {offer,rotorInput} from './controls.js';
import {stepOutside,walkDirection,walkKeys} from './walking.js';
import * as T from 'three';
import {flightKeys,flyHelicopter} from './helicopter.js';
import {driveTracks} from '../tankterrain/models.js';
import {V,dist,clamp} from './art.js';
import {arrival,departure,zoneRadius,warningTime,yardTrucks} from './response.js';
import {land,drop,northPad,dropRadius,padRadius,pickup,flagPoint,departureCenterX} from './valley.js';
import {combat} from './combat.js';
import {fleet,armorByArea,activeFoe,bridgeStart,bridgeEnd,bridgeX,falconPad} from './field.js';

const SAVE='steel-horizon.17.v1';
const {sin,cos,abs,PI}=Math;
const approach=(n,target,k,dt)=>T.MathUtils.damp(n,target,k,dt);
const pass={width:200,north:falconPad.z-50,south:2370,response:4};
const lake={width:78,north:-2500,south:-1715,response:4};
const sectors={
  field:'FIELD RELAY',falcon:'03   /   COPPER PASS',bridge:'05   /   WEST SPAN',
  prison:'01   /   CELL BLOCK D',yard:'02   /   MOTOR POOL',tank:'02   /   SOUTH ROAD',
  jetWalk:'03   /   AIRFIELD 09',launch:'03   /   RUNWAY 09',flight:'03   /   COPPER PASS',
  approach:'04   /   NORTH STRIP',roll:'04   /   NORTH STRIP',heliWalk:'05   /   RESERVOIR',
  lift:'05   /   SLING LOAD',carry:'05   /   LAKE CROSSING',land:'05   /   LANDING ZONE',
  scoutWalk:'06   /   NORTH BANK',scout:'06   /   SIGNAL FORT',hold:'07   /   HOLD THE FORT',
  landed:'07   /   EXTRACTION',pickup:'07   /   EXTRACTION',departure:'07   /   HOMEBOUND',won:'07   /   HOME'
};
const walkers={
  yard:['tank','bison'],jetWalk:['jet','falcon'],heliWalk:['heli','scout'],scoutWalk:['scout']
};
const vehicles=Object.keys(fleet);
const roadPasses=[3.2,9.1],fortPasses=[2,5.8,9.6,13.4,17.2];
function clearTrucks(p,old,radius){
  for(const {x,z} of yardTrucks){
    if(abs(p.x-x)<2.14+radius&&abs(p.z-z)<5.6+radius){
      if(abs(old.x-x)>=2.14+radius)p.x=old.x;else p.z=old.z;
    }
  }
}
const groundKeys='↑↓ Drive   ←→ Steer   Tap SPACE Exit when stopped   Hold SPACE Fire';
export function mission(world,jail,actor,sound,finish){
  const {enemies,fx,heli,scout,jet}=world;
  const battle=combat(world,sound);
  const s={ride:'tank',garage:{},roadOpen:false,fortOpen:false,roadSupply:false,fortSupply:false,
    scramble:false,stage:'prison',p:new V(0,0,12.6),t:0,age:0,alert:0,pass:false,hp:100,yaw:0,speed:0,
    pitch:0,roll:0,cool:0,hurt:0,gate:0,lock:null,area:null,notice:'',ttl:0,failures:0,grade:'',cargo:false};
  let saved;
  try{saved=JSON.parse(localStorage.getItem(SAVE));}catch{}
  const report=(text,time=2)=>{s.notice=text;s.ttl=time;};
  const change=stage=>{
    s.stage=stage;s.age=0;s.hint='';s.area=null;s.lock=null;s.target=null;
    s.zone=null;s.choices=null;
    for(const [area,post] of Object.entries(world.posts)){
      const open=s[area+'Open'];
      post.supply.visible=!open&&!s[area+'Supply'];
      post.barrier.visible=!open;post.lamp.material.color.setHex(open?0x55f5be:0xffc251);
    }
    s.vehicle=['hold','landed','scout','bridge'].includes(stage)?'scout':stage==='tank'?'tank':
      ['launch','flight','approach','roll'].includes(stage)?'jet':
      ['lift','carry','land'].includes(stage)?'heli':stage==='falcon'?'falcon':null;
    s.sector=sectors[stage];
    actor.root.visible=!s.vehicle&&stage!=='departure'&&stage!=='won';
    if(!s.vehicle)actor.root.rotation.y=PI-s.yaw;
    (stage==='prison'?jail.scene:world.scene).add(actor.root);
    battle.clear();
  };
  function save(stage){
    change(stage);
    const {p,lock,target,...state}=s;
    saved={state:structuredClone(state),p:p.toArray(),hp:enemies.map(e=>e.hp),park:vehicles.map(id=>world[id].root.position.toArray())};
    try{localStorage.setItem(SAVE,JSON.stringify(saved));}catch{}
    sound.checkpoint();
  }
  function retry(reason='Checkpoint restored',count=true){
    if(saved){
      Object.assign(s,{scramble:false,vx:0,vz:0},structuredClone(saved.state),{failures:s.failures+Number(count)});
      s.p.fromArray(saved.p);
      s.escapeTime??=s.t;
      // A pre-relay save may already be past a post or on the north bank.
      if(!saved.state.garage){
        s.garage={};s.ride=s.p.z<-2400?'scout':'tank';
        s.roadOpen=s.p.z<=2750;s.fortOpen=s.p.z<=-2590;
      }
      enemies.forEach((e,i)=>{
        e.hp=saved.hp[i]??e.max;
        if(!saved.state.garage&&i>=saved.hp.length){
          if(e.area==='road'&&s.p.z<2460||e.area==='fort'&&s.p.z<-2780||
            e.area==='lake'&&s.p.z<=-2400||e.area==='sky'&&s.p.z<=-530)e.hp=0;
        }
        e.obj.root.visible=!!e.hp;e.cool=2;
      });
      vehicles.forEach((id,i)=>{
        const root=world[id].root;
        if(saved.park[i])root.position.fromArray(saved.park[i]);
        if(world[id].rotor){
          root.rotation.y=PI-(id===saved.state.vehicle?s.yaw:s.garage[id]?.yaw||0);
          world[id].body.rotation.set(0,0,0);
        }
        if(fleet[id].armor)root.rotation.set(0,PI-(s.garage[id]?.yaw||0),0);
      });
      if(['hold','landed','scout','tank'].includes(s.stage))world[s.ride].root.rotation.y=PI-s.yaw;
    }else{
      s.p.set(0,0,12.6);s.yaw=0;s.t=0;s.alert=0;s.pass=false;s.failures+=Number(count);
      jail.pass.visible=jail.halo.visible=jail.passRoute.visible=true;
    }
    change(saved?.state.stage||'prison');report(reason);
  }
  function start(resume){
    if(resume&&saved){s.failures=saved.state.failures;retry('Checkpoint restored',false);}
    else{
      try{localStorage.removeItem(SAVE);}catch{}
      saved=null;change('prison');
    }
  }
  function board(id){
    const from=s.stage;
    s.vx=s.vz=0;
    s.p.copy(world[id].root.position);s.hp=100;s.speed=s.pitch=s.roll=s.yaw=s.cool=0;
    if(fleet[id].armor){
      s.ride=id;
      s.hp=s.garage[id]?.hp??100;s.yaw=s.garage[id]?.yaw??0;
      const stage=from==='heliWalk'?'bridge':armorByArea.road.includes(id)?'tank':'scout';
      save(stage);report(fleet[id].name+'  ·  '+fleet[id].role);
    }else{
      if(world[id].rotor)s.yaw=PI-world[id].root.rotation.y;
      save(({jet:'launch',heli:'lift',falcon:'falcon'})[id]);
      report(fleet[id].name+'  ·  '+fleet[id].role);
    }
  }
  function exit(stage){
    if(s.vehicle==='falcon'||s.vehicle==='heli'){
      s.vx=s.vz=0;
      s.garage[s.vehicle]={yaw:s.yaw};
      world[s.vehicle].body.rotation.set(0,0,0);
    }
    if(s.vehicle==='tank'||s.vehicle==='scout'){
      s.garage[s.ride]={hp:s.hp,yaw:s.yaw};
      s.footArea=s.area;
    }
    stepOutside(s,stage==='scoutWalk'?-5:5,x=>abs(x)<=30);
    s.p.y=land(s.p.x,s.p.z);s.speed=s.roll=s.pitch=s.cool=0;s.hp=100;
    actor.root.position.copy(s.p);
    save(stage);
  }
  function onFoot(walk,focus,prompt,use){
    const {p,stage,footArea}=s,old=p.clone(),field=stage==='field';
    const post=field&&world.posts[footArea],panel=post?.panel;
    const ids=field?armorByArea[footArea]:walkers[stage];
    const north=footArea==='fort';
    const [min,max]=field?(north?[-2860,-2390]:[2380,2992]):
      ({yard:[2950,2992],jetWalk:[2340,2405],heliWalk:[-1790,-1660],scoutWalk:[-2465,-2390]})[stage];
    p.add(walk);p.x=clamp(p.x,-30,30);p.z=clamp(p.z,min,max);
    if(stage==='yard'||field&&!north)clearTrucks(p,old,.42);
    if(field){
      if(!s[footArea+'Open'])p.z=Math.max(p.z,panel.z-15);
      const inHut=abs(p.x-panel.x)<6.5&&abs(p.z-panel.z+6)<4;
      if(inHut){
        if(abs(old.x-panel.x)>=6.5)p.x=old.x;
        else p.z=old.z;
      }
      if(dist(p,panel)<1.6||dist(p,post.west)<1.6)p.copy(old);
    }
    let nearest,range=Infinity;
    const choices=[];
    for(const id of ids){
      const q=world[id].root.position;
      if(dist(p,q)<3){
        const a=Math.atan2(p.x-q.x,p.z-q.z);
        p.x=q.x+3*sin(a);p.z=q.z+3*cos(a);
      }
      const d=dist(p,q);
      if(d<range){range=d;nearest=id;}
      if(!field||d<70)choices.push(id);
    }
    p.y=land(p.x,p.z)+.17;
    s.choices=choices.length?choices:[nearest];
    const target=world[nearest].root.position;
    const goals={yard:'Choose a tank',jetWalk:'Choose the fighter or the Falcon',
      heliWalk:'Fly the lifter or drive the scout across',scoutWalk:'Retrieve the scout'};
    focus(target,goals[stage]||'Return to your tank or switch vehicles');
    if(field&&!s[footArea+'Open']){
      s.area=footArea;
      const guarded=enemies.some(e=>activeFoe(s,e));
      s.area=null;
      if(!guarded&&dist(p,panel)<70){
        const supply=footArea+'Supply',ready=s[supply];
        s.area=ready?footArea+'Post':supply;
        const guards=enemies.filter(e=>activeFoe(s,e)).length;
        s.keys=walkKeys+'   Tap SPACE Use   Hold SPACE Fire';
        // Guide the walk around the front of the relay building.
        const cross=ready&&p.z<panel.z-2&&p.x<panel.x-6;
        const objective=cross?new V(6,land(6,panel.z),panel.z+1):ready?panel:post.west;
        const action=ready?post.action:'Collect '+post.item.toLowerCase();
        focus(objective,guards?(ready?'Clear the relay':'Clear the supply depot')+'  ·  '+guards+' guards':action);
        if(cross)s.hint='Cross the road toward the front of the relay';
        else if(guards)s.hint=dist(p,objective)>20?'Follow the gold marker':'Hold SPACE to fire at marked guards';
        else if(dist(p,objective)<3.6&&prompt(action)){
          if(!ready){
            s[supply]=true;s.hp=100;
            save('field');report(post.item+' secured  ·  Reach the relay');return;
          }
          s[footArea+'Open']=true;
          for(const id of ids)if(s.garage[id])s.garage[id].hp=100;
          save('field');report('Route open  ·  Armor repaired');return;
        }
      }else if(guarded)s.goal='Board a tank to clear the patrol';
    }
    if(range<9&&!s.area&&prompt('Board '+fleet[nearest].name))board(nearest);
    else if(s.area&&range<6&&dist(p,s.target)>6){
      s.hint=offer(s,'Return to '+fleet[nearest].name);
      if(use)board(nearest);
    }
  }
  function flyover(dt,hold){
    // The red circle stays where it first appeared. Moving out before the
    // countdown runs out is enough, even at normal driving speed.
    const times=hold?fortPasses:roadPasses;
    if((hold||!s.roadOpen&&s.p.z>2770)&&times.some(t=>s.age>=t&&s.age-dt<t)){
      s.zone={x:s.p.x,z:s.p.z,start:s.age};
      sound.lockTick();
    }
    if(!s.zone)return;
    const left=warningTime-(s.age-s.zone.start);
    if(left<=.49&&left+dt>.49)sound.incoming?.(hold?-.4:.38);
    const danger=dist(s.p,s.zone)<zoneRadius;
    if(s.age-s.zone.start<warningTime){
      s.hint=danger?'Raven overhead  ·  Move out of the red circle':'Clear  ·  Stay outside the circle';
      if(hold&&danger&&s.p.z< -2837&&cos(s.yaw)>.75)s.hint='Reverse out of the red circle  ·  S / ↓';
      return;
    }
    const {x,z}=s.zone;
    s.zone=null;
    const pos=new V(x,land(x,z)+.2,z);
    fx.ring(pos,zoneRadius,{flat:true,life:.55,color:0xff7733});
    fx.explosion(pos,{size:hold?3.8:6,ground:true});sound.explosion(.7);
    if(danger){
      const hit=hold?25:10;
      s.hp=Math.max(0,s.hp-hit);s.hurt=.48;
      report('Caught in the blast  ·  Hull −'+hit);
    }else report('Evaded Raven',1);
  }
  function complete(){
    change('won');
    try{localStorage.removeItem(SAVE);}catch{}
    finish(s);
  }
  function step(dt,keys,use){
    const {p,stage,vehicle}=s;
    const landingBrake=(stage==='approach'||stage==='roll')&&keys.has('ArrowDown');
    const forward=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown')&&!landingBrake);
    const steer=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
    const boost=keys.has('ShiftLeft')||keys.has('ShiftRight'),brake=landingBrake||keys.has('KeyB');
    s.t+=dt;s.age+=dt;s.ttl-=dt;s.hurt=Math.max(0,s.hurt-dt);
    s.hint='';s.target=null;s.area=null;
    const focus=(target,goal)=>{s.target=target;s.goal=goal;};
    const prompt=text=>{s.hint=offer(s,text);return use;};

    if(stage==='departure'){
      if(s.age>=departure)complete();
      return;
    }
    if(stage==='hold'){
      s.keys='↑↓ Drive / reverse    ←→ Turn';
      s.goal='Stay clear of red circles  ·  Rescue in '+Math.ceil(arrival-s.age)+' s';
      s.speed=approach(s.speed,forward*14,6,dt);
      const turn=steer*dt*1.9;
      s.yaw+=turn;
      // Reserve the eastern pad for Kestrel and keep the flagpole clear.
      p.x=clamp(p.x+sin(s.yaw)*s.speed*dt,-18,6);
      p.z=clamp(p.z-cos(s.yaw)*s.speed*dt,-2844,-2806);
      const model=world[s.ride];
      model.root.position.copy(p);model.root.rotation.y=PI-s.yaw;
      driveTracks(model,s.speed*dt,turn*1.5);
      flyover(dt,true);
      if(!s.hp){sound.down();retry('Tank lost  ·  Keep moving until rescue');return;}
      if(s.age>=arrival){
        s.speed=0;save('landed');report('Kestrel on the ground');
      }
      return;
    }
    if(stage==='landed'){
      s.keys='Tap SPACE Leave tank';s.goal='Transfer to Kestrel on the green pad';
      if(prompt('Leave tank')){
        p.x+=4.5;
        p.y=.17;
        actor.root.position.copy(p);
        change('pickup');
      }
      return;
    }
    if(!vehicle){
      const inside=stage==='prison';
      s.keys=inside?'Arrows Move   Stay out of sight':walkKeys+'    Tap SPACE Interact';
      const walk=inside?new V(steer,0,-forward).normalize():walkDirection(s,keys,dt,forward,steer);
      walk.multiplyScalar((inside?3.6:6.8)*(boost?1.55:1)*dt);
      if(inside&&walk.lengthSq())s.yaw=Math.atan2(steer,forward);
      actor.root.rotation.y=PI-s.yaw;
      if(stage==='prison'){
        const seen=jail.step(p,s.t,dt,walk);
        s.alert=clamp(s.alert+dt*(seen ? 0.95:-.84),0,1);
        if(seen)s.hint='Spotted!  Move out of sight';
        if(s.alert>=1){sound.siren(1);retry('Caught  ·  Wait for the patrol to pass');return;}
        focus(s.pass?jail.exit:jail.key.position,s.pass?'Sneak past the patrol to the shutter':'Sneak to desk D-17 for the brass pass');
        if(dist(p,s.target)<1.9&&prompt(s.pass?'Open yard shutter':'Take brass pass')){
          if(!s.pass){s.pass=true;sound.pickup();report('Yard pass acquired');}
          else{
            p.set(0,0,2992);s.yaw=0;s.alert=0;s.escapeTime=s.t;
            save('yard');sound.siren(2);report('Alarm raised  ·  Pick a tank');
          }
        }
        jail.pass.visible=!s.pass;
        jail.halo.visible=!s.pass;
        jail.passRoute.visible=!s.pass;
      }else if(stage==='pickup'){
        const old=p.clone();
        p.add(walk);p.x=clamp(p.x,-21,27);p.z=clamp(p.z,-2860,-2803);
        if(dist(p,world[s.ride].root.position)<3.6||dist(p,flagPoint)<3||dist(p,pickup)<2.3)p.copy(old);
        focus(pickup,'Board Kestrel on the green pad');
        if(dist(p,pickup)<5.5&&prompt('Board Kestrel')){
          change('departure');sound.clank();return;
        }
      }else if(walkers[stage]||stage==='field'){
        onFoot(walk,focus,prompt,use);
      }
      actor.root.position.copy(p);actor.move(walk.length()/dt,dt,stage==='field'&&keys.has('Space')?'shoot':null);
    }else if(stage==='bridge'){
      s.area='lake';s.keys='↑↓ Drive   ←→ Change lane   Hold SPACE Fire';
      const offset=p.x-bridgeX(p.z);
      s.speed=approach(s.speed,forward*(boost?33:24),forward?3:6,dt);
      p.z=clamp(p.z-s.speed*dt,bridgeEnd,bridgeStart);
      p.x=bridgeX(p.z)+clamp(offset+steer*dt*7,-5,5);
      p.y=.29;
      s.yaw=Math.atan2(bridgeX(p.z-4)-bridgeX(p.z+4),8);
      scout.root.position.copy(p);scout.root.rotation.y=PI-s.yaw;
      driveTracks(scout,s.speed*dt);
      const patrol=enemies.some(e=>activeFoe(s,e));
      focus(drop,patrol?'Cross West Span  ·  Clear the gunships':'Follow the bridge to the north bank');
      if(p.z>bridgeStart-9&&abs(s.speed)<4&&prompt('Return to the lifter')){exit('heliWalk');return;}
      if(p.z<=bridgeEnd){
        s.speed=0;
        if(!patrol){save('scout');report('North bank reached');return;}
        s.hint='Hold SPACE to clear the lake patrol';
      }
    }else if(vehicle==='tank'||vehicle==='scout'){
      const last=vehicle==='scout',model=world[s.ride],spec=fleet[s.ride];
      s.keys=groundKeys;
      s.area=last?'fort':'road';
      const post=world.posts[s.area],open=s[s.area+'Open'];
      const foes=enemies.filter(e=>activeFoe(s,e));
      const gate=foes.find(e=>e.kind==='gate');
      const target=foes.sort((a,b)=>dist(a.p,p)-dist(b.p,p))[0];
      if(target)focus(target.p,(target.kind==='gate'?'Break the gate':'Clear the patrol')+'  ·  '+foes.length+' left');
      else if(!open)focus(s[s.area+'Supply']?post.panel:post.west,'Stop at the barrier  ·  Tap SPACE to exit for the relay');
      else if(last)focus(flagPoint,'Drive onto the signal flag');
      else{
        const falcon=world.falcon.root.position;
        focus(dist(p,falcon)<dist(p,jet.root.position)?falcon:jet.root.position,'Stop at the airfield  ·  Choose aircraft');
      }
      s.speed=approach(s.speed,forward*spec.speed*(boost?1.5:1),forward?3:6,dt);
      const turn=steer*1.65*dt;
      s.yaw+=turn;
      const old=p.clone();
      p.x=clamp(p.x+sin(s.yaw)*s.speed*dt,-29,29);
      p.z=clamp(p.z-cos(s.yaw)*s.speed*dt,last?-2880:2380,last?-2395:2988);
      if(!open&&p.z<=post.panel.z){p.z=post.panel.z;s.speed=0;}
      const wall=last?-2780:2460;
      if(Math.abs(p.z-wall)<7&&(gate||abs(p.x)>5)){
        if(abs(old.z-wall)>=7)p.z=wall+Math.sign(old.z-wall)*7;
        else p.x=old.x;
        if(!gate)s.hint='Use the center opening';
      }
      if(!last)clearTrucks(p,old,3);
      // Slide along the parked trucks and supply stacks beside the road.
      for(const z of [2990,2840,2660,-2520,-2680]){
        for(const x of [-16,19]){
          if(abs(p.z-z)<8&&abs(p.x-x)<7){
            if(abs(old.x-x)>=7)p.x=old.x;else p.z=old.z;
          }
        }
      }
      for(const id of armorByArea[s.area]){
        const parked=world[id].root.position;
        if(id!==s.ride&&dist(p,parked)<5&&dist(p,parked)<dist(old,parked))p.copy(old);
      }
      if(abs(p.x-post.panel.x)<9&&abs(p.z-post.panel.z+6)<8||
        abs(p.x-post.west.x)<8&&abs(p.z-post.west.z+5)<9)p.copy(old);
      if(foes.some(e=>dist(e.p,p)<5&&dist(e.p,p)<dist(e.p,old)))p.copy(old);
      p.y=land(p.x,p.z)+.12;
      model.root.position.copy(p);model.root.rotation.y=PI-s.yaw;
      model.body.rotation.x=Math.atan((land(p.x,p.z+2)-land(p.x,p.z-2))/4)*cos(s.yaw);
      driveTracks(model,s.speed*dt,turn*1.5);
      if(abs(s.speed)>6)fx.dust(p,1);
      if(!last)flyover(dt,false);
      if(open&&!target&&dist(p,s.target)<(last?11:24)){
        if(last){
          s.speed=s.yaw=0;
          s.hp=Math.max(s.hp,75);
          p.x=Math.min(6,p.x);p.z=Math.max(-2844,p.z);
          model.root.position.copy(p);model.root.rotation.y=PI;model.turret.rotation.y=0;
          save('hold');report('Signal sent  ·  Hull reinforced');return;
        }
        if(prompt('Leave tank')&&abs(s.speed)<8){exit('jetWalk');return;}
        if(abs(s.speed)>=8)s.hint='Release drive to stop';
      }else if(abs(s.speed)<8&&!s.zone&&prompt('Leave '+spec.name)){
        exit('field');return;
      }
    }else if(stage==='launch'){
      if(!s.speed&&p.z>2360&&prompt('Change aircraft')){exit('jetWalk');return;}
      s.goal='Accelerate to 55 m/s for takeoff';s.keys='Hold ↑ Accelerate    ←→ Steer';
      s.speed=clamp(s.speed+dt*(forward>0?12:-9),0,60);
      p.x=clamp(p.x+steer*dt*9,departureCenterX-14,departureCenterX+14);p.z-=dt*s.speed;
      if(s.speed>=55){
        s.pitch=.23;change('flight');report('Airborne',2);
        s.goal='Pass ring 1 of 4';s.keys='←→ Bank   Hold SPACE Fire';
      }
      else if(p.z<2040)retry('Runway ended  ·  Hold ↑ to take off');
    }else if(stage==='flight'){
      s.keys='←→ Bank    ↑↓ Climb / dive    Hold SPACE Fire';
      s.area='sky';
      s.speed=approach(s.speed,brake?49:boost?145:90,1.8,dt);
      s.roll=approach(s.roll,steer*1.11,4,dt);
      s.yaw+=sin(s.roll)*dt*.91;
      const goal=world.hoops[s.gate]?.position;
      const foe=enemies.find(e=>activeFoe(s,e));
      const aim=goal||foe?.p||new V(0,108,-520);
      focus(aim,goal?'Pass ring '+(s.gate+1)+' of 4':foe?'Defeat the interceptors':'Join the amber landing path');
      const climb=clamp((aim.y-p.y)*.004,-.2,.23);
      s.pitch=approach(s.pitch,forward?forward*.48:climb,3,dt);
      p.x+=sin(s.yaw)*s.speed*dt;p.z-=cos(s.yaw)*s.speed*dt;
      const clearance=land(p.x,p.z)+Math.min(24,s.age*14+2.7);
      p.y=clamp(p.y+sin(s.pitch)*dt*s.speed,clearance,720);
      if(goal&&Math.abs(p.z-goal.z)<18&&Math.hypot(p.x-goal.x,p.y-goal.y)<87){s.gate++;sound.pickup();report('Ring '+s.gate+' / 4',.8);}
      if(!goal&&!foe&&!s.scramble){
        s.scramble=true;report('North strip  ·  Two more interceptors');
      }else if(!goal&&!foe&&p.z< -315&&abs(p.x)<205){
        p.set(0,119,-530);s.yaw=s.roll=s.pitch=0;s.speed=88;
        save('approach');report('North strip  ·  Brake and line up');
      }else if(abs(p.x)>1500||abs(p.z)>2800||dist(p,aim)>1250||p.z<aim.z-280){
        const back=aim.z+610;
        p.set(aim.x,Math.max(aim.y,land(aim.x,back)+36),back);
        s.yaw=s.roll=s.pitch=0;report('Circling back  ·  Follow the marker');
      }
    }else if(stage==='approach'){
      s.keys='Hold ↓ Brake    ←→ Align';
      s.goal='Land under 55 m/s  ·  Wind →';
      s.speed=approach(s.speed,brake?40:88,1.2,dt);
      p.z-=s.speed*dt;
      // A light crosswind still permits a safe first landing. Correct it for a perfect one.
      p.x=clamp(p.x+(steer*23+(p.z>-1150 ? 0.83:0))*dt,-30,30);
      s.roll=approach(s.roll,.36*steer,5,dt);
      const path=Math.max(2.7,(p.z+1390)*.135);
      p.y=Math.max(2.7,approach(p.y,path,1.55,dt)+forward*dt*25);
      s.pitch=approach(s.pitch,-.1+forward*.19,3,dt);
      s.hint=(abs(p.x)<17?'Aligned':p.x>0?'Move left':'Move right')+'  ·  '+(s.speed>54?'Brake':'Speed good')+'  ·  '+(abs(p.y-path)<10?'Glide good':p.y>path?'High':'Low');
      if(p.z<=-1390){
        if(abs(p.x)>17||s.speed>54||p.y>14){retry('Go around  ·  Hold ↓ and center the jet');return;}
        s.grade=abs(p.x)<5&&p.y<8?'Perfect':'Safe';p.y=2.7;
        s.pitch=s.roll=0;change('roll');sound.stinger();report(s.grade+' landing');
      }
    }else if(stage==='roll'){
      s.keys='↓ Brake    ←→ Taxi    Tap SPACE Exit';s.goal='Taxi to the reservoir';
      const left=Math.max(0,p.z+1689);
      if(left<90)s.goal='Parking assist  ·  North apron';
      s.speed=Math.min(s.speed,Math.sqrt(4.8*left),brake?25:50);
      // Automatically align to the marked parking bay for the last stretch.
      p.x=left<90?approach(p.x,0,1.2,dt):clamp(p.x+steer*dt*8,-16,16);
      p.z-=s.speed*dt;
      if(left<1){s.goal='Parked · Choose your crossing';p.x=0;s.speed=0;if(prompt('Leave fighter'))exit('heliWalk');}
    }else if(stage==='falcon'){
      s.keys=flightKeys+'    Hold SPACE Fire    Tap SPACE Exit';
      s.area='sky';
      const chopper=world.falcon,range=dist(p,falconPad);
      if(p.z<-350&&!s.scramble){
        s.scramble=true;report('North strip  ·  Two more interceptors');
      }
      const patrol=enemies.filter(e=>activeFoe(s,e));
      const foe=patrol.sort((a,b)=>dist(p,a.p)-dist(p,b.p))[0];
      const clearance=Math.min(1,T.MathUtils.smoothstep(-p.z,-2360,-2060),T.MathUtils.smoothstep(range,10,180));
      const floor=land(p.x,p.z)+1.53+clearance*88;
      const input=rotorInput(keys,forward,p.y-land(p.x,p.z));
      p.y=clamp(p.y+input.lift*dt*24,floor,Math.max(floor,300));
      const speed=p.y<3?0:range<65?13:64;
      flyHelicopter(s,chopper,keys,dt,input.forward,steer,speed,pass);
      chopper.root.position.copy(p);
      focus(foe?.p||falconPad,foe?'Clear the interceptors  ·  '+patrol.length+' left':s.scramble?'Land the Falcon on the west H':'Continue north through Copper Pass');
      if(range<padRadius&&!foe&&s.scramble){
        if(p.y>1.65)s.hint='Hold ↓ to touch down';
        else if(prompt('Leave Falcon')){s.grade='Vertical';exit('heliWalk');return;}
      }else if(!speed){
        s.hint=offer(s,'Change aircraft')+'    ↑ Lift off';
        if(p.z>2360&&use){exit('jetWalk');return;}
      }else if(!foe&&range<100)s.hint='Line up with the west H  ·  Hold ↓ to descend';
    }else if(vehicle==='heli'){
      const target=stage==='lift'?scout.root.position:stage==='land'?northPad:drop;
      const range=dist(p,target),ground=land(p.x,p.z);
      s.keys=flightKeys+'    Tap SPACE Sling / exit';
      let min=1.53;
      if(stage==='carry')min=12;
      else if(dist(p,scout.root.position)<6)min=6;
      else if(stage==='land'&&range>=padRadius)min=3;
      const input=rotorInput(keys,forward,p.y-ground);
      p.y=clamp(p.y+input.lift*dt*15,Math.max(ground+min,min),125);
      const speed=p.y>ground+2?(range<55?13:42):0;
      if(!speed&&range>=13)s.hint='Hold ↑ to lift off';
      flyHelicopter(s,heli,keys,dt,input.forward,steer,speed,lake);
      // Keep a loaded sling above the water and foliage outside the landing lanes.
      if(abs(p.x)>45)p.y=Math.max(p.y,land(p.x,p.z)+32);
      const d=dist(p,target);
      if(stage==='lift'){
        if(p.y<1.65&&p.z>-1740&&use){exit('heliWalk');return;}
        focus(target,'Hover over the scout at 12–30 m');
        if(p.y<12)s.hint=p.y<1.65?offer(s,'Change vehicle')+'    ↑ Rise':'Hold ↑ to rise';
        else if(p.y>30)s.hint='Hold ↓ to descend';
        else if(d<13&&prompt('Attach scout tank')){
          s.cargo=true;change('carry');sound.clank();report('Sling secure');
        }
      }else if(stage==='carry'){
        s.area='lake';s.keys+='    Hold SPACE Fire';
        const patrol=enemies.some(e=>activeFoe(s,e));
        focus(drop,patrol?'Clear lake gunships  ·  Hold SPACE':d>85?'Cross the lake to the amber circle on the grass':'Lower the scout onto the grass in the amber circle');
        if(patrol&&d<45)s.hint='Clear the patrol before release';
        else if(d>=dropRadius&&d<45)s.hint='Line up with the amber circle on the grass';
        else if(d<dropRadius&&p.y>18)s.hint='Descend to 18 m with ↓';
        else if(d<dropRadius&&prompt('Release scout')){
          s.cargo=false;scout.root.rotation.set(0,PI,0);scout.root.position.copy(drop);scout.root.position.y=land(drop.x,drop.z)+.12;
          change('land');sound.clank();report('Tank delivered');
          focus(northPad,'Land on the green helipad');
        }
      }else{
        focus(northPad,'Land on the helipad inside the green circle');
        if(d>=padRadius)s.hint='Line up with the H';
        else{
          if(p.y>1.6)s.hint='Hold ↓ to touch down';
          else{
            s.goal='Landed · Retrieve the scout tank';
            if(prompt('Leave helicopter')){exit('scoutWalk');return;}
          }
        }
      }
      if(s.cargo){
        const sway=Math.sin(s.age*2.6)*.55;
        const drag=s.pitch*7;
        scout.root.position.set(p.x+sway*cos(s.yaw)-drag*sin(s.yaw),p.y-11.8,
          p.z+sway*sin(s.yaw)+drag*cos(s.yaw));
        scout.root.rotation.set(0,PI-s.yaw,.04*sway,'YXZ');
      }else scout.root.rotation.z=0;
      heli.root.position.copy(p);
    }
    if(vehicle==='jet'){
      if(s.stage==='flight'&&s.age<3&&forward>0){
        s.hint='Release '+(keys.has('KeyW')?'W':'↑')+' to level out';
      }
      jet.root.position.copy(p);jet.root.rotation.set(s.pitch,-s.yaw,-s.roll,'YXZ');
      jet.thrust(s.speed/150,s.t);
    }
    if(s.area){
      battle.update(s,dt,keys.has('Space'),report,actor);
      if(!vehicle&&s.lock&&keys.has('Space')){
        actor.root.rotation.y=Math.atan2(s.lock.p.x-p.x,s.lock.p.z-p.z);
      }
      if(!s.hp){sound.down();retry(vehicle?'Vehicle lost  ·  Checkpoint restored':'Relay guarded  ·  Try again');}
    }
  }
  return {s,step,start,retry,complete,hasSave:!!saved};
}
