import * as T from 'three';
import {group,box,shadow,rod,bake,V,pi,clamp} from '../navidad/mesh.js';
import {abuela,breath,toss,encore,finish} from './abuela.js';
import {soft} from './house.js';
import {rearX,tableGuest} from './walk.js';
import {birthdayCake,setting} from './cake.js';

const fridgeX=rearX(-2.48-.34),fridgeZ=4.247;
export const shelf=V(fridgeX-.085,.688,fridgeZ),table=V(.958,.796,-2.51);
export const pickup=[fridgeX-1.17,4.13],delivery=[-.026,table.z];
const smooth=T.MathUtils.smoothstep;

export function refrigerator(room){
  const g=group(room,fridgeX,0,fridgeZ);g.rotation.y=-pi/2;
  const inside=group(g);
  const liner=new T.MeshBasicMaterial({color:0xc4dbde});
  box(inside,liner,0,.554,-.277,.626,1.006,.02);
  for(const y of [.196,.422,.675,.995]){
    box(inside,0xe5faff,0,y,0,.628,.022,.59);
    box(inside,0x9fbabe,0,y,.293,.627,.025,.013);
  }
  for(let i=0;i<3;i++){
    const x=-.17+.17*i;
    rod(inside,[0xba4432,0x74a246,0xebac31][i],[x,.435,.09],[x,.587,.09],.064,.057);
    rod(inside,0xfafaf4,[x,.588,.09],[x,.608,.09],.058);
  }
  box(inside,new T.MeshBasicMaterial({color:0xfffef7}),0,1.026,-.22,.46,.021,.058);
  bake(inside);
  const door=group(g,.35,.552,.344);
  soft(door,0xb6bcb9,-.35,0,0,.7,1.055,.066,.022);
  box(door,0xd6e3e3,-.35,0,-.037,.64,.99,.011);
  box(door,0x526166,-.626,.29,.054,.035,.348,.05);
  bake(door);
  return door;
}

function party(grandma){
  const canvas=document.getElementById('confetti'),ctx=canvas.getContext('2d');
  const banner=document.getElementById('birthday');
  const colors=['#fff8c2','#ffb223','#ed4260','#44e4bd','#ac8aff','#40b8ff'];
  let pieces=[],bursts=0;
  return (t,camera)=>{
    banner.hidden=t<toss||t>finish;
    canvas.hidden=banner.hidden;
    if(canvas.hidden){pieces=[];bursts=0;return}
    // Project world-space throws from both palms through the moving game camera.
    const w=innerWidth,h=innerHeight,ratio=Math.min(devicePixelRatio,2);
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    if(bursts===0||bursts===1&&t>=encore){
      for(let side=0;side<2;side++){
        const origin=grandma.hand(side);
        for(let i=0;i<115;i++){
          pieces.push({origin,start:t+Math.random()*.095,
            velocity:V(-.5-Math.random()*1.53,1.24+Math.random()*1.99,(side?1:-1)*(Math.random()*2.68-1.12)),
            phase:Math.random()*6,spin:6+Math.random()*13,color:colors[i%colors.length]});
        }
      }
      bursts++;
    }
    const v=V();
    for(const p of pieces){
      const age=t-p.start;
      if(age<0||age>3.04)continue;
      const a=p.phase+p.spin*age;
      v.copy(p.origin).addScaledVector(p.velocity,(1-Math.exp(-2*age))*.5);
      v.y-=.92*age;
      v.z+=.055*(Math.sin(a*.54)-Math.sin(p.phase*.54));
      v.project(camera);
      if(v.z>1||v.z<0||Math.abs(v.x)>1.04||Math.abs(v.y)>1.04)continue;
      const r=Math.min(3.4,h/185)*Math.min(1,(3.04-age)*3);
      ctx.save();ctx.translate((v.x+1)*w/2,(1-v.y)*h/2);ctx.rotate(a);
      ctx.fillStyle=p.color;ctx.fillRect(-r,-2*r,r*2,r*4*Math.cos(a*.68));ctx.restore();
    }
  };
}

export function birthday(scene,rooms,hero,visit,{score,partyTime},candlelight){
  const {tray,update}=birthdayCake(scene),door=refrigerator(rooms[2]);
  const mat=setting(rooms[0],table);
  const under=shadow(scene,0,0,0,.57,.57);
  const grandma=abuela(rooms[0],table.z),celebrate=party(grandma),pos=hero.position;
  const button=document.getElementById('mission'),caption=button.querySelector('strong');
  const progress=button.querySelector('small');
  const steps=['fridge','carrying','placed','lit','celebrating'];
  const labels=['Agarrar la torta','Dejar la torta','Prender las velitas','Que sople la abuela','Volver a jugar'];
  let stage=0,time=0,elapsed=0,focus='',open=0,cheered=false;
  const origin=V(),hands=V(),look=new T.PerspectiveCamera();
  const near=()=>!pos.y&&(stage===0?
    pos.x<fridgeX-1.02&&Math.hypot(pos.x-pickup[0],pos.z-pickup[1])<.36:
    Math.hypot(pos.x-delivery[0],pos.z-delivery[1])<(stage===1?.24:.6));
  const destination=()=>stage===0?'fridge':'table';
  function activate(){
    if(button.disabled)return;
    if(stage===4){
      stage=0;focus='';elapsed=0;tableGuest(null);
    }else if(!near()){
      visit(destination());return;
    }else{
      visit(null);
      focus=destination();
      origin.copy(tray.position);
      stage++;
      if(stage===2)tableGuest(grandma.bounds);
      if(stage===4)score(true);
      elapsed=0;
      cheered=false;
    }
    button.disabled=true;
  }
  button.onclick=activate;
  function frame(dt,camera,guide,walking){
    time+=dt;
    // The physics step is capped on slow phones. Keep the choreography
    // on the soundtrack clock even there, or when the player is muted.
    if(stage===4&&elapsed<finish){
      elapsed=partyTime();
      if(elapsed>=finish)score(false);
    }else elapsed+=dt;
    const t=stage===4?elapsed:-1;
    if(t>=toss&&!cheered){
      cheered=true;
      try{localStorage.setItem('huidobro-birthday','1')}catch{}
    }
    grandma.animate(stage,time,t);
    document.body.classList.toggle('party',focus==='table'&&stage>=2);
    const close=near(),enRoute=guide===destination();
    // Wait for the whole plate to leave the door's swing before closing it.
    const inSwing=Math.hypot(tray.position.x-(fridgeX-.344),tray.position.z-(fridgeZ+.35))<.96;
    const opening=stage===0&&close||stage===1&&open>0&&inSwing;
    open=clamp(open+dt*(opening?1.65:-1.45),0,1);
    door.rotation.y=1.4*smooth(open,0,1);
    const label=stage===4?(cheered?labels[stage]:'Soplando…'):enRoute?
      (stage?'Camino al living…':'Camino a la cocina…'):
      close?labels[stage]:stage?'Ir a la mesa del living':'Ir a la heladera';
    if(caption.textContent!==label)caption.textContent=label;
    const step=stage===4?(cheered?'¡Misión cumplida!':'La abuela'):'Cumpleaños  ·  '+(stage+1)+' de 4';
    if(progress.textContent!==step)progress.textContent=step;
    button.disabled=enRoute||stage===0&&close&&open<1||
      elapsed<[0,.95,1.26,.84,finish][stage];
    if(focus&&!walking){
      hero.rotation.y=pi/2;
      // Establish the shelf, hands and table before moving in on the flames.
      let eye,aim,fov,halfWidth;
      if(focus==='fridge'){
        const pick=stage===1?smooth(elapsed,.56,1.18):0;
        eye=V(rearX(-4.54),1.215,3.981).lerp(V(rearX(-3.374),1.27,3.20),pick);
        aim=V(rearX(-3),.788,fridgeZ).lerp(V(rearX(-3.805),.972,4.16),pick);
        hero.visible=pick>.64;
        fov=37+pick*12;
      }else{
        const zoom=stage===1?0:stage===2?smooth(elapsed,.28,1.12):1;
        const bow=smooth(t,.16,breath)*(1-smooth(t,1.05,1.68));
        const dance=smooth(t,1.12,1.87)*(1-smooth(t,finish-.61,finish));
        const portrait=camera.aspect<.8;
        eye=V(-.59,1.47,-1.39).lerp(V(-.41+.31*bow-.19*dance,1.264+.067*bow,table.z+(portrait?.14:.45)*bow),zoom);
        aim=V(.391,.929,-2.49).lerp(V(1.87,1.094-.096*bow+.093*dance,table.z),zoom);
        hero.visible=zoom<.53;
        fov=T.MathUtils.lerp(52,33-3*bow+3*dance,zoom);
        if(portrait&&stage>=2)fov+=zoom*(3+6*dance);
        if(stage>=2)halfWidth=.219+.044*smooth(t,1,1.8)*(1-smooth(t,finish-.61,finish));
      }
      look.position.copy(eye);look.lookAt(aim);
      camera.position.copy(eye);camera.quaternion.copy(look.quaternion);
      halfWidth??=Math.tan(fov*pi/360)*.87;
      camera.fov=Math.max(fov,2*Math.atan(halfWidth/camera.aspect)*180/pi);
    }
    if(stage===0)tray.position.copy(shelf);
    else if(stage===1){
      hero.localToWorld(hands.set(0,.819,.368));
      const u=smooth(elapsed,0,.79);
      tray.position.lerpVectors(origin,hands,u);
      tray.position.y+=.023*Math.sin(u*pi);
    }else if(stage===2){
      const u=smooth(elapsed,0,.87);
      tray.position.lerpVectors(origin,table,u);
      tray.position.y+=.093*Math.sin(u*pi);
    }else tray.position.copy(table);
    mat.visible=stage>0;
    under.position.copy(stage===0?shelf:table);under.position.y+=.002;
    candlelight.value=update(time,stage===3?elapsed:stage===4?1:-1,t-breath);
    celebrate(focus==='table'?t:-1,camera);
  }
  function tap(ray){
    if(stage===4||!near())return false;
    if(!ray.intersectObject(stage===1?mat:tray,true).length&&!(stage>=2&&grandma.hit(ray)))return false;
    activate();
    return true;
  }
  function visibility(busy){
    tray.visible=stage===1?!busy:(stage===0?rooms[2]:rooms[0]).visible;
    under.visible=tray.visible&&stage!==1;
  }
  return {frame,activate,tap,visibility,get focused(){return !!focus},
    arrive(place){if(place===destination()&&near())focus=place},
    release(){focus=''},get carrying(){return stage===1},
    state:()=>({stage:steps[stage],abuela:grandma.pose,open,cake:tray.position.toArray(),flames:candlelight.value,focus})};
}
