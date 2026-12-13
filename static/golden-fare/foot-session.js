import {origin,zoneCamera,zoneFloor,has,tickTrip,tip,clue,checkpoint,checkpointKey,savedTrip,restoreTrip,pier,quickReturn} from './transit-jobs.js';
import {footScene} from './foot-scenes.js';
import {newFootJob,near,atDoor,parked,exited,wanted,boarded,driveJob,objective,interaction,dogStep,
  distance,cableSchedule,stops,canPark,door} from './foot-jobs.js';
import {drive,newCab} from './driving.js';
import {vehicleContact} from './vehicle-contacts.js';
import {streetRoute,streetAt,clamp} from './streets.js';
import {guidance} from './guidance.js';
import {navigation} from './navigation.js';

const stop=c=>Object.assign(c,{speed:0,vx:0,vz:0,spin:0,steer:0,nitroCycle:0});
const pose=({x,y,z,yaw,pitch,roll})=>({x,y,z,yaw,pitch,roll});
export async function footSession(job,{cab,walk,scene,world,heights,vehicles,people,audio,$,tourDisplay,roadMap,downtown,bay}){
  const m=newFootJob(job,cab);
  const saved=m.transit?savedTrip(m.id):null;
  const resumed=m.transit&&restoreTrip(m,saved);
  if(m.transit)m.rail=downtown.passengerRail;
  const view=await footScene(m,scene,vehicles,people,bay);
  function remember(){
    if(!m.transit||m.stage==='done')return;
    try{localStorage.setItem(checkpointKey(m.id),checkpoint(m,walk.guest));}catch{}
  }
  const footMap=navigation($('errand-map'));
  const driveWorld={solids:world.solids.concat(view.solids),heightsOpen:true};
  let recovery,notice='',until=-1,last=-1,nextBark=0;
  function message(text){notice=text;until=m.time+2.8;last=-1;}
  function activate(v){
    recovery=pose(v);Object.assign(cab,newCab(),recovery,{model:v.model,style:v.style,footJob:true});
    last=-1;
  }
  function use(key="E"){
    const p=walk.guest;
    if(!p)return;
    const action=interaction(m,p);
    if(action&&(!action.key||action.key===key)){
      const ring=m.stage==='ring';
      m.scenic=false;const feedback=action.apply();
      if(ring&&m.stage!=='ring')audio.trolley();else audio.bell();
      until=-1;last=-1;if(typeof feedback==='string')message(feedback);
      remember();
    }
    else message('Get closer to interact.');
  }
  function nearby(p){
    const cars=parked(m).filter(v=>atDoor(p,v));
    return cars.sort((a,b)=>distance(p,a)-distance(p,b))[0];
  }
  function overlays(c,X,Z){
    const p=walk.guest??cab;
    function symbol(v,gold,label){
      const x=clamp(X(v.x),20,c.canvas.width-20),y=clamp(Z(v.z),15,c.canvas.height-15);
      c.save();c.translate(x,y);
      c.fillStyle=gold?'#ffd253':'#97ffe2';c.strokeStyle='#122f36';c.lineWidth=3;
      c.beginPath();c.roundRect(-22,-15,44,30,5);c.fill();c.stroke();
      c.font='bold 22px Arial';c.textAlign='center';c.fillStyle='#122f36';
      if(label)c.fillText(label,0,6);
      else{
        c.beginPath();c.arc(-6,0,5,0,2*Math.PI);c.moveTo(0,0);c.lineTo(10,0);c.lineTo(10,6);c.stroke();
      }
      c.restore();
    }
    if(walk.guest||m.active!==m.taxi)symbol(m.taxi,true,'018');
    if(walk.guest)for(const v of m.lot)if(!v.gone&&near(p,v,18))symbol(v,false,v.line?'B':'');
  }
  function hud(p){
    const person=!!walk.guest,obj=objective(m,p,person);
    const {spot}=obj,left=Math.max(0,Math.ceil(m.limit-m.time));
    const menu=$('errand-use'),v=person&&!m.inside?nearby(p):null;
    const act=person?(m.transit?obj.act:interaction(m,p)):null;
    const text=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s;};
    text('errand-title',m.title);
    text('errand-objective',obj.text);
    text('errand-clock',m.transit?(tip(m)?'$25 tip':m.id==='bay'?'Lookouts '+m.seen.toString(2).replaceAll('0','').length+'/3':'Base pay'):left?'Bonus · '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'Base pay');
    let hint=obj.hint;
    if(m.id==='cable'&&m.stage==='park'&&!person){
      const t=cableSchedule(m.time);
      hint=(t.stop?'Summit':'Glasshouse')+' · '+(t.wait?'Arrives in '+Math.ceil(t.wait):'Waiting '+Math.ceil(t.left))+' s';
    }
    if(m.id==='bus'&&m.stage==='search'&&v?.line)
      hint+=' / Here: '+v.seats+', '+v.mark.toLowerCase()+', '+(v.crack?'cracked':'intact');
    if(m.stage==='match'&&v)hint='Here · '+v.name;
    text('errand-hint',m.time<until?notice:hint);
    menu.hidden=person?!act&&(!v||v!==wanted(m)&&m.stage!=='match'):m.stage==='hoist';
    text('errand-use',act?(act.key??'E')+'  ·  '+act.label:person?'F  ·  '+(v?.name??'Get in'):'F  ·  Step out');
    menu.dataset.keyAction=act&&act.key!=='F'?'use':'toggle';
    $('trip-inspect').hidden=!person||!m.transit||!clue(m);
    $('trip-view').hidden=!['train','ferry'].includes(m.zone);
    text('trip-view',m.scenic?'V · Back aboard':'V · Scenic view');
    $('trip-short').hidden=m.zone!=='booth'||m.stage!=='leave';
    let routeNote='';
    if(person){
      tourDisplay.clear();
      $('errand-map').hidden=!!m.inside;
      footMap(p,spot,[],null,spot?[p,spot]:[],null,null,null,overlays);
      if(spot&&!m.inside){
        const a=Math.atan2(spot.x-p.x,p.z-spot.z)-p.yaw;
        const arrow='↑↗→↘↓↙←↖'[(Math.round(a*4/Math.PI)%8+8)%8];
        routeNote=arrow+' '+Math.round(distance(p,spot))+' m'+(spot.y-p.y>2?' · Upstairs':p.y-spot.y>2?' · Downstairs':'');
      }
      if(m.held)routeNote+=(routeNote?'  ·  ':'')+'Carrying '+m.held;
    }else if(spot){
      const road=m.id==='crane'&&m.active!==m.taxi?[p,spot]:streetRoute(p,spot);
      const dist=roadMap(p,spot,[],null,road,null,null,null,overlays);
      tourDisplay.draw({stops:[spot],n:0},cab,road,dist);
      const turn=guidance(p,spot,road);
      routeNote=Math.round(dist)+' m'+(m.stage==='load'||dist<18?'':'  ·  '+turn.join(' '));
      text('street',streetAt(p.x,p.z));
    }
    text('errand-route',routeNote);
    return spot;
  }
  let target,nextPhrase=0;
  const api={m,view,activate,use,resumed,
    restore(){if(resumed&&saved.guest)walk.enter(cab,world,heights,parked(m),api,saved.guest);},
    short(){quickReturn(m,walk.guest);remember();last=-1;},
    get train(){return m.transit&&has(m,'train0')?origin(m,'train'):null;},
    get ferry(){return m.transit&&has(m,'ferry0')?origin(m,'ferry'):null;},
    floor:(x,z)=>zoneFloor(m,x,z),
    pier:(x,z)=>m.transit?pier(m,x,z):undefined,
    camera:p=>view.camera?.(p)??zoneCamera(m,p),
    get vehicle(){return m.active===m.taxi?cab:m.taxi;},
    get passenger(){return m.id==='bay'&&m.n>0&&m.stage!=='done'||m.id==='movie'||m.id==='valet'&&m.stage!=='finish'?-1:0;},
    get tram(){return m.id==='cable'?cableSchedule(m.time).pose:null;},
    pace(p,sprint){
      if(m.transit&&(m.zone||p.z<-581||pier(m,p.x,p.z)!=null))return sprint?5.5:2.55;
      if(m.inside)return sprint?4.8:2.2;
      if(m.id==='dog'&&m.stage==='return')return sprint?9:4;
      if(m.stage==='track'&&near(p,m.dog,12))return sprint?9:2;
      if(m.id==='movie'&&p.z<-576&&p.x<-93)return sprint?7:3;
      const close=near(p,target,7,3)||[m.taxi,...m.lot].some(v=>!v.gone&&near(p,v,v.line?10:6));
      return close?(sprint?10:3.4):(sprint?45:15);
    },
    toggle(){
      const p=walk.guest;
      if(p){
        if(m.transit&&interaction(m,p)?.key==='F'){use('F');return 'walk';}
        if(m.zone){message('Follow the current objective.');return;}
        const v=nearby(p);
        if(m.inside||v?.line){use();return;}
        if(!v){message('Walk to a front door to get in.');return;}
        if(wanted(m)!==v){
          message(m.stage==='match'?'Wrong key · '+m.order[m.n].name:'First, '+objective(m,p,true).text.toLowerCase()+'.');
          return;
        }
        if(m.id==='dog'&&m.stage==='return'&&!near(p,m.dog,4)){message('Wait here for Pip.');return;}
        walk.exit();boarded(m,v);activate(v);
        m.taxi.unoccupied=v!==m.taxi;
      }else{
        if(m.stage==='hoist'||Math.abs(cab.speed)>1.8){message('Stop the vehicle first.');return;}
        if((m.transit||m.stage==='park')&&!canPark(m,cab)){message('Park closer to the marked stop.');return;}
        stop(cab);Object.assign(m.active,pose(cab));
        if(!walk.enter(cab,world,heights,parked(m),api)){message('Move a little to clear the doors.');return;}
        exited(m);
        const p=walk.guest,spot=objective(m,p,true).spot;
        if(spot&&distance(p,spot)>4)p.yaw=Math.atan2(spot.x-p.x,p.z-spot.z);
        audio.update(cab,{});
      }
      audio.bell();until=-1;last=-1;
      remember();
      return walk.guest?'walk':'drive';
    },
    recover(){
      if(m.transit&&walk.guest){
        const last=savedTrip(m.id);
        if(!last?.guest||last.n!==m.n)return;
        Object.assign(walk.guest,last.guest);m.time=last.time;m.scenic=false;
        message('Back at the last handoff.');return;
      }
      if(m.stage==='hoist')return;
      Object.assign(cab,newCab(),recovery);message('Back at the last boarding point.');
    },
    step(dt,input,impact){
      m.time+=dt;
      if(m.stage!=='hoist'){
        const heavy=m.active.style===8;
        driveWorld.trolley=api.tram??world.trolley;
        // A loaded flatbed or a van accelerates more slowly than a cab.
        const pedals=heavy?{...input,gas:input.gas*.65}:input;
        const crash=drive(cab,pedals,dt,driveWorld,audio.bump,impact);
        if(crash){api.recover();return;}
        if(heavy)cab.speed=Math.min(cab.speed,m.id==='crane'?14:29);
        for(const v of parked(m)){
          if(v===m.active)continue;
          const hit=vehicleContact(cab,v);
          if(hit){
            cab.x-=hit.nx*hit.depth;cab.z-=hit.nz*hit.depth;
            if(Math.abs(cab.speed)>2)audio.bump();stop(cab);
          }
        }
      }
      const before=m.stage;
      driveJob(m,cab,dt);
      if(before!==m.stage){
        last=-1;audio.bell();
        if(m.stage==='hoist'){stop(cab);recovery=pose(cab);}
      }
    },
    tickFoot(dt){
      if(m.transit)tickTrip(m,walk.guest,dt);else m.time+=dt;
      if(m.stage==='swap'&&m.time>=nextPhrase){
        const room=origin(m),p=walk.guest,d=Math.hypot(room.x+4*(m.room-1)-p.x,room.z-6-p.z);
        audio.rehearsal(.2+.8/(1+(d/3)**2));nextPhrase=m.time+4;
      }
      if(m.dog){
        const p=walk.guest;dogStep(m,p,dt);
        const d=distance(p,m.dog);
        if(m.stage==='track'&&m.time>=nextBark&&d<40){
          nextBark=m.time+3;
          audio.bark(1-d/50,Math.sin(Math.atan2(m.dog.x-p.x,p.z-m.dog.z)-p.yaw));
        }
      }
    },
    draw(dt,snap){
      const p=walk.guest;
      if(snap||last<0||m.time-last>.07){target=hud(p??cab);last=m.time;}
      view.draw(cab,p,dt,target);
    },
    end(){
      if(walk.guest)walk.exit();
      delete world.walkOverlay;delete cab.footJob;delete cab.style;
      view.dispose();document.body.classList.remove('errand');
    }
  };
  world.walkOverlay=view.root;
  m.taxi.footJob=m.taxi.guest=true;
  return api;
}
