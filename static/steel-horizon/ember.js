import {driveGround,driveKeys,offer,rotorInput} from './controls.js';
import {stepOutside,walkDirection,walkKeys} from './walking.js';
import * as T from 'three';
import {V,clamp,dist} from './art.js';
import {flightKeys,flyHelicopter} from './helicopter.js';
import {combat} from './combat.js';
import {driveTracks} from '../tankterrain/models.js';
import {yards,rally,home,vehicles} from './ember-world.js';

const SAVE='steel-horizon.ember.v1';
const {sin,cos,abs,PI}=Math;
const valley={width:231,north:-1690,south:1910,response:11};
const transports=['truck','heli'];
const damp=T.MathUtils.damp;
const nearest=(p,items)=>items.reduce((a,b)=>!a||dist(p,b.p)<dist(p,a.p)?b:a,null);
const spawn=new V(0,.16,1883);

export function rescue(world,actor,sound,finish,voice){
  const {models,enemies,cells,blocks,jet,fx}=world;
  const battle=combat(world,sound);
  const s={p:spawn.clone(),stage:'rescue',t:0,age:0,failures:0,vehicle:null,ride:null,area:null,
    speed:0,yaw:0,pitch:0,roll:0,hp:100,hurt:0,cool:0,notice:'',ttl:0,lock:null,freeAim:true,
    freed:[],garage:{},spoken:{},selected:0,jetDone:false,load:0,flight:'',released:{},
    goal:'Choose a vehicle',keys:'Arrows Move    Tap SPACE Board',choices:[]};
  let saved,qHeld=false;
  try{saved=JSON.parse(localStorage.getItem(SAVE));}catch{}
  const report=(msg,seconds=2.4)=>{s.notice=msg;s.ttl=seconds;};
  function say(id,urgent=false){
    if(s.spoken[id])return;
    s.spoken[id]=true;voice.say(id,urgent);
  }
  function sync(){
    actor.root.visible=!s.vehicle;
    if(!s.vehicle)actor.root.rotation.y=PI-s.yaw;
    actor.root.position.copy(s.p);
    battle.clear();s.lock=null;s.area=null;s.choices=[];
    s.vx=s.vz=s.speed=s.cool=0;s.age=0;
  }
  function save(){
    const {p,lock,target,choices,...state}=s;
    saved={state:structuredClone(state),p:p.toArray(),hp:enemies.map(e=>e.hp),
      park:Object.fromEntries(Object.entries(models).map(([id,m])=>[id,[...m.root.position.toArray(),m.root.rotation.y]]))};
    try{localStorage.setItem(SAVE,JSON.stringify(saved));}catch{}
    sound.checkpoint();
  }
  function retry(reason='Checkpoint restored',failed=true){
    const failures=s.failures+Number(failed);
    voice.clear();
    Object.assign(s,structuredClone(saved.state),{failures,target:null});
    s.p.fromArray(saved.p);s.hurt=0;
    if(failed)s.hp=Math.max(s.hp,75);
    enemies.forEach((e,i)=>{e.hp=saved.hp[i];e.cool=2;});
    for(const [id,pose] of Object.entries(saved.park)){
      const m=models[id];m.root.position.fromArray(pose);m.root.rotation.set(0,pose[3],0);
      if(m.body)m.body.rotation.set(0,0,0);
    }
    // Older checkpoints stored the parked jet with the ground model convention.
    if(s.vehicle==='jet')s.yaw=-jet.root.rotation.y;
    sync();report(reason);
  }
  function start(resume){
    if(resume&&saved){s.failures=saved.state.failures;retry('Rescue resumed',false);}
    else{sync();say('emberBrief');save();}
  }
  function exit(){
    s.parked=s.ride;
    if(models[s.ride].rotor)models[s.ride].body.rotation.set(0,0,0);
    s.garage[s.ride]=s.hp;
    stepOutside(s,s.vehicle==='jet'?-5:5,(x,z)=>clear(x,z,.46));
    s.p.y=.16;
    s.vehicle=s.ride=null;s.hp=100;s.roll=s.pitch=0;
    sync();save();
  }
  function board(id){
    const model=models[id];
    s.ride=id;
    s.vehicle=id==='kite'?'falcon':vehicles[id].armor&&id!=='truck'?'tank':id;
    s.hp=s.garage[id]??100;s.p.copy(model.root.position);
    s.yaw=id==='jet'?0:PI-model.root.rotation.y;
    if(transports.includes(id)){s.stage='loading';s.load=0;}
    if(id==='jet'){s.flight='takeoff';s.freeAim=false;}
    sync();save();report(vehicles[id].name+'  ·  '+vehicles[id].role);
  }
  function available(id){
    if(id==='jet'&&s.jetDone)return false;
    return !transports.includes(id)||s.freed.length===3;
  }
  function rescuePair(cell){
    s.freed.push(cell.letter);s.released[cell.letter]=s.t;
    sound.pickup();s.hp=100;
    for(const id in s.garage)s.garage[id]=100;
    say(['emberFirst','emberSecond','emberAll'][s.freed.length-1],true);
    s.selected=yards.findIndex(y=>!s.freed.includes(y.letter));
    report('Pair headed to North Hangar  ·  Armor repaired',5);
    sync();save();
  }
  function clear(x,z,radius){
    if(abs(x)>231||z< -1690||z>1910)return false;
    if(blocks.some(([u,v,w,d])=>abs(x-u)<w+radius&&abs(z-v)<d+radius))return false;
    for(const [id,model] of Object.entries(models)){
      if(id===s.ride)continue;
      const q=model.root.position,r=radius+(id==='jet'?4:2.5);
      if((x-q.x)**2+(z-q.z)**2<r*r)return false;
    }
    return true;
  }
  function moveGround(x,z,radius){
    // Slide along walls and parked vehicles.
    if(clear(x,s.p.z,radius))s.p.x=x;
    if(clear(s.p.x,z,radius))s.p.z=z;
  }
  function flight(dt,forward,steer,brake,use){
    const {p}=s;
    s.keys='↑ Throttle   ←→ Bank   ↓ Brake   Hold SPACE Fire';
    s.target=new V(24,3,570);
    s.yaw=0;
    if(s.flight==='takeoff'){
      s.goal='Take off  ·  Hold ↑ to 55 m/s';
      if(!s.speed&&p.z>1850){
        s.hint=offer(s,'Change vehicle');
        if(use){s.freeAim=true;exit();return;}
      }
      s.speed=clamp(s.speed+(forward>0?13:-8)*dt,0,60);
      p.z-=s.speed*dt;
      if(s.speed>=55){s.flight='sky';say('emberJet',true);}
      else if(p.z<1570){retry('Runway ended  ·  Hold ↑ to lift off');return;}
    }else if(s.flight==='sky'){
      s.area='sky';
      const left=enemies.filter(e=>e.area==='sky'&&e.hp);
      s.goal=left.length?'Clear the interceptors  ·  '+left.length+' left':'Follow the runway lights';
      s.speed=damp(s.speed,brake?46:78,2,dt);
      s.roll=damp(s.roll,steer*.84,4,dt);
      const lateral=sin(s.roll)*68;
      s.yaw=Math.atan2(lateral,s.speed);
      p.x=clamp(p.x+lateral*dt,-200,200);p.z-=s.speed*dt;
      p.y=damp(p.y,110,.55,dt);
      s.pitch=clamp((110-p.y)*.005,0,.32);
      if(p.z<1060){
        if(left.length){
          p.set(24,105,1820);report('Circling back  ·  Hold SPACE');
        }else{s.flight='landing';say('emberBrake',true);save();}
      }
    }else if(s.flight==='landing'){
      s.goal='Land between the blue lights  ·  ↓ below 55 m/s';
      s.speed=damp(s.speed,brake?42:78,1.65,dt);
      s.roll=damp(s.roll,steer*.35,4,dt);
      p.z-=s.speed*dt;p.x+=steer*dt*36;
      p.y=Math.max(2.7,(p.z-691)*.30);s.pitch=-.12;
      s.hint=abs(p.x-24)>15?(p.x>24?'Move left':'Move right'):s.speed>55?'Hold ↓ to brake':'Aligned  ·  Hold ↓';
      if(p.z<700){
        if(abs(p.x-24)>15||s.speed>55){retry('Go around  ·  Line up and brake');return;}
        s.flight='taxi';s.pitch=s.roll=0;p.y=2.7;sound.stinger();
      }
    }else{
      s.goal=p.z<=405?'Pick a vehicle beyond the runway':'Taxi to the forward motor pool';
      p.x=damp(p.x,24,2,dt);s.speed=Math.min(36,Math.sqrt(Math.max(0,p.z-404)*8));
      p.z-=s.speed*dt;
      if(p.z<=405){
        s.speed=0;s.hint=offer(s,'Leave fighter')+'  ·  Choose Swift or Kite';
        if(use){s.jetDone=true;s.freeAim=true;exit();return;}
      }
    }
    jet.root.position.copy(p);jet.root.rotation.set(s.pitch,-s.yaw,-s.roll,'YXZ');
    jet.thrust(s.speed/150,s.t);
  }
  function step(dt,keys,use){
    const {p,vehicle,ride}=s;
    s.t+=dt;s.age+=dt;s.hurt=Math.max(0,s.hurt-dt);s.ttl-=dt;
    s.area=null;s.hint='';s.target=null;s.choices=[];s.lock=null;
    if(s.stage==='home'){
      s.sector='02   /   CAMP EMBER    ·    6 / 6 HOME';
      if(s.age>4.6){
        s.stage='won';try{localStorage.removeItem(SAVE);}catch{}
        finish(s);
      }
      return;
    }
    if(s.stage==='loading'){
      s.load=clamp(Math.floor((s.age-3.4)/.2)+1,0,6);
      s.goal='Boarding  ·  '+s.load+' / 6 aboard';s.keys=s.hint=offer(s,'Change transport');
      if(use){s.stage='rescue';s.load=0;exit();return;}
      if(s.age>=4.6){
        s.stage='escape';s.load=6;sync();save();report('Six aboard  ·  Head north');
      }
      return;
    }
    const forward=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
    const side=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
    const shift=keys.has('ShiftLeft')||keys.has('ShiftRight');
    const air=vehicle==='heli'||vehicle==='falcon',leaving=s.stage==='escape';
    const remaining=cells.filter(c=>!s.freed.includes(c.letter));
    const local=nearest(p,remaining);
    const inside=local&&dist(p,local.p)<86;
    const q=keys.has('KeyQ');
    if(q&&!qHeld&&!inside&&remaining.length){
      s.selected=(s.selected+1)%cells.length;
      while(s.freed.includes(cells[s.selected].letter))s.selected=(s.selected+1)%cells.length;
    }
    qHeld=q;
    s.canSelect=!inside&&remaining.length>1&&vehicle!=='jet';
    if(inside)s.selected=cells.indexOf(local);
    const objective=cells[s.selected];
    const perimeter=enemies.filter(e=>e.hp&&e.area==='basin'&&e.group===objective?.letter);
    const guards=enemies.filter(e=>e.hp&&e.area===objective?.letter);
    const landing=dist(p,home);
    s.sector='02   /   CAMP EMBER    ·    '+s.freed.length*2+' / 6 '+(leaving?'ABOARD':'FREE');
    s.target=objective?.p||rally;
    s.goal=objective?'Reach '+objective.name+'  ·  Yard '+objective.letter:'Meet the six at North Hangar';
    if(inside){
      if(perimeter.length)s.goal='Clear '+local.name+' patrol  ·  '+perimeter.length+' left';
      else if(vehicle)s.goal=guards.length?'Enter on foot  ·  Clear the guards':'Enter on foot  ·  Open the gate';
      else if(guards.length)s.goal='Clear the yard  ·  '+guards.length+(guards.length===1?' guard':' guards');
      else s.goal='Open the gate  ·  Free both soldiers';
      if(!perimeter.length&&vehicle&&dist(p,local.p)<56)say('emberFoot');
    }
    if(p.z<485&&vehicle!=='jet'&&remaining.length===3)say('emberCamp');
    if(s.t>7.4&&p.z>1400&&vehicle!=='jet')say('emberReply');
    if(!remaining.length&&dist(p,rally)<85&&!leaving){
      say('emberLoad');
      s.goal=vehicle?'Leave your vehicle at North Hangar':'Choose the truck or the lifter';
    }
    if(vehicle==='jet'){
      flight(dt,forward,side,keys.has('KeyB')||keys.has('ArrowDown'),use);
    }else if(!vehicle){
      s.keys=walkKeys+'    Tap SPACE Use';
      if(s.canSelect)s.keys+='    Q  Yard';
      const direction=walkDirection(s,keys,dt,forward,side);
      const pace=shift?11:6.8;
      moveGround(p.x+direction.x*dt*pace,p.z+direction.z*dt*pace,.46);
      p.y=.16;
      actor.root.rotation.y=PI-s.yaw;
      actor.root.position.copy(p);actor.move(direction.length()*pace,dt,inside&&keys.has('Space')?'shoot':null);
      const choices=Object.keys(models).filter(available).map(id=>({id,p:models[id].root.position}));
      const near=nearest(p,choices);
      s.choices=choices.filter(c=>dist(p,c.p)<76).map(c=>c.id);
      if(p.z>1750){
        s.goal='Choose a tank, Falcon or fighter';
        s.target=near.p;
      }
      if(!inside&&cells.some(c=>s.freed.includes(c.letter)&&dist(p,c.p)<13)){
        const rideBack=choices.find(c=>c.id===s.parked&&dist(c.p,p)<85)||near;
        const angle=Math.atan2(rideBack.p.x-p.x,p.z-rideBack.p.z)-s.yaw;
        const heading=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(angle/(PI/4))+8)%8];
        s.hint=heading+'  Return to '+vehicles[rideBack.id].name+'  ·  '+Math.round(dist(p,rideBack.p))+' m';
      }
      if(inside&&!perimeter.length){
        s.area=local.letter;
        if(guards.length){
          s.hint='SPACE  Clear guards near the gate';
          s.keys+='    Hold SPACE Fire';
        }else if(dist(p,local.p)>=4.8){
          s.hint='Enter the green circle to free the pair';
        }else{
          s.hint=offer(s,'Open gate  ·  '+local.name);
          if(use){rescuePair(local);return;}
        }
      }else if(inside&&perimeter.length){
        s.goal='Board a vehicle to clear the yard patrol';
        s.target=near.p;
      }
      if(dist(p,near.p)<9&&(!inside||perimeter.length||dist(p,local.p)>=4.8)){
        s.hint=offer(s,'Board '+vehicles[near.id].name)+'  ·  '+vehicles[near.id].role;
        if(use){board(near.id);return;}
      }
    }else{
      s.area=leaving?'escape':'basin';
      s.keys=(air?flightKeys:driveKeys)+'    Hold SPACE Fire';
      if(!leaving)s.keys+='    Tap SPACE Exit';
      if(s.canSelect)s.keys+='    Q  Yard';
      const model=models[ride],old=p.clone();
      if(air){
        const {lift:vertical,forward:thrust}=rotorInput(keys,forward,p.y);
        p.y=clamp(p.y+vertical*dt*18,1.53,116);
        const slow=dist(p,s.target)<60||(leaving&&landing<65);
        const pace=p.y>2.2?(slow?14:54):0;
        flyHelicopter(s,model,keys,dt,thrust,side,pace,valley);
        const aboveYard=cells.some(c=>abs(p.x-c.p.x)<48&&p.z<c.p.z+24&&p.z>c.p.z-30);
        const obstructed=!clear(p.x,p.z,3);
        if(aboveYard||obstructed)p.y=Math.max(p.y,20);
        if(p.y<2)s.hint='↑ Take off';
        else if(obstructed&&vertical<0)s.hint='Move clear of buildings and parked vehicles';
        else if(aboveYard&&!perimeter.length)s.hint='Move south of the wall to land';
        else if(!leaving&&(inside&&!perimeter.length||!remaining.length&&dist(p,rally)<80))s.hint='Land on open grass  ·  Hold ↓';
      }else{
        const pace=vehicles[ride].speed*(shift?1.62:1);
        const turn=driveGround(s,dt,forward,side,pace,6);
        moveGround(p.x+sin(s.yaw)*s.speed*dt,p.z-cos(s.yaw)*s.speed*dt,2.65);
        model.root.rotation.y=PI-s.yaw;
        if(model.tracks)driveTracks(model,Math.sign(s.speed)*dist(old,p),turn);
        if(Math.abs(s.speed)>7)fx.dust(p,1);
      }
      model.root.position.copy(p);
      if(!leaving&&Math.abs(s.speed)<3&&(!air||p.y<=1.6)){
        s.hint=offer(s,'Leave '+vehicles[ride].name)+(air?'    ↑ Rise':'');
        if(use){exit();return;}
      }
      if(leaving){
        const threats=enemies.filter(e=>e.area==='escape'&&e.hp);
        const last=nearest(p,threats);
        s.target=last?.p||home;
        s.goal=last?'Clear the north road  ·  '+threats.length+' left':air?'Land inside the green circle':'Stop inside the green circle';
        if(last&&p.z<last.p.z-55)s.hint=air?'Follow the patrol marker':'↓ Patrol behind you';
        if(p.z<-550)say('emberRoad');
        if(!last)say('emberLast');
        if(!last&&landing<17){
          s.hint=air&&p.y>1.6?'↓ Touch down':Math.abs(s.speed)>2?'Release movement to stop':offer(s,'Bring everyone home');
          if(use&&Math.abs(s.speed)<=2&&(!air||p.y<=1.6)){
            s.stage='home';s.age=0;s.goal='Six safe  ·  Welcome home';s.hint='';s.keys='';
            battle.clear();say('emberHome',true);return;
          }
        }
      }
    }
    if(s.area){
      s.range=vehicle==='jet'?530:air?133:vehicle?99:15;
      battle.update(s,dt,keys.has('Space'),report,actor);
      if(!vehicle&&s.lock&&keys.has('Space'))actor.root.rotation.y=Math.atan2(s.lock.p.x-p.x,s.lock.p.z-p.z);
      if(!s.hp){sound.down();retry('Checkpoint restored  ·  Try a new approach');return;}
    }
  }
  return {s,step,start,retry,hasSave:!!saved,saveKey:SAVE};
}
