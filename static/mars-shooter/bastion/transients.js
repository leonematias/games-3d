// Short stereo gestures for the two repeating bursts. Bake variations once.
// Reflections get darker with time and start on different sides of the fort.
export function bursts(ctx,out){
  const sr=ctx.sampleRate,tau=Math.PI*2;
  function take(heavy,j){
    const clip=ctx.createBuffer(2,Math.ceil(sr*(heavy?.73:.53)),sr);
    const dry=new Float32Array(clip.length);
    let seed=947+(heavy?271:0)+j*41;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2147483648-1);
    const pole=hz=>1-Math.exp(-tau*hz/sr);
    const a=pole(heavy?132:227),b=pole(heavy?810:1310),c=pole(5200);
    let low=0,mid=0,top=0,phase=0;
    const pitch=(heavy?67:104)*(1+.075*rand());
    for(let i=0;i<dry.length;i++){
      const t=i/sr,x=rand();
      low+=a*(x-low);mid+=b*(x-mid);top+=c*(x-top);
      phase+=tau*pitch*(.68+1.14*Math.exp(-t*61))/sr;
      const crack=(.67*(x-top)+top)*Math.exp(-t*(heavy?79:114));
      const punch=(.47*Math.sin(phase)+low*3.45+(mid-low)*1.9)*Math.exp(-t*(heavy?17:29));
      const tick=t-(heavy?.033:.042);
      const tail=tick<0?0:(.24*(top-mid)+.14*Math.sin(tau*732*tick))*Math.exp(-tick*119);
      dry[i]=.74*Math.tanh(1.4*(crack+(heavy?1.32:1)*punch+(heavy?2.1:1)*tail))*Math.min(1,t*3800);
    }
    for(let k=0;k<2;k++){
      const data=clip.getChannelData(k);
      data.set(dry);
      for(const [offset,gain] of [[.027,.24],[.058,-.19],[.117,.15],[.181,.088],[.29,-.054]]){
        const lag=Math.round(sr*offset*(1+rand()*.16));
        let echo=0;
        for(let i=lag;i<data.length;i++){
          echo+=.26*(dry[i-lag]-echo);
          data[i]+=echo*gain;
        }
      }
    }
    return clip;
  }
  const banks=[false,true].map(heavy=>Array.from({length:4},(_,i)=>take(heavy,i)));
  const count=[0,0];
  return (index,level,pan)=>{
    const source=ctx.createBufferSource(),gain=ctx.createGain(),stereo=ctx.createStereoPanner();
    source.buffer=banks[index][count[index]++%4];
    source.playbackRate.value=.961+Math.random()*.078;
    stereo.pan.value=pan;gain.gain.value=level;
    source.connect(stereo).connect(gain).connect(out);
    source.onended=()=>{source.disconnect();stereo.disconnect();gain.disconnect();};
    source.start();
  };
}
