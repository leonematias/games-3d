import {Vector3} from 'three';

// Reuse the same short recordings throughout a cut. Body, plate chatter,
// joint drive and the delayed latch have separate decay envelopes.
function makeClip(ctx,kind){
  const servo=kind==='servo',fall=kind==='fall',step=kind==='step';
  const clip=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*(fall?.71:.42)),ctx.sampleRate);
  const wave=clip.getChannelData(0);
  let seed=2713,low=0,mid=0,phase=0;
  const ring=(t,hz,rate)=>t<=0?0:Math.sin(6.283*t*hz)*Math.exp(-rate*t);
  for(let i=0;i<wave.length;i++){
    const t=i/ctx.sampleRate;
    const n=((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648)-1;
    low+=.031*(n-low);mid+=.32*(n-mid);
    phase+=6.283*(fall?46:step?68:130)*(1+1.6*Math.exp(-49*t))/ctx.sampleRate;
    const thump=(.5*Math.sin(phase)+1.25*low)*Math.exp(-(fall?10:23)*t);
    const latch=u=>.18*ring(u,408,37)+.09*ring(u,1131,26)+.06*ring(u,1939,57)+
      (u>0?.62*(mid-low)*Math.exp(-63*u):0);
    const slide=(.33*(mid-low)+.074*Math.sin(t*(3280-4100*t)))*Math.sin(Math.PI*Math.min(1,t/.29))**2;
    const clank=latch(t-.003)+.55*latch(t-.042)+(fall?.84*latch(t-.17):0);
    wave[i]=Math.min(1,t*700)*(servo?slide+.6*latch(t-.244):thump+clank+slide*.35);
  }
  return clip;
}

export function suitSounds({mix,camera}){
  const {context:ctx,effects}=mix,bank={},next={};
  for(const k of ['step','servo','fall','hit'])bank[k]=makeClip(ctx,k);
  const delta=new Vector3(),right=new Vector3();
  let count=0;
  return (kind,root,id,power)=>{
    const now=ctx.currentTime;
    if(ctx.state!=='running'||now<next[kind])return;
    root.getWorldPosition(delta).sub(camera.position);
    const range=delta.length();
    if(range>19)return;
    next[kind]=now+(kind==='step'?.085:.16);
    const src=ctx.createBufferSource(),vol=ctx.createGain(),pan=ctx.createStereoPanner();
    src.buffer=bank[kind];src.playbackRate.value=.89+.019*id+.033*Math.sin(++count*12.1);
    vol.gain.value=(kind==='fall'?.55:.37)*power/(1+.21*range);
    pan.pan.value=.81*delta.normalize().dot(right.set(1,0,0).applyQuaternion(camera.quaternion));
    src.connect(vol).connect(pan).connect(effects);src.start();
  };
}
