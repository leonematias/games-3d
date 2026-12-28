import {cycle} from './arrows.js';
// Procedural layers work in live and offline audio contexts. Use one pooled
// noise source and a short diffuse stereo return for distant forest echoes.
export function createSounds({context:ctx,destination=ctx.destination,forest=ctx.createGain()}){
  const rnd=(a,b)=>a+(b-a)*Math.random();
  const rate=ctx.sampleRate;
  const master=ctx.createGain(),limiter=ctx.createDynamicsCompressor();
  master.gain.value=.7;limiter.threshold.value=-12;limiter.ratio.value=5;
  limiter.attack.value=.004;limiter.release.value=.21;
  master.connect(limiter).connect(destination);
  function buffer(duration,channels,fn){
    const b=ctx.createBuffer(channels,Math.ceil(duration*rate),rate);
    for(let c=0;c<channels;c++){
      const data=b.getChannelData(c);
      for(let i=0;i<data.length;i++)data[i]=fn(i/rate,i);
    }
    return b;
  }
  const noise=buffer(3,1,()=>rnd(-1,1)),echo=ctx.createConvolver();
  let low=0;
  echo.buffer=buffer(1.2,2,t=>t<.035?0:(low=.67*low+.33*rnd(-1,1))*Math.exp(-5*t));
  const wet=ctx.createGain();wet.gain.value=.25;
  echo.connect(wet).connect(master);
  // Keep the forest on its own bus. Duck even calls that started before
  // the sights came up, leaving footsteps, impacts and the pulse distinct.
  forest.connect(master);
  let output=master;
  const background=fn=>(...args)=>{
    output=forest;
    try{fn(...args);}finally{output=master;}
  };
  function voice(source,seconds,gain,pan,delay,attack,decay,filter){
    const t=ctx.currentTime+delay,out=ctx.createGain(),stereo=ctx.createStereoPanner();
    const value=out.gain;
    value.setValueAtTime(0,t);value.linearRampToValueAtTime(gain,t+attack);
    value.exponentialRampToValueAtTime(gain*decay,t+seconds*.72);
    value.exponentialRampToValueAtTime(.00001,t+seconds);
    if(Array.isArray(pan)){
      stereo.pan.setValueAtTime(pan[0],t);
      stereo.pan.linearRampToValueAtTime(pan[1],t+seconds);
    }else stereo.pan.value=pan;
    (filter||source).connect(out).connect(stereo).connect(output);
    if(output===master)stereo.connect(echo);
    source.start(t);source.stop(t+seconds+.02);
  }
  function air(start,end,seconds,gain,pan=0,delay=0,q=.8,attack=.008,decay=.08){
    const t=ctx.currentTime+delay;
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    src.buffer=noise;src.loop=true;src.playbackRate.value=rnd(.83,1.22);
    filter.type='bandpass';filter.Q.value=q;
    filter.frequency.setValueAtTime(start,t);
    filter.frequency.exponentialRampToValueAtTime(end,t+seconds);
    src.connect(filter);voice(src,seconds,gain,pan,delay,attack,decay,filter);
  }
  function tone(hz,to,seconds,gain,pan=0,delay=0,attack=.003,decay=.024){
    const src=ctx.createOscillator(),t=ctx.currentTime+delay;
    src.frequency.setValueAtTime(hz,t);
    src.frequency.exponentialRampToValueAtTime(to,t+seconds);
    voice(src,seconds,gain,pan,delay,attack,decay);
  }
  function knock(pan,delay=0,gain=1){
    const f=rnd(280,345);
    air(1900,600,.076,.38*gain,pan,delay);
    tone(f,f*.74,.079,.15*gain,pan,delay);
    tone(2.54*f,2.31*f,.044,.059*gain,pan,delay);
  }
  // Pressure pulses with variable pitch, irregular closure and subharmonic
  // vibration. Three changing resonances give the throat weight and rasp.
  function throatSample(start,peak,end,length){
    const speed=rnd(.91,1.08);
    let phase=0,period=1,turbulence=0;
    return buffer(length,1,t=>{
      const u=t/length,k=u<.09?u/.09:Math.pow((1-u)/.91,.72);
      const strain=.84+.1*Math.sin(28*t+2*Math.sin(12*t))+.18*Math.cos(t*11);
      const f=((u<.09?start:end)*(1-k)+peak*k)*strain;
      phase+=speed*period*f*(1+.1*Math.sin(87*t)+.054*Math.sin(41*t))/rate;
      if(phase>=2){phase-=2;period=rnd(.64,1.32);}
      const v=phase%1,pulse=(Math.exp(-v*5)-.2)*(phase<1?1:.54);
      turbulence=.64*turbulence+rnd(-.31,.31);
      return (pulse*1.25+turbulence*(.76+Math.abs(pulse)))*(.88+.12*Math.sin(t*102));
    });
  }
  function throat(start,peak,end,length,gain,pan,delay=0){
    playThroat(throatSample(start,peak,end,length),gain,pan,delay);
  }
  function playThroat(clip,gain,pan,delay=0){
    const speed=rnd(.96,1.04),length=clip.duration/speed;
    for(const [f,to,volume,q] of [[135,68,1.4,1.4],[480,285,.84,1.3],[1680,640,.54,2.6]]){
      const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
      src.buffer=clip;src.playbackRate.value=speed;src.connect(filter);
      filter.type='bandpass';filter.Q.value=q;
      filter.frequency.setValueAtTime(f*.7,ctx.currentTime+delay);
      filter.frequency.linearRampToValueAtTime(f*1.18,ctx.currentTime+delay+length*.12);
      filter.frequency.exponentialRampToValueAtTime(to,ctx.currentTime+delay+length);
      voice(src,length,volume*gain,pan,delay,length*.12,.54,filter);
    }
  }
  function stomp(pan=0,gain=1,delay=0){
    const f=rnd(79,102);
    tone(f,29,.43,.43*gain,pan,delay,.013);
    air(190,59,.38,.94*gain,pan,delay);
    air(2600,450,.27,.29*gain,pan,delay+.016);
    air(700,170,.36,.32*gain,pan,delay+.09);
  }
  // Breath pressure drives a nasal, reedy fundamental and two formants.
  // Render the calls once. Stampede frames only start pooled buffer voices.
  const calls=[0,1].map(short=>{
    let phase=0,breath=0;
    const duration=short?1.03:1.76;
    return buffer(duration,1,t=>{
      const u=t/duration;
      const pressure=Math.min(1,7*u)*Math.min(1,(1-u)*3);
      const strain=1+.023*Math.sin(31*t)+.009*Math.sin(108*t);
      const f=(short?131:98)*(1+.64*pressure-.22*u+.079*Math.sin(8*t))*strain;
      phase+=2*Math.PI*f/rate;
      breath=breath*.78+rnd(-.2,.2);
      const a=phase+.16*breath;
      const harmonics=Math.sin(a)+.5*Math.sin(2*a)+.36*Math.sin(3*a)+.18*Math.sin(5*a);
      return pressure*(.41*harmonics+.19*breath+.14*Math.sin(a*.5));
    });
  });
  function trumpet(pan=0,gain=1,short=false){
    const sound=calls[+short];
    for(const [frequency,q,level] of [[215,1.1,.76],[550,2,.49],[1120,3,.23]]){
      const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
      src.buffer=sound;src.connect(filter);
      filter.type='bandpass';filter.Q.value=q;filter.frequency.value=frequency;
      voice(src,sound.duration,level*gain,pan,0,.115,.62,filter);
    }
    air(1200,260,.59,.29*gain,pan,.04,.9,.1);
  }
  function reply(pan=0,gain=1){trumpet(pan,gain*.8,true);}
  function rush(pan=0,gain=1){
    tone(rnd(105,143),47,.184,.34*gain,pan);
    air(430,85,.18,.58*gain,pan);
    air(1800,440,.103,.32*gain,pan,.02);
  }
  // The first arrow starts a roar in the same frame as the impact.
  // Prepare those long waveforms before the simulation clock starts.
  const layers={
    stalker:throatSample(72,125,52,1.15),
    bark:throatSample(103,149,67,.43),
    ancient:throatSample(37,69,23,2.06),
    butcher:throatSample(109,173,62,.47),
    growl:throatSample(47,86,31,1.64),
    rasp:throatSample(66,132,38,1.21),
    pain:throatSample(118,166,74,.45)
  };
  function roar(pan=0,gain=1,pitch=1){
    if(pitch>1){
      playThroat(layers.stalker,.8*gain,pan);
      air(1290,340,.81,.45*gain,pan,.11);
      playThroat(layers.bark,.28*gain,pan,.84);
      return;
    }
    if(pitch<.9){
      playThroat(layers.ancient,.88*gain,pan);
      tone(66,32,1.74,.26*gain,pan,.12,.28,.56);
      air(510,97,1.72,.45*gain,pan,.21);
      return;
    }
    if(pitch<1)playThroat(layers.butcher,.52*gain,pan,.64);
    playThroat(layers.growl,.86*gain,pan);
    playThroat(layers.rasp,.44*gain,pan,.16);
    air(780,130,.97,.47*gain,pan,.15,.79,.1,.32);
    tone(73,36,1.31,.17*gain,pan,.06,.13,.31);
  }
  function bite(pan=0,gain=1){
    throat(84,124,42,.53,.78*gain,pan);
    air(430,2900,.34,.64*gain,pan,.1,.6,.12);
    air(5100,1200,.08,.58*gain,pan,.44);knock(pan,.43,1.64);tone(125,39,.27,.47*gain,pan,.44);
  }
  function hit(pan=0,gain=1){playThroat(layers.pain,.43*gain,pan);air(1850,240,.39,.41*gain,pan,0,1.3,.026,.27);}
  function impact(pan=0,gain=1,heavy=false){
    tone(heavy?127:163,49,.19,(heavy?.52:.26)*gain,pan);
    knock(pan,.023,gain*(heavy?1.15:.58));
    air(2400,245,.167,.53*gain,pan);tone(240,55,.165,.22*gain,pan);
    for(let i=0;i<5;i++)air(950,330,.056,.26*gain,pan,rnd(.01,.12),2.2);
  }
  function death(pan=0,gain=1){
    throat(83,126,19,2.12,.91*gain,pan);
    air(730,140,1.54,.47*gain,pan,.31,1.1,.1,.41);
    stomp(pan,gain*1.45,1.32);stomp(pan,gain*.7,1.67);
    air(2700,180,1.02,.32*gain,pan,1.27);
  }
  function barkHit(pan=0,gain=1){
    knock(pan,0,gain*1.45);
    tone(175,98,.17,.22*gain,pan);
    for(let i=0;i<4;i++)air(4200,1300,.074,.32*gain,pan,.013*i,1.7,.002);
  }
  function dirtHit(pan=0,gain=1){
    air(620,120,.16,.71*gain,pan);air(2800,500,.23,.41*gain,pan,.012);
  }
  function waterHit(pan=0,gain=1){
    air(650,3800,.12,.62*gain,pan);
    air(4600,650,.33,.54*gain,pan,.053);
    for(let i=0;i<4;i++)tone(rnd(340,620),940,.064,.054*gain,pan,.09+.044*i);
  }
  function pluck(){air(790,2400,.14,.29,-.16);knock(-.12,.082,.62);}
  function shot(){
    // A short burst travels around a lossy string delay. A second, slightly
    // detuned loop and a high transient separate the snap from the pawl.
    const f=rnd(226,252);
    for(const pitch of [f,1.035*f]){
      const n=Math.round(rate/pitch),line=new Float32Array(n);
      for(let i=0;i<n;i++)line[i]=rnd(-1,1);
      const twang=buffer(.28,1,(_,i)=>{
        const j=i%n,val=line[j];
        line[j]=.982*(val*.47+line[(j+1)%n]*.53);
        return val;
      });
      const src=ctx.createBufferSource();src.buffer=twang;
      src.playbackRate.setValueAtTime(1.39,ctx.currentTime);
      src.playbackRate.exponentialRampToValueAtTime(.94,ctx.currentTime+.087);
      voice(src,.27,.29,.09,.004,.003,.17);
    }
    air(5100,1060,.071,.56,.12,0,.72,.002);
    air(3600,370,.175,.28,[.19,-.13],.015);
    // Resonant stock, the shaft passing the ear, then two pawl teeth
    // and the locking detent. Keep the feed sounds on the mechanism clock.
    const body=rnd(128,146);
    tone(body,63,.168,.39,.09,0,.002,.05);
    tone(body*2.18,145,.087,.14,.12,.006);
    air(840,174,.132,.52,.12,.002,.86,.002);
    air(2900,720,.184,.28,[.24,-.09],.024,4.6,.019,.16);
    tone(1620,870,.143,.032,[.17,-.07],.025,.021,.23);
    air(510,1350,cycle*.51,.21,-.12,cycle*.28);
    knock(-.1,cycle*.38,.43);knock(.07,cycle*.56,.42);
    knock(.14,cycle*.88,.84);
    air(1190,230,.23,.11,-.37,.135);
  }
  function swish(){
    air(380,2280,.18,.52,[.45,-.13],0,1.3,.061,.32);
    air(1450,180,.23,.41,[-.13,-.32],.064,.73,.021);
  }
  function whirl(){
    swish();
    for(let i=0;i<4;i++)air(1150,215,.119,.57/(1+i*.3),.11,i*.127+.08,1.85,.025,.34);
  }
  function plant(){
    knock(.09,0,1.46);tone(158,53,.23,.37,.12);
    air(1220,115,.27,.39,.13,.012);
  }
  function wound(){
    air(3600,720,.14,.53,[-.5,.42]);tone(104,31,.46,.48);
    air(240,470,.38,.49,0,.04,1.6,.02,.34);
  }
  function bind(){
    // Two folds of cloth sliding over one another, followed by a tight tug.
    air(1350,530,.4,.36,[-.26,.18],0,.46,.074,.36);
    air(2050,920,.31,.34,[.18,-.24],.26,.68,.056,.39);
    air(810,165,.13,.49,.03,.56,.6,.012,.23);
  }
  function drink(){
    for(let i=0;i<3;i++){
      const f=rnd(320,550);
      tone(f,f*1.9,.113,.125,-.1,i*.19,.018);
      air(820,270,.21,.36,-.1,i*.19,1,.016,.28);
    }
  }
  function sneak(){air(540,137,.28,.216,0,0,.67,.025,.13);air(1830,490,.18,.089,.11,.05);}
  function call(pan=0,gain=1,pitch=1){
    throat(74*pitch,110*pitch,47*pitch,1.93/pitch,.43*gain,pan);
    air(425,182,1.84,.26*gain,pan,0,2,.32,.32);
  }
  function sniff(pan=0,gain=1){
    air(170,1320,.41,.35*gain,pan);
    air(230,980,.28,.28*gain,pan,.51);
  }
  function snapBranch(pan=0,gain=1){
    knock(pan,0,1.38*gain);knock(pan,.063,.81*gain);
    air(3900,730,.22,.72*gain,pan);
    air(1750,340,.56,.34*gain,pan,.07);
    throat(51,72,41,.65,.34*gain,pan,.31);
  }
  function breakWood(pan=0,gain=1){
    air(4300,580,.24,.82*gain,pan);knock(pan,.02,1.42*gain);
    stomp(pan,gain,.07);
    for(let i=0;i<6;i++)knock(pan,.13+rnd(.02,.47),rnd(.3,.69)*gain);
  }
  function rattle(pan=0,gain=1){
    for(let i=0;i<11;i++){
      const delay=i*.071+rnd(0,.04);
      knock(pan,delay,.93*gain);
      tone(rnd(1040,1670),770,.086,.15*gain,pan,delay);
    }
  }
  function step(){air(270,73,.21,.56);air(1800,350,.17,.18,.12,.03);}
  function swap(){air(520,1190,.39,.18,.26);knock(.29,.04);knock(.19,.41,.92);}
  function reload(){
    swap();air(210,620,.69,.23,.14,.45);
    for(let i=0;i<6;i++)knock(.23,.69+i*.094,.46);
    air(1350,260,.36,.18,.21,1.19);
    knock(.14,1.47,1.17);knock(.06,1.67,.66);
  }
  function craft(){air(3300,1070,.63,.24,-.3);knock(-.25,.14);knock(.05,.31,.76);}
  function heartbeat(pan=0,gain=1){
    const low=rnd(81,94);
    for(const [lag,k] of [[0,1],[.173,.66]]){
      tone(low/k,43/k,.176,.235*k*gain,pan,lag,.019,.08);
      tone(154,79,.088,.067*k*gain,pan,lag+.009,.014,.04);
      air(168,66,.104,.22*k*gain,pan,lag,.83,.028,.12);
    }
  }
  function breath(pan=0,gain=1){
    air(620,1040,.86,.143*gain,pan,0,.83,.33,.36);
    air(1300,2400,.68,.054*gain,pan,.09,1.2,.27,.3);
  }
  function deflect(pan=0,gain=1){
    knock(pan,0,.95*gain);
    air(4600,620,.13,.34*gain,pan,.01,1.8);
    tone(1330,530,.134,.096*gain,pan,.015);
    air(1100,370,.26,.21*gain,[pan,pan*.4],.074,2);
  }
  function bird(){
    const pan=rnd(-.92,.92),freq=rnd(1480,3100),g=rnd(.055,.074);
    const n=Math.floor(rnd(2,6)),gap=rnd(.117,.25);
    for(let j=0;j<n;j++){
      const f=freq*rnd(.89,1.15),d=j*gap;
      tone(f*.74,f,.06,g,pan,d,.018,.64);
      tone(f,f*(j%2?.66:.83),.137,g*.9,pan,d+.041,.01,.46);
      tone(f*2,f*1.51,.094,g*.19,pan,d+.052,.013);
      air(f,f*.77,.152,g*.54,pan,d,7);
    }
  }
  function mosquito(){
    const freq=rnd(485,624),side=Math.random()>.5?1:-1;
    for(const k of [1,2,3]){
      const src=ctx.createOscillator(),lfo=ctx.createOscillator(),v=ctx.createGain(),t=ctx.currentTime;
      lfo.frequency.value=7.6;v.gain.value=10*k;lfo.connect(v).connect(src.frequency);
      src.frequency.setValueAtTime(k*freq,t);src.frequency.linearRampToValueAtTime(k*freq*1.16,t+.52);
      src.frequency.exponentialRampToValueAtTime(k*freq*.87,t+1.62);
      lfo.start(t);lfo.stop(t+1.65);
      voice(src,1.64,.028/k,[-side*.79,side*.97],0,.64,.35);
    }
  }
  function river(pan=0,gain=1){
    air(590,390,2.4,.265*gain,pan,0,.62,.38,.84);
    air(3800,2100,2.4,.115*gain,pan,0,.74,.36,.8);
    for(let i=0;i<12;i++){
      const f=rnd(370,1240);
      tone(f,f*1.42,.087,.019*gain,pan,i*.153+rnd(0,.12),.014);
    }
  }
  function jungle(){
    air(790,430,3.8,.084,[-.72,.6],0,.53,.44,.56);
    for(let i=0;i<22;i++)air(5330,5040,.107,rnd(.02,.055),-.62,i*.14,19,.026,.6);
    air(2300,450,1.25,.072,.65,.62,1,.34,.28);
  }
  // Pack contact is a rising double bark. The shorter alarm precedes a leap.
  // A rough pitch break over a short exhalation. Vary the pressure and
  // formants separately, so a volley of answering calls is not a siren.
  const cries=[.82,.94,1.11,1.24].map(speed=>{
    let phase=0,breath=0;
    return buffer(.48,1,t=>{
      const k=t/.48;
      breath=.79*breath+rnd(-.18,.18);
      const pitch=217+249*Math.sin(k*3.59)+38*Math.sin(46*t)+28*breath;
      phase+=2*Math.PI*pitch*speed*(1+.051*Math.sin(197*t))/rate;
      return (.33*Math.sin(phase+breath)+.16*Math.sin(phase*2.015)+.21*Math.sin(.5*phase)+breath*.57)*
        (.62+.27*Math.cos(t*102)+.11*Math.sin(t*214));
    });
  });
  function yelp(pan=0,gain=1){
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    src.buffer=cries[Math.floor(rnd(0,cries.length))];src.playbackRate.value=rnd(.87,1.17);
    src.connect(filter);filter.type='bandpass';filter.Q.value=.87;filter.frequency.value=rnd(760,1490);
    voice(src,.44,.56*gain,pan,0,.029,.34,filter);
    air(2470,580,.4,.65*gain,pan,0,1.4,.044,.36);
    air(4300,1950,.19,.36*gain,pan,rnd(.04,.18),3,.026,.26);
  }
  function packCall(pan=0,gain=1){
    yelp(pan,gain);throat(145,264,94,.56,.54*gain,pan,.19);
    air(3600,1050,.58,.49*gain,pan,.23,2.1,.11,.27);
  }
  function huff(pan=0,gain=1){
    throat(63,93,47,.87,.69*gain,pan);
    air(1650,143,.87,.48*gain,pan,0,.95,.1,.31);
    stomp(pan,.58*gain,.42);
  }
  function screech(pan=0,gain=1){
    const f=rnd(720,867);
    for(const n of [1,1.037,2.01])tone(f*n,f*n*.48,.84,.057*gain/n,pan,0,.18,.26);
    air(3250,1100,.93,.38*gain,pan,.04,3.7,.16,.32);
  }
  function rustle(pan=0,gain=1){
    air(1800,370,.137,.39*gain,pan);
    air(4900,1250,.124,.21*gain,pan,.047);
    tone(152,66,.129,.158*gain,pan);
  }
  function ripple(pan=0,gain=1){
    air(1450,331,.27,.35*gain,pan);
    for(let i=0;i<5;i++)tone(rnd(460,790),1040,.061,.034*gain,pan,.028*i);
  }
  function splash(pan=0,gain=1){
    ripple(pan,gain);
    air(389,82,.66,1.21*gain,pan,0,.73,.038,.19);
    air(3770,413,.93,.77*gain,pan,.068,.91,.067,.24);
    tone(104,37,.43,.39*gain,pan);
  }
  // Carved wood and pitched chimes. A rising resolve, then a quieter two-note call.
  function missionWon(){
    knock(0,0,.6);
    [392,493.88,587.33,783.99].forEach((hz,i)=>{
      tone(hz,hz,.84,.102,(i-1.5)*.09,i*.105,.012,.1);
      tone(hz*2.006,hz*2,.4,.032,0,i*.105,.008,.03);
    });
  }
  function missionOpen(){
    for(const [i,hz] of [659.26,493.88].entries()){
      tone(hz*1.03,hz,.56,.092,.1,i*.157,.021,.057);
      tone(hz/2,hz/2,.57,.048,-.1,i*.157,.014,.064);
    }
  }
  return {missionWon,missionOpen,sniff,snapBranch,packCall,yelp,huff,screech,rustle,splash,ripple,trumpet,reply,rush,swish,whirl,plant,wound,bind,drink,sneak,call,breakWood,rattle,shot,pluck,barkHit,dirtHit,waterHit,swap,reload,step,craft,stomp,roar,hit,impact,bite,death,heartbeat,breath,deflect,
    bird:background(bird),mosquito:background(mosquito),river:background(river),jungle:background(jungle)
  };
}
