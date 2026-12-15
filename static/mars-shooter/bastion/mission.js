import {padRelay} from './fixtures.js';
import * as T from 'three';
import {hazards} from './hazards.js';

// Story time advances between contacts. During a contact the clock runs
// independently of kills, including the final real-time minute.
export function mission(g,team,status,combat,comms,casualty){
  const {player,world,state,keys,toast,sounds,scene}=g,fort=world.colony;
  const {say}=comms,field=hazards(g);
  const switchAt=new T.Vector3(7,fort.floor,0),pad=new T.Vector3(0,fort.floor,0);
  const strength=padRelay(fort,g.environment);
  const marker=new T.Group();scene.add(marker);marker.visible=false;
  const glow=new T.MeshBasicMaterial({color:0x6dfbff,transparent:true,depthWrite:false});
  const circle=new T.Mesh(new T.RingGeometry(1.65,1.8,48),glow);circle.rotation.x=-Math.PI/2;
  const beam=new T.Mesh(new T.CylinderGeometry(.07,.07,3,8),glow);beam.position.y=1.5;
  marker.add(circle,beam);
  const station=new T.Group();scene.add(station);station.position.copy(switchAt);station.visible=false;
  for(const [w,h,y,color] of [[.58,1.1,.55,0x334455],[.72,.34,1.18,0x162730],[.56,.14,1.39,0x52fff9]]){
    const part=new T.Mesh(new T.BoxGeometry(w,h,.45),new T.MeshStandardMaterial({color,emissive:y>1.3?color:0}));
    part.position.y=y;station.add(part);
  }
  let lastStrike=-10,wave,t=0,radioGap=0,charge=0,repair=0,nextAlert=0,shieldAt=0;
  const near=p=>p&&player.distanceToSquared(p)<13;
  function start(w){
    lastStrike=-10;wave=w;t=charge=repair=nextAlert=shieldAt=0;
    const i=status.wave;
    Object.assign(status,{age:0,seconds:w?.duration||0,sealed:i>3,signal:100,breach:false,
      pad:false,goal:null,interacting:false,fallback:false,north:false});
    field.damage(i,0);fort.breach(1,0);fort.breach(0,w?0:1);
    station.visible=i===3;
    strength(w?100:0);
    if(i>=5)fort.beacon.color.setHex(w?0x69fcff:0x332223);
  }
  function fall(n){
    if(!team[n].hp)return;
    const p=team[n].soldier.position.clone();p.y+=.8;
    field.crash(p);casualty(n);toast(team[n].name.toUpperCase()+' · SIGNAL LOST');
    status.lossUntil=state.time+4;
  }
  function openNorth(){
    if(status.north)return;
    status.north=t;field.crash(new T.Vector3(-8,fort.floor+2,-20));
    toast('NORTH WALL BREACHED · COVER VALE');
  }
  function drain(n){
    if(status.signal<=0||t-lastStrike<1.3)return;
    lastStrike=t;
    status.signal=Math.max(0,status.signal-n);
    if(status.signal<=55&&t>=nextAlert){say('hit',3);nextAlert=t+16;}
    if(!status.signal){status.failure='The beacon went dark. Follow the blue marker and hold H to restore its signal.';g.hurt(200);}
  }
  function update(dt){
    const prev=t;t+=dt;status.age=t;
    field.update(dt);
    if(!wave)return;
    const at=n=>prev<n&&t>=n,i=status.wave;
    const left=status.seconds=Math.max(0,wave.duration-t);
    field.damage(i,t);
    // Reserve room for the next scripted transmission before offering
    // optional radio calls the gap. Use the same clock as the cue itself.
    radioGap=left;
    const cue=(time,key,rank=1)=>{
      if(at(time))say(key,rank);
      else if(time>t)radioGap=Math.min(radioGap,time-t);
    };
    if(i===1){
      cue(2,'herd');cue(6,'rodeo');cue(10.7,'bet');
      cue(14.9,'quiet');cue(19,'window');cue(47,'climb');
    }else if(i===2){
      if(status.choice!==3){cue(.3,'east',3);cue(3.8,'choice',3);}cue(127,'tanks');
    }else if(i===3){
      if(at(1)&&status.saved[1])toast('REED’S BOOST · PAD RECHARGES IN 7s');
      cue(3,'spot');if(!status.sealed){cue(36,'breakin',4);cue(41,'seal',3);}cue(76,'dig',2);
      if(!status.gate&&t<36&&!status.sealed)status.breach=true;
      if(at(36)&&!status.sealed){field.crash(new T.Vector3(20,fort.floor+2,-8));status.breach=true;}
      fort.breach(1,(!status.gate?1:T.MathUtils.smoothstep(t,36,37.3))*(status.sealed?1-T.MathUtils.smoothstep(t,status.sealed,status.sealed+1):1));
      cue(121,'west',3);cue(143,'out',3);
      if(at(126))fall(6);
      if(at(137))fall(3);
      if(at(149))fall(7);
    }else if(i===4){
      cue(7,'charge');cue(32,'stalk',2);cue(79,'tower',3);cue(85,'dark',3);
      if(at(84)){
        field.crash(new T.Vector3(6,fort.deck+1,19));
        if(player.x>=3&&player.x<13&&player.z>=17.8&&player.z<=20.2)player.z=20.8;
      }
      if(at(92))fall(0);
      cue(98,'retreat',4);cue(113,'go',3);cue(140,'burn',3);
      if(at(119))fall(2);
      if(at(146))fall(8);
      if(t>=98){
        status.fallback=true;
        if(near(pad)){if(!status.pad){sounds.pickup();toast('PAD REACHED · COVER THE WITHDRAWAL');}status.pad=true;}
        if(t>115&&player.y>fort.deck+.7&&Math.floor(t)!==Math.floor(prev))g.hurt(5);
      }
    }else{
      cue(2,'monster');cue(14,'contact',3);
      if(at(50)&&!status.north){
        status.north=t;field.crash(new T.Vector3(-8,fort.floor+2,-20));
        toast('SECOND SWARM · NORTH WALL COLLAPSING');
      }
      if(status.north)fort.breach(0,T.MathUtils.smoothstep(t,status.north,status.north+1.4));
      cue(wave.duration-60,'minute',4);cue(wave.duration-8,'lock',5);
      if(left<60)fort.arrival(270+(60-left)*.15);
      strength(status.signal);
      const flicker=left<12||status.signal<45;
      fort.beacon.color.setHex(flicker&&Math.sin(t*13)<-.3?0x143241:0x66faff);
    }
    status.goal=i===3&&status.breach&&!status.sealed?switchAt:
      i===4&&status.fallback&&!status.pad?pad:i===5?fort.intel:null;
    beam.visible=i!==5;
    marker.visible=!!status.goal;
    if(marker.visible){
      marker.position.copy(status.goal);marker.position.y+=.21;
      glow.opacity=.66+Math.sin(t*5)*.26;
    }
  }
  function interact(dt){
    const active=near(status.goal)&&!combat.mounted&&keys.has('KeyH')&&!status.pad;
    status.interacting=active;
    if(!active){charge=0;return false;}
    if(status.wave===3){
      charge+=dt;
      if(charge>=2){
        status.sealed=t;status.breach=false;station.visible=false;say('sealed',4);
        sounds.pickup();toast('EAST SHUTTER LOCKED');
      }
    }else if(status.wave===5){
      if(t>=shieldAt&&(state.hp<80||status.signal<70)){
        shieldAt=t+18;
        state.blastShake=.32;status.grace=Math.max(status.grace,state.time+1.6);
        toast('BEACON PULSE  /  AREA CLEAR');
        sounds.pickup();
        for(const e of g.enemies){
          if(e.hp>0&&e.root.position.distanceTo(fort.intel)<7)g.damageEnemy(e,e.type==='boss'?355:115,e.aimPoint(),null,null,false);
        }
      }
      const low=status.signal<65;
      status.signal=Math.min(100,status.signal+dt*24);
      if(low)repair=1;
      if(repair&&status.signal===100){say('strong',2);repair=0;}
    }
    return true;
  }
  function hint(){
    if(!near(status.goal))return '';
    return status.wave===3?'HOLD H · SEAL '+Math.floor(charge*50)+'%':
      status.wave===5?'HOLD H · SIGNAL + PULSE '+(t>=shieldAt?'READY':Math.ceil(shieldAt-t)+'s'):'';
  }
  function clear(){field.clear();marker.visible=station.visible=false;comms.clear();}
  return {field,start,update,drain,openNorth,interact,hint,clear,
    get radioGap(){return radioGap;},
    get complete(){return !!wave&&t>=wave.duration&&(status.wave!==3||!!status.sealed)&&(status.wave!==4||status.pad);}};
}
