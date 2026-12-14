// Film-only performance recipes. Source IDs are a closed casting list, never
// arbitrary URLs or paths supplied by an imported take.
export const cast=Object.freeze({
  'station-pilot':{name:'Hale',role:'Station pilot',height:1.67,phase:.12},
  'field-medic-noor':{name:'Noor',role:'Field medic',height:1.63,phase:.83},
  'sailor-ewa':{name:'Ewa',role:'Lookout',height:1.61,phase:1.49},
  'farmer-aldous':{name:'Aldous',role:'First mate',height:1.65,phase:2.16}
});
export const takes={
  '1-3-0':{name:'Hale · warning',words:'Kestrel, it’s Hale. Easy with those boots. They hunt by sound.'},
  '1-0-0':{name:'Kestrel · arrival',words:'Meridian, this is Kestrel. I’m aboard. If you opened the dock, flash the gallery lights.'},
  '1-1-0':{name:'Control · question',words:'I’ve got your camera. If I order you back, will you listen?'}
};
// Brow height, inner brow tilt, lid tension, lip corner lift, pitch, lean.
const shapes={
  neutral:[0,0,0,0,0,0],concern:[.002,.007,.09,-.004,.038,.023],
  resolve:[-.003,-.005,.24,-.001,.044,.051],relief:[.002,.002,.17,.007,-.035,-.018],
  fear:[.006,.003,-.12,-.003,-.058,-.045],fatigue:[-.003,.002,.43,-.002,.10,.08],
  doubt:[-.002,-.003,.18,-.002,.014,.01]
};
export const emotions=Object.keys(shapes);
export const clips=['idle','talk','think','point','nod_yes','shake_head_no','wave','sit_idle','walk'];
export const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const bell=x=>Math.exp(-x*x);
const pulse=(t,period,delay,width)=>bell((((t+period*2-delay+period*.5)%period)-period*.5)/width);

export function performanceAt(t,options={}){
  const {emotion='neutral',amount=.8,gaze=0,lift=0,phase=0,voice=0,body='idle',blink=false,
    fromEmotion=emotion,fromAmount=amount,face=1,blinkWeight=0,still=0,asymmetry=0}=options;
  const mix=(a,b)=>a*fromAmount*(1-face)+b*amount*face;
  const [brow,tilt,squint,smile,pitch,lean]=shapes[emotion].map((v,i)=>mix(shapes[fromEmotion][i],v));
  const local=t+phase,quiet=1-still*.74;
  const period=3.5+.37*Math.sin(phase*3);
  const breath=Math.sin(local*1.67+.33*Math.sin(local*.79))*(1-.32*voice);
  const rest=body==='idle';
  const glance=rest ? .35*pulse(local,6.3,2.57,.28):0;
  // Short, uneven fixation changes. Dead time between them keeps the eyes steady.
  const glanceFine=.092*pulse(local,4.9,1.91,.13)-.086*pulse(local,3.47,.85,.095);
  const natural=options.directed?0:pulse(local,period,1.44,.082);
  const closure=blink?1:Math.max(blinkWeight,natural);
  const doubt=mix(Number(fromEmotion==='doubt'),Number(emotion==='doubt'));
  return {brow,tilt,smile,breath,lean,pitch,asymmetric:.007*doubt+.005*asymmetry,
    blink:clamp(closure+(squint-.08*lift)*(1-closure),-.15),
    eyes:clamp(gaze+glance+glanceFine,-1,1),
    lift:clamp(lift+.032*Math.sin(local*2.03),-1,1),
    turn:(options.headYaw===undefined?gaze*.24:0)+(rest ? .085*pulse(local,6.3,2.74,.32):0)
      +quiet*.019*Math.sin(local*1.8),
    nod:rest ? .064*pulse(local,5.2,3.6,.21):.009*voice,
    jaw:clamp(voice),round:0,spread:0,teeth:.35,tongue:0,seal:0};
}

// A 100 Hz, offline amplitude envelope is an explicit fallback, never described
// as phoneme alignment. Analyze all channels to tolerate a silent left channel.
export function envelope(channels,sampleRate){
  const step=Math.max(1,Math.round(sampleRate/100));
  const values=[];
  for(let i=0;i<channels[0].length;i+=step){
    let energy=0;
    const end=Math.min(channels[0].length,i+step);
    for(const channel of channels)for(let j=i;j<end;j++)energy+=channel[j]**2;
    values.push(Math.sqrt(energy/((end-i)*channels.length)));
  }
  const ref=Math.max(.005,[...values].sort((a,b)=>a-b)[Math.floor(values.length*.96)]);
  let level=0;
  const weights=values.map(v=>{
    const x=clamp((v/ref-.055)*1.1);
    level+=(x-level)*(x>level ? .68:.28);
    return level;
  });
  return t=>{
    const x=t*sampleRate/step;
    if(x<0||x>=weights.length)return 0;
    const i=Math.floor(x);
    return weights[i]+((weights[i+1]??0)-weights[i])*(x-i);
  };
}

export function readTake(data){
  if(!data||data.version!==1||typeof data.actor!=='string'||!Object.hasOwn(cast,data.actor)||!emotions.includes(data.emotion)||
      !clips.includes(data.body)||!(data.audio===null||(typeof data.audio==='string'&&Object.hasOwn(takes,data.audio))))throw Error('Unknown actor, performance or recording');
  const {actor,emotion,body,amount,gaze,lift,audio,visemes=[]}=data;
  for(const [n,v] of Object.entries({amount,gaze,lift}))
    if(!Number.isFinite(v)||Math.abs(v)>1||(n==='amount'&&v<0))throw Error('Invalid '+n);
  const {asymmetry=0,lean=0,tilt=0,offset=0}=data;
  for(const [value,limit] of [[asymmetry,1],[lean,.2],[tilt,.3],[offset,.3]])
    if(!Number.isFinite(value)||Math.abs(value)>limit)throw Error('Invalid expression or timing');
  let previous=-1;
  if(!Array.isArray(visemes)||visemes.length>12000)throw Error('Invalid mouth track');
  const keys=visemes.map(k=>{
    if(!Array.isArray(k)||k.length!==3||!k.every(Number.isFinite)||k[0]<=previous||k[0]<0||
       k[0]>120||k[1]!==clamp(k[1])||k[2]!==clamp(k[2]))throw Error('Invalid mouth key');
    previous=k[0];return [...k];
  });
  const intervals=data.phones??[];
  if(!Array.isArray(intervals)||intervals.length>6000)throw Error('Invalid alignment');
  let last=0;
  const phones=intervals.map(({start,end,phone})=>{
    if(!Number.isFinite(start)||!Number.isFinite(end)||start<last||end<=start||end>120||
        typeof phone!=='string'||!/^([A-Z]{1,3})[012]?$/.test(phone))throw Error('Invalid phone timing');
    last=end;
    return {start,end,phone:phone.replace(/[012]$/,'')};
  });
  return {version:1,actor,emotion,body,amount,gaze,lift,asymmetry,lean,tilt,offset,audio,
    visemes:keys,...(phones.length?{phones}:{})};
}
export function mouthAt(keys,t,fallback=0){
  if(!keys.length)return [fallback,0];
  if(t<keys[0][0]||t>keys.at(-1)[0])return [0,0];
  const i=keys.findIndex(k=>k[0]>=t);
  if(i===0)return keys[0].slice(1);
  const a=keys[i-1],b=keys[i],u=(t-a[0])/(b[0]-a[0]);
  return [a[1]+u*(b[1]-a[1]),a[2]+u*(b[2]-a[2])];
}

// The gesture has its own ease window, independent of captions and speech.
// Gaze vectors use actor-local right, up and forward components.
export function stageDirection(active,target,rest={}){
  const cue=kind=>active.find(c=>c.target===target&&c.kind===kind);
  const body=cue('body'),look=cue('gaze')?.value;
  const direction=look?Math.max(.001,Math.hypot(...look)):1;
  return {...rest,
    body:body?.value??rest.body??'idle',
    clipWeight:body?clamp(Math.min(body.elapsed/.28,body.remaining/.29)):1,
    emotion:cue('expression')?.value??rest.emotion??'neutral',
    gaze:look?look[0]/direction:rest.gaze??0,lift:look?look[1]/direction:rest.lift??0,
    voice:cue('lip')?.value??rest.voice??0};
}
