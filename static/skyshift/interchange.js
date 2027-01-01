// Distances are measured from Flower Market towards Northline. Southbound cars
// traverse the same grade in reverse, on the opposite side of the median.
import * as T from 'three';
import {levels} from './lanes.js';
import {berth,fleet} from './world.js';

const {clamp,smoothstep,damp}=T.MathUtils;
const move=(n,goal,delta)=>n+clamp(goal-n,-delta,delta);
const local=[[150,300,8,6],[340,490,6,4],[560,710,4,2]];
const express=[[150,675,8,2]];
export const lanes={straight:17,local:10,express:3.5};
export const direction=port=>port?-1:1;
export const northing=(port,d)=>port?900-d:d;
export const entrance=(port,route)=>port?(route==='express'?225:190):150;
export const exit=(port,route)=>port?750:(route==='express'?675:710);
export const startLevel=port=>port?3:9;
export const endLevel=port=>port?9:3;

// Constant vertical acceleration at the ends, constant slope in the middle.
function grade(t,f){
  if(t<f)return t*t/(2*f*(1-f));
  if(t>1-f)return 1-(1-t)**2/(2*f*(1-f));
  return (t-f/2)/(1-f);
}
export function altitude(route,n){
  for(const [a,b,from,to] of route==='express'?express:local){
    if(n<a)return levels[from];
    if(n<=b)return T.MathUtils.lerp(levels[from],levels[to],grade((n-a)/(b-a),route==='express' ? .1 : .2));
  }
  return levels[2];
}
export function road(port,route,d,out){
  const n=northing(port,d),sign=direction(port);
  const start=entrance(port,'local'),finish=exit(port,'local');
  const split=smoothstep(d,start-85,start)*(1-smoothstep(d,finish,finish+55));
  return out.set(-sign*T.MathUtils.lerp(17,lanes[route],split),altitude(route,n),-n);
}

// Replace the four centre-avenue feeder/receiver streams with interleaved
// through cars and ramp users. Slots stay in order even while paths separate.
export function rampTraffic(){
  const cars=[],byPort=[[],[]],stride=88,count=18,length=stride*count;
  for(let port=0;port<2;port++){
    for(let i=0;i<count;i++){
      const route=['local','outbound','express','inbound'][i%4];
      const car={port,route,d:i*stride-310,dir:-direction(port),along:true,speed:42,
        pos:new T.Vector3(),color:new T.Color(['#ffb539','#91a6ce','#42e5bc','#ec704d'][i%4])};
      byPort[port].push(car);cars.push(car);
    }
  }
  const ahead=new T.Vector3();
  function place(c){
    const {port,route,d,pos}=c;
    if(route==='inbound'||route==='outbound'){
      const first=route==='inbound';
      pos.set(-direction(port)*17,levels[(first?startLevel(port):endLevel(port))-1],-northing(port,d));
      c.pitch=c.yaw=0;
    }else{
      road(port,route,d,pos);road(port,route,d+1,ahead);
      c.pitch=Math.atan(ahead.y-pos.y);
      c.yaw=-Math.atan((ahead.x-pos.x)*direction(port));
    }
  }
  cars.forEach(place);
  // One shared flight path before the fork and after the receiving lane.
  // Keep local and express cars in sequence as their paths converge.
  function gap(port,d,receiving){
    let front=Infinity,rear=-Infinity,leader;
    for(const c of byPort[port]){
      if(c.route===(receiving?'inbound':'outbound'))continue;
      const relative=c.d-d;
      if(relative>=0){
        if(relative<front){front=relative;leader=c;}
      }else rear=Math.max(rear,relative);
    }
    return {front,rear,leader,open:front>17&&rear< -15};
  }
  function update(dt,player){
    for(const list of byPort){
      for(let i=0;i<count;i++){
        const c=list[i],next=list[(i+1)%count];
        let space=(next.d-c.d+length)%length;
        // Reserve space behind the cab, even when it brakes on the slope.
        if(player&&player.port===c.port&&!player.loop&&player.d>20&&player.d<835){
          const delta=player.d-c.d;
          const feeding=!player.committed&&c.route!=='outbound';
          const remaining=exit(c.port,player.route)-player.d;
          // Traffic already beside a waiting driver clears the junction
          // first. Braking it inside the requested gap can deadlock both.
          const receiving=player.mergeRequest&&remaining<=140&&(player.merging||delta>15);
          const converging=remaining<=45&&c.route==='express'&&player.route==='local';
          if(delta>0&&(feeding||converging||c.route===player.route||receiving&&c.route!=='inbound')){
            // A stopped cab still needs enough room to accept the gap.
            space=Math.min(space,delta-11);
          }
        }
        c.speed=move(c.speed,clamp((space-11)*2,0,42),dt*78);
        c.d+=Math.min(c.speed*dt,Math.max(0,space-7));
        if(c.d>length-310)c.d-=length;
        place(c);
      }
    }
  }
  return {cars,gap,update};
}

export function journey(ship,port,lesson=false,expressOnly=false){
  ship.junction={port,lesson,expressOnly,d:6,offset:0,trim:0,signal:false,route:null,
    committed:false,mergeRequest:false,merged:false,clean:false,wait:false,misses:0,
    lock:lesson?(port?'express':'local'):expressOnly?'express':null};
}
export function signal(j,dir,note){
  if(j.bypass||j.committed)return;
  if(dir!==-direction(j.port)){note(j.port?'Signal UP · X':'Signal DOWN · Z');return;}
  j.signal=!j.signal;j.route=null;j.wait=false;
  if(!j.signal){j.mergeRequest=false;note('Signal cancelled');}
}
export function steer(j,right,note){
  if(j.bypass||j.merged)return;
  if(j.committed){
    if(!right){
      if(j.lesson&&exit(j.port,j.route)-j.d>140)note('Wait for the merge prompt');
      else j.mergeRequest=true;
    }
    return;
  }
  if(!j.signal){if(right)note(j.port?'Signal up first · X':'Signal down first · Z');return;}
  if(right)j.route=j.lock||(j.route?'express':'local');
  else j.route=j.route==='express'&&!j.lock?'local':null;
}

// A missed exit makes a real, level circuit of the adjacent block. The
// protected return is offset above the fast stream until the feeder rejoins.
const circuit=new T.CurvePath();
const pt=(u,d)=>new T.Vector3(u,0,d);
function line(a,b){circuit.add(new T.LineCurve3(pt(...a),pt(...b)));}
function bend(a,b,c){circuit.add(new T.QuadraticBezierCurve3(pt(...a),pt(...b),pt(...c)));}
line([17,230],[17,280]);bend([17,280],[17,300],[37,300]);
line([37,300],[130,300]);bend([130,300],[150,300],[150,280]);
line([150,280],[150,20]);bend([150,20],[150,0],[130,0]);
line([130,0],[37,0]);bend([37,0],[17,0],[17,20]);
line([17,20],[17,45]);
const loopLength=circuit.getLength();
const mainY=j=>levels[startLevel(j.port)-1];
function missed(j,note){
  j.misses++;j.signal=false;j.route=null;j.bypass=true;j.wait=false;
  j.bypassStart=j.d;
  note('Missed exit · follow the return loop');
}
function loopStep(j,sh,dt){
  const sign=direction(j.port);
  j.loop=Math.min(1,j.loop+sh.speed*dt/loopLength);
  const v=circuit.getPoint(j.loop),t=circuit.getTangent(j.loop);
  const lift=smoothstep(230+j.loop*loopLength-j.bypassStart,0,60);
  sh.pos.set(-sign*v.x,mainY(j)+12*lift*(1-smoothstep(j.loop,.92,1)),-northing(j.port,v.z));
  sh.yaw=Math.atan2(-sign*t.x,sign*t.z);
  if(j.loop===1){sh.yaw=j.port?Math.PI:0;j.d=45;j.loop=0;j.bypass=false;j.rejoined=true;}
}

export function driveRoad(sh,keys,dt,traffic,note,cue){
  const j=sh.junction,{port,d}=j,sign=direction(port);
  const guide=keys.has('KeyG')&&!j.lesson&&!j.expressOnly;
  const gas=guide||keys.has('KeyW'),brake=keys.has('Space')||keys.has('KeyS');
  const turn=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
  if(guide&&!j.bypass){
    j.signal=true;
    j.route??='express';
    j.mergeRequest=true;
    j.assisted=true;
  }
  const route=j.route||j.lock||'local';
  const start=entrance(port,route),finish=exit(port,route);
  const limit=route==='express'?72:48;
  const spec=fleet[sh.index];
  const desired=Math.min(limit,spec.max+(keys.has('ShiftLeft')?29:0));
  let cap=desired;
  if(!j.committed)cap=guide?48:j.lesson?26:39;
  if(j.loop||j.bypass)cap=47;
  j.wait=false;
  if(!j.committed&&!j.loop){
    const gate=traffic.ramps.gap(port,d,false);
    if(gate.leader&&gate.front<65){
      cap=Math.min(cap,Math.max(0,gate.leader.speed+(gate.front-21)*.85));
    }
    if(j.route&&d>=start-50&&gate.front<17){
      cap=Math.min(cap,Math.max(0,(start-d-6)*1.7));
      j.wait=true;
    }
  }
  if(j.committed&&!j.merged){
    const room=finish-d;
    if(room<100){
      cap=Math.min(cap,42+Math.max(0,room-32)*.54);
      const gap=traffic.ramps.gap(port,d,true);
      if(room<=0&&!j.merging){
        if(j.mergeRequest&&gap.open){
          j.merging=d;
          j.clean=sh.speed>=30&&sh.speed<=49&&!j.assisted&&!j.misses&&!j.held&&!j.contact;
          cue(670);
        }else{
          j.wait=j.mergeRequest;
          cap=Math.min(cap,Math.max(0,(room+24)*1.8));
          if(sh.speed<12)j.held=true;
        }
      }
    }
    for(const car of traffic.ramps.cars){
      if(car.port!==port||car.d<=d||car.d>d+70)continue;
      const converging=room<85&&car.route==='express'&&route==='local';
      if(car.route===route||converging||room<85&&car.route!=='inbound'&&j.mergeRequest){
        cap=Math.min(cap,Math.max(0,car.speed+(car.d-d-19)*.85));
      }
    }
  }
  if(j.merging||j.merged)cap=Math.min(cap,42);
  if(j.merged)cap=Math.min(cap,34,Math.max(0,(883-d)*.94));
  const v=gas&&!brake?cap:0;
  sh.speed=move(sh.speed,v,(v>sh.speed?30:brake?86:64)*dt);
  sh.thrust=damp(sh.thrust,v>0?(keys.has('ShiftLeft')?1.4:sh.speed<v?1:.55):0,10,dt);
  const oldY=sh.pos.y,oldX=sh.pos.x;
  if(j.loop)loopStep(j,sh,dt);
  else{
    j.d+=sh.speed*dt;
    if(!j.bypass&&!j.committed&&j.d>=start){
      if(!j.route||j.wait)missed(j,note);
      else{j.committed=true;cue(485);}
    }
    if(j.bypass&&j.d>=230){j.loop=.00001;loopStep(j,sh,dt);return;}
    const dock=berth(1-port,sh.index),home=berth(port,sh.index);
    const n=northing(port,j.d);
    const fork=entrance(port,'local');
    const split=j.route?smoothstep(j.d,fork-85,fork):0;
    const merge=j.merging?smoothstep(j.d,j.merging,j.merging+30):0;
    if(merge===1&&!j.merged){
      j.merged=true;cue(840);note(j.clean?(j.lesson||j.expressOnly?'Clean merge':'Clean merge · +$5 tip'):'Merged · follow the dock lights');
    }
    const u=T.MathUtils.lerp(17,lanes[route],split*(1-merge));
    const lead=smoothstep(j.d,6,port?122:88);
    const dockIn=j.merged?smoothstep(j.d,port?810:770,875):0;
    const steerRoom=j.committed&&!j.merging?1.68:0;
    j.offset=damp(j.offset,turn*steerRoom,5,dt);
    j.trim=damp(j.trim,(Number(keys.has('KeyE'))-Number(keys.has('KeyQ')))*1.5,5,dt);
    const x=j.rejoined?-sign*u:T.MathUtils.lerp(home.x,-sign*u,lead);
    let y=j.committed?altitude(route,n):mainY(j);
    if(!j.rejoined)y=T.MathUtils.lerp(home.y+2,y,lead);
    if(j.bypass)y+=12*smoothstep(j.d-j.bypassStart,0,60);
    // A last-second signal or cancellation must still cross the lane smoothly.
    const lateral=T.MathUtils.lerp(x+sign*j.offset,dock.x,dockIn);
    sh.pos.set(move(oldX,lateral,dt*22),
      T.MathUtils.lerp(y+j.trim,dock.y+2,dockIn),-n);
    const slip=clamp((sh.pos.x-oldX)*sign/Math.max(.1,dt*sh.speed),-.34,.34);
    sh.yaw=damp(sh.yaw,(port?Math.PI:0)+slip,6,dt);
    sh.bank=damp(sh.bank,-slip-.09*turn,7,dt);
  }
  sh.vy=(sh.pos.y-oldY)/dt;
  sh.pitch=damp(sh.pitch,Math.atan2(sh.vy,Math.max(8,sh.speed))*.82,8,dt);
  sh.clear=j.d>50;
  sh.cool=Math.max(0,sh.cool-dt);
  if(!sh.cool&&traffic.hit(sh.pos)){
    sh.cool=1;sh.speed*=.5;j.contact=true;j.clean=false;note('Traffic contact · speed lost');cue(95);
  }
}
