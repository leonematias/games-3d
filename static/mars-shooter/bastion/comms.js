import {takes} from './takes.js';

// One shared radio channel. A distress call can interrupt chatter, never a film.
export async function squadRadio(g,bus){
  const {music,state}=g,ctx=music.music.context;
  const [bank,breath]=await Promise.all(['squad','suit'].map(async name=>{
    const file=await fetch(new URL('./audio/'+name+'.mp3',import.meta.url));
    return ctx.decodeAudioData(await file.arrayBuffer());
  }));
  const pulse=ctx.createBufferSource(),gain=ctx.createGain();
  pulse.buffer=breath;pulse.loop=true;pulse.connect(gain);gain.connect(bus);gain.gain.value=0;pulse.start();
  let current,send,until=0,priority=0,caption=null,lastLevel=-1,lastBreath=-1;
  const repeat=new Set();
  // Fade the outgoing transmission on urgent interruptions, even when a
  // medic and a command acknowledgement arrive on the same frame.
  function release(){
    if(!current)return;
    send.gain.cancelScheduledValues(ctx.currentTime);
    send.gain.setTargetAtTime(0,ctx.currentTime,.006);current.stop(ctx.currentTime+.032);
    current=null;
  }
  function say(key,rank=1,gap=Infinity){
    if(state.time<until&&rank<=priority)return false;
    if(key.startsWith('ack')){
      if(repeat.delete(key))key=key.replace('ack','again');
      else repeat.add(key);
    }
    const [name,words,start,duration]=takes[key];
    if(duration+.55>gap)return false;
    release();g.mix.speech(true,rank>=3);
    current=ctx.createBufferSource();current.buffer=bank;send=ctx.createGain();
    current.connect(send).connect(bus);
    const node=send,source=current;
    source.onended=()=>{
      node.disconnect();source.disconnect();
      if(current===source){current=null;g.mix.speech(false);}
    };
    current.start(ctx.currentTime+.038,start,duration);
    priority=rank;until=state.time+duration+.55;caption={key,name,words};
    return true;
  }
  function update(danger,losses,quiet=false){
    if(state.time>=until)caption=null;
    const pressure=quiet?1:Math.max(0,1-state.hp/45);
    const level=quiet?0:caption?(priority>=3?.34:.5):Math.min(1,.69+losses*.018+danger*.16);
    if(level!==lastLevel){music.music.duck(level,caption?.11:.65);lastLevel=level;}
    if(pressure!==lastBreath){
      gain.gain.setTargetAtTime(pressure*.74,ctx.currentTime,.2);
      lastBreath=pressure;
    }
  }
  function cancel(key){
    if(key!==undefined&&caption?.key!==key)return;
    release();g.mix.speech(false);until=0;caption=null;
  }
  function clear(){
    cancel();lastLevel=lastBreath=-1;
    gain.gain.setTargetAtTime(0,ctx.currentTime,.045);
  }
  return {bank,say,update,cancel,clear,resume(){lastLevel=-1;},get caption(){return caption;}};
}
