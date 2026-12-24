const buffers={},live=new Set();
let ctx,bus,music,muted=false;
try{muted=localStorage.getItem('nonos-mute')==='1'}catch{}
const button=document.getElementById('sound');
function draw(){
  button.setAttribute('aria-label',muted?'Activá el sonido':'Silenciá el sonido');
  button.setAttribute('aria-pressed',muted);
  document.getElementById('waves').setAttribute('d',muted?'M16 9l6 6m0-6-6 6':'M16 8q3 4 0 8m3-11q6 7 0 14');
}
draw();
export function play(name,volume=.8){
  if(!buffers[name]||!ctx)return;
  const src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=buffers[name];src.loop=name==='music';
  gain.gain.value=volume;src.connect(gain).connect(bus);live.add(src);
  src.onended=()=>live.delete(src);src.start();return src;
}
export function beginAudio(){
  if(ctx){ctx.resume();return}
  const Context=window.AudioContext||window.webkitAudioContext;
  if(!Context)return;
  ctx=new Context();ctx.resume();bus=ctx.createGain();bus.gain.value=muted?0:.8;bus.connect(ctx.destination);
  for(const name of ['music','brindis','trineo','fuego','final']){
    fetch('/games-3d/static/navidad/audio/'+name+'.mp3').then(r=>r.arrayBuffer()).then(a=>ctx.decodeAudioData(a)).then(buffer=>{
      buffers[name]=buffer;
      if(name==='music')music=play(name,.42);
    }).catch(()=>console.warn('No se pudo cargar el audio',name));
  }
}
button.onclick=()=>{
  muted=!muted;draw();
  try{localStorage.setItem('nonos-mute',muted?'1':'0')}catch{}
  if(ctx){ctx.resume();bus.gain.setTargetAtTime(muted?0:.8,ctx.currentTime,.015)}
};
export function stopEffects(){for(const s of live)if(s!==music)s.stop()}
document.addEventListener('visibilitychange',()=>{if(ctx)document.hidden?ctx.suspend():ctx.resume()});
