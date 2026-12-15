// The pressure drops just before collapse. A separate cue signals a full cell.
export function hadesSound({context:ctx,effects},collapse){
  const rate=ctx.sampleRate;
  function synth(ready){
    const clip=ctx.createBuffer(2,Math.ceil(rate*(ready?.58:collapse+1.2)),rate);
    for(let side=0;side<2;side++){
      const wave=clip.getChannelData(side);
      let seed=7381+side*509,mid=0,bass=0,deep=0;
      const tone=cycles=>Math.sin(6.2831853*cycles);
      for(let i=0;i<wave.length;i++){
        const t=i/rate;
        if(ready){
          const ping=u=>u<0?0:Math.min(1,u*260)*Math.exp(-u*10)*(.09*tone(621*u)+.05*tone(1243*u));
          wave[i]=ping(t)+ping(Math.max(0,t-.125)*1.5);
          continue;
        }
        const n=((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648)-1;
        mid+=.24*(n-mid);bass+=.042*(n-bass);deep+=.009*(n-deep);
        const u=t-collapse,x=Math.min(1,t/collapse);
        if(u<0){
          const pulse=Math.min(1,t*18)*Math.min(1,Math.max(0,(-u-.063)*17));
          const phase=42*t+39*t*t+12*t*t*t;
          const whine=tone(phase*3.003+side*.39)+.42*tone(phase*3.96);
          const swirl=1+.57*tone(t*(2+3*x)+side*.5);
          wave[i]=.22*tone(57*t+2.1*(1-Math.exp(-64*t)))*Math.exp(-t*11)+
            pulse*(.13*tone(phase)+.105*tone(phase*.51)+.052*whine*x+.52*bass*swirl+.18*mid*x);
        }else{
          const boom=a=>a<0?0:Math.min(1,a*470)*Math.exp(-4.6*a)*
            (.63*tone(39*a+3.2*(1-Math.exp(-28*a)))+.23*tone(86*a)+1.75*deep);
          const hiss=(mid-bass)*Math.exp(-18*u)+1.36*bass*Math.exp(-5*u);
          wave[i]=.88*Math.tanh(boom(u)+.43*boom(u-.133-side*.018)+.24*boom(u-.32+side*.021)+hiss);
        }
      }
    }
    return clip;
  }
  const cast=synth(false),charged=synth(true);
  let playing;
  function stop(){playing?.stop();playing=null;}
  function play(clip){
    stop();playing=ctx.createBufferSource();playing.buffer=clip;
    playing.connect(effects);playing.start();
  }
  return {start:()=>play(cast),ready:()=>play(charged),stop};
}
