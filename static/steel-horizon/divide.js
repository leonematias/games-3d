import {driveGround,driveKeys,offer,rotorInput} from './controls.js';
import {stepOutside,walkDirection,walkKeys} from './walking.js';
import * as T from 'three';
import {V,dist,clamp} from './art.js';
import {flightControl,linked,secured,corridorOpen,required} from './skybreak.js';
import {start,safe,bounds} from './divide-world.js';
import {flightKeys,flyHelicopter} from './helicopter.js';
import {driveTracks,flashTank,updateTankFlash} from '../tankterrain/models.js';
import {orient} from './projectiles.js';

const {sin,cos,atan2,PI,abs,hypot}=Math;
const nearest=(p,list)=>list.reduce((a,b)=>!a||dist(p,b.p)<dist(p,a.p)?b:a,null);
const alive=e=>e.hp>0;
const active=c=>c.units.some(alive);
const offset=e=>e.kind==='soldier'?1.22:e.kind==='gunship'?0:1.8;
const height=s=>s.vehicle==='heli'?0:s.vehicle?2:1.22;

export function crossing(world,actor,sound,finish,voice){
  const {rides,blocks,land,sectors,enemies,actors,fx,rounds}=world;
  const s={t:0,p:start.clone(),stage:'divide',hp:100,ride:null,vehicle:null,speed:0,yaw:0,roll:0,pitch:0,
    cool:0,hurt:0,ttl:0,failures:0,losses:0,grace:0,sector:'03 / IRON DIVIDE',goal:'Pick a vehicle',keys:'',
    selected:null,local:null,lock:null,area:null,map:false};
  const sky=!!world.wing,SAVE=sky?'steel-horizon.skybreak.v1':'steel-horizon.divide.v1';
  const complete=()=>sky?corridorOpen(world):!enemies.some(alive);
  const shots=[];
  let saved;
  try{saved=JSON.parse(localStorage.getItem(SAVE));}catch{}
  const report=(msg,time=2.5)=>{s.notice=msg;s.ttl=time;};
  const flight=sky?flightControl(world,s,actor,sound,safe,report,resetMotion,save):null;
  function save(){
    if(sky&&s.vehicle==='jet'&&s.speed>0&&saved)return;
    saved={p:s.p.toArray(),hp:s.hp,ride:s.ride,yaw:s.yaw,t:s.t,losses:s.losses,failures:s.failures,
      drops:sky?sectors.map(c=>!!c.dropped):undefined,
      roster:enemies.map(e=>e.hp),fleet:rides.map(r=>[r.hp,r.yaw,...r.p.toArray()])};
    try{localStorage.setItem(SAVE,JSON.stringify(saved));}catch{}
    sound.checkpoint();
  }
  function resetMotion(){
    s.speed=s.vx=s.vz=s.roll=s.pitch=s.cool=0;
    actor.root.visible=!s.vehicle;actor.root.position.copy(s.p);
    if(!s.vehicle)actor.root.rotation.y=PI-s.yaw;
    s.lock=null;
    s.near=s.vehicle?null:nearest(s.p,rides.filter(alive));
  }
  function restore(){
    voice.clear();
    for(const shot of shots)shot.mesh.removeFromParent();
    shots.length=0;
    s.p.fromArray(saved.p);
    Object.assign(s,{ride:saved.ride,vehicle:rides[saved.ride]?.kind||null,hp:saved.hp,t:saved.t,yaw:saved.yaw,
      losses:saved.losses,grace:3,selected:null,hurt:0,map:false,local:null,area:null});
    for(const [i,e] of enemies.entries()){
      e.hp=saved.roster[i];e.cool=.6+i%7*.17;e.burst=0;
    }
    if(sky)sectors.forEach((c,i)=>c.dropped=saved.drops[i]);
    for(const [i,r] of rides.entries()){
      const [hp,yaw,x,y,z]=saved.fleet[i];
      r.hp=hp;r.yaw=yaw;r.p.set(x,y,z);r.model.root.rotation.set(0,(r.kind==='jet'?0:PI)-yaw,0);
      if(r.kind==='jet'){
        r.model.parts.canopy.visible=true;
        for(const part of r.model.parts.pilot)part.visible=true;
      }
      if(r.model.rotor)r.model.body.rotation.set(0,0,0);
    }
    resetMotion();flight?.reset();
  }
  function retry(){
    s.failures++;restore();sound.down();report('Checkpoint restored  ·  Try another approach');
  }
  function begin(resume){
    if(saved&&resume){s.failures=saved.failures;restore();report('Crossing resumed');}
    else if(sky){
      saved=null;swap(world.wing.lead);flight.reset();
      report('Choose three drop zones  ·  Q changes route',4);
    }else{
      s.p.y=.14;resetMotion();save();voice.say('divideBrief');
    }
    actor.move(0,.2);
  }
  function blocked(x,z,r){
    return blocks.some(([a,b,w,d])=>abs(x-a)<w+r&&abs(z-b)<d+r);
  }
  function swap(ride,broken=false){
    if(ride){
      s.p.copy(ride.p);s.ride=ride.id;s.vehicle=ride.kind;s.yaw=ride.yaw;s.hp=ride.hp;
      report(ride.name+'  ·  '+ride.hp+'% hull');sound.pickup();
    }else{
      const old=rides[s.ride];
      if(old.model.rotor)old.model.body.rotation.set(0,0,0);
      stepOutside(s,6,(x,z)=>abs(x)<=bounds.width&&z>=bounds.north&&z<=bounds.south&&
        !blocked(x,z,.5)&&!rides.some(r=>r.hp&&r!==old&&hypot(r.p.x-x,r.p.z-z)<3.3));
      s.p.y=land(s.p.x,s.p.z)+.14;
      s.vehicle=s.ride=null;s.hp=100;
      if(broken){
        s.losses++;s.grace=5;report(old.name+' lost  ·  Run for a spare',4);
      }
    }
    resetMotion();
    // A dangerous handoff should never overwrite the last safe checkpoint.
    if(!broken&&!s.local)save();
  }
  function move(dt,keys,use){
    const {p,vehicle}=s,ride=rides[s.ride],old=p.clone(),air=vehicle==='heli';
    const down=(a,b)=>Number(keys.has(a)||keys.has(b));
    const f=down('KeyW','ArrowUp')-down('KeyS','ArrowDown');
    const side=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft');
    const boost=down('ShiftLeft','ShiftRight');
    s.hint='';
    if(s.stage==='chute'){flight.descend(dt,f,side);return;}
    if(vehicle==='jet'){flight.fly(dt,keys,use,f,side,boost);return;}
    if(air){
      const altitude=p.y-land(p.x,p.z),input=rotorInput(keys,f,altitude);
      const lift=clamp(altitude+input.lift*dt*22,1.53,130);
      flyHelicopter(s,ride.model,keys,dt,input.forward,side,lift>2?ride.pace:0,bounds);
      p.y=land(p.x,p.z)+Math.max(lift,blocked(p.x,p.z,5)?38:1.53);
      s.keys=flightKeys;
      if(lift<2)s.hint='↑ Lift off';
    }else{
      const pace=ride?ride.pace*(boost?1.55:1):boost?12:7;
      const walk=ride?null:walkDirection(s,keys,dt,f,side);
      const r=ride?2.55:.4;
      const turn=ride?driveGround(s,dt,f,side,pace,7):0;
      if(!ride)s.speed=T.MathUtils.damp(s.speed,walk.lengthSq()?pace:0,22,dt);
      const dx=ride?sin(s.yaw):walk.x,dz=ride?-cos(s.yaw):walk.z;
      const x=clamp(p.x+dx*s.speed*dt,-bounds.width,bounds.width);
      const z=clamp(p.z+dz*s.speed*dt,bounds.north,bounds.south);
      if(!blocked(x,p.z,r))p.x=x;
      if(!blocked(p.x,z,r))p.z=z;
      // Slide along other vehicles instead of driving through them.
      for(const other of rides){
        if(!other.hp||other===ride)continue;
        const distance=dist(p,other.p),radius=r+2.8;
        if(distance>=radius||!distance)continue;
        p.x=other.p.x+(p.x-other.p.x)*radius/distance;
        p.z=other.p.z+(p.z-other.p.z)*radius/distance;
      }
      p.y=land(p.x,p.z)+.14;
      if(ride){
        const root=ride.model.root;
        root.rotation.set(Math.atan((land(p.x+dx*3,p.z+dz*3)-land(p.x-dx*3,p.z-dz*3))/-6),PI-s.yaw,0,'YXZ');
        if(ride.model.tracks)driveTracks(ride.model,Math.sign(s.speed)*dist(old,p),turn);
        if(Math.abs(s.speed)>10)fx.dust(p,1);
      }else{
        actor.root.position.copy(p);actor.root.rotation.y=PI-s.yaw;
        actor.move(walk.lengthSq()?pace:0,dt,keys.has('Space')?'shoot':null);
      }
      s.keys=ride?driveKeys:walkKeys;
    }
    s.keys+='   Hold SPACE Fire   Tap SPACE '+(ride?'Exit':'Board')+'   Q Route   TAB Map   ESC Pause';
    const ready=!ride||Math.abs(s.speed)<3&&(!air||p.y-land(p.x,p.z)<1.8);
    if(ride){
      ride.p.copy(p);ride.yaw=s.yaw;
      if(ready)s.hint=offer(s,'Exit '+ride.name)+(air?'    ↑ Rise':'');
      else if(use)report(air?'Land before leaving':'Stop before leaving');
    }
    if(complete()&&dist(p,safe)<23){
      s.hint=ready?offer(s,'Enter safe zone'):air?'↓ Land in the circle':'Stop in the circle';
      if(use&&ready){
        s.stage='won';try{localStorage.removeItem(SAVE);}catch{}
        finish();if(!sky)voice.say('divideHome');return;
      }
    }else if(ride){
      if(ready&&use)swap(null);
    }else{
      const near=nearest(p,rides.filter(alive));
      s.near=near;
      if(near&&dist(p,near.p)<9){
        s.hint=near.kind==='jet'?offer(s,'Launch Merlin')+'  ·  Exit by parachute':
          offer(s,'Board '+near.name)+'  ·  '+near.hp+'%';
        if(use)swap(near);
      }
    }
  }

  function launch(a,b,kind,time,enemy,target,damage,follow=false){
    const mesh=rounds.create(kind);
    mesh.position.copy(a);
    shots.push({mesh,a,b,time,enemy,target,damage,follow,elapsed:0});
  }
  function encounter(dt,fire){
    const {p,vehicle,local}=s,ride=rides[s.ride],jet=vehicle==='jet',air=vehicle==='heli'||jet,foot=!ride;
    const origin=p.clone();origin.y+=height(s);
    let best=jet?355:air?173:foot?64:167;
    s.lock=null;s.incoming=false;
    for(const unit of actors)unit.obj.root.visible=unit.shade.visible=false;
    if(local)for(const e of local.units){
      if(!e.hp)continue;
      const {obj,shade}=actors[e.i],soldier=e.kind==='soldier',pilot=e.kind==='gunship';
      const a=s.t*(pilot?.74:soldier?1.14:.54)+e.i*3.4;
      const span=pilot?39:soldier?5:14;
      const x=e.x+span*sin(a),z=e.z+span*cos(a)*.7;
      const d0=x-e.p.x;
      e.p.set(x,land(x,z)+(pilot?36+8*sin(a):.14),z);
      obj.root.position.copy(e.p);obj.root.visible=shade.visible=true;
      const d=dist(p,e.p),bearing=atan2(p.x-x,p.z-z);
      if(soldier){
        obj.root.rotation.y=bearing;obj.move(1.5,dt,e.burst?'shoot':null);
      }else{
        shade.position.set(x,land(x,z)+.2,z);
        if(pilot){
          obj.root.rotation.set(.14,bearing,.17*sin(a),'YXZ');obj.spin(dt);
        }else{
          driveTracks(obj,d0);updateTankFlash(obj,dt);
          obj.root.rotation.y=atan2(cos(a),-.7*sin(a));
          obj.turret.rotation.y=bearing-obj.root.rotation.y;
        }
      }
      if(d<best&&(!jet||((x-p.x)*sin(s.yaw)-(z-p.z)*cos(s.yaw))>.4*d)){best=d;s.lock=e;}
      // Air patrols can follow a flyover. Ground salvos mark the player's
      // current position and leave time to move before the ring closes.
      const tracked=air&&p.y-land(p.x,p.z)>2&&!soldier;
      const pursuit=pilot&&!air&&d<128;
      const reach=tracked?305:soldier?64:pilot?182:160;
      if(d>reach||jet&&!pilot)continue;
      if(tracked)s.incoming=true;
      if((e.cool-=dt)>0)continue;
      const muzzle=e.p.clone();muzzle.y+=offset(e);
      const damage=soldier?2:tracked?14:e.kind==='heavy'?23:pilot?13:16;
      const delay=soldier?.14:tracked?1.05:.78+d*.002;
      launch(muzzle,origin.clone(),soldier?'redTrace':pilot?'interceptor':'incoming',delay,true,null,damage,tracked||soldier||pursuit);
      if(soldier){
        sound.machineGun((x-p.x)/52,true);
        e.burst=((e.burst||0)+1)%4;e.cool=e.burst?.105:1.55;
      }else{
        sound.enemyGun((x-p.x)/100,pilot,e.kind==='heavy');
        e.cool=tracked?2.2:pilot?1.7:e.kind==='heavy'?1.88:2.18;
      }
    }
    if(ride?.model.turret)ride.model.turret.rotation.y=s.lock?atan2(s.lock.p.x-p.x,s.lock.p.z-p.z)+s.yaw-PI:0;
    if(foot&&s.lock&&fire)actor.root.rotation.y=atan2(s.lock.p.x-p.x,s.lock.p.z-p.z);
    s.cool-=dt;
    if(fire&&s.cool<=0){
      const e=s.lock,end=e?e.p.clone():origin.clone().add(new V(180*sin(s.yaw),0,-180*cos(s.yaw)));
      if(e)end.y+=offset(e);
      launch(origin,end,foot?'trace':air?'missile':'shell',Math.max(.06,origin.distanceTo(end)/(foot?176:271)),false,e,
        foot&&e?.kind!=='soldier'?.25:vehicle==='tank'?2:1);
      if(foot)sound.machineGun();else if(air)sound.missile();else{sound.cannon();fx.addShake(.16);}
      s.cool=ride?ride.delay:.095;
    }
    for(let i=shots.length-1;i>=0;i--){
      const b=shots[i],e=b.target,mesh=b.mesh;
      const t=Math.min(1,(b.elapsed+=dt)/b.time);
      if(b.follow)b.b.copy(origin);
      if(e){b.b.copy(e.p);b.b.y+=offset(e);}
      const velocity=b.b.clone().sub(b.a);
      mesh.position.lerpVectors(b.a,b.b,t);
      if(b.enemy&&!b.follow){
        mesh.position.y+=44*t*(1-t);velocity.y+=44*(1-2*t);
      }
      orient(mesh,velocity);
      if(t<1&&(!e||e.hp))continue;
      mesh.removeFromParent();shots.splice(i,1);
      if(e?.hp){
        e.hp=Math.max(0,e.hp-b.damage);
        const model=actors[e.i].obj;
        if(model.materials)flashTank(model);
        if(!e.hp&&e.kind!=='soldier'){
          fx.explosion(e.p,{size:10,ground:e.kind!=='gunship'});sound.explosion(.84);
        }else{fx.ring(b.b,1.3,{life:.16});sound.hit(0,.48);}
      }
      if(b.enemy){
        if(!b.follow)fx.explosion(b.b,{size:4,ground:true});
        if(!s.grace&&dist(b.b,p)<(foot?4:7)){
          s.hp=Math.max(0,s.hp-Math.ceil(b.damage*(ride?.armor??1)));
          s.hurt=.46;sound.damage();fx.addShake(.35);
        }
      }
    }
    if(ride){
      ride.hp=s.hp;
      if(s.hp<35&&Math.floor(s.t*6)!==Math.floor((s.t-dt)*6))fx.damageSmoke(p,new V());
    }
    if(!s.hp){
      if(!ride||air&&p.y-land(p.x,p.z)>12){retry();return;}
      fx.explosion(p,{size:11,ground:true});fx.burn(p,{size:3,duration:24});sound.explosion();
      swap(null,true);
    }
    if(local&&!active(local)){
      for(const shot of shots)shot.mesh.removeFromParent();
      shots.length=0;s.local=null;s.lock=null;s.incoming=false;
      report(local.name+' secure'+(s.vehicle==='jet'?'':'  ·  Checkpoint saved'),3);
      save();
    }
  }
  function destinations(){
    return sky?sectors.filter(c=>!linked(c)):sectors.filter(active);
  }
  function cycle(){
    const left=destinations();
    if(!left.length)return;
    s.selected=left[(left.indexOf(s.selected)+1)%left.length];
    if(sky&&s.vehicle==='jet')skyGoal();
  }
  function step(dt,keys,use){
    s.t+=dt;s.ttl-=dt;s.hurt=Math.max(0,s.hurt-dt);s.grace=Math.max(0,s.grace-dt);
    move(dt,keys,use);
    if(s.stage==='won')return;
    if(s.stage==='chute'){
      s.sector='SKYBREAK   /   PARACHUTE';
      s.local=s.lock=s.area=null;s.incoming=false;
      s.target=flight.zone.drop;
      for(const b of shots)b.mesh.removeFromParent();
      shots.length=0;
      for(const unit of actors)unit.obj.root.visible=unit.shade.visible=false;
      return;
    }
    const next=nearest(s.p,sectors);
    s.local=active(next)&&dist(s.p,next.p)<470?next:null;
    s.area=s.local?.id;
    encounter(dt,keys.has('Space'));
    if(sky){skyGoal();return;}
    const left=sectors.filter(active);
    if(!left.includes(s.selected))s.selected=nearest(s.p,left);
    const target=s.local||s.selected;
    s.target=target?.p||safe;
    s.sector='IRON DIVIDE   /   '+(sectors.length-left.length)+' OF '+sectors.length+' SECURE';
    const label=target?target.id+'  ·  '+target.name:'Safe zone';
    s.goal=label+'   /   '+Math.round(dist(s.p,s.target))+' m'+(s.local?'   ·   '+s.local.units.filter(alive).length+' left':'');
    if(left.length&&dist(s.p,safe)<230)s.hint='Safe zone locked  ·  '+left.length+' outposts remain';
    if(s.vehicle==='heli'&&s.local&&s.p.y-land(s.p.x,s.p.z)>2)s.hint='Live outpost ahead  ·  ↓ Land or turn away';
    if(s.incoming)s.hint='Air patrol tracking you  ·  Land or retreat';
    if(s.grace>0&&!s.vehicle&&(!s.near||dist(s.p,s.near.p)>=9))s.hint='Cover  '+Math.ceil(s.grace)+' s  ·  Find a vehicle';
  }
  function skyGoal(){
    const count=secured(world),open=count>=required,jet=s.vehicle==='jet';
    const left=destinations();
    if(!left.includes(s.selected))s.selected=nearest(s.p,left);
    s.sector='04  /  SKYBREAK    ·    '+count+' / '+required+' LINKED';
    const local=s.local||s.selected;
    if(open){
      s.target=safe;s.label=jet?'Final drop':'Safe zone';
    }else if(jet){
      const target=s.window||s.selected;
      s.target=target.drop;s.label='Drop '+target.id+' · '+target.name;
    }else if(local.dropped){
      s.target=local.p;s.label='Clear '+local.name+' · '+local.units.filter(alive).length+' left';
    }else{
      const pad=nearest(s.p,sectors.map(c=>c.jet));
      s.target=pad.p;s.label='Board Merlin · next drop';
    }
    s.goal=s.label+'   /   '+Math.round(dist(s.p,s.target))+' m';
    if(!jet&&!s.vehicle&&!s.hint&&s.near&&dist(s.p,s.near.p)<64)s.hint='Choose a vehicle  ·  Tap SPACE to board';
    if(!jet&&s.incoming)s.hint='Air patrol tracking you  ·  Land or retreat';
  }
  return {s,cycle,flight,start:begin,retry,step,shots,hasSave:!!saved,saveKey:SAVE};
}
