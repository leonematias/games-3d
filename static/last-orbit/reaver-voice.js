// Two uneven vocal folds feed moving throat resonances and a noisy upper
// rasp. Bake a short bank once, then vary pitch and location per utterance.
const calls={
  growl:{duration:1.23,pitch:[49,68,57,79,42],throat:[250,465,320],grit:.18,level:.44},
  strike:{duration:1.07,pitch:[81,192,146,113,55],throat:[455,1160,290],grit:.37,level:.74},
  wound:{duration:.49,pitch:[158,295,197,112,68],throat:[790,1420,620],grit:.32,level:.53},
  rupture:{duration:.87,pitch:[228,172,261,97,49],throat:[1310,835,450],grit:.45,level:.62},
  collapse:{duration:1.85,pitch:[136,182,82,54,29],throat:[915,420,195],grit:.31,level:.63}
};
const tau=2*Math.PI;
function contour(points,u){
  const t=u*(points.length-1),i=Math.min(points.length-2,Math.floor(t));
  return points[i]+(points[i+1]-points[i])*(t-i);
}
function cavity(rate,width){
  let y=0,prev=0;
  const r=Math.exp(-Math.PI*width/rate);
  return (x,hz)=>{
    const out=(1-r)*x+2*r*Math.cos(tau*hz/rate)*y-r*r*prev;
    prev=y;y=out;return out;
  };
}
export function renderCry(ctx,name,recipe=calls[name]){
  const {duration,pitch,throat,grit,level,pulse,attack}=recipe;
  const rate=ctx.sampleRate,n=Math.round(duration*rate);
  const buffer=ctx.createBuffer(2,n+Math.round(rate*.62),rate);
  const low=cavity(rate,95),mid=cavity(rate,180),high=cavity(rate,480);
  const dry=new Float32Array(n);
  let phase=0,sub=0,prev=0,peak=0,seed=n;
  for(let i=0;i<n;i++){
    const t=i/rate,u=i/n;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const hiss=seed/2147483648-1;
    const tremor=Math.sin(93*t+1.7*Math.sin(51*t))+.45*Math.sin(237*t);
    const f=contour(pitch,Math.sqrt(u))*(1+.059*tremor+.06*hiss);
    phase+=tau*f/rate;sub+=tau*f*(.485+.04*Math.sin(t*29))/rate;
    const source=Math.tanh(3*Math.sin(phase+.65*Math.sin(sub*3))+1.6*Math.sin(sub))+grit*hiss;
    const breath=source-prev*.94;prev=source;
    const vowel=contour(throat,u)*(1+.043*tremor);
    const body=low(breath,vowel)+1.7*mid(breath,760+vowel*1.19)+2*high(breath,2450+vowel*.75);
    const env=Math.min(1,t/(attack??(name==='growl'?.21:.019)))*(1-u**2.3)*(.8+.13*tremor);
    // An optional flutter for mandibles, gill valves and rattling plates.
    const gate=pulse?.16+.84*(.5+.5*Math.cos(tau*t*contour(pulse,u)+.3*tremor))**2:1;
    dry[i]=env*gate*Math.tanh(body*2.9+.28*Math.sin(sub)*source);
  }
  recipe.texture?.(dry,rate,name);
  for(let side=0;side<2;side++){
    const data=buffer.getChannelData(side);
    data.set(dry);
    for(const [delay,gain] of [[.037,.25],[.083,-.21],[.137,.14],[.211,.095]]){
      const lag=Math.round(rate*delay*(side?1.12:1));
      for(let i=lag;i<data.length;i++)data[i]+=gain*data[i-lag];
    }
    // Remove DC from the nonlinear throat before normalizing the pair.
    let bias=0;
    const coefficient=1-Math.exp(-tau*18/rate);
    for(let i=0;i<data.length;i++){
      bias+=coefficient*(data[i]-bias);data[i]-=bias;
      peak=Math.max(peak,Math.abs(data[i]));
    }
  }
  for(let side=0;side<2;side++){
    const data=buffer.getChannelData(side);
    for(let i=0;i<data.length;i++)data[i]*=level/peak;
  }
  return buffer;
}

export function creatureVoice(ctx,library=calls,limit=4,destination=ctx.destination,texture=null){
  const bus=ctx.createGain(),limiter=ctx.createDynamicsCompressor();
  limiter.threshold.value=-9;limiter.ratio.value=6;limiter.attack.value=.003;
  bus.connect(limiter).connect(destination);
  const bank=new Map(),live=new Set();
  let muted=false;
  function warm(){
    if(bank.size)return;
    for(const [name,recipe] of Object.entries(library))bank.set(name,renderCry(ctx,name,texture?{...recipe,texture}:recipe));
  }
  function play(name,pan,level=1){
    if(muted)return;
    warm();
    const source=ctx.createBufferSource(),stereo=ctx.createStereoPanner();
    source.buffer=bank.get(name);source.playbackRate.value=.87+Math.random()*.2;
    stereo.pan.value=Math.max(-.85,Math.min(.85,pan));
    const gain=ctx.createGain();gain.gain.value=level;
    source.connect(stereo).connect(gain).connect(bus);
    source.onended=()=>{live.delete(source);source.disconnect();stereo.disconnect();gain.disconnect();};
    if(live.size>=limit){const oldest=live.values().next().value;oldest.stop();live.delete(oldest);}
    live.add(source);source.start();
  }
  function stop(){for(const src of live)src.stop();live.clear();}
  return {warm,play,stop,mute(value){muted=value;if(value)stop();}};
}
