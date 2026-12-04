// Dispatch uses driving distance, including the bridge, when matching a passenger to the cab.
import {harborJobs,downtownJobs} from './campaign.js';
import {streetRoute,routeFrom,districtZ,BLOCK,ROAD} from './streets.js';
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
const harborRush=[
  ['market-print','Print courier',jo.pickup,mara.drop,34,'rush',3,44,36],
  ['costume-rush','Costume runner',jo.drop,ellis.drop,38,'rush',2,49,40]
];
const makeCall=([id,rider,pickup,drop,base,kind,cast,deadline,par])=>({
  id,rider,pickup,drop,base,kind,cast,deadline,par,title:rider,skill:kind==='rush'?'clock':'clean',
  award:kind==='rush'?24:9,brief:kind==='rush'?'Time-sensitive booking. The clock starts at pickup.':'A quiet ride, please. Avoid hard hits and citations.',
  line:kind==='rush'?'“I’m on the call sheet. Let’s make that deadline.”':'“No rush. I’d appreciate a smooth ride.”'
});
export const openCalls=requests.map(makeCall);
// Small local stands keep a short pickup available on both banks.
const localStands=[
  ['wax','Record clerk','Pacific loading doors',-129,-78.9,mara.pickup],
  ['usher','Usher','Marlowe east doors',125,78.9,ellis.drop],
  ['copy','Copy editor','Foundry press entrance',103,-137.1,mara.drop],
  ['set','Set dresser','Foundry wardrobe door',137.1,21,jo.drop],
  ['fish','Fishmonger','Ocean Market arcade',-137.1,-26,ellis.pickup],
  ['landing','Deckhand','Mercer landing office',78.9,-135,jo.pickup],
  ['rail','Station porter','Northline café',-65.1,-553,imani.drop],
  ['clock','Archivist','Clocktower west door',-51,-569.1,theo.pickup],
  ['hall','City clerk','City Hall west steps',-57,-353.1,imani.pickup],
  ['east','Commuter','Esplanade kiosk',102,-582,theo.pickup],
  ['basin','Camera assistant','Basin production office',188.8,-391,imani.drop]
];
const radioCatalog=[...openCalls,...harborRush.map(makeCall),...localStands.map(([id,rider,name,x,z,drop],i)=>
  makeCall([id,rider,{name,x,z},drop,20+i%4,'quiet',i%6,65]))];
export const radioCall=id=>radioCatalog.find(f=>f.id===id);
export function distance(cab,place){
  const path=routeFrom(cab,place);
  return Math.round(path.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-path[i].x,p.z-path[i].z),0));
}
export function offers(cab,last,catalog=openCalls){
  const eligible=catalog.filter(f=>f.id!==last).map(f=>({fare:f,meters:distance(cab,f.pickup)}));
  const sorted=eligible.sort((a,b)=>a.meters-b.meters);
  const quiet=sorted.find(x=>x.fare.kind==='quiet');
  const rush=sorted.find(x=>x.fare.kind==='rush'&&x.meters>=quiet.meters+60)??sorted.find(x=>x.fare.kind==='rush');
  return [quiet,rush];
}

export function radioOffers(drop,last,bridgeOpen){
  const catalog=radioCatalog.filter(f=>(bridgeOpen||(!districtZ(f.pickup.z)&&!districtZ(f.drop.z)))&&
    Math.hypot(f.pickup.x-drop.x,f.pickup.z-drop.z)>8);
  return offers(drop,last,catalog);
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
