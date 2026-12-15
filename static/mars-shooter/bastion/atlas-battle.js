import {expedition} from './expedition.js';
import * as T from 'three';
const V=T.Vector3,{sin,cos,atan2,PI}=Math;
const clamp=T.MathUtils.clamp;
const angle=a=>atan2(sin(a),cos(a));
const position=m=>m.root.position;
const dist=(a,b)=>position(a).distanceTo(position(b));
const forward=y=>new V(-sin(y),0,-cos(y));
const heading=(a,b)=>atan2(a.x-b.x,a.z-b.z);

const radius=18,cycle=39;
const attacks=[60,94,128],deadline=24;
// Height, bearing and distance from Destroyer's spine for each pair.
const holds=[[1.15,.49,1.42],[2.36,.49,1.42],[3.62,.49,1.42],[2.1,1.24,1.91],[3.47,.92,1.91]];
export const controls=`W/S move · A/D strafe · ← → turn · Hold Space to fire forward · Walk over bugs to crush them · 5 Thunderclap · Clear all bugs within ${radius} m`;

// The crossing, rescues and Colossus are live objectives. The rout starts only
// once the player has won all three and held the final breach.
export function atlasBattle(g,field,audio,frames,runners,giants,bugs,fail,win,voices,site){
  const [me,reed]=frames,p=position(me),r=position(reed),{keys,state}=g;
  const {fx,say,score}=audio;
  const ui=document.createElement('section');ui.id='atlasHud';ui.hidden=true;
  document.getElementById('film').append(ui);
  ui.innerHTML='<div class="atlasOrders"><b></b><div></div><p></p></div><canvas width="162" height="162"></canvas>'+
    '<div class="atlasMachines"></div><div class="atlasKeys"></div><i></i><div class="atlasAim"></div><div class="atlasBeacon" hidden></div>';
  const $=s=>ui.querySelector(s),radar=$('canvas').getContext('2d');
  const fwd=new V(),right=new V(),velocity=new V();
  let t,serial,spawnAt,road,rescue,boss,reinforce,reedShot,reedBurst;
  let discharge,recharge,rescued,shock,hit,damageAt,helpAt,completed,roarAt;
  let beamY,beamDepth,firing,contact,steps,crushed;
  let leg;
  const route=expedition(site,field,audio,frames,bugs,spawn,giant,hurt,wound,win,fail);
  function start(stage){
    leg=stage;site.show(!!leg);
    for(const m of giants)m.root.visible=false;
    ui.hidden=false;document.body.classList.add('piloting');
    keys.clear();bugs.length=0;
    t=serial=spawnAt=reedShot=rescued=recharge=shock=hit=damageAt=steps=crushed=0;
    discharge=null;reedBurst=-1;rescue=0;boss=null;reinforce=roarAt=0;beamY=.72;beamDepth=9;
    completed=firing=contact=false;road=100;velocity.setScalar(0);
    p.set(-3,0,12);r.set(9,0,3);
    for(const [i,m] of frames.entries()){
      m.root.rotation.set(0,i?.45:0,0);m.hp=100;m.span=9;m.canopy.rotation.x=0;
      m.seat.position.set(0,.524,-.858);m.pilot.seat(0);m.move(0,0);
    }
    runners.forEach(s=>s.root.visible=false);
    audio.quiet();
    if(leg){
      route.start(leg);
      document.getElementById('distance').textContent='INTO THE SWARM  /  ATLAS 02';
      return;
    }
    for(const o of field.obstacles)o.visible=true;
    for(let j=0;j<54;j++)spawn((j%9-4)*3.44+sin(j),-1-Math.floor(j/9)*5-j%3);
    score('crossfire');
    document.getElementById('distance').textContent='FOUNDRY  /  ATLAS 01';
  }
  function spawn(x,z,climber=false){
    const j=serial++,e=field.swarm.make(j%5===0&&!climber?'medium':'small',j);
    position(e).set(x,0,z);e.active=true;e.nextCry=0;e.hp=e.type==='small'?25:78;
    e.next=t+.56;e.speed=3.6+1.6*Math.abs(sin(j*8.4));e.climber=climber;
    if(climber){e.root.scale.setScalar(.71);e.span*=.71;}
    e.victim=climber||j%5===2?reed:me;
    if(!leg&&t>9&&t<55&&j%4===1)e.road=true;
    bugs.push(e);return e;
  }
  // Reuse the first crest rig after it falls. Only three can be alive together.
  function giant(i,x,z){
    const m=giants[i?i-1:0],e={...m,index:-1-i,type:'boss',hp:i?2900:5700,span:10,active:true,
      nextCry:0,next:t+2,charge:t+4,until:0,vector:new V(),aimPoint:()=>position(e).clone().add(new V(0,3.75,0))};
    position(e).set(x,0,z);e.root.visible=true;bugs.push(e);return e;
  }
  function hurt(e,n){
    if(e.hp<=0||e.harvester&&!route.exposed())return;
    e.hp-=n;
    if(e.hp>0)return;
    voices.update(e,p,t);field.blood.burst(e);e.root.visible=false;state.kills++;
    if(e.type==='boss'){
      field.blasts.burst(e.aimPoint(),1.75);fx('roar');shock=.42;
      if(e===boss)reinforce=Math.max(t+4,151);
    }else if(t>=roarAt){fx('break');roarAt=t+.162;}
  }
  function wound(m,n){
    if(m===me&&discharge&&t-discharge.at<1.5)return;
    m.hp-=n;
    if(t>damageAt){fx('hit');damageAt=t+.51;}
    if(m===me){hit=.32;shock=Math.max(shock,.14);}
  }
  // Use ground distance, including bugs on either hull. Snapshot the center
  // and contacts once so moving during the flash can't extend the blast.
  function inRange(e){
    const v=e.climber?r:position(e);
    return e.hp>0&&(!e.harvester||route.exposed())&&(v.x-p.x)**2+(v.z-p.z)**2<=radius*radius;
  }
  function thunderclap(){
    if(recharge>0)return;
    const targets=bugs.filter(inRange);
    if(!targets.length)return;
    discharge={at:t,center:p.clone(),contacts:targets.map(e=>e.aimPoint())};
    recharge=cycle;state.shots++;fx('thunder');field.footfall(p,2.7);
    for(const e of targets)hurt(e,e.hp);
    shock=.61;
  }
  function pulse(dt){
    recharge=Math.max(0,recharge-dt);
    if(!discharge)return;
    const age=t-discharge.at;
    if(age<.8)field.discharge(discharge.center,discharge.contacts,radius,age/.8,t);
    if(age>=1.5)discharge=null;
  }
  function plant(point){
    field.footfall(point,1.32);
    fx('tread');steps++;shock=Math.max(shock,.21);
    // An armored footfall beside Destroyer knocks riders off her hull.
    if(rescue===1&&point.distanceTo(r)<7.5){
      field.shock(point,7.5);
      for(const e of bugs)if(e.climber)hurt(e,100);
    }
  }
  function trample(){
    for(const e of bugs){
      if(e.hp>0&&e.type!=='boss'&&!e.climber&&offset.copy(position(e)).setY(0).distanceToSquared(p)<2.83**2){
        hurt(e,100);crushed++;
      }
    }
    for(const o of field.obstacles)if(!leg&&o.visible&&o.position.distanceTo(p)<2.1){
      field.blasts.burst(o.position,.74);o.visible=false;fx('hit');
    }
  }

  // A single vertical plane through the emitter. Horizontal steering comes
  // entirely from walking and turning. The same two segments drive both the
  // visible arc and collision, including bugs behind the first one.
  const muzzle=new V(),bend=new V(),tip=new V(),offset=new V(),aimPoint=new V();
  function beam(dt){
    me.nozzle.getWorldPosition(muzzle);
    const width=1.04,reach=38;
    let nearest=reach,height=.72;
    for(const e of bugs){
      if(e.hp<=0)continue;
      offset.copy(e.aimPoint()).sub(muzzle);
      const depth=offset.dot(fwd);
      if(depth<0||depth>reach||Math.abs(offset.dot(right))>width+(e.type==='boss'?2.8:e.hitRadius))continue;
      if(depth<nearest){
        nearest=depth;
        height=clamp(offset.y+muzzle.y,.72,e.harvester?7:4.2);
      }
    }
    // Settle onto the swarm at ground level and carry through the whole row.
    const response=1-Math.exp(-dt*17);
    beamDepth+=(clamp(nearest,1,9)-beamDepth)*response;
    beamY+=(height-beamY)*response;
    bend.copy(muzzle).addScaledVector(fwd,beamDepth).setY(beamY);
    tip.copy(muzzle).addScaledVector(fwd,reach).setY(beamY);
    aimPoint.copy(muzzle).addScaledVector(fwd,16).setY(beamY);
    const live=keys.has('Space');
    if(live!==firing){
      firing=live;audio.arc(firing);
      if(live)state.shots++;
    }
    contact=leg?route.conduct(dt,t,muzzle,fwd,right,live):false;
    for(const e of bugs){
      if(e.hp<=0)continue;
      offset.copy(e.aimPoint()).sub(muzzle);
      const depth=offset.dot(fwd),radius=e.type==='boss'?2.8:e.hitRadius;
      if(depth < -radius||depth>reach+radius)continue;
      const deltaY=offset.y-(beamY-muzzle.y)*clamp(depth/beamDepth,0,1);
      if(offset.dot(right)**2+deltaY**2>(width+radius)**2)continue;
      contact=true;
      if(live)hurt(e,340*dt);
    }
    if(live){
      field.bulb.position.copy(muzzle);field.bulb.intensity=33+sin(t*43)*4;
      field.arc(muzzle,bend,1.68,t);
      field.arc(bend,tip,1.68,t);
    }
  }
  function drive(dt){
    const has=k=>+keys.has(k);
    const turn=has('ArrowLeft')-has('ArrowRight');
    me.root.rotation.y+=turn*dt*(keys.has('Space')?1.48:2.04);
    fwd.copy(forward(me.root.rotation.y));right.set(-fwd.z,0,fwd.x);
    const strafe=has('KeyD')-has('KeyA');
    const thrust=+(keys.has('KeyW')||keys.has('ArrowUp'))-+(keys.has('KeyS')||keys.has('ArrowDown'));
    const accel=fwd.clone().multiplyScalar(thrust).addScaledVector(right,strafe).normalize();
    velocity.lerp(accel.multiplyScalar(leg==='return'?4.82-.012*(100-me.hp):5.41),1-Math.exp(-dt*7));
    const prior=p.clone();
    p.addScaledVector(velocity,dt);
    if(dist(me,reed)<4)p.addScaledVector(p.clone().sub(r).normalize(),4-dist(me,reed));
    if(leg)route.keepClear(p);else{p.x=clamp(p.x,-19,19);p.z=clamp(p.z,-25,22);}
    const speed=Math.min(5.41,prior.distanceTo(p)/dt);
    if(speed>.5)trample();
    me.move(dt,t,{speed,lateral:velocity.dot(right)/5.41,advance:velocity.dot(fwd)/5.41,aim:Math.atan2(beamY-3.6,10),onPlant:plant,
      hit:hit*.4,tilt:-.042*turn,
      energy:discharge?2:1,damage:1-me.hp/100});
    beam(dt);
    pulse(dt);
  }
  function partner(dt){
    let closest=null,best=Infinity;
    for(const e of bugs){
      if(e.hp<=0||e.climber)continue;
      const d=dist(e,reed)+(e.type==='boss'?6:0);
      if(d<best){best=d;closest=e;}
    }
    const down=rescue===1;
    if(down)field.ring(r,2.61+.29*sin(t*9),field.hot);
    const goal=down?r:leg?route.partner():new V(9+5*sin(t*.215),0,2+6*sin(t*.247));
    const delta=goal.clone().sub(r).clampLength(0,dt*(leg?6.45:3.1));
    r.add(delta);
    if(leg)route.keepClear(r);
    for(const o of field.obstacles)if(!leg&&o.visible&&o.position.distanceTo(r)<1.84){
      field.blasts.burst(o.position,.61);o.visible=false;fx('hit');
    }
    // Brace with the exposed back toward Stormbreaker.
    const yaw=down?heading(p,r):heading(r,closest?position(closest):p);
    reed.root.rotation.y+=clamp(angle(yaw-reed.root.rotation.y),-dt*4,dt*4);
    if(!down&&closest&&t>=reedShot&&best<23&&Math.abs(angle(yaw-reed.root.rotation.y))<.29){
      reedShot=t+.093;reedBurst=t;fx('gun');if(!closest.harvester)hurt(closest,12);
    }
    reed.move(dt,t,{speed:delta.length()/dt,crouch:down?.83:0,tilt:down?.21:0,
      aim:closest?Math.atan2(closest.aimPoint().y-3.8,Math.max(3,dist(closest,reed))):0,
      kick:t-reedBurst<.064?.41:0,energy:down?.21:1,damage:1-reed.hp/100});
    if(t-reedBurst<.069&&closest){
      const tip=reed.nozzle.getWorldPosition(new V());
      field.muzzle.position.copy(tip);field.muzzle.intensity=46;
      field.rod(tip,closest.aimPoint(),.026,field.hot);
    }
  }
  function rush(e,dt){
    const v=position(e);
    if(t>=e.charge){
      e.charge=t+8;e.until=t+1.52;fx('roar');e.impacted=false;
    }
    if(t<e.until){
      v.addScaledVector(e.vector,dt*19);
      if(leg)route.keepClear(v);else{v.x=clamp(v.x,-20,20);v.z=clamp(v.z,-26,23);}
      if(dist(e,me)<5&&!e.impacted){wound(me,leg?6:14);e.impacted=true;}
    }else{
      if(t<e.charge-1.45){
        e.vector.copy(p).sub(v).normalize();
        e.root.rotation.y=atan2(e.vector.x,e.vector.z);
        if(dist(e,me)>5)v.addScaledVector(e.vector,dt*2.34);
        else if(t>e.next){wound(me,leg?2:4);e.next=t+1.1;}
      }else{
        if(!e.warned||e.warned!==e.charge){e.warned=e.charge;fx('alarm');}
        const start=v.clone().setY(.14);
        for(const d of [-3,3]){
          const a=start.clone().add(new V(e.vector.z*d,0,-e.vector.x*d));
          field.rod(a,a.clone().addScaledVector(e.vector,29),.069,field.hot);
        }
      }
    }
    e.move(t,t<e.until||t>=e.charge-1.45?1:0);
  }
  function swarm(dt){
    if(!leg&&t>=spawnAt&&bugs.length<85){
      const n=t<20?7:t<59?10:t<84?7:t<109?12:t<130?8:11;
      for(let i=0;i<n;i++){
        const flank=t>22&&i===0;
        spawn(flank?(serial%3?21:-21):17*sin(serial*1.73),flank?Math.min(18,p.z-6):Math.min(-28,p.z-13)-i%3);
      }
      spawnAt=t+(t>140?1.21:1.44);
    }
    for(const e of bugs){
      if(e.hp<=0)continue;
      voices.update(e,p,t);
      if(e.harvester)continue;
      if(e.emerge>t){position(e).y=-2.52*(e.emerge-t);continue;}
      if(e.emerge){position(e).y=0;e.emerge=0;}
      if(e.type==='boss'){rush(e,dt);continue;}
      const v=position(e),m=e.victim;
      if(e.climber){
        // Pairs scramble up the spine, then spill onto the shoulders.
        const j=e.climber-1,row=j>>1,side=j%2?1:-1;
        const u=T.MathUtils.smoothstep(t-helpAt,.038*j,.74+.038*j);
        const [height,bearing,distance]=holds[row],yaw=reed.root.rotation.y+side*bearing;
        const span=distance+1.55*(1-u);
        v.set(r.x+sin(yaw)*span,u*(height+.126*sin(t*7+j)),r.z+cos(yaw)*span);
        e.root.rotation.set(1.38*u,yaw,0,'YXZ');
        continue;
      }
      const dest=e.grid?route.station.pos:e.road&&t<59?new V(0,0,10):position(m);
      const range=v.distanceTo(dest);
      e.root.rotation.y=heading(v,dest);
      if(range>1.68){
        const dir=dest.clone().sub(v).normalize();
        v.addScaledVector(dir,dt*e.speed);v.x+=sin(t*3+e.index)*dt*.87;
      }else{
        if(e.grid){route.attack(e);continue;}
        if(e.road&&t<59){road-=8;hurt(e,100);continue;}
        if(t>=e.next){
          // Standing still to energize a coil and outrunning the pursuing
          // pack both leave a longer contact window than the yard encounter.
          const pressure=leg==='return' ? .31 : leg ? .44 : 1;
          wound(m,(e.type==='medium'?1.94:.91)*pressure);
          e.next=t+1.23;e.strikeUntil=t+.56;
        }
        if(m===me){
          v.y=Math.min(4.25,v.y+dt*1.3);
          e.root.rotation.x=-v.y*.34;
        }
      }
      if(range>1.69&&v.y>0){v.y=Math.max(0,v.y-dt*6);e.root.rotation.x*=.86;}
    }
    for(let i=bugs.length-1;i>=0;i--)if(bugs[i].hp<=0)bugs.splice(i,1);
  }
  function events(prev,dt){
    const cross=n=>prev<n&&t>=n;
    if(cross(3))say('joy',t);
    if(t>109&&Math.floor(prev*1.73)<Math.floor(t*1.73))fx('pulse');
    if(cross(13))say('cover',t);
    for(const [i,s] of runners.entries()){
      const u=(t-2-i*5.5)/15;
      s.root.visible=u>=0&&u<1;
      if(!s.root.visible)continue;
      s.root.position.set((i%3-1)*1.87,0,-16+49*u);s.mixer.update(dt);
    }
    if(cross(attacks[0]))score('rift-signal');
    if(rescued<attacks.length&&cross(attacks[rescued])){
      rescue=1;helpAt=t;fx('alarm');audio.distress(rescued,t);
      for(let i=1;i<=6+2*rescued;i++)spawn(r.x,r.z,i);
    }
    if(rescue===1&&t-helpAt>deadline){
      fail('Destroyer was overrun. Walk beside Reed, arc the riders or use Thunderclap.');return;
    }
    if(rescue===1&&t-helpAt>3&&!bugs.some(e=>e.climber&&e.hp>0)&&me.hp>0&&reed.hp>0){
      rescue=2;rescued++;reed.hp=Math.min(100,reed.hp+16);me.hp=Math.min(100,me.hp+9);
      fx('online');
      if(rescued===attacks.length)say('clear',t);
    }
    if(cross(109)){say('giant',t);boss=giant(0,0,-32);fx('roar');score('shellshock');}
    if(reinforce&&cross(reinforce)){
      say('three',t);fx('roar');
      for(let i=1;i<=3;i++)giant(i,(i-2)*13,-34-i%2*5);
    }
    if(me.hp<=0||reed.hp<=0||road<=0){
      fail(me.hp<=0?'Stormbreaker fell. Keep moving to crush bugs and strafe out of the charge.':
        road<=0?'The road fell. Break the swarm before it reaches the crossing.':
        'Destroyer was overrun. Run beside Reed or sweep her armor with the arc.');
    }else if(reinforce&&t>=reinforce+25&&!completed){completed=true;win();}
  }
  function camera(){
    const cam=g.camera,shake=shock*shock;
    const eye=p.clone().addScaledVector(fwd,-10.8).addScaledVector(right,5.8);
    // Keep the chase camera in front of the walls even when reversing into a corner.
    if(leg){
      eye.z=Math.max(-210,Math.min(26,eye.z));
      // Near structures between the camera and the pilot, shift the view sideways.
      for(const n of site.nodes){
        const ray=p.clone().sub(eye);
        const near=eye.clone().addScaledVector(ray,clamp(n.pos.clone().sub(eye).dot(ray)/ray.lengthSq(),0,1));
        if(!n.broken&&near.distanceTo(n.pos)<2.5)eye.addScaledVector(right,4);
      }
    }else{eye.x=clamp(eye.x,-24,24);eye.z=clamp(eye.z,-32,29);}
    eye.y=6.32+shake*sin(t*74);eye.x+=shake*cos(t*94);
    const look=p.clone().addScaledVector(fwd,15).addScaledVector(right,2.7);look.y=1.27;
    cam.position.copy(eye);cam.lookAt(look);cam.rotateZ(shake*.11*sin(t*61));
    cam.fov=56+(discharge?6*Math.max(0,1-(t-discharge.at)*1.65)**2:0);cam.updateProjectionMatrix();
  }
  const labels=new Map();
  function readout(selector,value,html=false){
    if(labels.get(selector)===value)return;
    $(selector)[html?'innerHTML':'textContent']=value;labels.set(selector,value);
  }
  function hud(){
    let count=0,riders=0;
    for(const e of bugs){
      if(!recharge&&inRange(e))count++;
      if(e.climber)riders++;
    }
    const warning=bugs.some(e=>e.type==='boss'&&t>e.charge-1.45&&(!leg||dist(me,e)<32));
    const recovering=rescue===1&&!riders;
    const orders=leg&&route.orders(me.root.rotation.y);
    if(leg==='return'&&warning)orders[2]='CHARGE BEHIND   /   STRAFE';
    const goal=leg?orders[0]:recovering?'REED CLEAR   /   02 RECOVERING':rescue===1?'CLEAR REED’S BACK   '+(rescued+1)+'/'+attacks.length+'   ·   '+Math.ceil(helpAt+deadline-t)+' s':
      warning?'CHARGE   /   STRAFE':
      t<59?'COVER THE CROSSING':!boss?'HOLD THE BREACH':boss.hp>0?'DROP THE COLOSSUS':
      t<reinforce?'REGROUP WITH REED':'HOLD   /   '+Math.ceil(reinforce+25-t)+' s';
    const offset=angle(heading(p,r)-me.root.rotation.y);
    const arrow=Math.abs(offset)<.28?'↑':offset>0?'←':'→';
    const detail=leg?orders[1]:recovering?'Cover Destroyer':rescue===1?(warning?'STRAFE!  ': '')+'Reed '+arrow+' '+Math.ceil(dist(me,reed))+' m   ·   '+
      (!recharge&&dist(me,reed)<=radius?'5 Thunderclap':dist(me,reed)<7.5?'Walk beside her':'Close in or arc the riders'):
      t<59?Math.min(9,Math.max(0,Math.floor((t-17)/5.5)+1))+' / 9 across   ·   Road '+road+'%':
      boss?.hp>0?'Crest armor   '+Math.ceil(boss.hp/57)+'%':'Keep both frames standing';
    readout('.atlasOrders b',(leg?'ATLAS II   ·   SEVEN   /   ':'FOUNDRY    /    ')+String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0'));
    if(labels.get('.atlasOrders div')!==goal)document.getElementById('objective').textContent=goal;
    readout('.atlasOrders div',goal);readout('.atlasOrders p',detail);
    const meter=(label,h,c)=>'<div style="--c:'+c+'"><span>'+label+'</span>'+Math.ceil(h)+'%<em style="width:'+clamp(h,0,100)+'%"></em></div>';
    readout('.atlasMachines',meter('01   STORMBREAKER',me.hp,'#78eeff')+meter('02   REED',reed.hp,'#ffae5d')+
      meter('THUNDERCLAP',Math.floor(100*(1-recharge/cycle)),'#8aeaff'),true);
    readout('.atlasKeys','<span><b>Space</b> Arc</span><span class="'+(recharge||!count?'off':'')+'"><b>5</b> Thunderclap  '+
      (recharge?Math.ceil(recharge)+'s':'· '+count+' in range')+'</span>',true);
    const prompt=discharge?'THUNDERCLAP    /    '+discharge.contacts.length+' KILLED':leg?orders[2]:
      t<6?'WASD MOVE    ·    ←  → TURN':t<12?'WALK OVER BUGS TO CRUSH THEM':
      t<17?'5   ·   BLAST ALL BUGS WITHIN '+radius+' M':'';
    readout('i',prompt);
    ui.style.boxShadow=hit>0?'inset 0 0 90px rgba(255,63,15,'+(hit*2)+')':'none';
    const focus=aimPoint.clone();
    g.camera.updateMatrixWorld();focus.project(g.camera);
    const aim=$('.atlasAim');aim.style.left=clamp(50+50*focus.x,2,98)+'%';aim.style.top=clamp(50-50*focus.y,3,96)+'%';
    const beacon=$('.atlasBeacon');
    beacon.hidden=!leg;
    if(leg){
      const point=route.target().clone();
      point.y+=point.y?3:2;
      point.project(g.camera);
      beacon.hidden=point.z>1||point.z<0||Math.abs(point.x)>.97||Math.abs(point.y)>.91;
      beacon.style.left=(50+50*point.x)+'%';beacon.style.top=(50-50*point.y)+'%';
    }
    aim.style.color=contact?'#ffce82':'#fff9';
    radar.clearRect(0,0,162,162);radar.save();radar.translate(81,81);radar.rotate(me.root.rotation.y);
    radar.scale(1.59,1.59);radar.translate(-p.x,-p.z);radar.strokeStyle='#cde4ee77';
    if(!leg)radar.strokeRect(-22,-30,44,58);
    if(leg){
      const q=route.target().clone().sub(p).setY(0).clampLength(0,44).add(p);
      radar.strokeStyle='#fff091';radar.lineWidth=1.6;radar.strokeRect(q.x-3,q.z-3,6,6);
    }
    const dot=(m,c,w)=>{const v=position(m);radar.fillStyle=c;radar.fillRect(v.x-w,v.z-w,w*2,w*2);};
    if(!recharge){
      radar.beginPath();radar.arc(p.x,p.z,radius,0,PI*2);radar.strokeStyle='#75edffbc';radar.stroke();
    }
    for(const e of bugs)dot(e,'#ff5831',e.type==='boss'?3.2:1);
    for(const s of runners)if(s.root.visible)dot(s,'#aaffcd',1.49);
    dot(reed,'#ffc357',2.76);dot(me,'#75edff',2.18);radar.restore();
  }
  function update(dt){
    const prev=t;t+=dt;hit=Math.max(0,hit-dt);shock=Math.max(0,shock-dt*1.46);
    drive(dt);partner(dt);swarm(dt);camera();
    if(leg)route.update(t,dt);else events(prev,dt);
  }
  return {start,update,thunderclap,hud,hide(){audio.arc(false);voices.clear();ui.hidden=true;document.body.classList.remove('piloting');},
    get report(){return {leg,...(leg?route.report:{}),t,hp:me.hp,reed:reed.hp,road,rescue,boss:boss?.hp,reinforce,recharge,rescued,
      targets:bugs.filter(inRange).length,blasted:discharge?.contacts.length||0,riders:bugs.filter(e=>e.hp>0&&e.climber).length,
      steps,crushed,firing,contact,x:p.x,z:p.z,reedX:r.x,reedZ:r.z,
      yaw:me.root.rotation.y,beamAngle:heading(muzzle,tip)};}};
}
