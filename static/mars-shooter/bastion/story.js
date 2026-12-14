import {soundings} from './soundings.js';
import {buildLines} from './lines.js';
import {withdrawal} from './withdrawal.js';
import {preparation} from './preparation.js';
import {kit,fieldKit,supply} from './supply.js';
import {createComet} from './comet.js';
import {squadRadio} from './comms.js';
import {extraction} from './escape.js';
import {siegeCombat} from '../siege-combat.js';
import {lanePoint,sides} from '../spaceport.js';
import {waves,platoon,createBattle,lost,names,animate} from './battle.js';
import {createFilm} from './film.js';
import {createReaver} from './reaver.js';
import {edit} from './edit.js';

const $=id=>document.getElementById(id);
const saveKey='bastion-eleven-v1';
const underscores=['silent-orbit','hold-this-wall','moving-ridge','empty-post','silent-orbit',null,'ten-harnesses'];
const tip='W/S or ↑ ↓ move. ← → turn. A/D strafe. Space fires. 3 shotgun on wave 2. 2 flame on wave 3. 4 Comet on wave 4. C dodges. Q focuses fire. Z calls reinforcements, X falls back, V suppresses. T turns around during a retreat. Hold H for aid, repairs or the relay. Walk onto the gold cross to refill health and ammo. E uses a turret.';
const titles=['Eleven seats','The photograph','Under the tanks','Roll call','The beacon','Touchdown','One signal'];

export function configure(level){
  level.size=304;level.pickups=[];
  level.story=true;level.waves=waves;level.rescueTime=1800;level.sun=[-.18,.167,-1];
  level.briefing='Vesper, 2407. A distress call brings your squad to an outpost gone silent. Command ten soldiers and hold the walls until Ares Seven returns.';
}

export async function createStory(g){
  const {scene,world,state,keys,camera,player,enemies,music,sounds,fx,face,toast}=g;
  const fort=world.colony,team=platoon(scene,fort);
  const status={wave:0,phase:'assault',supplies:0,saved:{}},combat=siegeCombat({...g,story:true});
  const reaver=createReaver(g),comet=createComet(g);
  g.weaponScene.add(comet.gun);
  document.head.insertAdjacentHTML('beforeend','<link rel="stylesheet" href="/games-3d/static/mars-shooter/bastion/story.css">');
  document.body.insertAdjacentHTML('beforeend','<section id="film"><b id="slate"></b><small>ENTER · SKIP &nbsp; ESC · PAUSE &nbsp; M · AUDIO</small><div id="sub"><b id="who"></b><span id="words"></span></div></section>');
  const {context:ctx,voice}=g.mix;
  const [comms,film,...takes]=await Promise.all([squadRadio(g,voice),createFilm(g,team,reaver),...edit.map(async (_,i)=>{
    const r=await fetch(new URL('./audio/'+i+'.mp3',import.meta.url));
    return ctx.decodeAudioData(await r.arrayBuffer());
  })]);
  const opening=soundings(g);
  const depot=supply(g,status,combat,comms);
  let loadout=fieldKit(0);
  const lines=buildLines(g,team,status,combat,comms,film.deck);
  const battle=createBattle(g,team,combat,status,reaver,comms,casualty,lines);
  const retreat=withdrawal(g,team,status,lines,battle,film,comms,save,i=>begin(i,true));
  const prep=preparation(team,deploy);
  const directed=()=>status.phase==='collapse'||status.phase==='demolition';
  $('mission').insertAdjacentHTML('beforeend','<div id="fieldOrders"></div>');
  const escape=extraction(g,status,reaver,comms,()=>begin(6));
  document.body.insertAdjacentHTML('beforeend','<div id="squadLine" hidden><b></b><span></span></div><div id="grip" hidden></div>');
  let checkpoint=null;
  try{checkpoint=JSON.parse(localStorage.getItem(saveKey));}catch{}
  let prepare=false,cut=-1,t=0,source,origin,lastYaw=0;
  const review=new URLSearchParams(location.search).has('review');
  const living=()=>team.filter(s=>s.hp>0).length;
  function mute(){battle.voices.mute(state.muted);reaver.mute(state.muted);g.mix.mute(state.muted);}
  function pause(value){
    if(value)ctx.suspend().catch(()=>{});
    else {
      ctx.resume().catch(()=>{});
      const silent=cut===5||cut<0&&(status.phase==='boarding'||status.wave===5&&status.seconds<8);
      if(cut===0)opening.resume();
      else music.music.duck(silent?0:cut>=0?.58:1,.1);
      comms.resume();
    }
  }
  function casualty(index,instant=false){
    const s=team[index];
    if(!s.hp&&!instant)return;
    s.soldier.rotation.x=0;s.hp=0;s.bar.visible=false;
    animate(s,instant?'dead_idle':'death',true);
    if(!instant){sounds.impact();fx.burst(s.soldier.position,18,'spark');}
  }
  function caption(){
    const line=edit[cut].lines.find(([a,b])=>t>=a&&t<b);
    g.mix.speech(!!line,true);
    $('sub').hidden=!line;
    if(line){$('who').textContent=line[2];$('words').textContent=line[3];}
    const slate=$('slate');
    if(cut===0){
      if(t<7){
        if(!slate.classList.contains('planet')){
          slate.innerHTML='PLANET &nbsp; / &nbsp; 2407<strong>VESPER</strong>MS-07 &nbsp; · &nbsp; RESPONDING TO A DISTRESS SIGNAL';
        }
      }else{
        const text=t>=78&&t<82?'OUTPOST MS-07    /    30 MINUTES LATER':t>=131&&t<137?'ARES SEVEN    /    SOUTH SIX':'';
        if(slate.textContent!==text)slate.textContent=text;
      }
      slate.classList.toggle('planet',t<7);
      slate.style.opacity=t<7?Math.min(1,Math.max(0,t-.5),Math.max(0,6-t)):1;
    }else slate.style.opacity=Math.min(1,t*2,Math.max(0,4-t));
  }
  function begin(i,intermission=false){
    prepare=intermission&&i>=1&&i<=4;status.phase='film';
    if(i===0)opening.start();
    cut=i;t=0;depot.start(false);battle.clear();comet.clear();g.flameSystem.clear();combat.clearFire();sounds.stopFire();status.slow=0;
    keys.clear();state.toast=0;
    document.body.classList.add('cinematic');
    $('slate').classList.remove('planet');
    $('slate').textContent='0'+(cut+1)+'  /  '+titles[i].toUpperCase();
    if(underscores[i])music.selectTrack('mars-shooter/'+underscores[i],{fade:.72});
    music.music.duck(i===5?0:i===0?.74:.58,.25);mute();
    source=ctx.createBufferSource();source.buffer=takes[i];source.connect(voice);
    origin=ctx.currentTime;source.start(origin);
    if(i<3)lines.place(i);
    film.begin(i);caption();
  }
  function deploy(i,resuming=false,choice=0){
    for(let j=0;j<=i;j++)for(const n of lost[j])casualty(n,true);
    film.reset(i);
    cut=-1;keys.clear();document.body.classList.remove('cinematic');
    const w=waves[i],side=w?.sides[0]??2;
    status.wave=Math.min(i+1,5);status.phase=w?'assault':'boarding';status.supplies=i;
    Object.assign(status,{failure:'',slow:0,grace:0,dash:0,dodgeAt:0,lossUntil:0,grab:false});
    lines.start(i,choice);battle.start(i);
    // Move through the empty minutes to the next contact. Each fight has a fresh field kit.
    loadout=fieldKit(status.wave);depot.start(!!w,loadout);
    Object.assign(state,loadout,{hp:w?100:32,grenades:0,fuelCapacity:kit.fuel,cometWait:0,weapon:'machinegun',reload:0,shot:0,grenadeCooldown:0,damage:0,slime:0,hit:0,lethalHit:0,recoil:0});
    const [x,z]=lanePoint(side,i===2||i===4?4.75:0,20);
    if(i===4)player.set(0,fort.floor+1.72,-6);
    else player.set(x,fort.deck+1.72,status.front||z);
    if(choice===5){
      state.reserve+=60;
      if(loadout.shells)state.spareShells+=6;
      if(loadout.missiles)state.missiles+=2;
    }
    lastYaw=i===4?Math.PI/2:w?-side*Math.PI/2:0;face(lastYaw);
    if(!resuming&&i===1){battle.wound(team[1],80,true);battle.wound(team[9],80,true);}
    if(!resuming&&i===3)battle.wound(team[2],80,true);
    if(choice===3)for(const s of team)if(s.hp){s.hp=100;s.downAt=null;if(s.pose==='crouch')animate(s,'aim');}
    if(!w){fort.arrival(308);escape.start();}
    music.selectTrack(w?'mars-shooter/'+w.track:'last-orbit-film/ore-lock',{fade:.65});
    music.music.duck(w?1:0,.3);
    const prompts=['SPACE · FIRE   /   Q · ORDER   /   GOLD CROSS · AUTO REFILL','H · AID REED RIGHT OR FINN LEFT   /   3 · SHOTGUN','2 · FLAME ISSUED   /   E · TAKE TURRET','4 · COMET ISSUED   /   HOLD H TO REVIVE HOLT','PROTECT THE BLUE RELAY   /   H · RESTORE SIGNAL','SPRINT DOWN THE RAMP · GET INSIDE'];
    toast(choice===3?(i===3?'SQUAD TREATED · 4 COMET ISSUED':'SQUAD TREATED · ALL SURVIVORS ACTIVE'):prompts[i]);
    sounds.siren();
    save(i);
  }
  function save(i,crossing=false){
    checkpoint={i,crossing,choice:status.choice,kills:state.kills,hp:team.map(s=>s.hp),saved:{...status.saved}};
    try{localStorage.setItem(saveKey,JSON.stringify(checkpoint));}catch{}
  }
  function end(){
    if(cut===0)opening.close();
    source?.stop();source=null;
    g.mix.speech(false);
    if(cut===6){g.win();return;}
    if(prepare){
      prepare=false;status.phase='prep';film.reset(cut);
      const z=cut===1?-58:-20;
      film.frame([18,world.colony.deck+10,z+15],[0,fort.deck,z-4],57);
      music.music.duck(.61,.3);prep.start(cut);return;
    }
    deploy(cut);
  }
  function advance(dt){
    if(prep.active){prep.update(dt);return;}
    if(directed()){retreat.advance(dt);return;}
    const last=t;
    t=review?t+dt:Math.max(t,ctx.currentTime-origin);
    if(t>=edit[cut].length){end();return;}
    if(cut===0)opening.update(last,t);
    lines.tick(state.time+t);film.shoot(cut,t,last,casualty);caption();
  }
  function breakLine(){
    comet.clear();combat.clearFire();depot.start(false);retreat.start();
  }
  function update(dt){
    lines.tick(state.time);depot.update();
    const cleared=!status.grab&&battle.update(dt);
    if(state.mode!=='playing')return;
    film.weather(state.time,status.phase==='boarding'?5:status.wave-1);
    if(status.phase==='retreat'){retreat.update(dt);return;}
    if(cleared){
      if(status.wave<3)breakLine();
      else begin(status.wave,true);
      return;
    }
    if(status.phase==='boarding')escape.update(dt,battle.age);
  }
  function hud(yaw){
    lastYaw=yaw;
    const {wave,seconds,goal,signal,age}=status;
    const board=status.phase==='boarding',w=waves[wave-1];
    if(!w)return;
    const crossing=status.phase==='retreat',fraction=crossing?0:seconds/w.duration;
    const left=board?0:Math.ceil(wave===5&&seconds<60?seconds:
      wave===5?60+(seconds-60)*2:1800-w.start-360*(1-fraction));
    $('missionTitle').textContent=board?'Board Ares Seven':'Rescue  '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
    $('progress').style.width=left/18+'%';
    $('missionNumber').textContent=board?'EVACUATION':'0'+wave+' / 05   '+w.name.toUpperCase();
    $('distance').textContent=board?'SOUTH RAMP':wave===5?'BEACON  '+Math.ceil(signal)+'%  /  H · RESTORE':
      (status.dodgeAt>state.time?'DODGE IN '+(status.dodgeAt-state.time).toFixed(1)+'s':'C · DODGE')+'   /   '+(combat.mounted?'E · LEAVE':'H · AID');
    document.querySelector('.fuelAmmo').hidden=wave<3||!!combat.mounted||state.weapon==='comet'||state.weapon==='flame';
    $('kills').textContent=board?'':living()+' / 10 SQUAD     ·     '+battle.orders;
    let task=[null,'Hold north. Keep them below the wall.','Hold east and west. Help the wounded.',
      status.sealed?'Shutter locked. Defend the yard.':status.breach?'Down east ramp. Hold H at the switch.':'Watch the tanks. Avoid acid.',
      status.fallback?status.pad?'Hold the pad. Stay off the walls.':'Leave the wall. Reach pad 04.':'Hold south. Watch the flanks.',
      'Protect Vale at the blue relay.'][wave];
    if(wave===2&&!crossing){
      task=age<12&&team[9].hp===20&&team[1].hp===20?'Hold H by Reed (right) or Finn (left).':'Guard both flanks. Stop the rammers.';
    }
    if(crossing){
      $('kills').textContent=living()+' / 10 SQUAD   ·   '+team.filter(s=>s.soldier.position.z>=status.front+35).length+' ACROSS';
      $('missionNumber').textContent=wave===1?'SUPPLY ROAD':'FOUNDRY BRIDGE';
      $('missionTitle').textContent='Fall back   '+Math.ceil(seconds)+' s';
      $('distance').textContent='W · RUN   /   T · TURN 180°';
      task=wave===1?'Cross to Foundry. Cover the squad.':!status.clear?'Cross the bridge. Cover the squad.':'Hold H at the far end to drop the bridge. '+Math.floor(status.release*100)+'%';
    }
    const stats=wave===1?'TOWER '+status.tower:('GRID '+status.grid+'  /  GUN '+status.gun);
    $('fieldOrders').innerHTML=board?'':(crossing?'':'<b>'+stats+'  /  WALL '+status.gate+'</b><br>')+
      (status.commandAt>age?status.order+' · '+Math.ceil(status.commandAt-age)+'s':'Z ON ME · X BACK · V COVER');
    if(!crossing&&!board&&wave>=2&&wave<=4&&!status.locked&&!status.grid)task='Grid down. Hold H at generator.';
    if(status.fallback&&combat.mounted)task='E to leave. Get to the pad.';
    if(board)task=status.grab?'Break the Reaver’s grip.':status.free?'Get inside the cabin!':'Sprint down the south ramp.';
    const down=team.find(s=>s.hp===20);
    const point=board?{x:0,z:status.free?2:6}:!crossing&&!status.locked&&!status.grid&&wave>=2&&wave<=4?lines.point('grid'):goal||down?.soldier.position;
    if(point&&!status.grab){
      const a=Math.atan2(point.x-player.x,player.z-point.z)+yaw;
      const d=Math.atan2(Math.sin(a),Math.cos(a));
      task+='  '+(Math.abs(d)<.25?'↑':d>0?'→':'←')+' '+Math.ceil(Math.hypot(point.x-player.x,point.z-player.z))+' m';
    }
    $('objective').textContent=task;
    const line=$('squadLine'),cue=comms.caption;
    line.hidden=!cue||status.grab;
    if(cue){
      line.firstChild.textContent=cue.name;
      line.lastChild.textContent=cue.words;
    }
    $('grip').hidden=!status.grab;
    if(status.grab)$('grip').textContent=status.prompt;
    document.body.classList.toggle('grapple',status.grab);
    $('radio').hidden=!down||board;
    $('radioSpeaker').textContent='MEDICAL  /  H';
    if(down)$('radioText').textContent=down.name+' down · '+(status.front?(crossing?'ROAD':down.soldier.position.x>0?'RIGHT':'LEFT'):sides[down.wall]);
    for(const s of team.slice(0,4))$('crewDuty'+s.index).textContent=s.hp===0?'KIA':s.hp<=20?'AID':s.name;
    const radar=$('defenseRadar').getContext('2d');
    depot.hud(radar,yaw);
    if(status.front){
      const y=crossing?status.front+19:status.front-10;
      radar.fillStyle='#0a161f';radar.fillRect(0,0,180,180);
      radar.save();radar.translate(90,90-y*2.5);radar.scale(2.5,2.5);
      radar.strokeStyle='#99aeb6';radar.lineWidth=.65;
      radar.strokeRect(-22,status.front-2.4,44,4.8);radar.strokeRect(-4,status.front+2.4,8,33.2);
      if(crossing)radar.strokeRect(-22,status.front+35.6,44,4.8);
      else{
        radar.fillStyle='#ffbd48';radar.fillRect(-3,status.front+5,6,2);radar.fillRect(-1,status.front+3,2,6);
      }
      for(const e of enemies){
        radar.fillStyle=e.role?'#ff5533':'#ff995b';radar.fillRect(e.root.position.x-.8,e.root.position.z-.8,1.6,1.6);
      }
      for(const s of team){
        radar.fillStyle=s.hp<=20?'#ff4c48':'#75dfec';radar.fillRect(s.soldier.position.x-.7,s.soldier.position.z-.7,1.4,1.4);
      }
      radar.translate(player.x,player.z);radar.rotate(-yaw);radar.fillStyle='white';
      radar.beginPath();radar.moveTo(0,-2.8);radar.lineTo(-1.7,1.7);radar.lineTo(1.7,1.7);radar.fill();radar.restore();return;
    }
    if(goal){
      radar.strokeStyle='#58ffff';radar.beginPath();radar.arc(90+goal.x*1.4,90+goal.z*1.4,6,0,Math.PI*2);radar.stroke();
    }
    for(const s of team){
      if(!s.hp)continue;
      radar.fillStyle=s.hp<=20?'#ff5353':'#7ee8ff';
      const p=s.soldier.position;
      radar.fillRect(88+1.4*p.x,88+1.4*p.z,4,4);
    }
  }
  function equipped(type){
    if(type==='comet'&&!loadout.missiles){toast('COMET ARRIVES ON WAVE 4');return false;}
    if(type==='shotgun'&&!loadout.shells){toast('SHOTGUN ARRIVES ON WAVE 2');return false;}
    if(type==='flame'&&!loadout.fuel){toast('FLAMETHROWER ARRIVES ON WAVE 3');return false;}
    return true;
  }
  function input(code){
    if(prep.active)return prep.input(code);
    if(directed()){if(code==='Enter')retreat.finish();return true;}
    if(cut>=0){if(code==='Enter')end();return true;}
    if(escape.input(code))return true;
    if(code==='KeyT'&&status.phase==='retreat'){
      lastYaw=Math.cos(lastYaw)>0?Math.PI:0;face(lastYaw);return true;
    }
    if(code==='KeyC'){
      if(state.time>=status.dodgeAt&&!combat.mounted){
        status.dash=.19;status.dodgeAt=state.time+2.1;status.grace=state.time+.24;
        status.stepX=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
        status.stepZ=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
        if(!status.stepX&&!status.stepZ)status.stepX=1;
        sounds.step();
      }
      return true;
    }
    if(['KeyZ','KeyX','KeyV'].includes(code)){battle.command(code);return true;}
    if(code==='KeyQ'){battle.order(lastYaw);return true;}
    if(code==='KeyE'){
      const mounted=combat.mounted;
      combat.toggle();
      if(combat.mounted)face(status.front?0:-combat.mounted.index*Math.PI/2);
      else if(mounted){
        const [x,z]=lanePoint(mounted.index,4.75,20);
        if(!status.front)player.set(x,fort.deck+1.72,z);
      }
      return true;
    }
    return false;
  }
  function menu(){
    g.actors.grenadeMuzzle.parent.visible=false;
    $('grenadeControl').remove();
    document.querySelector('.grenadeAmmo').hidden=true;
    $('panelTitle').innerHTML='LAST<br><em>BASTION</em>';
    $('panelKicker').textContent='MARS SHOOTER   /   ELEVEN SEATS';
    $('briefTips').textContent=tip+' Enter skips a cinematic.';
    $('stationControl').insertAdjacentHTML('beforebegin','<span><b>4</b> Comet · wave 4</span>');
    $('stationControl').innerHTML='<b>E</b> Take / leave turret';
    $('objective').textContent='Answer the distress signal.';
    if(checkpoint){
      const reset=document.createElement('button');reset.id='restart';reset.textContent='NEW STORY';
      reset.onclick=()=>{checkpoint=null;$('primary').click();};
      $('primary').after(reset);
    }
  }
  function ready(){
    $('primary').textContent=checkpoint?(checkpoint.crossing?'RESUME RETREAT':checkpoint.i===5?'RESUME EXTRACTION':'RESUME WAVE 0'+(checkpoint.i+1)):'ANSWER DISTRESS CALL';
    $('loadStatus').textContent='↑ ↓ MOVE   ← → AIM  ·  SPACE FIRE  ·  ESC CONTROLS';
    $('primary').focus();
  }
  function start(){
    mute();
    document.body.classList.remove('cover');$('restart')?.remove();
    if(!checkpoint){begin(0);return;}
    status.saved={...checkpoint.saved};state.kills=checkpoint.kills;team.forEach((s,i)=>s.hp=checkpoint.hp[i]);
    const {i,crossing,choice}=checkpoint;
    deploy(i,true,choice);
    if(crossing){depot.start(false);retreat.start(true);}
  }
  function finish(){
    try{localStorage.removeItem(saveKey);}catch{}
    document.body.classList.remove('cinematic');document.body.classList.add('memorial');
    cut=-1;music.music.duck(.6);$('panelText').style.whiteSpace='normal';
  }
  return {team,status,combat,comet,get kit(){return loadout;},prime:film.prime,warmup:battle.warmup,blood:battle.blood,update,pause,mute,hud,input,names,tip,menu,ready,start,advance,finish,assist:.19,
    get cutting(){return cut>=0||directed();},get cut(){return cut;},get time(){return t;},get remaining(){return battle.remaining;},
    stop(){comms.clear();battle.voices.clear();reaver.reset();sounds.stopFire();},rescue:battle.rescue,breakLeg:battle.breakLeg,shatter:battle.shatter,hint:()=>status.phase==='retreat'&&status.wave===2&&player.z>=status.front+34.5?
      (status.clear?'HOLD H · DROP BRIDGE '+Math.floor(status.release*100)+'%':'COVER THE CROSSING'):depot.hint()||battle.hint(),treat:dt=>battle.treat(dt),equipped,render:()=>directed()?retreat.render():prep.active?film.direct(t,0):film.render(),battlefield:film.battlefield,
    ...(review?{begin,deploy,lines,breakLine}:{})};
}
