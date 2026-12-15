import * as T from 'three';
import {home} from './substation.js';

const V=T.Vector3,{sin,cos,ceil,PI}=Math;
const clamp=T.MathUtils.clamp;
const carapace=3100,hold=40;
const orange=new T.Color(3,.77,.08),cyan=new T.Color(.12,2,3);

// The expedition owns route objectives. Movement, hit tests, armor, Reed's
// gun, enemy navigation and the controls all stay with the Foundry battle.
export function expedition(site,field,audio,frames,bugs,spawn,giant,hurt,wound,win,fail){
  const {nodes,beast}=site,[me,reed]=frames,p=me.root.position;
  const station=nodes[3],flank=new V(-24,0,-144);
  let back,index,elapsed,next,defense,engaged,drain,charging,chain,chainUntil,chainAt;
  let integrity,ambush,alert;
  function start(leg){
    back=leg==='return';index=back?4:0;
    elapsed=next=defense=chainUntil=chainAt=0;integrity=100;
    engaged=ambush=alert=charging=false;chain=[];drain=-10;
    for(const n of nodes){n.charge=back?1:0;n.broken=n.off=false;}
    Object.assign(beast,{hp:carapace,recovered:false,called:false,nextCry:0});
    beast.root.visible=!back;
    if(back){
      p.set(5,0,-195);reed.root.position.set(-5,0,-193);
      for(const m of frames)m.root.rotation.y=PI;
      for(let i=1;i<=3;i++)giant(i,15*(i-2),-230-i*4);
    }else{
      p.set(-6,0,16);reed.root.position.set(5,0,13);
      for(let i=0;i<19;i++)spawn(16*sin(i*13),-12-i*1.52);
    }
    audio.score(back?'last-bastion':'rift-signal');
  }
  const fighting=()=>engaged&&beast.hp>0;
  const exposed=()=>p.z<-141||p.x<-19&&p.z<-132;
  const guarding=()=>index===3&&p.distanceTo(station.pos)<=22;
  function target(){
    if(back)return home;
    if(fighting())return exposed()?beast.aimPoint():flank;
    return nodes[index].core;
  }
  function partner(){
    if(fighting())return new V(-6,0,-127);
    const d=back?-1:1;
    const goal=new V(clamp(p.x+d*9,-26,26),0,p.z-d*2.5);
    // Start sidestepping before Destroyer's hull meets a tower head-on.
    const r=reed.root.position;
    for(const n of nodes){
      if(n.broken||Math.abs(r.z-n.pos.z)>10||Math.abs(r.x-n.pos.x)>5)continue;
      const side=Math.sign(r.x-n.pos.x)||d;
      goal.x=n.pos.x+side*7;
    }
    return goal;
  }
  function keepClear(v){
    v.x=clamp(v.x,-29,29);v.z=clamp(v.z,-209,18);
    for(const n of nodes){
      const delta=v.clone().sub(n.pos);
      if(!n.broken&&delta.length()<4.4)v.copy(n.pos).add(delta.setLength(4.4));
    }
    if(beast.root.visible){
      const delta=v.clone().sub(beast.root.position);
      if(delta.length()<7)v.copy(beast.root.position).add(delta.setLength(7));
    }
  }
  function restore(){
    for(const m of frames)if(m.hp>0)m.hp=Math.min(100,m.hp+18);
  }
  function link(n,t){
    if(t>=chainAt){
      chainAt=t+.43;chainUntil=t+.19;chain=[n.core];
      const pool=bugs.filter(e=>e.hp>0&&e.type!=='boss');
      for(let j=0;j<6;j++){
        const from=chain.at(-1);
        let best,range=j?11:22;
        for(const e of pool){
          const d=from.distanceTo(e.root.position);
          if(e.hp>0&&d<range){range=d;best=e;}
        }
        if(!best)break;
        chain.push(best.aimPoint());hurt(best,best.hp);
      }
      if(chain.length>1)audio.fx('online');
    }
  }
  // Use the same forward ray as the arc. No camera snap or horizontal steering.
  function conduct(dt,t,muzzle,fwd,right,live){
    charging=false;
    let contact=false;
    for(const [i,n] of nodes.entries()){
      if(i>Math.min(2,index)||n.broken||n.off||i===index&&beast.hp>0&&index===2)continue;
      const delta=n.core.clone().sub(muzzle),depth=delta.dot(fwd);
      if(depth<-.85||depth>38||Math.abs(delta.dot(right))>3.2)continue;
      contact=true;
      if(!live)continue;
      field.arc(muzzle,n.core,1.24,t);
      if(n.charge===1){link(n,t);continue;}
      charging=true;
      n.charge=Math.min(1,n.charge+dt/9);
      if(n.charge===1){
        audio.fx('online');field.shock(n.pos,16);restore();index++;link(n,t);
      }
    }
    if(t<chainUntil)for(let j=1;j<chain.length;j++)field.arc(chain[j-1],chain[j],1.48,t);
    return contact;
  }
  function brood(t,center,count,spread,direction){
    for(let i=0;i<count&&bugs.length<86;i++){
      const a=i*2.4+t,v=center.clone(),r=spread+4*sin(i*7+t);
      v.x=clamp(v.x+sin(a)*r,-31,31);
      v.z=clamp(v.z+(direction?direction*(.71+cos(a)*.43):cos(a))*r,-234,21);
      const e=spawn(v.x,v.z);
      e.root.position.y=-1.64;e.emerge=t+.65;
      if(guarding()&&i%3===0)e.grid=true;
      field.footfall(v,1.2);
    }
  }
  function attack(e){
    integrity=Math.max(0,integrity-3);hurt(e,100);field.shock(station.pos,5);audio.fx('hit');
  }
  function advance(t,dt){
    if(index===1&&!ambush&&p.z<-40){
      ambush=true;audio.fx('roar');brood(t,p,23,14,0);
    }
    if(index===2&&!engaged&&p.z<-97){
      engaged=true;bugs.push(beast);audio.say('flank',t);audio.score('shellshock');audio.fx('roar');drain=t;
    }
    if(fighting()){
      beast.move(t);
      if(t-drain>=14)drain=t;
      nodes[1].off=t-drain<5;
      if(nodes[1].off){
        field.arc(nodes[1].core,beast.aimPoint(),1.39,t);
        if(Math.floor(t*2)!==Math.floor((t-dt)*2))audio.fx('pulse');
      }
      if(!exposed()&&p.distanceTo(beast.root.position)<19){
        field.ring(beast.root.position,19,orange);wound(me,2*dt);
      }
    }else nodes[1].off=false;
    if(engaged&&beast.hp<=0&&!beast.recovered){
      beast.recovered=true;restore();field.shock(beast.root.position,14);
    }
    if(index===3){
      field.ring(station.pos,22,cyan);
      if(guarding()){
        if(!alert){
          alert=true;audio.say('hold',t);audio.score('crossfire');next=t;
          restore();
        }
        defense+=dt;station.charge=Math.min(1,defense/hold);
      }
    }
    if(t>=next){
      const defending=index===3&&alert;
      brood(t,defending?station.pos:p,defending?10:5+index,defending?26:22,defending?1:sin(t*2)<-.4?0:-1);
      next=t+(defending?1.63:2.34);
    }
  }
  function retreat(t,dt){
    // Each severed branch fails behind the fleeing machines. The restored
    // fort is running on its own bank by the time the first tower falls.
    for(const n of nodes){
      if(n.broken||p.z<n.pos.z+17)continue;
      n.broken=true;field.blasts.burst(n.core,2.74);audio.fx('blast');field.shock(n.pos,19);
      for(const m of frames)m.hp=Math.max(1,m.hp*.84);
    }
    if(t>=next){
      brood(t,p,11,24,1);brood(t,p,4,15,-1);next=t+1.94;
    }
    if(t>42){
      wound(me,dt*.62);wound(reed,dt*.52);
    }
  }
  function update(t,dt){
    elapsed=t;
    if(t>=.65&&t-dt<.65)audio.say(back?'run':'charge',t);
    if(back)retreat(t,dt);else advance(t,dt);
    site.draw(t,p,1,back);
    if(back&&t>42&&sin(12*t)>.47){
      const panel=me.body.getWorldPosition(new V());
      field.arc(panel,panel.clone().add(new V(1.7,1.9,-1.41)),.61,t);
    }
    const q=target();
    field.ring(q.clone().setY(0),3.2+sin(t*5)*.45,charging?cyan:orange);
    if(me.hp<=0||reed.hp<=0||integrity<=0){
      fail(integrity<=0?'Seven fell. Sweep bugs away from the generator and use Thunderclap.':
        back?'The swarm caught you. Keep moving toward the gate.':
        'A frame fell. Keep walking to crush bugs. Arc a charged tower to clear the swarm.');
    }else if(back?p.distanceTo(home)<8:defense>=hold)win();
  }
  function orders(yaw){
    const v=target().clone().sub(p),range=ceil(v.length());
    const a=Math.atan2(-v.x,-v.z)-yaw;
    const bearing=(cos(a)>.96?'↑':sin(a)>0?'←':'→')+' '+range+' m';
    if(back)return ['BACK TO THE GATE',bearing+'   ·   '+(elapsed>42?'FRAME FAILING':'Keep moving'),''];
    if(fighting())return ['HARVESTER   /   '+ceil(beast.hp/carapace*100)+'%',bearing+'   ·   '+(exposed()?'Arc the orange sac':'Flank the armor'),
      nodes[1].off?'02   /   POWER DRAIN':''];
    if(index===3)return ['DEFEND SEVEN   /   '+ceil(hold-defense)+' s',guarding()?'Grid '+integrity+'%   ·   Clear the ring':bearing+'   ·   Enter the blue ring',''];
    return ['PYLON 0'+(index+1)+'   /   '+Math.floor(nodes[index].charge*100)+'%',bearing+'   ·   '+(charging?'Charging':range>41?'Follow the cables':'Aim at coil · Hold Space'),
      index===1&&p.z>-43?'ARC A BLUE COIL TO CHAIN LIGHTNING':''];
  }
  return {start,partner,keepClear,conduct,update,orders,target,attack,exposed,station,
    get report(){return {index,defense,integrity,charge:nodes[index]?.charge??1,harvester:fighting()?beast.hp:0,
      exposed:exposed(),goal:target().toArray(),broken:nodes.filter(n=>n.broken).length};}};
}
