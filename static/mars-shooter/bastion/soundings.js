// Cut-local effects bus. Short events follow the same clock as the dialogue.
// Fading this bus on skip prevents the hull or the stampede following the player.
export function soundings({mix,music}){
  const {context:ctx,effects}=mix;
  const noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);
  const data=noise.getChannelData(0);
  let seed=2407;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let j=0;j<data.length;j++)data[j]=2*rand()-1;
  let bus,level=.74;
  const live=new Set();
  function voice(hz,end,length,gain,attack=.006,pan=0,air=false,delay=0){
    const now=ctx.currentTime+delay;
    const node=air?ctx.createBufferSource():ctx.createOscillator();
    let pitch=node.frequency,output=node;
    if(air){
      node.buffer=noise;node.loop=true;
      const filter=ctx.createBiquadFilter();filter.type='bandpass';filter.Q.value=.74;
      output=node.connect(filter);pitch=filter.frequency;
    }
    pitch.setValueAtTime(hz,now);pitch.exponentialRampToValueAtTime(end,now+length);
    const v=ctx.createGain(),p=ctx.createStereoPanner();p.pan.value=pan;
    output.connect(v).connect(p).connect(bus);
    v.gain.setValueAtTime(0,now);
    v.gain.linearRampToValueAtTime(gain,now+attack);
    v.gain.exponentialRampToValueAtTime(.0001,now+length);
    if(air)node.start(now,rand()*3);else node.start(now);
    node.stop(now+length+.01);live.add(node);
    node.onended=()=>{live.delete(node);node.disconnect();output.disconnect();v.disconnect();p.disconnect();};
  }
  function clang(a,pan){
    voice(174,52,.38,.17*a,.003,pan);
    voice(2100,870,.36,.31*a,.004,pan,true);
    voice(643,612,.63,.042*a,.003,pan);
    voice(3480,1840,.27,.15*a,.002,pan,true,.092);
  }
  function close(){
    if(!bus)return;
    const old=bus;bus=null;
    old.gain.setTargetAtTime(0,ctx.currentTime,.009);
    for(const node of live)node.stop(ctx.currentTime+.06);
    live.clear();
  }
  function start(){close();level=.74;bus=ctx.createGain();bus.connect(effects);}
  function resume(){music.music.duck(level,.15);}
  function update(last,t){
    const hit=at=>last<at&&at<=t;
    for(const [at,id,volume] of [[18.4,null,.5],[43.8,'empty-post',.68],[75,null,.49],
      [94.4,null,0],[107.7,'moving-ridge',.84],[118,null,.59],[135.4,'hold-this-wall',.78],[164.8,null,.43]]){
      if(!hit(at))continue;
      if(id)music.selectTrack('mars-shooter/'+id,{fade:1.52});
      level=volume;music.music.duck(level,1.24);
    }
    for(const at of [.43,37.42,86.52,122.29]){
      if(!hit(at))continue;
      for(const [j,hz] of [698,831,523].entries()){
        voice(hz,hz,.28,.105,.008,0,false,.2*j);
        voice(hz*2,hz*2,.22,.024,.007,0,false,.2*j);
      }
      voice(2590,1740,.79,.088,.088,0,true,.42);
    }
    for(const at of [9.22,10.56,18.94,31.28,44.9,58.21,60.53,70.21,76.23,77.78,98.77,119.94,165.26]){
      if(hit(at))clang(at===58.21?1.45:.8,.63*sin(at));
    }
    if(hit(10.62)||hit(54.08)||hit(70.77)){
      voice(104,39,5.84,.21,1.22);
      for(const k of [-1,1])voice(620,88,6,.61,1.32,k*.56,true);
    }
    if(hit(14.3)||hit(44.25)){
      voice(90,143,6.2,.062,1.33);
      voice(150,890,7.7,.36,2.8,-.31,true);
    }
    if(hit(99.65)){
      voice(96,31,5.5,.58,.036);
      voice(1620,68,3.9,.75,.012,0,true);
      for(const side of [-1,1])voice(244,46,5.4,.96,.21,side*.76,true);
      for(let i=0;i<12;i++)voice(1800+rand()*700,465,.29,.15,.007,rand()-.5,true,.25+rand()*1.51);
    }
    const beat=(a,b,interval)=>t>a&&t<b&&(last<=a||Math.floor((last-a)/interval)!==Math.floor((t-a)/interval));
    if(beat(18.9,44.1,1.18)){
      voice(63,61,2.1,.033,.52);
      voice(279,183,2.4,.14,.32,.25,true);
    }
    if(beat(46,94.1,1.6)||beat(103,166,1.6)){
      voice(570,297,3.3,.107,.64,.41*sin(t),true);
    }
    if(hit(39.82))clang(.41,-.23);
    if(beat(103.36,108.82,5.8/13))clang(.62,.24*sin(8*t));
    if(beat(108,121,.127)||beat(144,148,.155)||beat(161,167,.144)){
      voice(90+62*rand(),40,.61,.082,.035,rand()-.5);
      voice(418,74,1,.35,.03,rand()*2-1,true);
      voice(2010,560,.28,.084,.007,rand()*2-1,true);
    }
    if(hit(109.5)||hit(117.85)){
      voice(476,127,3,.45,.32,-.39,true);
      voice(113,47,3.5,.14,.26,.32);
    }
  }
  function finale(last,t,bugs){
    const hit=at=>last<at&&at<=t;
    if(hit(5.94)){
      clang(.57,.42);
      voice(330,74,1.96,.35,.26,-.4,true,.12);
    }
    if(hit(13.44)){
      voice(84,31,3.3,.22,.08);
      for(const side of [-1,1])voice(155,74,4.6,.65,.19,side*.75,true);
    }
    if(hit(15.1)){
      bugs.skitter();
      // Bring the paired footfalls right up to the listener, then let
      // the approaching front drown them out before the white frame.
      for(let i=0;i<11;i++){
        const pan=i%2?.59:-.59,delay=.12+i*.146;
        voice(1860,490,.13,.17,.004,pan,true,delay);
        voice(286,92,.16,.072,.006,pan,false,delay+.011);
      }
      for(const side of [-1,1]){
        voice(142,720,3.7,.84,2.15,side*.72,true);
        voice(560,2760,2.84,.31,2.03,side*.9,true);
      }
    }
    if(hit(17.31)){
      voice(121,29,2.3,.49,.028);
      for(const side of [-1,1]){
        voice(320,62,5.5,1.1,.15,side*.7,true);
        voice(168,45,4.4,.87,.58,side*.82,true,.23);
      }
    }
  }
  return {start,update,finale,close,resume};
}
const {sin}=Math;
