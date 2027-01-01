// Reuse a fixed number of voices even when several hundred vehicles are in view.
// Keep a voice attached to its car through a crossing so the pan and pitch
// don't swap sides when two vehicles pass at the same time.
export async function loadHorn(ctx){
  const response=await fetch('/games-3d/static/golden-fare/assets/sound/sedan-horn.mp3');
  return ctx.decodeAudioData(await response.arrayBuffer());
}
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));

export function trafficAudio(ctx,output){
  const buffer=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
  const samples=buffer.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  function air(destination,frequency,width,level,pan){
    const noise=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    noise.buffer=buffer;noise.loop=true;
    filter.type='bandpass';filter.frequency.value=frequency;filter.Q.value=width;
    gain.gain.value=level;
    noise.connect(filter).connect(gain);
    if(pan!==undefined){
      const side=ctx.createStereoPanner();side.pan.value=pan;
      gain.connect(side).connect(destination);
    }else gain.connect(destination);
    noise.start(0,Math.random()*buffer.duration);
    return filter.frequency;
  }
  // Distant lanes remain audible on the platforms between individual passes.
  air(output,185,.7,.16,-.68);
  air(output,310,.85,.12,.68);
  function voice(tram){
    const level=ctx.createGain(),pan=ctx.createStereoPanner();
    level.gain.value=0;
    level.connect(pan).connect(output);
    const wash=air(level,540,.65,1.12);
    const motor=ctx.createOscillator(),hum=ctx.createGain();
    motor.type='triangle';hum.gain.value=tram ? .31 : .17;
    motor.connect(hum).connect(level);motor.start();
    return {tram,level:level.gain,pan:pan.pan,wash,pitch:motor.frequency};
  }
  const voices=[voice(true),...Array.from({length:5},()=>voice(false))];
  let horn,nextHorn=1.5;
  function honk(time,pan,distance,pitch){
    const src=ctx.createBufferSource(),level=ctx.createGain(),side=ctx.createStereoPanner();
    src.buffer=horn;src.playbackRate.value=clamp(pitch,.78,1.16);
    side.pan.value=pan;level.gain.value=.22/(1+distance*.065);
    src.connect(level).connect(side).connect(output);
    src.start(time);
    src.onended=()=>{src.disconnect();level.disconnect();side.disconnect();};
    nextHorn=time+4+Math.random()*6;
  }
  function update(vehicles,listener,yaw,ship,time=ctx.currentTime){
    const near=[];
    for(const car of vehicles){
      const x=car.pos.x-listener.x,y=car.pos.y-listener.y,z=car.pos.z-listener.z;
      const r2=x*x+y*y+z*z,radius=car.tram?155:77;
      if(r2<radius*radius)near.push({car,x,y,z,d:Math.sqrt(r2),radius});
    }
    near.sort((a,b)=>a.d-b.d);
    const vx=ship?ship.speed*Math.sin(ship.yaw):0,vz=ship?-ship.speed*Math.cos(ship.yaw):0;
    for(const v of voices){
      const best=near.find(a=>!!a.car.tram===v.tram&&!a.used);
      const current=near.find(a=>!a.used&&a.car===v.car);
      const a=current&&current.d<best.d+12?current:best;
      if(!a){v.level.setTargetAtTime(0,time,.09);v.car=null;continue;}
      a.used=true;
      const {car,x,y,z,d,radius}=a;
      v.car=car;
      const along=car.along?z:x;
      const closing=(x*vx+z*vz+y*(ship?.vy||0)-along*car.dir*car.speed)/Math.max(2,d);
      const doppler=clamp(343/(343-closing),.73,1.38);
      const pan=clamp((x*Math.cos(yaw)+z*Math.sin(yaw))/Math.max(9,d),-.92,.92);
      const proximity=1-d/radius;
      v.pan.setTargetAtTime(pan,time,.04);
      v.pitch.setTargetAtTime(doppler*(car.tram?66:58+car.speed*1.9),time,.055);
      v.wash.setTargetAtTime(doppler*(car.tram?226:480+proximity*780),time,.05);
      v.level.setTargetAtTime((car.tram ? .38 : .28)*proximity**2,time,.045);
      if(horn&&!car.tram&&time>=nextHorn&&closing>9&&d<36)honk(time,pan,d,doppler);
    }
  }
  return {update,setHorn(buffer){horn=buffer;}};
}
