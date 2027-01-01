import {crowns} from './crowns.js';
import {bearing,distance,gear,wrap} from './fieldcraft.js';

const offset=(a,yaw,meters)=>({x:a.x+meters*Math.sin(yaw),z:a.z-meters*Math.cos(yaw)});
const space=1.38;
export const quiet=r=>r.mode==='circle'||r.mode==='wait';

// A sweep around the last contact, with no access to the player's current
// position. Prefer a bend screened by trees. On narrow paths try the other
// shoulder, then fall back to waiting rather than pushing into a wall.
export function circle(r,clear,mode,time){
  const origin=r.lastKnown,away=bearing(origin,r);
  r.active=false;r.interest=null;r.side*=-1;r.hideUntil=time+16;
  let best=-Infinity,route;
  for(const side of [r.side,-r.side]){
    for(const radius of [9,6.2,4.4]){
      const angle=away+side*1.35;
      const edge=offset(origin,angle,radius);
      if(!clear(r,edge,space))continue;
      const end=offset(origin,away+side*2.36,radius);
      const around=clear(edge,end,space);
      const score=radius+(around?7:0)+(clear(edge,origin)?0:5);
      if(score>best){best=score;route=around?[edge,end]:[edge];}
    }
  }
  r.flank=route||[];
  mode(route?'circle':'wait',route?9:5);
}

// Follow only evidence that the animal can smell locally. A new smear
// must be newer than the last one followed and any more recent sighting.
export function bloodTrail(r,f,t){
  if(t<r.bloodAt)return;
  r.bloodAt=t+.22;
  for(let i=f.trail.length-1;i>=0;i--){
    const a=f.trail[i];
    if(t-a.t>15||a.t<=r.contact)break;
    if(a.kind==='smear'&&distance(r,a)<10)return a;
  }
}

export function learn(r,a){
  if(a.type===6||r.crown===crowns.butcher)return;
  r.avoided.push({x:a.x,z:a.z,radius:gear[a.type].radius+1.05});
  if(r.avoided.length>4)r.avoided.shift();
}

// Only deliberate movement can avoid danger. An alarm, a panicked run
// through a pit or a second device on the bypass can still catch the rex.
export function cautiousRoute(r,goal,s,clear,mode,cue){
  if(!goal||r.active||r.prey||r.mode==='circle'||r.mode==='return'||r.crown===crowns.butcher)return goal;
  if(r.detour){
    if(distance(r,r.detour)>.21&&s.time<r.detour.until)return r.detour;
    r.detour=r.detour.exit;
    if(r.detour)return r.detour;
  }
  const yaw=bearing(r,goal);
  const ahead=a=>distance(r,a)<10&&distance(r,a)<distance(r,goal)+1&&
    Math.abs(wrap(bearing(r,a)-yaw))<.67&&clear(r,a);
  const known=r.avoided.find(a=>ahead(a)&&distance(r,a)>a.radius-.5);
  if(known){
    // Pick a tangent beyond the danger radius. Check both legs so the
    // movement system never has to route back through the trap.
    const dir=bearing(r,known);
    const misses=(a,b)=>{
      const dx=b.x-a.x,dz=b.z-a.z;
      const k=Math.max(0,Math.min(1,((known.x-a.x)*dx+(known.z-a.z)*dz)/(dx*dx+dz*dz||1)));
      return Math.hypot(a.x+k*dx-known.x,a.z+k*dz-known.z)>known.radius;
    };
    for(const side of [1,-1])for(const width of [4.8,4.1,3.65]){
      const via=offset(known,dir+side*Math.PI/2,width);
      if(!misses(r,via)||!clear(r,via,space))continue;
      // A tightly spaced bait and pit can require a second corner.
      let exit=null;
      if(!misses(via,goal)||!clear(via,goal,space)){
        exit=offset(via,dir,known.radius+1);
        if(!clear(via,exit,space)||!clear(exit,goal,space)||!misses(exit,goal))continue;
        exit.until=s.time+7;
      }
      r.detour={...via,until:s.time+5,exit};
      return r.detour;
    }
  }
  if(r.crown!==crowns.ancient||r.mode!=='lured'&&r.mode!=='investigate')return goal;
  const trap=s.field.placed.find(a=>a.type&&a.type!==6&&!a.spent&&ahead(a)&&
    Math.abs(wrap(r.yaw-bearing(r,a)))<1.1&&!r.avoided.some(k=>distance(k,a)<2));
  const bait=r.mode==='lured'&&goal!==r.checked&&distance(r,goal)<8&&clear(r,goal);
  if(trap||bait){
    r.inspect=trap||goal;
    mode('inspect',trap?1.85:1.32);cue('sniff',r);
    return null;
  }
  return goal;
}

// A charge is a commitment to a straight line. No homing once the feet
// have planted. Sidestepping costs the Butcher a recovery window.
export function rush(r,s,d,angle,clear,mode,cue){
  if(!r.rush&&s.time>=r.rushAt&&r.visible&&d<17&&d>9&&Math.abs(angle)<.21){
    const yaw=bearing(r,s.p),end=offset(r,yaw,d+2.4);
    if(clear(r,end,space)){
      r.rush={...end,until:s.time+3.3};
      r.rushAt=s.time+6;
      cue('breakWood',r);
    }
  }
  if(!r.rush)return r.lastKnown;
  if(distance(r,r.rush)<.5||s.time>=r.rush.until){
    mode('recover',1.75);return null;
  }
  return r.rush;
}
