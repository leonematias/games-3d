// Distances from the departure dock, in the same frame as the managed ramps.
import * as T from 'three';
import {road} from './interchange.js';

export const jobs={
  photo:{title:'Window Seat',pay:85,tip:25,
    brief:'Take Nico down the local ramps. Line up two skyline photos. All three earn a $25 tip.'},
  rescue:{title:'Lift Rescue',pay:120,tip:20,
    brief:'Reach Northline by express, meet Bea on foot and hover at two relays on the climb. $20 extra for reaching her dock within 25 s.'}
};

// Midpoints of the three descents, then the two flat stretches on the return.
const frames=[
  {d:225,level:8,x:-1.5,y:0,key:'KeyA',hold:'Left · A',touch:'◀'},
  {d:415,level:6,x:0,y:1.4,key:'KeyE',hold:'Rise · E',touch:'Trim ↑'},
  {d:635,level:4,x:1.5,y:0,key:'KeyD',hold:'Right · D',touch:'▶'}
];
const relays=[{start:340,end:410,level:5},{start:560,end:600,level:7}];
const aligned=(j,f)=>Math.hypot(j.offset-f.x,j.trim-f.y)<.78;
const inBay=(j,b)=>j.d>=b.start&&j.d<=b.end;
const resetSeconds=1;
export function jobStage(run,port){
  if(run.id==='photo')return 'NICO  /  '+run.passed+' OF 3 PHOTOS';
  if(port)return 'BEA  /  '+run.passed+' OF 2 RELAYS';
  const time=25-Math.max(0,run.clock);
  return 'NORTHLINE  /  '+(time>=0?'$20 TIP  '+time.toFixed(1)+' s':'PICK UP BEA');
}

// A picture is taken once at the frame plane. A relay needs one continuous
// stationary interval. Neither objective can be met on a bypass loop.
export function checkJob(run,sh,dt,note,cue){
  const j=sh.junction;
  if(!j?.committed||!j.working)return;
  if(run.id==='photo'){
    const f=frames[run.shot];
    if(j.d<f.d)return;
    run.shot++;
    const hit=aligned(j,f);
    if(hit){
      run.passed++;run.pendingPhoto=f.level;
      note('L'+f.level+' captured · '+run.passed+'/3');cue(930);
    }else{
      run.missed=f.level;note('L'+f.level+' missed');cue(150);
    }
    if(run.shot-run.passed>1){
      j.working=false;
      return 'Not enough photos';
    }
    if(run.shot===frames.length){
      j.working=false;
      if(run.passed===frames.length)run.bonus=run.tip;
    }
  }else{
    const bay=relays[run.passed];
    if(j.d>bay.end)return 'Missed the L'+bay.level+' relay';
    run.hold=inBay(j,bay)&&sh.speed<1&&Math.abs(sh.vy)<1?run.hold+dt:0;
    if(run.hold>=resetSeconds){
      run.passed++;run.hold=0;
      note('L'+bay.level+' online · '+run.passed+'/2');cue(815);
      if(run.passed===relays.length)j.working=false;
    }
  }
}

export function jobPrompt(run,sh){
  const j=sh.junction,stage=jobStage(run,j.port);
  if(run.id==='photo'){
    const f=frames[run.shot],left=Math.ceil(f.d-j.d);
    const command=matchMedia('(pointer:coarse)').matches?f.touch:f.hold;
    return [stage,'L'+f.level+' · Hold '+command,
      (aligned(j,f)?'In frame · hold steady':'Keep thrust on')+' · '+left+' m'];
  }
  const bay=relays[run.passed],distance=Math.ceil(bay.start-j.d);
  const title='L'+bay.level+' relay';
  if(distance>0)return [stage,title+' · '+distance+' m',
    distance<55?'Get ready to brake on gold.':'Hold thrust. Stop inside the gold strip.'];
  if(sh.speed>=1)return [stage,'Brake now!','Hold Space or Brake. '+Math.ceil(bay.end-j.d)+' m of strip left.'];
  return [stage,title+' · '+Math.floor(100*run.hold/resetSeconds)+'%','Stay still until Bea restores the relay.'];
}

// The cab can hide a distant target on a steep grade. Repeat its state in
// the job card and on the matching touch control, including on small screens.
export function jobInstruments(panel){
  const controls=[...document.querySelectorAll('[data-key]')];
  let selected;
  return (run,sh)=>{
    const j=sh?.junction;
    const visible=j?.working&&j.committed;
    panel.hidden=!visible;
    let key;
    if(visible){
      const photo=run.id==='photo',points=photo?frames:relays;
      const index=photo?run.shot:run.passed;
      const target=points[index];
      key=photo?target.key:inBay(j,target)?'Space':null;
      const focus=photo?aligned(j,target):run.hold>0;
      for(const [i,cell] of [...panel.children].entries()){
        const point=points[i];
        cell.hidden=!point;
        if(!point)continue;
        const missed=run.missed===point.level;
        const status=i<index?(missed?'miss':'done'):i===index?(focus?'locked':'target'):'';
        cell.dataset.status=status;
        cell.textContent='L'+point.level+(i<index?(missed?' ×':' ✓'):photo?' '+['←','↑','→'][i]:'');
      }
      const progress=photo?1-(target.d-j.d)/100:run.hold/resetSeconds;
      panel.style.setProperty('--progress',T.MathUtils.clamp(progress,0,1)*100+'%');
    }
    if(key!==selected){
      selected=key;
      for(const button of controls)button.classList.toggle('aim',!!key&&key===button.dataset.key);
    }
  };
}

// Take a small print from the rendered cab view, without copying any DOM HUD.
export function printPhoto(run,canvas){
  if(!run?.pendingPhoto)return;
  const print=document.createElement('canvas');
  print.width=288;print.height=162;
  const w=canvas.width,h=canvas.height,scale=Math.min(w/288,h/162);
  print.getContext('2d').drawImage(canvas,(w-288*scale)/2,(h-162*scale)/2,
    288*scale,162*scale,0,0,288,162);
  print.setAttribute('aria-label','Level '+run.pendingPhoto);
  run.photos.push(print);run.pendingPhoto=null;
}

// Each target is one instanced draw. The scanner follows the actual grade,
// and the relay lights mark the full braking distance on the flat ledge.
export function jobLights(scene){
  const lamps=new T.MeshBasicMaterial({color:0xffb632});
  const bars=new T.InstancedMesh(new T.BoxGeometry(),lamps,24);
  bars.frustumCulled=false;scene.add(bars);
  const matrix=new T.Matrix4(),center=new T.Vector3();
  function bar(x,y,z,w,h,l){
    matrix.makeScale(w,h,l).setPosition(x,y,z);
    bars.setMatrixAt(bars.count++,matrix);
  }
  return (run,sh)=>{
    const j=sh?.junction;
    bars.visible=!!(j?.committed&&j.working);
    if(!bars.visible)return;
    bars.count=0;
    if(run.id==='photo'){
      const f=frames[run.shot];
      road(0,'local',f.d,center);
      bars.position.copy(center);bars.position.x+=f.x;bars.position.y+=f.y+.47;
      lamps.color.set(aligned(j,f)?0x58ffcf:0xffb632);
      // Face the approaching taxi on a 0.717 grade.
      bars.rotation.x=-Math.atan(86/120);
      for(const x of [-1,1])for(const y of [-1,1]){
        bar(x*3.8,y*2,0,.25,1.9,.23);
        bar(x*2.85,y*2.85,0,2.15,.25,.23);
      }
    }else{
      const b=relays[run.passed],length=b.end-b.start;
      road(1,'local',b.start,center);
      bars.position.copy(center);bars.rotation.x=0;
      lamps.color.set(run.hold>0?0x58ffcf:0xffb632);
      for(const x of [-1,1]){
        bar(x*3.25,-1.22,length/2,.32,.26,length);
        for(let i=0;i<=6;i++){
          const z=i*length/6;
          bar(x*3.25,.57,z,.26,3.6,.26);
          if(!i||i===6)bar(x*2.35,2.36,z,2,.22,.26);
        }
      }
      for(const z of [0,length])bar(0,-1.2,z,6.5,.2,.7);
    }
    bars.instanceMatrix.needsUpdate=true;
  };
}
