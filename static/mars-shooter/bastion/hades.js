import * as T from 'three';
import {singularity} from './singularity.js';

const radius=16,collapse=1.38,recharge=45;
const V=T.Vector3,{smoothstep}=T.MathUtils;

export function createHades(g,status,recycle){
  const {state,player,camera,enemies,toast}=g;
  const effect=singularity(g,collapse),center=new V(),right=new V(),forward=new V();
  const trapped=[],paths=[];
  let period=recharge,remaining=0,elapsed=Infinity,count=0;
  let announced=false,casts=0;
  const enabled=()=>status.phase==='assault'&&(status.wave===4||status.wave===5);
  const inRange=e=>e.hp>0&&e.root.position.distanceToSquared(player)<=radius*radius;
  function targets(){
    let n=0;
    for(const e of enemies)if(inRange(e))n++;
    return n;
  }
  const meter=document.createElement('section');
  meter.id='hades';meter.hidden=true;
  meter.innerHTML='<div><kbd>5</kbd><strong>HADES</strong><span></span></div>'+
    '<div role="progressbar" aria-label="Hades charge" aria-valuemin="0" aria-valuemax="100"><i></i></div>';
  document.querySelector('.vitals').prepend(meter);
  const label=meter.querySelector('span'),bar=meter.lastElementChild;
  function hud(){
    meter.hidden=!enabled();
    if(meter.hidden)return;
    const fraction=1-remaining/period;
    const n=remaining?0:targets();
    const text=remaining?(elapsed<collapse?'PULL ×'+count:Math.ceil(remaining)+'s'):n?'READY ×'+n:'READY';
    if(label.textContent!==text)label.textContent=text;
    meter.classList.toggle('armed',!remaining);
    meter.classList.toggle('danger',n>=3);
    bar.firstElementChild.style.transform='scaleX('+fraction+')';
    bar.setAttribute('aria-valuenow',String(Math.floor(fraction*100)));
  }
  function release(){
    for(const {e,scale} of paths){
      e.root.scale.copy(scale);e.root.rotation.set(0,0,0,'YXZ');e.hp=0;
      recycle(e);
    }
    trapped.length=paths.length=0;
  }
  function reset(){
    release();effect.stop();meter.hidden=true;
    elapsed=Infinity;remaining=count=casts=0;announced=false;
  }
  // Wait for a live target and a gap on the radio. Leaving the radius and
  // coming back with the same charge must not repeat the call.
  function announce(comms,team,gap){
    if(!enabled()||remaining||announced||comms.caption||!enemies.some(inRange))return;
    if(status.wave===5&&status.seconds<=8)return;
    const vale=team[4].hp>20,finn=team[9].hp>20;
    if(!vale&&!finn)return;
    const key=finn&&(!vale||casts%2===1)?'hadesFinn':casts?'hadesAgain':'hades';
    announced=comms.say(key,0,gap);
  }
  function fire(){
    if(!enabled()){toast('HADES · WAVES 4 AND 5');return;}
    if(remaining>0){toast('HADES RECHARGING · '+Math.ceil(remaining)+'s');return;}
    if(!targets()){toast('HADES · NO BUGS WITHIN '+radius+' M');return;}
    camera.getWorldDirection(forward);forward.y=0;forward.normalize();
    right.set(-forward.z,0,forward.x);
    center.copy(player).addScaledVector(forward,6.3);center.y+=.86;
    // Capture the full sphere on the input frame. Actors stay in the draw
    // list until collapse, outside targeting, AI and the live respawn pool.
    for(let i=enemies.length-1;i>=0;i--){
      const e=enemies[i];
      if(!inRange(e))continue;
      enemies.splice(i,1);
      const start=e.root.position.clone(),delta=start.clone().sub(player);
      paths.push({e,start,scale:e.root.scale.clone(),rotation:e.root.quaternion.clone(),
        angle:Math.atan2(delta.y+1,delta.dot(right))+trapped.length*2.4});
      trapped.push(e);
      e.burn=0;e.guard=null;
    }
    for(const e of enemies)if(trapped.includes(e.guard))e.guard=null;
    count=trapped.length;state.kills+=count;
    remaining=period;elapsed=0;announced=false;casts++;
    status.grace=Math.max(status.grace,state.time+3.4);
    state.blastShake=.32;effect.begin(center);hud();
  }
  function update(dt){
    if(!enabled())return;
    const before=remaining;
    remaining=remaining<=dt+1e-8?0:remaining-dt;
    if(before>0&&!remaining)effect.ready();
    if(elapsed===Infinity)return;
    elapsed+=dt;
    for(const [i,{e,start,scale,rotation,angle}] of paths.entries()){
      const u=T.MathUtils.clamp((elapsed-.024*(i%6))/(collapse-.13),0,1);
      const a=angle+u*(3.1+u*3.2);
      const orbit=(2.7+.34*(i%4))*smoothstep(u,0,.46)*(1-smoothstep(u,.58,1));
      const p=e.root.position.lerpVectors(start,center,smoothstep(u,0,.72));
      p.addScaledVector(right,orbit*Math.cos(a));
      p.addScaledVector(forward,.53*orbit*Math.sin(a+.9));
      p.y+=orbit*(.54*Math.sin(a)+.19*Math.cos(a));
      e.root.quaternion.copy(rotation);
      e.root.rotateZ(u*(i%2?-4:4));e.root.rotateX(u*3.2);
      // Compress the larger silhouettes earlier and keep the camera outside
      // the hull of any creature pulled through from the rear.
      const compress=T.MathUtils.lerp(1,Math.min(1,2.3/e.span),smoothstep(u,0,.4));
      const clearance=smoothstep(p.distanceTo(camera.position),.68,3);
      e.root.scale.copy(scale).multiplyScalar(Math.max(.001,clearance*compress*(1-smoothstep(u,.38,1))));
      e.mixer?.update(dt);
    }
    if(elapsed>=collapse&&trapped.length){
      release();state.blastShake=.95;state.lethalHit=.25;
      toast('HADES  /  '+count+' CONSUMED');
    }
    effect.update(elapsed);
    if(elapsed>collapse+1.2){effect.stop();elapsed=Infinity;}
  }
  return {fire,update,reset,hud,enabled,announce,targets,trapped,effect,get remaining(){return remaining;},
    get period(){return period;},get count(){return count;},
    ...(new URLSearchParams(location.search).has('review')?{testPeriod(seconds){period=seconds;}}:{})};
}
