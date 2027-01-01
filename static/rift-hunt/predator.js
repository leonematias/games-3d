import {crowns} from './crowns.js';
import {bloodTrail,circle,quiet,learn,cautiousRoute,rush} from './stalking.js';
import {bearing,distance,gear,notice,windYaw,wrap} from './fieldcraft.js';

const turn=(r,yaw,amount)=>r.yaw+=Math.max(-amount,Math.min(amount,wrap(yaw-r.yaw)));
const point=a=>({x:a.x,z:a.z});
export function remember(r,location,t){
  r.lastKnown=point(location);r.contact=t;
}
export function predator(s,clear,cue,move,damage,mode,bite,bands){
  const {p}=s;
  function trigger(r,a){
    const g=gear[a.type];
    a.spent=s.time;
    learn(r,a);
    s.field.triggered++;
    if(s.field.close===a)s.field.close=null;
    notice(s,g.name+' sprung'+(g.damage?' · '+g.damage+' damage':''),1.55);
    cue(a.type===6?'rattle':'breakWood',r);
    if(!g.hold)return false;
    r.pain=.24;
    if(a.type===5)r.burn=5;
    r.trap=a.type;
    mode('snared',g.hold);
    damage(r,g.damage);
    if(r.hp)cue('hit',r);
    return true;
  }
  function search(r){
    r.active=false;r.scan=r.yaw;r.sense=r.clue='';r.interest=null;
    mode('search',3.25);
  }
  function check(r,dt,d,angle){
    const f=s.field;
    // Sight is directional and uses the same occluders as arrows. A
    // glimpse starts suspicion. A nearby standing hunter is easily seen.
    const exposed=!s.crouched;
    const range=r.active&&s.time-r.contact<.6?39:exposed?(s.moving?33:28):(s.moving?14:9);
    const seen=r.visible&&(d<5.2||d<range&&Math.abs(angle)<(r.active?1.57:1.17));
    const noise=f.noise;
    const heard=noise&&s.time-noise.t<.35&&distance(r,noise)<noise.radius*(clear(r,noise)?1:.56);
    // The scent plume widens with distance in the direction of the wind.
    const blood=!seen&&!heard&&bloodTrail(r,f,s.time);
    const scent=d<24&&Math.cos(bearing(p,r)-windYaw)>.86;
    r.sense=seen?'sight':heard?'sound':blood?'blood':scent?'scent':'';
    r.alert=Math.max(0,Math.min(1,r.alert+dt*(seen?(d<7?24:exposed?7:1.35):-1.1)));
    if(seen&&(r.active||r.alert>=1)){
      remember(r,p,s.time);
      if(!r.active){
        const ambush=quiet(r)||r.mode==='investigate'&&r.crown===crowns.stalker||
          r.mode==='search'&&s.time<r.hideUntil;
        r.active=true;r.interest=null;
        if(ambush){
          mode('spring',1.45);cue('snapBranch',r);
        }else mode('roar',r.crown===crowns.butcher?1.05:1.32);
      }
    }else if(heard||scent||blood){
      r.clue=heard?'sound':blood?'blood':'scent';
      const event=heard?noise:blood||p;
      remember(r,event,heard||blood?event.t:s.time);
    }
    if(r.active||r.mode==='snared'||r.mode==='feed'||r.mode==='inspect')return;
    if(r.alert>0&&seen){turn(r,bearing(r,p),dt*2.5);return;}
    // Meat draws an uncommitted animal around bends, including when the
    // hunter has already slipped away. A recent crossbow shot wins.
    let bait=null,nearest=Infinity;
    for(const a of f.placed){
      if(a.type||a.spent)continue;
      const dist=distance(a,r),waft=Math.cos(bearing(a,r)-windYaw);
      if(dist<nearest&&dist<(waft>.7?53:43)&&distance(r.home,a)<54){
        nearest=dist;bait=a;
      }
    }
    if(bait&&!(heard&&noise.radius>30)){
      if(r.interest!==bait){r.interest=bait;mode('lured',18);}
    }else if((heard||scent||blood)&&!r.prey&&r.mode!=='feast'){
      if(quiet(r)&&!heard&&!blood)return;
      if(r.mode!=='circle'&&r.mode!=='investigate'){
        r.interest=null;mode('investigate',8);
      }
    }
  }
  // Return the point the animal is actually allowed to navigate toward.
  // The route planner never receives a hidden player's live position.
  function goal(r,dt,d,angle){
    r.timer-=dt;
    if(!quiet(r)&&r.mode!=='inspect'&&d<51&&s.time>=r.callAt&&!r.active&&d>29){
      cue('call',r);r.callAt=s.time+21+3*r.id;
    }
    if(r.mode==='snared'){
      const g=gear[r.trap];
      if((r.trap===3||r.trap===5)&&g.hold-r.timer<.52){
        const k=(r.trap===3?4:6)*dt;
        move(r,-Math.sin(r.yaw)*k,Math.cos(r.yaw)*k,1.32);
      }
      if(r.timer>0)return null;
      if(r.active)mode('run',0);else search(r);
    }
    for(const a of s.field.placed){
      if(!a.type||a.spent||distance(r,a)>gear[a.type].radius+1.05||!clear(r,a))continue;
      if(trigger(r,a))return null;
    }
    if(r.mode==='bite'){
      if(r.timer<=0){
        if(d<7.05&&r.visible&&Math.abs(angle)<1.04)bite(r);
        else mode('recover',1.1);
      }
      return null;
    }
    check(r,dt,d,angle);
    if(r.active){
      if(d>48&&!r.visible||r.z>36&&p.z>36){
        r.active=false;mode('return',0);
      }else{
        if(r.mode==='roar'||r.mode==='spring')turn(r,bearing(r,r.lastKnown),dt*r.crown.turn);
        if(r.timer>0)return null;
        const inLine=!r.rush||Math.abs(Math.sin(angle)*d)<2.25;
        if(d<6.45&&r.visible&&Math.abs(angle)<.72&&inLine){
          mode('bite',.56);return null;
        }
        const lost=s.time-r.contact;
        if(!r.rush&&lost>(r.crown===crowns.stalker?.65:1.35)&&r.crown!==crowns.butcher&&
            d<39&&s.time>=r.hideUntil){
          circle(r,clear,mode,s.time);return null;
        }
        if(!r.rush&&(lost>6||lost>.6&&distance(r,r.lastKnown)<1.35)){
          search(r);return null;
        }
        if(r.mode!=='run')mode('run',0);
        return r.crown===crowns.butcher?rush(r,s,d,angle,clear,mode,cue):r.lastKnown;
      }
    }
    if(r.mode==='inspect'){
      const a=r.inspect;
      turn(r,bearing(r,a),dt*1.35);
      if(r.timer>0&&!a.spent&&s.field.placed.includes(a))return null;
      if(a.type)learn(r,a);else r.checked=a;
      if(r.interest)mode('lured',14);else mode('investigate',7);
    }
    const prey=bands.pursue(r,mode);
    if(r.prey||r.mode==='feast')return prey;
    if(r.mode==='lured'){
      const a=r.interest;
      if(!a||a.spent||!s.field.placed.includes(a)||r.timer<=0){search(r);return null;}
      if(distance(r,a)<2.3&&clear(r,a)){
        a.spent=s.time;
        if(s.field.close===a)s.field.close=null;
        mode('feed',4.2);cue('bite',r);return null;
      }
      return a;
    }
    if(r.mode==='feed'){
      if(r.timer<=0)search(r);
      return null;
    }
    if(r.mode==='circle'){
      if(distance(r,r.flank[0])<.48)r.flank.shift();
      if(r.flank.length&&r.timer>0)return r.flank[0];
      mode('wait',r.crown===crowns.stalker?7:4);
    }
    if(r.mode==='wait'){
      turn(r,bearing(r,r.lastKnown)+.49*Math.sin(s.time*1.8),dt*1.55);
      if(r.timer<=0)mode('investigate',5);
      return null;
    }
    if(r.mode==='investigate'){
      if(r.crown===crowns.stalker&&r.timer<7.56&&s.time-r.contact<3&&s.time>=r.hideUntil&&distance(r,r.lastKnown)<22){
        circle(r,clear,mode,s.time);return null;
      }
      if(distance(r,r.lastKnown)<1.45||r.timer<=0){search(r);return null;}
      return r.lastKnown;
    }
    if(r.mode==='search'){
      turn(r,r.scan+1.42*Math.sin((3.25-r.timer)*2),dt*2);
      if(r.timer<=0)mode('return',0);
      return null;
    }
    if(r.mode==='return'){
      if(distance(r,r.home)>.46)return r.home;
      mode('watch',7);
    }
    if(r.mode==='watch'){
      turn(r,Math.PI+.46*Math.sin(s.time*.64+r.id),dt*.88);
      if(r.timer>0)return null;
      const [x,z]=[[0,5.8],[0,-6],[3,0],[-3,0]][r.leg++%4];
      r.patrol={x:r.home.x+x,z:r.home.z+z};mode('patrol',10);
    }
    if(r.mode==='patrol'){
      if(distance(r,r.patrol)<.4||r.timer<=0){mode('watch',5);return null;}
      return r.patrol;
    }
    return null;
  }
  return (r,dt,d,angle)=>cautiousRoute(r,goal(r,dt,d,angle),s,clear,mode,cue);
}
