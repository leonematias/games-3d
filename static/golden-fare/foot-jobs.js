import {trips,initTrip,tripPark,tripExit,tripBoard,tripVehicle,offer} from './transit-jobs.js';
// Mission rules operate on world positions in metres. The parked record
// remains stationary until the player is back at one of its doors.
import {circle,sample} from './heights-road.js';
import {tramAt} from './heights-jobs.js';
import {newCab} from './driving.js';

const east=Math.PI/2,south=Math.PI;
export const point=(x,z,y=0,yaw=0)=>({x,z,y,yaw});
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const near=(a,b,r=3,h=1.6)=>!!b&&distance(a,b)<=r&&Math.abs(a.y-b.y)<=h;
export function local(p,x,z,y=0){
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  return point(p.x+c*x-s*z,p.z+s*x+c*z,p.y+y,p.yaw);
}
export const door=(v,side=1)=>local(v,side*(v.line?1.72:1.53),v.line?-5:v.style===8?-1.3:-.48);
export const atDoor=(p,v)=>near(p,door(v),2.1)||(!v.line&&near(p,door(v,-1),2.1));

const orpheum=point(35,-353),ferry=point(6,-110);
export const stops={
  lift:point(-66,-148),shed:point(-23,-148),gate:point(-79,-148),
  keys:point(30,-354),lot:point(34,-427),curb:point(47,-354),
  shop:point(38,-426),counter:point(38,-424),venue:point(-96,-572),
  stairs:point(-100,-580),roof:point(-116,-580,4.2),
  gardener:point(533,-202,62),platforms:[point(407.9,-308,40.9),point(521.1,-242,62.9)]
};
export const footJobs=[
  {id:'bus',title:'The Missing Tour Bus',tag:'Search · Northline',cost:65,limit:155,
    start:point(-67,-459),park:point(-52,-571),finish:ferry,
    detail:'Luz left her camera on a tour bus. Check the seats, window and emblem at Northline. Bring it back and drive her to the ferry.'},
  {id:'crane',title:'Harbor Crane Run',tag:'Flatbed · Quay Street',cost:80,limit:110,
    start:point(-139,-34),park:point(-96,-144),
    detail:'Take Sol to the dockyard. Walk around the containers, borrow the flatbed and reverse under the crane. Deliver the engine to the shed and unlock the gate on your way back.'},
  {id:'cable',title:'Stop That Cable Car!',tag:'Intercept · Paloma Heights',cost:85,limit:245,
    start:point(309,-318,21,south),park:point(415,-296,40),finish:orpheum,
    detail:'Mina left her violin aboard the cable car. Take the steps to either pickup platform and ask the conductor while stopped. Missed it? Wait for the return or drive to the other stop. Take Mina to the Orpheum.'},
  {id:'valet',title:'The Midnight Valet',tag:'Three keys · Orpheum',cost:105,limit:215,
    start:point(-114,-355,0,east),park:point(18,-355),finish:point(-103,-499),
    detail:'Collect a guest’s keys outside the Orpheum. Match their car in the Commerce Street lot and bring it to the curb. After three handoffs, take the last guest home in your cab.'},
  {id:'dog',title:'Where’s My Dog?',tag:'Track a friend · Observatory',cost:60,limit:105,
    start:point(522,-304,61,south),park:point(522,-185,62),
    detail:'Pip ran off at the summit. Ask the gardener, follow paw prints and listen for barks. Walk gently near Pip and offer a treat. Lead him back to his owner in the cab.'},
  {id:'movie',title:'The Rooftop Screening',tag:'Delivery van · North Esplanade',cost:95,limit:180,
    start:point(-139,-465),park:point(-123,-571),
    detail:'Borrow the film club’s van. Pick up a projector at the rental desk, load it and drive back. Carry it through the courtyard and up the stairs. Start the show and return to the taxi.'},
  ...trips
];
export const busClues=[
  {trim:'#248875',seats:'Green',mark:'WHALE',crack:true},
  {trim:'#248875',seats:'Green',mark:'SUN',crack:true},
  {trim:'#bb543c',seats:'Red',mark:'WHALE',crack:false},
  {trim:'#248875',seats:'Green',mark:'WHALE',crack:false}
];
const carTypes=[
  ['hatch','Mint hatchback','#66dfb1','marina',1],['sedan','Pearl limousine','#f5ece1','meridian',5],
  ['gt','Cherry sports car','#e33448','gt'],['hatch','Cherry hatchback','#e33448','marina',1],
  ['sedan','Mint limousine','#66dfb1','meridian',5],['gt','Pearl sports car','#f5ece1','gt'],
  ['truck','Flatbed truck','#e6ac31','parcel',8],['van','Film club van','#8567bf','parcel',8]
];
function vehicle(i,x,z,yaw=east){
  const [type,name,paint,model,style]=carTypes[i];
  return {...newCab(),...point(x,z,0,yaw),type,name,paint,model,style};
}
function shuffle(list,rand){
  for(let i=list.length-1;i>0;i--){
    const j=Math.floor(rand()*(i+1));[list[i],list[j]]=[list[j],list[i]];
  }
  return list;
}
export const dogSites=[42,86,145,174];
export const dogPoint=d=>{
  const p=sample(circle.path,d,8.35);p.y+=.20;return p;
};
export function newFootJob(job,cab,rand=Math.random){
  const taxi={...newCab(),...job.start,model:cab.model,name:'Taxi 018'};
  const m={...job,taxi,active:taxi,stage:'park',time:0,lot:[],n:0,held:null,inside:null};
  if(m.id==='bus'){
    m.lot=shuffle([...busClues],rand).map((clue,i)=>({...point(-59+i*15,-581,0,east),...clue,line:true,style:7,name:'Tour bus'}));
    m.correct=m.lot[Math.floor(rand()*4)];
  }
  if(m.id==='valet'){
    m.lot=shuffle([0,1,2,3,4,5],rand).map((n,i)=>vehicle(n,22+i%3*12,i<3?-426:-438,i<3?east:-east));
    m.order=shuffle(['gt','hatch','sedan'],rand).map(type=>m.lot.filter(v=>v.type===type)[Math.floor(rand()*2)]);
  }
  if(m.id==='dog'){
    m.site=Math.floor(rand()*dogSites.length);m.dogAt=dogSites[m.site];m.dog=dogPoint(m.dogAt);
  }
  if(m.id==='crane')m.lot=[vehicle(6,-56,-148)];
  if(m.id==='movie')m.lot=[vehicle(7,-107,-571)];
  if(job.transit)initTrip(m,rand);
  if(job.id==='express')m.lot=[vehicle(7,-40,-284,-east)];
  return m;
}
// The actual cable car shuttles between the two platforms, with a
// guaranteed dwell on each trip. No scripted "miss" or deadline.
export function cableSchedule(time){
  const d=time-29;
  if(d<0)return {pose:tramAt(21+35*time/29),stop:0,wait:-d};
  const t=d%72,i=t>=36?1:0,u=t%36;
  const pose=tramAt(i?92-36*Math.max(0,u-12)/24:56+36*Math.max(0,u-12)/24);
  // The two-ended cable car runs backward on the return leg.
  return {pose,stop:u<12?i:1-i,wait:u<12?0:36-u,left:12-u};
}
function arrival(t,i){
  return t.stop===i?t.wait:t.wait?t.wait+36:t.left+24;
}
export const platformPark=i=>i?point(514,-234,62):point(415,-296,40);
export const busItem=b=>local(b,.73,3.28,1.04);
const parkStage={bus:'search',crane:'truck',cable:'intercept',valet:'keys',dog:'track',movie:'van'};
export const parked=m=>[m.taxi,...m.lot].filter(v=>!v.gone);
const clue=b=>b.seats+' seats · '+b.mark.toLowerCase()+' · '+(b.crack?'cracked':'intact')+' rear glass';
export function canPark(m,c){
  if(m.transit)return tripPark(m,c);
  if(m.id==='crane'&&c.x>-83)return false;
  if(m.id==='bus'&&m.lot.some(v=>near(c,door(v),3.6)))return false;
  return m.id==='cable'?stops.platforms.some(p=>near(c,p,33,5)):near(c,m.park,m.id==='valet'?15:22,4);
}
export function exited(m){
  if(m.transit)return tripExit(m);
  if(m.stage==='park'&&canPark(m,m.active))m.stage=parkStage[m.id];
  if(m.stage==='handoff'&&near(m.active,stops.curb,7)){
    m.active.gone=true;m.stage=++m.n===3?'return':'keys';
  }
  if(m.stage==='shed'&&near(m.active,stops.shed,6))m.stage='gate';
  if(m.stage==='rental'&&near(m.active,stops.shop,15))m.stage='collect';
  if(m.stage==='venue'&&near(m.active,stops.venue,16))m.stage='unload';
}
export function wanted(m){
  if(m.transit)return tripVehicle(m);
  if(['van','truck','stow'].includes(m.stage))return m.lot[0];
  if(m.stage==='match')return m.order[m.n];
  if(['load','hoist','shed','handoff','rental','venue'].includes(m.stage))return m.active;
  if(['return','park','finish','intercept'].includes(m.stage))return m.taxi;
  return null;
}
export function boarded(m,v){
  if(m.transit){m.active=v;return tripBoard(m);}
  m.active=v;
  if(m.stage==='van')m.stage='rental';
  else if(m.stage==='stow'){m.held=null;m.stage='venue';}
  else if(m.stage==='truck')m.stage='load';
  else if(m.stage==='match')m.stage='handoff';
  else if(m.stage==='intercept')m.stage='park';
  else if(m.stage==='return'){m.held=null;m.stage=m.finish?'finish':'done';}
}
export function driveJob(m,c,dt){
  if(m.stage==='load'&&c.speed<-.1&&near(c,stops.lift,2.6)&&Math.sin(c.yaw)>.75){
    m.stage='hoist';m.loading=0;
  }else if(m.stage==='hoist'){
    m.loading+=dt;if(m.loading>2.4)m.stage='shed';
  }else if(m.stage==='finish'&&Math.abs(c.speed)<1&&near(c,m.finish,6))m.stage='done';
}
export function dogStep(m,p,dt){
  if(m.stage==='track'){
    let target=dogSites[m.site];
    if(m.dogAt===target&&p.sprinting&&near(p,m.dog,8)){
      m.site=m.site===3?2:m.site+1;target=dogSites[m.site];m.spooked=m.time;
    }
    const diff=target-m.dogAt;
    m.dogAt+=Math.sign(diff)*Math.min(Math.abs(diff),9*dt);
    m.dog=dogPoint(m.dogAt);
    if(diff<0)m.dog.yaw+=Math.PI;
    if(!diff&&near(p,m.dog,7))m.dog.yaw=Math.atan2(p.x-m.dog.x,m.dog.z-p.z);
    m.dogClip=diff?'run':near(p,m.dog,5)?'idle':'sniff';
  }else if(m.stage==='return'){
    // Follow the player's own trail around the dome and other obstacles.
    const d=m.dog,trail=m.trail;
    if(distance(p,trail.at(-1)??d)>.25)trail.push(point(p.x,p.z,p.y));
    let left=dt*9;
    m.dogClip='idle';
    while(trail.length&&left>0&&(trail.length>4||distance(d,p)>1.4)){
      const next=trail[0],len=distance(d,next);
      if(len>.001){
        d.yaw=Math.atan2(next.x-d.x,d.z-next.z);
        for(const k of ['x','y','z'])d[k]+=(next[k]-d[k])*Math.min(1,left/len);
        m.dogClip=p.sprinting?'run':'trot';
      }
      if(len<=left)trail.shift();
      left-=Math.max(.001,len);
    }
  }
}

export function interaction(m,p){
  if(m.transit)return offer(m,p).act;
  const action=(label,apply)=>({label,apply});
  const change=(label,stage,held=null)=>action(label,()=>{m.stage=stage;m.held=held;});
  switch(m.stage){
    case 'search':{
      if(m.inside){
        const b=m.inside;
        if(!m.held&&near(p,busItem(b),1.9))
          return b===m.correct?action('Take camera',()=>{m.held='camera';}):action('Check seats',()=>{b.empty=true;});
        if(near(p,local(b,0,-2.3,.5),1.65))return action('Leave bus',()=>{
          Object.assign(p,door(b),{eye:0,pitch:0,facing:0});m.inside=null;
          if(m.held)m.stage='return';
        });
      }else{
        const b=m.lot.find(v=>atDoor(p,v));
        if(b)return action('Board bus',()=>{
          m.inside=b;Object.assign(p,local(b,0,-2.3,.52),{eye:.52,yaw:-east,pitch:0,facing:0});
        });
      }
      break;
    }
    case 'keys':if(near(p,stops.keys,3.4))return change('Take keys','match');break;
    case 'gate':if(near(p,stops.gate,3.5))return change('Open shortcut','return');break;
    case 'collect':if(near(p,stops.counter,3.2))return change('Take projector','stow','projector');break;
    case 'unload':if(near(p,local(m.active,0,3),3))return change('Unload projector','carry','projector');break;
    case 'carry':if(near(p,stops.roof,2.4,.55))return change('Start screening','return');break;
    case 'intercept':{
      const s=cableSchedule(m.time);
      const i=stops.platforms.findIndex(q=>near(p,q,3,.4));
      if(i<0)break;
      const wait=arrival(s,i);
      if(!wait)return change('Take violin','return','violin');
      if(wait>5)return action('Wait here · +'+Math.ceil(wait-3)+' s',()=>{m.time+=wait-3;});
      break;
    }
    case 'track':
      if(!p.sprinting&&m.dogAt===dogSites[m.site]&&near(p,m.dog,3))
        return action('Offer treat',()=>{m.trail=[];m.stage='return';});
      if(near(p,stops.gardener,3.5))return action('Ask gardener',()=>{m.hint=true;});
  }
  return null;
}
export function objective(m,p,foot){
  if(m.transit)return offer(m,p);
  const v=wanted(m),s=m.stage,guest=['Nora','Jules','Remy'][m.n];
  const goal=(text,spot=null,hint='')=>({text,spot,hint});
  if(foot&&['park','load','shed','handoff','rental','venue','finish'].includes(s))
    return goal('Get back in '+v.name,v,'Park in the marked area to continue.');
  switch(s){
    case 'park':{
      const dest={bus:'Northline',crane:'the dockyard',cable:'a cable stop',valet:'the Orpheum',dog:'the observatory',movie:'the film club'};
      const i=m.id==='cable'?cableSchedule(m.time).stop:0;
      return goal('Park at '+dest[m.id],m.id==='cable'?platformPark(i):m.park,canPark(m,p)?'Brake, then step out.':'Follow the gold arrows.');
    }
    case 'search':
      if(m.inside){
        const leave=m.held||m.inside.empty;
        return goal(leave?'Walk to the front door':'Search the back seats',leave?local(m.inside,0,-2.3,.52):busItem(m.inside),
          leave?(m.held?'Camera found! ↓ to the door.':'No camera here. ↓ to leave.'):'↑ down the aisle · ↓ back to the door');
      }
      return goal('Find Luz’s bus',null,clue(m.correct));
    case 'truck':return goal('Borrow the flatbed',v,'Walk around the containers.');
    case 'load':return goal('Reverse under the crane',stops.lift,'Keep the cab facing east. Hold ↓ to reverse.');
    case 'hoist':return goal('Loading boat engine',stops.lift,'Hold still while the crane lowers it.');
    case 'shed':return goal('Deliver to repair shed',stops.shed,'Stop in the bay and step out.');
    case 'gate':return goal('Unlock the dock gate',stops.gate,'The engine is at the shed.');
    case 'intercept':{
      const t=cableSchedule(m.time),i=distance(p,stops.platforms[0])<distance(p,stops.platforms[1])?0:1;
      const wait=arrival(t,i);
      return goal('Climb the platform steps',stops.platforms[i],wait?'Here in '+Math.ceil(wait)+' s · Wait or drive ahead.':'Take the case · Doors close in '+Math.ceil(t.left)+' s');
    }
    case 'keys':return goal('Guest '+(m.n+1)+' of 3',stops.keys,'Ask '+guest+' for the keys at the stand.');
    case 'match':{
      // Guide the walker around the solid block, then leave the choice to them.
      const x=p.x<36?6:66;
      const next=p.z>-370&&Math.abs(x-p.x)>5?point(x,-365):p.z>-419?point(x,-425):stops.lot;
      return goal('Find the '+v.name.toLowerCase(),near(p,stops.lot,24)?null:next,'Commerce Street · Walk around the block.');
    }
    case 'handoff':return goal('Bring the car to the curb',stops.curb,'Park in the bay and step out.');
    case 'track':return goal('Find Pip',m.hint?null:stops.gardener,
      m.time-m.spooked<4?'Pip bolted! Release Run and follow.':near(p,m.dog,10)?'Walk slowly and offer a treat.':
      m.hint?'“Follow the paw prints '+(m.site<2?'toward the bay.':'around to the far side.”'):'Ask the gardener. Listen for barks.');
    case 'van':return goal('Borrow the film van',v);
    case 'rental':return goal('Park at the rental desk',stops.shop,'Step out to collect the projector.');
    case 'collect':return goal('Pick up the projector',stops.counter);
    case 'stow':return goal('Load up and board the van',v,'Use either front door.');
    case 'venue':return goal('Return to the film club',stops.venue,'Park and step out.');
    case 'unload':return goal('Unload at the rear doors',local(m.active,0,3));
    case 'carry':return goal(p.y<1?'Cross the courtyard':'Set up the projector',p.y<1?stops.stairs:stops.roof,'Take the stairs to the rooftop.');
    case 'return':return goal('Return to Taxi 018',m.id==='movie'&&p.y>1?
      (p.x<-109?point(-108.4,-580,4.2):stops.stairs):m.taxi,m.id==='dog'?'Pip follows you. Wait for him at the door.':
      m.id==='movie'?'The show is on! Take the stairs down.':'Get in at either front door.');
    case 'finish':return goal(m.id==='bus'?'Take Luz to the ferry':m.id==='valet'?'Drive the last guest home':'Drive Mina to the Orpheum',m.finish,'Brake inside the gold ring.');
    default:return goal('Job complete');
  }
}
