import {crowns} from './crowns.js';
import {bearing,distance,wrap} from './fieldcraft.js';

// Browsing areas follow existing walkable corridors. Escape paths curve
// around the bends of the valley so a frightened herd stays on the trail.
const groups=[
  {sites:[[-61,9],[-64,15],[-69,8],[-72,13],[-77,8],[-82,5]],
    escape:[[-76,10],[-63,12],[-43,5],[-25,19],[-12,21]]},
  {sites:[[-5,-20],[5,-24],[-5,-29],[5,-33],[-4,-37],[3,-40]],
    escape:[[0,-23],[0,-5],[0,14],[0,26]]},
  {sites:[[61,10],[64,15],[70,8],[74,13],[78,7],[82,4]],
    escape:[[76,10],[63,12],[43,5],[25,19],[12,21]]}
];
const clamp=(a,r)=>Math.max(-r,Math.min(r,a));
const ready=r=>r.mode==='watch'||r.mode==='patrol';
export function wildlife(s,land,clear,move,cue){
  const animals=s.grazers=[],bands=[];
  if(!land)return;
  const {p}=s;
  let next=0;
  function reset(){
    next=0;animals.length=bands.length=0;
    for(const [i,{sites,escape}] of groups.entries()){
      const band={escape,animals:[],alarm:-100,cooldown:3.6,nearSince:null};
      bands.push(band);
      for(const [j,[x,z]] of sites.entries()){
        const yaw=i===1?(j%2?-1:1)*(j%3===1?.61:2.48):(i===0?1:-1)*(j%2?.34:2.77);
        const a={id:animals.length,band:i,rank:j,x,z,home:{x,z},yaw,rest:yaw,ready:0,
          scale:[1,.8,.94,.64,.92,.71][j],speed:0,travel:0,feed:j%3?.98:.15,
          call:0,alert:0,mode:'graze',dead:0,step:0,way:0};
        animals.push(a);band.animals.push(a);
      }
    }
  }
  function warn(b,a){
    if(s.time-b.alarm<12)return;
    b.alarm=s.time;
    a.call=1.72;
    cue('trumpet',a);
    for(const m of b.animals){
      if(m.dead)continue;
      m.answer=m!==a&&m.rank===(a.rank+2)%6;
      m.mode='alert';m.alert=.68+distance(m,a)*.027+.11*(m.rank%3);
      m.way=0;
      while(m.way<b.escape.length-1){
        const [x,z]=b.escape[m.way];
        if(m.band===1?z>m.z+1:Math.abs(x)<Math.abs(m.x)-1)break;
        m.way++;
      }
    }
  }
  function steer(a,x,z,speed,dt){
    // Separate neighbours and split around the hunter. The terrain's signed
    // distance field handles sliding along roots, as for player movement.
    let dx=x-a.x,dz=z-a.z;
    const d=Math.hypot(dx,dz)||.01;
    dx/=d;dz/=d;
    for(const m of bands[a.band].animals){
      if(m===a||m.dead)continue;
      const d=distance(a,m);
      if(d<3.7&&d>.01){
        const f=(3.7-d)*.44/d;
        dx+=(a.x-m.x)*f;dz+=(a.z-m.z)*f;
      }
    }
    const range=distance(a,p);
    if(range<6){
      const k=(6-range)*.32;
      if(a.band===1)dx+=k*(a.x>p.x?1:-1);
      else dz+=k*(a.z>p.z?1:-1);
    }
    const turn=wrap(Math.atan2(dx,-dz)-a.yaw);
    a.yaw=wrap(a.yaw+clamp(turn,dt*(speed>2?3.7:1.45)));
    a.speed+=clamp(speed*Math.max(0,Math.cos(turn))-a.speed,dt*9);
    const ox=a.x,oz=a.z;
    move(a,Math.sin(a.yaw)*a.speed*dt,-Math.cos(a.yaw)*a.speed*dt,1.13);
    const dist=Math.hypot(a.x-ox,a.z-oz);
    a.travel+=dist;
    if(a.speed>2&&a.travel>=a.step){
      a.step=a.travel+2.24*a.scale;
      if(range<32)cue('rush',a);
    }
  }
  function animateBand(b,r,dt){
    const t=s.time;
    let threat,closest=Infinity;
    for(const a of b.animals){
      if(a.dead)continue;
      const d=r?distance(a,r):Infinity;
      if(r?.hp&&d<closest&&d<(r.prey?24:12)&&clear(a,r)){threat=a;closest=d;}
      const n=s.field.noise;
      if((distance(a,p)<(s.crouched?2.4:s.moving?7:4)||
        n&&n.radius>30&&t-n.t<.32&&distance(a,n)<27)&&clear(p,a))warn(b,a);
    }
    if(threat)warn(b,threat);
    for(const a of b.animals){
      if(a.dead)continue;
      a.lastX=a.x;a.lastZ=a.z;a.lastYaw=a.yaw;a.lastTravel=a.travel;a.at=next-1/30;
      a.call=Math.max(0,a.call-dt);
      if(a.mode==='alert'){
        a.alert-=dt;
        if(a.alert<=0){
          a.mode='flee';
          if(a.answer){a.call=1.03;cue('reply',a);}
        }
      }
      if(a.mode==='flee'){
        const [x,z]=b.escape[a.way];
        const lane=(a.rank%3-1)*2.35;
        const end=a.way===b.escape.length-1;
        const space=end?Math.floor(a.rank/3)*7:0;
        const u=x+(a.band===1?lane:Math.sign(x)*space),v=z+(a.band===1?-space:lane);
        const speed=a.rank===5?4.6:7.7+.21*a.rank;
        steer(a,u,v,speed,dt);
        if(Math.hypot(u-a.x,v-a.z)<3.1)a.way++;
        if(a.way===b.escape.length||t-b.alarm>12){a.mode='rest';a.pause=t+10+a.rank*.7;}
      }else if(a.mode==='return'){
        let x=a.home.x,z=a.home.z;
        if(!clear(a,a.home,1.1)&&a.way>=0){
          [x,z]=b.escape[a.way];
          if(Math.hypot(x-a.x,z-a.z)<3.8)a.way--;
        }
        steer(a,x,z,1.7,dt);
        if(distance(a,a.home)<1.8){a.mode='graze';a.speed=0;}
      }else{
        a.speed=Math.max(0,a.speed-10*dt);
        if(a.mode==='graze')a.yaw+=clamp(wrap(a.rest-a.yaw),dt*.57);
        if(a.mode==='rest'&&t>a.pause){
          a.mode='return';a.way=Math.min(b.escape.length-1,a.way-1);
        }
      }
      const eat=(a.mode==='graze'||a.mode==='rest')&&Math.sin(.63*t+2.4*a.id)>-.4;
      const range=distance(p,a);
      if(range<1.17&&a.speed<2){
        const yaw=bearing(a,p);
        move(p,Math.sin(yaw)*(1.17-range),-Math.cos(yaw)*(1.17-range),.42);
      }
      a.feed+=clamp(Number(eat)-a.feed,dt*(a.mode==='alert'?3.1:.79));
    }
  }
  // Only run full locomotion in earshot. Keep a hunt in progress live even
  // when the player slips away. One shared 30 Hz clock for the three bands.
  function tick(){
    if(s.time<next)return;
    next+=1/30;
    for(const [i,b] of bands.entries()){
      const r=s.herd.find(r=>r.id===i);
      if(distance(p,b.animals[2])<60||distance(p,b.animals[2].home)<58||r?.prey||
         b.animals.some(a=>!a.dead&&a.mode!=='graze'))animateBand(b,r,1/30);
    }
  }
  function abandon(r,mode){
    r.prey=null;mode('return',0);
  }
  function pursue(r,mode){
    const b=bands[r.id],t=s.time;
    if(r.mode==='feast'){
      if(r.timer<=0){abandon(r,mode);return null;}
      r.yaw+=clamp(wrap(bearing(r,r.meal)-r.yaw),.02);
      return distance(r,r.meal)>4.1?r.meal:null;
    }
    // Let the player round the bend before spending this territory's
    // first hunt. Once committed the chase can continue out of sight.
    const near=distance(p,b.animals[2].home)<23;
    if(!near)b.nearSince=null;
    else if(b.nearSince===null)b.nearSince=t;
    // A moving grazer can pull the Stalker off an uncertain trail.
    const distracted=r.crown===crowns.stalker&&!r.active&&
      ['investigate','circle','wait','search'].includes(r.mode)&&distance(r,p)>14;
    if((ready(r)&&near&&t-b.nearSince>2.2||distracted)&&t>=b.cooldown){
      b.cooldown=t+.32;
      let best=distracted?26:50,prey=null;
      for(const a of b.animals){
        const d=distance(r,a);
        if(a.dead||a.mode==='rest'||d>45||d>=best||!clear(r,a,1.1))continue;
        if(Math.abs(wrap(bearing(r,a)-r.yaw))<1.58){best=d;prey=a;}
      }
      if(prey){
        r.prey=prey;r.until=t+17;mode('hunt',0);
      }
    }
    const a=r.prey;
    if(!a)return null;
    const d=distance(r,a),angle=wrap(bearing(r,a)-r.yaw);
    r.stalking=a.mode==='graze'||t-b.alarm<1.7;
    if(r.mode==='pounce'){
      if(r.timer>0)return null;
      if(d<7.5&&Math.abs(angle)<1.1&&clear(r,a)){
        a.dead=t;a.mode='down';a.speed=0;a.call=0;
        cue('stomp',r);b.cooldown=t+42;mode('feast',10);r.meal=a;
        return null;
      }
      mode('hunt',0);
    }
    if(t>=r.until||d>49||distance(r,r.home)>58){
      b.cooldown=t+18;abandon(r,mode);return null;
    }
    if(d<5.35&&Math.abs(angle)<.6&&clear(r,a)){
      mode('pounce',.36);cue('bite',r);return null;
    }
    return a;
  }
  return {reset,tick,pursue};
}
