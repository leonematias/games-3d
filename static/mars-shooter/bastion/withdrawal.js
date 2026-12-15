import * as T from 'three';
import {fronts} from './lines.js';
import {animate} from './battle.js';
import {createSwarm} from '../swarm.js';
import {specialize,poseBrood} from './broods.js';

const V=T.Vector3,smooth=T.MathUtils.smoothstep;
const $=id=>document.getElementById(id);

// Keep the actors in world space through the break, the chase and the
// bridge release. The last slats carry their pursuers down with them.
export function withdrawal(g,team,status,lines,battle,film,comms,save,arrive){
  const {world,state,scene,player,face,sounds,keys,music,camera,fx,toast,enemies}=g;
  const fort=world.colony,d=fort.deck,f=fort.floor;
  const digger=g.actors.spawnEnemy('worm',0),rammer=g.actors.spawnEnemy('large',0);
  specialize(digger,null);specialize(rammer,'ram');
  for(const [e,size] of [[digger,2.6],[rammer,1.84]]){
    scene.add(e.root);e.root.visible=false;e.root.scale.setScalar(size);e.play(e===digger?'attack':'run');
  }
  const swarm=createSwarm(scene,36,true);
  const rush=Array.from({length:36},(_,j)=>swarm.make(j%6?'small':'medium',j));
  const rim=new T.PointLight(0xff7138,0,16);scene.add(rim);
  let i,z,t,drop,flash,initial;
  function runners(){
    for(const [j,e] of rush.entries()){
      const p=e.root.position;
      const x=(j*5%7-3)*.9;
      const depth=-53+j*.67+Math.min(1.75,t)*3.8;
      const fall=drop?Math.max(0,t-1.03-(depth+53)*.033):0;
      if(drop)p.set(x+fall*Math.sin(j),d-5.6*fall*fall,depth);
      else p.set(x*3.6,f,z-22+j*.32+t*2.6);
      e.active=p.y>=f-.1;e.root.rotation.set(fall*1.25,Math.PI,.56*fall*Math.sin(j*49));
    }
    swarm.draw(rush,t);
  }
  function title(label){
    document.body.classList.add('cinematic');$('slate').textContent=label;$('slate').style.opacity=1;
    $('sub').hidden=true;keys.clear();state.toast=0;t=0;flash=0;
    sounds.stopFire();music.music.duck(.5,.2);
  }
  function start(skip=false){
    i=status.wave-1;z=fronts[i];drop=false;
    battle.clear();g.flameSystem.clear();
    initial=team.map(s=>s.soldier.position.clone());
    music.selectTrack('mars-shooter/'+(i?'moving-ridge':'hold-this-wall'),{fade:.47});
    if(skip){run();return;}
    status.phase='collapse';title(i?'02   /   GATE FAILURE':'01   /   SUBSIDENCE');
    comms.say(i?'ram':'sink',5);sounds.siren();
  }
  function run(){
    swarm.draw([],0);rim.intensity=0;comms.clear();digger.root.visible=rammer.root.visible=false;
    film.blasts.update(5);film.reset(i);
    lines.collapse(i,1);lines.release.visible=!!i;lines.press(0);
    for(const s of team){
      s.soldier.position.set((s.index%5-2)*1.35,d,z+5+Math.floor(s.index/5)*3+s.index%3);
      s.soldier.rotation.set(0,0,0);s.hp=Math.max(s.hp,40);s.delay=0;
      if(s.pivot){s.rifle.visible=false;s.disabled=true;s.pivot.visible=s.base.visible=false;}
      animate(s,'run',true);
    }
    Object.assign(status,{phase:'retreat',goal:new V(0,d,z+38),seconds:25,age:0,
      roadHit:false,commandAt:0,order:'',suppress:0,dash:0,slow:0,grace:state.time+1,release:0,clear:false});
    fort.outage=false;state.hp=Math.max(55,state.hp);state.mag=Math.max(36,state.mag);state.reload=state.shot=0;
    state.weapon='machinegun';state.blastShake=.34;
    player.set(0,d+1.72,z+3);face(Math.PI);keys.clear();
    document.body.classList.remove('cinematic');
    battle.pursue();save(i,true);
    music.music.duck(.76,.15);comms.say(i?'bridge':'cover',4);
    toast('W · MOVE   /   X · FALL BACK   /   V · COVER');
  }
  function update(dt){
    status.seconds=Math.max(0,25-status.age);
    if(!status.seconds){
      status.failure=i?'The bridge was overrun. Cross with your squad and hold H at the far end.':'The road collapsed. Get the squad to Foundry before the timer expires.';
      g.hurt(200);return;
    }
    if(status.wave===1&&status.roadHit&&team[7].hp===100&&!status.saved.park){
      status.saved.park=true;state.reserve+=30;toast('PARK · TAKE MY SPARE MAGAZINE');
    }
    const across=team.every(s=>s.soldier.position.z>=z+35);
    if(across&&!status.clear){status.clear=true;if(i)comms.say('cut',4);}
    const near=player.z>=z+34.5;
    if(!i&&near&&across){arrive(1);return;}
    if(!i)return;
    status.release=near&&across&&keys.has('KeyH')?status.release+dt:0;
    lines.press(status.release);
    if(status.release<1)return;
    status.phase='demolition';drop=true;title('02   /   SPAN RELEASE');
    comms.clear();battle.blood.clear();sounds.impact();music.music.duck(.75,.13);
    initial=enemies.map(e=>e.root.position.clone());
    team.forEach((s,j)=>{s.soldier.position.set((j%2?1:-1)*(4+j*.82),d,-20);s.bar.visible=false;});
  }
  function finish(){
    if(drop){swarm.draw([],0);lines.drop(1);film.blasts.update(5);arrive(2);}
    else run();
  }
  function advance(dt){
    const prev=t;t+=dt;flash*=Math.exp(-7*dt);
    if(t>=(drop?4.7:6.6)){finish();return;}
    const cross=a=>prev<a&&t>=a;
    const frame=(from,to,fov,bank=0)=>film.frame(from,to,fov,bank+flash*.032*Math.sin(t*51));
    const burst=(x,y,z)=>{
      const p=new V(x,y,z);film.blasts.burst(p);film.blasts.blasts.at(-1).ring.visible=false;fx.burst(p,38,'spark');
      sounds.explosion();flash=drop?.38:.68;
    };
    lines.tick(state.time+t);film.weather(state.time+t,i);
    film.blasts.update(dt);fx.update(dt,world.terrain);
    $('slate').style.opacity=1-smooth(t,1.3,2.4);
    const cue=comms.caption;
    $('sub').hidden=!cue||t>3;
    if(cue){$('who').textContent=cue.name;$('words').textContent=cue.words;}
    if(drop){
      const u=smooth(t,.75,3.85);
      lines.drop(u);
      if(cross(.75))burst(0,d,-50);
      if(cross(1.43))burst(-2,d,-36);
      if(cross(2.18))burst(1,d,-27);
      enemies.forEach((e,j)=>{
        const p=e.root.position,fall=smooth(t,1.3,3.44);
        p.copy(initial[j]);p.z+=Math.min(4,t*2.1);p.y-=7*fall;e.root.rotation.x=fall*1.25;
      });
      battle.draw(t);runners();
      if(t<1.05)frame([2.37-t*.18,d+2.14,-22.88+t*.14],[2,d+1.38,-21.52],49-t*4);
      else if(t<2.73)frame([5+t,d+4.26,-21-t],[0,d-.92,-35],55,-.084);
      else frame([15-t,d+6+t,-27],[0,f,-41],63,.045);
    }else{
      const a=smooth(t,2.06,5.7),monster=i?rammer:digger;
      monster.root.visible=true;monster.mixer.update(dt);
      monster.root.position.set(i?0:-15,i?f:f-11+smooth(t,.12,1.8)*14,z+(i?-25+Math.min(21,t*9):-4));
      monster.root.rotation.set(i?-.23*smooth(t,2,2.48):.96-.17*Math.sin(t),Math.PI,i?0:.24*Math.sin(t*2));
      if(!i){
        digger.strikeUntil=t>=1.4?2.54:0;
        poseBrood(digger,t);
        // Rise jaw-first through the cut, with the segmented tail still rooted
        // below the trench even at the peak of the strike animation.
        const [head,,tail]=monster.hitPoints();
        const up=new V(.18,.94,.29).normalize();
        const turn=new T.Quaternion().setFromUnitVectors(head.sub(tail).normalize(),up);
        monster.root.quaternion.premultiply(turn);
        const jaw=monster.hitPoints()[0];
        monster.root.position.add(new V(-15,f-2+smooth(t,.1,2.1)*13,z-4).sub(jaw));
      }
      rim.position.copy(monster.root.position);rim.position.y+=5;rim.position.x+=3;rim.position.z+=4;rim.intensity=184;if(!i)rim.position.set(-11,d+6,z-9);
      if(i)runners();
      if(cross(.68))sounds.floodSurge();
      if(cross(2.18)){burst(i?0:-17,d,z-1);monster.play('attack');}
      if(cross(2.91))burst(i?4:-12,d+2,z);
      if(cross(4.1))burst(i?-7:4,d,z);
      lines.collapse(i,a);
      for(const s of team){
        const j=s.index,p=s.soldier.position,delay=2.2+j%3*.11;
        const k=smooth(t,delay,5.9);
        if(cross(delay))animate(s,'run');
        p.lerpVectors(initial[j],new V((j%5-2)*1.35,d,z+5+Math.floor(j/5)*3+j%3),k);
        if(t>delay){
          s.soldier.rotation.y=Math.atan2((j%5-2)*1.35-initial[j].x,6);
          const thrown=i&&Math.abs(initial[j].x)<6?Math.sin(Math.PI*smooth(t,delay,delay+1.27)):0;
          p.y+=thrown*2.55;s.soldier.rotation.x=thrown*1.38;
        }
        if(s.pivot){
          s.base.position.y=d-a*5;s.pivot.position.y=d+1.48-a*5;
          s.base.rotation.z=s.pivot.rotation.z=a;
        }
        s.suit.restore();s.mixer.update(dt);s.ready(dt);
      }
      if(t<2.2){
        const p=monster.root.position;
        if(i)frame([12.8,f+3.68,Math.min(p.z+8,z-7.6)],[0,f+2.4,p.z+1.8],58,-.054);
        else frame([-7-t,f+3.5+t,z-13],[-15,f+2+3.62*t,z-4],57,.024*Math.sin(t*19));
      }else if(t<4.5){
        frame([i?13:-4,d+5+t,z-16+t],[i?0:-15,d+1.84,z-2],62,.074-.028*t);
      }else frame([3.61,d+1.58,z+8+t],[0,d+.83,z+4],57,-.034);
    }
    world.update(camera.position,dt,t);
  }
  return {start,finish,advance,update,render:()=>film.direct(t,flash)};
}
