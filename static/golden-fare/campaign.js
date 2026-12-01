// Each shift uses the same pickup, passenger and payment systems. These bookings
// change what the passenger needs on the way and how the route bonus is earned.
const ferry={x:6.9,z:-111,name:'Ferry Building'};
export const nextPier={x:-105,z:-137.1,name:'West Quay landing'};
const terminal={x:-65.1,z:-536,name:'Northline Terminal'};
export const harborJobs=[
  {title:'First Boat',deadline:80,rider:'Mara',pickup:{x:6.9,z:20,name:'Paloma Hotel'},drop:ferry,base:14,award:5,
    skill:'clean',sailing:28,brief:'Mara has the Orpheum contracts. Boarding closes 28 seconds after pickup. A clean, on-time ride pays $5 extra.',
    line:'“That ferry is my office today. Just pull up by the doors.”'},
  {title:'Cut to Wax',deadline:60,rider:'Ellis',pickup:{x:6.9,z:-125,name:'Ferry Plaza'},drop:{x:-111,z:-78.9,name:'Cypress Records'},base:21,award:14,
    skill:'fragile',brief:'A one-off lacquer pressing is on Ellis’s lap. Crashes and sustained tire scrub damage it.',
    line:'“They cut one copy. Ease off before the corners, would you?”'},
  {title:'Wardrobe Call',deadline:70,rider:'Jo',pickup:{x:-137.1,z:-44,name:'Ocean Market'},drop:{x:106,z:78.9,name:'The Marlowe'},base:29,award:20,
    skill:'clock',par:58,brief:'Collect the costume trunk en route to the Marlowe. The wardrobe bonus clock starts at pickup.',
    via:{x:-110,z:78.9,name:'Wardrobe loading bay',action:'Collect the trunk',done:'Costume trunk loaded'},
    line:'“Velvet jacket, silver lining. Wardrobe has it out on the curb.”',after:'“That’s it! The dresser is waiting at the Marlowe.”'}
];
export const downtownJobs=[
  {title:'Signal Check',deadline:35,rider:'June',pickup:{x:78.9,z:-117,name:'Mercer Landing'},drop:{x:78.9,z:-399,name:'Meridian Exchange'},base:36,award:24,
    skill:'bridge',brief:'June is testing the broadcast link. Pass the bridge mast. Cross it under nitro at 70 mph for $24.',
    via:{x:72,z:-216,name:'Meridian bridge mast',action:'Drive through the signal gate',rolling:true,done:'Bridge signal logged'},
    line:'“I’ll read the signal as we pass the mast. Give it nitro on the span!”',after:'“Signal logged. Drop me at the Exchange to send it upstairs.”'},
  {title:'Room Tone',deadline:36,rider:'Theo',pickup:{x:41,z:-425.1,name:'Arcade Books'},drop:terminal,base:38,award:18,
    skill:'record',brief:'Record six uninterrupted seconds of downtown traffic at 10–25 mph. A siren or hard hit spoils the take.',
    line:'“Hold 10–25 mph for six seconds. I need just the street, no sirens.”'},
  {title:'On the Air',deadline:39,rider:'Imani',pickup:{x:-33,z:-569.1,name:'Clocktower Square'},drop:{x:35,z:-353.1,name:'The Orpheum'},base:64,award:45,
    skill:'finale',par:32,brief:'Face west toward Archive Street. Pick up Theo’s master at Northline and reach the Orpheum. Meridian RS recommended. Impacts cut the live bonus.',
    via:{...terminal,action:'Collect the master reel',done:'Master reel aboard'},
    line:'“Theo left the master at Northline. It opens the show.”',after:'“I have the reel. The stage door is on Union. Let’s go!”'}
];

export const freshJob=()=>({viaDone:false,integrity:100,recorded:0,bridgeTake:false,route:'theater',turns:[],corner:null,reroutedAt:0});
export function resumeJob(fare,data,alreadyAboard){
  const job=freshJob();
  if(!alreadyAboard)return job;
  // Honor the direct destination on an older save made before there were intermediate stops.
  if(!data){job.viaDone=true;job.recorded=6;return job;}
  if(fare.drop.finish&&Number.isFinite(data.gateTime)&&data.gateTime>0)job.gateTime=data.gateTime;
  job.route=data.route==='avenue'?'avenue':'theater';
  if(Array.isArray(data.turns))job.turns=[...new Set(data.turns.filter(k=>typeof k==='string'))].slice(0,3);
  if(fare.sailing&&Number.isFinite(data.reroutedAt))job.reroutedAt=Math.max(0,data.reroutedAt);
  job.viaDone=data.viaDone===true;job.bridgeTake=data.bridgeTake===true;
  if(Number.isFinite(data.recorded))job.recorded=Math.max(0,Math.min(6,data.recorded));
  if(Number.isFinite(data.integrity))job.integrity=Math.max(0,Math.min(100,data.integrity));
  return job;
}
export function jobGoal(fare,stage,job){
  if(stage==='pickup')return fare.pickup;
  if(fare.sailing&&job.reroutedAt)return nextPier;
  return fare.via&&!job.viaDone?fare.via:fare.drop;
}
export function missedFerry(fare,job,elapsed){
  return fare.sailing&&!job.reroutedAt&&elapsed>fare.sailing&&elapsed<=fare.sailing+12;
}
export function trackJob(fare,job,cab,dt,pursued,hit){
  if(fare.skill==='fragile'){
    const sideSlip=Math.abs((cab.vx||0)*Math.cos(cab.yaw)+(cab.vz||0)*Math.sin(cab.yaw));
    const scuff=Math.max(0,(cab.scrub||0)-.25,Math.min(1,(sideSlip-3)/8));
    job.integrity=Math.max(0,job.integrity-dt*scuff*15-(hit?25:0));
  }
  if(fare.skill==='record'&&job.recorded<6){
    const speed=cab.speed/.44704;
    if(speed>=10&&speed<=25&&!pursued&&!hit)job.recorded=Math.min(6,job.recorded+dt+1e-12);
    else job.recorded=0;
  }
}
export function jobAward(fare,job,elapsed,hits,citation){
  if(fare.sailing&&job.reroutedAt)return elapsed-job.reroutedAt<=25?2.50:0;
  if(fare.sailing&&elapsed>fare.sailing)return 0;
  let share=1;
  switch(fare.skill){
    case 'clean':case 'record':share=hits||citation?0:1;break;
    case 'fragile':share=job.integrity/100;break;
    case 'bridge':share=job.bridgeTake?1:0;break;
    case 'clock':case 'finale':
      share=Math.max(0,Math.min(1,(fare.par+12-elapsed)/12));
      if(fare.skill==='finale')share*=Math.max(0,1-.25*hits);
      break;
    default:return 0;
  }
  return Math.round(fare.award*share*100)/100;
}
export function jobReadout(fare,job,elapsed,hits,citation){
  if(fare.sailing){
    const left=Math.ceil((job.reroutedAt?job.reroutedAt+25:fare.sailing)-elapsed);
    return [job.reroutedAt?'Next pier':'Ferry boarding',left<0?(job.reroutedAt?'Bonus expired':elapsed>fare.sailing+12?'Next sailing':'Gate closing'):left+' s · $'+jobAward(fare,job,elapsed,hits,citation).toFixed(2)];
  }
  switch(fare.skill){
    case 'clean':return ['Clean ride',hits||citation?'Bonus lost':'+$'+fare.award];
    case 'fragile':return ['Lacquer condition',Math.round(job.integrity)+'%'];
    case 'bridge':return ['Signal test',job.viaDone?(job.bridgeTake?'Fast pass ✓':'Logged'):'70 mph + nitro'];
    case 'record':return ['Field recording',job.recorded>=6?'Take saved ✓':job.recorded.toFixed(1)+' / 6 s'];
    default:{
      const label=fare.kind==='rush'?'Rush bonus':fare.skill==='clock'?'Wardrobe bonus':'Opening bonus';
      return [label,'+$'+jobAward(fare,job,elapsed,hits,citation).toFixed(2)];
    }
  }
}
