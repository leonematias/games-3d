// Board through the open stern. Keep movement and combat live up to the cabin.
export function extraction(g,comms,finish){
  const {player,toast}=g;
  let onRamp=false;
  function start(){
    onRamp=false;
    comms.say('run',4);
  }
  function update(dt,age){
    comms.update(1,10,true);
    const x=Math.abs(player.x),z=player.z;
    if(x<2.08&&z>=3&&z<7.3)onRamp=true;
    if(x>2.2||z>7.3)onRamp=false;
    if(onRamp&&x<1.98&&z<3.1&&z>0){finish();return;}
    if(age>14&&Math.floor(age)>Math.floor(age-dt)){toast('SUIT LEAK · GET ABOARD');g.hurt(4);}
  }
  return {start,update,get onRamp(){return onRamp;}};
}
