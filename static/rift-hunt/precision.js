import {wrap} from './fieldcraft.js';

export const wounds={
  skull: {scale:.5,label:'Skull · Deflected'},
  body:  {scale:1,label:'Body'},
  neck:  {scale:1.5,label:'Neck · Bleeding'},
  leg:   {scale:.8,label:'Leg · Limping'},
  lungs: {scale:2,label:'Heart & lungs · Winded'},
  eye:   {scale:3,label:'Eye · Blinded'},
  mouth: {scale:4,label:'Open mouth · Staggered'}
};

export function sights(){
  return {active:false,zoom:0,pitch:0,charge:0,draw:false,blocked:false,
    turn:0,tilt:0,view:null,release:null,report:'',until:0};
}

// Keep the exact sight line presented at release, even if both keys are
// released between frames. Lowering the bow first safely lets the string down.
export function releaseAim(s,key){
  const a=s.aim;
  if(key==='Space'){
    if(a.draw&&!s.hunter.winded)a.release=shotLine(s);
    a.draw=a.blocked=false;
    a.charge=0;
  }else{
    if(a.draw)a.blocked=true;
    a.draw=a.active=false;
    a.charge=0;
  }
}
function shotLine(s){
  const {charge,view,pitch}=s.aim;
  return {precise:true,charge,power:1+1.4*charge*charge,
    yaw:view?.yaw??s.p.yaw,pitch:view?.pitch??pitch,y:view?.y??1.67};
}

// A short key tap nudges the pin. Holding accelerates to track a running rex.
function ramp(last,input,dt){
  return input*Math.min(1,(last*input>0?Math.abs(last):0)+dt*3.8);
}
export function aimTick(s,keys,dt,raised){
  const {hunter:h,aim:a}=s;
  const trigger=keys.has('Space');
  const ready=raised&&!h.winded&&!h.draw&&!h.work&&!s.reload&&!s.swap&&s.mag&&
    !s.field?.building&&!(s.field?.choice>=0);
  if(!trigger){
    if(a.draw&&ready)releaseAim(s,'Space');
    a.blocked=false;
  }
  if(raised||a.blocked||a.release)s.buffer=0;
  if(!ready){
    releaseAim(s,'Shift');
    if(raised&&trigger)a.blocked=true;
  }else{
    if(!a.active){
      a.pitch=a.view?.pitch??0;
      a.turn=a.tilt=0;
      a.active=true;
    }
    const axis=(plus,minus)=>Number(keys.has(plus))-Number(keys.has(minus));
    a.turn=ramp(a.turn,axis('ArrowRight','ArrowLeft'),dt);
    a.tilt=ramp(a.tilt,axis('ArrowUp','ArrowDown'),dt);
    const rate=v=>dt*(.12*Math.sign(v)+v*.88);
    s.p.yaw=wrap(s.p.yaw+rate(a.turn));
    a.pitch=Math.max(-1.12,Math.min(1.12,a.pitch+rate(a.tilt)*.72));
    if(trigger&&!a.blocked&&!a.release&&s.shot<=0){
      a.draw=true;
      a.charge=Math.min(1,a.charge+dt/1.1);
    }
  }
  a.zoom=Math.max(0,Math.min(1,a.zoom+dt*(a.active?3.2:-4.6)));
}
