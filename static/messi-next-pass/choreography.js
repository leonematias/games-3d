import {player} from './match.js';
import {yawToward} from '../soccer/logic.js';

// Interpolate one documented action. The caller owns the clock so changing
// page, restarting or pausing cannot complete an old decision.
export function action(match,move){
  const b=match.ball, actor=player(match,move.actor) || b;
  const receiver=player(match,move.receiver),runner=move.type==='receive'?receiver:actor;
  const start={x:actor.x,z:actor.z}, end={x:move.x,z:move.z};
  const fromBall=move.type==='settle'?{...b}:{...start,y:.32};
  if(move.actor==='post'){fromBall.x=b.x;fromBall.z=b.z;fromBall.y=b.y;}
  if(move.contactHeight!==undefined)fromBall.y=move.contactHeight;
  const initialRunner={x:runner.x,z:runner.z};
  const initialReceiver=receiver&&{x:receiver.x,z:receiver.z};
  const marker=player(match,'kai'), follow={x:marker.x,z:marker.z};
  const walking=['run','turn','settle'].includes(move.type), flight=['kick','receive'].includes(move.type);
  const owned=b.owner===actor.id;
  if(flight){b.owner=null;if(actor.id){actor.action={name:'kick',dur:.35,t:0};actor.yaw=yawToward(actor,end);}}
  if(walking&&Math.hypot(end.x-start.x,end.z-start.z)>.1)runner.yaw=yawToward(runner,end);
  function at(t){
    const mix=(a,z)=>a+(z-a)*t;
    const arc=Math.sin(Math.PI*t);
    if(walking||move.type==='receive'){
      runner.x=mix(initialRunner.x,end.x)+(move.type==='turn'?1.5*arc:0);
      runner.z=mix(initialRunner.z,end.z);runner.speed=t<1?4:0;
    }
    if(walking){
      if(owned||move.type==='settle'){
        b.x=runner.x+(move.leftBoot?mix(-.2,.23):.25);b.z=runner.z-.58;
        b.y=move.leftBoot?mix(fromBall.y,.23):.22+.09*Math.abs(Math.sin(t*8));
        runner.thighLift=move.leftBoot?1-t:0;
        b.owner=runner.id;
      }
      if(runner.id==='ren'){
        marker.x=mix(follow.x,end.x+1.8);marker.z=mix(follow.z,end.z+.6);marker.speed=t<1?3:0;
      }
    } else if(flight){
      b.x=mix(fromBall.x,end.x)+(move.bend||0)*arc;
      b.z=mix(fromBall.z,end.z);b.y=mix(fromBall.y,move.endHeight ?? (move.thigh?1.05:.26))+arc*move.height;
      if(move.thigh)receiver.thighLift=Math.max(0,(t-.7)/.3);
      if(actor.action){actor.action.t=t*.8;if(t>.45)actor.action=null;}
      if(receiver){
        receiver.x=mix(initialReceiver.x,end.x);receiver.z=mix(initialReceiver.z,end.z+.4);
        receiver.speed=t<1?3:0;
        if(move.save && receiver.keeper && Math.abs(end.x)>1){
          receiver.action={name:'dive',t:t*.48,dur:.55,dir:Math.sign(end.x)};
        }
        if(t===1)b.owner=receiver.id;
      }
      if(t===1 && end.z < -29 && !match.penalty)match.scoreHome++;
      if(move.missedDive!==undefined){
        const keeper=player(match,'goro');keeper.x=move.missedDive*2.4*t;
      }else if(end.z < -28 && move.actor!=='post' && !move.save){
        const keeper=player(match,'goro');keeper.x=(end.x>0?1:-1)*Math.min(1.25,Math.abs(end.x))*t;
      }
    }
  }
  return at;
}
