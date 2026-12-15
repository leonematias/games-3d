// Every story source shares the same clock, mute ramp and output ceiling.
// Keep the middle of a line clear without removing the low end of the fight.
export function storyMix(){
  const context=new AudioContext();
  const gain=(level=1)=>{const n=context.createGain();n.gain.value=level;return n;};
  const filter=(type,hz,q,db=0)=>{
    const n=context.createBiquadFilter();
    n.type=type;n.frequency.value=hz;n.Q.value=q;n.gain.value=db;return n;
  };
  const sum=gain(.84),output=gain(),ceiling=context.createWaveShaper();
  const curve=new Float32Array(8193);
  for(let i=0;i<curve.length;i++){
    const x=2*i/(curve.length-1)-1;
    const k=Math.abs(x);
    curve[i]=k<=.51?x:Math.sign(x)*(.51+.20*Math.tanh((k-.51)/.20));
  }
  ceiling.curve=curve;ceiling.oversample='2x';
  sum.connect(filter('highpass',29,.68)).connect(ceiling).connect(output).connect(context.destination);

  const voice=gain(),effects=gain(),creatures=gain(),score=gain();
  // Keep scene balance independent of the temporary speech duck.
  const effectsTrim=gain();
  effects.connect(effectsTrim);
  function trimEffects(level){effectsTrim.gain.setTargetAtTime(level,context.currentTime,.035);}
  const focus=[effectsTrim,creatures,score].map(n=>{
    const notch=filter('peaking',2010,.75);
    n.connect(notch).connect(sum);return notch;
  });
  const leveller=context.createDynamicsCompressor();
  leveller.threshold.value=-15;leveller.knee.value=10;leveller.ratio.value=2.5;
  leveller.attack.value=.012;leveller.release.value=.14;
  voice.connect(filter('peaking',380,.86,-1.5)).connect(leveller).connect(sum);
  let talking,urgent;
  function speech(active,priority=false){
    if(talking===active&&urgent===priority)return;
    talking=active;urgent=priority;
    const now=context.currentTime,tau=active?.022:.18;
    for(const [i,n] of focus.entries())n.gain.setTargetAtTime(active?[-4,-6,-2.5][i]:0,now,tau);
    effects.gain.setTargetAtTime(active?(priority?.6:.67):.89,now,tau);
    creatures.gain.setTargetAtTime(active?(priority?.36:.5):.78,now,tau);
  }
  speech(false);
  function mute(flag){output.gain.setTargetAtTime(flag?0:1,context.currentTime,.009);}
  return {context,effects,creatures,score,voice,mute,speech,trimEffects};
}
