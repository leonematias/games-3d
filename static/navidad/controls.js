import {clamp} from './mesh.js';

const directions={
  ArrowUp:[0,1],KeyW:[0,1],ArrowDown:[0,-1],KeyS:[0,-1],
  ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0]
};
export function controls(enabled,interrupt,reverse){
  const stick=document.getElementById('stick'),knob=stick.querySelector('span');
  const keys=new Set();
  let pointer=null,side=0,forward=0,cx,cy,r;
  function draw(x,y){
    knob.style.transform='translate('+x+'px,'+y+'px)';
  }
  function reset(){
    pointer=null;keys.clear();side=forward=0;
    stick.classList.remove('active');draw(0,0);
  }
  function locate(e){
    if(e.pointerId!==pointer)return;
    const x=e.clientX-cx,y=e.clientY-cy,d=Math.hypot(x,y);
    const speed=clamp((d-5)/(r-5),0,1),scale=speed/Math.max(1,d);
    side=x*scale;forward=-y*scale;
    draw(side*r,-forward*r);
  }
  stick.onpointerdown=e=>{
    if(pointer!==null||!enabled()||e.button!==0)return;
    interrupt();pointer=e.pointerId;stick.setPointerCapture(pointer);
    const b=stick.getBoundingClientRect();
    cx=b.left+b.width/2;cy=b.top+b.height/2;r=b.width*.32;
    stick.classList.add('active');locate(e);
  };
  stick.onpointermove=locate;
  stick.onlostpointercapture=stick.onpointerup=stick.onpointercancel=e=>{
    if(pointer!==e.pointerId)return;
    pointer=null;side=forward=0;draw(0,0);stick.classList.remove('active');
  };
  document.getElementById('reverse').onclick=()=>{if(enabled()){reset();interrupt();reverse()}};
  addEventListener('keydown',e=>{
    if(!enabled()||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.code==='KeyR'&&!e.repeat){document.getElementById('reverse').click();return}
    if(!directions[e.code])return;
    e.preventDefault();
    if(!e.repeat){interrupt();keys.add(e.code)}
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  addEventListener('blur',reset);
  addEventListener('resize',reset);
  document.addEventListener('visibilitychange',reset);
  function read(){
    let x=side,y=forward;
    for(const code of keys){x+=directions[code][0];y+=directions[code][1]}
    const norm=Math.max(1,Math.hypot(x,y));
    return {x:x/norm,y:y/norm,held:pointer!==null||keys.size>0};
  }
  return {read,reset};
}
