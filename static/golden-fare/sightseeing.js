import {studioGround} from './lantern-key.js';
import {inHeights,project,roadHeight} from './heights-road.js';
import {onSidewalk,streetAt,districtZ,clamp} from './streets.js';
import {solidsInBounds,streetSolids} from './traffic-space.js';

const surveys=new WeakMap(),cell=(x,z)=>Math.floor(x/12)*256+Math.floor(z/12);
// Record structural steps and walls before instance batches are culled.
// The vertical interval lets the walker pass beneath an upper floor.
export function walkStructure(scene,x,y,z,w,h,d,yaw=0,round=false){
  if(h<.1||Math.min(w,d)<.085||y+h/2<-.99)return;
  let cells=surveys.get(scene);
  if(!cells)surveys.set(scene,cells=new Map());
  const c=Math.cos(yaw),s=Math.sin(yaw),a=(Math.abs(c)*w+Math.abs(s)*d)/2+.23,
    b=(Math.abs(c)*d+Math.abs(s)*w)/2+.23;
  const shape={x,z,c,s,w:w/2,d:d/2,bottom:y-h/2,top:y+h/2,round};
  for(let i=Math.floor((x-a)/12);i<=Math.floor((x+a)/12);i++)
    for(let j=Math.floor((z-b)/12);j<=Math.floor((z+b)/12);j++){
      const k=i*256+j;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(shape);
    }
  return shape;
}

function shapes(scene,world,x,z){
  const k=cell(x,z),fixed=surveys.get(scene)?.get(k)??[];
  const extra=surveys.get(world.walkOverlay)?.get(k);
  return extra?fixed.concat(extra.filter(s=>!s.open)):fixed;
}

export function walkFloor(scene,world,heights,x,z,y){
  const hill=inHeights(x,z);
  let floor=-Infinity;
  if(hill){
    if(!world.heightsOpen&&Math.abs(x-144)<7.7&&Math.min(Math.abs(z+154),Math.abs(z+278))<.38)return null;
    const p=project(x,z,y);
    if(p&&p.dist<10.55)floor=roadHeight(x,z,y)+(p.dist>7.4?.18:0);
    else if(x>=202&&x<674&&z>=-510&&z<=98)floor=heights.ground(x,z);
  }else{
    const studio=x< -150?studioGround(x,z):null;
    if(studio!==null)floor=studio;
    else if(Math.abs(x)<154&&Math.abs(z-districtZ(z))<=154)floor=onSidewalk(x,z)?.235:0;
    else if(Math.abs(x-72)<10&&z<-153&&z>-279)floor=0;
    else if(z< -585&&z> -681&&x> -185&&x<188||x>=154&&x<194&&z< -355&&z> -561)floor=-.12;
    // The dock's sloping gangway is a beam, not a horizontal step.
    if(x>=197.95&&x<=203.35&&Math.abs(z+431)<.78)floor=.11-(x-197.95)/6;
    if(y<2)for(const b of solidsInBounds(world.solids,x-.24,z-.24,x+.24,z+.24)){
      if(Math.abs(x-b.x)<(b.w/2||b.postRadius)+.18&&Math.abs(z-b.z)<(b.d/2||b.postRadius)+.18)return null;
    }
  }
  for(const q of shapes(scene,world,x,z)){
    if(q.bottom>y+1.72||q.top<y-1)continue;
    const dx=x-q.x,dz=z-q.z,pad=q.top>y+.5?.17:0;
    const u=Math.abs(dx*q.c-dz*q.s)/(q.w+pad),v=Math.abs(dz*q.c+dx*q.s)/(q.d+pad);
    if(u>1||v>1||q.round&&u*u+v*v>1)continue;
    if(q.top>y+.5)return null;
    floor=Math.max(floor,q.top);
  }
  return floor> -1.55&&floor<=y+.5&&floor>=y-.98?floor:null;
}

// Sweep from the driver's shoulders to the lens. Use the same height-aware
// structural survey as the feet so a bridge deck doesn't hide its underpass.
export function followDriver(scene,world,heights,cars,p,dt){
  const solids=streetSolids(world.solids,p.x,p.z,5);
  const nearby=cars.filter(c=>!c.gone&&Math.abs(c.x-p.x)<11&&Math.abs(c.z-p.z)<11);
  function blocked(x,y,z){
    if(inHeights(x,z)){
      const road=project(x,z,p.y);
      const floor=road?.dist<10.55?road.y:heights.ground(x,z);
      if(y<floor+.29)return true;
    }else if(y<.42&&p.y>=0)return true;
    for(const q of shapes(scene,world,x,z)){
      if(y<q.bottom-.15||y>q.top+.15)continue;
      const dx=x-q.x,dz=z-q.z;
      const u=Math.abs(dx*q.c-dz*q.s)/(q.w+.15),v=Math.abs(dz*q.c+dx*q.s)/(q.d+.15);
      if(u<=1&&v<=1&&(!q.round||u*u+v*v<=1))return true;
    }
    for(const b of solids){
      if(b.kind==='building'&&Math.abs(x-b.x)<b.w/2+.15&&Math.abs(z-b.z)<b.d/2+.15)return true;
    }
    for(const car of nearby){
      const dx=x-car.x,dz=z-car.z,c=Math.cos(car.yaw),s=Math.sin(car.yaw);
      const h=y-(car.y||0);
      if(h<-.15||h>(car.line||car.style===8?3.45:2.05))continue;
      if(Math.abs(dx*c+dz*s)<(car.line?1.44:1.19)&&Math.abs(dz*c-dx*s)<(car.line?6.24:car.style===8?3.24:2.52))return true;
    }
    return false;
  }
  const radius=3.55,y0=p.eye+1.22,s=Math.sin(p.yaw),c=Math.cos(p.yaw);
  const tilt=clamp(.21+(p.petView??0)*.18-p.pitch,-.20,1.5);
  const ease=dt?1-Math.exp(-9*dt):1;
  let shoulder=.12+(p.petView??0)*.23;
  function boom(angle,offset=shoulder){
    const flat=Math.cos(angle),dx=flat*(offset*c-s),dz=flat*(offset*s+c),dy=Math.sin(angle);
    let reach=radius;
    for(let i=1;i<=24;i++){
      const d=i*radius/24;
      if(blocked(p.x+d*dx,y0+d*dy,p.z+d*dz)){reach=Math.max(.03,d-radius/24);break;}
    }
    return {dx,dy,dz,angle,reach};
  }
  let best=boom(tilt);
  // Tuck in the shoulder when walking parallel to a wall.
  if(best.reach<radius){
    const centered=boom(tilt,0);
    if(centered.reach>best.reach+.3){shoulder=0;best=centered;}
  }
  if(p.shoulder<shoulder){
    const offset=p.shoulder+(shoulder-p.shoulder)*ease,sliding=boom(tilt,offset);
    if(sliding.reach>=best.reach){shoulder=offset;best=sliding;}
  }
  p.shoulder=shoulder;
  // When backed against a wall, look down from above instead of entering
  // the character. Retract immediately and ease back out into open space.
  for(let a=tilt;best.reach<1.8&&a<Math.PI/2;){
    a=Math.min(a+.21,Math.PI/2);
    const raised=boom(a);
    if(raised.reach>best.reach)best=raised;
  }
  const extra=best.angle-tilt;
  if(p.raise>extra){
    const eased=boom(Math.min(Math.PI/2,tilt+p.raise+(extra-p.raise)*ease));
    if(eased.reach>=1.8)best=eased;
  }
  p.raise=best.angle-tilt;
  const old=p.reach??radius;
  p.reach=Math.min(best.reach,old+(best.reach-old)*ease);
  // At steep upward angles, keep the lens above ground and tilt it skyward.
  return {x:p.x+p.reach*best.dx,y:y0+p.reach*best.dy,z:p.z+p.reach*best.dz,
    pitch:-best.angle+Math.max(0,p.pitch-.41)*Math.max(0,1-2*p.raise)};
}

// Only actual travel advances a stride. At arcade speeds cap the cycle
// rate (two steps per cycle) so each footfall remains visible.
export function advanceStride(p,travel,dt,sprint){
  if(dt<=0)return;
  const moving=travel>.0001;
  p.gait=clamp(p.gait+(moving?1:-1)*dt/.12,0,1);
  if(!moving){
    if(!p.gait)p.stride=p.runBlend=0;
    return;
  }
  const speed=travel/dt;
  const target=sprint?clamp((speed-2)/3,0,1):0;
  p.runBlend+=clamp(target-p.runBlend,-dt/.16,dt/.16);
  const cycles=Math.min(speed/(1.76+1.37*p.runBlend),1.35+.9*p.runBlend);
  p.stride=(p.stride+cycles*dt)%1;
}

export function sightseeing(scene,view,camera,keys,$){
  let interior,guest,ground,follow,job,drag,stick,side=0,ahead=0;
  const pad=$('walk-pad'),dot=pad.firstElementChild,run=$('walk-run');
  let runPointer=null;
  run.onpointerdown=e=>{run.setPointerCapture(e.pointerId);runPointer=e.pointerId;};
  run.onlostpointercapture=e=>{if(runPointer===e.pointerId)runPointer=null;};
  function release(){
    drag=stick=runPointer=null;side=ahead=0;dot.style.transform='';
  }
  window.addEventListener('blur',release);
  function point(e){
    const rect=pad.getBoundingClientRect(),r=rect.width*.35;
    side=(e.clientX-rect.left-rect.width/2)/r;ahead=(rect.top+rect.height/2-e.clientY)/r;
    const norm=Math.max(1,Math.hypot(side,ahead));side/=norm;ahead/=norm;
    dot.style.transform='translate('+r*side+'px,'+(-r*ahead)+'px)';
  }
  pad.onpointerdown=e=>{stick=e.pointerId;pad.setPointerCapture(stick);point(e);};
  pad.onpointermove=e=>{if(e.pointerId===stick)point(e);};
  pad.onlostpointercapture=()=>{side=ahead=0;stick=null;dot.style.transform='';};
  function look(dx,dy){
    guest.yaw+=dx*.0038;guest.pitch=clamp(guest.pitch-dy*.0038,-1.49,1.49);
  }
  view.addEventListener('pointerdown',e=>{
    if(guest&&e.pointerType==='touch'){
      drag={id:e.pointerId,x:e.clientX,y:e.clientY};view.setPointerCapture(e.pointerId);
    }
  });
  view.addEventListener('pointermove',e=>{
    if(guest&&drag?.id===e.pointerId){
      look(drag.x-e.clientX,drag.y-e.clientY);drag.x=e.clientX;drag.y=e.clientY;
    }
  });
  view.addEventListener('lostpointercapture',()=>drag=null);
  const input=(...codes)=>Number(codes.some(code=>keys.has(code)));
  return {
    get guest(){return guest;},
    setInterior(level){interior=level;release();},
    floor(x,z,y){return interior?interior.floor(x,z):ground(x,z,y);},
    enter(cab,world,heights,cars,task=null,saved=null){
      job=task;
      // Place the driver beside either door, then try the bumpers in a tight space.
      ground=(x,z,y)=>{
        if(job?.m.zone)return job.floor(x,z);
        if(job?.m.inside){
          const b=job.m.inside;
          return x>b.x-4.3&&x<b.x+2.5&&Math.abs(z-b.z)<.25?.52:null;
        }
        for(const car of cars){
          if(car.gone)continue;
          const dx=x-car.x,dz=z-car.z;
          if(Math.abs(dx)>7||Math.abs(dz)>7||Math.abs((car.y||0)-y)>2)continue;
          const c=Math.cos(car.yaw),s=Math.sin(car.yaw);
          if(Math.abs(dx*c+dz*s)<(car.line?1.45:1.22)&&Math.abs(dz*c-dx*s)<(car.line?6.25:car.style===8?3.25:2.54))return null;
        }
        const dock=job?.pier?.(x,z);
        if(dock!=null)return Math.abs(y-dock)<.52?dock:null;
        return walkFloor(scene,world,heights,x,z,y);
      };
      const c=Math.cos(cab.yaw),s=Math.sin(cab.yaw);
      if(saved)guest=saved;
      else for(const [dx,dz] of [[-1.52,0],[1.52,0],[0,2.96],[0,-2.96],[-2.5,-2],[2.5,2]]){
        const x=cab.x+dx*c-dz*s,z=cab.z+dx*s+dz*c,y=ground(x,z,cab.y);
        if(y!==null){guest={sightseeing:true,x,z,y,yaw:cab.yaw,pitch:0,eye:y,age:0,speed:0,facing:0,gait:0,runBlend:0,stride:0};break;}
      }
      if(!guest)return false;
      follow=(p,dt)=>followDriver(scene,world,heights,cars,p,dt);
      document.body.classList.add('walking');view.setAttribute('aria-label','Third-person view of your driver on foot');
      return true;
    },
    exit(){
      release();guest=ground=follow=job=null;
      document.body.classList.remove('walking');view.setAttribute('aria-label','Third-person view of your taxi on the streets of San Paloma');
    },
    draw(dt){
      const p=guest;
      p.age+=dt;
      const turn=input('ArrowRight')-input('ArrowLeft');
      // Short taps make small corrections. Holding a turn reaches 120°/s.
      p.turnTime=turn&&turn===p.turn?p.turnTime+dt:0;p.turn=turn;
      p.yaw+=turn*dt*(.85+1.25*Math.min(1,p.turnTime/.22));
      p.pitch=input('Home')?0:clamp(p.pitch+dt*(input('PageUp')-input('PageDown')),-1.49,1.49);
      const f=ahead+input('ArrowUp')-input('ArrowDown'),r=side;
      const sprint=runPointer!==null||input('ShiftLeft','ShiftRight');
      const inside=job?.m.inside;
      if(job?.m.scenic&&(f||r||turn))job.m.scenic=false;
      if(inside){p.yaw=-Math.PI/2;p.pitch=0;}
      const pace=(interior?(sprint?7.2:3.35):job?job.pace(p,sprint):sprint?45:15)*dt/Math.max(1,Math.hypot(f,r));
      const dx=pace*(r*Math.cos(p.yaw)+f*Math.sin(p.yaw)),dz=pace*(r*Math.sin(p.yaw)-f*Math.cos(p.yaw));
      function move(x,z){
        const y=interior?interior.floor(x,z):ground(x,z,p.y);
        if(y===null)return false;
        p.x=x;p.z=z;p.y=y;return true;
      }
      const x0=p.x,z0=p.z;
      const steps=Math.ceil(Math.hypot(dx,dz)/.13);
      for(let i=0;i<steps;i++){
        const x=p.x+dx/steps,z=p.z+dz/steps;
        if(!move(x,z)){move(x,p.z);move(p.x,z);}
      }
      const travel=Math.hypot(p.x-x0,p.z-z0),ease=1-Math.exp(-18*dt);
      if(travel>.0001){
        const target=Math.atan2(p.x-x0,z0-p.z)-p.yaw-p.facing;
        p.facing+=Math.atan2(Math.sin(target),Math.cos(target))*ease;
      }
      if(dt)p.sprinting=sprint&&travel>.001;
      advanceStride(p,travel,dt,sprint);
      p.eye=clamp(p.eye+(p.y-p.eye)*ease,p.y-.12,p.y+.12);
      if(job?.m.dog){
        const dog=job.m.dog,close=clamp((9-Math.hypot(p.x-dog.x,p.z-dog.z))/4,0,1);
        p.petView=close*Math.min(1,camera.aspect);
      }
      const lens=interior?interior.camera(p,camera.aspect):job?.m.zone?job.camera(p):inside?{x:p.x+2.42,y:2.33,z:inside.z+.09,pitch:-.28}:follow(p,dt);
      camera.position.set(lens.x,lens.y,lens.z);camera.rotation.set(lens.pitch,-(lens.yaw??p.yaw),0,'YXZ');
      camera.fov=lens.fov??(inside||job?.m.zone?63:56);camera.updateProjectionMatrix();camera.updateMatrixWorld();
      const name=interior?interior.site.name:streetAt(p.x,p.z);
      if($('walk-street').textContent!==name)$('walk-street').textContent=name;
    }
  };
}
