// Rules and walkable spaces for the four trips. Coach and deck coordinates
// stay local to the moving vessel. Exterior positions are in city metres.
const pt=(x,z,y=0,yaw=0)=>({x,z,y,yaw}),east=Math.PI/2;
export const portals={
  backstage:pt(35,-349.15,.235),booth:pt(35,-349.15,.235),
  hall:pt(-49,-132,.235),school:pt(117,-564.8,.235),
  studio:pt(117,-564.8,.235),archive:pt(-50,-302.8,.235,Math.PI)
};
export const names={backstage:'Orpheum • Stage Door',hall:'Bay Ticket Hall',archive:'Maritime Archive',school:'Music School',studio:'East Studios',booth:'Orpheum • Projection'};
export const stations={train:['Northline','Esplanade East'],ferry:['Harbor','Downtown']};
export const berths={train:[pt(-70.5,-595.1,7.18),pt(123.3,-595,7.18)],
  ferry:[pt(-86,-171,1.7),pt(-43,-245,1.7)]};
const terminal=pt(-81,-572),orpheum=pt(30,-355),quay=pt(-47,-141),landing=pt(-40,-284);
export const marks=['★ Star','☾ Moon','◆ Diamond'];
export const hats=['Ruby • Star','Jade • Moon','Jade • Star'];
export const rooms=['Aria','Coda','Lyra'];
export const landmarks=['Meridian Bridge','Downtown skyline','Harbor waterfront'];
export const frames=['Ferry','Northline'];
export const trips=[
  {id:'magic',title:'Backstage at the Orpheum',tag:'Wardrobe puzzle · Stage',cost:90,start:pt(-114,-355,0,east),park:orpheum,
    detail:'An illusionist needs her finale. Read the playbill, find the key hidden in a hat and release the clockwork dove. Tip for choosing the right hat first.'},
  {id:'switch',title:'The Northline Switch',tag:'Elevated train · Music school',cost:115,start:pt(-139,-458),park:terminal,
    detail:'Two musicians swapped cases. Take the train from Platform 2. Match a tag, ask about rehearsals and exchange cases at the music school. Tip for a first-try match.'},
  {id:'bay',title:'Message on the Bay',tag:'Ferry · Maritime archive',cost:120,start:pt(-139,-34),park:quay,
    detail:'A retired captain wants to hear the ship’s bell. Match a brass rubbing on deck and retrieve the clapper downtown. Tip for using all three lookout scopes.'},
  {id:'express',title:'Opening Night Express',tag:'Ferry, van & train · Premiere',cost:175,start:pt(-139,-34),park:quay,
    detail:'Collect both reels of a film across the bay. Use the club van and Northline to reach the studio. Tip for threading the reels in the right order on the first try.'}
].map(j=>({...j,transit:true,limit:0}));
const routes={
  magic:'park backstage bill hats trunk perch leave return',
  switch:'park train0 tag musician offTrain1 school swap leave train1 offTrain0 return',
  bay:'park hall rubbing leave ferry0 shields offFerry1 archive drawer leave ferry1 install ring offFerry0 captain return',
  express:'park hall case leave ferry0 projectionist offFerry1 borrow toRail train0 offTrain1 studio reel leave train1 offTrain0 recoverVan toShow booth first second premiere leave driveBack toQuay ferry1 offFerry0 return'
};
const driveStops={toRail:terminal,toShow:orpheum,toQuay:landing};
export function initTrip(m,rand){
  const pick=()=>Math.floor(rand()*3);
  Object.assign(m,{route:routes[m.id].split(' '),choice:pick(),room:pick(),mark:pick(),
    initials:['AK','JV','MC'][pick()],first:Math.floor(rand()*2),errors:0,seen:0,zone:'',eventTime:0});
}
export function advance(m){m.stage=m.route[++m.n]??'done';m.eventTime=m.time;}
export const has=(m,key)=>m.route.includes(key);
export const passed=(m,key)=>has(m,key)&&m.route.indexOf(key)<m.n;
export const tip=m=>m.id==='bay'?m.seen===7:!m.errors;
export function tripVehicle(m){
  if(['borrow','recoverVan','driveBack'].includes(m.stage)||driveStops[m.stage])return m.lot[0];
  if(m.stage==='park'||m.stage==='return')return m.taxi;
}
export function tripPark(m,v){
  const s=driveStops[m.stage]??m.park;
  return Math.hypot(v.x-s.x,v.z-s.z)<16&&v.y<2;
}
export function tripExit(m){
  if(m.stage==='park'&&m.id==='switch')m.held='violin case';
  advance(m);
}
export function tripBoard(m){
  if(m.stage==='return')m.held=null;
  advance(m);
}
export const sign=m=>m.initials+' • '+marks[m.mark];
export function tag(m,i){
  const d=(i+3-m.choice)%3;
  return (d===1?'RS':m.initials)+' • '+marks[(m.mark+(d===2?1:0))%3];
}
export const drawer=m=>['N7','W9','S3'][m.room];
export function clue(m){
  if(m.id==='magic'&&passed(m,'bill'))return ['The illusionist’s playbill',hats[m.choice],'Look for the ribbon color and the pin on the hat.'];
  if(m.id==='switch')return ['Luggage tag',sign(m),passed(m,'musician')?'Rehearsal in '+rooms[m.room]+' · Match both markings.':'Match both markings on the train.'];
  if(m.id==='bay'&&passed(m,'rubbing'))return ['Brass rubbing',marks[m.choice],(passed(m,'shields')?'Archive drawer '+drawer(m)+' · ':'')+'Lookouts '+landmarks.filter((_,i)=>m.seen>>i&1).length+' / 3'];
  if(m.id==='express'&&passed(m,'case'))return ['Projection order',frames[m.first]+'  →  '+frames[1-m.first],'Slot 1 first · '+Number(passed(m,'projectionist')+passed(m,'reel'))+' of 2 reels collected'];
}
export const checkpointKey=id=>'golden-fare.trip.v1.'+id;
export function checkpoint(m,guest){
  const {taxi,lot,n,stage,time,choice,room,mark,initials,first,held,errors,seen,zone,eventTime,entry}=m;
  return JSON.stringify({taxi,lot,n,stage,time,choice,room,mark,initials,first,held,errors,seen,zone,eventTime,entry,guest,van:m.active!==taxi});
}
export function savedTrip(id){
  try{return JSON.parse(localStorage.getItem(checkpointKey(id)));}catch{return null;}
}
export function restoreTrip(m,saved){
  const positioned=p=>p&&[p.x,p.y,p.z,p.yaw].every(Number.isFinite);
  if(!saved||!Number.isInteger(saved.n)||!m.route[saved.n]||saved.stage!==m.route[saved.n]||
    !Number.isFinite(saved.time)||saved.time<0||!positioned(saved.taxi)||!Array.isArray(saved.lot)||
    saved.lot.length!==m.lot.length||!saved.lot.every(positioned)||
    (saved.van&&!saved.lot.length)||(saved.zone&&!saved.guest)||
    (saved.guest&&!positioned(saved.guest)))return false;
  const {guest,van,...state}=saved;
  Object.assign(m,state);m.active=van?m.lot[0]:m.taxi;
  return true;
}
// The shuttles dwell at both ends. Waiting advances the same clock that
// drives the model, boarding rules and countdown.
export function service(kind,t){
  const dwell=16,ride=kind==='train'?24:30,half=dwell+ride;
  const tick=t%(half*2),from=Number(tick>=half),phase=tick%half,docked=phase<dwell;
  let u=Math.max(0,(phase-dwell)/ride);
  u=u*u*(3-2*u);
  return {u:from?1-u:u,stop:docked?from:1-from,docked,
    left:(docked?dwell:half)-phase,wait:i=>((i*half-tick+2*half)%(2*half))+.2};
}
export function origin(m,kind=m.zone){
  if(portals[kind])return {...portals[kind],y:240,yaw:0};
  const {u}=service(kind,m.time);
  if(kind==='train')return m.rail(u);
  return pt(-86+43*u,-178-60*u,1.7,1.12*Math.sin(Math.PI*u));
}
export function worldAt(o,x,z,yaw=0){
  const c=Math.cos(o.yaw),s=Math.sin(o.yaw);
  return pt(o.x+x*c+z*s,o.z+z*c-x*s,o.y,yaw-o.yaw);
}
export function relative(o,p){
  const dx=p.x-o.x,dz=p.z-o.z,c=Math.cos(o.yaw),s=Math.sin(o.yaw);
  return [dx*c-dz*s,dx*s+dz*c,p.yaw+o.yaw];
}
export function tickTrip(m,p,dt){
  if(!stations[m.zone]){m.time+=dt;return;}
  const pos=relative(origin(m),p);
  m.time+=dt;Object.assign(p,worldAt(origin(m),...pos));
}
export const scopePoints=[[7,0],[4,-3.3],[-6,3.3]];
export const way={
  bill:[-4,5],trunk:[4,5],perch:[0,-10.8],leave:[0,10],
  case:[0,-6],rubbing:[0,-6],projectionist:[5,0],musician:[3.9,0],
  install:[-8,0],ring:[-8,0],reel:[0,-6],premiere:[0,-6]
};
export const options={
  hats:[[-4,-4],[0,-4],[4,-4]],swap:[[-4,-6],[0,-6],[4,-6]],
  drawer:[[-4,-6],[0,-6],[4,-6]],tag:[[-3.25,-.88],[-.35,-.88],[2.45,-.88]],
  shields:[[-5,-3.36],[-1.95,-3.36],[1.05,-3.36]],
  first:[[-3,-5],[3,-5]],second:[[-3,-5],[3,-5]]
};
export function furniture(zone){
  const tables=zone==='backstage'?[way.bill,way.trunk,...options.hats,way.perch]:
    zone==='school'?options.swap:zone==='archive'?options.drawer:zone==='booth'?[...options.first,way.premiere]:[way.case];
  return tables.map(([x,z])=>[x,z,1.48,.88]);
}
export function partitions(zone){
  const walls=[[-4,1,4.6,.22],[4,1,4.6,.22]];
  if(zone==='school')walls.push([-2,-6,.18,4.8],[2,-6,.18,4.8]);
  return walls;
}
export function space(zone,x,z,lens=false){
  if(zone==='train')return Math.abs(x)<(lens?4.32:3.65)&&Math.abs(z)<(lens?1.18:.48);
  if(zone==='ferry')return lens||Math.abs(x)<9.32&&Math.abs(z)<3.82&&
    !(Math.abs(Math.abs(x)-3.4)<1.5&&z>2.22)&&
    ![...scopePoints,way.ring,...options.shields].some(([a,b])=>Math.hypot(x-a,z-b)<.53);
  const hit=([a,b,w,d])=>Math.abs(x-a)<w/2+.2&&Math.abs(z-b)<d/2+.2;
  return Math.abs(x)<5.95&&z<10.4&&z>(zone==='backstage'?-12.1:-8.75)&&
    !partitions(zone).some(hit)&&(lens||!furniture(zone).some(hit));
}
export function zoneFloor(m,x,z){
  const o=origin(m),[a,b]=relative(o,{x,z});
  return space(m.zone,a,b)?o.y:null;
}
export function zoneCamera(m,p){
  const o=origin(m),train=m.zone==='train';
  const tilt=Math.max(-.06,Math.min(.5,.16-p.pitch));
  const s=Math.sin(p.yaw),c=Math.cos(p.yaw);
  let d=0;
  function eye(r){return {x:p.x+r*(.17*c-s),z:p.z+r*(.17*s+c)};}
  while(d<(train?2.08:3.3)){
    const [a,b]=relative(o,eye(d+.08));
    if(!space(m.zone,a,b,true))break;
    d+=.08;
  }
  // Backed up to a partition, lift the camera clear of the head.
  const rise=Math.max(0,1.6-d)*.57;
  return {...eye(d),y:p.y+Math.min(train?2.18:3.6,1.34+tilt*d+rise),
    pitch:-tilt-rise*.78};
}
export function relocate(p,to){
  Object.assign(p,to,{eye:to.y,facing:0,pitch:0,gait:0,runBlend:0,raise:0,reach:undefined});
}
const close=(a,b,r=1.85)=>Math.hypot(a.x-b.x,a.z-b.z)<r&&Math.abs(a.y-b.y)<1;
const stairs=[pt(-82,-588.33,.18),pt(-92.45,-588.33,3.61),pt(-92.45,-590.89,3.61),pt(-82,-590.89,7.17),pt(-82,-595,7.17)];
function stairPoint(p,east,up){
  if(east)return p.y<.5&&up&&p.z>-582?pt(124,-581.4):!up&&p.y>.52?pt(124,-581.4):null;
  if(up){
    if(p.y<.46&&p.z>-587.45)return stairs[0];
    if(p.y<3.52||p.z>-589.5&&p.x>-91.74)return stairs[1];
    if(p.y<3.72&&p.z>-590.4)return stairs[2];
    if(p.y<7.06||p.z>-591.9&&p.x<-83.2)return stairs[3];
    if(p.z>-593.5)return stairs[4];
  }else if(p.y>.42){
    if(p.y>7.06&&p.x>-81.25)return stairs[4];
    if(p.y>7.06&&p.z<-591.65)return stairs[3];
    if(p.y>3.72||p.z<-589.55&&p.x>-91.75)return stairs[2];
    if(p.z<-588.95)return stairs[1];
    return stairs[0];
  }
}
const verbs={
  bill:'Take the playbill',hats:'Tip the matching hat',trunk:'Open the locked trunk',perch:'Release the dove',
  tag:'Check the luggage tags',musician:'Ask the musician',swap:'Exchange the cases',
  rubbing:'Collect the brass rubbing',shields:'Read the matching shield',drawer:'Find the bell clapper',
  install:'Install the clapper',ring:'Ring the ship’s bell',captain:'Meet the captain',
  case:'Collect the film case',projectionist:'Collect the ferry reel',reel:'Collect the train reel',
  first:'Thread the first reel',second:'Thread the second reel',premiere:'Start the premiere',leave:'Exit to the street'
};
const items={bill:'playbill',hats:'brass key',trunk:'clockwork dove',perch:null,swap:'violin case',
  rubbing:'rubbing',drawer:'bell clapper',install:null,case:'film case',premiere:null};
export const captain=pt(-86,-150,.235);
export const correct=m=>({swap:m.room,drawer:m.room,first:m.first,second:1-m.first}[m.stage]??m.choice);
export function offer(m,p){
  const s=m.stage,z=m.zone,o=z?origin(m):null;
  const at=a=>worldAt(o,...a);
  const goal=(text,spot,hint,act=null)=>({text,spot,hint,act});
  const action=(label,apply,key='E')=>({label,apply,key});
  if(s==='done')return goal('Mission complete',null,'');
  if(s==='park'||driveStops[s]){
    const park=driveStops[s]??m.park;
    return goal('Park at '+(park===terminal?'Northline':park===orpheum?'the Orpheum':park===landing?'the landing':'the ticket hall'),park,
      tripPark(m,p)?'Stop here and step out.':'Follow the gold arrows.');
  }
  if(!z&&p.y>.46&&p.z<-580&&!s.startsWith('train')){
    const down=stairPoint(p,p.x>0,false);
    if(down)return goal('Down to street level',down,'Follow the stairs.');
  }
  if(tripVehicle(m))return goal(s==='return'?'Return to your taxi':s==='borrow'?'Borrow the club van':'Return to the van',tripVehicle(m),
    s==='return'?'Walk to a door of cab 018.':'F at a front door.');
  if(portals[s]){
    const door=portals[s];
    return goal('Enter '+names[s],door,'Look for the lit doorway.',close(p,door,2.6)&&action('Go inside',()=>{
      m.entry=pt(p.x,p.z,p.y,door.yaw);m.zone=s;relocate(p,worldAt(origin(m),0,7.6));advance(m);
    }));
  }
  const line=s.match(/^(off)?(train|ferry)([01])$/i);
  const kind=line?.[2].toLowerCase()??z,run=stations[kind]&&service(kind,m.time);
  const countdown=run?(run.docked?'At ':'To ')+stations[kind][run.stop]+' · '+Math.ceil(run.left)+' s':'';
  if(z==='ferry'&&m.id==='bay'){
    const i=scopePoints.findIndex((a,i)=>!(m.seen>>i&1)&&close(p,at(a),1.5));
    if(i>=0)return goal('Lookout '+(i+1)+' of 3',at(scopePoints[i]),'Optional · '+countdown,action('Spot '+landmarks[i],()=>{
      m.seen|=1<<i;m.look=i;m.lookTime=m.time;
      return landmarks[i]+' spotted!';
    }));
  }
  if(line){
    const i=+line[3],shore=berths[kind][i],open=run.docked&&run.stop===i;
    const gate=z?at([0,z==='train'?.9:i?-3:3]):shore;
    const steps=!z&&kind==='train'?stairPoint(p,i,true):null;
    if(steps&&!close(p,gate))return goal('Climb to Platform '+(i?1:2),steps,countdown);
    const verb=z?'Get off at '+stations[kind][i]:'Board the '+kind;
    const readout=z&&m.id==='bay'&&m.seen!==7?'Scopes on deck · '+countdown:countdown;
    const act=!close(p,gate,2)?null:open?action(verb,()=>{
      if(!z)m.time+=Math.max(0,run.left-3);
      m.zone=z?'':kind;
      relocate(p,z?{...shore,yaw:kind==='train'?(i?Math.PI:-east):i?0:Math.PI}:
        worldAt(origin(m),0,kind==='train'?0:i?-2.9:2.9,kind==='train'?-east:i?Math.PI:0));
      advance(m);
    },'F'):action(z?'Ride to '+stations[kind][i]:'Wait for '+kind,()=>{tickTrip(m,p,run.wait(i));});
    return goal(verb,gate,readout,act);
  }
  const list=options[s],choose=list?.map(a=>at(a));
  const idx=choose?choose.reduce((best,b,i)=>Math.hypot(b.x-p.x,b.z-p.z)<Math.hypot(choose[best].x-p.x,choose[best].z-p.z)?i:best,0):0;
  const spot=choose?choose[idx]:s==='captain'?captain:at(way[s]);
  let hint=countdown||names[z]||'Harbor pier',label=verbs[s];
  if(list){
    const labels={hats:hats,shields:marks,swap:rooms,drawer:['N7','W9','S3'],tag:[0,1,2].map(i=>tag(m,i)),first:frames,second:frames};
    label=labels[s][idx];
    hint=s==='swap'?rooms[m.room]+' · '+sign(m):s==='drawer'?'Drawer '+drawer(m):clue(m)[1];
    if(countdown)hint+=' / '+countdown;
  }
  if(s==='swap')hint='♫ '+hint+' · Follow the piano';
  if(s==='ring'&&run.u>.36){
    const wait=Math.max(0,run.wait(0)-8);
    return goal('Watch for the harbor',spot,countdown,close(p,spot,2)&&action('Sail closer',()=>tickTrip(m,p,wait)));
  }
  if(s==='leave')hint=({backstage:'The dove is flying!',school:'Case exchanged.',booth:'Now showing • Across the Bay'})[z]??'Use the marked exit.';
  const act=close(p,spot,list?1.65:2)&&action(label,()=>{
    if(list&&idx!==correct(m)){
      m.errors++;m.missTime=m.time;m.miss=idx;
      return ({hats:'A shower of stars! Try another hat.',swap:'Try the '+rooms[m.room]+' room.',tag:'Check both the initials and sticker.'})[s]??'Check your clue and try again.';
    }
    if(s in items)m.held=items[s];
    if(s==='leave'){m.zone='';relocate(p,m.entry);}
    if(s==='perch'||s==='ring'||s==='premiere')m.show=m.time;
    advance(m);
    if(s==='shields')return 'Engraved on the shield · '+drawer(m);
    if(s==='musician')return '“Rehearsal is in '+rooms[m.room]+'!”';
    if(s==='ring')return 'Ding! The captain heard you.';
  });
  let target=choose?null:spot;
  if(portals[z]){
    const localZ=p.z-o.z,goingIn=spot.z<o.z+1;
    if(goingIn&&localZ>2.2||!goingIn&&localZ<-.2)target=at([0,1]);
  }
  return goal(verbs[s],target,hint,act);
}

export function pierHeight(d){return Math.min(1.7,.27+.18*Math.floor(Math.max(0,d)/.33));}
export function pier(m,x,z){
  if(!has(m,'ferry0'))return;
  const i=z<-210?1:0,b=berths.ferry[i],d=i?z+281:-151-z;
  if(Math.abs(x-b.x)<1.42&&d>=0&&d<=(i?37:21))return pierHeight(d);
}
export function quickReturn(m,p){
  if(m.zone!=='booth'||m.stage!=='leave')return;
  Object.assign(m.lot[0],landing,{yaw:-east});
  m.n=m.route.length-2;advance(m);
  m.zone='';relocate(p,{...captain,yaw:east});
}
