const buffers={},live=new Set();
let ctx,bus,music,started=false,muted=false;
const loading=new Set();
try{muted=localStorage.getItem('nonos-mute')==='1'}catch{}
const button=document.getElementById('sound');
function draw(){
  button.setAttribute('aria-label',muted?'Activá el sonido':'Silenciá el sonido');
  button.setAttribute('aria-pressed',muted);
  document.getElementById('waves').setAttribute('d',muted?'M16 9l6 6m0-6-6 6':'M16 8q3 4 0 8m3-11q6 7 0 14');
}
draw();
export function play(name,volume=.8){
  if(!buffers[name]||!ctx||(muted&&name!=='music'))return;
  const src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=buffers[name];src.loop=name==='music';
  gain.gain.value=volume;src.connect(gain).connect(bus);live.add(src);
  src.onended=()=>live.delete(src);src.start();return src;
}
function session(type){
  // iOS may silence ambient Web Audio with the ringer. Request media playback
  // during the user's gesture, before constructing or resuming the context.
  try{if(navigator.audioSession)navigator.audioSession.type=type}catch{}
}
function resume(){
  if(!ctx||document.hidden||muted||ctx.state==='running')return;
  // A foreground resume can be denied until the next user gesture.
  ctx.resume().catch(()=>{});
}
export function beginAudio(){
  started=true;
  const Context=window.AudioContext||window.webkitAudioContext;
  if(!Context||muted)return;
  session('playback');
  if(!ctx){
    try{ctx=new Context()}catch(e){
      console.warn('No se pudo iniciar el audio',e);
      session('auto');muted=true;draw();
      return;
    }
    bus=ctx.createGain();bus.gain.value=.8;bus.connect(ctx.destination);
  }
  resume();
  for(const name of ['music','brindis','trineo','fuego','final']){
    if(buffers[name]||loading.has(name))continue;
    loading.add(name);
    fetch('/games-3d/static/navidad/audio/'+name+'.mp3').then(r=>{
      if(!r.ok)throw new Error('HTTP '+r.status);
      return r.arrayBuffer();
    }).then(a=>ctx.decodeAudioData(a)).then(buffer=>{
      buffers[name]=buffer;
      if(name==='music')music=play(name,.42);
    }).catch(e=>console.warn('No se pudo cargar el audio',name,e)).finally(()=>loading.delete(name));
  }
}
button.onclick=()=>{
  muted=!muted;draw();
  try{localStorage.setItem('nonos-mute',muted?'1':'0')}catch{}
  if(!started)return;
  if(muted)session('auto');
  else beginAudio();
  if(ctx)bus.gain.setTargetAtTime(muted?0:.8,ctx.currentTime,.015);
};
export function stopEffects(){for(const s of live)if(s!==music)s.stop()}
document.addEventListener('visibilitychange',()=>{
  if(!ctx)return;
  if(document.hidden)ctx.suspend().catch(()=>{});
  else resume();
});
window.addEventListener('pageshow',resume);
document.addEventListener('pointerup',resume,true);
document.addEventListener('keydown',resume,true);
