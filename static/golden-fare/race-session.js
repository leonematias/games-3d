import {drive,newCab} from './driving.js';
import {solveVehicles} from './vehicle-contacts.js';
import {explodeCab,secondFlashDelay} from './cab-wreck.js';
import {raceView} from './race-view.js';
import {newRace,trackPlayer,moveRivals,recoveryPoint} from './harbor-race.js';

export function raceSession({scene,$,cab,vehicles,world,skidMarks,debris,audio,input}){
  const view=raceView(scene,$),bodies=[cab];
  let saved,r;
  function clearWreck(){
    if(!r?.crash)return;
    for(const part of r.crash.parts)part.dispose();
    r.crash=r.victim=null;
  }
  function position(point,nitroCycle){
    Object.assign(cab,newCab(),point,{nitroCycle});
    skidMarks.disconnect();
  }
  function recover(){
    clearWreck();
    position(recoveryPoint(r),cab.nitroCycle);
    vehicles.wear.repair(cab);vehicles.bodywork.restore();
    trackPlayer(r,cab,cab);r.protection=1;audio.start(false);
  }
  function impact(event){
    audio.impact(event,cab);debris.emit(event);
  }
  return {
    begin(course){
      saved??={...cab};cab.racing=true;clearWreck();
      r=newRace(cab.model,course);view.select(course);view.root.visible=true;
      position(course.courseAt(-10,-2.6),0);skidMarks.clear();debris.clear();
      vehicles.wear.repair(cab);vehicles.bodywork.restore();
      audio.start(false);audio.bell();
      return r;
    },
    draw(dt){view.draw(r,cab,dt);},
    step(dt,time){
      const before=r.clock;r.clock+=dt;
      if(before<0){
        if(Math.ceil(-before)!==Math.ceil(-r.clock))audio.bell();
        return;
      }
      moveRivals(r,dt,cab);
      if(r.crash){
        const {age,parts}=r.crash;
        for(const part of parts)part.step(dt);
        r.crash.age+=dt;
        if(r.victim&&age<secondFlashDelay&&r.crash.age>=secondFlashDelay)audio.explosion();
        if(age>1.65){recover();return 'recovered';}
        return;
      }
      const previous={x:cab.x,z:cab.z},gate=r.gate;
      const wall=drive(cab,input,dt,world,audio.bump,impact);
      bodies.length=1;for(const c of r.cars)if(!c.finished)bodies.push(c);
      let victim;
      if(r.protection>0)r.protection-=dt;
      else solveVehicles(bodies,cab,world.solids,audio.bump,impact,c=>victim=c);
      if(wall||victim){
        vehicles.root.position.set(cab.x,cab.y,cab.z);vehicles.root.rotation.y=-cab.yaw;
        const parts=[explodeCab(scene,vehicles.root)];
        if(victim){
          const root=view.models[r.cars.indexOf(victim)].root;
          root.position.set(victim.x,victim.y,victim.z);root.rotation.y=-victim.yaw;
          parts.push(explodeCab(scene,root,victim.paint));r.victim=victim;
        }
        r.crash={age:0,parts};cab.speed=0;audio.explosion();return;
      }
      skidMarks.update(cab,input,time,previous.x,previous.z);
      trackPlayer(r,previous,cab);
      if(gate!==r.gate)audio.bell();
      if(r.done)return 'finished';
    },
    recover,
    end(){
      clearWreck();view.root.visible=false;
      delete cab.racing;Object.assign(cab,saved);saved=r=null;
      skidMarks.clear();debris.clear();
    }
  };
}
