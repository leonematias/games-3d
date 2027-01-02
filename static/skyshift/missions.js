import * as T from 'three';
import {jobs} from './passenger-jobs.js';
import {levels} from './lanes.js';
import {berth} from './world.js';

const gates=points=>points.map(([distance,lane])=>new T.Vector3(0,levels[lane-1],-distance));
export const lessons={
  interchange:{title:'Driving school',pay:75,brief:'Signal, take three local ramps down, merge and dock. Bring cab 018 back up the express ramp. No timer.'},
  ...jobs,
  school:{title:'Lane school',pay:35,brief:'Fly through four rings. Tap the lane arrows to change height. No time limit.',
    route:gates([[165,8],[395,7],[625,8],[835,9]])},
  express:{title:'Northline Express',pay:65,brief:'Signal down with Z, steer right into the express ramp and merge left. Reach docking clearance within 25 seconds.',
    deadline:25},
  race:{title:'Skyline Sprint',pay:100,brief:'Race Pacific through five rings. Boost on the straights and follow the lane arrows.',
    route:gates([[145,8],[325,7],[500,6],[675,7],[855,6]])}
};
const radius=19,pace=76,acceleration=42;
const start=berth(0,1);
start.y+=2;
const finish=lessons.race.route.at(-1);
export const rivalTime=(start.z-finish.z)/pace+pace/(2*acceleration);
export function bestTime(id){
  try{return Number(localStorage.getItem('skyshift.time.'+id))||Infinity;}catch{return Infinity;}
}
export function recordTime(id,elapsed){
  if(elapsed>=bestTime(id))return false;
  try{localStorage.setItem('skyshift.time.'+id,elapsed);return true;}catch{return false;}
}

// Pacific is a non-contact pace car on a fixed run. Give it a quick launch
// off the grid and interpolate between the actual ring centres.
export function rivalPosition(time,out){
  const ramp=Math.min(pace/acceleration,Math.max(0,time));
  const distance=.5*acceleration*ramp*ramp+pace*Math.max(0,time-ramp);
  const z=start.z-distance;
  let from=start;
  for(const gate of lessons.race.route){
    if(z>=gate.z){
      const t=T.MathUtils.smoothstep(z,gate.z,from.z);
      return out.set(start.x,T.MathUtils.lerp(gate.y,from.y,t),z);
    }
    from=gate;
  }
  return out.set(start.x,finish.y,z);
}

export function mission(id){
  return {id,...lessons[id],bonus:0,shot:0,photos:[],hold:0,passed:0,clock:-3,previous:new T.Vector3()};
}
export function checkRun(run,p,chime){
  if(run.deadline&&run.clock>run.deadline)return 'Time’s up';
  if(!run.route)return;
  const gate=run.route[run.passed],from=run.previous;
  if(from.z>gate.z&&p.z<=gate.z){
    // Judge at the gate plane, even at full boost between simulation ticks.
    const t=(gate.z-from.z)/(p.z-from.z);
    const x=T.MathUtils.lerp(from.x,p.x,t),y=T.MathUtils.lerp(from.y,p.y,t);
    if(Math.hypot(x,y-gate.y)>radius)return 'Missed ring '+(run.passed+1);
    run.passed++;chime(740);
    if(run.passed===run.route.length){
      if(run.id==='race'&&run.clock>=rivalTime)return 'Pacific wins';
      return true;
    }
  }
  if(run.id==='race'&&run.clock>=rivalTime)return 'Pacific wins';
}

// Three narrow bands keep the opening transparent, even at point blank range.
export function raceLights(scene){
  const root=new T.Group();scene.add(root);
  for(const [inner,outer,color,arc] of [[-.42,1.42,'#093442',1],[0,.85,'#ffc332',1],[.93,1.32,'#fff8db',.064]]){
    const geometry=new T.RingGeometry(radius+inner,radius+outer,arc===1?96:8,1,0,2*Math.PI*arc);
    const material=new T.MeshBasicMaterial({color,side:T.DoubleSide});
    const count=arc===1?1:12;
    const bands=new T.InstancedMesh(geometry,material,count);
    for(let i=0;i<count;i++)bands.setMatrixAt(i,new T.Matrix4().makeRotationZ(i*Math.PI*2/count));
    bands.position.z=inner+1;root.add(bands);
  }
  return (run,time)=>{
    const goal=run?.route?.[run.passed];
    root.visible=!!goal;
    if(goal){root.position.copy(goal);root.rotation.z=time*.36;}
  };
}
