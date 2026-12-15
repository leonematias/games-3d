import {creatureVoice} from '../../last-orbit/reaver-voice.js';
import {carapace} from './carapace.js';
import {cues} from './atlas-cues.js';

export async function atlasAudio(g){
  const {context:c,effects,voice,speech}=g.mix;
  const response=await fetch(new URL('./audio/atlas.mp3',import.meta.url));
  const bank=await c.decodeAudioData(await response.arrayBuffer());
  const noise=c.createBuffer(1,c.sampleRate,c.sampleRate);
  const channel=noise.getChannelData(0);
  for(let i=0;i<channel.length;i++)channel[i]=2*Math.random()-1;
  const bus=c.createBiquadFilter();bus.type='lowpass';bus.frequency.value=17000;bus.connect(effects);
  // Keep the calls in the same vocal family as the smaller canyon runners.
  const monster=creatureVoice(c,{
    bellow:{duration:2.26,pitch:[47,78,115,98,129,87,39],throat:[191,565,972,483,152],grit:.34,attack:.16,level:.94},
    wail:{duration:.91,pitch:[121,210,179,77,48],throat:[638,1260,695,236],grit:.43,level:.71},
    deathCry:{duration:3.24,pitch:[96,127,190,139,80,99,46,24],throat:[494,1123,572,279,391,135],grit:.36,level:.92}
  },3,g.mix.creatures,(dry,rate,name)=>carapace(dry,rate,'boss-'+(name==='wail'?'hurt':name==='bellow'?'near':'death')));
  monster.warm();
  let current,until=0,musicLevel=.68;
  function quiet(){
    current?.stop();current=null;
    speech(false);document.getElementById('sub').hidden=true;
  }
  function say(key,time,take=cues[key],source=bank){
    quiet();
    const [,name,words,start,len]=take;
    current=c.createBufferSource();current.buffer=source;current.connect(voice);
    current.start(0,start,len);until=time+len;
    document.getElementById('who').textContent=name;
    document.getElementById('words').textContent=words;
    document.getElementById('sub').hidden=false;speech(true,true);
  }
  // Split Reed’s distress take at the breath between the two calls.
  function distress(index,t){
    const [at,name,,start,len]=cues.help;
    if(index===0)say('help',t);
    if(index===1)say('help',t,[at,name,'Get them off me!',start+1.55,len-1.55]);
    if(index===2)say('help',t,[at,name,'They’re climbing up my back!',start,1.55]);
  }
  const dialogue={
    bay:['bay','license','no','pair','road','check'],
    blackout:['outage','where','seven','kidding','gate'],
    ridge:['power','ridge'],
    rout:['kick','save','eject','stuck','order','goodbye','call']
  };
  function line(prev,t,phase){
    for(const key of dialogue[phase]){
      const at=cues[key][0];if(prev<at&&t>=at)say(key,t);
    }
  }
  function tone(freq,end,life,level,wave='sine',delay=0){
    const start=c.currentTime+delay,env=c.createGain(),hiss=wave==='noise';
    const n=hiss?c.createBufferSource():c.createOscillator();
    let f;
    if(hiss){
      const filter=c.createBiquadFilter();filter.type='bandpass';filter.Q.value=.73;
      n.buffer=noise;n.loop=true;n.connect(filter).connect(env);f=filter.frequency;
    }else{n.type=wave;f=n.frequency;n.connect(env);}
    f.setValueAtTime(freq,start);f.exponentialRampToValueAtTime(end,start+life);
    env.gain.setValueAtTime(0,start);env.gain.linearRampToValueAtTime(level,start+.008);
    env.gain.exponentialRampToValueAtTime(.0001,start+life);env.connect(bus);n.start(start);n.stop(start+life);
  }
  // One energized sound spans a complete key hold. Changing contact never
  // restarts the attack. The release leaves a short tail on the effects bus.
  let beam;
  function arc(on){
    if(on===!!beam)return;
    const now=c.currentTime;
    if(!on){
      beam.level.gain.setTargetAtTime(0,now,.026);
      for(const node of beam.sources)node.stop(now+.16);
      beam=null;return;
    }
    const level=c.createGain(),sources=[];
    level.gain.value=0;level.gain.setTargetAtTime(1,now,.025);level.connect(bus);
    const hum=c.createOscillator(),overtone=c.createOscillator(),hiss=c.createBufferSource();
    hum.type='sawtooth';hum.frequency.value=88;
    overtone.type='triangle';overtone.frequency.value=179;
    hiss.buffer=noise;hiss.loop=true;
    for(const [node,hz,gain] of [[hum,680,.073],[overtone,1300,.095],[hiss,2720,.135]]){
      const filter=c.createBiquadFilter(),amp=c.createGain();
      filter.type=node===hiss?'bandpass':'lowpass';filter.frequency.value=hz;
      amp.gain.value=gain;node.connect(filter).connect(amp).connect(level);
      node.start(now);sources.push(node);
    }
    const flutter=c.createOscillator(),depth=c.createGain();
    flutter.frequency.value=13;depth.gain.value=2.6;
    flutter.connect(depth).connect(hum.frequency);flutter.start(now);sources.push(flutter);
    tone(3120,496,.27,.19,'noise');beam={level,sources};
  }
  function fx(name){
    switch(name){
      case 'step':tone(87,31,.54,.21);tone(260,78,.49,.34,'noise');tone(2100,420,.29,.075,'noise',.092);break;
      case 'tread':
        // Ground impact, low chassis resonance, then the heel latch and vent.
        tone(78,42,.74,.56);tone(115,84,.52,.26,'triangle',.017);
        tone(286,74,.68,.84,'noise');tone(1780,380,.22,.31,'noise',.035);
        tone(412,396,.24,.074,'triangle',.079);tone(201,159,.34,.15,'triangle',.098);
        tone(1850,518,.56,.195,'noise',.145);
        break;
      case 'thunder':
        // Snap, transformer growl, delayed low-end shock and returning sparks.
        tone(6800,610,.37,.87,'noise');tone(1240,49,.54,.28,'sawtooth');
        tone(231,67,1.05,.36,'triangle',.075);tone(920,85,1.07,.73,'noise',.11);
        tone(158,34,1.64,.68,'sine',.04);tone(550,57,2.35,.95,'noise',.046);
        tone(196,46,2.76,.58,'noise',.24);
        for(const delay of [.07,.1,.17,.28,.33,.47,.68])tone(4300,365,.21,.39*(1-delay),'noise',delay);
        break;
      case 'online':tone(445,445,.29,.094,'triangle');tone(670,670,.44,.09,'triangle',.11);break;
      case 'gun':tone(154,44,.19,.117);tone(2760,108,.164,.235,'noise');break;
      case 'gate':
        // Two latches, a deep rail vibration and hydraulic hiss.
        for(const delay of [0,.18]){
          tone(128,39,.94,.36,'sine',delay);tone(1270,135,.48,.58,'noise',delay);
          tone(426,381,.52,.12,'triangle',delay+.035);
        }
        tone(72,42,3.4,.34,'triangle',.2);tone(387,79,3.8,.66,'noise',.2);
        tone(2940,670,1.83,.21,'noise',.28);break;
      case 'lift':tone(61,359,2,.093,'triangle');tone(280,1450,2.21,.18,'noise');break;
      case 'rush':tone(150,1800,.982,.36,'noise');tone(96,32,.79,.27);break;
      case 'stamp':tone(82,29,.46,.26);tone(423,96,.36,.21,'noise');break;
      case 'clang':tone(1700+Math.random()*720,731,.087,.055,'triangle');tone(3200,970,.14,.14,'noise');break;
      case 'windup':tone(156,264,.51,.17,'triangle');tone(1870,320,.64,.28,'noise');break;
      case 'hiss':tone(860,6200,1.84,.64,'noise');break;
      case 'bellow':case 'wail':case 'deathCry':
        monster.play(name,0);tone(92,28,name==='wail'?.5:2.08,.24);break;
      case 'roar':tone(86,24,2.78,.127,'sawtooth');tone(174,54,2.45,.176,'triangle');tone(765,102,2.82,.57,'noise');break;
      case 'alarm':tone(388,339,.45,.072,'triangle');tone(388,339,.45,.072,'triangle',.256);break;
      case 'hit':tone(219,58,.38,.16,'triangle');tone(1200,100,.42,.27,'noise');break;
      case 'break':tone(1040,85,.21,.163,'noise');tone(181,50,.148,.072,'triangle');break;
      case 'blast':tone(115,26,1.54,.44);tone(1060,50,1.94,.82,'noise');tone(178,35,2.53,.54,'noise',.144);break;
      case 'pulse':tone(62,31,1.42,.285);tone(118,67,.6,.065,'triangle');break;
      case 'ring':tone(2670,2584,5,.026);tone(61,36,5,.157);break;
    }
  }
  function score(name,level=.85,fade=.72){
    musicLevel=level;g.music.selectTrack('mars-shooter/'+name,{fade});g.music.music.duck(level,Math.min(.32,fade));
  }
  // Air and engine layers persist across the pickup, sharing pause and mute
  // with the Atlas bus. Release the sources on either exit or retry.
  let bed;
  function road(wind,rpm){
    const now=c.currentTime;
    if(!wind&&!rpm){
      if(bed)for(const {node,gain} of bed){
        gain.gain.setTargetAtTime(0,now,.03);node.stop(now+.18);
      }
      bed=null;return;
    }
    if(!bed)bed=['noise','noise','triangle','sawtooth'].map(kind=>{
      const node=kind==='noise'?c.createBufferSource():c.createOscillator();
      const gain=c.createGain(),filter=c.createBiquadFilter();
      if(kind==='noise'){node.buffer=noise;node.loop=true;filter.type='bandpass';filter.Q.value=.72;}
      else{node.type=kind;filter.frequency.value=196;}
      gain.gain.value=0;node.connect(filter).connect(gain).connect(bus);node.start(now);
      return {node,gain,filter};
    });
    const levels=[.49*wind,.074*wind,.17*rpm,.084*rpm];
    const hz=[215+wind*196,1100+wind*540,38+rpm*32,75+rpm*64.7];
    bed.forEach(({node,gain,filter},j)=>{
      gain.gain.setTargetAtTime(levels[j],now,.12);
      (j<2?filter:node).frequency.setTargetAtTime(hz[j],now,.064);
    });
  }
  function silence(){musicLevel=0;g.music.music.duck(0,.31);}
  return {silence,stopMonster:monster.stop,road,arc,fx,say,distress,line,quiet,score,resume:()=>g.music.music.duck(musicLevel,.1),update(t){if(current&&t>until)quiet();},
    underwater(on){bus.frequency.setTargetAtTime(on?330:17000,c.currentTime,.09);musicLevel=on?.035:.67;g.music.music.duck(musicLevel,.25);}};
}
