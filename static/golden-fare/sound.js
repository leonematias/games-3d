import {createMusic} from '../music/music-player.js';
import {roadAudio} from './vehicle-audio.js';
import {boardingPhase,doorAhead} from './bus-service.js';
const cruiseTrack='golden-fare/meter-on-lexington';
const chaseTrack='golden-fare/under-the-el';
function voice(ctx,master,hz,duration,gain,type='sine',delay=0){
  if(!master)return;
  const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+delay;o.frequency.value=hz;o.type=type;
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
  o.connect(g).connect(master);o.start(t);o.stop(t+duration+.02);
}

// A short piano phrase with decaying harmonics and a quiet room reflection.
export function rehearsal(ctx,master,volume){
  for(const [delay,hz] of [[0,196],[.05,392],[.51,466],[.89,349],[1.26,261.63],[1.36,392]])
    for(const [partial,gain,tail,echo] of [[1,.053,1.55,0],[2.001,.027,1.11,0],[3.006,.014,.49,0],[1,.011,1.2,.09]])
      voice(ctx,master,hz*partial,tail,gain*volume,'sine',delay+echo);
}
export function soundSystem(){
  const road=roadAudio();
  let echo;
  let ctx,master,osc,engine,filter,wind,rubber,air,radio,muted=false;
  let sirenOsc,sirenLevel;
  let cruiseOffset=0,searching=false,callToken=0,callVoice;
  const calls=new Map();
  function clearCall(){
    callToken++;
    if(callVoice){callVoice.onended=null;callVoice.stop(ctx.currentTime);callVoice.disconnect();callVoice=null;}
    radio?.duck(1,.18);
  }
  function search(value,street){
    if(value===searching)return;
    searching=value;clearCall();
    radio?.setLayer('band',value?0:1,value ? .32 : .16);
    if(!value||!street||!master)return;
    transmit(street.toLowerCase().replaceAll(' ','-'));
  }
  function transmit(clip){
    if(!master)return;
    const token=++callToken;
    const file='./assets/sound/dispatch/'+clip+'.mp3';
    if(!calls.has(file))calls.set(file,fetch(new URL(file,import.meta.url)).then(r=>{
      if(!r.ok)throw Error(r.status);return r.arrayBuffer();
    }).then(data=>ctx.decodeAudioData(data)).catch(()=>{calls.delete(file);return null;}));
    calls.get(file).then(buffer=>{
      if(!buffer||token!==callToken)return;
      callVoice=ctx.createBufferSource();callVoice.buffer=buffer;
      callVoice.connect(master);radio.duck(.55,.1);
      callVoice.onended=()=>{callVoice.disconnect();callVoice=null;radio.duck(1,.25);};
      callVoice.start();
    });
  }
  const vented=new WeakMap();
  // Opening the output device can take hundreds of milliseconds. Acquire a
  // silent, suspended context during loading; connect voices only on Start.
  function prepare(){
    if(ctx)return;
    try{ctx=new AudioContext();if(ctx.state==='running')ctx.suspend().catch(()=>{});}catch{}
  }
  function score(pursued){
    if(!radio)return;
    if(pursued&&radio.current===cruiseTrack)cruiseOffset=radio.position();
    if(!pursued)search(false);
    const id=pursued?chaseTrack:cruiseTrack;
    radio.play(id,{layers:{band:searching?0:1},offset:pursued?0:cruiseOffset,fade:pursued ? .28 : 1.15}).then(voice=>{
      if(voice&&id===chaseTrack)radio.setLayer('band',searching?0:1,.1);
      if(voice&&id===cruiseTrack)return radio.preload([chaseTrack]);
    }).catch(error=>console.warn('Golden Fare radio:',error.message));
  }
  function start(pursued){
    if(!ctx)prepare();
    if(!ctx)return;
    ctx.resume().catch(()=>{});
    if(master){score(pursued);return;}
    master=ctx.createGain();master.gain.value=muted?0:.68;master.connect(ctx.destination);road.connect(ctx,master);
    osc=ctx.createOscillator();osc.type='sawtooth';osc.frequency.value=30;
    filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=190;
    engine=ctx.createGain();engine.gain.value=.015;osc.connect(filter).connect(engine).connect(master);osc.start();
    const delay=ctx.createDelay(.3);delay.delayTime.value=.145;
    echo=ctx.createGain();echo.gain.value=0;engine.connect(delay).connect(echo).connect(master);
    const sample=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate),data=sample.getChannelData(0);
    air=sample;
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    const noise=ctx.createBufferSource(),band=ctx.createBiquadFilter();noise.buffer=sample;noise.loop=true;band.type='bandpass';band.frequency.value=780;band.Q.value=.55;
    wind=ctx.createGain();wind.gain.value=0;noise.connect(band).connect(wind).connect(master);noise.start();
    const tread=ctx.createBiquadFilter();tread.type='bandpass';tread.frequency.value=1550;tread.Q.value=3.4;
    rubber=ctx.createGain();rubber.gain.value=0;noise.connect(tread).connect(rubber).connect(master);
    radio=createMusic({context:ctx,volume:.27,destination:master});score(pursued);
  }
  const tone=(...args)=>voice(ctx,master,...args);
  function siren(distance,time){
    if(!master||(!sirenOsc&&!Number.isFinite(distance)))return;
    if(!sirenOsc){
      sirenOsc=ctx.createOscillator();sirenOsc.type='triangle';
      sirenLevel=ctx.createGain();sirenLevel.gain.value=0;
      sirenOsc.connect(sirenLevel).connect(master);sirenOsc.start();
    }
    const now=ctx.currentTime;
    sirenOsc.frequency.setTargetAtTime(780-310*Math.cos(time*3.5),now,.055);
    sirenLevel.gain.setTargetAtTime(.16/(1+distance*.05),now,.09);
  }
  function explosion(){
    if(!master)return;
    search(false);radio.stop({fade:.24});cruiseOffset=0;
    const t=ctx.currentTime;
    rubber.gain.setTargetAtTime(0,t,.025);engine.gain.setTargetAtTime(0,t,.025);wind.gain.setTargetAtTime(0,t,.035);
    const burst=ctx.createBufferSource(),cut=ctx.createBiquadFilter(),level=ctx.createGain();
    burst.buffer=air;cut.type='lowpass';cut.frequency.setValueAtTime(4800,t);
    cut.frequency.exponentialRampToValueAtTime(130,t+.95);
    level.gain.setValueAtTime(.86,t);level.gain.exponentialRampToValueAtTime(.001,t+1);
    burst.connect(cut).connect(level).connect(master);burst.start(t);
    burst.onended=()=>{burst.disconnect();cut.disconnect();level.disconnect();};
    tone(49,.64,.42);tone(33,.92,.21,'sine',.04);
  }
  function coachDoors(coaches,cab,time){
    if(!master)return;
    for(const coach of coaches){
      const elapsed=boardingPhase(coach,time);
      if(elapsed===null||elapsed<.16||vented.get(coach)===coach.departure)continue;
      vented.set(coach,coach.departure);
      // A door already open when the shift starts or the cab arrives stays quiet.
      if(elapsed>.36)continue;
      const forwardX=Math.sin(coach.yaw),forwardZ=-Math.cos(coach.yaw);
      const dx=coach.x+doorAhead*forwardX-1.25*forwardZ-cab.x;
      const dz=coach.z+doorAhead*forwardZ+1.25*forwardX-cab.z;
      const distance=Math.hypot(dx,dz),reach=32;
      if(distance>=reach)continue;
      const t=ctx.currentTime,source=ctx.createBufferSource(),band=ctx.createBiquadFilter();
      const level=ctx.createGain(),pan=ctx.createStereoPanner();
      const strength=.35*(1-distance/reach)**2;
      pan.pan.value=.84*(dx*Math.cos(cab.yaw)+dz*Math.sin(cab.yaw))/Math.max(4,distance);
      band.type='bandpass';band.Q.value=.72;
      band.frequency.setValueAtTime(2850-24*distance,t);
      band.frequency.exponentialRampToValueAtTime(830,t+.45);
      level.gain.setValueAtTime(0,t);
      level.gain.linearRampToValueAtTime(strength,t+.018);
      level.gain.exponentialRampToValueAtTime(strength*.34,t+.16);
      level.gain.exponentialRampToValueAtTime(.000001,t+.56);
      source.buffer=air;source.connect(band).connect(level).connect(pan).connect(master);
      source.onended=()=>{source.disconnect();band.disconnect();level.disconnect();pan.disconnect();};
      source.start(t);source.stop(t+.57);
    }
  }
  return {prepare,start,score,search,booking(){if(!searching){clearCall();transmit('next-fares');}},coachDoors,explosion,siren,mute(){muted=!muted;if(master)master.gain.setTargetAtTime(muted?0:.68,ctx.currentTime,.035);return muted;},
    pause(value){if(!master)return;if(value){road.releaseHorn();ctx.suspend();}else ctx.resume();},
    bark(volume,pan){
      if(!master)return;
      for(const delay of [0,.24]){
        const t=ctx.currentTime+delay,o=ctx.createOscillator(),gain=ctx.createGain(),pos=ctx.createStereoPanner();
        pos.pan.value=.8*pan;
        o.type='sawtooth';o.frequency.setValueAtTime(195,t);
        o.frequency.exponentialRampToValueAtTime(455,t+.031);
        o.frequency.exponentialRampToValueAtTime(128,t+.147);
        gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(.052*volume,t+.03);
        gain.gain.exponentialRampToValueAtTime(.0001,t+.166);
        o.connect(gain).connect(pos).connect(master);o.start(t);o.stop(t+.17);
      }
    },
    rehearsal(volume){rehearsal(ctx,master,volume);},
    trolley(){for(const t of [0,.23]){tone(934,.41,.049,'sine',t);tone(1428,.37,.027,'sine',t);}},
    update(c,i){if(!master)return;
      echo.gain.setTargetAtTime(c.x>240&&c.x<280&&c.z<-86&&c.z>-141?.72:0,ctx.currentTime,.18);
      const v=Math.abs(c.speed),gear=Math.min(5,1+Math.floor(v/6)),rpm=30+v/(1+(gear-1)*.55)*5.4;
      osc.frequency.setTargetAtTime(rpm,ctx.currentTime,.1);filter.frequency.setTargetAtTime(150+(i.gas?180:30)+v*6,ctx.currentTime,.16);
      engine.gain.setTargetAtTime(i.gas?.065:.028,ctx.currentTime,.1);const rush=Math.max(0,Math.min(1,(v-29)/15.7));
      wind.gain.setTargetAtTime(v*.0014+.13*rush*rush,ctx.currentTime,.17);
      rubber.gain.setTargetAtTime(.21*(c.scrub||0)+(i.hand&&v>5?.11:0)+.018*rush,ctx.currentTime,.08);
    },horn:road.horn,releaseHorn:road.releaseHorn,impact:road.impact,reaction:road.reaction,
    bell(){tone(715,.21,.095);tone(1073,.34,.055,'sine',.09);},bump:road.bump};
}
