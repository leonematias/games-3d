import {ascent,avenue,flowers,terrace,circle,descent,jump,measure,project,sample,survey,turn} from './heights-road.js';
const stop=(name,x,y,z,yaw)=>({name,x,y,z,yaw});
const bell=stop('Bell Square',359,6,-293,0),bakery=stop('Bakery Door',351,6,-323,0);
const market=stop('Flower Plaza',309,21,-323,Math.PI),glass=stop('Glasshouse',415,40,-301,0);
const summit=stop('Observatory',522,62,-172,Math.PI);
export const scenicStops=[bell,bakery,market,glass,summit].map((s,i)=>({...s,type:'vista',id:'vista-'+i}));
export const heightsJobs=[
  {id:'drive',title:'Explore the Heights',detail:'Follow the arrows or tap the map to choose a landmark. Pause to return to fares. No timer.',start:stop('Atlas Way',140,0,-306,Math.PI),stops:[bell,market,glass,summit,stop('Foundry Road',140,0,-122,Math.PI)]},
  {id:'violin',title:'Race the Cable Car',detail:'Mina left her violin on the cable car. Take Flower Street and stop at the Observatory before it arrives for a $50 bonus.',start:bell,stops:[summit]},
  {id:'cake',title:'The Wedding Cake',detail:'Rosa has loaded a three-tier cake at Bakery Door. Stop upstairs at Flower Plaza for the roses, then at the Glasshouse. Smooth turns earn up to $40 extra.',start:bakery,stops:[market,glass]},
  {id:'photo',title:'Catch the Sunset',detail:'Stop at three overlooks for postcards. Finish before sunset for a $35 bonus. Keep the photos even if you’re late.',start:bell,stops:[market,glass,summit]},
  {id:'cup',title:'The Heights Cup',detail:'One lap against three rivals. Climb the hairpins, circle the dome and race home across Meridian Bridge. First place pays $115.'},
  {id:'find',title:'Find Pippa in the Heights',detail:'Search on footpaths and terraces. Just the outfit clue. No GPS or timer.',start:bell}
];
export const railCorner=survey([[305,-219,27],[309,-210,27],[318,-206,27]]);
const start=project(355,-293).at;
const bellTime=84;
const railLength=ascent.length+avenue.length+34-start;
export function tramAt(seconds,racing=false){
  const cycle=seconds%208,t=racing?Math.min(1,seconds/bellTime):Math.max(0,Math.min(1,cycle<104?cycle/100:(204-cycle)/100));
  const d=start+t*railLength;
  const p=d<ascent.length?sample(ascent.path,d):d<ascent.length+avenue.length?
    sample(avenue.path,d-ascent.length):sample(terrace.path,d-ascent.length-avenue.length);
  if(Math.abs(d-ascent.length)<13){
    Object.assign(p,sample(railCorner,railCorner.at(-1).at*(d-ascent.length+13)/26));
  }
  if(!racing){
    const rotate=cycle>204?Math.PI*(208-cycle)/4:Math.min(1,Math.max(0,(cycle-100)/4))*Math.PI;
    p.yaw+=rotate;p.slope*=Math.cos(rotate);
  }
  return p;
}
export function newTour(job){
  return {...job,n:0,time:0,limit:job.id==='photo'?115:job.id==='violin'?bellTime:0,icing:1,lean:0,photos:[],hold:0};
}
export function progress(t,c,dt){
  t.time+=dt;
  if(t.id==='cake'){
    t.lean+=((c.roll||0)*320-t.lean)*Math.min(1,dt*7);
    t.icing=Math.max(0,t.icing-dt*(Math.max(0,Math.abs(t.lean)-21)*.008+(c.shock||0)*.72));
  }
  const goal=t.stops[t.n];
  if(!goal)return;
  const arrived=Math.hypot(goal.x-c.x,goal.z-c.z)<(t.id==='drive'?12:8)&&Math.abs(goal.y-c.y)<3;
  t.near=arrived;
  t.hold=arrived&&(t.id==='drive'||Math.hypot(c.vx,c.vz)<1.2)?t.hold+dt:0;
  if(t.hold<(t.id==='drive'?.01:.65))return;
  t.hold=0;t.n++;t.near=false;
  return goal;
}
export function reward(t){
  const early=t.time<=t.limit;
  if(t.id==='violin')return early?[85,'You beat the bell! Mina has her violin back.']:[35,'The conductor kept the violin safe. Try Flower Street for the bonus.'];
  if(t.id==='cake')return [35+Math.round(40*t.icing),t.icing>.94?'All three tiers arrived straight!':'A little more icing and the party can begin!'];
  return [early?80:45,early?'All three views before sunset!':'The last light of the day. Three postcards collected.'];
}
export const heightsWalks=[];
for(const [x,z,y,span] of [[355,-291,6,16],[355,-320,6,23],[305,-325,21,21],[411,-301,40,22],
    [518,-248,62,26],[518,-169,62,41],[305,-259,25,18],[518,-119,62,15]]){
  for(const s of [-1,1])for(let k=0;k<2;k++)
    heightsWalks.push({heights:true,axis:'z',x:x+s*(8.22+k*.92),z,curb:x+s*7.4,span,ground:y+.19,sideRoom:.1,
      offset:span*(.15+s*.1+k*.87),speed:.99+.17*k});
}
for(const [x,y,z,span] of [[326,21,-319,16],[490,62,-169,23],[534.5,62.45,-169,12],[426,40,-308,8]]){
  heightsWalks.push({heights:true,stairs:true,axis:'z',x,z,base:y+.2,rise:0,span,sideRoom:.2,offset:span*.27,speed:1.19});
}
// Longer horizontal walks ensure a distant candidate even near the middle of the neighborhood.
for(const [x,z,y,span] of [[197,-256,4,22],[264,-256,6,23],[538,-206,62,16],[539,-132,62,17],[474,-206,62,24]])
  for(const s of [-1,1])heightsWalks.push({heights:true,axis:'x',x,z:z+s*8.4,curb:z+s*7.4,span,ground:y+.19,sideRoom:.1,offset:span*.48,speed:1.21});

for(const [x0,x1] of [[305,345],[345,385],[385,428]]){
  const z=-145,a=project(x0,z,undefined,flowers),b=project(x1,z,undefined,flowers);
  heightsWalks.push({heights:true,stairs:true,axis:'x',x:(x0+x1)/2,z,span:x1-x0-20.4,base:a.y+.25,
    rise:b.y-a.y,sideRoom:.12,offset:x1%12,speed:.81});
}
// A northbound grid start and finish let the Cup share race records, rivals and recovery.
function cup(){
  const intro=survey([[76,-320],[76,-342],[81,-355],[95,-360],[125,-360],[139,-355],[144,-341],[144,-288]]);
  const home=survey([[144,-144],[144,-90],[139,-77],[126,-72],[92,-72],[80,-77],[76,-91],[76,-320]]);
  const loop=measure([...intro.slice(0,-1),...ascent.path.slice(0,-1),...flowers.path.slice(0,-1),
    ...circle.path.filter(p=>p.at<circle.length-16),...survey([[534,-132,62],[523,-128,62],[518,-116,62]]),
    ...descent.path.filter(p=>p.at>16).slice(0,-1),...home].map(p=>({...p})));
  const length=loop.at(-1).at,wrap=d=>(d%length+length)%length,courseAt=(d,lane=0)=>sample(loop,wrap(d),lane);
  const ramp=sample(descent.path,(jump.from+jump.to)/2);
  const jumpAt=loop.find(p=>Math.hypot(p.x-ramp.x,p.z-ramp.z)<2).at;
  const corners=[];
  for(let d=12;d<length;d+=5){
    const a=courseAt(d-11),b=courseAt(d+11),bend=turn(a.yaw,b.yaw);
    if(Math.abs(bend)<.45||d-(corners.at(-1)?.at??-50)<38)continue;
    corners.push({...courseAt(d),at:d,turn:Math.sign(bend)});
  }
  const gates=[...corners.map(p=>p.at+18),length];
  const sections=gates.map((end,i)=>{
    const start=gates[i-1]??-14,n=Math.ceil((end-start)/2);
    return Array.from({length:n+1},(_,j)=>{const at=start+(end-start)*j/n;return {...courseAt(at),at};});
  });
  return {id:'heights',name:'Heights Cup',brief:'Climb to the dome and race back over Meridian Bridge.',color:'#ff86ad',laps:1,
    prizes:[115,70,50,30],jumpAt,corners,gates,sections,wrap,courseAt,gateAt:i=>courseAt(gates[i]??0),lapLength:length,finish:length};
}
export const heightsCup=cup();
