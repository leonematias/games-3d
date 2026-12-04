// Distances follow a continuous loop of straight streets and tangent arcs.
import {cabSpecs} from './cab-specs.js';
import {newCab} from './driving.js';

const radius=15,quarter=Math.PI/2;
export const rivals=[
  {name:'Rio',model:'ion',paint:'#31dfbc',lane:2.6,pace:1},
  {name:'Luna',model:'vxr',paint:'#ac6aff',lane:-2.6,pace:.91},
  {name:'Jett',model:'gt',paint:'#ff6634',lane:0,pace:.82}
];
// Each grid starts northbound. The points are street intersections, in race order.
function circuit({start,points,...info}){
  const corners=[],gates=[],legs=[];
  let length=0,x=start[0],z=start[1],yaw=0;
  function leg(size,bend=0){
    legs.push({x,z,yaw,bend,start:length,end:length+size});
    length+=size;
  }
  for(const [i,[cx,cz]] of points.entries()){
    const [nx,nz]=points[i+1]??start;
    const turn=Math.sign((cx-x)*(nz-cz)-(cz-z)*(nx-cx));
    leg(Math.hypot(cx-x,cz-z)-radius);
    x=cx-radius*Math.sin(yaw);z=cz+radius*Math.cos(yaw);
    corners.push({x:cx,z:cz,yaw,turn,at:length+radius*quarter/2});
    leg(radius*quarter,turn);
    yaw+=turn*quarter;x=cx+radius*Math.sin(yaw);z=cz-radius*Math.cos(yaw);
    gates.push(length+7);
  }
  leg(z-start[1]);gates.push(length);
  const wrap=d=>((d%length)+length)%length;
  function courseAt(distance,lane=0){
    const d=wrap(distance),l=legs.find(l=>d<=l.end),a=l.yaw,t=d-l.start;
    const yaw=a+t*l.bend/radius;
    const dx=l.bend?radius*l.bend*(Math.cos(a)-Math.cos(yaw)):t*Math.sin(a);
    const dz=l.bend?radius*l.bend*(Math.sin(a)-Math.sin(yaw)):-t*Math.cos(a);
    return {x:l.x+dx+lane*Math.cos(yaw),z:l.z+dz+lane*Math.sin(yaw),yaw};
  }
  // A checkpoint spans the whole street, even where the racing line is offset.
  function gateAt(i){
    const p=courseAt(gates[i]??0);
    if(Math.abs(Math.cos(p.yaw))>.5)p.x=Math.round(p.x/72)*72;
    return p;
  }
  const sections=gates.map((end,i)=>{
    const start=i?gates[i-1]:-14,n=Math.ceil((end-start)/2);
    return Array.from({length:n+1},(_,j)=>{
      const at=start+(end-start)*j/n;
      return {...courseAt(at),at};
    });
  });
  return {...info,corners,gates,courseAt,gateAt,sections,wrap,lapLength:length,finish:info.laps*length};
}
export const circuits=[
  circuit({id:'harbor',name:'Harbor Circuit',laps:2,prizes:[60,40,25,15],color:'#61ffe2',
    brief:'Sweep past the ferry and Foundry Motor Club.',start:[-72,87],
    points:[[-72,-144],[144,-144],[144,0],[72,0],[72,144],[-72,144]]}),
  circuit({id:'slalom',name:'Downtown Slalom',laps:2,prizes:[80,50,30,20],color:'#c4a3ff',
    brief:'Thread ten turns through the downtown towers.',start:[-144,-343],
    points:[[-144,-576],[0,-576],[0,-504],[144,-504],[144,-288],[0,-288],[0,-432],[-72,-432],[-72,-288],[-144,-288]]}),
  circuit({id:'meridian',name:'Meridian Run',laps:1,prizes:[90,55,35,20],color:'#65d9ff',
    brief:'Cross the bridge twice on one high-speed loop.',start:[76,84],
    // Offset the northbound and southbound lines on the shared bridge.
    points:[[76,-432],[144,-432],[144,-576],[-144,-576],[-144,-360],[68,-360],[68,-72],[-144,-72],[-144,144],[76,144]]})
];
// Keep records earned on the original course.
export const recordKey=(course,model)=>'golden-fare.circuit.'+(course.id==='harbor'?'':course.id+'.')+model;
export function newRace(model,course=circuits[0]){
  return {model,course,clock:-3,gate:0,lap:1,distance:-10,off:false,place:4,done:false,
    cars:rivals.map((r,i)=>{
      const distance=[-1,-2,-7][i];
      return {...newCab(),...r,distance,...course.courseAt(distance,r.lane)};
    })};
}
export function recoveryPoint(r){
  const {courseAt,gates}=r.course;
  return courseAt(r.gate?gates[r.gate-1]+1:r.lap===1?-10:1,-2.6);
}
function crossed(a,b,g){
  const dx=Math.sin(g.yaw),dz=-Math.cos(g.yaw);
  const before=(a.x-g.x)*dx+(a.z-g.z)*dz,after=(b.x-g.x)*dx+(b.z-g.z)*dz;
  if(before>0||after<0||after===before)return false;
  const t=-before/(after-before);
  return Math.abs((a.z+(b.z-a.z)*t-g.z)*dx-(a.x+(b.x-a.x)*t-g.x)*dz)<9.5;
}
export function trackPlayer(r,previous,cab){
  if(r.done)return;
  const {gates,gateAt,laps,finish,sections,lapLength:length}=r.course;
  const gate=gateAt(r.gate);
  if(Math.abs((cab.y||0)-(gate.y||0))<4&&crossed(previous,cab,gate)&&++r.gate===gates.length){
    if(r.lap===laps){r.done=true;r.distance=finish;}
    else {r.lap++;r.gate=0;}
  }
  if(!r.done){
    let closest=Infinity,marker;
    for(const p of sections[r.gate]){
      const d=(p.x-cab.x)**2+(p.z-cab.z)**2;
      if(d<closest){closest=d;marker=p;}
    }
    const along=(cab.x-marker.x)*Math.sin(marker.yaw)-(cab.z-marker.z)*Math.cos(marker.yaw);
    r.distance=(r.lap-1)*length+marker.at+Math.max(-1,Math.min(1,along));
    r.off=closest>15**2||Math.cos(cab.yaw-marker.yaw)<-.45;
  }
  r.place=1+r.cars.filter(c=>c.finished||c.distance>r.distance).length;
}
export function moveRivals(r,dt){
  const {courseAt,wrap,corners,lapLength:length,finish}=r.course;
  const spec=cabSpecs(r.model),power=1+(spec.engineScale-1)*.18;
  for(const c of r.cars){
    if(c.finished||c===r.victim)continue;
    // Brake for the upcoming bend. Different racing lines, launch strengths
    // and corner speeds let rivals exchange places without teleporting.
    const d=wrap(c.distance);
    const corner=corners.find(k=>d<=k.at+11)??corners[0];
    const gap=Math.max(0,corner.at+(d>corner.at+11?length:0)-d-11);
    // Ease the gap by changing pace gradually, never by moving a car ahead.
    const gapFactor=Math.min(.24,Math.max(-.22,(r.distance-c.distance)/320));
    const pace=c.pace*(1+gapFactor)*(1+.048*Math.sin(c.distance/86+c.lane));
    const turnSpeed=9.1*pace*(1+.05*(power-1));
    const target=Math.min(30*power*pace,Math.sqrt(turnSpeed**2+2*8*pace*gap));
    c.speed=Math.max(0,Math.min(c.speed+dt*6.9*power*pace,target));
    c.distance+=dt*c.speed;
    // Leave the centre available for passing once the Heights grid spreads out.
    const laneAt=d=>{
      if(r.course.id!=='heights')return c.lane;
      if(!c.lane)return Math.min(3.35,Math.max(0,d*.035));
      return c.lane<0?c.lane+Math.max(0,1-Math.abs(d-r.course.jumpAt)/65):c.lane;
    };
    const p=courseAt(c.distance,laneAt(c.distance));
    // Restore the racing line gradually after a collision.
    const last=courseAt(c.distance-dt*c.speed,laneAt(c.distance-dt*c.speed)),decay=Math.exp(-dt*2);
    c.vx=(p.x-last.x)/dt;c.vz=(p.z-last.z)/dt;
    c.x=p.x+(c.x-last.x)*decay;c.z=p.z+(c.z-last.z)*decay;c.yaw=p.yaw;c.y=p.y||0;c.spin=0;
    if(c.distance>=finish)c.finished=r.clock;
  }
}
export function raceGuide(r){
  if(r.off)return ['↶','Rejoin course'];
  const {corners,lapLength:length,laps}=r.course;
  const d=r.distance-(r.lap-1)*length;
  const corner=corners.find(k=>k.at>=d-6);
  if(!corner)return ['⚑',(r.lap===laps?'Finish':'Lap 2')+' · '+Math.ceil(Math.max(0,length-d))+' m'];
  return [corner.turn>0?'↱':'↰',(corner.turn>0?'Right':'Left')+' · '+Math.ceil(Math.max(0,corner.at-d))+' m'];
}
export function raceTime(seconds){
  const t=Math.floor(Math.max(0,seconds)*10);
  return Math.floor(t/600)+':'+String(Math.floor(t/10)%60).padStart(2,'0')+'.'+t%10;
}
