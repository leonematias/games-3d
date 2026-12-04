// Six bookings share the ordinary meter, curb handoff, wallet and pursuit rules.
import {clamp,streetRoute} from './streets.js';
import {finishTrafficStep} from './vehicle-contacts.js';
import {seesCab} from './pursuit.js';

const stop=(name,x,z)=>({name,x,z});
const hotels=[
  {...stop('Paloma Hotel',6.9,20),guest:'Mina',cast:0},
  {...stop('Cypress House',-65.1,-39),guest:'Rafi',cast:1},
  {...stop('Hotel Cabrillo',103,137.1),guest:'Sol',cast:2}
];
export const stations=[stop('Esplanade East',123,-582),stop('Northline · Platform 2',-54,-582)];
const studio=stop('Foundry backlot',137.1,39);
const way=(...points)=>points.map(([x,z])=>({x,z}));
const race=way([-4,-113],[-4,-8],[3,2.7],[138,2.7],[142,9],[142,66],[136,76],[111,77]);
const backlotA=way([-69,40],[-69,8],[-63,2.45],[64,2.45],[69.55,8],[69.55,67],[77,75],[138,75],[146,68],[146,40]);
const backlotB=way([-69,40],[-69,-65],[-63,-70],[137,-70],[142,-63],[142,39]);
const rematch=way([72,119],[72,-349],[69,-362.45],[45,-362.45],[38,-360.3]);
export const stories=[
  {id:'double-fare',skill:'race',title:'Double Fare',rider:'Lena',cast:0,pickup:stop('Ferry taxi rank',-6.8,-119),drop:stop('Marlowe stage door',105,78.9),
    base:43,award:15,deadline:66,paths:[race],pace:13,brief:'Val in the blue cab has the other lead actor. Face south. First taxi stopped at the Marlowe wins.',line:'“Val takes Foundry Road. The market streets could save us a turn.”'},
  {id:'picture-car',skill:'tail',title:'Stay in the Picture',rider:'Kit',cast:1,pickup:stop('Cypress location office',-65.1,63),drop:studio,
    base:48,award:16,deadline:115,paths:[backlotA,backlotB],pace:8.8,brief:'Follow the plum picture car to its film set. Start facing north. Stay 12–55 m back and watch its indicators.',line:'“Keep it in sight. If we get too close the driver will recognize me.”'},
  {id:'last-train',skill:'train',title:'Last Train Connection',rider:'Ana',cast:3,pickup:stop('Mercer transfer',78.9,-112),drop:stations[0],
    base:56,award:20,deadline:65,brief:'Cross the bridge for the last westbound train. East closes at 34 s, Northline at 65 s. Choose either platform.',line:'“East first, or go straight to Northline and meet the same train there.”'},
  {id:'wedding-party',skill:'wedding',title:'The Wedding Party',rider:'Mina',cast:0,pickup:hotels[0],drop:stop('City Hall steps',-39,-353.1),
    base:72,award:24,deadline:106,brief:'Choose your first hotel. The clock starts with the first guest. Collect all three in any order, then head to City Hall.',line:'“Three hotels, one ceremony. Pick whichever stop gets us over the bridge fastest.”'},
  {id:'one-good-take',skill:'film',title:'One Good Take',rider:'Bea',cast:2,pickup:stop('East Basin camera stand',188.8,-542),drop:stop('Quayside cutting room',188.8,-370),
    base:74,award:26,deadline:47,brief:'Face south on East Basin Road. Film three shots from the left window while driving beside the elevated train.',line:'“Match the train near 13 mph. Keep it in the frame through each shot.”'},
  {id:'val-rematch',skill:'race',title:'Double Fare · The Rematch',rider:'Lena',cast:0,pickup:stop('Mercer starting grid',78.9,125),drop:stop('Orpheum stage door',35,-353.1),
    base:105,award:38,deadline:34,paths:[rematch],pace:31.5,brief:'Val is back. Stage facing north and race across the bridge to the Orpheum. Marina Sport or Meridian RS recommended.',line:'“Save your boost for the bridge. We still have to stop at the stage door.”'}
];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const roads=new Map(stories.flatMap(f=>(f.paths??[]).map(path=>{
  let total=0;
  const segments=path.slice(1).map((b,i)=>{
    const a=path[i],len=distance(a,b),start=total;total+=len;
    return {a,b,len,start,end:total,dx:(b.x-a.x)/len,dz:(b.z-a.z)/len};
  });
  return [path,{segments,total}];
})));
const pathFor=(f,s)=>roads.get(f.paths[s.variant]);
export function newStory(fare,variant=0){
  const s={variant,selected:0,guests:[],suspicion:0,lost:0,shots:0,hold:0,smooth:1,arrived:false};
  if(fare.paths){
    const {a,dx,dz}=pathFor(fare,s).segments[0];
    const yaw=Math.atan2(dx,-dz);
    s.car={x:a.x,z:a.z,yaw,pathX:a.x,pathZ:a.z,pathYaw:yaw,style:5,speed:0,vx:0,vz:0,travel:0,along:0};
    s.sighting={name:'Picture car',x:a.x,z:a.z};
  }
  return s;
}
export function storyOptions(f,s){
  if(f.skill==='train')return s.eastClosed?[stations[1]]:stations;
  if(f.skill==='wedding')return hotels.filter(p=>!s.guests.includes(hotels.indexOf(p)));
  return [];
}
export function storyGoal(f,s,stage){
  if(f.skill==='wedding')return hotels[s.selected]??f.drop;
  if(stage==='pickup')return f.pickup;
  if(f.skill==='train')return stations[s.selected];
  if(f.skill==='tail'&&!s.arrived)return s.sighting;
  return f.drop;
}
export function cycleStop(f,s){
  const options=storyOptions(f,s);
  if(options.length<2)return;
  const list=f.skill==='train'?stations:hotels;
  const p=options[(options.indexOf(list[s.selected])+1)%options.length];
  s.selected=list.indexOf(p);
}
export function collectGuest(s,cab){
  if(s.guests.includes(s.selected)||!hotels[s.selected])return;
  s.guests.push(s.selected);
  const remaining=hotels.filter((_,i)=>!s.guests.includes(i)).sort((a,b)=>distance(a,cab)-distance(b,cab));
  s.selected=hotels.indexOf(remaining[0]);
}
export function nearbyChoice(f,s,cab,elapsed){
  const choices=storyOptions(f,s);
  const hit=choices.find(p=>distance(p,cab)<4.9&&(f.skill!=='train'||p!==stations[0]||elapsed<=34));
  if(hit)s.selected=(f.skill==='train'?stations:hotels).indexOf(hit);
}
export function advanceCar(f,s,dt,bodies){
  const c=s.car,{segments,total}=pathFor(f,s);
  const segment=segments.find(p=>p.end>c.along)??segments.at(-1);
  const i=segments.indexOf(segment),next=segments[i+1];
  const left=segment.end-c.along;
  const bend=next?Math.acos(clamp(segment.dx*next.dx+segment.dz*next.dz,-1,1)):Math.PI;
  const cornerSpeed=next?Math.min(f.pace,6/Math.max(.1,bend)):0;
  let target=Math.min(f.pace,Math.sqrt(cornerSpeed**2+14*Math.max(0,left-.25)));
  // Val occasionally overbrakes on the harbor avenue. Both vehicles yield to real traffic.
  if(f.id==='double-fare'&&i===2&&left<45)target=Math.min(target,8);
  let trafficSpeed=Infinity;
  for(const b of bodies){
    if(b===c)continue;
    const dx=b.x-c.x,dz=b.z-c.z,front=dx*segment.dx+dz*segment.dz;
    if(front<=0||front>24||Math.abs(dx*segment.dz-dz*segment.dx)>1.85)continue;
    const gap=front-(b.line?9:5.5);
    trafficSpeed=Math.min(trafficSpeed,Math.max(0,(b.vx||0)*segment.dx+(b.vz||0)*segment.dz)+Math.max(0,gap)*.85);
  }
  target=Math.min(target,trafficSpeed);
  const old={x:c.x,z:c.z,yaw:c.yaw,pathX:c.pathX,pathZ:c.pathZ,pathYaw:c.pathYaw,speed:c.speed};
  // Older saves could be partway through a scripted slide. Rejoin from the
  // actual position just like a displaced traffic vehicle.
  if(c.pass!==undefined){
    const u=clamp(c.along-segment.start,0,segment.len);
    old.pathX=segment.a.x+segment.dx*u;old.pathZ=segment.a.z+segment.dz*u;
    delete c.pass;delete c.stalled;
  }
  c.speed+=clamp(target-c.speed,-11*dt,(f.pace>30?12:4.2)*dt);
  // Roll the final few centimetres into the bay, then settle before claiming a win.
  c.along=Math.min(total,c.along+Math.max(c.speed,left<.4?.6:0)*dt);
  const p=c.along>segment.end&&next?next:segment,u=c.along-p.start;
  c.x=p.a.x+p.dx*u;c.z=p.a.z+p.dz*u;
  const desired=Math.atan2(p.dx,-p.dz),base=c.pathYaw??c.yaw;
  c.yaw=base+clamp(Math.atan2(Math.sin(desired-base),Math.cos(desired-base)),-2.4*dt,2.4*dt);
  if(c.along>=total)c.speed=0;
  c.signal=next&&left<20?Math.sign(segment.dx*next.dz-segment.dz*next.dx):0;
  finishTrafficStep(c,old,dt);
  s.parkTime=c.along>=total&&distance(c,segments.at(-1).b)<4&&Math.hypot(c.vx,c.vz)<1.2?(s.parkTime||0)+dt:0;
}
export function tailStep(s,cab,dt,solids,buses){
  if(s.arrived)return;
  const d=distance(s.car,cab);
  const seen=d<60&&seesCab({...s.car,chasing:true},cab,solids,buses,w=>w.kind==='building');
  if(seen){s.sighting.x=s.car.x;s.sighting.z=s.car.z;}
  s.lost=seen?0:s.lost+dt;
  s.suspicion=clamp(s.suspicion+(seen&&d<12?(12-d)*.033:-.10)*dt,0,1);
  if(s.suspicion>=1)return 'Spotted by the picture car';
  if(s.lost>8)return 'Lost the picture car';
  if(s.parkTime>0&&seen)s.arrived=true;
}
export const filmCuts=[-521,-480,-437];
export const cutNames=['Viaduct bend','Market piers','Last span'];
// Position and pitch of the stabilized camera on the tracking cab.
export const rig={boom:4.5,height:4.6,pitch:.36,fov:52};
export function filmStep(s,cab,train,dt,hit){
  if(s.shots===3)return;
  const dx=train.x-cab.x,dz=train.z-cab.z,left=-dx*Math.cos(cab.yaw)-dz*Math.sin(cab.yaw);
  const ahead=dx*Math.sin(cab.yaw)-dz*Math.cos(cab.yaw);
  // Same left-facing lens and upward pitch as the camera monitor.
  const lensDistance=left+rig.boom;
  const pitch=Math.atan2(train.y+1.8-rig.height,Math.max(.01,lensDistance));
  const framed=left>2&&left<25&&Math.abs(ahead)<lensDistance*.86&&Math.abs(pitch-rig.pitch)<.45;
  const rolling=Math.abs(cab.speed-train.speed)<2.8&&train.speed>3&&framed&&!hit;
  s.framed=rolling&&cab.z>=filmCuts[s.shots]&&cab.z<=filmCuts[s.shots]+34;
  if(s.framed){s.hold+=dt;s.smooth=Math.max(0,s.smooth-dt*Math.max(0,Math.abs(cab.steer||0)-.10)*.7);}
  else s.hold=0;
  if(s.hold>=1){s.shots++;s.hold=0;s.framed=false;}
}
export function storyReadout(f,s,stage,cab,elapsed){
  if(stage==='pickup')return ['Booking',f.skill==='wedding'?'Choose first hotel':'From pickup · $'+f.base];
  switch(f.skill){
    case 'race':{
      const route=[cab,...streetRoute(cab,f.drop),f.drop];
      const remaining=route.slice(1).reduce((n,p,i)=>n+distance(p,route[i]),0);
      const gap=((pathFor(f,s).total-s.car.along)-remaining)/f.pace;
      return ['Est. race gap',(gap>=0?'You lead ':'Val leads ')+Math.abs(gap).toFixed(1)+' s'];
    }
    case 'tail':return s.arrived?['Film set found','Pull over']:['Suspicion '+Math.round(s.suspicion*100)+'%',s.lost>.15?'Lost sight · '+Math.ceil(8-s.lost)+' s':Math.round(distance(s.car,cab))+' m · aim 12–55'];
    case 'train':return ['Train doors',s.selected===0?(elapsed<26?'Arrives in '+Math.ceil(26-elapsed):'Closes in '+Math.ceil(34-elapsed))+' s':(elapsed<57?'Arrives in '+Math.ceil(57-elapsed):'Closes in '+Math.ceil(65-elapsed))+' s'];
    case 'wedding':return ['Wedding party',s.guests.length+' / 3 aboard'];
    case 'film':return ['Camera · '+s.shots+'/3 shots',s.shots===3?'Wrap · deliver':s.framed?'Recording':cutNames[s.shots]];
  }
}
export function storyBonus(f,s,hits){
  if(f.skill==='film')return Math.round(f.award*Math.max(0,s.smooth-.15*hits));
  if(f.skill==='train')return s.selected===0?f.award:0;
  return Math.max(0,f.award-4*hits);
}
