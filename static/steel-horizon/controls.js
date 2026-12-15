// Only a press that starts at an interaction can become a tap. Holding
// fire through a prompt must never board, dismount or eject on release.
export function offer(s,action){
  s.action=action;
  return 'Tap SPACE  ·  '+action;
}

export class SpaceButton {
  press(action){
    this.action=action;
    this.elapsed=0;
    return !action;
  }
  held(dt){
    if(!this.action)return false;
    this.elapsed+=dt;
    if(this.elapsed<.2)return false;
    this.action=null;
    return true;
  }
  release(action){
    const tap=!!this.action&&this.action===action;
    this.action=null;
    return tap;
  }
}

// Arrow flight climbs to a low cruising height before moving forward.
// Let go to hover. The original manual lift, slide and reverse keys remain.
export function rotorInput(keys,forward,altitude){
  const up=keys.has('ArrowUp'),down=keys.has('ArrowDown');
  const manual=Number(keys.has('ShiftLeft')||keys.has('ShiftRight'))-Number(keys.has('KeyC'));
  if(manual||(!up&&!down))return {forward,lift:manual};
  if(down)return {forward:0,lift:-1};
  return altitude<16?{forward:0,lift:1}:{forward,lift:0};
}

export const driveKeys='↑↓ Drive / reverse   ←→ Turn';

// Steering changes the current heading, independent of throttle and camera.
// Match Leon's pivot at rest and ease back to 90°/s for corrections at speed.
export function driveGround(s,dt,throttle,steer,pace,response){
  const rate=Math.PI*(.75-.25*Math.min(1,Math.abs(s.speed)/30));
  const turn=steer*rate*dt;
  const heading=s.yaw+turn;
  s.yaw=Math.atan2(Math.sin(heading),Math.cos(heading));
  s.speed+=(throttle*pace-s.speed)*(1-Math.exp(-response*dt));
  if(!throttle&&Math.abs(s.speed)<.01)s.speed=0;
  return turn;
}
