import {createSounds as wallSounds} from '../mars-shooter/sounds.js';

// Pre-render the breakable wall experiment's exact shot with no ambient bed.
// Every burst reuses these takes, including the stereo reflections.
let takes;
export function prepareBursts(){
  return takes??=Promise.all(Array.from({length:3},()=>{
    const context=new OfflineAudioContext(2,24000,44100);
    wallSounds({context,ambient:0}).shot();
    return context.startRendering().then(buffer=>{
      let peak=0;
      for(let i=0;i<2;i++)for(const value of buffer.getChannelData(i))peak=Math.max(peak,Math.abs(value));
      if(peak)for(let i=0;i<2;i++){
        const channel=buffer.getChannelData(i);
        for(let j=0;j<channel.length;j++)channel[j]*=.43/peak;
      }
      return buffer;
    });
  }));
}

// Bake once at load so the busiest combat frames only schedule playback.
// Each cue shares the same air, resonance and short valley reflection voices.
export function createSounds({context:ctx,bursts=[]}){
  const rate=44100,tau=2*Math.PI;
  const out=ctx.createGain(),mix=ctx.createGain();
  out.connect(mix).connect(ctx.destination);
  let seed=141;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function sample(duration,peak,compose){
    const buffer=ctx.createBuffer(2,Math.ceil(rate*duration),rate);
    const dry=new Float32Array(buffer.length);
    function voice(at,length,gain,from,to,attack=.002,noise=false){
      const begin=Math.floor(rate*at),count=Math.floor(rate*length);
      let phase=0,low=0,bass=0;
      for(let i=0;i<count&&begin+i<dry.length;i++){
        const u=i/count,t=i/rate;
        const f=from+(to-from)*(1-(1-u)**3);
        const env=Math.min(1,t/attack)*(1-u)**2;
        phase+=tau*f/rate;
        if(noise){
          low+=Math.min(.97,tau*f/rate)*(random()*2-1-low);
          bass+=tau*f*.19/rate*(low-bass);
          dry[begin+i]+=gain*env*(low-bass)*Math.sqrt(2100/f);
        }else dry[begin+i]+=gain*env*Math.sin(phase);
      }
    }
    const air=(...args)=>voice(...args,true);
    compose(air,voice);
    let max=0;
    for(let side=0;side<2;side++){
      const channel=buffer.getChannelData(side);
      const early=side?1187:891,late=side?6145:7493;
      let echo=0;
      for(let i=0;i<dry.length;i++){
        echo+=.19*((dry[i-late]||0)-echo);
        const value=dry[i]+.24*(dry[i-early]||0)+.33*echo;
        channel[i]=Math.tanh(value)*Math.min(1,(dry.length-1-i)/850);
        max=Math.max(max,Math.abs(channel[i]));
      }
    }
    for(let side=0;side<2;side++){
      const data=buffer.getChannelData(side);
      for(let i=0;i<data.length;i++)data[i]*=peak/max;
    }
    return (pan=0,level=1,pitch=1)=>{
      if(!out.gain.value)return;
      const src=ctx.createBufferSource(),stereo=ctx.createStereoPanner(),gain=ctx.createGain();
      src.buffer=buffer;src.playbackRate.value=pitch*(.95+random()*.1);
      stereo.pan.value=Math.max(-1,Math.min(1,pan));gain.gain.value=level;
      src.connect(stereo).connect(gain).connect(out);
      src.start();
    };
  }
  function report(air,tone){
    air(0,.085,1.15,7500,900,.0008);
    tone(.004,.31,.61,154,39);
    air(.01,.72,1.5,800,92,.009);
    air(.13,.83,.42,560,92,.045);
    // Mechanical double knock after the initial pressure wave.
    air(.21,.045,.44,4700,1900,.001);
    tone(.235,.08,.18,590,230);
  }
  const cannon=sample(1.1,.315,report);
  const distant=sample(.94,.21,(air,tone)=>{
    air(0,.11,.83,2800,460,.003);
    tone(.014,.28,.42,104,52);
    air(.02,.74,.96,570,126,.025);
  });
  const missile=sample(.85,.235,(air,tone)=>{
    air(0,.054,.98,5800,1700,.001);
    tone(.006,.14,.36,177,74);
    air(.012,.59,1.6,440,3400,.078);
    air(.03,.67,.85,1300,160,.057);
  });
  const incoming=sample(.75,.22,(air,tone)=>{
    air(0,.57,1.1,470,3200,.32);
    air(.26,.32,.9,4200,740,.085);
    tone(.13,.42,.11,1480,520,.2);
  });
  function impact(air,tone){
    air(0,.173,.91,8400,470,.001);
    for(const f of [348,782,1817,2903])tone(0,.15+random()*.22,.14,f,f*.91);
    air(.032,.29,.68,1240,220,.005);
  }
  const hit=sample(.58,.215,impact);
  const damage=sample(.81,.31,(air,tone)=>{
    impact(air,tone);
    tone(.004,.32,.65,188,50);
    air(.04,.51,1.1,590,120,.016);
  });
  const boom=sample(1.55,.34,(air,tone)=>{
    air(0,.17,1.14,6200,525,.002);
    tone(.017,.52,.69,99,29,.015);
    air(.005,1.3,1.5,960,82,.026);
    air(.17,1.1,.65,450,61,.07);
    for(let j=0;j<16;j++)air(.08+random()*.61,.025+random()*.08,.21,4300,790,.002);
  });
  // Cabin perspective. A pair of pressure pulses per revolution, a
  // low gearbox note and a quieter, airier turbine behind the blades.
  // Bake a loop once so entering an aircraft never allocates new voices.
  const cabin=ctx.createBuffer(2,rate*4,rate);
  const overlap=Math.round(rate*.08);
  let peak=0;
  for(let side=0;side<2;side++){
    const data=cabin.getChannelData(side);
    let air=0,mid=0,bass=0;
    for(let i=0;i<data.length+overlap;i++){
      const t=i/rate,phase=tau*t;
      const rotation=3.5*phase+.016*Math.sin(phase*1.25);
      const blade=2*rotation+side*.09;
      const pulse=(.5+.5*Math.cos(blade))**5*(1+.16*Math.cos(rotation));
      const flutter=phase*84+.28*Math.sin(blade);
      air+=.32*(random()*2-1-air);
      mid+=.071*(air-mid);bass+=.009*(mid-bass);
      const chop=(.21+pulse)*(.37*Math.sin(flutter)+.21*Math.sin(2*flutter)+2.4*(mid-bass));
      const turbine=.072*Math.sin(phase*422+.7*Math.sin(phase*1.5)+side*.24)
        +.036*Math.sin(phase*846+.4*Math.sin(blade))+.17*(air-mid);
      const value=Math.tanh(chop+turbine+.12*Math.sin(phase*105));
      const k=i%data.length;
      data[k]=i<data.length?value:data[k]*(k/overlap)+value*(1-k/overlap);
      peak=Math.max(peak,Math.abs(data[k]));
    }
  }
  const engine=ctx.createBufferSource(),power=ctx.createGain();
  engine.buffer=cabin;engine.loop=true;power.gain.value=0;
  engine.connect(power).connect(out);engine.start();
  let lastLoad=-1;
  return {
    setFlight(load=0){
      // Negative means outside the aircraft. Zero is an idling engine.
      const next=load<0?-1:Math.round(Math.min(load,1)*32)/32;
      if(lastLoad===next)return;
      lastLoad=next;
      const now=ctx.currentTime;
      power.gain.setTargetAtTime(next<0?0:(.142+.093*next)/peak,now,next<0 ? .035 : .12);
      engine.playbackRate.setTargetAtTime(.94+.14*Math.max(0,next),now,.24);
    },
    duckEffects(talking){
      mix.gain.setTargetAtTime(talking ? .38 : 1,ctx.currentTime,talking ? .022 : .24);
    },
    setMuted(muted){out.gain.value=muted?0:1;},
    cannon,missile,hit,damage,incoming,
    machineGun(pan=0,enemy=false){
      if(!out.gain.value)return;
      const level=enemy ? .22 : .54;
      if(!bursts.length){hit(pan,level,1.5);return;}
      const src=ctx.createBufferSource(),stereo=ctx.createStereoPanner(),gain=ctx.createGain();
      src.buffer=bursts[Math.floor(random()*bursts.length)];
      src.playbackRate.value=(enemy ? .83 : .97)+.06*random();
      stereo.pan.value=Math.max(-1,Math.min(1,pan));gain.gain.value=level;
      src.connect(stereo).connect(gain).connect(out);
      src.start();
    },
    enemyGun(pan=0,air=false,heavy=false){
      if(air)missile(pan,.78,.76);
      else distant(pan,heavy?1.26:1,heavy?.72:1);
    },
    explosion(size=1){boom(0,Math.min(1,size),1.12-.19*size);}
  };
}
