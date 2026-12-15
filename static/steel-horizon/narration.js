import {lines} from './lines.js';
import {dist} from './art.js';
import {drop} from './valley.js';

// One channel for the entire mission. Only the latest objective can wait
// behind a line already playing, even if several handoffs happen in seconds.
export function narration(caption,music,sound,ember=false,divide=false){
  const takes=new Map();
  let ctx,gain,dispatch,crew,current,next,paused=false,stage,failures;
  const played=new Set();
  let linked=false;
  function start(){
    if(!window.AudioContext&&!window.webkitAudioContext)return;
    ctx=music.music.context;
    gain=ctx.createGain();
    gain.connect(ctx.destination);
    // Keep Leon and nearby voices centered. Prison traffic uses a narrower
    // radio band. Friendly calls stay fuller, even on a mono device.
    function channel(pan,low,high){
      const input=ctx.createBiquadFilter(),top=ctx.createBiquadFilter();
      input.type='highpass';input.frequency.value=low;
      top.type='lowpass';top.frequency.value=high;
      input.connect(top);
      if(ctx.createStereoPanner){
        const side=ctx.createStereoPanner();side.pan.value=pan;
        // A mono input loses level when spread over both output channels.
        const level=ctx.createGain();level.gain.value=1.26;
        top.connect(side).connect(level).connect(gain);
      }else top.connect(gain);
      return input;
    }
    dispatch=channel(-.16,175,4400);
    crew=channel(.14,85,8200);
    mute(sound.muted);
    return Promise.all(Object.keys(lines).filter(id=>id.startsWith('divide')===divide&&id.startsWith('ember')===ember).map(id=>
      fetch('/games-3d/static/steel-horizon/audio/'+id+'.mp3')
        .then(response=>response.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes))
        .then(buffer=>takes.set(id,buffer)).catch(()=>takes.set(id,null))
    ));
  }
  function mute(flag){if(gain)gain.gain.value=flag?0:.86;}
  function show(){
    const {speaker,script}=lines[current.id];
    caption.firstElementChild.textContent=speaker;
    caption.lastElementChild.textContent=script.replace(/\[[^\]]+\]\s*/g,'');
    caption.hidden=false;
    if(ctx)music.music.duck(.43,.12);
    if(current.source)sound.duckEffects?.(true);
  }
  function silence(){
    caption.hidden=true;
    if(current?.source){
      current.offset+=ctx.currentTime-current.started;
      current.source.onended=null;
      current.source.stop();
      current.source=null;
    }
  }
  function end(){
    silence();
    if(current&&ctx){
      music.music.duck(1,.35);
      sound.duckEffects?.(false);
    }
    current=null;
  }
  function clear(){
    end();
    next=null;
  }
  function pause(flag){
    paused=flag;
    if(flag)silence();
    else if(current?.fallback)show();
  }
  function say(id,interrupt=false){
    if(interrupt)clear();
    next=id;
  }
  function update(dt){
    if(paused)return;
    // Respect the media end event, with a simulation deadline for a stalled
    // device or a fixed-step replay advancing faster than the audio clock.
    if(current?.source||current?.fallback){
      current.remaining-=dt;
      if(current.remaining>0)return;
      end();
    }
    if(!current&&next){current={id:next,wait:0,offset:0};next=null;}
    if(!current)return;
    const {id,offset}=current,buffer=takes.get(id);
    if(!buffer||ctx.state!=='running'){
      current.wait+=dt;
      if(!ctx||buffer===null||current.wait>.65){
        current.fallback=true;
        current.remaining=Math.max(2,lines[id].script.length/16);
        show();
      }
      return;
    }
    const source=ctx.createBufferSource();
    current.source=source;
    source.buffer=buffer;
    source.connect(lines[id].radio==='prison'?dispatch:lines[id].radio?crew:gain);
    source.onended=()=>{
      if(current?.source!==source)return;
      current.source=null;
      end();
    };
    if(lines[id].radio&&!offset)sound.radio();
    current.remaining=buffer.duration-offset+.15;
    current.started=ctx.currentTime;
    source.start(0,offset);
    show();
  }
  function objective(s,enemies){
    // Retries and loaded checkpoints get the current instruction. Only an
    // actual yard -> tank handoff should cause the escape report.
    const retry=failures!==s.failures;
    if(retry||s.stage!==stage){
      if(retry)clear();
      played.clear();
      next=null;
      if(!retry&&stage==='yard'&&s.stage==='tank'){
        played.add('alarm');say('alarm');
      }
      stage=s.stage;failures=s.failures;
    }
    const once=id=>{
      if(!played.has(id)){played.add(id);say(id);}
    };
    const clearOf=area=>!enemies.some(e=>e.area===area&&e.hp);
    // Only the actual repair should connect Kestrel. A later dismount or
    // checkpoint restore already has a working radio.
    if(stage==='field'&&s.fortOpen&&!linked&&!retry)once('link');
    linked=s.fortOpen;
    switch(stage){
      case 'prison':
        if(s.pass)once('shutter');
        else if(s.age>8||s.failures)once('hide');
        else once('cell');
        break;
      case 'tank':
        if(clearOf('road'))once('fighter');
        else if(!next&&!current){
          if(played.has('alarm')&&!played.has('scramble'))once('scramble');
          else if(played.has('scramble')&&!played.has('pursuit')&&s.p.z>2530)once('pursuit');
          else once('road');
        }
        break;
      case 'field':
        if(s.area==='roadSupply'&&!current&&!next){
          if(!played.has('depot'))once('depot');
          else once('gateReply');
        }
        if(s.area==='fortSupply')once('battery');
        break;
      case 'falcon':
        if(s.scramble&&clearOf('sky'))once('westPad');
        else if(s.p.y>6)once('falcon');
        break;
      case 'bridge':
        if(s.p.z< -1880)once('bridge');
        break;
      case 'flight':
        if(s.gate===4){if(!clearOf('sky'))once('intercept');}
        else once('flight');
        break;
      case 'carry':
        once(dist(s.p,drop)<140&&s.p.y>18?'lower':'carry');
        break;
      case 'scout':once(clearOf('fort')?'flag':'scout');break;
      case 'hold':
        once(s.age>=13?'final':s.age>=4?'dodge':'inbound');
        break;
      case 'pickup':case 'won':break;
      case 'departure':
        if(!played.has('aboard')){played.add('aboard');say('aboard',true);}
        else if(s.age>7)once('home');
        break;
      default:once(stage);
    }
  }
  return {start,pause,mute,update,objective,say,clear,get id(){return current?.id;}};
}
