import {createGameMusic} from '../music/music-player.js';
import {createSounds} from './sounds.js';
import {bearing,distance} from './hunt.js';

const trail='rift-hunt/something-in-the-leaves';
const meadow='rift-hunt/above-the-ferns';
const fight='rift-hunt/teeth-at-your-back';

export function soundscape(){
  const ctx=new AudioContext(),master=ctx.createGain();
  master.connect(ctx.destination);
  let nextBird,nextBuzz,nextWind,nextWater,lastCry,playing=false,bellow;
  let focused=false,pulse=0,inhale=0;
  const scoreBus=ctx.createGain(),forest=ctx.createGain();
  scoreBus.connect(master);
  const music=createGameMusic({track:trail,volume:.44,context:ctx,destination:scoreBus});
  let retreatAt=0,warmed=false;

  function focusMix(active){
    forest.gain.setTargetAtTime(active?.22:1,ctx.currentTime,.115);
    scoreBus.gain.setTargetAtTime(active?.48:1,ctx.currentTime,.14);
  }
  function score(s){
    const {p,herd,time}=s;
    // Patrol, suspicion and following meat still belong to the quiet hunt.
    // The original grove marks its waiting rex active before it roars.
    const combat=s.skirmish||herd.some(r=>r.hp&&((r.active&&r.mode!=='watch')||
      (r.mode==='snared'&&distance(r,p)<36)));
    if(combat)retreatAt=time+1.6;
    // Enter a little inside the clearing so turning at the edge won't
    // repeatedly restart the reveal. The grove has no Diplodocus.
    const margin=music.track===meadow?0:1.4;
    const grazing=s.giants.length&&p.z<89-margin&&p.z>35+margin&&p.x< -51-margin;
    const next=time<retreatAt?fight:grazing?meadow:trail;
    if(music.track!==next){
      const fade=next===fight?.28:next===meadow?.85:1.45;
      music.selectTrack(next,{fade});
      music.music.setVolume(next===fight?.47:next===meadow?.57:.44,fade);
      warmed=false;
    }
    if(next===meadow)music.intensity(1,1.25);
    // The player evicts inactive buffers on a switch. Decode the combat
    // cue during the approach, before a charge or a trap can trigger it.
    if(next===trail&&!warmed&&music.playing===trail&&herd.some(r=>r.hp&&distance(r,p)<56)){
      warmed=true;
      music.music.preload([fight]).catch(error=>console.warn('Combat music',error));
    }
  }
  const sfx=createSounds({context:ctx,destination:master,forest});
  // U.S. Fish and Wildlife Service alligator bellow from Dinosaur Escape.
  fetch('/games-3d/dinosaur-escape/assets/death.wav').then(r=>r.arrayBuffer())
    .then(bytes=>ctx.decodeAudioData(bytes)).then(b=>bellow=b).catch(()=>{});
  function cue(id,state,rex=state.rex||state.p,bolt){
    const d=distance(state.p,rex),gain=Math.min(1,20/(d+5));
    const pan=Math.sin(bearing(state.p,rex)-state.p.yaw)*.86;
    if(id==='wildHit'){sfx.impact(pan,gain*.7);return;}
    if(id==='packCall')nextBird=state.time+6;
    if(id==='trumpet'||id==='reply'||id==='rush'){
      if(d<48)sfx[id](pan,gain*Math.min(1,(48-d)/20)*(id==='rush'?.65:1.3));
      if(id==='trumpet'&&d<39)nextBird=state.time+7;
      return;
    }
    if(id==='impact'&&state.time-lastCry>.78&&rex.hp>6&&rex.mode==='run'){
      sfx.hit(pan,gain*.64);lastCry=state.time;
    }
    if(id==='hit'&&state.time-lastCry<.4)return;
    if(id==='hit')lastCry=state.time;
    const pitch=rex.crown?.pitch??1;
    if(id==='stomp'&&rex.mode==='circle')sfx.stomp(pan,gain*.26);
    else if(id==='roar'||id==='call')sfx[id](pan,gain,pitch);
    else if(id==='impact')sfx.impact(pan,gain,bolt?.heavy);
    else sfx[id]?.(pan,gain);
    if(bellow&&['death','roar','bite','hit'].includes(id)){
      const src=ctx.createBufferSource(),stereo=ctx.createStereoPanner(),vol=ctx.createGain();
      const [speed,volume,length]={
        roar:[1.32,.63,1.5],bite:[1.63,.45,.48],hit:[1.62,.22,.45],death:[1.12,.68,2.18]
      }[id];
      const t=ctx.currentTime;
      src.buffer=bellow;src.playbackRate.value=speed*pitch;
      vol.gain.setValueAtTime(volume*gain,t);
      vol.gain.setTargetAtTime(0,t+length*.68,.09*length);
      stereo.pan.value=pan;src.connect(vol).connect(stereo).connect(master);src.start(t,id==='hit'?.8:0);src.stop(t+length);
    }
  }
  return {context:ctx,output:master,cue,music,herdStep(a,s){
      const gain=.26*Math.max(0,1-distance(a,s.p)/26);
      sfx.stomp(Math.sin(bearing(s.p,a)-s.p.yaw)*.78,gain);
    },start(){
      retreatAt=0;warmed=false;
      music.selectTrack(trail,{fade:.5});
      music.music.setVolume(.44,.55);
      music.start();
      ctx.resume();playing=true;
      nextBird=.31;nextBuzz=3.2;nextWind=nextWater=0;lastCry=-10;
    },
    update(s,land){
      if(!playing)return;
      const t=s.time;
      score(s);
      if(focused!==s.aim.active){
        focused=s.aim.active;
        focusMix(focused);
        if(focused){pulse=t+.075;inhale=t;}
      }
      if(focused){
        const fatigue=1-s.hunter.stamina/100;
        if(t>=pulse){sfx.heartbeat(0,.83+.42*fatigue);pulse=t+.85-.37*fatigue;}
        if(t>=inhale&&!s.aim.charge){sfx.breath(-.07,.8+.45*fatigue);inhale=t+2.32;}
      }
      if(t>=nextBird){sfx.bird();nextBird=t+2.9+Math.random()*4.8;}
      if(t>=nextBuzz){sfx.mosquito();nextBuzz=t+10+Math.random()*13;}
      if(t>=nextWind){sfx.jungle();nextWind=t+2.65;}
      if(land&&t>=nextWater){
        const p=s.p,x=land.river(p.z)-p.x,falls=Math.hypot(p.x,p.z+102);
        const mix=.67*Math.exp(-Math.abs(x)/10)+1.14*Math.exp(-falls/26);
        if(mix>.028)sfx.river(Math.cos(p.yaw)*Math.tanh(x*.2)*.66,mix);
        nextWater=t+1.59;
      }
    },
    mute(flag){master.gain.setTargetAtTime(flag?0:.84,ctx.currentTime,.02);},
    pause(flag){if(flag)ctx.suspend();else ctx.resume();},
    stop(){playing=false;focused=false;focusMix(false);music.music.setVolume(0,1.25);}
  };
}
