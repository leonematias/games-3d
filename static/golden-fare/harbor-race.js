// Distances follow a continuous loop of straight streets and tangent arcs.
import {cabSpecs} from './cab-specs.js';
import {cityLoops} from './heights-races.js';
import {newCab} from './driving.js';

const radius=15,quarter=Math.PI/2;
export const rivals=[
  {name:'Rio',model:'ion',paint:'#31dfbc',lane:2.6,pace:1},
  {name:'Luna',model:'vxr',paint:'#ac6aff',lane:-2.6,pace:.94},
  {name:'Jett',model:'gt',paint:'#ff6634',lane:0,pace:.89}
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
    points:[[76,-432],[144,-432],[144,-576],[-144,-576],[-144,-360],[68,-360],[68,-72],[-144,-72],[-144,144],[76,144]]}),
  ...cityLoops,
  circuit({id:'backlot',name:'Backlot Grand Prix',laps:2,prizes:[105,62,40,20],color:'#ffc36c',
    brief:'Sweep around the soundstages and dive through Costume Lane.',start:[-504,31],
    points:[[-504,-72],[-288,-72],[-288,72],[-360,72],[-360,0],[-432,0],[-432,72],[-504,72]]}),
  circuit({id:'causeway',name:'Premiere Run',laps:1,prizes:[120,72,45,25],color:'#ff98aa',
    brief:'Cross Lantern Causeway twice and chase the field around Harbor.',start:[-432,37],
    points:[[-432,-1.6],[-144,-1.6],[-144,-72],[-72,-72],[-72,72],[-144,72],[-144,1.6],[-288,1.6],[-288,72],[-432,72]]})
];
// Keep records earned on the original course.
export const recordKey=(course,model)=>'golden-fare.circuit.'+(course.id==='harbor'?'':course.id+'.')+model;
// Sample each driver's own line in metres. Work backwards from corner
// speeds so linked bends and downhill braking zones form one speed plan.
function racingLine(course,driver,spec){
  const count=Math.ceil(course.lapLength/3),spacing=course.lapLength/count;
  const laneAt=d=>{
    if(!course.heights)return driver.lane;
    if(!driver.lane&&!course.cityLoop)return Math.min(3.35,Math.max(0,d*.035));
    const rampOffset=course.ramp&&driver.lane<0?Math.max(0,1-Math.abs(d-course.jumpAt)/65):0;
    return driver.lane+rampOffset;
  };
  const point=d=>course.courseAt(d,laneAt(d));
  const cruise=(32.4+(spec.topMph-100)*.16)*driver.pace;
  const grip=(8.4+.55*(spec.cornerGrip-12))*driver.pace;
  const braking=(8.6+2.5*(spec.brakeScale-1))*driver.pace;
  const limits=new Float64Array(count),scale=new Float64Array(count),grade=new Float64Array(count);
  for(let i=0;i<count;i++){
    const d=i*spacing,a=point(d-spacing),b=point(d+spacing);
    const ds=Math.hypot(b.x-a.x,b.z-a.z);
    const angle=b.yaw-a.yaw,curve=Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))/Math.max(.5,ds);
    limits[i]=Math.min(cruise,Math.sqrt(grip/Math.max(.0001,curve)));
    scale[i]=Math.max(.65,ds/(2*spacing));
    grade[i]=9.81*((b.y??0)-(a.y??0))/Math.max(.5,ds);
  }
  for(let n=2*count-1;n>=0;n--){
    const i=n%count,next=limits[(i+1)%count];
    limits[i]=Math.min(limits[i],Math.sqrt(next*next+2*(braking+grade[i])*spacing*scale[i]));
  }
  return {point,limits,scale,grade,spacing,braking};
}
export function newRace(model,course=circuits[0]){
  return {model,course,clock:-3,gate:0,lap:1,distance:-10,off:false,place:4,done:false,
    cars:rivals.map((r,i)=>{
      const distance=[-1,-2,-7][i];
      return {...newCab(),...r,distance,line:racingLine(course,r,cabSpecs(model)),...course.courseAt(distance,r.lane)};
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
// Leave space for a slower cab on the same line. On a clear straight, a
// rival can pull out into a free lane. Hold that lane while alongside.
function trafficTarget(car,cab,cars,course,target,dt){
  const dx=cab.x-car.x,dz=cab.z-car.z,fx=Math.sin(car.yaw),fz=-Math.cos(car.yaw);
  const along=dx*fx+dz*fz,side=dx*-fz+dz*fx;
  const nearby=Math.abs((cab.y??0)-car.y)<2.5&&along>-6&&along<32&&Math.abs(side)<7;
  let offset=car.passOffset??0,desired=0;
  if(nearby){
    desired=offset;
    const line=car.line.point(car.distance+40);
    const openStraight=Math.cos(line.yaw-car.yaw)>.985&&!course.heights&&
      !(car.z < -136 && car.z > -296);
    if(along>3&&Math.abs(side)<2.5&&openStraight){
      for(const lane of [-5.4,5.4]){
        const shift=lane-car.lane-offset;
        if(Math.abs(shift-side)<2.9||shift*side>0)continue;
        const free=cars.every(other=>{
          if(other===car||other.finished||Math.abs(other.distance-car.distance)>22)return true;
          const lateral=(other.x-car.x)*-fz+(other.z-car.z)*fx;
          return lateral<Math.min(0,shift)-2.4||lateral>Math.max(0,shift)+2.4;
        });
        if(free){desired=lane-car.lane;break;}
      }
    }
    if(along>0&&Math.abs(side)<2.35){
      const leadSpeed=Math.max(0,cab.vx*fx+cab.vz*fz);
      target=Math.min(target,leadSpeed+Math.max(0,along-5.8)*.85);
    }
  }
  car.passOffset=offset+Math.max(-2.3*dt,Math.min(2.3*dt,desired-offset));
  return target;
}
export function moveRivals(r,dt,cab){
  const {wrap,finish}=r.course;
  const power=1+(cabSpecs(r.model).engineScale-1)*.42;
  for(const c of r.cars){
    if(c.finished||c===r.victim)continue;
    const {point,limits,scale,grade,spacing,braking}=c.line;
    const sample=wrap(c.distance)/spacing,i=Math.min(limits.length-1,Math.floor(sample));
    const next=limits[(i+1)%limits.length];
    const planned=limits[i]+(next-limits[i])*(sample-i);
    const gap=r.distance-c.distance;
    const pace=1+Math.max(-.055,Math.min(.095,gap/1000));
    const oldOffset=c.passOffset??0;
    let target=planned*pace;
    if(cab)target=trafficTarget(c,cab,r.cars,r.course,target,dt);
    const acceleration=(8.0*power*c.pace/(1+c.speed*.016))-grade[i];
    const last=point(c.distance);
    c.speed=Math.max(0,c.speed+Math.max(-(braking+grade[i])*dt,Math.min(acceleration*dt,target-c.speed)));
    c.distance+=dt*c.speed/scale[i];
    const p=point(c.distance),decay=Math.exp(-dt*2);
    last.x+=oldOffset*Math.cos(last.yaw);last.z+=oldOffset*Math.sin(last.yaw);
    p.x+=(c.passOffset??0)*Math.cos(p.yaw);p.z+=(c.passOffset??0)*Math.sin(p.yaw);
    c.vx=(p.x-last.x)/dt;c.vz=(p.z-last.z)/dt;
    c.x=p.x+(c.x-last.x)*decay;c.z=p.z+(c.z-last.z)*decay;c.yaw=p.yaw;c.y=p.y||0;c.spin=0;
    if(c.distance>=finish)c.finished=r.clock;
  }
}
export function raceGuide(r){
  if(r.off)return ['↶','Rejoin course'];
  const {corners,lapLength:length,laps}=r.course;
  const d=r.distance-(r.lap-1)*length;
  const corner=corners.find(k=>(k.exit??k.at+6)>=d);
  if(!corner)return ['⚑',(r.lap===laps?'Finish':'Lap 2')+' · '+Math.ceil(Math.max(0,length-d))+' m'];
  if(corner.entry!==undefined){
    const right=corner.turn>0,label=(corner.hairpin?'Hairpin ':'')+(right?'Right':'Left');
    return [right?'↱':'↰',label+(corner.entry>d?' · '+Math.ceil(corner.entry-d)+' m':'')];
  }
  return [corner.turn>0?'↱':'↰',(corner.turn>0?'Right':'Left')+' · '+Math.ceil(Math.max(0,corner.at-d))+' m'];
}
export function raceTime(seconds){
  const t=Math.floor(Math.max(0,seconds)*10);
  return Math.floor(t/600)+':'+String(Math.floor(t/10)%60).padStart(2,'0')+'.'+t%10;
}
