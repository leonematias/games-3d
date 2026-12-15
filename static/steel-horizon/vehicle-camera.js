// Let the camera dip behind a climbing fighter, keeping the wings above
// the captions without rolling the horizon with the aircraft.
export function fighterView(pitch){
  return {back:33,height:9-17*pitch,ahead:46,rise:16*pitch-2};
}

const maxRate=3.8; // radians/second

export class ChaseCamera {
  // Follow the walking or vehicle heading, independent of auto-aim.
  // Advance with simulation time so pause, map and extra draws don't move it.
  update(s,dt){
    if(s.stage==='loading'||s.stage==='home'){
      this.vehicle=undefined;
      return;
    }
    const cut=this.vehicle!==s.vehicle||this.ride!==s.ride||this.failures!==s.failures||
      Math.abs(s.p.x-this.x)>30||Math.abs(s.p.z-this.z)>30;
    this.x=s.p.x;
    this.z=s.p.z;
    if(cut){
      this.vehicle=s.vehicle;
      this.ride=s.ride;
      this.failures=s.failures;
      this.yaw=s.yaw;
      this.rate=0;
      this.view=null;
      return;
    }

    // Critically damp the shortest arc. Limit the spring's reach so even
    // a full reversal eases into a bounded turn around the subject.
    const response=!s.vehicle&&s.stage!=='prison'?21:14;
    const maxError=2*maxRate/response;
    const delta=s.yaw-this.yaw;
    const error=Math.atan2(Math.sin(delta),Math.cos(delta));
    if(Math.abs(error)>maxError){
      // At full reach, ease toward a constant speed. Integrate over dt
      // so a long turn takes the same time at different frame rates.
      const speed=Math.sign(error)*maxRate;
      const change=(speed-this.rate)*(1-Math.exp(-2*response*dt));
      this.yaw+=speed*dt-change/(2*response);
      this.rate+=change;
      return;
    }
    const decay=Math.exp(-response*dt);
    const impulse=(this.rate-response*error)*dt;
    this.yaw+=error*(1-decay)+impulse*decay;
    this.rate=(this.rate-response*impulse)*decay;
  }

  place(camera,aim,s,{back,height,ahead,rise=0},shake,ground){
    const {p,t}=s;
    // Ease the boom and pitch through takeoff, sling pickup and the fort.
    // Keep the pivot over the subject, even halfway through a U-turn.
    if(!this.view)this.view={back,height,ahead,rise,t};
    const v=this.view,blend=1-Math.exp(-8*(t-v.t));
    v.t=t;
    v.back+=(back-v.back)*blend;
    v.height+=(height-v.height)*blend;
    v.ahead+=(ahead-v.ahead)*blend;
    v.rise+=(rise-v.rise)*blend;

    const east=Math.sin(this.yaw),north=Math.cos(this.yaw);
    const sway=Math.min(shake,.32)*Math.sin(t*45);
    const x=p.x+north*sway,z=p.z+east*sway;
    camera.position.set(x-east*v.back,p.y+v.height,z+north*v.back);
    if(ground){
      const floor=ground(camera.position.x,camera.position.z);
      camera.position.y=Math.max(camera.position.y,floor+3);
    }
    aim.set(x+east*v.ahead,p.y+v.rise,z-north*v.ahead);
  }
}
