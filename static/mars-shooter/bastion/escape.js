// The same articulated hunter that jumped the north wall gets a last hold
// at the lip of the ramp. Each push requires a fresh, deliberate input.
export function extraction(g,status,reaver,comms,finish){
  const {player,world,face,keys,state,sounds,toast}=g,fort=world.colony;
  let time=0,pushes=0,entry=false;
  const sequence=['KeyA','KeyD','KeyA'];
  function start(){
    entry=false;time=pushes=0;status.grab=false;status.free=false;
    comms.say('run',4);
  }
  function input(code){
    if(!status.grab)return false;
    if(code===sequence[pushes]){
      pushes++;state.blastShake=.6;sounds.impact();reaver.cry(pushes===3?'collapse':'growl');
      if(pushes===3){
        status.grab=false;status.free=true;status.grace=state.time+3;
        reaver.reset();face(0);keys.clear();toast('FREE · RUN FOR THE CABIN');
      }
    }
    return true;
  }
  function update(dt,age){
    comms.update(1,10,true);
    if(!status.free&&!status.grab&&Math.abs(player.x)<2.1&&player.z<7.15&&player.z>3.5){
      status.grab=true;status.dash=0;state.toast=0;keys.clear();face(Math.PI);reaver.cry('strike');
      state.blastShake=1;
    }
    if(status.grab){
      time+=dt;face(Math.PI);
      const range=3.95+pushes*.35+Math.sin(6*time)*.12;
      reaver.stage(player.x,fort.surface(player.x,player.z+range)-.28,player.z+range,0,dt,time,'coil');
      g.camera.rotation.z=.094*Math.sin(time*5);g.camera.rotation.x=.15;
      status.prompt='BREAK FREE   /   '+sequence[pushes].slice(-1)+'   ·   '+pushes+' / 3   ·   '+Math.max(0,Math.ceil(8-time))+'s';
      if(time>8){status.failure='The Reaver got you. Press A, D, A at the ramp to break free.';g.hurt(200);}
      return;
    }
    if(status.free&&Math.abs(player.x)<2.08&&player.z>=3&&player.z<7.3)entry=true;
    if(Math.abs(player.x)>2.2||player.z>7.3)entry=false;
    if(entry&&Math.abs(player.x)<1.98&&player.z<3.1&&player.z>0){finish();return;}
    if(age>14&&Math.floor(age)>Math.floor(age-dt)){toast('SUIT LEAK · GET ABOARD');g.hurt(4);}
  }
  return {start,input,update};
}
