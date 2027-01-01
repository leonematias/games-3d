import {bearing,direction,distance,gear,historySize,notice,wrap} from './fieldcraft.js';
import {tools} from './hunter.js';
import {arrows} from './arrows.js';

// Radius for walking, aim height, vitality and the stride between footfalls.
const traits={
  raptor:[.48,1.16,14,1.34],trike:[1.34,1.73,90,1.64],calf:[.65,.83,1,.81],
  club:[1.13,1.32,92,1.19],croc:[.67,.39,30,1],compy:[.25,.51,4,.73],
  flier:[0,0,1,0],fish:[.15,.31,1,0]
};
const dt=1/30;
const place=(x,z)=>({x,z});
const offset=(a,yaw,d)=>place(a.x+Math.sin(yaw)*d,a.z-Math.cos(yaw)*d);
const clamp=(x,n)=>Math.max(-n,Math.min(n,x));
const turn=(a,yaw,rate)=>a.yaw=wrap(a.yaw+clamp(wrap(yaw-a.yaw),rate*dt));
const face=(a,b)=>Math.abs(wrap(bearing(a,b)-a.yaw));
function start(a,mode,duration=0){
  a.mode=mode;a.left=a.duration=duration;
}
export function ecology(s,land,clear,move,kit,cue,signs){
  const list=s.fauna=[];
  if(!land)return;
  const {p}=s,packs=[],carrion=[];
  let next,mother,calf,nest;
  function spawn(kind,x,z,yaw,scale=1){
    const [radius,height,hp,step]=traits[kind];
    const a={id:list.length,kind,x,z,yaw,home:place(x,z),rest:yaw,scale,radius,height,hp,step,
      speed:0,travel:0,foot:0,mode:'idle',left:0,duration:0,dead:0,pain:0,venom:0,burn:0,
      ready:0,cool:0,angry:0,hop:0,feed:0,at:0};
    list.push(a);return a;
  }
  function reset(){
    next=0;list.length=packs.length=carrion.length=0;
    s.wildAim=null;s.danger='';s.skirmish=false;s.nest=null;
    for(const side of [-1,1]){
      const x=side===1?21:-22;
      const pack={home:place(x,-7),members:[],alert:0,strike:0,turn:0};
      for(const [i,lane] of [0,-1,1].entries()){
        const a=spawn('raptor',x+lane*2.63,-7-i*2,Math.PI+lane*.43,[1,.92,.97][i]);
        a.lane=lane;a.pack=packs.length;pack.members.push(a);
      }
      packs.push(pack);
    }
    mother=spawn('trike',-82,-38,Math.PI);
    calf=spawn('calf',-85,-41,2.4,.48);
    nest=s.nest={x:-87,z:-40,seen:false};
    spawn('club',82,-38,2.29);
    for(const z of [4,-64])spawn('croc',land.river(z)-1.65,z,2.63);
    for(const a of signs)if(a.kind==='carcass'){
      for(let j=0;j<2;j++)spawn('compy',a.x+(j?1:-1),a.z+.3,j?-1.3:1.3,j?.46:.41);
    }
    for(const [x,z] of [[0,21],[-50,7],[0,-43],[55,9],[0,-88]])spawn('flier',x,z,0);
    for(const z of [21,11,-16,-47])for(let j=0;j<3;j++)spawn('fish',land.river(z),z+j*1.2,0);
  }
  function go(a,b,speed,rate=4,back=false){
    if(distance(a,b)<.035)return;
    const heading=bearing(a,b)+(back?Math.PI:0);
    turn(a,heading,rate);
    const stride=Math.min(distance(a,b),speed*dt*(a.venom?.5:1))*Math.max(0,Math.cos(heading-a.yaw));
    const d=back?-stride:stride;
    move(a,d*Math.sin(a.yaw),-d*Math.cos(a.yaw),a.radius);
  }
  function harm(a,damage,b){
    if(!a.hp)return;
    a.hp=Math.max(0,a.hp-damage);
    if(!a.hp){
      a.dead=s.time;a.hop=0;a.speed=0;start(a,'dead');
      if(a.kind==='fish'){s.field.meat++;a.ready=1;notice(s,'Fish caught · +1 bait');cue('splash',a);}
      else {carrion.push(a);cue(a.kind==='raptor'?'yelp':'rush',a);}
    }
    if(b){
      s.hit=.17;a.pain=.24;
      if(a.kind!=='fish')cue('wildHit',a,b);
    }
  }
  function hit(a,b){
    kit.drop(b);
    const headOn=face(a,p)<1.13;
    if(a.kind==='club'||a.kind==='trike'&&headOn){
      a.angry=s.time+6;cue('breakWood',a);notice(s,'Armored · Back away');return;
    }
    if(a.kind==='trike')a.angry=s.time+7;
    if(b.type===1)a.venom=4;
    if(b.type===2)a.burn=2.6;
    harm(a,tools[b.tool]?.damage??arrows[b.type].damage*(b.power??1),b);
    if(a.hp&&a.kind==='raptor'){
      const pack=packs[a.pack];pack.alert=s.time+6;
      pack.strike=Math.max(pack.strike,s.time+.65);
      a.hop=0;start(a,'retreat',1.12);cue('yelp',a);
    }
    if(a.hp&&a.kind==='croc')start(a,'recover',3.6);
  }
  function repel(a){
    const b=kit.repel(a,true);
    if(!b)return false;
    harm(a,38,b);
    return true;
  }
  function trap(a){
    for(const site of s.field.placed){
      if(!site.type||site.spent||distance(a,site)>gear[site.type].radius||!clear(a,site))continue;
      const g=gear[site.type];
      site.spent=s.time;s.field.triggered++;
      if(s.field.close===site)s.field.close=null;
      cue(site.type===6?'rattle':'breakWood',a);
      if(!g.hold)continue;
      harm(a,g.damage);
      if(a.hp){start(a,'caught',g.hold);a.hop=0;if(site.type===5)a.burn=5;}
      notice(s,'Raptor · '+g.name+' sprung');return true;
    }
    return false;
  }
  function strike(a,amount,push){
    if(s.hunter.hurt||!clear(a,p))return;
    kit.hurt(amount);
    const yaw=bearing(a,p);
    for(let i=0;i<push;i++)move(p,.19*Math.sin(yaw),-.19*Math.cos(yaw),.42);
  }
  function hunt(pack){
    const t=s.time;
    if(distance(p,pack.home)>43&&pack.members.every(a=>a.dead||a.mode==='idle'))return;
    const living=pack.members.filter(a=>a.hp);
    const seen=living.some(a=>distance(p,a)<(s.crouched?6:16)&&clear(a,p));
    const noise=s.field.noise;
    if(living.length&&distance(p,pack.home)<21&&(seen||noise&&t-noise.t<.24&&distance(noise,pack.home)<Math.min(19,noise.radius))){
      if(pack.alert<=t){
        pack.strike=t+1.48;pack.turn=0;cue('packCall',living[0]);
        notice(s,'Raptors · Face the leap with knife or spear');
      }
      pack.alert=t+4;
    }
    const active=living.length&&pack.alert>t&&distance(pack.home,p)<26;
    if(active){
      s.skirmish=true;
      // Pass the attack to another hunter when roots block the chosen lane.
      if(t>pack.strike+1.15){
        pack.turn++;pack.strike=t+.42;
      }
    }
    const leader=living[0];
    for(const a of living){
      if(!a.hp||trap(a))continue;
      const d=distance(a,p);
      if(a.mode==='caught'&&a.left)continue;
      if(a.mode==='retreat'&&a.left){
        go(a,a.home,4.6,8,d<4&&face(a,p)<1.3);continue;
      }
      if(a.mode==='leap'){
        go(a,a.goal,a.jumpSpeed,6);a.hop=.65*Math.sin(Math.PI*a.left/a.duration);
        if(!a.left){
          a.hop=0;
          if(distance(a,p)<2.12&&face(a,p)<1.55&&clear(a,p)&&!repel(a))strike(a,18,3);
          if(a.hp)start(a,'retreat',1.34);
        }
        continue;
      }
      if(a.mode==='coil'){
        turn(a,bearing(a,p),5);
        if(!a.left){
          const jump=Math.max(0,Math.min(d-1.57,4.9));
          a.goal=offset(a,a.yaw,jump);a.jumpSpeed=jump/.46;
          start(a,'leap',.48);cue('swish',a);
        }
        continue;
      }
      if(!active){
        if(distance(a,a.home)>.4){start(a,'return');go(a,a.home,3.7);}
        else{start(a,'idle');turn(a,a.rest,2);}
        continue;
      }
      // Rotate the opening between hunters. The flanks use opposite sides
      // of the approach line, clipping their arcs against solid vegetation.
      const chosen=living[pack.turn%living.length]===a;
      const attack=chosen&&t>pack.strike-.65;
      if(attack&&t>=pack.strike&&d<5.6&&clear(a,p,.2)&&face(a,p)<.62){
        start(a,'coil',.62);cue('yelp',a);
        pack.strike=t+2.48;pack.turn++;continue;
      }
      const decoy=leader===a;
      let goal=p;
      if(!attack){
        const yaw=bearing(p,pack.home)+(decoy?0:a.lane*1.84);
        goal=offset(p,yaw,decoy?4.7:3.8);
        for(let i=0;i<5&&(!clear(a,goal,.49)||!clear(p,goal,.49));i++){
          goal=offset(p,yaw-a.lane*.27*(i+1),3.4-i*.4);
        }
      }
      start(a,attack?'close':decoy?'distract':'flank');
      if(distance(a,goal)>.52&&d>(attack?3.95:1.6))go(a,goal,attack?7.8:5.4,6);
      else turn(a,bearing(a,p),6);
    }
  }
  function defend(a,d){
    const t=s.time,horns=a===mother;
    const guard=horns&&distance(calf,p)<9&&clear(calf,p);
    const threat=(d<(s.crouched?5:8)||guard||a.angry>t&&d<16)&&clear(a,p);
    if(a.mode==='recover'&&a.left)return;
    if(a.mode==='charge'){
      go(a,a.goal,10,2);
      if(d<3.9&&face(a,p)<.92&&clear(a,p)){
        strike(a,46,15);start(a,'recover',2.5);
      }else if(!a.left||distance(a,a.goal)<.5)start(a,'recover',2.5);
    }else if(a.mode==='swing'){
      if(a.left<.42&&a.left>.16&&d<4.65&&face(a,p)>1.82)strike(a,52,17);
      if(!a.left)start(a,'recover',3.1);
    }else if(threat&&distance(a,a.home)<13){
      if(a.mode!=='warn'){
        start(a,'warn',1.55);cue('huff',a);
      }
      const yaw=bearing(a,p)+(horns?0:Math.PI);
      turn(a,yaw,horns?2.3:2.8);
      if(!a.left&&Math.abs(wrap(yaw-a.yaw))<.38){
        if(horns){
          a.goal=offset(a,a.yaw,Math.min(13,d+2));
          start(a,'charge',1.38);cue('huff',a);
        }else if(d<5.2){start(a,'swing',.85);cue('whirl',a);}
        else if(a.angry>t)go(a,p,2,3,true);
      }
    }else if(distance(a,a.home)>.62){
      start(a,'return');go(a,a.home,2.8,2);
    }else{start(a,'idle');turn(a,a.rest,.8);}
  }
  function ambush(a,d){
    const wet=land.bank(p.x,p.z)<.35;
    if(a.mode==='snap'){
      go(a,a.goal,9.1,6);
      if(!a.left||distance(a,a.goal)<2.36&&(a.victim===p||distance(a,a.victim)<2.75)){
        const victim=a.victim;
        if(distance(a,victim)<2.8&&face(a,victim)<1.1&&clear(a,victim)){
          if(victim===p){if(wet){s.skirmish=true;if(!repel(a))strike(a,34,6);}}
          else if(!victim.dead){
            a.cool=s.time+38;victim.dead=s.time;victim.mode='down';victim.speed=victim.call=0;
            for(const r of s.herd)if(r.prey===victim){r.prey=null;r.mode='return';r.timer=0;}
          }
        }
        cue('splash',a);if(a.hp)start(a,'recover',5);
      }
    }else if(a.mode==='surge'){
      turn(a,bearing(a,a.goal),a.victim===p?6:10);
      if(!a.left){start(a,'snap',.72);cue('splash',a);}
    }else if(a.mode==='recover'&&a.left){
      if(distance(a,a.home)>.25)go(a,a.home,1.73,4);
    }else{
      start(a,'idle');turn(a,a.rest,1);
      // Delay a wildlife ambush until the hunter can see the crossing.
      const prey=d<13&&a.cool<s.time&&s.grazers.find(g=>!g.dead&&g.mode==='flee'&&distance(a,g)<6&&land.bank(g.x,g.z)<0);
      const target=prey||(wet&&d<6.3?p:null);
      if(target&&clear(a,target)){
        a.victim=target;
        a.goal=prey?offset(prey,prey.yaw,prey.speed*.46):place(p.x,p.z);
        start(a,'surge',prey?.26:.86);cue('splash',a);
      }
    }
  }
  function scavenge(a,d,food){
    const bait=s.field.placed.find(b=>!b.type&&!b.spent&&distance(a,b)<16&&clear(a,b,.26));
    const meal=bait||food.find(b=>distance(a,b)<33&&clear(a,b,.27));
    const danger=s.herd.find(r=>r.hp&&distance(r,a)<9)||(!s.crouched&&d<2?p:null);
    if(danger){
      start(a,'flee');go(a,offset(danger,bearing(danger,a),6),5,9);return;
    }
    const goal=meal&&!bait?offset(meal,a.id%2?1.96:-1.96,1.12):meal||a.home;
    if(distance(a,goal)>(bait?.64:meal?.55:.32)){
      start(a,'forage');go(a,goal,3.6,8);
    }else if(bait){
      if(a.mode!=='steal'){start(a,'steal',1.4);cue('yelp',a);}
      if(!a.left){
        bait.spent=s.time;if(s.field.close===bait)s.field.close=null;
        notice(s,'Compy stole the bait');cue('rush',a);start(a,'idle');
      }
    }else{
      start(a,meal?'eat':'idle');
      if(meal)turn(a,bearing(a,meal),5);
    }
  }
  function fly(a,food){
    const t=s.time*.36+a.id*2;
    const target=food.find(b=>distance(b,a.home)<36)||a.home;
    const r=target===a.home?8:5.7;
    a.x+=(target.x+r*Math.cos(t)-a.x)*.047;
    a.z+=(target.z+r*Math.sin(t)-a.z)*.047;
    a.yaw=bearing(place(a.lastX,a.lastZ),a);
    a.height=6.4+2.38*Math.sin(t*.52)+(target===a.home?.6:-1.24);
    if(s.time>a.cool&&distance(p,a)<23){cue('screech',a);a.cool=s.time+18;}
  }
  function fish(a){
    const t=s.time*1.36+a.id*7;
    a.z=a.home.z+1.4*Math.sin(t);
    a.x=land.river(a.z)+1.75*Math.cos(t);
    a.yaw=bearing(place(a.lastX,a.lastZ),a);
    a.hop=.26*Math.max(0,Math.sin(t*1.71))**12;
    if(a.hop>.24&&s.time>a.cool&&distance(p,a)<9){cue('ripple',a);a.cool=s.time+2;}
  }
  function tick(){
    if(s.time<next)return;
    next+=dt;s.danger='';s.skirmish=false;s.wildAim=null;
    const food=[...s.grazers.filter(g=>g.dead),...s.herd.filter(r=>!r.hp),...carrion];
    for(const a of list){
      if(a.dead)continue;
      a.lastX=a.x;a.lastZ=a.z;a.lastYaw=a.yaw;a.lastTravel=a.travel;a.at=s.time;
      a.left=Math.max(0,a.left-dt);a.pain=Math.max(0,a.pain-dt);
      if(a.burn||a.venom){
        harm(a,Math.min(dt,a.burn)*4+Math.min(dt,a.venom)*3);
        a.burn=Math.max(0,a.burn-dt);a.venom=Math.max(0,a.venom-dt);
      }
    }
    for(const pack of packs)hunt(pack);
    let closest=34;
    for(const a of list){
      if(a.dead)continue;
      const d=distance(a,p),k=a.kind;
      if(k==='flier'){fly(a,food);continue;}
      if(d>45&&a.mode==='idle')continue;
      if(k==='fish')fish(a);
      if(k==='trike'||k==='club')defend(a,d);
      if(k==='calf'){
        const goal=mother.hp&&mother.mode!=='idle'?offset(mother,bearing(p,mother),3.6):a.home;
        if(distance(a,goal)>.8)go(a,goal,3.6);
        else turn(a,a.rest,2);
      }
      if(k==='compy')scavenge(a,d,food);
      if(k==='croc')ambush(a,d);
      if(a.dead)continue;
      const step=Math.hypot(a.x-a.lastX,a.z-a.lastZ);
      a.speed=step/dt;a.travel+=step;
      if(d<29&&step&&a.travel>a.foot&&k!=='fish'&&k!=='compy'){
        a.foot=a.travel+a.step;
        if(k==='raptor'&&a.hp<traits.raptor[2]){
          const trail=s.field.trail;
          if(trail.length===historySize)trail.shift();
          trail.push({x:a.x,z:a.z,yaw:a.yaw,t:s.time,kind:'raptor',blood:true});
        }
        cue(k==='croc'?'ripple':k==='raptor'?'rustle':'rush',a);
      }
      if(d<14&&clear(a,p)){
        const dir=()=>direction(bearing(p,a)-p.yaw);
        switch(a.mode){
          case 'coil':case 'leap':s.danger='Leap '+dir()+' · Slash or brace';break;
          case 'warn':s.danger=k==='club'?'Tail raised · Keep your distance':'Protecting calf · Back away';break;
          case 'charge':s.danger='Charge · Sidestep';break;
          case 'swing':s.danger='Tail sweep · Get clear';break;
          case 'surge':case 'snap':
            if(a.victim===p)s.danger='Jaws '+dir()+' · Move!';
            break;
          case 'steal':s.danger='Compy at your bait';break;
        }
        // A passing splash or an ambush on a grazer should not restart the score.
        if(a.mode==='charge'||a.mode==='swing')s.skirmish=true;
        if(k!=='fish'&&k!=='croc'&&d<a.radius+.38){
          const yaw=bearing(a,p),shift=a.radius+.38-d;
          move(p,shift*Math.sin(yaw),-shift*Math.cos(yaw),.42);
        }
      }
      if(k!=='calf'&&d<closest&&(k!=='croc'||a.mode!=='idle'||d<9)&&(k!=='fish'||s.hunter.weapon==='spear'&&d<7)&&
        face(p,a)<Math.min(.75,.13+a.radius/d)&&clear(a,p)){
        s.wildAim=a;closest=d;
      }
    }
    if(!nest.seen&&distance(p,nest)<4&&clear(p,nest)){
      nest.seen=true;notice(s,'Triceratops nest · Give the calf room');
    }
  }
  // Cache the candidates once on release. The impact still tests the live
  // position so dodging a fast animal and leading a shot both matter.
  function prepare(b){
    b.targets=list.filter(a=>!a.dead&&a.kind!=='flier'&&a.kind!=='calf'&&
      (a.kind!=='fish'||b.tool==='spear')&&distance(a,b)<54);
    if(s.wildAim&&b.targets.includes(s.wildAim))b.aim=s.wildAim;
  }
  function contact(b,ground=()=>0){
    for(const a of b.targets){
      if(!a.hp)continue;
      if(a.kind==='croc'&&a.mode==='idle'&&b.aim!==a)continue;
      const reach=b.tool==='knife'?.6:.16+.012*b.travel;
      if(distance(a,b)>a.radius+reach||!clear(a,b))continue;
      if(b.precise&&Math.abs(b.y-(ground(a.x,a.z)+a.height+a.hop))>a.radius+.12)continue;
      hit(a,b);return true;
    }
    return false;
  }
  return {reset,tick,prepare,contact};
}
