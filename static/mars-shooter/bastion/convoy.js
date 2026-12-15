// Recovery 07. The flight, walk, rescue and chase share the Atlas canyon.
// The chase uses the rear gun's local traverse. Park owns the driving line.
import * as T from 'three';
import {heavyMG,turretEffects} from '../turret-fx.js';
import {pursuit} from './pursuit.js';
import {roadhog} from './roadhog.js';
import {crosswind} from './crosswind.js';
import {takes} from './takes.js';

const V=T.Vector3,{sin,cos,PI,atan2}=Math,{clamp,smoothstep:smooth}=T.MathUtils;
const angle=a=>atan2(sin(a),cos(a));
const azimuth=(from,to)=>atan2(from.x-to.x,from.z-to.z);
const flare=new V(0,0,-136),landing=new V(0,0,-194);
const packs=[[.5,8,0],[4.3,9,-1],[8,10,1],[11.7,12,0],[15.4,12,1],[19.1,14,-1],[22.8,16,0],[26.5,19,0]];
const ambush=[[5,-6], [18,7], [29,-5], [40,6], [44,-4]];
const walkKeys=['KeyW','KeyS','ArrowUp','ArrowDown','ShiftLeft','ShiftRight'];
const steer=['ArrowLeft','ArrowRight','KeyA','KeyD','Space'];
export function convoy(g,field,site,audio,bank,team,bugs,voices,shot,change,fail){
  const {camera,keys,state,sounds}=g;
  const root=new T.Group();field.scene.add(root);root.visible=false;
  const apc=roadhog(g,root,team[7]),truck=apc.root.position;
  const effects=turretEffects(root,()=>0,field.muzzle);
  const station={muzzle:apc.muzzle,pivot:apc.cradle,spacing:.347};
  const dust=crosswind(g,field,root);
  const rifle=g.actors.gun.clone();root.add(rifle);
  rifle.getObjectByName('UnderbarrelGrenadeLauncher').visible=false;
  const ui=document.createElement('section');ui.id='dustHud';ui.hidden=true;
  ui.innerHTML='<div class="atlasOrders"><b></b><div></div><p></p></div><div class="atlasMachines"><div></div><em></em></div>'+
    '<div class="atlasKeys"></div><div class="atlasAim"></div><div class="trail"></div><div class="inbound"></div>';
  document.getElementById('film').append(ui);
  const $=s=>ui.querySelector(s),p=new V(),start=new V(),end=new V(),aim=new V();
  let mode='',hp,yaw,hit,kick,feed,rounds,shotAt,ouch,steps,spawned,pack,lock,drive,banked,flinch;
  const boss=pursuit(g,root,field,audio,ui);
  const duel=()=>mode==='leviathan';
  const ride=()=>mode==='convoy'||duel();
  let sight;
  const live=()=>ride()||mode==='storm';
  function enter(name){
    mode=name;effects.reset();sight=null;audio.stopMonster();
    if(name!=='wreck')boss.reset();
    boss.bug.root.visible=['loom','leviathan','wreck'].includes(mode);keys.clear();audio.quiet();voices.clear();
    document.body.classList.toggle('piloting',live());ui.hidden=!live();
    document.getElementById('slate').style.opacity=0;
    root.visible=true;rifle.visible=name==='storm';apc.root.visible=!rifle.visible;
    hp=100;shotAt=steps=feed=kick=hit=ouch=pack=spawned=flinch=0;
    banked=-.11;rounds=ride()?heavyMG.belt:32;lock=null;drive=0;yaw=ride()?0:PI;
    bugs.length=0;field.clear();site.show(true);site.beast.root.visible=false;
    tiltWrecks();
    if(name==='storm'){
      p.copy(landing);audio.score('empty-post',.51);
      $('b').textContent='03   /   DOWNWIND';
      $('.atlasKeys').innerHTML='<span><b>W S</b> Walk</span><span><b>← →</b> Turn</span><span><b>Shift</b> Sprint</span><span><b>Space</b> Fire</span>';
    }
    if(ride()){
      truck.set(5,0,-132);apc.root.rotation.y=0;apc.mount.rotation.y=0;
      if(duel()){
        // Leave room for the chase rhythm under sustained bursts.
        g.mix.trimEffects(.62);
        audio.score('leviathan',1,.045);
      }
      else{audio.score('shellshock',.82);audio.fx('roar');}
      $('b').textContent='07   /   REAR GUARD';
      $('.atlasKeys').innerHTML='<span><b>← →</b> Traverse</span><span><b>Space</b> Fire</span>';
    }
    if(name==='loom'){
      audio.silence();audio.say('scatter',0);
      for(let i=0;i<14;i++)spawn(0,0,false,0);
    }
    if(name==='wreck'){
      g.mix.trimEffects(1);
      audio.silence();audio.fx('deathCry');audio.fx('break');
    }
  }
  function hide(){
    if(duel())g.mix.trimEffects(1);
    for(const n of site.nodes)n.tower.rotation.set(n.tower.rotation.x,0,0,'XYZ');
    mode='';audio.stopMonster();boss.reset();effects.reset();root.visible=false;ui.hidden=true;dust.clear();audio.road(0,0);
    document.body.classList.remove('piloting');
  }
  function prime(view,draw){
    root.visible=true;truck.set(0,0,-135);apc.move(0,0,1);dust.trail(0,true);dust.blow(1,.82);
    view.position.set(5,3,-125);view.lookAt(0,1,-135);rifle.position.set(1,1,-129);
    boss.bug.root.visible=true;boss.bug.root.position.set(0,0,-143);boss.bug.move(0,0,{part:'mouth'});
    effects.shot(station,new V(0,0,-144));effects.update(.02);
    draw();boss.reset();effects.reset();root.visible=false;dust.clear();
  }
  function tiltWrecks(){
    // Turn the fallen crossbars away from the landing and driving corridor.
    for(const n of site.nodes){
      n.broken=true;n.tower.rotation.order='YXZ';
      n.tower.rotation.y=(Math.sign(n.pos.x)||-1)*PI/2;
    }
  }
  function flight(t,seat){
    tiltWrecks();
    root.visible=true;apc.root.visible=rifle.visible=false;
    const u=smooth(t,26,33.5);
    field.key.target.position.copy(seat);field.key.position.copy(seat).add(new V(-15,23,-47));
    dust.blow(t,u);dust.trail(t,true);audio.road(u*.82,0);
  }
  function spawn(x,z,large,lane){
    const e=field.swarm.make(large?'medium':'small',spawned++);
    Object.assign(e,{active:true,nextCry:0,hp:large?60:30,speed:large?4.6:5.36,lane,rise:.46});
    e.root.position.set(x,-1.3,z);bugs.push(e);field.footfall(e.root.position,.79);
  }
  function waves(t){
    if(!ride()){
      while(spawned<ambush.length&&p.z-landing.z>=ambush[spawned][0]){
        const [dz,x]=ambush[spawned];spawn(x,landing.z+dz+9,spawned===3,0);
      }
      return;
    }
    if(pack>=packs.length||t<packs[pack][0])return;
    const [,count,side]=packs[pack++];
    for(let j=0;j<count;j++){
      const lane=side?side*(.48+.42*j/count):2*j/(count-1)-1;
      spawn(truck.x+lane*16,truck.z-19-8*Math.abs(sin(j*8)),j===count-1||j===3&&count>7,lane);
    }
  }
  function moveBugs(t,dt,dz){
    for(const e of bugs){
      const v=e.root.position;
      if(e.rise>0){e.rise=Math.max(0,e.rise-dt);v.y=-1.3*(e.rise/.46)**2;}
      const gap=p.z-v.z;
      if(ride()){
        const behind=Math.max(4.55,gap-dz-e.speed*dt*(.76+.19*(e.index%3)));
        v.z=p.z-behind;
        v.x=T.MathUtils.damp(v.x,p.x+e.lane*(1.94+.42*behind)+.52*sin(t*4+e.index),3.2,dt);
        if(behind<=4.6)v.y=1.1*Math.max(0,sin(t*5+e.index));
      }else{
        const d=v.distanceTo(p);
        if(d>1.54)v.lerp(p,Math.min(1,dt*e.speed*.71/d));
      }
      e.root.rotation.y=azimuth(v,p);
      const close=ride()?p.z-v.z<4.9:p.distanceTo(v)<1.85;
      if(close&&t>=ouch){
        hp=Math.max(0,hp-(ride()?6:12));ouch=t+(ride()?.49:.85);hit=1;
        if(ride())audio.fx('hit');else sounds.hurt();
      }
    }
  }
  function target(){
    lock=null;let best=Infinity;
    for(const e of bugs){
      const v=e.root.position,dist=v.distanceTo(p),error=Math.abs(angle(azimuth(p,v)-yaw));
      if(e.rise>.23||dist>(ride()?37:17)||error>(ride()?.104:.139)+.66/dist)continue;
      const weight=dist+33*error;
      if(weight<best){best=weight;lock=e;}
    }
  }
  function fire(t,dt){
    const car=ride();
    kick=Math.max(0,kick-dt/(car?.13:.11));flinch=Math.max(0,flinch-dt*7);
    if(car)effects.update(dt);
    if(feed>0){
      feed=Math.max(0,feed-dt);if(!feed)rounds=car?heavyMG.belt:32;
    }else if(keys.has('Space')){
      // Match the fort's sustained cadence across frame rates, even on a slow frame.
      shotAt=Math.max(t-dt,shotAt);
      while(rounds&&t>=shotAt){
        kick=1;rounds--;state.shots++;
        shotAt+=car?heavyMG.interval:.1;
        end.copy(lock?lock.aimPoint():aim);
        if(duel()&&boss.fire(sight.lock,end)){state.hits++;flinch=1;}
        if(car){
          effects.shot(station,end);heavyMG.sound(sounds,station.muzzle);
        }else sounds.shot();
        if(lock){
          const e=lock;e.hp-=car?heavyMG.damage:15;state.hits++;flinch=1;
          if(e.hp<=0){
            voices.update(e,p,t);field.blood.burst(e);state.kills++;
            bugs.splice(bugs.indexOf(e),1);e.root.visible=false;
            target();
          }
        }
      }
      if(!rounds){feed=car?1.24:1.74;sounds.reload();}
    }
    if(!car&&kick>.41){
      rifle.getObjectByName('Muzzle').getWorldPosition(start);
      field.muzzle.position.copy(start);field.muzzle.intensity=kick*5;
      field.rod(start,start.clone().lerp(end,.41/Math.max(1,start.distanceTo(end))),.083*kick,field.hot);
      field.rod(start.clone().lerp(end,.09),end,.016,field.hot);
    }
    for(const e of bugs)voices.update(e,p,t);
  }
  function steering(dt){
    const turn=Number(keys.has('ArrowLeft')||ride()&&keys.has('KeyA'))-Number(keys.has('ArrowRight')||ride()&&keys.has('KeyD'));
    yaw+=dt*turn*(duel()?1.19:ride()?1.53:2.12);
    if(ride())yaw=clamp(yaw,duel()?-.81:-1.25,duel()?.81:1.25);
    else{
      const walk=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
      const side=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
      const stride=(keys.has('ShiftLeft')||keys.has('ShiftRight')?4.89:3.4)*dt/Math.max(1,Math.hypot(walk,side));
      p.x=clamp(p.x+stride*(-sin(yaw)*walk+cos(yaw)*side),-9,9);
      p.z=clamp(p.z+stride*(-cos(yaw)*walk-sin(yaw)*side),-199,-131);
      if(walk||side){
        const last=steps;steps+=stride;
        if(Math.floor(last/1.64)!==Math.floor(steps/1.64))audio.fx('step');
      }
    }
  }
  function viewpoint(t,dt){
    const car=ride(),depth=duel()?sight.distance:lock?lock.root.position.distanceTo(p):car?18:12;
    const pitch=atan2((duel()?sight.point.y:lock?lock.aimPoint().y:.55)-(duel()?3.52:car?3.38:1.66),Math.max(duel()?2:car?5:2.4,depth));
    const bob=car?.044*sin(t*16):.041*sin(steps*3.83);
    banked=T.MathUtils.damp(banked,pitch,duel()?17:9,dt);
    camera.position.copy(p);camera.position.y=(car?3.52:1.69)+bob;
    const shake=car?kick*heavyMG.shake+(duel()?boss.shake:0):0;
    camera.rotation.set(banked+.013*kick+.022*hit*sin(t*55)+sin(t*57)*shake*.035,yaw+sin(t*43)*shake*.025,.012*sin(steps*1.91+t)+hit*.039,'YXZ');
    camera.fov=duel()?65:car?72:71;camera.updateProjectionMatrix();
    aim.set(0,0,duel()?-38:-depth).applyQuaternion(camera.quaternion).add(camera.position);
    if(car){
      apc.mount.rotation.y=yaw-apc.root.rotation.y;
      apc.cradle.rotation.x=clamp(pitch+(duel()?.71/depth:.052),-.41,duel()?.52:.07);apc.cradle.position.z=-.36+.13*.78*kick;
    }else{
      g.actors.update({mag:rounds}); // The cloned prop shares the ammo display texture.
      const dip=sin(feed/1.74*PI);
      rifle.position.set(.23,-.32+.017*sin(steps*3.84)-.14*dip,-.732+.071*kick);
      rifle.position.applyQuaternion(camera.quaternion).add(camera.position);
      rifle.quaternion.copy(camera.quaternion);rifle.rotateY(.158+dip*.61);rifle.rotateX(kick*.066);
    }
  }
  function hud(){
    const car=ride(),left=car?Math.ceil(150-drive):Math.ceil(p.distanceTo(flare));
    const toward=angle(azimuth(p,flare)-yaw),arrow=d=>Math.abs(d)<.16?'':d>0?'◀  ':'▶  ';
    $('.atlasOrders div').textContent=car?(left?'Keep them off Park':'Clear the gate'):
      (left>4?'Follow the flares':bugs.length?'Clear the pickup zone':'Reach the last flare');
    $('.atlasOrders p').textContent=car?'BASTION   /   '+left+' M    ·    '+bugs.length+' IN PURSUIT':
      arrow(toward)+'PICKUP   /   '+left+' M';
    if(duel()){
      $('.atlasOrders div').textContent='Leviathan';
      $('.atlasOrders p').textContent=left?'BASTION   /   '+left+' M':'HOLD THE GATE';
    }
    $('.atlasMachines div').textContent=(car?'HULL ':'SUIT ')+hp+'%   /   '+(feed?'RELOADING':rounds+(car?'  ·  BELT':'  ·  MAG'));
    $('.atlasMachines em').style.width=hp+'%';
    $('.atlasMachines').style.setProperty('--c',hp<34?'#ff613d':'#99edff');
    $('.atlasAim').style.color=flinch?'#ff6726':lock||sight?.lock?'#ffe279':'#fff';
    ui.style.boxShadow=hit?'inset 0 0 10vw rgba(224,49,8,'+hit+')':'none';
    const mark=$('.trail');mark.hidden=car||Math.abs(toward)>1||left<4;
    if(!mark.hidden){
      const v=flare.clone().setY(1.1).project(camera);
      mark.style.left=clamp(50+50*v.x,5,95)+'%';mark.style.top=clamp(50-50*v.y,24,76)+'%';
    }
    let danger=Infinity,warning='';
    for(const e of bugs){
      const v=e.root.position,d=v.distanceTo(p),delta=angle(azimuth(p,v)-yaw);
      if(d>=danger||Math.abs(delta)<.4)continue;
      danger=d;warning=arrow(delta)+(car?'FLANK':'CONTACT');
    }
    $('.inbound').textContent=warning;
  }
  function wake(t){
    for(const s of [-1,1])field.smoke(truck.clone().add(new V(1.58*s,.04,-2.68)),t+s,.63,0x995234,5);
  }
  function pickup(t){
    // A single braking U-turn, then climb up past Park to the rear station.
    const u=smooth(t,1.91,4.48),a=PI*(1-u),reach=smooth(t,4.5,5.65);
    truck.set(5*cos(a),0,-132-5*sin(a)+21*(1-smooth(t,0,1.91)));
    apc.root.rotation.y=a;apc.move(t,21*smooth(t,0,1.91)+u*PI*5,smooth(t,.51,1.57)*(1-smooth(t,6.56,7.61)),reach);
    if(t<4.6)wake(t);
    if(t<2.16)shot([1.65,1.14,-141.84],[truck.x,1.57,truck.z],37,.047*sin(t*6));
    else if(t<4.55)shot([-4.4,1.19,-146.5],[truck.x,1.67,truck.z],46,-.068);
    else if(t<6.77){
      if(!spawned){
        const [speaker,words,offset,len]=takes.ack7;
        audio.say('park',t,[0,speaker,words,offset,len],bank);spawned=1;
      }
      shot([2.89,1.77+reach*.71,-127.2-reach*1.13],[4.48,2.86,-130.5],44,-.079);
    }else{
      const climb=smooth(t,6.77,8.55);
      shot([2.63+2.37*smooth(climb,.44,1),2.37+1.15*smooth(climb,0,.53)+.32*sin(PI*climb),-131.26-climb*1.47],[5,2.46,-133-12*climb],67,.13*(1-climb));
    }
  }
  function update(t,dt){
    if(mode==='pickup'&&t>=8.6){change('convoy');return;}
    if(mode==='loom'&&t>=7){change('leviathan');return;}
    if(mode==='wreck'&&t>=9.1){change('returning');return;}
    const car=ride();
    if(live()){
      steering(dt);
      const old=drive;
      if(car){
        drive=duel()?Math.min(150,89+t*1.31):Math.min(80,t*2.65+1.21*sin(t*.71));
        truck.set(5*(1-smooth(drive,0,67))+sin(drive*.074)*2.17,0,drive-132);
        apc.root.rotation.y=.13*cos(drive*.074);apc.move(t,drive,0);
        p.copy(truck);p.z-=.73;wake(t);
      }
      hit=Math.max(0,hit-dt*1.79);
      if(duel()){
        const damage=boss.position(t,dt,p);
        if(damage){hp=Math.max(0,hp-damage);hit=1;}
        if(!hp){fail(damage===100?'The chest sealed shut. Keep firing at the heart before the five seconds run out.':'The Leviathan tore through the hull. Aim at the cyan rings before they expire.');return;}
        sight=boss.aim(p,yaw);
      }else{waves(t);moveBugs(t,dt,drive-old);}
      if(!hp){fail(car?'Park lost the carrier. Sweep both flanks before they reach the rear deck.':'The storm took you. Follow the amber flares and watch the edges of the trail.');return;}
      target();viewpoint(t,dt);fire(t,dt);hud();
      if(duel()){
        boss.hud(dt);
        if(boss.killed){state.kills++;change('wreck');return;}
      }else if(car&&drive>=80&&!bugs.length){change('loom');return;}
      if(!car&&p.distanceTo(flare)<4&&!bugs.length){change('pickup');return;}
    }else if(mode==='pickup')pickup(t);
    else{
      const reveal=mode==='loom';
      drive=reveal?80+9*t/7:150+14.5*smooth(t,0,4.17);
      truck.set(reveal?2.17*sin(drive*.074):0,0,drive-132);
      apc.root.rotation.y=apc.mount.rotation.y=apc.cradle.rotation.x=0;
      apc.move(t,drive,0);if(t<4.3||reveal)wake(t);
      if(reveal){
        for(const [i,e] of bugs.entries()){
          const d=i%2?1:-1;
          e.root.position.set(d*(i*.42+t*t*2.71),0,truck.z-9-.88*i+2*t);
          e.root.rotation.y=-d*smooth(t,0,1.5)*PI/2;
        }
        boss.reveal(t,dt,truck,shot);
      }else boss.wreck(t,dt,truck,shot);
    }
    const strength=mode==='storm'?.84+.14*sin(t*1.67):mode==='pickup'?.72-.49*smooth(t,0,5):duel()?.012:car?.21-.16*smooth(t,0,9):.04;
    const motor=car?.74+.19*sin(t*2.19):mode==='pickup'?.96-.58*smooth(t,2,4.51):mode==='loom'?.64:mode==='wreck'?.77*(1-smooth(t,3,5)):0;
    audio.road(strength,motor);
    site.draw(t,live()?p:truck,mode==='wreck'?smooth(t,.06,1.83)*(1-smooth(t,4.42,5.71)):0,true);
    dust.blow(t,strength);dust.trail(t,mode==='storm'||mode==='pickup');
  }
  return {enter,hide,prime,flight,update,get live(){return live();},get active(){return !!mode;},
    input(code){
      if(live()){
        if(steer.includes(code)||!ride()&&walkKeys.includes(code))keys.add(code);
      }else if(code==='Enter')change(mode==='pickup'?'convoy':mode==='loom'?'leviathan':'returning');
    },
    get tip(){return duel()?'Turn with ← → or A/D. Hold Space on the cyan ring before it closes. Break both eye rings during a charge.':ride()?'Park drives. Turn with ← → or A/D. Hold Space to fire. Clear every pursuer before entering the fort.':
      'W/S to walk, A/D to strafe, ← → to turn, Shift to sprint, Space to fire. Follow the amber flares to Park.';},
    get report(){return {leg:mode,x:p.x,z:p.z,hp,yaw,drive,rounds,spawned,
      targets:bugs.map(e=>[e.root.position.x,e.root.position.z]),goal:flare.toArray(),...(duel()?boss.report:{})};}};
}
