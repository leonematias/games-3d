import {inHeights,project,roadHeight} from './heights-road.js';
import {onSidewalk,streetAt,districtZ,clamp} from './streets.js';
import {solidsInBounds} from './traffic-space.js';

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
    if(Math.abs(x)<154&&Math.abs(z-districtZ(z))<=154)floor=onSidewalk(x,z)?.235:0;
    else if(Math.abs(x-72)<10&&z<-153&&z>-279)floor=0;
    else if(z< -585&&z> -681&&x> -185&&x<188||x>=154&&x<194&&z< -355&&z> -561)floor=-.12;
    // The dock's sloping gangway is a beam, not a horizontal step.
    if(x>=197.95&&x<=203.35&&Math.abs(z+431)<.78)floor=.11-(x-197.95)/6;
    if(y<2)for(const b of solidsInBounds(world.solids,x-.24,z-.24,x+.24,z+.24)){
      if(Math.abs(x-b.x)<(b.w/2||b.postRadius)+.18&&Math.abs(z-b.z)<(b.d/2||b.postRadius)+.18)return null;
    }
  }
  for(const q of surveys.get(scene)?.get(cell(x,z))??[]){
    if(q.bottom>y+1.72||q.top<y-1)continue;
    const dx=x-q.x,dz=z-q.z,pad=q.top>y+.5?.17:0;
    const u=Math.abs(dx*q.c-dz*q.s)/(q.w+pad),v=Math.abs(dz*q.c+dx*q.s)/(q.d+pad);
    if(u>1||v>1||q.round&&u*u+v*v>1)continue;
    if(q.top>y+.5)return null;
    floor=Math.max(floor,q.top);
  }
  return floor> -1.55&&floor<=y+.5&&floor>=y-.98?floor:null;
}

export function sightseeing(scene,view,camera,keys,$){
  let guest,ground,drag,stick,side=0,ahead=0;
  const pad=$('walk-pad'),dot=pad.firstElementChild;
  function release(){
    drag=stick=null;side=ahead=0;dot.style.transform='';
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
    enter(cab,world,heights,cars){
      // Park the camera beside either door, then try the bumpers in a tight space.
      ground=(x,z,y)=>{
        for(const car of cars){
          const dx=x-car.x,dz=z-car.z;
          if(Math.abs(dx)>7||Math.abs(dz)>7||Math.abs((car.y||0)-y)>2)continue;
          const c=Math.cos(car.yaw),s=Math.sin(car.yaw);
          if(Math.abs(dx*c+dz*s)<(car.line?1.45:1.22)&&Math.abs(dz*c-dx*s)<(car.line?6.25:car.style===8?3.25:2.54))return null;
        }
        return walkFloor(scene,world,heights,x,z,y);
      };
      const c=Math.cos(cab.yaw),s=Math.sin(cab.yaw);
      for(const [dx,dz] of [[-1.52,0],[1.52,0],[0,2.96],[0,-2.96],[-2.5,-2],[2.5,2]]){
        const x=cab.x+dx*c-dz*s,z=cab.z+dx*s+dz*c,y=ground(x,z,cab.y);
        if(y!==null){guest={sightseeing:true,x,z,y,yaw:cab.yaw,pitch:0,eye:y,age:0,speed:0};break;}
      }
      if(!guest)return false;
      document.body.classList.add('walking');view.setAttribute('aria-label','First-person city view');
      return true;
    },
    exit(){
      release();guest=null;ground=null;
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
      const pace=15*(input('ShiftLeft','ShiftRight')?3:1)*dt/Math.max(1,Math.hypot(f,r));
      const dx=pace*(r*Math.cos(p.yaw)+f*Math.sin(p.yaw)),dz=pace*(r*Math.sin(p.yaw)-f*Math.cos(p.yaw));
      function move(x,z){
        const y=ground(x,z,p.y);
        if(y===null)return false;
        p.x=x;p.z=z;p.y=y;return true;
      }
      const steps=Math.ceil(Math.hypot(dx,dz)/.13);
      for(let i=0;i<steps;i++){
        const x=p.x+dx/steps,z=p.z+dz/steps;
        if(!move(x,z)){move(x,p.z);move(p.x,z);}
      }
      p.eye+=(p.y-p.eye)*(1-Math.exp(-18*dt));
      camera.position.set(p.x,p.eye+1.61,p.z);camera.rotation.set(p.pitch,-p.yaw,0,'YXZ');
      camera.fov=64;camera.updateProjectionMatrix();camera.updateMatrixWorld();
      const name=streetAt(p.x,p.z);
      if($('walk-street').textContent!==name)$('walk-street').textContent=name;
    }
  };
}
