// Dispatch uses driving distance, including the bridge, when matching a passenger to the cab.
import {harborJobs,downtownJobs} from './campaign.js';
import {streetRoute,routeFrom,BLOCK,ROAD} from './streets.js';
const [mara,ellis,jo]=harborJobs,[june,theo,imani]=downtownJobs;
const requests=[
  ['lobby','Hotel guest',mara.pickup,jo.drop,20,'quiet',0,47],
  ['books','Bookseller',theo.pickup,imani.pickup,25,'quiet',4,53],
  ['plaza','Ferry commuter',ellis.pickup,june.pickup,22,'quiet',1,40],
  ['theater','Piano tuner',imani.drop,theo.drop,28,'quiet',2,55],
  ['studio','Stagehand',jo.drop,imani.drop,58,'rush',3,36,31],
  ['press','Press runner',imani.pickup,mara.drop,62,'rush',5,39,34],
  ['courier','Tape courier',ellis.drop,theo.drop,66,'rush',1,45,39],
  ['lighting','Lighting tech',june.drop,jo.pickup,60,'rush',2,34,29]
];
export const openCalls=requests.map(([id,rider,pickup,drop,base,kind,cast,deadline,par])=>({
  id,rider,pickup,drop,base,kind,cast,deadline,par,title:rider,skill:kind==='rush'?'clock':'clean',
  award:kind==='rush'?24:9,brief:kind==='rush'?'Time-sensitive booking. The clock starts at pickup.':'A quiet ride, please. Avoid hard hits and citations.',
  line:kind==='rush'?'“I’m on the call sheet. Let’s make that deadline.”':'“No rush. I’d appreciate a smooth ride.”'
}));
function distance(cab,place){
  const path=routeFrom(cab,place);
  return Math.round(path.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-path[i].x,p.z-path[i].z),0));
}
export function offers(cab,last){
  const eligible=openCalls.filter(f=>f.id!==last).map(f=>({fare:f,meters:distance(cab,f.pickup)}));
  const sorted=eligible.sort((a,b)=>a.meters-b.meters);
  const quiet=sorted.find(x=>x.fare.kind==='quiet');
  const rush=sorted.find(x=>x.fare.kind==='rush'&&x.meters>=quiet.meters+60)??sorted.find(x=>x.fare.kind==='rush');
  return [quiet,rush];
}

// Project onto actual road segments
// so the driver can change their mind without having to visit earlier junctions.
const line=points=>points.map(([x,z])=>({x,z}));
const downtownRoutes={
  theater:line([[-72,-536],[-72,-504],[0,-504],[0,-360],[35,-360]]),
  avenue:line([[-72,-536],[-72,-504],[72,-504],[72,-360],[35,-360]])
};
const wardrobeRoutes={
  theater:line([[-144,-44],[-144,72],[-110,72]]),
  avenue:line([[-144,-44],[-144,0],[-72,0],[-72,72],[-110,72]])
};
export function showChoice(fare,stage,job){
  return stage==='drop'&&(fare.skill==='finale'&&job.viaDone||fare===harborJobs[2]&&!job.viaDone);
}
export function chosenRoad(cab,goal,choice){
  const downtown=goal.z<0,points=(downtown?downtownRoutes:wardrobeRoutes)[choice];
  let best=Infinity,join,segment;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
    const t=Math.max(0,Math.min(1,((cab.x-a.x)*dx+(cab.z-a.z)*dz)/(dx*dx+dz*dz)));
    const p={x:a.x+dx*t,z:a.z+dz*t},gap=Math.hypot(cab.x-p.x,cab.z-p.z);
    if(gap<=best){best=gap;join=p;segment=i;}
  }
  if(Math.hypot(cab.x-goal.x,cab.z-goal.z)<14)return streetRoute(cab,goal);
  // Both downtown routes run south from Hollis to Union. If the driver switches
  // between those avenues, meet the new one at the next cross street ahead.
  if(downtown&&cab.z>-504+ROAD&&cab.z<-360-ROAD&&Math.abs(cab.x-points[2].x)>ROAD+2){
    segment=3;join={x:points[2].x,z:Math.ceil((cab.z-ROAD)/BLOCK)*BLOCK};
    best=Math.hypot(cab.x-join.x,cab.z-join.z);
  }
  const approach=best>11?streetRoute(cab,join):[];
  return [...approach,join,...points.slice(segment)].filter((p,i,a)=>!i||Math.hypot(p.x-a[i-1].x,p.z-a[i-1].z)>.4);
}
