// A looping stereo bed under a short ignition and a soft release. The
// scheduled release also covers a cut, tab switch or lost key-up event.
export function fireSound(ctx,out,story=false){
  const buffers=new Map(),voices=new Map();
  function make(heavy){
    const rate=ctx.sampleRate,n=rate*(story?5:3),buffer=ctx.createBuffer(2,n,rate);
    let seed=heavy?27:78;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1);
    const alpha=hz=>1-Math.exp(-6.283*hz/rate);
    const a=alpha(heavy?95:148),b=alpha(heavy?485:735),c=alpha(3100);
    let low=0,mid=0,air=0,rumble=0,crackle=0;
    let pressure=0,pop=0,swirl=0;
    const l=buffer.getChannelData(0),r=buffer.getChannelData(1);
    for(let i=0;i<n;i++){
      const t=i/rate,w=random();
      low+=(w-low)*a;mid+=(w-mid)*b;air+=(w-air)*c;
      rumble+=(random()-rumble)*.0012;
      if(random()>.9989)crackle=.28;
      crackle*=.986;
      const swell=.83+.1*Math.sin(t*19+2*Math.sin(5*t))+.07*Math.sin(t*41)+rumble*2;
      const roar=Math.tanh((low*(heavy?4.4:2.54)+mid*.77+(air-mid)*.22)*swell);
      if(story){
        // Deep unsteady pulses for the tower, sharp little embers for the hand stream.
        pressure+=.00054*(random()-pressure);
        swirl+=(heavy?.012:.024)*(random()-swirl);
        if(random()>(heavy?.9992:.998))pop=.27+random()*.13;
        pop*=heavy?.989:.979;
        const flutter=Math.sin(t*(heavy?57:82)+5*Math.sin(t*4)+pressure*45);
        const flow=.69+(heavy?.19:.085)*flutter+.13*Math.sin(t*17+Math.sin(t*23))+pressure*3;
        const wash=heavy?low*4.35+mid*.41+swirl*1.06:low*1.35+mid*.88+(air-mid)*.32;
        const body=Math.tanh(wash*flow)*.92;
        const edge=Math.min(1,i/350,(n-1-i)/350);
        l[i]=edge*(body+pop*(w-mid)+swirl*.22);
        r[i]=edge*(body+pop*(random()-air)-swirl*.22);
        continue;
      }
      const fade=Math.min(1,i/160,(n-1-i)/160);
      l[i]=fade*(roar+w*crackle+random()*.027);
      r[i]=fade*(roar-w*crackle*.38+random()*.027);
    }
    return buffer;
  }
  function play(id,heavy,volume,pan){
    const now=ctx.currentTime,tail=story?(heavy?.26:.17):(heavy?.36:.15);
    let v=voices.get(id);
    const start=!v||now>v.until;
    if(start){
      if(!buffers.has(heavy))buffers.set(heavy,make(heavy));
      const src=ctx.createBufferSource(),amp=ctx.createGain(),stereo=ctx.createStereoPanner();
      src.buffer=buffers.get(heavy);src.loop=true;src.playbackRate.value=heavy?.83:1;
      src.connect(amp);amp.connect(stereo);stereo.connect(out);
      amp.gain.value=0;src.start(now,heavy||story?Math.random()*2:0);
      v={src,amp,stereo};voices.set(id,v);
      src.onended=()=>{src.disconnect();amp.disconnect();stereo.disconnect();if(voices.get(id)===v)voices.delete(id);};
    }
    v.stereo.pan.setTargetAtTime(pan,now,.04);
    const a=v.amp.gain;
    a.cancelScheduledValues(now);
    a.setTargetAtTime(volume,now,.022);v.until=now+tail;
    a.setTargetAtTime(0,v.until,story?.105:.065);v.src.stop(v.until+(story?.6:.32));
    return start;
  }
  function clear(){
    for(const v of voices.values()){
      const t=ctx.currentTime;
      v.amp.gain.cancelScheduledValues(t);v.amp.gain.setTargetAtTime(0,t,.022);v.src.stop(t+.12);
    }
    voices.clear();
  }
  return {play,clear};
}
