import {createHades} from './hades.js';
import {specialize,poseBrood} from './broods.js';
import {acidSpit} from '../acid.js';
import {ichor} from './ichor.js';
import {bugVoices} from './voices.js';
import {impacts} from './impact.js';
import {squad} from './squad.js';
import {mission} from './mission.js';
import * as THREE from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {lanePoint,sides} from '../spaceport.js';
import {fitArmor} from '../bastion-details.js';
import {createSwarm} from '../swarm.js';
import {createCloseSwarm} from '../close-swarm.js';

const V=THREE.Vector3;
export const names=['Ortiz','Reed','Holt','Ellis','Vale','Sol','Chen','Park','Imani','Finn'];
export const lost=[[],[],[1,5],[3,6,7],[0,2,8],[9,4]];
export const waves=[
  ['First contact',0,108,100,[0],'crossfire'],
  ['Split front',360,182,140,[0],'rift-signal'],
  ['The breach',720,165,155,[1,1,2],'last-bastion'],
  ['Falling back',1080,162,170,[2,2,3,0],'shellshock'],
  ['Last stand',1440,222,210,[0,0,0,1,3],'klendathu-drop']
].map(([name,start,count,duration,sides,track])=>({name,start,count,duration,sides,track}));

export function animate(s,name,instant=false){
  if(s.pose===name&&!instant)return;
  const clip=s.animations.find(c=>c.name===name);
  if(!clip)return;
  s.suit?.restore();
  if(instant)s.mixer.stopAllAction();
  else s.action?.fadeOut(.14);
  const next=s.mixer.clipAction(clip).reset();
  if(name==='death'){next.setLoop(THREE.LoopOnce,1);next.clampWhenFinished=true;}
  if(!instant)next.fadeIn(.14);
  next.play();s.pose=name;s.action=next;
  s.mixer.update(0);
}

// The interact clip normally releases the switch after each tap. Stay in
// its contact frames while Vale holds the relay through the two cutaways.
export function holdContact(vale,time){
  if(vale.pose==='interact')vale.action.time=Math.min(vale.action.time,.56+.074*Math.sin(3*time));
}

export function platoon(scene,fort){
  const team=[...fort.turrets],source=team[0];
  for(let i=4;i<10;i++){
    const soldier=new THREE.Group(),model=clone(source.mixer.getRoot());
    model.getObjectByName('equip_energy_rifle').visible=true;
    soldier.add(model);
    const bar=source.bar.clone();bar.material=bar.material.clone();
    scene.add(soldier,bar);
    team.push({soldier,animations:source.animations,mixer:new THREE.AnimationMixer(model),bar,hp:100,index:i});
  }
  const slots=[[0,-4],[1,2],[3,-4],[3,3],[2,-6],[0,11]];
  for(const s of team){
    s.name=names[s.index];s.delay=0;
    s.wall=s.index<4?s.index:slots[s.index-4][0];
    if(s.index>=4){
      const [side,offset]=slots[s.index-4],[x,z]=lanePoint(side,offset,20);
      s.home=new V(x,fort.deck,z);s.homeYaw=Math.PI-side*Math.PI/2;
      s.soldier.position.copy(s.home);s.soldier.rotation.y=s.homeYaw;s.heading=s.homeYaw;s.kick=0;
    }
    animate(s,'aim',true);s.action.time=.12*s.index;
  }
  return team;
}

export function createBattle(g,team,combat,status,reaver,comms,casualty,lines,depot){
  const voices=bugVoices(g),blood=ichor(g);
  const crew=squad(g,team,status,combat,comms,animate);
  const objective=mission(g,team,status,combat,comms,casualty);
  const {scene,world,actors,state,enemies,player,damageEnemy,fx,sounds,hurt,toast,keys}=g;
  const fort=world.colony,swarm=createSwarm(scene,160,true),close=createCloseSwarm(scene,actors,{small:6,medium:3});
  const acid=acidSpit(scene,world,g.camera);
  const reserve=new Map(),impact=impacts(g,status);
  function recycle(e){
    e.active=e.root.visible=false;
    if(!reserve.has(e.type))reserve.set(e.type,[]);
    reserve.get(e.type).push(e);
  }
  const hades=createHades(g,status,recycle);
  let holdingFire,wave,age,spawned,focus,orderUntil,readyAt,healing,progress;
  const laneAt=(side,x,r)=>status.front?[x,status.front+20-r]:lanePoint(side,x,r);
  function spawn(side,type,n,radius=51,role=null){
    let e=reserve.get(type)?.pop();
    if(!e){
      if(type==='reaver')e=reaver.actor;
      else if(type==='small'||type==='medium')e=swarm.make(type,n);
      else {e=actors.spawnEnemy(type,n);scene.add(e.root);}
    }
    specialize(e,role);
    const hp=role==='hatch'?16:role==='ram'?300:role==='carrier'?156:{reaver:status.wave===4?504:336,small:36,medium:60,spitter:132,large:240,boss:1080,worm:144}[type];
    const offset=type==='reaver'?(status.wave===5?5:0):status.wave===2?(n%2?1:-1)*(5+n*7%12):(n*17+3)%29-14;
    Object.assign(e,{index:n,side,offset,hp,maxHp:hp,stage:'approach',active:true,dead:0,burn:0,
      voiceHp:hp,nextCry:0,called:false,lostLegs:0,lastVolley:-1,rise:0,flinch:0,guard:null,intercept:false,strikeUntil:0,cooldown:1+n%3,crewBurn:false,detailed:false});
    const [x,z]=laneAt(side,offset,radius);
    if(type==='reaver')reaver.reset();
    e.setDamage?.(0);
    e.root.visible=true;e.root.position.set(x,world.terrain.heightAt(x,z),z);
    e.root.rotation.set(0,-side*Math.PI/2+Math.PI,0,'YXZ');
    if(type==='large')fitArmor(e);
    if(type==='worm'){
      e.name='Burrower';e.stage='dig';e.dig=1.65;
      e.root.position.set(n%2?6:-6,fort.floor-3.4,n%3?5:-5);
    }
    if(type==='boss'){
      e.offset=-8;
      const [bx,bz]=lanePoint(side,-8,radius);e.root.position.set(bx,world.terrain.heightAt(bx,bz),bz);
    }
    if(wave&&type!=='worm'){
      const p=e.root.position;
      e.depth=type==='boss'?5.5:e.span*.46;
      e.rise=e.duration=type==='reaver'?.32:type==='boss'?1.26:.5+n%5*.092;
      e.surface=p.y;
      impact.erupt(p,Math.min(2.15,e.span*.45));
      p.y-=e.depth;
    }
    e.play?.(type==='boss'?'walk':'run');
    enemies.push(e);spawned++;return e;
  }
  function start(index){
    hades.reset();
    holdingFire=index===0;wave=waves[index];age=spawned=progress=orderUntil=readyAt=0;focus=healing=null;
    crew.start();objective.start(wave);
    for(const s of team){
      s.holdingFire=holdingFire;s.ordered=false;s.delay=0;
      if(s.hp<=0)continue;
      if(s.index<4){s.stock=s.capacity;s.cooldown=.4;}
      if(index===4&&s.index===4)continue;
      s.soldier.position.copy(s.home);s.soldier.rotation.y=s.homeYaw;s.heading=s.homeYaw;s.kick=0;
      if(index===3&&s.index===9&&status.saved[9]){
        s.soldier.position.set(4,fort.deck,20);s.soldier.rotation.y=s.heading=0;
      }
      if(index===4&&s.index===9){
        s.soldier.position.set(-12,fort.floor,-2);s.soldier.rotation.y=s.heading=Math.PI;
      }
      s.post.copy(s.soldier.position);
      animate(s,s.hp<=20?'crouch':'aim',true);
    }
  }
  const replies=[0,0,0,0];
  function order(yaw){
    if(status.phase==='retreat'){crew.command('KeyV');return;}
    if(!wave||age<readyAt)return;
    const front=((Math.round(-yaw/(Math.PI/2))%4)+4)%4;
    focus=enemies.filter(e=>e.hp>0).sort((a,b)=>{
      const rank=e=>(e.side===front?0:100)+(e.type==='boss'?-40:0)+e.root.position.distanceTo(player);
      return rank(a)-rank(b);
    })[0]?.side??front;
    const available=team.filter(s=>s.hp>20&&s!==combat.mounted);
    const local=available.filter(s=>s.wall===focus);
    const group=local.length?local:available;
    const speaker=group[replies[focus]++%group.length];
    if(speaker)comms.say('ack'+speaker.index,1);
    orderUntil=age+9;readyAt=age+14;
    toast('FOCUS FIRE  /  '+sides[focus]);sounds.pickup();
  }
  function wounded(){
    if(combat.mounted)return null;
    return team.filter(s=>s.hp>0&&s.hp<100&&s.soldier.position.distanceToSquared(player)<12)
      .sort((a,b)=>a.hp-b.hp||a.soldier.position.distanceToSquared(player)-b.soldier.position.distanceToSquared(player))[0];
  }
  function treat(dt){
    if(status.phase!=='retreat'&&objective.interact(dt)){healing=null;progress=0;return true;}
    const near=keys.has('KeyH')&&wounded();
    if(!near||near!==healing)progress=0;
    healing=near;
    if(!near)return lines.interact(dt);
    progress+=dt;
    if(progress>=1.25){
      crew.aid(near,true);progress=0;
    }
    return true;
  }
  function support(dt){
    crew.update(dt);
    // On first contact the commander gives the signal or opens fire.
    if(holdingFire&&(focus!==null||status.suppress>age||keys.has('Space'))){
      holdingFire=false;
      for(const s of team)s.holdingFire=false;
    }
    for(const s of team){
      s.ordered=status.suppress>age||focus===s.wall&&age<orderUntil;
      if(s.index<4&&s.pivot.visible&&!s.disabled)continue;
      if(s.hp>20&&s.pose==='aim'){
        const turn=s.heading-s.soldier.rotation.y;
        s.soldier.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*17));
      }
      if(holdingFire||s.hp<=20||s.patient||s.returning||s.index===4&&status.wave===5)continue;
      s.delay-=dt;if(s.delay>0)continue;
      const p=s.soldier.position,origin=p.clone();origin.y+=1.4;
      let victim,best=Infinity;
      for(const e of enemies){
        if(e.hp<=0)continue;
        const distance=e.root.position.distanceTo(p);
        const rank=distance-(age<orderUntil&&e.side===focus?75:0);
        const range=status.wave===2?(age<orderUntil&&focus===e.side?43:20):age<orderUntil?60:32;
        if(distance<range&&rank<best&&world.clearLine(origin,e.aimPoint(),0)){
          best=rank;victim=e;
        }
      }
      if(!victim){s.delay=.27;continue;}
      const aim=victim.aimPoint(),delta=aim.clone().sub(origin);
      s.heading=Math.atan2(delta.x,delta.z);
      s.elevation=THREE.MathUtils.clamp(-Math.atan2(delta.y,Math.hypot(delta.x,delta.z)),-.18,.29);
      s.kick=1;
      const directed=status.suppress>age||age<orderUntil&&victim.side===focus;
      s.delay=status.wave===5?.47:(directed?.46:status.wave===2?1.94:1.35)+.09*(s.index%4);
      fx.trace(origin.addScaledVector(delta.normalize(),.76),aim);
      sounds.turretGun(.17/(1+p.distanceTo(player)*.1),0);
      damageEnemy(victim,status.wave===5?19:directed?18:11,aim,null,p,false);
    }
  }
  function advanceBug(e,dt){
    const retreat=status.phase==='retreat';
    const p=e.root.position,boss=e.type==='boss',heavy=e.type==='large';
    e.flinch=Math.max(0,e.flinch-dt);
    const lean=e.lostLegs?(.11+.076*Math.sin(age*14+e.index)):0;
    e.root.rotation.z=lean+e.flinch*Math.sin(e.index+1)*1.23;
    if(e.burn>0){
      e.burn=Math.max(0,e.burn-dt);
      damageEnemy(e,25*dt,e.aimPoint(),null,null,!e.crewBurn);if(!e.hp)return;
    }
    if(e.rise>0){
      e.rise=Math.max(0,e.rise-dt);
      p.y=e.surface-e.depth*THREE.MathUtils.smoothstep(e.rise,0,e.duration);
      e.mixer?.update(dt);
      return;
    }
    if(e.stage==='dig'){
      if(e.dig>.94&&e.dig-dt<=.94)impact.erupt(p.clone().setY(fort.floor),1.55);
      e.dig-=dt;p.y=fort.floor-3.4*THREE.MathUtils.smoothstep(e.dig,0,.89);
      if(e.dig<=0){e.stage='yard';e.strikeUntil=state.time+.72;e.play('attack');state.blastShake=.46;}
      return;
    }
    const speed=(status.suppress>age?.54:1)*(e.flinch>.09?1:boss?3.2:heavy?4:4.5+e.index%4*.38)/(1+e.lostLegs*.31);
    e.cooldown-=dt;e.mixer?.update(dt);
    const hunter=e===reaver.actor;
    if(hunter&&reaver.breach(dt,status.wave>1,status.front))return;
    if(hunter&&!e.intercept&&status.wave===4&&status.saved[9]&&team[9].hp>20&&p.distanceTo(player)<8){
      e.intercept=true;e.cooldown=3;status.grace=state.time+3.6;status.slow=.62;
      comms.say('saved',4);toast('FINN PULLED YOU CLEAR');
      const dx=player.x-p.x,dz=player.z-p.z;
      const axis=Math.abs(player.x)>Math.abs(player.z)?'z':'x';
      if(player.y>fort.deck+1)player[axis]=THREE.MathUtils.clamp(player[axis]+Math.sign(axis==='x'?dx:dz)*2.1,-21,21);
      team[9].soldier.position.lerpVectors(p,player,.45);
      team[9].soldier.rotation.y=Math.atan2(-dx,-dz);
      crew.wound(team[9],80);
    }
    const walk=(x,y,z,v=speed)=>{
      const dx=x-p.x,dy=y-p.y,dz=z-p.z,dist=Math.hypot(dx,dy,dz),k=Math.min(1,v*dt/(dist||1));
      if(Math.hypot(dx,dz)>.03)e.root.rotation.y=Math.atan2(-dx,-dz);
      p.x+=dx*k;p.y+=dy*k;p.z+=dz*k;
      return k===1;
    };
    const lane=(offset,r,y,v)=>{const [x,z]=laneAt(e.side,offset,r);return walk(x,y,z,v);};
    if(retreat){
      const target=team.find(s=>s.hp>20&&p.distanceToSquared(s.soldier.position)<3);
      if(p.distanceTo(player)<2.65){
        if(e.cooldown<=0){hurt(6,p);e.cooldown=1.35;}
      }else if(target&&e.cooldown<=0){crew.wound(target,14,false,e.root.position);e.cooldown=1.6;}
      else walk(player.x,fort.deck,player.z,speed*1.05);
      return;
    }
    if(e.role==='siege'&&e.stage==='approach'&&e.cooldown<=0&&p.distanceTo(player)<52){
      const key=status.grid>0?'grid':status.gun>0?'gun':null;
      if(key){
        acid.launch(e,lines.point(key).clone().add(new V(0,.8,0)),19,key,16);
        e.cooldown=3.2;sounds.spit();e.strikeUntil=state.time+.58;
      }
    }
    if(e.type==='spitter'&&e.cooldown<=0&&p.distanceTo(player)>5&&p.distanceTo(player)<42&&world.clearLine(e.aimPoint(),player)){
      acid.launch(e,player,14);
      e.cooldown=4;e.strikeUntil=state.time+.48;sounds.spit();
    }
    if(e.stage==='approach'){
      const gate=e.side===1&&status.breach||e.side===0&&status.north;
      if(e.role==='ram'&&status.gate>0){
        const wall=lines.point('gate');
        if(walk(wall.x,fort.floor,wall.z,speed*2.35)){
          lines.hit('gate',status.wave===3?95:68);e.strikeUntil=state.time+.6;e.flinch=.5;
          e.role=null;e.offset=status.front?0:-8;
        }
        return;
      }
      if(status.wave===4&&e.side===2&&Math.abs(e.offset+8)<4&&status.gate&&p.z>22&&p.z<24){
        if(e.cooldown<=0){lines.hit('gate',14);e.cooldown=1.35;e.strikeUntil=state.time+.5;}
        return;
      }
      if(status.front&&!status.gate&&Math.abs(e.offset)<9){
        if(lane(0,19.6,fort.deck,speed*1.45))e.stage='wall';
        return;
      }
      if(gate||boss)e.offset=-8;
      if(lane(e.offset,22.4,fort.floor)){
        if(boss){
          if(status.gate>0){
            if(e.cooldown<=0){lines.hit('gate',58);e.cooldown=2.6;e.strikeUntil=state.time+.85;}
            if(status.gate)return;
          }
          objective.openNorth();
        }
        if(status.wave===1&&e.offset<-8)lines.hit('tower',26);
        if(status.front&&Math.abs(e.offset)<6)lines.hit('gate',16);
        if(status.gun&&lines.point('gun').distanceTo(p)<6)lines.hit('gun',15);
        e.stage=gate||boss?'tunnel':'climb';
      }
      else p.y=world.terrain.heightAt(p.x,p.z);
    }else if(e.stage==='tunnel'){
      if(lane(-8,16,fort.floor))e.stage='yard';
    }else if(e.stage==='climb'){
      e.root.rotation.x=Math.min(1.57,e.root.rotation.x+dt*4);
      if(lane(e.offset,22.4,fort.deck+.2,2.5))e.stage='crest';
    }else if(e.stage==='crest'){
      e.root.rotation.x=Math.max(0,e.root.rotation.x-dt*4);
      if(lane(e.offset,20,fort.deck)){e.stage='wall';e.root.rotation.x=0;}
    }else{
      const relay=wave&&status.wave===5&&(boss||e.index%3===1);
      // During evacuation, steer the pursuit around the hull to the open stern.
      if(status.phase==='boarding'&&e.stage==='yard'&&p.z<5&&Math.abs(p.x)<4){
        walk(p.x<0?-4:4,fort.floor,5.5);
        return;
      }
      const nearby=team.find(s=>s.hp>20&&s!==combat.mounted&&p.distanceToSquared(s.soldier.position)<4);
      if(nearby&&e.cooldown<=0){
        crew.wound(nearby,heavy||boss?45:24,false,e.root.position);
        e.cooldown=1.4;e.strikeUntil=state.time+.46;
      }
      if(!relay&&e.stage==='wall'&&(hunter||e.type==='small'&&e.index%3===0)){
        const isolated=team.find(s=>s.hp>20&&s!==combat.mounted&&s.soldier.position.distanceTo(p)<(hunter?17:11)&&Math.abs(s.soldier.position.y-p.y)<1&&
          !team.some(b=>b!==s&&b.hp>20&&b.soldier.position.distanceTo(s.soldier.position)<6));
        if(isolated){
          const dest=isolated.soldier.position;
          if(p.distanceTo(dest)>1.2)walk(dest.x,dest.y,dest.z);
          else if(e.cooldown<=0){e.cooldown=1.45;e.strikeUntil=state.time+.44;}
          return;
        }
      }
      const dx=player.x-p.x,dz=player.z-p.z,d=Math.hypot(dx,dz);
      if(!relay&&d<(boss?3.7:hunter?2.93:1.55)&&Math.abs(player.y-1.72-p.y)<1.8){
        if(e.cooldown<=0){hurt(boss?12:hunter?10:heavy?8:4,p);e.cooldown=1.65;e.strikeUntil=state.time+.5;}
        return;
      }
      // A breach follows the player's elevation. Opposite walls connect via the corners.
      const goal=relay?fort.intel:player;
      const high=!relay&&player.y>fort.deck+1,side=Math.abs(goal.x)>Math.abs(goal.z)?(goal.x>0?1:3):(goal.z>0?2:0);
      if(relay&&e.stage==='yard'){
        if(p.distanceTo(goal)>1.85)walk(goal.x,fort.floor,goal.z);
        else if(e.cooldown<=0){objective.drain(boss?9:4);e.cooldown=2.1;e.strikeUntil=state.time+.5;}
        return;
      }
      if(status.front){
        if(Math.abs(p.x)>3.6&&player.z>status.front+2.4)walk(0,fort.deck,status.front);
        else walk(player.x,fort.deck,player.z);
        return;
      }
      const gap=(side-e.side+4)%4;
      if(e.stage==='wall'&&high&&gap){
        const dir=gap===3?-1:1;
        if(lane(dir*20,20,fort.deck))e.side=(e.side+dir+4)%4;
      }else if(e.stage==='wall'&&!high){
        if(lane(0,18,fort.deck))e.stage='ramp';
      }else if(e.stage==='ramp'){
        if(lane(0,8,fort.floor))e.stage='yard';
      }else if(e.stage==='yard'&&player.y>fort.floor+2){
        e.side=side;if(lane(0,8,fort.floor))e.stage='ascent';
      }else if(e.stage==='ascent'){
        if(lane(0,19,fort.deck))e.stage='wall';
      }else walk(player.x,player.y-1.72,player.z,speed*.84);
    }
  }
  function acidContact({position:p,station,age:flight,duration},blocked){
    if(station&&(blocked||flight>=duration)){
      if(p.distanceTo(lines.point(station))<3)lines.hit(station,32);
      objective.field.spill(p);return true;
    }
    const hit=p.distanceToSquared(player)<.86;
    if(hit){hurt(5,p);state.slime=.6;}
    if(hit||blocked)objective.field.spill(p);
    return hit||blocked;
  }
  function pursue(){
    wave=null;spawned=age=progress=readyAt=orderUntil=0;healing=focus=null;
    crew.start();
  }
  function pursuit(dt){
    status.age=age;
    const due=Math.ceil(age*1.31)+4;
    while(spawned<due){
      const n=spawned,e=spawn(0,n%6===4?'medium':'small',n);
      e.root.position.set((n*17%7)-3,fort.deck,Math.max(status.front+2,player.z-12-n%5));
      e.stage='chase';e.cooldown=.45;
    }
    for(const s of team){
      if(!s.hp)continue;
      const p=s.soldier.position;
      if(s.hp===20&&age-s.downAt<6)continue;
      if(s.hp===20)crew.aid(s,false);
      const cover=status.suppress>age||status.order!=='FALL BACK'&&s.index%4===2;
      if(p.z>=status.front+35){
        const side=s.index%2?1:-1;
        const x=side*(4+Math.floor(s.index/2)*1.52);
        p.x+=THREE.MathUtils.clamp(x-p.x,-4*dt,4*dt);
        if(s.rifle)s.rifle.visible=true;
      }
      const regroup=status.order==='ON ME'&&status.commandAt>age;
      if(regroup)p.x+=THREE.MathUtils.clamp(THREE.MathUtils.clamp(player.x+(s.index%5-2)*1.25,-3.3,3.3)-p.x,-dt*3,dt*3);
      const defend=regroup?p.z>=player.z-2:cover&&p.z>player.z-3&&age<14;
      const end=status.front+37-(s.index%3)*.68;
      if(p.z<end&&!defend){
        const pace=status.order==='FALL BACK'?5.8:3.35+(s.index%4)*.34;
        p.z=Math.min(end,p.z+dt*pace);
        s.soldier.rotation.y=0;animate(s,'run');
        if(status.wave===1&&s.index===7&&!status.roadHit&&p.z>=status.front+16){
          status.roadHit=true;crew.wound(s,90,true);comms.say('road',4);
        }
      }else{
        animate(s,'aim');s.soldier.rotation.y=Math.PI;
        if((s.delay-=dt)>0)continue;
        const victim=enemies.find(e=>e.hp>0&&e.root.position.z<p.z&&e.root.position.distanceTo(p)<26);
        if(victim){
          const point=victim.aimPoint(),origin=p.clone().add(new V(0,1.44,0));
          fx.trace(origin,point);damageEnemy(victim,14,point,null,origin,false);
          s.delay=cover?.42:1.86;s.kick=1;sounds.turretGun(.09,0);
        }
      }
    }
    comms.update(1,0);
  }
  function update(dt){
    age+=dt;
    if(wave){
      hades.update(dt);
      objective.update(dt);lines.update();
      if(status.wave===3&&status.age>=36&&status.gate&&!status.sealed)lines.hit('gate',200);
      if(status.wave===1&&status.tower&&age>5&&Math.floor(age)!==Math.floor(age-dt)){
        const target=enemies.find(e=>e.hp>0&&e.root.position.x<0);
        if(target){fx.trace(lines.point('tower').add(new V(0,6,0)),target.aimPoint());damageEnemy(target,15,target.aimPoint(),null,null,false);}
      }
      if(state.mode!=='playing')return false;
      const batch=[0,6,9,7,7,5][status.wave];
      const due=Math.min(wave.count,Math.ceil(age*wave.count/wave.duration/batch)*batch);
      if(status.wave===4&&age>=35&&age-dt<35&&!enemies.includes(reaver.actor)&&!hades.trapped.includes(reaver.actor))spawn(2,'reaver',spawned,43);
      while(spawned<due){
        const n=spawned,side=wave.sides[(n+Math.floor(n/batch))%wave.sides.length];
        // The first scout leads the northern rush. Later Reavers break
        // through the south wall and join the Behemoth's second push.
        if(((status.wave===1||status.wave===4)&&n===0)||(status.wave===5&&n===30)){
          spawn(side,'reaver',n,41);continue;
        }
        const role=status.wave===5&&n===0?'titan':status.wave>=2&&n%33===12?'siege':
          status.wave===2&&n%36===18||status.wave===3&&n===14||status.wave===4&&n%42===15?'ram':status.wave>=3&&n%38===24?'carrier':null;
        if(role==='siege'&&n===12&&status.wave===2)comms.say('acid',2);
        const type=role==='ram'||role==='carrier'?'large':role==='siege'?'spitter':role==='titan'?'boss':status.wave>=3&&n%29===21&&age>40?'worm':status.wave>=4&&n%17===7?'large':
          status.wave>=3&&n%13===6?'spitter':n%5===3?'medium':'small';
        // Close groups alternate between the two ends of Foundry.
        const flank=status.wave===2&&age>16&&n%9<4;
        spawn(role==='ram'&&status.wave>=3?status.wave-2:side,type,n,(flank&&!role?25:46)+n%5,role);
      }
      for(const e of enemies){
        if(e.type!=='small'&&e.type!=='medium')continue;
        e.guard=enemies.find(b=>b.type==='large'&&b.hp>0&&b.armor.integrity>0&&
          b.root.position.distanceToSquared(e.root.position)<64);
      }
      support(dt);
    }else if(status.phase==='retreat'){pursuit(dt);}
    else{
      while(spawned<Math.min(140,32+age*4)){
        const n=spawned;spawn(n%4,'small',n,24+n%5);
        const e=enemies.at(-1);
        if(n<26||n%3===0){
          // Two fans close on the ramp. Leave a narrow lane for the sprint.
          e.stage='yard';
          e.root.position.set((n%2?-1:1)*(9+n%7),fort.floor,-9+(n*7)%24);
        }
      }
    }
    for(let i=enemies.length-1;i>=0;i--){
      const e=enemies[i];if(e.hp>0)advanceBug(e,dt);
      if(e.flexing)poseBrood(e,state.time);
      if(e===reaver.actor)reaver.update(dt);else voices.update(e);
      if(e.burn>0)impact.burn(e,dt);
      if(e.hp<=0){
        if(e.role==='carrier'){
          for(let k=-1;k<=1;k++){
            const child=spawn(e.side,'small',e.index+200+k,30,'hatch');spawned--;
            child.root.position.copy(e.root.position);child.root.position.x+=k*.72;
            child.stage=e.stage;child.offset=e.offset+k;child.rise=0;
          }
        }
        enemies.splice(i,1);recycle(e);
      }
    }
    if(status.wave===5)holdContact(team[4],state.time);
    // Sample once, after the squad has moved and the turrets have turned.
    for(const s of team){
      if(!s.soldier.visible)continue;
      s.suit.restore();s.mixer.update(dt);
      s.ready(dt,{station:s.index<4&&s.pivot.visible&&!s.disabled&&!s.route});
    }
    acid.update(dt,acidContact);
    impact.update(dt);blood.update(dt);
    close(enemies,player,state.time,dt);
    swarm.draw(hades.trapped.length?enemies.concat(hades.trapped):enemies,state.time);
    for(const s of team){
      s.bar.visible=s.hp>0&&s.hp<100&&s!==combat.mounted&&(status.phase!=='retreat'||s.hp===20);
      if(!s.bar.visible)continue;
      s.bar.position.copy(s.soldier.position);s.bar.position.y+=2.15;
      s.bar.material.color.setHex(s.hp<=20?0xff6455:0xffbc50);s.bar.scale.x=.4+s.hp*.009;
    }
    if(wave)depot.announce(team,objective.radioGap);
    if(wave)hades.announce(comms,team,objective.radioGap);
    if(wave)comms.update(enemies.length>9||state.damage>.1||status.lossUntil>state.time?1:0,
      team.filter(s=>!s.hp).length,status.wave===5&&status.seconds<8);
    return wave&&objective.complete;
  }
  function clear(){
    objective.clear();impact.clear();blood.clear();voices.clear();
    hades.reset();
    for(const e of enemies.splice(0))recycle(e);
    close([],player,state.time,0);swarm.draw([],state.time);
    acid.clear();
    for(const p of g.grenadeSystem.projectiles.splice(0)){scene.remove(p.mesh);p.glow.material.dispose();}
    for(const s of team)s.bar.visible=false;
    if(combat.mounted)combat.toggle();
  }
  return {start,update,clear,hades,pursue,draw:t=>{close(enemies,player,t,0);swarm.draw(enemies,t);},command:crew.command,warmup:acid.warmup,voices,blood,breakLeg:impact.breakLeg,order,treat,wound:crew.wound,rescue:crew.rescue,shatter:objective.field.shatter,get age(){return age;},
    get remaining(){return (wave?.count??0)-spawned+enemies.length;},
    get orders(){return age<orderUntil?sides[focus]+' · '+Math.ceil(orderUntil-age)+'s':age<readyAt?'REGROUP · '+Math.ceil(readyAt-age)+'s':'Q · FOCUS FIRE';},
    hint(){const s=wounded();return (wave&&objective.hint())||(s?'HOLD H · HELP '+s.name.toUpperCase()+' '+Math.floor(progress*80)+'%':lines.hint());}};
}
