import {quayCollections} from './quay-collections.js';
import {BLOCK,EDGE,coordinates,clamp,DOWNTOWN_Z} from './streets.js';
import {neighborhoodIndex} from './traffic-space.js';
import {finishTrafficStep,clearanceAllowance} from './vehicle-contacts.js';
import {planTurn,followTurn} from './turns.js';
import {junctionFlow,nextCrossing} from './junction-flow.js';
import {planDistrictLoops} from './district-circulation.js';
import {dockPath,serviceSpeed,setServiceLoop,speedPastCab,updateCoachSignal} from './bus-service.js';
import {connectBridge} from './bridge-commuters.js';
import {createCrossings} from './crossings.js';

export function createTraffic(perLane=7){
  const signalControl=junctionFlow(),grid=neighborhoodIndex(20),crossings=createCrossings();
  const cars=[];
  for(const center of [0,DOWNTOWN_Z])for(const [i,line] of coordinates.entries())for(const [j,axis] of ['x','z'].entries())for(const dir of [-1,1]){
    for(let k=0;k<(center?perLane:3);k++){
      let position=-EDGE+((i*41+j*67+(dir+1)*26+(k%2)*143+Math.floor(k/2)*288/(center?perLane:6)+14)%(EDGE*2));
      const road=line+(axis==='x'?center:0);
      if(axis==='z'&&road===0&&dir===-1){
        // Prevent bumper overlap at the outside turn and leave the dispatch bay clear.
        position=[-137,138,-90,-42,7,88][k]??position;
      }
      if(axis==='z'&&road===0&&dir===1&&k===0)position=25;
      if(center){
        // Reserve mid-block berths at dispatch, clear of other bumpers and the junction box.
        // Keep the six base dispatch bays. Added traffic starts in the
        // vacant intervening bays, preserving both scheduled bus departures.
        const base=perLane<6?Math.floor(k*12/perLane):k<6?k*2:
          1+2*((k-6+j)%6);
        const slot=(base+i*5+j*3+(dir+1)*2+7)%12;
        position=-EDGE+Math.floor(slot/3)*BLOCK+16+20*(slot%3);
      }
      if(axis==='z')position+=center;
      const bus=k===1&&(center?((j===0&&i===1&&dir===1)||(j===1&&i===3&&dir===-1)):(j===1&&i===4&&dir===1));
      // Refrigerated deliveries share the normal street circuits in both districts.
      const delivery=!bus&&(center?(j===1&&dir===-1&&k===4&&(i===0||i===3)):(j===1&&dir===1&&k===2&&i===1));
      cars.push({infill:Boolean(center&&k>=6),routeSeed:((center?0:2)+i*13+j*17+k*7+(dir+1)*5+1)>>>0,line:bus?(center?'41':'17'):null,center,axis,road,dir,position,speed:3,desired:7.6+(i*3+k+j)%5,style:bus?7:delivery?8:(i*5+j*2+k+(dir+1))%7});
    }
  }
  function place(a){
    const dock=a.line&&dockPath(a);
    const lane=(a.axis==='z'?-a.dir:a.dir)*(2.45+(dock?dock.offset:(a.avoid||0)));
    a.x=a.axis==='z'?a.road+lane:a.position;a.z=a.axis==='z'?a.position:a.road+lane;
    a.yaw=a.axis==='z'?(a.dir<0?0:Math.PI):a.dir*Math.PI/2;
    if(dock)a.yaw+=dock.angle;
  }
  function itinerary(a){
    const vertical=a.axis==='z',center=a.center||0;
    const crossingStreets=coordinates.map(n=>n+(vertical?center:0));
    const approaches=crossingStreets.filter(n=>(n-a.position)*a.dir>13);
    const forward=approaches.length?approaches[(a.routeSeed*7)%approaches.length]:crossingStreets[a.dir>0?4:0];
    let behind=crossingStreets.filter(n=>(n-forward)*a.dir<=-2*BLOCK);
    if(!behind.length)behind=crossingStreets.filter(n=>(n-forward)*a.dir<0);
    const back=behind[(a.routeSeed*3)%behind.length];
    const crossDir=vertical?-a.dir:a.dir;
    const parallel=coordinates.map(n=>n+(vertical?0:center));
    let options=parallel.filter(n=>(n-a.road)*crossDir>=2*BLOCK);
    if(!options.length)options=parallel.filter(n=>Math.abs(n-a.road)>=2*BLOCK);
    const other=options[(a.routeSeed*5)%options.length];
    const corner=(along,across)=>vertical?{x:across,z:along}:{x:along,z:across};
    return [corner(forward,a.road),corner(forward,other),corner(back,other),corner(back,a.road)];
  }
  cars.forEach(a=>{a.corners=itinerary(a);a.nextCorner=0;place(a);a.vx=Math.sin(a.yaw)*a.speed;a.vz=-Math.cos(a.yaw)*a.speed;});
  planDistrictLoops([...cars.filter(car=>!car.infill),...cars.filter(car=>car.infill)]);
  for(const bus of cars)if(bus.line)setServiceLoop(bus);
  signalControl.admitExisting(cars);
  const coaches=cars.filter(a=>a.line);
  const delivery=quayCollections();
  cars.push(delivery.van);
  let commuters=[],connected=false;
  function update(dt,time,cab,bridgeOpen=false,patrols=[]){
    if(bridgeOpen&&cars.includes(delivery.van))delivery.update(dt,cab);
    if(bridgeOpen&&!connected){commuters=connectBridge(cars.filter(car=>!car.quay));connected=true;}
    for(const car of commuters)car.center=car.z<DOWNTOWN_Z/2?DOWNTOWN_Z:0;
    // A driver returning across the bridge needs the traffic at both ends
    // to keep clearing its junctions, even if the cab waits on one bank.
    const active=cars.filter(a=>!a.quay&&(connected||Math.abs(cab.z-(a.center||0))<EDGE+115));
    crossings.update(dt,time,active,cab);
    const roadUsers=active.concat(patrols);
    signalControl.poll(active,time,crossings.sites,cab);grid.sync(roadUsers,cab);
    for(let i=0;i<active.length;i++){
      const a=active[i],obstacles=grid.views[i];
      const old={speed:a.speed,x:a.x,z:a.z,yaw:a.yaw,pathX:a.pathX,pathZ:a.pathZ,pathYaw:a.pathYaw};
      if(a.turn){
        let clear=true;
        for(const index of obstacles){
          const b=roadUsers[index]??cab;
          if(b===a)continue;
          const dx=b.x-a.x,dz=b.z-a.z,front=dx*Math.sin(a.yaw)-dz*Math.cos(a.yaw);
          if(front>0&&front<4.8+clearanceAllowance(a)+clearanceAllowance(b)&&Math.abs(dx*Math.cos(a.yaw)+dz*Math.sin(a.yaw))<1.65){clear=false;break;}
        }
        a.speed+=clamp((clear&&!a.settle?5.1:0)-a.speed,-7*dt,3*dt);followTurn(a,dt);finishTrafficStep(a,old,dt);grid.move(i,a);continue;
      }
      const next=nextCrossing(a);
      const gap=(next-a.position)*a.dir;
      let desired=a.settle>0?0:a.line?Math.min(a.desired,8.6):a.desired;
      if(a.line)desired=serviceSpeed(a,time,desired);
      const center=a.center||0, crossingOrigin=a.axis==='z'?center:0,roadOrigin=a.axis==='x'?center:0;
      if(Math.abs(next-crossingOrigin)<=EDGE&&!a.permit&&a.holdJunction&&gap>9&&gap<26){
        const stripeAhead=a.center&&a.dir<0&&crossings.sites.some(s=>s.axis!==a.axis&&
          s[a.axis]===next&&s[s.axis]===a.road);
        const stop=(stripeAhead?15:12)+clearanceAllowance(a);
        desired=Math.min(desired,Math.max(0,(gap-stop)*.89));
      }
      const fx=Math.sin(a.yaw),fz=-Math.cos(a.yaw);
      // Oncoming drivers ease away from a cab that encroaches on their lane.
      const cx=cab.x-a.x,cz=cab.z-a.z,front=cx*fx+cz*fz;
      const side=cx*(-fz)+cz*fx+(a.avoid||0);
      const approaching=cab.vx*fx+cab.vz*fz< -1.5&&front>0&&front<28&&Math.abs(side)<2.8;
      const clearance=approaching?(Math.abs(side)<.15?1:-Math.sign(side))*.95:0;
      a.avoid=(a.avoid||0)+(clearance-(a.avoid||0))*(1-Math.exp(-dt*(approaching?3.5:1.8)));
      // A driver approaching a crossing yields if the taxi will occupy the
      // conflict point before the driver's rear bumper clears it.
      const lateral=cx*(-fz)+cz*fx,lateralRate=cab.vx*(-fz)+cab.vz*fx;
      if(Math.abs(lateralRate)>2){
        const eta=-lateral/lateralRate,conflict=front+eta*(cab.vx*fx+cab.vz*fz);
        if(eta>-.18&&eta<3.6&&conflict>0&&conflict<29&&
           conflict/Math.max(3,a.speed)<eta+1.55&&conflict/Math.max(5,a.desired)>eta-1.6){
          desired=Math.min(desired,Math.max(0,(conflict-5.2)*.48));
        }
      }
      if(approaching)desired=Math.min(desired,Math.max(.7,(front-5)*.53));
      const docking=a.line&&dockPath(a);
      if(docking)desired=speedPastCab(a,cab,desired);
      for(const index of obstacles){
        const b=roadUsers[index]??cab;
        // At the curb the actual swept body already accounts for a stopped
        // taxi. A lane-centre headway would also stop for a clear sidewalk cab.
        if(b===a||(docking&&b===cab&&Math.hypot(cab.vx,cab.vz)<.25))continue;
        const dx=b.x-a.x,dz=b.z-a.z,along=dx*fx+dz*fz;
        if(along<=0||along>=18)continue;
        // A coach returns to this lane after loading. Keep a staggered pair
        // on the same directed leg clear of its sweeping front and rear corners.
        const serviceLane=(a.line&&a.lastStop||b.line&&b.lastStop)&&a.axis===b.axis&&a.road===b.road&&a.dir===b.dir&&!b.turn;
        if(Math.abs(dx*fz-dz*fx)<(serviceLane?6.6:1.85))
          desired=Math.min(desired,Math.max(0,(along-5.7-clearanceAllowance(a)-clearanceAllowance(b))*1.05));
      }
      a.speed+=clamp(desired-a.speed,-7*dt,2.85*dt);
      a.position+=a.dir*a.speed*dt;
      place(a);
      const corner=a.corners?.[a.nextCorner];
      if(corner&&next===corner[a.axis]&&gap<=10&&gap>0){
        const nextIndex=(a.nextCorner+1)%a.corners.length,after=a.corners[nextIndex];
        const outgoing=Math.sign(a.axis==='z'?after.x-corner.x:after.z-corner.z);
        a.turn=planTurn(a,next,outgoing);a.nextCorner=nextIndex;
      }else if(!corner&&Math.abs(next-crossingOrigin)===EDGE&&gap<=10&&gap>0){
        const outgoing=a.road-roadOrigin===EDGE?-1:a.road-roadOrigin===-EDGE?1:((a.style+a.dir)%2===0?1:-1);
        a.turn=planTurn(a,next,outgoing);
      }
      finishTrafficStep(a,old,dt);grid.move(i,a);
    }
    for(const coach of coaches)updateCoachSignal(coach,time);
  }
  return {cars,update,crossings};
}
