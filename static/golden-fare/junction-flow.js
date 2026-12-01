import {BLOCK,lightState,onBridge} from './streets.js';
import {clearanceAllowance} from './vehicle-contacts.js';
import {blocksMovement} from './crossings.js';
export const nextCrossing=a=>a.dir>0?Math.ceil((a.position-.05)/BLOCK)*BLOCK:Math.floor((a.position+.05)/BLOCK)*BLOCK;
function paths(a,x,z){
  const corner=a.corners?.[a.nextCorner],next=a.corners?.[(a.nextCorner+1)%a.corners.length];
  const turns=!!corner&&corner.x===x&&corner.z===z;
  const fx=a.axis==='x'?a.dir:0,fz=a.axis==='z'?a.dir:0;
  const ex=turns&&a.axis==='z'?Math.sign(next.x-x):turns?0:fx;
  const ez=turns&&a.axis==='x'?Math.sign(next.z-z):turns?0:fz;
  return {ex,ez,left:fx*ez-fz*ex<0};
}
// A stopped taxi immediately ahead prevents this driver using the green.
function pinnedBehindCab(car,cab){
  if(!cab||Math.hypot(cab.vx,cab.vz)>.5)return false;
  const along=(cab[car.axis]-car[car.axis])*car.dir;
  const other=car.axis==='x'?'z':'x';
  return along>0&&along<7+clearanceAllowance(car)&&Math.abs(cab[other]-car[other])<1.85;
}
export function junctionFlow(){
  const admitted=new Set(),waiting=new WeakMap();
  function poll(cars,time,sites=[],cab){
    const crossings=new Map(),request=[];
    const bucket=(x,z)=>{
      const key=x+','+z;let b=crossings.get(key);
      if(!b){b=[];crossings.set(key,b);}return b;
    };
    for(const car of admitted){
      const p=car.permit;
      const dx=car.x-p.x,dz=car.z-p.z,out=dx*p.ex+dz*p.ez;
      if(out>12+clearanceAllowance(car)||(!p.entered&&time-p.since>3.7)||Math.max(Math.abs(dx),Math.abs(dz))>31){
        car.permit=null;admitted.delete(car);continue;
      }
      if(Math.max(Math.abs(dx),Math.abs(dz))<10.1||car.turn)p.entered=true;
      bucket(p.x,p.z).push(p);
    }
    for(const a of cars){
      if(a.turn||a.permit)continue;
      const cross=nextCrossing(a),gap=(cross-a.position)*a.dir;
      if(gap<0||gap>26)continue;
      // There is no junction or stop line halfway over the water.
      if(a.intercity&&a.axis==='z'&&onBridge(cross))continue;
      const x=a.axis==='z'?a.road:cross,z=a.axis==='z'?cross:a.road;
      const nearing=gap-clearanceAllowance(a);
      a.holdJunction=nearing>8.8&&nearing<26;
      if(nearing>17)continue;
      const route=paths(a,x,z),staffed=sites.some(s=>s.x===x&&s.z===z);
      let turnWait=0;
      if(staffed && route.left && a.holdJunction){
        let wait=waiting.get(a);
        if(!wait||wait.x!==x||wait.z!==z){wait={x,z,since:time};waiting.set(a,wait);}
        turnWait=time-wait.since;
      }
      if(lightState(x,z,a.axis,time)!=='green')continue;
      if(staffed&&route.left&&a.holdJunction&&pinnedBehindCab(a,cab))continue;
      request.push({a,x,z,gap,nearing,turnWait,...route});
    }
    // Drivers already in the box finish their turns. At staffed crossings a
    // waiting left turn can then get a gap before fresh opposing arrivals.
    request.sort((a,b)=>(b.turnWait>15?b.turnWait:0)-(a.turnWait>15?a.turnWait:0)||a.nearing-b.nearing);
    for(const {a,x,z,gap,ex,ez,left} of request){
      if(sites.some(s=>s.x===x&&s.z===z&&blocksMovement(s,a,ex,ez)))continue;
      const used=bucket(x,z);
      if(used.some(v=>v.axis!==a.axis||(v.dir!==a.dir&&(left||v.left))))continue;
      // Keep the box clear when the next block is already backed up.
      const laneX=x-ez*2.45,laneZ=z+ex*2.45,room=a.line?18.9:13.7+clearanceAllowance(a);
      if(cars.some(b=>{
        if(a===b||b.speed>2.2)return false;
        const dx=b.x-laneX,dz=b.z-laneZ,along=dx*ex+dz*ez;
        return along>2&&along<room+clearanceAllowance(b)&&Math.abs(dx*ez-dz*ex)<1.8;
      }))continue;
      waiting.delete(a);
      a.permit={x,z,ex,ez,left,axis:a.axis,dir:a.dir,since:time,entered:gap<11};
      a.holdJunction=false;admitted.add(a);used.push(a.permit);
    }
  }
  // A few vehicles are already beyond a stop bar when the city is created.
  // Reserve those occupied boxes before the first signal poll admits crossing traffic.
  function admitExisting(cars){
    for(const car of cars){
      const cross=nextCrossing(car),gap=(cross-car.position)*car.dir;
      if(gap<0||gap>10)continue;
      const x=car.axis==='z'?car.road:cross,z=car.axis==='z'?cross:car.road;
      car.permit={x,z,...paths(car,x,z),axis:car.axis,dir:car.dir,since:0,entered:true};
      admitted.add(car);
    }
  }
  return {poll,admitExisting};
}
