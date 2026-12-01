const folder='/games-3d/static/golden-fare/assets/sound/';
const clips=['sedan-horn','metal-impact','reaction-short','reaction-long'];
const limit=(x,min,max)=>Math.max(min,Math.min(max,x));

// Fetch during dispatch. Decoding and playback share the game audio context and mute bus.
export function roadAudio(){
  const files=clips.map(name=>fetch(folder+name+'.mp3').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null));
  let ctx,bus,hornVoice,held=false,vehicleHit=-10,lastCry=-10;
  const sounds=[],pairs=new WeakMap();
  function connect(context,output){
    ctx=context;bus=output;
    files.forEach(async(file,i)=>{
      try{const bytes=await file;if(bytes)sounds[i]=await ctx.decodeAudioData(bytes);}catch{}
    });
  }
  function chain(volume,pan=0,cutoff=10000){
    const gain=ctx.createGain(),panner=ctx.createStereoPanner(),filter=ctx.createBiquadFilter();
    filter.type='lowpass';filter.frequency.value=cutoff;panner.pan.value=limit(pan,-.82,.82);
    gain.gain.value=volume;filter.connect(gain).connect(panner).connect(bus);
    return {input:filter,gain,dispose(){filter.disconnect();gain.disconnect();panner.disconnect();}};
  }
  function releaseHorn(){
    held=false;const voice=hornVoice;if(!voice)return;
    const t=Math.max(ctx.currentTime,voice.started+.12);hornVoice=null;
    // Release the reed and let the resonant body die away.
    voice.out.gain.gain.cancelScheduledValues(t);voice.out.gain.gain.setTargetAtTime(.0001,t,.047);
    for(const node of voice.nodes)node.stop(t+.23);
  }
  function horn(){
    if(!ctx||held)return;held=true;
    const t=ctx.currentTime,out=chain(.0001,0,6200),nodes=[];
    if(sounds[0]){
      const source=ctx.createBufferSource();source.buffer=sounds[0];source.loop=true;
      source.loopStart=.104;source.loopEnd=.223;source.connect(out.input);source.start(t);nodes.push(source);
    }else{
      // Reeds cover a first press made while the recording is still decoding.
      for(const hz of [394,489]){
        const osc=ctx.createOscillator(),voice=ctx.createGain();osc.type='sawtooth';voice.gain.value=.12;
        osc.frequency.setValueAtTime(hz*.94,t);osc.frequency.exponentialRampToValueAtTime(hz,t+.035);
        osc.connect(voice).connect(out.input);osc.start(t);nodes.push(osc);
      }
    }
    out.gain.gain.exponentialRampToValueAtTime(.82,t+.017);
    nodes[0].onended=()=>out.dispose();hornVoice={started:t,out,nodes};
  }
  function thump(strength,out){
    const t=ctx.currentTime,osc=ctx.createOscillator(),g=ctx.createGain();
    osc.frequency.setValueAtTime(103+strength*1.2,t);osc.frequency.exponentialRampToValueAtTime(38,t+.16);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.4,t+.009);
    g.gain.exponentialRampToValueAtTime(.0001,t+.20);osc.connect(g).connect(out.input);
    osc.start(t);osc.stop(t+.23);osc.onended=()=>{osc.disconnect();g.disconnect();};
  }
  function hit(strength,kind,distance,pan){
    if(!ctx)return;
    const t=ctx.currentTime,weight=limit((strength-1)/15,.03,1);
    const volume=(.10+.82*Math.sqrt(weight))/(1+distance*.073);
    const out=chain(volume,pan,Math.min(12500,1400+8500*weight)/(1+distance*.012));
    thump(strength,out);
    if(sounds[1]){
      const src=ctx.createBufferSource();src.buffer=sounds[1];
      src.playbackRate.value=(kind==='building'?.84:1.03)*(1.12-.17*weight);
      src.connect(out.input);src.start(t);const duration=.17+.68*weight;
      out.gain.gain.setTargetAtTime(.0001,t+duration,.047);
      src.stop(t+duration+.22);src.onended=()=>out.dispose();
    }else{
      const n=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.38),ctx.sampleRate),wave=n.getChannelData(0);
      for(let i=0;i<wave.length;i++)wave[i]=(Math.random()*2-1)*Math.exp(-i/(wave.length*.13))*.76;
      const noise=ctx.createBufferSource();noise.buffer=n;noise.connect(out.input);noise.start(t);noise.onended=()=>out.dispose();
    }
  }
  function impact(e,cab){
    if(!ctx||e.strength<1.25)return;
    const mine=e.a===cab||e.b===cab,dx=e.x-cab.x,dz=e.z-cab.z,d=Math.hypot(dx,dz);
    if(!mine&&d>37)return;
    let contacts=pairs.get(e.a);if(!contacts){contacts=new WeakMap();pairs.set(e.a,contacts);}
    const t=ctx.currentTime;
    if(t-(contacts.get(e.b)??-10)<.31)return;contacts.set(e.b,t);
    if(mine)vehicleHit=t;
    hit(e.strength,e.kind,mine?0:d,(dx*Math.cos(cab.yaw)+dz*Math.sin(cab.yaw))/Math.max(5,d));
  }
  function bump(){
    if(!ctx||ctx.currentTime-vehicleHit<.14)return;
    vehicleHit=ctx.currentTime;hit(5,'post',0,0);
  }
  function reaction(number,pan){
    if(!ctx||ctx.currentTime-lastCry<1.0)return;
    const buffer=sounds[2+(number%2)];if(!buffer)return;
    lastCry=ctx.currentTime;const out=chain(.81,pan,6800),src=ctx.createBufferSource();
    src.buffer=buffer;src.playbackRate.value=number%3===0?1.04:.97;
    src.connect(out.input);src.start(ctx.currentTime);src.onended=()=>out.dispose();
  }
  return {connect,horn,releaseHorn,impact,bump,reaction};
}
