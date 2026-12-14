// Squad members on the same wall can reach one another along the deck.
// Passing a wounded teammate costs the rescuer several seconds of covering fire.
export function squad(g,team,status,combat,comms,animate){
  const {player,state,sounds,toast}=g;
  let nextAid=0,covered=false;
  function start(){
    nextAid=0;covered=false;
    for(const s of team){
      s.post=s.home.clone();s.waypoints=[];s.fieldDressing=true;s.patient=null;s.downAt=s.hp===20?0:null;s.stabilize=0;s.returning=false;
      s.soldier.rotation.x=0;
    }
  }
  function wound(s,n,scripted=false,source){
    if(!s||s.hp<=20||s===combat.mounted||s.index===4&&status.wave===5)return;
    if(status.choice===3&&s.fieldDressing&&!scripted){s.fieldDressing=false;return;}
    const p=s.soldier.position,yaw=s.soldier.rotation.y;
    s.hitSide=source?Math.sign((source.x-p.x)*Math.cos(yaw)-(source.z-p.z)*Math.sin(yaw)):1;
    s.impact=1;
    s.hp=Math.max(20,s.hp-n);
    if(s.hp>20)return;
    s.downAt=status.age;s.patient=null;
    animate(s,'crouch');
    if(!scripted)comms.say('help'+s.index,2);
    toast(s.name.toUpperCase()+' DOWN · HOLD H NEARBY');
  }
  function aid(s,manual){
    const critical=s.hp===20;
    s.hp=manual?100:64;s.downAt=null;s.soldier.rotation.x=0;
    animate(s,'aim');s.returning=true;
    if(manual){
      const first=critical&&status.wave===2&&!status.saved[s.index];
      if(first)status.saved[s.index]=true;
      if(first&&s.index===1)comms.say('reed',4);
      if(first&&s.index===9)comms.say('finn',4);
      toast(s.name.toUpperCase()+' BACK IN THE FIGHT');sounds.pickup();
    }else if(team[4].hp>20&&status.wave<5)comms.say('patch',0);
  }
  function walk(s,dest,dt,speed,stop){
    const p=s.soldier.position,dist=p.distanceTo(dest);
    if(dist<=stop+.001)return true;
    s.soldier.rotation.y=Math.atan2(dest.x-p.x,dest.z-p.z);
    p.lerp(dest,Math.min(speed*dt,dist-stop)/dist);
    return false;
  }
  function update(dt){
    const t=status.age;
    for(const s of team){
      if(!s.hp)continue;
      if(s.hp===20){
        const elapsed=t-s.downAt;
        const p=s.soldier.position;
        if(elapsed>1&&elapsed<5){
          // Stay on the walkway, low and facing the shelter of the ramp.
          const axis=Math.abs(p.x)>Math.abs(p.z)?'z':'x';
          if(Math.abs(p[axis])>1.3){
            animate(s,'crouch_walk');
            s.soldier.rotation.y=axis==='x'?-Math.sign(p.x)*Math.PI/2:p.z>0?Math.PI:0;
            s.soldier.rotation.x=.33+.12*Math.sin(elapsed*6);
            p[axis]-=Math.sign(p[axis])*dt*.53;
          }
        }else if(elapsed>=5){animate(s,'crouch');s.soldier.rotation.x=0;}
        if(elapsed<10||t<nextAid||team.some(b=>b.patient===s))continue;
        const medic=team.slice(4).find(b=>b.hp>20&&!b.patient&&!b.returning&&
          Math.abs(b.soldier.position.y-p.y)<.8&&b.soldier.position.distanceTo(p)<16&&!(status.wave===5&&b.index===4));
        if(medic){medic.patient=s;medic.stabilize=0;nextAid=t+8;}
      }else if(s.patient){
        const target=s.patient;
        if(target.hp===20){
          if(!walk(s,target.soldier.position,dt,4,1.2)){animate(s,'run');continue;}
          animate(s,'interact');s.stabilize+=dt;
          if(s.stabilize<2.3)continue;
          aid(target,false);
        }
        s.patient=null;s.returning=true;
      }else if(s.returning){
        if(s.waypoints.length){
          if(walk(s,s.waypoints[0],dt,4,.08))s.waypoints.shift();
          animate(s,'run');continue;
        }
        if(walk(s,s.post,dt,3,.05)){s.returning=false;s.soldier.rotation.y=s.heading;animate(s,'aim');}
        else animate(s,'jog');
      }
    }
  }
  function command(code){
    const {age,wave,front}=status;
    if(age<status.commandAt)return;
    const rally=code==='KeyZ',cover=code==='KeyV';
    const mobile=team.slice(4).filter(s=>s.hp>20&&!(s.index===4&&wave===5)&&!s.patient);
    if(!mobile.length){toast('NO SQUAD AVAILABLE');return;}
    status.order=cover?'SUPPRESS':rally?'ON ME':'FALL BACK';
    status.commandAt=age+9;status.suppress=cover?age+5:0;
    if(!cover&&status.phase!=='retreat'){
      const high=player.y>g.world.colony.deck;
      const axis=Math.abs(player.x)>Math.abs(player.z)?'x':'z',along=axis==='x'?'z':'x';
      let assigned=0;
      for(const s of mobile){
        const p=s.soldier.position;
        const onDeck=p.y>=g.world.colony.deck-.1;
        if(!front&&rally&&(onDeck!==high||high&&Math.abs(p[axis]-player[axis])>3))continue;
        if(!front&&p.y>g.world.colony.floor+.2&&!onDeck)continue;
        s.waypoints=[];
        const offset=(assigned%2?1:-1)*(1.65+Math.floor(assigned/2)*1.6);
        if(rally){
          s.post.copy(player);s.post.y=p.y;
          s.post[along]=Math.max(-18,Math.min(18,s.post[along]+offset));
          if(front&&s.post.z>front+2.35)s.post.x=Math.max(-3,Math.min(3,s.post.x));
        }else if(front)s.post.set(offset*.59,p.y,front+2);
        else if(onDeck){
          const x=Math.abs(p.x)>Math.abs(p.z);
          const sign=Math.sign(x?p.x:p.z);
          // Cross the parapet to its ramp before descending into the yard.
          for(const r of [20,18,8])s.waypoints.push(p.clone().set(x?sign*r:0,
            r===8?g.world.colony.floor:g.world.colony.deck,x?0:sign*r));
          s.post.set(offset,g.world.colony.floor,2);
        }else s.post.set(offset,p.y,2);
        s.returning=true;assigned++;
      }
      if(!assigned){status.commandAt=0;toast('NO MOBILE SQUAD ON THIS LEVEL');return;}
    }
    const speaker=cover?2:rally?8:4;
    comms.say(team[speaker].hp>20?(cover?'suppress':rally?'rally':'withdraw'):'ack'+mobile[0].index,2);
    toast(status.order+(cover?' · 5 SECONDS':''));sounds.pickup();
  }
  function rescue(amount,source){
    if(covered||!source||state.hp-amount>12||amount>=100)return false;
    const helper=team.slice(4).find(s=>s.hp>20&&s.index!==4&&!s.patient&&
      s.soldier.position.distanceTo(player)<11);
    if(!helper)return false;
    covered=true;wound(helper,80);state.hp=Math.max(state.hp,32);
    status.slow=.55;status.grace=state.time+2;
    comms.say(helper.index===8?'pull':'ack'+helper.index,4);
    toast(helper.name.toUpperCase()+' COVERED YOU · MOVE');return true;
  }
  return {start,wound,aid,update,rescue,command};
}
