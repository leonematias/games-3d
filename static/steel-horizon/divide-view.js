import {V,dist,clamp} from './art.js';
import {heading} from './helicopter.js';
import {safe} from './divide-world.js';
import {linked,corridorOpen,jumpRadius} from './skybreak.js';

const {sin,cos,PI}=Math;
const gold='#ffd371',mint='#7ff5d8',red='#ff795f';
const live=c=>c.units.some(e=>e.hp);

export function divideView(world,s,camera,title,chaseCamera,flight){
  const {p,vehicle}=s,air=vehicle==='heli';
  const jet=vehicle==='jet',chute=s.stage==='chute';
  if(title){
    world.relief??=relief(world.land);
    if(world.wing){
      camera.position.set(15,221,2682);
      camera.lookAt(-5,214,2673);
    }else{
      camera.position.set(-34,4.1,2644);camera.lookAt(-14,1.35,2655);
    }
  }else if(s.stage==='won'){
    camera.position.set(4,10,safe.z+32);camera.lookAt(-10,2,safe.z);
  }else if(chute){
    const aim=new V();
    chaseCamera.place(camera,aim,s,{back:19,height:14,ahead:4,rise:2},0,world.land);
    camera.lookAt(aim);
  }else if(vehicle){
    const aim=new V();
    const view=jet?{back:32,height:13-10*s.pitch,ahead:39,rise:-6+17*s.pitch}:air?{back:30,height:19,ahead:29,rise:-9-Math.min(24,(p.y-world.land(p.x,p.z))*.36)}
      :{back:23,height:17,ahead:15};
    chaseCamera.place(camera,aim,s,view,world.fx.shake,world.land);
    camera.lookAt(aim);
  }else{
    const aim=new V();
    chaseCamera.place(camera,aim,s,{back:11,height:8,ahead:5,rise:1},world.fx.shake,world.land);
    camera.lookAt(aim);
  }
  world.sun.target.position.copy(p);world.sun.position.copy(p).add(new V(-67,75,-36));
  world.updateVegetation(camera);
  for(const g of world.structures)g.visible=dist(g.position,p)<1280;
  for(const c of world.sectors)c.beacon.material.color.setHex(live(c)?0xff6548:0x78ffcf);
  const locked=world.wing?!corridorOpen(world):world.enemies.some(e=>e.hp);
  world.halo.material.color.setHex(locked?0xffbc41:0x7affca);
  for(const r of world.rides){
    r.model.root.visible=!!r.hp&&dist(r.p,p)<560;
    r.model.setSpinning?.(r.id===s.ride);
    if(r.kind==='jet'){
      const flying=r.id===s.ride||flight.departing===r||title&&r===world.wing.lead;
      r.gear.visible=!flying||r.p.y<6;
      r.model.parts.flame.visible=flying;
      if(title&&flying)r.model.thrust(.52,0);
    }
  }
  world.shade.visible=air;
  if(air)world.shade.position.set(p.x,world.land(p.x,p.z)+.19,p.z);
}

// A north-up relief map shares the road graph and surveyed elevations of
// the rendered ground. Only the moving symbols change between frames.
function relief(land){
  const c=document.createElement('canvas');c.width=460;c.height=660;
  const g=c.getContext('2d');
  for(let i=0;i<c.width;i++)for(let j=0;j<c.height;j++){
    const x=i*10-2300,z=j*10-3300,y=land(x,z);
    const shade=(y-land(x-10,z-10))*1.3+Math.min(y*.13,20);
    const ink=clamp(shade*.55,-7,19)+(y>28&&y%40<5?10:0);
    g.fillStyle='rgb('+(22+ink)+','+(53+ink)+','+(58+ink)+')';g.fillRect(i,j,1,1);
  }
  return c;
}
function map(world,s,g){
  const {points,roads}=world.route;
  const full=s.map,w=innerWidth,h=innerHeight,route=world.wing?
    (full&&!corridorOpen(world)?s.selected?.drop||s.target:s.target)||world.sectors[0].drop:full?s.selected?.p||safe:s.target||safe;
  const aerial=world.wing&&s.vehicle==='jet';
  const size=full?Math.min(h-110,w*.95):Math.min(184,w*.26,h*.3);
  const width=full?size*.79:size,x=full?w*.5:22+width/2,y=full?h*.5:h-size/2-86;
  const scale=size/(full?6100:aerial?3300:world.wing?960:720);
  const px=q=>(q.x-(full?0:s.p.x))*scale,pz=q=>(q.z-(full?0:s.p.z))*scale;
  g.save();
  if(full){g.fillStyle='#04111bea';g.fillRect(0,0,w,h);}
  g.translate(x,y);g.textAlign='center';g.font='bold 12px monospace';
  g.fillStyle='#091821ea';g.fillRect(-width/2-2,-size/2-25,width+4,size+49);
  g.fillStyle=mint;g.fillText(full?(world.wing?'SKYBREAK':'IRON DIVIDE')+'     /     FIELD MAP     ↑ N':'↑ N    /    TAB  MAP',0,-size/2-9);
  g.fillStyle='#f2e8d4';
  g.fillText(full?'Q  Cycle target    ·    TAB  Resume':world.wing?'○ Drop    ◆ Post':'◆ Outpost   + Ride',0,size/2+17);
  g.save();g.beginPath();g.rect(-width/2,-size/2,width,size);g.clip();
  g.drawImage(world.relief,px({x:-2300}),pz({z:-3300}),4600*scale,6600*scale);
  g.strokeStyle='#93afaf2b';g.lineWidth=1;g.beginPath();
  const step=full?500:100;
  for(let i=-3000;i<=3000;i+=step){
    g.moveTo(px({x:i}),-size);g.lineTo(px({x:i}),size);
    g.moveTo(-size,pz({z:i}));g.lineTo(size,pz({z:i}));
  }
  g.stroke();
  g.strokeStyle='#acc3ae98';g.lineWidth=full?2:4;g.beginPath();
  for(const [a,b] of roads){
    g.moveTo(px(points[a]),pz(points[a]));g.lineTo(px(points[b]),pz(points[b]));
  }
  g.stroke();
  function dot(p,r,col){
    g.beginPath();g.arc(px(p),pz(p),r,0,2*PI);g.fillStyle=col;g.fill();
  }
  g.lineWidth=1.5;g.strokeStyle=gold;g.setLineDash([4,5]);g.beginPath();
  g.moveTo(px(s.p),pz(s.p));g.lineTo(px(route),pz(route));g.stroke();g.setLineDash([]);
  for(const c of world.sectors){
    if(world.wing){
      const xx=px(c.drop),yy=pz(c.drop);
      g.strokeStyle=c.dropped?mint:gold;
      g.beginPath();g.arc(xx,yy,Math.max(5,scale*(aerial?jumpRadius:51)),0,2*PI);g.stroke();
      if(full){g.fillStyle=g.strokeStyle;g.fillText(c.dropped?'✓':'↓',xx,yy+4);}
    }
    const col=live(c)?red:mint,xx=px(c.p),yy=pz(c.p);
    g.fillStyle=live(c)?'#fd6f5123':'#84ffc81e';g.beginPath();g.arc(xx,yy,scale*187,0,PI*2);g.fill();
    if(full){
      const chosen=route===c.p||route===c.drop;
      g.fillStyle='#061923';g.fillRect(xx-46,yy-11,92,22);
      if(chosen){g.strokeStyle=gold;g.strokeRect(xx-46,yy-11,92,22);}
      g.fillStyle=chosen?gold:col;g.fillText((world.wing&&linked(c)?'✓ ':c.id+' ')+c.name,xx,yy+4,87);
      const cars=world.rides.filter(r=>r.hp&&r.id!==s.ride&&dist(c.p,r.p)<150);
      g.fillStyle=mint;g.font='11px monospace';g.fillText(cars.map(r=>r.kind).join(' / '),xx,world.wing?yy-15:yy+24);
      g.font='bold 12px monospace';
    }else{
      g.fillStyle=col;g.fillText('◆',xx,yy);
      if(live(c)){
        g.strokeStyle='#ff966650';g.beginPath();g.arc(xx,yy,scale*190,0,PI*2);g.stroke();
      }
      for(const e of c.units)if(e.hp)dot(e.p,3,red);
    }
  }
  for(const r of world.rides)if(r.hp&&r.id!==s.ride&&(!full||!world.sectors.some(c=>dist(c.p,r.p)<150))){
    g.fillStyle=mint;g.fillText('+',px(r.p),pz(r.p)+4);
  }
  dot(safe,7,mint);g.fillStyle=mint;g.fillText('SAFE ZONE',px(safe),pz(safe)-13);
  g.translate(px(s.p),pz(s.p));g.rotate(s.yaw);g.fillStyle='white';g.strokeStyle='#04111b';
  g.beginPath();g.moveTo(0,-10);g.lineTo(7,7);g.lineTo(0,4);g.lineTo(-7,7);g.closePath();g.stroke();g.fill();
  g.restore();g.restore();
}

export function divideHUD(world,game,ctx,marker,$,camera){
  const {s,shots}=game,{p,vehicle}=s,ride=world.rides[s.ride];
  for(const id of ['task','meter','keys','hint'])$(id).hidden=s.map;
  $('sector').textContent=s.sector;$('goal').textContent=s.goal;
  const jet=vehicle==='jet',chute=s.stage==='chute';
  $('unit').textContent=(chute?'Parachute':ride?.name||'On foot').toUpperCase()+'  ·  '+heading(s.yaw);
  $('stats').textContent=(ride?'Hull ':'Health ')+s.hp+'%'+(vehicle==='heli'?'  ·  '+Math.round(p.y-world.land(p.x,p.z))+' m ↑':'');
  if(jet)$('stats').textContent=s.hp+'%   ·   '+Math.round(s.speed)+' m/s   ·   '+Math.round(p.y)+' m';
  $('bar').firstChild.style.width=s.hp+'%';$('bar').firstChild.style.background=s.hp<35?red:mint;
  $('notice').textContent=s.ttl>0?s.notice:'';
  $('keys').textContent=s.keys;$('hint').textContent=s.hint;
  ctx.clearRect(0,0,innerWidth,innerHeight);
  if(!s.map){
    if(s.hurt){
      const grad=ctx.createRadialGradient(innerWidth/2,innerHeight/2,innerHeight*.23,innerWidth/2,innerHeight/2,innerWidth*.55);
      grad.addColorStop(0,'#ff332200');grad.addColorStop(1,'rgba(244,56,28,'+s.hurt+')');
      ctx.fillStyle=grad;ctx.fillRect(0,0,innerWidth,innerHeight);
    }
    const point=(q,y)=>q.clone().add(new V(0,y,0));
    if(jet)flightHUD(world,s,ctx,camera);
    if(!jet&&!chute&&s.target&&!s.lock&&(ride||!s.near||dist(p,s.near.p)>50)&&dist(p,s.target)>58)marker(point(s.target,15),s.target===safe?'SAFE ZONE':world.wing?s.label:(s.local||s.selected).name,gold);
    if(!ride&&!chute){
      for(const r of world.rides)if(r.hp&&(dist(p,r.p)<98||r===s.near))
        marker(point(r.p,4.4),r.name+' · '+Math.round(dist(p,r.p))+' m',mint,r===s.near);
    }else if(ride?.hp<40){
      const spare=world.rides.filter(r=>r.hp>ride.hp&&dist(r.p,p)<170).sort((a,b)=>dist(a.p,p)-dist(b.p,p))[0];
      if(spare)marker(point(spare.p,4.4),'Swap · '+spare.name,mint);
    }
    for(const e of s.local?.units||[]){
      if(!e.hp||e!==s.lock&&dist(e.p,p)>210)continue;
      const pos=point(e.p,e.kind==='soldier'?2.8:5);
      if(e===s.lock)marker(pos,Math.ceil(dist(p,e.p))+' m  ·  '+Math.ceil(e.hp)+'♥',gold,true);
      else{
        const v=pos.project(camera);
        if(v.z>1)continue;
        ctx.fillStyle=red;ctx.beginPath();const x=(1+v.x)*innerWidth/2,y=(1-v.y)*innerHeight/2;
        ctx.moveTo(x-5,y);ctx.lineTo(x+5,y);ctx.lineTo(x,y+6);ctx.fill();
      }
    }
    for(const b of shots)if(b.enemy&&!b.follow){
      ctx.strokeStyle=red;ctx.lineWidth=2.5;ctx.beginPath();
      const r=7*(1-b.elapsed/b.time);
      for(let j=0;j<=32;j++){
        const a=j*PI/16,x=b.b.x+r*sin(a),z=b.b.z+r*cos(a);
        const v=new V(x,world.land(x,z)+.22,z).project(camera);
        ctx.lineTo((1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2);
      }
      ctx.stroke();
    }
  }
  map(world,s,ctx);
}

// The ribbon stays useful when the chosen drop is behind the plane.
function flightHUD(world,s,g,camera){
  const w=innerWidth,h=innerHeight,zone=s.window;
  const target=zone?.drop||s.target;
  if(!target)return;
  const bearing=Math.atan2(target.x-s.p.x,s.p.z-target.z)-s.yaw;
  const turn=Math.atan2(sin(bearing),cos(bearing));
  const color=zone?mint:gold,wide=Math.min(125,w*.23),y=112;
  g.save();g.textAlign='center';g.font='bold 14px monospace';
  g.fillStyle='#071921d9';g.fillRect(w/2-wide-9,y-30,wide*2+18,49);
  g.fillStyle=color;
  const label=zone?'TAP SPACE   /   EJECT':Math.abs(turn)<.09?'ON COURSE':
    (turn<0?'←   ':'→   ')+Math.round(Math.abs(turn)*180/PI)+'°';
  g.fillText(label,w/2,y-10);
  for(let i=-8;i<=8;i++)g.fillRect(w/2+wide*i/8,y,2,i%4?5:10);
  g.fillStyle='white';g.fillText('▼',w/2+clamp(turn/(PI*.5),-1,1)*wide,y+6);
  for(const c of [...world.sectors,...(corridorOpen(world)?[{drop:safe,id:'N'}]:[])]){
    const v=c.drop.clone();v.y+=28;v.project(camera);
    if(v.z>1||Math.abs(v.x)>.98||Math.abs(v.y)>.92)continue;
    const x=(1+v.x)*w/2,cy=(1-v.y)*h/2,d=dist(s.p,c.drop);
    const selected=c.drop===target;
    if(!selected&&d>1950)continue;
    // The projected circle outlines the actual ejection window on the valley.
    if(selected&&d<1750){
      g.lineWidth=2;
      g.strokeStyle=zone?'#8bffeec9':'#ffd371b0';
      g.setLineDash([12,8]);g.beginPath();
      let pen=false;
      for(let i=0;i<=80;i++){
        const a=i*PI/40,x=c.drop.x+jumpRadius*cos(a),z=c.drop.z+jumpRadius*sin(a);
        const q=new V(x,world.land(x,z)+6,z).project(camera);
        if(q.z>1){pen=false;continue;}
        const u=(1+q.x)*w/2,v=(1-q.y)*h/2;
        if(pen)g.lineTo(u,v);else g.moveTo(u,v);
        pen=true;
      }
      g.stroke();g.setLineDash([]);
    }
    const r=selected?22:12;
    g.strokeStyle=g.fillStyle=selected?color:c.dropped?mint:'#ffce7399';
    g.lineWidth=selected?3:2;
    g.beginPath();g.arc(x,cy,r,0,PI*2);g.stroke();
    g.fillText(c.id,x,cy+5);
    if(selected){
      g.fillStyle='#071921dd';g.fillRect(x-55,cy-r-27,110,21);
      g.fillStyle=color;g.fillText(Math.round(d)+' m',x,cy-r-12);
    }
  }
  g.restore();
}
