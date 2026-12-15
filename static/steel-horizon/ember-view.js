import {fighterView} from './vehicle-camera.js';
import * as T from 'three';
import {V,clamp,dist} from './art.js';
import {heading} from './helicopter.js';
import {yards,rally,home,vehicles} from './ember-world.js';

const {sin,PI}=Math;
const {smoothstep}=T.MathUtils;
const greetings=['wave',null,'cheer',null,'wave','cheer'];
const muster=i=>new V(-6+i*2.35,.16,-467);
// Keep the exit, lineup and camera behind either vehicle at any bearing.
const up=new V(0,1,0);
function behindTransport(point,s){
  point.sub(s.p).applyAxisAngle(up,-s.yaw).add(s.p);
}
function run(member,a,b,t,dt){
  const {root}=member;
  root.position.lerpVectors(a,b,clamp(t,0,1));
  root.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);
  member.move(t>0&&t<1?6:0,dt);
}
// The tunnel connects each lockup to the same covered staging area.
export function squad(world,s,dt){
  for(const [i,c] of world.cells.entries()){
    const elapsed=s.t-s.released[c.letter],open=Number.isFinite(elapsed);
    c.door.position.x=c.p.x+(open?3.6*clamp(elapsed*2,0,1):0);
    c.halo.visible=!open;
    c.arrows.visible=open&&elapsed<6.1;
    c.mast.visible=!open&&dist(s.p,c.p)>85&&s.t>0;
    c.halo.material.color.setHex(world.enemies.some(e=>e.hp&&e.group===c.letter)?0xffbd55:0x69ffcb);
    for(let j=0;j<2;j++){
      const id=i*2+j,member=world.team[id],root=member.root;
      const inside=new V(c.p.x+(j?1:-1),.16,c.p.z-4.3);
      const time=elapsed-.42-j*.48;
      root.visible=true;
      if(!open||time<=0){
        root.position.copy(inside);root.rotation.y=0;member.move(0,dt);
      }else if(time<5.2){
        const gate=new V(c.p.x+.8,.16,c.p.z+.1);
        const bend=new V(c.p.x+13,.16,c.p.z+1);
        if(time<1)run(member,inside,gate,time,dt);
        else if(time<3.3)run(member,gate,bend,(time-1)/2.3,dt);
        else run(member,bend,new V(c.p.x+13,.16,c.p.z-9.4),(time-3.3)/1.9,dt);
      }else if(s.stage==='loading'){
        // Meet the helicopter at the cabin door, clear of the tail boom.
        const end=s.p.clone();end.y=.16;
        if(s.ride==='heli'){end.x+=1.5;end.z+=.8;}
        else end.z+=4.1;
        const order=s.ride==='heli'?id:5-id;
        const progress=(s.age-order*.2)/3.4;
        run(member,muster(id),end,progress,dt);
        root.position.y+=smoothstep(progress,.89,1)*(s.ride==='heli'?.48:1.15);
        root.visible=progress<1;
      }else if(s.stage==='rescue'){
        root.position.copy(muster(id));root.rotation.y=0;member.move(0,dt);
      }else if(s.stage==='home'||s.stage==='won'){
        const from=s.p.clone();from.y=.16;
        if(s.ride==='heli'){from.x+=id<3?-1.85:1.85;from.z+=.8;}
        else from.z+=4.1;
        // Split the line around the aircraft tail and keep feet clear of the lights.
        const offset=(id-2.5)*2.1+(id<3?-1:1);
        const to=new V(s.p.x+offset,.16,s.p.z+7+.45*(id%2));
        behindTransport(from,s);
        behindTransport(to,s);
        // Step clear of the landing lights, even on an off-center stop.
        const radius=dist(to,home);
        if(Math.abs(radius-17)<1.4){
          const scale=(radius<17?15.5:18.5)/radius;
          to.x=home.x+(to.x-home.x)*scale;
          to.z=home.z+(to.z-home.z)*scale;
        }
        // Leave both cabin doors in pairs, taking the outside places first.
        const air=s.ride==='heli';
        const delay=air?Math.min(id,5-id)*.52:id*.28;
        const progress=(s.age-delay)/1.9;
        if(progress<1)run(member,from,to,progress,dt);
        else{
          root.position.copy(to);
          const bearing=Math.atan2(to.x-from.x,to.z-from.z);
          const turn=bearing+s.yaw;
          root.rotation.y=bearing-Math.atan2(sin(turn),Math.cos(turn))*smoothstep(progress,1,1.24);
          member.move(0,dt,progress>1.12?greetings[id]:null);
        }
        root.visible=progress>=0;
        root.position.y+=(1-smoothstep(progress,0,.14))*(air?.48:1.15);
      }else root.visible=false;
    }
  }
}
export function emberView(world,s,camera,title,chaseCamera){
  const {p,vehicle,stage}=s;
  const jet=vehicle==='jet',air=vehicle==='falcon'||vehicle==='heli';
  const end=stage==='home'||stage==='won';
  const focus=p.clone();
  if(title){
    camera.position.set(-127,19,139);focus.set(-165,4,83);
  }else if(end){
    const landing=vehicle==='heli'?1-smoothstep(s.age,2.8,4):0;
    camera.position.copy(p).add(new V(1.5*(1-landing),10+3*landing,26-3*landing));
    focus.z+=6;focus.y+=1;
    // Come down to the squad as the last passenger clears the doorway.
    const greet=smoothstep(s.age,2.75,4.6);
    camera.position.lerp(new V(p.x+.8,4.6,p.z+7+Math.max(14,24/camera.aspect)),greet);
    focus.lerp(new V(p.x,1.35,p.z+7),greet);
    behindTransport(camera.position,s);
    behindTransport(focus,s);
  }else if(stage==='loading'){
    if(vehicle==='heli'){
      // Start with the whole line, then follow the last runner to the cabin.
      const approach=smoothstep(s.age,.35,3.45);
      camera.position.copy(p).add(new V(32-17*approach,13-11*approach,-4-2*approach));
      focus.x+=9-8*approach;focus.z+=10-8.5*approach;
    }else{
      const approach=smoothstep(s.age,1.25,3.6);
      camera.position.copy(p).add(new V(13-5*approach,10-3*approach,24-9*approach));
      focus.x-=approach;focus.z+=6-1.5*approach;
      // Rejoin the driving view as the final passengers step aboard.
      const departure=smoothstep(s.age,3.7,4.6);
      camera.position.lerp(p.clone().add(new V(0,14,22)),departure);
      focus.lerp(p.clone().add(new V(0,0,-10)),departure);
    }
  }else if(vehicle){
    const high=clamp(p.y/45,0,1);
    const view=jet?fighterView(s.pitch)
      :air?{back:26,height:18+high*10,ahead:14,rise:-7-high*13}
      :{back:22,height:14,ahead:10};
    chaseCamera.place(camera,focus,s,view,world.fx.shake);
  }else{
    // Pull back for vehicle selection, the escape tunnel and the rally.
    // Keep the orbit centered on Leon as he turns away from the squad.
    const apron=smoothstep(p.z,1780,1820);
    const nearHangar=1-smoothstep(dist(p,rally),35,65);
    const wide=Math.max(apron,nearHangar);
    // At the transports the squad is behind Leon. Tilt down gradually
    // as he passes the line so the camera still shows the waiting team.
    const pickup=nearHangar*smoothstep(rally.z-p.z,-12,5);
    const yard=world.cells.find(c=>s.t-s.released[c.letter]<7.5);
    let tunnel=0;
    if(yard){
      const elapsed=s.t-s.released[yard.letter];
      tunnel=smoothstep(elapsed,0,1.6)*(1-smoothstep(elapsed,6.1,7.5))*
        (1-smoothstep(dist(p,yard.p),5,15));
    }
    const view={back:8+8*wide+7*apron+4*tunnel+8*pickup,
      height:7+4*wide+6*nearHangar+9*pickup+2*tunnel,ahead:4+5*apron-10*pickup,rise:1};
    chaseCamera.place(camera,focus,s,view,world.fx.shake);
  }
  // Reserve the left side for the result menu without hiding a soldier.
  if(stage==='won'){
    const w=innerWidth,h=innerHeight;
    const inset=Math.round(w*.19);
    camera.setViewOffset(w,h,-inset,0,w,h);
  }
  camera.lookAt(focus);world.updateVegetation(camera);
  world.sun.target.position.copy(focus);
  world.sun.position.copy(focus).add(new V(-72,65,-45));
  world.shade.visible=jet||air;world.shade.position.set(p.x,.2,p.z);
  world.gear.visible=s.flight!=='sky';
  world.jet.parts.flame.visible=jet&&s.speed>5;
  if(!jet)world.jet.parts.glow.intensity=0;
  for(const [id,model] of Object.entries(world.models)){
    if(id!=='jet')model.root.visible=dist(model.root.position,camera.position)<900;
    if(model.setSpinning)model.setSpinning(id===s.ride);
    if(model.hatch){
      const open=id===s.ride&&(stage==='loading'||stage==='home'&&s.age<3.2);
      model.hatch.visible=open;
      if(model.plaque)model.plaque.visible=!open;
    }
  }
  for(const e of world.enemies){
    const soldier=e.kind==='soldier',flying=e.area==='sky';
    const deployed=flying?s.area==='sky':e.area==='escape'?stage==='escape':true;
    e.obj.root.visible=!!e.hp&&deployed&&dist(e.p,camera.position)<(soldier?110:flying?1200:540);
    if(!soldier){
      e.shade.visible=e.obj.root.visible&&!flying;e.shade.position.set(e.p.x,.17,e.p.z);
    }
  }
  for(const member of world.team)if(dist(member.root.position,camera.position)>130)member.root.visible=false;
}

function map(ctx,s,world){
  const {p}=s;
  const x=innerWidth-105,y=innerHeight-187;
  ctx.save();ctx.translate(x,y);ctx.fillStyle='#071b24e8';ctx.fillRect(-84,-92,168,192);
  ctx.strokeStyle='#53645d';ctx.lineWidth=3;
  const camp=p.z<485&&p.z>-580&&s.stage!=='escape';
  // Widen the valley overview horizontally to keep adjacent yards readable.
  const project=q=>[clamp(q.x*.245,-70,70),clamp(camp?(q.z+115)*.19:(q.z-100)*.04,-68,70)];
  const path=(a,b)=>{
    ctx.beginPath();ctx.moveTo(...project(a));ctx.lineTo(...project(b));ctx.stroke();
  };
  path({x:0,z:1880},home);
  for(const x of [-155,155]){
    path({x,z:388},{x,z:-358});path({x,z:123},{x:0,z:123});
  }
  function dot(q,color,r,label){
    const [u,v]=project(q);
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(u,v,r,0,2*PI);ctx.fill();
    if(label){ctx.font='bold 11px monospace';ctx.fillText(label,u+8,v+4);}
  }
  for(const [i,c] of yards.entries()){
    const done=s.freed.includes(c.letter);
    dot(c.p,done?'#68edc2':'#ffc955',s.selected===i?6:3,done?'✓':c.letter);
  }
  if(!camp)dot(home,'#75eeca',4,'HOME');
  dot(rally,'#78eace',4,'H');
  if(camp){
    ctx.fillStyle='#7cf6ee';
    for(const [id,m] of Object.entries(world.models)){
      const q=m.root.position;
      if(id===s.ride||id==='jet'||q.z>445||q.z< -450)continue;
      const [u,v]=project(q);ctx.fillRect(u-2,v-2,4,4);
    }
  }
  for(const e of world.enemies)if(e.area===s.area&&e.hp&&dist(e.p,p)<200)dot(e.p,'#ff784e',2);
  ctx.save();ctx.translate(...project(p));ctx.rotate(s.yaw);
  ctx.fillStyle='white';ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(6,6);
  ctx.lineTo(0,3);ctx.lineTo(-6,6);ctx.closePath();ctx.fill();ctx.restore();
  ctx.fillStyle='#aed5d9';ctx.font='bold 11px monospace';
  ctx.fillText(camp?'EMBER   /   N ↑':'VALLEY   /   N ↑',-68,-76);
  const footer=s.stage==='escape'?'HOME  /  EXIT':s.selected<0?'H   NORTH HANGAR':
    s.canSelect?'Q   SELECT YARD':yards[s.selected].letter+'   '+yards[s.selected].name.toUpperCase();
  ctx.fillText(footer,-67,90);
  ctx.restore();
}
export function emberHUD(world,s,ctx,marker,$,viewYaw){
  const {p,vehicle,ride,target}=s;
  const air=['falcon','jet','heli'].includes(vehicle);
  $('sector').textContent=s.sector;
  $('goal').textContent=s.goal;
  $('notice').textContent=s.ttl>0?s.notice:'';
  $('unit').textContent=ride?vehicles[ride].name.toUpperCase():'LEON  /  ON FOOT';
  if(vehicle)$('unit').textContent+='  ·  '+heading(s.yaw);
  $('bar').hidden=false;
  $('bar').firstChild.style.width=s.hp+'%';
  $('bar').firstChild.style.background=s.hp<35?'#ff7055':'#8ef1dc';
  $('stats').textContent=air?Math.round(s.speed)+' m/s   '+Math.round(p.y)+' m ↑':(vehicle?'Hull ':'Health ')+s.hp+'%';
  $('hint').textContent=s.hint;
  $('keys').textContent=s.keys+'    ESC  Pause';
  ctx.clearRect(0,0,innerWidth,innerHeight);
  if(s.hurt){ctx.lineWidth=26;ctx.strokeStyle='rgba(229,62,21,'+s.hurt+')';ctx.strokeRect(0,0,innerWidth,innerHeight);}
  if(s.stage==='home'||s.stage==='loading')return;
  // Vehicles behind the player project onto the same edge.
  // Give each a separate line away from the minimap.
  let row=0;
  for(const id of s.choices){
    const pos=world[id].root.position.clone();
    const d=dist(pos,p);pos.y+=id==='bison'?6:id==='falcon'||id==='kite'||id==='heli'?5:3;
    const name=vehicles[id].name;
    const dx=pos.x-p.x,dz=pos.z-p.z;
    if(dz*Math.cos(viewYaw)-dx*sin(viewYaw)>8){
      const bearing=dx*Math.cos(viewYaw)+dz*sin(viewYaw);
      const arrow=Math.abs(bearing)<.34*d?'↓':bearing<0?'↙':'↘';
      const y=innerHeight-87-row++*28;
      ctx.save();ctx.font='bold 13px monospace';
      ctx.fillStyle='#071b24ea';ctx.fillRect(13,y-18,158,24);
      ctx.fillStyle=id===s.parked?'#ffdb80':'#89ffe1';
      ctx.fillText(arrow+' '+name+' · '+Math.round(d)+' m',21,y);
      ctx.restore();
    }else marker(pos,name+' · '+Math.round(d)+' m','#89ffe1');
  }
  const pursuit=s.stage==='escape'&&target!==home;
  const atHangar=target===rally&&!vehicle&&dist(p,rally)<55;
  if(target&&!atHangar&&p.z<1780&&vehicle!=='jet'&&dist(p,target)>(pursuit?220:17)){
    const angle=Math.atan2(target.x-p.x,p.z-target.z)-viewYaw;
    const arrow=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(angle/(PI/4))%8+8)%8];
    const pos=target.clone();pos.y+=dist(p,target)<90?10:6;
    const bearing=arrow+' '+Math.round(dist(p,target))+' m';
    if(!vehicle&&world.cells.some(c=>s.freed.includes(c.letter)&&dist(p,c.p)<15)){
      // During the tunnel pan a distant yard can project under a corner
      // panel. Dock its bearing below that panel until Leon heads back.
      const ahead=Math.cos(angle)>Math.cos(PI/8);
      const x=ahead?innerWidth*.59:sin(angle)>0?innerWidth-105:105;
      const y=ahead?20:143;
      ctx.save();ctx.textAlign='center';ctx.font='bold 15px monospace';
      ctx.fillStyle='#071b24ea';ctx.fillRect(x-68,y,136,31);
      ctx.fillStyle='#ffdb80';ctx.fillText(ahead&&target===rally?'H  '+bearing:bearing,x,y+21);ctx.restore();
    }else marker(pos,bearing,'#ffdb80',true);
  }
  for(const e of world.enemies){
    if(!e.hp||e.area!==s.area||dist(e.p,p)>(vehicle==='jet'?640:vehicle?220:34))continue;
    const pos=e.p.clone();pos.y+=e.kind==='soldier'?2.7:6;
    marker(pos,Math.round(dist(p,e.p))+' m · '+e.hp+'♥',s.lock===e?'#adffdc':'#ff9868',s.lock===e,10,e.kind==='jet');
  }
  // Once Leon reaches the transports, leave the lineup clear of the map.
  if(innerWidth>=800&&vehicle!=='jet'&&!(atHangar&&p.z<rally.z))map(ctx,s,world);
}
