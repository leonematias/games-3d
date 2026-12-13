import {ascent,avenue,flowers,terrace,circle,descent,jump,measure,sample,survey,turn} from './heights-road.js';

// Round each right-angle grid junction with a 15 m racing line. Keep the
// junction and approach heading for the signs on the outside of each turn.
function grid(coords,boards){
  const path=[{x:coords[0][0],z:coords[0][1],y:0}];
  function straight(x,z){
    const p=path.at(-1),n=Math.ceil(Math.hypot(x-p.x,z-p.z)/2);
    for(let i=1;i<=n;i++)path.push({x:p.x+(x-p.x)*i/n,z:p.z+(z-p.z)*i/n,y:0});
  }
  for(let i=1;i<coords.length-1;i++){
    const [x,z]=coords[i],[ax,az]=coords[i-1],[bx,bz]=coords[i+1];
    const u=Math.sign(x-ax),v=Math.sign(z-az),s=Math.sign(bx-x),t=Math.sign(bz-z);
    boards.push({x,z,yaw:Math.atan2(u,-v),turn:u*t-v*s});
    straight(x-15*u,z-15*v);
    for(let j=1;j<=12;j++){
      const a=j*Math.PI/24,b=15*(Math.sin(a)-1),c=15*(1-Math.cos(a));
      path.push({x:x+u*b+s*c,z:z+v*b+t*c,y:0});
    }
  }
  straight(...coords.at(-1));
  return path;
}

// Both directions use the same surveyed grades, including the viaduct.
// Round the two junctions where the chosen roads meet at right angles.
const flowerPass=[...ascent.path.slice(0,-1),...flowers.path.slice(0,-1),
  ...circle.path.filter(p=>p.at<circle.length-16),...survey([[534,-132,62],[523,-128,62],[518,-116,62]]),
  ...descent.path.filter(p=>p.at>16)];
const cablePass=[...ascent.path.filter(p=>p.at<ascent.length-15),
  ...grid([[305,-221],[305,-206],[320,-206]],[]).map(p=>({...p,y:27})),
  ...avenue.path.filter(p=>p.at>15).slice(0,-1),...terrace.path.slice(0,-1),...descent.path];

// Treat a continuous hairpin as one instruction. Rivals brake at the entry
// and hold their corner speed until the exit, even on long downhill bends.
function bends(courseAt,length){
  const runs=[];
  for(let d=10;d<length;d+=2){
    const curve=turn(courseAt(d-7).yaw,courseAt(d+7).yaw);
    if(Math.abs(curve)<.19)continue;
    const dir=Math.sign(curve),prev=runs.at(-1);
    if(prev?.turn===dir&&d-prev.exit<16)prev.exit=d;
    else runs.push({turn:dir,entry:d,exit:d});
  }
  return runs.filter(k=>k.exit-k.entry>=10).map(k=>{
    const at=(k.entry+k.exit)/2;
    let angle=0,sharpest=0;
    for(let d=k.entry;d<k.exit;d+=2){
      angle+=Math.abs(turn(courseAt(d).yaw,courseAt(d+2).yaw));
      sharpest=Math.max(sharpest,Math.abs(turn(courseAt(d-7).yaw,courseAt(d+7).yaw))/14);
    }
    const speed=Math.min(21,Math.sqrt(6.6/sharpest));
    return {...courseAt(at),...k,at,speed,hairpin:angle>2.45};
  });
}

function hillCircuit(info,intro,pass,home,boards=[]){
  // measure mutates samples, so never pass the shared road survey directly.
  const loop=measure([...intro.slice(0,-1),...pass.slice(0,-1),...home].map(p=>({...p})));
  const length=loop.at(-1).at,wrap=d=>(d%length+length)%length,courseAt=(d,lane=0)=>sample(loop,wrap(d),lane);
  const ramp=sample(descent.path,(jump.from+jump.to)/2);
  const jumpAt=info.ramp?loop.find(p=>Math.hypot(p.x-ramp.x,p.z-ramp.z)<2).at:null;
  // Keep the original Cup's checkpoints and timing comparable to saved records.
  const corners=info.id==='heights'?[]:bends(courseAt,length);
  if(info.id==='heights')for(let d=12;d<length;d+=5){
    const a=courseAt(d-11),b=courseAt(d+11),bend=turn(a.yaw,b.yaw);
    if(Math.abs(bend)<.45||d-(corners.at(-1)?.at??-50)<38)continue;
    corners.push({...courseAt(d),at:d,turn:Math.sign(bend)});
  }
  const gates=corners.map(p=>p.exit===undefined?p.at+18:p.exit+5);
  // Mark the summit straight so a shortcut around the dome cannot count.
  if(pass===cablePass)gates.push(loop.find(p=>p.x===518&&Math.abs(p.z+169)<2).at);
  gates.sort((a,b)=>a-b);gates.push(length);
  const sections=gates.map((end,i)=>{
    const start=gates[i-1]??-14,n=Math.ceil((end-start)/2);
    return Array.from({length:n+1},(_,j)=>{const at=start+(end-start)*j/n;return {...courseAt(at),at};});
  });
  return {...info,heights:true,laps:1,jumpAt,boards,corners,gates,sections,wrap,courseAt,
    gateAt:i=>courseAt(gates[i]??0),lapLength:length,finish:length};
}
export const heightsCup=hillCircuit({
  id:'heights',name:'Heights Cup',brief:'Climb to the dome and race back over Meridian Bridge.',
  color:'#ff86ad',prizes:[115,70,50,30],ramp:true
},survey([[76,-320],[76,-342],[81,-355],[95,-360],[125,-360],[139,-355],[144,-341],[144,-288]]),
flowerPass,survey([[144,-144],[144,-90],[139,-77],[126,-72],[92,-72],[80,-77],[76,-91],[76,-320]]));

function cityLoop(info,out,pass,back){
  const boards=[];
  return hillCircuit({...info,cityLoop:true},grid(out,boards),pass,grid(back,boards),boards);
}
export const cityLoops=[
  cityLoop({id:'skyline',name:'Skyline Grand Prix',color:'#adf579',prizes:[130,80,55,35],ramp:true,
    brief:'Harbor to Downtown. Climb Cable Car Avenue in Paloma Heights, then dive down Cypress Drive.'},
    [[-144,56],[-144,-72],[72,-72],[72,-360],[-144,-360],[-144,-576],[144,-576],[144,-288]],
    cablePass,[[144,-144],[144,144],[-144,144],[-144,56]]),
  cityLoop({id:'switchback',name:'Switchback Rally',color:'#ff91b7',prizes:[145,90,60,40],
    brief:'Downtown to Harbor. Circle the Paloma Heights dome and tackle Flower Street’s downhill hairpins.'},
    [[-72,-345],[-72,-504],[72,-504],[72,0],[-72,0],[-72,144],[144,144],[144,-144]],
    flowerPass.slice().reverse(),[[144,-288],[144,-576],[-144,-576],[-144,-288],[-72,-288],[-72,-345]])
];
